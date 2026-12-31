import assert from "node:assert/strict";
import fs from "node:fs/promises";
import vm from "node:vm";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {updateState,checkLeague} from "./refresh.mjs";
import {materialize,normalizeTransactions,backfillSleeperTrades,TRANSACTION_ROUNDS} from "../archive-data/sync.mjs";
const load=async p=>JSON.parse(await fs.readFile(new URL("../"+p,import.meta.url),"utf8"));
const [base,state,known,players,data]=await Promise.all(["archive-data/baseline.json","archive-data/state.json","archive-data/owner-ids.json","archive-data/player-names.json","public/data.json"].map(load));
const render=materialize(base,state.league,state.podcast,state.status);
assert.deepEqual(render.games,data.games);
assert.deepEqual(render.podcast.episodes,data.podcast.episodes);
assert.deepEqual(render.sync.transactions,data.sync.transactions);
assert.equal(data.games.length>=1569,true);
assert.equal(data.owners.length>=22,true);
assert.equal(data.podcast.episodes.length>=122,true);
assert.equal(data.sync.transactions.length>=447,true);
const fail=()=>Promise.reject(new Error("Test source outage"));
const result=await updateState(base,structuredClone(state),known,players,fail);
assert.deepEqual(result.data.games,data.games);
assert.deepEqual(result.data.sync.transactions,data.sync.transactions);
assert.deepEqual(result.data.podcast.episodes,data.podcast.episodes);
assert.ok(result.next.status.errors.league&&result.next.status.errors.podcast);
const missing=structuredClone(state.league);missing.years[missing.latestYear].games.pop();
assert.throws(()=>checkLeague(state.league,missing),/disappeared/);
const tx=structuredClone(state.league);tx.years[tx.latestYear].transactions=[];
assert.equal(checkLeague(state.league,tx).years[tx.latestYear].transactions.length,state.league.years[tx.latestYear].transactions.length);
const app=await fs.readFile(new URL("../public/app.js",import.meta.url),"utf8");
const ctx=vm.createContext({document:{querySelector:()=>({addEventListener(){}}),querySelectorAll:()=>[],addEventListener(){}},window:{addEventListener(){}},fetch:()=>new Promise(()=>{}),console,Intl,Date,URL,location:{hash:"#home"},history:{replaceState(){}}});
vm.runInContext(app,ctx);ctx.testData=data;vm.runInContext("D=testData",ctx);
for(const page of ["home","seasons","champions","owners","divisions","rivalry","recordBook","podcast","press","sources","transactions"])assert.ok(vm.runInContext(page+"()",ctx).length>30,page);
const ownerCareer=JSON.parse(vm.runInContext('JSON.stringify(ownerRecordRows(D,"career","wins"))',ctx));
assert.equal(ownerCareer.length,data.owners.filter(o=>o.seasons_with_full_records>0).length);
for(const r of ownerCareer){const o=data.owners.find(o=>o.owner_name===r.owner);assert.equal(r.wins,+o.wins);assert.equal(r.losses,+o.losses);assert.equal(r.ties,+o.ties);assert.ok(Math.abs(r.pf-o.points_for)<0.011);}
const ownerSeason=JSON.parse(vm.runInContext('JSON.stringify(ownerRecordRows(D,"season","pf"))',ctx));assert.ok(ownerSeason.every((r,i)=>!i||r.pf<=ownerSeason[i-1].pf));assert.equal(ownerSeason[0].pf,Math.max(...data.seasons.map(s=>+s.regular_season_points_for)));
const ownerPPG=JSON.parse(vm.runInContext('JSON.stringify(ownerRecordRows(D,"season","ppg","current","2026"))',ctx));assert.ok(ownerPPG.every(r=>r.year===2026&&r.membership==="Current"&&r.games>=8&&Math.abs(r.ppg-r.pf/r.games)<.011));
const ownerRate=JSON.parse(vm.runInContext('JSON.stringify(ownerRecordRows(D,"career","winPct","former"))',ctx));assert.ok(ownerRate.every(r=>r.membership==="Former"&&r.games>=30&&Math.abs(r.winPct-100*(r.wins+r.ties/2)/r.games)<.011));
const shame=JSON.parse(vm.runInContext('JSON.stringify(Object.keys(ownerShameMetrics).map(m=>({m,rows:ownerRecordRows(D,"season",m)})))',ctx));
for(const {m,rows} of shame){assert.ok(rows.length);assert.ok(rows.every(r=>!r.ongoing));const asc=!["mostPA","mostPAPG"].includes(m);assert.ok(rows.every((r,i)=>!i||(asc?r.value>=rows[i-1].value:r.value<=rows[i-1].value)));}
const unfinished={...data.seasons[0],season:"2099",season_status:"In progress",wins:"0",losses:"1",ties:"0",regular_season_points_for:"0",regular_season_points_against:"500"};
ctx.shameFixture={...data,seasons:[...data.seasons,unfinished]};
assert.equal(vm.runInContext('ownerRecordRows(shameFixture,"season","fewPoints","all","2099").length',ctx),0);
assert.equal(vm.runInContext('ownerRecordRows(shameFixture,"season","losses","all","2099").length',ctx),0);
assert.ok(vm.runInContext('ownerRecordRankSelect("season","fewPoints")',ctx).includes("Hall of Shame"));
assert.ok(!vm.runInContext('ownerRecordRankSelect("career","wins")',ctx).includes("Fewest points scored"));
const ownerAllowed=JSON.parse(vm.runInContext('JSON.stringify(ownerRecordRows(D,"career","papg"))',ctx));assert.ok(ownerAllowed.every((r,i)=>!i||r.papg>=ownerAllowed[i-1].papg));
assert.ok(vm.runInContext("recordBook()",ctx).includes("Owner records"));assert.ok(vm.runInContext("recordBook()",ctx).includes("Greatest and worst single games"));
const divisions=vm.runInContext("divisionStats(D.games,divisionAlignment())",ctx);

assert.equal(divisions.rows.length,divisions.wins[1]+divisions.wins[2]+divisions.ties);
ctx.baselineData=base;
const originalDivision=vm.runInContext("divisionStats(baselineData.games,confirmed2026Division)",ctx);
assert.equal(Object.keys(originalDivision.owners).length,12);
assert.equal(originalDivision.wins[2],303);assert.equal(originalDivision.wins[1],283);assert.equal(originalDivision.ties,1);
const historical=vm.runInContext("divisionStats(baselineData.games,confirmedHistoricalDivision)",ctx);
assert.equal(Object.keys(historical.owners).length,21);
assert.equal(historical.rows.length,886);assert.equal(historical.wins[1],445);assert.equal(historical.wins[2],439);assert.equal(historical.ties,2);
assert.ok(base.games.every(g=>Object.hasOwn(historical.owners,g.a)&&Object.hasOwn(historical.owners,g.b)));
assert.equal(Object.keys(vm.runInContext('divisionAlignment("current")',ctx)).length,12);
assert.ok(vm.runInContext("divisions()",ctx).includes("Current owners only"));
assert.ok(vm.runInContext("divisions()",ctx).includes("pigskin-power.jpg"));
assert.ok(vm.runInContext("divisions()",ctx).includes("gridiron-go-rillas.jpg"));
assert.ok(vm.runInContext("home()",ctx).includes("Power House"));
assert.ok(vm.runInContext("divisions()",ctx).includes("division"));
console.log("Archive intact; outage and missing-data protection, and all page render tests passed. Public Pages version intentionally has no login.");

