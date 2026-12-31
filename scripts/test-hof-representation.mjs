import assert from "node:assert/strict";
import fs from "node:fs/promises";
import vm from "node:vm";
const read=async p=>JSON.parse(await fs.readFile(new URL("../"+p,import.meta.url),"utf8"));
const [data,players]=await Promise.all([read("public/data.json"),read("public/players.json")]);
const main={addEventListener(){}};
const ctx=vm.createContext({document:{querySelector:()=>main,querySelectorAll:()=>[],addEventListener(){}},window:{addEventListener(){}},fetch:()=>new Promise(()=>{}),console,Intl,Date,URL,location:{hash:"#players"},history:{replaceState(){}}});
vm.runInContext(await fs.readFile(new URL("../public/app.js",import.meta.url),"utf8"),ctx);
ctx.data=data;ctx.players=players;
vm.runInContext("D=data;P=players",ctx);
const json=x=>JSON.parse(vm.runInContext("JSON.stringify("+x+")",ctx));
const h=players.hallOfFame,idx=json("hofRepIndex(P.hallOfFame,P.players,D.owners).counts");
const summary=json('(()=>{const r=hofRepIndex(P.hallOfFame,P.players,D.owners);return {pending:r.pending,defensePending:r.defensePending,individual:[...r.individual],defense:[...r.defense]}})()');
assert.equal(idx.reduce((n,x)=>n+x.individual,0)+summary.pending,h.members.length);
assert.equal(idx.reduce((n,x)=>n+x.defense,0)+summary.defensePending,h.defensiveLegends.members.length);
assert.ok(data.owners.every(o=>idx.some(r=>r.owner===o.owner_name)));
for(const [id,r] of [...summary.individual,...summary.defense]){
 if(r.owner){assert.equal(r.owner,r.rows[0].owner,id);assert.ok(r.rows.every(o=>o.points<=r.rows[0].points),id)}
 if(r.reason)assert.equal(r.owner,null,id);
 if(r.points>0&&r.owner)assert.ok(Math.abs(r.rows.reduce((n,x)=>n+x.pointShare,0)-100)<.001,id);
}
const get=name=>{const p=players.players.find(x=>x.name===name);return summary.individual.find(([id])=>id===p.id)?.[1]};
if(get("Adrian Peterson")){assert.equal(get("Adrian Peterson").owner,"Taylor Malcom");assert.ok(Math.abs(get("Adrian Peterson").leader.pointShare-91.63)<.05);}
if(get("Randy Moss")){assert.equal(get("Randy Moss").owner,null);assert.ok(get("Randy Moss").leader);}
if(get("Matt Ryan")){assert.equal(get("Matt Ryan").close,true);assert.equal(get("Matt Ryan").owner,"Isaac Short");}
ctx.fixture={seasons:{2020:{year:2020,points:100,starts:4,owners:{Alpha:{points:50,starts:3},Beta:{points:50,starts:1}}},2021:{year:2021,points:500,starts:5,owners:{Beta:{points:500,starts:5}}}},titles:[{year:2020,owner:"Beta"}]};
assert.equal(vm.runInContext("hofRepresentation(fixture,{through:2020}).owner",ctx),"Alpha");
assert.equal(vm.runInContext("hofRepresentation(fixture,{through:2021}).owner",ctx),"Beta");
assert.equal(vm.runInContext("hofRepresentation(fixture,{through:2020,track:'founding'}).owner",ctx),null);
vm.runInContext("fixture.seasons[2020].owners.Alpha.starts=2;fixture.seasons[2020].owners.Beta.starts=2",ctx);
assert.equal(vm.runInContext("hofRepresentation(fixture,{through:2020}).owner",ctx),null);
vm.runInContext("fixture.seasons[2020].owners.Beta.points=49",ctx);
assert.equal(vm.runInContext("hofRepresentation(fixture,{through:2020}).owner",ctx),null);
const html=vm.runInContext("playersPage()",ctx);
assert.match(html,/Franchise representation/);assert.match(html,/Representing owner/);assert.match(html,/Needs review/);
vm.runInContext('state.playerHofOwner="Taylor Malcom"',ctx);
const only=vm.runInContext("playersPage()",ctx);assert.match(only,/Taylor Malcom/);assert.match(only,new RegExp(idx.find(r=>r.owner==="Taylor Malcom").individual+" results"));
vm.runInContext('state.playerHofOwner="pending"',ctx);
assert.match(vm.runInContext("playersPage()",ctx),new RegExp(summary.pending+" results"));
vm.runInContext('state.playerView="defense";state.playerHofOwner="Taylor Conlon"',ctx);
const defense=vm.runInContext("playersPage()",ctx);assert.match(defense,/Representing owner/);
assert.equal((defense.match(/class="defense-plaque"/g)||[]).length,idx.find(r=>r.owner==="Taylor Conlon").defense);
vm.runInContext('state.playerView="hof";state.playerHofOwner="all"',ctx);
assert.match(vm.runInContext('playerProfile("e:10452")',ctx),/Hall of Fame representation/);
console.log("Verified HOF representation: "+(h.members.length-summary.pending)+" individual assigned, "+summary.pending+" awaiting review, "+(h.defensiveLegends.members.length-summary.defensePending)+" defensive assigned.");
console.log(idx.filter(r=>r.individual||r.defense).map(r=>r.owner+": "+r.individual+" | "+r.defense).join("\n"));
