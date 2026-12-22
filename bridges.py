"""From dist run python ../bridges.py /tmp/md.pbf after packing city roads, then run python ../junctions.py."""
import json,sys,math,heapq,osmium,shapely as sh
from collections import defaultdict
roads=json.load(open('ciocana.json'))['r']
idx={str(q):i for i,(q,*_) in enumerate(roads)}
ways={}
for w in osmium.FileProcessor(sys.argv[1]).with_locations('sparse_mem_array').with_filter(osmium.filter.EntityFilter(osmium.osm.WAY)).with_filter(osmium.filter.KeyFilter('bridge')):
 if w.tags.get('bridge')=='no' or 'highway' not in w.tags:continue
 q=[[round((p.lon-28.832)*76020,1),round((47.0243-p.lat)*111180,1)] for p in w.nodes]
 j=idx.get(str(q),idx.get(str(q[::-1])))
 if j is not None:ways[j]=w.id
net=sh.STRtree([sh.LineString(q) for q,*_ in roads])
edges=defaultdict(list);seeds={};samples={};crossings=[]
for j,(q,w,n,k) in enumerate(roads):
 g=net.geometries[j];L=g.length;d=0
 if L<.1:continue
 points=[]
 for a,b in zip(q,q[1:]):
  l=math.dist(a,b)
  if l<.05:continue
  count=math.ceil(l/5)
  for t in range(count):
   p=tuple(a) if t==0 else (j,len(points),'p')
   points.append((p,d+t*l/count))
  d+=l
 points.append((tuple(q[-1]),d));samples[j]=points
 for (a,x),(b,y) in zip(points,points[1:]):
  edges[a].append((b,y-x));edges[b].append((a,y-x))
 if j not in ways:continue
 crosses=[]
 for t in net.query(g,predicate='crosses'):
  if t in ways:continue
  h=g.intersection(net.geometries[t])
  if h.geom_type=='Point':
   crosses.append(g.project(h));crossings.append((j,int(t),h))
 # Heights are game estimates. Reserve clearance on grade-separated crossings.
 for p,s in points:
  peak=10 if n=='Bulevardul Dacia' and L>200 else 8.6 if L>100 else 7.8
  ht=peak if crosses and min(abs(s-x) for x in crosses)<13 else min(peak,1+min(s,L-s)*.09) if L>=80 else min(2.2,L*.046)
  seeds[p]=max(seeds.get(p,0),ht)
# Spread ramp grades along connected roads, never onto a crossing below.
h=dict(seeds);heap=[(-v,p) for p,v in h.items()];heapq.heapify(heap)
while heap:
 v,p=heapq.heappop(heap)
 if -v<h[p]:continue
 for b,d in edges[p]:
  t=-v-.092*d
  if t>h.get(b,0):
   h[b]=t;heapq.heappush(heap,(-t,b))
for _ in range(5):
 h={p:(v+sum(h.get(b,0)/max(d,1) for b,d in edges[p])/sum(1/max(d,1) for b,d in edges[p]))*.5 for p,v in h.items()}
out={}
for j,pts in samples.items():
 profile=[[round(d,3),round(h.get(p,0),3)] for p,d in pts]
 if max(y for _,y in profile)<.001:continue
 out[j]=[ways.get(j,0),profile]
print(len(ways),len(out),len(crossings))
for j,t,p in crossings:
 print(j,roads[j][2],t,roads[t][2],round(p.x),round(p.y),t in out)
json.dump(out,open('bridges.json','w'),separators=(',',':'))
