"use strict";
let D, route="home", state={year:"2026",ownerFilter:"current",ownerQuery:"",gameA:"Taylor Conlon",gameB:"Tom Beenken",gameYear:"all",phase:"Regular",podYear:"all",podQuery:"",podLimit:24,recordsYear:"all",recordOwnerMode:"career",recordOwnerMetric:"wins",recordOwnerScope:"all",recordOwnerYear:"all",recordOwnerLimit:15,recordPlayerMode:"game",recordPlayerPosition:"all",recordPlayerYear:"all",recordPlayerLimit:25,txType:"trade",txYear:"all",txOwner:"all",txQuery:"",txLimit:20,divisionYear:"all",divisionPhase:"all",divisionScope:"historical"};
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
// The chapter registry is derived from each confirmed league championship.
// Lifetime titles never carry forward into the next three-title race.
function raceChapters(year=latestYear()){
 const chapters=[];let c={chapter:1,start:2005,counts:{},winner:null,ended:null,titles:[]},expected=2005;
 const titles=[...D.championships].filter(t=>t.season<=year).sort((a,b)=>a.season-b.season);
 for(const title of titles){
  if(title.season<expected)continue;
  if(title.season!==expected)break; // never guess a missing championship
  if(c.winner){chapters.push(c);c={chapter:c.chapter+1,start:c.ended+1,counts:{},winner:null,ended:null,titles:[]}}
  c.titles.push(title);c.counts[title.champion]=(c.counts[title.champion]||0)+1;expected++;
  if(c.counts[title.champion]===3){c.winner=title.champion;c.ended=title.season}
 }
 chapters.push(c);
 if(c.winner&&c.ended<year)chapters.push({chapter:c.chapter+1,start:c.ended+1,counts:{},winner:null,ended:null,titles:[]});
 return chapters;
}
function chapterRace(year){return raceChapters(year).at(-1)}
const chapterHref=n=>"#dynasty/"+n;
const chapterRoman=n=>["","I","II","III","IV","V","VI","VII","VIII","IX","X"][n]||String(n);
const chapterName=c=>c.chapter===1&&c.winner==="Taylor Malcom"?"Malcom":c.winner||"The next powerhouse";
const winningTitles=c=>c.titles.filter(t=>t.champion===c.winner);
const ownerChapterLink=c=>btn("Explore Chapter "+chapterRoman(c.chapter),chapterHref(c.chapter),"outline");
function chapterStats(c){
 const name=c.winner,ss=D.seasons.filter(s=>s.owner===name&&Number(s.season)>=c.start&&Number(s.season)<=c.ended).sort((a,b)=>Number(a.season)-Number(b.season));
 const gs=D.games.filter(g=>g.year>=c.start&&g.year<=c.ended&&(g.a===name||g.b===name));
 const score=g=>g.a===name?g.sa:g.sb,oppScore=g=>g.a===name?g.sb:g.sa,opp=g=>g.a===name?g.b:g.a;
 const games=gs.map(g=>({...g,myScore:score(g),oppScore:oppScore(g),opponent:opp(g),result:gameResult(g,name),diff:score(g)-oppScore(g)}));
 const wins=games.filter(g=>g.result==="w"),losses=games.filter(g=>g.result==="l");
 const desc=(list,key)=>[...list].sort((a,b)=>b[key]-a[key]||a.year-b.year||a.week-b.week)[0];
 const reg=ss.reduce((a,s)=>({w:a.w+Number(s.wins||0),l:a.l+Number(s.losses||0),t:a.t+Number(s.ties||0)}),{w:0,l:0,t:0});
 return {ss,gs,games,reg,finals:c.titles.filter(t=>t.champion===name||t.runner_up===name).length,highest:desc(games,"myScore"),blowout:desc(wins,"diff"),close:[...wins].sort((a,b)=>Math.abs(a.diff)-Math.abs(b.diff))[0],heartbreak:desc(losses,"myScore"),bestSeason:[...ss].sort((a,b)=>Number(b.wins)/(Number(b.wins)+Number(b.losses)+Number(b.ties)) - Number(a.wins)/(Number(a.wins)+Number(a.losses)+Number(a.ties))||Number(b.points_per_game)-Number(a.points_per_game))[0]};
}
function chapterPlayers(c){
 return (P?.players||[]).map(p=>{
  const seasons=Object.values(p.seasons).filter(y=>y.year>=c.start&&y.year<=c.ended),owners=seasons.map(y=>y.owners[c.winner]).filter(Boolean);
  const starts=owners.reduce((n,o)=>n+o.starts,0),points=owners.reduce((n,o)=>n+o.points,0),titles=p.titles.filter(t=>t.owner===c.winner&&t.year>=c.start&&t.year<=c.ended);
  const best=owners.map(o=>o.best).filter(Boolean).sort((a,b)=>b.points-a.points)[0];
  return {p,starts,points,titles,best};
 }).filter(x=>x.starts||x.titles.length).sort((a,b)=>b.points-a.points||b.starts-a.starts||a.p.name.localeCompare(b.p.name));
}
function chapterFinal(c,t){
 const lineup=P?.championshipLineups?.find(x=>x.year===t.season&&x.owner===c.winner&&x.opponent===t.runner_up);
 const all=D.games.filter(g=>g.year===t.season&&g.phase==="Postseason"&&gameWinner(g)===c.winner&&((g.a===c.winner&&g.b===t.runner_up)||(g.b===c.winner&&g.a===t.runner_up))).sort((a,b)=>b.week-a.week);
 const g=lineup?all.find(g=>g.week===lineup.week):all[0];
 return {lineup,g,score:g?(g.a===c.winner?g.sa:g.sb):null,oppScore:g?(g.a===c.winner?g.sb:g.sa):null};
}
function maroonClubHome(){
 const ch=raceChapters().filter(c=>c.winner);
 return '<div class="maroon-home"><div><div class="eyebrow">THE MAROON JACKET CLUB</div><h3>'+ch.length+' chapter champions. One ultimate achievement.</h3><p>'+ch.map(c=>esc(chapterName(c))).join(' &amp; ')+' have won the Race to Three. Explore the teams, the titles and the moments that built their empires.</p></div>'+btn("Enter the Maroon Jacket Club","#dynasties","maroon-btn")+'</div>';
}
function dynastyPage(){
 const chapters=raceChapters(),closed=chapters.filter(c=>c.winner),n=closed.length;
 const cards=closed.map(c=>{
  const stats=chapterStats(c),titles=winningTitles(c);
  return '<a class="dynasty-card" href="'+chapterHref(c.chapter)+'"><div class="dynasty-card-top"><span>CHAPTER '+chapterRoman(c.chapter)+'</span><span>'+c.start+'–'+c.ended+'</span></div><div class="dynasty-roman" aria-hidden="true">'+chapterRoman(c.chapter)+'</div><div class="dynasty-card-body"><div class="eyebrow">EMPIRE BUILDER</div><h2>'+esc(chapterName(c))+'</h2><p>'+esc(titles.at(-1).team||c.winner)+'</p><div class="dynasty-rings" aria-label="Three chapter championship years">'+titles.map(t=>'<span>'+t.season+'</span>').join("")+'</div><div class="dynasty-card-stat"><span><strong>'+stats.reg.w+'–'+stats.reg.l+(stats.reg.t?'–'+stats.reg.t:'')+'</strong><small>Archived regular season</small></span><span><strong>'+stats.finals+'</strong><small>Recorded finals</small></span></div><div class="dynasty-card-link">Explore the dynasty <span aria-hidden="true">→</span></div></div></a>';
 }).join("");
 const timeline=chapters.map(c=>'<div class="chapter-timeline-row"><div class="chapter-timeline-num">'+chapterRoman(c.chapter)+'</div><div><strong>'+c.start+'–'+(c.ended||'Present')+'</strong><p>'+(c.winner?'<a href="'+chapterHref(c.chapter)+'">'+esc(chapterName(c))+' · three titles</a>':'Race in progress')+'</p></div><div class="chapter-timeline-titles">'+(c.winner?winningTitles(c).map(t=>t.season).join(" · "):Object.entries(c.counts).sort((a,b)=>b[1]-a[1]).map(([owner,num])=>ol(owner)+" ("+num+")").join(" · ")||"The next empire awaits")+'</div></div>').join("");
 const rivalry=closed.length>=2?(()=>{let a=closed[0].winner,b=closed[1].winner,games=D.games.filter(g=>g.phase==="Regular"&&(g.a===a&&g.b===b||g.a===b&&g.b===a)).filter(g=>g.year<=closed[1].ended),w=games.filter(g=>gameResult(g,a)==="w").length,l=games.filter(g=>gameResult(g,a)==="l").length,t=games.length-w-l;return sec("Two empires. One rivalry.",'<div class="chapter-rivalry"><article><p class="eyebrow">REGULAR SEASON THROUGH CHAPTER II</p><div class="chapter-rivalry-score"><span>'+esc(chapterName(closed[0]))+'<strong>'+w+'</strong></span><div>–</div><span>'+esc(chapterName(closed[1]))+'<strong>'+l+'</strong></span></div>'+(t?'<p class="mini">'+t+' ties</p>':'')+'<p>Ben defeated Malcom for his 2013 title. Three years later, Malcom defeated Ben to end Chapter I.</p>'+btn("See all head-to-head games","#rivalries/"+encodeURIComponent(a)+"/"+encodeURIComponent(b),"outline")+'</article></div>')})():"";
 return '<section class="dynasty-hero"><div><div class="eyebrow">PHFFL · THE RACE TO THREE</div><h1>The Maroon<br>Jacket Club.</h1><p class="dynasty-subtitle">The highest honor in the Power House Fantasy Football League.</p><p>Winning a championship is hard. Winning three before anyone else does is how you build an empire. These are the owners who ended a chapter and forced the whole league to start over.</p><div class="dynasty-hero-count"><strong>'+n+'</strong> chapter winners <span>·</span> <strong>'+closed.reduce((s,c)=>s+winningTitles(c).length,0)+'</strong> chapter-winning titles</div></div><div class="dynasty-hero-trophy"><img src="assets/phffl-trophy.jpg" alt="The PHFFL championship trophy"><span>THE PRIZE</span></div></section>'+
 '<div class="dynasty-gallery">'+cards+'</div>'+
 sec("The spoils of an empire",'<div class="dynasty-awards"><article class="card"><img class="maroon-patch" src="assets/phffl-logo.jpg" alt="PHFFL shield logo"><h3>The Maroon Jacket</h3><p>A maroon jacket bearing the PHFFL patch. The league’s own take on the gold jacket — reserved for owners who finish the Race to Three.</p></article><article class="card"><div class="award-mark" aria-hidden="true">III</div><h3>The Championship Ring</h3><p>Three titles, immortalized in hardware. A chapter winner has earned the right to wear the ring.</p></article><article class="card"><div class="award-mark pot-mark" aria-hidden="true">$</div><h3>The Empire Pot</h3><p>A growing bonus for the next owner to reach three titles. Under the approved 2026 rules, $25 per owner funds the pot each season, adding $300 in a 12-owner league. Malcom won Chapter I before the Empire Pot tradition existed; the payout is not retroactive. <a href="#constitution">See the league economics.</a></p></article></div>')+
 sec("The chapters of the PHFFL",'<div class="chapter-timeline">'+timeline+'</div><p class="note">A chapter ends when an owner wins their third title within that chapter. The following season is a fresh race. Lifetime titles remain in the almanac.</p>','<a href="#champions">Every league champion</a>')+rivalry+
 '<p class="mini muted">Championship history begins in 2005. Detailed game and player evidence begins in 2010; no pre-ESPN wins or player totals are invented.</p>';
}
function chapterMoment(label,g){
 if(!g)return "";
 return '<article class="card chapter-moment"><div class="eyebrow">'+esc(label)+'</div><strong class="chapter-moment-score">'+fmt(g.myScore)+' <small>– '+fmt(g.oppScore)+'</small></strong><p>'+ (g.result==="w"?"Defeated ":g.result==="l"?"Lost to ":"Tied ")+ol(g.opponent)+'</p><p class="mini muted"><a href="#season/'+g.year+'">'+g.year+' · Week '+g.week+'</a> · '+esc(g.phase)+'</p></article>';
}
function chapterTitleCard(c,t,i){
 const {g,lineup,score,oppScore}=chapterFinal(c,t),leader=lineup?.starts[0];
 return '<article class="chapter-title-card"><div class="chapter-title-head"><div><span class="eyebrow">TITLE '+(i+1)+(i===2?' · CHAPTER CLINCHER':'')+'</span><h3>'+t.season+'</h3></div><span class="chapter-title-token" aria-label="Title '+(i+1)+'">'+(i+1)+'</span></div><p class="chapter-team">'+esc(t.team||"Champion")+'</p>'+
 (g?'<div class="chapter-final-score">'+fmt(score)+' <small>– '+fmt(oppScore)+'</small></div>':'<p class="mini muted">Final score unavailable</p>')+'<p>Defeated '+(t.runner_up?ol(t.runner_up):"unrecorded runner-up")+'</p>'+
 (leader?'<p class="chapter-title-mvp"><span>Top recorded starter</span><a href="#player/'+encodeURIComponent(leader.id)+'">'+esc(leader.name)+'</a> <strong>'+fmt(leader.points,1)+'</strong></p><details><summary>View '+(lineup.full?"winning lineup":"recovered lineup")+'</summary><div class="chapter-lineup">'+lineup.starts.map(p=>'<div><a href="#player/'+encodeURIComponent(p.id)+'">'+esc(p.name)+'</a><span>'+fmt(p.points,1)+'</span></div>').join("")+'</div>'+(!lineup.full?'<p class="mini muted">Partial lineup; missing starter points are not imputed.</p>':'')+'</details>':'<p class="mini muted">Title-game lineup not yet available.</p>')+'</article>';
}
function dynastyDetail(num){
 const c=raceChapters().find(c=>c.chapter===Number(num)&&c.winner);
 if(!c)return heading("Race to Three","Chapter not complete","Only completed empires receive a maroon jacket.")+btn("Back to the club","#dynasties");
 const titles=winningTitles(c),stats=chapterStats(c),players=chapterPlayers(c),n=c.winner,record=[stats.reg.w,stats.reg.l,...(stats.reg.t?[stats.reg.t]:[])].join("–"),total=stats.reg.w+stats.reg.l+stats.reg.t,careerTitles=D.championships.filter(t=>t.champion===n).length;
 const profileStory=c.chapter===1&&n==="Taylor Malcom"?"The original powerhouse. In Rodgers We Trust won in 2012, lost the following final to Ben, then went back-to-back in 2015 and 2016. The third title came against none other than the man who would win Chapter II.":c.chapter===2&&n==="Ben Nielsen"?"Ben’s 2013 championship was part of Chapter I. After losing the 2016 clincher, he started from zero in Chapter II. Three titles across 2019, 2022 and 2025 — with runner-up finishes in 2018, 2020 and 2021 along the way — finally earned his maroon jacket.":"Three titles in one chapter. "+chapterName(c)+" ended the race and reset the league.";
 const bests=players.filter(p=>p.best).sort((a,b)=>b.best.points-a.best.points).slice(0,5),repeat=players.filter(p=>p.titles.length>1).sort((a,b)=>b.titles.length-a.titles.length||b.points-a.points),top=players.filter(p=>p.starts>0).slice(0,12);
 const playerRows=top.map(({p,points,starts,titles})=>[playerLink(p)+'<small>'+esc(p.position)+'</small>',fmt(points,1),starts,fmt(points/starts,1),titles.length?'<strong class="gold">'+titles.length+'</strong>':"0"]);
 const core=repeat.length?'<div class="chapter-repeat">'+repeat.map(x=>'<div><span class="chapter-ring-count">'+x.titles.length+'×</span><div>'+playerLink(x.p)+'<small>'+x.titles.map(t=>t.year).join(" · ")+'</small></div></div>').join("")+'</div>':'<p class="note">No repeat championship roster players found in recovered records.</p>';
 const bestSeason=stats.bestSeason;
 return '<p>'+btn("← Maroon Jacket Club","#dynasties","outline")+'</p><section class="dynasty-owner-hero"><div><div class="eyebrow">CHAPTER '+chapterRoman(c.chapter)+' WINNER · '+c.start+'–'+c.ended+'</div><h1>'+esc(chapterName(c))+'</h1><p class="dynasty-subtitle">'+esc(titles.at(-1).team||n)+'</p><p>'+esc(profileStory)+'</p><div class="dynasty-rings">'+titles.map(t=>'<span>'+t.season+'</span>').join("")+'</div></div><div class="dynasty-owner-seal"><img src="assets/phffl-logo.jpg" alt="PHFFL logo"><strong>'+chapterRoman(c.chapter)+'</strong><small>CHAPTER WINNER</small></div></section>'+
 '<div class="chapter-stats">'+stat(record,"Chapter regular-season record",stats.ss.length+" archived seasons")+stat(total?pct((stats.reg.w+stats.reg.t/2)/total*100):"—","Chapter win percentage")+stat(stats.finals,"Championship appearances","Within this chapter")+stat(careerTitles,"Lifetime titles","All chapters")+'</div>'+
 sec("The three championships",'<div class="chapter-title-grid">'+titles.map((t,i)=>chapterTitleCard(c,t,i)).join("")+'</div>')+
 sec("The players who built the empire",P?'<div class="chapter-player-feature">'+(top[0]?'<div><div class="eyebrow">CHAPTER SCORING LEADER</div><h3>'+playerLink(top[0].p)+'</h3><p><strong>'+fmt(top[0].points,1)+'</strong> verified points in '+top[0].starts+' starts for '+esc(chapterName(c))+'.</p></div>':'<div><p>No recovered player starts.</p></div>')+'</div>'+(top.length?table([["Player"],["Points",1],["Starts",1],["PPG",1],["Title rosters",1]],playerRows):"")+'<p class="mini muted">Only documented starts for this owner within this chapter; includes postseason. Title rosters include end-of-season roster members, not just title-game starters.</p><h3 class="chapter-core-heading">The repeat ring winners</h3>'+core:'<p class="note">Loading the verified player archive…</p>')+
 (bests.length?sec("Individual explosions",table([["Player"],["Points",1],["Week"],["Opponent"]],bests.map(({p,best})=>[playerLink(p),'<strong>'+fmt(best.points)+'</strong>', '<a href="#season/'+best.year+'">'+best.year+' W'+best.week+'</a>',ol(best.opponent)]))+'<p class="mini muted">Each player’s highest recovered single-game outing for this owner during the chapter.</p>'):"")+
 sec("The moments",'<div class="chapter-moment-grid">'+chapterMoment("Highest-scoring game",stats.highest)+chapterMoment("Largest victory",stats.blowout)+chapterMoment("Closest victory",stats.close)+chapterMoment("Highest score in a loss",stats.heartbreak)+'</div><p class="mini muted">All archived regular-season and postseason games, including consolation. Scores are as recorded under that season’s scoring rules.</p>')+
 sec("The complete run",(bestSeason?'<p class="note"><strong>Best regular-season win rate:</strong> '+bestSeason.season+' · '+recordForSeason(bestSeason)+' · '+fmt(bestSeason.points_per_game,1)+' PPG.</p>':'')+table([["Season"],["Team"],["W–L",1],["PPG",1],["Finish",1]],stats.ss.map(s=>['<a href="#season/'+s.season+'">'+s.season+'</a>',esc(s.team_name),recordForSeason(s),fmt(s.points_per_game,1),titles.some(t=>t.season===Number(s.season))?'<strong class="gold">CHAMPION</strong>':esc(s.league_finish||"—")]))+'<p class="note">Detailed game and player records begin in 2010; any earlier season results are not included in record or player totals.</p>', '<a href="'+ownerHref(n)+'">Full owner profile</a>')+
 '<div class="buttons">'+btn("Full owner profile",ownerHref(n),"outline")+btn("All chapter winners","#dynasties","maroon-btn")+'</div>';
}
const recordForSeason=s=>[s.wins,s.losses,...(Number(s.ties)>0?[s.ties]:[])].join("–");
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
// The 2026 current roster alignment was confirmed by the commissioner and Sleeper's
// roster division fields. Older years are grouped by today's owners, not guessed past divisions.
const confirmed2026Division={"Taylor Conlon":2,"Taylor Malcom":2,"Nathan Pierce":2,"Chad Thompson":2,"Alex Vitzthum":2,"Luke Wilhite":2,"Tom Beenken":1,"Ben Nielsen":1,"Nic Lauterbach":1,"Daniel Laughridge":1,"Jake Meyer":1,"Quin Pelz":1};
// ESPN regular-season standings (2010 and 2013) establish the former owners’ divisions.
 // Commissioner confirmed the league has never realigned. Harv also appears in archived Sleeper rosters.
