"use strict";
let D, route="home", state={year:"2026",ownerFilter:"current",ownerQuery:"",gameA:"Taylor Conlon",gameB:"Tom Beenken",gameYear:"all",phase:"Regular",podYear:"all",podQuery:"",podLimit:24,recordsYear:"all",txType:"all",txYear:"all",txQuery:"",txLimit:50};
const main=document.querySelector("#main");
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=(v,n=2)=>v==null||v===""?"—":Number(v).toLocaleString("en-US",{maximumFractionDigits:n,minimumFractionDigits:n===2?2:0});
const pct=v=>fmt(v,1)+"%";
const current=n=>D.owners.find(o=>o.owner_name===n);
const ownerHref=n=>"#owner/"+encodeURIComponent(n);
const ol=n=>'<a class="owner-link" href="'+ownerHref(n)+'">'+esc(n)+'</a>';
const shortTeam=n=>current(n)?.current_team||n;
const heading=(ey,title,desc)=>'<div class="eyebrow">'+esc(ey)+'</div><h1>'+esc(title)+'</h1><p class="lede">'+esc(desc)+'</p>';
const sec=(title,content,link="")=>'<section class="section rule"><div class="section-head"><h2>'+esc(title)+'</h2>'+link+'</div>'+content+'</section>';
const stat=(num,label,detail="",dark=false)=>'<div class="card '+(dark?'dark':'')+'"><div class="stat">'+esc(num)+'</div><div class="label">'+esc(label)+'</div>'+(detail?'<p class="mini muted">'+esc(detail)+'</p>':'')+'</div>';
const btn=(label,url,cl="")=>'<a class="btn '+cl+'" href="'+esc(url)+'"'+(url.startsWith("https:")?' target="_blank" rel="noopener noreferrer"':'')+'>'+esc(label)+'</a>';
const table=(heads,rows)=>'<div class="tablewrap"><table><thead><tr>'+heads.map(h=>'<th'+(h[1]?' class="num"':'')+'>'+esc(h[0])+'</th>').join("")+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map((v,i)=>'<td'+(heads[i]?.[1]?' class="num"':'')+'>'+v+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';
const options=(arr,selected)=>arr.map(([v,l])=>'<option value="'+esc(v)+'"'+(String(v)===String(selected)?' selected':'')+'>'+esc(l)+'</option>').join("");
const select=(id,label,arr,value)=>'<div class="control"><label for="'+id+'">'+label+'</label><select id="'+id+'" data-state="'+id+'">'+options(arr,value)+'</select></div>';
const search=(id,label,value,placeholder)=>'<div class="control"><label for="'+id+'">'+label+'</label><input id="'+id+'" data-state="'+id+'" type="search" value="'+esc(value)+'" placeholder="'+esc(placeholder)+'"></div>';
let seasonYears=[...Array(17)].map((_,i)=>2026-i),matchYears=seasonYears;
const latestYear=()=>D.sync?.latestYear||2026;
const latestWeek=()=>D.sync?.lastScoredWeek??15;
const coverageYears=()=>`2010–${latestYear()}`;
const updatedTime=t=>t?new Date(t).toLocaleString("en-US",{timeZone:"America/Chicago",month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"}):"Not synced yet";
const latestTitle=()=>D.championships.at(-1)?.season||2025;
const allYears=(years)=>[["all","All covered years"],...years.map(y=>[y,String(y)])];
const names=()=>[...D.owners].sort((a,b)=>a.owner_name.localeCompare(b.owner_name)).map(o=>[o.owner_name,o.owner_name+(o.current_team?" · "+o.current_team:"")]);
const record=o=>[o.wins,o.losses,...(Number(o.ties)>0?[o.ties]:[])].join("–");
const margin=g=>Math.abs(g.sa-g.sb);
const gameWinner=g=>g.winner||(g.sa>g.sb?g.a:g.sa<g.sb?g.b:null);
const gameResult=(g,n)=>gameWinner(g)==null?"t":gameWinner(g)===n?"w":"l";
const gameRow=(g,perspective)=>{let a=g.a,b=g.b,sa=g.sa,sb=g.sb;if(perspective&&b===perspective){[a,b]=[b,a];[sa,sb]=[sb,sa]}return [g.year+" W"+g.week,esc(g.phase)+(g.winner?'<small>Winner inferred from standings</small>':(!gameWinner(g)&&g.phase==="Postseason"?'<small>Equal score; winner unverified</small>':"")),ol(a),'<strong class="'+(gameResult(g,a)==="w"?"win":gameResult(g,a)==="l"?"loss":"")+'">'+fmt(sa)+'</strong>',fmt(sb),ol(b),fmt(Math.abs(sa-sb))]};
const gameTable=(gs,p)=>gs.length?table([["Week"],["Round"],["Owner"],["PF",1],["PA",1],["Opponent"],["Margin",1]],gs.map(g=>gameRow(g,p))):'<div class="empty">No games found for these filters.</div>';
const date=d=>new Date(d+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"});
function duration(s){if(!s)return "";if(s.includes(":")){let p=s.split(":").map(Number);return p.length===3?(p[0]?p[0]+" hr ":"")+p[1]+" min":p[0]+" min"}let n=Number(s);return Number.isFinite(n)?(n>=3600?Math.floor(n/3600)+" hr ":"")+Math.floor(n%3600/60)+" min":s}
function matchCard(a,b,sub){return '<div class="match '+(sub==="Toilet Bowl"?"toilet":"")+'"><div class="pill">'+esc(sub)+'</div><div class="teamline">'+esc(shortTeam(a))+'</div><div class="vs">vs.</div><div class="teamline">'+esc(shortTeam(b))+'</div><p class="mini muted">'+esc(a.split(" ")[0])+' · '+esc(b.split(" ")[0])+'</p></div>'}
function scoreCard(g,label="Postseason"){let a=g.a,b=g.b,sa=g.sa,sb=g.sb;if(gameWinner(g)===b){[a,b]=[b,a];[sa,sb]=[sb,sa]}return '<div class="match"><div class="pill">'+esc(label)+'</div><div class="teamline">'+esc(shortTeam(a))+'<strong>'+fmt(sa)+'</strong></div><div class="teamline muted">'+esc(shortTeam(b))+'<strong>'+fmt(sb)+'</strong></div></div>'}
// Chapter 3 began with the 2026 redraft. A verified third title ends a
// chapter; the next season begins a fresh race, not a fourth lifetime title.
function chapterRace(year){
 let chapter=3,start=2026,counts={},winner=null,ended=null;
 for(const c of [...D.championships].sort((a,b)=>a.season-b.season)){
  if(c.season<2026||c.season>year)continue;
  if(winner){chapter++;start=ended+1;counts={};winner=null;ended=null}
  counts[c.champion]=(counts[c.champion]||0)+1;
  if(counts[c.champion]===3){winner=c.champion;ended=c.season}
 }
 if(winner&&ended<year){chapter++;start=ended+1;counts={};winner=null;ended=null}
 return {chapter,start,counts,winner,ended};
}
function dayIndex(){const parts=Object.fromEntries(new Intl.DateTimeFormat("en-US",{timeZone:"America/Chicago",year:"numeric",month:"numeric",day:"numeric"}).formatToParts(new Date()).map(x=>[x.type,Number(x.value)]));return Math.floor(Date.UTC(parts.year,parts.month-1,parts.day)/86400000)}
function statSpotlights(year,week){
 const reg=D.games.filter(g=>g.phase==="Regular"),active=D.owners.filter(o=>o.membership_status==="Current");
 const mostWins=[...active].sort((a,b)=>b.wins-a.wins)[0];
 const maxLoss=reg.filter(g=>gameWinner(g)).map(g=>({g,n:gameWinner(g)===g.a?g.b:g.a,score:gameWinner(g)===g.a?g.sb:g.sa})).sort((a,b)=>b.score-a.score)[0];
 const tiny=[...reg].filter(g=>margin(g)>0).sort((a,b)=>margin(a)-margin(b))[0];
 const blow=[...reg].sort((a,b)=>margin(b)-margin(a))[0];
 const pairs={};
 for(const g of reg){if(!gameWinner(g)||!active.some(o=>o.owner_name===g.a)||!active.some(o=>o.owner_name===g.b))continue;const [a,b]=[g.a,g.b].sort(),key=a+"|"+b,r=pairs[key]??={a,b,aw:0,bw:0};r[gameWinner(g)===a?"aw":"bw"]++}
 const rival=Object.values(pairs).filter(r=>r.aw+r.bw>=8).sort((a,b)=>Math.abs(b.aw-b.bw)/(b.aw+b.bw)-Math.abs(a.aw-a.bw)/(a.aw+a.bw)||b.aw+b.bw-a.aw-a.bw)[0];
 const titleYears=n=>D.championships.filter(c=>c.champion===n).map(c=>c.season);
 const drought=active.map(o=>({o,latest:titleYears(o.owner_name).at(-1)})).filter(x=>x.latest!=null).sort((a,b)=>a.latest-b.latest)[0];
 const facts=[
  mostWins&&{title:"The win machine",big:fmt(mostWins.wins,0),copy:ol(mostWins.owner_name)+" leads current owners in recorded regular-season wins. That's a lot of reasons to talk trash.",link:"#records"},
  tiny&&{title:"A gut punch",big:fmt(margin(tiny))+" pts",copy:ol(gameWinner(tiny)||tiny.a)+" edged "+ol(gameWinner(tiny)===tiny.a?tiny.b:tiny.a)+" in "+tiny.year+" Week "+tiny.week+". The smallest non-zero regular-season margin in the archive.",link:"#records"},
  maxLoss&&{title:"Life isn't fair",big:fmt(maxLoss.score)+" pts",copy:ol(maxLoss.n)+" lost in "+maxLoss.g.year+" Week "+maxLoss.g.week+" despite putting up the largest losing regular-season score on record.",link:"#records"},
  blow&&{title:"Call the mercy rule",big:fmt(margin(blow))+" pts",copy:ol(gameWinner(blow)||blow.a)+" beat "+ol(gameWinner(blow)===blow.a?blow.b:blow.a)+" by this margin in "+blow.year+" Week "+blow.week+". The archive's biggest regular-season beatdown.",link:"#records"},
  rival&&{title:"Rent-free",big:Math.max(rival.aw,rival.bw)+"–"+Math.min(rival.aw,rival.bw),copy:ol(rival.aw>=rival.bw?rival.a:rival.b)+" has the edge over "+ol(rival.aw>=rival.bw?rival.b:rival.a)+". The most lopsided decided regular-season rivalry among current owners with at least eight decided games.",link:"#rivalries/"+encodeURIComponent(rival.a)+"/"+encodeURIComponent(rival.b)},
  drought&&{title:"The waiting game",big:String(drought.latest),copy:ol(drought.o.owner_name)+" last lifted the trophy in "+drought.latest+". The longest wait among current owners who have previously won a recorded title.",link:"#champions"}
 ].filter(Boolean);
 const hist=D.games.filter(g=>g.year<year&&g.week===week&&gameWinner(g)).sort((a,b)=>b.year-a.year||margin(b)-margin(a));
 const historical=hist.length?hist[dayIndex()%hist.length]:null;
 const title=D.championships.filter(c=>c.season<year);
 const pastTitle=title.length?title[dayIndex()%title.length]:null;
 const fact=facts.length?facts[dayIndex()%facts.length]:null;
 return '<div class="grid two home-history">'+
 (historical?'<article class="card history-card"><div class="eyebrow">From this fantasy week in history</div><div class="history-date">'+historical.year+' · Week '+historical.week+'</div><h3>'+ol(gameWinner(historical))+' over '+ol(gameWinner(historical)===historical.a?historical.b:historical.a)+'</h3><div class="history-score">'+fmt(Math.max(historical.sa,historical.sb))+' <span>–</span> '+fmt(Math.min(historical.sa,historical.sb))+'</div><p>'+esc(historical.phase)+' · '+esc(historical.source)+' archive</p>'+btn("Explore the "+historical.year+" season","#season/"+historical.year,"outline")+'</article>':pastTitle?'<article class="card history-card"><div class="eyebrow">From the trophy case</div><div class="history-date">'+pastTitle.season+'</div><h3>'+ol(pastTitle.champion)+'</h3><p>'+esc(pastTitle.team||"PHFFL champion")+'</p><p>Another name etched in league history.</p>'+btn("Explore championship history","#champions","outline")+'</article>':'')+
 (fact?'<article class="card history-card"><div class="eyebrow">Did you know?</div><h3>'+esc(fact.title)+'</h3><div class="history-score">'+esc(fact.big)+'</div><p>'+fact.copy+'</p><div class="mini muted">Based on verified league history · rotates daily</div>'+btn("Check the receipts",fact.link,"outline")+'</article>':'')+'</div>';
}
function home(){
 const last=D.podcast.episodes[0],year=latestYear(),week=latestWeek(),games=D.games.filter(g=>g.year===year&&g.week===week),titles=D.championships.length;
 const status=D.sync?.seasonStatus||"Regular season complete; playoffs underway",complete=status==="Complete",preseason=status==="Preseason"||week===0,offseason=complete||preseason,playoffs=!offseason&&week>=(D.sync?.playoffStart||15)-1,original=year===2026&&week===15;
 const currentOwners=D.owners.filter(o=>o.membership_status==="Current"),race=chapterRace(year),leaders=Object.entries(race.counts).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
 const champion=D.sync?.championship||D.championships.find(c=>c.season===year),lastChampion=D.championships.at(-1);
 const label=complete?"Season complete":preseason?"Offseason / preseason":playoffs?"Playoffs":"Regular season";
 const raceTitle=race.winner?"The race is won.":leaders.length?"The race is on.":"Three titles. One redraft.";
 const raceMessage=race.winner?race.winner+" has won three titles in Chapter "+race.chapter+". The next season starts a new chapter.":leaders.length?"The first owner to three championships in this chapter triggers the next redraft.":currentOwners.length+" owners. A clean slate. The first owner to three championships triggers the next redraft.";
 const racePanel='<div class="race-panel"><div class="race-panel-top"><span>CHAPTER '+race.chapter+'</span><span>'+race.start+'–'+(race.ended||'PRESENT')+'</span></div><div class="race-medals" aria-label="'+(leaders[0]?.[1]||0)+' of 3 titles for the chapter leader">'+[1,2,3].map(i=>'<span class="'+(i<=(leaders[0]?.[1]||0)?'earned':'')+'">'+i+'</span>').join("")+'</div><div class="race-leader">'+(leaders.length?leaders.map(([n,count])=>'<div><span>'+ol(n)+'</span><strong>'+count+' / 3</strong></div>').join(""):'<div><span>All current owners</span><strong>0 / 3</strong></div>')+'</div><p>'+esc(race.winner?"Chapter complete":leaders.length?"Chapter title leaders":"Still chasing the first title of Chapter "+race.chapter)+'</p></div>';
 const bracket=D.sync?.bracket,round=Math.max(1,week-(D.sync?.playoffStart||15)+2);
 const bracketRows=(kind)=>bracket?.[kind]?.filter(r=>r.round===round&&r.team1&&r.team2&&!r.winner)||[];
 function bracketCards(kind,sub){const rows=bracketRows(kind);return rows.map(r=>matchCard(r.team1,r.team2,r.place>1?(kind==="championship"?"Place "+r.place:"Consolation · place "+r.place):sub)).join("")}
 const fixtureCards=playoffs?(bracketCards("championship","Championship")+bracketCards("toilet","Toilet Bowl")):"";
 const semis=original?matchCard("Taylor Conlon","Nathan Pierce","Championship")+matchCard("Chad Thompson","Jake Meyer","Championship")+matchCard("Quin Pelz","Daniel Laughridge","Toilet Bowl")+matchCard("Luke Wilhite","Ben Nielsen","Toilet Bowl"):"";
 // The commissioner confirmed the 2026 semifinal pairing. Use it only for that week.
 const future=original?semis:fixtureCards||(!playoffs&&!offseason?(D.sync?.upcoming||[]).map(x=>matchCard(x.a,x.b,"Week "+x.week)).join(""):"");
 const rows=D.seasons.filter(s=>Number(s.season)===year).sort((a,b)=>complete&&a.league_finish&&b.league_finish?Number(a.league_finish)-Number(b.league_finish):Number(b.wins)-Number(a.wins)||Number(b.regular_season_points_for)-Number(a.regular_season_points_for));
 const standings=rows.length?table([["Rank",1],["Team"],["W–L",1],["PF",1]],rows.slice(0,6).map((s,i)=>[complete&&s.league_finish?s.league_finish:i+1, '<a href="'+ownerHref(s.owner)+'">'+esc(s.team_name)+'</a><small>'+esc(s.owner)+'</small>',esc(record(s)),fmt(s.regular_season_points_for,1)])):'<div class="note">Standings have not been recorded for this season yet.</div>';
 const prize=original?'<p class="mini muted">$660 and the trophy for first; $225 for second; $135 for third. Toilet Bowl prize: 1.01 (Dan traded his first-round pick).</p>':"";
 const nextMoves=D.sync?.draftOrder||[],toiletWinner=complete?rows.find(s=>Number(s.consolation_bracket_place)===1)?.owner:D.sync?.previousToiletWinner;
 const draft=offseason?sec("Draft watch",'<div class="grid two"><article class="card"><div class="eyebrow">Rookie draft</div><h3>The road to 1.01</h3><p>'+(toiletWinner?ol(toiletWinner)+" won the latest Toilet Bowl and earned the original first-pick slot. The pick may have been traded.":"The Toilet Bowl winner earns the original first-pick slot. Final pick ownership is subject to trades.")+'</p>'+btn("Track draft-pick trades","#transactions","outline")+'</article><article class="card"><div class="eyebrow">Sleeper draft slots</div>'+(nextMoves.length?table([["Slot",1],["Owner"]],nextMoves.map(x=>[esc(x.slot),ol(x.owner)]))+'<p class="mini muted">Base assigned slots, before traded-pick ownership adjustments.</p>':'<h3>Order pending</h3><p>Official draft slots will appear once the next draft is configured in Sleeper. No guessed pick order.</p>')+'</article></div>'):"";
 const lead=complete&&champion?champion.team+" is the "+year+" PHFFL champion.":preseason?"The new season awaits.":playoffs?"The road to the championship and the rookie 1.01.":"Follow the latest verified league results.";
 const updates='<div class="sync-strip"><div><strong>League data</strong><span>'+esc(D.sync?.leagueUpdatedAt?updatedTime(D.sync.leagueUpdatedAt):"December 22, 2026 archive")+'</span></div><div><strong>Podcast feed</strong><span>'+esc(D.sync?.podcastUpdatedAt?updatedTime(D.sync.podcastUpdatedAt):"Archived episodes")+'</span></div><div><strong>PHFFL Press</strong><span>Commissioner-published</span></div></div>';
 const warnings=Object.keys(D.sync?.errors||{}).length?'<p class="note">A recent source refresh failed; the last verified records remain available. <a href="#sources">Data sources</a></p>':"";
 const podcastFeature=last?'<article class="home-media card"><img src="assets/podcast.jpg" alt="Official Race to Three podcast artwork"><div><div class="eyebrow">Race to Three · '+date(last.date)+'</div><h3>'+esc(last.title)+'</h3><p>'+esc((last.description||"").slice(0,160))+((last.description||"").length>160?"…":"")+'</p><div class="buttons">'+btn("Listen on Spotify",last.url)+btn("All episodes","#podcast","outline")+'</div></div></article>':"";
 const pressFeature='<article class="home-media card"><img src="assets/wildcard.jpg" alt="PHFFL Press wildcard weekend editorial collage"><div><div class="eyebrow">From the Press archive · 2026 Week 15</div><h3>Wildcard weekend</h3><p>The holiday edition: playoff heartbreak, semifinal previews, unpaid Go-Rilla dues and TNT BBQ.</p><div class="buttons">'+btn("Read the edition","issues/week-15.html","red")+btn("Press archive","#press","outline")+'</div></div></article>';
 return '<section class="hq-hero"><div><div class="eyebrow">Est. 2005 · Chapter '+race.chapter+'</div><h1>The Race to Three.</h1><p class="hq-tagline">The official home of the PHFFL.</p><p>'+esc(raceTitle+" "+raceMessage)+'</p><div class="buttons">'+btn("League history","#champions","red")+btn("Meet the owners","#owners","outline")+'</div></div>'+racePanel+'</section>'+
 '<div class="hq-ticker"><span><strong>'+year+'</strong> '+esc(label)+'</span><span>'+(week?'Last scored: Week '+week:'Awaiting kickoff')+'</span><span>'+esc(lead)+'</span></div>'+warnings+
 (future?sec(original?"Semifinal matchups":"Coming up",'<div class="scoreboard">'+future+'</div>'+prize):"")+
 sec(offseason?"Season review":"Around the league",'<div class="around-grid"><div><h3>'+esc(week?"Week "+week+" · latest verified scores":"Season kickoff awaits")+'</h3>'+(games.length?'<div class="scoreboard recent-scores">'+games.map(g=>scoreCard(g,g.phase)).join("")+'</div>':'<div class="note">No games scored this season.</div>')+'</div><div><h3>'+esc(complete?"Final standings":"Standings · top six")+'</h3>'+standings+'<div class="buttons">'+btn("Full standings","#season/"+year,"outline")+'</div></div></div>')+
 draft+sec("Around the archives",statSpotlights(year,offseason?0:(playoffs?Math.min(18,week+1):week)))+
 sec("The record book",'<div class="grid four">'+stat(titles,"Championships","2005–"+latestTitle(),true)+stat(D.games.length,"Archived matchups",coverageYears())+stat(D.owners.length,"Historical owners","Current + former")+stat(D.podcast.episodes.length,"Podcast episodes","Published archive")+'</div>','<a href="#records">All league records</a>')+
 sec("From the studio & newsroom",'<div class="grid two">'+podcastFeature+pressFeature+'</div>')+updates;
}
function seasons(){
const y=Number(state.year),rows=D.seasons.filter(s=>Number(s.season)===y).sort((a,b)=>y===latestYear()&&!D.seasons.some(s=>Number(s.season)===y&&s.season_status==="Complete")?Number(b.wins)-Number(a.wins)||Number(b.regular_season_points_for)-Number(a.regular_season_points_for):Number(a.league_finish||999)-Number(b.league_finish||999));
const champion=D.championships.find(c=>c.season===y);const cov=D.coverage.find(c=>c.year===y);
return heading("The archive","Season by season","Official standings, regular-season results and historical team names — from ESPN and Sleeper.")+
'<div class="controls">'+select("year","Season",seasonYears.map(y=>[y,String(y)]),state.year)+'</div>'+
'<div class="grid three">'+stat(champion?.champion||"TBD","Champion",champion?.team||"Playoffs underway",true)+stat(rows.length,"Teams",rows[0]?.platform||"")+stat(cov?cov.regular+cov.postseason:"—","Archived games",cov?"Regular + postseason":"Season standings only")+'</div>'+
sec(y+" season standings",table([["Finish",1],["Owner / Team"],["W–L",1],["PF",1],["PA",1],["PPG",1]],rows.map((s,i)=>[s.league_finish?esc(s.league_finish):"—",ol(s.owner)+'<small>'+esc(s.team_name)+'</small>',esc(record(s)),fmt(s.regular_season_points_for),fmt(s.regular_season_points_against),fmt(s.points_per_game,1)])))+
'<p class="note">'+(y===latestYear()&&!D.seasons.some(s=>Number(s.season)===y&&s.season_status==="Complete")?'Sorted by regular-season wins and points; final playoff placing not yet known.':'Finish is the recorded final placing. W–L and points are regular-season figures.')+' Scoring rules and schedule length have changed over time.</p>'+
(cov?sec("Games by week",gameTable(D.games.filter(g=>g.year===y).sort((a,b)=>a.week-b.week))):'')
}
function champions(){
const leaders=D.owners.filter(o=>o.titles>0).sort((a,b)=>b.titles-a.titles||a.owner_name.localeCompare(b.owner_name));
return heading("The trophy case","Champions forever.","Every recorded championship since the PHFFL began in 2005. The overall title count spans all chapters, not just the current race.")+
'<div class="grid">'+leaders.slice(0,3).map(o=>'<a class="card owner-card" href="'+ownerHref(o.owner_name)+'"><div class="eyebrow">All-time titles</div><div class="stat">'+o.titles+'</div><h3>'+esc(o.owner_name)+'</h3><p class="mini muted">'+esc(o.current_team||"Former owner")+'</p></a>').join("")+'</div>'+
sec("Championship leaderboard",table([["Owner"],["Titles",1],["Recorded runner-ups",1],["Title years"]],leaders.map(o=>[ol(o.owner_name),'<strong class="gold">'+o.titles+'</strong>',o.documented_runner_ups,D.championships.filter(c=>c.champion===o.owner_name).map(c=>c.season).join(", ")])))+
sec("Every champion",'<div class="timeline">'+[...D.championships].reverse().map(c=>'<div class="year-card"><div class="year">'+c.season+'</div><h3>'+ol(c.champion)+'</h3><p class="muted mini">'+esc(c.team||"Team name not recorded")+'</p><p class="mini">Runner-up: '+(c.runner_up?ol(c.runner_up):"Not recorded")+'</p></div>').join("")+'</div>')
}
function owners(){
const q=state.ownerQuery.toLowerCase();const rows=D.owners.filter(o=>(state.ownerFilter==="all"||o.membership_status.toLowerCase()===state.ownerFilter)&&[o.owner_name,o.alias,o.current_team].join(" ").toLowerCase().includes(q)).sort((a,b)=>b.titles-a.titles||b.wins-a.wins);
return heading("The owners","The men behind the madness.","Profiles follow the individual manager, not the team name or inherited Sleeper roster. Harv’s history stays Harv’s.")+
'<div class="controls">'+select("ownerFilter","Membership",[["current","Current owners"],["former","Former owners"],["all","Everyone"]],state.ownerFilter)+search("ownerQuery","Find an owner",state.ownerQuery,"Name or team")+'</div><div id="ownerResults" class="grid">'+rows.map(o=>'<a class="card owner-card" href="'+ownerHref(o.owner_name)+'"><span class="badge '+(o.membership_status==="Current"?"current":"")+'">'+esc(o.membership_status)+'</span><span class="titles">'+o.titles+'×</span><h3>'+esc(o.owner_name)+'</h3><p class="mini muted">'+esc(o.current_team||o.alias||"Former owner")+'</p><div class="owner-stat"><div><strong>'+record(o)+'</strong><small>Regular season</small></div><div><strong>'+(o.seasons_with_full_records?pct(o.win_pct):"—")+'</strong><small>Win rate</small></div><div><strong>'+o.seasons_with_full_records+'</strong><small>Seasons</small></div></div></a>').join("")+'</div>'+(rows.length?'':'<div class="empty">No matching owners.</div>')
}
function ownerPage(n){
const o=current(n);if(!o)return heading("Owner profile","Owner not found","Return to the owners directory.");
const seasons=D.seasons.filter(s=>s.owner===n).sort((a,b)=>Number(b.season)-Number(a.season));
const gs=D.games.filter(g=>g.phase==="Regular"&&(g.a===n||g.b===n));const opponents={};
for(const g of gs){let a=g.a===n,other=a?g.b:g.a,s=a?g.sa:g.sb,t=a?g.sb:g.sa;let r=opponents[other]??={w:0,l:0,t:0};r[gameResult(g,n)]++}
let opps=Object.entries(opponents).sort((a,b)=>(b[1].w+b[1].l+b[1].t)-(a[1].w+a[1].l+a[1].t));
return '<a class="mini" href="#owners">← All owners</a><div style="margin-top:20px">'+heading(o.membership_status+" owner",n,o.current_team||o.alias||"PHFFL alumni")+'</div>'+
'<div class="grid four">'+stat(o.titles,"Championships","All chapters",true)+stat(record(o),"Regular-season record",coverageYears()+" where available")+stat(o.seasons_with_full_records?pct(o.win_pct):"—","Win percentage")+stat(o.seasons_with_full_records,"Recorded seasons")+'</div>'+
sec("Championship years",D.championships.some(c=>c.champion===n)?'<div class="timeline">'+D.championships.filter(c=>c.champion===n).map(c=>'<div class="year-card"><div class="year">'+c.season+'</div><h3>'+esc(c.team||"Champion")+'</h3><p class="mini">Runner-up: '+(c.runner_up?ol(c.runner_up):"Not recorded")+'</p></div>').join("")+'</div>':'<div class="note">Still chasing the first one.</div>')+
sec("Season log",seasons.length?table([["Year"],["Team"],["W–L",1],["PPG",1],["Finish",1]],seasons.map(s=>['<a href="#season/'+s.season+'">'+s.season+'</a>',esc(s.team_name),record(s),fmt(s.points_per_game,1),esc(s.league_finish||"—")])):'<div class="note">No complete season records in the archive yet.</div>')+
sec("Known head-to-head records",opps.length?table([["Opponent"],["W",1],["L",1],["T",1],["Games",1]],opps.map(([opp,r])=>[ol(opp),r.w,r.l,r.t,r.w+r.l+r.t])):'<div class="note">No game-level records in the covered years.</div>')+'<p class="note">Head-to-head figures are regular-season only, 2010 onward. Equal-score results use the official winner where it can be reconciled; pre-2010 weekly scores are unavailable.</p>'
}
function rivalry(){
let games=D.games.filter(g=>(state.gameYear==="all"||String(g.year)===state.gameYear)&&(state.phase==="all"||g.phase===state.phase)&&(!state.gameA||g.a===state.gameA||g.b===state.gameA)&&(!state.gameB||g.a===state.gameB||g.b===state.gameB)).sort((a,b)=>b.year-a.year||b.week-a.week);
let wins=0,losses=0,ties=0,pa=0,pb=0;
for(let g of games){let x=g.a===state.gameA?g.sa:g.sb,y=g.a===state.gameA?g.sb:g.sa;pa+=x;pb+=y;if(gameResult(g,state.gameA)==="w")wins++;else if(gameResult(g,state.gameA)==="l")losses++;else ties++}
return heading("Settle the argument","Rivalry central.","Find every available matchup between two owners or explore scores across the league. Every scored week since 2010.")+
'<div class="controls">'+select("gameA","Owner one",[["","All owners"],...names()],state.gameA)+select("gameB","Owner two",[["","All opponents"],...names()],state.gameB)+select("gameYear","Season",allYears(matchYears),state.gameYear)+select("phase","Game type",[["Regular","Regular season"],["Postseason","Postseason"],["all","Both"]],state.phase)+'</div>'+
'<div class="grid four">'+stat(games.length,"Matched games",coverageYears(),true)+(state.gameA?stat(wins+"–"+losses+(ties?"–"+ties:""),"Owner one's record",state.gameA)+stat(games.length?fmt(pa/games.length,1):"—","Owner one average")+stat(games.length?fmt(pb/games.length,1):"—","Opponent average"):stat(games.length?fmt(games.reduce((s,g)=>s+margin(g),0)/games.length,1):"—","Average margin"))+'</div>'+
sec("The receipts",gameTable(games,state.gameA))+'<p class="note">Postseason includes championship and consolation brackets; bye weeks and unpaired entries are excluded. Equal-score postseason entries without a verified winner are shown as score ties. Pre-2010 weekly scores are unavailable.</p>'
}
function recordBook(){
const gs=D.games.filter(g=>g.phase==="Regular"&&(state.recordsYear==="all"||String(g.year)===state.recordsYear));
const scores=gs.flatMap(g=>[{n:g.a,opp:g.b,score:g.sa,year:g.year,week:g.week},{n:g.b,opp:g.a,score:g.sb,year:g.year,week:g.week}]);
const high=[...scores].sort((a,b)=>b.score-a.score).slice(0,8),low=[...scores].sort((a,b)=>a.score-b.score).slice(0,8);
const close=[...gs].sort((a,b)=>margin(a)-margin(b)).slice(0,8),blow=[...gs].sort((a,b)=>margin(b)-margin(a)).slice(0,8);
const scoreList=s=>'<div class="river">'+s.map((r,i)=>'<div class="row-record"><div><strong>'+ol(r.n)+'</strong><p class="mini muted">'+r.year+' W'+r.week+' vs. '+esc(r.opp)+'</p></div><div class="small-stat">'+fmt(r.score)+'</div></div>').join("")+'</div>';
const gameList=s=>'<div class="river">'+s.map(r=>'<div class="row-record"><div><strong>'+ol(gameWinner(r)||r.a)+'</strong><p class="mini muted">'+r.year+' W'+r.week+' vs. '+esc(gameWinner(r)===r.b?r.a:r.b)+' · '+fmt(gameWinner(r)===r.b?r.sb:r.sa)+'–'+fmt(gameWinner(r)===r.b?r.sa:r.sb)+(r.winner?' · inferred tiebreak win':!gameWinner(r)?' · tied score':'')+'</p></div><div class="small-stat">'+fmt(margin(r))+'</div></div>').join("")+'</div>';
const weekgroups={};for(const r of scores)(weekgroups[r.year+"-"+r.week]??=[]).push(r);
const luck={};for(const g of gs){for(const [n,s,t] of [[g.a,g.sa,g.sb],[g.b,g.sb,g.sa]]){let w=weekgroups[g.year+"-"+g.week],other=w.filter(x=>x.n!==n);let l=luck[n]??={n,w:0,e:0,g:0};l.g++;l.w+=gameResult(g,n)==="w"?1:gameResult(g,n)==="t"?.5:0;l.e+=other.reduce((a,x)=>a+(s>x.score?1:s===x.score?.5:0),0)/other.length}}
const luckrows=Object.values(luck).sort((a,b)=>(b.w-b.e)-(a.w-a.e));
const winleaders=[...D.owners].filter(o=>o.seasons_with_full_records).sort((a,b)=>b.wins-a.wins);
return heading("Hall of fame & shame","The record book.","Some records belong on the trophy case. Others deserve to be printed on toilet paper.")+
sec("All-time regular-season wins",'<div class="grid">'+winleaders.slice(0,3).map(o=>'<a class="card owner-card" href="'+ownerHref(o.owner_name)+'"><div class="stat">'+o.wins+'</div><h3>'+esc(o.owner_name)+'</h3><p class="mini muted">'+record(o)+' · '+pct(o.win_pct)+'</p></a>').join("")+'</div>')+
'<div class="controls">'+select("recordsYear","Weekly records season",allYears(matchYears),state.recordsYear)+'</div><p class="mini muted">Weekly categories cover actual regular-season games from 2010 onward. Raw point totals are not adjusted for historical scoring rules.</p>'+
sec("Greatest and worst single games",'<div class="grid two"><div class="card"><h3>Absolute heaters</h3>'+scoreList(high)+'</div><div class="card"><h3>Certified stinkers</h3>'+scoreList(low)+'</div></div>')+
sec("Heartbreak and humiliation",'<div class="grid two"><div class="card"><h3>Closest finishes</h3>'+gameList(close)+'</div><div class="card"><h3>Biggest beatdowns</h3>'+gameList(blow)+'</div></div>')+
sec("The schedule luck index",table([["Owner"],["Games",1],["Actual wins*",1],["Expected wins",1],["Luck",1]],luckrows.map(r=>[ol(r.n),r.g,fmt(r.w,1),fmt(r.e,1),'<strong class="'+(r.w-r.e>=0?"win":"loss")+'">'+(r.w-r.e>0?"+":"")+fmt(r.w-r.e,1)+'</strong>'])))+'<p class="note">Expected wins = the fraction of all other teams outscored in each week, summed across weeks. Actual minus expected measures matchup luck, not management skill. *True ties are half-wins; equal-score games with a confirmed standings outcome count as wins or losses.</p>'
}
function podcast(){
let ep=D.podcast.episodes,latest=ep[0],years=[...new Set(ep.map(e=>e.date.slice(0,4)))],q=state.podQuery.toLowerCase().trim(),filtered=ep.filter(e=>(state.podYear==="all"||e.date.startsWith(state.podYear))&&[e.title,e.description].join(" ").toLowerCase().includes(q));
return heading("Official league podcast","Race to Three","The league’s entire published feed, from the earliest episodes to the latest playoff commentary.")+
'<div class="feature"><img src="assets/podcast.jpg" alt="Official Race to Three podcast artwork"><div><span class="badge">Latest episode</span><h2 style="margin-top:9px">'+esc(latest.title)+'</h2><p>'+date(latest.date)+' · '+esc(duration(latest.duration))+'</p><p>'+esc(latest.description.slice(0,250))+(latest.description.length>250?'…':'')+'</p><div class="buttons">'+btn("Listen on Spotify",latest.url)+btn("Follow the show",D.podcast.url)+'</div></div></div>'+
'<div class="controls">'+select("podYear","Season / year",[["all","All years"],...years.map(y=>[y,y])],state.podYear)+search("podQuery","Search episodes",state.podQuery,"Episode title, guest, topic…")+'</div><p class="mini muted">Showing '+Math.min(state.podLimit,filtered.length)+' of '+filtered.length+' episodes · '+ep.length+' total in the published feed</p>'+
'<div id="episodeResults">'+filtered.slice(0,state.podLimit).map(e=>'<article class="episode"><div><div class="date">'+date(e.date)+(e.duration?' · '+esc(duration(e.duration)):'')+'</div><h3>'+esc(e.title)+'</h3><p>'+esc(e.description.slice(0,280))+(e.description.length>280?'…':'')+'</p></div>'+btn("Listen ↗",e.url,"outline")+'</article>').join("")+'</div>'+
(filtered.length>state.podLimit?'<div class="buttons"><button class="btn" id="moreEpisodes">Show more episodes</button></div>':'')+(filtered.length?'':'<div class="empty">No episodes match that search.</div>')+'<p class="note">Links come from the show’s published RSS feed and redirect to Spotify. Latest feed refresh: '+esc(updatedTime(D.sync?.podcastUpdatedAt))+'.</p>'
}
function press(){return heading("League newspaper","The PHFFL Press","Matchup recaps, playoff pressure and the kind of journalism that gets an owner summoned to the commissioners’ office.")+'<div class="grid two"><article class="card press-card"><img class="press-image" src="assets/wildcard.jpg" alt="Wildcard weekend PHFFL sports collage"><div><div class="eyebrow">2026 · Week 15 · Holiday edition</div><h2>Wildcard weekend</h2><p class="muted">Four matchups, heartbreak, the semifinal outlook, the GridIron Go-Rillas’ unpaid dues, and TNT BBQ’s Christmas prime rib.</p><div class="buttons">'+btn("Read the paper","issues/week-15.html","red")+btn("PDF edition","issues/week-15.pdf","outline")+'</div></div></article><article class="card press-card"><img class="press-image" src="assets/toilet.jpg" alt="Toilet Bowl editorial collage"><div><div class="eyebrow">Toilet Bowl</div><h2>The other race</h2><p class="muted">A first overall rookie pick is on the line. Follow the consolation semifinal matchups and the owners who are still fighting for it.</p><div class="buttons">'+btn("Current matchups","#home","outline")+'</div></div></article></div><div class="note">The Press archive begins with Week 15. Earlier Fastest Three Minutes recaps can be added as future issues.</div>'}
function sources(){return heading("Data dictionary","The fine print","Real league records, actual publisher links, and a clear distinction between verified history and missing data.")+'<div class="grid two"><div class="card"><h3>Championships & standings</h3><p>2005–2009 titles provided by the commissioner. ESPN final standings 2010–2022; Sleeper 2023 onward, updated from the verified linked league.</p><div class="buttons">'+btn("ESPN standings","https://fantasy.espn.com/football/league/standings?seasonId=2022&leagueId=284043","outline")+btn("Sleeper league","https://sleeper.com/leagues/1354191741766348800","outline")+'</div></div><div class="card"><h3>Race to Three</h3><p>All archived episodes are from the published podcast feed, not an invented episode list. Audio remains on Spotify.</p><div class="buttons">'+btn("Spotify show",D.podcast.url,"outline")+btn("Publisher RSS","https://anchor.fm/s/3433ef94/podcast/rss","outline")+'</div></div></div>'+
sec("Game-level coverage",table([["Season"],["Regular",1],["Postseason",1],["W–L reconciliation"]],D.coverage.map(c=>[c.year,c.regular,c.postseason,c.reconciled?'<strong class="win">Matches standings</strong>':'Check source'])))+
sec("Methodology",'<div class="card">'+Object.entries(D.notes).map(([k,v])=>'<h3 style="margin-top:14px">'+esc(k)+'</h3><p>'+esc(v)+'</p>').join("")+'<p>Game-level statistics use only paired scores. Weekly and career points are not normalized across scoring eras. The archive refresh reads Sleeper and the published RSS feed daily when the scheduled task succeeds; only last-scored weeks appear in all-time results. Newspaper issues are published only when the commissioner requests a new edition.</p></div>')
}
function transactions(){
 const all=D.sync?.transactions||[], years=[...new Set(all.map(t=>String(t.year)))],q=state.txQuery.toLowerCase().trim(),filter=all.filter(t=>(state.txYear==="all"||String(t.year)===state.txYear)&&(state.txType==="all"||t.type===state.txType)&&JSON.stringify(t).toLowerCase().includes(q)),label=t=>({trade:"Trade",waiver:"Waiver",free_agent:"Free agent"}[t.type]||t.type),move=(items,kind)=>items.map(x=>'<li><strong>'+esc(x.player)+'</strong> '+kind+' '+ol(x.owner)+'</li>').join(""),picks=t=>t.picks.map(x=>'<li>'+esc(x.season)+" round "+esc(x.round)+" pick ("+esc(x.originalOwner)+") from "+esc(x.from)+" to "+esc(x.to)+'</li>').join("");
 return heading("The transaction wire","League moves","Every completed move recovered from the linked Sleeper season. Filter for trades, waivers or free agent pickups.")+
 '<div class="controls">'+select("txType","Type",[["all","All moves"],["trade","Trades"],["waiver","Waivers"],["free_agent","Free agents"]],state.txType)+select("txYear","Season",[["all","All covered years"],...years.map(y=>[y,y])],state.txYear)+search("txQuery","Find a player or owner",state.txQuery,"Search moves…")+'</div><p class="mini muted">'+filter.length+' completed moves · '+esc(updatedTime(D.sync?.leagueUpdatedAt))+'</p>'+
 (filter.length?'<div class="transaction-list">'+filter.slice(0,state.txLimit).map(t=>'<article class="card transaction"><div><span class="eyebrow">'+esc(label(t))+'</span><h3>'+esc(t.owners.join(" · ")||"League transaction")+'</h3><small class="muted">'+esc(t.year+" W"+t.week+" · "+updatedTime(t.date))+'</small><ul>'+move(t.adds,"to")+move(t.drops,"dropped by")+picks(t)+'</ul></div></article>').join("")+'</div>':'<p class="note">No matching transactions in the refreshed archive.</p>')+
 (filter.length>state.txLimit?'<div class="buttons"><button class="btn" id="moreTx">Show more moves</button></div>':'')+'<p class="note">Transactions are shown separately from official completed game results. New player names not in the player directory are labeled with their Sleeper ID.</p>';
}
const pages={home,seasons,champions,owners,rivalries:rivalry,records:recordBook,podcast,press,sources,transactions};
function render(){
let path=location.hash.slice(1)||"home";let [p,...rest]=path.split("/");if(p==="season"){state.year=rest[0];p="seasons"}if(p==="rivalries"&&rest.length===2){state.gameA=decodeURIComponent(rest[0]);state.gameB=decodeURIComponent(rest[1]);state.gameYear="all";state.phase="Regular";history.replaceState(null,"","#rivalries")}route=p;
document.querySelectorAll(".nav a").forEach(a=>a.classList.toggle("active",a.hash==="#"+(p==="owner"?"owners":p)));
main.innerHTML=p==="owner"?ownerPage(decodeURIComponent(rest.join("/"))):(pages[p]||home)();
document.title="PHFFL | "+({home:"The Race to Three",seasons:"Season archive",champions:"Champions",owners:"Owners",owner:"Owner profile",rivalries:"Rivalry central",records:"Record book",podcast:"Race to Three podcast",press:"The PHFFL Press",sources:"Data sources",transactions:"Transactions"}[p]||"The Race to Three");
}
main.addEventListener("change",e=>{let key=e.target.dataset.state;if(key){state[key]=e.target.value;if(key==="podYear")state.podLimit=24;if(key.startsWith("tx"))state.txLimit=50;if(key==="year"&&location.hash.startsWith("#season/"))history.replaceState(null,"","#seasons");render()}});
main.addEventListener("input",e=>{if(e.target.tagName==="INPUT"&&e.target.dataset.state){let key=e.target.dataset.state,caret=e.target.selectionStart;state[key]=e.target.value;if(key==="podQuery")state.podLimit=24;if(key==="txQuery")state.txLimit=50;render();let i=document.getElementById(key);i.focus();try{i.setSelectionRange(caret,caret)}catch{}}});
main.addEventListener("click",e=>{if(e.target.id==="moreTx"){state.txLimit+=50;let y=scrollY;render();scrollTo(0,y)}if(e.target.id==="moreEpisodes"){state.podLimit+=24;let y=scrollY;render();scrollTo(0,y)}});
window.addEventListener("hashchange",()=>{render();scrollTo(0,0)});
fetch("data.json",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("Data unavailable");return r.json()}).then(data=>{D=data;state.year=String(latestYear());seasonYears=[...new Set(D.seasons.map(s=>Number(s.season)))].sort((a,b)=>b-a);matchYears=seasonYears.filter(y=>D.coverage.some(c=>c.year===y));document.getElementById("edition-date").textContent=String(latestYear())+" · "+(D.sync?.seasonStatus==="Complete"?"SEASON COMPLETE":latestWeek()?"WEEK "+latestWeek():"PRESEASON");document.getElementById("sync-footer").textContent="Verified league update · "+(D.sync?.leagueUpdatedAt?updatedTime(D.sync.leagueUpdatedAt):"Dec 22, 2026 archive");render()}).catch(e=>{main.innerHTML='<div class="note">The archive could not load. Refresh to try again.</div>';console.error(e)});