import {hallOfFame,careerOutlooks,gradeOutlook,OUTLOOK_RULES} from "./hall-of-fame.mjs";
const playerData=await load("public/players.json");
ctx.testPlayers=playerData;vm.runInContext("P=testPlayers",ctx);
const playerRecordResults=JSON.parse(vm.runInContext('JSON.stringify(["game","season","career"].map(mode=>playerRecordRows(P.players,mode)))',ctx));
for(const rows of playerRecordResults){assert.ok(rows.length>100);assert.ok(rows.every((r,i)=>!i||r.points<=rows[i-1].points));assert.equal(rows[0].rank,1)}
assert.equal(new Set(playerRecordResults[0].map(r=>r.p.id)).size,playerRecordResults[0].length);
assert.equal(new Set(playerRecordResults[2].map(r=>r.p.id)).size,playerRecordResults[2].length);
const expectedCareer=playerData.players.filter(p=>Object.values(p.seasons).some(s=>s.starts>0)).map(p=>Math.round(Object.values(p.seasons).reduce((sum,s)=>sum+(s.starts>0?s.points:0),0)*100)/100);
assert.equal(playerRecordResults[2][0].points,Math.max(...expectedCareer));
const wr=JSON.parse(vm.runInContext('JSON.stringify(playerRecordRows(P.players,"game","WR","2020"))',ctx));assert.ok(wr.length);assert.ok(wr.every(r=>r.p.position==="WR"&&r.best.year===2020));
const dst=JSON.parse(vm.runInContext('JSON.stringify(playerRecordRows(P.players,"season","D/ST","2025"))',ctx));assert.ok(dst.length);assert.ok(dst.every(r=>r.p.position==="D/ST"&&r.year===2025));
assert.ok(vm.runInContext('playerRecordsPage()',ctx).includes('Highest single-game points'));
assert.ok(vm.runInContext('playerRecordsPage()',ctx).includes('No pre-2010 Hall-only estimates'));
assert.ok(vm.runInContext('recordBook()',ctx).includes('#records/players'));
vm.runInContext('location.hash="#records/players"',ctx);assert.ok(vm.runInContext('recordBook()',ctx).includes('Player records'));vm.runInContext('location.hash="#home"',ctx);

assert.ok(vm.runInContext("playersPage()",ctx).includes("Championships won"));
assert.ok(vm.runInContext("playersPage()",ctx).includes("The Gold Jacket Club")||vm.runInContext("playersPage()",ctx).includes("THE GOLD JACKET CLUB"));
assert.ok(vm.runInContext("playerProfile(P.players[0].id)",ctx).includes("Championships won"));
if(playerData.hallOfFame){
 const h=playerData.hallOfFame;
 assert.ok(h.members.length>0);
 assert.equal(new Set(h.members.map(m=>m.id)).size,h.members.length);
 assert.ok(h.members.every(m=>playerData.players.some(p=>p.id===m.id)));
 if(h.version===2){
  assert.deepEqual(hallOfFame(playerData.players,h.through,h,true,h.completedSeasons).members,h.members);
  assert.equal(h.target,2*h.completedSeasons);
  assert.ok(h.members.every(m=>playerData.players.find(p=>p.id===m.id).nfl?.eligible));
  assert.ok(h.candidates.every(c=>playerData.players.find(p=>p.id===c.id).nfl?.eligible));
  assert.ok(h.registryMembers.filter(m=>m.track==="founding").length<=5);
  assert.equal(h.registryMembers.length,h.classes.reduce((n,c)=>n+c.inducted,0));
  assert.equal(h.members.length+h.suspendedMembers.length,h.registryMembers.length);
  assert.ok(h.candidates.every(c=>c.starts>=40||(c.starts>=5&&c.starts+c.estimatedStarts>=40)));
  assert.ok(!h.members.some(m=>playerData.players.find(p=>p.id===m.id).name==="Patrick Mahomes"&&!playerData.players.find(p=>p.id===m.id).nfl.eligible));
  assert.ok(vm.runInContext("playersPage()",ctx).includes("Legacy point credit"));
  const ap=playerData.players.find(p=>p.id==="e:10452");
  assert.ok(ap.legacy?.creditPoints>0&&ap.legacy.seasons.every(y=>y.year>=2005&&y.year<=2009));
  assert.ok(Math.abs(Object.values(ap.seasons).reduce((sum,y)=>sum+y.points,0)-1267.1)<.01);
  assert.ok(vm.runInContext('playerProfile("e:10452")',ctx).includes("Hall-only estimated point credit"));
 }else{
  assert.equal(h.members.length,h.classes.reduce((n,c)=>n+c.inducted,0));
  assert.ok(h.candidates.every(c=>c.starts>=40));
 }
 assert.ok(h.candidates.every(c=>c.score>=0&&c.score<=100));
 assert.ok(h.candidates.every((c,i)=>!i||h.candidates[i-1].score>=c.score));
 assert.ok(playerData.coverage.filter(c=>c.year<=2022).every(c=>c.recovered===c.expected));
 assert.ok(playerData.players.filter(p=>p.name==="Ja'Marr Chase").length===1);
}
console.log("Player archive, championship column, and permanent Hall of Fame tests passed.");

import {attachNflHistory} from "./nfl-history.mjs";
const tinyPlayers=[{id:"e:1",name:"Retired Example",position:"QB",seasons:{2010:{year:2010,starts:45,points:1000,w:30,l:15,t:0}},titles:[]},{id:"e:2",name:"Active Example",position:"QB",seasons:{2025:{year:2025,starts:60,points:3000,w:40,l:20,t:0}},titles:[]}];
const nflRows=[{espn_id:"1",gsis_id:"retired",display_name:"Retired Example",position:"QB",rookie_season:"2005",last_season:"2021",status:"ACT",ngs_status:""},{espn_id:"2",gsis_id:"active",display_name:"Active Example",position:"QB",rookie_season:"2017",last_season:"2026",status:"ACT",ngs_status:""}];
attachNflHistory(tinyPlayers,nflRows,{players:{},range:[2005,2009]}, {},2025,2026);
const revised=hallOfFame(tinyPlayers,2025,{version:1,classes:[{through:2025}],members:[{id:"e:2"}]},true,21);
assert.equal(revised.target,42);
assert.deepEqual(revised.members.map(m=>m.id),["e:1"]);
assert.equal(revised.candidates.length,1);
tinyPlayers[0].nfl.eligible=false;
const comeback=hallOfFame(tinyPlayers,2025,revised,true,21);
assert.equal(comeback.members.length,0);assert.equal(comeback.suspendedMembers.length,1);assert.equal(comeback.registryMembers.length,1);
console.log("Retirement eligibility, rule migration, and comeback suspension passed.");

