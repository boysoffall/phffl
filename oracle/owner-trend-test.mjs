import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ownerPlan,ownerTrendFallback,requestedOwners} from './owner-context.mjs';
import {describe,parsePlan,groundPeriod,executePlan} from './analyst.mjs';
const D=JSON.parse(readFileSync(new URL('../public/data.json',import.meta.url),'utf8'));
const catalog=describe(D);const run=q=>{const plan=ownerPlan(q,catalog);assert.ok(plan,q);assert.ok(parsePlan(JSON.stringify(plan),D));return executePlan(groundPeriod(plan,q,D),D)[0];};
const decline=run('Which owner is the most washed?');
assert.equal(decline.metric,'ownerTrend');assert.equal(decline.direction,'ascending');assert.equal(decline.period[1],catalog.latestYear);
assert.ok(decline.rows.every(x=>x.baselineGames>0&&x.latestGames>=6&&x.year===catalog.latestYear));
assert.ok(decline.rows.every((r,i)=>!i||r.value>=decline.rows[i-1].value));
assert.match(ownerTrendFallback([decline]),new RegExp(decline.rows[0].owner));
const rise=run('Which owner is on the rise?');assert.equal(rise.direction,'descending');
assert.ok(rise.rows.every((r,i)=>!i||r.value<=rise.rows[i-1].value));
assert.equal(run('Which owner fell off in 2025?').period[1],2025);
assert.equal(run('Who are the current owners?').metric,'roster');
assert.notEqual(ownerPlan('Which player is most washed?',catalog)?.queries[0]?.metric,'ownerTrend');
const all=run('Rank all current owners by decline');assert.equal(all.rows.length,all.eligibleCount);assert.equal(requestedOwners('Rank all current owners by decline',catalog,[all]).length,all.eligibleCount);
if(catalog.latestYear===2026){assert.equal(decline.rows[0].owner,'Taylor Malcom');assert.equal(decline.rows[0].value,-35.71);assert.equal(rise.rows[0].owner,'Chad Thompson');assert.ok(!all.rows.some(r=>r.owner==='Luke Wilhite'));}
console.log('Owner trajectory tests passed:',decline.rows[0],rise.rows[0]);