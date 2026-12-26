const ROOT="https://api.sleeper.app/v1";
const RSS="https://anchor.fm/s/3433ef94/podcast/rss";
const INITIAL_LEAGUE="1354191741766348800";
const COMMISH="651645389812019200";
const interval=(n)=>Array.from({length:n},(_,i)=>i+1);
const round=n=>Math.round((Number(n)||0)*100)/100;
const num=n=>Number(n)||0;
const score=(settings,key)=>round(num(settings[key])+num(settings[key+"_decimal"])/100);
const str=n=>String(n);
const bydate=(a,b)=>String(b.date).localeCompare(String(a.date));
const safeDate=n=>{let date=new Date(n);return Number.isNaN(date.getTime())?"":date.toISOString()};
const isWinner=(g,n)=>g.winner===n||(!g.winner&&(g.a===n?g.sa>g.sb:g.sb>g.sa));
const result=(g,n)=>isWinner(g,n)?0:g.winner||g.sa!==g.sb?1:2;
const sortedGames=gs=>gs.sort((a,b)=>a.year-b.year||a.week-b.week||a.a.localeCompare(b.a));
const teamOf=(a,r)=>r.metadata?.team_name||a.metadata?.team_name||a.display_name;
function invariant(yes,msg){if(!yes)throw new Error(msg);}
async function loadUrl(url,fetcher=fetch,kind="json"){
  const r=await fetcher(url,{headers:{accept:kind==="json"?"application/json":"application/rss+xml, application/xml, text/xml"}, signal:AbortSignal.timeout(18000)});
  invariant(r.ok,`Source HTTP ${r.status} at ${new URL(url).hostname}`);
  return kind==="json"?r.json():r.text();
}
const xmlDecode=s=>String(s||"").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,"$1").replace(/&#(x[0-9a-f]+|\d+);/gi,(_,x)=>{let n=x[0].toLowerCase()==="x"?parseInt(x.slice(1),16):Number(x);return n>0&&n<=0x10ffff?String.fromCodePoint(n):""}).replace(/&(?:amp|lt|gt|quot|apos|nbsp);/g,m=>({"&amp;":"&","&lt;":"<","&gt;":">","&quot;":'"',"&apos;":"'","&nbsp;":" "})[m]).trim();
const readTag=(s,t)=>{const m=s.match(new RegExp("<"+t+"(?:\\s[^>]*)?>([\\s\\S]*?)</"+t+">","i"));return xmlDecode(m?.[1]||"");};
export function parsePodcast(xml){
  invariant(/<title>\s*(?:<!\[CDATA\[)?The Race to Three(?:\]\]>)?\s*<\/title>/i.test(xml),"Unexpected podcast channel");
  const episodes=[...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)].map((m)=>{
    const body=m[1],date=safeDate(readTag(body,"pubDate")),url=readTag(body,"link"),title=readTag(body,"title");
    const description=xmlDecode(readTag(body,"description").replace(/<\/?(?:p|br|li|div)[^>]*>/gi," ").replace(/<[^>]+>/g," ")).replace(/\s+/g," ").trim();
    return {title,date:date.slice(0,10),duration:readTag(body,"itunes:duration"),description,url};
  }).filter(e=>e.title&&e.date&&/^https:\/\/(?:podcasters\.spotify\.com\/pod\/show\/phffl\/episodes\/|creators\.spotify\.com\/pod\/show\/phffl\/episodes\/|open\.spotify\.com\/episode\/)/i.test(e.url));
  invariant(episodes.length>0,"Podcast feed did not contain valid episodes");
  return episodes.sort(bydate);
}
export async function refreshPodcast(previous,base,fetcher=fetch){
  const feed=parsePodcast(await loadUrl(RSS,fetcher,"text"));
  const map=new Map();
  for(const e of [...base.podcast.episodes,...(previous?.episodes||[]),...feed])map.set(e.url.replace(/\/$/,""),e);
  return {episodes:[...map.values()].sort(bydate),updatedAt:new Date().toISOString(),source:RSS};
}
async function batches(values,n,fn){let out=[];for(let i=0;i<values.length;i+=n){out.push(...await Promise.all(values.slice(i,i+n).map(fn)))}return out;}
function pairGames(rows,ownerMap,year,week,playoffStart){
  invariant(Array.isArray(rows),`Invalid matchup response week ${week}`);
  const grouped=new Map();
  for(const r of rows){if(r.matchup_id===null||r.matchup_id===undefined)continue;invariant(ownerMap[r.roster_id],`Unknown roster in week ${week}`);const v=grouped.get(r.matchup_id)||[];v.push(r);grouped.set(r.matchup_id,v)}
  const games=[];
  for(const members of grouped.values()){
    invariant(members.length===2,`Unpaired matchup week ${week}`);
    const [a,b]=members;
    invariant(a.roster_id!==b.roster_id&&Number.isFinite(a.points)&&Number.isFinite(b.points),`Missing scores week ${week}`);
    games.push({year,week,a:ownerMap[a.roster_id].owner,b:ownerMap[b.roster_id].owner,sa:round(a.custom_points??a.points),sb:round(b.custom_points??b.points),phase:week<playoffStart?"Regular":"Postseason",source:"Sleeper"});
  }
  return games;
}
function standingsReconcile(games,rows,ownerMap){
  const counts=Object.fromEntries(rows.map(r=>[ownerMap[r.roster_id].owner,[0,0,0,0,0]]));
  const tally=()=>{for(const a of Object.values(counts))a.fill(0);for(const g of games.filter(g=>g.phase==="Regular"))for(const [n,pf,pa] of [[g.a,g.sa,g.sb],[g.b,g.sb,g.sa]]){let a=counts[n];a[result(g,n)]++;a[3]=round(a[3]+pf);a[4]=round(a[4]+pa)}};
  tally();
  const expected=Object.fromEntries(rows.map(r=>[ownerMap[r.roster_id].owner,r.settings]));
  // A tie-break is inferred only when both teams' official records uniquely establish it.
  for(const g of games.filter(g=>g.phase==="Regular"&&g.sa===g.sb)){
    for(const [w,l] of [[g.a,g.b],[g.b,g.a]]){const wa=counts[w],la=counts[l],we=expected[w],le=expected[l];if(wa[2]===1&&la[2]===1&&wa[0]+1===we.wins&&wa[1]===we.losses&&num(we.ties)===0&&la[0]===le.wins&&la[1]+1===le.losses&&num(le.ties)===0){g.winner=w;g.outcome_basis="Inferred from official Sleeper standings";tally();break}}
  }
  for(const r of rows){const n=ownerMap[r.roster_id].owner,c=counts[n],s=r.settings;
    invariant(c[0]===num(s.wins)&&c[1]===num(s.losses)&&c[2]===num(s.ties),`Regular-season W-L-T mismatch for ${n}; retaining previous verified data`);
    invariant(Math.abs(c[3]-score(s,"fpts"))<.011&&Math.abs(c[4]-score(s,"fpts_against"))<.011,`Regular-season PF/PA mismatch for ${n}; retaining previous verified data`);
  }
}
function placement(bracket,ownerMap,games,playoffStart){
  const result=[];
  for(const m of bracket||[]){
    if(!m.p)continue;
    let w=m.w,l=m.l;
    if(!w&&!l&&m.t1&&m.t2){
      const a=ownerMap[m.t1]?.owner,b=ownerMap[m.t2]?.owner;
      const g=games.find(g=>g.week===playoffStart+num(m.r)-1&&((g.a===a&&g.b===b)||(g.a===b&&g.b===a)));
      if(g&&g.sa!==g.sb){w=(isWinner(g,a)?m.t1:m.t2);l=(w===m.t1?m.t2:m.t1)}
    }
    if(w&&l&&ownerMap[w]&&ownerMap[l])result.push({place:num(m.p),winner:ownerMap[w].owner,loser:ownerMap[l].owner});
  }return result;
}
const bracketView=(xs,ownerMap)=>Array.isArray(xs)?xs.map(m=>({round:m.r,place:m.p??null,team1:ownerMap[m.t1]?.owner||null,team2:ownerMap[m.t2]?.owner||null,winner:ownerMap[m.w]?.owner||null,loser:ownerMap[m.l]?.owner||null})):[];