const confirmedHistoricalDivision={...confirmed2026Division,"Sam Harvey":2,"Joe Stat":2,"Nick Madsen":2,"Matt Berte":1,"Isaac Short":1,"Levi Miller":1,"Nick Nielsen":1,"Jon Stover":1,"John Stoebe":1};
const divisionInfo={2:{name:"Pigskin Power",short:"Pigs",abbr:"PP",cls:"pigs"},1:{name:"GridIron Go-Rillas",short:"Go-Rillas",abbr:"GG",cls:"gorillas"}};
function divisionAlignment(scope="historical"){const source={...confirmedHistoricalDivision,...D.sync?.historicalDivisionAlignment,...D.sync?.divisionAlignment};const members=scope==="current"?D.owners.filter(o=>o.membership_status==="Current"):D.owners;return Object.fromEntries(members.filter(o=>[1,2].includes(Number(source[o.owner_name]))).map(o=>[o.owner_name,Number(source[o.owner_name])]));}
function divisionStats(games,alignment){const wins={1:0,2:0},points={1:0,2:0};let tiesCount=0;const rows=[],owners={};for(const [n,division] of Object.entries(alignment))owners[n]={owner:n,division,w:0,l:0,t:0,pf:0,pa:0};for(const g of games){const a=alignment[g.a],b=alignment[g.b];if(!a||!b||a===b)continue;const winner=gameWinner(g);points[a]+=g.sa;points[b]+=g.sb;if(winner)wins[alignment[winner]]++;else tiesCount++;for(const [n,pf,pa] of [[g.a,g.sa,g.sb],[g.b,g.sb,g.sa]]){const o=owners[n];o.pf+=pf;o.pa+=pa;o[winner===null?"t":winner===n?"w":"l"]++;}rows.push(g)}return {wins,points,ties:tiesCount,rows,owners};}
function divisionLogo(id){const info=divisionInfo[id];return '<span class="division-mark '+info.cls+'" aria-hidden="true"><img src="assets/'+(id===2?'pigskin-power.jpg':'gridiron-go-rillas.jpg')+'" alt=""></span>';}
function divisionScoreboard(stats,detail){const {wins,ties,rows}=stats,n=rows.length;return '<div class="division-score"><div class="division-side pigs">'+divisionLogo(2)+'<div><h3>Pigskin Power</h3><span class="division-number">'+wins[2]+'</span><span class="division-stat-label">Wins</span></div></div><div class="division-middle"><span>VS</span><strong>'+n+'</strong><small>Matchups'+(ties?' · '+ties+' '+(ties===1?'tie':'ties'):'')+'</small></div><div class="division-side gorillas">'+divisionLogo(1)+'<div><h3>GridIron Go-Rillas</h3><span class="division-number">'+wins[1]+'</span><span class="division-stat-label">Wins</span></div></div></div>'+(n?'<div class="division-winbar" aria-label="Share of cross-division wins"><span class="pigs" style="width:'+((wins[2]+ties/2)/n*100).toFixed(2)+'%"></span><span class="gorillas" style="width:'+((wins[1]+ties/2)/n*100).toFixed(2)+'%"></span></div>':'')+'<p class="division-detail mini muted">'+esc(detail)+'</p>';}
function divisionHome(){const alignment=divisionAlignment(),stats=divisionStats(D.games,alignment);if(!stats.rows.length)return "";return sec("The division rivalry",divisionScoreboard(stats,"All archived cross-division meetings since 2010 · regular season + postseason")+'<div class="buttons">'+btn("Explore the division rivalry","#divisions","red")+'</div>','<a href="#divisions">Division records</a>');}
function divisions(){const alignment=divisionAlignment(state.divisionScope),total=divisionStats(D.games,alignment),years=[...new Set(total.rows.map(g=>g.year))].sort((a,b)=>b-a),filtered=total.rows.filter(g=>(state.divisionYear==="all"||Number(state.divisionYear)===g.year)&&(state.divisionPhase==="all"||state.divisionPhase===g.phase)),stats=divisionStats(filtered,alignment);const recap=state.divisionYear==="all"?"All archived meetings":state.divisionYear+" season";const phase=state.divisionPhase==="all"?"regular season + postseason":state.divisionPhase.toLowerCase();
if(!Object.keys(alignment).length)return heading("The division rivalry","Pigskin Power vs. GridIron Go-Rillas","Current division assignments are not yet verified for this season.");
const standings=id=>Object.values(stats.owners).filter(o=>o.division===id).sort((a,b)=>b.w-a.w||a.l-b.l||a.owner.localeCompare(b.owner)).map(o=>[ol(o.owner)+'<small>'+esc(current(o.owner)?.membership_status==="Former"?"Former owner":shortTeam(o.owner))+'</small>',o.w+'–'+o.l+(o.t?'–'+o.t:''),o.w+o.l+o.t?pct((o.w+.5*o.t)/(o.w+o.l+o.t)*100):"—",fmt(o.pf,1)]);
const seasonRows=years.map(y=>{const t=divisionStats(total.rows.filter(g=>g.year===y&&(state.divisionPhase==="all"||state.divisionPhase===g.phase)),alignment);return [y,t.wins[2],t.wins[1],t.ties,t.wins[2]>t.wins[1]?'<strong class="pigs-text">Pigskin Power</strong>':t.wins[1]>t.wins[2]?'<strong class="gorillas-text">Go-Rillas</strong>':"Even"]});
const blow=[...stats.rows].sort((a,b)=>margin(b)-margin(a))[0],close=[...stats.rows].filter(g=>margin(g)>0).sort((a,b)=>margin(a)-margin(b))[0];
const moment=(title,g)=>g?'<article class="card"><div class="eyebrow">'+title+'</div><div class="stat">'+fmt(margin(g))+'</div><div class="label">Point margin</div><p>'+ol(gameWinner(g)||g.a)+' over '+ol(gameWinner(g)===g.a?g.b:g.a)+'</p><p class="mini muted">'+g.year+' · Week '+g.week+'</p></article>':'';
return heading("Pigskin Power / GridIron Go-Rillas","The division rivalry.","Every archived cross-division matchup since 2010, including former owners. Bragging rights are cumulative.")+'<div class="controls">'+select("divisionYear","Season",[["all","All covered years"],...years.map(y=>[y,y])],state.divisionYear)+select("divisionPhase","Game type",[["all","All games"],["Regular","Regular season"],["Postseason","Postseason"]],state.divisionPhase)+select("divisionScope","Owners",[["historical","All historical owners"],["current","Current owners only"]],state.divisionScope)+'</div>'+divisionScoreboard(stats,recap+' · '+phase+(state.divisionScope==="current"?' · current owners only':''))+'<p class="note">Historical division assignments were recovered from the <a href="https://fantasy.espn.com/football/league/standings?seasonId=2010&amp;leagueId=284043" target="_blank" rel="noopener noreferrer">2010</a> and <a href="https://fantasy.espn.com/football/league/standings?seasonId=2013&amp;leagueId=284043" target="_blank" rel="noopener noreferrer">2013 ESPN standings</a> (Regular Season tab), plus archived and current Sleeper rosters. The commissioner confirmed divisions have never changed. No game-level scores are available before 2010; games without verified assignments are excluded. New owners begin their own personal records when they join. Counts refresh with verified scores.</p>'+sec("Battleground by owner",'<div class="grid two division-tables"><div><h3 class="pigs-text">Pigskin Power</h3>'+table([["Owner"],["W–L–T",1],["Win %",1],["PF",1]],standings(2))+'</div><div><h3 class="gorillas-text">GridIron Go-Rillas</h3>'+table([["Owner"],["W–L–T",1],["Win %",1],["PF",1]],standings(1))+'</div></div>')+sec("Season by season",table([["Season"],["Pigs wins",1],["Go-Rillas wins",1],["Ties",1],["Edge"]],seasonRows))+(blow||close?sec("Memorable matchups",'<div class="grid two">'+moment("Biggest blowout",blow)+moment("Closest decided game",close)+'</div>'):"")+sec("Latest cross-division results",gameTable([...filtered].sort((a,b)=>b.year-a.year||b.week-a.week).slice(0,24)))+ '<p class="mini muted">For individual head-to-head history, visit <a href="#rivalries">Rivalries & scores</a>.</p>';}

