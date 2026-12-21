'use strict';
/* Færdige dagsruter. Data ligger i data/<by>/routes.json. Bruger hjælpere fra app.js (indlæses efter denne fil, men funktionerne kaldes først derefter). */
let ROUTES=[];
const rsel={id:null,day:0,edit:false,confirm:false};
let snap='mid'; /* bundpanelets højde: min, mid eller max */
const DOCK={la:40.7028,lo:-74.0158}; /* færgelejet til Frihedsgudinden i Battery Park */
const hm=s=>{if(!s)return null;const a=String(s).split(':');return +a[0]*60+ +a[1]};
const short=p=>(p.n||'').replace(/ \(.*\)/,'');
const routeById=id=>ROUTES.find(r=>r.id===id);
/* rutens stop: egne ændringer, ellers dem der passer til tempoet */
function routeStops(r){const own=S.redit&&S.redit[r.id];return(own||r.stops.filter(x=>(x.opt||1)<=S.tempo)).filter(x=>PB[x.id])}

/* tidsplan for en rute på en bestemt dag */
function runRoute(r,d){const stops=routeStops(r),dow=dOf(d).getDay(),used=new Set(stops.map(x=>x.id));
 const w=dayWin(d),first=stops[0]&&PB[stops[0].id];
 const l0=first?leg(S.hotel,first):{min:0};
 let depart=hm(r.start)-l0.min;
 const arriving=d===0&&hm(S.fl.out.time)!=null;
 const late=arriving&&w.s>depart;if(late)depart=w.s;
 const sc=timeline(stops.map(x=>({p:PB[x.id],o:x})),depart);
 const issues=[];
 sc.rows.forEach(x=>{const p=x.p,m=[];
  if((p.cl||[]).includes(dow))m.push({k:'closed',t:t('Lukket {d}',{d:WDL[dow]})});
  if(!fits(p))m.push({k:'who',t:whoText()});
  if(S.prio[p.id]===-1)m.push({k:'no',t:t('I har fravalgt stedet')});
  if(p.c==='shows'&&p.ev&&!x.o.flex&&x.s>p.ev+5)m.push({k:'late',t:t('Showet begynder kl. {x}, I når ikke frem',{x:fm(p.ev)})});
  x.issues=m;x.alt=m.length&&m[0].k!=='late'?findAlt(x,dow,used):null;if(x.alt)used.add(x.alt.id);
  if(m.length)issues.push(short(p)+': '+m.map(q=>q.t).join(', '))});
 const soft=[];const cost=dkk(sc.cost);
 if(late)soft.push(t('I lander sent denne dag, så ruten starter først kl. {x}',{x:fm(depart)}));
 if(d===S.days-1&&hm(S.fl.ret.time)!=null&&sc.end>w.e)soft.push(t('Ruten slutter kl. {x}, men I skal mod lufthavnen ca. kl. {y}',{x:fm(sc.end),y:fm(w.e)}));
 if(S.mode==='walk'&&sc.walk>10)soft.push(t('Meget gang: ca. {x} km. Tag evt. metroen på de lange stræk.',{x:km1(sc.walk)}));
 const over=Math.max(0,cost-S.budget);
 return{...sc,r,d,depart,issues,soft,cost,over,start:sc.rows.length?sc.rows[0].s:depart,problems:issues.length+soft.length+(over?1:0)}}
