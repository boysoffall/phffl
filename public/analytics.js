'use strict';
(() => {
 const KEY='phffl-analytics-v2', OPT='phffl-analytics-optout', SESSION='phffl-analytics-session';
 const u=new URL(location.href),mode=u.searchParams.get('phffl_analytics');
 let excluded=false,visitorId;
 try{
  if(mode==='off'){localStorage.setItem(OPT,'1');localStorage.removeItem(KEY);localStorage.removeItem(SESSION);}
  if(mode==='on')localStorage.removeItem(OPT);
  excluded=localStorage.getItem(OPT)==='1';
 }catch{excluded=mode==='off';}
 if(mode==='off'||mode==='on'){u.searchParams.delete('phffl_analytics');history.replaceState(history.state,'',u.pathname+u.search+u.hash);}
 const privacy=document.getElementById('analytics-privacy');
 if(privacy){
  const link=document.createElement('a');const target=new URL(location.href);target.searchParams.set('phffl_analytics',excluded?'on':'off');
  link.href=target.href;link.textContent=excluded?'Analytics off · enable for this browser':'Exclude this browser from analytics';privacy.append(link);
 }
 if(excluded||navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||navigator.webdriver===true||/HeadlessChrome|\bbot\b|crawler|spider/i.test(navigator.userAgent))return;
 try{visitorId=localStorage.getItem(KEY);if(!visitorId){visitorId=crypto.randomUUID();localStorage.setItem(KEY,visitorId);}}catch{visitorId=undefined;}
 function session(){
  if(!visitorId)return null;
  try{const now=Date.now();let s=JSON.parse(localStorage.getItem(SESSION)||'null');if(!s||typeof s.id!=='string'||!Number.isFinite(s.at)||now-s.at>=1800000||now<s.at)s={id:crypto.randomUUID()};s.at=now;localStorage.setItem(SESSION,JSON.stringify(s));return s.id;}catch{return null;}
 }
 const beacon=document.createElement('script');beacon.async=true;beacon.src='https://static.cloudflareinsights.com/beacon.min.js';beacon.setAttribute('data-cf-beacon',JSON.stringify({token:'e86c025dfbfd46a7854b850b3bbf13e6'}));document.head.append(beacon);
 const endpoint='https://phffl-oracle.phffl-league.workers.dev/track';
 const routes={home:'home',season:'standings',seasons:'standings',dynasty:'race-to-three',dynasties:'race-to-three',champions:'champions',owners:'owners',owner:'owner',divisions:'divisions',rivalries:'rivalries',records:'records',players:'players',player:'player',transactions:'transactions',tribunal:'tribunal',drafts:'drafts',podcast:'podcast',press:'press',constitution:'constitution',sources:'sources'};
 function send(section){fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify((()=>{const sessionId=session();return visitorId&&sessionId?{section,visitorId,sessionId}:{section};})()),keepalive:true}).catch(()=>{});}
 let last=null;
 function visit(){const path=location.pathname;const key=path.endsWith('/oracle.html')?'assistant':path.includes('/issues/')?'press':(location.hash.slice(1).split('/')[0]||'home');const marker=location.hash+'|'+path;if(marker===last)return;last=marker;send(key==='assistant'?'assistant':routes[key]||'other');}
 visit();window.addEventListener('hashchange',visit);
 document.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(a&&new URL(a.href,location.href).origin===location.origin&&new URL(a.href,location.href).pathname.includes('/issues/'))send('press-issue-open');});
})();