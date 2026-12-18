// Henter flere steder fra OpenStreetMap + Wikidata og gemmer dem i data/nyc/places.osm.json.
// Popularitet = hvor mange Wikipedia-sprog stedet findes på. Kør:  node tools/osm-places.mjs
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const bb='40.48,-74.3,40.93,-73.68';
const MAP=[['tourism','attraction','sights'],['tourism','viewpoint','views'],['tourism','museum','museums'],['tourism','gallery','museums'],['tourism','zoo','fun'],['tourism','aquarium','fun'],['tourism','theme_park','fun'],['amenity','theatre','shows'],['amenity','arts_centre','shows'],['leisure','park','parks'],['leisure','stadium','shows'],['amenity','restaurant','food'],['amenity','cafe','night'],['amenity','bar','night'],['amenity','pub','night'],['historic','monument','sights'],['historic','memorial','sights'],['building','cathedral','sights']];
const DEFA={sights:'cfvs',views:'cfvs',museums:'cfvs',parks:'cfvs',food:'cfvs',night:'cv',shows:'cv',shop:'cfv',fun:'cfv'};
const MIN={sights:45,views:45,museums:90,parks:60,food:60,night:60,shows:120,shop:60,fun:120};
const q=`[out:json][timeout:180];(${MAP.map(([k,v])=>`nwr["${k}"="${v}"]["wikidata"](${bb});`).join('')});out center tags;`;
console.log('Henter fra OpenStreetMap (Overpass) …');
// Prøver flere Overpass-servere (de er tit overbelastede) og et par gange hver.
const SERVERS=['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://overpass.private.coffee/api/interpreter'];
let j=null,lastErr='';
for(let round=0;round<3&&!j;round++)for(const s of SERVERS){try{const r=await fetch(s,{method:'POST',body:'data='+encodeURIComponent(q),headers:{'Content-Type':'application/x-www-form-urlencoded','User-Agent':'rejsemakker'}});
 if(r.ok){j=await r.json();break}lastErr=s+' svarede '+r.status;console.log(lastErr+', prøver næste …')}catch(e){lastErr=s+': '+e.message;console.log(lastErr)}
 await new Promise(r=>setTimeout(r,3000))}
if(!j)throw new Error('Ingen Overpass-server svarede. Sidste fejl: '+lastErr);console.log(j.elements.length,'elementer');
const items=[];const seen=new Set();
for(const e of j.elements){const t=e.tags||{},wd=t.wikidata;if(!wd||seen.has(wd))continue;const la=e.lat??e.center?.lat,lo=e.lon??e.center?.lon;if(la==null)continue;
 const m=MAP.find(([k,v])=>t[k]===v);if(!m)continue;const n=t['name:da']||t['name:en']||t.name;if(!n)continue;seen.add(wd);items.push({id:'osm-'+e.type[0]+e.id,wd,c:m[2],la:+la.toFixed(5),lo:+lo.toFixed(5),n})}
console.log('Henter popularitet og beskrivelser fra Wikidata …');const out=[];
for(let i=0;i<items.length;i+=50){const b=items.slice(i,i+50);const u=`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=sitelinks|descriptions&languages=da|en&ids=${b.map(x=>x.wd).join('|')}`;
 try{const w=await (await fetch(u,{headers:{'User-Agent':'rejsemakker'}})).json();for(const x of b){const en=w.entities?.[x.wd];if(!en)continue;const sl=Object.keys(en.sitelinks||{}).filter(k=>/wiki$/.test(k)).length;x.sl=sl;x.d=(en.descriptions?.da?.value)||(en.descriptions?.en?.value)||''}}catch(e){}
 await new Promise(r=>setTimeout(r,300))}
items.sort((a,b)=>(b.sl||0)-(a.sl||0));
for(const x of items.slice(0,700)){if(!x.sl||x.sl<4)continue;out.push({id:x.id,c:x.c,la:x.la,lo:x.lo,n:x.n,d:x.d,pop:Math.max(3,Math.min(9,Math.round(Math.log2(x.sl)+1))),usd:null,min:MIN[x.c],a:DEFA[x.c],k:null,src:'osm'})}
fs.writeFileSync(path.join(root,'data/nyc/places.osm.json'),JSON.stringify(out));console.log('Gemte',out.length,'steder i data/nyc/places.osm.json');
