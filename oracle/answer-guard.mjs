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
export function draftProblems(answer,plan,results,reference,catalog,question=''){
 if(!answer||answer.trim().length<7)return ['empty answer'];
 if(plan.queries.some(q=>/[a-z][A-Z]/.test(q.metric)&&answer.includes(q.metric)))return ['technical identifier'];
 const checked=results.filter(r=>Array.isArray(r.rows)&&r.rows.length>0&&r.metric!=='reference');
 if(!checked.length)return [];
 const errors=[],text=norm(answer);
 const outlook=checked.find(r=>r.metric==='championshipOutlook');
 if(outlook){
  const allowed=new Set(outlook.rows.map(r=>r.owner));
  const named=outlook.rows.some(r=>termsFor(r,catalog).some(t=>includes(text,t))||includes(text,r.team));
  if(!named||answer.split(/\s+/).length>125||catalog?.owners?.some(o=>!allowed.has(o.name)&&includes(text,o.name)))errors.push('championship pick must name an actual contender and avoid unrelated owners');
  if(!outlook.confirmedWinner&&!/\b(?:pick|taking|lean|favor|favour|think|going with|give|edge|call|prediction|like|would|my money|i m on|i m picking)\b/i.test(answer))errors.push('explicit subjective championship pick required');
 }
 if(checked.some(r=>r.metric==='leagueFacts')&&(answer.trim().split(/\s+/).length>65||/\b(?:no other league|every other league|by every metric|objectively the greatest)\b/i.test(answer)))errors.push('banter should be brief and clearly subjective');
 if(checked.length===1&&plan.intent==='rank'&&Number.isFinite(checked[0].rows[0]?.value)){
  const r=checked[0],lead=r.rows[0],ties=r.rows.filter(x=>x.value===lead.value);
  if(!ties.some(row=>termsFor(row,catalog).some(t=>includes(text,t))&&(!['owner_year','player_year'].includes(r.group)||!row.year||includes(text,row.year))))errors.push('verified top-ranked result not named');
 }
 if(checked.length===1&&plan.intent==='rank'){
  const r=checked[0],lead=r.rows[0];
  if(r.rankTarget&&Number.isFinite(lead.rank)){
   const stated=numbers(answer);
   if(!stated.includes(lead.rank)||!stated.includes(lead.rankedOwners)||(lead.tied>1&&!/\b(?:tie|tied|joint|shared)\b/i.test(answer)))errors.push('missing rank, population or tie');
  }
  const count=String(question).match(/\btop\s+(\d+|five|ten|three|twenty)\b/i)?.[1],requested=Number(count)||({five:5,ten:10,three:3,twenty:20}[count?.toLowerCase()]);
  if(requested&&r.rows.length>=Math.min(requested,r.eligibleCount)&&r.rows.slice(0,requested).some(row=>!termsFor(row,catalog).some(t=>includes(text,t))||(['owner_year','player_year','year'].includes(r.group)&&row.year&&!includes(text,row.year))))errors.push('requested ranked list omitted entries');
  if(r.metric==='draftMissRate'&&r.group==='year'&&r.rows.filter(row=>row.value===lead.value).some(row=>!includes(text,row.year)))errors.push('omitted tied draft class');
  if(r.metric==='teamSeason'&&r.teamOutcome==='nonChampion'&&/\b(?:champions?|won the (?:ship|title|championship))\b/i.test(answer)&&!termsFor(lead,catalog).some(t=>includes(text,t)))errors.push('non-champion result not named');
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
export function verifiedAnswer(results,question=''){
 const r=results.length===1?results[0]:null,lead=r?.rows?.[0],list=/\b(?:top\s+(?:\d+|five|ten|three|twenty)|list|rankings|leaders)\b/i.test(question),fmt=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:2}),period=r?.period?.join('–');
 if(lead&&r.rankTarget&&Number.isFinite(lead.rank))return '**'+lead.owner+' is '+(lead.tied>1?'tied for ':'')+'No. '+lead.rank+' of '+lead.rankedOwners+'** by '+r.definition+' ('+period+'). '+lead.wins+'–'+lead.losses+' in '+(r.phase==='regular'?'the regular season':r.phase==='all'?'all games, including consolation':'the postseason, including consolation')+'.';
 if(lead&&r.metric==='teamSeason'){
  const unit=r.teamSort==='ppg'?' PPG':r.teamSort==='wins'?' wins':r.teamSort==='winPct'?'% win rate':' points';
  const row=x=>x.year+' '+(x.team||x.owner)+' ('+x.owner+') — '+fmt(x.value)+unit+', '+x.wins+'–'+x.losses;
  const gap=r.teamOutcome==='missedPlayoffs'?'Best verified consolation-bracket team: ':'';
  const quip=r.teamOutcome==='nonChampion'?' All that scoring and no maroon jacket to show for it.':r.teamOutcome==='missedPlayoffs'?' That is a brutal way to end up in the Toilet Bowl.':'';
  return gap+(list?r.rows.map((x,i)=>(i+1)+'. **'+row(x)+'**').join('\n'):'**'+row(lead)+'**.'+quip)+(r.teamOutcome==='missedPlayoffs'?'\n\nOlder ESPN championship-bracket membership is not separately verified.':'');
 }
 if(lead&&r.metric==='draftMissRate'&&r.group==='year'){
  const ties=r.rows.filter(x=>x.value===lead.value),label=x=>x.year+' — '+x.misses+' of '+x.graded+' busts ('+fmt(x.missRate)+'%)';
  return (list?r.rows.map((x,i)=>(i+1)+'. '+label(x)).join('\n'):'**'+ties.map(x=>label(x)).join('; ')+'**'+(ties.length>1?' are tied for the worst bust rate.':' has the worst bust rate.')+' That draft board belongs in the evidence locker.')+'\n\nOnly fully scored, non-provisional documented classes qualify. Miss and No starts count as busts.';
 }
 if(lead&&!list&&r.group==='owner'&&['wins','losses','winPct'].includes(r.metric)){
  const tied=r.rows.filter(x=>x.value===lead.value),names=tied.map(x=>x.owner).join(' and '),unit=r.metric==='winPct'?'% win rate':' '+r.metric;
  return '**'+names+'** '+(tied.length>1?'are tied at':'—')+' '+fmt(lead.value)+unit+' ('+lead.wins+'–'+lead.losses+'). '+(r.phase==='regular'?'Regular season':r.phase==='all'?'All games, including consolation':'Postseason, including consolation')+'; documented '+period+'.';
 }

 const sections=results.filter(r=>r.rows?.length&&r.metric!=='reference').map(r=>{
  const rows=r.rows.slice(0,list?25:r.completeCohort||['seasonRoster','titleGameLineup','defensiveHall'].includes(r.metric)?25:12),label=r.definition||'Verified records',head='**'+label+'**'+(r.period?' ('+r.period.join('–')+')':'')+':';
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