// Sleeper can place offseason activity in round 0 or 1; scan through the NFL postseason.
export const TRANSACTION_ROUNDS=Array.from({length:23},(_,i)=>i);
export function normalizeTransactions(raw,year,ownerMap,players){
  const tx=new Map(),name=id=>ownerMap[id]?.owner||"Unknown roster";
  const player=id=>players[id]||(/^[A-Z]{2,3}$/.test(id)?id+" D/ST":"Player #"+id);
  for(const t of raw){if(t.status!=="complete"||!t.transaction_id)continue;
    const movement=v=>Object.entries(v||{}).map(([id,r])=>({player:player(id),playerId:id,owner:name(r)}));
    const adds=movement(t.adds),drops=movement(t.drops);
    const picks=(t.draft_picks||[]).map(p=>({season:str(p.season),round:p.round,originalOwner:name(p.roster_id),from:name(p.previous_owner_id),to:name(p.owner_id)}));
    const faab=(t.waiver_budget||[]).map(p=>({from:name(p.sender),to:name(p.receiver),amount:p.amount}));
    const owners=[...new Set([...(t.roster_ids||[]).map(name),...adds.map(a=>a.owner),...drops.map(a=>a.owner),...picks.flatMap(p=>[p.from,p.to]),...faab.flatMap(p=>[p.from,p.to])])];
    tx.set(t.transaction_id,{id:t.transaction_id,year,week:num(t.leg),date:safeDate(t.status_updated||t.created),type:t.type||"transaction",owners,adds,drops,picks,faab});
  }
  return [...tx.values()].sort(bydate);
}
// Backfill only trade records for archived Sleeper years not already in the live
// season snapshots. Team identities come from the verified season standings, not
// today's roster IDs. This never replaces any game, championship or owner record.
export async function backfillSleeperTrades(base,prior,knownIds,players,fetchJson){
  const years=prior?.years||{},saved={...prior?.historicalTrades};
  const seasons=base.seasons.filter(s=>s.platform==="Sleeper"&&!years[num(s.season)]);
  for(const year of [...new Set(seasons.map(s=>num(s.season)))].sort((a,b)=>a-b)){
    const rows=seasons.filter(s=>num(s.season)===year);
    if(saved[year]?.status==="verified"&&TRANSACTION_ROUNDS.every(w=>saved[year].rounds?.includes(w)))continue;
    try{
      const ids=[...new Set(rows.map(s=>String(s.source_url||"").match(/^https:\/\/api\.sleeper\.app\/v1\/league\/(\d+)\/rosters$/)?.[1]))];
      invariant(ids.length===1&&ids[0],"Missing verified Sleeper league ID");
      const id=ids[0],root=ROOT+"/league/"+id;
      const [league,users,rosters]=await Promise.all([fetchJson(root),fetchJson(root+"/users"),fetchJson(root+"/rosters")]);
      invariant(league?.league_id===id&&num(league.season)===year&&league.sport==="nfl"&&league.status==="complete","Historical league identity or season status not verified");
      invariant(Array.isArray(users)&&Array.isArray(rosters)&&rosters.length===rows.length&&rosters.length===num(league.settings?.num_teams),"Incomplete historical roster data");
      const userMap=new Map(users.map(u=>[u.user_id,u]));
      const byUsername=new Map(rows.map(r=>[String(r.sleeper_username||"").toLowerCase(),r.owner]));
      const verifiedOwners=new Set(rows.map(r=>r.owner)),ownerMap={};
      for(const r of rosters){
        const u=userMap.get(r.owner_id);
        invariant(u?.display_name,"Historical roster has no identified owner");
        const historic=byUsername.get(u.display_name.toLowerCase()),known=knownIds[u.user_id]||prior?.identities?.[u.user_id];
        invariant(!(historic&&known&&historic!==known),"Historical owner identity conflict");
        const owner=historic||known;
        invariant(verifiedOwners.has(owner),"Historical owner does not match verified standings: "+u.display_name);
        ownerMap[r.roster_id]={owner};
      }
      invariant(new Set(Object.values(ownerMap).map(x=>x.owner)).size===verifiedOwners.size,"Historical owner mapping incomplete");
      const raw=await batches(TRANSACTION_ROUNDS,6,w=>fetchJson(root+"/transactions/"+w));
      invariant(raw.every(Array.isArray),"Incomplete historical transaction source");
      const transactions=normalizeTransactions(raw.flat().filter(t=>t.type==="trade"),year,ownerMap,players);
      invariant(transactions.every(t=>t.owners.length>=2&&t.owners.every(o=>verifiedOwners.has(o))&&t.picks.every(p=>verifiedOwners.has(p.originalOwner))),"Unmapped party or pick in historical trades");
      const merged=new Map((saved[year]?.transactions||[]).map(t=>[t.id,t]));
      for(const t of transactions)merged.set(t.id,t);
      saved[year]={year,leagueId:id,status:"verified",rounds:[...TRANSACTION_ROUNDS],checkedAt:new Date().toISOString(),transactions:[...merged.values()].sort(bydate)};
    }catch(e){
      // Preserve any earlier verified transaction rows; retry failed archive requests on the next run.
      saved[year]={...saved[year],year,status:"retry",error:String(e.message||e).slice(0,180),transactions:saved[year]?.transactions||[]};
    }
  }
  return saved;
}
// Only public competitive configuration is published, never league metadata or user details.
export function leagueRules(league,prior=null){
 const p=league.settings||{},positions=league.roster_positions,scoring=league.scoring_settings;
 if(!Array.isArray(positions)||!positions.length||!scoring||!Number.isFinite(scoring.rec)||!Number.isFinite(p.num_teams))return prior;
 const keys=["num_teams","divisions","reserve_slots","taxi_slots","taxi_years","taxi_allow_vets","draft_rounds","playoff_teams","playoff_week_start","waiver_budget","waiver_bid_min","waiver_clear_days","daily_waivers","trade_deadline","trade_review_days","pick_trading","type","best_ball"];
 return {year:Number(league.season),positions:[...positions],settings:Object.fromEntries(keys.filter(k=>Number.isFinite(p[k])).map(k=>[k,p[k]])),scoring:Object.fromEntries(Object.entries(scoring).filter(([k,v])=>/^[a-z0-9_]+$/.test(k)&&Number.isFinite(v))),checkedAt:new Date().toISOString()};
}
export async function refreshLeague(prior,base,knownIds,players,fetcher=fetch){
  const fetchJson=url=>loadUrl(url,fetcher);
  const oldYears=prior?.years||{};
  let leagueId=prior?.leagueId||INITIAL_LEAGUE;
  const nfl=await fetchJson(ROOT+"/state/nfl");
  let league=await fetchJson(ROOT+"/league/"+leagueId);
  invariant(league?.league_id===leagueId&&league.sport==="nfl","Unexpected league response");
  let year=num(league.season);
  // Follow only a direct successor that Sleeper links to the current league, never another fantasy league.
  let pendingNext=null;
  if(league.status==="complete"){
    try{
      const options=await fetchJson(ROOT+"/user/"+COMMISH+"/leagues/nfl/"+(year+1));
      pendingNext=Array.isArray(options)?options.find(l=>l.previous_league_id===leagueId&&num(l.season)===year+1):null;
    }catch{/* Completed season still refreshes successfully. Discovery is attempted next run. */}
  }
  async function seasonSnapshot(league,old){
    const id=league.league_id,year=num(league.season),p=league.settings||{},playoffStart=num(p.playoff_week_start)||15,last=num(p.last_scored_leg);
    invariant(last>=0&&last<=18&&playoffStart>=2&&playoffStart<=18,"Unexpected league scoring calendar");
    if(old)invariant(last>=old.lastScoredWeek,"Sleeper scoring week moved backwards");
    if(year===2026)invariant(last>=15,"Source returned earlier than the rescued Week 15 archive");
    const endpoint=ROOT+"/league/"+id;
    const [rosters,users,winners,losers]=await Promise.all([fetchJson(endpoint+"/rosters"),fetchJson(endpoint+"/users"),fetchJson(endpoint+"/winners_bracket"),fetchJson(endpoint+"/losers_bracket")]);
    invariant(Array.isArray(rosters)&&rosters.length===num(p.num_teams)&&Array.isArray(users),"Incomplete roster data");
    const userMap=Object.fromEntries(users.map(u=>[u.user_id,u]));
    const original=Object.fromEntries(base.seasons.filter(s=>Number(s.season)===year&&s.sleeper_username).map(s=>[s.sleeper_username.toLowerCase(),s.owner]));
    const map={};
    for(const r of rosters){
      const u=userMap[r.owner_id];invariant(u?.display_name,`Roster ${r.roster_id} not assigned to a manager`);
      const known=knownIds[u.user_id]||original[u.display_name.toLowerCase()]||prior?.identities?.[u.user_id];
      const owner=known||u.display_name;
      if(old?.ownerMap?.[r.roster_id]&&old.ownerMap[r.roster_id].userId!==u.user_id&&last>0)throw new Error("Midseason ownership change requires commissioner attribution review");
      if(year===2026&&original[u.display_name.toLowerCase()]!==owner)throw new Error("2026 ownership mapping changed; commissioner review required");
      map[r.roster_id]={owner,userId:u.user_id,username:u.display_name,team:teamOf(u,r),division:num(r.settings?.division)||null};
    }
    invariant(new Set(Object.values(map).map(r=>r.owner)).size===rosters.length,"Duplicate owner identities");
    const weekNumbers=interval(last).filter(w=>w>=num(p.start_week||1));
    const weekly=await batches(weekNumbers,6,async w=>({w,rows:await fetchJson(endpoint+"/matchups/"+w)}));
    const games=sortedGames(weekly.flatMap(({w,rows})=>{
      const g=pairGames(rows,map,year,w,playoffStart);
      if(w<playoffStart)invariant(g.length*2===rosters.length,`Missing regular season games week ${w}`);else invariant(g.length>0,`No postseason games week ${w}`);
      return g;
    }));
    // Per-year historical checks reject missing/replayed weeks and incorrectly-paired scores.
    standingsReconcile(games,rosters,map);
    const txWeeks=TRANSACTION_ROUNDS;
    const txResults=await batches(txWeeks,6,async w=>await fetchJson(endpoint+"/transactions/"+w));
    invariant(txResults.every(Array.isArray),"Incomplete transaction source");
    const transactions=normalizeTransactions(txResults.flat(),year,map,players);
    let championship=null,finalRanks={};
    const winnersPlaces=placement(winners,map,games,playoffStart),loserPlaces=placement(losers,map,games,playoffStart);
    const complete=league.status==="complete";
    if(complete){
      const final=winnersPlaces.find(m=>m.place===1);
      invariant(final,"Completed league has no verified championship winner");
      championship={season:year,champion:final.winner,team:Object.values(map).find(x=>x.owner===final.winner)?.team||"",runner_up:final.loser,source:"Sleeper"};
      for(const [rounds,offset] of [[winnersPlaces,0],[loserPlaces,num(p.playoff_teams)||6]])for(const r of rounds){finalRanks[r.winner]=r.place+offset;finalRanks[r.loser]=r.place+offset+1;}
    }
    const seasonStatus=complete?"Complete":last>=playoffStart-1?"Regular season complete; playoffs underway":last>0?"Regular season underway":"Preseason";
    const seasons=rosters.map(r=>{const s=r.settings,o=map[r.roster_id],pf=score(s,"fpts"),pa=score(s,"fpts_against"),count=num(s.wins)+num(s.losses)+num(s.ties);
      return {season:str(year),platform:"Sleeper",season_status:seasonStatus,owner:o.owner,team_name:o.team,source_owner:o.username,sleeper_username:o.username,wins:str(num(s.wins)),losses:str(num(s.losses)),ties:str(num(s.ties)),regular_season_points_for:str(pf),regular_season_potential_points:s.ppts!=null&&s.ppts!==""&&Number.isFinite(Number(s.ppts))&&score(s,"ppts")>=pf?str(score(s,"ppts")):"",regular_season_points_against:str(pa),points_per_game:count?str(round(pf/count)):"",points_against_per_game:count?str(round(pa/count)):"",point_diff_per_game:count?str(round((pf-pa)/count)):"",league_finish:finalRanks[o.owner]?str(finalRanks[o.owner]):"",championship_bracket_place:finalRanks[o.owner]&&finalRanks[o.owner]<=num(p.playoff_teams)?str(finalRanks[o.owner]):"",consolation_bracket_place:finalRanks[o.owner]&&finalRanks[o.owner]>num(p.playoff_teams)?str(finalRanks[o.owner]-num(p.playoff_teams)):"",champion:complete?(championship?.champion===o.owner?"1":"0"):"",moves_reported:"",source_url:endpoint+"/rosters"}});
    const coverage={year,regular:games.filter(g=>g.phase==="Regular").length,postseason:games.filter(g=>g.phase==="Postseason").length,reconciled:true,mismatches:[]};
    // Optional dashboard context is separate from official scored games. Failure
    // to read an unpublished schedule/draft must not block historical refresh.
    const bracket={championship:bracketView(winners,map),toilet:bracketView(losers,map)};
    let upcoming=[],draftOrder=[];
    if(!complete&&last<playoffStart-1&&last>0){
      try{
        const nextWeek=last+1,raw=await fetchJson(endpoint+"/matchups/"+nextWeek),groups={};
        for(const m of raw||[])if(m.matchup_id!=null&&map[m.roster_id])(groups[m.matchup_id]??=[]).push(map[m.roster_id].owner);
        const pairs=Object.values(groups);
        if(pairs.every(p=>p.length===2&&p[0]!==p[1])&&new Set(pairs.flat()).size===rosters.length&&pairs.length*2===rosters.length)upcoming=pairs.map(([a,b])=>({a,b,week:nextWeek}));
      }catch{/* No unverified schedule guesses. */}
    }
    if(!complete&&last===0){
      try{
        const drafts=await fetchJson(endpoint+"/drafts");
        const draft=Array.isArray(drafts)?drafts.filter(d=>num(d.season)===year&&d.status!=="complete").sort((a,b)=>num(b.settings?.rounds)-num(a.settings?.rounds))[0]:null;
        const slots=draft?.slot_to_roster_id||{};
        const assigned=Object.entries(slots).map(([slot,id])=>({slot:num(slot),owner:map[id]?.owner})).sort((a,b)=>a.slot-b.slot);
        const userSlots=Object.entries(draft?.draft_order||{}).map(([user,slot])=>({slot:num(slot),owner:Object.values(map).find(m=>m.userId===user)?.owner})).sort((a,b)=>a.slot-b.slot);
        const order=assigned.length?assigned:userSlots;
        if(order.length===rosters.length&&new Set(order.map(o=>o.owner)).size===rosters.length&&order.every((o,i)=>o.owner&&o.slot===i+1))draftOrder=order;
      }catch{/* The commissioner may not have configured the draft yet. */}
    }
    return {leagueId:id,year,status:league.status,seasonStatus,lastScoredWeek:last,playoffStart,ownerMap:map,seasons,coverage,games,championship,transactions,transactionRounds:[...txWeeks],bracket,upcoming,draftOrder,rules:leagueRules(league,old?.rules||null),updatedAt:new Date().toISOString()};
  }
  const snap=await seasonSnapshot(league,oldYears[year]);
  let years={...oldYears,[year]:snap};
  let latest=snap;
  // Don't exceed Worker subrequest budget by syncing two full seasons in one run.
  // New league is discovered on the next run after a completed season has been safely persisted.
  if(pendingNext&&oldYears[year]?.championship&&oldYears[year]?.lastScoredWeek===snap.lastScoredWeek&&num(pendingNext.settings?.last_scored_leg)===0){
    try{const next=await seasonSnapshot(pendingNext,oldYears[year+1]);years[next.year]=next;latest=next;leagueId=next.leagueId;}
    catch{/* Incomplete preseason roster will be retried. Continue showing completed chapter. */}
  }
  const identities={...knownIds,...prior?.identities};for(const x of Object.values(latest.ownerMap))identities[x.userId]=x.owner;
  const historicalTrades=await backfillSleeperTrades(base,{...prior,years},knownIds,players,fetchJson);
  return {leagueId:latest.leagueId,latestYear:latest.year,years,identities,historicalTrades,updatedAt:new Date().toISOString()};
}
export function materialize(base,league,podcast,status){
  const d=JSON.parse(JSON.stringify(base)), snapshots=Object.values(league?.years||{}), active=snapshots.find(s=>s.year===league?.latestYear), updatedYears=new Set(snapshots.map(s=>s.year));
  if(snapshots.length){
    d.games=sortedGames(d.games.filter(g=>!updatedYears.has(g.year)).concat(snapshots.flatMap(s=>s.games)));
    d.seasons=d.seasons.filter(s=>!updatedYears.has(num(s.season))).concat(snapshots.flatMap(s=>s.seasons));
    d.coverage=d.coverage.filter(c=>!updatedYears.has(c.year)).concat(snapshots.map(s=>s.coverage)).sort((a,b)=>a.year-b.year);
    d.championships=d.championships.filter(c=>!updatedYears.has(c.season)).concat(snapshots.flatMap(s=>s.championship?[s.championship]:[])).sort((a,b)=>a.season-b.season);
    const names=new Map(d.owners.map(o=>[o.owner_name,o]));
    for(const s of d.seasons)if(!names.has(s.owner))names.set(s.owner,{owner_id:"sleeper-"+s.sleeper_username,owner_name:s.owner,alias:null});
    const members=Object.fromEntries(Object.values(active.ownerMap).map(o=>[o.owner,o.team]));
    d.owners=[...names.values()].map(o=>{const ss=d.seasons.filter(s=>s.owner===o.owner_name&&(num(s.wins)+num(s.losses)+num(s.ties)>0)),sum=k=>ss.reduce((a,s)=>a+num(s[k]),0),w=sum("wins"),l=sum("losses"),t=sum("ties");
      return {...o,membership_status:Object.prototype.hasOwnProperty.call(members,o.owner_name)?"Current":"Former",current_team:members[o.owner_name]||null,seasons_with_full_records:ss.length,wins:w,losses:l,ties:t,win_pct:w+l+t?round((w+.5*t)/(w+l+t)*100):null,titles:d.championships.filter(c=>c.champion===o.owner_name).length,documented_runner_ups:d.championships.filter(c=>c.runner_up===o.owner_name).length,points_for:round(sum("regular_season_points_for")),points_against:round(sum("regular_season_points_against"))};
    }).sort((a,b)=>b.titles-a.titles||b.wins-a.wins);
    d.notes.Membership="Current vs former follows the latest linked Sleeper league. Owner identities are tied to verified account mappings, not inherited roster IDs.";
    d.notes.Scope=`Champions: 2005–${d.championships.at(-1)?.season}. Official regular-season standings and game-level schedule: 2010–2022 ESPN, 2023–${active.year} Sleeper (through ${active.year} Week ${active.lastScoredWeek}). Postseason includes championship and consolation matchups; byes are omitted. No game-level scores have been recovered for 2005–2009.`;
    delete d.notes["2026"];
    d.notes.Live="Scores are refreshed from Sleeper's last scored week; unfinished games do not enter career totals. Regular-season wins, losses, and PF/PA must reconcile with official standings before replacement. A failed refresh leaves the last verified data visible.";
  }
  if(podcast?.episodes)d.podcast.episodes=podcast.episodes;
  d.asOf=[league?.updatedAt,podcast?.updatedAt].filter(Boolean).sort().at(-1)||base.asOf;
  d.sync={leagueUpdatedAt:league?.updatedAt||null,podcastUpdatedAt:podcast?.updatedAt||null,lastAttemptAt:status?.at||null,errors:status?.errors||{},latestYear:active?.year||2026,lastScoredWeek:active?.lastScoredWeek??15,seasonStatus:active?.seasonStatus||"Regular season complete; playoffs underway",playoffStart:active?.playoffStart||15,leagueRules:active?.rules||null,bracket:active?.bracket||null,upcoming:active?.upcoming||[],draftOrder:active?.draftOrder||[],previousToiletWinner:d.seasons.find(s=>Number(s.season)===(active?.year||2026)-1&&Number(s.consolation_bracket_place)===1)?.owner||null,championship:active?.championship||null,historicalDivisionAlignment:Object.fromEntries([...snapshots].sort((a,b)=>a.year-b.year).flatMap(s=>Object.values(s.ownerMap||{}).filter(o=>o.division===1||o.division===2).map(o=>[o.owner,o.division]))),divisionAlignment:active?Object.fromEntries(Object.values(active.ownerMap).filter(o=>o.division===1||o.division===2).map(o=>[o.owner,o.division])):{},transactions:[...new Map([...Object.values(league?.historicalTrades||{}).flatMap(s=>s.transactions||[]),...snapshots.flatMap(s=>s.transactions||[])].map(t=>[t.id,t])).values()].sort(bydate),transactionCoverage:[...new Map([...Object.values(league?.historicalTrades||{}).map(s=>[s.year,{year:s.year,scope:"Trades only",status:s.status,rounds:s.rounds||[],checkedAt:s.checkedAt||null}]),...snapshots.map(s=>[s.year,{year:s.year,scope:"All moves",status:s.transactionRounds?.length===TRANSACTION_ROUNDS.length?"verified":"partial",rounds:s.transactionRounds||[],checkedAt:s.updatedAt}])]).values()].sort((a,b)=>a.year-b.year)};
  return d;
}

