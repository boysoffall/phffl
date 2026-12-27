// Permanent PHFFL induction; retired players only, plus clearly labeled legacy credit.
export const HOF_RULES=Object.freeze({version:2,playersPerSeason:2,legacySeats:5,minStarts:40,minDocumentedStarts:5,minLegacySeasons:2,minSeasonStarts:6,weights:{career:45,peak:25,longevity:15,titles:10,winning:5}});
const POS=new Set(["QB","RB","WR","TE","K"]);
const sum=(arr,key)=>arr.reduce((n,y)=>n+(y[key]||0),0);
const round=n=>Math.round(n*100)/100;
const percentile=(values,x)=>!values.length?0:values.length===1?(x<values[0]?0:1):Math.max(0,Math.min(1,(values.filter(v=>v<x).length+(values.filter(v=>v===x).length-1)/2)/(values.length-1)));
function scoreBook(players,through){
 const all=players.filter(p=>POS.has(p.position)).map(p=>({id:p.id,name:p.name,position:p.position,nfl:p.nfl,legacy:p.legacy,seasons:Object.values(p.seasons).filter(y=>y.year<=through&&y.starts>0),titles:p.titles.filter(t=>t.year<=through).length})).filter(p=>p.seasons.length);
 const seasonPools={};
 for(const p of all)for(const y of p.seasons)if(y.starts>=HOF_RULES.minSeasonStarts)(seasonPools[p.position+":"+y.year]??=[]).push(y.points/y.starts);
 const scored=all.map(p=>{
  const starts=sum(p.seasons,"starts"),points=sum(p.seasons,"points"),estimatedPoints=p.legacy?.creditPoints||0,estimatedStarts=p.legacy?.creditGames||0;
  const adjustedStarts=starts+estimatedStarts;
  const qualified=starts>=HOF_RULES.minStarts||(starts>=HOF_RULES.minDocumentedStarts&&adjustedStarts>=HOF_RULES.minStarts&&(p.legacy?.seasons.length||0)>=HOF_RULES.minLegacySeasons);
  return {...p,starts,points,estimatedPoints,estimatedStarts,adjustedPoints:points+estimatedPoints,adjustedStarts,qualified,wins:sum(p.seasons,"w"),ties:sum(p.seasons,"t")};
 });
 const candidates=scored.filter(p=>p.qualified);
 for(const p of scored){
  const peers=candidates.filter(q=>q.position===p.position);
  const documented=p.seasons.filter(y=>y.starts>=HOF_RULES.minSeasonStarts).map(y=>percentile(seasonPools[p.position+":"+y.year],y.points/y.starts));
  const inferred=(p.legacy?.seasons||[]).map(y=>(y.pool-y.rank)/(y.pool-1));
  const peaks=[...documented,...inferred].sort((a,b)=>b-a).slice(0,3);
  const components={career:percentile(peers.map(q=>q.adjustedPoints),p.adjustedPoints),peak:peaks.reduce((n,x)=>n+x,0)/3,longevity:percentile(peers.map(q=>q.adjustedStarts),p.adjustedStarts),titles:Math.min(p.titles,3)/3,winning:(p.wins+p.ties/2)/p.starts};
  p.score=round(Object.entries(components).reduce((n,[k,v])=>n+v*HOF_RULES.weights[k],0));
  p.components=Object.fromEntries(Object.entries(components).map(([k,v])=>[k,round(v*HOF_RULES.weights[k])]));
  p.bestPeak=round((peaks[0]||0)*100);
 }
 return {all,scored,candidates};
}
export function rankPlayers(players,through){
 const {all,candidates}=scoreBook(players,through);
 const sorted=candidates.filter(p=>p.nfl?.eligible).sort((a,b)=>b.score-a.score||b.adjustedPoints-a.adjustedPoints||b.adjustedStarts-a.adjustedStarts||a.id.localeCompare(b.id)).map(({id,score,position,points,starts,titles,estimatedPoints,estimatedStarts,nfl},i)=>({id,score,position,points:round(points),starts,titles,estimatedPoints,estimatedStarts,lastNflSeason:nfl.lastSeason,rank:i+1}));
 const retiredLegacy=candidates.filter(p=>p.nfl?.eligible&&(p.legacy?.seasons.length||0)>=HOF_RULES.minLegacySeasons);
 const legacyCandidates=retiredLegacy.map(p=>{
  const peers=retiredLegacy.filter(q=>q.position===p.position);
  const peaks=p.legacy.seasons.map(y=>(y.pool-y.rank)/(y.pool-1)).sort((a,b)=>b-a).slice(0,3);
  return {id:p.id,legacyScore:round(70*percentile(peers.map(q=>q.legacy.points),p.legacy.points)+30*peaks.reduce((n,v)=>n+v,0)/3),legacyPoints:p.legacy.points};
 }).sort((a,b)=>b.legacyScore-a.legacyScore||b.legacyPoints-a.legacyPoints||a.id.localeCompare(b.id));
 return {population:all.length,retiredPopulation:all.filter(p=>p.nfl?.eligible).length,candidates:sorted,legacyCandidates};
}
export function hallOfFame(players,through,previous={classes:[],members:[]},ready=true,completedSeasons=through-2004){
 const {population,retiredPopulation,candidates,legacyCandidates}=rankPlayers(players,through);
 const old=previous.version===HOF_RULES.version?previous:{classes:[],members:[]};
 const classes=[...(old.classes||[])],registryMembers=[...(old.registryMembers||old.members||[])];
 const target=completedSeasons*HOF_RULES.playersPerSeason;
 if(ready&&through>=2010&&(!classes.length||through>classes.at(-1).through)){
  const inducted=new Set(registryMembers.map(m=>m.id));
  const open=Math.max(0,target-registryMembers.length);
  // One founding-era seat per lost pre-ESPN season, only in the inaugural class.
  const reserved=classes.length?0:Math.min(HOF_RULES.legacySeats,open);
  const primary=candidates.filter(p=>!inducted.has(p.id)).slice(0,open-reserved);
  for(const p of primary){registryMembers.push({id:p.id,year:through+1,through,score:p.score,legacy:p.estimatedPoints>0,track:"career"});inducted.add(p.id)}
  const founders=legacyCandidates.filter(p=>!inducted.has(p.id)).slice(0,reserved);
  for(const p of founders){registryMembers.push({id:p.id,year:through+1,through,score:p.legacyScore,legacy:true,track:"founding"});inducted.add(p.id)}
  const extra=candidates.filter(p=>!inducted.has(p.id)).slice(0,open-primary.length-founders.length);
  for(const p of extra)registryMembers.push({id:p.id,year:through+1,through,score:p.score,legacy:p.estimatedPoints>0,track:"career"});
  const additions=[...primary,...founders,...extra];
  classes.push({year:through+1,through,population,target,inducted:additions.length});
 }
 // An inductee who returns to the NFL retains their historical induction but is
 // temporarily hidden from the retired-player roll until eligible again.
 const eligible=new Set(players.filter(p=>p.nfl?.eligible).map(p=>p.id));
 const members=registryMembers.filter(m=>eligible.has(m.id)),suspendedMembers=registryMembers.filter(m=>!eligible.has(m.id));
 return {version:HOF_RULES.version,rules:HOF_RULES,through,population,retiredPopulation,completedSeasons,target,candidates,legacyCandidates,classes,members,registryMembers,suspendedMembers,ready};
}

