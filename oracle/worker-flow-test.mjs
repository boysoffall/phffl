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
 const answers=[];
 const env={QUOTA:{getByName:()=>quota},ARCHIVE:{getByName:()=>archive},AI:{run:async(model,args)=>{calls.push({model,args});const content=answers.shift();assert(content!==undefined,'unexpected model call');return {choices:[{message:{content}}],usage:{neurons:20}};}}};
 const ask=async(question,history=[],stream=false)=>worker.fetch(new Request('https://example.test/ask',{method:'POST',headers:{Origin:'https://phffl.com','Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1',...(stream?{Accept:'application/x-ndjson'}:{})},body:JSON.stringify({question,history,premiumNotice:!!env.OPENAI_API_KEY})}),env,{waitUntil(){}});
 const correctHof={intent:'rank',queries:[{metric:'distinctPlayers',scope:'all',group:'owner',credit:'started',playerCohort:'hof',limit:5}]};
 const hofQuestion='What owner has produced the most HOF players';
 const hofDraft='Taylor Malcom started 21 PHFFL Hall of Famers. The Godfather has enough inductees to open his own wing.';
 answers.push('ALLOW',JSON.stringify(correctHof),hofDraft);
 const response=await ask(hofQuestion,[],true);
 assert.match(response.headers.get('Content-Type'),/x-ndjson/);
 const reader=response.body.getReader(),decoder=new TextDecoder();
 const first=await reader.read();assert.equal(JSON.parse(decoder.decode(first.value).trim()).stage,'connected');
 let raw='';while(true){const r=await reader.read();if(r.done)break;raw+=decoder.decode(r.value,{stream:true});}raw+=decoder.decode();
 const events=raw.trim().split('\n').map(JSON.parse),stages=events.filter(e=>e.type==='progress').map(e=>e.stage);
 assert.deepEqual(stages,['understanding','archive','planning','calculating','writing','checking','finishing']);
 const final=events.at(-1);assert.equal(final.status,200);assert.equal(final.data.answer,hofDraft);assert.equal(calls.length,3);assert.equal(settled[2],60);
 // A wrong number gets an optional edit, without adding an extra call for ordinary answers.
 answers.push('ALLOW',JSON.stringify(correctHof),'Taylor Malcom started 9999 PHFFL Hall of Famers.',hofDraft);
 const reviewed=await ask(hofQuestion);assert.equal((await reviewed.json()).answer,hofDraft);assert.equal(calls.length,7);assert.equal(settled[2],80);
 // A failed or invalid optional edit falls back to real computed results, not a penalty.
 answers.push('ALLOW',JSON.stringify(correctHof),'Taylor Malcom started 9999 PHFFL Hall of Famers.','OK');
 const backup=await ask(hofQuestion);const backupBody=await backup.json();assert.match(backupBody.answer,/Taylor Malcom — 21/);assert.doesNotMatch(backupBody.answer,/9999|delay.of.game/i);
 // Misrouted HOF query triggers plan review rather than an unsupported absence assertion.
 answers.push('ALLOW',JSON.stringify({intent:'rank',queries:[{metric:'playerTitles',scope:'all',group:'owner'}]}),JSON.stringify(correctHof),hofDraft);
 const fixed=await ask(hofQuestion,[{question:'Do we know which owners started HOF members?',answer:'There are no links in the archive.'}]);assert.equal((await fixed.json()).answer,hofDraft);
 // Unsupported relations stop before generation.
 answers.push('ALLOW',JSON.stringify({intent:'rank',queries:[{metric:'distinctPlayers',playerCohort:'hof',credit:'started',phase:'postseason',scope:'all'}]}),'OK');
 const unsupported=await ask('Which Hall of Fame players started a particular postseason matchup?');assert.match((await unsupported.json()).answer,/does not mean the underlying player or owner records are missing/);
 answers.push('ALLOW','not valid JSON',JSON.stringify(correctHof),hofDraft);
 const repaired=await ask(hofQuestion);assert.equal((await repaired.json()).answer,hofDraft);
 assert.equal(answers.length,0);
 // Premium writing/planning use the dedicated paid route; classifier is still free.
 env.OPENAI_API_KEY='mock-secret';quota.reservePremium=async()=> 'mock-id';quota.settlePremium=async()=>{};
 const realFetch=globalThis.fetch;try{
 const paid=[JSON.stringify(correctHof),hofDraft];
 globalThis.fetch=async()=>Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:paid.shift()}]}],usage:{input_tokens:1000,output_tokens:100}});
 answers.push('ALLOW');const premium=await ask(hofQuestion);assert.equal((await premium.json()).answer,hofDraft);assert.equal(paid.length,0);
 quota.reservePremium=async()=>null;answers.push('ALLOW',JSON.stringify(correctHof),hofDraft);const free=await ask(hofQuestion);assert.equal((await free.json()).answer,hofDraft);
 assert.equal(answers.length,0);
 }finally{globalThis.fetch=realFetch;delete env.OPENAI_API_KEY;}
 console.log('Production handler: normal 3-call path, NDJSON stages/result, legacy JSON, conditional review, computed fallback, plan correction, unsupported relations, invalid-plan repair and quota settlement passed.');
}finally{unlinkSync(path);}