// Active-player estimates are informational and do not alter the official ballot.
const grade=(score,starts,bestPeak,nflSeasons,status="active")=>gradeOutlook({score,starts,bestPeak,nflSeasons,status,eligible:false,qualified:starts>=40});
assert.equal(grade(85,80,90,10),"first-ballot");
assert.equal(grade(84,80,90,10),"lock");
assert.equal(grade(75,55,80,7),"lock");
assert.equal(grade(60,25,70,5),"potential");
assert.equal(grade(35,12,85,2),"potential");
assert.equal(grade(45,20,65,4),"potential");
assert.equal(grade(20,9,20,2),"too-early");
assert.equal(grade(20,50,40,8),"unlikely");
assert.equal(grade(90,100,90,10,"unverified"),"unverified");
assert.equal(gradeOutlook({status:"retired",eligible:true,qualified:true}),"ballot");
assert.ok(careerOutlooks(tinyPlayers,2025).some(o=>o.id==="e:2"&&o.status==="active"));
if(playerData.hallOfFame?.outlooks){
 const h=playerData.hallOfFame;
 assert.deepEqual(h.outlookRules,OUTLOOK_RULES);
 assert.deepEqual(h.outlooks,careerOutlooks(playerData.players,h.outlookThrough));
 assert.equal(new Set(h.outlooks.map(o=>o.id)).size,h.outlooks.length);
 assert.ok(h.outlooks.every(o=>o.score>=0&&o.score<=100&&Math.abs(Object.values(o.components).reduce((a,b)=>a+b,0)-o.score)<0.04));
 assert.ok(h.outlooks.every(o=>o.status!=="active"||!h.members.some(m=>m.id===o.id)));
 const active=h.outlooks.find(o=>o.status==="active"&&o.grade==="first-ballot");
 assert.ok(active);
 ctx.activePlayerId=active.id;
 assert.ok(vm.runInContext("playerProfile(activePlayerId)",ctx).includes("Hall of Fame outlook"));
 assert.ok(vm.runInContext("playerProfile(activePlayerId)",ctx).includes("1st ballot track"));
 const scoreFields=["Career points","Peak performance","Longevity","Championships","Winning record"];
 for(const m of h.members){
  ctx.memberId=m.id;
  const profile=vm.runInContext("playerProfile(memberId)",ctx);
  assert.ok(profile.includes("Hall of Fame score breakdown")&&profile.includes("CURRENT CAREER SCORE")&&profile.includes("Inducted"),m.id);
  assert.ok(scoreFields.every(field=>profile.includes(field)),m.id);
  assert.ok(profile.includes(m.track==="founding"?"Permanent founding-era induction score":"Permanent induction score"),m.id);
  if(m.track==="founding")assert.ok(profile.includes("70% early-career positional NFL production")&&profile.includes("30% best-three early-season ranks"),m.id);
 }
 const retired=h.outlooks.find(o=>["retired","inactive_two_seasons"].includes(o.status)&&!h.members.some(m=>m.id===o.id));
 assert.ok(retired);
 ctx.retiredId=retired.id;
 const retiredProfile=vm.runInContext("playerProfile(retiredId)",ctx);
 assert.ok(retiredProfile.includes("Hall of Fame score breakdown")&&scoreFields.every(field=>retiredProfile.includes(field)));
 const defense=playerData.players.find(p=>p.position==="D/ST");
 ctx.defenseId=defense.id;
 assert.ok(vm.runInContext("playerProfile(defenseId)",ctx).includes("do not receive a Hall score"));

 vm.runInContext('state.playerView="active";state.playerOutlook="first-ballot"',ctx);
 const list=vm.runInContext("playersPage()",ctx);
 assert.ok(list.includes("Future Hall of Famers?")&&list.includes("Hall outlook")&&list.includes("1st ballot track"));
 vm.runInContext('state.playerView="all";state.playerOutlook="all"',ctx);
 assert.ok(vm.runInContext("playersPage()",ctx).includes("Active players"));
 vm.runInContext('state.playerView="hof"',ctx);
 assert.ok(!vm.runInContext("playersPage()",ctx).includes("Current Career Score"));
 assert.deepEqual(hallOfFame(playerData.players,h.through,h,true,h.completedSeasons).candidates,h.candidates);
}
console.log("Career outlook grades, active-player rendering, score components, and ballot isolation passed.");

import {defensiveLegends,DEFENSIVE_RULES} from "./hall-of-fame.mjs";
// Twenty-one equal-start seasons create exact percentile increments of five.
const defenseFixtures=Array.from({length:21},(_,i)=>({id:"d:"+i,name:"Defense "+i,position:"D/ST",seasons:{2025:{year:2025,starts:10,postStarts:2,points:100+i*8,postPoints:100,owners:{Owner:{starts:10}}}},titles:i===17?[{year:2025,owner:"Owner"}]:[],titleStarts:[]}));
defenseFixtures.push({id:"short",name:"Short",position:"D/ST",seasons:{2025:{year:2025,starts:9,postStarts:2,points:999,postPoints:0}},titles:[],titleStarts:[]});
const inauguralDefenses=defensiveLegends(defenseFixtures,2025,null,true);
assert.equal(inauguralDefenses.population,21);
assert.deepEqual(inauguralDefenses.members.map(m=>m.id),["d:20","d:19","d:18","d:17"]);
const bonusDefense=inauguralDefenses.members.find(m=>m.id==="d:17");
assert.equal(bonusDefense.threshold,85);assert.equal(bonusDefense.bonus,DEFENSIVE_RULES.championshipBonus);
assert.equal(bonusDefense.titleGameStarter,false);assert.equal(bonusDefense.championOwner,"Owner");
assert.equal(bonusDefense.starts,8);assert.equal(bonusDefense.points,136);assert.equal(bonusDefense.ppg,17);
assert.deepEqual(defensiveLegends(defenseFixtures,2026,inauguralDefenses,false),inauguralDefenses);
defenseFixtures[0].seasons[2026]={year:2026,starts:10,postStarts:0,points:300,postPoints:0};
const futureDefenses=defensiveLegends(defenseFixtures,2026,inauguralDefenses,true);
assert.equal(futureDefenses.through,2026);
assert.deepEqual(futureDefenses.members.slice(0,4),inauguralDefenses.members);
assert.deepEqual(futureDefenses.members.slice(4).map(m=>[m.id,m.season]),[["d:0",2026]]);
assert.deepEqual(defensiveLegends(defenseFixtures,2026,futureDefenses,true),futureDefenses);
const oldDefenses=playerData.hallOfFame.defensiveLegends;
const liveDefenses=defensiveLegends(playerData.players,playerData.hallOfFame.through,oldDefenses,true);
assert.ok(liveDefenses.members.every(m=>m.starts>=8&&m.pointsPercentile>=m.threshold&&m.ppgPercentile>=m.threshold&&m.threshold===(m.championship?85:90)));
if(oldDefenses)assert.deepEqual(defensiveLegends(playerData.players,playerData.hallOfFame.through,oldDefenses,playerData.hallOfFame.ready),oldDefenses);
if(liveDefenses.through===2025){assert.equal(liveDefenses.members.length,8);assert.equal(liveDefenses.population,123);assert.equal(liveDefenses.members[0].points,198);}
ctx.liveDefenses=liveDefenses;
vm.runInContext("P.hallOfFame.defensiveLegends=liveDefenses;state.playerView='defense'",ctx);
const wing=vm.runInContext("playersPage()",ctx);
assert.ok(wing.includes('Defensive Legends')&&wing.includes('85th percentile')&&wing.includes('Class of'));
assert.ok(wing.includes('points-per-start percentiles')&&wing.includes('Winning title-game starter'));
const defenseInductee=liveDefenses.members[0];ctx.defenseInducteeId=defenseInductee.id;
assert.ok(vm.runInContext("playerProfile(defenseInducteeId)",ctx).includes('defense-plaque'));
vm.runInContext("state.playerView='hof'",ctx);
if(!oldDefenses)delete playerData.hallOfFame.defensiveLegends;
console.log("Defensive Legends inaugural ballot, championship roster bonus, season cutoff, permanence, and wing rendering passed.");



