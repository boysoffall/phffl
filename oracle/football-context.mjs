import {ownerRefs} from './owner-context.mjs';
// Narrow, composable fast paths for clearly identifiable football intents. The
// model still handles ambiguous requests; history supplies identifiers, never facts.
export const CONTEXT_METRICS={
 championshipOutlook:'current PHFFL championship matchup and contender season performance; subjective forecast, not odds',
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
// Match historical franchise labels and owner names, ignoring optional "The".
 // A name reused by multiple owners resolves only when the season disambiguates it.
const aliasKey=s=>clean(s).replace(/^the /,'');
export function teamSeasonRefs(text,catalog){
 const value=clean(text),index=new Map(),matches=[];
 const add=(name,owner,year=null,priority=1)=>{
  const alias=aliasKey(name);if(alias.length<3||!owner)return;
  if(!index.has(alias))index.set(alias,[]);
  index.get(alias).push({owner,year,priority});
 };
 for(const o of catalog?.owners||[]){
  add(o.name,o.name,null,4);add(o.alias,o.name,null,3);add(o.team,o.name,null,2);
  const names=clean(o.name).split(' ');add(names[0],o.name,null,1);add(names.at(-1),o.name,null,1);
 }
 for(const t of catalog?.teamSeasons||[])add(t.team,t.owner,+t.year,5);
 for(const [alias,candidates] of index){
  const pattern=new RegExp('(?:^| )((?:the )?'+escapeRE(alias)+')(?= |$)','g');
  for(const m of value.matchAll(pattern)){
   const at=m.index+m[0].length-m[1].length,end=at+m[1].length;
   const before=value.slice(Math.max(0,at-36),at),after=value.slice(end,end+44);
   const b=before.match(/\b(20\d{2})\s*(?:season\s+)?$/);
   const f=after.match(/^\s*(?:s\s+)?(?:(?:team|squad|roster|season)\s+)?(?:in\s+|from\s+|of\s+)?(20\d{2})\b/);
   const year=Number(f?.[1]||b?.[1]);if(!year)continue;
   const valid=candidates.filter(x=>x.year===null||x.year===year);
   if(!valid.length)continue;
   const priority=Math.max(...valid.map(x=>x.priority));
   const owners=[...new Set(valid.filter(x=>x.priority===priority).map(x=>x.owner))];
   if(owners.length===1)matches.push({owner:owners[0],year,at,end,priority});
  }
 }
 // Prefer a whole, canonical name over an overlapping given name or surname.
 // Prefer the historical label when a current team name was reused by someone else.
 matches.sort((a,b)=>b.priority-a.priority||(b.end-b.at)-(a.end-a.at)||a.at-b.at);
 const accepted=[];for(const x of matches)if(!accepted.some(y=>x.at<y.end&&y.at<x.end))accepted.push(x);
 return [...new Map(accepted.sort((a,b)=>a.at-b.at).map(r=>[r.owner+'|'+r.year,{owner:r.owner,year:r.year}])).values()];
}
const titleQuestion=q=>! /\b(?:career|all time|all time titles|most championships|more championships|total titles)\b/.test(q)&&(/\b(?:win|won|winning|take|took|get|got|hoist|hoisted)\b.{0,45}\b(?:ship|championship|title|ring|trophy)\b/.test(q)||/\b(?:were|was|are)\b.{0,35}\bchampions?\b/.test(q)||/\bchampionships?\b.{0,20}\b(?:win|won|winner)\b/.test(q));
const simpleCompare=q=>/\b(?:compare|versus|vs|which.{0,30}(?:better|stronger|more dominant|more points|higher|more wins|bigger margin|better record)|who.{0,30}(?:better|more dominant|scored more|more wins|higher ppg)|how (?:do|did|does) .{0,40} stack up)\b/.test(q)&&!/\b(?:drafts?|trades?|players?|rosters?|lineups?|injur(?:y|ies)|schedule|luck|clutch|max pf|potential|points allowed|defense|postseason|playoff|against each other|head to head|what if)\b/.test(q);
// Narrow follow-up parser: preserve the user's metric, not numbers from an earlier reply.
const listLimit=q=>{const n=q.match(/\btop (\d+|five|ten|three|twenty)\b/)?.[1];return n?Math.max(1,Math.min(25,Number(n)||({five:5,ten:10,three:3,twenty:20}[n]))):null;};
const shortFollow=q=>/^(?:what about|how about|and|who has the least|who has the most|what if|same|only|where does)\b/.test(q);
function ownerMention(q,catalog){
 const exact=ownerRefs(q,catalog);if(exact.length)return exact;
 const words=clean(q).split(' '),matches=(catalog.owners||[]).filter(o=>words.includes(clean(o.name).split(' ')[0])||words.includes(clean(o.name).split(' ').at(-1)));
 return matches.length===1?[matches[0].name]:[];
}
const winMetric=q=>/\b(?:win percentage|win pct|win rate)\b/.test(q)?'winPct':/\b(?:wins|victories|winningest)\b/.test(q)?'wins':null;
const phaseOf=q=>/\b(?:including|with|all games|regular and) (?:the )?(?:playoffs|postseason|consolation)\b|\ball games\b/.test(q)?'all':/\b(?:postseason|playoff) (?:wins|record|only)\b/.test(q)?'postseason':/\bregular season\b/.test(q)?'regular':null;
const scopeOf=q=>/\b(?:active|current) (?:owners?|managers?|members?)\b/.test(q)?'current':/\b(?:former|retired) (?:owners?|managers?)\b/.test(q)?'former':/\b(?:all time|history|ever|all owners)\b/.test(q)?'all':null;
export function rankingContextPlan(question,catalog,turns=[]){
 const q=clean(question),latest=turns.slice(-6).map(t=>clean(t.question)),prev=latest.at(-1)||'',isFollow=shortFollow(q)||/\b(?:the list|same list|that ranking|from a ppg perspective|from a points per game perspective)\b/.test(q),limit=listLimit(q);
 const classRank=/\b(?:rookie draft|draft class|rookie class|rookie drafts)\b/.test(q)&&/\b(?:worst|worse|best|busts|misses|steals|lowest|highest|rank|top)\b/.test(q)&&!/\b(?:owner|manager|individual|player|pick [0-9]|selection|his|her)\b/.test(q);
 if(classRank){const rate=/\b(?:busts|misses)\b/.test(q)||/\b(?:worst|worse)\b/.test(q)&&!/\b(?:average|grade|score)\b/.test(q),best=/\b(?:best|highest)\b/.test(q)&&!rate;
  return {intent:'rank',queries:[metric(rate?'draftMissRate':/\bsteals\b/.test(q)?'draftSteals':'draftScore',{group:'year',direction:rate||best||/\bsteals\b/.test(q)?'desc':'asc',limit:limit||5})]};}
 const outcome=/\b(?:miss(?:ed|es|ing)? (?:the )?playoffs|did not make (?:the )?playoffs|never made (?:the )?playoffs)\b/.test(q)?'missedPlayoffs':/\b(?:not win|never won|did not win|didn t win|without (?:a|the) (?:championship|title|ship))\b.{0,25}\b(?:championship|title|ship)?\b/.test(q)&&/\b(?:championship|title|ship)\b/.test(q)?'nonChampion':null;
 const teamRank=/\b(?:best|greatest|highest|top|most|worst)\b/.test(q)&&/\b(?:team|teams|squad|squads)\b/.test(q)&&!/\b(?:nfl|all time players|owner|manager|draft|trade)\b/.test(q);
 const priorTeam=latest.slice().reverse().find(t=>/\b(?:best|greatest|highest|top|most|worst)\b/.test(t)&&/\b(?:team|teams|squad|squads)\b/.test(t));
 if((outcome&&(teamRank||isFollow&&priorTeam))||(teamRank&&(/\b(?:history|all time|ever|single season|points|ppg|scoring|season)\b/.test(q)))||(isFollow&&priorTeam&&/\b(?:ppg|points per game)\b/.test(q))){
  const teamSort=/\b(?:ppg|points per game)\b/.test(q)||isFollow&&!/\b(?:total points|points for)\b/.test(q)&&/\b(?:ppg|points per game)\b/.test(prev)?'ppg':'points';
  const inheritedOutcome=isFollow&&/\bnot win\b/.test(prev)&&/\bchampionship\b/.test(prev)?'nonChampion':'all';
  return {intent:'rank',queries:[metric('teamSeason',{group:'owner_year',teamOutcome:outcome||inheritedOutcome,teamSort,direction:/\bworst\b/.test(q)?'asc':'desc',limit:limit||(isFollow&&priorTeam?listLimit(priorTeam):null)|| (teamRank&&/\b(?:teams|squads)\b/.test(q)?8:5)})]};
 }
 const named=ownerMention(q,catalog),priorNamed=ownerMention(prev,catalog);
 const explicit=winMetric(q),priorWin=latest.slice().reverse().find(t=>winMetric(t)),inherited=priorWin&&winMetric(priorWin);
 const ranking=/\b(?:rank|ranking|ranked|where does|where is|most|least|fewest|top|winningest)\b/.test(q);
 const relative=q.match(/\b(?:past|last|previous) (\d+|three|five|two) (?:years|seasons)\b/);
 const target=named.length===1&&/\b(?:rank|ranking|ranked|where)\b/.test(q)?named[0]:isFollow&&relative&&priorNamed.length===1?priorNamed[0]:null;
 const m=explicit||((isFollow&&(ranking||relative))?inherited:null);
 if(!m||(!ranking&&!relative)||/\b(?:compare|versus|head to head|and losses|and points|and titles|and championships)\b/.test(q)||/\b(?:draft|trade|player|head to head|clutch|luck|championship|title|close games)\b/.test(q)||named.length>1)return null;
 const phase=phaseOf(q)||(isFollow&&priorWin?phaseOf(priorWin):null)||'regular';
 const scope=scopeOf(q)||(isFollow&&priorWin?scopeOf(priorWin):null)||'all';
 let period={};if(relative){const n=Number(relative[1])||({three:3,five:5,two:2}[relative[1]]);if(n>=1&&n<=30){const end=/\bincluding (?:this|current) (?:season|year)\b/.test(q)?catalog.latestYear:catalog.latestCompletedYear;period={from:end-n+1,to:end};}}
 else if(isFollow&&priorWin){const old=priorWin.match(/\b(?:past|last|previous) (\d+|three|five|two) (?:years|seasons)\b/);if(old){const n=Number(old[1])||({three:3,five:5,two:2}[old[1]]);if(n>=1&&n<=30)period={from:catalog.latestCompletedYear-n+1,to:catalog.latestCompletedYear};}}
 return {intent:'rank',queries:[metric(m,{group:'owner',phase,scope,...period,direction:/\b(?:least|fewest|lowest)\b/.test(q)?'asc':'desc',limit:limit||8,...(target?{rankTarget:target}:{})})]};
}

const exactQuery=r=>fixed('teamSeason',r,{group:'owner_year',limit:1});
// A winner prediction is a single take, not an all-owner scouting report.
export function championshipForecast(question){
 const q=clean(question);
 if(/\b(?:nfl|super bowl|college|toilet bowl|consolation|next year|next season|last year|last season|world series|nba)\b/.test(q))return false;
 return /\b(?:who|which (?:owner|team|squad)|your (?:pick|prediction))\b/.test(q)&&/\b(?:wins?|winning|will win|takes?|taking|hoists?|favorite|favourite|pick|prediction|predict)\b/.test(q)&&/\b(?:it all|(?:the |this )?(?:championship|ship|title|trophy)|this (?:year|season)|the league)\b/.test(q)&&!/\b(?:won|all time|history|ever|most|least|how many|every|each|rank|list)\b/.test(q);
}
export function championshipOutlookAnswer(result){
 const rows=result?.rows||[],champ=rows.find(r=>r.championshipStatus==='champion');
 if(champ)return '**'+champ.team+' ('+champ.owner+')** already won the '+champ.year+' championship. No prediction required; the trophy has spoken.';
 if(!rows.length)return '';
 const [lead,rival]=rows;
 if(!rival)return '';
 const final=lead.championshipStatus==='finalist'&&rival.championshipStatus==='finalist';
 const reason='They went '+lead.wins+'–'+lead.losses+' in the regular season, averaging '+lead.ppg+' PPG compared with '+rival.ppg+' for '+rival.team+'.';
 return 'I’m taking **'+lead.team+' ('+lead.owner+')**'+(final?' over **'+rival.team+' ('+rival.owner+')** in the final.': ' as my current lean.')+' '+reason+' '+(final?'Of course, fantasy football has a nasty habit of making the favorite look like an idiot.':'This is a scoring-based opinion, not a verified final matchup.')+' No live lineup or injury information.';
}
export function contextPlan(question,catalog,anchor=null){
 const q=clean(question),prior=anchor?.question||'',answer=anchor?.answer||'';
 if(championshipForecast(question)&&(!yearsIn(question).length||yearsIn(question).every(y=>y===catalog.latestYear)))return {intent:'general',queries:[metric('championshipOutlook',{group:'owner',from:catalog.latestYear,to:catalog.latestYear,limit:12})]};
 const refs=teamSeasonRefs(question,catalog),priorRefs=teamSeasonRefs(prior,catalog),answerRefs=teamSeasonRefs(answer.slice(0,1400),catalog);
 const requestedYears=yearsIn(question);const compatible=rs=>!requestedYears.length||requestedYears.every(y=>rs.some(x=>x.year===y));
 const pair=refs.length===2?refs:refs.length?null:priorRefs.length===2&&compatible(priorRefs)?priorRefs:answerRefs.length===2&&compatible(answerRefs)?answerRefs:null;
 const singular=refs.length===1?refs[0]:refs.length?null:priorRefs.length===1&&compatible(priorRefs)?priorRefs[0]:priorRefs.length>1?null:answerRefs.length===1&&compatible(answerRefs)?answerRefs[0]:null;
 if(titleQuestion(q)&&pair&&(refs.length===2||/\b(?:both|either|neither|each|which|those|these|they|the two)\b/.test(q)))return {intent:'compare',queries:pair.map(exactQuery)};
 if(titleQuestion(q)&&singular&&(refs.length===1||/\b(?:that team|his team|their team|he|she|they|that squad|that year)\b/.test(q)))return {intent:'compare',queries:[exactQuery(singular)]};
 if(simpleCompare(q)&&pair&&(refs.length===2||/\b(?:both|those|these|which|who|they|the two|each other)\b/.test(q)))return {intent:'compare',queries:pair.map(exactQuery)};
 if(/\b(?:who (?:was|were|played|started) (?:on|for)|who did .{0,55} start|(?:team|roster|lineup) (?:look like|consist of)|roster|starting lineup)\b/.test(q)&&singular&&!/\b(?:current|drafted|trade|this season|this year|next|who owns)\b/.test(q)){
  const queries=[fixed('seasonRoster',singular,{group:'player',limit:25,phase:'all'})];
  if(catalog.championships?.some(c=>+c.season===singular.year&&c.champion===singular.owner))queries.push(fixed('titleGameLineup',singular,{group:'player',limit:25,phase:'postseason'}));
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
  return {intent:'rank',queries:[metric('teamSeason',{group:'owner_year',limit:listLimit(q)||(/\b(?:top|teams|squads|rosters)\b/.test(q)?8:5),...period})]};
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
 if(q.metric==='championshipOutlook'){
  const year=+D.sync?.latestYear||Math.max(...D.seasons.map(s=>+s.season)),title=titleFor(D,year),bracket=D.sync?.bracket?.championship||[];
  const final=bracket.find(g=>g.place===1&&g.team1&&g.team2),eliminated=new Set(bracket.filter(g=>g.place!==3&&g.place!==5).map(g=>g.loser).filter(Boolean));
  const winner=title?.champion||final?.winner||null,finalists=final?[final.team1,final.team2]:null;
  const participants=new Set(bracket.filter(g=>g.place!==3&&g.place!==5).flatMap(g=>[g.team1,g.team2]).filter(Boolean));
  const candidates=winner?new Set([winner]):finalists?new Set(finalists):participants.size?new Set([...participants].filter(o=>!eliminated.has(o))):null;
  const rows=D.seasons.filter(s=>+s.season===year&&(!candidates||candidates.has(s.owner))).flatMap(s=>{
   const wins=+s.wins,losses=+s.losses,games=wins+losses+(+s.ties||0),points=+s.regular_season_points_for;
   if(!games||!Number.isFinite(points))return [];
   const latest=D.games.filter(g=>g.year===year&&g.phase==='Postseason'&&(g.a===s.owner||g.b===s.owner)).sort((a,b)=>b.week-a.week)[0];
   return [{owner:s.owner,team:String(s.team_name).trim(),year,wins,losses,ppg:rn(points/games),points:rn(points),value:rn(points/games),championshipStatus:winner?'champion':finalists?'finalist':candidates?'documented remaining contender':'regular-season team; bracket not verified',...(latest?{lastPlayoffGame:{week:latest.week,opponent:latest.a===s.owner?latest.b:latest.a,score:latest.a===s.owner?latest.sa:latest.sb,opponentScore:latest.a===s.owner?latest.sb:latest.sa}}:{})}];
  });
  return base(rows,'Current championship bracket and regular-season scoring. Rank contenders by PPG for a subjective pick, not win probability. No live player injury or lineup data.','#seasons',{period:[year,year],championshipMatchup:finalists,confirmedWinner:winner});
 }
 if(q.metric==='teamSeason'){
  const exact=!!q.from&&q.from===q.to;
  const rows=D.seasons.flatMap(s=>{
   const year=+s.season,owner=s.owner,t=titleFor(D,year),wins=+s.wins,losses=+s.losses,ties=+s.ties||0,games=wins+losses+ties,points=+s.regular_season_points_for;
   if(!c.date(year)||!c.eligible(owner)||!games||!Number.isFinite(points)||(!exact&&!t))return [];
   const won=t?.champion===owner,runnerUp=t?.runner_up===owner;
   const made=String(s.championship_bracket_place||'').trim()!==''||won||runnerUp,missed=String(s.consolation_bracket_place||'').trim()!==''&&!made;
   if(q.teamOutcome==='nonChampion'&&(!t||won)||q.teamOutcome==='missedPlayoffs'&&!missed||q.teamOutcome==='madePlayoffs'&&!made)return [];
   const sort=q.teamSort||'points',value={points,ppg:points/games,wins,winPct:100*(wins+ties/2)/games}[sort];
   return [{owner,year,team:s.team_name,games,wins,losses,ties,points:rn(points),ppg:rn(points/games),allowed:rn(+s.regular_season_points_against/games),margin:rn((points-+s.regular_season_points_against)/games),winPct:rn(100*(wins+ties/2)/games),championshipResult:won?'champion':runnerUp?'runner-up':t?'did not win':'not yet verified',champion:t?.champion||null,runnerUp:t?.runner_up||null,playoffResult:made?'made championship bracket':missed?'missed championship bracket':'not verified',value:rn(value)}];
  });
  const years=rows.map(x=>x.year),sort=q.teamSort||'points',outcome=q.teamOutcome||'all',by={points:'regular-season total points',ppg:'regular-season points per game',wins:'regular-season wins',winPct:'regular-season win percentage'}[sort],filter=outcome==='nonChampion'?' among non-champions':outcome==='missedPlayoffs'?' among teams explicitly documented in the consolation bracket':outcome==='madePlayoffs'?' among verified championship-bracket teams':'';
  return base(rows,'Rank by '+by+filter+'. Completed seasons only unless an exact season is requested. '+(outcome==='missedPlayoffs'?'Historical ESPN bracket membership is not separately verified; this is the best documented result, not necessarily the all-time record. ':'')+'Title history joined by owner and season.','#seasons',{period:years.length?[Math.min(...years),Math.max(...years)]:null,definition:by+' by team-season'+filter,teamOutcome:outcome,teamSort:sort});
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
  return base([{...data,value:data.completedChampionships}],'Verified league facts, not comparative global league data.','#champions');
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
const label=r=>r.year+' '+String(r.team||r.owner).replace(/^the /i,'')+' ('+r.owner+')';
const titleText=r=>r.championshipResult==='champion'?'won the ship':r.championshipResult==='runner-up'?'lost the final':r.championshipResult==='not yet verified'?'title result not yet verified':'did not win the title';
const fmt=n=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:2}):'unavailable';
export function directContextAnswer(question,plan,results){
 const q=clean(question);
 if(plan.intent!=='compare'||!plan.queries.length||!plan.queries.every(x=>x.metric==='teamSeason'&&x.from===x.to&&x.owners?.length===1)||results.some(r=>r.rows?.length!==1))return '';
 const rows=results.map(r=>r.rows[0]);
 if(titleQuestion(q)){
  if(rows.some(r=>r.championshipResult==='not yet verified'))return '';
  const winners=rows.filter(r=>r.championshipResult==='champion').length;
  const either=/\b(?:either|at least one)\b/.test(q),neither=/\bneither\b/.test(q),which=/\bwhich\b/.test(q);
  const summary=rows.length===2?(which?(winners===2?'Both won it.':winners===1?'Only one brought home the trophy.':'Neither won the ship.'):either?(winners?'Yep — '+(winners===2?'both won it.':'one of them brought home the trophy.'):'Nope — neither won the ship.'):neither?(winners?'Nope — '+(winners===2?'both won it.':'one of them won it.'):'Correct — neither won it.'):winners===2?'Yep — both won it.':winners===1?'Nope — only one of them brought home the trophy.':'Nope — neither won the ship.'):(winners?'Yep — that team won it.':'Nope — that team did not win it.');
  return summary+'\n\n'+rows.map(r=>'**'+label(r)+':** '+(r.championshipResult==='champion'?'Champions'+(r.runnerUp?', beating '+r.runnerUp+' in the final.':'.'):r.championshipResult==='runner-up'?'Lost the championship to '+r.champion+'.':'Did not win; '+r.champion+' was champion.')).join('\n');
 }
 if(rows.length!==2||!simpleCompare(q)||rows.some(r=>!Number.isFinite(r.ppg)||!Number.isFinite(r.margin)))return '';
 const [a,b]=rows,lead=k=>a[k]>b[k]?a:b[k]>a[k]?b:null;
 const record=r=>r.wins+'–'+r.losses+(r.ties?'–'+r.ties:'');
 const scoreLine=r=>'**'+label(r)+':** '+fmt(r.points)+' regular-season points ('+fmt(r.ppg)+' PPG), '+record(r)+' ('+fmt(r.winPct)+'% wins), '+(r.margin>=0?'+':'')+fmt(r.margin)+' average margin; '+titleText(r)+'.';
 const metric=/\b(?:ppg|points per game|per game scoring)\b/.test(q)?'ppg':/\b(?:total points|scored more|more points)\b/.test(q)?'points':/\b(?:win percentage|win rate|higher win pct)\b/.test(q)?'winPct':/\b(?:more wins|won more games)\b/.test(q)?'wins':/\b(?:margin|point differential)\b/.test(q)?'margin':null;
 if(metric){const best=lead(metric);return (best?'**'+label(best)+'** leads on '+({ppg:'points per game',points:'total points',winPct:'winning percentage',wins:'wins',margin:'average scoring margin'}[metric])+'.':'They’re tied on that measure.')+'\n\n'+rows.map(scoreLine).join('\n');}
 const ppg=lead('ppg'),win=lead('winPct'),margin=lead('margin'),champions=rows.filter(r=>r.championshipResult==='champion');
 const better=champions.length===1?champions[0]:ppg&&ppg===win&&ppg===margin?ppg:null;
 const opening=better?(champions.length===1?'I’m taking **'+label(better)+'** for the better overall season. The championship tips the scales.':'I’m taking **'+label(better)+'** — the scoring rate, win rate and margin all point the same way.'):'It depends what you value: scoring, regular-season dominance or a championship.';
 const contrasts=ppg&&win&&ppg!==win?label(ppg)+' scored more per game, while '+label(win)+' had the better win rate'+(win===margin?' and average margin':'')+'.':'';
 return opening+'\n\n'+rows.map(scoreLine).join('\n')+(contrasts?'\n\n'+contrasts:'')+(a.games!==b.games?' Different schedule lengths make total points alone a poor comparison.':'')+(a.year!==b.year?' Cross-era scoring and rules may differ.':'');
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

export function verifiedLeagueBanter(results){
 const x=results.find(r=>r.metric==='leagueFacts')?.rows?.[0];
 if(!x)return '';
 const evidence=[Number.isFinite(x.completedChampionships)?x.completedChampionships+' championships in the books':null,Number.isFinite(x.individualHallMembers)?'a '+x.individualHallMembers+'-member Hall of Fame':null,x.tradeTribunal?'a trade tribunal':null].filter(Boolean);
 if(!evidence.length)return '';
 return 'Absolutely. '+evidence.slice(0,2).join(' and ')+'. We treat fantasy football arguments like league history. Spectacularly biased? Of course.';
}