const budgetTag=over=>over?`<span class="rst warn">${t('ca. {x} kr. over',{x:over})}</span>`:`<span class="rst ok">✓ ${t('inden for budget')}</span>`;
/* det dyreste stop i en liste af steder */
const dearest=l=>l.reduce((a,p)=>(p.usd||0)>(a?a.usd:0)?p:a,null);
function whoText(){if(S.aud.who==='f'){const a=S.aud.ages.map(i=>AGES[i][0]+'–'+AGES[i][1]).join(', ');return a?t('Ikke egnet til børn på {a} år',{a}):t('Ikke egnet til børnefamilier')}return t('Passer ikke til {a}',{a:t(WHO[S.aud.who]||'')})}
/* erstatning: samme slags sted tæt på, åbent og egnet */
function findAlt(x,dow,used){const p=x.p,ok=q=>q.id!==p.id&&!used.has(q.id)&&!q.src&&!(q.cl||[]).includes(dow)&&fits(q)&&S.prio[q.id]!==-1&&!S.done[q.id]&&q.id!=='liberty';
 const rank=l=>l.map(q=>({q,v:km(p,q)-q.pop*.2+Math.max(0,(q.usd||0)-(p.usd||0))/40})).sort((a,b)=>a.v-b.v).map(z=>z.q)[0];
 const same=q=>p.c==='shows'||p.c==='night'?(q.c==='shows'||q.c==='night'):q.c===p.c;
 let a=rank(P.filter(q=>ok(q)&&same(q)&&km(p,q)<4));
 if(!a&&p.c!=='food')a=rank(P.filter(q=>ok(q)&&['sights','parks','museums','fun','views'].includes(q.c)&&km(p,q)<3));
 return a||null}

/* ---------- bundpanelet med færdige dage ---------- */
const hours=m=>String(Math.round(m/30)/2).replace('.',',');
function renderRouteBar(){if(rsel.id)return;const el=$('#rcontent');if(!el)return;
 document.body.classList.remove('routing');
 if(!ROUTES.length){el.innerHTML='';applySheet();return}
 const d=sel.day==null?0:sel.day,old=el.querySelector('.rcards'),sx=old?old.scrollLeft:0,sy=old?old.scrollTop:0,all=snap==='max';
 const list=ROUTES.map(r=>runRoute(r,d)).map((x,i)=>({x,i,v:x.issues.length*10+x.soft.length+(x.over?1:0)})).sort((a,b)=>a.v-b.v||a.i-b.i);
 el.innerHTML=`<div class="bhead drag"><div><b>${t('Vælg en færdig dag')}</b><small>${t('Dag')} ${d+1} · ${WD[dOf(d).getDay()]} ${dOf(d).getDate()}/${dOf(d).getMonth()+1}</small></div><button class="btn s" data-a="rall">${all?t('Vis færre'):t('Se alle')}</button></div><div class="rcards ${all?'all':''}">${list.map(({x})=>{const r=x.r;
  const st=x.issues.length?`<span class="rst bad">⚠️ ${t('Passer ikke helt')}</span>`:x.over?`<span class="rst warn">${t('ca. {x} kr. over',{x:x.over})}</span>`:x.soft.length?`<span class="rst warn">⚠️ ${t('Se bemærkning')}</span>`:`<span class="rst ok">✓ ${t('Passer til jer')}</span>`;
  return`<button class="rcard" data-a="ropen" data-id="${r.id}"><b>${r.emoji} ${esc(t(r.name))}</b><small>${esc(t(r.theme))}</small><span>${t('ca. {x} timer',{x:hours(x.end-x.start)})} · ${x.rows.length} ${t('stop')}</span><span>${t('ca. {x} kr.',{x:x.cost})+' '+forN()}</span>${st}</button>`}).join('')}</div>`;
 applySheet();const c=el.querySelector('.rcards');c.scrollLeft=sx;c.scrollTop=sy}

/* ---------- træk bundpanelet op og ned ---------- */
function snapHeights(){const H=$('#mapPane').clientHeight||600,max=H-62;return rsel.id?{min:104,mid:Math.round(H*.56),max}:{min:76,mid:Math.min(246,max),max}}
function applySheet(){const el=$('#rpanel'),pane=$('#mapPane');if(!el)return;
 const column=rsel.id&&innerWidth>=900;el.style.height=column?'':snapHeights()[snap]+'px';el.dataset.snap=snap;
 pane.style.setProperty('--sheet',(column?0:snapHeights()[snap])+'px')}
