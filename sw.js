/* Offline-motor. Hæv VERSION, når filer ændres, så telefonen henter nyt. */
const VERSION='rm-v26';
const SHELL=['./','index.html','css/style.css','css/map.css','js/app.js','js/routes.js','vendor/maplibre-gl.js','vendor/maplibre-gl.css','vendor/pmtiles.js','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','data/cities.json','data/nyc/places.json','data/nyc/places.osm.json','data/nyc/text.da.json','data/nyc/routes.json','data/nyc/links.json','data/nyc/prices.json','data/nyc/nosuggest.json','data/nyc/fallback.geo.json','style/light.json','style/dark.json','i18n/da.json'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==VERSION).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==location.origin||u.pathname.endsWith('.pmtiles'))return;
 if(/\/(data|style|i18n)\//.test(u.pathname)){e.respondWith(caches.open(VERSION).then(async c=>{const hit=await c.match(r);const net=fetch(r).then(x=>{if(x.ok)c.put(r,x.clone());return x}).catch(()=>hit);return hit||net}));return}
 e.respondWith(caches.match(r).then(hit=>hit||fetch(r).then(x=>{if(x.ok&&/\/(assets|icons|vendor|css|js)\//.test(u.pathname)){const y=x.clone();caches.open(VERSION).then(c=>c.put(r,y))}return x}).catch(()=>r.mode==='navigate'?caches.match('index.html'):undefined)))});
