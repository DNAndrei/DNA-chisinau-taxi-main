"""Insert detailed Dacia footprints and cut out the covered service drives."""
import json,shapely,math
from shapely.geometry import Polygon,LineString
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
parts=json.load(open('../gates.json'))
roads=json.load(open('ciocana.json'))['r']
net=shapely.STRtree([LineString(q).buffer(w/2+.5) for q,w,n,k in roads])
for i in range(4):
 f='blocks%d.json'%i;tiles=json.load(open(f))
 for row in tiles:
  x,z,b,t,c=row
  blocks=[]
  for q,h,k in json.loads(b):
   if k==9:continue
   if k in (11,15):
    g=Polygon(q);near=net.query(g,predicate='intersects')
    if len(near):
     blocks.append([q,h,k+10])
     sub=g.difference(unary_union(net.geometries[near]))
     for a in getattr(sub,'geoms',[sub]):
      if a.area>10:blocks.append([list(orient(a,1).exterior.coords)[:-1],4.6,0])
     continue
   if x==15 and z==26 and len(q)>18 and 3025<min(p[0] for p in q)<3028:continue
   blocks.append([q,h,k])
  for q,h,k in parts:
   g=Polygon(q)
   if int(g.centroid.x//200)==x and int(g.centroid.y//200)==z:blocks.append([q,h,k]);print('gate',g.bounds,h)
  row[2]=json.dumps(blocks,separators=(',',':'))
 json.dump(tiles,open(f,'w'),separators=(',',':'))
