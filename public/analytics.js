'use strict';
(() => {
 if(navigator.globalPrivacyControl===true||navigator.doNotTrack==='1')return;
 const beacon=document.createElement('script');beacon.async=true;beacon.src='https://static.cloudflareinsights.com/beacon.min.js';beacon.setAttribute('data-cf-beacon',JSON.stringify({token:'e86c025dfbfd46a7854b850b3bbf13e6'}));document.head.append(beacon);
 const endpoint='https://phffl-oracle.phffl-league.workers.dev/track';
 const routes={home:'home',season:'standings',seasons:'standings',dynasty:'race-to-three',dynasties:'race-to-three',champions:'champions',owners:'owners',owner:'owner',divisions:'divisions',rivalries:'rivalries',records:'records',players:'players',player:'player',transactions:'transactions',tribunal:'tribunal',drafts:'drafts',podcast:'podcast',press:'press',constitution:'constitution',sources:'sources'};
 function send(section){fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({section}),keepalive:true}).catch(()=>{});}
 let last=null;
 function visit(){const path=location.pathname;const key=path.endsWith('/oracle.html')?'assistant':path.includes('/issues/')?'press':(location.hash.slice(1).split('/')[0]||'home');const marker=location.hash+'|'+path;if(marker===last)return;last=marker;send(key==='assistant'?'assistant':routes[key]||'other');}
 visit();window.addEventListener('hashchange',visit);
 document.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(a&&new URL(a.href,location.href).origin===location.origin&&new URL(a.href,location.href).pathname.includes('/issues/'))send('press-issue-open');});
})();