// Lightweight deterministic checks: not a proof of prose correctness, but catch unsupported
// numerical claims, a missing/wrong ranked leader, and leaked internal metric identifiers.
// Only questionable drafts need another model call. A good draft is never discarded just
// because an optional editing call times out.
const norm=x=>String(x??'').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,' ').trim();
const numbers=s=>[...String(s??'').matchAll(/(?<![\p{L}\d])(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?![\p{L}\d])/gu)].map(m=>Number(m[0].replaceAll(',',''))).filter(Number.isFinite);
function collect(v,into){if(typeof v==='number'&&Number.isFinite(v)){into.add(v);into.add(Math.round(v));into.add(Math.round(v*10)/10);into.add(Math.round(v*100)/100);}else if(typeof v==='string'){for(const n of numbers(v))into.add(n);}else if(Array.isArray(v)){for(const x of v)collect(x,into);}else if(v&&typeof v==='object'){for(const x of Object.values(v))collect(x,into);}}
const includes=(text,term)=>term&&(' '+text+' ').includes(' '+norm(term)+' ');
function termsFor(row,catalog){
 const who=row?.player||row?.owner||row?.position||row?.champion||row?.year;
 if(who===undefined)return [];
 const identity=catalog?.owners?.find(o=>o.name===who);
 return [...new Set([who,String(who).split(' ').at(-1),identity?.alias,identity?.team].filter(Boolean))];
}
const COMPARE=/\b(?:cost|costs|caused|would have won|would've won|lost)\b.{0,75}\b(?:additional|extra|more|fewer|[0-9]+)\s+(?:wins?|games?)\b/i;
export function draftProblems(answer,plan,results,reference,catalog){
 if(!answer||answer.trim().length<7)return ['empty answer'];
 if(plan.queries.some(q=>/[a-z][A-Z]/.test(q.metric)&&answer.includes(q.metric)))return ['technical identifier'];
 const checked=results.filter(r=>Array.isArray(r.rows)&&r.rows.length>0&&r.metric!=='reference');
 if(!checked.length)return [];
 const errors=[],text=norm(answer);
 if(checked.some(r=>r.metric==='leagueFacts')&&(answer.trim().split(/\s+/).length>65||/\b(?:no other league|every other league|by every metric|objectively the greatest)\b/i.test(answer)))errors.push('banter should be brief and clearly subjective');
 if(checked.length===1&&plan.intent==='rank'&&Number.isFinite(checked[0].rows[0]?.value)){
  const r=checked[0],lead=r.rows[0],ties=r.rows.filter(x=>x.value===lead.value);
  if(!ties.some(row=>termsFor(row,catalog).some(t=>includes(text,t))&&(!['owner_year','player_year'].includes(r.group)||!row.year||includes(text,row.year))))errors.push('verified top-ranked result not named');
 }
 if(plan.intent==='rank'&&checked.length>1&&checked.every(r=>r.group==='player_year'&&r.metric==='playerPoints')){
  const stated=numbers(answer);
  for(const r of checked){const lead=r.rows[0],ties=r.rows.filter(x=>x.value===lead.value);if(!ties.some(row=>termsFor(row,catalog).some(t=>includes(text,t))&&includes(text,row.year)&&stated.some(n=>[row.value,Math.round(row.value),Math.round(row.value*10)/10,Math.round(row.value*100)/100].includes(n))))errors.push('missing verified player-season leader');}
 }
 // Permit values actually present in data, rounding, ordinal list numbers, date/coverage
 // strings, and associated reference material. Never derive hypothetical wins from points.
 const known=new Set();collect(checked,known);collect(reference,known);collect(catalog?.relations,known);collect(catalog?.coverage,known);collect(catalog?.latestYear,known);collect(catalog?.owners?.filter(o=>o.current).length,known);collect(catalog?.owners?.length,known);
 for(let i=1;i<=Math.min(60,Math.max(...checked.map(r=>r.rows.length),1));i++)known.add(i);
 for(const n of numbers(answer))if(!known.has(n)&&![...known].some(v=>Math.abs(v-n)<1e-7)){errors.push('unsupported numerical value '+n);break;}
 if(COMPARE.test(answer))errors.push('unsupported causal or counterfactual claim');
 if(/\b(?:no (?:underlying |documented )?(?:data|records|links)|data (?:simply )?(?:isn.t|is not) (?:there|available)|no owner data exists)\b/i.test(answer)&&checked.every(r=>r.status==='matched'||!r.status))errors.push('contradicts matching records');
 return errors;
}
function displayValue(r,row){
 if(!Number.isFinite(row.value))return '';
 const suffix=/percentage|win rate|efficiency/i.test(r.definition||'')?'%':'';
 return row.value.toLocaleString('en-US',{maximumFractionDigits:2})+suffix;
}
export function verifiedAnswer(results){
 const sections=results.filter(r=>r.rows?.length&&r.metric!=='reference').map(r=>{
  const rows=r.rows.slice(0,r.completeCohort||['seasonRoster','titleGameLineup','defensiveHall'].includes(r.metric)?25:12),label=r.definition||'Verified records',head='**'+label+'**'+(r.period?' ('+r.period.join('–')+')':'')+':';
  const lines=rows.map((x,i)=>{
   const name=x.owner&&x.player?x.player+' — '+x.owner:x.owner||x.player||x.position||x.champion||x.year||'Record';const who=x.year&&['player_year','owner_year'].includes(r.group)?x.year+' '+name:name;
   const val=displayValue(r,x);let extra='';
   if(Array.isArray(x.owners)&&x.owners.length&&r.group==='player')extra=' — '+x.owners.join(', ');
   else if(Number.isFinite(x.primaryByPoints)&&r.metric==='distinctPlayers')extra=' ('+x.primaryByPoints+' with primary starter-points credit)';
   else if(Number.isFinite(x.wins)&&Number.isFinite(x.losses))extra=' ('+x.wins+'–'+x.losses+(x.ties?'–'+x.ties:'')+')'+(x.championshipResult?' · '+x.championshipResult:'');
   else if(x.team)extra=' — '+x.team;
   return (i+1)+'. '+who+(val?' — '+val:'')+extra;
  });
  return head+'\n'+lines.join('\n')+(r.method?'\n\n'+r.method:'');
 });
 return sections.join('\n\n');
}
