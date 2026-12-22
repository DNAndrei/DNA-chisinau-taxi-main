import osmium,json,math,numpy as np,sys
from scipy.ndimage import gaussian_filter,map_coordinates,percentile_filter
from PIL import Image
from shapely.geometry import LineString,Polygon,box
a=np.array(Image.open('/tmp/dem.tif'))
z,x=np.mgrid[-1000:1001:10,-1000:1001:10]
b=gaussian_filter(percentile_filter(a[3460:3570,2920:3070],25,4),1.25)
e=map_coordinates(b,[((1-.0243)+z/111180)*3600-3460,(.832+x/76020)*3600-2920],order=1)
print(e.min(),e.max(),flush=True)
d=dict(h=np.round(e*10).astype(int).flatten().tolist(),r=[],b=[],g=[],t=[])
bounds=box(-880,-880,880,880)
def pt(l):return round((l.lon-28.832)*76020,1),round((47.0243-l.lat)*111180,1)
def coords(q):return [[round(i,1),round(j,1)] for i,j in q.coords]
class H(osmium.SimpleHandler):
 def node(self,n):
  if n.tags.get('natural')=='tree':
   p=pt(n.location)
   if max(map(abs,p))<800:d['t'].append(p)
 def way(self,w):
  t=w.tags
  if not (t.get('building') or t.get('highway') or t.get('leisure') or t.get('landuse')):return
  if not w.nodes or not w.nodes[0].location.valid():return
  if max(map(abs,pt(w.nodes[0].location)))>2200:return
  pts=[pt(p.location) for p in w.nodes if p.location.valid()]
  if len(pts)<2:return
  if t.get('highway') in ('primary','secondary','tertiary','residential','unclassified','living_street','service','primary_link','secondary_link','tertiary_link','trunk','pedestrian','footway','path','steps','cycleway'):
   typ=t['highway']
   if t.get('tunnel')=='yes':return
   q=LineString(pts).intersection(bounds)
   for v in getattr(q,'geoms',[q]):
    if v.length<1:continue
    try:lanes=int(t.get('lanes',0))
    except:lanes=0
    width=max(lanes*3.35,dict(primary=10,secondary=8,tertiary=7,service=4,footway=2,path=1.6,steps=2,cycleway=2).get(typ,6))
    d['r'].append([coords(v.simplify(.35)),width,t.get('name',''),typ])
  elif len(pts)>3 and pts[0]==pts[-1]:
   p=Polygon(pts)
   if not p.intersects(bounds) or not p.is_valid or p.area<10:return
   q=coords(p.simplify(.5).exterior)[:-1]
   if t.get('building'):
    try:h=float(t.get('building:levels',''))*3.35
    except:h=5 if p.area<120 else 10 if p.area<450 else 15
    d['b'].append([q,h,t.get('name','')])
   elif t.get('leisure') in ('park','garden') or t.get('landuse') in ('grass','forest'):d['g'].append(q)
H().apply_file('/tmp/md.pbf',locations=True,idx='sparse_mem_array')
print({k:len(v) for k,v in d.items()})
json.dump(d,open('dist/city.json','w'),separators=(',',':'),ensure_ascii=False)
