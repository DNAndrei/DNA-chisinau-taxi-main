"""Run from dist with the PBF used to generate city and ciocana."""
import osmium,json,sys
from shapely.geometry import LineString,box
D,E=[json.load(open(k+'.json'))['r'] for k in ('city','ciocana')]
def key(q):return tuple(map(tuple,q))
idx=[{key(q):i for i,(q,*_) in enumerate(rows)} for rows in (D,E)]
bounds=box(-880,-880,880,880)
def pt(l):return round((l.lon-28.832)*76020,1),round((47.0243-l.lat)*111180,1)
rules=[[None]*len(r) for r in (D,E)]
lights={}
raw=[]
def match(i,q,d):
 for sign,p in [(1,q),(-1,q[::-1])]:
  j=idx[i].get(key(p))
  if j is not None:rules[i][j]=d*sign;return
class H(osmium.SimpleHandler):
 def node(self,n):
  if n.tags.get('highway')=='traffic_signals':
   p=pt(n.location)
   if max(map(abs,p))<18000:lights[p]=n.tags.get('traffic_signals:direction','')
 def way(self,w):
  t=w.tags
  if not t.get('highway') or len(w.nodes)<2 or max(map(abs,pt(w.nodes[0].location)))>23000:return
  q=[pt(n.location) for n in w.nodes]
  one=t.get('oneway:motor_vehicle',t.get('oneway'))
  d=-1 if one in ('-1','reverse') else int(one in ('yes','true','1') or (one is None and (t.get('junction')=='roundabout' or t.get('highway')=='motorway')))
  if t.get('motorcar',t.get('motor_vehicle',t.get('vehicle',t.get('access')))) in ('private','no'):d=2
  if t.get('highway') in ('trunk','primary','secondary','tertiary','residential','service','unclassified','primary_link','secondary_link','tertiary_link','trunk_link','living_street'):
   raw.append((LineString(q),d,t.get('name','')))
  match(1,q,d)
  if max(map(abs,q[0]))>2200:return
  g=LineString(q).intersection(bounds)
  for v in getattr(g,'geoms',[g]):
   if v.length>=1:match(0,[(round(x,1),round(z,1)) for x,z in v.simplify(.35).coords],d)
H().apply_file(sys.argv[1],locations=True,idx='sparse_mem_array')
from shapely import STRtree
tree=STRtree([g for g,*_ in raw])
for rows,flags in zip([D,E],rules):
 for j,(q,w,n,t) in enumerate(rows):
  if flags[j] is not None or w<4:continue
  line=LineString(q)
  best=4
  for i in tree.query(line,predicate='dwithin',distance=4):
   g,d,name=raw[i]
   a,b=[line.interpolate(f,normalized=True) for f in (.2,.8)]
   cost=max(g.distance(a),g.distance(b),g.distance(line.centroid) if line.length<10 else 0)+(name!=n)
   if cost<best and abs(g.project(b)-g.project(a))>.4*line.length:
    flags[j]=d if g.project(b)>g.project(a) else -d
    best=cost
for r in rules:print(len(r),r.count(None),r.count(1)+r.count(-1))
print(len(lights))
json.dump([*rules,[[*p,d] for p,d in lights.items()]],open('rules.json','w'),separators=(',',':'))