// Informational, current-season-inclusive outlook. The retired ballot never reads
// these scores or grades, so active careers cannot change historical induction.
export const OUTLOOK_RULES=Object.freeze({firstBallot:{score:85,starts:80},lock:{score:75,starts:55},potential:{score:60,starts:25},early:{starts:12,maxNflSeasons:4,peak:85},developing:{starts:20,maxNflSeasons:5,score:45,peak:65}});
export function gradeOutlook({score,starts,bestPeak,nflSeasons,eligible,qualified,status}){
 if(status==="unverified"||!status)return "unverified";
 if(eligible)return qualified?"ballot":"below-minimum";
 const r=OUTLOOK_RULES,experience=Number.isFinite(nflSeasons)?nflSeasons:0;
 if(score>=r.firstBallot.score&&starts>=r.firstBallot.starts)return "first-ballot";
 if(score>=r.lock.score&&starts>=r.lock.starts)return "lock";
 if(score>=r.potential.score&&starts>=r.potential.starts||(experience>0&&experience<=r.early.maxNflSeasons&&starts>=r.early.starts&&bestPeak>=r.early.peak)||(experience>0&&experience<=r.developing.maxNflSeasons&&starts>=r.developing.starts&&score>=r.developing.score&&bestPeak>=r.developing.peak))return "potential";
 if(starts>=40||experience>=5||status==="waiting_period")return "unlikely";
 return "too-early";
}
export function careerOutlooks(players,currentYear){
 const {scored}=scoreBook(players,currentYear);
 return scored.map(p=>{
  const rookie=p.nfl?.rookieSeason,latest=p.nfl?.lastSeason;
  const nflSeasons=Number.isFinite(rookie)&&Number.isFinite(latest)?Math.max(1,Math.min(latest,currentYear)-rookie+1):null;
  const status=p.nfl?.eligibility||"unverified";
  const grade=gradeOutlook({score:p.score,starts:p.starts,bestPeak:p.bestPeak,nflSeasons,eligible:p.nfl?.eligible,qualified:p.qualified,status});
  return {id:p.id,score:p.score,grade,status,starts:p.starts,bestPeak:p.bestPeak,nflSeasons,provisional:!p.qualified,components:p.components};
 }).sort((a,b)=>b.score-a.score||b.starts-a.starts||a.id.localeCompare(b.id));
}

