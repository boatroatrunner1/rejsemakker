#!/usr/bin/env python3
"""Bygger data/nyc/places.json og data/nyc/text.da.json ud fra old_places.json og new_places.txt.
Kør:  python tools/seed/build-data.py   (fra projektets rod)"""
import json,os
here=os.path.dirname(os.path.abspath(__file__));root=os.path.abspath(os.path.join(here,'..','..'))
DEF={'sights':('cfvs',(4,17)),'views':('cfvs',(6,17)),'museums':('cfvs',(6,17)),'parks':('cfvs',(0,17)),'food':('cfvs',(2,17)),'shows':('cv',(12,17)),'night':('cv',None),'shop':('cfv',(6,17)),'fun':('cfv',(3,14))}
IND={'museums','night'}
OVR={'liberty':('cfvs',(6,17)),'times':('cfv',(6,17)),'broadway':('cfv',(8,17)),'jazz':('cv',None),'rooftop':('cv',None),'cloisters':('cvs',(12,17)),'intrepid':('cfv',(6,17)),'amnh':('cfvs',(3,17)),'met':('cfvs',(8,17)),'tenement':('cfvs',(10,17)),'frick':('cvs',(12,17)),'morgan':('cvs',(12,17)),'wtc':('cvs',(12,17)),'owo':('cfvs',(6,17)),'central':('cfvs',(0,17)),'highline':('cfvs',(3,17)),'esb':('cfvs',(6,17))}
EV={'broadway':1170,'jazz':1200,'rooftop':1140}
places=[];text={}
def add(id,c,la,lo,pop,usd,mn,fl,n,d,t,old=False):
    p={'id':id,'c':c,'la':la,'lo':lo,'pop':pop,'usd':usd,'min':mn}
    a,k=DEF[c]
    if id in OVR:a,k=OVR[id]
    for f in fl:
        if f=='g':p['g']=1
        elif f=='in':p['in']=1
        elif f.startswith('cl='):p['cl']=[int(x) for x in f[3:].split('-')]
        elif f.startswith('ev='):p['ev']=int(f[3:])
        elif f.startswith('a='):a=f[2:]
        elif f.startswith('k='):x=f[2:].split('-');k=(int(x[0]),int(x[1]))
    if id in EV:p['ev']=EV[id]
    if c in IND and 'in' not in p:p['in']=1
    p['a']=a;p['k']=list(k) if k else None
    places.append(p);text[id]={'n':n,'d':d,'t':t}
for o in json.load(open(os.path.join(here,'old_places.json'),encoding='utf-8')):
    fl=[]
    if o.get('g'):fl.append('g')
    if o.get('cl'):fl.append('cl='+'-'.join(map(str,o['cl'])))
    add(o['id'],o['c'],o['la'],o['lo'],o['pop'],o['usd'],o['min'],fl,o['n'],o['d'],o['t'])
for line in open(os.path.join(here,'new_places.txt'),encoding='utf-8'):
    line=line.strip()
    if not line:continue
    x=line.split('|');assert len(x)==11,line
    add(x[0],x[1],float(x[2]),float(x[3]),int(x[4]),int(x[5]),int(x[6]),[f for f in x[7].split(',') if f],x[8],x[9],x[10])
ids=[p['id'] for p in places];assert len(ids)==len(set(ids)),'dublet-id'
out=os.path.join(root,'data','nyc');os.makedirs(out,exist_ok=True)
json.dump(places,open(os.path.join(out,'places.json'),'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
json.dump(text,open(os.path.join(out,'text.da.json'),'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
print(len(places),'steder')
