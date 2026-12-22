"""Constrain bridge profiles after bridges.py. Run from dist."""
import json,math
from collections import defaultdict
roads=json.load(open('ciocana.json'))['r']
profiles=json.load(open('bridges.json'))
arms=defaultdict(list)
for i,(q,w,*_) in enumerate(roads):
 for a,b in zip(q,q[1:]):
  if math.dist(a,b)<.1:continue
  for x in (a,b):arms[tuple(x)].append((i,w))
points={}
edges=[]
for key,(_,profile) in profiles.items():
 q=roads[int(key)][0]
 d=0
 nodes={}
 for j,x in enumerate(q):
  if j:d+=math.dist(q[j-1],x)
  nodes[round(d,3)]=tuple(x)
 last=None
 for row in profile:
  t,h=row
  pt=nodes.get(t,(key,t))
  p=points.setdefault(pt,[h,[],0,[]])
  p[1].append(row)
  if pt in arms:
   links=arms[pt]
   if any(str(i) not in profiles for i,w in links):p[0]=0
   if len(links)>=3:
    p[2]=min(15,max(9,max(w for _,w in links)*.65+3))
    if h<.7:p[0]=0
  if last:
   u,r=last
   edges.append((r,p,t-u))
   r[3].append((p,t-u));p[3].append((r,t-u))
  last=t,p
# Only shared graph nodes spread the level landing, never an underpassing way.
queue=[p for p in points.values() if p[2]]
for p in queue:
 for other,d in p[3]:
  if p[2]-d>other[2]:
   other[2]=p[2]-d;queue.append(other)
for _ in range(120):
 changed=False
 for a,b,d in edges:
  limit=.098*max(0,d-max(a[2],b[2]))
  if a[0]>b[0]:a,b=b,a
  if b[0]>a[0]+limit+1e-7:
   b[0]=a[0]+limit;changed=True
 if not changed:break
for h,rows,_,_ in points.values():
 for row in rows:row[1]=round(h,3)
json.dump(profiles,open('bridges.json','w'),separators=(',',':'))
