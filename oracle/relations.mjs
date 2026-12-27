// Read-only, bounded joins over the verified PHFFL archive. No generated code or queries
// are executed. Player identity is joined on exact canonical IDs, never fuzzy name matches.
export const RELATION_METRICS={
 distinctPlayers:'distinct linked players',distinctOwners:'distinct linked owners',
 linkedPoints:'documented starter points from linked players',linkedStarts:'documented starts from linked players',
 linkedPPG:'points per linked player start',linkedWinPct:'win percentage across linked player starts',
 linkedTitles:'documented championship player-owner appearances',linkedPicks:'documented draft selections'
};
const has=(x,k)=>Object.hasOwn(x,k),num=x=>x===null||x===''||x===undefined?null:Number.isFinite(+x)?+x:null;
const n=x=>num(x)??0;
const norm=x=>String(x??'').toLowerCase().replace(/[^a-z0-9]/g,'');
const pos=x=>['DEF','DST','D/ST'].includes(x)?'D/ST':x;
const round=x=>Math.round(x*100)/100;
const sum=(rows,k)=>rows.reduce((a,x)=>a+n(x[k]),0);
const group=(xs,fn)=>{const map=new Map();for(const x of xs){const k=fn(x);if(!map.has(k))map.set(k,[]);map.get(k).push(x);}return map;};
const CREDITS={started:'at least one recorded lineup start',primaryPoints:'owner with the highest recorded documented starter points for that player in the requested period (ties share credit; chosen league-wide before owner filters)',primaryStarts:'owner with the most recorded documented starts for that player in the requested period (ties share credit; chosen league-wide before owner filters)',drafted:'verified historical selection by exact matched player ID',champion:'documented championship player-owner appearance'};
const COHORTS={all:'all players',hof:'inducted PHFFL Player Hall of Fame members as of the archive snapshot',nonHof:'players not listed in the current PHFFL Hall of Fame registry',championship:'players with a documented PHFFL championship appearance'};
const titleRows=p=>Array.isArray(p.titles)?p.titles.filter(x=>x?.owner&&num(x.year)!==null):[];
const nameMatches=(p,search)=>!search||[p.name,...p.aliases||[]].some(n=>norm(n).includes(norm(search)));
export function relationCatalog(P,H){
 const players=Array.isArray(P?.players)?P.players:[];
 const ids=new Set(players.map(p=>p.id));
 const members=Array.isArray(P?.hallOfFame?.members)?P.hallOfFame.members:null;
 const drafts=[...(P?.rookieDraft?.picks||[]),...(H?.boards||[]).flatMap(b=>b.picks||[])];
 return {players:players.length,playerOwnerSeasonRows:players.reduce((n,p)=>n+Object.values(p.seasons||{}).reduce((m,s)=>m+Object.keys(s.owners||{}).length,0),0),
   hofMembers:members?members.length:null,hofMembersMatched:members?members.filter(m=>ids.has(m.id)).length:null,
   draftSelections:drafts.length,draftSelectionsMatched:drafts.filter(d=>ids.has(d.playerId)).length,
   titleLinks:players.reduce((n,p)=>n+titleRows(p).length,0),
   starterCoverageYears:(P?.coverage||[]).map(x=>x.year).filter(Number.isFinite),
   joins:['hallOfFame.members.id = players.id','players.seasons[year].owners[name] = owners.owner_name','draft pick.playerId = players.id','players.titles[].owner = owners.owner_name'],
   limits:'Documented lineup starts are not complete roster/bench histories; legacy coverage is partial. PHFFL Hall of Fame membership is not NFL Hall of Fame, and a candidate is not an inductee. Draft identity coverage is partial. Title records are documented fantasy title appearances.'};
}
export function relationQuery(q,D,P,H,c){
 const credit=q.credit??(q.metric==='linkedTitles'?'champion':q.metric==='linkedPicks'?'drafted':'started'),cohort=q.playerCohort??(q.inductedFrom||q.inductedTo?'hof':'all');
 const source=cohort==='hof'||cohort==='nonHof'?'#players':credit==='drafted'?'#drafts':credit==='champion'?'#champions':'#players';
 const creditLabel={started:'started',primaryPoints:'primarily produced (by starter points)',primaryStarts:'primarily produced (by starts)',drafted:'drafted',champion:'with a documented championship'}[credit]||credit;
 const def=q.metric==='distinctPlayers'?(cohort==='hof'?'PHFFL Hall of Famers':cohort==='championship'?'Championship players':cohort==='nonHof'?'Non-inducted players':'Distinct players')+' '+creditLabel:q.metric==='distinctOwners'?'Fantasy owners linked by '+creditLabel:RELATION_METRICS[q.metric],coverage=relationCatalog(P,H);
 const requestedPeriod=[c.from,c.to],phase=c.phase,scope=c.scope,grouping=c.group;
 const actualYears=credit==='drafted'?[...(P?.rookieDraft?.picks||[]).map(p=>+p.year),...(H?.boards||[]).map(b=>+b.year)]:credit==='champion'?(P?.players||[]).flatMap(p=>titleRows(p).map(t=>+t.year)):coverage.starterCoverageYears;
 const years=[...new Set(actualYears.filter(y=>Number.isFinite(y)&&c.date(y)))].sort((a,b)=>a-b);
 const period=years.length?[years[0],years.at(-1)]:null;
 const archiveYears=[...new Set(actualYears.filter(Number.isFinite))].sort((a,b)=>a-b);
 const archivePeriod=archiveYears.length?[archiveYears[0],archiveYears.at(-1)]:null;
 const base={metric:q.metric,definition:def,scope,period,requestedPeriod,archivePeriod,phase,group:grouping,credit,playerCohort:cohort,source,direction:c.dir===1?'ascending':'descending'};
 const fail=(status,method,extra={})=>({...base,status,eligibleCount:0,rows:[],method,...extra});
 if(!Array.isArray(P?.players))return fail('unavailable','Player identity archive is not available.');
 if((cohort==='hof'||cohort==='nonHof')&&!Array.isArray(P?.hallOfFame?.members))return fail('unavailable','PHFFL induction registry is not available in this snapshot.');
 if(!has(CREDITS,credit)||!has(COHORTS,cohort)||!['owner','player','owner_year','player_owner','year','position'].includes(grouping))return fail('unsupported','This grouping or player relationship is not supported.');
 if(q.week||q.opponents?.length||q.marginMax!==undefined||phase==='postseason')return fail('unsupported','The linked player archive does not support opponent, week, margin or postseason lineup filters. Championship links are separately documented.');
 if(['linkedPoints','linkedStarts','linkedPPG','linkedWinPct'].includes(q.metric)&&!['started','primaryPoints','primaryStarts'].includes(credit))return fail('unsupported','Starter production must be calculated through starter links; draft/title selections do not by themselves establish lineup production.');
 if((q.metric==='linkedTitles'&&credit!=='champion')||(q.metric==='linkedPicks'&&credit!=='drafted'))return fail('unsupported','Select the corresponding championship or draft relationship.');
 if((q.draftType||q.round)&&credit!=='drafted')return fail('unsupported','Draft-type and pick-round filters apply only to the draft relationship.');
 if(q.minStarts&&['drafted','champion'].includes(credit))return fail('unsupported','A minimum recorded-start filter requires a starter relationship.');
 const members=new Map((P.hallOfFame?.members||[]).map(m=>[m.id,m]));
 if((q.inductedFrom||q.inductedTo)&&cohort!=='hof')return fail('unsupported','Induction-year filters apply to inducted Hall of Fame members.');
 const selected=P.players.filter(p=>{
  const m=members.get(p.id);
  return (!q.position||pos(p.position)===pos(q.position))&&nameMatches(p,q.player)&&
   (cohort==='all'||cohort==='hof'&&m&&(!q.inductedFrom||m.year>=q.inductedFrom)&&(!q.inductedTo||m.year<=q.inductedTo)||cohort==='nonHof'&&!m||cohort==='championship'&&titleRows(p).length>0);
 });
 const selectedById=new Map(selected.map(p=>[p.id,p]));
 const owners=D.owners.map(o=>o.owner_name);
 const known=new Set(owners);
 const rows=[];
 const put=(player,owner,year,extras={})=>{if(known.has(owner))rows.push({id:player.id,player:player.name,position:player.position,owner,year,...extras});};
 let unmatchedDrafts=0,matchedDrafts=0;
 if(credit==='drafted'){
  if(!Array.isArray(P.rookieDraft?.picks)&&!Array.isArray(H?.boards))return fail('unavailable','Documented draft boards are unavailable.');
  const all=[...(P.rookieDraft?.picks||[]).map(p=>({...p,type:'rookie'})),...(H?.boards||[]).flatMap(b=>(b.picks||[]).map(p=>({...p,year:b.year,type:b.type})))];
  const ids=new Set(P.players.map(p=>p.id)),seen=new Set();
  for(const d of all){if(!c.date(d.year)||q.draftType&&q.draftType!=='all'&&q.draftType!==d.type||q.round&&+d.round!==q.round||!c.eligible(d.owner))continue;
   const key=[d.type,d.year,d.pick,d.owner,d.playerId].join('|');if(seen.has(key))continue;seen.add(key);
   if(!ids.has(d.playerId)){unmatchedDrafts++;continue;}matchedDrafts++;
   const player=selectedById.get(d.playerId);if(player)put(player,d.owner,+d.year,{picks:1,round:d.round,pick:d.pick,draftType:d.type});
  }
 }else if(credit==='champion'){
  for(const p of selected)for(const t of titleRows(p))if(c.date(t.year))put(p,t.owner,+t.year,{titles:1});
 }else{
  for(const p of selected)for(const s of Object.values(p.seasons||{}))if(c.date(s.year))for(const [owner,r] of Object.entries(s.owners||{}))if(n(r.starts)>0)put(p,owner,+s.year,{starts:n(r.starts),points:n(r.points),wins:n(r.w),losses:n(r.l),ties:n(r.t),partial:n(s.partial)});
 }
 // Choose primary owner across the whole league first. A former primary owner cannot
 // turn into a current owner's primary just because the former owner was filtered out.
 let associated=rows;
 const uniqueAssociation=group(rows,r=>r.id+'|'+r.owner);
 const primaryFor=metric=>{
  const winners=new Set();
  for(const sets of group([...uniqueAssociation.values()],rs=>rs[0].id).values()){
   const max=Math.max(...sets.map(rs=>round(sum(rs,metric))));
   for(const rs of sets)if(round(sum(rs,metric))===max)winners.add(rs[0].id+'|'+rs[0].owner);
  }
  return winners;
 };
 const primaryPoints=credit==='started'||credit==='primaryPoints'?primaryFor('points'):new Set();
 const primaryStarts=credit==='started'||credit==='primaryStarts'?primaryFor('starts'):new Set();
 if(credit==='started'||credit==='primaryPoints'||credit==='primaryStarts'){
  const eligible=new Set([...uniqueAssociation].filter(([,rs])=>sum(rs,'starts')>=(q.minStarts??1)).map(([k])=>k));
  if(credit==='started')associated=rows.filter(r=>eligible.has(r.id+'|'+r.owner));
  else{
   const winners=credit==='primaryPoints'?primaryPoints:primaryStarts;
   associated=rows.filter(r=>winners.has(r.id+'|'+r.owner)&&eligible.has(r.id+'|'+r.owner));
  }
 }
 const filtered=associated.filter(r=>c.eligible(r.owner));
 const teams=new Map(D.seasons.map(s=>[s.owner+'|'+s.season,s.team_name]).filter(([,team])=>typeof team==='string'&&team.trim()));
 const key=r=>JSON.stringify(grouping==='owner'?[r.owner]:grouping==='player'?[r.id]:grouping==='owner_year'?[r.owner,r.year]:grouping==='player_owner'?[r.id,r.owner]:grouping==='year'?[r.year]:[r.position]);
 const out=[];
 for(const rs of group(filtered,key).values()){
  const first=rs[0],players=[...new Map(rs.map(r=>[r.id,r.player])).values()].sort(),ownerNames=[...new Set(rs.map(r=>r.owner))].sort(),starts=sum(rs,'starts'),points=sum(rs,'points'),wins=sum(rs,'wins'),losses=sum(rs,'losses'),ties=sum(rs,'ties'),titles=sum(rs,'titles'),picks=sum(rs,'picks');
  const value={distinctPlayers:players.length,distinctOwners:ownerNames.length,linkedPoints:points,linkedStarts:starts,linkedPPG:starts?points/starts:null,linkedWinPct:wins+losses+ties?100*(wins+ties/2)/(wins+losses+ties):null,linkedTitles:titles,linkedPicks:picks}[q.metric];
  if(!Number.isFinite(value)||(['linkedPoints','linkedStarts','linkedPPG','linkedWinPct'].includes(q.metric)&&starts<c.min))continue;
  const identity=grouping==='owner'?{owner:first.owner}:grouping==='owner_year'?{owner:first.owner,year:first.year}:grouping==='player'?{player:first.player,position:first.position}:grouping==='player_owner'?{player:first.player,owner:first.owner,position:first.position}:grouping==='year'?{year:first.year}:{position:first.position};
  out.push({...identity,value:round(value),distinctPlayers:players.length,distinctOwners:ownerNames.length,
   ...(cohort==='hof'||q.metric==='distinctPlayers'?{players:players.slice(0,45)}:{}),...(['player','player_owner'].includes(grouping)||q.metric==='distinctOwners'?{owners:ownerNames}:{}),
   ...(grouping==='player_owner'?{years:[...new Set(rs.map(r=>r.year))].sort(),teams:[...new Set(rs.map(r=>teams.get(r.owner+'|'+r.year)).filter(Boolean))]}:{}),
   ...(['started','primaryPoints','primaryStarts'].includes(credit)?{starts,points:round(points),wins,losses,ties}:credit==='champion'?{titles}: {picks}),
   ...(credit==='started'&&grouping==='owner'?{primaryByPoints:new Set(rs.filter(r=>primaryPoints.has(r.id+'|'+r.owner)).map(r=>r.id)).size,primaryByStarts:new Set(rs.filter(r=>primaryStarts.has(r.id+'|'+r.owner)).map(r=>r.id)).size}:{}),
   ...(grouping==='player'||grouping==='player_owner'?{hallOfFame:members.has(first.id),inductionYear:members.get(first.id)?.year}:{}),
  });
 }
 out.sort((a,b)=>c.dir*(a.value-b.value)||String(a.owner||a.player||a.year||a.position).localeCompare(String(b.owner||b.player||b.year||b.position)));
 const matchedPlayers=new Set(rows.map(r=>r.id)).size,associationCount=new Set(filtered.map(r=>r.id+'|'+r.owner)).size;
 const method='Counts '+COHORTS[cohort]+' using '+CREDITS[credit]+'. '+(credit==='drafted'?'Only matched draft identities count; unmatched selections are unknown, not zero. ':credit==='champion'?'Documented title appearances only, not a complete roster history. ':'Documented owner-start records combine regular season and postseason (including consolation), begin in 2010; some earlier ESPN weekly lineups are incomplete. These records do not establish every start or all teams a player was ever rostered on. ')+(cohort==='hof'?'Induction status is the PHFFL registry, not the NFL Hall of Fame. ':'')+(credit==='started'&&grouping==='owner'?' Primary counts credit the owner with the largest recorded points or starts total for each player league-wide within the requested period (ties share credit); this does not imply an absolute majority.':'');
 const provenance={population:coverage.players,selectedPlayers:selected.length,playersWithMatchingRelationship:matchedPlayers,matchingOwnerPlayerPairs:associationCount,...(credit==='drafted'?{matchedDrafts,unmatchedDrafts}:{}),...(cohort==='hof'?{registryMembers:coverage.hofMembers}:{}),starterCoverageYears:coverage.starterCoverageYears};
 return {...base,...(['started','primaryPoints','primaryStarts'].includes(credit)?{phase:'all'}:{}),status:out.length?'matched':selected.length?'no_matching_relationship':'no_matching_players',eligibleCount:out.length,returnedCount:Math.min(out.length,c.limit),truncated:out.length>c.limit,rows:out.slice(0,c.limit),method,provenance};
}
