/* Pulse Player service worker: caches the app shell so it opens fully offline.
   Bump V whenever you change index.html so phones pick up the new version. */
const V='pulse-v2',FONTS='pulse-fonts';
const CORE=['./','./index.html','./manifest.webmanifest'];
const EXTRA=['./icons/icon-192.png','./icons/icon-512.png','./icons/icon-maskable-512.png','./icons/apple-touch-icon.png'];
const FONT_CSS='https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700;800&display=swap';

self.addEventListener('install',e=>{e.waitUntil((async()=>{
 const c=await caches.open(V);
 await c.addAll(CORE);                                   /* must succeed */
 await Promise.allSettled(EXTRA.map(u=>c.add(u)));       /* a missing icon must never break install */
 try{const f=await caches.open(FONTS);if(!(await f.match(FONT_CSS))){const r=await fetch(new Request(FONT_CSS,{mode:'no-cors'}));await f.put(FONT_CSS,r)}}catch(_){}
 await self.skipWaiting()})())});

self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V&&k!==FONTS).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});

self.addEventListener('fetch',e=>{
 const r=e.request;if(r.method!=='GET')return;
 const u=new URL(r.url);
 if(u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com'){
  e.respondWith(caches.open(FONTS).then(async c=>{const hit=await c.match(r);
   const net=fetch(r).then(res=>{if(res.ok||res.type==='opaque')c.put(r,res.clone());return res}).catch(()=>hit||Response.error());
   return hit||net}));return}
 if(u.origin!==location.origin)return; /* lyrics lookups etc. go straight to the network */
 if(r.mode==='navigate'){
  /* network first, but never wait more than 3.5s: a weak connection falls back to the saved copy */
  e.respondWith((async()=>{const c=await caches.open(V),hit=await c.match('./index.html');
   const net=fetch(r).then(res=>{if(res.ok)c.put('./index.html',res.clone());return res});net.catch(()=>{});
   try{return await Promise.race([net,new Promise((_,no)=>setTimeout(no,3500))])}catch(_){return hit||net}})());return}
 e.respondWith(caches.match(r,{ignoreSearch:true}).then(hit=>hit||fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}return res})))});