// Next-class view uses verified qualification, includes players finishing the
// waiting period, and never reconsiders a permanent or suspended member.
const nextBallotPlayer=(id,eligibility,lastSeason,eligible=false,position="QB")=>({id,name:id,position,seasons:{2020:{year:2020,starts:45,points:1000}},titles:[],titleStarts:[],nfl:{eligibility,lastSeason,eligible}});
const ballotFixtures=[
 nextBallotPlayer("now","retired",2025,true),
 nextBallotPlayer("waiting","waiting_period",2024),
 nextBallotPlayer("too-recent","waiting_period",2025),
 nextBallotPlayer("active","active",2024),
 nextBallotPlayer("unknown","unverified",2020),
 nextBallotPlayer("below-minimum","retired",2020,true),
 nextBallotPlayer("member","retired",2020,true),
 nextBallotPlayer("suspended","retired",2020,true),
 nextBallotPlayer("defense","retired",2020,true,"D/ST")
];
ctx.ballotFixtures=ballotFixtures;
ctx.ballotFixtureHall={classes:[{through:2025}],registryMembers:[{id:"member"},{id:"suspended"}],outlookThrough:2026,outlooks:ballotFixtures.map(p=>({id:p.id,score:70,provisional:p.id==="below-minimum"}))};
assert.equal(vm.runInContext("nextHallBallot(ballotFixtureHall,ballotFixtures).year",ctx),2027);
assert.equal(vm.runInContext("JSON.stringify([...nextHallBallot(ballotFixtureHall,ballotFixtures).entries.keys()])",ctx),'["now","waiting"]');
assert.equal(vm.runInContext("nextHallBallot(ballotFixtureHall,ballotFixtures).entries.get('waiting').pending",ctx),true);
assert.equal(vm.runInContext("nextHallBallot(ballotFixtureHall,ballotFixtures).entries.get('now').pending",ctx),false);
vm.runInContext('state.playerView="eligible";state.playerSort="score"',ctx);
const eligiblePage=vm.runInContext("playersPage()",ctx);
assert.ok(eligiblePage.includes("Eligible players")&&eligiblePage.includes('data-player-view="eligible" class="selected" aria-pressed="true"'));
const nextBallotIds=JSON.parse(vm.runInContext("JSON.stringify([...nextHallBallot(P.hallOfFame,P.players).entries.keys()])",ctx));
assert.ok(nextBallotIds.every(id=>!playerData.hallOfFame.registryMembers.some(m=>m.id===id)));
vm.runInContext('state.playerView="hof"',ctx);
console.log("Next-class eligible-player filtering and waiting-period projection passed.");

// Race to Three: chapter windows must reset despite earlier/later lifetime trophies.
const chapters=JSON.parse(vm.runInContext("JSON.stringify(raceChapters(2026))",ctx));
assert.deepEqual(chapters.slice(0,2).map(c=>[c.chapter,c.start,c.ended,c.winner]),[[1,2005,2016,"Taylor Malcom"],[2,2017,2025,"Ben Nielsen"]]);
assert.equal(chapters[2].start,2026);
assert.equal(chapters[0].counts["Ben Nielsen"],1);
assert.equal(chapters[1].counts["Taylor Malcom"],1);
assert.equal(chapters[1].counts["Ben Nielsen"],3);
assert.deepEqual(JSON.parse(vm.runInContext("JSON.stringify(raceChapters(2026).slice(0,2).map(c=>winningTitles(c).map(t=>t.season)))",ctx)),[[2012,2015,2016],[2019,2022,2025]]);
const club=vm.runInContext("dynastyPage()",ctx);
assert.ok(club.includes("The Maroon")&&club.includes("Empire Pot")&&club.includes("#dynasty/1")&&club.includes("#dynasty/2"));
assert.ok(vm.runInContext("home()",ctx).includes("#dynasties"));
assert.ok(vm.runInContext("ownerPage('Taylor Malcom')",ctx).includes("#dynasty/1"));
assert.ok(vm.runInContext("ownerPage('Ben Nielsen')",ctx).includes("#dynasty/2"));
assert.ok(vm.runInContext("dynastyDetail(1)",ctx).includes("Aaron Rodgers"));
assert.ok(vm.runInContext("dynastyDetail(2)",ctx).includes("Patrick Mahomes"));
const top=JSON.parse(vm.runInContext("JSON.stringify(raceChapters(2026).slice(0,2).map(c=>chapterPlayers(c)[0]))",ctx));
assert.equal(top[0].p.name,"Aaron Rodgers");assert.ok(Math.abs(top[0].points-2437.4)<.01);
assert.equal(top[1].p.name,"Patrick Mahomes");assert.ok(Math.abs(top[1].points-2579.6)<.01);
assert.deepEqual(JSON.parse(vm.runInContext("JSON.stringify(raceChapters(2026).slice(0,2).map(c=>chapterStats(c).reg))",ctx)),[{w:61,l:23,t:0},{w:76,l:43,t:0}]);
if(playerData.championshipLineups){
 const lineups=playerData.championshipLineups;
 assert.equal(new Set(lineups.map(l=>l.year)).size,lineups.length);
 for(const l of lineups){
  assert.ok(data.championships.some(c=>c.season===l.year&&c.champion===l.owner&&c.runner_up===l.opponent));
  assert.ok(l.starts.every(s=>playerData.players.some(p=>p.id===s.id)));
  if(l.full)assert.ok(Math.abs(l.starts.reduce((n,s)=>n+s.points,0)-l.score)<.011);
 }
 const a=lineups.find(l=>l.year===2016),b=lineups.find(l=>l.year===2025);
 assert.equal(a.starts[0].name,"David Johnson");assert.equal(b.starts[0].name,"Christian McCaffrey");
 assert.equal(a.score,125.7);assert.equal(b.score,124.9);
 assert.ok(vm.runInContext("dynastyDetail(1)",ctx).includes("David Johnson"));
 assert.ok(vm.runInContext("dynastyDetail(2)",ctx).includes("Christian McCaffrey"));
 assert.ok(vm.runInContext("dynastyDetail(2)",ctx).includes("Individual explosions"));
}
console.log("Chapter reset, chapter winners, closed-chapter records, title lineups and owner-specific player scoring passed.");

