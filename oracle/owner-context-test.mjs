import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs';
import {describe,parsePlan,groundPeriod,executePlan} from './analyst.mjs';
import {ownerIntent,ownerPlan,directoryFor,rosterAnswer,requestedOwners,missingOwners,profileFallback,ownerRefs} from './owner-context.mjs';
const load=n=>JSON.parse(readFileSync(new URL('../public/'+n+'.json',import.meta.url)));
const D=load('data'),P=load('players'),H=load('draft-history'),catalog=describe(D,P,H);
const current=D.owners.filter(o=>o.membership_status==='Current').map(o=>o.owner_name).sort();
const former=D.owners.filter(o=>o.membership_status!=='Current').map(o=>o.owner_name).sort();
assert.equal(current.length,12);
const cases=[];
const add=(n,f)=>cases.push([n,f]);
const ask=(q)=>{const plan=ownerPlan(q,catalog);assert.ok(plan,q);const grounded=groundPeriod(parsePlan(JSON.stringify(plan),D),q,D);const results=executePlan(grounded,D,P,H);return {plan:grounded,results,answer:rosterAnswer(q,results)};};
for(const q of ['Who are the active owners','List the current league owners','Name all active managers','Show me the current PHFFL members','Who is in the league?','Who are the PHFFL owners?','List current teams','How many active owners are there?','Who manages the PHFFL teams?']){
 add('directory '+q,()=>{const r=ask(q);assert.deepEqual(r.results[0].rows.map(x=>x.owner).sort(),current);assert.match(r.answer,/12 active PHFFL owners/);if(!ownerIntent(q).countOnly)assert.equal(missingOwners(r.answer,current).length,0);});
}
for(const q of ['Who are the former league owners?','List former managers'])add('former '+q,()=>assert.deepEqual(ask(q).results[0].rows.map(x=>x.owner).sort(),former));
const liveQuestion='If every active owner was assigned an NFL team comparison what would they be and why';
for(const q of [liveQuestion,'If PHFFL owners were NFL teams, which would they be?','Match each current manager with an NFL franchise','Give me a scouting report on every current owner','Describe each active owner as a football coach','Assign every owner an NFL counterpart','Compare all active league owners to NFL teams','Give each current owner a profile','Compare the current owners','Describe all current owners and their identities']){
 add('profile '+q,()=>{const r=ask(q);assert.equal(r.results[0].metric,'ownerProfiles');assert.deepEqual(r.results[0].rows.map(x=>x.owner).sort(),current);assert.deepEqual(requestedOwners(q,catalog,r.results).sort(),current);for(const row of r.results[0].rows){const owner=D.owners.find(o=>o.owner_name===row.owner);assert.equal(row.wins,+owner.wins);assert.equal(row.titles,D.championships.filter(t=>t.champion===row.owner).length);assert.ok(row.latest&&row.recent);}});
}
add('named comparisons',()=>{const q='Compare Taylor Conlon and Ben Nielsen';const r=ask(q);assert.deepEqual(r.results[0].rows.map(x=>x.owner).sort(),['Ben Nielsen','Taylor Conlon']);assert.equal(requestedOwners(q,catalog,r.results).length,2);});
add('alias resolution',()=>assert.deepEqual(ownerRefs('Compare the Godfather and the Boys of Fall',catalog).sort(),['Taylor Conlon','Taylor Malcom']));
for(const q of ['Who were the league owners in 2020?','Which current owner has the most wins?','Rank the current owners by career win percentage','Which owner drafted the most Hall of Famers?','Compare 2020 Boys of Fall to Ben Nielsen 2018','Which players are on current owner rosters?','Who has most wins among all active owners','What is the most lopsided trade?'])add('do not hijack '+q,()=>assert.equal(ownerPlan(q,catalog),null));
add('complete quantitative cohort gets 25 slots and current scope',()=>{const q='What is each active owner’s win percentage?';const p=groundPeriod({intent:'list',queries:[{metric:'winPct',group:'owner',scope:'all',limit:8}]},q,D);assert.equal(p.queries[0].scope,'current');assert.equal(p.queries[0].limit,25);});
add('one leader not complete cohort',()=>{const q='Who has most wins among all active owners?';const p=groundPeriod({intent:'rank',queries:[{metric:'wins',group:'owner',scope:'all',limit:1}]},q,D);assert.equal(p.queries[0].scope,'current');assert.equal(p.queries[0].limit,1);assert.equal(requestedOwners(q,catalog,[]).length,0);});
add('member count is based on directory not starts',()=>assert.equal(directoryFor(catalog).length,current.length));
add('actual omitted four fail coverage',()=>{const r=ask(liveQuestion),required=requestedOwners(liveQuestion,catalog,r.results);const eight='Alex Vitzthum, Ben Nielsen, Chad Thompson, Daniel Laughridge, Jake Meyer, Luke Wilhite, Nathan Pierce, Nic Lauterbach.';assert.deepEqual(missingOwners(eight,required).sort(),['Quin Pelz','Taylor Conlon','Taylor Malcom','Tom Beenken']);});
add('fallback discloses missing creative result and includes every owner',()=>{const r=ask(liveQuestion),a=profileFallback(r.results);assert.match(a,/couldn’t produce a reliable complete set of comparisons/);assert.equal(missingOwners(a,current).length,0);});
let failed=0;for(const [name,run] of cases){try{run();}catch(e){failed++;console.error(name,e.message);}}
assert.equal(failed,0);
console.log(cases.length+' owner/population holdout scenarios passed.');
// Full request pipeline. The scripted model deliberately omits four owners in the first
// draft. The coverage guard requires repair; a failed repair must not masquerade as complete.
const path=new URL('./.owner-worker-mock.mjs',import.meta.url);
writeFileSync(path,readFileSync(new URL('./worker.mjs',import.meta.url),'utf8').replace("import { DurableObject } from 'cloudflare:workers';","class DurableObject {}"));
try{
 const {default:worker}=await import(path),calls=[],answers=[];
 const quota={reserve:async()=>({ok:true,id:'test',day:'2026-12-27',remaining:19}),settle:async()=>{}};
 const archive={catalog:async()=>catalog,analyze:async(raw,q)=>{const parsed=parsePlan(raw,D);if(!parsed)return {invalid:true};const plan=groundPeriod(parsed,q,D),results=executePlan(plan,D,P,H);return {plan,results,reference:'',sources:[],asOf:D.asOf};}};
 const env={QUOTA:{getByName:()=>quota},ARCHIVE:{getByName:()=>archive},AI:{run:async(model,args)=>{calls.push(args);const content=answers.shift();assert.notEqual(content,undefined,'unexpected inference');return {choices:[{message:{content}}],usage:{neurons:20}};}}};
 const request=async(question,history=[])=>{const r=await worker.fetch(new Request('https://example.test/ask',{method:'POST',headers:{Origin:'https://phffl.com','Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'},body:JSON.stringify({question,history})}),env,{waitUntil(){}});assert.equal(r.status,200);return r.json();};
 const eight=current.slice(0,8).map(n=>'- '+n+' — Kansas City Chiefs; a subjective football analogy.').join('\n');
 const full=current.map(n=>'- '+n+' — Kansas City Chiefs; a subjective football analogy.').join('\n');
 answers.push('ALLOW',eight,full);
 const fixed=await request(liveQuestion);assert.equal(missingOwners(fixed.answer,current).length,0);assert.equal(calls.length,3);
 const writer=JSON.parse(calls[1].messages[1].content);assert.equal(writer.leagueDirectory.length,12);assert.equal(writer.requiredOwners.length,12);assert.equal(writer.results[0].rows.length,12);assert.ok(writer.results[0].rows.every(x=>x.latest&&x.recent));
 const review=JSON.parse(calls[2].messages[1].content);assert.ok(review.issues.some(x=>x.includes('omitted required owners')));
 answers.push('ALLOW');const roster=await request('Who are the active owners',[{question:liveQuestion,answer:fixed.answer}]);assert.equal(missingOwners(roster.answer,current).length,0);assert.equal(calls.length,4);
 answers.push('ALLOW',eight,'OK');const fallback=await request(liveQuestion);assert.match(fallback.answer,/couldn’t produce a reliable complete set of comparisons/);assert.equal(missingOwners(fallback.answer,current).length,0);
 answers.push('');const direct=await request('Who are the active owners');assert.match(direct.answer,/12 active PHFFL owners/);assert.equal(answers.length,0);
 console.log('Worker integration: complete writer evidence, missing-owner repair, honest fallback, live-question follow-up and classifier recovery passed.');
}finally{unlinkSync(path);}

