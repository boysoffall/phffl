// Deterministic owner analytics. The model never selects a leader or computes a statistic.
const normalize=s=>String(s??'').toLowerCase().replace(/%/g,' percentage ').normalize('NFKD').replace(/[’']s\b/g,'').replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const pct=(w,l,t)=>w+l+t?100*(w+t/2)/(w+l+t):null;
const f=n=>Number.isFinite(n)?n.toFixed(1):'unknown';
const f2=n=>Number.isFinite(n)?n.toFixed(2):'unknown';
const trophyLine=(t,n)=>t+' title'+(t===1?'':'s')+' in '+n+' documented final'+(n===1?'':'s');
const record=r=>r?String(r.wins)+'–'+r.losses+(r.ties?'–'+r.ties:''):'no recorded games';
const scoreMargin=g=>Math.abs(Math.round((Number(g.sa)-Number(g.sb))*100)/100);
const validGame=g=>g.a&&g.b&&g.sa!=null&&g.sb!=null&&Number.isFinite(Number(g.sa))&&Number.isFinite(Number(g.sb));
const gameWinner=g=>[g.a,g.b].includes(g.winner)?g.winner:Number(g.sa)>Number(g.sb)?g.a:Number(g.sb)>Number(g.sa)?g.b:null;
function recordOf(gs,name){
 let wins=0,losses=0,ties=0;
 for(const g of gs){const w=gameWinner(g);if(w===name)wins++;else if(w)losses++;else ties++;}
 return {wins,losses,ties,games:wins+losses+ties,winPct:pct(wins,losses,ties)};
}
const sortBy=(rows,key,low=false)=>[...rows].sort((a,b)=>(low?a[key]-b[key]:b[key]-a[key])||b.games-a.games||a.owner.localeCompare(b.owner));
const lowWords=/\b(least|lowest|lower|worst|fewest|bottom|losingest|unluckiest|unlucky|underachiev\w*|chok\w*|overrated)\b/;
const highWords=/\b(most|highest|higher|best|top|winningest|luckiest|lucky|overachiev\w*|underrated)\b/;
const nonOwner=/\b(trade|trades|draft|drafts|rookie|rookies|player|players|quarterback|qb|rb|wr|te|nfl|waivers?|lineup|start sit|super bowl|touchdown|touchdowns)\b/;
const otherScope=/\b(head to head|against|versus|vs|single game|single week|week \d+|since|before|after|excluding|except|at least|minimum|not including)\b/;
const currentScope=/\b(active|current|remaining|existing|present day)\s+(?:league\s+)?(?:owners?|managers?|teams?)\b|\b(?:active|current)\b.{0,20}\b(?:only|owners|managers)\b|\b(?:still|currently) in (?:the )?league\b/;
const historicalScope=/\b(all time|ever|all historically|past and present|current and former|former and current|league history|phffl history|in history|all owners|all league owners)\b/;
const formerScope=/\b(former|retired|past|ex)\s+(?:league\s+)?(?:owners?|managers?|teams?)\b/;
export function analyticsScope(question){
 const q=normalize(question);
 return currentScope.test(q)?'current':historicalScope.test(q)?'all':formerScope.test(q)?'former':null;
}
function intent(q){
 if(nonOwner.test(q)||otherScope.test(q))return null;
 const low=lowWords.test(q);
 // Subjective metrics are separate from career winning percentage.
 if(/\b(clutch|clutchest|chok\w*|pressure|big game\w*|big game player|big game owner)\b/.test(q))return {kind:'clutch',low:low||/\bnot clutch\b/.test(q)};
 if(/\b(lucky|luckiest|unlucky|unluckiest|luck|underachiev\w*|overachiev\w*|overrated|underrated)\b/.test(q)){
  const opposite=/\b(underrated|underachiev\w*|unlucky|unluckiest)\b/.test(q);
  return {kind:'luck',low:opposite||(!/\b(overrated|overachiev\w*)\b/.test(q)&&low),framing:/\b(overrated|underrated)\b/.test(q)?'reputation':/\b(underachiev\w*|overachiev\w*)\b/.test(q)?'achievement':'luck'};
 }
 const post=/\b(playoffs?|postseason)\b/.test(q),close=/\b(close|tight|nail biters?|one score)\b/.test(q);
 if(close&&/\b(wins?|losses?|record|win percentage|win rate|win pct|winning percentage|best|worst|most|least)\b/.test(q)&&!post)return {kind:'close',low};
 if(post&&/\b(wins?|losses?|record|win percentage|win rate|win pct|winning percentage|best|worst|most|least)\b/.test(q))return {kind:/\b(?:most|fewest|highest|lowest) (?:postseason |playoff )?wins\b|\b(?:playoff|postseason) wins\b/.test(q)&&! /\b(percentage|rate|pct)\b/.test(q)?'postwins':'post',low};
 if(/\b(win percentage|winning percentage|win rate|win pct|win loss percentage)\b/.test(q))return {kind:'winPct',low};
 if(/\b(?:most|highest|fewest|least)\s+(?:career |regular season )?losses\b/.test(q))return {kind:'losses',low:/\b(fewest|least)\b/.test(q)};
 if(/\b(?:most|highest|fewest|least)\s+(?:career |regular season )?wins\b|\bwinningest\b/.test(q))return {kind:'wins',low:/\b(fewest|least)\b/.test(q)};
 if(/\b(?:most|highest|fewest|least|lowest)\s+(?:career |regular season )?points\b/.test(q))return null; // Point totals use the existing evidence pathway.
 if(/\b(?:most|highest|fewest|least)\s+(?:career )?(?:championships|titles)\b/.test(q))return {kind:'titles',low:/\b(fewest|least)\b/.test(q)};
 if(/\b(?:worst|best|losingest)\b/.test(q)&&/\b(owners?|managers?|teams?)\b/.test(q)&&! /\b(championship|title|season|points|scores|league finish|trade|draft|record year)\b/.test(q))return {kind:'winPct',low,subjective:true};
 return null;
}
export function metricIntent(question,previous=[]){
 const q=normalize(question);let v=intent(q);if(v)return v;
 if(nonOwner.test(q)||otherScope.test(q))return null;
 const dependent=/^(?:and\b|what about\b|how about\b|among\b|only\b|those\b|of those\b|which of\b|yes but\b|ok\b|okay\b|so\b|then\b|but\b|why\b|how so\b|what if\b|back to\b|go back\b|return to\b|earlier\b)|\b(?:him|her|them|their|they|those|that owner|that ranking|he|she|his|hers|earlier|previously|originally|first question|first answer|you said|you mentioned)\b/.test(q);
 if(!dependent||q.length>220)return null;
 // A fresh, explicit metric always wins. Borrow a metric only for a genuine elliptical follow-up.
 const old=[...previous].reverse().map(x=>intent(normalize(x))).find(Boolean);
 if(!old)return null;
 if(lowWords.test(q)||highWords.test(q))return {...old,low:lowWords.test(q)};
 return old;
}
function regularRecord(o,D,year){
 const s=year?D.seasons.find(r=>r.owner===o.owner_name&&Number(r.season)===year):o;
 const wins=Number(s?.wins),losses=Number(s?.losses),ties=Number(s?.ties??0),games=wins+losses+ties;
 if(!s||!Number.isFinite(games)||games<=0||(!year&&!(Number(o.seasons_with_full_records)>0)))return null;
 return {wins,losses,ties,games,winPct:pct(wins,losses,ties),points:Number(year?s.regular_season_points_for:o.points_for),recordedSeasons:year?1:Number(o.seasons_with_full_records)||0};
}
function allPlay(games){
 const buckets=new Map(),out=new Map();
 for(const g of games){if(g.phase!=='Regular'||!validGame(g))continue;const k=g.year+':'+g.week;const row=buckets.get(k)||{ scores:new Map(),games:[],duplicate:false };for(const [n,s] of [[g.a,Number(g.sa)],[g.b,Number(g.sb)]]){if(row.scores.has(n))row.duplicate=true;row.scores.set(n,s);}row.games.push(g);buckets.set(k,row);}
 for(const row of buckets.values()){
  // Exclude incomplete/duplicated slates so every owner's expectation is comparable.
  if(row.duplicate||row.scores.size!==12||row.games.length!==6)continue;
  for(const g of row.games){const win=gameWinner(g);for(const [name,score] of [[g.a,Number(g.sa)],[g.b,Number(g.sb)]]){
    let exp=0;for(const [other,s] of row.scores){if(name===other)continue;exp+=score>s?1:score===s?0.5:0;}exp/=row.scores.size-1;
    const r=out.get(name)||{games:0,actual:0,expected:0};r.games++;r.actual+=win===name?1:win?0:0.5;r.expected+=exp;out.set(name,r);
  }}
 }
 return out;
}
const headlines={
 clutch:['When the lights get bright, this is the owner nobody wants to see on the other sideline.','When the lights get bright, somebody starts looking for the dimmer switch.'],
 luck:['Some owners collect wins. This one has been collecting favorable matchups.','The schedule has been treating this owner like a punching bag.'],
 winPct:['That record deserves a warning label.','The standings basement has been getting a little too comfortable.'],
 wins:['That is a mountain of W’s.','The win column could use a little renovation.'],
 losses:['The loss column has been working overtime.','That is a refreshingly short loss column.'],
 post:['The postseason résumé is doing the talking.','The postseason résumé could use some polish.'],
 postwins:['The postseason résumé is doing the talking.','The postseason win column is looking awfully quiet.'],
 close:['This owner knows how to survive a nail-biter.','Those nail-biters have been getting the better of this owner.'],
 titles:['The trophy case has receipts.','The trophy case is still waiting for some company.']
};
export function analyticRanking(question,D,ownerNames=[],previous=[],year=0,options={}){
 const q=normalize(question),v=metricIntent(question,previous);if(!v)return null;
 // No owner-specific statistics for a matched NFL player unless the question explicitly targets league owners.
 if(options.playerMatched&&!ownerNames.length&&!/\b(owners?|managers?|phffl|league)\b/.test(q))return null;
 if(/\b(nfl|fantasy football players|how to|what is clutch|define clutch)\b/.test(q))return null;
 if(!ownerNames.length&&!/\b(who|which|rank|ranking|best|worst|highest|lowest|most|least|list|show|owners?|managers?|players? in phffl|what about|how about|why|how so|among|only)\b/.test(q))return null;
 const scope=analyticsScope(question)||previous.slice().reverse().filter(p=>{const old=intent(normalize(p));return !old||old.kind===v.kind;}).map(analyticsScope).find(Boolean)||'current';
 const members=D.owners.filter(o=>scope==='all'||(scope==='current'?o.membership_status==='Current':o.membership_status!=='Current'));
 // Named former owners can still be described; they cannot enter active-owner rankings.
 const allOwners=D.owners.filter(o=>members.includes(o)||ownerNames.includes(o.owner_name));
 const games=D.games.filter(g=>(!year||Number(g.year)===year)&&validGame(g));
 const ap=v.kind==='luck'?allPlay(games):new Map();
 const rows=allOwners.map(o=>{
   const name=o.owner_name,regular=regularRecord(o,D,year),ownerGames=games.filter(g=>g.a===name||g.b===name);
   const post=recordOf(ownerGames.filter(g=>g.phase==='Postseason'),name);
   const close=recordOf(ownerGames.filter(g=>g.phase==='Regular'&&scoreMargin(g)<=10),name);
   const finals=D.championships.filter(c=>(!year||Number(c.season)===year)&&(c.champion===name||c.runner_up===name));
   const titles=finals.filter(c=>c.champion===name).length;
   const luck=ap.get(name)||{games:0,actual:0,expected:0};
   return {owner:name,membership:o.membership_status,team:o.current_team,recordedSeasons:regular?.recordedSeasons||0,regular,post,close,titles,finals:finals.length,luck,
     clutch:post.games>=10&&close.games>=10?0.6*post.winPct+0.4*close.winPct:null,
     luckMargin:luck.games>=30?100*(luck.actual-luck.expected)/luck.games:null};
 });
 const score=r=>v.kind==='clutch'?r.clutch:v.kind==='luck'?r.luckMargin:v.kind==='post'?r.post.games>=10?r.post.winPct:null:v.kind==='postwins'?r.post.games?r.post.wins:null:v.kind==='close'?r.close.games>=10?r.close.winPct:null:v.kind==='titles'?r.titles:r.regular?.[v.kind];
 const metricName={clutch:'estimated clutch index',luck:'record above/below all-play expectation',post:'recorded postseason win percentage (including consolation)',postwins:'recorded postseason wins (including consolation)',close:'win percentage in regular-season games within 10 points',winPct:'regular-season win percentage',wins:'regular-season wins',losses:'regular-season losses',titles:'recorded championships'}[v.kind];
 const sample=r=>v.kind==='clutch'?r.post.games+r.close.games:v.kind==='luck'?r.luck.games:v.kind==='post'||v.kind==='postwins'?r.post.games:v.kind==='close'?r.close.games:r.regular?.games||0;
 const eligible=rows.filter(r=>members.some(o=>o.owner_name===r.owner)&&Number.isFinite(score(r))).map(r=>({...r,value:score(r),games:sample(r),wins:r.regular?.wins??null,losses:r.regular?.losses??null,ties:r.regular?.ties??null,winPct:r.regular?.winPct??null,points:r.regular?.points??null}));
 const ranked=sortBy(eligible,'value',v.low),leader=ranked[0];
 const tied=leader?ranked.filter(r=>Math.abs(r.value-leader.value)<1e-9):[];
 const scopeLabel=scope==='current'?'current PHFFL owners':scope==='former'?'former PHFFL owners':'all historically documented PHFFL owners';
 const period=year?String(year):'career archive';
 const show=r=>{
  if(v.kind==='clutch')return r.clutch===null?`${r.owner}: insufficient sample (${r.post.games} postseason, ${r.close.games} close regular-season games)`:`${r.owner}: ${f(r.clutch)} clutch index; postseason ${record(r.post)} (${f(r.post.winPct)}%), close regular-season games ${record(r.close)} (${f(r.close.winPct)}%); ${trophyLine(r.titles,r.finals)}.`;
  if(v.kind==='luck')return r.luckMargin===null?`${r.owner}: insufficient complete weekly slates (${r.luck.games} games)`:`${r.owner}: ${r.luck.actual} actual win-equivalents vs ${f(r.luck.expected)} expected over ${r.luck.games} games (${r.luckMargin>=0?'+':''}${f2(r.luckMargin)} percentage points).`;
  if(v.kind==='post'||v.kind==='postwins')return `${r.owner}: ${record(r.post)} over ${r.post.games} postseason games (${f(r.post.winPct)}%); ${trophyLine(r.titles,r.finals)}.`;
  if(v.kind==='close')return `${r.owner}: ${record(r.close)} over ${r.close.games} close games (${f(r.close.winPct)}%).`;
  if(v.kind==='titles')return `${r.owner}: ${r.titles} recorded championship${r.titles===1?'':'s'}; ${r.finals} documented finals.`;
  return r.regular?`${r.owner}: ${record(r.regular)} (${f2(r.regular.winPct)}%), ${r.regular.games} recorded regular-season games across ${r.regular.recordedSeasons} season${r.regular.recordedSeasons===1?'':'s'}.`:`${r.owner}: no recovered win–loss record; unknown, not zero.`;
 };
 let method=v.kind==='clutch'?'My definition of clutch: 60% recorded postseason win rate + 40% win rate in regular-season games decided by 10 points or fewer (unresolved ties count half). Minimum 10 games in each sample. Postseason includes consolation; championships and finals add context, not points to the index. This is an analytical take, not an official league award.':v.kind==='luck'?'All-play expectation compares each weekly score with the other 11 scores; actual minus expected wins, divided by games, is the schedule-outcome gap. Unresolved ties count half. Only complete 12-owner regular-season slates; minimum 30 games. It measures schedule outcomes, not skill, reputation or proof of luck.':v.kind==='post'?'Minimum 10 recorded postseason games; ties count half. The archive includes consolation, so this is not a championship-bracket-only ranking.':v.kind==='postwins'?'All recorded postseason games, including consolation.':v.kind==='close'?'Minimum 10 recorded regular-season games decided by 10 points or fewer. Unresolved ties count half.':v.kind==='titles'?'Championships use the documented trophy records.':'Ties count half; missing win–loss history is unknown, not zero. This is regular-season performance, not a measure of clutch play.';
 if(v.subjective)method='Using win percentage as a proxy for overall performance, not an official best/worst owner award. '+method;
 if(v.kind==='luck'&&v.framing==='reputation')method='Using record versus scoring expectation as a proxy for over/underrated performance; the database does not measure reputation. '+method;
 const direction=v.low?'lowest':'highest';
 const subjectRows=rows.filter(r=>ownerNames.includes(r.owner));
 let answer;
 if(subjectRows.length){
  const checks=subjectRows.map(r=>{const place=ranked.findIndex(x=>x.owner===r.owner);return show(r)+(place>=0?` Rank ${ranked.filter(x=>v.low?x.value<ranked[place].value:x.value>ranked[place].value).length+1} of ${ranked.length} (${direction} first).`:' Not eligible for this ranking.');});
  const compare=leader&&!subjectRows.some(r=>r.owner===leader.owner)&&(/\b(lower|higher|least|lowest|highest|most|worst|best|compare|rank)\b/.test(q)||subjectRows.length>1)?'\n\nFor comparison, the '+direction+' '+metricName+' among '+scopeLabel+' is '+show(leader):'';
  answer=(/\b(?:not recorded|how did you know|no record)\b/.test(q)?'**That record is documented.**':'**Here are the verified numbers.**')+'\n\n'+checks.join('\n\n')+compare+'\n\n'+method+' '+ranked.length+' eligible owners have records for this measure.';
  if(/\b(?:but|originally|said|though|thought|not recorded|how did|then how|are you sure|wrong)\b/.test(q))answer+=' If an earlier answer contradicted these numbers, that earlier answer was wrong.';
 }else if(!leader){
  answer=`I don't have enough eligible ${period} data to rank ${scopeLabel} by ${metricName}. ${method}`;
 }else{
  const name=tied.map(r=>r.owner).join(' and ');
  const top=ranked.slice(0,3).filter(r=>!tied.some(t=>t.owner===r.owner));
  const verdict=v.kind==='clutch'?`${name} ${tied.length>1?'are tied as':'is my pick for the'} ${v.low?'least':'most'} clutch among ${scopeLabel} (${period}).`:`${name} ${tied.length>1?'are tied for':'has'} the ${direction} ${metricName} among ${scopeLabel} (${period}).`;
  answer=`**${verdict}** ${headlines[v.kind][v.low?1:0]}\n\n${tied.map(show).join('\n')}`;
  if(top.length&&/^(clutch|luck|post|close)$/.test(v.kind))answer+='\n\nOther contenders:\n'+top.map(r=>'- '+show(r)).join('\n');
  answer+='\n\n'+method+` Compared ${ranked.length} eligible owner${ranked.length===1?'':'s'}.`;
 }
 const compact=r=>({owner:r.owner,membership:r.membership,games:r.games,wins:r.wins,losses:r.losses,ties:r.ties,winPct:r.winPct,points:r.points,titles:r.titles,value:r.value,...(v.kind==='clutch'?{post:r.post,close:r.close,finals:r.finals}:v.kind==='luck'?{luck:r.luck}:v.kind==='post'||v.kind==='postwins'?{post:r.post}:v.kind==='close'?{close:r.close}:{})});
 return {directAnswer:answer,ranking:{scope:scope.toUpperCase()+' owners',period,metric:metricName,direction:direction+' first',eligibleCount:ranked.length,leader:leader?compact(leader):null,ranking:ranked.map(compact),rule:method},verifiedRanking:v.kind==='winPct'&&!subjectRows.length&&leader?{summary:answer,owner:leader.owner,direction,scope:scopeLabel,winPct:leader.winPct,games:leader.games}:null};
}