function setSnap(s){snap=s;if(rsel.id){applySheet();setTimeout(fitRoute,260)}else renderRouteBar()}
(function(){let st=null;
 document.addEventListener('pointerdown',e=>{const g=e.target.closest&&e.target.closest('#rpanel .grab,#rpanel .drag');if(!g||e.target.closest('button:not(.grab),select,a'))return;const el=$('#rpanel');if(rsel.id&&innerWidth>=900)return;st={y:e.clientY,h:el.offsetHeight,moved:false,grab:g.classList.contains('grab')};el.classList.add('dragging')});
 document.addEventListener('pointermove',e=>{if(!st)return;const dy=st.y-e.clientY;if(Math.abs(dy)>6)st.moved=true;if(st.moved){const s=snapHeights(),h=Math.max(s.min,Math.min(s.max,st.h+dy));$('#rpanel').style.height=h+'px';$('#mapPane').style.setProperty('--sheet',h+'px')}});
 const end=()=>{if(!st)return;const x=st;st=null;const el=$('#rpanel');el.classList.remove('dragging');
  if(!x.moved){if(x.grab)setSnap(snap==='mid'?'max':snap==='max'?'min':'mid');return}
  const s=snapHeights(),h=el.offsetHeight;setSnap(Object.keys(s).sort((a,b)=>Math.abs(s[a]-h)-Math.abs(s[b]-h))[0])};
 document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end)})();

/* ---------- vis en rute ---------- */
function renderRoutePanel(){const el=$('#rcontent');if(!el)return;const r=rsel.id&&routeById(rsel.id);
 if(!r)return;document.body.classList.add('routing');
 const sc=el.querySelector('.rbody'),sy=sc?sc.scrollTop:0;
 const x=runRoute(r,rsel.day),d=rsel.day;
 const days=Array.from({length:S.days},(_,i)=>`<option value="${i}" ${i===d?'selected':''}>${t('Dag')} ${i+1} · ${WD[dOf(i).getDay()]} ${dOf(i).getDate()}/${dOf(i).getMonth()+1}</option>`).join('');
 let h=`<div class="rtop drag"><div style="min-width:0"><b>${r.emoji} ${esc(t(r.name))}</b><div class="small mut">${t('ca. {x} timer',{x:hours(x.end-x.start)})} · ${t('ca. {x} kr.',{x:x.cost})+' '+forN()} · ${x.rows.length} ${t('stop')} · ${t('gang ca.')} ${km1(x.walk)} km</div>${budgetTag(x.over)}</div><button class="ic" data-a="rclose" aria-label="${t('Luk')}">✕</button></div>`;
 {h+=`<div class="rbody"><label style="margin-top:0">${t('Hvilken dag?')}</label><select id="rday">${days}</select>`;
  const dear=x.over&&dearest(x.rows.map(w=>w.p));
  if(dear)h+=`<button class="btn s" data-a="rexp" data-id="${dear.id}" style="margin-top:8px">${t('Fjern dyreste stop')} (${esc(short(dear))}, ${'ca. '+dkk(cost$(dear))} kr.)</button>`;
  if(x.problems){const other=ROUTES.filter(o=>o.id!==r.id).map(o=>runRoute(o,d)).find(o=>!o.problems);
   h+=`<div class="noteb" style="margin:8px 0 0"><b>⚠️ ${t('Ruten passer ikke helt denne dag')}</b><ul>${x.issues.concat(x.soft,x.over?[t('ca. {x} kr. over budgettet på {y} kr. pr. dag',{x:x.over,y:S.budget})]:[]).map(m=>`<li>${esc(m)}</li>`).join('')}</ul>${other?`<button class="btn s" data-a="ropen" data-id="${other.r.id}">${t('Prøv i stedet')}: ${other.r.emoji} ${esc(t(other.r.name))}</button>`:''}</div>`}
  h+=`<div class="row g8 wrap" style="margin:8px 0"><button class="btn s pri" data-a="ruse">${rsel.confirm?t('Tryk igen for at erstatte dag {n}',{n:d+1}):t('Brug som dag {n} i min plan',{n:d+1})}</button><button class="btn s ${rsel.edit?'gold':''}" data-a="redit">${rsel.edit?t('Færdig'):'✏️ '+t('Tilpas ruten')}</button><a class="btn s" target="_blank" rel="noopener" href="${gmapsDay(x.rows)}">${t('Åbn i Google Maps')} ↗</a></div>`;
  if(S.redit&&S.redit[r.id])h+=`<button class="btn s" data-a="rreset" style="margin-bottom:8px">↩︎ ${t('Nulstil til den oprindelige rute')}</button>`;
  h+=`<div class="small mut">🏨 ${t('Tag afsted fra hotellet ca. kl. {x}',{x:fm(x.depart)})}</div>`;
  x.rows.forEach((w,i)=>{const p=w.p,c=CATS[p.c],ic=LEGI[w.l.m],meal=w.o.meal;
   h+=`<div class="rleg">${ic} ${w.l.min} min · ${km1(w.l.km)} km${w.wait>=20?' · '+t('pause {x}',{x:dur(w.wait)}):''} <a target="_blank" rel="noopener" href="${mapsLink(w.from,p,MODEG[w.l.m])}">${t('Rute')} ↗</a></div>
   <div class="rstop ${w.issues.length?'bad':''}"><div class="rtm">${fm(w.s)}<small>${fm(w.e)}</small></div><div class="rn" style="background:${c.c}">${i+1}</div><div class="rtx" data-a="open" data-id="${p.id}"><b>${c.e} ${esc(p.n)}</b><div class="meta">${meal?`<span class="badge">🍽 ${t(meal[0].toUpperCase()+meal.slice(1))}</span>`:''}<span class="badge">⏱ ${dur(w.e-w.s)}</span>${p.usd?`<span class="badge">${'ca. '+dkk(cost$(p))} kr.</span>`:`<span class="badge free">${t('Gratis')}</span>`}</div></div>${rsel.edit?`<div class="redit"><button class="ic" data-a="rmv" data-i="${i}" data-dir="-1">▲</button><button class="ic" data-a="rmv" data-i="${i}" data-dir="1">▼</button><button class="ic" data-a="rdel" data-i="${i}">✕</button></div>`:''}</div>
   ${w.issues.length?`<div class="rwarn">⚠️ ${esc(w.issues.map(q=>q.t).join(', '))}${w.alt?` <button class="btn s" data-a="rswap" data-i="${i}" data-id="${w.alt.id}">${t('Byt til {x}',{x:esc(short(w.alt))})}</button>`:` <button class="btn s" data-a="rdel" data-i="${i}">${t('Fjern stoppet')}</button>`}</div>`:''}`});
  if(rsel.edit)h+=`<button class="btn" data-a="raddpick" style="margin-top:8px">＋ ${t('Tilføj stop')}</button>`;
  h+=`<p class="small mut">${t('Tider og priser er vejledende. Tjek åbningstider og book billetter, før I går.')}</p></div>`}
 el.innerHTML=h;applySheet();const b=el.querySelector('.rbody');if(b)b.scrollTop=sy;
 const rd=$('#rday');if(rd)rd.addEventListener('change',e=>{rsel.day=+e.target.value;rsel.confirm=false;sel.day=rsel.day;refreshMap();renderPlan()})}

