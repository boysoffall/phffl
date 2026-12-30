// Server-only premium inference. Integer microdollars (USD 1 = 1,000,000).
export const PREMIUM_MODEL='gpt-6.2-sol';
export const MONTHLY_LIMIT=4_750_000, TOTAL_LIMIT=9_500_000;
export const monthlyKey=()=>new Date().toISOString().slice(0,7);
export function reservationFor(params){
 // UTF-8 byte count is a conservative upper bound on text tokens, plus framing headroom.
 const input=new TextEncoder().encode(JSON.stringify(params.messages)).length+512;
 const output=Math.max(1024,Math.min(4000,(params.max_tokens??params.max_completion_tokens??1000)+600));
 return {input,output,micros:input*2+output*10};
}
export function actualCost(usage){
 if(!Number.isSafeInteger(usage?.input_tokens)||!Number.isSafeInteger(usage?.output_tokens)||usage.input_tokens<0||usage.output_tokens<0)return null;
 // Do not assume caching discounts; budget for full standard input pricing.
 return usage.input_tokens*2+usage.output_tokens*10;
}
export function canReserve(month,total,amount,monthLimit=MONTHLY_LIMIT,totalLimit=TOTAL_LIMIT){
 return [month,total,amount,monthLimit,totalLimit].every(Number.isSafeInteger)&&month>=0&&total>=0&&amount>0&&month+amount<=monthLimit&&total+amount<=totalLimit;
}
export function responseText(r){
 return (r?.output||[]).filter(o=>o.type==='message').flatMap(o=>o.content||[]).filter(c=>c.type==='output_text'&&typeof c.text==='string').map(c=>c.text).join('\n').trim();
}
export async function premiumCall({key,quota,params,timeout,fetcher=fetch}){
 if(!key||timeout<1000)return {status:'disabled'};
 const reserved=reservationFor(params);let id;
 try{id=await quota.reservePremium(reserved.micros);}catch{return {status:'budget_unavailable'};}
 if(!id)return {status:'budget'};
 const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),timeout);
 // Never release a reservation after an ambiguous network/timeout failure: the API may still bill.
 try{
  const r=await fetcher('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},signal:controller.signal,body:JSON.stringify({model:PREMIUM_MODEL,input:params.messages,reasoning:{effort:'low'},max_output_tokens:reserved.output,store:false})});
  if(!r.ok){
   // Definitively rejected HTTP responses do not use generation tokens.
   if([400,401,403,404,429].includes(r.status))await quota.settlePremium(id,0).catch(()=>{});
   return {status:'http_'+r.status};
  }
  const result=await r.json();const actual=actualCost(result.usage);
  if(actual!==null)await quota.settlePremium(id,actual).catch(()=>{});
  const answer=responseText(result);
  if(!answer||result.status==='incomplete')return {status:'incomplete',micros:actual??reserved.micros};
  return {status:'ok',micros:actual??reserved.micros,model:typeof result.model==='string'?result.model:PREMIUM_MODEL,response:{response:answer}};
 }catch{return {status:'unknown',micros:reserved.micros};}finally{clearTimeout(timer);}
}