function home(){
 const last=D.podcast.episodes[0],year=latestYear(),week=latestWeek(),games=D.games.filter(g=>g.year===year&&g.week===week),titles=D.championships.length;
 const status=D.sync?.seasonStatus||"Regular season complete; playoffs underway",complete=status==="Complete",preseason=status==="Preseason"||week===0,offseason=complete||preseason,playoffs=!offseason&&week>=(D.sync?.playoffStart||15)-1,original=year===2026&&week===15;
 const currentOwners=D.owners.filter(o=>o.membership_status==="Current"),race=chapterRace(year),leaders=Object.entries(race.counts).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
 const champion=D.sync?.championship||D.championships.find(c=>c.season===year),lastChampion=D.championships.at(-1);
 const label=complete?"Season complete":preseason?"Offseason / preseason":playoffs?"Playoffs":"Regular season";
 const raceTitle=race.winner?"The race is won.":leaders.length?"The race is on.":"Three titles. One redraft.";
 const raceMessage=race.winner?race.winner+" has won three titles in Chapter "+race.chapter+". The next season starts a new chapter.":leaders.length?"The first owner to three championships in this chapter triggers the next redraft.":currentOwners.length+" owners. A clean slate. The first owner to three championships triggers the next redraft.";
 const racePanel='<div class="race-panel"><div class="race-panel-top"><span>THE RACE TO THREE · CHAPTER '+race.chapter+'</span><span>'+race.start+'–'+(race.ended||'PRESENT')+'</span></div><div class="race-trophy-photo"><img src="assets/phffl-trophy.jpg" alt="The bronze fantasy football trophy"></div><div class="race-medals" aria-label="'+(leaders[0]?.[1]||0)+' of 3 titles for the chapter leader">'+[1,2,3].map(i=>'<span class="'+(i<=(leaders[0]?.[1]||0)?'earned':'')+'">'+i+'</span>').join("")+'</div><div class="race-leader">'+(leaders.length?leaders.map(([n,count])=>'<div><span>'+ol(n)+'</span><strong>'+count+' / 3</strong></div>').join(""):'<div><span>All current owners</span><strong>0 / 3</strong></div>')+'</div><p>'+esc(race.winner?"Chapter complete":leaders.length?"Chapter title leaders":"Still chasing the first title of Chapter "+race.chapter)+'</p></div>';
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
 return '<section class="hq-hero"><div><div class="eyebrow">Est. 2005 · Chapter '+race.chapter+'</div><h1>Power House <span>Fantasy Football League</span></h1><p class="hq-tagline">The Race to Three.</p><p>'+esc(raceTitle+" "+raceMessage)+'</p><div class="buttons">'+btn("Standings","#season/"+year,"red")+btn("Player Hall of Fame","#players","outline")+btn("Latest Press","#press","outline")+'</div></div>'+racePanel+'</section>'+
 '<div class="hq-ticker"><span><strong>'+year+'</strong> '+esc(label)+'</span><span>'+(week?'Last scored: Week '+week:'Awaiting kickoff')+'</span><span>'+esc(lead)+'</span></div>'+warnings+
 (future?sec(original?"Semifinal matchups":"Coming up",'<div class="scoreboard">'+future+'</div>'+prize):"")+
 sec(offseason?"Season review":"Around the league",'<div class="around-grid"><div><h3>'+esc(week?"Week "+week+" · latest verified scores":"Season kickoff awaits")+'</h3>'+(games.length?'<div class="scoreboard recent-scores">'+games.map(g=>scoreCard(g,g.phase)).join("")+'</div>':'<div class="note">No games scored this season.</div>')+'</div><div><h3>'+esc(complete?"Final standings":"Standings · top six")+'</h3>'+standings+'<div class="buttons">'+btn("Full standings","#season/"+year,"outline")+'</div></div></div>')+
 divisionHome()+draft+maroonClubHome()+(P?.hallOfFame?.members.length?sec("The Gold Jacket Club",'<div class="hof-home"><div><h3>'+P.hallOfFame.members.length+' PHFFL Hall of Famers</h3><p>See the legends, career scoring, championships and team histories from the ESPN and Sleeper eras.</p></div>'+btn("Meet the Hall of Famers","#players","red")+'</div>'):"")+sec("Around the archives",statSpotlights(year,offseason?0:(playoffs?Math.min(18,week+1):week)))+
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
function confirmedRosterNote(c){
 const roster=P?.players.filter(p=>p.titles.some(t=>t.year===c.season&&t.owner===c.champion&&t.source==="Commissioner-confirmed"))||[];
 return roster.length?'<div class="confirmed-roster"><strong>Confirmed roster members</strong><p>'+roster.map(playerLink).join(" · ")+'</p><small class="muted">Commissioner-confirmed · partial roster</small></div>':"";
}
function champions(){
const leaders=D.owners.filter(o=>o.titles>0).sort((a,b)=>b.titles-a.titles||a.owner_name.localeCompare(b.owner_name));
return '<div class="champion-heading"><div>'+heading("The trophy case","Champions forever.","Every recorded championship since the PHFFL began in 2005. The overall title count spans all chapters, not just the current race.")+'</div><div class="champion-trophy"><img src="assets/phffl-trophy.jpg" alt="Bronze PHFFL championship trophy"><span>The trophy</span></div></div>'+
'<div class="grid">'+leaders.slice(0,3).map(o=>'<a class="card owner-card" href="'+ownerHref(o.owner_name)+'"><div class="eyebrow">All-time titles</div><div class="stat">'+o.titles+'</div><h3>'+esc(o.owner_name)+'</h3><p class="mini muted">'+esc(o.current_team||"Former owner")+'</p></a>').join("")+'</div>'+
maroonClubHome()+'<div class="buttons">'+btn("Explore championship rosters","#drafts/championships","red")+'</div>'+sec("Championship leaderboard",table([["Owner"],["Titles",1],["Recorded runner-ups",1],["Title years"]],leaders.map(o=>[ol(o.owner_name),'<strong class="gold">'+o.titles+'</strong>',o.documented_runner_ups,D.championships.filter(c=>c.champion===o.owner_name).map(c=>c.season).join(", ")])))+
sec("Every champion",'<div class="timeline">'+[...D.championships].reverse().map(c=>'<div class="year-card"><div class="year">'+c.season+'</div><h3>'+ol(c.champion)+'</h3><p class="muted mini">'+esc(c.team||"Team name not recorded")+'</p><p class="mini">Runner-up: '+(c.runner_up?ol(c.runner_up):"Not recorded")+'</p>'+confirmedRosterNote(c)+'</div>').join("")+'</div>')
}
function owners(){
const q=state.ownerQuery.toLowerCase();const rows=D.owners.filter(o=>(state.ownerFilter==="all"||o.membership_status.toLowerCase()===state.ownerFilter)&&[o.owner_name,o.alias,o.current_team].join(" ").toLowerCase().includes(q)).sort((a,b)=>b.titles-a.titles||b.wins-a.wins);
return heading("The owners","The men behind the madness.","Profiles follow the individual manager, not the team name or inherited Sleeper roster. Harv’s history stays Harv’s.")+
'<div class="controls">'+select("ownerFilter","Membership",[["current","Current owners"],["former","Former owners"],["all","Everyone"]],state.ownerFilter)+search("ownerQuery","Find an owner",state.ownerQuery,"Name or team")+'</div><div id="ownerResults" class="grid">'+rows.map(o=>'<a class="card owner-card" href="'+ownerHref(o.owner_name)+'"><span class="badge '+(o.membership_status==="Current"?"current":"")+'">'+esc(o.membership_status)+'</span><span class="titles">'+o.titles+'×</span><h3>'+esc(o.owner_name)+'</h3><p class="mini muted">'+esc(o.current_team||o.alias||"Former owner")+'</p><div class="owner-stat"><div><strong>'+record(o)+'</strong><small>Regular season</small></div><div><strong>'+(o.seasons_with_full_records?pct(o.win_pct):"—")+'</strong><small>Win rate</small></div><div><strong>'+o.seasons_with_full_records+'</strong><small>Seasons</small></div></div></a>').join("")+'</div>'+(rows.length?'':'<div class="empty">No matching owners.</div>')
}
function ownerPage(n){
const o=current(n);if(!o)return heading("Owner profile","Owner not found","Return to the owners directory.");
const completed=raceChapters().filter(c=>c.winner===n);
const seasons=D.seasons.filter(s=>s.owner===n).sort((a,b)=>Number(b.season)-Number(a.season));
const gs=D.games.filter(g=>g.phase==="Regular"&&(g.a===n||g.b===n));const opponents={};
for(const g of gs){let a=g.a===n,other=a?g.b:g.a,s=a?g.sa:g.sb,t=a?g.sb:g.sa;let r=opponents[other]??={w:0,l:0,t:0};r[gameResult(g,n)]++}
let opps=Object.entries(opponents).sort((a,b)=>(b[1].w+b[1].l+b[1].t)-(a[1].w+a[1].l+a[1].t));
return '<a class="mini" href="#owners">← All owners</a><div style="margin-top:20px">'+heading(o.membership_status+" owner",n,o.current_team||o.alias||"PHFFL alumni")+'</div>'+
'<div class="grid four">'+stat(o.titles,"Championships","All chapters",true)+stat(record(o),"Regular-season record",coverageYears()+" where available")+stat(o.seasons_with_full_records?pct(o.win_pct):"—","Win percentage")+stat(o.seasons_with_full_records,"Recorded seasons")+'</div>'+
(completed.length?'<div class="owner-maroon"><strong>Maroon Jacket Club · '+completed.map(c=>"Chapter "+chapterRoman(c.chapter)+" winner").join(" · ")+'</strong>'+completed.map(c=>ownerChapterLink(c)).join("")+'</div>':"")+sec("Championship years",D.championships.some(c=>c.champion===n)?'<div class="timeline">'+D.championships.filter(c=>c.champion===n).map(c=>'<div class="year-card"><div class="year">'+c.season+'</div><h3>'+esc(c.team||"Champion")+'</h3><p class="mini">Runner-up: '+(c.runner_up?ol(c.runner_up):"Not recorded")+'</p>'+confirmedRosterNote(c)+'</div>').join("")+'</div>':'<div class="note">Still chasing the first one.</div>')+
sec("Build history",'<div class="buttons">'+btn("Rookie drafts","#drafts/rookie/"+encodeURIComponent(n),"outline")+btn("Startup & expansion","#drafts/startup/"+encodeURIComponent(n),"outline")+btn("Championship rosters","#drafts/championships/"+encodeURIComponent(n),"outline")+btn("Trades","#transactions/"+encodeURIComponent(n),"outline")+'</div>')+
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

// Regular-season owner records use official standings, not roster-slot or team name identity.
function ownerRecordRows(data,mode="career",metric="wins",scope="all",year="all"){
 const membership=new Map(data.owners.map(o=>[o.owner_name,o.membership_status]));
 const allowed=n=>scope==="all"||membership.get(n)===(scope==="current"?"Current":"Former");
 const numeric=v=>v!==null&&v!==undefined&&String(v).trim()!==""&&Number.isFinite(Number(v));
 const seasons=data.seasons.filter(s=>allowed(s.owner)&&(mode==="career"||year==="all"||String(s.season)===String(year))).flatMap(s=>{
  const keys=["wins","losses","ties","regular_season_points_for","regular_season_points_against"];
  if(!keys.every(k=>numeric(s[k])))return [];
  const [wins,losses,ties,pf,pa]=keys.map(k=>Number(s[k])),games=wins+losses+ties;
  if(games<=0)return [];
  return [{owner:s.owner,year:Number(s.season),team:s.team_name,wins,losses,ties,pf,pa,games,seasons:1,ongoing:!/^complete$|^regular season complete/i.test(s.season_status||"")}];
 });
 let rows=seasons;
 if(mode==="career"){
  const groups=new Map();
  for(const s of seasons){const r=groups.get(s.owner)||{owner:s.owner,wins:0,losses:0,ties:0,pf:0,pa:0,games:0,seasons:0,from:s.year,to:s.year};for(const k of ["wins","losses","ties","pf","pa","games","seasons"])r[k]+=s[k];r.from=Math.min(r.from,s.year);r.to=Math.max(r.to,s.year);groups.set(s.owner,r)}
  rows=[...groups.values()];
 }
 const round=n=>Math.round((n+Number.EPSILON)*100)/100;
 const def=ownerRecordMetricInfo(metric),rate=["winPct","ppg","margin","papg"].includes(def.key),minGames=mode==="career"?30:8;
 if(mode==="season"&&def.shame)rows=rows.filter(r=>!r.ongoing);
 rows=rows.filter(r=>!rate||r.games>=minGames).map(r=>{
  const winPct=round(100*(r.wins+r.ties/2)/r.games),ppg=round(r.pf/r.games),margin=round((r.pf-r.pa)/r.games),papg=round(r.pa/r.games);
  return {...r,pf:round(r.pf),pa:round(r.pa),winPct,ppg,margin,papg,membership:membership.get(r.owner)||"Unknown"};
 });
 rows.sort((a,b)=>(def.asc?1:-1)*(a[def.key]-b[def.key])||a.owner.localeCompare(b.owner)||(a.year||0)-(b.year||0));
 let rank=0;return rows.map((r,i)=>{if(!i||r[def.key]!==rows[i-1][def.key])rank=i+1;return {...r,rank,value:r[def.key]}});
}
const ownerRecordMetrics={wins:"Most wins",winPct:"Best winning percentage",pf:"Most points scored",ppg:"Highest points per game",margin:"Best scoring margin per game",papg:"Fewest points allowed per game",losses:"Most losses",games:"Most games played"};
const ownerShameMetrics={fewWins:{label:"Fewest wins",key:"wins",asc:true},worstWinPct:{label:"Worst winning percentage",key:"winPct",asc:true},fewPoints:{label:"Fewest points scored",key:"pf",asc:true},lowestPPG:{label:"Lowest points per game",key:"ppg",asc:true},worstMargin:{label:"Worst scoring margin per game",key:"margin",asc:true},mostPA:{label:"Most points allowed",key:"pa",asc:false},mostPAPG:{label:"Most points allowed per game",key:"papg",asc:false}};
function ownerRecordMetricInfo(metric){
 if(ownerShameMetrics[metric])return {...ownerShameMetrics[metric],shame:true};
 return {label:ownerRecordMetrics[metric]||ownerRecordMetrics.wins,key:ownerRecordMetrics[metric]?metric:"wins",asc:metric==="papg",shame:metric==="losses"};
}
function ownerRecordRankSelect(mode,metric){
 if(mode!=="season")return select("recordOwnerMetric","Rank by",Object.entries(ownerRecordMetrics),metric);
 const good=Object.entries(ownerRecordMetrics).filter(([id])=>id!=="losses"),bad=[["losses",ownerRecordMetrics.losses],...Object.entries(ownerShameMetrics).map(([id,def])=>[id,def.label])];
 return '<div class="control"><label for="recordOwnerMetric">Rank by</label><select id="recordOwnerMetric" data-state="recordOwnerMetric"><optgroup label="Hall of Fame">'+options(good,metric)+'</optgroup><optgroup label="Hall of Shame">'+options(bad,metric)+'</optgroup></select></div>';
}
function ownerRecordsSection(){
 const mode=state.recordOwnerMode,metric=state.recordOwnerMetric,scope=state.recordOwnerScope,year=state.recordOwnerYear,rows=ownerRecordRows(D,mode,metric,scope,year),def=ownerRecordMetricInfo(metric);
 const tabs='<div class="player-tabs owner-record-tabs" role="group" aria-label="Owner record duration">'+[["career","Career"],["season","Single season"]].map(([id,label])=>'<button type="button" data-record-owner-mode="'+id+'" class="'+(mode===id?"selected":"")+'" aria-pressed="'+(mode===id)+'">'+label+'</button>').join("")+'</div>';
 const years=[...new Set(D.seasons.map(s=>Number(s.season)))].sort((a,b)=>b-a);
 const controls='<div class="controls">'+ownerRecordRankSelect(mode,metric)+select("recordOwnerScope","Owners",[["all","All owners"],["current","Current owners"],["former","Former owners"]],scope)+(mode==="season"?select("recordOwnerYear","Season",allYears(years),year):"")+'</div>';
 const format=(r,m)=>m==="winPct"?fmt(r[m])+"%":["wins","losses","games"].includes(m)?fmt(r[m],0):(m==="margin"&&r[m]>0?"+":"")+fmt(r[m]);
 const recordText=r=>r.wins+"–"+r.losses+(r.ties?"–"+r.ties:"");
 const list=rows.length?'<div class="card player-record-list" aria-label="'+esc(def.label)+'">'+rows.slice(0,state.recordOwnerLimit).map(r=>'<div class="row-record player-record-row"><div><span class="mini muted player-record-rank">#'+r.rank+'</span> <strong>'+ol(r.owner)+'</strong> <span class="mini muted">'+esc(mode==="season"?r.year:r.from+'–'+r.to)+'</span><p class="mini muted">'+(mode==="season"?(r.team?esc(r.team.trim())+' · ':"")+(r.ongoing?'In progress · ':""):fmt(r.seasons,0)+' seasons · '+esc(r.membership)+' · ')+recordText(r)+' · '+fmt(r.winPct)+'% win rate</p><p class="mini muted">'+fmt(r.pf)+' PF · '+fmt(r.ppg)+' PPG · '+fmt(r.games,0)+' games</p></div><div class="small-stat">'+format(r,def.key)+(["pf","pa","ppg","margin","papg"].includes(def.key)?'<span class="mini muted"> pts</span>':"")+'</div></div>').join("")+'</div>':'<div class="empty">No eligible owner records match these filters.</div>';
 const more=rows.length>state.recordOwnerLimit?'<div class="buttons"><button type="button" class="btn outline" id="moreOwnerRecords">Show more owner records</button></div>':'';
 const limit=["winPct","ppg","margin","papg"].includes(def.key)?' Minimum '+(mode==="career"?30:8)+' documented games for rate rankings.':"";
 return sec("Owner records",tabs+controls+'<h3>'+esc(def.label)+'</h3><p class="mini muted">'+(mode==="career"?"Cumulative regular-season results":"Regular-season results by owner and year")+' · Showing '+Math.min(rows.length,state.recordOwnerLimit)+' of '+rows.length+' ranked results.'+limit+(mode==="season"&&def.shame?" Completed regular seasons only.":"")+'</p>'+list+more+'<p class="note">Career and season rankings use official regular-season standings from 2010 onward, including verified current-season results to date. Win rate counts ties as half a win; PPG and scoring margin use actual games played. Career rates are weighted by games. Raw scoring and season lengths differ by era; postseason and pre-2010 championship-only records are excluded. Hall of Shame season rankings exclude unfinished regular seasons so incomplete totals cannot set a negative record.</p>');
}

function recordBook(){
if(location.hash==="#records/players")return playerRecordsPage();
const gs=D.games.filter(g=>g.phase==="Regular"&&(state.recordsYear==="all"||String(g.year)===state.recordsYear));
const scores=gs.flatMap(g=>[{n:g.a,opp:g.b,score:g.sa,year:g.year,week:g.week},{n:g.b,opp:g.a,score:g.sb,year:g.year,week:g.week}]);
const high=[...scores].sort((a,b)=>b.score-a.score).slice(0,8),low=[...scores].sort((a,b)=>a.score-b.score).slice(0,8);
const close=[...gs].sort((a,b)=>margin(a)-margin(b)).slice(0,8),blow=[...gs].sort((a,b)=>margin(b)-margin(a)).slice(0,8);
const scoreList=s=>'<div class="river">'+s.map((r,i)=>'<div class="row-record"><div><strong>'+ol(r.n)+'</strong><p class="mini muted">'+r.year+' W'+r.week+' vs. '+esc(r.opp)+'</p></div><div class="small-stat">'+fmt(r.score)+'</div></div>').join("")+'</div>';
const gameList=s=>'<div class="river">'+s.map(r=>'<div class="row-record"><div><strong>'+ol(gameWinner(r)||r.a)+'</strong><p class="mini muted">'+r.year+' W'+r.week+' vs. '+esc(gameWinner(r)===r.b?r.a:r.b)+' · '+fmt(gameWinner(r)===r.b?r.sb:r.sa)+'–'+fmt(gameWinner(r)===r.b?r.sa:r.sb)+(r.winner?' · inferred tiebreak win':!gameWinner(r)?' · tied score':'')+'</p></div><div class="small-stat">'+fmt(margin(r))+'</div></div>').join("")+'</div>';
const weekgroups={};for(const r of scores)(weekgroups[r.year+"-"+r.week]??=[]).push(r);
const luck={};for(const g of gs){for(const [n,s,t] of [[g.a,g.sa,g.sb],[g.b,g.sb,g.sa]]){let w=weekgroups[g.year+"-"+g.week],other=w.filter(x=>x.n!==n);let l=luck[n]??={n,w:0,e:0,g:0};l.g++;l.w+=gameResult(g,n)==="w"?1:gameResult(g,n)==="t"?.5:0;l.e+=other.reduce((a,x)=>a+(s>x.score?1:s===x.score?.5:0),0)/other.length}}
const luckrows=Object.values(luck).sort((a,b)=>(b.w-b.e)-(a.w-a.e));
return heading("Hall of fame & shame","The record book.","Some records belong on the trophy case. Others deserve to be printed on toilet paper.")+
recordBookTabs("league")+
ownerRecordsSection()+
'<div class="controls">'+select("recordsYear","Weekly records season",allYears(matchYears),state.recordsYear)+'</div><p class="mini muted">Weekly categories cover actual regular-season games from 2010 onward. Raw point totals are not adjusted for historical scoring rules.</p>'+
sec("Greatest and worst single games",'<div class="grid two"><div class="card"><h3>Absolute heaters</h3>'+scoreList(high)+'</div><div class="card"><h3>Certified stinkers</h3>'+scoreList(low)+'</div></div>')+
sec("Heartbreak and humiliation",'<div class="grid two"><div class="card"><h3>Closest finishes</h3>'+gameList(close)+'</div><div class="card"><h3>Biggest beatdowns</h3>'+gameList(blow)+'</div></div>')+
sec("The schedule luck index",table([["Owner"],["Games",1],["Actual wins*",1],["Expected wins",1],["Luck",1]],luckrows.map(r=>[ol(r.n),r.g,fmt(r.w,1),fmt(r.e,1),'<strong class="'+(r.w-r.e>=0?"win":"loss")+'">'+(r.w-r.e>0?"+":"")+fmt(r.w-r.e,1)+'</strong>'])))+'<p class="note">Expected wins = the fraction of all other teams outscored in each week, summed across weeks. Actual minus expected measures matchup luck, not management skill. *True ties are half-wins; equal-score games with a confirmed standings outcome count as wins or losses.</p>'
}

// Player records use only documented PHFFL starts, never Hall-only legacy credit.
function playerRecordRows(players,mode="game",position="all",year="all"){
 const rows=[];
 for(const p of players){
  if(position!=="all"&&p.position!==position)continue;
  const seasons=Object.values(p.seasons||{}).filter(s=>s.starts>0&&Number.isFinite(s.points)&&(mode==="career"||year==="all"||String(s.year)===String(year)));
  if(!seasons.length)continue;
  if(mode==="game"){
   const best=seasons.map(s=>s.best).filter(b=>b&&Number.isFinite(b.points)).sort((a,b)=>Math.round(b.points*100)-Math.round(a.points*100)||a.year-b.year||a.week-b.week)[0];
   if(best)rows.push({p,points:best.points,best});
  }else if(mode==="season"){
   for(const s of seasons)rows.push({p,points:s.points,year:s.year,starts:s.starts,owners:Object.keys(s.owners||{}),partial:s.partial||0});
  }else if(mode==="career"){
   const ys=seasons.map(s=>s.year);
   rows.push({p,points:seasons.reduce((n,s)=>n+s.points,0),starts:seasons.reduce((n,s)=>n+s.starts,0),from:Math.min(...ys),to:Math.max(...ys),partial:seasons.reduce((n,s)=>n+(s.partial||0),0)});
  }
 }
 rows.forEach(r=>r.points=Math.round(r.points*100)/100);
 rows.sort((a,b)=>b.points-a.points||a.p.name.localeCompare(b.p.name)||(a.year||0)-(b.year||0)||a.p.id.localeCompare(b.p.id));
 let rank=0;return rows.map((r,i)=>{if(!i||r.points!==rows[i-1].points)rank=i+1;return {...r,rank}});
}
const recordBookTabs=active=>'<div class="buttons record-book-tabs" role="group" aria-label="Record book category">'+[["league","League records","#records"],["players","Player records","#records/players"]].map(([id,label,url])=>'<a class="btn '+(active===id?"red":"outline")+'" href="'+url+'"'+(active===id?' aria-current="page"':'')+'>'+label+'</a>').join("")+'</div>';
function playerRecordsPage(){
 const intro=heading("PHFFL RECORD BOOK","Player records","The biggest individual performances and most productive careers in documented league history.")+recordBookTabs("players");
 if(!P)return intro+'<div class="note">Player records are loading. Refresh if the player archive does not appear.</div>';
 const mode=state.recordPlayerMode,position=state.recordPlayerPosition,year=state.recordPlayerYear;
 const years=[...new Set((P.coverage||[]).filter(c=>c.recovered>0).map(c=>c.year))].sort((a,b)=>b-a);
 const posLabels={QB:"QB · Quarterback",RB:"RB · Running back",WR:"WR · Wide receiver",TE:"TE · Tight end",K:"K · Kicker","D/ST":"D/ST · Team defense",DB:"DB · Defensive back"};
 const positions=[...new Set(P.players.filter(p=>Object.values(p.seasons||{}).some(s=>s.starts>0)).map(p=>p.position).filter(Boolean))];
 const posOrder=["QB","RB","WR","TE","K","D/ST","DB"];
 positions.sort((a,b)=>(posOrder.indexOf(a)<0?99:posOrder.indexOf(a))-(posOrder.indexOf(b)<0?99:posOrder.indexOf(b))||a.localeCompare(b));
 const rows=playerRecordRows(P.players,mode,position,year);
 const modes=[["game","Single game"],["season","Season"],["career","Career"]];
 const tabs='<div class="player-tabs player-record-tabs" role="group" aria-label="Record duration">'+modes.map(([id,label])=>'<button type="button" data-record-player-mode="'+id+'" class="'+(mode===id?"selected":"")+'" aria-pressed="'+(mode===id)+'">'+label+'</button>').join("")+'</div>';
 const controls='<div class="controls">'+select("recordPlayerPosition","Position",[["all","All positions"],...positions.map(p=>[p,posLabels[p]||p])],position)+(mode==="career"?"":select("recordPlayerYear","Season",allYears(years),year))+'</div>';
 const title={game:"Highest single-game points",season:"Most points in a season",career:"Most career points"}[mode];
 const desc={game:"Each player's highest documented lineup score in the selected period; one result per player.",season:"Each player-season is ranked separately, including starts for every PHFFL owner that season.",career:"Total documented starter points across all recovered PHFFL seasons."}[mode];
 const details=r=>mode==="game"?esc(r.best.year)+' · Week '+esc(r.best.week)+' · '+ol(r.best.owner)+(r.best.opponent?' vs. '+esc(r.best.opponent):''):mode==="season"?esc(r.year)+' · '+fmt(r.starts,0)+' starts'+(r.owners.length?' · '+r.owners.map(ol).join(', '):'')+(r.partial?' · partial archive':''):esc(r.from===r.to?r.from:r.from+'–'+r.to)+' · '+fmt(r.starts,0)+' starts'+(r.partial?' · partial archive':'');
 const list=rows.length?'<div class="card player-record-list" aria-label="'+esc(title)+'">'+rows.slice(0,state.recordPlayerLimit).map(r=>'<div class="row-record player-record-row"><div><span class="mini muted player-record-rank">#'+r.rank+'</span> <strong>'+playerLink(r.p)+'</strong> <span class="mini muted">'+esc(r.p.position)+'</span><p class="mini muted">'+details(r)+'</p></div><div class="small-stat">'+fmt(r.points)+'<span class="mini muted"> pts</span></div></div>').join("")+'</div>':'<div class="empty">No documented starts match the selected filters.</div>';
 const more=rows.length>state.recordPlayerLimit?'<div class="buttons"><button class="btn outline" id="morePlayerRecords">Show more records</button></div>':'';
 const first=years.at(-1),last=years[0],coverage=first&&last?first+'–'+last:'available seasons';
 return intro+sec("Scoring records",tabs+controls+'<h3>'+title+'</h3><p class="mini muted">'+desc+' Showing '+Math.min(rows.length,state.recordPlayerLimit)+' of '+rows.length+' ranked results.</p>'+list+more)+
 '<p class="note"><strong>Coverage &amp; scoring:</strong> '+coverage+' · Actual points from documented PHFFL starting lineups, including regular season and postseason (including consolation). Earlier partial ESPN lineups may undercount totals or omit individual best games. No pre-2010 Hall-only estimates, bench scoring or adjustments for scoring rules or season length. The current season reflects verified results to date. Position uses the archived player designation.</p>';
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
// Count each completed deal once per owner and each unordered pair of participants once.
function tradeStats(trades){
 const deals=[...new Map(trades.filter(t=>t.type==="trade").map(t=>[t.id,t])).values()],owners=new Map(),pairs=new Map(),byYear={};
 for(const t of deals){
  const involved=[...new Set(t.owners||[])].filter(n=>n&&n!=="Unknown roster").sort();
  byYear[t.year]=(byYear[t.year]||0)+1;
  for(const name of involved){
   if(!owners.has(name))owners.set(name,{name,count:0,partners:{}});
   const o=owners.get(name);o.count++;
   for(const other of involved)if(other!==name)o.partners[other]=(o.partners[other]||0)+1;
  }
  for(let i=0;i<involved.length;i++)for(let j=i+1;j<involved.length;j++){
   const names=[involved[i],involved[j]],key=JSON.stringify(names),pair=pairs.get(key)||{names,count:0};pair.count++;pairs.set(key,pair);
  }
 }
 const rank=(a,b)=>b.count-a.count||a.name.localeCompare(b.name);
 return {total:deals.length,owners:[...owners.values()].map(o=>({...o,topPartners:Object.entries(o.partners).map(([name,count])=>({name,count})).sort(rank)})).sort(rank),pairs:[...pairs.values()].sort((a,b)=>b.count-a.count||a.names.join(" ").localeCompare(b.names.join(" "))),byYear};
}
function tradeReceipt(t,owner){
 const assets=(t.adds||[]).filter(a=>a.owner===owner).map(a=>{const from=(t.drops||[]).find(d=>a.playerId?d.playerId===a.playerId:d.player===a.player)?.owner;return '<li><strong>'+esc(a.player)+'</strong>'+(from&&from!==owner?'<small>From '+esc(from)+'</small>':'')+'</li>'});
 for(const p of t.picks||[])if(p.to===owner)assets.push('<li><strong>'+esc(p.season)+' round '+esc(p.round)+' pick</strong><small>Original pick: '+esc(p.originalOwner)+' · From '+esc(p.from)+'</small></li>');
 for(const f of t.faab||[])if(f.to===owner)assets.push('<li><strong>$'+esc(f.amount)+' FAAB</strong><small>From '+esc(f.from)+'</small></li>');
 return '<div class="trade-side"><h4>'+ol(owner)+'</h4><span class="mini muted">RECEIVED</span>'+(assets.length?'<ul>'+assets.join("")+'</ul>':'<p class="mini muted">No incoming asset recorded</p>')+'</div>';
}
// Simple activity ledger: include every completed deal, including ungraded
// and multi-owner deals, once per participating owner.
function ownerTradeLedger(trades,year="all",grades=tribunalData()?.deals||[]){
 const byId=new Map(grades.map(r=>[r.id,r])),owners=new Map(),seen=new Set();
 const get=name=>{if(!owners.has(name))owners.set(name,{name,total:0,w:0,l:0,d:0,waiting:0,review:0,outstanding:0});return owners.get(name)};
 for(const s of D.seasons||[])if(s.platform==="Sleeper"&&(year==="all"||String(s.season)===String(year)))get(s.owner);
 for(const t of trades)if(t.type==="trade"&&!seen.has(t.id)){
  seen.add(t.id);const r=byId.get(t.id);
  for(const name of new Set(t.owners||[])){
   if(!name||name==="Unknown roster")continue;
   const o=get(name);o.total++;
   if(tribunalOfficial(r)){
    if(r.grade.label==="Draw")o.d++;
    else if(r.grade.winner===name)o.w++;
    else o.l++;
   }else{
    o.outstanding++;
    if(r?.status==="Not mature")o.waiting++;else o.review++;
   }
  }
 }
 return [...owners.values()].sort((a,b)=>b.total-a.total||b.w-a.w||a.name.localeCompare(b.name));
}
function tradeLedger(trades,year,owner="all"){
 if(owner!=="all")trades=trades.filter(t=>t.owners?.includes(owner));
 const rows=ownerTradeLedger(trades,year).filter(o=>owner==="all"||o.name===owner),source=tribunalData(),total=new Set(trades.filter(t=>t.type==="trade").map(t=>t.id)).size,graded=trades.filter(t=>t.type==="trade"&&tribunalOfficial(tribunalResult(t.id))).length;
 return '<div class="trade-ledger-caption"><strong>'+total+' completed trades</strong><span>'+graded+' graded · '+(total-graded)+' outstanding</span></div>'+
 (rows.length?table([["Owner"],["Total",1],["Won",1],["Lost",1],["Draw",1],["Outstanding",1]],rows.map(o=>[ol(o.name),'<strong>'+o.total+'</strong>',o.w?'<strong class="win">'+o.w+'</strong>':"0",o.l?'<strong class="loss">'+o.l+'</strong>':"0",String(o.d),'<strong>'+o.outstanding+'</strong>'+(o.outstanding?'<small>'+o.waiting+' waiting · '+o.review+' review</small>':"")])).replace('class="tablewrap"','class="tablewrap trade-ledger-table"'):'<p class="note">No trades in this season.</p>')+
 '<p class="mini muted">Outstanding = not yet eligible or awaiting evidence. Each owner in a multi-team deal receives one trade. Wins, losses and draws include direct and stable estimated grades only.'+(!source?' Grades are loading.':source.status!=="verified"?' Last verified grades are retained.':"")+'</p>';
}
function tradeAssetNames(t,owner){
 const names=(t.adds||[]).filter(a=>a.owner===owner).map(a=>a.player);
 for(const p of t.picks||[])if(p.to===owner)names.push(p.season+" R"+p.round+" ("+p.originalOwner+")");
 for(const f of t.faab||[])if(f.to===owner)names.push("$"+f.amount+" FAAB");
 return names;
}
function timelineVerdict(r){
 if(!r)return '<span class="tribunal-chip pending-grade">Awaiting grade</span>';
 const share=tribunalOfficial(r)&&r.sides?.length===2?[...r.sides].sort((a,b)=>b.score-a.score)[0].score:null;
 return '<span class="tribunal-chip '+tribunalClass(r)+'">'+esc(tribunalLabel(r))+(r.status==="Estimated"?" · Est.":"")+'</span>'+(share!==null?'<small class="trade-timeline-score">'+Math.round(share)+'–'+(100-Math.round(share))+(r.grade.winner?' · '+esc(r.grade.winner.split(" ").at(-1))+' wins':'')+'</small>':'');
}
function tradeTimelineItem(t,r=tribunalResult(t.id)){
 const assets=t.owners.map(owner=>'<div class="trade-timeline-receipt"><strong>'+esc(owner)+'</strong><span>'+esc(tradeAssetNames(t,owner).join(" · ")||"No incoming asset recorded")+'</span></div>').join("");
 const when=new Date(t.date).toLocaleDateString("en-US",{timeZone:"America/Chicago",month:"short",day:"numeric",year:"numeric"});
 return '<details class="trade-timeline-item"><summary><div class="trade-timeline-top"><time datetime="'+esc(t.date)+'">'+esc(when)+'</time><div class="trade-timeline-verdict">'+timelineVerdict(r)+'</div></div><div class="trade-timeline-assets">'+assets+'</div></summary><div class="trade-timeline-detail">'+(r?tribunalCard(r,true):'<div class="trade-receipts">'+t.owners.map(o=>tradeReceipt(t,o)).join("")+'</div><p class="mini muted">No published grade yet.</p>')+(r?'<p><a class="btn outline" href="'+tribunalHref(r.id)+'">Open full case file →</a></p>':'')+'</div></details>';
}
function tradeTimeline(items,render,group=true){
 let html="",last=null;
 for(const item of items){
  if(group&&item.year!==last){if(last!==null)html+='</div>';last=item.year;html+='<h3 class="trade-timeline-year">'+esc(last)+'</h3><div class="trade-timeline-group">'}
  html+=render(item);
 }
 if(group&&last!==null)html+='</div>';
 return '<div class="trade-timeline">'+html+'</div>';
}
function transactions(){
 const all=D.sync?.transactions||[],cov=D.sync?.transactionCoverage||[],years=[...new Set([...all.map(t=>String(t.year)),...cov.map(c=>String(c.year))])].sort((a,b)=>Number(b)-Number(a)),q=state.txQuery.toLowerCase().trim(),inYear=t=>state.txYear==="all"||String(t.year)===state.txYear,st=tradeStats(all.filter(inYear)),global=tradeStats(all),
 filter=all.filter(t=>inYear(t)&&(state.txType==="all"||t.type===state.txType)&&(state.txOwner==="all"||t.owners?.includes(state.txOwner))&&JSON.stringify([t,t.type==="trade"?tribunalResult(t.id):null]).toLowerCase().includes(q)).sort((a,b)=>b.date.localeCompare(a.date)),
 label=t=>({trade:"Trade",waiver:"Waiver",free_agent:"Free agent"}[t.type]||t.type),move=(items,kind)=>(items||[]).map(x=>'<li><strong>'+esc(x.player)+'</strong> '+kind+' '+ol(x.owner)+'</li>').join(""),picks=t=>(t.picks||[]).map(x=>'<li>'+esc(x.season)+" round "+esc(x.round)+" pick ("+esc(x.originalOwner)+") from "+esc(x.from)+" to "+esc(x.to)+'</li>').join("");
 const leaders=st.owners.filter(o=>o.count===st.owners[0]?.count),pairs=st.pairs.filter(p=>p.count===st.pairs[0]?.count),partnerLabel=o=>{const top=o.topPartners.filter(p=>p.count===o.topPartners[0]?.count);return top.length?top.map(p=>ol(p.name)).join(" / ")+' <small>'+top[0].count+' shared '+(top[0].count===1?"deal":"deals")+'</small>':"—"};
 const rows=st.owners.map((o,i)=>[i+1,ol(o.name),'<strong>'+o.count+'</strong>',partnerLabel(o)]);
 const history=years.map(y=>'<div><strong>'+esc(y)+'</strong><span>'+esc(global.byYear[y]||0)+' trades</span></div>').join("");
 const coverage=cov.length?table([["Season"],["Archive"],["Status"]],cov.map(c=>[esc(c.year),esc(c.scope),c.status==="verified"?'<strong class="win">Verified</strong>':esc(c.status==="retry"?"Retry pending":"Partial")])):'<p>Historical trade backfill pending.</p>';
 const renderMove=t=>t.type==="trade"?tradeTimelineItem(t):'<details class="trade-timeline-item"><summary><div class="trade-timeline-top"><time>'+esc(t.date.slice(0,10))+'</time><span class="tribunal-chip muted-grade">'+esc(label(t))+'</span></div><div class="trade-timeline-assets"><div class="trade-timeline-receipt"><strong>'+esc(t.owners.join(" · ")||"League transaction")+'</strong><span>'+esc((t.adds||[]).map(a=>a.player).join(" · ")||"Roster move")+'</span></div></div></summary><div class="trade-timeline-detail"><ul>'+move(t.adds,"to")+move(t.drops,"dropped by")+picks(t)+'</ul></div></details>';
 return heading("PHFFL · The transaction wire","Trade Center & Draft Room","Every completed Sleeper trade. Track deals, draft picks and the owners behind them.")+'<div class="buttons">'+btn("Rookie draft room","#drafts/rookie"+(state.txOwner!=="all"?"/"+encodeURIComponent(state.txOwner):""),"red")+btn("Historical pick movements","#drafts/movements"+(state.txOwner!=="all"?"/"+encodeURIComponent(state.txOwner):""),"outline")+'</div>'+
 '<div class="controls">'+select("txYear","Season",allYears(years),state.txYear)+select("txOwner","Owner",[[ "all","All owners"],...names()],state.txOwner)+'</div>'+
 sec("Owner trade ledger",tradeLedger(all.filter(inYear),state.txYear,state.txOwner),'<a href="#tribunal">Trade Tribunal →</a>')+
 sec("Trade timeline",'<div class="controls">'+select("txType","Type",[["trade","Trades"],["all","All moves"],["waiver","Waivers"],["free_agent","Free agents"]],state.txType)+search("txQuery","Find a player or asset",state.txQuery,"Search moves…")+'</div><p class="mini muted">'+filter.length+' matching '+(state.txType==="trade"?"trades":"moves")+' · Newest first · Tap any deal for details</p>'+
 (filter.length?tradeTimeline(filter.slice(0,state.txLimit),renderMove):'<p class="note">No matching transactions in the refreshed archive.</p>')+
 (filter.length>state.txLimit?'<div class="buttons"><button class="btn" id="moreTx">Show more moves</button></div>':''))+
 tribunalHome()+
 '<details class="card trade-coverage"><summary>League-wide trade activity &amp; partners</summary><div class="trade-year-strip">'+history+'</div><div class="trade-summary">'+stat(st.total,"Completed trades",state.txYear==="all"?"Sleeper era":state.txYear+" season",true)+stat(leaders[0]?.count??0,"Most trades",leaders.map(o=>o.name).join(" · ")||"No trades")+stat(pairs[0]?.count??0,"Most frequent pairing",pairs.map(p=>p.names.join(" & ")).join(" · ")||"No deals")+'</div><p class="mini muted">Each participating pair in a multi-team deal receives one shared deal. Former owners are credited for their own moves.</p>'+(rows.length?table([["Rank"],["Owner"],["Trades",1],["Most frequent partner"]],rows):'<p class="note">No completed trades in this season.</p>')+'</details>'+
 '<details class="card trade-coverage"><summary>Data coverage &amp; scoring notes</summary>'+coverage+'<p class="mini muted">Historical seasons include completed Sleeper trades only; live seasons also include recorded waivers and free-agent moves. The archived offline pick-movement ledger is separate from complete Sleeper trade totals and is not scored by the Tribunal. The Tribunal links verified rookie selections and estimates realized trade returns independently. Updated '+esc(updatedTime(D.sync?.leagueUpdatedAt))+'.</p></details>';
}
Object.assign(state,{tribunalYear:"all",tribunalOwner:"all",tribunalView:"all",tribunalGrade:"all",tribunalConfidence:"all",tribunalSort:"newest",tribunalLimit:20});
const tribunalData=()=>P?.tradeTribunal;
const tribunalResult=id=>tribunalData()?.deals.find(d=>d.id===id);
const tribunalHref=id=>"#tribunal/"+encodeURIComponent(id);
const tribunalOfficial=r=>r?.official&&["High confidence","Estimated"].includes(r.status);
const tribunalGap=r=>r.sides?.length===2?Math.abs(r.sides[0].value-r.sides[1].value):0;
const tribunalLabel=r=>!r?"Awaiting grade":r.status==="Not mature"?"Not yet eligible":tribunalOfficial(r)?r.grade.label:r.status==="Incomplete"?"Pending assets / evidence":r.status==="Model-sensitive"?"Uncertain estimate":"Multi-team · review";
const tribunalClass=r=>tribunalOfficial(r)?r.grade.label==="Landslide"?"robbery":r.grade.label==="Draw"?"draw":"verdict":r?.status==="Not mature"?"muted-grade":"pending-grade";
function tribunalBadge(id){
 const r=tribunalResult(id);
 return r?'<a class="tribunal-chip '+tribunalClass(r)+'" href="'+tribunalHref(id)+'">'+esc(tribunalLabel(r))+(r.status==="Estimated"?" · Est.":"")+'</a>':'';
}
function tribunalHome(){
 const t=tribunalData(),graded=t?.deals.filter(tribunalOfficial).length;
 return '<div class="tribunal-callout"><div><div class="eyebrow">THE PHFFL TRADE TRIBUNAL</div><h2>Who got fleeced?</h2><p>'+ (t&&graded!==undefined?graded+' graded deals. ':'')+'Follow the picks, players and trade trees. The receipts are in.</p></div>'+btn("Enter the Trade Tribunal","#tribunal","maroon-btn")+'</div>';
}
function tribunalLeaderboard(deals){
 const owners=new Map();
 for(const r of deals.filter(tribunalOfficial)){
  for(const s of r.sides){
   const other=r.sides.find(x=>x.owner!==s.owner),o=owners.get(s.owner)||{owner:s.owner,w:0,l:0,d:0,n:0,sum:0,landW:0,landL:0,estimated:0,best:null,worst:null};
   o.n++;o.sum+=s.score;if(r.status==="Estimated")o.estimated++;
   const won=r.grade.winner===s.owner;
   if(r.grade.label==="Draw")o.d++;else if(won)o.w++;else o.l++;
   if(r.grade.label==="Landslide"){if(won)o.landW++;else o.landL++}
   if(r.grade.label==="Landslide"&&won){
    const gap=s.value-other.value;if(!o.best||gap>o.best.gap)o.best={gap,id:r.id,other:other.owner,score:s.score};
   }else if(r.grade.label==="Landslide"&&!won){
    const gap=other.value-s.value;if(!o.worst||gap>o.worst.gap)o.worst={gap,id:r.id,other:other.owner,score:s.score};
   }
   owners.set(s.owner,o);
  }
 }
 return [...owners.values()].sort((a,b)=>b.w/b.n-a.w/a.n||b.n-a.n||b.sum/b.n-a.sum/a.n||a.owner.localeCompare(b.owner));
}
function tribunalScores(r){
 if(!r.sides?.length)return "";
 const order=[...r.sides].sort((a,b)=>b.score-a.score||a.owner.localeCompare(b.owner));
 const colors=["#9b3140","#244c61","#947642","#687279"];
 const totals=order.map((s,i)=>'<div><small>'+ol(s.owner)+'</small><strong>'+fmt(order.length===2&&i===1?100-Math.round(order[0].score):Math.round(s.score),0)+'</strong><span>'+fmt(s.value,1)+' value points</span></div>').join("");
 return '<div class="tribunal-scorelines">'+totals+'</div><div class="tribunal-bar" aria-label="Share of observed value">'+order.map((s,i)=>'<span style="width:'+Math.max(0,Math.min(100,s.score))+'%;background:'+colors[i%colors.length]+'"></span>').join("")+'</div>';
}
function tribunalTree(s){
 const receipt=s.receipts?.length?table([["Player"],["Credit",1],["Credited starts",1],["Points",1],["Value",1]],s.receipts.map(p=>[esc(p.player),fmt(p.fraction*100,0)+"%",fmt(p.starts,1),fmt(p.points,1),fmt(p.value,1)])):'<p class="mini muted">No eligible starts recorded in this holding interval.</p>';
 const flows=s.flows?.length?'<div class="tribunal-flows">'+s.flows.map(f=>'<div class="tribunal-flow"><small>'+esc(f.type)+' · '+esc(f.date.slice(0,10))+'</small><strong>'+esc(f.from.join(" + "))+'</strong><span>'+(f.to.length?'→ '+esc(f.to.join(" + ")):"Released")+'</span>'+(f.fraction!=null?'<small>'+fmt(f.fraction*100,0)+'% of downstream return attributed</small>':'')+(f.tradeId?'<a class="mini" href="'+tribunalHref(f.tradeId)+'">View subsequent trade →</a>':'')+'</div>').join("")+'</div>':'<p class="mini muted">No recorded onward deals in this holding window.</p>';
 return '<details class="tribunal-tree"><summary>'+esc(s.owner)+' · '+fmt(s.value,1)+' value points</summary><div class="tribunal-tree-body"><h4>Trade tree</h4>'+flows+'<h4>Production received</h4>'+receipt+(s.unrealizedPicks?.length?'<h4>Unrealized draft capital</h4><ul>'+s.unrealizedPicks.map(p=>'<li>'+esc(p.pick)+' · '+esc(p.reason)+' · '+fmt(p.fraction*100,0)+'% attribution · 0 realized value points</li>').join("")+'</ul>':'')+(s.flags?.length?'<p class="tribunal-warning"><strong>Unresolved:</strong> '+esc(s.flags.join(" · "))+'</p>':'')+(s.uncertain?.length?'<p class="mini muted">Estimation: '+esc(s.uncertain.join(" · "))+'</p>':'')+'</div></details>';
}
function tribunalCard(r,open=false){
 const tx=D.sync.transactions.find(t=>t.id===r.id),official=tribunalOfficial(r),winner=official?r.grade.winner:null,ungraded=r.status==="Not mature",heads=r.owners.map(esc).join(" vs. ");
 const title=winner?esc(winner)+" wins":official?"Even trade":ungraded?"Awaiting the two-year mark":esc(tribunalLabel(r));
 const assets=tx?'<div class="trade-receipts">'+tx.owners.map(o=>tradeReceipt(tx,o)).join("")+'</div>':"";
 const unrealizedCount=(r.sides||[]).reduce((n,s)=>n+(s.unrealizedPicks?.length||0),0);
 const primary=r.weightedGrade||r.grade;
 const notes=ungraded?'Eligible '+esc(r.matures.slice(0,10))+' — no official grade yet.':!official?'Observed returns only. No win or loss is counted.':r.marginSensitive?'Both models agree on the winner, but not the margin. The less severe verdict is used; displayed shares are from the weighted model.':r.status==="Estimated"?'Estimated allocation; both tested models agreed on winner and grade.':'Grade uses directly traceable assets; no mixed-package allocation needed.';
 return '<article class="card tribunal-deal" id="deal-'+esc(r.id)+'"><div class="tribunal-deal-top"><span class="eyebrow">'+esc(r.date.slice(0,10))+'</span><span class="tribunal-chip '+tribunalClass(r)+'">'+esc(tribunalLabel(r))+(r.status==="Estimated"?" · Est.":"")+'</span></div><h3>'+title+'</h3><p class="mini muted">'+heads+'</p>'+assets+(r.sides?.length?tribunalScores(r):"")+'<p class="mini muted">'+notes+'</p>'+(unrealizedCount?'<p class="mini muted">'+unrealizedCount+' unrealized pick'+(unrealizedCount===1?'':'s')+' credited with zero realized value within the grading window. See receipts for details.</p>':'')+
 (!ungraded?'<details class="tribunal-case"'+(open?" open":"")+'><summary>See trade trees &amp; receipts</summary><p class="mini muted">Holding window ends '+esc(r.end.slice(0,10))+'. Value scores compare positive starter points above the position benchmark. Shares are not market-value estimates.</p>'+(r.sides||[]).map(tribunalTree).join("")+(r.grade&&r.alternative&&r.status!=="High confidence"?'<p class="mini muted">Allocation checks: weighted model '+esc(primary.label)+(primary.winner?' ('+esc(primary.winner)+')':'')+' · equal-share model '+esc(r.alternative.label)+(r.alternative.winner?' ('+esc(r.alternative.winner)+')':'')+'.</p>':'')+'</details>':'')+
 (!open?'<p><a class="mini" href="'+tribunalHref(r.id)+'">Open individual trade →</a></p>':'')+'</article>';
}
function tribunalMethod(){
 return '<details class="card trade-coverage"><summary>How we grade trades</summary><p>Two years after a completed trade, count actual PHFFL starter points earned by each owner from the received assets. The window is shortened if a verified chapter-ending redraft resets rosters. We credit only full fantasy weeks within a holding interval and stop credit at a release or trade. No points are invented for bench players or undrafted picks.</p><p>Value points are positive points above the season’s 25th-percentile starter at that position. Each side’s score is its share of the total realized value. A gap below 20 value points or a winning share below 55% is a draw; 55–59% is close, 60–69% moderate, 70%+ a landslide.</p><p>Rookie picks are linked to actual selections. Later packages allocate fractional return using trailing 365-day starter value (25-point floor), and illustrative pick weights of 100 for round one, 40 for round two and 20 for later rounds. Equal-asset weighting is tested as a second model. A pick verified as unredeemed within the grading window contributes zero realized lineup value; the case file lists that unrealized draft capital separately. Missing or conflicting draft evidence still blocks a grade. Two-owner deals are graded when both models agree on the winner (or both call a draw). If the models differ on margin, the less severe verdict is used and marked Estimated; the displayed scores are weighted-model shares. Missing evidence, FAAB, multi-team cases and conflicting winners or win/draw outcomes remain excluded. The share measures realized lineup return, not dynasty market value or who will win in the future.</p><p>Win percentage = wins ÷ all graded deals (draws are not wins). Biggest robberies are landslides ranked by value-point gap, not raw share. Credited starts and points can be fractional in mixed-package trades.</p></details>';
}
function tribunalPage(id){
 const t=tribunalData(),trades=(D.sync?.transactions||[]).filter(r=>r.type==="trade");
 if(id){const r=tribunalResult(id),tx=trades.find(t=>t.id===id);return heading("THE PHFFL TRADE TRIBUNAL","Case file",r?r.owners.join(" vs. ")+" · "+r.date.slice(0,10):tx?tx.owners.join(" vs. ")+" · "+tx.date.slice(0,10):"This transaction has no Tribunal result yet.")+btn("← Trade Tribunal","#tribunal","outline")+(r?tribunalCard(r,true):tx?tradeTimelineItem(tx):"")+tribunalMethod()}
 const all=t?.deals||[],years=[...new Set(trades.map(r=>String(r.year)))].sort().reverse(),inYear=r=>state.tribunalYear==="all"||String(r.year)===state.tribunalYear;
 const relevantTrades=trades.filter(inYear),seasonCases=all.filter(inYear),relevant=seasonCases.filter(r=>state.tribunalConfidence!=="exact"||r.status==="High confidence"),mature=seasonCases.filter(r=>r.status!=="Not mature"),graded=relevant.filter(tribunalOfficial),exact=graded.filter(r=>r.status==="High confidence"),estimated=graded.filter(r=>r.status==="Estimated");
 const boards=tribunalLeaderboard(relevant);
 const biggest=boards.flatMap(o=>o.best?[{...o.best,owner:o.owner}]:[]).sort((a,b)=>b.gap-a.gap)[0];
 const robberyLink=x=>x?'<a href="'+tribunalHref(x.id)+'">'+Math.round(x.score)+'–'+(100-Math.round(x.score))+'</a><small>vs. '+esc(x.other)+'</small>':"—";
 const tableRows=boards.map((o,i)=>[i+1,ol(o.owner),'<strong>'+pct(o.w/o.n*100)+'</strong><small>'+o.n+' graded · '+o.estimated+' est.</small>',o.w+"–"+o.l+"–"+o.d,fmt(o.sum/o.n,1),o.landW+"–"+o.landL,robberyLink(o.best),robberyLink(o.worst)]);
 const names=[...new Set(trades.flatMap(r=>r.owners))].sort();
 const shown=relevantTrades.filter(tx=>{const r=tribunalResult(tx.id);return (state.tribunalOwner==="all"||tx.owners.includes(state.tribunalOwner))&&(
 state.tribunalView==="all"||state.tribunalView==="official"&&tribunalOfficial(r)||state.tribunalView==="mature"&&r&&r.status!=="Not mature"||state.tribunalView==="pending"&&!tribunalOfficial(r)&&r?.status!=="Not mature"||state.tribunalView==="young"&&r?.status==="Not mature")&&(state.tribunalGrade==="all"||tribunalOfficial(r)&&r.grade.label===state.tribunalGrade)}).sort((a,b)=>state.tribunalSort==="newest"?b.date.localeCompare(a.date):tribunalGap(tribunalResult(b.id)||{})-tribunalGap(tribunalResult(a.id)||{})||b.date.localeCompare(a.date));
 const stale=t&&t.status!=="verified"?'<p class="tribunal-warning">The latest grading refresh was unavailable. Showing retained results from '+esc(t.asOf?.slice(0,10)||"the previous archive")+'.</p>':!t?'<p class="mini muted">Grades are loading; the completed trade history is available below.</p>':"";
 const advanced='<details class="card trade-coverage tribunal-advanced"><summary>The owner verdicts · league-wide advanced rankings &amp; biggest robberies</summary><div class="controls">'+select("tribunalConfidence","Leaderboard evidence",[["all","Direct + stable estimates"],["exact","High confidence only"]],state.tribunalConfidence)+'</div><div class="tribunal-stat-grid">'+stat(graded.length,"Official grades",exact.length+" direct · "+estimated.length+" estimated",true)+stat(mature.length,"Eligible cases",mature.filter(r=>!tribunalOfficial(r)).length+" under review")+stat(seasonCases.filter(r=>r.status==="Not mature").length,"Still on the clock","Wait two years")+stat(biggest?fmt(biggest.gap,0):"—","Biggest robbery · value gap",biggest?biggest.owner+" over "+biggest.other:"No graded landslides")+'</div>'+
 (biggest?'<div class="tribunal-feature"><div><div class="eyebrow">BIGGEST FLEECING · SELECTED SEASONS</div><h2>'+esc(biggest.owner)+' over '+esc(biggest.other)+'</h2><p>'+fmt(biggest.gap,1)+' more realized value points · '+Math.round(biggest.score)+'–'+(100-Math.round(biggest.score))+'</p></div>'+btn("Inspect the evidence",tribunalHref(biggest.id),"maroon-btn")+'</div>':'')+
 '<p class="mini muted">Only official grades are counted. W–L–D = wins, losses, draws. Landslides = wins–losses. Swipe to see every column.</p>'+(tableRows.length?table([["Rank"],["Owner"],["Win %",1],["W–L–D"],["Avg score",1],["Landslides"],["Biggest steal"],["Worst fleecing"]],tableRows):'<p class="note">No eligible grades match the selected evidence filter.</p>')+'</details>';
 return heading("The PHFFL Trade Tribunal","Court is in session.","The trade ledger, chronological case files and the receipts behind the verdicts.")+
 stale+'<div class="controls">'+select("tribunalYear","Season",allYears(years),state.tribunalYear)+select("tribunalOwner","Owner",[["all","All owners"],...names.map(n=>[n,n])],state.tribunalOwner)+'</div>'+
 sec("Owner trade ledger",tradeLedger(relevantTrades,state.tribunalYear,state.tribunalOwner),'<button type="button" class="btn outline compact-jump" id="openTradeAdvanced">Advanced rankings ↓</button>')+
 sec("Trade timeline",'<div class="controls">'+select("tribunalView","Cases",[["all","All trades"],["official","Official grades"],["mature","All mature trades"],["pending","Under review"],["young","Not yet eligible"]],state.tribunalView)+select("tribunalGrade","Verdict",[["all","All verdicts"],["Draw","Draw"],["Close win","Close win"],["Moderate win","Moderate win"],["Landslide","Landslide"]],state.tribunalGrade)+select("tribunalSort","Sort",[["newest","Newest first"],["gap","Largest value gap"]],state.tribunalSort)+'</div><p class="mini muted">'+shown.length+' matching trades · Tap any trade to see trade trees &amp; receipts</p>'+
 (shown.length?tradeTimeline(shown.slice(0,state.tribunalLimit),tx=>tradeTimelineItem(tx),state.tribunalSort==="newest"):'<p class="note">No case files match these filters.</p>')+(shown.length>state.tribunalLimit?'<div class="buttons"><button class="btn" id="moreTribunal">Show more trades</button></div>':''))+
 advanced+tribunalMethod()+'<p class="note">Only Sleeper-era deals are evaluated. '+esc(t?.coverage?.draftPicks??0)+' draft selections linked to original picks. Updated '+esc(updatedTime(t?.asOf))+'. '+btn("Back to Trade Center","#transactions","outline")+'</p>';
}
let P=null, DH=null, PE=null;
Object.assign(state,{draftOwner:"all",draftYear:"all",draftTab:"rookie",draftAcquired:"all",draftQuery:"",draftGrade:"all"});
Object.assign(state,{playerQuery:"",playerEra:"all",playerPosition:"all",playerSort:"score",playerView:"hof",playerOutlook:"all",playerLimit:50,playerHofOwner:"all",playerHofExpanded:false});
const playerSum=seasons=>seasons.reduce((a,y)=>{for(const k of ["points","starts","w","l","t","postPoints","postStarts"])a[k]+=(y[k]||0);return a},{points:0,starts:0,w:0,l:0,t:0,postPoints:0,postStarts:0});
const playerYearMatches=y=>state.playerEra==="all"||(state.playerEra==="Pre-ESPN"?y<2010:state.playerEra==="ESPN"?y>=2010&&y<=2022:state.playerEra==="Sleeper"?y>=2023:String(y)===state.playerEra);
const selectedPlayerYears=p=>Object.values(p.seasons).filter(y=>playerYearMatches(y.year));
const playerHref=p=>"#player/"+encodeURIComponent(p.id);
const playerLink=p=>'<a class="owner-link" href="'+playerHref(p)+'">'+esc(p.name)+'</a>';
const hofMember=p=>P?.hallOfFame?.members.find(m=>m.id===p.id);
const hofCandidate=p=>P?.hallOfFame?.candidates.find(m=>m.id===p.id);
const hofOutlook=p=>P?.hallOfFame?.outlooks?.find(m=>m.id===p.id);
const outlookInfo={"first-ballot":{label:"1st ballot track",detail:"Elite PHFFL résumé; leading candidate for immediate induction once eligible."},lock:{label:"Likely lock",detail:"Strong established Hall résumé; projected eventual induction."},potential:{label:"Potential",detail:"Promising résumé or standout early-career production; further career achievements could make the Hall."},unlikely:{label:"Unlikely",detail:"Current résumé falls short of the projected Hall standard; future production could change this."},"too-early":{label:"Too early",detail:"Not enough PHFFL or NFL career evidence to make a meaningful prediction."},ballot:{label:"On ballot",detail:"Retired and eligible for official Hall consideration."},"below-minimum":{label:"Below minimum",detail:"Retired player who has not met the minimum PHFFL career requirements."},unverified:{label:"Status unknown",detail:"NFL career status could not be verified; no induction forecast is assigned."},inducted:{label:"Inducted",detail:"Official PHFFL Hall of Fame member."}};
const outlookOrder={inducted:7,"first-ballot":6,lock:5,potential:4,ballot:3,"too-early":2,unlikely:1,"below-minimum":0,unverified:-1};
const outlookBadge=(grade)=>outlookInfo[grade]?'<span class="outlook-badge outlook-'+esc(grade)+'" title="'+esc(outlookInfo[grade].detail)+'">'+esc(outlookInfo[grade].label)+'</span>':"—";

const hofBadge=p=>{const m=hofMember(p);return m?'<span class="hof-badge">HOF '+m.year+(m.track==="founding"?" · Founding era":"")+'</span>':""};
const legacyMarker=p=>p.legacy?.creditPoints?'<sup class="legacy-marker" title="Pre-ESPN NFL production estimate">*</sup>':"";
const nflEligibility=p=>p.nfl?.eligible?(p.nfl.explicitlyRetired?"Retired":"Out of NFL for 2+ completed seasons"):p.nfl?.eligibility==="active"?"Active NFL player · not eligible":p.nfl?.eligibility==="waiting_period"?"Recent NFL career · waiting period":p.nfl?.eligibility==="unverified"?"NFL career status unverified":"";

function playerVerdict(p){const m=hofMember(p),c=hofCandidate(p),o=hofOutlook(p);return m?"Hall of Fame · Class of "+m.year+(m.track==="founding"?" · Founding era":""):c?"Hall score "+fmt(c.score,1)+" / 100 · Rank "+c.rank:p.position==="D/ST"?"Team defense":o?outlookInfo[o.grade]?.label+" · Hall score "+fmt(o.score,1):nflEligibility(p)||"Not yet eligible for a Hall score";}
// The next class follows the last permanent induction rather than a hard-coded date.
function nextHallClass(H,championships,now=new Date()){
 const last=H?.classes?.at(-1);
 if(!Number.isInteger(last?.through))return '';
 const season=last.through+1,year=season+1;
 const seats=Number.isInteger(H.rules?.playersPerSeason)&&H.rules.playersPerSeason>0?H.rules.playersPerSeason:2;
 const champ=(championships||[]).some(c=>Number(c.season)===season);
 const januaryPassed=now.getFullYear()>year||(now.getFullYear()===year&&now.getMonth()>0);
 const when=champ?'Awaiting record verification':januaryPassed?'Awaiting season completion':'Expected early January '+year;
 const detail=champ?'The '+season+' championship is final. New inductees will be announced once the player archive is verified.':
  seats+' new Hall seats open after the '+season+' championship, pending record verification.';
 return '<section class="hof-next-class" aria-label="Next Hall of Fame induction"><div class="hof-next-label"><span class="eyebrow">Next induction</span><strong>Class of '+year+'</strong></div><div class="hof-next-detail"><strong>'+when+'</strong><p>'+detail+'</p></div></section>';
}
// The next ballot is a projection from verified careers, not an induction.
function nextHallBallot(H,players){
 const last=H?.classes?.at(-1),through=Number.isInteger(last?.through)?last.through+1:null;
 if(through===null)return {year:null,entries:new Map()};
 const inducted=new Set([...(H.registryMembers||H.members||[]),...(H.suspendedMembers||[])].map(m=>m.id));
 const candidates=new Map((H.candidates||[]).map(c=>[c.id,c]));
 const outlooks=new Map((Number.isInteger(H.outlookThrough)&&H.outlookThrough<=through?H.outlooks||[]:[]).map(o=>[o.id,o]));
 const entries=new Map();
 for(const p of players){
  const n=p.nfl,c=candidates.get(p.id),o=outlooks.get(p.id);
  if(inducted.has(p.id)||!["QB","RB","WR","TE","K"].includes(p.position)||!n||n.eligibility==="active"||n.eligibility==="unverified")continue;
  const waiting=n.eligibility==="waiting_period"&&Number.isInteger(n.lastSeason)&&n.lastSeason<=through-2;
  if(!n.eligible&&!waiting)continue;
  if(o?o.provisional!==false:!c)continue;
  const score=o?.score??c?.score;
  if(!Number.isFinite(score))continue;
  const s=playerSum(Object.values(p.seasons).filter(y=>y.year<=through));
  entries.set(p.id,{score,pending:!n.eligible,adjustedPoints:s.points+(p.legacy?.creditPoints||0),adjustedStarts:s.starts+(p.legacy?.creditGames||0)});
 }
 return {year:through+1,entries};
}
// Representation is independent of the induction score. Use only verified owner
// starter points through the frozen induction cutoff; future seasons cannot move a plaque.
// The archive's owner splits include postseason starts. Legacy NFL estimates are not owner evidence.
function hofRepresentation(p,member,defense=false){
 const through=Number(defense?member?.season:member?.through),ownerTotals=new Map();
 if(!p||!member||!Number.isInteger(through)||through<2005)return {owner:null,leader:null,rows:[],points:0,starts:0,legacyPoints:0,coverage:null,reason:"Missing induction or player evidence",close:false};
 let points=0,starts=0;
 for(const y of Object.values(p.seasons||{})){
  if(!Number.isInteger(y.year)||y.year>through||(defense&&y.year!==through))continue;
  points+=Math.round((Number(y.points)||0)*100);starts+=Number(y.starts)||0;
  for(const [owner,o] of Object.entries(y.owners||{})){
   if(!owner||!Number.isFinite(o.points)||!Number.isFinite(o.starts)||o.starts<=0)continue;
   const r=ownerTotals.get(owner)||{owner,cents:0,starts:0,wins:0,titles:0,seasons:[]};
   r.cents+=Math.round(o.points*100);r.starts+=o.starts;r.wins+=Number(o.w)||0;r.seasons.push({year:y.year,points:o.points});ownerTotals.set(owner,r);
  }
 }
 for(const t of p.titles||[])if(+t.year<=through&&(!defense||+t.year===through)&&ownerTotals.has(t.owner))ownerTotals.get(t.owner).titles++;
 const rows=[...ownerTotals.values()].sort((a,b)=>b.cents-a.cents||b.starts-a.starts||a.owner.localeCompare(b.owner)).map(r=>({...r,points:r.cents/100,pointShare:points>0?100*r.cents/points:null,startShare:starts>0?100*r.starts/starts:null,peakYear:r.seasons.slice().sort((a,b)=>b.points-a.points||a.year-b.year)[0]?.year}));
 const lead=rows[0]||null,next=rows[1],legacyPoints=defense?0:Math.max(0,Number(p.legacy?.creditPoints)||0),coverage=points>0?100*(points/100)/(points/100+legacyPoints):null;
 let reason="";
 if(!lead||points<=0||lead.cents<=0)reason="No positive documented starter-point evidence";
 else if(Math.abs(rows.reduce((n,r)=>n+r.cents,0)-points)>1||rows.reduce((n,r)=>n+r.starts,0)!==starts)reason="Owner splits do not reconcile with documented totals";
 else if(!defense&&(member.track==="founding"||legacyPoints>points/100))reason="Founding-era or majority estimated production cannot be attributed reliably";
 else if(next&&lead.cents===next.cents&&lead.starts===next.starts)reason="Exact tie in points and starts";
 return {owner:reason?null:lead?.owner||null,leader:lead,rows,points:points/100,starts,legacyPoints,coverage,reason,close:!!(next&&points>0&&(lead.cents-next.cents)/points<0.05),through};
}
function hofRepIndex(H,players,owners){
 const byId=new Map();for(const p of players||[])byId.set(p.id,p);for(const p of players||[])for(const id of p.aliases||[])if(!byId.has(id))byId.set(id,p);
 const individual=new Map(),defense=new Map(),counts=new Map((owners||[]).map(o=>[o.owner_name,{owner:o.owner_name,membership:o.membership_status,individual:0,defense:0}]));
 let pending=0,defensePending=0;
 const credit=(r,kind)=>{if(!r.owner)return false;const row=counts.get(r.owner)||{owner:r.owner,membership:"Historical",individual:0,defense:0};row[kind]++;counts.set(r.owner,row);return true};
 for(const m of H?.members||[]){const r=hofRepresentation(byId.get(m.id),m);individual.set(m.id,r);if(!credit(r,"individual"))pending++}
 for(const m of H?.defensiveLegends?.members||[]){const r=hofRepresentation(byId.get(m.id),m,true);defense.set(m.id+"/"+m.season,r);if(!credit(r,"defense"))defensePending++}
 return {individual,defense,counts:[...counts.values()].sort((a,b)=>b.individual-a.individual||b.defense-a.defense||a.owner.localeCompare(b.owner)),pending,defensePending};
}
const hofRepMatch=(r,filter)=>filter==="all"||filter==="pending"&&!r?.owner||r?.owner===filter;
const hofRepPct=n=>Number.isFinite(n)?fmt(n,2)+"%":"—";
const hofRepTeam=(r)=>D?.seasons?.find(s=>s.owner===r?.owner&&+s.season===r.peakYear)?.team_name?.trim()||"";
function hofRepLabel(r){
 if(!r?.owner)return '<span class="hof-rep-label pending">Needs review</span>'+(r?.leader?'<small>Documented leader: '+esc(r.leader.owner)+' · '+hofRepPct(r.leader.pointShare)+'</small>':"");
 return '<span class="hof-rep-label">'+esc(r.owner)+'</span><small>'+hofRepPct(r.leader.pointShare)+' of documented points'+(r.close?' · Close split':"")+'</small>';
}
function hofRepOptions(index,kind){
 const pending=kind==="defense"?index.defensePending:index.pending;
 return [["all","All owners"],["pending","Needs review ("+pending+")"],...index.counts.slice().sort((a,b)=>a.owner.localeCompare(b.owner)).map(r=>[r.owner,r.owner+" ("+r[kind]+")"])];
}
function hofRepLeaderboard(index){
 const total=index.individual.size,def=index.defense.size,counts=index.counts;
 const countButton=(r,kind)=>r[kind]?'<button type="button" class="hof-count-link" data-hof-owner="'+esc(r.owner)+'" data-hof-kind="'+kind+'" aria-label="View '+esc(r.owner)+' '+(kind==="individual"?"individual Hall of Famers":"defensive legends")+'">'+r[kind]+'</button>':'<span class="muted">0</span>';
 const visible=state.playerHofExpanded?counts:counts.slice(0,6);
 const rows=visible.map(r=>[ol(r.owner)+(r.membership!=="Current"?'<small class="muted">Former owner</small>':""),countButton(r,"individual"),countButton(r,"defense")]);
 return '<section class="hof-representation-board" aria-label="Hall of Fame franchise representation"><div class="hof-rep-heading"><div><h2>Franchise representation</h2><p>Every gold jacket has a home. Select an owner’s count to see their inductees.</p></div><div class="hof-rep-totals"><div><strong>'+(total-index.pending)+' / '+total+'</strong><small>Individual assigned</small></div><div><strong>'+(def-index.defensePending)+' / '+def+'</strong><small>D/ST assigned</small></div></div></div>'+
 table([["Owner"],["Individual",1],["D/ST",1]],rows).replace('class="tablewrap"','class="tablewrap hof-rep-table"')+
 '<div class="hof-rep-actions"><button type="button" class="btn outline" id="toggleHofOwners" aria-expanded="'+state.playerHofExpanded+'">'+(state.playerHofExpanded?"Show fewer owners":"Show all "+counts.length+" owners")+'</button>'+
 (index.pending?'<button type="button" class="btn outline" data-hof-owner="pending" data-hof-kind="individual">'+index.pending+' individual awaiting review</button>':"")+
 (index.defensePending?'<button type="button" class="btn outline" data-hof-owner="pending" data-hof-kind="defense">'+index.defensePending+' defensive awaiting review</button>':"")+'</div>'+
 '<details class="methodology"><summary>How representation is assigned</summary><p>One inductee, one owner: the largest share of documented PHFFL starting-lineup fantasy points through the induction cutoff (regular season and postseason). Starts break exact point ties; a tie in both goes to review. Points shares below 50% can still lead a split career. A lead under five percentage points is flagged as close. Wins, championship rosters and historical team names are context, not additional votes. Future seasons do not change an existing assignment; historical corrections may.</p><p>Founding-era ballot inductees, or those whose unassigned 2005–2009 estimated point credit exceeds verified points, are excluded from official owner counts pending review; the documented leader is shown for transparency. Estimated NFL points are never attributed to any owner. Point shares measure recorded PHFFL production, not the five-factor Hall score; recovered lineups can be incomplete. Defensive legends count separately: owner attribution uses the documented points in that inducted defense-season including postseason (owner splits are not separated by phase), while induction itself is still based on regular-season performance.</p></details></section>';
}
function hofRepProfile(p,member){
 if(!member)return "";
 const r=hofRepresentation(p,member),head=r.owner?'<strong>'+ol(r.owner)+'</strong> · '+hofRepPct(r.leader.pointShare)+' of documented points':'<strong>Needs representation review</strong>';
 const team=hofRepTeam(r.leader),best=r.leader?'<p class="mini muted">'+(r.owner?"Highest-scoring season with this owner: ":"Leading documented owner: "+esc(r.leader.owner)+" · ")+r.leader.peakYear+(team?" · "+esc(team):"")+'</p>':"";
 const rows=r.rows.map(o=>[ol(o.owner)+(o.owner===r.owner?'<small class="gold">Representing owner</small>':o.owner===r.leader?.owner?'<small class="muted">Documented leader</small>':""),fmt(o.points),hofRepPct(o.pointShare),o.starts,hofRepPct(o.startShare),o.wins,o.titles,o.seasons.map(y=>y.year).sort((a,b)=>a-b).join(", ")]);
 return sec("Hall of Fame representation",'<div class="hof-rep-profile"><div class="eyebrow">FRANCHISE ON THE PLAQUE</div><h3>'+head+'</h3>'+best+(r.close?'<p class="mini">Close split: the two leading owners are within five percentage points.</p>':"")+(r.reason?'<p class="note">'+esc(r.reason)+'. No official owner credit until reviewed.</p>':"")+'</div>'+
 (rows.length?table([["Owner"],["Points",1],["Point share",1],["Starts",1],["Start share",1],["Wins",1],["Ships",1],["Seasons"]],rows):'<p class="note">No documented owner points available.</p>')+
 '<p class="mini muted">Through '+esc(r.through??member.through)+' · '+fmt(r.points)+' documented starter points (all games). Shares are based only on verified points and starts'+(r.legacyPoints>0?'; '+fmt(r.legacyPoints)+' Hall-only estimated legacy points have no verified owner ('+hofRepPct(r.coverage)+' of the adjusted points are documented)':'')+'. Championship rosters are shown for context, not weighted. Representation is distinct from the Hall score.</p>');
}

function defensiveLegendsList(H){
 return (H?.defensiveLegends?.members||[]).slice().sort((a,b)=>b.points-a.points||b.ppg-a.ppg||a.season-b.season);
}
function defensiveLegendCard(m,representation=null){
 const p=P?.players.find(p=>p.id===m.id||p.aliases?.includes(m.id));
 const name=p?playerLink({...p,name:m.name}):esc(m.name);
 const rep=representation&&typeof representation==="object"?representation:hofRepresentation(p,m,true);
 const meter=(label,value,threshold)=>'<div class="defense-meter"><div><span>'+label+'</span><strong>'+fmt(value,1)+'th percentile</strong></div><div class="bar"><span style="width:'+Math.min(100,Math.max(0,value))+'%"></span><i style="left:'+threshold+'%" aria-hidden="true"></i></div></div>';
 const champion=m.championship?'<div class="defense-ring"><span class="defense-ring-icon" aria-hidden="true"></span><div><strong>PHFFL champion</strong>'+(m.championOwner?'<small>'+ol(m.championOwner)+'</small>':"")+'<small>+ '+m.bonus+' percentile-point eligibility bonus'+(m.titleGameStarter?' · Winning title-game starter':"")+'</small></div></div>':"";
 return '<article class="defense-plaque"><div class="defense-plaque-top"><span class="defense-season">'+m.season+'</span><span class="hof-badge">Class of '+m.inductionYear+'</span></div><h3>'+name+'</h3><div class="defense-representation">'+hofRepLabel(rep)+'</div><div class="defense-numbers"><div><strong>'+fmt(m.points,1)+'</strong><small>REG. SEASON POINTS</small></div><div><strong>'+fmt(m.ppg,1)+'</strong><small>POINTS PER START</small></div><div><strong>'+m.starts+'</strong><small>REG. STARTS</small></div></div>'+meter("Total points",m.pointsPercentile,m.threshold)+meter("Points per start",m.ppgPercentile,m.threshold)+'<p class="mini muted">Required: '+m.threshold+'th percentile in both · '+m.population+' qualifying seasons on the induction ballot.</p>'+champion+(m.owners?.length?'<p class="mini muted defense-owners">Started by '+m.owners.map(ol).join(", ")+'</p>':"")+'</article>';
}
function defensiveWing(H){
 const d=H?.defensiveLegends,index=hofRepIndex(H,P?.players,D?.owners),all=defensiveLegendsList(H),rows=all.filter(m=>hofRepMatch(index.defense.get(m.id+"/"+m.season),state.playerHofOwner)),through=d?.through;
 return sec("Defensive Legends",'<div class="defense-intro"><div><h3>Great defenses. Immortal seasons.</h3><p>One franchise, one legendary season. A separate wing of the Hall of Fame, with permanent induction and no impact on individual player seats.</p></div><div class="defense-count"><strong>'+all.length+'</strong><span>DEFENSIVE LEGENDS</span></div></div>'+
 '<div class="grid three defense-rules">'+stat("90th","Total points percentile")+stat("90th","Points per start percentile")+stat("8+","Regular-season starts")+'</div>'+
 '<p class="note"><strong>Championship bonus:</strong> A defense on the PHFFL championship roster that season needs only the 85th percentile in both metrics. Starting in the winning title game earns special recognition, not an additional bonus.</p>'+
 (Number.isInteger(through)?'<p class="mini muted">Verified completed seasons, 2010–'+through+' · '+d.population+' qualifying franchise-seasons. Induction percentiles are frozen at the time of selection.</p>':'<p class="note">Awaiting verification of the completed-season archive.</p>')+
 '<div id="hof-filter-results" class="controls hof-defense-filter">'+select("playerHofOwner","Representing owner",hofRepOptions(index,"defense"),state.playerHofOwner)+'</div><p class="mini muted">'+rows.length+' of '+all.length+' defensive legends · Owner share includes all documented games in the inducted season.</p>'+
 (rows.length?'<div class="defense-grid">'+rows.map(m=>defensiveLegendCard(m,index.defense.get(m.id+"/"+m.season))).join("")+'</div>':'<div class="empty">'+(all.length?"No defensive legends match this owner.":"No defensive seasons have been inducted yet.")+'</div>')+
 '<details class="methodology"><summary>How Defensive Legends are selected</summary><p>Each franchise-season is evaluated independently using documented PHFFL regular-season starts, not NFL totals or postseason points. Only seasons with at least eight regular-season starts enter the comparison pool. Both points and points-per-start percentiles must meet the threshold (ties use midrank; eligibility is decided before rounding). A championship roster confers a five-percentile-point threshold reduction, whether or not the defense started the title game. The inaugural class compares all recovered completed seasons; each new completed season is evaluated against that season and all earlier qualifying franchise-seasons. All qualifying defenses are inducted; there is no annual quota. Inductions are permanent, even if later defenses surpass their scores. There are no estimated pre-2010 seasons.</p></details>');
}
function playersPage(){
 if(!P)return heading("The PHFFL player archive","Player Hall of Fame","The historical player archive is loading.")+'<div class="note">Refresh if the player data does not appear.</div>';
 const H=P.hallOfFame,cov=P.coverage,esp=cov.filter(c=>c.source==="ESPN"),sl=cov.filter(c=>c.source==="Sleeper"),covTotal=c=>c.reduce((a,x)=>a+x.recovered,0),covExpected=c=>c.reduce((a,x)=>a+x.expected,0),seasons=[...new Set([...cov.map(c=>c.year),...P.players.flatMap(p=>p.titles.map(t=>t.year))])].sort((a,b)=>b-a);
 const members=new Map((H?.members||[]).map(m=>[m.id,m])),candidates=new Map((H?.candidates||[]).map(m=>[m.id,m])),outlooks=new Map((H?.outlooks||[]).map(m=>[m.id,m]));
 const representation=hofRepIndex(H,P.players,D.owners);
 const isActive=p=>p.nfl?.eligibility==="active";
 const ballot=nextHallBallot(H,P.players),isBallot=state.playerView==="eligible";
 const showOutlook=state.playerView!=="hof"&&!isBallot;
 const all=P.players.map(p=>{
  const member=members.get(p.id),candidate=candidates.get(p.id),outlook=outlooks.get(p.id);
  return {p,s:playerSum(selectedPlayerYears(p)),titles:p.titles.filter(t=>playerYearMatches(t.year)).length,score:isBallot?ballot.entries.get(p.id)?.score:candidate?.score??outlook?.score,member,outlook,grade:member?"inducted":outlook?.grade??(candidate?"ballot":null)};
 }).filter(x=>x.s.starts>0||x.titles>0||state.playerEra==="all"&&x.member);
 const opts=[["score","Hall score"],...(showOutlook?[["outlook","Hall outlook"]]:[]),["points","Fantasy points"],["titles","Championships won"],["starts","Starts"],["wins","Wins"],["average","Points per start (20+ starts)"],["best","Best week"]];
 const scores=x=>({score:x.score??-Infinity,outlook:outlookOrder[x.grade]??-Infinity,points:x.s.points,starts:x.s.starts,wins:x.s.w,average:x.s.starts>=20?x.s.points/x.s.starts:-Infinity,best:Math.max(...selectedPlayerYears(x.p).map(y=>y.best?.points??-Infinity)),titles:x.titles}[state.playerSort]??x.s.points);
 const ballotTie=(a,b)=>{const x=ballot.entries.get(a.p.id),y=ballot.entries.get(b.p.id);return isBallot&&x&&y?y.adjustedPoints-x.adjustedPoints||y.adjustedStarts-x.adjustedStarts||a.p.id.localeCompare(b.p.id):0};
 const q=state.playerQuery.trim().toLowerCase(),filtered=all.filter(({p,member,grade})=>(state.playerView!=="hof"||member&&hofRepMatch(representation.individual.get(member.id),state.playerHofOwner))&&(state.playerView!=="active"||isActive(p))&&(!isBallot||ballot.entries.has(p.id))&&(!showOutlook||state.playerOutlook==="all"||state.playerOutlook===grade)&&(!q||p.name.toLowerCase().includes(q))&&(state.playerPosition==="all"||p.position===state.playerPosition)).filter(x=>state.playerSort!=="average"||x.s.starts>=20).sort((a,b)=>scores(b)-scores(a)||(b.score??-1)-(a.score??-1)||ballotTie(a,b)||b.s.points-a.s.points||a.p.name.localeCompare(b.p.name));
 const rosterCount=P.players.length,activeCount=P.players.filter(isActive).length;
 const induction=H?.classes?.at(-1),memberCount=members.size;
 const tabs='<div class="player-tabs" role="group" aria-label="Player list">'+[["hof","Hall of Fame",memberCount],["eligible","Eligible players",ballot.entries.size],["all","All players",rosterCount],["active","Active players",activeCount],["defense","Defensive Legends",H?.defensiveLegends?.members.length||0]].map(([id,label,n])=>'<button type="button" data-player-view="'+id+'" class="'+(state.playerView===id?"selected":"")+'" aria-pressed="'+(state.playerView===id)+'">'+label+' <span>'+n.toLocaleString()+'</span></button>').join("")+'</div>';
 if(state.playerView==="defense")return heading("LEGENDS OF THE PHFFL","Player Hall of Fame","The players and defenses that made PHFFL history.")+'<div class="player-toolbar">'+tabs+'</div>'+defensiveWing(H);
 const forecastMethod='<details class="methodology"><summary>How career outlooks work</summary><p>Players with documented starts at eligible positions receive a current career score through the latest verified season/week, using the same five weighted Hall criteria and positional comparisons against established careers. Under-40-start CVs are provisional; no NFL or PHFFL future stats are invented. The outlook is a rule-based estimate, not a probability or an official ballot result. For inductees, the current general career score is distinct from the permanent induction score.</p><div class="outlook-key">'+[["first-ballot","85+ score and 80+ starts"],["lock","75+ score and 55+ starts"],["potential","60+ score and 25+ starts, or promising early-career peak and sufficient starts"],["too-early","Not enough evidence to make a meaningful estimate"],["unlikely","Established or recently ended career that falls below the other thresholds"]].map(([g,copy])=>'<div>'+outlookBadge(g)+'<span>'+esc(copy)+'</span></div>').join("")+'</div><p>Early-career exception: within the first four NFL seasons, 12+ PHFFL starts and an 85th-percentile peak earn potential; within five NFL seasons, 20+ starts, score 45+ and a 65th-percentile peak also qualify. Otherwise the model labels careers with 40+ starts, five or more NFL seasons, or a recent NFL career ending as unlikely, and shorter careers too early. An active player can never be inducted, regardless of grade. Scores and outlooks update when league data refreshes.</p></details>';
 const methodology='<details class="methodology"><summary>How the Hall of Fame is decided</summary><p>The target is two Hall of Famers per completed PHFFL season. Only players whose NFL careers have ended are eligible: a confirmed retirement in the NFL player directory, or at least two completed seasons away from the NFL with no current roster or current-season appearance. Players whose status cannot be verified are held off the individual ballot; team defenses have a separate season-level Defensive Legends wing. Inductions are permanent, but a player who returns to the NFL is temporarily hidden from the retired-player roll. A minimum of 40 documented starts is normally required.</p><div class="weight-list">'+[["Career points, positional percentile",45],["Peak: three best seasons vs. same-position peers that year",25],["Longevity, positional starts percentile",15],["Championship rosters (three titles = full credit)",10],["Win percentage in documented starts",5]].map(([n,w])=>'<div><span>'+esc(n)+'</span><strong>'+w+'%</strong><div class="bar"><span style="width:'+w+'%"></span></div></div>').join("")+'</div><p><strong>* Pre-ESPN legacy credit (2005–2009):</strong> Because league lineups are missing, the Hall formula credits 60% of NFL standard fantasy production and games played in fantasy-relevant seasons (at least eight NFL games; top 24 QB, 36 RB, 48 WR, 18 TE and 18 K per season). This is a Hall-only estimate, not actual PHFFL points or starts. Peak scoring can also use those NFL positional ranks. A founding-era player may qualify with at least five documented PHFFL starts, two qualifying NFL seasons and 40 combined documented/estimated games. No wins, owners or titles are guessed.</p><p><strong>Founding-era selections:</strong> Five seats in the inaugural class (one for each missing season) go to qualifying veterans not otherwise inducted, ranked by pre-ESPN positional NFL career-production percentile (70%) and best three seasonal ranks (30%). All other seats use the general Hall score; new seats open as seasons finish. The NFL career directory and historical statistics are from <a href="https://nflreadr.nflverse.com/reference/load_players.html" target="_blank" rel="noopener">nflverse</a> and <a href="https://nflreadr.nflverse.com/reference/load_player_stats.html" target="_blank" rel="noopener">weekly player statistics</a>.</p><p>Documented peak seasons need six or more starts; fewer than three qualifying seasons earn proportionally less peak credit. Championship credits and records reflect recovered PHFFL lineups only.</p></details>';
 const watch=P.nflHistory?.unverifiedEarlyStars?.length?'<details class="methodology"><summary>Founding-era stars we cannot yet verify in the PHFFL</summary><p>These players were productive NFL fantasy options from 2005–2009, but we have no matched PHFFL player-level evidence. They are not inductees or credited with league statistics. Recognize a player from the early drafts? Tell the commissioner.</p>'+table([["Player"],["Position"],["NFL fantasy points",1]],P.nflHistory.unverifiedEarlyStars.map(p=>[esc(p.name),esc(p.position),fmt(p.points)]))+'</details>':"";
 const cols=isBallot?[["Player"],["Hall score",1],["Eligibility"],["Championships won",1]]:showOutlook?[["Player"],["Hall score",1],["Hall outlook"],["Championships won",1]]:[["Player"],["Championships won",1],["Hall score",1]];
 const list=filtered.length?table([...cols,["Verified points",1],["Legacy point credit*",1],["Starts",1],["W–L–T"],["PPG",1],["Title-game starts",1]],filtered.slice(0,state.playerLimit).map(({p,s,titles,score,member,outlook,grade},i)=>{
  const name='<div class="player-cell"><small class="player-rank">'+(i+1)+'</small><div>'+playerLink(p)+legacyMarker(p)+'<small>'+esc(p.position||"Position unknown")+(hofBadge(p)?' · '+hofBadge(p):showOutlook&&isActive(p)?' · Active':"")+'</small>'+(state.playerView==="hof"&&member?'<div class="hof-rep-cell">'+hofRepLabel(representation.individual.get(member.id))+'</div>':"")+'</div></div>';
  const ring=titles?'<strong class="gold">'+titles+'</strong>':"0";
  const sc=score!=null?fmt(score,1)+(member?.track==="founding"?'<small>Founding ballot: '+fmt(member.score,1)+'</small>':showOutlook&&outlook?.provisional?'<small>Provisional</small>':""):"—";
  const eligibility=isBallot?(ballot.entries.get(p.id).pending?'<span class="outlook-badge outlook-ballot">After season ends</span>':'<span class="outlook-badge outlook-ballot">Eligible</span>'):"";
  return [...(isBallot?[name,sc,eligibility,ring]:showOutlook?[name,sc,outlookBadge(grade),ring]:[name,ring,sc]),s.starts?fmt(s.points):"—",p.legacy?.creditPoints&&state.playerEra==="all"?fmt(p.legacy.creditPoints):"—",s.starts?s.starts:"—",s.starts?s.w+"–"+s.l+(s.t?"–"+s.t:""):"—",s.starts?fmt(s.points/s.starts):"—",p.titleStarts.filter(playerYearMatches).length];
 })).replace('class="tablewrap"','class="tablewrap player-table" tabindex="0" role="region" aria-label="Scrollable player statistics table"'):'<div class="empty">No players match these filters. <button type="button" class="btn outline" id="resetPlayers">Reset filters</button></div>';
 return heading("LEGENDS OF THE PHFFL","Player Hall of Fame","The men who carried our teams, broke our hearts and made us look like geniuses on draft day.")+
 '<section class="hof-hero"><div><div class="eyebrow">THE GOLD JACKET CLUB'+(induction?' · EST. '+H.classes[0].year:"")+'</div><h2>'+memberCount+' legends. One Hall.</h2><p>'+ (H?(H.completedSeasons||H.through-2004)+' completed seasons · '+(H.target||memberCount)+' individual Hall seats · retired players only.':'The induction formula is awaiting a complete verified archive.')+'</p></div><div class="hof-emblem" aria-hidden="true"><span>PHFFL</span><strong>HOF</strong><small>THE GOLD JACKET CLUB</small></div></section>'+nextHallClass(H,D.championships)+
 '<div class="player-toolbar">'+tabs+'<div class="player-search">'+search("playerQuery","Find any player",state.playerQuery,"Adrian Peterson, Peyton Manning…")+'</div></div>'+(state.playerView==="hof"?hofRepLeaderboard(representation):"")+
 '<div id="hof-filter-results" class="controls player-filters">'+(state.playerView==="hof"?select("playerHofOwner","Representing owner",hofRepOptions(representation,"individual"),state.playerHofOwner):"")+select("playerEra","Era / season",[["all","All recovered seasons"],["Pre-ESPN","Pre-ESPN title records"],["ESPN","ESPN years"],["Sleeper","Sleeper years"],...seasons.map(y=>[y,y])],state.playerEra)+select("playerPosition","Position",[["all","All positions"],...["QB","RB","WR","TE","K","D/ST"].map(p=>[p,p])],state.playerPosition)+select("playerSort","Sort by",opts,state.playerSort)+(showOutlook?select("playerOutlook","Hall outlook",[["all","All outlooks"],...Object.entries(outlookInfo).filter(([g])=>state.playerView!=="active"||["first-ballot","lock","potential","unlikely","too-early"].includes(g)).map(([g,x])=>[g,x.label])],state.playerOutlook):"")+'</div>'+
 '<div class="player-results"><h2>'+(state.playerView==="hof"?"The Hall of Fame roll":isBallot?(ballot.year?"Class of "+ballot.year+" · Eligible players":"Next class · Eligible players"):state.playerView==="active"?"Future Hall of Famers?":"Career leaderboard")+'</h2><p class="mini muted">'+filtered.length.toLocaleString()+' results · Showing '+ Math.min(filtered.length,state.playerLimit)+' · Tap a name for career details</p></div>'+
 (isBallot?'<p class="mini muted">Players who meet the Hall requirements now or will complete the two-season waiting period by the next class, based on the latest verified records. Existing inductees are excluded. Hall scores reflect full careers and rankings may change before induction.</p>':showOutlook?'<p class="mini muted">Career outlooks are projections, not official inductions. Active résumés include verified current-season starts; scores always reflect the full career, even when filtering season statistics.</p>':"")+
 '<p class="mobile-only mini muted">Swipe the table to see every statistic.</p>'+list+
 (filtered.length>state.playerLimit?'<div class="buttons"><button class="btn" id="morePlayers">Show more players</button></div>':"")+
 '<p class="mini muted">Championships won = appearances on the league champion’s season-ending roster or commissioner-confirmed roster membership; title-game starts = appearances in the documented winning starting lineup. Career points reflect only verified PHFFL starts. * Legacy credit is a separate estimate from 2005–2009 NFL stats, used only for Hall scoring.</p>'+methodology+forecastMethod+watch+
 sec("Historical coverage",'<div class="grid three">'+stat(covTotal(esp).toLocaleString()+" / "+covExpected(esp).toLocaleString(),"ESPN team lineups","2010–2022")+stat(covTotal(sl).toLocaleString()+" / "+covExpected(sl).toLocaleString(),"Sleeper team lineups","2023 onward")+stat(cov.reduce((n,c)=>n+c.exact,0).toLocaleString(),"Exactly reconciled lineups",cov.reduce((n,c)=>n+c.partial,0)+" partial lineups")+'</div><details class="methodology"><summary>See coverage by season</summary>'+table([["Year"],["Platform"],["Recovered",1],["Expected",1],["Exact",1],["Partial",1]],cov.map(c=>[c.year,esc(c.source),c.recovered,c.expected,c.exact,c.partial]))+'<p class="mini muted">Exact = recovered points match the archived team score. Partial = archived starters do not fully reconcile; no missing points are invented. No player box scores were recovered for 2005–2009. Cross-platform IDs and unique, same-position adjacent-era names link identities; ambiguous records remain separate.</p></details>');
}
// Show the live five-factor résumé for every scored career, not just forecasts.
// A permanent induction (especially a founding ballot) is a distinct historical score.
function playerHallScore(p,member,outlook){
 const permanent=member||P?.hallOfFame?.registryMembers?.find(m=>m.id===p.id)||P?.hallOfFame?.suspendedMembers?.find(m=>m.id===p.id);
 const isRetired=outlook?.status==="retired"||outlook?.status==="inactive_two_seasons";
 const title=permanent||isRetired||!outlook?"Hall of Fame score breakdown":"Hall of Fame outlook";
 if(!outlook||!Number.isFinite(outlook.score)||!outlook.components){
  if(p.position==="D/ST"){const legends=defensiveLegendsList(P?.hallOfFame).filter(m=>m.id===p.id||p.aliases?.includes(m.id));return sec("Defensive Legends",'<p class="note">Team defenses do not receive a Hall score under the individual formula. Instead, exceptional franchise-seasons are inducted permanently in the Defensive Legends wing.</p>'+(legends.length?'<div class="defense-grid">'+legends.map(defensiveLegendCard).join("")+'</div>':'<p class="mini muted">No inducted defensive seasons for this franchise.</p>'));}
  const reason=!["QB","RB","WR","TE","K"].includes(p.position)?"This position does not qualify for the individual Hall of Fame.":"Not enough documented PHFFL starting-lineup evidence is available to calculate a Hall score.";
  return sec(title,'<p class="note">'+esc(reason)+'</p>');
 }
 const grade=permanent?"inducted":outlook.grade;
 const detail=permanent?(member?"Official PHFFL Hall of Fame member · Class of "+permanent.year+".":"Permanent Hall of Fame member · Class of "+permanent.year+". Temporarily off the retired-player roll."):outlookInfo[grade]?.detail||"";
 const historical=permanent?(permanent.track==="founding"?
  "Permanent founding-era induction score: "+fmt(permanent.score,1)+" / 100. That separate ballot used 70% early-career positional NFL production and 30% best-three early-season ranks; the five bars above show the current general career formula, not the founding ballot.":
  "Permanent induction score: "+fmt(permanent.score,1)+" / 100. The breakdown above recalculates the general career score using the latest verified career records and positional comparisons; it may differ from the frozen induction score. Induction is permanent."):
  isRetired?"The bars show the current general career score, recalculated from verified records and positional comparisons. An official completed-season ballot score may differ; eligibility does not guarantee induction.":
  "This is a current résumé score based on verified PHFFL results, not an eligibility decision or a future-points forecast. Active players cannot be inducted.";
 const provisional=outlook.provisional?"Provisional résumé: the minimum career requirements have not yet been met. ":"";
 const legacy=p.legacy?.creditPoints?" Includes the separately labeled pre-ESPN legacy credit where applicable.":"";
 const weights=[["Career points","career",45],["Peak performance","peak",25],["Longevity","longevity",15],["Championships","titles",10],["Winning record","winning",5]];
 return sec(title,'<div class="outlook-profile"><div><div class="eyebrow">CURRENT CAREER SCORE</div><div class="outlook-score">'+fmt(outlook.score,1)+'<small> / 100</small></div>'+outlookBadge(grade)+'<p>'+esc(detail)+'</p></div><div class="weight-list">'+weights.map(([name,key,max])=>'<div><span>'+name+'</span><strong>'+fmt(outlook.components[key],1)+' / '+max+'</strong><div class="bar"><span style="width:'+Math.max(0,Math.min(100,outlook.components[key]/max*100))+'%"></span></div></div>').join("")+'</div></div><p class="note">'+esc(provisional+historical+legacy)+'</p>');
}
// Use the earliest dated evidence, never a later redraft or waiver as a player's original entry.
function playerLeagueEntry(p,playerData=P,history=DH,leagueData=D,entryData=PE){
 const norm=x=>String(x||"").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g,"");
 const pos=x=>x==="DEF"?"D/ST":x==="HB"?"RB":x;
 const ids=new Set([p.id,...(p.aliases||[])]), candidates=[];
 const nameMatch=(name,position)=>norm(name)===norm(p.name)&&(!position||pos(position)===pos(p.position))&&playerData?.players?.filter(v=>norm(v.name)===norm(name)&&(!position||pos(v.position)===pos(position))).length===1;
 const match=x=>x.playerId?ids.has(String(x.playerId)):nameMatch(x.name,x.position);
 const add=(v)=>{if(Number.isFinite(Number(v.year))&&Number(v.year)>0)candidates.push({...v,year:Number(v.year)})};
 const live=playerData?.rookieDraft,snapshot=history?.rookieSnapshot,rookies=live?.historicalGradesVersion===3&&live.picks?.length?live:snapshot||live;
 for(const x of rookies?.picks||[])if(match(x)){
  const unconfirmed=x.draftStatus==="unconfirmed"||x.archiveOnly;
  add({...x,method:unconfirmed?"unconfirmed":"rookie",order:unconfirmed?0.7:0,estimated:!!x.orderReconstructed||!!x.orderUnknown});
 }
 for(const b of history?.boards||[])for(const x of b.picks||[])if(x.position!=="Pick right"&&x.owner&&match(x)){
  add({...x,year:b.year,method:b.type==="expansion"?"expansion":"startup",order:0.2});
 }
 const stored=(field)=>[...ids].map(id=>entryData?.[field]?.[id]).filter(Boolean).sort((a,b)=>a.year-b.year||(a.week??0)-(b.week??0))[0];
 const roster=p.firstRoster||stored("firstRosters");
 if(roster)add({...roster,method:"roster",order:0.8});
 const start=p.firstStart||stored("firstStarts");
 if(start)add({...start,method:"start",order:Number(start.week)||1});
 else{
  const first=Object.values(p.seasons||{}).sort((a,b)=>a.year-b.year)[0];
  if(first){const owners=Object.keys(first.owners||{});add({year:first.year,owner:owners.length===1?owners[0]:null,owners,method:"season",order:0.9})}
 }
 const txMatch=x=>ids.has("s:"+x.playerId)||ids.has(String(x.playerId))||(!x.playerId&&nameMatch(x.player));
 for(const tx of leagueData?.sync?.transactions||[]){
  const adds=(tx.adds||[]).filter(txMatch),drops=(tx.drops||[]).filter(txMatch);
  for(const drop of drops)if(drop.owner)add({year:tx.year,week:tx.week,owner:drop.owner,method:"departure",date:tx.date,order:(Number(tx.week)||0)+0.15});
  for(const x of adds)if(x.owner&&tx.type!=="trade")add({year:tx.year,week:tx.week,owner:x.owner,date:tx.date,method:tx.type==="waiver"?"waiver":"free_agent",order:(Number(tx.week)||0)-0.1});
  for(const x of adds)if(x.owner&&tx.type==="trade"&&!drops.length)add({year:tx.year,week:tx.week,owner:x.owner,date:tx.date,method:"trade",order:(Number(tx.week)||0)+0.2});
 }
 for(const x of p.titles||[])if(x.owner)add({year:x.year,owner:x.owner,team:x.team,method:"title",order:99});
 return candidates.sort((a,b)=>a.year-b.year||a.order-b.order||String(a.date||"").localeCompare(String(b.date||"")))[0]||null;
}
function playerEntrySection(p){
 const e=playerLeagueEntry(p);
 if(!e)return sec("League entry",'<p class="note">Original acquisition not documented in the available PHFFL archive.</p>');
 const labels={rookie:e.estimated?"Reconstructed rookie draft":"Rookie draft",startup:"Startup / redraft",expansion:"Expansion draft",unconfirmed:"Unconfirmed rookie acquisition",waiver:"Waiver claim",free_agent:"Free-agent pickup",trade:"Trade acquisition",departure:"Recorded roster departure",roster:"Documented roster",start:"First documented start",season:"Earliest documented season",title:"Championship roster"};
 const isDraft=["rookie","startup","expansion"].includes(e.method);
 const pick=isDraft&&e.pick!=null?" · "+(e.round?"Round "+e.round+", ":"")+"Pick "+e.pick+" overall":isDraft?" · Pick order unknown":"";
 const week=!isDraft&&e.week!=null&&Number(e.week)>0?" · Week "+e.week:"";
 const owners=e.owner?[e.owner]:e.owners||[];
 const teamFor=owner=>D?.seasons?.find(s=>Number(s.season)===e.year&&s.owner===owner)?.team_name||(owner===e.owner&&e.team!==owner?e.team:null);
 const teamNames=owners.map(owner=>{const team=teamFor(owner);return (team?'<strong>'+esc(team)+'</strong> · ':"")+ol(owner)}).join("<br>");
 const knownStart=p.firstStart||PE?.firstStarts?.[p.id]||(p.aliases||[]).map(id=>PE?.firstStarts?.[id]).find(Boolean);
 const firstOwnerNote=!owners.length&&knownStart?.owner?'<p class="mini">First documented starter: '+ol(knownStart.owner)+' · '+knownStart.year+', Week '+knownStart.week+'</p>':"";
 const notes={rookie:e.estimated?"Historical pick order is reconstructed or incomplete.":"Recorded in the PHFFL rookie draft archive.",startup:"Earliest documented draft appearance; this league-wide reset does not establish that the player had never played in PHFFL before.",expansion:"Earliest documented expansion selection; prior roster history may be missing.",unconfirmed:"Roster evidence survives, but a rookie draft pick or waiver acquisition cannot be verified.",waiver:"Earliest documented waiver claim; earlier roster history may be missing.",free_agent:"Earliest documented free-agent pickup; earlier roster history may be missing.",trade:"Earliest documented trade acquisition; original team is not verified.",departure:"This owner already held the player when the first recorded move occurred; initial acquisition is unknown.",roster:"On the documented 2010 roster; original acquisition method is unknown.",start:"First verified starting lineup, not necessarily the original acquisition or first roster.",season:"First verified season; original acquisition and exact first start are unknown.",title:"Earliest verified championship roster membership; original acquisition is unknown."};
 return sec("League entry",'<article class="card player-entry"><div class="eyebrow">'+esc(e.year+" · "+labels[e.method])+'</div>'+(pick||week?'<h3>'+esc((isDraft?pick:week).replace(/^ · /,""))+'</h3>':'')+(teamNames?'<p class="player-entry-team">'+teamNames+'</p>':'<p class="player-entry-team">'+(isDraft?"Drafting owner not verified":"First owner not verified")+'</p>')+firstOwnerNote+'<p class="mini muted">'+esc(notes[e.method])+'</p></article>');
}

function playerProfile(id){
 const p=P?.players.find(p=>p.id===id||p.aliases?.includes(id));if(!p)return heading("Player archive","Player not found","The requested player is not available in the current archive.")+btn("Back to player archive","#players");
 const ys=Object.values(p.seasons).sort((a,b)=>b.year-a.year),s=playerSum(ys),ownerTotals={};
 for(const y of ys)for(const [owner,o] of Object.entries(y.owners)){const v=ownerTotals[owner]??={points:0,starts:0,w:0,l:0,t:0,years:[]};v.years.push(y.year);for(const k of ["points","starts","w","l","t"])v[k]+=o[k]}
 const member=hofMember(p),candidate=hofCandidate(p),legacy=p.legacy,outlook=hofOutlook(p);
 const forecast=playerHallScore(p,member,outlook);

 return '<p>'+btn(p.position==="D/ST"?"← Defensive Legends":"← Player Hall of Fame",p.position==="D/ST"?"#players/defense":"#players","outline")+'</p>'+heading((p.position||"Player")+" · PHFFL CAREER",p.name+(legacy?.creditPoints?" *":""),ys.length?ys.at(-1).year+"–"+ys[0].year+" · "+playerVerdict(p):"Championship roster history")+
 '<div class="grid three">'+stat(s.starts?fmt(s.points):"—","PHFFL starter points")+stat(s.starts?s.w+"–"+s.l+(s.t?"–"+s.t:""):"—","Record in documented starts")+stat(s.starts?s.starts:"—","Starts")+stat(s.starts?fmt(s.points/s.starts):"—","Points per start")+stat(p.titles.length,"Championships won",p.titles.map(t=>t.year).join(", "))+stat(p.titleStarts.length,"Winning championship starts",p.titleStarts.join(", "))+'</div>'+
 playerEntrySection(p)+hofRepProfile(p,member)+
 (member||candidate?'<div class="hof-profile"><strong>'+(member?"Hall of Fame · Class of "+member.year+(member.track==="founding"?" · Founding era":""):"Hall of Fame ballot")+'</strong><span>'+(member?(member.track==="founding"?"Founding ballot score ":"Induction score ")+fmt(member.score,1):"Score "+fmt(candidate.score,1)+" / 100 · Rank "+candidate.rank)+'</span></div>':"")+
 (p.nfl?.lastSeason?'<p class="mini muted">Last NFL season: '+p.nfl.lastSeason+' · '+esc(nflEligibility(p))+'</p>':"")+forecast+
 (legacy?sec("Pre-ESPN legacy estimate *",'<div class="grid three">'+stat(fmt(legacy.points),"NFL fantasy points","Qualifying regular seasons, 2005–2009")+stat(fmt(legacy.creditPoints),"Hall-only estimated point credit","60% of NFL production")+stat(fmt(legacy.creditGames,1),"Hall-only estimated game credit","60% of NFL games")+'</div>'+table([["Season"],["NFL games",1],["NFL fantasy points",1],["Position rank",1]],legacy.seasons.map(y=>[y.year,y.games,fmt(y.points),y.rank+' / '+y.pool]))+'<p class="note">These are real NFL statistics for fantasy-relevant seasons; early PHFFL lineup history is unavailable. The discounted estimate affects Hall scoring only. It is not added to the verified PHFFL career totals, starts, owner history, record or championships.</p>'):"")+
 (p.titles.some(t=>t.source==="Commissioner-confirmed")?sec("Confirmed early championship roster",'<div class="card">'+p.titles.filter(t=>t.source==="Commissioner-confirmed").map(t=>'<h3>'+t.year+' · '+esc(t.team)+'</h3><p>Championship roster member · '+ol(t.owner)+'</p><p class="mini muted">Commissioner-confirmed. Weekly lineup, points and record are not documented.</p>').join("")+'</div>'):"")+
 (p.best?sec("Signature performance",'<article class="card dark"><div class="stat">'+fmt(p.best.points)+'</div><p>'+p.best.year+' · Week '+p.best.week+' · '+ol(p.best.owner)+' vs. '+ol(p.best.opponent)+' · '+p.best.result+'</p></article>'):"")+
 sec("PHFFL team history",Object.keys(ownerTotals).length?table([["Owner & historical team names"],["Seasons"],["Points",1],["Starts",1],["Record"]],Object.entries(ownerTotals).sort((a,b)=>b[1].points-a[1].points).map(([n,o])=>[ol(n)+'<small>'+esc([...new Set(D.seasons.filter(s=>s.owner===n&&o.years.includes(Number(s.season))).map(s=>s.team_name))].join(" · "))+"</small>",o.years.sort().join(", "),fmt(o.points),o.starts,o.w+"–"+o.l+(o.t?"–"+o.t:"")])):'<p class="note">No documented starting lineups. Confirmed roster membership appears above.</p>')+
 sec("Season-by-season",ys.length?table([["Season"],["Points",1],["Starts",1],["W–L–T"],["PPG",1],["Playoff points",1],["Best week",1]],ys.map(y=>[y.year,fmt(y.points),y.starts,y.w+"–"+y.l+(y.t?"–"+y.t:""),fmt(y.points/y.starts),fmt(y.postPoints),fmt(y.best?.points)])):'<p class="note">No season box scores recovered.</p>')+
 sec("Championship history",p.titles.length?table([["Season"],["Champion owner"],["Title-game starter"],["Roster evidence"]],p.titles.map(t=>[t.year,ol(t.owner),p.titleStarts.includes(t.year)?"Yes":"Not documented",esc(t.source||"Archived championship roster")])):'<p class="note">No championship roster credit found in the covered seasons.</p>')+
 '<p class="note">All figures are for documented PHFFL lineups and may be incomplete. See <a href="#players">coverage and methodology</a>.</p>';
}


function rookieRoom(){
 const live=P?.rookieDraft, snapshot=DH?.rookieSnapshot,d=live?.historicalGradesVersion===3&&live.picks?.length?live:snapshot||live;
 const picks=(d?.picks||[]).filter(x=>x.draftStatus!=="unconfirmed"&&!x.archiveOnly).sort((a,b)=>a.year-b.year||(a.pick??999)-(b.pick??999)||a.name.localeCompare(b.name));
 if(!picks.length)return heading("PHFFL Draft Room","Draft Room","The evidence behind the steals, the busts and the ones that got away.")+'<div class="note">Loading the rookie draft archive…</div>';
 const owners=[...new Set(picks.map(x=>x.owner).filter(Boolean))].sort();
 const years=[...new Set(picks.map(x=>x.year))].sort((a,b)=>b-a);
 const year=state.draftYear||"all",owner=state.draftOwner||"all",query=(state.draftQuery||"").toLowerCase(),grade=state.draftGrade||"all";
 const scoped=picks.filter(x=>(year==="all"||String(x.year)===year)&&(owner==="all"||(owner==="unknown"?!x.owner:x.owner===owner)));
 const filtered=scoped.filter(x=>((state.draftAcquired||"all")==="all"||(state.draftAcquired==="unknown"?x.viaTrade==null:state.draftAcquired==="traded"?x.viaTrade===true:x.viaTrade===false))&&(grade==="all"||x.grade===grade)&&(!query||(x.name+" "+(x.owner||x.team)+" "+x.grade).toLowerCase().includes(query)));
 const mature=scoped.filter(x=>x.complete),steals=mature.filter(x=>x.grade==="Steal").sort((a,b)=>b.score-a.score||b.value-a.value);
 const num=(n)=>fmt(n,1),pickLabel=x=>x.orderUnknown||x.pick==null?"Unknown":x.round+"."+String((x.pick-1)%12+1).padStart(2,"0");
 const ownerLabel=x=>{
  if(!x.owner)return '<span title="Historical team name; owner unconfirmed">'+esc(x.team)+' <small>Owner unconfirmed</small></span>';
  let links="";
  if(x.originalOwner&&x.viaTrade){const deals=(D.sync?.transactions||[]).filter(t=>t.type==="trade"&&t.picks?.some(p=>String(p.season)===String(x.year)&&Number(p.round)===x.round&&p.originalOwner===x.originalOwner));
   if(deals.length)links=deals.map(t=>'<a href="'+tribunalHref(t.id)+'">Trade '+esc(t.date.slice(0,10))+'</a>').join(" · ");}
  else if(x.viaTrade&&DH?.pickMovements.some(p=>p.year===x.year&&(p.to===x.owner||p.from===x.owner)))links='<a href="#drafts/movements/'+encodeURIComponent(x.owner)+'/'+x.year+'">Archived pick movements</a>';
  return ol(x.owner)+(x.viaTrade?'<small>Acquired via trade'+(x.originalOwner?" · original pick: "+esc(x.originalOwner):"")+'</small>':"")+(links?'<small>'+links+'</small>':"");
 };
 const draftPlayer=x=>x.playerId&&P?.players.some(p=>p.id===x.playerId||p.aliases?.includes(x.playerId))?'<a class="owner-link" href="#player/'+encodeURIComponent(x.playerId)+'">'+esc(x.name)+'</a>':esc(x.name);
 const gradeChip=x=>'<span class="draft-grade '+(x.grade==="Steal"||x.grade==="Hit"?"draft-good":x.grade==="Miss"||x.grade==="No starts"?"draft-bad":"")+'"'+(x.complete&&x.careerScore!=null?' title="Career '+esc(num(x.careerScore))+' · Early '+esc(num(x.earlyScore))+' · '+esc(x.peerCount)+' comparable picks"':'')+'>'+esc(x.grade)+(x.complete&&x.estimated?' *':'')+'</span>'+(x.complete?'<small>'+num(x.score)+' / 100'+(x.provisional?' · Provisional':'')+'</small>':'');
 const ledger=owners.map(n=>{
  let all=scoped.filter(x=>x.owner===n&&x.draftStatus!=="unconfirmed"),done=all.filter(x=>x.complete),hits=done.filter(x=>["Steal","Hit"].includes(x.grade)),total=done.reduce((a,b)=>a+(b.ownerPoints||0),0);
  return {n,all,done,hits,total,rate:done.length?100*hits.length/done.length:null,score:done.length?done.reduce((a,b)=>a+b.score,0)/done.length:null};
 }).filter(x=>x.all.length).sort((a,b)=>(b.score??-1)-(a.score??-1)||b.done.length-a.done.length);
 let ledgerRows=ledger.map(x=>[ol(x.n),x.all.length,x.done.length,x.hits.length,x.done.filter(p=>p.grade==="Solid").length,x.done.filter(p=>["Miss","No starts"].includes(p.grade)).length,x.all.length-x.done.length,x.rate==null?"—":pct(x.rate),x.score==null?"—":num(x.score),num(x.total)]);
 const byYear=Object.entries(filtered.reduce((a,x)=>((a[x.year]??=[]).push(x),a),{})).sort((a,b)=>Number(b[0])-Number(a[0]));
 const partialPoints=(x,n)=>x.complete?num(n):x.archiveOnly&&x.playerId?num(n)+" *":"—";
 const boardRows=x=>[esc(pickLabel(x))+(x.orderReconstructed?'<small>Reconstructed'+(x.reconstructionConfidence?" · "+esc(x.reconstructionConfidence):"")+'</small>':x.draftStatus==="unconfirmed"?'<small>Draft status unconfirmed</small>':""),draftPlayer(x)+'<small>'+esc(x.position)+'</small>',ownerLabel(x),gradeChip(x),num(x.gradeCareerPoints??x.careerPoints),partialPoints(x,x.points),partialPoints(x,x.ownerPoints)];
 const announced=(y)=>(DH?.announcedRookieOrders||[]).filter(o=>o.year<=2012&&String(o.year)===String(y)).map(o=>{const slots=o.slots.filter(s=>(owner==="all"||(owner==="unknown"?!s.owner:s.owner===owner))&&(!query||(s.team+" "+(s.owner||"")).toLowerCase().includes(query)));return slots.length?'<details class="draft-board"><summary><strong>'+esc(o.year)+' announced draft order</strong> <span class="mini muted">'+esc(o.date)+'</span></summary><p class="mini muted">'+esc(o.note)+'</p>'+table([["Announced slot"],["Historical team / owner"]],slots.map(s=>[s.slot,esc(s.team)+(s.owner?'<small>'+ol(s.owner)+'</small>':'<small>Owner unconfirmed</small>')]))+'</details>':""}).join("");
 const boards=byYear.map(([y,rows],i)=>'<details class="draft-board rookie-draft-board" '+(i===0||year!=="all"||owner!=="all"||query?"open":"")+'><summary><strong>'+esc(y)+' rookie draft</strong> <span class="mini muted">'+rows.filter(x=>x.draftStatus!=="unconfirmed").length+' selections'+(rows.some(x=>x.draftStatus==="unconfirmed")?' · '+rows.filter(x=>x.draftStatus==="unconfirmed").length+' unconfirmed acquisitions':'')+' · '+esc(Number(y)===2011?'Reconstructed first round':rows[0].source)+'</span></summary>'+table([["Pick"],["Player"],["Owner"],["Grade"],["Career PTS",1],["2yr PTS",1],["2yr owner PTS",1]],rows.map(boardRows))+
  (Number(y)===2011?'<p class="mini muted">Provisional one-round reconstruction from the announced order, ESPN roster entries, 2011 starting lineups and contemporary rookie values. Four owner associations come from in-season starting lineups rather than draft records. Only the 12 reconstructed first-round selections are shown. Other roster acquisitions are not draft picks and do not appear on the board.</p>':Number(y)===2012?'<p class="mini muted">Commissioner-confirmed one-round draft. Eight first-round selections are reconstructed from the announced order and ESPN recap. Picks 1.03, 1.07, 1.10 and 1.12 remain unknown. Later ESPN roster additions are not draft picks and are excluded from grades.</p>':Number(y)===2013?'<p class="mini muted">One-round draft. All 12 selections confirmed by the commissioner’s August 18–20, 2013 announcements. * Recovered lineup points are incomplete; grades are estimated.</p>':Number(y)===2014?'<p class="mini muted">One-round draft. All 12 selections confirmed by the commissioner’s August 24, 2014 announcements and corroborated by ESPN. * Recovered lineup points are incomplete; grades are estimated.</p>':Number(y)===2015?'<p class="mini muted">One-round draft. All 12 selections confirmed by the commissioner’s May 9, 2015 announcement. * Recovered lineup points are incomplete; grades are estimated.</p>':Number(y)===2016?'<p class="mini muted">One-round draft. The May 21, 2016 announcements establish the first 11 selections and prior order; the ESPN recap confirms Taylor Malcom selected Jordan Howard at 1.12. * Recovered lineup points are incomplete. Player grades include completed career production; two-year drafting-owner points stop at the 2017 redraft.</p>':"")+(rows.some(x=>x.orderUnknown)?'<p class="mini muted">Unnumbered ESPN rookie entries are unconfirmed acquisitions, not verified draft selections; no grade. <a href="https://fantasy.espn.com/football/league/draftrecap?leagueId=284043&amp;seasonId='+esc(y)+'" target="_blank" rel="noopener">ESPN source</a>.</p>':"")+((Number(y)===2019||Number(y)===2021)?'<p class="mini muted">The original board leaves pick 2.12 unfilled.</p>':"")+announced(y)+'</details>').join("");
 const later=filtered.filter(x=>x.laterValue&&x.complete&&(x.grade==="Miss"||x.grade==="No starts")).sort((a,b)=>(b.laterValue.value-b.value)-(a.laterValue.value-a.value)).slice(0,12);
 return (d.status!=="verified"||!P?.rookieDraft?'<div class="note">Showing previously verified draft records while the latest refresh loads or is unavailable.</div>':"")+
 '<div class="grid four">'+stat(scoped.filter(x=>x.draftStatus!=="unconfirmed").length,"Draft selections",year==="all"?years.at(-1)+"–"+years[0]:year)+stat(mature.length,"Graded picks","At least 2 completed seasons")+stat(steals.length,"Steals","Career-led score ≥85")+stat(scoped.filter(x=>x.draftStatus!=="unconfirmed").length-mature.length,"Ungraded picks","Selections awaiting grades")+'</div>'+
 '<div class="controls">'+select("draftYear","Draft class",allYears(years),year)+select("draftGrade","Grade",[["all","All grades"],...["Steal","Hit","Solid","Miss","No starts","Pending"].map(g=>[g,g])],grade)+select("draftAcquired","Pick source",[["all","All picks"],["traded","Acquired via trade"],["original","No trade recorded"],["unknown","Trade history unknown"]],state.draftAcquired||"all")+search("draftQuery","Find a selection",state.draftQuery||"","Player or owner")+'</div>'+
 sec("Owner draft ledger",ledgerRows.length?table([["Owner"],["Picks",1],["Graded",1],["Hits + steals",1],["Solid",1],["Miss / no starts",1],["Ungraded",1],["Hit rate",1],["Avg grade",1],["2yr owner PTS",1]],ledgerRows):'<div class="note">No confirmed owners match this filter.</div>')+
 '<p class="mini muted">Grade reflects career selection quality, regardless of subsequent trades: 85% career production and 15% early production. Recent grades are provisional. Two-year owner points separately show actual starts for the drafting owner, stopping at the 2017 redraft for 2016 picks. Owner ledger reflects the selected owner and year; board filters refine individual picks. Solid picks remain in the graded denominator. Recovered 2011–2016 numbered picks enter grades and owner ledger scoring as estimates. Unconfirmed acquisitions are excluded from selection counts, benchmarks and owner totals.</p>'+
 sec("Draft boards",boards+(DH?.announcedRookieOrders||[]).filter(o=>(year==="all"||String(o.year)===year)&&!byYear.some(([y])=>String(o.year)===y)).map(o=>announced(o.year)).join("")||'<div class="note">No matching draft picks.</div>')+
 sec("The biggest steals",table([["Draft"],["Player"],["Owner"],["Career PTS",1],["2yr owner PTS",1],["Grade",1]],steals.filter(x=>filtered.includes(x)).slice(0,12).map(x=>[x.year+" · "+pickLabel(x),draftPlayer(x),ownerLabel(x),num(x.gradeCareerPoints??x.careerPoints),num(x.ownerPoints),num(x.score)+(x.provisional?" (prov.)":"")])))+
 sec("What could have been",later.length?table([["Draft"],["Selected"],["Owner"],["Taken later"],["Later pick"],["Adjusted value gap",1]],later.map(x=>[x.year+" · "+pickLabel(x),draftPlayer(x),ownerLabel(x),esc(x.laterValue.name),x.laterValue.pick,num(x.laterValue.value-x.value)])):'<div class="note">No missed selections with a higher-production later pick in these filters.</div>')+
 '<details class="draft-board"><summary><strong>How we grade the draft</strong></summary><p>A dynasty draft grade blends 85% career-value percentile and 15% first-two-season value percentile against comparable draft slots (1–4, 5–8, 9–12, 13–18 and 19 and later). Value uses verified PHFFL starter points, normalized for position and season. After six completed seasons, compare full completed-career value with other picks who have had at least six seasons. Before six seasons, compare career value over the same number of completed seasons for each peer; those grades are provisional. A pick is pending until two seasons are completed. Career PTS excludes the current unfinished season. Steal ≥85, Hit ≥65, Solid ≥50, Miss below 50; No starts means no documented career starts in completed seasons. Rankings continue to evolve as players accumulate production. Grade does not measure trade returns or identify the owner who benefited from the entire career.</p><p>* The lineup archive has partial historical lineups; grades using those seasons are estimates. Missing starter production never means the player failed to play in the NFL. Two 2020 picks are verified but their owner is still unconfirmed. 2026 was a startup redraft, not a rookie draft. The 2011 first-round order is an estimate, not a verified draft result; four player/owner matches rely on starting lineups. Unconfirmed acquisitions are never graded. The 2012 one-round format is commissioner-confirmed; eight selections are reconstructed and four slots remain unknown; 2013–2016 selections are verified. All early grades are estimates because some individual lineups are incomplete. The 2016 player grade includes completed career production, but its two-year original-owner points stop at the 2017 redraft. 2017 was a startup redraft.</p><p>Sources: ESPN historical draft recaps 2011–2016; dated commissioner announcements 2011–2016; PHFFL archive draft boards 2018–2022, official Sleeper draft selections 2023 onward, documented PHFFL lineups.</p></details>';
}


const draftTabs=[["rookie","Rookie drafts"],["startup","Startup drafts"],["expansion","Expansion"],["championships","Championship rosters"],["movements","Pick movements"]];
const draftOwnerMatches=n=>!state.draftOwner||state.draftOwner==="all"||(state.draftOwner==="unknown"?!n:n===state.draftOwner);
const draftYearMatches=y=>!state.draftYear||state.draftYear==="all"||String(y)===state.draftYear;
const draftQueryMatches=(...items)=>!state.draftQuery||items.join(" ").toLowerCase().includes(state.draftQuery.toLowerCase());
function archiveRecord(x){const id=x.playerId||x.id;return id?P?.players.find(p=>p.id===id||p.aliases?.includes(id)):null;}
function archivePlayer(x){
 const p=archiveRecord(x);
 return p?playerLink(p):esc(x.name);
}
function archiveFilters(years,label="Year"){
 return '<div class="controls">'+select("draftYear",label,allYears(years),state.draftYear||"all")+search("draftQuery","Find a player or team",state.draftQuery||"","Search…")+'</div>';
}
function startupBoards(type){
 const available=(DH?.boards||[]).filter(b=>type==="startup"?b.type==="startup":b.type==="expansion"),years=available.map(b=>b.year);
 const boards=available.filter(b=>draftYearMatches(b.year));
 let total=0;
 const shown=boards.map((b,i)=>{
  const rows=b.picks.filter(x=>draftOwnerMatches(x.owner)&&draftQueryMatches(x.name,x.owner,x.team,x.position));total+=rows.length;
  if(!rows.length)return "";
  return '<details class="draft-board" '+(i===0||state.draftOwner!=="all"||state.draftYear!=="all"||state.draftQuery?"open":"")+'><summary><strong>'+esc(b.title)+'</strong><span class="mini muted">'+rows.length+' / '+b.picks.length+' recorded selections</span></summary><p class="mini muted">'+esc(b.note)+'</p>'+
  table([["Pick",1],["Player / Asset"],["Owner"],["Position"],...(b.type==="startup"?[["Chapter PTS for owner",1],["Titles with owner",1]]:[])],rows.map(x=>{
   const row=[x.round?esc(x.round+"."+String((x.pick-1)%12+1).padStart(2,"0")):x.pick,archivePlayer(x),ol(x.owner),esc(x.position||"—")];
   if(b.type==="startup"){const p=archiveRecord(x),end=b.year===2017?2025:latestYear(),covered=p?Object.values(p.seasons||{}).filter(y=>y.year>=b.year&&y.year<=end):[];row.push(p?fmt(covered.reduce((sum,y)=>sum+(y.owners?.[x.owner]?.points||0),0),1):"—",p?(p.titles||[]).filter(t=>t.year>=b.year&&t.year<=end&&t.owner===x.owner).length:"—")}
   return row;
  }))+'<p class="mini muted">'+esc(b.source)+' · '+b.picks.length+' of '+b.slots+' slots documented</p></details>';
 }).join("");
 return archiveFilters(years)+ '<div class="draft-summary">'+stat(total,"Matching selections",type==="startup"?"Recorded startup selections":"Recorded mini-draft selections")+'</div>'+
 (shown||'<p class="note">No documented selections for this owner and year.</p>')+
 (type==="startup"?'<p class="note">No rookie-draft grades are assigned to startup selections. Chapter points count documented starts for the original drafting owner during that chapter, even if a player later returned. Titles count documented roster memberships with that owner. Earlier original startup boards have not been recovered.</p>':'<p class="note">These were separate mini-drafts for incoming owners. Blank picks and rookie-pick rights are retained as gaps/assets, not invented player selections.</p>');
}
function championshipRosters(){
 const years=D.championships.map(c=>c.season).sort((a,b)=>b-a);
 const titles=D.championships.filter(c=>draftYearMatches(c.season)&&draftOwnerMatches(c.champion)).sort((a,b)=>b.season-a.season);
 const posOrder={QB:0,RB:1,WR:2,TE:3,K:4,"D/ST":5};
 let count=0;
 const cards=titles.map((c,i)=>{
  const line=P?.championshipLineups?.find(x=>x.year===c.season&&x.owner===c.champion);
  const roster=(P?.players||[]).filter(p=>p.titles?.some(t=>t.year===c.season&&t.owner===c.champion));
  const partial=c.season<2010, status=!roster.length?"Roster not recovered":partial?"Commissioner-confirmed · partial roster":"Documented championship roster";
  if(roster.length)count++;
  const rows=roster.filter(p=>draftQueryMatches(p.name,p.position,c.champion,c.team)).sort((a,b)=>(posOrder[a.position]??9)-(posOrder[b.position]??9)||a.name.localeCompare(b.name));
  if(state.draftQuery&&!rows.length)return "";
  const score=line?'<p><strong>'+fmt(line.score)+' – '+fmt(line.opponentScore)+'</strong> vs '+ol(line.opponent)+'</p>':"";
  const lineNote=line&&!line.full?' · Partial title-game lineup':"";
  return '<details class="draft-board" '+(i===0||state.draftOwner!=="all"||state.draftYear!=="all"||state.draftQuery?"open":"")+'><summary><strong>'+c.season+' · '+esc(c.team||c.champion)+'</strong><span class="mini muted">'+esc(c.champion)+' · '+roster.length+' documented players</span></summary>'+score+'<p class="mini muted">'+esc(status+lineNote)+'</p>'+
  (rows.length?table([["Player"],["Pos"],["Title-game PTS",1],["Season PTS for champion",1]],rows.map(p=>{
   const st=line?.starts?.find(x=>x.id===p.id||p.aliases?.includes(x.id)||x.name===p.name);const season=p.seasons?.[String(c.season)]?.owners?.[c.champion];
   return [playerLink(p),esc(p.position||"—"),st?fmt(st.points,1):"—",season?fmt(season.points,1):"—"];
  })):'<p class="note">'+(roster.length?"No matching players.":P?"Only the champion's identity is confirmed; the roster is unavailable.":"Loading player archive…")+'</p>')+'</details>';
 }).join("");
 return archiveFilters(years,"Championship year")+'<div class="grid three">'+stat(titles.length,"Championships","Matching owner/year")+stat(count,"Documented rosters","Full or partial")+stat(titles.length-count,"Roster gaps","No names invented")+'</div>'+
 (cards||'<p class="note">No matching championships for this owner and year.</p>')+
 '<p class="note">Roster membership is distinct from actually starting the championship game. The 2006 roster is partial, based on the commissioner’s confirmation. 2005, 2007–2009 roster names have not been recovered. A dash means no documented value, not zero points.</p>';
}
function pickMovementArchive(){
 const all=DH?.pickMovements||[],years=[...new Set(all.map(x=>x.year))].sort((a,b)=>b-a);
 const rows=all.filter(x=>draftYearMatches(x.year)&&(draftOwnerMatches(x.from)||draftOwnerMatches(x.to))&&draftQueryMatches(x.from,x.to,x.fromTeam,x.toTeam,x.detail));
 const owner=(name,team)=>name?ol(name):esc(team)+' <small>Owner unconfirmed</small>';
 return archiveFilters(years,"Rookie draft year")+stat(rows.length,"Documented pick movements","Offline trackers and announcements · not full trades")+
 (rows.length?table([["Date"],["Draft"],["From"],["To"],["Asset"]],rows.map(x=>[esc(x.date),x.year,owner(x.from,x.fromTeam),owner(x.to,x.toTeam),esc(x.detail)+(x.source?'<small>'+esc(x.source)+'</small>':"")])):'<p class="note">No matching archived pick movements.</p>')+
 '<p class="note">These records describe only the pick changing hands. Other assets may have been involved, and later changes may not have been recorded. They are not added to Sleeper trade counts or graded by the Trade Tribunal.</p>';
}
function draftRoom(){
 const tab=state.draftTab||"rookie",owner=state.draftOwner||"all";
 const options=[["all","All owners"],...names(),["unknown","Unconfirmed owner"]];
 return heading("PHFFL · The Draft & Roster Archive","Build a powerhouse.","Every documented draft, pick movement and championship roster. Filter by the owner who actually made the pick or won the title.")+
 '<div class="draft-tabs" role="group" aria-label="Archive section">'+draftTabs.map(([id,label])=>'<button type="button" class="btn '+(tab===id?'red':'outline')+'" aria-pressed="'+(tab===id)+'" data-draft-tab="'+id+'">'+esc(label)+'</button>').join("")+'</div>'+
 '<div class="controls">'+select("draftOwner","Owner / team",options,owner)+'</div>'+
 (tab==="rookie"?rookieRoom():tab==="championships"?championshipRosters():tab==="movements"?pickMovementArchive():startupBoards(tab));
}

const rulesFallback={"year":2026,"positions":["QB","RB","RB","WR","WR","TE","FLEX","K","DEF","BN","BN","BN","BN","BN","BN","BN","BN","BN","BN"],"settings":{"num_teams":12,"divisions":2,"reserve_slots":3,"taxi_slots":2,"taxi_years":2,"taxi_allow_vets":1,"draft_rounds":3,"playoff_teams":6,"playoff_week_start":15,"waiver_budget":100,"waiver_bid_min":0,"waiver_clear_days":1,"daily_waivers":1,"trade_deadline":11,"trade_review_days":0,"pick_trading":1,"type":2,"best_ball":0},"scoring":{"sack":1.0,"fgm_40_49":4.0,"pass_int":-2.0,"pts_allow_0":10.0,"pass_2pt":2.0,"st_td":6.0,"rec_td":6.0,"fgm_30_39":3.0,"xpmiss":-1.0,"rush_td":6.0,"rec_2pt":2.0,"st_fum_rec":1.0,"fgmiss":-1.0,"ff":0.0,"rec":1.0,"pts_allow_14_20":4.0,"def_2pt":2.0,"fgm_0_19":3.0,"int":2.0,"def_st_fum_rec":1.0,"fum_lost":-2.0,"pts_allow_1_6":8.0,"fgm_20_29":3.0,"pts_allow_21_27":2.0,"xpm":1.0,"rush_2pt":2.0,"fum_rec":2.0,"def_st_td":6.0,"fgm_50p":5.0,"def_td":6.0,"safe":2.0,"pass_yd":0.05,"blk_kick":2.0,"pass_td":6.0,"rush_yd":0.1,"fum":0.0,"pts_allow_28_34":-2.0,"pts_allow_35p":-4.0,"fum_rec_td":6.0,"rec_yd":0.1,"def_st_ff":1.0,"pts_allow_7_13":6.0,"st_ff":1.0},"checkedAt":"2026-12-24"};
function constitution(){
 const rules=D.sync?.leagueRules||rulesFallback,s=rules.settings||{},sc=rules.scoring||{},year=rules.year;
 const label=n=>n==null?"Not recorded":String(n);
 const money=n=>n==null?"Not recorded":"$"+n;
 const points=n=>n==null?"—":(n>0?"+":"")+String(n);
 const positions=Object.entries((rules.positions||[]).reduce((m,p)=>(m[p]=(m[p]||0)+1,m),{}));
 const starters=positions.filter(([p])=>p!=="BN"),bench=positions.find(([p])=>p==="BN")?.[1];
 const positionName={QB:"Quarterback",RB:"Running back",WR:"Wide receiver",TE:"Tight end",FLEX:"Flex",SUPER_FLEX:"Superflex",K:"Kicker",DEF:"Defense / special teams",BN:"Bench"};
 const settingRows=[
  ["League size",label(s.num_teams)+" teams"],["Divisions",label(s.divisions)],["Starting lineup",starters.reduce((n,[,c])=>n+c,0)+" slots"],["Bench",label(bench)],["Injured reserve",label(s.reserve_slots)],["“Dirty Dan” Taxi Squad",label(s.taxi_slots)+" slots"],["Rookie draft",label(s.draft_rounds)+" rounds"],["Playoffs",label(s.playoff_teams)+" teams · Week "+label(s.playoff_week_start)],["FAAB budget",money(s.waiver_budget)],["Minimum waiver bid",money(s.waiver_bid_min)],["Waiver Wire Wednesday","Wednesday · 8:00 p.m."],["Dropped-player waiver period",label(s.waiver_clear_days)+" day(s)"],["Trade deadline","Week "+label(s.trade_deadline)],["Trade review",s.trade_review_days===0?"No review delay":label(s.trade_review_days)+" day(s)"],["Draft-pick trading",s.pick_trading===1?"Enabled":s.pick_trading===0?"Disabled":"Not recorded"]
 ];
 const scoreGroups=[
  ["Offense",[["Reception","rec"],["Passing yard","pass_yd"],["Passing touchdown","pass_td"],["Interception thrown","pass_int"],["Rushing yard","rush_yd"],["Rushing touchdown","rush_td"],["Receiving yard","rec_yd"],["Receiving touchdown","rec_td"],["Fumble lost","fum_lost"],["Two-point conversion (pass)","pass_2pt"],["Two-point conversion (rush)","rush_2pt"],["Two-point conversion (catch)","rec_2pt"]]],
  ["Kicking",[["Extra point made","xpm"],["Extra point missed","xpmiss"],["Field goal 0–19 yards","fgm_0_19"],["Field goal 20–29 yards","fgm_20_29"],["Field goal 30–39 yards","fgm_30_39"],["Field goal 40–49 yards","fgm_40_49"],["Field goal 50+ yards","fgm_50p"],["Field goal missed","fgmiss"]]],
  ["Defense & special teams",[["Sack","sack"],["Interception","int"],["Fumble recovery","fum_rec"],["Safety","safe"],["Blocked kick","blk_kick"],["Defensive touchdown","def_td"],["Special teams touchdown","def_st_td"],["Forced fumble (special teams defense)","def_st_ff"],["Fumble recovery (special teams defense)","def_st_fum_rec"],["Two-point return","def_2pt"],["0 points allowed","pts_allow_0"],["1–6 points allowed","pts_allow_1_6"],["7–13 points allowed","pts_allow_7_13"],["14–20 points allowed","pts_allow_14_20"],["21–27 points allowed","pts_allow_21_27"],["28–34 points allowed","pts_allow_28_34"],["35+ points allowed","pts_allow_35p"]]]
 ];
 const used=new Set(scoreGroups.flatMap(([,a])=>a.map(([,k])=>k)));
 const other=Object.entries(sc).filter(([k])=>!used.has(k)).map(([k])=>[k.replaceAll("_"," "),k]);
 if(other.length)scoreGroups.push(["Other configured scoring entries",other]);
 const scoring=scoreGroups.map(([title,rows])=>'<details class="constitution-scoring"><summary>'+esc(title)+'</summary>'+table([["Scoring event"],["Points",1]],rows.filter(([,k])=>Object.hasOwn(sc,k)).map(([name,k])=>[esc(name),esc(points(sc[k]))]))+'</details>').join("");
 const tradition=(title,body,link="")=>'<article class="card tradition-card"><h3>'+title+'</h3><p>'+body+'</p>'+link+'</article>';
 const timecard=(year,title,body,link="")=>'<article class="constitution-event"><div class="constitution-year">'+esc(year)+'</div><div><h3>'+title+'</h3><p>'+body+'</p>'+link+'</div></article>';
 const closed=raceChapters().filter(c=>c.winner);
 const events=[
  {year:2005,order:0,html:timecard("2005","It started with Tropical Sno","Taylor Conlon and Chad Thompson created the Power House Fantasy Football League after experiencing rule changes imposed without the owners’ input. Their vision: a dynasty league with a commissioner accountable to its members.")},
  {year:2010,order:0,html:timecard("2010","The ESPN record begins","The earliest recovered season of game-level standings and scoring in the almanac.",'<a href="#season/2010">2010 season →</a>')},
  {year:2013,order:0,html:timecard("2013–14","Expansion and mini-drafts","Documented expansion-era selections and pick rights show how new teams entered the league.",'<a href="#drafts/expansion">Expansion archive →</a>')},
  ...closed.map(c=>({year:c.ended,order:0,html:timecard(c.ended,"Chapter "+chapterRoman(c.chapter)+" ends",esc(chapterName(c))+" wins the third championship of the chapter and triggers the next startup draft.",'<a href="'+chapterHref(c.chapter)+'">The Maroon Jacket Club →</a>')})),
  {year:2015,order:0,html:timecard("2015","The first annual Nerf Howler","The Gridiron Go-Rillas defeated Pigskin Power 5–0. The commissioner’s results announcement preserves all 12 rookie selections.",'<a href="#drafts/rookie/all/2015">2015 rookie draft →</a>')},
  {year:2016,order:0,html:timecard("2016","Decimal scoring arrives","The May 23 commissioner announcement introduced decimal scoring, expanded the roster to 19 and announced a two-round rookie draft for future classes.",'<a href="#drafts/rookie/all/2016">2016 rookie draft →</a>')},
  {year:2018,order:0,html:timecard("2018","Standings Week begins","The November commissioner announcements document the inaugural standings-based final regular-season matchups.")},
  {year:2016,order:1,html:timecard("2016","Back to the roots","The offseason letter proposed restoring the traveling toilet seat and Paper Bag Award, giving the Nerf Howler game a stake in startup draft order, and reviving the growing three-title pot.")},
  {year:2017,order:0,html:timecard("2017","Chapter II startup","The first recovered full original startup draft board.",'<a href="#drafts/startup">Startup drafts →</a>')},
  {year:2023,order:0,html:timecard("2023","A new home on Sleeper","The league moves from ESPN to Sleeper. The two eras are linked in the PHFFL archive.",'<a href="#season/2023">2023 season →</a>')},
  {year:2026,order:0,html:timecard("2026","Chapter III begins","A fresh startup draft and a new owner, with the draft-weekend tradition taking the league to Lake Koshkonong.",'<a href="#drafts/startup">Chapter III startup →</a>')},
  {year:2026,order:1,html:timecard("2026","The owners approve a new rulebook","The locked poll increased annual dues to $100, tripled Race to Three funding to $300 per season, paid only the top three finishers, added the two-player Dirty Dan Taxi Squad and a third rookie round, and established Waiver Wire Wednesday at 8:00 p.m.")},
  {year:2026,order:2,html:timecard("2026","The PHFFL almanac","The records, podcast, Hall of Fame, trades, drafts and league history find one home.",'<a href="#home">League headquarters →</a>')}
 ].sort((a,b)=>a.year-b.year||a.order-b.order).map(e=>e.html).join("");
 const leagueSource=year===2026?"https://sleeper.com/leagues/1354191741766348800":"https://sleeper.com/";
 const dateText=rules.checkedAt?.length===10?date(rules.checkedAt):updatedTime(rules.checkedAt);
 return '<section class="constitution-hero"><div><div class="eyebrow">THE FOUNDING PRINCIPLE · EST. 2005</div><h1>Constitution<br>&amp; traditions.</h1><p>Dynasty football, competitive ownership, and a league built to outlast every championship roster.</p><blockquote>“The commissioner works for the league and not the other way around.”</blockquote><p class="mini">Commish Conlon · 2016 offseason letter</p></div><div class="constitution-shield"><img src="assets/phffl-logo.jpg" alt="PHFFL shield"><span>RACE TO THREE</span><strong>Since 2005</strong></div></section>'+
 sec("The constitution",'<div class="grid two">'+
 tradition("The Race to Three","The first owner to win three championships within a chapter claims the league’s ultimate honor. The following season begins a full startup redraft; championship counts reset for the new chapter, but lifetime records remain.",btn("Chapter history","#dynasties","outline"))+
 tradition("Dynasty between redrafts","Rosters carry over from year to year. Owners build through trades, free agency and the annual rookie draft. The Toilet Bowl winner earns the original 1.01; traded picks follow their actual ownership. Other draft slots follow prior-season standings, subject to the official draft order.",btn("Drafts & rosters","#drafts","outline"))+
 tradition("The owners have a voice","The PHFFL was founded on owner participation. The annual offseason owners meeting considers changes, develops proposals and sends ballot items to the league for voting. An agenda item is not an adopted rule.")+
 tradition("Expectations of ownership","Stay engaged year-round, set a competitive lineup, build for the future and honor the league’s traditions. The 2026 replacement-owner process used applications and a selection committee; incoming owners had full input on offseason rules.")+'</div>')+
 sec("Current competition settings",'<p class="mini muted">Sleeper configuration · '+year+' season · verified '+esc(dateText)+'. Platform-managed settings update with the daily league refresh; offline rules and traditions are maintained separately.</p>'+
 (year!==latestYear()?'<p class="note">The subsequent season’s configuration has not yet been verified. Showing the last verified '+year+' settings.</p>':'')+
 '<div class="grid three constitution-kpis">'+stat(label(s.num_teams),"Teams","Two-division league")+stat(sc.rec==null?"—":String(sc.rec),"Points per reception","Scoring rate")+stat(label(s.draft_rounds),"Rookie draft rounds","Sleeper setting")+'</div>'+
 '<div class="grid two constitution-settings"><div class="card"><h3>Starting lineup</h3><div class="constitution-lineup">'+starters.map(([p,c])=>'<div><strong>'+esc(c)+'</strong><span>'+esc(positionName[p]||p)+'</span><small>'+esc(p)+'</small></div>').join("")+'</div></div><div class="card"><h3>Roster, playoffs & transactions</h3>'+table([["Rule"],["Configuration"]],settingRows.map(([k,v])=>[esc(k),esc(v)]))+'</div></div>'+
 '<h3 class="constitution-subhead">Scoring breakdown</h3>'+scoring+'<p class="note">Exact platform settings are authoritative for game processing. See Sleeper for the daily waiver calendar, player eligibility and any commissioner-approved changes not reflected here. Scoring entries not exposed by the public feed are not assumed.</p>'+btn("Official Sleeper league",leagueSource,"outline"))+
 sec("The traditions",'<div class="grid two">'+
 tradition("The Maroon Jacket Club","A chapter winner earns the right to the maroon jacket with the PHFFL patch, a ring and the growing Empire Pot where applicable. Malcom completed the first chapter before the current pot tradition; Ben Nielsen completed the second.",btn("Meet the chapter winners","#dynasties","outline"))+
 tradition("Standings Week","Pigskin Power takes on GridIron Go-Rillas. Bragging rights go to the division that wins the head-to-head contest, and under the 2026 rule each owner in the losing division contributes $20 to the prize pool.",btn("Division rivalry","#divisions","outline"))+
 tradition("The Toilet Bowl","For the teams that miss the championship bracket, there is still something to play for: the original first overall rookie draft pick. The traveling toilet seat and Paper Bag Award (for the consolation loser) were documented in the 2016 revival proposal.")+
 tradition("The annual draft weekend","League gatherings are as much a part of the PHFFL as the draft board. The 2016 letter describes the division Nerf Howler game and proposed giving winners first choice of startup draft slots. In 2026 the league took the redraft on the road.")+
 tradition("Race to Three podcast","League news, analysis, recaps, owner interviews and questionable predictions, delivered by the league’s own voices.",btn("Listen to the podcast","#podcast","outline"))+
 tradition("The PHFFL Press","The league’s own sports desk preserves the rivalries, receipts, heartbreak and trash talk. The Fastest Three Minutes tradition lives on in the written archive.",btn("Read the Press","#press","outline"))+'</div>')+
 (DH?.historicalAwards?.length?sec("Recovered historical awards",table([["Season"],["Toilet Bowl winner"],["Paper Bag Award"]],DH.historicalAwards.map(x=>[x.year,x.toilet?ol(x.toilet):"Not confirmed",x.paperBag?ol(x.paperBag):"Not confirmed"]))+'<p class="mini muted">Verified commissioner announcements. Unlisted seasons have no confirmed award in this source; the original rookie pick may have been traded.</p>'+(DH.howlerResults?.length?'<h3 class="constitution-subhead">Nerf Howler results</h3>'+table([["Year"],["Gridiron Go-Rillas",1],["Pigskin Power",1]],DH.howlerResults.map(x=>[x.year,x.goRillas,x.pigskin])):"")):"")+
 sec("League economics",'<p class="mini muted">Approved 2026 league poll · effective for Chapter III, until amended by the owners.</p><div class="grid three constitution-kpis">'+stat("$100","Annual entry fee","Per owner",true)+stat("$900","Annual prize pool","12 × $75")+stat("$300","Race to Three","Annual pot growth · 12 × $25")+'</div><div class="grid two"><div class="card constitution-payout"><h3>Annual payouts · top three</h3>'+table([["Finish"],["Payout",1]],[["Champion + trophy","$540 + $120 = $660"],["Second","$225"],["Third","$135"]])+'<p class="mini muted">$900 from annual fees plus $120 from Standings Week. Each of the six owners in the losing division pays an additional $20.</p></div><div class="card"><h3>The Empire Pot</h3><p>Each owner’s $100 entry fee is split: $75 to the annual prize pool and $25 to the Race to Three pot. The first owner to win three championships within the chapter earns the accumulated pot.</p><p>The approved contributions increase the pot by <strong>$300 each season</strong>, up from $100 under the old rules. The amount actually collected and current balance require commissioner confirmation.</p></div></div><details class="constitution-scoring"><summary>Historical fee structure · before the 2026 vote</summary><div class="card"><p>The pre-vote ownership application recorded $60 dues ($50 for the previous season’s finalists) and $10 per non-finalist toward the three-title pot, growing it by $100 per season. These figures are preserved as historical rules, not the current entry fee.</p></div></details>')+
 sec("Milestones in league history",'<div class="constitution-timeline">'+events+'</div>')+
 '<p class="note">Sources: commissioner announcements 2014–2023; commissioner’s 2016 offseason letter, 2026 ownership application, owners meeting agenda and approved 2026 poll results; verified Sleeper settings and the PHFFL historical archive. The founding letter and agenda describe historical traditions and proposals, not necessarily rules in force today. The constitution is a living reference; the league’s approved decisions take precedence.</p>';
}

const pages={constitution,drafts:draftRoom,dynasties:dynastyPage,players:playersPage,home,seasons,champions,owners,divisions,rivalries:rivalry,records:recordBook,podcast,press,sources,transactions,tribunal:tribunalPage};
function render(){
let path=location.hash.slice(1)||"home";let [p,...rest]=path.split("/");if(p==="players"){if(rest[0]==="defense")state.playerView="defense";else if(state.playerView==="defense")state.playerView="hof"}if(p==="season"){state.year=rest[0];p="seasons"}if(p==="rivalries"&&rest.length===2){state.gameA=decodeURIComponent(rest[0]);state.gameB=decodeURIComponent(rest[1]);state.gameYear="all";state.phase="Regular";history.replaceState(null,"","#rivalries")}if(p==="drafts"&&rest.length){if(draftTabs.some(t=>t[0]===rest[0]))state.draftTab=rest[0];state.draftOwner=rest[1]?decodeURIComponent(rest[1]):"all";state.draftYear=rest[2]||"all";state.draftQuery="";state.draftGrade="all";state.draftAcquired="all";history.replaceState(null,"","#drafts")}if(p==="transactions"&&rest.length){state.txOwner=decodeURIComponent(rest[0]);state.txYear="all";history.replaceState(null,"","#transactions")}route=p;
document.querySelectorAll(".nav a").forEach(a=>{const active=a.hash==="#"+(p==="owner"?"owners":p==="player"?"players":p==="dynasty"?"dynasties":p==="tribunal"?"transactions":p);a.classList.toggle("active",active);if(active)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});
main.innerHTML=p==="tribunal"?tribunalPage(rest[0]):p==="dynasty"?dynastyDetail(rest[0]):p==="player"?playerProfile(decodeURIComponent(rest.join("/"))):p==="owner"?ownerPage(decodeURIComponent(rest.join("/"))):(pages[p]||home)();
document.title="PHFFL | "+({home:"Power House Fantasy Football League",divisions:"Pigskin Power vs. GridIron Go-Rillas",seasons:"Season archive",champions:"Champions",dynasties:"The Maroon Jacket Club",dynasty:"Chapter winner",owners:"Owners",owner:"Owner profile",rivalries:"Rivalry central",records:rest[0]==="players"?"Player records":"Record book",podcast:"Race to Three podcast",press:"The PHFFL Press",constitution:"Constitution & traditions",sources:"Data sources",transactions:"Transactions",tribunal:"Trade Tribunal",drafts:"Draft Room",players:"Player Hall of Fame",player:"Player career"}[p]||"The Race to Three");
}
main.addEventListener("change",e=>{let key=e.target.dataset.state;if(key){state[key]=e.target.value;if(key==="divisionScope")state.divisionYear="all";if(key==="podYear")state.podLimit=24;if(key.startsWith("tx"))state.txLimit=20;if(key.startsWith("tribunal"))state.tribunalLimit=20;if(key.startsWith("player"))state.playerLimit=50;if(key.startsWith("recordPlayer"))state.recordPlayerLimit=25;if(key.startsWith("recordOwner"))state.recordOwnerLimit=15;if(key==="year"&&location.hash.startsWith("#season/"))history.replaceState(null,"","#seasons");render();if(key==="tribunalConfidence"){const advanced=main.querySelector(".tribunal-advanced");if(advanced)advanced.open=true}}});
main.addEventListener("input",e=>{if(e.target.tagName==="INPUT"&&e.target.dataset.state){let key=e.target.dataset.state,caret=e.target.selectionStart;state[key]=e.target.value;if(key==="podQuery")state.podLimit=24;if(key==="txQuery")state.txLimit=20;if(key==="playerQuery"){state.playerLimit=50;if(state.playerQuery.trim()&&state.playerView==="hof"&&state.playerHofOwner==="all"){state.playerView="all";state.playerSort="score";state.playerOutlook="all"}}render();let i=document.getElementById(key);i.focus();try{i.setSelectionRange(caret,caret)}catch{}}});
main.addEventListener("click",e=>{const hofOwner=e.target.closest("[data-hof-owner]");if(hofOwner){state.playerHofOwner=hofOwner.dataset.hofOwner;state.playerView=hofOwner.dataset.hofKind==="defense"?"defense":"hof";history.replaceState(null,"",state.playerView==="defense"?"#players/defense":"#players");state.playerQuery="";state.playerPosition="all";state.playerEra="all";state.playerSort="score";state.playerLimit=50;render();document.getElementById("hof-filter-results")?.scrollIntoView({block:"start",behavior:"smooth"});return}if(e.target.id==="toggleHofOwners"){state.playerHofExpanded=!state.playerHofExpanded;render();document.getElementById("toggleHofOwners")?.focus();return}const ownerMode=e.target.closest("[data-record-owner-mode]");if(ownerMode){state.recordOwnerMode=ownerMode.dataset.recordOwnerMode;state.recordOwnerMetric=state.recordOwnerMode==="season"?"pf":"wins";state.recordOwnerLimit=15;render();return}if(e.target.id==="moreOwnerRecords"){state.recordOwnerLimit+=15;let y=scrollY;render();scrollTo(0,y);return}const recMode=e.target.closest("[data-record-player-mode]");if(recMode){state.recordPlayerMode=recMode.dataset.recordPlayerMode;state.recordPlayerLimit=25;render();return}if(e.target.id==="morePlayerRecords"){state.recordPlayerLimit+=25;let y=scrollY;render();scrollTo(0,y);return}const draftTab=e.target.closest("[data-draft-tab]");if(draftTab){state.draftTab=draftTab.dataset.draftTab;state.draftYear="all";state.draftQuery="";state.draftGrade="all";state.draftAcquired="all";render();return}const view=e.target.closest("[data-player-view]");if(view){state.playerView=view.dataset.playerView;state.playerHofOwner="all";if(state.playerView==="defense"||location.hash==="#players/defense")history.replaceState(null,"",state.playerView==="defense"?"#players/defense":"#players");state.playerSort="score";state.playerQuery="";state.playerEra="all";state.playerPosition="all";state.playerOutlook="all";state.playerLimit=50;render();return}if(e.target.id==="resetPlayers"){state.playerHofOwner="all";state.playerQuery="";state.playerEra="all";state.playerPosition="all";state.playerSort="score";state.playerOutlook="all";state.playerLimit=50;render();return}if(e.target.id==="morePlayers"){state.playerLimit+=50;let y=scrollY;render();scrollTo(0,y)}if(e.target.id==="openTradeAdvanced"){const d=main.querySelector(".tribunal-advanced");if(d){d.open=true;d.scrollIntoView({behavior:"smooth",block:"start"})}return}if(e.target.id==="moreTribunal"){state.tribunalLimit+=20;let y=scrollY;render();scrollTo(0,y)}if(e.target.id==="moreTx"){state.txLimit+=20;let y=scrollY;render();scrollTo(0,y)}if(e.target.id==="moreEpisodes"){state.podLimit+=24;let y=scrollY;render();scrollTo(0,y)}});
const navToggle=document.querySelector("#nav-toggle"),nav=document.querySelector(".nav");
if(navToggle&&nav){const closeMenu=()=>{nav.classList.remove("menu-open");navToggle.setAttribute("aria-expanded","false")};navToggle.addEventListener("click",()=>{const open=nav.classList.toggle("menu-open");navToggle.setAttribute("aria-expanded",String(open))});nav.addEventListener("click",e=>{if(e.target.closest("a"))closeMenu()});document.addEventListener("keydown",e=>{if(e.key==="Escape")closeMenu()})}
window.addEventListener("hashchange",()=>{render();scrollTo(0,0)});
fetch("draft-history.json",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(d=>{DH=d;if(D&&(route==="drafts"||route==="constitution"||route==="player"))render()}).catch(()=>{});
fetch("player-entry.json",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(v=>{PE=v;if(D&&route==="player")render()}).catch(()=>{});
fetch("players.json",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(p=>{P=p;if(D&&(route==="records"||route==="players"||route==="player"||route==="home"||route==="dynasty"||route==="dynasties"||route==="champions"||route==="owner"||route==="transactions"||route==="tribunal"||route==="drafts"))render()}).catch(()=>{});
fetch("data.json",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("Data unavailable");return r.json()}).then(data=>{D=data;state.year=String(latestYear());seasonYears=[...new Set(D.seasons.map(s=>Number(s.season)))].sort((a,b)=>b-a);matchYears=seasonYears.filter(y=>D.coverage.some(c=>c.year===y));document.getElementById("edition-date").textContent=String(latestYear())+" · "+(D.sync?.seasonStatus==="Complete"?"SEASON COMPLETE":latestWeek()?"WEEK "+latestWeek():"PRESEASON");document.getElementById("sync-footer").textContent="Verified league update · "+(D.sync?.leagueUpdatedAt?updatedTime(D.sync.leagueUpdatedAt):"Dec 22, 2026 archive");render()}).catch(e=>{main.innerHTML='<div class="note">The archive could not load. Refresh to try again.</div>';console.error(e)});

