// Bounded, per-request conversation memory. History is untrusted client data,
// never a data source or a persisted chat store. No additional inference calls.
export const MAX_HISTORY_TURNS=60;
export const MAX_EARLIER_SUMMARY=3000;
export const MAX_HISTORY_ANSWER=2400;
export const MAX_MODEL_MEMORY=12500;
const words=s=>String(s??'').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,' ').trim().split(/\s+/).filter(Boolean);
const STOP=new Set('the a an and to for in on of my me you your we our this that these those what who which when where how why about please again now is are was were be been have had has do did does can could would should so then but earlier first back previously said answer tell ask question owner owners league phffl'.split(' '));
const keywords=s=>[...new Set(words(s).filter(w=>w.length>=3&&!STOP.has(w)))];
const flat=s=>String(s??'').replace(/\s+/g,' ').trim();
// Extractive snippets retain the lead and the end, where coverage/caveats often occur.
export function excerpt(value,limit){
 const s=flat(value);if(s.length<=limit)return s;
 if(limit<24)return s.slice(0,limit);
 const head=Math.floor((limit-5)*.72),tail=limit-5-head;
 return s.slice(0,head).trimEnd()+' … '+s.slice(-tail).trimStart();
}
export function parseHistory(body,offTopic){
 const {history,earlierSummary,previousQuestion,recentQuestions}=body||{};
 if(history!==undefined){
  if(!Array.isArray(history)||history.length>MAX_HISTORY_TURNS||
    history.some(t=>!t||typeof t!=='object'||Array.isArray(t)||Object.keys(t).some(k=>k!=='question'&&k!=='answer')||typeof t.question!=='string'||!t.question.trim()||t.question.length>500||typeof t.answer!=='string'||t.answer.length>MAX_HISTORY_ANSWER))return null;
 }else if(recentQuestions!==undefined&&(!Array.isArray(recentQuestions)||recentQuestions.length>3||recentQuestions.some(x=>typeof x!=='string'||x.length>500)))return null;
 if(earlierSummary!==undefined&&(typeof earlierSummary!=='string'||earlierSummary.length>MAX_EARLIER_SUMMARY))return null;
 if(previousQuestion!==undefined&&(typeof previousQuestion!=='string'||previousQuestion.length>500))return null;
 // Compatibility with open tabs still running the older website script.
 const old=Array.isArray(recentQuestions)?recentQuestions.slice():[];
 if(previousQuestion&&old.at(-1)!==previousQuestion)old.push(previousQuestion);
 const turns=(history??old.map(question=>({question,answer:''}))).filter(t=>t.question.trim()&&!offTopic(t.question)).map(t=>({question:t.question.trim(),answer:t.answer.trim()}));
 return {turns,earlierSummary:typeof earlierSummary==='string'?earlierSummary:''};
}
function overlap(q,t){const qwords=keywords(q),qw=new Set(keywords(t.question)),aw=new Set(keywords(excerpt(t.answer,900)));return qwords.reduce((score,w)=>score+(qw.has(w)?4:0)+(aw.has(w)?1:0),0);}
export function selectAnchor(question,turns){
 if(!turns.length)return null;
 // An ordinary elliptical follow-up refers to the latest exchange.
 if(!/\b(?:earlier|previously|originally|first (?:question|answer|topic)|at the start|back to|return to|before that|you said|you mentioned|we talked about)\b/i.test(question))return turns.at(-1);
 if(/\b(?:first (?:question|answer|topic)|at the start)\b/i.test(question))return turns[0];
 let best=turns.at(-1),bestScore=-1;
 for(const t of [...turns].reverse()){const score=overlap(question,t);if(score>bestScore){best=t;bestScore=score;}}
 return best;
}
export function compactMemory(question,memory){
 const turns=memory.turns,anchor=selectAnchor(question,turns);
 if(!turns.length&&!memory.earlierSummary)return {anchor:null,questions:[],modelContext:''};
 // Include a small excerpt of every older exchange whenever it fits; then expand 
 // recent and topically relevant answers until the explicit context budget is reached.
 const context={earlierSummary:excerpt(memory.earlierSummary,1200)||undefined,conversation:turns.map(t=>({question:t.question,answer:excerpt(t.answer,130)}))};
 const size=()=>JSON.stringify(context).length;
 if(size()>MAX_MODEL_MEMORY){
  for(let i=0;i<context.conversation.length-6&&size()>MAX_MODEL_MEMORY;i++){context.conversation[i].answer=excerpt(turns[i].answer,55);context.conversation[i].question=excerpt(turns[i].question,180);}
 }
 if(size()>MAX_MODEL_MEMORY){
  const omit=[];while(context.conversation.length>6&&size()>MAX_MODEL_MEMORY-700){const t=context.conversation.shift();omit.push(t.question);}
  if(omit.length)context.earlierSummary=excerpt([context.earlierSummary,'Earlier topics: '+omit.join(' | ')].filter(Boolean).join(' '),1400);
 }
 if(size()>MAX_MODEL_MEMORY){context.earlierSummary=excerpt(context.earlierSummary,300);for(const t of context.conversation)t.answer=excerpt(t.answer,80);}
 // Keep recent answers in full if possible. Earlier related answers receive a larger extract.
 const offset=turns.length-context.conversation.length;
 const n=context.conversation.length;
 const relevance=[...Array(n).keys()].map(i=>overlap(question,turns[i+offset]));
 const rank=i=>(i>=n-5?100+i:0)+(turns[i+offset]===anchor?80:0)+5*relevance[i]+i/100;
 const priority=[...Array(n).keys()].sort((a,b)=>rank(b)-rank(a));
 for(const i of priority){
  const t=turns[i+offset],entry=context.conversation[i],target=i>=n-5?MAX_HISTORY_ANSWER:t===anchor?1600:relevance[i]>0?600:210;
  const proposed=t.answer.length<=target?t.answer:excerpt(t.answer,target),before=entry.answer;entry.answer=proposed;
  if(size()>MAX_MODEL_MEMORY){entry.answer=before;const budget=Math.max(0,MAX_MODEL_MEMORY-size()-16);if(budget>60){entry.answer=excerpt(t.answer,before.length+budget);if(size()>MAX_MODEL_MEMORY)entry.answer=before;}}
 }
 // Defensive final bound, including escaped JSON characters.
 while(size()>MAX_MODEL_MEMORY&&context.conversation.length>1)context.conversation.shift();
 const serialized=JSON.stringify(context);
 return {anchor,questions:turns.map(t=>t.question),modelContext:serialized.length<=MAX_MODEL_MEMORY?serialized:''};
}