// Trade archive: verify deal identity, actual historic owner, pick and budget transfers.
const fixture={transaction_id:"test-trade",type:"trade",status:"complete",leg:1,created:1700000000000,roster_ids:[1,2,3],adds:{"100":2},drops:{"100":1},draft_picks:[{season:"2025",round:1,roster_id:3,previous_owner_id:2,owner_id:1}],waiver_budget:[{sender:1,receiver:3,amount:15}]};
const map={1:{owner:"Sam Harvey"},2:{owner:"Jake Meyer"},3:{owner:"Taylor Conlon"}};
const normalized=normalizeTransactions([fixture,fixture,{...fixture,transaction_id:"pending",status:"pending"}],2023,map,{"100":"Test Player"});
assert.equal(normalized.length,1);
assert.deepEqual(normalized[0].owners,["Sam Harvey","Jake Meyer","Taylor Conlon"]);
assert.deepEqual(normalized[0].picks[0],{season:"2025",round:1,originalOwner:"Taylor Conlon",from:"Jake Meyer",to:"Sam Harvey"});
assert.deepEqual(normalized[0].faab,[{from:"Sam Harvey",to:"Taylor Conlon",amount:15}]);
ctx.fixtureDeals=normalized;
const fstats=JSON.parse(vm.runInContext("JSON.stringify(tradeStats(fixtureDeals))",ctx));
assert.equal(fstats.total,1);assert.equal(fstats.owners.length,3);assert.ok(fstats.owners.every(o=>o.count===1&&o.topPartners.length===2));assert.equal(fstats.pairs.length,3);
const archivedBase={seasons:Object.entries(map).map(([id,o])=>({season:"2023",platform:"Sleeper",owner:o.owner,sleeper_username:"user"+id,source_url:"https://api.sleeper.app/v1/league/123/rosters"}))};
let checked=[];
const mock=async url=>{
 if(url.endsWith("/users"))return Object.keys(map).map(id=>({user_id:id,display_name:"user"+id}));
 if(url.endsWith("/rosters"))return Object.keys(map).map(id=>({owner_id:id,roster_id:Number(id)}));
 if(url.includes("/transactions/")){const w=Number(url.split("/").at(-1));checked.push(w);return w===0?[fixture]:[];}
 return {league_id:"123",season:"2023",sport:"nfl",status:"complete",settings:{num_teams:3}};
};
const backfill=await backfillSleeperTrades(archivedBase,{}, {}, {"100":"Test Player"},mock);
assert.equal(backfill[2023].status,"verified");assert.deepEqual(checked.sort((a,b)=>a-b),TRANSACTION_ROUNDS);assert.equal(backfill[2023].transactions.length,1);
const retry=await backfillSleeperTrades(archivedBase,{historicalTrades:{2023:{...backfill[2023],status:"retry"}}},{},{},async()=>{throw Error("outage")});
assert.equal(retry[2023].status,"retry");assert.deepEqual(retry[2023].transactions,backfill[2023].transactions);
assert.equal(new Set(data.sync.transactions.map(t=>t.id)).size,data.sync.transactions.length);
const totals={2023:28,2024:29,2025:27};
for(const c of data.sync.transactionCoverage||[])if(c.scope==="Trades only"&&c.status==="verified"){
 const moves=data.sync.transactions.filter(t=>t.year===c.year);
 assert.ok(moves.every(t=>t.type==="trade"&&t.owners.length>=2&&!t.owners.includes("Unknown roster")));
 if(totals[c.year])assert.ok(moves.length>=totals[c.year]);
}
const tradePage=vm.runInContext("transactions()",ctx);
assert.ok(tradePage.includes("Trade Center")&&tradePage.includes("Most frequent partner"));
assert.ok(vm.runInContext("tradeReceipt(fixtureDeals[0],'Sam Harvey')",ctx).includes("2025 round 1 pick"));
console.log("Sleeper trade archive, multi-team counting, rookie pick and FAAB attribution, historical coverage and failure retention passed.");

// Commissioner-confirmed roster membership is independent of recovered starts.
import {applyConfirmedTitleRosters} from "./player-archive.mjs";
const confirmed=await load("archive-data/confirmed-title-rosters.json");
const identities=confirmed.flatMap(r=>r.players.map(p=>({gsis_id:p.gsisId,espn_id:p.id.slice(2),display_name:p.name,position:p.position,rookie_season:"2004",last_season:"2015"})));
const confirmedPlayers=structuredClone(playerData.players),jacksonBefore=structuredClone(confirmedPlayers.find(p=>p.id==="e:5549"));
applyConfirmedTitleRosters(data,confirmedPlayers,confirmed,identities);
applyConfirmedTitleRosters(data,confirmedPlayers,confirmed,identities);
for(const entry of confirmed[0].players){
 const p=confirmedPlayers.find(p=>p.id===entry.id);
 assert.equal(p.titles.filter(t=>t.year===2006&&t.owner==="Taylor Conlon"&&t.source==="Commissioner-confirmed").length,1);
 assert.ok(!p.titleStarts.includes(2006)&&!p.seasons[2006]);
}
assert.deepEqual(confirmedPlayers.find(p=>p.id==="e:5549").seasons,jacksonBefore.seasons);
ctx.confirmedPreview={...playerData,players:confirmedPlayers};vm.runInContext("P=confirmedPreview",ctx);
assert.ok(vm.runInContext("champions()",ctx).includes("Larry Johnson"));
assert.ok(vm.runInContext("ownerPage('Taylor Conlon')",ctx).includes("T.J. Houshmandzadeh"));
assert.ok(vm.runInContext("playerProfile('e:4485')",ctx).includes("Commissioner-confirmed"));
assert.ok(vm.runInContext("playerProfile('e:2753')",ctx).includes("No season box scores recovered"));
console.log("Commissioner-confirmed early roster, title count, owner page, identity and no invented scoring checks passed.");

