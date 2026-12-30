import assert from 'node:assert/strict';
import {reviewText,topicFor,recordQuestion,recordSection,SECTIONS,isAnonymousId} from './telemetry.mjs';
import admin from './admin.mjs';
assert.equal(topicFor('Who won the worst trade?'),'Trades');
assert.equal(reviewText('my password is private',500),null);
assert.equal(reviewText('example@sample.com',500),'[email removed]');
assert(!reviewText('Call 515-555-0100',500).includes('515'));
const captured=[];const db={prepare(sql){return {bind(...params){return {sql,params,run:async()=>captured.push({sql,params})}}}},async batch(stmts){captured.push(...stmts);return []}};
await recordQuestion(db,{status:'answered',question:'Who are current owners?',answer:'The owners are listed in the archive.',review:true,duration:12,neurons:3,answerModel:'gpt-6.2-sol',answerMode:'generated',paidCalls:2,paidMicros:1000});
assert.equal(captured.length,2);assert.equal(captured[1].params[2],'Who are current owners?');assert.deepEqual(JSON.parse(captured[1].params[6]),{answerModel:'gpt-6.2-sol',answerMode:'generated',paidCalls:2,paidMicros:1000,premiumFallback:null});
captured.length=0;await recordQuestion(db,{status:'answered',question:'Who won?',answer:'Check records.',review:false,duration:5,neurons:0});assert.equal(captured.length,1);
captured.length=0;await recordQuestion(db,{status:'rejected',question:'private off topic',answer:'No.',review:true,duration:4,neurons:0});assert.equal(captured.length,1);assert(!JSON.stringify(captured).includes('private off topic'));
captured.length=0;await recordSection(db,'tribunal');assert.equal(captured.length,1);assert(SECTIONS.has('tribunal'));
const v='11111111-1111-4111-8111-111111111111',s='22222222-2222-4222-8222-222222222222';assert(isAnonymousId(v));assert(!isAnonymousId('not-an-id'));captured.length=0;await recordSection(db,'home',v,s);assert.equal(captured.length,2);assert.equal(captured[1].params[1],v);captured.length=0;await recordSection(db,'press-issue-open',v,s);assert.equal(captured.length,1);
const req=new Request('https://phffl-analytics.example/');let res=await admin.fetch(req,{ACCESS_AUD:'expected'},{});
assert.equal(res.status,403);assert(!await res.text().then(s=>s.includes('Question & answer review')));
res=await admin.fetch(req,{ACCESS_AUD:'expected'},{access:{aud:'wrong',getIdentity:async()=>({email:'test@example.com'})}});assert.equal(res.status,403);
const results=[{results:[{count:3}]},{results:[{status:'answered',requests:1,duration:1000,neurons:10,measured:1}]},{results:[{topic:'Owners & rankings',count:1}]},{results:[{section:'home',count:3}]},{results:[{day:'2026-12-26',views:3,asks:1}]},{results:[{created_at:'2026-12-26T16:00:00Z',topic:'Owners',question:'<script>test</script>',answer:'<img src=x>',response_ms:1000,neurons:10}]},{results:[{count:1}]},{results:[{visitors:2,visits:3,new_visitors:1,returning_visitors:1,tracked_views:5}]},{results:[{section:'home',count:2}]},{results:[{day:'2026-12-26',visitors:2,visits:3}]}];
const auth={access:{aud:'expected',getIdentity:async()=>({email:'test@example.com'})}};
res=await admin.fetch(req,{ACCESS_AUD:'expected',ANALYTICS:{...db,batch:async()=>results}},auth);assert.equal(res.status,200);const html=await res.text();assert(html.includes('PHFFL Analytics'));assert(html.includes('Unique browsers'));assert(html.includes('1.50 per browser'));assert(html.includes('&lt;script&gt;test&lt;/script&gt;'));assert(!html.includes('<img src=x>'));assert(res.headers.get('Cache-Control').includes('no-store'));console.log('Analytics retention/consent, section traffic and fail-closed admin tests passed.');

const {readFileSync}=await import('node:fs');const {runInNewContext}=await import('node:vm');
const script=readFileSync(new URL('../public/analytics.js',import.meta.url),'utf8'),storage=new Map(),sent=[];let sequence=0,clock=1000000000;
const localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
function browser(href,flags={}){
 const handlers={},location=new URL(href);const testDate={now:()=>clock};
 runInNewContext(script,{URL,location,localStorage,Date:testDate,history:{state:null,replaceState(){}},navigator:{userAgent:'Firefox',...flags},crypto:{randomUUID:()=>String(++sequence).padStart(8,'0')+'-1111-4111-8111-111111111111'},document:{head:{append(){}},getElementById:()=>null,createElement:()=>({setAttribute(){}}),addEventListener(){ }},window:{addEventListener:(k,v)=>handlers[k]=v},fetch:(_,o)=>{sent.push(JSON.parse(o.body));return Promise.resolve();}});
 return {location,handlers};
}
browser('https://phffl.com/');browser('https://phffl.com/#records');assert.equal(sent[0].visitorId,sent[1].visitorId);assert.equal(sent[0].sessionId,sent[1].sessionId);clock+=1800001;browser('https://phffl.com/#players');assert.equal(sent[0].visitorId,sent[2].visitorId);assert.notEqual(sent[0].sessionId,sent[2].sessionId);
browser('https://phffl.com/?phffl_analytics=off');browser('https://phffl.com/#home');assert.equal(sent.length,3);browser('https://phffl.com/?phffl_analytics=on');assert.equal(sent.length,4);assert.notEqual(sent[0].visitorId,sent[3].visitorId);
browser('https://phffl.com/',{webdriver:true});browser('https://phffl.com/',{globalPrivacyControl:true});assert.equal(sent.length,4);console.log('Browser ID, session expiry, opt-out, GPC and automated-browser exclusion tests passed.');

