// One-time import of sanitized ESPN boxscore documents exported from a signed-in league archive.
// No cookies, credentials, members or unrelated ESPN data are stored.
import fs from "node:fs/promises";
import {mapEspnTeams,espnRows} from "./player-archive.mjs";
const folder=process.argv[2];if(!folder)throw Error("Usage: node scripts/import-espn.mjs /path/to/weekly/json");
const base=JSON.parse(await fs.readFile(new URL("../archive-data/baseline.json",import.meta.url)));
const read=async(y,w)=>JSON.parse(await fs.readFile(folder+"/"+y+"_"+w+".json","utf8"));
for(let year=2010;year<=2022;year++){
 const games=base.games.filter(g=>g.year===year),weeks=[...new Set(games.map(g=>g.week))],first=await read(year,1).catch(()=>null);if(!first)continue;
 const map=mapEspnTeams(first,base,year),rows=[],errors=[];
 let final;
 for(const w of weeks){const x=await read(year,w).catch(()=>null);if(!x){errors.push("Week "+w+" not yet recovered");continue;}
 if(x.seasonId!==year||+x.scoringPeriodId!==w||String(x.id)!=="284043")throw Error("Invalid season/week");
 rows.push(...espnRows(x,base,year,w,map));if(w===Math.max(...weeks))final=x}
 const title=base.championships.find(c=>c.season===year),champion=final?.teams?.find(t=>map[t.id]===title?.champion),pos={1:"QB",2:"RB",3:"WR",4:"TE",5:"K",16:"D/ST"};
 const titleRoster=(champion?.roster?.entries||[]).map(e=>["e:"+e.playerId,e.playerPoolEntry?.player?.fullName,pos[e.playerPoolEntry?.player?.defaultPositionId]||""]).filter(p=>p[1]&&p[0]!=="e:0");
 const a={year,source:"ESPN",expected:games.length*2,rows,champion:title?.champion||null,titleRoster,errors};const dest=new URL("../archive-data/player-lineups/espn-"+year+".json",import.meta.url);
 const previous=await fs.readFile(dest,"utf8").then(JSON.parse).catch(()=>null);
 if(previous?.rows.length>rows.length)throw Error("Refusing to shrink "+year);
 await fs.writeFile(dest,JSON.stringify(a)+"\n");console.log(year,rows.length+"/"+a.expected,"exact",rows.filter(r=>r.full).length,"partial",rows.filter(r=>!r.full).length,"title",titleRoster.length,"missing weeks",errors.length);
}