function gmapsDay(rows){if(!rows.length)return'#';const pt=w=>w.p.la+','+w.p.lo;
 if(rows.length===1)return`https://www.google.com/maps/search/?api=1&query=${pt(rows[0])}`;
 let mid=rows.slice(1,-1);while(mid.length>9)mid.splice(Math.floor(mid.length/2),1);
 return`https://www.google.com/maps/dir/?api=1&origin=${pt(rows[0])}&destination=${pt(rows[rows.length-1])}&waypoints=${mid.map(pt).join('%7C')}&travelmode=walking`}

/* zoom, så hele ruten kan ses over (eller ved siden af) listen */
function fitRoute(){const r=rsel.id&&routeById(rsel.id);if(!r||!map||!mapReady)return;const pts=routeStops(r).map(x=>PB[x.id]);if(!pts.length)return;
 const b=new maplibregl.LngLatBounds();pts.forEach(p=>b.extend([p.lo,p.la]));
 const pn=$('#rpanel'),wide=innerWidth>=900;map.resize();if(!wide&&snap==='max')return;
 map.fitBounds(b,{padding:wide?{top:60,bottom:60,left:pn.offsetWidth+40,right:80}:{top:30,bottom:snapHeights()[snap]+30,left:30,right:70},maxZoom:15.5,duration:600})}
