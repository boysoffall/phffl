// Narrow, composable fast paths for clearly identifiable football intents. The
// model still handles ambiguous requests; history supplies identifiers, never facts.
export const CONTEXT_METRICS={
 teamSeason:'single completed PHFFL owner-season by regular-season points, with championship result',
 seasonRoster:'documented starters for this owner-season, regular season and postseason combined',
 titleGameLineup:'documented winning championship lineup and game result',
 leagueFacts:'verified PHFFL history and league features',
 hofBallot:'projected next PHFFL Hall of Fame eligible player rankings',
 defensiveHall:'permanent Defensive Legends franchise-seasons'
};
const clean=x=>String(x??'').normalize('NFKD').replace(/[\u2010-\u2015]/g,'-').replace(/[^a-zA-Z0-9]+/g,' ').trim().toLowerCase();
const yearRE=/\b20[0-9]{2}\b/g;
const escapeRE=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const yearsIn=s=>[...new Set((String(s).match(yearRE)||[]).map(Number))];
const metric=(m,extra={})=>({metric:m,scope:'all',...extra});
const fixed=(m,ref,extra={})=>metric(m,{owners:[ref.owner],from:ref.year,to:ref.year,...extra});
export function teamSeasonRefs(text,catalog){
 const value=clean(text),refs=[];
 for(const o of catalog?.owners||[]){
  const aliases=[o.name,o.team,o.alias].filter(x=>x&&clean(x).length>=5);
  for(const alias of aliases){
   const name=clean(alias),pattern=new RegExp('(?:^| )('+escapeRE(name)+')(?= |$)','g');
   for(const match of value.matchAll(pattern)){
    const at=match.index+match[0].length-match[1].length,end=at+name.length;
    const after=value.slice(end,end+42),before=value.slice(Math.max(0,at-28),at);
    const f=after.match(/^\s*(?:s\s+)?(20\d{2})\b/),b=before.match(/\b(20\d{2})\s*$/);
    const year=Number(f?.[1]||b?.[1]);if(year)refs.push({owner:o.name,year,at});
   }
  }
 }
 return [...new Map(refs.sort((a,b)=>a.at-b.at).map(r=>[r.owner+'|'+r.year,{owner:r.owner,year:r.year}])).values()];
}
export function contextPlan(question,catalog,anchor=null){
 const q=clean(question),prior=anchor?.question||'',answer=anchor?.answer||'';
 const refs=teamSeasonRefs(question,catalog),priorRefs=teamSeasonRefs(prior,catalog),answerRefs=teamSeasonRefs(answer.slice(0,1400),catalog);
 const pair=refs.length===2?refs:priorRefs.length===2?priorRefs:answerRefs.length===2?answerRefs:null;
 const singular=refs.length===1?refs[0]:priorRefs.length===1?priorRefs[0]:answerRefs.length===1?answerRefs[0]:null;
 const titleQuestion=/\b(?:win|won|winning|take|took|get|got|hoist|hoisted)\b.{0,45}\b(?:ship|championship|title|ring|trophy)\b/.test(q);
 if(titleQuestion&&/\b(?:both|either|neither|each of (?:the|those|these))\b/.test(q)&&pair)return {intent:'compare',queries:pair.map(r=>fixed('teamSeason',r,{group:'owner_year',limit:1}))};
 if(titleQuestion&&/\b(?:that team|his team|their team|he|she|they|that squad)\b/.test(q)&&singular)return {intent:'compare',queries:[fixed('teamSeason',singular,{group:'owner_year',limit:1})]};
 if(/\b(?:who (?:was|were|played|started) (?:on|for)|who did .{0,55} start|(?:team|roster|lineup) (?:look like|consist of)|roster|starting lineup)\b/.test(q)&&singular&&!/\b(?:current|drafted|trade|this season|this year|next|who owns)\b/.test(q)){
  const queries=[fixed('seasonRoster',singular,{group:'player',limit:25,phase:'all'})];
  if(catalog.championships?.some(c=>c.season===singular.year&&c.champion===singular.owner))queries.push(fixed('titleGameLineup',singular,{group:'player',limit:25,phase:'postseason'}));
  return {intent:'list',queries};
 }
 const singleSeason=/\b(?:single season|one season|season ever|season in (?:phffl|league) history|best ever season|greatest ever season|individual season|season record)\b/.test(q);
 const top=/\b(?:best|greatest|highest|most|top|record|dominant|dominance)\b/.test(q);
 const player=/\b(?:player|players|qb|rb|wr|te|quarterback|running back|wide receiver|tight end|kicker|defense|dst)\b/.test(q);
 if(top&&singleSeason&&player&&!/\b(?:team|owner|manager|trade|draft)\b/.test(q)){
  const position=/\b(?:qb|quarterback)\b/.test(q)?'QB':/\b(?:rb|running back)\b/.test(q)?'RB':/\b(?:wr|wide receiver)\b/.test(q)?'WR':/\b(?:te|tight end)\b/.test(q)?'TE':/\b(?:defense|dst)\b/.test(q)?'D/ST':/\bkicker\b/.test(q)?'K':null;
  const range=yearsIn(question),period=range.length===1?{from:range[0],to:range[0]}:Number.isInteger(catalog.latestCompletedYear)?{to:catalog.latestCompletedYear}:{};
  const args={group:'player_year',limit:5,...period,...(position?{position}:{})};
  const specific=/\bregular season\b/.test(q)?'regular':/\b(?:including|with) (?:playoffs|postseason)\b/.test(q)?'all':null;
  return {intent:'rank',queries:(specific?[specific]:['regular','all']).map(phase=>metric('playerPoints',{...args,phase}))};
 }
 const teamRanking=top&&/\b(?:teams?|squads?|rosters?)\b/.test(q)&&(singleSeason||/\b(?:phffl history|league history|all time|ever|across history|i e|ie|e g|eg|like the|for example)\b/.test(q)||(/\b(?:i m talking|i mean|instead)\b/.test(q)&&/\b(?:teams?|seasons?)\b/.test(clean(prior))));
 if(teamRanking&&!player){
  const example=/\b(?:i e|ie|e g|eg|for example|like the|such as)\b/.test(q),ys=yearsIn(question);
  const period=!example&&ys.length===1&&!/\b(?:history|ever|all time)\b/.test(q)?{from:ys[0],to:ys[0]}:{};
  return {intent:'rank',queries:[metric('teamSeason',{group:'owner_year',limit:/\b(?:top|teams|squads|rosters)\b/.test(q)?8:5,...period})]};
 }
 if(/\b(?:hall of fame|hof|the hall|inductees?)\b/.test(q)&&/\b(?:next|eligible|off season|ballot|who.{0,30}get in|most likely|under consideration)\b/.test(q)&&!/\bnfl hall of fame\b/.test(q)&&!/\b(?:defensive|defense|dst)\b/.test(q))return {intent:'rank',queries:[metric('hofBallot',{group:'player',limit:8})]};
 if(/\b(?:defensive legends|defen[cs]e hall of fame|dst hall of fame)\b/.test(q)&&!/\b(?:why|how|criteria|rules|eligible|next)\b/.test(q))return {intent:'list',queries:[metric('defensiveHall',{group:'player_year',limit:25})]};
 if(/\b(?:phffl|league)\b/.test(q)&&/\b(?:greatest|best| finest)\b/.test(q)&&/\b(?:known to man|in the world|of all time|ever|on earth|in existence|league ever|league of all time)\b/.test(q)&&!/\b(?:owner|team|season|player|trade|draft|score)\b/.test(q))return {intent:'general',queries:[metric('leagueFacts')]};
 return null;
}
const rn=x=>Math.round(x*100)/100;
const titleFor=(D,year)=>D.championships.find(t=>+t.season===year);
export function contextQuery(q,D,P,c,rankRows){
 const base=(rows,method,source,extra={})=>rankRows(rows,q,c,method,source,extra);
 if(q.metric==='teamSeason'){
  const exact=!!q.from&&q.from===q.to;
  const rows=D.seasons.flatMap(s=>{
   const year=+s.season,owner=s.owner,t=titleFor(D,year),wins=+s.wins,losses=+s.losses,ties=+s.ties||0,games=wins+losses+ties,points=+s.regular_season_points_for;
   if(!c.date(year)||!c.eligible(owner)||!games||!Number.isFinite(points)||(!exact&&!t))return [];
   const won=t?.champion===owner,runnerUp=t?.runner_up===owner;
   return [{owner,year,team:s.team_name,games,wins,losses,ties,points:rn(points),ppg:rn(points/games),winPct:rn(100*(wins+ties/2)/games),championshipResult:won?'champion':runnerUp?'runner-up':t?'did not win':'not yet verified',champion:t?.champion||null,runnerUp:t?.runner_up||null,value:points}];
  });
  const years=rows.map(x=>x.year);return base(rows,'Rank by verified regular-season total points, not championships or win percentage; completed seasons only unless an exact season is requested. Title history joined by owner and season.','#seasons',{period:years.length?[Math.min(...years),Math.max(...years)]:null});
 }
 if(q.metric==='seasonRoster'){
  if(!q.owners?.length||!q.from||q.from!==q.to)return base([],'Specify an owner and a single season.','#players',{status:'unsupported'});
  const rows=P.players.flatMap(p=>Object.entries(p.seasons?.[q.from]?.owners||{}).filter(([owner,x])=>c.eligible(owner)&&x.starts>0).map(([owner,x])=>({player:p.name,position:p.position,owner,year:q.from,starts:x.starts,points:x.points,value:x.points})));
  return base(rows,'Documented players started by this owner during the season (regular season and postseason, including consolation). Not proof of the complete roster or bench.','#players');
 }
 if(q.metric==='titleGameLineup'){
  const lineups=(P.championshipLineups||[]).filter(x=>x.year===q.from&&c.eligible(x.owner));
  const rows=lineups.flatMap(x=>x.starts.map(s=>({player:s.name,position:s.position,owner:x.owner,year:x.year,points:s.points,value:s.points})));
  return base(rows,'Documented winning championship lineup; not the full season roster.','#champions',{titleGames:lineups.map(x=>({year:x.year,champion:x.owner,runnerUp:x.opponent,score:x.score,opponentScore:x.opponentScore,complete:x.full}))});
 }
 if(q.metric==='leagueFacts'){
  const data={completedChampionships:D.championships.length,championshipWinningOwners:new Set(D.championships.map(x=>x.champion)).size,firstTitle:D.championships[0]?.season,latestTitle:D.championships.at(-1)?.season,individualHallMembers:P.hallOfFame?.members?.length,defensiveLegends:P.hallOfFame?.defensiveLegends?.members?.length,podcastEpisodes:D.podcast?.episodes?.length,tradeTribunal:!!P.tradeTribunal,rookieDraft:!!P.rookieDraft,pressArchive:true,comparison:'No data about other leagues; greatest is playful opinion.'};
  return base([{...data,value:data.completedChampionships}],'Verified league facts, not comparative global league data.','#home');
 }
 if(q.metric==='hofBallot'){
  const H=P.hallOfFame,last=H?.classes?.at(-1);if(!Number.isInteger(last?.through))return base([],'Next Hall class is not yet verified.','#players',{status:'unavailable'});
  const through=last.through+1,inducted=new Set([...(H.registryMembers||H.members||[]),...(H.suspendedMembers||[])].map(x=>x.id));
  const candidates=new Map((H.candidates||[]).map(x=>[x.id,x])),outlooks=new Map((H.outlookThrough<=through?H.outlooks||[]:[]).map(x=>[x.id,x]));
  const rows=P.players.flatMap(p=>{const n=p.nfl,o=outlooks.get(p.id),old=candidates.get(p.id);
   if(inducted.has(p.id)||!['QB','RB','WR','TE','K'].includes(p.position)||!n||['active','unverified'].includes(n.eligibility)||(!n.eligible&&!(n.eligibility==='waiting_period'&&Number.isInteger(n.lastSeason)&&n.lastSeason<=through-2))||(o?o.provisional!==false:!old))return [];
   const score=o?.score??old?.score;if(!Number.isFinite(score))return [];
   const seasons=Object.values(p.seasons).filter(s=>s.year<=through),starts=seasons.reduce((v,s)=>v+s.starts,0)+(p.legacy?.creditGames||0),points=seasons.reduce((v,s)=>v+s.points,0)+(p.legacy?.creditPoints||0);
   return [{player:p.name,position:p.position,year:through+1,score,value:score,starts,points,eligibility:n.eligible?'eligible now':'eligible after waiting period ends'}];
  });
  rows.sort((a,b)=>b.value-a.value||b.points-a.points||b.starts-a.starts||a.player.localeCompare(b.player));
  // The site ranks by score, then full adjusted points and adjusted starts.
  return {metric:q.metric,definition:CONTEXT_METRICS[q.metric],group:'player',scope:'all',phase:'all',period:[through+1,through+1],direction:'descending',eligibleCount:rows.length,rows:rows.slice(0,c.limit),newSeats:H.rules?.playersPerSeason||2,method:'Projection using the next-class retirement/waiting-period and career qualification rules. Existing permanent members excluded; not an official induction.',source:'#players'};
 }
 if(q.metric==='defensiveHall'){
  const rows=(P.hallOfFame?.defensiveLegends?.members||[]).map(m=>({player:m.name,year:m.season,inductionYear:m.inductionYear,points:m.points,ppg:m.ppg,starts:m.starts,pointsPercentile:m.pointsPercentile,ppgPercentile:m.ppgPercentile,championship:m.championship,championOwner:m.championOwner,titleGameStarter:m.titleGameStarter,value:m.points}));
  return base(rows,'Permanent franchise-season inductions. Eight regular-season starts; both 90th percentile, or both 85th with championship roster membership.','#players');
 }
 return null;
}
export function directContextAnswer(question,plan,results){
 const q=clean(question);
 if(plan.intent!=='compare'||!plan.queries.length||!plan.queries.every(x=>x.metric==='teamSeason'&&x.from===x.to&&x.owners?.length===1)||!/\b(?:win|won|get|got|take|took|hoist|hoisted)\b.{0,45}\b(?:ship|championship|title|ring|trophy)\b/.test(q))return '';
 if(results.some(r=>r.rows?.length!==1))return '';
 const rows=results.map(r=>r.rows[0]);if(rows.some(r=>r.championshipResult==='not yet verified'))return '';
 const winners=rows.filter(r=>r.championshipResult==='champion').length;
 const summary=rows.length===2?(winners===2?'Yep — both won it.':winners===1?'Nope — only one of them brought home the trophy.':'Nope — neither won the ship.'):(winners?'Yep — that team won it.':'Nope — that team did not win it.');
 const lines=rows.map(r=>'**'+r.year+' '+(r.team||r.owner)+' ('+r.owner+'):** '+(r.championshipResult==='champion'?'Champions'+(r.runnerUp?', beating '+r.runnerUp+' in the final.':'.'):r.championshipResult==='runner-up'?'Lost the championship to '+r.champion+'.':'Did not win; '+r.champion+' was champion.'));
 return summary+'\n\n'+lines.join('\n');
}