// Defensive Legends: a permanent, season-level registry, independent of the
// individual Hall's seats, retirement rules, and career scoring formula.
export const DEFENSIVE_RULES=Object.freeze({version:1,minStarts:8,percentile:90,championshipBonus:5});
function defensiveSeasonBook(players,through){
 const rows=[];
 for(const p of players.filter(p=>p.position==="D/ST"))for(const s of Object.values(p.seasons)){
  const starts=s.starts-(s.postStarts||0),points=round(s.points-(s.postPoints||0));
  if(s.year>through||starts<DEFENSIVE_RULES.minStarts||!Number.isFinite(points))continue;
  const championship=p.titles.find(t=>t.year===s.year);
  rows.push({id:p.id,name:p.name,season:s.year,points,starts,ppg:points/starts,championship:!!championship,championOwner:championship?.owner||null,titleGameStarter:p.titleStarts.includes(s.year),owners:Object.entries(s.owners||{}).sort((a,b)=>b[1].starts-a[1].starts||a[0].localeCompare(b[0])).map(([name])=>name)});
 }
 const points=rows.map(x=>x.points),ppgs=rows.map(x=>x.ppg);
 return rows.map(x=>{
  const pointsPercentile=100*percentile(points,x.points),ppgPercentile=100*percentile(ppgs,x.ppg);
  const bonus=x.championship?DEFENSIVE_RULES.championshipBonus:0,threshold=DEFENSIVE_RULES.percentile-bonus;
  return {...x,ppg:round(x.ppg),pointsPercentile:round(pointsPercentile),ppgPercentile:round(ppgPercentile),bonus,threshold,qualified:pointsPercentile>=threshold&&ppgPercentile>=threshold,population:rows.length};
 }).sort((a,b)=>b.points-a.points||b.ppg-a.ppg||a.season-b.season||a.id.localeCompare(b.id));
}
export function defensiveLegends(players,through,previous=null,ready=true){
 const old=previous?.version===DEFENSIVE_RULES.version?previous:null;
 const members=(old?.members||[]).map(m=>{
  const p=players.find(p=>p.position==="D/ST"&&(p.id===m.id||p.aliases?.includes(m.id)));
  return p&&p.id!==m.id?{...m,id:p.id}:m;
 });
 const classes=[...(old?.classes||[])];
 let evaluatedThrough=old?.through??null,population=old?.population??0;
 const seen=new Set(members.map(m=>m.id+":"+m.season));
 if(ready&&Number.isInteger(through)&&through>=2010&&(evaluatedThrough===null||through>evaluatedThrough)){
  // The inaugural ballot evaluates every recovered completed season together.
  // Subsequent ballots evaluate new seasons only, against history as of that season.
  const first=evaluatedThrough===null,years=first?[through]:Array.from({length:through-evaluatedThrough},(_,i)=>evaluatedThrough+i+1);
  for(const year of years){
   const book=defensiveSeasonBook(players,year);
   population=book.length;
   const additions=book.filter(x=>x.qualified&&(first||x.season===year)&&!seen.has(x.id+":"+x.season));
   for(const {qualified,...x} of additions){
    members.push({...x,inductionYear:year+1,through:year});seen.add(x.id+":"+x.season);
   }
   classes.push({year:year+1,through:year,population,inducted:additions.length});
   evaluatedThrough=year;
  }
 }
 return {version:DEFENSIVE_RULES.version,rules:DEFENSIVE_RULES,through:evaluatedThrough,population,classes,members};
}
