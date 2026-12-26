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
 function toggle(busy){active=busy;send.disabled=busy;clear.disabled=busy;input.disabled=busy;send.textContent=busy?'Thinking…':'Ask ↗';}
 function count(){counter.textContent=`${input.value.length}/500`;}
 function restore(){transcript.replaceChildren(welcome.cloneNode(true));input.value='';conversation=[];count();input.focus();}
 clear.addEventListener('click',restore);
 transcript.addEventListener('click',e=>{const b=e.target.closest('.oracle-examples button');if(!b||active)return;input.value=b.textContent;count();form.requestSubmit();});
 input.addEventListener('input',count);input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();if(!active&&input.value.trim())form.requestSubmit();}});
 form.addEventListener('submit',async e=>{e.preventDefault();const question=input.value.trim();if(active||!question||question.length>500)return;input.blur();transcript.querySelector('.oracle-welcome')?.remove();append('You',question,'you');input.value='';count();toggle(true);const waiting=append('The Commissioner’s Assistant','Consulting the archives','oracle-loading');scrollToMessage(waiting);status.textContent='Retrieving league evidence…';
  try{const result=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question,...memoryPayload(),review:!!document.getElementById("oracle-review-notice")&&navigator.globalPrivacyControl!==true&&navigator.doNotTrack!=="1"}),signal:AbortSignal.timeout(65000)});const data=await result.json();waiting.remove();if(!result.ok){const retry=data.resetAt?` Reset: ${new Date(data.resetAt).toLocaleString()}.`:'';scrollToMessage(append('The Commissioner’s Assistant',(data.error||'The Commissioner’s Assistant is temporarily unavailable.')+retry,'error'));status.textContent='Please try again later.';return;}
   const msg=append('The Commissioner’s Assistant',data.answer||'No answer returned. Try again.');if(!data.refused&&data.answer)conversation.push({question,answer:String(data.answer).slice(0,2400)});if(Array.isArray(data.sources)&&data.sources.length){const row=document.createElement('div');row.className='oracle-sources';const span=document.createElement('span');span.textContent='Supporting records:';row.append(span);for(const href of [...new Set(data.sources.map(s=>s.href))]){if(!Object.hasOwn(labels,href))continue;const link=document.createElement('a');link.href='index.html'+href;link.textContent=labels[href];row.append(link);}msg.append(row);}if(data.asOf){const date=new Date(data.asOf);if(!Number.isNaN(+date)){const stamp=document.createElement('div');stamp.className='oracle-sources';stamp.textContent='Archive as of '+date.toLocaleDateString();msg.append(stamp);}}scrollToMessage(msg);status.textContent=Number.isInteger(data.remaining)?`${data.remaining} questions remaining for this connection today`:'PHFFL & fantasy football questions only';
  }catch{waiting.remove();scrollToMessage(append('The Commissioner’s Assistant','The Commissioner’s Assistant could not connect. Please try again in a moment.','error'));status.textContent='Connection unavailable.';}finally{toggle(false);}
 });
})();
