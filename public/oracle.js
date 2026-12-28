'use strict';
(() => {
 const API='https://phffl-oracle.phffl-league.workers.dev/ask';
 const form=document.getElementById('oracle-form'),input=document.getElementById('oracle-question'),send=document.getElementById('oracle-send'),transcript=document.getElementById('oracle-transcript'),status=document.getElementById('oracle-status'),counter=document.getElementById('oracle-count'),clear=document.getElementById('oracle-clear');
 const welcome=transcript.firstElementChild.cloneNode(true);let active=false,conversation=[];
 const labels={'#sources':'Data coverage','#owners':'Owner records','#records':'Record book','#rivalries':'Rivalries & scores','#seasons':'Season archive','#champions':'Champions','#dynasties':'Race to Three','#tribunal':'Trade Tribunal','#transactions':'Transactions','#drafts':'Draft room','#players':'Player Hall of Fame','#constitution':'Constitution','#divisions':'Divisions','#podcast':'Podcast archive'};
 // Keep every successful exchange in this open tab. Send full recent exchanges
 // and compact extracts of older answers; no user-linked server chat identifier.
 function clip(text,budget){const s=String(text??'');if(s.length<=budget)return s;const head=Math.floor((budget-5)*.7);return s.slice(0,head)+' … '+s.slice(-(budget-5-head));}
 function memoryPayload(){
  const oldest=conversation.slice(0,-60),last=conversation.slice(-60);
  const history=last.map((t,i)=>({question:t.question,answer:i>=last.length-6?t.answer:clip(t.answer,450)}));
  let earlierSummary=oldest.length?clip(oldest.map(t=>'Q: '+clip(t.question,120)+' A: '+clip(t.answer,150)).join(' | '),3000):undefined;
  // Bound payload size in bytes even for unusually long Unicode-rich exchanges.
  while(history.length>6&&new TextEncoder().encode(JSON.stringify({history,earlierSummary})).length>88000){const t=history.shift();earlierSummary=clip([earlierSummary,'Q: '+clip(t.question,120)+' A: '+clip(t.answer,150)].filter(Boolean).join(' | '),3000);}
  return {history,earlierSummary};
 }
 function scrollToMessage(msg){requestAnimationFrame(()=>msg.scrollIntoView({block:'start',behavior:'auto'}));}
 function safeText(node,text){const bits=String(text).split(/(\*\*[^*\n]+\*\*)/g);for(const bit of bits){if(bit.startsWith('**')&&bit.endsWith('**')){const b=document.createElement('strong');b.textContent=bit.slice(2,-2);node.append(b);}else node.append(document.createTextNode(bit));}}
 function append(who,text,cls=''){const wrap=document.createElement('article');wrap.className='oracle-message '+cls;const title=document.createElement('h3');title.textContent=who;const bubble=document.createElement('div');bubble.className='oracle-bubble';if(cls==='you')bubble.textContent=text;else safeText(bubble,text);wrap.append(title,bubble);transcript.append(wrap);return wrap;}
 const progressLabels={connecting:'Connecting to the Commissioner’s Office',connected:'Question received',understanding:'Understanding your question',archive:'Checking the league archives',planning:'Choosing the right stats',calculating:'Running the numbers',rechecking:'Double-checking the records',writing:'Writing the verdict',checking:'Checking the receipts',finishing:'Finishing up'};
 function createProgress(){
  const msg=append('The Commissioner’s Assistant','','oracle-loading'),bubble=msg.querySelector('.oracle-bubble');bubble.setAttribute('aria-busy','true');
  const head=document.createElement('div');head.className='oracle-progress-head';
  const dot=document.createElement('span');dot.className='oracle-progress-dot';dot.setAttribute('aria-hidden','true');
  const label=document.createElement('strong');label.textContent=progressLabels.connecting;
  const time=document.createElement('span');time.className='oracle-progress-time';time.setAttribute('aria-hidden','true');time.textContent='0s';
  head.append(dot,label,time);
  const bar=document.createElement('div');bar.className='oracle-progress-track';bar.setAttribute('aria-hidden','true');bar.append(document.createElement('span'));
  const steps=document.createElement('ul');steps.className='oracle-progress-steps';
  const note=document.createElement('div');note.className='oracle-progress-note';note.textContent='Working on your answer…';
  bubble.append(head,bar,steps,note);
  const start=performance.now(),done=[];let current='connecting';
  const timer=setInterval(()=>{const seconds=Math.floor((performance.now()-start)/1000);time.textContent=seconds+'s';if(seconds>=12)note.textContent='Still working — some comparisons take a little longer.';},1000);
  function update(stage){if(!Object.hasOwn(progressLabels,stage)||stage===current)return;if(!['connecting','connected'].includes(current)){done.push(current);steps.replaceChildren(...done.slice(-3).map(k=>{const li=document.createElement('li');li.textContent=progressLabels[k];return li;}));}current=stage;label.textContent=progressLabels[stage];status.textContent=progressLabels[stage]+'…';}
  return {msg,update,stop:()=>clearInterval(timer)};
 }
 async function readResponse(response,onProgress){
  if(!response.headers.get('Content-Type')?.includes('application/x-ndjson')||!response.body)return {status:response.status,ok:response.ok,data:await response.json()};
  const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='',final;
  function line(raw){if(!raw.trim())return;const event=JSON.parse(raw);if(event.type==='progress')onProgress(event.stage);else if(event.type==='result'&&Number.isInteger(event.status)&&event.data)final={status:event.status,ok:event.status>=200&&event.status<300,data:event.data};}
  try{while(true){const {done,value}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});let i;while((i=buffer.indexOf('\n'))!==-1){line(buffer.slice(0,i));buffer=buffer.slice(i+1);}if(buffer.length>100000)throw Error('Response too large');if(final){await reader.cancel();return final;}}buffer+=decoder.decode();if(buffer.trim())line(buffer);if(!final)throw Error('Incomplete response');return final;}finally{reader.releaseLock();}
 }
 function toggle(busy){active=busy;send.disabled=busy;clear.disabled=busy;input.disabled=busy;send.textContent=busy?'Thinking…':'Ask ↗';}
 function count(){counter.textContent=`${input.value.length}/500`;}
 function restore(){transcript.replaceChildren(welcome.cloneNode(true));input.value='';conversation=[];count();input.focus();}
 clear.addEventListener('click',restore);
 transcript.addEventListener('click',e=>{const b=e.target.closest('.oracle-examples button');if(!b||active)return;input.value=b.textContent;count();form.requestSubmit();});
 input.addEventListener('input',count);input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();if(!active&&input.value.trim())form.requestSubmit();}});
 form.addEventListener('submit',async e=>{e.preventDefault();const question=input.value.trim();if(active||!question||question.length>500)return;input.blur();transcript.querySelector('.oracle-welcome')?.remove();append('You',question,'you');input.value='';count();toggle(true);const pending=createProgress(),waiting=pending.msg;scrollToMessage(waiting);status.textContent=progressLabels.connecting+'…';
  try{const response=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/x-ndjson'},body:JSON.stringify({question,...memoryPayload(),premiumNotice:document.getElementById('oracle-review-notice')?.textContent.includes('OpenAI')===true,review:!!document.getElementById("oracle-review-notice")&&navigator.globalPrivacyControl!==true&&navigator.doNotTrack!=="1"}),signal:AbortSignal.timeout(65000)});const result=await readResponse(response,pending.update),data=result.data;pending.stop();waiting.remove();if(!result.ok){const retry=data.resetAt?` Reset: ${new Date(data.resetAt).toLocaleString()}.`:'';scrollToMessage(append('The Commissioner’s Assistant',(data.error||'The Commissioner’s Assistant is temporarily unavailable.')+retry,'error'));status.textContent='Please try again later.';return;}
   const msg=append('The Commissioner’s Assistant',data.answer||'No answer returned. Try again.');if(!data.refused&&data.answer)conversation.push({question,answer:String(data.answer).slice(0,2400)});if(Array.isArray(data.sources)&&data.sources.length){const row=document.createElement('div');row.className='oracle-sources';const span=document.createElement('span');span.textContent='Supporting records:';row.append(span);for(const href of [...new Set(data.sources.map(s=>s.href))]){if(!Object.hasOwn(labels,href))continue;const link=document.createElement('a');link.href='index.html'+href;link.textContent=labels[href];row.append(link);}msg.append(row);}if(data.asOf){const date=new Date(data.asOf);if(!Number.isNaN(+date)){const stamp=document.createElement('div');stamp.className='oracle-sources';stamp.textContent='Archive as of '+date.toLocaleDateString();msg.append(stamp);}}scrollToMessage(msg);status.textContent=Number.isInteger(data.remaining)?`${data.remaining} questions remaining for this connection today`:'PHFFL & fantasy football questions only';
  }catch{waiting.remove();scrollToMessage(append('The Commissioner’s Assistant','The Commissioner’s Assistant could not connect. Please try again in a moment.','error'));status.textContent='Connection unavailable.';}finally{pending.stop();toggle(false);}
 });
})();

