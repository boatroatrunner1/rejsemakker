// Tjekker alle steders koordinater mod OpenStreetMap (Nominatim) og retter små afvigelser.
// Steder, hvor OSM er uenig med mere end 400 m, lægges i tools/geocode-report.json til manuel kontrol.
// Kør:  node tools/geocode-places.mjs   (ca. 3-5 minutter, 1 opslag pr. sekund)
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const pf=path.join(root,'data/nyc/places.json'),tf=path.join(root,'data/nyc/text.da.json');
const places=JSON.parse(fs.readFileSync(pf,'utf8')),text=JSON.parse(fs.readFileSync(tf,'utf8'));
const hav=(a,b,c,d)=>{const r=Math.PI/180,x=Math.sin((c-a)*r/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin((d-b)*r/2)**2;return 12742*Math.asin(Math.sqrt(x))};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const report=[];let fixed=0;
for(const p of places){const name=(text[p.id].n||'').replace(/ \(.*\)/,'').replace(/ & .*/,'');if(p.geo)continue;
 try{const r=await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=3&viewbox=-74.3,40.93,-73.68,40.48&bounded=1&q=${encodeURIComponent(name+', New York')}`,{headers:{'User-Agent':'rejsemakker-data-check'}});const j=await r.json();
  let best=null,bd=1e9;for(const x of j){const d=hav(p.la,p.lo,+x.lat,+x.lon);if(d<bd){bd=d;best=x}}
  if(best&&bd<.4){if(bd>.03){p.la=+(+best.lat).toFixed(5);p.lo=+(+best.lon).toFixed(5);fixed++}p.geo=1}else report.push({id:p.id,name,nu:[p.la,p.lo],osm:best?[+best.lat,+best.lon]:null,afstand_km:best?+bd.toFixed(2):null})}catch(e){report.push({id:p.id,name,fejl:String(e)})}
 await sleep(1100)}
fs.writeFileSync(pf,JSON.stringify(places));fs.writeFileSync(path.join(root,'tools/geocode-report.json'),JSON.stringify(report,null,1));
console.log(`Rettet ${fixed} koordinater. ${report.length} steder skal kontrolleres (se tools/geocode-report.json).`);
