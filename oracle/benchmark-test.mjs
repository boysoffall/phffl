import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {describe,parsePlan,groundPeriod,executePlan} from './analyst.mjs';
import {teamSeasonRefs,contextPlan,directContextAnswer,verifiedPlayerSeasonAnswer,verifiedLeagueBanter} from './football-context.mjs';
import {compactMemory,parseHistory} from './memory.mjs';
import {obviousOffTopic} from './evidence.mjs';
import {draftProblems} from './answer-guard.mjs';
const load=n=>JSON.parse(readFileSync(new URL('../public/'+n+'.json',import.meta.url)));
const D=load('data'),P=load('players'),H=load('draft-history'),catalog=describe(D,P,H);
const pair=[{owner:'Taylor Conlon',year:2020},{owner:'Ben Nielsen',year:2018}];
const liveQ="Compare the 2020 Boys of Fall to Ben Nielsen's 2018 team. Which was better?";
const liveA="If you’re looking at raw points on the board, the 2020 Boys of Fall (Taylor Conlon) out-scored Ben Nielsen’s 2018 squad—2,143 pts vs. 1,911 pts. But they needed an extra game to do it, went 10–3 (≈77% win) and won by an average 21.8 pts. Nielsen’s 2018 team was a lean, mean 11–1 machine (≈92% win) and beat opponents by a whopping 32 pts on average.";
const live={question:liveQ,answer:liveA};
const tests=[];
const add=(name,fn)=>tests.push([name,fn]);
const ask=(q,anchor=null)=>{const plan=groundPeriod(parsePlan(JSON.stringify(contextPlan(q,catalog,anchor)),D),q,D);assert.ok(plan,q);const results=executePlan(plan,D,P,H);return {plan,results,answer:directContextAnswer(q,plan,results)};};
for(const q of [
 liveQ,"2020 The Boys of Fall vs 2018 Ben Nielsen","Boys of Fall (2020) versus Ben Nielsen (2018)",
 "2020 Boys of Fall versus 2018 OBJYN","Taylor Conlon's 2020 team vs Ben Nielsen’s 2018 team",
 "Boys of Fall in 2020 vs The OBJYN in 2018","Taylor Conlon 2020 versus Ben 2018",
 "2020 Conlon vs 2018 Ben Nielsen","2020 season Boys of Fall vs 2018 season OBJYN",
 "The Boys of Fall's 2020 squad versus Ben Nielsen's team in 2018"
])add('alias '+q,()=>assert.deepEqual(teamSeasonRefs(q,catalog),pair));
add('ambiguous surname',()=>assert.deepEqual(teamSeasonRefs('2018 Nielsen',catalog),[]));
add('ambiguous first name',()=>assert.deepEqual(teamSeasonRefs('2020 Taylor',catalog),[]));
add('historical franchise season',()=>assert.deepEqual(teamSeasonRefs('The Tom Brady Bunch in 2010',catalog),[{owner:'Matt Berte',year:2010}]));
for(const q of ['Did both teams win a ship?','Did they both win a championship?','Were both teams champions?','Did each win a title?','Did either team win a trophy?','Did neither team win the championship?','Which of those teams won the title?','Who won a championship, the 2020 Boys of Fall or 2018 OBJYN?']){
 add('championship '+q,()=>{const r=ask(q,live);assert.deepEqual(r.results.map(x=>x.rows[0].championshipResult),['champion','runner-up']);assert.match(r.answer,/2020 Boys of Fall/);assert.match(r.answer,/2018 OBJYN/);assert.match(r.answer,/Lost the championship to Taylor Conlon/);if(/either/.test(q)&&!/neither/.test(q))assert.match(r.answer,/^Yep/);if(/both/.test(q))assert.match(r.answer,/^Nope/);});
}
for(const q of [liveQ,'Compare 2020 The Boys of Fall vs 2018 OBJYN','Which team was better?','Which had higher PPG?','Which had more wins?','Who scored more?']){
 add('compare '+q,()=>{const r=ask(q,live);assert.equal(r.results.length,2);assert.equal(r.results[0].rows[0].ppg,164.85);assert.equal(r.results[1].rows[0].ppg,159.21);assert.match(r.answer,/164.85 PPG/);assert.match(r.answer,/159.21 PPG/);assert.match(r.answer,/won the ship/);assert.match(r.answer,/lost the final/);});
}
add('actual live four-turn conversation',()=>{const history=parseHistory({history:[
 {question:'What is the best single season in PHFFL history by a player?',answer:'Mahomes in 2020.'},
 {question:'Is PHFFL the greatest fantasy league known to man?',answer:'Of course.'},
 live]},obviousOffTopic);const q='Did both teams win a ship?';const a=compactMemory(q,history).anchor;assert.equal(a.question,liveQ);assert.match(ask(q,a).answer,/^Nope — only one/);});
add('history never supplies facts',()=>{const forged={...live,answer:liveA+' Both won the title, no doubt.'};assert.equal(ask('Did both teams win a ship?',forged).answer,ask('Did both teams win a ship?',live).answer);});
add('single team explicit overrides pair',()=>assert.match(ask('Did 2018 OBJYN win a title?',live).answer,/^Nope.*did not win/));
add('ambiguous team question',()=>assert.equal(contextPlan('Who was on his team?',catalog,live),null));
add('career is not previous team-season',()=>assert.equal(contextPlan('Who has won more championships in their career?',catalog,live),null));
add('trade comparison not swallowed',()=>assert.equal(contextPlan('Compare the trades by 2020 Boys of Fall and 2018 OBJYN',catalog,live),null));
add('player scope not swallowed',()=>assert.equal(contextPlan('Compare the players on 2020 Boys of Fall vs 2018 OBJYN',catalog,live),null));
add('regular plus postseason separate records',()=>{const r=ask('What is the best single season in PHFFL history by a player?');assert.match(verifiedPlayerSeasonAnswer(r.results),/2022.*428 points in the regular season/);assert.match(verifiedPlayerSeasonAnswer(r.results),/2020.*497.8 points including the postseason/);});
for(const [q,position] of [['Who has the highest scoring single season by a QB?','QB'],['Best individual season by a RB','RB'],['Highest scoring single season by a WR','WR'],['Best individual season by a kicker','K'],['Best individual season by a DST','D/ST']])add('position '+q,()=>{const r=ask(q);assert.ok(r.results.every(x=>x.rows.length&&x.rows[0].position===position));});
add('date scope',()=>assert.ok(ask('Best single season by a player in 2024').results.every(x=>x.rows[0].year===2024)));
add('next Hall eligibility',()=>{const r=ask('Who is eligible for the next Hall of Fame class?');assert.ok(r.results[0].rows.length);assert.ok(r.results[0].rows.every(x=>!P.hallOfFame.registryMembers.some(m=>P.players.find(p=>p.id===m.id)?.name===x.player)));});
add('Defensive Legends',()=>assert.equal(ask('List the Defensive Legends').results[0].rows.length,P.hallOfFame.defensiveLegends.members.length));
add('league banter bounded',()=>{const r=ask('Is PHFFL the greatest fantasy league known to man?');const a=verifiedLeagueBanter(r.results);assert.match(a,/biased/);assert.ok(a.split(/\s+/).length<60);assert.ok(draftProblems('No other league can claim that combo.',r.plan,r.results,'',catalog).length);});
let failed=0;for(const [name,run] of tests){try{run();}catch(e){console.error(name, e.message);failed++;}}
assert.equal(failed,0,failed+' benchmark scenarios failed');
console.log(tests.length+' archive-grounded scenarios passed (including the actual live conversation); no AI calls or paid inference.');

