'use strict';
/* Rejsemakker – PWA. Ingen byggetrin: åbn index.html via en webserver. */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const BASE=new URL('./',location.href).href;
let I18N={};const t=(s,v)=>{let r=I18N[s]||s;if(v)for(const k in v)r=r.replace('{'+k+'}',v[k]);return r};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone=o=>JSON.parse(JSON.stringify(o));
const CATS={sights:{n:'Seværdigheder',e:'🗽',c:'#E4572E'},views:{n:'Udsigter',e:'🏙️',c:'#7C5CFF'},museums:{n:'Museer',e:'🖼️',c:'#0891B2'},parks:{n:'Kvarterer & parker',e:'🌳',c:'#4D9F3A'},food:{n:'Mad',e:'🍕',c:'#E8920C'},night:{n:'Barer & caféer',e:'🍸',c:'#9333EA'},shows:{n:'Shows, sport & koncerter',e:'🎭',c:'#DB2777'},shop:{n:'Shopping & markeder',e:'🛍️',c:'#2563EB'},fun:{n:'Forlystelser, zoo & akvarier',e:'🎡',c:'#0F9D58'}};
const WHO={c:'Par',f:'Børnefamilie',v:'Venner / solo',s:'Seniorer'};
const AGES=[[0,3],[4,7],[8,12],[13,17]];
const DAYC=['#e4572e','#2563eb','#0f9d58','#9333ea','#d97706','#0891b2','#db2777'];
const WD=['søn','man','tir','ons','tor','fre','lør'],WDL=['søndag','mandag','tirsdag','onsdag','torsdag','fredag','lørdag'],MON=['jan','feb','mar','apr','maj','jun','jul','aug','sep','okt','nov','dec'];
const DEF={v:2,redit:{},hideRoutes:0,dayFix:0,city:'nyc',lang:'da',days:8,start:'2027-02-21',budget:1000,rate:6.5,tempo:2,mode:'mix',hotel:{name:'',la:40.758,lo:-73.9855,set:0},
 fl:{out:{no:'',ap:'JFK',date:'2027-02-21',time:''},ret:{no:'',ap:'JFK',date:'2027-02-28',time:''}},prio:{},done:{},w:{pop:3,price:3,dist:2,gem:2},plan:[],aud:{who:null,ages:[]},pax:[null,null],useGps:1,ts:0};
