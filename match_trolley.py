"""Build signed street indices from the GTFS paths on the game's directed graph."""
from collections import defaultdict
from math import hypot,ceil
from pathlib import Path
import heapq,json
root=Path(__file__).parent/'dist'
load=lambda f:json.loads((root/(f+'.json')).read_text())
rules=load('rules')
bridges=load('bridges')
roads=[]
for k,file in enumerate(['city','ciocana']):
 for i,(path,w,name,kind,*_) in enumerate(load(file)['r']):
  if not k:
   if 'Ștefan cel Mare' in name:w=20
   if w<4 or kind=='pedestrian':continue
  for a,b in zip(path,path[1:]):
   if hypot(a[0]-b[0],a[1]-b[1])>=.1:roads.append([a,b,w,rules[k][i],name,kind])
edges={};grid=defaultdict(list);links=defaultdict(list)
for i,(a,b,width,d,name,kind) in enumerate(roads,1):
 if abs(d)>1 or width<5.2 or kind=='service':continue
 for j in [1,-1]:
  if d and d!=j:continue
  A,B=(tuple(a),tuple(b)) if j>0 else (tuple(b),tuple(a))
  x,z=A;dx=B[0]-x;dz=B[1]-z;l=hypot(dx,dz)
  edges[i*j]=(A,B,l,dx/l,dz/l,width)
  links[A].append(i*j)
  for m in range(int((min(x,B[0])-20)//40),int((max(x,B[0])+20)//40)+1):
   for n in range(int((min(z,B[1])-20)//40),int((max(z,B[1])+20)//40)+1):grid[m,n].append(i*j)
def project(e,x,z):
 (X,Z),_,l,u,v,w=edges[e];f=min(l,max(0,(x-X)*u+(z-Z)*v))
 return hypot(x-X-f*u,z-Z-f*v),f
def join(i,j):
 start=edges[i][1];end=edges[j][0]
 q=[(0,start,[])];seen=set()
 while q:
  cost,p,path=heapq.heappop(q)
  if p==end:return path
  if p in seen or cost>140:continue
  seen.add(p)
  for e in links[p]:
   if e in [-i,-j,i,j]:continue
   _,b,l,u,v,w=edges[e]
   heapq.heappush(q,(cost+l,b,path+[e]))
data=load('troleibuze')
runs=[];stops={};coverage=set()
for num,ways in data['lines'].items():
 for path,seq in ways:
  parts=[[]];last=None
  for (x,z),(X,Z) in zip(path,path[1:]):
   dx=X-x;dz=Z-z;l=hypot(dx,dz)
   if l<1:continue
   steps=ceil(l/18)
   for k in range(steps):
    xx=x+dx*(k+.5)/steps;zz=z+dz*(k+.5)/steps
    opts=[]
    for e in grid[int(xx//40),int(zz//40)]:
     a,b,L,u,v,w=edges[e];dot=(dx*u+dz*v)/l
     if dot<.69:continue
     dist,f=project(e,xx,zz)
     if dist<16:opts.append((dist+12*(1-dot)-min(12,w)*.14,e))
    if not opts:continue
    e=min(opts)[1]
    if e==last:continue
    if last:
     conn=join(last,e)
     if conn is None or last==-e:parts.append([])
     else:parts[-1]+=conn
    parts[-1].append(e);last=e
  for part in parts:
   dist=sum(edges[e][2] for e in part)
   if dist<150:continue
   offsets=[];length=0
   for e in part:offsets.append(length);length+=edges[e][2]
   calls=[]
   for id in seq[0]:
    name,x,z=data['stops'][str(id)]
    d,f=min((d,offset+f) for e,offset in zip(part,offsets) for d,f in [project(e,x,z)])
    if d>24 or not 8<f<length-9:continue
    if any(abs(f-k[0])<25 for k in calls):continue
    calls.append([round(f,1),id]);stops[id]=name
   runs.append([int(num),part,sorted(calls),data['stops'][str(seq[0][-1])][0]])
   coverage.add(num)
print(len(roads),len(coverage),len(stops),len(runs),sum(len(p) for _,p,_,_ in runs))
(root/'transit.json').write_text(json.dumps([len(roads),runs,stops],ensure_ascii=False,separators=(',',':')))
