// Henter offline-kort (PMTiles) for byen + skrifttyper/ikoner til kortet.
// Kør:  node tools/get-map.mjs        (kræver Node 18+ og internet)
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const cities=JSON.parse(fs.readFileSync(path.join(root,'data/cities.json'),'utf8'));
const city=process.argv[2]||'nyc',C=cities[city];if(!C)throw new Error('Ukendt by: '+city);
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'rm-'));
const run=(cmd,args,opt={})=>{const r=spawnSync(cmd,args,{stdio:'inherit',...opt});if(r.status!==0)throw new Error(cmd+' fejlede');};
async function dl(url,dest){const r=await fetch(url,{headers:{'User-Agent':'rejsemakker'}});if(!r.ok)throw new Error(url+' → '+r.status);fs.writeFileSync(dest,Buffer.from(await r.arrayBuffer()))}
// 1) pmtiles-programmet
const plat=process.platform,arch=process.arch;
const want=plat==='win32'?/Windows_x86_64\.zip$/i:plat==='darwin'?(arch==='arm64'?/Darwin_arm64\.tar\.gz$/i:/Darwin_x86_64\.tar\.gz$/i):(arch==='arm64'?/Linux_arm64\.tar\.gz$/i:/Linux_x86_64\.tar\.gz$/i);
console.log('Finder pmtiles-programmet …');
const rel=await (await fetch('https://api.github.com/repos/protomaps/go-pmtiles/releases/latest',{headers:{'User-Agent':'rejsemakker'}})).json();
const asset=rel.assets.find(a=>want.test(a.name));if(!asset)throw new Error('Fandt ikke pmtiles til din computer');
const arc=path.join(tmp,asset.name);await dl(asset.browser_download_url,arc);run('tar',['-xf',arc,'-C',tmp]);
const exe=path.join(tmp,plat==='win32'?'pmtiles.exe':'pmtiles');if(!fs.existsSync(exe))throw new Error('pmtiles blev ikke pakket ud');
// 2) nyeste kort-build fra Protomaps
let src=null;for(let i=0;i<14&&!src;i++){const d=new Date(Date.now()-i*864e5).toISOString().slice(0,10).replace(/-/g,'');const u=`https://build.protomaps.com/${d}.pmtiles`;try{const r=await fetch(u,{method:'HEAD'});if(r.ok)src=u}catch(e){}}
if(!src)throw new Error('Fandt ingen kort-build hos build.protomaps.com');console.log('Bruger',src);
// 3) udtræk byen. GitHub Pages tillader højst 100 MB pr. fil, så vi går ned i detaljegrad, hvis filen er for stor.
fs.mkdirSync(path.join(root,'tiles'),{recursive:true});const out=path.join(root,'tiles',city+'.pmtiles');
for(const maxz of [14,13,12]){run(exe,['extract',src,out,'--bbox='+C.bbox.join(','),'--maxzoom='+maxz]);const mb=fs.statSync(out).size/1e6;console.log(`maxzoom ${maxz}: ${mb.toFixed(0)} MB`);if(mb<95)break;console.log('For stor til GitHub Pages, prøver lavere detaljegrad …')}
// 4) skrifttyper og ikoner
console.log('Henter skrifttyper og ikoner …');const z=path.join(tmp,'assets.zip');await dl('https://github.com/protomaps/basemaps-assets/archive/refs/heads/main.zip',z);run('tar',['-xf',z,'-C',tmp]);
const a=path.join(tmp,'basemaps-assets-main');const dst=path.join(root,'assets');
for(const f of ['Noto Sans Regular','Noto Sans Medium','Noto Sans Italic'])fs.cpSync(path.join(a,'fonts',f),path.join(dst,'fonts',f),{recursive:true});
fs.cpSync(path.join(a,'sprites','v4'),path.join(dst,'sprites','v4'),{recursive:true});
console.log('Færdig. Kort og skrifttyper ligger i mappen tiles/ og assets/.');