function merge(b,o){const r=clone(b);if(o)for(const k in o){if(o[k]&&typeof o[k]==='object'&&!Array.isArray(o[k])&&r[k]&&typeof r[k]==='object'&&!Array.isArray(r[k]))r[k]=merge(r[k],o[k]);else r[k]=o[k]}return r}
let S;try{S=merge(DEF,JSON.parse(localStorage.getItem('rm-state')))}catch(e){S=clone(DEF)}
/* de rejsende: én plads pr. person, alder eller null */
const pax=()=>Math.max(1,(S.pax||[]).length);
/* pris i USD for hele selskabet: hver rejsende efter alder (børnepris/gratis, hvor stedet har det) */
const cost$=p=>{if(!p.usd)return 0;const r=p.pr;if(!r)return p.usd*pax();return S.pax.reduce((a,age)=>{if(age==null)return a+r.adult;if(r.fri!=null&&age<=r.fri)return a;if(r.child&&age>=r.child.fra&&age<=r.child.til)return a+r.child.usd;return a+r.adult},0)};
const forN=()=>pax()===1?t('for én'):pax()===2?t('for to'):t('for {n}',{n:pax()});
let LINKS={},PRICES={};
let CITY={},P=[],PB={},map=null,mapMode='none',gps=null,gpsWatch=0,markers={},hotelMk=null,gpsMk=null,tileInfo=null,placing=0,mapReady=false,deferredInstall=null;
const sel={tab:'map',cat:'all',q:'',sort:'match',day:null,pid:null,heat:0,free:0,indoor:0,gem:0,open:0};
/* ---------- gem ---------- */
let saveT;function save(){S.ts=Date.now();clearTimeout(saveT);saveT=setTimeout(()=>{try{localStorage.setItem('rm-state',JSON.stringify(S))}catch(e){}},300)}
const APPV='rm-v25';
let _db=null;
const idb=()=>_db||(_db=new Promise((res,rej)=>{const r=indexedDB.open('rm-db',1);r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('blobs');d.createObjectStore('tickets',{keyPath:'id'})};r.onsuccess=()=>{const d=r.result;d.onclose=()=>{_db=null};d.onversionchange=()=>{d.close();_db=null};res(d)};r.onerror=()=>{_db=null;rej(r.error)}}));
const idbOp=async(store,mode,fn)=>{const d=await idb();return new Promise((res,rej)=>{const tx=d.transaction(store,mode),st=tx.objectStore(store),rq=fn(st);tx.oncomplete=()=>res(rq&&rq.result);tx.onerror=()=>rej(tx.error);tx.onabort=()=>rej(tx.error||new Error('Lageret afbrød (måske for lidt plads)'))})};
const idbGet=(s,k)=>idbOp(s,'readonly',st=>st.get(k)),idbPut=(s,k,v)=>idbOp(s,'readwrite',st=>k==null?st.put(v):st.put(v,k)),idbDel=(s,k)=>idbOp(s,'readwrite',st=>st.delete(k)),idbAll=s=>idbOp(s,'readonly',st=>st.getAll());
/* ---------- hjælpere ---------- */
const hav=(a,b,c,d)=>{const r=Math.PI/180,x=Math.sin((c-a)*r/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin((d-b)*r/2)**2;return 12742*Math.asin(Math.sqrt(x))};
const km=(p,q)=>hav(p.la,p.lo,q.la,q.lo);
function ref(){if(S.useGps&&gps&&CITY.center&&hav(gps.la,gps.lo,CITY.center[1],CITY.center[0])<80)return gps;return S.hotel}
const refIsGps=()=>ref()===gps;
const dkk=u=>Math.round(u*S.rate/5)*5;
const fm=m=>{m=Math.round(m)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
const dur=m=>m<60?m+' min':(Math.floor(m/60)+' t'+(m%60?' '+(m%60)+' min':''));
const dOf=i=>{const d=new Date(S.start+'T12:00:00');d.setDate(d.getDate()+i);return d};
const fd=d=>d.getDate()+'. '+MON[d.getMonth()];
const km1=k=>(k<10?k.toFixed(1):Math.round(k)).toString().replace('.',',');
const todayDow=()=>{try{return['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(new Date().toLocaleString('en-US',{timeZone:CITY.tz,weekday:'short'}))}catch(e){return new Date().getDay()}};
const freeT=p=>p.pl?t(p.pl):p.src==='osm'?t('Gratis at se'):t('Gratis');
const unkT=n=>t(n===1?'{n} sted uden kendt pris er ikke med i beløbet':'{n} steder uden kendt pris er ikke med i beløbet',{n});
const priceTxt=p=>p.usd==null?t('Pris ukendt'):p.usd===0?freeT(p):t(p.pr&&(p.pr.child||p.pr.fri!=null)?'ca. {x} kr. pr. voksen':'ca. {x} kr. pr. pers.',{x:dkk(p.usd)});
function fits(p){const w=S.aud.who;if(!w)return true;if(!(p.a||'').includes(w))return false;if(w==='f'&&S.aud.ages.length){if(!p.k)return false;return S.aud.ages.some(i=>p.k[0]<=AGES[i][1]&&p.k[1]>=AGES[i][0])}return true}
function score(p){const w=S.w,sum=(w.pop+w.price+w.dist+w.gem)||1,dk=km(ref(),p);const cp=p.pop/10,cr=p.usd==null?.5:p.usd===0?1:1-Math.min(p.usd,60)/60*.9,cd=1-Math.min(dk,8)/8,cg=p.g?1:0;return Math.round(100*(w.pop*cp+w.price*cr+w.dist*cd+w.gem*cg)/sum)}
const wt=p=>(S.prio[p.id]>0?S.prio[p.id]:0)*30+score(p);
function passes(p){if(S.prio[p.id]===-1)return false;if(sel.cat!=='all'&&p.c!==sel.cat)return false;if(sel.free&&(p.usd!==0||p.pl))return false;if(sel.indoor&&!p.in)return false;if(sel.gem&&!p.g)return false;if(sel.open&&(p.cl||[]).includes(todayDow()))return false;if(!fits(p))return false;
 if(sel.q&&!((p.n||'')+' '+(p.d||'')).toLowerCase().includes(sel.q.toLowerCase()))return false;return true}
let tT;function toast(m){const e=$('#toast');e.textContent=m;e.classList.add('show');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('show'),4200)}
/* ---------- data ---------- */
async function getJSON(u,opt){const r=await fetch(u);if(!r.ok)throw new Error(u);return r.json()}
async function loadData(){const cities=await getJSON('data/cities.json');CITY=cities[S.city]||cities.nyc;
 try{if(S.lang!=='da')I18N=await getJSON('i18n/'+S.lang+'.json')}catch(e){}
 const [pl,tx]=await Promise.all([getJSON('data/'+S.city+'/places.json'),getJSON('data/'+S.city+'/text.'+S.lang+'.json').catch(()=>getJSON('data/'+S.city+'/text.da.json'))]);
 P=pl.map(p=>({...p,...(tx[p.id]||{})}));
 try{ROUTES=(await getJSON('data/'+S.city+'/routes.json')).routes||[]}catch(e){ROUTES=[]}
 try{LINKS=await getJSON('data/'+S.city+'/links.json')}catch(e){LINKS={}}
 PRICES={};try{PRICES=await getJSON('data/'+S.city+'/prices.json')}catch(e){}
 try{const osm=await getJSON('data/'+S.city+'/places.osm.json');const ids=new Set(P.map(p=>p.id));osm.forEach(o=>{if(!ids.has(o.id)&&o.n)P.push({a:'cvfs',k:null,usd:null,min:60,pop:5,d:'',t:'',...o,src:'osm'})})}catch(e){}
 try{const pp=(PRICES&&PRICES.places)||{};P.forEach(p=>{const q=pp[p.id];if(q){p.pr=q;p.usd=q.adult}})}catch(e){}
 try{const ns=(await getJSON('data/'+S.city+'/nosuggest.json')).ids||{};P.forEach(p=>{if(ns[p.id])p.ns=ns[p.id]})}catch(e){}
 P.forEach(p=>{PB[p.id]=p;if(!CATS[p.c])p.c='sights'});
 /* hjemrejsedagen skal med i planen (rettes kun én gang, derefter bestemmer brugeren selv antal dage) */
 if(!S.dayFix){S.dayFix=1;const span=Math.round((new Date(S.fl.ret.date+'T12:00:00')-new Date(S.start+'T12:00:00'))/864e5)+1;if(span===S.days+1)S.days=span;save()}
 if(!S.plan||S.plan.length!==S.days)S.plan=Array.from({length:S.days},(_,i)=>(S.plan&&S.plan[i])||{items:[]})}
/* ---------- kort ---------- */
let proto=null;
/* ---------- lokalt offline-kort: gemmes i små stykker og kontrolleres ---------- */
const TK=c=>'tiles2-'+c+'-';
const setDlErr=m=>{try{m?localStorage.setItem('rm-dlerr',m):localStorage.removeItem('rm-dlerr')}catch(e){}};
const dlErrHtml=()=>{let m='';try{m=localStorage.getItem('rm-dlerr')||''}catch(e){}return m?`<div class="noteb">⚠️ ${esc(m)}</div>`:''};
class ChunkSource{constructor(c,meta){this.c=c;this.m=meta;this.cache=new Map()}
 getKey(){return 'local-'+this.c}
 chunk(i){const b=this.cache.get(i);if(b)return Promise.resolve(b);this.pend=this.pend||new Map();let p=this.pend.get(i);if(!p){p=(async()=>{try{DIAG.local.reads++;const x=await idbGet('blobs',TK(this.c)+i),want=Math.min(this.m.chunk,this.m.size-i*this.m.chunk);if(!(x instanceof ArrayBuffer)||x.byteLength!==want)throw new Error(t('Stykke')+' '+(i+1)+' '+t('mangler eller er forkert'));this.cache.set(i,x);if(this.cache.size>8)this.cache.delete(this.cache.keys().next().value);return x}catch(e){DIAG.local.errs++;DIAG.local.last=String(e&&e.message||e).slice(0,100);throw e}finally{this.pend.delete(i)}})();this.pend.set(i,p)}return p}
 async getBytes(off,len){const cs=this.m.chunk,end=Math.min(off+len,this.m.size),out=new Uint8Array(Math.max(0,end-off));for(let p=off;p<end;){const i=Math.floor(p/cs),b=await this.chunk(i),s=p-i*cs,n=Math.min(end-p,b.byteLength-s);out.set(new Uint8Array(b,s,n),p-off);p+=n}return{data:out.buffer}}}
/* prøveopslag: kan vi læse kortets hoved og en rigtig flise midt i byen? */
async function checkTiles(p){const h=await p.getHeader();if(!h||!(h.maxZoom>=10))throw new Error(t('kortets hoved kan ikke læses'));const z=Math.min(12,h.maxZoom),c=CITY.center,n=2**z,x=Math.floor((c[0]+180)/360*n),la=c[1]*Math.PI/180,y=Math.floor((1-Math.log(Math.tan(la)+1/Math.cos(la))/Math.PI)/2*n),r=await p.getZxy(z,x,y);if(!r||!r.data||!r.data.byteLength)throw new Error(t('kortfliser kan ikke læses'));return true}
const delTiles=async c=>{try{localStorage.removeItem('rm-nolocal')}catch(e){}return idbOp('blobs','readwrite',st=>{for(let i=0;i<100;i++)st.delete(TK(c)+i);st.delete(TK(c)+'meta');return st.delete('tiles-'+c)})};
async function openLocalTiles(){
 let skip='';try{skip=localStorage.getItem('rm-nolocal')||''}catch(e){}
 const meta=await idbGet('blobs',TK(S.city)+'meta');
 if(!meta){ /* gammel kopi (én stor fil) fra før: brug den kun hvis den kan læses */
  const old=await idbGet('blobs','tiles-'+S.city);if(!old)return null;
  if(skip==='legacy')return null;
  try{const p=new pmtiles.PMTiles(new pmtiles.FileSource(new File([old],S.city+'.pmtiles')));await checkTiles(p);proto.add(p);return{url:'pmtiles://'+p.source.getKey(),local:1,size:old.size,meta:null}}
  catch(e){await idbDel('blobs','tiles-'+S.city).catch(()=>{});setDlErr(t('Den gamle kopi af kortet kunne ikke læses og er fjernet. Hent offline-kort igen.')+' ('+e.message+')');return null}}
 if(skip===String(meta.ts))return null;
 try{if(!meta.ok||meta.v!==2)throw new Error(t('hentningen blev aldrig færdig'));const keys=new Set(await idbOp('blobs','readonly',st=>st.getAllKeys()));for(let i=0;i<meta.n;i++)if(!keys.has(TK(S.city)+i))throw new Error(t('stykke')+' '+(i+1)+' '+t('af')+' '+meta.n+' '+t('mangler'));const src=new ChunkSource(S.city,meta),p=new pmtiles.PMTiles(src);await checkTiles(p);proto.add(p);return{url:'pmtiles://'+src.getKey(),local:1,size:meta.size,meta}}
 catch(e){setDlErr(t('Den hentede kopi kan ikke læses')+' ('+e.message+'). '+t('Appen bruger kortet fra nettet. Tryk Hent offline-kort for at prøve igen.'));return null}}
async function downloadTiles(){
 const u=new URL(CITY.pmtiles,BASE).href,pg=$('#tprog'),bar=pg.firstElementChild,C=S.city,CH=2*1024*1024,btn=document.querySelector('[data-a="dltiles"]');
 pg.style.display='block';bar.style.width='0%';if(btn)btn.disabled=true;
 try{
  setDlErr('');
  if(navigator.storage&&navigator.storage.persist){try{await navigator.storage.persist()}catch(e){}}
  /* rigtig størrelse (ikke den pakkede, som hjemmesiden kan oplyse) */
  const h=await fetch(u,{headers:{Range:'bytes=0-0'},cache:'no-store'}),size=+((h.headers.get('content-range')||'').split('/')[1]);
  if(h.status!==206||!size)throw new Error(t('kunne ikke finde kortets størrelse'));
  if(navigator.storage&&navigator.storage.estimate){const e=await navigator.storage.estimate();if(e.quota&&e.quota-e.usage<size*1.1)throw new Error(t('der er ikke plads nok på telefonen')+' ('+Math.round((e.quota-e.usage)/1e6)+' MB '+t('ledig')+', '+Math.round(size/1e6)+' MB '+t('skal bruges')+')')}
  await delTiles(C);
  const n=Math.ceil(size/CH);
  for(let i=0;i<n;i++){const a=i*CH,b=Math.min(size,a+CH)-1,want=b-a+1;let buf=null,last='';
   for(let k=0;k<3&&!buf;k++){try{const r=await fetch(u,{headers:{Range:`bytes=${a}-${b}`},cache:'no-store'});if(r.status!==206)throw new Error(t('svar')+' '+r.status);if(r.headers.get('content-encoding'))throw new Error(t('pakket svar'));if(+((r.headers.get('content-range')||'').split('/')[1])!==size)throw new Error(t('filen blev ændret under hentning'));const x=await r.arrayBuffer();if(x.byteLength!==want)throw new Error(t('fik')+' '+x.byteLength+' '+t('af')+' '+want+' byte');buf=x}catch(e){last=e.message;await new Promise(r=>setTimeout(r,800*(k+1)))}}
   if(!buf)throw new Error(t('stykke')+' '+(i+1)+' '+t('af')+' '+n+' '+t('kunne ikke hentes')+' ('+last+')');
   await idbPut('blobs',TK(C)+i,buf);bar.style.width=Math.round((i+1)/n*100)+'%'}
  /* kontrol: læs alt tilbage fra lageret, og slå en rigtig flise op */
  const meta={v:2,size,chunk:CH,n,ts:Date.now()},src=new ChunkSource(C,meta);
  for(let i=0;i<n;i++)await src.chunk(i);
  await checkTiles(new pmtiles.PMTiles(src));
  meta.ok=1;await idbPut('blobs',TK(C)+'meta',meta);
  toast(t('Kortet er hentet og kontrolleret. Starter forfra…'));setTimeout(()=>location.reload(),900)
 }catch(e){await delTiles(C).catch(()=>{});setDlErr(t('Hentningen mislykkedes')+': '+e.message);toast(t('Hentningen mislykkedes. Se beskeden under tandhjulet.'));pg.style.display='none';if(btn)btn.disabled=false;if(inMore())renderTrip()}}
function fillProtected(){if(navigator.storage&&navigator.storage.persisted)navigator.storage.persisted().then(p=>{const el=$('#prot');if(el)el.textContent=p?t('ja'):t('nej')}).catch(()=>{})}
async function tileSource(){if(!window.pmtiles)return null;if(!proto){proto=new pmtiles.Protocol();maplibregl.addProtocol('pmtiles',proto.tile)}
 try{const L=await openLocalTiles();if(L)return L}catch(e){}
 if(navigator.onLine!==false){try{const u=new URL(CITY.pmtiles,BASE).href;const r=await fetch(u,{method:'HEAD'});if(r.ok&&!/text\/html/.test(r.headers.get('content-type')||''))return{url:'pmtiles://'+u,size:+r.headers.get('content-length')||0}}catch(e){}}
 return null}
let forceLight=false;try{forceLight=sessionStorage.getItem('rm-forcelight')==='1'}catch(e){}
const dark=()=>S.look==='dark'||(S.look!=='light'&&!forceLight&&matchMedia('(prefers-color-scheme: dark)').matches);
/* Kortdiagnose: gemmer fejl, så de kan ses i fanen Tur */
const DIAG={errs:[],drawn:null,tries:0,gl:'ukendt',tileErrs:0,local:{reads:0,errs:0,last:''}};
/* den hentede kopi virker ikke: husk det, og brug kortet fra nettet i stedet */
function dropLocal(reason){try{const mark=tileInfo&&tileInfo.meta?String(tileInfo.meta.ts):'legacy';if(localStorage.getItem('rm-nolocal')!==mark){localStorage.setItem('rm-nolocal',mark);setDlErr(t('Den hentede kopi virker ikke på denne telefon')+' ('+reason+'). '+t('Appen bruger kortet fra nettet. Tryk Hent offline-kort for at prøve igen.'));location.reload();return true}}catch(e){}return false}
try{const cv=document.createElement('canvas'),g=cv.getContext('webgl2')||cv.getContext('webgl');if(!g)DIAG.gl='ingen WebGL';else{const x=g.getExtension('WEBGL_debug_renderer_info');DIAG.gl=(x?g.getParameter(x.UNMASKED_RENDERER_WEBGL):'skjult')+' (maks '+g.getParameter(g.MAX_TEXTURE_SIZE)+')'}}catch(e){DIAG.gl='fejl'}
function checkBlank(){if(!map||mapMode==='fallback')return;
 /* skærmen er slukket eller appen ligger i baggrunden: så tegnes kortet ikke, og kopien må ikke dømmes */
 if(document.hidden){document.addEventListener('visibilitychange',()=>setTimeout(checkBlank,7000),{once:true});return}
 /* kortet blev aldrig klar med den hentede kopi */
 if(mapMode==='local'&&!mapReady){if(DIAG.tries++<2){setTimeout(checkBlank,5000);return}if(dropLocal(t('kortet blev aldrig klar')))return}
 if(!map.areTilesLoaded()&&DIAG.tries++<4){setTimeout(checkBlank,5000);return}
 let n=-1;try{const ls=['earth','water','landuse','roads_other','buildings'].filter(id=>map.getLayer(id));if(ls.length)n=map.queryRenderedFeatures({layers:ls}).length}catch(e){}
 DIAG.drawn=n;
 /* den hentede kopi gav et tomt kort: brug kortet fra nettet i stedet */
 if(n===0&&mapMode==='local'&&dropLocal(t('tomt kort')))return;
 if(n===0&&dark()&&!forceLight&&S.look!=='dark'){try{if(sessionStorage.getItem('rm-forcelight')!=='1'){sessionStorage.setItem('rm-forcelight','1');location.reload()}}catch(e){}}
 if(inMore())renderTrip()}
async function buildStyle(){tileInfo=await tileSource();
 if(tileInfo){mapMode=tileInfo.local?'local':'remote';let txt=await (await fetch('style/'+(dark()?'dark':'light')+'.json')).text();txt=txt.replace(/\{\{BASE\}\}/g,BASE).replace('"{{TILES}}"',JSON.stringify(tileInfo.url));return JSON.parse(txt)}
 mapMode='fallback';const d=dark(),c=d?{w:'#12253d',l:'#1c2536',m:'#222d40',p:'#24402f',s:'#33425c'}:{w:'#cfe2f1',l:'#efe9da',m:'#f8f4ea',p:'#cde6c3',s:'#d8d0bc'};
 return{version:8,sources:{geo:{type:'geojson',data:BASE+'data/'+S.city+'/fallback.geo.json'}},layers:[{id:'bg',type:'background',paint:{'background-color':c.w}},{id:'land',type:'fill',source:'geo',filter:['==',['get','k'],'land'],paint:{'fill-color':c.l}},{id:'manh',type:'fill',source:'geo',filter:['==',['get','k'],'manh'],paint:{'fill-color':c.m}},{id:'manhl',type:'line',source:'geo',filter:['==',['get','k'],'manh'],paint:{'line-color':c.s,'line-width':1.5}},{id:'park',type:'fill',source:'geo',filter:['==',['get','k'],'park'],paint:{'fill-color':c.p}},{id:'hl',type:'line',source:'geo',filter:['==',['get','k'],'hl'],paint:{'line-color':'#6fbf73','line-width':3}},{id:'br',type:'line',source:'geo',filter:['==',['get','k'],'br'],paint:{'line-color':'#b8ae94','line-width':3}}]}}
async function initMap(){const style=await buildStyle();
 map=new maplibregl.Map({container:'map',style,center:CITY.center,zoom:CITY.zoom,minZoom:8.5,maxZoom:18.5,attributionControl:{compact:true},dragRotate:false,pitchWithRotate:false,maxBounds:[[CITY.bbox[0]-.3,CITY.bbox[1]-.3],[CITY.bbox[2]+.3,CITY.bbox[3]+.3]]});
 map.touchZoomRotate.disableRotation();
 map.on('load',()=>{mapReady=true;map.addSource('route',{type:'geojson',data:{type:'FeatureCollection',features:[]}});map.addLayer({id:'route-l',type:'line',source:'route',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':['get','c'],'line-width':4,'line-opacity':.85,'line-dasharray':[1,1.6]}});
  map.addSource('heat',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
  map.addLayer({id:'heat-l',type:'heatmap',source:'heat',layout:{visibility:'none'},paint:{'heatmap-weight':['get','w'],'heatmap-intensity':['interpolate',['linear'],['zoom'],9,.6,15,1.4],'heatmap-radius':['interpolate',['linear'],['zoom'],9,12,13,36,16,80],'heatmap-opacity':.7,'heatmap-color':['interpolate',['linear'],['heatmap-density'],0,'rgba(255,199,44,0)',.2,'rgba(255,199,44,.55)',.5,'rgba(255,120,0,.75)',1,'rgba(220,30,0,.9)']}});
  refreshMap();if(rsel.id)fitRoute();if(mapMode==='fallback')mapNote()});
 map.on('moveend',renderMarkers);
 map.on('click',e=>{if(placing){setHotelAt(e.lngLat.lat,e.lngLat.lng);return}if(sel.pid){sel.pid=null;refreshMap()}});
 map.on('error',e=>{try{const m=String((e&&e.error&&e.error.message)||(e&&e.message)||e).slice(0,140);if(DIAG.errs.length<6&&!DIAG.errs.includes(m))DIAG.errs.push(m);if(mapMode==='local'&&e&&e.sourceId==='protomaps'&&++DIAG.tileErrs>=3)dropLocal(m)}catch(_){}});
 setTimeout(checkBlank,7000);}
function mapNote(){const h=$('#hint');h.style.display='block';h.innerHTML=t('Forenklet kort. Hent kortet under tandhjulet for fuldt kort.');setTimeout(()=>{if(!placing)h.style.display='none'},6000)}
function dayItems(d){return(S.plan[d]&&S.plan[d].items||[]).map(i=>PB[i]).filter(Boolean)}
function markerEl(p,idx){const c=CATS[p.c];let e=markers[p.id];const pri=S.prio[p.id]||0;
 if(!e){const el=document.createElement('div');el.addEventListener('click',ev=>{ev.stopPropagation();selectPlace(p.id)});e={el,mk:new maplibregl.Marker({element:el}).setLngLat([p.lo,p.la]).addTo(map)};markers[p.id]=e}
 const el=e.el;el.className='mk'+(pri>0?' star':'')+(sel.pid===p.id?' sel':'')+(S.done[p.id]?' done':'')+(sel.day!=null&&!idx?' dim':'');el.style.background=c.c;
 el.innerHTML=c.e+(idx?`<span class="nb">${idx}</span>`:'')+((pri>0||sel.pid===p.id||idx||map.getZoom()>14.3)?`<span class="lb">${esc((p.n||'').replace(/ \(.*\)/,''))}</span>`:'');return e}
function mapItems(){const r=rsel.id&&routeById(rsel.id);return r?routeStops(r).map(x=>PB[x.id]):sel.day!=null?dayItems(sel.day):[]}
let clusterMks=[];
const worldPx=(p,z)=>{const W=512*2**z,s=Math.sin(p.la*Math.PI/180);return[(p.lo+180)/360*W,(.5-Math.log((1+s)/(1-s))/(4*Math.PI))*W]};
/* steder tæt på hinanden samles, når man er zoomet ud (regnet over alle steder, så klyngerne ikke hopper, når kortet flyttes) */
function cluster(list,z){const out=[];list.forEach(p=>{const q=worldPx(p,z);const c=z<15&&out.find(c=>Math.abs(c.x-q[0])<46&&Math.abs(c.y-q[1])<46);if(c)c.m.push(p);else out.push({x:q[0],y:q[1],m:[p]})});return out}
function renderMarkers(){if(!mapReady)return;const b=map.getBounds(),items=mapItems(),idx={};items.forEach((p,i)=>idx[p.id]=i+1);
 /* valgt rute eller en dag med stop: vis kun de stop */
 const loose=rsel.id||(sel.day!=null&&items.length)?[]:P.filter(p=>passes(p)&&!idx[p.id]&&sel.pid!==p.id).sort((a,c)=>wt(c)-wt(a));
 let single=items.concat(sel.pid&&PB[sel.pid]&&!idx[sel.pid]?[PB[sel.pid]]:[]);
 clusterMks.forEach(m=>m.remove());clusterMks=[];
 cluster(loose,map.getZoom()).forEach(c=>{if(!c.m.some(p=>b.contains([p.lo,p.la])))return;if(c.m.length===1){single.push(c.m[0]);return}
  const la=c.m.reduce((a,p)=>a+p.la,0)/c.m.length,lo=c.m.reduce((a,p)=>a+p.lo,0)/c.m.length;const el=document.createElement('div');el.className='clus';el.textContent=c.m.length;el.setAttribute('aria-label',c.m.length+' '+t('steder'));
  el.addEventListener('click',ev=>{ev.stopPropagation();map.easeTo({center:[lo,la],zoom:Math.min(16,map.getZoom()+1.8)})});clusterMks.push(new maplibregl.Marker({element:el}).setLngLat([lo,la]).addTo(map))});
 single=single.filter(p=>idx[p.id]||sel.pid===p.id||b.contains([p.lo,p.la])).slice(0,220);const keep=new Set(single.map(p=>p.id));
 for(const id in markers)if(!keep.has(id)){markers[id].mk.remove();delete markers[id]}
 single.forEach(p=>markerEl(p,idx[p.id]||0))}
function updateOverlays(){if(!mapReady)return;const items=mapItems();
 const f=[];if(items.length){f.push({type:'Feature',properties:{c:DAYC[(sel.day||0)%7]},geometry:{type:'LineString',coordinates:(rsel.id?items:[S.hotel,...items]).map(p=>[p.lo,p.la])}})}
 map.getSource('route').setData({type:'FeatureCollection',features:f});
 map.getSource('heat').setData({type:'FeatureCollection',features:P.filter(passes).map(p=>({type:'Feature',properties:{w:Math.min(1,(.3+score(p)/100)*(1+(S.prio[p.id]>0?S.prio[p.id]*.5:0))/2)},geometry:{type:'Point',coordinates:[p.lo,p.la]}}))});
 map.setLayoutProperty('heat-l','visibility',sel.heat?'visible':'none');
 if(!hotelMk){const el=document.createElement('div');el.className='hotelmk';el.textContent='🏨';hotelMk=new maplibregl.Marker({element:el}).setLngLat([S.hotel.lo,S.hotel.la]).addTo(map)}else hotelMk.setLngLat([S.hotel.lo,S.hotel.la]);
 updateGpsMk()}
function updateGpsMk(){if(!mapReady||!gps)return;if(!gpsMk){const el=document.createElement('div');el.className='gpsmk';gpsMk=new maplibregl.Marker({element:el}).setLngLat([gps.lo,gps.la]).addTo(map)}else gpsMk.setLngLat([gps.lo,gps.la])}
function buildDaybar(){const el=$('#daySel');if(!el)return;el.innerHTML=`<option value="">${t('Hele turen')}</option>`+Array.from({length:S.days},(_,i)=>`<option value="${i}">${t('Dag')} ${i+1} · ${WD[dOf(i).getDay()]} ${dOf(i).getDate()}/${dOf(i).getMonth()+1}</option>`).join('');el.value=sel.day==null?'':sel.day;
 const n=activeFilters(),f=$('#filtN');f.textContent=n;f.style.display=n?'':'none'}
function refreshMap(){buildDaybar();renderRouteBar();renderRoutePanel();$('#gpsBtn').classList.toggle('on',!!gpsWatch);if(!mapReady)return;updateOverlays();renderMarkers();renderPeek()}
function fitPts(pts,pad){if(!map||!pts.length)return;const b=new maplibregl.LngLatBounds();pts.forEach(p=>b.extend([p.lo,p.la]));map.fitBounds(b,{padding:{top:70,bottom:innerWidth>=900?90:Math.min(snapHeights()[snap]+30,($('#mapPane').clientHeight||600)*.6),left:pad,right:pad},maxZoom:15.5,duration:600})}
/* ---------- GPS ---------- */
let lastList=0;
function startGps(){if(!navigator.geolocation){toast(t('GPS findes ikke i denne browser'));return}
 if(gpsWatch){stopGps();return}
 S.useGps=1;save();
 gpsWatch=navigator.geolocation.watchPosition(pos=>{const first=!gps;gps={la:pos.coords.latitude,lo:pos.coords.longitude,acc:pos.coords.accuracy};updateGpsMk();
  if(first){const near=hav(gps.la,gps.lo,CITY.center[1],CITY.center[0])<80;if(near&&map)map.easeTo({center:[gps.lo,gps.la],zoom:Math.max(map.getZoom(),14.5)});else toast(t('Du er ikke i New York. Afstande regnes fra hotellet.'))}
  if(Date.now()-lastList>15000||first){lastList=Date.now();renderPlaces();renderMarkers();if(sel.tab==='home')renderHome()}$('#gpsBtn').classList.add('on')},
  err=>{gpsWatch=0;$('#gpsBtn').classList.remove('on');toast(err.code===1?t('Giv appen lov til at bruge din placering i telefonens indstillinger.'):t('Kan ikke finde din position lige nu.'))},{enableHighAccuracy:true,maximumAge:10000,timeout:25000})}
function stopGps(){if(gpsWatch)navigator.geolocation.clearWatch(gpsWatch);gpsWatch=0;$('#gpsBtn').classList.remove('on');toast(t('GPS slået fra'))}
/* ---------- steder ---------- */
function badges(p){let h=p.usd===0?`<span class="badge free">${freeT(p)}</span>`:`<span class="badge">${priceTxt(p)}</span>`;h+=`<span class="badge">⏱ ${dur(p.min)}</span><span class="badge">${refIsGps()?'🎯':'🏨'} ${km1(km(ref(),p))} km</span><span class="badge">★ ${p.pop}/10</span>`;
 if(p.g)h+=`<span class="badge gem">💎 ${t('Skjult perle')}</span>`;if(p.in)h+=`<span class="badge">🏠 ${t('Indendørs')}</span>`;if(p.cl)h+=`<span class="badge cl">${t('Lukket')} ${p.cl.map(i=>WD[i]).join(', ')}</span>`;
 if(p.k&&p.k[1]-p.k[0]<17)h+=`<span class="badge">👶 ${p.k[0]}–${p.k[1]} ${t('år')}</span>`;return h}
const scRing=p=>{const s=score(p),c=s>=70?'#1f9d6b':s>=50?'#e08a00':'#98a2b3';return`<div class="sc" style="--p:${s};--c:${c}"><b>${s}</b></div>`};
const starBtn=p=>{const v=S.prio[p.id]||0;return`<button class="star ${v>0?'on':''}" data-a="cycle" data-id="${p.id}" aria-label="Prioritet">${v===3?'🔥':v===2?'⭐':v===1?'👍':'☆'}</button>`};
const SORTS=[['match','Bedste match'],['pop','Mest populære'],['price','Billigste først'],['dist','Tættest på mig'],['az','A–Å']];
/* valgte filtre som små mærker med kryds */
function filterTags(){const l=[];if(sel.q)l.push(['q','”'+sel.q+'”']);if(sel.cat!=='all')l.push(['cat',t(CATS[sel.cat].n)]);if(S.aud.who)l.push(['who',t(WHO[S.aud.who])]);S.aud.ages.slice().sort().forEach(i=>l.push(['age'+i,AGES[i][0]+'–'+AGES[i][1]+' '+t('år')]));
 [['free','Gratis'],['indoor','Indendørs'],['gem','Skjulte perler'],['open','Åbent i dag']].forEach(([f,n])=>{if(sel[f])l.push([f,t(n)])});
 return l.length?`<div class="tags">${l.map(([k,n])=>`<button class="tag" data-a="unf" data-k="${k}" aria-label="${t('Fjern filter')} ${esc(n)}">${esc(n)} <b>✕</b></button>`).join('')}</div>`:''}
function removeFilter(k){if(k==='q')sel.q='';else if(k==='cat')sel.cat='all';else if(k==='who')S.aud={who:null,ages:[]};else if(k.startsWith('age'))S.aud.ages=S.aud.ages.filter(i=>i!==+k.slice(3));else sel[k]=0;filtersChanged()}
function sortSheet(){$('#sheetIn').innerHTML=`<div id="ssheet"><div class="row sp"><b style="font-size:17px">${t('Sortér')}</b><button class="ic" data-a="closesheet" aria-label="${t('Luk')}">✕</button></div><div class="menu">${SORTS.map(([k,n])=>`<button class="btn ${sel.sort===k?'pri':''}" data-a="sortby" data-k="${k}">${t(n)}</button>`).join('')}</div>
 <h3>${t('Afstand regnes fra')}</h3><div class="row g8"><button class="btn ${refIsGps()?'':'pri'}" style="flex:1" data-a="distfrom" data-k="hotel">${t('Hotellet')}</button><button class="btn ${refIsGps()?'pri':''}" style="flex:1" data-a="distfrom" data-k="gps">${t('Min position')}</button></div></div>`;$('#sheet').classList.add('show')}
/* vis de filtrerede steder på kortet */
function placesOnMap(){rsel.id=null;sel.day=null;sel.pid=null;snap='min';setTab('map');refreshMap();const l=P.filter(passes);if(l.length&&l.length<P.length&&innerWidth<900)setTimeout(()=>fitPts(l,50),300)}
/* kort linje og højst ét mærke; resten vises, når man trykker på stedet */
function placeCard(p){const c=CATS[p.c],price=p.usd==null?t('Pris ukendt'):p.usd===0?freeT(p):priceTxt(p);
 const mark=p.cl?`<span class="badge cl">${t('Lukket')} ${p.cl.map(i=>WD[i]).join(', ')}</span>`:p.g?`<span class="badge gem">${t('Skjult perle')}</span>`:p.in?`<span class="badge">${t('Indendørs')}</span>`:'';
 return`<div class="pl" data-a="open" data-id="${p.id}" style="${S.done[p.id]?'opacity:.5':''}"><div class="em" style="background:${c.c}">${c.e}</div><div class="tx"><div class="nm">${esc(p.n)}</div><div class="line">${price} · ${dur(p.min)} · ${km1(km(ref(),p))} km</div>${mark?`<div class="meta">${mark}</div>`:''}</div>${scRing(p)}${starBtn(p)}</div>`}
function renderPlaces(){const ae=document.activeElement;if(ae&&ae.id==='q'&&sel.tab==='places'&&ae._busy)return;
 let list=P.filter(passes);const k=sel.sort;list.sort((a,b)=>k==='match'?wt(b)-wt(a):k==='pop'?b.pop-a.pop:k==='price'?(a.usd==null?99:a.usd)-(b.usd==null?99:b.usd):k==='dist'?km(ref(),a)-km(ref(),b):(a.n||'').localeCompare(b.n||'','da'));
 const total=list.length;list=list.slice(0,150);const n=activeFilters(),row=$('#catRow'),sx=row?row.scrollLeft:0;
 let h=`<input id="q" placeholder="${t('Søg: fx pizza, museum, zoo…')}" value="${esc(sel.q)}" autocomplete="off">
 <div class="chips" id="catRow"><button class="cat ${sel.cat==='all'?'on':''}" data-a="cat" data-c="all">${t('Alle')}</button>${Object.keys(CATS).map(c=>`<button class="cat ${sel.cat===c?'on':''}" data-a="cat" data-c="${c}">${t(CATS[c].n)}</button>`).join('')}</div>
 <div class="tools"><button class="btn" data-a="filters">${t('Filtre')}${n?` <b class="cnt">${n}</b>`:''}</button><button class="btn" data-a="sortopen">${t('Sortér')}</button><div class="seg"><button class="on" aria-pressed="true">${t('Liste')}</button><button data-a="onmap" aria-pressed="false">${t('Kort')}</button></div></div>
 ${filterTags()}
 <p class="small mut" style="margin:10px 0 8px"><b>${total} ${t('steder')}</b> · ${t((SORTS.find(x=>x[0]===k)||SORTS[0])[1]).toLowerCase()} · ${refIsGps()?t('afstand fra din position'):t('afstand fra hotellet')}<br>${t('Stjernen sætter prioritet: 👍 gerne, ⭐ vil se, 🔥 skal ses. Tryk igen for at skifte.')}</p>`;
 list.forEach(p=>h+=placeCard(p));
 if(!total)h+=`<div class="card mut">${t('Ingen steder passer til søgningen og filtrene.')}</div>`;
 if(total>150)h+=`<p class="small mut">${t('Viser de 150 bedste. Brug søgning og filtre for at se flere.')}</p>`;
 $('#v-places').innerHTML=h;$('#catRow').scrollLeft=sx;const q=$('#q');q.addEventListener('input',e=>{sel.q=e.target.value;e.target._busy=1;clearTimeout(q._t);q._t=setTimeout(()=>{const pos=q.selectionStart;e.target._busy=0;renderPlaces();const n=$('#q');n.focus();n.setSelectionRange(pos,pos);renderMarkers();updateOverlays();buildDaybar()},250)})}
/* kort dansk beskrivelse: de første 1-2 sætninger */
const shortDesc=d=>{const m=(d||'').match(/^.*?[.!?](?:\s+.*?[.!?])?(?=\s|$)/);return (m?m[0]:d||'').slice(0,230)};
const online=()=>navigator.onLine!==false;
/* Læs mere: stedets egen side, ellers Wikipedia, ellers Google-søgning */
function readMoreUrl(p){const l=LINKS[p.id]||{};return l.w||l.wp||'https://www.google.com/search?q='+encodeURIComponent((p.n||'').replace(/ \(.*\)/,'')+' '+(CITY.name||''))}
const gmapsUrl=p=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent((p.n||'').replace(/ \(.*\)/,'')+' '+(CITY.name||''));
const defDay=()=>{const d=planOpen!=null?planOpen:sel.day;return d!=null&&d<S.days?d:Math.max(0,S.plan.findIndex(x=>!(x.items||[]).length))};
const dayOptions=(sel0)=>Array.from({length:S.days},(_,i)=>`<option value="${i}" ${i===sel0?'selected':''}>${t('Dag')} ${i+1} · ${WD[dOf(i).getDay()]} ${dOf(i).getDate()}/${dOf(i).getMonth()+1}</option>`).join('');
function priceNote(p){const q=p.pr,chk=PRICES&&PRICES.checked;if(!p.usd)return'';if(!q)return`<p class="small mut">${t('Prisen er mit skøn og er ikke tjekket mod stedets egen side.')}</p>`;return`<p class="small mut">${q.status==='bekræftet'?t('Pris tjekket mod stedets egen side'):t('Pris delvist tjekket (se note)')} ${chk||''}. ${esc(q.note||'')} ${q.child?t('Børn {a}–{b} år: ca. {x} kr.',{a:q.child.fra,b:q.child.til,x:dkk(q.child.usd)}):''} ${q.fri!=null?t('Gratis til og med {n} år.',{n:q.fri}):''} <a target="_blank" rel="noopener" href="${q.src}">${t('Billetside')} ↗</a></p>`}
function infoStats(p){return`<div class="istats"><span>${p.usd==null?t('Pris ukendt'):p.usd?'ca. '+dkk(cost$(p))+' kr. '+forN():freeT(p)}</span><span>⏱ ${dur(p.min)}</span><span>${km1(km(ref(),p))} km ${refIsGps()?t('fra mig'):t('fra hotel')}</span></div>`}
function infoButtons(p,id){return`<div class="row g8 wrap" style="margin-top:10px">${online()?`<a class="btn" target="_blank" rel="noopener" data-more href="${readMoreUrl(p)}">${t('Læs mere')} ↗</a>`:''}<a class="btn" target="_blank" rel="noopener" href="${gmapsUrl(p)}">${t('Vis på Google Maps')} ↗</a></div>
 <div class="row g8" style="margin-top:8px"><select id="${id}" aria-label="${t('Vælg dag')}" style="flex:0 0 38%">${dayOptions(defDay())}</select><button class="btn pri" style="flex:1" data-a="addto" data-id="${p.id}" data-sel="${id}">＋ ${t('Tilføj til min plan')}</button></div>`}
function placeSheet(p){const c=CATS[p.c],v=S.prio[p.id]||0;
 return`<div class="row sp"><div class="row"><div class="em" style="width:46px;height:46px;border-radius:13px;display:grid;place-items:center;font-size:23px;background:${c.c}">${c.e}</div><div><b style="font-size:17px">${esc(p.n)}</b><div class="small mut">${t(c.n)}</div></div></div><button class="ic" data-a="closesheet">✕</button></div>
 ${p.d?`<p style="line-height:1.45">${esc(shortDesc(p.d))}</p>`:''}${infoStats(p)}${infoButtons(p,'addDay')}${p.t?`<p class="small" style="background:var(--card);border:1px solid var(--line);border-radius:12px;padding:9px 11px">💡 <b>${t('Tip')}:</b> ${esc(p.t)}</p>`:''}
 ${priceNote(p)}<h3>${t('Flere detaljer')}</h3><div class="stats"><div><b>${p.pop}/10</b><small>${t('Popularitet')}</small></div><div><b>${p.usd==null?t('Pris ukendt'):p.usd?'ca. '+dkk(cost$(p))+' kr':freeT(p)}</b><small>${forN()}</small></div><div><b>${dur(p.min)}</b><small>${t('Tid')}</small></div><div><b>${km1(km(ref(),p))} km</b><small>${refIsGps()?t('fra mig'):t('fra hotel')}</small></div></div>
 <div class="meta" style="margin:0 0 8px">${(p.a||'').split('').map(x=>`<span class="badge">${t(WHO[x])}</span>`).join('')}${p.k?`<span class="badge">👶 ${p.k[0]}–${p.k[1]} ${t('år')}</span>`:''}</div>
 ${p.cl?`<p class="small" style="color:#b42318">⚠️ ${t('Lukket')} ${p.cl.map(i=>WDL[i]).join(' / ')}.</p>`:''}
 <label>${t('Prioritet')}</label><div class="seg"><button class="${v===-1?'on':''}" data-a="prio" data-id="${p.id}" data-v="-1">✕ ${t('Fravælg')}</button><button class="${v===0?'on':''}" data-a="prio" data-id="${p.id}" data-v="0">${t('Neutral')}</button><button class="${v===1?'on':''}" data-a="prio" data-id="${p.id}" data-v="1">👍</button><button class="${v===2?'on':''}" data-a="prio" data-id="${p.id}" data-v="2">⭐</button><button class="${v===3?'on':''}" data-a="prio" data-id="${p.id}" data-v="3">🔥</button></div>
 <div class="row g8 wrap" style="margin-top:10px"><button class="btn" data-a="showmap" data-id="${p.id}">🗺️ ${t('Vis på kort')}</button><a class="btn" target="_blank" rel="noopener" href="${mapsLink(ref(),p,'transit')}">${t('Rute dertil')} ↗</a><button class="btn" data-a="done" data-id="${p.id}">${S.done[p.id]?'↩︎ '+t('Ikke besøgt'):'✓ '+t('Været der')}</button></div>
 <p class="small mut" style="margin-top:12px">${t('Priser er vejledende (pr. person, omregnet til kr.). Tjek officielle sider før køb.')}</p>`}
function openSheet(id){$('#sheetIn').innerHTML=placeSheet(PB[id]);$('#sheet').classList.add('show')}
function closeSheet(){$('#sheet').classList.remove('show')}
function renderPeek(){const el=$('#peek');document.body.classList.toggle('peeking',!!(sel.pid&&PB[sel.pid]));if(!sel.pid||!PB[sel.pid]){el.classList.remove('show');return}const p=PB[sel.pid],c=CATS[p.c],v=S.prio[p.id]||0;
 el.innerHTML=`<div class="row sp"><div style="min-width:0"><b style="font-size:16px">${esc(p.n)}</b><div class="small mut">${t(c.n)}</div></div><button class="ic" data-a="unsel" aria-label="${t('Luk')}">✕</button></div>
 ${p.d?`<p class="pdesc">${esc(shortDesc(p.d))}</p>`:''}${infoStats(p)}${infoButtons(p,'peekDay')}
 <div class="row sp" style="margin-top:8px"><div class="seg" style="flex:1"><button class="${v===-1?'on':''}" data-a="prio" data-id="${p.id}" data-v="-1">✕</button><button class="${v===1?'on':''}" data-a="prio" data-id="${p.id}" data-v="1">👍</button><button class="${v===2?'on':''}" data-a="prio" data-id="${p.id}" data-v="2">⭐</button><button class="${v===3?'on':''}" data-a="prio" data-id="${p.id}" data-v="3">🔥</button></div><button class="btn" data-a="open" data-id="${p.id}">${t('Detaljer')}</button></div>`;el.classList.add('show')}
addEventListener('online',()=>sel.pid&&renderPeek());addEventListener('offline',()=>sel.pid&&renderPeek());
function selectPlace(id){if(rsel.id){openSheet(id);return}sel.pid=id;refreshMap()}
/* ---------- filtre og flere kortvalg ---------- */
const activeFilters=()=>(sel.q?1:0)+(sel.cat!=='all'?1:0)+(S.aud.who?1:0)+S.aud.ages.length+['free','indoor','gem','open'].filter(f=>sel[f]).length;
function filterSheet(){const chip=(on,a,extra,label)=>`<button class="cat ${on?'on':''}" data-a="${a}" ${extra}>${label}</button>`;
 $('#sheetIn').innerHTML=`<div id="fsheet"><div class="row sp"><b style="font-size:17px">${t('Filtre')}</b><button class="ic" data-a="closesheet" aria-label="${t('Luk')}">✕</button></div>
 <h3>${t('Hvem rejser')}</h3><div class="wrapchips">${chip(!S.aud.who,'who','data-w=""',t('Alle typer'))}${Object.keys(WHO).map(w=>chip(S.aud.who===w,'who',`data-w="${w}"`,t(WHO[w]))).join('')}</div>
 ${S.aud.who==='f'?`<h3>${t('Børnenes alder')}</h3><div class="wrapchips">${AGES.map((a,i)=>chip(S.aud.ages.includes(i),'age',`data-i="${i}"`,a[0]+'–'+a[1]+' '+t('år'))).join('')}</div>`:''}
 <h3>${t('Passer til')}</h3><div class="wrapchips">${[['free','Gratis'],['indoor','Indendørs'],['gem','Skjulte perler'],['open','Åbent i dag']].map(([f,n])=>chip(sel[f],'flag',`data-f="${f}"`,t(n))).join('')}</div>
 <h3>${t('Kategori')}</h3><div class="wrapchips">${chip(sel.cat==='all','cat','data-c="all"',t('Alle kategorier'))}${Object.keys(CATS).map(c=>chip(sel.cat===c,'cat',`data-c="${c}"`,t(CATS[c].n))).join('')}</div>
 <div class="row g8" style="margin-top:16px"><button class="btn" data-a="fclear">${t('Nulstil filtre')}</button><button class="btn pri" style="flex:1" data-a="closesheet">${t('Vis {x} steder',{x:P.filter(passes).length})}</button></div></div>`;$('#sheet').classList.add('show')}
function filtersChanged(){save();if(sel.tab==='home')renderHome();if($('#wsheet')&&$('#sheet').classList.contains('show'))whoSheet();renderPlaces();renderMarkers();updateOverlays();buildDaybar();renderRouteBar();renderRoutePanel();if($('#fsheet')&&$('#sheet').classList.contains('show'))filterSheet()}
function moreSheet(){$('#sheetIn').innerHTML=`<div class="row sp"><b style="font-size:17px">${t('Flere kortvalg')}</b><button class="ic" data-a="closesheet" aria-label="${t('Luk')}">✕</button></div><div class="menu">
 <button class="btn" data-a="heat">${sel.heat?t('Skjul varmekort'):t('Vis varmekort')}</button><button class="btn" data-a="near">${t('I nærheden nu')}</button>
 <div class="row g8"><button class="btn" style="flex:1" data-a="zin">${t('Zoom ind')}</button><button class="btn" style="flex:1" data-a="zout">${t('Zoom ud')}</button></div>
 <button class="btn" data-a="zall">${t('Se hele byen')}</button><button class="btn" data-a="tab" data-t="adv">${t('Kortets udseende og offline-kort')}</button></div>`;$('#sheet').classList.add('show')}
/* ---------- nær mig nu ---------- */
function nearSheet(){const r=ref(),dow=todayDow();let l=P.filter(p=>S.prio[p.id]!==-1&&!S.done[p.id]&&!(p.cl||[]).includes(dow)&&km(r,p)<=1.6&&fits(p)).sort((a,b)=>wt(b)-wt(a)).slice(0,10);
 $('#sheetIn').innerHTML=`<div class="row sp"><b style="font-size:17px">📍 ${t('I nærheden nu')}</b><button class="ic" data-a="closesheet">✕</button></div><p class="small mut">${refIsGps()?t('Inden for ca. 20 minutters gang fra din position. Lukkede steder i dag er sorteret fra.'):t('Tænd 🎯 for at bruge din GPS-position. Lige nu regnes fra hotellet.')}</p>`+(l.length?l.map(p=>`<div class="pl" data-a="open" data-id="${p.id}"><div class="em" style="background:${CATS[p.c].c}">${CATS[p.c].e}</div><div class="tx"><div class="nm">${esc(p.n)}</div><div class="meta">${badges(p)}<span class="badge">🚶 ${Math.round(km(r,p)*1.3/4.8*60)} min</span></div></div></div>`).join(''):`<p>${t('Intet fundet tæt på.')}</p>`);$('#sheet').classList.add('show')}
/* ---------- plan ---------- */
const LEGI={walk:'🚶',metro:'🚇',taxi:'🚕',ferry:'⛴️'},MODEG={walk:'walking',metro:'transit',taxi:'driving',ferry:'transit'};
function leg(a,b){
 /* til og fra Frihedsgudinden går turen altid med færgen fra Battery Park */
 if(a.id==='liberty'||b.id==='liberty'){const o=a.id==='liberty'?b:a,x=km(o,DOCK)<.1?{min:0,usd:0}:leg(o,DOCK);return{m:'ferry',min:25+x.min,km:km(a,b),usd:x.usd}}
 const d=km(a,b)*1.3;let m=S.mode;if(m==='mix')m=d<=1.4?'walk':'metro';let min,usd=0;if(m==='walk')min=d/4.8*60;else if(m==='metro'){min=9+d/22*60+4;usd=3*pax()}else{min=3+d/16*60;usd=(5+2.6*d)*Math.ceil(pax()/4)}return{m,min:Math.round(min),km:d,usd}}
function dayWin(d){let s=9*60,e=21*60;const tt=x=>{const a=(x||'').split(':');return a.length==2?(+a[0])*60+(+a[1]):null};if(d===0){const v=tt(S.fl.out.time);if(v!=null)s=Math.max(s,v+150)}if(d===S.days-1){const v=tt(S.fl.ret.time);if(v!=null)e=Math.min(e,v-240)}return{s,e}}
const tf=()=>[1.15,1,.85][S.tempo-1];
function timeline(list,start){let tm=start,pos=S.hotel,rows=[],cost=0,walk=0,act=0,trv=0;
 list.forEach(({p,o})=>{const l=leg(pos,p);tm=Math.ceil((tm+l.min)/5)*5;trv+=l.min;cost+=l.usd;if(l.m==='walk')walk+=l.km;const arr=tm;if(o.at)tm=Math.max(tm,hm(o.at));if(p.ev&&(p.c==='shows'||!o.at))tm=Math.max(tm,p.ev);const dm=Math.round((o.min||p.min)*(p.ev?1:tf())/5)*5;rows.push({p,o,l,from:pos,wait:rows.length?tm-arr:0,s:tm,e:tm+dm});tm+=dm;act+=dm;cost+=cost$(p);pos=p});return{rows,end:tm,cost,walk,act,trv}}
function sched(d){const pl=S.plan[d]||{},ov=pl.ov||{},w=dayWin(d);const start=pl.start!=null?(d===0&&hm(S.fl.out.time)!=null?Math.max(w.s,pl.start):pl.start):w.s;
 return{...timeline(dayItems(d).map(p=>({p,o:ov[p.id]||{}})),start),win:w}}
function generate(only){const nD=S.days,totalCap=[5,6,7][S.tempo-1];
 /* når kun én dag laves, må den ikke bruge steder fra de andre dage */
 const taken=new Set(only==null?[]:S.plan.flatMap((x,i)=>i===only?[]:x.items));let avail=P.filter(p=>S.prio[p.id]!==-1&&!S.done[p.id]&&!taken.has(p.id)&&fits(p));
 /* kun steder med eget skøn (håndlavede) er hovedaktivitet; OSM-steder kun som sidestop (undtagen dem, du selv har valgt som 🔥) */
 const isMain=p=>p.src!=='osm'||S.prio[p.id]===3;
 /* steder markeret 'ikke som forslag' (data/<by>/nosuggest.json) foreslås aldrig, med mindre du selv har valgt dem som 🔥 */
 avail=avail.filter(p=>!p.ns||S.prio[p.id]===3);
 let acts=avail.filter(p=>p.c!=='food'&&p.c!=='night'&&isMain(p)).sort((a,b)=>wt(b)-wt(a)),foods=avail.filter(p=>p.c==='food'&&isMain(p));const sides=avail.filter(p=>!isMain(p)&&p.c!=='food'&&p.c!=='night').sort((a,b)=>wt(b)-wt(a));const plan=[];const budU=S.budget/S.rate;
 for(let d=0;d<nD;d++){if(only!=null&&d!==only){plan.push(S.plan[d]);continue}const w=dayWin(d),cal=w.e-w.s,dow=dOf(d).getDay();const items=[];const noShow=d===0,ok=acts.filter(p=>!(p.cl||[]).includes(dow)&&!(noShow&&(p.ev||p.c==='shows')));if(!ok.length||cal<120){plan.push({items:[],auto:1});continue}
  const meal=cal>=480?120:cal>=300?60:0;let used=0,cost=0;const add=p=>{items.push(p);acts=acts.filter(x=>x!==p);if(!p.ev)used+=p.min*tf()+15;cost+=cost$(p)};
  add(ok.find(p=>!p.ev)||ok[0]);
  const cap=Math.max(1,totalCap-(meal>=120?2:meal>=60?1:0)-1);
  while(items.length<cap){const cen={la:items.reduce((a,p)=>a+p.la,0)/items.length,lo:items.reduce((a,p)=>a+p.lo,0)/items.length};let best=null,bs=1e9;
   acts.forEach(p=>{if((p.cl||[]).includes(dow))return;if(noShow&&(p.ev||p.c==='shows'))return;if(p.ev){if(items.some(x=>x.ev)||cal<420)return}else if(used+p.min*tf()+15>cal-meal)return;const must=S.prio[p.id]===3;if(!must&&cost+cost$(p)>budU*1.3)return;const dk=km(cen,p);if(dk>4.5&&!must)return;const s=dk-wt(p)/60;if(s<bs){bs=s;best=p}});if(!best)break;add(best)}
  const shw=items.find(x=>x.ev);let pos=S.hotel,left=items.filter(x=>x!==shw),ord=[];while(left.length){left.sort((a,b)=>km(pos,a)-km(pos,b));const n=left.shift();ord.push(n);pos=n}
  /* højst ét sidestop pr. dag: ligger højst 400 m fra en hovedaktivitet den dag, tager ca. 20 min */
  const ov={};if(ord.length&&used+35<=cal-meal){const sd=sides.find(p=>!(p.cl||[]).includes(dow)&&ord.some(x=>km(x,p)<=.4));if(sd){const k=ord.reduce((b,x,i)=>km(x,sd)<km(ord[b],sd)?i:b,0);ord.splice(k+1,0,sd);ov[sd.id]={min:20};sides.splice(sides.indexOf(sd),1)}}
  if(meal>=60&&ord.length){const pick=(an,cst)=>{let b=null,bs=1e9;foods.forEach(f=>{if((f.cl||[]).includes(dow))return;if(cost$(f)>cst*1.6&&S.prio[f.id]!==3)return;const s=km(an,f)-wt(f)/60;if(s<bs){bs=s;b=f}});if(b)foods=foods.filter(x=>x!==b);return b};
   const lunch=pick(ord[Math.floor((ord.length-1)/2)],budU/3);const dinner=meal>=120?pick(ord[ord.length-1],budU/2.5):null;if(lunch)ord.splice(Math.ceil(ord.length/2),0,lunch);if(dinner)ord.push(dinner)}
  if(shw)ord.push(shw);plan.push({items:ord.map(p=>p.id),auto:1,ov})}
 S.plan=plan;const placed=new Set(plan.flatMap(d=>d.items));const miss=only==null?P.filter(p=>S.prio[p.id]>=2&&!placed.has(p.id)&&!S.done[p.id]):[];save();
 if(only!=null){planOpen=only;sel.day=only}else{planOpen=null;sel.day=null}refreshMap();renderPlan();renderHome();
 const used=plan.reduce((a,d)=>a+d.items.length,0);
 if(only!=null)toast(plan[only].items.length?t('Dag {n} er lavet: {x} stop.',{n:only+1,x:plan[only].items.length}):t('Der er ikke tid nok den dag til en rute.'));
 else toast(miss.length?t('Ruter klar ({n} stop). {m} favorit(ter) nåede ikke med: {x}.',{n:used,m:miss.length,x:miss.slice(0,3).map(p=>(p.n||'').replace(/ \(.*\)/,'')).join(', ')}):t('Ruter klar: {n} stop fordelt på {d} dage.',{n:used,d:nD}))}
const mapsLink=(a,b,m)=>`https://www.google.com/maps/dir/?api=1&origin=${a.la},${a.lo}&destination=${b.la},${b.lo}&travelmode=${m}`;
let planOpen=null,sureAll=0;
const planDay=()=>planOpen!=null&&planOpen<S.days?planOpen:sel.day!=null?sel.day:0;
const dayLabel=i=>`${t('Dag')} ${i+1} · ${WDL[dOf(i).getDay()]} ${fd(dOf(i))}`;
function dayName(i){const p=S.plan[i]||{},r=p.rid&&routeById(p.rid);return r?t(r.name):p.auto?t('Automatisk dag'):t('Min egen dag')}
const flightNote=i=>i===0&&S.fl.out.date?t('Ankomstdag'):i===S.days-1?t('Hjemrejsedag'):'';
const emptyButtons=i=>`<div class="three"><button class="btn gold" data-a="pready" data-d="${i}">${t('Færdig dag')}</button><button class="btn" data-a="pauto" data-d="${i}">${t('Automatisk')}</button><button class="btn" data-a="pself" data-d="${i}">${t('Tilføj selv')}</button></div>`;
function dots(rows){const a=rows[0].s,z=Math.max(rows[rows.length-1].e,a+1);return`<div class="dots" aria-hidden="true">${rows.map(r=>`<i style="left:${Math.round((r.s-a)/(z-a)*100)}%;background:${CATS[r.p.c].c}"></i>`).join('')}</div>`}
const unknownPrice=rows=>rows.filter(r=>r.p.usd==null).length;
function dayCard(i){const sc=sched(i),it=sc.rows,note=flightNote(i),head=`<div class="small mut">${dayLabel(i)}${note?' · '+note:''}</div>`;
 if(!it.length)return`<div class="card day" id="day${i}">${head}${emptyButtons(i)}</div>`;
 const cu=dkk(sc.cost),over=Math.max(0,cu-S.budget),dear=over&&dearest(it.map(r=>r.p)),dow=dOf(i).getDay(),shut=it.filter(r=>(r.p.cl||[]).includes(dow)).length;
 return`<div class="card day filled" id="day${i}" data-a="popen" data-d="${i}" role="button" tabindex="0">${head}<div class="row sp"><b class="dname">${esc(dayName(i))}</b><span class="mut" aria-hidden="true">›</span></div>
 <div class="small">${it.length} ${t('stop')} · ${t('ca. {x} timer',{x:hours(sc.end-it[0].s)})} · ${t('ca. {x} kr.',{x:cu})+' '+forN()}</div>${dots(it)}
 <div class="row sp wrap">${budgetTag(over)}${shut?`<span class="rst bad">⚠️ ${t('{n} stop har lukket',{n:shut})}</span>`:''}</div>${unknownPrice(it)?`<div class="small mut">${unkT(unknownPrice(it))}</div>`:''}${dear?`<button class="btn s" data-a="rmexp" data-d="${i}" data-id="${dear.id}">${t('Fjern dyreste stop')} (${esc(short(dear))})</button>`:''}</div>`}
function renderPlan(){const el=$('#v-plan');if(planOpen!=null&&planOpen>=S.days)planOpen=null;
 if(planOpen!=null){renderDay(el,planOpen);return}
 const all=Array.from({length:S.days},(_,i)=>sched(i)),used=all.filter(x=>x.rows.length),planned=used.reduce((a,x)=>a+dkk(x.cost),0),bud=S.budget*S.days,pc=Math.min(100,Math.round(planned/Math.max(bud,1)*100));
 el.innerHTML=`<h2>${t('Plan')}</h2><div class="card total"><div class="row sp"><b>${t('Planlagt')}: ${planned} kr.</b><span class="small mut">${t('Budget')}: ${bud} kr.</span></div><div class="bar ${planned>bud?'over':''}"><i style="width:${pc}%"></i></div><div class="row sp wrap">${budgetTag(Math.max(0,planned-bud))}<span class="small mut">${used.length} ${t('af')} ${S.days} ${t('dage planlagt')}</span></div></div>
 ${Array.from({length:S.days},(_,i)=>dayCard(i)).join('')}
 <div class="row g8 wrap"><button class="btn" data-a="gen">${sureAll?t('Tryk igen: erstat alle dage'):t('Lav hele turen automatisk')}</button><button class="btn" data-a="clearplan">${t('Ryd hele planen')}</button></div>
 <p class="small mut">${t('Automatikken vælger steder efter jeres stjerner, filtre (fx børnefamilie), vægte, åbningsdage, budget og tempo, og samler steder tæt på hinanden på samme dag. Beløbene gælder alle rejsende: billetter, mad og transport. Børn er regnet til voksenpris.')}</p>`}
function renderDay(el,dI){const d=dOf(dI),sc=sched(dI),it=sc.rows,cu=dkk(sc.cost),over=Math.max(0,cu-S.budget),pc=Math.min(100,Math.round(cu/Math.max(S.budget,1)*100)),dear=over&&dearest(it.map(r=>r.p)),note=flightNote(dI);
 let h=`<button class="btn back" data-a="pback">${ICON.back} ${t('Alle dage')}</button><h2>${dayLabel(dI)}</h2>`;
 if(!it.length){el.innerHTML=h+`<div class="card">${note?`<div class="small mut">${note}</div>`:''}<p class="mut">${t('Ingen stop endnu.')}</p>${emptyButtons(dI)}</div>`;return}
 h+=`<div class="card"><div class="row sp"><b style="font-size:16px">${esc(dayName(dI))}</b><span class="small mut">${fm(it[0].s)}–${fm(sc.end)}</span></div><div class="bar ${over?'over':''}"><i style="width:${pc}%"></i></div>${unknownPrice(it)?`<div class="small mut" style="margin-bottom:4px">${unkT(unknownPrice(it))}</div>`:''}<div class="small">${cu} kr. ${t('af')} ${S.budget} kr. · ${t('gåafstand ca.')} ${km1(sc.walk)} km${note?' · '+note:''}</div><div style="margin-top:6px">${budgetTag(over)}</div>${dear?`<button class="btn s" data-a="rmexp" data-d="${dI}" data-id="${dear.id}" style="margin-top:6px">${t('Fjern dyreste stop')} (${esc(short(dear))})</button>`:''}</div>
 <div class="row g8 wrap" style="margin-bottom:8px"><button class="btn s" data-a="fitday">${t('Vis dagen på kortet')}</button><a class="btn s" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&origin=${S.hotel.la},${S.hotel.lo}&destination=${it[it.length-1].p.la},${it[it.length-1].p.lo}&waypoints=${it.slice(0,-1).slice(0,9).map(r=>r.p.la+','+r.p.lo).join('%7C')}&travelmode=walking">${t('Hele dagen i Google Maps')} ↗</a></div><div class="tl">`;
 it.forEach((r,i)=>{const p=r.p,c=CATS[p.c],ic=LEGI[r.l.m],shut=(p.cl||[]).includes(d.getDay());
  h+=`<div class="leg"><span>${ic} ${r.l.min} min · ${km1(r.l.km)} km</span><a target="_blank" rel="noopener" href="${mapsLink(r.from,p,MODEG[r.l.m])}">${t('Rute')} ↗</a></div>
  <div class="stop"><div class="tm">${fm(r.s)}<small>${fm(r.e)}</small></div><div class="bd"><div class="pl" style="margin:0" data-a="open" data-id="${p.id}"><div class="em" style="background:${c.c}">${c.e}</div><div class="tx"><div class="nm">${i+1}. ${esc(p.n)}</div><div class="meta">${p.usd?`<span class="badge">${'ca. '+dkk(cost$(p))} kr.</span>`:p.usd===0?`<span class="badge free">${freeT(p)}</span>`:`<span class="badge">${t('Pris ukendt')}</span>`}<span class="badge">⏱ ${dur(r.e-r.s)}</span>${shut?`<span class="badge cl">⚠️ ${t('Lukket {d}',{d:WDL[d.getDay()]})}</span>`:''}</div></div></div>
  <div class="row g8 moves"><button class="ic" data-a="mv" data-i="${i}" data-dir="-1" aria-label="${t('Flyt op')}">▲</button><button class="ic" data-a="mv" data-i="${i}" data-dir="1" aria-label="${t('Flyt ned')}">▼</button><button class="ic" data-a="rm" data-i="${i}" aria-label="${t('Fjern stop')}">✕</button></div></div></div>`});
 el.innerHTML=h+`</div><div class="row g8 wrap" style="margin-top:6px"><button class="btn pri" data-a="addpick">＋ ${t('Tilføj sted')}</button><button class="btn" data-a="pclear" data-d="${dI}">${t('Ryd dagen')}</button></div>`}
function addPickSheet(d){const used=new Set(S.plan.flatMap(x=>x.items));const l=P.filter(p=>S.prio[p.id]!==-1&&!used.has(p.id)&&!S.done[p.id]&&fits(p)).sort((a,b)=>wt(b)-wt(a)).slice(0,14);
 $('#sheetIn').innerHTML=`<div class="row sp"><b style="font-size:17px">${t('Tilføj til dag')} ${d+1}</b><button class="ic" data-a="closesheet">✕</button></div><p class="small mut">${t('Højest match først, blandt steder der ikke er i planen endnu.')}</p>`+l.map(p=>`<div class="pl"><div class="em" style="background:${CATS[p.c].c}">${CATS[p.c].e}</div><div class="tx"><div class="nm">${esc(p.n)}</div><div class="meta">${badges(p)}</div></div><button class="btn s pri" data-a="pickadd" data-id="${p.id}" data-d="${d}">＋</button></div>`).join('');$('#sheet').classList.add('show')}
function openDay(d){planOpen=d;sel.day=d;if(sel.tab!=='plan')setTab('plan');else renderPlan();refreshMap();$('#panel').scrollTop=0}
/* ---------- tur ---------- */
let WX=null,FX=null;try{WX=JSON.parse(localStorage.getItem('rm-wx'));FX=JSON.parse(localStorage.getItem('rm-fx'))}catch(e){}
async function loadLive(){try{const r=await getJSON('https://api.frankfurter.dev/v1/latest?base='+(CITY.currency||'USD')+'&symbols=DKK');if(r&&r.rates&&r.rates.DKK){FX={rate:r.rates.DKK,date:r.date};localStorage.setItem('rm-fx',JSON.stringify(FX));if(S.rateAuto!==0){S.rate=Math.round(FX.rate*100)/100;save()}}}catch(e){}
 try{const w=CITY.weather;const r=await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${w[0]}&longitude=${w[1]}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&timezone=${encodeURIComponent(CITY.tz)}&forecast_days=16`);WX=r;localStorage.setItem('rm-wx',JSON.stringify(r))}catch(e){}
 if(inMore())renderTrip();renderPlan();renderHome()}
const wxIcon=c=>c===0?'☀️':c<=3?'⛅':c<=48?'🌫️':c<=67?'🌧️':c<=77?'❄️':c<=82?'🌦️':c<=86?'🌨️':'⛈️';
/* tøjtip efter den laveste temperatur */
const clothesTip=lo=>lo<=-2?t('Tag vinterjakke, hue, handsker og varm trøje med. Det kan føles koldere pga. vinden.'):lo<=3?t('Tag en varm jakke, hue og handsker med.'):lo<=10?t('Tag en jakke og et ekstra lag tøj med.'):lo<=17?t('Tag en let jakke med.'):t('Let tøj og solcreme.');
/* vejret for turens dage: rigtig prognose, hvis den rækker, ellers typisk vejr for måneden */
function wxHtml(){const m=dOf(0).getMonth(),c=CITY.climate&&CITY.climate[m],d=WX&&WX.daily;let real=0,h='';
 if(d&&WX.current&&onTrip())h+=`<div class="row sp"><b>${wxIcon(WX.current.weather_code)} ${Math.round(WX.current.temperature_2m)}°C ${t('nu i')} ${esc(CITY.name)}</b></div>`;
 let cells='';for(let i=0;i<S.days;i++){const dt=dOf(i),iso=dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+String(dt.getDate()).padStart(2,'0'),k=d?d.time.indexOf(iso):-1,lab=`${WD[dt.getDay()]} ${dt.getDate()}/${dt.getMonth()+1}`;
  if(k>=0){real++;cells+=`<div class="badge" style="padding:8px 10px;white-space:nowrap;text-align:center">${lab}<br>${wxIcon(d.weather_code[k])}<br><b>${Math.round(d.temperature_2m_max[k])}°</b> / ${Math.round(d.temperature_2m_min[k])}°</div>`}
  else if(c)cells+=`<div class="badge" style="padding:8px 10px;white-space:nowrap;text-align:center;opacity:.75">${lab}<br>≈<br><b>${c[1]}°</b> / ${c[0]}°</div>`}
 if(real)h+=`<p class="small mut">${real===S.days?t('Prognose for hele turen.'):t('Prognose for {n} af {d} dage. De øvrige viser typisk vejr (≈).',{n:real,d:S.days})}</p>`;
 else h+=`<p class="small mut">${t('Turen er for langt væk til en prognose (den rækker ca. 16 dage frem). Her er typisk vejr i {m}, og prognosen vises automatisk, når turen nærmer sig.',{m:t(MONTHS[m])})}</p>`;
 if(c)h+=`<p><b>${t('Typisk i {m}',{m:t(MONTHS[m])})}: ${c[0]}° ${t('til')} ${c[1]}°.</b> ${clothesTip(c[0])}</p>`;
 if(!d&&!c)h+=`<p class="small mut">${t('Vejret kan hentes, når I har internet.')}</p>`;
 return h+'<div class="chips" style="margin-top:8px">'+cells+'</div>'}
let openSec='',lastTab='map';
const inMore=()=>sel.tab==='more'||sel.tab==='adv';
const svg=d=>`<svg class="ic-s" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICON={bag:svg('<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V4h6v3"/>'),ticket:svg('<path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z"/>'),tool:svg('<path d="M14 6a4 4 0 0 0 5 5l-9 9-4-4 9-9z"/>'),book:svg('<path d="M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z"/>'),share:svg('<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8 11l8-4M8 13l8 4"/>'),chev:svg('<path class="chev" d="M6 9l6 6 6-6"/>'),back:svg('<path d="M15 5l-7 7 7 7"/>'),check:svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>')};
/* ---------- Hjem før turen, "I dag" under turen ---------- */
const cityNow=()=>{const o={};new Intl.DateTimeFormat('en-CA',{timeZone:CITY.tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).forEach(p=>o[p.type]=p.value);return{date:o.year+'-'+o.month+'-'+o.day,min:+o.hour*60+ +o.minute}};
/* 0 = første dag på turen, negativ = før afrejse */
const tripIdx=()=>Math.round((new Date(cityNow().date+'T12:00:00')-new Date(S.start+'T12:00:00'))/864e5);
const onTrip=()=>{const i=tripIdx();return i>=0&&i<S.days};
const MONTHS=['januar','februar','marts','april','maj','juni','juli','august','september','oktober','november','december'];
function typicalLine(){const d=WX&&WX.daily,dt=dOf(0),iso=dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+String(dt.getDate()).padStart(2,'0'),k=d?d.time.indexOf(iso):-1;
 if(k>=0)return `<p class="small mut wxline">${wxIcon(d.weather_code[k])} ${t('Prognose for første dag')}: ${Math.round(d.temperature_2m_max[k])}° / ${Math.round(d.temperature_2m_min[k])}° · ${clothesTip(Math.round(d.temperature_2m_min[k]))}</p>`;
 return typicalLine0()}
function typicalLine0(){const m=dOf(0).getMonth(),c=CITY.climate&&CITY.climate[m];return c?`<p class="small mut wxline">${t('Typisk vejr i {m}: ca. {a}° til {b}°',{m:t(MONTHS[m]),a:c[0],b:c[1]})}${c[0]<5?' · '+t('tag varmt tøj med'):''}</p>`:''}
const bandsText=()=>S.aud.ages.slice().sort().map(i=>AGES[i][0]+'–'+AGES[i][1]).join(', ');
function paxText(){const a=S.pax.filter(x=>x!=null);return pax()+' '+(pax()>1?t('personer'):t('person'))+(a.length?' · '+a.join(', ')+' '+t('år'):'')+(S.aud.who?' · '+t(WHO[S.aud.who]):'')}
function checklist(){const who=paxText();
 const fly=['out','ret'].every(k=>S.fl[k].no||S.fl[k].time);
 const rows=[[t('Hvem rejser'),!!(S.okPax||S.aud.who),who,'ckwho',t('Vælg')],[t('Budget og tempo'),!!S.okBudget,S.budget+' kr. '+t('pr. dag')+' · '+t(['Roligt','Middel','Højt'][S.tempo-1]),'ckbudget',t('Vælg')],[t('Hotel'),!!S.hotel.set,S.hotel.name||t('valgt på kortet'),'ckhotel',t('Tilføj')],[t('Fly'),fly,[S.fl.out.no,S.fl.ret.no].filter(Boolean).join(' / ')||t('tider udfyldt'),'ckfly',t('Tilføj')],[t('Offline-kort'),mapMode==='local',t('hentet'),'ckmap',t('Hent')]];
 const done=rows.filter(r=>r[1]).length;
 return`<div class="card check"><div class="row sp"><b>${t('Klar til turen')}</b><span class="small mut">${done} ${t('af')} ${rows.length}</span></div>${rows.map(([n,ok,val,act,btn])=>ok?`<button class="ck" data-a="${act}"><span class="okm" aria-label="${t('Klaret')}">${ICON.check}</span><span class="ckt"><b>${n}</b><small>${esc(val)}</small></span><span class="mut">›</span></button>`:`<div class="ck"><span class="nom"></span><span class="ckt"><b>${n}</b></span><button class="btn gold" data-a="${act}">${btn}</button></div>`).join('')}</div>`}
function todayHtml(d){const now=cityNow(),sc=sched(d),it=sc.rows,date=dOf(d);
 let wx='';if(WX&&WX.daily){const k=WX.daily.time.indexOf(now.date);if(k>=0)wx=`<div class="todaywx">${wxIcon(WX.daily.weather_code[k])} ${Math.round(WX.daily.temperature_2m_max[k])}° / ${Math.round(WX.daily.temperature_2m_min[k])}°${WX.current?' · '+t('nu')+' '+Math.round(WX.current.temperature_2m)+'°':''}</div>`}
 let h=`<div class="card hero"><div class="small mut">${t('Dag')} ${d+1} ${t('af')} ${S.days} · ${WDL[date.getDay()]} ${fd(date)}</div><h2>${it.length?esc(dayName(d)):t('Ingen plan i dag')}</h2>${wx||typicalLine()}</div>`;
 const k=it.findIndex(r=>r.e>now.min&&!S.done[r.p.id]);
 if(!it.length)h+=`<div class="card">${emptyButtons(d)}</div>`;
 else if(k<0)h+=`<div class="card next"><b>${t('Dagens stop er slut')}</b><p class="mut">${t('God aften. Se planen for i morgen.')}</p></div>`;
 else{const r=it[k],p=r.p,from=ref(),l=leg(from,p),mode=l.m==='walk'?'walking':l.m==='taxi'?'driving':'transit';
  h+=`<div class="card next"><div class="small mut">${r.s<=now.min?t('I gang nu'):t('Næste stop')}</div><div class="nt">${fm(r.s)}</div><button class="nn" data-a="open" data-id="${p.id}">${esc(p.n)}</button><div class="small">${LEGI[l.m]} ${l.min} min · ${km1(l.km)} km ${refIsGps()?t('fra dig'):t('fra hotellet')}</div>
  <div class="row g8"><a class="btn pri" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${p.la},${p.lo}&travelmode=${mode}">${t('Vis vej')}</a><button class="btn" data-a="ticketfor" data-id="${p.id}">${t('Vis billet')}</button></div></div>`}
 h+=`<div class="quick"><button class="btn" data-a="near">${t('I nærheden nu')}</button><button class="btn" data-a="goto" data-s="tickets">${t('Billetter')}</button><button class="btn" data-a="goto" data-s="tools">${t('Drikkepenge')}</button><button class="btn" data-a="goto" data-s="tools" data-to="wxcard">${t('Vejr')}</button></div>`;
 const rest=k<0?[]:it.slice(k+1);
 if(rest.length)h+=`<h3>${t('Resten af dagen')}</h3><div class="card line-tl">${rest.map(r=>`<button class="tlr" data-a="open" data-id="${r.p.id}"><b>${fm(r.s)}</b><i style="background:${CATS[r.p.c].c}"></i><span>${esc(r.p.n)}<small>${LEGI[r.l.m]} ${r.l.min} min</small></span></button>`).join('')}</div>`;
 return h+`<button class="btn big" data-a="popen" data-d="${d}">${t('Se hele dagen')}</button>`}
function renderHome(){const el=$('#v-home');if(!el)return;const i=tripIdx(),during=onTrip(),lbl=$('#homeLbl');if(lbl)lbl.textContent=during?t('I dag'):t('Hjem');
 if(during){el.innerHTML=todayHtml(i);return}
 const n=-i,title=i>=0?t('Turen er slut'):n===1?t('1 dag til New York'):t('{n} dage til New York',{n});
 el.innerHTML=`<div class="card hero"><h2>${title}</h2><div class="mut">${fd(dOf(0))} – ${fd(dOf(S.days-1))} · ${S.days} ${S.days>1?t('dage'):t('dag')} · ${pax()} ${pax()>1?t('personer'):t('person')}</div></div>
 ${i<0?checklist():''}
 <button class="btn big gold" data-a="goroutes">${t('Vælg en færdig dag')}</button><button class="btn big" data-a="homeauto">${t('Lav plan automatisk')}</button><button class="btn big" data-a="tab" data-t="places">${t('Find steder')}</button>
 ${typicalLine()}`}
function whoSheet(){$('#sheetIn').innerHTML=`<div id="wsheet"><div class="row sp"><b style="font-size:17px">${t('Hvem rejser')}</b><button class="ic" data-a="closesheet" aria-label="${t('Luk')}">✕</button></div><div class="row sp paxrow"><b>${t('Antal personer')}</b><div class="row g8"><button class="ic" data-a="paxstep" data-d="-1" aria-label="${t('Færre')}">−</button><b class="paxn">${pax()}</b><button class="ic" data-a="paxstep" data-d="1" aria-label="${t('Flere')}">+</button></div></div>
 ${S.pax.map((v,i)=>`<div class="row sp paxrow"><label for="age${i}">${t('Person')} ${i+1}</label><select id="age${i}" data-age="${i}"><option value="">${t('Vælg alder')}</option>${Array.from({length:100},(_,y)=>`<option value="${y}" ${v===y?'selected':''}>${y} ${t('år')}</option>`).join('')}</select></div>`).join('')}
 <h3>${t('Hvilke steder skal vises?')}</h3><div class="wrapchips">${Object.keys(WHO).map(w=>`<button class="cat ${S.aud.who===w?'on':''}" data-a="who" data-w="${w}">${t(WHO[w])}</button>`).join('')}<button class="cat ${!S.aud.who?'on':''}" data-a="who" data-w="">${t('Alle typer')}</button></div>
 ${S.aud.who==='f'?`<h3>${t('Børnenes alder')}</h3><div class="wrapchips">${AGES.map((a,i)=>`<button class="cat ${S.aud.ages.includes(i)?'on':''}" data-a="age" data-i="${i}">${a[0]}–${a[1]} ${t('år')}</button>`).join('')}</div>`:''}
 <p class="small mut">${t('Appen viser kun steder, der passer til jer.')}</p><button class="btn pri" style="width:100%" data-a="paxdone">${t('Færdig')}</button></div>`;$('#sheet').classList.add('show')}
/* børns aldre vælger selv "Børnefamilie" og de rigtige aldersgrupper */
function setAge(i,v){S.pax[i]=v===''?null:+v;S.okPax=1;const kids=S.pax.filter(a=>a!=null&&a<18);
 const bands=AGES.map((b,k)=>kids.some(a=>a>=b[0]&&a<=b[1])?k:null).filter(k=>k!=null);
 if(kids.length){S.aud={who:'f',ages:bands}}else if(S.aud.who==='f'&&S.pax.every(a=>a!=null))S.aud={who:null,ages:[]};
 paxChanged()}
function paxChanged(){filtersChanged();header();renderPlan();renderTrip();renderHome()}
document.addEventListener('change',e=>{const i=e.target.dataset&&e.target.dataset.age;if(i!=null)setAge(+i,e.target.value)});
function budgetSheet(){$('#sheetIn').innerHTML=`<div class="row sp"><b style="font-size:17px">${t('Budget og tempo')}</b><button class="ic" data-a="closesheet" aria-label="${t('Luk')}">✕</button></div><label>${t('Budget pr. dag (kr., alle rejsende)')}</label><input type="number" min="0" step="50" id="bBud" value="${S.budget}"><label>${t('Tempo')}</label><select id="bTempo">${[[1,'Roligt (højst 5 stop om dagen)'],[2,'Middel (højst 6 stop om dagen)'],[3,'Højt (højst 7 stop om dagen)']].map(([v,n])=>`<option value="${v}" ${S.tempo==v?'selected':''}>${t(n)}</option>`).join('')}</select><button class="btn pri" style="width:100%;margin-top:12px" data-a="budgetsave">${t('Gem')}</button>`;$('#sheet').classList.add('show')}
function goSection(sec,to){openSec=sec;setTab('more');$$('.acc').forEach(x=>x.classList.toggle('open',x.dataset.sec===sec));setTimeout(()=>($(to?'#'+to:`.acc[data-sec=${sec}]`))?.scrollIntoView({block:'start'}),30)}
/* billetter har kun et filnavn: find den, hvis navnet nævner stedet */
async function ticketFor(id){const words=(PB[id].n||'').toLowerCase().replace(/\(.*\)/,'').split(/[^a-zæøå0-9]+/).filter(w=>w.length>3&&!['park','museum','bridge','new','york'].includes(w));let l=[];try{l=await idbAll('tickets')}catch(e){}
 const hit=l.find(x=>words.some(w=>x.name.toLowerCase().includes(w)));if(hit){openTicket(hit.id);return}goSection('tickets');toast(l.length?t('Ingen billet har stedets navn. Vælg selv her.'):t('Ingen billetter endnu. Tilføj dem her.'))}
setInterval(()=>{if(sel.tab==='home'&&CITY.tz&&!$('#sheet').classList.contains('show'))renderHome()},60000);
function renderTrip(){const el=$('#v-more'),adv=$('#v-adv'),f=S.fl,dayOpt=Array.from({length:21},(_,i)=>`<option value="${i+1}" ${S.days===i+1?'selected':''}>${i+1} ${i?t('dage'):t('dag')}</option>`).join('');
 const ar=(CITY.hotels||[]).map((a,i)=>`<option value="${i}">${a[0]}</option>`).join('');
 const fl=(k,tt)=>`<div class="card" id="fly${k}"><b>${tt}</b><div class="grid2"><div><label>${t('Flynummer')}</label><input data-f="fl.${k}.no" value="${esc(f[k].no)}" placeholder="fx SK 903"></div><div><label>${t('Lufthavn')}</label><select data-f="fl.${k}.ap">${['JFK','EWR','LGA'].map(a=>`<option ${f[k].ap===a?'selected':''}>${a}</option>`).join('')}</select></div><div><label>${t('Dato')}</label><input type="date" data-f="fl.${k}.date" value="${f[k].date}"></div><div><label>${t('Klokkeslæt')} ${k==='out'?t('(ankomst)'):t('(afgang)')}</label><input type="time" data-f="fl.${k}.time" value="${f[k].time}"></div></div></div>`;
 const sl=(k,tt)=>`<label>${tt}: <b id="wv-${k}">${S.w[k]}</b></label><input type="range" min="0" max="5" step="1" value="${S.w[k]}" data-w="${k}">`;
 const off=mapMode==='local'?`<p class="small">✅ ${t('Offline-kort er hentet og kontrolleret')}. ${t('Kortet fylder {x} MB.',{x:Math.round((tileInfo.size||0)/1e6)})}</p><button class="btn s" data-a="deltiles">${t('Slet offline-kort')}</button>`:mapMode==='remote'?`<p class="small">${t('Hent kortet til telefonen, så det virker uden dækning.')} (${Math.round((tileInfo.size||0)/1e6)} MB, ${t('brug wifi')})</p><button class="btn pri" data-a="dltiles">⬇️ ${t('Hent offline-kort')}</button><div class="prog" id="tprog" style="display:none"><i></i></div>`:`<div class="noteb">${t('Det fulde kort er ikke lagt ind endnu. Appen bruger et forenklet kort. Se START-HER.md (trin 2).')}</div>`;
 const sec=(id,tt,ic,inner)=>`<div class="acc ${openSec===id?'open':''}" data-sec="${id}"><button class="acch" data-a="sec" data-s="${id}" aria-expanded="${openSec===id}">${ICON[ic]}<span>${tt}</span>${ICON.chev}</button><div class="accb">${inner}</div></div>`;
 el.innerHTML=`<h2>${t('Mere')}</h2>`+
 sec('trip',t('Min rejse'),'bag',`<div class="card"><b>${t('Hvornår?')}</b><div class="grid2"><div><label>${t('Startdato')}</label><input type="date" data-f="start" value="${S.start}"></div><div><label>${t('Antal dage')}</label><select data-f="days" data-n="1">${dayOpt}</select></div></div></div>
 <div class="card" id="hotelcard"><b>${t('Hotel')}</b><label>${t('Navn')}</label><input data-f="hotel.name" value="${esc(S.hotel.name)}" placeholder="${t('Hotelnavn')}"><label>${t('Område (hurtigt valg)')}</label><select id="areaSel"><option value="">${t('Vælg område…')}</option>${ar}</select>
 <div class="row g8 wrap" style="margin-top:8px"><button class="btn" data-a="sethotel">${t('Sæt på kortet')}</button><button class="btn" data-a="hotelgps">${t('Brug min position')}</button><button class="btn" data-a="hotelsearch">${t('Søg adresse')}</button></div><p class="small mut" style="margin:8px 0 0">${S.hotel.set?t('Hotel er sat.'):t('Hotel er ikke valgt endnu. Standard: Times Square.')}</p></div>
 ${fl('out',t('Udrejse'))}${fl('ret',t('Hjemrejse'))}
 <div class="card"><b>${t('Hvem rejser')}</b><div class="small mut" style="margin:4px 0 8px">${esc(paxText())}</div><button class="btn" data-a="ckwho">${t('Ret antal og alder')}</button></div>
 <div class="card"><b>${t('Budget og tempo')}</b><label>${t('Budget pr. dag (kr., alle rejsende)')}</label><input type="number" min="0" step="50" data-f="budget" data-n="1" value="${S.budget}">
 <label>${t('Tempo')}</label><select data-f="tempo" data-n="1"><option value="1" ${S.tempo==1?'selected':''}>${t('Roligt (højst 5 stop om dagen)')}</option><option value="2" ${S.tempo==2?'selected':''}>${t('Middel (højst 6 stop om dagen)')}</option><option value="3" ${S.tempo==3?'selected':''}>${t('Højt (højst 7 stop om dagen)')}</option></select></div>
 <div class="card"><b>${t('Transport')}</b><select data-f="mode" style="margin-top:8px"><option value="mix" ${S.mode==='mix'?'selected':''}>${t('Mix: gå og metro')}</option><option value="walk" ${S.mode==='walk'?'selected':''}>${t('Mest til fods')}</option><option value="metro" ${S.mode==='metro'?'selected':''}>${t('Metro')}</option><option value="taxi" ${S.mode==='taxi'?'selected':''}>Taxi / Uber</option></select></div>`)+
 sec('tickets',t('Billetter og bookinger'),'ticket',`<div class="card"><div id="tks"></div><label>${t('Tilføj billede eller PDF')}</label><input type="file" id="tkFile" accept="image/*,application/pdf" multiple></div>`)+
 sec('tools',t('Værktøjer'),'tool',`<div class="card"><b>${t('Drikkepenge-regner')}</b><div class="grid3"><div><label>USD</label><input type="number" id="tipA" step="0.01" inputmode="decimal"></div><div><label>%</label><select id="tipP"><option>15</option><option>18</option><option selected>20</option><option>22</option><option>25</option></select></div><div><label>${t('Antal')}</label><input type="number" id="tipN" value="${pax()}" min="1"></div></div><div id="tipR" class="small" style="margin-top:8px"></div></div>
 <div class="card"><b>${t('Kurs')}</b><label>${t('Kurs (kr. pr. USD)')}</label><input type="number" min="1" step="0.05" data-f="rate" data-n="1" value="${S.rate}">${FX?`<p class="small mut" style="margin:6px 0 0">${t('Dagens kurs')}: ${FX.rate.toFixed(2).replace('.',',')} (${FX.date})</p>`:''}</div>
 <div class="card" id="wxcard"><b>${t('Vejr')}</b>${wxHtml()}</div>`)+
 sec('guide',t('Praktisk guide'),'book',(CITY.tips||[]).map(x=>`<details><summary>${x.t}</summary><ul>${x.l.map(l=>`<li>${esc(l)}</li>`).join('')}</ul></details>`).join(''))+
 sec('share',t('Del planen'),'share',`<div class="card"><p class="small mut" style="margin-top:0">${t('Send en kode til den, du rejser med, så får I samme valg, plan, hotel og flyinfo.')}</p><div class="row g8 wrap"><button class="btn pri" data-a="copycode">${t('Kopiér kode')}</button><button class="btn" data-a="sharecode">${t('Send kode')}</button><button class="btn" data-a="importcode">${t('Indsæt kode')}</button></div><textarea id="codeBox" style="display:none;margin-top:8px" placeholder="${t('Indsæt kode her')}"></textarea><button class="btn pri" id="codeGo" data-a="codego" style="display:none;margin-top:8px">${t('Hent plan fra kode')}</button></div>`);
 adv.innerHTML=`<button class="btn back" data-a="back">${ICON.back} ${t('Tilbage')}</button><h2>${t('Avanceret')}</h2>
 <h3>${t('Offline-kort')}</h3><div class="card">${dlErrHtml()}${off}</div>
 <h3>${t('Kortets udseende')}</h3><div class="card"><select id="lookSel"><option value="auto" ${!S.look||S.look==='auto'?'selected':''}>${t('Automatisk (følger telefonen)')}</option><option value="light" ${S.look==='light'?'selected':''}>${t('Altid lyst kort')}</option><option value="dark" ${S.look==='dark'?'selected':''}>${t('Altid mørkt kort')}</option></select>
 <details style="margin-top:8px"><summary class="small">${t('Kortdiagnose')}</summary><p class="small mut" style="margin:6px 0 0;word-break:break-word">${t('Kort')}: ${mapMode} · ${t('udseende')}: ${dark()?t('mørkt'):t('lyst')}${forceLight?' ('+t('skiftet automatisk, fordi det mørke ikke tegnede')+')':''}<br>${t('Tegnede kortlag')}: ${DIAG.drawn===null?t('måles …'):DIAG.drawn}<br>${t('Appversion')}: ${APPV}<br>${t('Lokal kopi')}: ${DIAG.local.reads} ${t('læsninger')}, ${DIAG.local.errs} ${t('fejl')}${DIAG.local.last?' ('+esc(DIAG.local.last)+')':''}<br>${t('Beskyttet mod automatisk sletning')}: <span id="prot">${t('ukendt')}</span><br>${t('Grafikkort')}: ${esc(DIAG.gl)}<br>${t('Fejl')}: ${DIAG.errs.length?esc(DIAG.errs.join(' | ')):t('ingen')}</p></details></div>
 <h3>${t('Vægte til Match')}</h3><div class="card">${sl('pop',t('Popularitet'))}${sl('price',t('Lav pris'))}${sl('dist',t('Tæt på mig / hotellet'))}${sl('gem',t('Skjulte perler'))}</div>
 <div class="card" style="margin-top:12px"><div class="row g8 wrap">${deferredInstall?`<button class="btn gold" data-a="install">📲 ${t('Installér som app')}</button>`:''}<button class="btn" data-a="reset">${t('Nulstil alt')}</button></div><p class="small mut">${t('Alt gemmes på telefonen. Åbningstider og priser er vejledende.')}</p></div>
 <p class="small mut">${t('Kort: © OpenStreetMap-bidragsydere, Protomaps. Vejr: Open-Meteo. Kurs: Frankfurter/ECB.')}</p>`;
 el.querySelectorAll('[data-f]').forEach(i=>i.addEventListener('change',onField));
 adv.querySelectorAll('[data-w]').forEach(i=>i.addEventListener('input',e=>{S.w[e.target.dataset.w]=+e.target.value;$('#wv-'+e.target.dataset.w).textContent=e.target.value;save();renderPlaces();updateOverlays()}));
 $('#lookSel').addEventListener('change',e=>{S.look=e.target.value;try{sessionStorage.removeItem('rm-forcelight')}catch(_){}save();setTimeout(()=>location.reload(),400)});
 $('#areaSel').addEventListener('change',e=>{if(e.target.value==='')return;const a=CITY.hotels[+e.target.value];S.hotel={...S.hotel,la:a[1],lo:a[2],set:1,name:S.hotel.name||a[0]};save();renderTrip();refreshMap();renderPlaces();if(map)map.easeTo({center:[a[2],a[1]],zoom:14})});
 const tip=()=>{const a=+$('#tipA').value,p=+$('#tipP').value,n=Math.max(1,+$('#tipN').value||1);if(!a){$('#tipR').textContent='';return}const tt=a*p/100,tot=a+tt;$('#tipR').innerHTML=`${t('Drikkepenge')}: <b>${tt.toFixed(2)} USD</b> (${dkk(tt)} kr.) · ${t('I alt')}: <b>${tot.toFixed(2)} USD</b> (${dkk(tot)} kr.) · ${t('Pr. person')}: <b>${(tot/n).toFixed(2)} USD</b>`};['tipA','tipP','tipN'].forEach(i=>$('#'+i).addEventListener('input',tip));
 $('#tkFile').addEventListener('change',addTickets);listTickets();fillProtected()}
function onField(e){const tg=e.target,path=tg.dataset.f.split('.');let v=tg.dataset.n?+tg.value:tg.value,o=S;for(let i=0;i<path.length-1;i++)o=o[path[i]];o[path[path.length-1]]=v;if(path[0]==='rate')S.rateAuto=0;if(path[0]==='budget'||path[0]==='tempo')S.okBudget=1;
 if(path[0]==='days'){const n=S.days;S.fl.ret.date=dOf(n-1).toISOString().slice(0,10);S.plan=(S.plan||[]).slice(0,n);while(S.plan.length<n)S.plan.push({items:[]});if(sel.day!=null&&sel.day>=n)sel.day=null}
 if(path[0]==='start'){S.fl.out.date=S.start;S.fl.ret.date=dOf(S.days-1).toISOString().slice(0,10);renderTrip()}
 if(path[0]==='days')renderTrip();
 save();header();refreshMap();renderPlaces();renderPlan();renderHome()}
function header(){const a=dOf(0),b=dOf(S.days-1);$('#tripChip').textContent=`${S.days} ${S.days>1?t('dage'):t('dag')} · ${fd(a)}–${fd(b)}`;const oc=$('#offChip');oc.textContent=navigator.onLine===false?'📴 '+t('offline'):(mapMode==='local'?'✅ '+t('offline klar'):'');oc.style.display=oc.textContent?'':'none'}
async function listTickets(){const el=$('#tks');if(!el)return;let l=[];try{l=await idbAll('tickets')}catch(e){}
 el.innerHTML=l.length?l.map(x=>`<div class="tk"><span style="font-size:22px">${x.type==='application/pdf'?'📄':'🎫'}</span><div style="flex:1;min-width:0"><b style="word-break:break-all">${esc(x.name)}</b></div><button class="btn s" data-a="tkopen" data-id="${x.id}">${t('Åbn')}</button><button class="ic" data-a="tkdel" data-id="${x.id}">✕</button></div>`).join(''):`<p class="small mut" style="margin:0">${t('Ingen billetter endnu. Tilføj skærmbilleder eller PDF af billetter, hotel og fly.')}</p>`}
async function addTickets(e){for(const f of e.target.files){try{await idbPut('tickets',null,{id:'t'+Date.now()+Math.random().toString(36).slice(2,6),name:f.name,type:f.type,blob:f,added:Date.now()})}catch(err){toast(t('Kunne ikke gemme filen'))}}e.target.value='';listTickets();toast(t('Gemt på telefonen'))}
async function openTicket(id){const x=await idbGet('tickets',id);if(!x)return;const u=URL.createObjectURL(x.blob);if(x.type==='application/pdf'){window.open(u,'_blank')}else{const o=document.createElement('div');o.className='ov';o.innerHTML=`<img src="${u}" alt="">`;o.addEventListener('click',()=>{o.remove();URL.revokeObjectURL(u)});document.body.appendChild(o)}}
async function geocodeHotel(){const q=prompt_(t('Skriv hotellets adresse eller navn'));if(!q)return}
let promptCb=null;function prompt_(){return null}
function hotelSearchSheet(){$('#sheetIn').innerHTML=`<div class="row sp"><b style="font-size:17px">🔎 ${t('Søg adresse')}</b><button class="ic" data-a="closesheet">✕</button></div><label>${t('Adresse eller hotelnavn')}</label><div class="row g8"><input id="hq" placeholder="fx 1568 Broadway"><button class="btn pri" data-a="hsearch">${t('Søg')}</button></div><div id="hres" style="margin-top:10px"></div><p class="small mut">${t('Kræver internet. Søgningen bruger OpenStreetMap.')}</p>`;$('#sheet').classList.add('show')}
const streetOf=x=>{const a=x.address||{};const st=[a.house_number,a.road].filter(Boolean).join(' ');return st||x.display_name.split(',').slice(0,2).join(',').trim()};
async function hotelSearch(){const q=$('#hq').value.trim();if(!q)return;const res=$('#hres');res.textContent='…';const b=CITY.bbox;try{const r=await getJSON(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&addressdetails=1&viewbox=${b[0]},${b[3]},${b[2]},${b[1]}&bounded=1&q=${encodeURIComponent(q)}`);res.innerHTML=r.length?r.map((x,i)=>`<div class="pl" data-a="hpick" data-la="${x.lat}" data-lo="${x.lon}" data-n="${esc(x.name||x.display_name.split(',')[0])}"><div class="tx"><div class="nm">${esc(x.name||x.display_name.split(',')[0])}</div><div class="small mut">${esc(streetOf(x))}</div></div></div>`).join(''):t('Ingen resultater.')}catch(e){res.textContent=t('Kunne ikke søge. Er I online?')}}
function setHotelAt(la,lo,name){placing=0;$('#hint').style.display='none';S.hotel={...S.hotel,la,lo,set:1,name:name||S.hotel.name};save();refreshMap();renderPlaces();renderPlan();if(inMore())renderTrip();toast(t('Hotel sat'))}
let pendingCode=null;
const NOSHARE=['useGps','ts','rate','rateAuto','look','lang'];
const b64u=u=>{let r='';for(let i=0;i<u.length;i+=8192)r+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(r).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const unb64u=x=>{x=x.replace(/-/g,'+').replace(/_/g,'/');while(x.length%4)x+='=';const b=atob(x);const u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u};
async function pipeBytes(u,T){const st=new Blob([u]).stream().pipeThrough(T);return new Uint8Array(await new Response(st).arrayBuffer())}
async function shareCode(){const o=clone(S);NOSHARE.forEach(k=>delete o[k]);const js=JSON.stringify(o);const raw=new TextEncoder().encode(js);
 if(typeof CompressionStream==='function'){try{return 'RM3.'+b64u(await pipeBytes(raw,new CompressionStream('deflate-raw')))}catch(e){}}
 return 'RM2.'+b64u(raw)}
async function readCode(txt){let m=String(txt||'').match(/RM[23]\.[A-Za-z0-9_-]+/);if(m){const c=m[0];const u=unb64u(c.slice(4));return JSON.parse(new TextDecoder().decode(c[2]==='3'?await pipeBytes(u,new DecompressionStream('deflate-raw')):u))}
 return JSON.parse(decodeURIComponent(escape(atob(String(txt).replace(/\s+/g,'')))))}
/* ---------- handlinger ---------- */
function setTab(tb){if(tb==='map'&&innerWidth>=900)tb='places';if(tb==='adv'&&sel.tab!=='adv')lastTab=sel.tab;sel.tab=tb;document.body.dataset.tab=tb;$$('[data-a=tab]').forEach(b=>b.classList.toggle('on',b.dataset.t===tb));if(tb!==sel.prev){$('#panel').scrollTop=0;sel.prev=tb}if(tb==='map'){renderRouteBar();renderRoutePanel();if(map)setTimeout(()=>map.resize(),0)}if(tb==='more'||tb==='adv')renderTrip();if(tb==='home')renderHome();if(tb==='plan')renderPlan()}
function setPrio(id,v){setTimeout(()=>sel.tab==='home'&&renderHome(),0);S.prio[id]=(S.prio[id]===v&&v!==0)?0:v;save();refreshMap();renderPlaces();if($('#sheet').classList.contains('show')&&$('#sheetIn').querySelector('#addDay'))openSheet(id)}
function addTo(id,d){if(!S.plan[d])S.plan[d]={items:[]};if(!S.plan[d].items.includes(id))S.plan[d].items.push(id);save();renderPlan();refreshMap()}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-a]');if(!b){if(e.target.id==='sheet')closeSheet();return}const a=b.dataset.a,id=b.dataset.id;
 if(routeAction(a,b))return;
 switch(a){
 case'back':setTab(lastTab);break;
 case'sec':openSec=openSec===b.dataset.s?'':b.dataset.s;$$('.acc').forEach(x=>{const o=x.dataset.sec===openSec;x.classList.toggle('open',o);x.firstElementChild.setAttribute('aria-expanded',o)});if(openSec)b.scrollIntoView({block:'nearest'});break;
 case'goroutes':rsel.id=null;sel.pid=null;snap='max';if(innerWidth>=900)refreshMap();else{setTab('map');refreshMap()}break;
 case'tab':closeSheet();if(b.dataset.t==='plan')planOpen=null;setTab(b.dataset.t);break;
 case'popen':openDay(+b.dataset.d);break;
 case'pback':{const d=planOpen;planOpen=null;sel.day=null;refreshMap();renderPlan();$('#day'+d)?.scrollIntoView({block:'center'});break}
 case'pready':{const d=+b.dataset.d;sel.day=d;sel.pid=null;rsel.id=null;snap='max';if(innerWidth<900)setTab('map');refreshMap();break}
 case'pauto':generate(+b.dataset.d);break;
 case'pself':{const d=+b.dataset.d;openDay(d);addPickSheet(d);break}
 case'pclear':S.plan[+b.dataset.d]={items:[]};save();renderPlan();refreshMap();break;
 case'zin':map&&map.zoomIn();break;case'zout':map&&map.zoomOut();break;
 case'gps':startGps();break;
 case'tohotel':map&&map.easeTo({center:[S.hotel.lo,S.hotel.la],zoom:14.5});break;
 case'filters':filterSheet();break;
 case'unf':removeFilter(b.dataset.k);break;
 case'ckwho':whoSheet();break;
 case'paxstep':{const d=+b.dataset.d;if(d>0&&S.pax.length<12)S.pax.push(null);else if(d<0&&S.pax.length>1)S.pax.pop();else break;S.okPax=1;paxChanged();break}
 case'paxdone':S.okPax=1;save();closeSheet();renderHome();break;
 case'ckbudget':budgetSheet();break;
 case'budgetsave':S.budget=Math.max(0,+$('#bBud').value||0);S.tempo=+$('#bTempo').value;S.okBudget=1;save();closeSheet();renderHome();renderPlan();renderTrip();refreshMap();break;
 case'ckhotel':case'ckfly':goSection('trip',a==='ckfly'?'flyout':'hotelcard');break;
 case'ckmap':setTab('adv');if(mapMode==='remote')downloadTiles();break;
 case'goto':goSection(b.dataset.s,b.dataset.to);break;
 case'ticketfor':ticketFor(id);break;
 case'homeauto':planOpen=null;if(S.plan.some(x=>x.items.length)){sureAll=1;setTab('plan');$('[data-a=gen]').scrollIntoView({block:'center'});toast(t('I har allerede en plan. Tryk på knappen for at erstatte den.'));setTimeout(()=>{if(sureAll){sureAll=0;renderPlan()}},8000)}else{setTab('plan');generate()}break;
 case'sortopen':sortSheet();break;
 case'sortby':sel.sort=b.dataset.k;closeSheet();renderPlaces();break;
 case'distfrom':{const want=b.dataset.k==='gps';S.useGps=want?1:0;save();if(want&&!gpsWatch)startGps();closeSheet();renderPlaces();break}
 case'onmap':placesOnMap();break;
 case'mapmore':moreSheet();break;
 case'fclear':sel.q='';sel.cat='all';sel.free=sel.indoor=sel.gem=sel.open=0;S.aud={who:null,ages:[]};filtersChanged();break;
 case'zall':closeSheet();map&&map.easeTo({center:CITY.center,zoom:CITY.zoom});break;
 case'heat':sel.heat=sel.heat?0:1;closeSheet();updateOverlays();if(sel.heat)toast(t('Heatmap: røde områder har flest gode steder efter jeres filtre og stjerner.'));break;
 case'near':nearSheet();break;
 case'day':pickDay(b.dataset.i===''?null:+b.dataset.i);break;
 case'fitday':{const d=planDay();sel.day=d;refreshMap();const ps=dayItems(d);setTab('map');setTimeout(()=>fitPts([S.hotel,...ps],50),60)}break;
 case'cat':sel.cat=b.dataset.c;filtersChanged();break;
 case'who':S.aud.who=b.dataset.w||null;if(S.aud.who!=='f')S.aud.ages=[];filtersChanged();break;
 case'age':{const i=+b.dataset.i,x=S.aud.ages.indexOf(i);x>=0?S.aud.ages.splice(x,1):S.aud.ages.push(i);filtersChanged();break}
 case'flag':sel[b.dataset.f]=sel[b.dataset.f]?0:1;filtersChanged();break;
 case'cycle':{const v=S.prio[id]||0;S.prio[id]=v<=0?1:v>=3?0:v+1;save();refreshMap();renderPlaces();return}
 case'open':openSheet(id);break;case'closesheet':closeSheet();break;case'unsel':sel.pid=null;refreshMap();break;
 case'prio':setPrio(id,+b.dataset.v);break;
 case'done':S.done[id]=S.done[id]?0:1;save();setTimeout(()=>sel.tab==='home'&&renderHome(),0);refreshMap();renderPlaces();openSheet(id);break;
 case'showmap':closeSheet();rsel.id=null;sel.pid=id;setTab('map');refreshMap();setTimeout(()=>map&&map.easeTo({center:[PB[id].lo,PB[id].la],zoom:15.3}),60);break;
 case'addto':{const d=+$('#'+(b.dataset.sel||'addDay')).value;addTo(id,d);toast(t('Tilføjet til dag')+' '+(d+1));closeSheet();break}
 case'gen':if(S.plan.some(x=>x.items.length)&&!sureAll){sureAll=1;renderPlan();setTimeout(()=>{if(sureAll){sureAll=0;renderPlan()}},4000);break}sureAll=0;generate();break;
 case'clearplan':if(S.plan.some(x=>x.items.length)&&!window._cp){window._cp=1;toast(t('Tryk igen for at rydde hele planen.'));setTimeout(()=>window._cp=0,4000);break}window._cp=0;S.plan=S.plan.map(()=>({items:[]}));save();renderPlan();refreshMap();break;
 case'rmexp':{const d=b.dataset.d!=null?+b.dataset.d:planDay();S.plan[d].items=S.plan[d].items.filter(x=>x!==id);save();renderPlan();refreshMap();toast(t('Stoppet er fjernet'));break}
 case'rm':{const d=planDay();S.plan[d].items.splice(+b.dataset.i,1);save();renderPlan();refreshMap();break}
 case'mv':{const d=planDay(),i=+b.dataset.i,j=i+ +b.dataset.dir,a2=S.plan[d].items;if(j<0||j>=a2.length)break;[a2[i],a2[j]]=[a2[j],a2[i]];save();renderPlan();refreshMap();break}
 case'addpick':addPickSheet(planDay());break;
 case'pickadd':addTo(id,+b.dataset.d);b.textContent='✓';b.disabled=true;break;
 case'sethotel':placing=1;setTab('map');{const h=$('#hint');h.style.display='block';h.textContent=t('Tryk på kortet, hvor jeres hotel ligger.')}break;
 case'hotelgps':if(!gps){toast(t('Tænd først GPS med 🎯 på kortet.'));break}setHotelAt(gps.la,gps.lo);break;
 case'hotelsearch':hotelSearchSheet();break;case'hsearch':hotelSearch();break;
 case'hpick':closeSheet();setHotelAt(+b.dataset.la,+b.dataset.lo,b.dataset.n);if(map)map.easeTo({center:[+b.dataset.lo,+b.dataset.la],zoom:15});break;
 case'dltiles':downloadTiles();break;
 case'deltiles':await delTiles(S.city);setDlErr('');location.reload();break;
 case'tkopen':openTicket(id);break;case'tkdel':await idbDel('tickets',id);listTickets();break;
 case'copycode':{const c=await shareCode();try{await navigator.clipboard.writeText(c);toast(t('Kode kopieret. Indsæt den i en besked til den, du rejser med.'))}catch(e){const bx=$('#codeBox');bx.style.display='block';bx.value=c;bx.select();toast(t('Tryk og hold i feltet, og vælg Kopiér'))}break}
 case'sharecode':{const c=await shareCode();try{if(navigator.share){await navigator.share({title:'Rejsemakker',text:c});break}}catch(e){}try{await navigator.clipboard.writeText(c);toast(t('Kode kopieret. Send den til den, du rejser med.'))}catch(e){const bx=$('#codeBox');bx.style.display='block';bx.value=c;bx.select()}break}
 case'importcode':{const bx=$('#codeBox');bx.style.display='block';bx.value='';$('#codeGo').style.display='inline-block';try{const x=await navigator.clipboard.readText();if(/RM[23]\./.test(x))bx.value=x}catch(e){}break}
 case'codego':try{const o=await readCode($('#codeBox').value);if(!o||typeof o!=='object'||!Array.isArray(o.plan))throw 0;pendingCode=o;$('#sheetIn').innerHTML=`<div style="padding:6px 2px"><b style="font-size:17px">${t('Det erstatter din nuværende plan. Fortsæt?')}</b><div class="row g8" style="margin-top:14px"><button class="btn pri" data-a="codeok">${t('Fortsæt')}</button><button class="btn" data-a="closesheet">${t('Annullér')}</button></div></div>`;$('#sheet').classList.add('show')}catch(err){toast(t('Koden kunne ikke læses'))}break;
 case'codeok':try{const o=pendingCode;pendingCode=null;if(!o)throw 0;closeSheet();NOSHARE.forEach(k=>delete o[k]);S=merge(S,o);['plan','prio','done','pax','redit'].forEach(k=>{if(o[k]!==undefined)S[k]=o[k]});save();await loadData();renderAll();toast(t('Plan hentet'))}catch(err){toast(t('Koden kunne ikke læses'))}break;
 case'install':if(deferredInstall){deferredInstall.prompt();deferredInstall=null;renderTrip()}break;
 case'reset':$('#sheetIn').innerHTML=`<div style="padding:6px 2px"><b style="font-size:17px">${t('Det sletter hele planen og alle dine valg. Fortsæt?')}</b><div class="row g8" style="margin-top:14px"><button class="btn pri" data-a="resetok">${t('Fortsæt')}</button><button class="btn" data-a="closesheet">${t('Annullér')}</button></div></div>`;$('#sheet').classList.add('show');break;
 case'resetok':closeSheet();S=clone(DEF);save();await loadData();renderAll();toast(t('Alt er nulstillet'));break;
 }});
function pickDay(d){sel.day=d;refreshMap();renderPlan();if(d!=null&&sel.tab==='map'){const ps=dayItems(d);if(ps.length)fitPts([S.hotel,...ps],50)}}
$('#daySel').addEventListener('change',e=>pickDay(e.target.value===''?null:+e.target.value));
addEventListener('resize',()=>{if(innerWidth>=900&&sel.tab==='map')setTab('places');applySheet()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSheet();if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('.day.filled')){e.preventDefault();openDay(+e.target.dataset.d)}});
addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;if(inMore())renderTrip()});
addEventListener('online',()=>{header();loadLive()});addEventListener('offline',header);
function renderAll(){header();refreshMap();renderPlaces();renderPlan();renderTrip();renderHome()}
/* ---------- start ---------- */
(async function(){try{await loadData()}catch(e){document.body.insertAdjacentHTML('beforeend','<pre style="padding:20px">Kunne ikke hente data. Åbn siden via en webserver (se START-HER.md).</pre>');return}
 header();renderPlaces();renderPlan();renderTrip();renderHome();setTab('home');
 try{await initMap()}catch(e){console.error(e)}
 header();refreshMap();renderHome();
 if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(()=>{});
 loadLive()})();
