"""From dist run python ../dispatch.py moldova.osm.pbf after rules.py."""
import osmium,json,sys,math,random
from shapely.geometry import Polygon,Point
from shapely.prepared import prep
zones={}
for a in osmium.FileProcessor(sys.argv[1]).with_locations('sparse_mem_array').with_areas().with_filter(osmium.filter.EntityFilter(osmium.osm.AREA)):
 if a.from_way() or a.orig_id() not in (58512,1813297,1813306,1813315,1813316,1759185):continue
 def xy(r):return [((p.lon-28.832)*76020,(47.0243-p.lat)*111180) for p in r]
 for r in a.outer_rings():
  zones.setdefault(a.tags['name'].replace('sectorul ',''),[]).append(prep(Polygon(xy(r),[xy(h) for h in a.inner_rings(r)]).buffer(0)))
assert len(zones)==6
out={k:[] for k in zones}
random.seed(92)
bridges=json.load(open('bridges.json'))
for file,dirs in zip(['city','ciocana'],json.load(open('rules.json'))):
 for i,((q,w,n,t),d) in enumerate(zip(json.load(open(file+'.json'))['r'],dirs)):
  if d not in (-1,0,1) or w<5.6 or not n or t not in ('residential','tertiary','secondary','primary','unclassified') or file=='ciocana' and str(i) in bridges:continue
  for a,b in zip(q,q[1:]):
   if math.dist(a,b)<35:continue
   p=[round((u+v)*.5,1) for u,v in zip(a,b)]
   for k,area in zones.items():
    if any(g.contains(Point(p)) for g in area):
     out[k].append(p);break
for k,rows in out.items():
 random.shuffle(rows)
 out[k]=rows[:480]
 print(k,len(out[k]))
json.dump(out,open('dispatch.json','w'),separators=(',',':'),ensure_ascii=False)
