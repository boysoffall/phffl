// Privacy-minimized telemetry: random browser/session IDs, never raw IPs or personal identity.
export const SECTIONS=new Set(['home','standings','race-to-three','champions','owners','owner','divisions','rivalries','records','players','player','transactions','tribunal','drafts','podcast','press','press-issue-open','constitution','sources','assistant','other']);
const day=()=>new Date().toISOString().slice(0,10);
export function topicFor(q){
 const s=String(q).toLowerCase();
 for(const [label,re] of [['Trades',/\b(trades?|tribunal|transactions?|robbery|lopsided|waivers?)\b/],['Drafts',/\b(draft|rookie|picks?|steals?|busts?)\b/],['Championships',/\b(championship|champion|titles?|dynast(y|ies)|race to three|maroon|empire)\b/],['Owners & rankings',/\b(clutch|clutchest|lucky|luckiest|unlucky|unluckiest|overrated|underrated|underachiever|overachiever|owners?|managers?|winningest|worst|best|win percentage|active|current|former)\b/],['Standings & matchups',/\b(standings|matchups?|games?|scores?|wins?|losses?|records?|head.to.head|rivalry|rivalries|playoffs?)\b/],['Rules',/\b(rules?|constitution|scoring|dues|payout|division|toilet bowl)\b/],['Players & NFL',/\b(players?|nfl|quarterback|running back|wide receiver|tight end|start sit|qb|rb|wr|te)\b/],['Media',/\b(podcast|episode|newsletter|press)\b/]])if(re.test(s))return label;
 return 'Other football';
}
// Do not persist text containing obvious credentials or private disclosures.
// Pattern redaction is best effort, never a promise of full anonymization.
export function reviewText(value,max){
 let text=String(value??'').slice(0,max);
 if(/\b(?:password|passcode|api[ _-]?key|secret[ _-]?key|social security|ssn|bank account|credit card|home address|my address|my phone|my email|medical diagnosis|access token)\b/i.test(text))return null;
 text=text.replace(/https?:\/\/[^\s]+/gi,'[link removed]').replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,'[email removed]').replace(/(?:\+?1[-. ]?)?(?:\(\d{3}\)|\b\d{3})[-. ]?\d{3}[-. ]?\d{4}\b/g,'[number removed]').replace(/\b\d{3}[- ]\d{2}[- ]\d{4}\b/g,'[number removed]').replace(/\b(?:\d[ -]?){12,19}\b/g,'[number removed]');
 return text.trim();
}
export async function recordQuestion(db,info){
 const {status,question,answer,review,duration,neurons}=info;
 const topic=status==='rejected'?'Off-topic':topicFor(question);
 const measured=Number.isFinite(neurons);
 const statements=[db.prepare('INSERT INTO assistant_daily(day,status,topic,requests,duration_ms,neurons,measured) VALUES (?,?,?,1,?,?,?) ON CONFLICT(day,status,topic) DO UPDATE SET requests=requests+1,duration_ms=duration_ms+excluded.duration_ms,neurons=neurons+excluded.neurons,measured=measured+excluded.measured').bind(day(),status,topic,Math.max(0,Math.round(duration)),measured?neurons:0,measured?1:0)];
 if(status==='answered'&&review===true){
  const q=reviewText(question,500),a=reviewText(answer,2400);
  if(q&&a){
   const inference=JSON.stringify({answerModel:info.answerModel||null,answerMode:info.answerMode||'unknown',paidCalls:info.paidCalls||0,paidMicros:info.paidMicros||0,premiumFallback:info.premiumFallback||null});
   statements.push(db.prepare('INSERT INTO question_review(created_at,topic,question,answer,response_ms,neurons,inference) VALUES (?,?,?,?,?,?,?)').bind(new Date().toISOString(),topic,q,a,Math.round(duration),measured?neurons:null,inference));
  }
 }
 await db.batch(statements);
}
export const isAnonymousId=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
export async function recordSection(db,section,visitorId,sessionId){
 if(!SECTIONS.has(section))return;
 const date=day(),aggregate=db.prepare('INSERT INTO section_daily(day,section,views) VALUES (?,?,1) ON CONFLICT(day,section) DO UPDATE SET views=views+1').bind(date,section);
 if(section==='press-issue-open'||!isAnonymousId(visitorId)||!isAnonymousId(sessionId)){await aggregate.run();return;}
 await db.batch([aggregate,db.prepare('INSERT INTO visitor_activity(day,visitor_id,session_id,section,views) VALUES (?,?,?,?,1) ON CONFLICT(day,visitor_id,session_id,section) DO UPDATE SET views=views+1').bind(date,visitorId,sessionId,section)]);
}
export async function prune(db){const now=Date.now();await db.batch([db.prepare('DELETE FROM question_review WHERE created_at < ?').bind(new Date(now-30*86400000).toISOString()),db.prepare('DELETE FROM section_daily WHERE day < ?').bind(new Date(now-365*86400000).toISOString().slice(0,10)),db.prepare('DELETE FROM visitor_activity WHERE day < ?').bind(new Date(now-365*86400000).toISOString().slice(0,10)),db.prepare('DELETE FROM assistant_daily WHERE day < ?').bind(new Date(now-365*86400000).toISOString().slice(0,10))]);}

