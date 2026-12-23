// Permanent PHFFL induction, using completed-season data only.
export const HOF_RULES=Object.freeze({version:1,targetRate:0.015,minStarts:40,minSeasonStarts:6,weights:{career:45,peak:25,longevity:15,titles:10,winning:5}});
const POS=new Set(["QB","RB","WR","TE","K"]);
const sum=(arr,key)=>arr.reduce((n,y)=>n+(y[key]||0),0);
const round=n=>Math.round(n*100)/100;
const percentile=(values,x)=>values.length<=1?1:(values.filter(v=>v<x).length+(values.filter(v=>v===x).length-1)/2)/(values.length-1);
export function rankPlayers(players,through){
 const all=players.filter(p=>POS.has(p.position)).map(p=>({id:p.id,name:p.name,position:p.position,seasons:Object.values(p.seasons).filter(y=>y.year<=through&&y.starts>0),titles:p.titles.filter(t=>t.year<=through).length})).filter(p=>p.seasons.length);
 const seasonPools={};
 for(const p of all)for(const y of p.seasons)if(y.starts>=HOF_RULES.minSeasonStarts)(seasonPools[p.position+":"+y.year]??=[]).push(y.points/y.starts);
 const candidates=all.map(p=>({...p,starts:sum(p.seasons,"starts"),points:sum(p.seasons,"points"),wins:sum(p.seasons,"w"),ties:sum(p.seasons,"t")})).filter(p=>p.starts>=HOF_RULES.minStarts);
 for(const p of candidates){
  const peers=candidates.filter(q=>q.position===p.position);
  const peaks=p.seasons.filter(y=>y.starts>=HOF_RULES.minSeasonStarts).map(y=>percentile(seasonPools[p.position+":"+y.year],y.points/y.starts)).sort((a,b)=>b-a).slice(0,3);
  const components={career:percentile(peers.map(q=>q.points),p.points),peak:peaks.reduce((n,x)=>n+x,0)/3,longevity:percentile(peers.map(q=>q.starts),p.starts),titles:Math.min(p.titles,3)/3,winning:(p.wins+p.ties/2)/p.starts};
  p.score=round(Object.entries(components).reduce((n,[k,v])=>n+v*HOF_RULES.weights[k],0));
 }
 const sorted=candidates.sort((a,b)=>b.score-a.score||b.points-a.points||b.starts-a.starts||a.id.localeCompare(b.id)).map(({id,score,position,points,starts,titles},i)=>({id,score,position,points:round(points),starts,titles,rank:i+1}));
 return {population:all.length,candidates:sorted};
}
export function hallOfFame(players,through,previous={classes:[],members:[]},ready=true){
 const {population,candidates}=rankPlayers(players,through);
 const classes=[...(previous.classes||[])],members=[...(previous.members||[])];
 const target=Math.round(population*HOF_RULES.targetRate);
 if(ready&&through>=2010&&(!classes.length||through>classes.at(-1).through)){
  const inducted=new Set(members.map(m=>m.id));
  const additions=candidates.filter(p=>!inducted.has(p.id)).slice(0,Math.max(0,target-members.length));
  for(const p of additions)members.push({id:p.id,year:through+1,through,score:p.score});
  classes.push({year:through+1,through,population,target,inducted:additions.length});
 }
 return {rules:HOF_RULES,through,population,target,candidates,classes,members,ready};
}
