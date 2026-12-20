// Henter flere steder fra OpenStreetMap + Wikidata og gemmer dem i data/nyc/places.osm.json.
// Popularitet = hvor mange Wikipedia-sprog stedet findes på. Kør:  node tools/osm-places.mjs
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const bb='40.48,-74.3,40.93,-73.68';
const MAP=[['tourism','attraction','sights'],['tourism','viewpoint','views'],['tourism','museum','museums'],['tourism','gallery','museums'],['tourism','zoo','fun'],['tourism','aquarium','fun'],['tourism','theme_park','fun'],['amenity','theatre','shows'],['amenity','arts_centre','shows'],['leisure','park','parks'],['leisure','stadium','shows'],['amenity','restaurant','food'],['amenity','cafe','night'],['amenity','bar','night'],['amenity','pub','night'],['historic','monument','sights'],['historic','memorial','sights'],['building','cathedral','sights']];
const DEFA={sights:'cfvs',views:'cfvs',museums:'cfvs',parks:'cfvs',food:'cfvs',night:'cv',shows:'cv',shop:'cfv',fun:'cfv'};
const MIN={sights:45,views:45,museums:90,parks:60,food:60,night:60,shows:120,shop:60,fun:120};
/* "node tools/osm-places.mjs links": kun hjemmeside- og Wikipedia-links til alle steder -> data/nyc/links.json */
if(process.argv[2]==='links'){await links();process.exit(0)}
async function links(){
 const read=f=>JSON.parse(fs.readFileSync(path.join(root,'data/nyc',f),'utf8'));
 const UA={'User-Agent':'rejsemakker'},sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const getJ=async u=>{for(let i=0;i<4;i++){try{const r=await fetch(u,{headers:UA});if(r.ok)return await r.json()}catch(e){}await sleep(2000*(i+1))}console.log('Fejlede:',u.slice(0,90));return null};
 const overpass=async q=>{for(let i=0;i<3;i++)for(const s of ['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://overpass.private.coffee/api/interpreter']){try{const r=await fetch(s,{method:'POST',body:'data='+encodeURIComponent(q),headers:{'Content-Type':'application/x-www-form-urlencoded',...UA}});if(r.ok)return await r.json();console.log(s,r.status)}catch(e){console.log(s,e.message)}await sleep(3000)}throw new Error('Ingen Overpass-server svarede')};
 const far=(a,b,c,d)=>Math.hypot((a-c)*111000,(b-d)*84000);
 const words=n=>String(n).toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/\(.*?\)/g,' ').replace(/['’]/g,'').split(/[^a-z0-9]+/).filter(w=>w.length>1&&!['the','of','and','nyc','new','york','museum','park','restaurant','cafe','bar'].includes(w));
 const same=(x,y)=>{const a=words(x),b=words(y);if(!a.length||!b.length)return false;const [s,l]=a.length<=b.length?[a,b]:[b,a];return s.filter(w=>l.includes(w)).length/s.length>=(s.length>2?.66:1)};
 const cur=read('places.json'),txt=read('text.da.json'),osm=read('places.osm.json'),out={},wd={};
 const names=p=>{const t=(txt[p.id]||{}).n||p.n||'';return[t,t.split(/ & | \(|, /)[0]]};
 console.log('OpenStreetMap: tags for de ekstra steder …');
 const ids={n:[],w:[],r:[]};osm.forEach(p=>ids[p.id[4]].push(p.id.slice(5)));
 const o=await overpass('[out:json][timeout:120];('+[['n','node'],['w','way'],['r','relation']].filter(([k])=>ids[k].length).map(([k,n])=>n+'(id:'+ids[k].join(',')+');').join('')+');out tags;');
 for(const e of o.elements){const id='osm-'+e.type[0]+e.id,t=e.tags||{};out[id]={};const w=t.website||t['contact:website'];if(w)out[id].w=w;if(t.wikidata)wd[id]=t.wikidata}
 console.log('OpenStreetMap: hjemmesider tæt på de håndskrevne steder …');
 const o2=await overpass('[out:json][timeout:180];('+cur.map(p=>`nwr(around:250,${p.la},${p.lo})["name"][~"^(website|contact:website|wikidata)$"~"."];`).join('')+');out center tags;');
 for(const p of cur){const hits=o2.elements.map(e=>({t:e.tags,d:far(p.la,p.lo,e.lat??e.center.lat,e.lon??e.center.lon)})).filter(x=>x.d<=260&&names(p).some(n=>same(n,x.t['name:en']||x.t.name))).sort((a,b)=>(!!b.t.wikidata-!!a.t.wikidata)||a.d-b.d);
  out[p.id]={};const w=hits.map(x=>x.t.website||x.t['contact:website']).find(Boolean);if(w)out[p.id].w=w;const q=hits.map(x=>x.t.wikidata).find(Boolean);if(q)wd[p.id]=q}
 console.log('Wikipedia: opslag for steder uden opslag …');
 for(const p of cur.filter(p=>!wd[p.id])){const n=names(p)[1];const j=await getJ('https://en.wikipedia.org/w/api.php?action=query&format=json&generator=search&gsrlimit=5&gsrsearch='+encodeURIComponent(n+' New York')+'&prop=coordinates|pageprops&ppprop=wikibase_item&colimit=max');
  const hit=Object.values(j?.query?.pages||{}).sort((a,b)=>a.index-b.index).find(x=>x.coordinates&&far(p.la,p.lo,x.coordinates[0].lat,x.coordinates[0].lon)<400&&names(p).some(m=>same(m,x.title)));if(hit?.pageprops)wd[p.id]=hit.pageprops.wikibase_item;await sleep(250)}
 console.log('Wikidata: opslag og officielle hjemmesider …');
 const list=Object.entries(wd),ent={};
 for(let i=0;i<list.length;i+=40){const j=await getJ('https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=sitelinks|claims&sitefilter=dawiki|enwiki&ids='+list.slice(i,i+40).map(x=>x[1]).join('|'));Object.assign(ent,j?.entities||{});await sleep(300)}
 for(const [id,q] of list){const e=ent[q];if(!e)continue;const l=out[id]||(out[id]={}),da=e.sitelinks?.dawiki?.title,en=e.sitelinks?.enwiki?.title;
  const title=da||en;if(title)l.wp='https://'+(da?'da':'en')+'.wikipedia.org/wiki/'+encodeURIComponent(title.replace(/ /g,'_'));
  const off=e.claims?.P856?.find(c=>c.rank!=='deprecated')?.mainsnak?.datavalue?.value;if(!l.w&&off)l.w=off}
 /* håndrettet: automatiske fund, der viste sig at være forkerte */
 const DROP={"soho":["w"],"gv":["w"],"chinatown":["w"],"wsp":["w"],"hudsonriver":["w"],"lincoln":["wp"],"hudsonshops":["w","wp"],"williamsburg":["w","wp"],"museumbroadway":["w","wp"],"dumbo":["w"],"oculus":["w"],"riverside":["wp"],"chelseagal":["wp"],"jazz":["w","wp"],"fifth":["w","wp"],"rooftop":["w","wp"]};for(const id in DROP)for(const k of DROP[id])if(out[id])delete out[id][k];
 for(const id in out){const l=out[id];if(l.w&&!/^https?:\/\//i.test(l.w))l.w='https://'+l.w;if(l.w&&/[\s"<>]/.test(l.w))delete l.w;if(!l.w&&!l.wp)delete out[id]}
 fs.writeFileSync(path.join(root,'data/nyc/links.json'),JSON.stringify(out,null,0));
 const v=Object.values(out);console.log('Gemte links for',v.length,'af',cur.length+osm.length,'steder. Hjemmeside:',v.filter(x=>x.w).length,'Wikipedia:',v.filter(x=>x.wp).length)}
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
