// Historical player scoring archive. Only public league data; never persist ESPN members or credentials.
import fs from "node:fs/promises";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {hallOfFame,careerOutlooks,OUTLOOK_RULES,defensiveLegends} from "./hall-of-fame.mjs";
import {attachNflHistory,fetchNflDirectory} from "./nfl-history.mjs";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const read=async p=>JSON.parse(await fs.readFile(path.join(root,p),"utf8"));
const write=async(p,v)=>{const dest=path.join(root,p);await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest+".tmp",JSON.stringify(v)+"\n");await fs.rename(dest+".tmp",dest)};
const same=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<.011;
const round=v=>Math.round(v*100)/100;
const norm=s=>String(s||"").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g,"");
const position={1:"QB",2:"RB",3:"WR",4:"TE",5:"K",16:"D/ST"};
const espnUrl=(year,week)=>"https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/"+(year<2018?"leagueHistory/284043?seasonId="+year:"seasons/"+year+"/segments/0/leagues/284043?")+"view=mBoxscore&view=mRoster&scoringPeriodId="+week;
const checked=async url=>{const r=await fetch(url,{headers:{accept:"application/json"},signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error("HTTP "+r.status);return r.json()};
const seasonGames=(data,year)=>data.games.filter(g=>g.year===year);
const match=(games,week,owner,opp,pf,pa)=>games.find(g=>g.week===week&&((g.a===owner&&g.b===opp&&same(g.sa,pf)&&same(g.sb,pa))||(g.b===owner&&g.a===opp&&same(g.sb,pf)&&same(g.sa,pa))));
const wlt=(g,owner)=>g.winner?g.winner===owner?"W":"L":same(g.sa,g.sb)?"T":(g.a===owner?g.sa>g.sb:g.sb>g.sa)?"W":"L";
export function mapEspnTeams(x,data,year){
 const games=seasonGames(data,year),teams=data.seasons.filter(s=>Number(s.season)===year);const map={};
 // Match team display names first, then validate by the entire score signature.
 for(const t of x.teams||[]){
  const name=t.name||[t.location,t.nickname].filter(Boolean).join(" "), exact=teams.filter(s=>norm(s.team_name)===norm(name));
  const signature=(x.schedule||[]).filter(g=>g.home&&g.away&&(g.home.teamId===t.id||g.away.teamId===t.id)).map(g=>({week:g.matchupPeriodId,pf:g.home.teamId===t.id?g.home.totalPoints:g.away.totalPoints,pa:g.home.teamId===t.id?g.away.totalPoints:g.home.totalPoints}));
  const ranked=teams.map(s=>({owner:s.owner,n:signature.filter(v=>games.some(g=>g.week===v.week&&((g.a===s.owner&&same(g.sa,v.pf)&&same(g.sb,v.pa))||(g.b===s.owner&&same(g.sb,v.pf)&&same(g.sa,v.pa))))).length})).sort((a,b)=>b.n-a.n);
  if(ranked[0]?.n>=8&&ranked[0].n>ranked[1]?.n){if(exact.length===1&&exact[0].owner!==ranked[0].owner)throw Error("Team name/score identity disagreement");map[t.id]=ranked[0].owner}
  else if(exact.length===1&&ranked.find(v=>v.owner===exact[0].owner)?.n>=5)map[t.id]=exact[0].owner;
 }
 if(new Set(Object.values(map)).size!==teams.length||Object.keys(map).length!==teams.length)throw Error("Team mapping incomplete");
 return map;
}
const rosterEntry=e=>({id:"e:"+e.playerId,name:e.playerPoolEntry?.player?.fullName,position:position[e.playerPoolEntry?.player?.defaultPositionId]||"",points:e.playerPoolEntry?.appliedStatTotal});
export function espnRows(x,data,year,week,map){
 const games=seasonGames(data,year),rows=[],title=data.championships.find(c=>c.season===year);
 for(const g of x.schedule||[]){
  if(g.matchupPeriodId!==week||!g.home||!g.away)continue;
  const a=map[g.home.teamId],b=map[g.away.teamId],known=match(games,week,a,b,g.home.totalPoints,g.away.totalPoints);if(!known)continue;
  for(const [t,o,op] of [[g.home,a,b],[g.away,b,a]]){
   const entries=t.rosterForMatchupPeriod?.entries;if(!Array.isArray(entries)||!entries.length)continue;
   const players=entries.map(rosterEntry).filter(p=>p.name&&Number.isFinite(p.points)&&p.id!=="e:undefined"&&p.id!=="e:0");
   if(!players.length||new Set(players.map(p=>p.id)).size!==players.length)continue;
   const sum=round(players.reduce((n,p)=>n+p.points,0)),full=same(sum,t.totalPoints)&&players.length===entries.length;
   // Legacy matchup roster is explicitly starters only (all slots often reported as 0).
   // A missing migrated player is flagged as partial rather than invented.
   rows.push({week,owner:o,opponent:op,score:t.totalPoints,opponentScore:o===a?g.away.totalPoints:g.home.totalPoints,result:wlt(known,o),phase:known.phase,full,starts:players.map(p=>[p.id,p.name,p.position,p.points]),titleGame:!!title&&title.champion===o&&title.runner_up===op&&week===Math.max(...games.map(g=>g.week))});
  }
 }
 return rows;
}
async function espnSeason(data,year){
 const weeks=[...new Set(seasonGames(data,year).map(g=>g.week))].sort((a,b)=>a-b);
 const get=async w=>{const z=await checked(espnUrl(year,w));const x=Array.isArray(z)?z[0]:z;if(x?.seasonId!==year||String(x.id)!=="284043"||Number(x.scoringPeriodId)!==w)throw Error("Unexpected ESPN season/week");return x};
 const first=await get(weeks[0]),map=mapEspnTeams(first,data,year),rows=espnRows(first,data,year,weeks[0],map),errors=[];
 let final;
 // Sequential requests within a year; small batches across years in main.
 for(const w of weeks.slice(1)){try{const x=await get(w);rows.push(...espnRows(x,data,year,w,map));if(w===weeks.at(-1))final=x;}catch(e){errors.push("W"+w+": "+e.message)}}
 const title=data.championships.find(c=>c.season===year),champion=final?.teams?.find(t=>map[t.id]===title?.champion);
 const titleRoster=(champion?.roster?.entries||[]).map(rosterEntry).filter(p=>p.name&&p.id!=="e:undefined"&&p.id!=="e:0").map(p=>[p.id,p.name,p.position]);
 return {year,source:"ESPN",expected:seasonGames(data,year).length*2,rows,champion:title?.champion||null,titleRoster,errors};
}
const sleeperEntry=(r,players,meta={})=>(r.starters||[]).map((id,i)=>{
 const p=meta[id];const name=p?.full_name||players[id]||(/^[A-Z]{2,3}$/.test(id)?id+" D/ST":null);
 const pos=p?.position||(["QB","RB","RB","WR","WR","TE","","K","D/ST"][i]||"");
 return ["s:"+id,name,pos,r.starters_points?.[i]??r.players_points?.[id]];
}).filter(p=>p[0]!=="s:0"&&p[1]&&Number.isFinite(p[3]));
export function sleeperSeason(data,year,weekly,map,players,meta={}){
 const games=seasonGames(data,year),rows=[],title=data.championships.find(c=>c.season===year);
 let titleRoster=[];
 for(const {w,rows:rr} of weekly){
  for(const r of rr){if(r.matchup_id==null)continue;const other=rr.find(v=>v!==r&&v.matchup_id===r.matchup_id);if(!other)continue;
   const owner=map[r.roster_id]?.owner,op=map[other.roster_id]?.owner,pf=r.custom_points??r.points,pa=other.custom_points??other.points,known=match(games,w,owner,op,pf,pa);if(!known)continue;
   const starts=sleeperEntry(r,players,meta),titleGame=!!title&&title.champion===owner&&title.runner_up===op&&w===Math.max(...games.map(g=>g.week));if(titleGame)titleRoster=(r.players||[]).map(id=>["s:"+id,meta[id]?.full_name||players[id],meta[id]?.position||""]).filter(p=>p[1]);
   rows.push({week:w,owner,opponent:op,score:pf,opponentScore:pa,result:wlt(known,owner),phase:known.phase,full:same(round(starts.reduce((a,p)=>a+p[3],0)),pf),starts,titleGame});
  }
 }
 return {year,source:"Sleeper",expected:games.length*2,rows,champion:title?.champion||null,titleRoster,errors:[]};
}
// Defense franchises have stable ESPN IDs, even when they relocate or change names.
const defenseIds={ATL:1,BUF:2,CHI:3,CIN:4,CLE:5,DAL:6,DEN:7,DET:8,GB:9,TEN:10,IND:11,KC:12,LV:13,LAR:14,MIA:15,MIN:16,NE:17,NO:18,NYG:19,NYJ:20,PHI:21,ARI:22,PIT:23,LAC:24,SF:25,SEA:26,TB:27,WAS:28,CAR:29,JAX:30,BAL:33,HOU:34};
const playerPos=(p,meta)=>{const m=p[0].startsWith("s:")?meta[p[0].slice(2)]:null;return m?.position==="DEF"?"D/ST":m?.position||p[2]||""};
function buildCrosswalk(archives,meta){
 const records=new Map();
 for(const a of archives)for(const p of [...a.rows.flatMap(r=>r.starts),...(a.titleRoster||[])]){
  const rec=records.get(p[0])||{id:p[0],names:new Set(),years:new Set(),position:playerPos(p,meta)};
  rec.names.add(norm(p[1]));rec.years.add(a.year);if(!rec.position)rec.position=playerPos(p,meta);records.set(p[0],rec);
 }
 const map={},groups=new Map(),claimed=new Set();
 for(const r of records.values())if(r.id.startsWith("s:")){
  const id=r.id.slice(2),espn=meta[id]?.espn_id;
  if(defenseIds[id])map[r.id]="e:-"+(16000+defenseIds[id]);
  else if(espn){map[r.id]="e:"+espn;claimed.add(map[r.id])}
 }
 for(const r of records.values())if(r.position&&r.position!=="D/ST")for(const name of r.names){const k=r.position+"|"+name;const set=groups.get(k)||new Set();set.add(r);groups.set(k,set)}
 // For IDs missing in Sleeper's crosswalk, use unique same-name/same-position
 // matches across adjacent archive eras; leave any ambiguous name unmerged.
 for(const group of groups.values()){
  const es=[...group].filter(r=>r.id.startsWith("e:")),ss=[...group].filter(r=>r.id.startsWith("s:"));
  if(es.length!==1||ss.length!==1)continue;
  const [e]=es,[s]=ss;
  if(map[s.id]||claimed.has(e.id)||Math.min(...s.years)-Math.max(...e.years)>2)continue;
  map[s.id]=e.id;claimed.add(e.id);
 }
 return map;
}
export function aggregate(data,archives,meta={}){
 const results={},coverage=[],championshipLineups=[],crosswalk=buildCrosswalk(archives,meta);
 for(const a of archives.sort((a,b)=>a.year-b.year)){
  const seen=new Set(), player=(p)=>{const id=crosswalk[p[0]]||p[0],pos=playerPos(p,meta),v=results[id]??={id,name:p[1],position:pos,seasons:{},titles:[],titleStarts:[],best:null,aliases:[]};if(!v.position&&pos)v.position=pos;if(p[0]!==id&&!v.aliases.includes(p[0]))v.aliases.push(p[0]);if(pos==="D/ST"&&p[0]==="s:WAS")v.name="Commanders D/ST";return v};
  for(const r of a.rows){const key=r.week+"|"+r.owner;if(seen.has(key))throw Error("Duplicate player team-week");seen.add(key);
   for(const p of r.starts){const v=player(p),y=v.seasons[a.year]??={year:a.year,points:0,starts:0,w:0,l:0,t:0,owners:{},postPoints:0,postStarts:0,partial:0,best:null};const o=y.owners[r.owner]??={points:0,starts:0,w:0,l:0,t:0};
    for(const s of [y,o]){s.points=round(s.points+p[3]);s.starts++;s[r.result.toLowerCase()]++}
    const rec={points:p[3],year:a.year,week:r.week,owner:r.owner,opponent:r.opponent,result:r.result};
    if(!v.firstStart||a.year<v.firstStart.year||a.year===v.firstStart.year&&r.week<v.firstStart.week)v.firstStart={year:a.year,week:r.week,owner:r.owner};
    else if(a.year===v.firstStart.year&&r.week===v.firstStart.week&&v.firstStart.owner!==r.owner){v.firstStart.owners=[...new Set([...(v.firstStart.owners||[v.firstStart.owner]),r.owner].filter(Boolean))];delete v.firstStart.owner}
    if(!v.best||p[3]>v.best.points)v.best=rec;if(!y.best||p[3]>y.best.points)y.best=rec;if(!o.best||p[3]>o.best.points)o.best=rec;
    if(!r.full)y.partial++;if(r.phase==="Postseason"){y.postPoints=round(y.postPoints+p[3]);y.postStarts++}
    if(r.titleGame&&!v.titleStarts.includes(a.year))v.titleStarts.push(a.year);
   }
   if(r.titleGame){
    const title=data.championships.find(c=>c.season===a.year&&c.champion===r.owner&&c.runner_up===r.opponent);
    const verified=title&&match(seasonGames(data,a.year),r.week,r.owner,r.opponent,r.score,r.opponentScore);
    if(verified&&verified.phase==="Postseason"&&wlt(verified,r.owner)==="W")championshipLineups.push({year:a.year,week:r.week,owner:r.owner,opponent:r.opponent,score:r.score,opponentScore:r.opponentScore,full:r.full,starts:r.starts.map(p=>({id:crosswalk[p[0]]||p[0],name:p[1],position:playerPos(p,meta),points:p[3]})).sort((a,b)=>b.points-a.points)});
   }
  }
  for(const p of a.titleRoster||[]){const v=player(p);if(!v.titles.some(t=>t.year===a.year))v.titles.push({year:a.year,owner:a.champion})}
  coverage.push({year:a.year,source:a.source,expected:a.expected,recovered:seen.size,exact:a.rows.filter(r=>r.full).length,partial:a.rows.filter(r=>!r.full).length,errors:a.errors||[]});
 }
 // Unique adjacent-era identities supplement the official IDs; ambiguous records stay separate.
 const players=Object.values(results).filter(p=>Object.keys(p.seasons).length||p.titles.length);
 return {asOf:new Date().toISOString(),coverage,championshipLineups,identityCrosswalk:Object.keys(crosswalk).length,players:players.sort((a,b)=>Object.values(b.seasons).reduce((s,y)=>s+y.points,0)-Object.values(a.seasons).reduce((s,y)=>s+y.points,0))};
}
// Explicit commissioner-confirmed championship roster membership for seasons
// without archived box scores. No starts, weekly points or full rosters are inferred.
export function applyConfirmedTitleRosters(data,players,records,directory){
 for(const r of records){
  if(!data.championships.some(c=>c.season===r.year&&c.champion===r.owner&&c.team===r.team))throw Error("Unverified championship for confirmed roster: "+r.year);
  for(const entry of r.players){
   const ids=directory.filter(x=>x.gsis_id===entry.gsisId&&"e:"+x.espn_id===entry.id);
   if(ids.length!==1||norm(ids[0].display_name)!==norm(entry.name)||ids[0].position!==entry.position||Number(ids[0].rookie_season)>r.year||Number(ids[0].last_season)<r.year)throw Error("Confirmed roster player identity mismatch: "+entry.name);
   let p=players.find(p=>p.id===entry.id||p.aliases?.includes(entry.id)||p.nfl?.id===entry.gsisId);
   if(!p){p={id:entry.id,name:entry.name,position:entry.position,seasons:{},titles:[],titleStarts:[],best:null,aliases:[]};players.push(p)}
   if(p.position!==entry.position||norm(p.name)!==norm(entry.name))throw Error("Confirmed roster player conflicts with archive: "+entry.name);
   const prior=p.titles.find(t=>t.year===r.year);
   if(prior&&prior.owner!==r.owner)throw Error("Conflicting player title owner: "+entry.name);
   if(!prior)p.titles.push({year:r.year,owner:r.owner,team:r.team,source:r.source});
   p.titles.sort((a,b)=>a.year-b.year);
  }
 }
 return players;
}
async function main(){
 const data=await read("public/data.json"),state=await read("archive-data/state.json"),names=await read("archive-data/player-names.json");
 const meta=await checked("https://api.sleeper.app/v1/players/nfl");if(!meta["4984"]?.espn_id)throw Error("Player identity crosswalk unavailable; preserving last verified archive");
 const archives=[],missing=[];
 for(let year=2010;year<=2022;year++){
  let a;try{a=await read("archive-data/player-lineups/espn-"+year+".json")}catch{}
  if(a){archives.push(a);continue}
  if(process.env.PHFFL_ESPN_PUBLIC_RETRY!=="1"){archives.push({year,source:"ESPN",expected:seasonGames(data,year).length*2,rows:[],titleRoster:[],errors:["Authenticated ESPN backfill pending"]});continue}
  missing.push({year,previous:a});
 }
 // First archive 2010–2022 exactly once if complete. Only retry incomplete seasons in later runs.
 for(let i=0;i<missing.length;i+=4){
  const values=await Promise.all(missing.slice(i,i+4).map(async({year,previous})=>{
   try{let a=await espnSeason(data,year);if(previous&&previous.rows.length>a.rows.length)a=previous;if(a.rows.length)await write("archive-data/player-lineups/espn-"+year+".json",a);console.log("ESPN",year,a.rows.length+"/"+a.expected,"exact",a.rows.filter(r=>r.full).length,"errors",a.errors.length);return a}
   catch(e){console.log("ESPN",year,e.message);return previous||{year,source:"ESPN",expected:seasonGames(data,year).length*2,rows:[],titleRoster:[],errors:[e.message]}}
  }));archives.push(...values);
 }
 for(let year=2023;year<=data.sync.latestYear;year++){
  let previous;try{previous=await read("archive-data/player-lineups/sleeper-"+year+".json")}catch{}
  const expected=seasonGames(data,year).length*2;
  if(previous?.rows.length===expected&&year<data.sync.latestYear){archives.push(previous);continue}
  const snap=state.league.years[year];let a=previous;
  if(snap?.leagueId&&snap.ownerMap){try{const weeks=[...new Set(seasonGames(data,year).map(g=>g.week))];let weekly=[];for(let i=0;i<weeks.length;i+=5)weekly.push(...await Promise.all(weeks.slice(i,i+5).map(async w=>({w,rows:await checked("https://api.sleeper.app/v1/league/"+snap.leagueId+"/matchups/"+w)}))));const b=sleeperSeason(data,year,weekly,snap.ownerMap,names,meta);if(b.rows.length>=(previous?.rows.length||0)){a=b;await write("archive-data/player-lineups/sleeper-"+year+".json",b)}}catch(e){console.log("Sleeper",year,e.message)}}
  if(a)archives.push(a);else archives.push({year,source:"Sleeper",expected,rows:[],titleRoster:[],errors:["No saved lineup data"]});
 }
 const out=aggregate(data,archives,meta);if(!out.players.length)throw Error("No player records recovered");
 const through=Math.max(...data.championships.filter(c=>c.season>=2010).map(c=>c.season));
 const completedSeasons=new Set(data.championships.filter(c=>c.season>=2005&&c.season<=through).map(c=>c.season)).size;
 const [directory,legacy,confirmed]=await Promise.all([fetchNflDirectory(),read("archive-data/legacy-production.json"),read("archive-data/confirmed-title-rosters.json")]);
 applyConfirmedTitleRosters(data,out.players,confirmed,directory);
 out.nflHistory=attachNflHistory(out.players,directory,legacy,meta,through,data.sync.latestYear);
 const previous=await read("archive-data/hall-of-fame.json").catch(()=>({classes:[],members:[]}));
 for(const m of previous.members||[]){const p=out.players.find(p=>p.id===m.id||p.aliases?.includes(m.id));if(p)m.id=p.id}
 const completed=archives.filter(a=>a.year<=through);
 const ready=completed.length===through-2009&&completed.every(a=>a.rows.length===a.expected&&a.expected>0&&a.titleRoster?.length);
 out.hallOfFame=hallOfFame(out.players,through,previous,ready,completedSeasons);
 out.hallOfFame.outlooks=careerOutlooks(out.players,data.sync.latestYear);
 out.hallOfFame.outlookRules=OUTLOOK_RULES;
 out.hallOfFame.outlookThrough=data.sync.latestYear;
 out.hallOfFame.defensiveLegends=defensiveLegends(out.players,through,previous.defensiveLegends,ready);
 // Compute the Tribunal from the same verified league and player archive. Its
 // evidence cache lives in player-lineups, already persisted by the daily job.
 // An unavailable draft endpoint must not erase prior grades or player updates.
 const tribunal=spawnSync("python3",[path.join(root,"scripts/trade-tribunal.py")],{input:JSON.stringify({players:out.players}),encoding:"utf8",timeout:180000,maxBuffer:16*1024*1024});
 if(tribunal.status===0){
  try{out.tradeTribunal=JSON.parse(tribunal.stdout);if(!Array.isArray(out.tradeTribunal.deals))throw Error("Invalid Tribunal output")}
  catch(e){out.tradeTribunal=null;console.error("Tribunal output invalid:",e.message)}
 }
 if(!out.tradeTribunal){
  const old=await read("public/players.json").catch(()=>null);
  out.tradeTribunal=old?.tradeTribunal?{...old.tradeTribunal,status:"stale"}:{version:1,status:"pending",deals:[]};
  console.error("Tribunal refresh unavailable; previous grades retained",String(tribunal.stderr||tribunal.error||"invalid output").slice(0,240));process.exitCode=2;
 }
 // Grade rookie-draft classes after the transaction evidence refresh.
 const draft=spawnSync("python3",[path.join(root,"scripts/rookie-draft.py")],{input:JSON.stringify({players:out.players}),encoding:"utf8",timeout:30000,maxBuffer:16*1024*1024});
 if(draft.status===0){
  try{out.rookieDraft=JSON.parse(draft.stdout);if(!Array.isArray(out.rookieDraft.picks))throw Error("Invalid rookie draft output")}
  catch(e){out.rookieDraft=null;console.error("Rookie draft output invalid:",e.message)}
 }
 if(!out.rookieDraft){
  const old=await read("public/players.json").catch(()=>null);
  out.rookieDraft=old?.rookieDraft?{...old.rookieDraft,status:"stale"}:{status:"pending",picks:[]};
  console.error("Rookie draft refresh unavailable; previous results retained",String(draft.stderr||draft.error||"invalid output").slice(0,240));process.exitCode=2;
 }
 await write("public/players.json",out);
 await write("archive-data/hall-of-fame.json",{version:out.hallOfFame.version,classes:out.hallOfFame.classes,members:out.hallOfFame.registryMembers,defensiveLegends:out.hallOfFame.defensiveLegends});
 console.log("Player archive",out.players.length,"players;",out.coverage.map(c=>c.year+":"+c.recovered+"/"+c.expected).join(", "));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