// A grade is official only when all material evidence is traceable or both
// mixed-package allocation tests agree. Every original deal is counted once.
execFileSync("python3",[fileURLToPath(new URL("./test-trade-tribunal.py",import.meta.url))],{stdio:"inherit"});
const tribunal=playerData.tradeTribunal;
if(tribunal?.status==="verified"){
 const deals=tribunal.deals,sourceTrades=data.sync.transactions.filter(t=>t.type==="trade"),ids=new Set(sourceTrades.map(t=>t.id));
 assert.equal(new Set(deals.map(d=>d.id)).size,deals.length);
 assert.equal(deals.length,sourceTrades.length);
 assert.ok(deals.every(d=>ids.has(d.id)));
 const official=deals.filter(d=>d.official);
 assert.ok(official.every(d=>["High confidence","Estimated"].includes(d.status)&&d.sides.length===2&&d.sides.every(s=>!s.flags.length)&&d.grade.winner===d.alternative.winner));
 assert.ok(deals.filter(d=>d.sides?.length===2).every(d=>Math.abs(d.sides.reduce((n,s)=>n+s.score,0)-100)<.011));
 for(const d of deals.filter(d=>d.status==="Not mature"))assert.ok(!d.official&&!d.sides);
 assert.ok(deals.flatMap(d=>d.sides||[]).flatMap(s=>s.receipts).every(p=>p.fraction>0&&p.fraction<=1&&p.value>=0&&p.from<=p.to));
 const severity=["Draw","Close win","Moderate win","Landslide"];
 for(const d of official){
  const weighted=d.weightedGrade||d.grade;
  assert.equal(weighted.winner,d.alternative.winner);
  assert.equal(d.grade.label,severity[Math.min(severity.indexOf(weighted.label),severity.indexOf(d.alternative.label))]);
  assert.equal(!!d.marginSensitive,weighted.label!==d.alternative.label);
  if(d.marginSensitive)assert.equal(d.status,"Estimated");
 }
 for(const d of deals.filter(d=>d.status==="Model-sensitive"))if(tribunal.version>=2)assert.notEqual(d.grade.winner,d.alternative.winner);
 for(const d of deals)for(const s of d.sides||[])for(const p of s.unrealizedPicks||[]){
  assert.ok(p.pick&&p.reason&&p.fraction>0&&p.fraction<=1);
  assert.ok(!s.flags.includes("Unresolved pick: "+p.pick));
 }
 const knownGrade=deals.find(d=>d.id==="991199139209744384");
 if(knownGrade?.official){assert.equal(knownGrade.grade.label,"Draw");assert.equal(knownGrade.status,"High confidence")}
 const knownPick=deals.find(d=>d.id==="1130535346237935616");
 if(knownPick?.official){assert.equal(knownPick.grade.winner,"Nic Lauterbach");assert.ok(knownPick.sides.some(s=>s.flows.some(f=>f.to.some(n=>n.includes("Brock Bowers")))))}
 ctx.fullPlayerArchive=playerData;vm.runInContext("P=fullPlayerArchive",ctx);
 const page=vm.runInContext("tribunalPage()",ctx);
 assert.ok(page.includes("Court is in session")&&page.includes("The owner verdicts"));
 assert.ok(vm.runInContext("transactions()",ctx).includes("#tribunal"));
 const board=JSON.parse(vm.runInContext("JSON.stringify(tribunalLeaderboard(P.tradeTribunal.deals))",ctx));
 assert.equal(board.reduce((n,r)=>n+r.n,0),official.length*2);
 assert.equal(board.reduce((n,r)=>n+r.w,0),board.reduce((n,r)=>n+r.l,0));
 if(knownPick)assert.ok(vm.runInContext("tribunalPage('1130535346237935616')",ctx).includes("Brock Bowers"));
 const marginCase=official.find(d=>d.marginSensitive);
 if(marginCase)assert.ok(vm.runInContext("tribunalPage("+JSON.stringify(marginCase.id)+")",ctx).includes("less severe verdict"));
 const unrealizedCase=deals.find(d=>d.sides?.some(s=>s.unrealizedPicks?.length));
 if(unrealizedCase)assert.ok(vm.runInContext("tribunalPage("+JSON.stringify(unrealizedCase.id)+")",ctx).includes("Unrealized draft capital"));
 console.log("Tribunal maturity, evidence exclusions, win/loss consistency, score conservation, rookie picks and case page tests passed.");
}

if(tribunal?.status==="verified"){
 ctx.fullPlayerArchive=playerData;vm.runInContext("P=fullPlayerArchive",ctx);
 const tradeRows=JSON.parse(vm.runInContext("JSON.stringify(ownerTradeLedger(D.sync.transactions,'all'))",ctx));
 const participantCount=data.sync.transactions.filter(t=>t.type==="trade").reduce((n,t)=>n+new Set(t.owners.filter(o=>o!=="Unknown roster")).size,0);
 assert.equal(tradeRows.reduce((n,o)=>n+o.total,0),participantCount);
 assert.ok(tradeRows.every(o=>o.total===o.w+o.l+o.d+o.outstanding&&o.outstanding===o.waiting+o.review));
 assert.equal(tradeRows.reduce((n,o)=>n+o.w,0),tradeRows.reduce((n,o)=>n+o.l,0));
 for(const route of ["transactions()","tribunalPage()"]){
  const html=vm.runInContext(route,ctx);
  assert.ok(html.indexOf("Owner trade ledger")<html.indexOf("Trade timeline"));
  assert.ok(html.includes("trade-timeline-item")&&html.includes("Outstanding")&&html.includes("waiting · "));
  assert.ok(html.includes("Trade Tribunal")&&html.includes("trade-ledger-table"));
 }
 const chronological=vm.runInContext("tribunalPage()",ctx);
 assert.ok(chronological.indexOf("Trade timeline")<chronological.indexOf("advanced rankings &amp; biggest robberies"));
 console.log("Trade ledger totals, maturity reconciliation and chronological disclosure hierarchy passed.");
}

if(playerData.rookieDraft?.status==="verified"){
 const draft=playerData.rookieDraft,picks=draft.picks;
 assert.ok(picks.length>=190);
 assert.equal(new Set(picks.map(p=>p.year+":"+(p.pick??(p.owner+":"+p.name)))).size,picks.length);
 assert.ok(picks.filter(p=>p.year>=2018&&p.year<=2022).length===118);
 assert.ok(picks.filter(p=>p.year>=2023&&p.year<=2025).length===72);
 assert.ok(picks.filter(p=>!p.owner).every(p=>p.year===2020&&[9,13].includes(p.pick)));
 assert.ok(picks.every(p=>p.complete?p.score>=0&&p.score<=100:(p.archiveOnly?p.grade==="Archive only":p.grade==="Pending")&&p.score===null));
 assert.ok(picks.every(p=>p.ownerPoints===null||p.ownerPoints<=p.points+0.01));
 assert.equal(picks.find(p=>p.year===2021&&p.pick===17).name,"Amon-Ra St. Brown");
 assert.equal(picks.find(p=>p.year===2021&&p.pick===17).owner,"Daniel Laughridge");
 assert.equal(picks.find(p=>p.year===2018&&p.pick===21).name,"Lamar Jackson");
 assert.equal(picks.find(p=>p.year===2019&&p.pick===21).owner,"Jake Meyer");
 assert.ok(picks.every(p=>p.owner===null||data.owners.some(o=>o.owner_name===p.owner)));
 const ui=vm.runInContext("draftRoom()",ctx);
 assert.ok(ui.includes("Owner draft ledger")&&ui.includes("Draft boards")&&ui.includes("What could have been"));
 assert.ok(ui.indexOf("Owner draft ledger")<ui.indexOf("Draft boards"));
 ctx.draftFilter="2018";vm.runInContext("state.draftYear=draftFilter",ctx);const filtered=vm.runInContext("draftRoom()",ctx);assert.ok(filtered.includes("Lamar Jackson")&&filtered.includes("2018 rookie draft")&&!filtered.includes("2025 rookie draft"));vm.runInContext("state.draftYear='all'",ctx);
 console.log("Rookie draft coverage, grade integrity, unconfirmed ownership, owner ledger, and class filters passed.");
}

