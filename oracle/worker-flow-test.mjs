import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs';
import {describe,parsePlan,groundPeriod,executePlan} from './analyst.mjs';
import {buildEvidence} from './evidence.mjs';
const load=n=>JSON.parse(readFileSync(new URL('../public/'+n+'.json',import.meta.url)));
const D=load('data'),P=load('players'),H=load('draft-history');
const src=readFileSync(new URL('./worker.mjs',import.meta.url),'utf8');
const path=new URL('./.worker-flow-mock.mjs',import.meta.url);
writeFileSync(path,src.replace("import { DurableObject } from 'cloudflare:workers';","class DurableObject {}"));
try{
 const {default:worker}=await import(path);
 const calls=[];let settled;
 const quota={reserve:async()=>({ok:true,id:'test',day:'2026-12-26',remaining:19}),settle:async(...args)=>{settled=args;}};
 const archive={catalog:async()=>describe(D,P,H),analyze:async(raw,q,previous,recent,answer)=>{const parsed=parsePlan(raw,D);if(!parsed)return {invalid:true};const plan=groundPeriod(parsed,q,D);const results=executePlan(plan,D,P,H);const ref=plan.queries.some(q=>q.metric==='reference')?buildEvidence(q,D,P,H,previous,recent,answer):null;return {plan,results,reference:ref?.text||'',sources:[{href:'#sources',label:'coverage'}],asOf:D.asOf};}};
 const answers=[
  'ALLOW',
  JSON.stringify({intent:'rank',queries:[{metric:'benchGapPerGame',scope:'current'}]}),
  JSON.stringify({intent:'rank',queries:[{metric:'benchGap',scope:'current',from:2026,to:2026,limit:5}]}),
  'Jake Meyer. He lost 2 wins due to his lineup.',
  'Jake Meyer left 363.6 points unused in 2026. Max PF includes taxi players, so it measures hindsight potential rather than pure start/sit skill. That bench needs a scoreboard.'
 ];
 const env={QUOTA:{getByName:()=>quota},ARCHIVE:{getByName:()=>archive},AI:{run:async(model,args)=>{calls.push({model,args});const content=answers.shift();assert(content!==undefined);return {choices:[{message:{content}}],usage:{neurons:20}};}}};
 const response=await worker.fetch(new Request('https://example.test/ask',{method:'POST',headers:{Origin:'https://phffl.com','Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'},body:JSON.stringify({question:'What about just this season? Give me the top five by points left on the bench.',history:[{question:'Who has left most points on bench per game?',answer:'Nathan Pierce.'}]})}),env,{waitUntil(){}});
 assert.equal(response.status,200);const body=await response.json();assert(body.answer.includes('363.6'));assert(!body.answer.includes('2 wins'));assert.equal(calls.length,5);assert.equal(settled[2],100);
 assert(calls[2].args.messages[0].content.includes('reviewing an earlier candidate plan'));
 assert(calls[3].args.messages[1].content.includes('"value":363.6'));
 assert(calls[4].args.messages[0].content.includes('final fact-checking editor'));
 assert(calls[4].args.messages[1].content.includes('lost 2 wins'));
 // A prior confident false absence cannot survive a corrected relational plan.
 const ask=async(question,history=[])=>worker.fetch(new Request('https://example.test/ask',{method:'POST',headers:{Origin:'https://phffl.com','Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'},body:JSON.stringify({question,history})}),env,{waitUntil(){}});
 const correctedHof={intent:'rank',queries:[{metric:'distinctPlayers',scope:'all',group:'owner',credit:'started',playerCohort:'hof',limit:5}]};
 answers.push('ALLOW',JSON.stringify({intent:'rank',queries:[{metric:'playerTitles',scope:'all',group:'owner'}]}),JSON.stringify(correctedHof),'Taylor Malcom started 21 PHFFL Hall of Famers.','Taylor Malcom started 21 of the inducted players, with primary points credit for 7. The Godfather has enough inductees to open his own wing.');
 const hofResponse=await ask('What owner has produced the most HOF players',[{question:'Do we know which owners started HOF members?',answer:'There are no links in the archive.'}]);const hof=await hofResponse.json();
 assert.equal(hofResponse.status,200);assert.match(hof.answer,/Taylor Malcom/);assert.match(hof.answer,/21/);assert(calls[8].args.messages[1].content.includes('"primaryByPoints":7'));
 // Empty relation result must stop before generation; no response implies a database-wide absence.
 answers.push('ALLOW',JSON.stringify({intent:'rank',queries:[{metric:'distinctPlayers',playerCohort:'hof',credit:'started',phase:'postseason',scope:'all'}]}),'OK');
 const unsupported=await ask('Which Hall of Fame players started a particular postseason matchup?');const limitation=await unsupported.json();
 assert.equal(unsupported.status,200);assert.match(limitation.answer,/does not mean the underlying player or owner records are missing/);assert.equal(answers.length,0);
 // Invalid JSON has a bounded repair path.
 answers.push('ALLOW','not valid JSON',JSON.stringify(correctedHof),'OK','Taylor Malcom has started 21 Hall of Famers.','Taylor Malcom has started 21 PHFFL Hall of Famers.');
 const repair=await ask('Who has started the most Hall of Famers?');assert.match((await repair.json()).answer,/21/);assert.equal(answers.length,0);
 console.log('Full production handler mock passed: scope, plan, review/correct, verified computation, generate, fact-check, response, quota settlement.');
}finally{unlinkSync(path);}
