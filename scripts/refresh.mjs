import fs from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {refreshLeague,refreshPodcast,materialize} from "../archive-data/sync.mjs";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const read=async (p)=>JSON.parse(await fs.readFile(path.join(root,p),"utf8"));
const atomic=async(p,v)=>{
 const f=path.join(root,p),tmp=f+".tmp";
 await fs.writeFile(tmp,JSON.stringify(v)+"\n",{mode:0o600});
 await fs.rename(tmp,f);
};
const assert=(yes,msg)=>{if(!yes)throw new Error(msg)};
const gameKey=g=>[g.year,g.week,...[g.a,g.b].sort()].join("|");
export function checkLeague(prior,next) {
 assert(next.latestYear>=prior.latestYear,"League year moved backwards");
 for(const [year,old] of Object.entries(prior.years)){
  const n=next.years[year];
  assert(n&&n.lastScoredWeek>=old.lastScoredWeek,"Missing verified season or earlier score week: "+year);
  const keys=new Set(n.games.map(gameKey));
  assert(keys.size===n.games.length,"Duplicate matchups: "+year);
  assert(old.games.every(g=>keys.has(gameKey(g))),"A verified matchup disappeared: "+year);
  if(old.championship)assert(n.championship?.champion===old.championship.champion,"A verified champion changed: "+year);
  // A temporarily incomplete transaction response must not discard previously archived moves.
  const moves=new Map((old.transactions||[]).map(t=>[t.id,t]));
  for(const t of n.transactions||[])moves.set(t.id,t);
  n.transactions=[...moves.values()].sort((a,b)=>b.date.localeCompare(a.date));
 }
 // Retain verified deals even if a historical season temporarily returns fewer transactions.
 const history={...next.historicalTrades};
 for(const [year,old] of Object.entries(prior.historicalTrades||{})){
  const n=history[year]||old,moves=new Map((old.transactions||[]).map(t=>[t.id,t]));
  for(const t of n.transactions||[])moves.set(t.id,t);
  history[year]={...n,transactions:[...moves.values()].sort((a,b)=>b.date.localeCompare(a.date))};
 }
 next.historicalTrades=history;
 return next;
}
export async function updateState(base,state,known,players,fetcher=fetch){
 const at=new Date().toISOString(),errors={};
 const [league,podcast]=await Promise.allSettled([
  refreshLeague(state.league,base,known,players,fetcher).then(next=>checkLeague(state.league,next)),
  refreshPodcast(state.podcast,base,fetcher)
 ]);
 if(league.status==="rejected")errors.league=String(league.reason?.message||league.reason).slice(0,240);
 if(podcast.status==="rejected")errors.podcast=String(podcast.reason?.message||podcast.reason).slice(0,240);
 const next={league:league.status==="fulfilled"?league.value:state.league,podcast:podcast.status==="fulfilled"?podcast.value:state.podcast,status:{at,errors}};
 const data=materialize(base,next.league,next.podcast,next.status);
 assert(data.games.length>=base.games.length,"Historical archive shrank");
 assert(new Set(data.games.map(gameKey)).size===data.games.length,"Duplicate games in combined archive");
 assert(data.podcast.episodes.length>=state.podcast.episodes.length,"Podcast archive shrank");
 return {next,data};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const [base,state,known,players]=await Promise.all(["archive-data/baseline.json","archive-data/state.json","archive-data/owner-ids.json","archive-data/player-names.json"].map(read));
  const {next,data}=await updateState(base,state,known,players);
  // Files are written only after all invariants pass. Git commits both together.
  await atomic("archive-data/state.json",next);
  await atomic("public/data.json",data);
  console.log(JSON.stringify({year:data.sync.latestYear,lastScoredWeek:data.sync.lastScoredWeek,games:data.games.length,owners:data.owners.length,episodes:data.podcast.episodes.length,transactions:data.sync.transactions.length,errors:next.status.errors}));
  if(Object.keys(next.status.errors).length)process.exitCode=2;
 }catch(e){console.error("Refresh did not commit:",String(e.message||e).slice(0,240));process.exitCode=1;}
}