// Static historical draft sources + live rookie grades share the same owner filter.
const draftHistory=await load("public/draft-history.json");
assert.equal(draftHistory.boards.length,4);
for(const [year,type,total] of [[2013,"expansion",89],[2014,"expansion",29],[2017,"startup",228],[2026,"startup",252]]){
 const b=draftHistory.boards.find(x=>x.year===year);
 assert.equal(b.type,type);assert.equal(b.picks.length,total);
 assert.equal(new Set(b.picks.map(p=>p.pick)).size,total);
 assert.ok(b.picks.every(p=>data.owners.some(o=>o.owner_name===p.owner)));
}
assert.equal(draftHistory.pickMovements.length,42);
assert.equal(draftHistory.historicalAwards.length,7);
assert.equal(draftHistory.howlerResults.length,3);
const recovered=draftHistory.rookieSnapshot.picks.filter(p=>p.historicalRecovered);
const checkCareerGrades=rows=>{for(const [name,grade] of [["DeAndre Hopkins","Steal"],["Trent Richardson","Miss"],["Davante Adams","Steal"],["Derrick Henry","Steal"]]){const p=rows.find(x=>x.name===name);assert.equal(p.grade,grade,name);assert.ok(Math.abs(p.score-(.85*p.careerScore+.15*p.earlyScore))<=.15,name)}const bijan=rows.find(x=>x.name==="Bijan Robinson");assert.ok(bijan.provisional&&bijan.gradeSeasons<6&&bijan.peerCount>0);assert.ok(rows.filter(x=>x.complete).every(x=>Number.isFinite(x.careerScore)&&Number.isFinite(x.earlyScore)&&x.gradeCareerPoints<=x.careerPoints+.01));};
checkCareerGrades(draftHistory.rookieSnapshot.picks);
assert.equal(draftHistory.rookieSnapshot.historicalGradesVersion,3);
assert.equal(recovered.length,90);
assert.equal(recovered.filter(p=>p.complete).length,68);
assert.equal(recovered.filter(p=>p.orderUnknown).length,22);
assert.ok(recovered.filter(p=>p.complete).every(p=>p.estimated&&p.score>=0&&p.score<=100));
assert.ok(recovered.filter(p=>p.draftStatus==="unconfirmed").every(p=>p.archiveOnly&&!p.complete&&p.score===null&&p.pick===null));
assert.equal(recovered.filter(p=>p.draftStatus==="unconfirmed").length,22);
for(const year of [2011,2013,2014,2015,2016]){const rows=recovered.filter(p=>p.year===year&&p.pick!=null);assert.equal(rows.length,12);assert.deepEqual(rows.map(p=>p.pick).sort((a,b)=>a-b),Array.from({length:12},(_,i)=>i+1));assert.ok(rows.every(p=>p.round===1&&!p.orderUnknown&&p.complete));}
assert.equal(recovered.filter(p=>p.orderReconstructed).length,20);
for(const [pick,name] of [[1,"Mark Ingram"],[2,"A.J. Green"],[3,"Julio Jones"],[8,"DeMarco Murray"],[9,"Greg Little"],[11,"Cam Newton"]])assert.equal(recovered.find(p=>p.year===2011&&p.pick===pick).name,name);
assert.equal(recovered.find(p=>p.year===2013&&p.pick===6).name,'Giovani Bernard');
assert.equal(recovered.find(p=>p.year===2013&&p.pick===10).name,'Keenan Allen');
assert.equal(recovered.find(p=>p.year===2014&&p.pick===10).name,'Davante Adams');
assert.equal(recovered.find(p=>p.year===2012&&p.pick===4).name,'Andrew Luck');
assert.deepEqual(recovered.filter(p=>p.year===2012&&p.pick!=null).map(p=>p.pick),[1,2,4,5,6,8,9,11]);
assert.equal(recovered.find(p=>p.year===2012&&p.name==='Coby Fleener').draftStatus,'unconfirmed');
assert.ok(recovered.filter(p=>p.year===2012&&p.pick!=null).every(p=>p.round===1));
assert.equal(recovered.find(p=>p.year===2013&&p.pick===1).name,'Montee Ball');
assert.equal(recovered.find(p=>p.year===2014&&p.pick===1).name,'Sammy Watkins');
assert.deepEqual(draftHistory.announcedRookieOrders.map(x=>x.year),[2011,2012,2013,2014]);
assert.ok(draftHistory.announcedRookieOrders.every(x=>x.slots.length===12&&new Set(x.slots.map(s=>s.slot)).size===12));
assert.equal(recovered.find(p=>p.year===2016&&p.pick===12).name,'Jordan Howard');
assert.equal(recovered.find(p=>p.year===2016&&p.pick===12).owner,'Taylor Malcom');
assert.ok(!Object.hasOwn(draftHistory,"espnRosterBoard"));
assert.ok(!draftHistory.espnDraftCoverage.some(p=>p.year===2010));
const migrationBoard=await load("archive-data/espn-2010-roster-migration.json");
assert.equal(migrationBoard.records.length,276);
assert.equal(new Set(migrationBoard.records.map(p=>p.espnRound+':'+p.espnSlot)).size,276);
assert.equal(new Set(migrationBoard.records.map(p=>p.owner)).size,12);
assert.ok(migrationBoard.records.every(p=>!Object.hasOwn(p,'pick')&&data.owners.some(o=>o.owner_name===p.owner)));
assert.equal(recovered.find(p=>p.year===2016&&p.pick===7).name,"Derrick Henry");
assert.equal(recovered.find(p=>p.year===2016&&p.pick===4).owner,"Daniel Laughridge");
if(playerData.rookieDraft?.historicalGradesVersion===3){
 checkCareerGrades(playerData.rookieDraft.picks);
 const live=playerData.rookieDraft.picks.filter(p=>p.historicalRecovered);assert.equal(live.length,90);
 assert.equal(live.filter(p=>p.complete).length,68);
 assert.equal(live.filter(p=>p.draftStatus==="unconfirmed"&&!p.complete&&p.score===null).length,22);
}
assert.equal(draftHistory.boards.find(b=>b.year===2014).picks.filter(p=>p.position==="Pick right").length,2);
assert.equal(draftHistory.rookieSnapshot.picks.length>=190,true);
assert.equal(draftHistory.rookieSnapshot.picks.filter(p=>p.year===2023).length,24);
ctx.playerEntryEvidence=await load("public/player-entry.json");
vm.runInContext("PE=playerEntryEvidence",ctx);
assert.ok(Object.keys(ctx.playerEntryEvidence.firstStarts).length>=1000);
assert.equal(ctx.playerEntryEvidence.firstRosters["e:8439"].year,2010);
ctx.draftHistory=draftHistory;vm.runInContext("DH=draftHistory;state.draftYear='all';state.draftQuery='';state.draftOwner='all';state.draftTab='startup'",ctx);
const entryFixtures=JSON.parse(vm.runInContext('JSON.stringify(["A.J. Green","Tom Brady","DeAndre Hopkins","Mike Evans"].map(n=>{const p=P.players.find(p=>p.name===n);return [n,p&&playerLeagueEntry(p)]}))',ctx));
assert.equal(entryFixtures[0][1].year,2011);
assert.equal(entryFixtures[0][1].estimated,true);
assert.equal(entryFixtures[1][1].year,2010);
assert.equal(entryFixtures[2][1].pick,4);
assert.equal(entryFixtures[3][1].pick,2);
assert.equal(vm.runInContext('playerLeagueEntry({id:"s:123",name:"Test",seasons:{2024:{year:2024,owners:{A:{}}}},titles:[]},{players:[]},{boards:[]},{sync:{transactions:[{year:2025,week:1,type:"waiver",adds:[{playerId:"123",owner:"B"}]}]}},{firstStarts:{"s:123":{year:2024,week:2,owner:"A"}}}).owner',ctx),"A");
assert.equal(vm.runInContext('playerLeagueEntry({id:"s:123",name:"Test",seasons:{},titles:[]},{players:[]},{boards:[]},{sync:{transactions:[{year:2025,week:1,type:"waiver",adds:[{playerId:"123",owner:"B"}]}]}},{}).method',ctx),"waiver");

