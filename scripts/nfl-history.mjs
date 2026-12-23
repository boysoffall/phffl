// Public NFL identities and career seasons from nflverse; PHFFL results are never inferred.
export const NFL_DIRECTORY_URL="https://github.com/nflverse/nflverse-data/releases/download/players/players.csv";
export const LEGACY_SOURCE_URL="https://github.com/nflverse/nflverse-data/releases/tag/stats_player";
export const LEGACY_CREDIT=.60;
const POS=new Set(["QB","RB","WR","TE","K"]);
const norm=x=>String(x||"").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g,"");
const number=x=>x!==""&&x!=null&&Number.isFinite(+x)?+x:null;
const round=x=>Math.round(x*100)/100;
const pos=x=>x==="FB"?"RB":x;
// RFC 4180 parser (including escaped quotes and line breaks).
export function parseCsv(text){
 const rows=[];let row=[],field="",quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++}else quoted=!quoted}else if(!quoted&&c===","){row.push(field);field=""}else if(!quoted&&c==="\n"){row.push(field.replace(/\r$/,""));rows.push(row);row=[];field=""}else field+=c}
 if(field||row.length){row.push(field.replace(/\r$/,""));rows.push(row)}
 const header=rows.shift();if(!header?.includes("gsis_id")||!header.includes("last_season"))throw Error("Unexpected nflverse player directory");
 return rows.filter(r=>r.length===header.length).map(r=>Object.fromEntries(header.map((k,i)=>[k,r[i]])));
}
export async function fetchNflDirectory(){
 const r=await fetch(NFL_DIRECTORY_URL,{signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error("NFL directory HTTP "+r.status);
 const rows=parseCsv(await r.text());if(rows.length<10000||!rows.some(p=>p.espn_id==="2330"&&p.last_season==="2022"))throw Error("Incomplete NFL player directory");return rows;
}
export function attachNflHistory(players,rows,legacy,meta,through,currentYear){
 const byEspn=new Map(),byGsis=new Map(),byName=new Map(),sleeperByEspn=new Map();
 const add=(m,k,r)=>{if(k){const list=m.get(k)||[];list.push(r);m.set(k,list)}};
 for(const r of rows){add(byEspn,r.espn_id,r);add(byGsis,r.gsis_id,r);if(POS.has(pos(r.position)))add(byName,pos(r.position)+"|"+norm(r.display_name),r)}
 for(const p of Object.values(meta||{}))if(p.espn_id)add(sleeperByEspn,String(p.espn_id),p);
 const seenGsis=new Set();
 for(const p of players){
  if(!POS.has(p.position))continue;
  const e=p.id.startsWith("e:")?p.id.slice(2):null;
  const sleeper=[...new Set([p.id,...(p.aliases||[])].filter(id=>id.startsWith("s:")).map(id=>meta?.[id.slice(2)]).filter(Boolean).concat(e?sleeperByEspn.get(e)||[]:[]))];
  const exact=e?byEspn.get(e):null,gsis=[...new Set(sleeper.map(s=>s.gsis_id).filter(Boolean))];
  let r=exact?.length===1?exact[0]:gsis.length===1&&byGsis.get(gsis[0])?.length===1?byGsis.get(gsis[0])[0]:null;
  const years=[...Object.keys(p.seasons).map(Number),...p.titles.map(t=>t.year)];
  const first=Math.min(...years),last=Math.max(...years);
  if(!r&&!exact&&!gsis.length){const matches=(byName.get(p.position+"|"+norm(p.name))||[]).filter(x=>number(x.rookie_season)<=first&&number(x.last_season)>=first);if(matches.length===1)r=matches[0]}
  // Never attach a namesake or a previous generation to a modern PHFFL player.
  if(!r||pos(r.position)!==p.position||!r.gsis_id||(number(r.last_season)!=null&&number(r.last_season)<first-1)){p.nfl={eligibility:"unverified",eligible:false};continue}
  seenGsis.add(r.gsis_id);
  const lastSeason=number(r.last_season),rookieSeason=number(r.rookie_season);
  const explicitlyRetired=r.status==="RET"||r.ngs_status==="RET";
  const currentTeam=sleeper.some(s=>!!s.team&&s.status!=="Retired");
  const active=lastSeason===null||lastSeason>=currentYear||lastSeason>through||currentTeam||last>through;
  // Older directory records sometimes retain a stale ACT status (e.g. retired
  // Tom Brady); require two full completed seasons away unless retirement is explicit.
  const eligible=!active&&lastSeason!=null&&(explicitlyRetired||lastSeason<=through-2);
  p.nfl={id:r.gsis_id,rookieSeason,lastSeason,eligible,eligibility:eligible?(explicitlyRetired?"retired":"inactive_two_seasons"):active?"active":"waiting_period",explicitlyRetired};
  const early=legacy.players[r.gsis_id];
  if(early&&early.position===p.position){
   p.legacy={seasons:early.seasons,points:round(early.seasons.reduce((n,y)=>n+y.points,0)),games:early.seasons.reduce((n,y)=>n+y.games,0)};
   p.legacy.creditPoints=round(p.legacy.points*LEGACY_CREDIT);p.legacy.creditGames=round(p.legacy.games*LEGACY_CREDIT);
  }
 }
 const watch=Object.entries(legacy.players).filter(([id])=>!seenGsis.has(id)).map(([id,p])=>({id,name:p.name,position:p.position,seasons:p.seasons.length,points:round(p.seasons.reduce((n,y)=>n+y.points,0)),bestRank:Math.min(...p.seasons.map(y=>y.rank))})).sort((a,b)=>b.points-a.points).slice(0,18);
 return {source:"nflverse players and weekly player statistics",directoryUrl:NFL_DIRECTORY_URL,legacyUrl:LEGACY_SOURCE_URL,legacyCredit:LEGACY_CREDIT,range:legacy.range,scoring:legacy.scoring,limits:legacy.limits,unverifiedEarlyStars:watch};
}