// No arbitrary text or instructions can pass this narrow grammar. Only use it when the
// remote topic classifier is unavailable, and still require a validated archive plan.
export function safeContextQuestion(question){
 const q=String(question??'').trim().toLowerCase().replace(/[?!.]+$/,'');
 return /^(?:what is|what's|who has|who had) the (?:best|highest scoring|greatest) single season (?:in (?:phffl|league) history )?(?:by (?:a|an) (?:player|qb|rb|wr|te|quarterback|running back|wide receiver|tight end|kicker|defense|dst)|by (?:any|one) player)$/.test(q)||/^(?:is )?(?:the )?phffl (?:the )?(?:greatest|best) (?:fantasy football|fantasy) league (?:known to man|ever|of all time|in the world)$/.test(q)||/^(?:did (?:both|either|neither) (?:teams|squads) win (?:a|the) (?:ship|title|championship)|who was on (?:his|her|their|that) team)$/.test(q);
}
export function verifiedPlayerSeasonAnswer(results){
 if(!results.length||!results.every(r=>r.metric==='playerPoints'&&r.group==='player_year'&&r.rows?.length&&Number.isFinite(r.rows[0].value)))return '';
 const lines=results.map(r=>{const x=r.rows[0];return '**'+x.player+' ('+x.year+')** — '+x.value.toLocaleString('en-US',{maximumFractionDigits:2})+' points '+(r.phase==='regular'?'in the regular season':r.phase==='all'?'including the postseason':'in the postseason')+'.';});
 return (results.length===2&&results[0].rows[0].player===results[1].rows[0].player?'Same player, two different seasons.\n\n':'')+lines.join('\n\n');
}