let built=vm.runInContext("draftRoom()",ctx);
assert.ok(built.includes("2017")&&built.includes("Chapter II startup draft")&&!built.includes("Sleeper roster migration")&&built.includes("Chapter III startup draft"));
vm.runInContext("state.draftOwner='Luke Wilhite'",ctx);
built=vm.runInContext("draftRoom()",ctx);assert.ok(built.includes("Chapter III startup draft")&&!built.includes("Chapter II startup draft")&&!built.includes("Sleeper roster migration</strong>"));
vm.runInContext("state.draftOwner='Nic Lauterbach';state.draftTab='expansion'",ctx);
built=vm.runInContext("draftRoom()",ctx);assert.ok(built.includes("Le&#39;Veon Bell")&&!built.includes("2013 expansion / mini-draft</strong>"));
vm.runInContext("state.draftOwner='Taylor Conlon';state.draftTab='championships';state.draftYear='2006'",ctx);
built=vm.runInContext("draftRoom()",ctx);assert.ok(built.includes("Larry Johnson")&&built.includes("Steven Jackson")&&built.includes("Houshmandzadeh")&&!built.includes("2018 ·"));
vm.runInContext("state.draftOwner='Taylor Conlon';state.draftTab='championships';state.draftYear='2020'",ctx);
built=vm.runInContext("draftRoom()",ctx);assert.ok(built.includes("Title-game PTS")&&built.includes("Travis Kelce"));
vm.runInContext("state.draftOwner='Taylor Conlon';state.draftTab='movements';state.draftYear='all'",ctx);
built=vm.runInContext("draftRoom()",ctx);assert.ok(built.includes("2020 1st Rounder")&&built.includes("not full trades"));
vm.runInContext("state.draftOwner='Sam Harvey';state.draftTab='rookie';state.draftYear='all'",ctx);
built=vm.runInContext("draftRoom()",ctx);assert.ok(built.includes("DK Metcalf")&&!built.includes("Clyde Edwards-Helaire")&&built.includes("Derrick Henry"));
vm.runInContext("state.draftOwner='all';state.draftTab='rookie';state.draftYear='all'",ctx);
ctx.draftFilter="2016";vm.runInContext("state.draftYear=draftFilter",ctx);
built=vm.runInContext("draftRoom()",ctx);assert.ok(built.includes("Ezekiel Elliott")&&built.includes("Steal")&&built.includes("Jordan Howard")&&built.includes("1.12"));
vm.runInContext("state.draftYear='2011';state.draftOwner='Taylor Conlon'",ctx);
built=vm.runInContext("draftRoom()",ctx);assert.ok(!built.includes("Randall Cobb")&&!built.includes("Archive only")&&built.includes("Daniel Thomas")&&built.includes("1.05")&&built.includes("Reconstructed")&&!built.includes("Jordan Howard"));
assert.ok(!built.includes("2010 ESPN archive"));
assert.ok(built.includes("2011 announced draft order"));
vm.runInContext("state.draftYear='2012';state.draftOwner='Taylor Conlon'",ctx);
built=vm.runInContext("draftRoom()",ctx);assert.ok(built.includes("Andrew Luck")&&built.includes("1.04")&&!built.includes("Coby Fleener")&&built.includes("Reconstructed")&&built.includes("2012 announced draft order"));
vm.runInContext("state.draftYear='2013';state.draftOwner='all'",ctx);
built=vm.runInContext("draftRoom()",ctx);assert.ok(built.includes("Montee Ball")&&built.includes("1.01")&&built.includes("Giovani Bernard")&&built.includes("1.06")&&built.includes("Keenan Allen")&&built.includes("1.12")&&built.includes("12 selections")&&!built.includes("2013 announced draft order"));
vm.runInContext("state.draftYear='2014'",ctx);
built=vm.runInContext("draftRoom()",ctx);assert.ok(built.includes("Sammy Watkins")&&built.includes("1.01")&&built.includes("Davante Adams")&&built.includes("1.10")&&built.includes("1.12")&&built.includes("12 selections")&&!built.includes("2014 announced draft order"));
vm.runInContext("state.draftTab='startup';state.draftYear='all';state.draftOwner='all'",ctx);
built=vm.runInContext("draftRoom()",ctx);assert.ok(!built.includes("2010 ESPN")&&built.includes("Chapter II startup draft")&&built.includes("Chapter III startup draft"));
vm.runInContext("state.draftTab='rookie';state.draftOwner='all';state.draftYear='all'",ctx);
console.log("Startup, expansion, ESPN historical rookie, transition-board exclusion, title roster, archived pick movements, and owner-scoped archive render tests passed.");

// Constitution: verified configuration is whitelisted; archive and live content stay separate.
const {leagueRules}=await import("../archive-data/sync.mjs");
const sample={season:"2026",roster_positions:["QB","RB","RB","WR","WR","TE","FLEX","K","DEF","BN"],settings:{num_teams:12,divisions:2,draft_rounds:3,reserve_slots:3,private_token:123},scoring_settings:{rec:1,pass_td:6,pass_yd:.05},metadata:{secret:"not public"}};
const config=leagueRules(sample);
assert.equal(config.settings.draft_rounds,3);
assert.equal(config.scoring.pass_td,6);
assert.ok(!Object.hasOwn(config.settings,"private_token")&&!Object.hasOwn(config,"metadata"));
assert.equal(leagueRules({},config),config);
const constitutionHtml=vm.runInContext("constitution()",ctx);
assert.ok(constitutionHtml.includes("Tropical Sno")&&constitutionHtml.includes("League economics")&&constitutionHtml.includes("Sleeper configuration")&&constitutionHtml.includes("Passing touchdown")&&constitutionHtml.includes("require commissioner confirmation")&&constitutionHtml.includes("Chapter III begins"));
for(const value of ["$100","$75","$25","$300","$540 + $120 = $660","$225","$135","Dirty Dan","Waiver Wire Wednesday","8:00 p.m.","approved 2026 poll results"])assert.ok(constitutionHtml.includes(value),value);
assert.ok(vm.runInContext("dynastyPage()",ctx).includes("$300 in a 12-owner league"));
const navHtml=await fs.readFile(new URL("../public/index.html",import.meta.url),"utf8");
const navLinks=navHtml.match(/<div id="nav-links">([\s\S]*?)<\/div>/)[1].match(/<a href=/g);
assert.equal(navLinks.length,15);
assert.ok(navHtml.includes('href="oracle.html"'));
assert.ok(navHtml.includes('href="#constitution"')&&/src="app\.js\?v=[^"]+"/.test(navHtml));
ctx.testConfig=config;vm.runInContext("D.sync.leagueRules=testConfig",ctx);
assert.ok(vm.runInContext("constitution()",ctx).includes("3 rounds"));
vm.runInContext("delete D.sync.leagueRules",ctx);
console.log("Constitution page, public settings whitelist, historical distinctions, and 15-item navigation with Oracle passed.");

const nextHof=vm.runInContext('nextHallClass({classes:[{year:2026,through:2025}],rules:{playersPerSeason:2}},[],new Date(2026,11,26))',ctx);
assert.ok(nextHof.includes("Class of 2027")&&nextHof.includes("Expected early January 2027")&&nextHof.includes("2 new Hall seats"));
assert.ok(vm.runInContext('nextHallClass({classes:[{year:2026,through:2025}]},[{season:2026}],new Date(2027,0,4))',ctx).includes("Awaiting record verification"));
assert.ok(vm.runInContext('nextHallClass({classes:[{year:2027,through:2026}]},[{season:2026}],new Date(2027,0,5))',ctx).includes("Class of 2028"));
console.log("Next Hall class announcement, record verification and automatic rollover passed.");


await import("./test-hof-representation.mjs");