function openRoute(id){if(!routeById(id))return;rsel.id=id;rsel.day=sel.day==null?0:sel.day;rsel.edit=false;rsel.confirm=false;snap='mid';sel.day=rsel.day;sel.pid=null;sel.heat=0;
 setTab('map');refreshMap();renderPlan();setTimeout(fitRoute,300)}

/* egne ændringer i ruten */
function editStops(fn){const r=routeById(rsel.id),a=clone(routeStops(r));fn(a);S.redit=S.redit||{};S.redit[r.id]=a;rsel.confirm=false;save();refreshMap()}
function addStopSheet(){const r=routeById(rsel.id),st=routeStops(r).map(x=>PB[x.id]),used=new Set(st.map(p=>p.id)),dow=dOf(rsel.day).getDay();
 const near=p=>st.length?Math.min(...st.map(q=>km(p,q))):km(p,ref());
 const l=P.filter(p=>!used.has(p.id)&&!p.src&&!(p.cl||[]).includes(dow)&&S.prio[p.id]!==-1&&fits(p)).sort((a,b)=>(near(a)-wt(a)/60)-(near(b)-wt(b)/60)).slice(0,25);
 $('#sheetIn').innerHTML=`<div class="row sp"><b style="font-size:17px">${t('Tilføj stop')}</b><button class="ic" data-a="closesheet">✕</button></div><p class="small mut">${t('Gode steder tæt på ruten, som er åbne den dag.')}</p>`+l.map(p=>`<div class="pl"><div class="em" style="background:${CATS[p.c].c}">${CATS[p.c].e}</div><div class="tx"><div class="nm">${esc(p.n)}</div><div class="meta">${badges(p)}<span class="badge">↔ ${km1(near(p))} km</span></div></div><button class="btn s pri" data-a="radd" data-id="${p.id}">＋</button></div>`).join('');$('#sheet').classList.add('show')}
/* sæt nyt stop ind dér, hvor omvejen er mindst */
function insertStop(a,id){const p=PB[id];let best=a.length,bv=1e9;for(let i=0;i<=a.length;i++){const u=i?PB[a[i-1].id]:S.hotel,v=i<a.length?PB[a[i].id]:null,cost=km(u,p)+(v?km(p,v)-km(u,v):0);if(cost<bv){bv=cost;best=i}}a.splice(best,0,{id})}

function useRoute(){const d=rsel.day,x=runRoute(routeById(rsel.id),d);
 if((S.plan[d].items||[]).length&&!rsel.confirm){rsel.confirm=true;renderRoutePanel();return}
 const ov={};x.rows.forEach(w=>{if(w.o.at||w.o.min)ov[w.p.id]={at:w.o.at,min:w.o.min}});
 S.plan[d]={items:x.rows.map(w=>w.p.id),ov,start:x.depart,rid:rsel.id};save();
 rsel.id=null;rsel.confirm=false;snap='mid';refreshMap();openDay(d);toast(t('Ruten er lagt ind som dag {n}',{n:d+1}))}

function routeAction(a,b){const id=b.dataset.id,i=+b.dataset.i;
 switch(a){
  case'ropen':openRoute(id);return true;
  case'rall':setSnap(snap==='max'?'mid':'max');return true;
  case'rclose':rsel.id=null;snap='mid';refreshMap();return true;
  case'rexp':editStops(s=>{const k=s.findIndex(x=>x.id===id);if(k>=0)s.splice(k,1)});toast(t('Stoppet er fjernet'));return true;
  case'redit':rsel.edit=!rsel.edit;renderRoutePanel();return true;
  case'rreset':delete S.redit[rsel.id];save();refreshMap();return true;
  case'rdel':editStops(s=>s.splice(i,1));return true;
  case'rmv':editStops(s=>{const j=i+ +b.dataset.dir;if(j>=0&&j<s.length)[s[i],s[j]]=[s[j],s[i]]});return true;
  case'rswap':editStops(s=>{const o={...s[i],id};delete o.min;delete o.at;s[i]=o});return true;
  case'raddpick':addStopSheet();return true;
  case'radd':editStops(s=>insertStop(s,id));closeSheet();toast(t('Stoppet er tilføjet'));return true;
  case'ruse':useRoute();return true}
 return false}
