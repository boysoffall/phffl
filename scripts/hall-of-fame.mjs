// Permanent PHFFL induction; retired players only, plus clearly labeled legacy credit.
export const HOF_RULES=Object.freeze({version:2,playersPerSeason:2,legacySeats:5,minStarts:40,minDocumentedStarts:5,minLegacySeasons:2,minSeasonStarts:6,weights:{career:45,peak:25,longevity:15,titles:10,winning:5}});
const POS=new Set(["QB","RB","WR","TE","K"]);
const sum=(arr,key)=>arr.reduce((n,y)=>n+(y[key]||0),0);
const round=n=>Math.round(n*100)/100;
const percentile=(values,x)=>values.length<=1?1:(values.filter(v=>v<x).length+(values.filter(v=>v===x).length-1)/2)/(values.length-1);
export function rankPlayers(players,through){
 const all=players.filter(p=>POS.has(p.position)).map(p=>({id:p.id,name:p.name,position:p.position,nfl:p.nfl,legacy:p.legacy,seasons:Object.values(p.seasons).filter(y=>y.year<=through&&y.starts>0),titles:p.titles.filter(t=>t.year<=through).length})).filter(p=>p.seasons.length);
 const seasonPools={};
 for(const p of all)for(const y of p.seasons)if(y.starts>=HOF_RULES.minSeasonStarts)(seasonPools[p.position+":"+y.year]??=[]).push(y.points/y.starts);
 const candidates=all.map(p=>{
  const starts=sum(p.seasons,"starts"),points=sum(p.seasons,"points"),estimatedPoints=p.legacy?.creditPoints||0,estimatedStarts=p.legacy?.creditGames||0;
  return {...p,starts,points,estimatedPoints,estimatedStarts,adjustedPoints:points+estimatedPoints,adjustedStarts:starts+estimatedStarts,wins:sum(p.seasons,"w"),ties:sum(p.seasons,"t")};
 }).filter(p=>p.starts>=HOF_RULES.minStarts||(p.starts>=HOF_RULES.minDocumentedStarts&&p.adjustedStarts>=HOF_RULES.minStarts&&(p.legacy?.seasons.length||0)>=HOF_RULES.minLegacySeasons));
 for(const p of candidates){
  const peers=candidates.filter(q=>q.position===p.position);
  const documented=p.seasons.filter(y=>y.starts>=HOF_RULES.minSeasonStarts).map(y=>percentile(seasonPools[p.position+":"+y.year],y.points/y.starts));
  const inferred=(p.legacy?.seasons||[]).map(y=>(y.pool-y.rank)/(y.pool-1));
  const peaks=[...documented,...inferred].sort((a,b)=>b-a).slice(0,3);
  const components={career:percentile(peers.map(q=>q.adjustedPoints),p.adjustedPoints),peak:peaks.reduce((n,x)=>n+x,0)/3,longevity:percentile(peers.map(q=>q.adjustedStarts),p.adjustedStarts),titles:Math.min(p.titles,3)/3,winning:(p.wins+p.ties/2)/p.starts};
  p.score=round(Object.entries(components).reduce((n,[k,v])=>n+v*HOF_RULES.weights[k],0));
 }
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
