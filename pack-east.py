"""Run from dist after extract-east.py with Copernicus GLO-30 N47 E028 at /tmp/dem.tif and N46 E028 at /tmp/N46_00_E028.tif."""
import json,math
from shapely.geometry import LineString,Polygon,Point,box
raw=json.load(open('/tmp/east.json'))
igor=[q for q,w,n,*rest in raw['roads'] if 'Igor Vieru' in n and 3800<q[0][0]<5200]
import random,numpy as np,shapely
from PIL import Image
from scipy.ndimage import gaussian_filter,map_coordinates,percentile_filter
random.seed(602)
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
trip=json.load(open('../trip.json'))
path=[p[:2] for p in trip]
spine=unary_union([LineString(path)]+[LineString(q) for q in igor])
base=box(-880,-880,880,880)
areas=[(k,n,Polygon(p,h).buffer(0)) for k,n,p,h in raw['areas']]
districts={}
for name in ['Ciocana','Rîșcani','Buiucani','Botanica','Centru','Durlești']:
 geoms=[g for k,n,g in areas if k=='boundary' and name.casefold().replace('î','â') in n.casefold().replace('î','â')]
 assert geoms,name
 districts[name]=unary_union(geoms)
 print(name,districts[name].bounds,districts[name].area)
sector=unary_union(list(districts.values()))
assert not sector.is_empty
print('sector',sector.bounds,sector.area)
limit=sector.buffer(600)
woods=unary_union([g for k,n,g in areas if k=='wood' and g.intersects(limit)])
link=box(2200,-5500,4350,-350)
airport=LineString([p[:2] for p in json.load(open('fares.json'))['aeroport'][2]])
drive=unary_union([sector.buffer(140),link,spine.buffer(290),airport.buffer(360)]).difference(base)
scenery=drive.buffer(220).difference(base)
data={'path':trip,'b':[],'r':[],'water':[],'t':[],'land':[],'paths':[]}
def coords(q):return [[round(x,1),round(z,1)] for x,z in q.coords]
def lines(q,area):
 g=LineString(q)
 if not area.contains(g):g=g.intersection(area)
 for v in getattr(g,'geoms',[g]):
  if v.geom_type=='LineString' and v.length>.45:yield v
shapely.prepare(drive);shapely.prepare(scenery)
for q,w,n,t,one,br in raw['roads']:
 if not drive.intersects(LineString(q)):continue
 for v in lines(q,drive):
  data['r'].append([coords(v),round(min(w,21),2),n,t])
for q,wet in raw['rivers']:
 if len(q)<2:continue
 for v in lines(q,scenery):data['water'].append([coords(v.simplify(1)),wet])
existing=json.load(open('city.json'))
# Reconnect matching edge nodes at the original OSM clipping boundary.
points=[p for q,w,n,t in existing['r'] if w>=4 and t!='pedestrian' for p in (q[0],q[-1]) if max(map(abs,p))==880]
for q,w,n,t in data['r']:
 for j in (0,-1):
  if max(map(abs,q[j]))==880:
   p=min(points,key=lambda b:math.dist(q[j],b))
   if math.dist(p,q[j])<4:q[j]=p
from shapely import STRtree
poi={tuple(p):n for p,n in raw['poi']}
addresses={tuple(p):a for p,n,a,i in raw['addresses']}
for p,h,typ in raw['blocks']:
 if len(p)<4:continue
 g=Polygon(p)
 if not g.is_valid or g.area<32 or not scenery.intersects(g.centroid) or base.intersects(g):continue
 if h<1:h=(random.choice([26,30,39]) if typ=='apartments' and g.area>380 else 6 if g.area<160 else 9 if g.area<500 else 13)
 if g.distance(spine)<3.3:continue
 if typ in ('house','detached','bungalow') and h<=9:h=5.6
 kind=0
 address=addresses.get(tuple(p[0]))
 if g.contains(Point(4145,-2851)):kind,h=5,5
 elif address in ('1','4','6/1','8','8/1','3','7','9','11') and 3900<g.centroid.x<4400 and -3060<g.centroid.y<-2790 and typ=='apartments':
  h=30
  kind=1 if address=='1' else 4 if address in ('6/1','8/1','8') else 2 if g.centroid.y<-2900 else 3
  print('vieru',p[0],address,round(g.area),h,kind)
 if not kind and typ in ('house','detached','bungalow') and h<=9:kind=7
 if not kind and typ=='apartments' and h>=23:kind=8
 if g.area>400 and poi.get(tuple(p[0])) in ("Gara Feroviară Chișinău","Soiuz","PanCom","Jumbo","Zity Mall","Shopping MallDova"):
  kind=10+["Gara Feroviară Chișinău","Soiuz","PanCom","Jumbo","Zity Mall","Shopping MallDova"].index(poi[tuple(p[0])])
 footprint=orient(g.simplify(.35 if kind else 1.05),1)
 data['b'].append([coords(footprint.exterior)[:-1],round(min(92,h),1),kind])
# Where mapped service drives enter a block, leave a continuous ground-level opening.
corridors=STRtree([LineString(q).buffer(max(2.5,w*.5+.35)) for q,w,n,t in data['r']])
def clearance(q,h,kind):
 b=Polygon(q)
 hits=corridors.query(b,predicate='intersects')
 if not len(hits) or kind>=10 or kind in (1,2,3,4,5):
  yield [q,h,kind]
  return
 by=b.difference(unary_union(corridors.geometries[hits]))
 if b.area-by.area<.25:
  yield [q,h,kind]
  return
 if h>=9 and by.area>.35*b.area:
  yield [q,h,6]
 for part in getattr(by,'geoms',[by]):
  if part.geom_type!='Polygon' or part.area<10:continue
  yield [coords(part.simplify(.16).exterior)[:-1],4.7 if h>=9 and by.area>.35*b.area else h,0]
print('Original buildings',len(data['b']))
data['b']=[part for item in data['b'] for part in clearance(*item)]
forest=woods.intersection(scenery)
paths=[]
parks=unary_union([g for k,n,g in areas if k=="park" and scenery.intersects(g)])
walks=forest.union(parks).difference(base)
shapely.prepare(walks)
margin=walks.buffer(8)
shapely.prepare(forest)
for q in raw["paths"]:
 if len(q)<2 or not walks.intersects(LineString(q)):continue
 for v in ([LineString(q)] if walks.contains(LineString(q)) else lines(q,margin)):
  v=v.simplify(.7);paths.append(v);data['paths'].append(coords(v))
print('Forest',forest.area,len(paths))
greens=[parks];waters=[]
for p,wet in raw['green']:
 if len(p)<4:continue
 g=Polygon(p)
 if not g.is_valid or not scenery.intersects(g) or g.area<160:continue
 (waters if wet else greens).append(g)
waters.extend(g for k,n,g in areas if k=='lake')
grass=STRtree(greens);pools=STRtree(waters)
exclusion=STRtree([g.buffer(2) for g in paths]+[LineString(q).buffer(w/2+2) for q,w,n,t in data['r']]+[Polygon(q) for q,h,k in data['b']])
region=drive.buffer(500)
minx,minz,maxx,maxz=region.bounds
rng=np.random.default_rng(2026)
for i in range(math.floor(minx/200),math.ceil(maxx/200)):
 for j in range(math.floor(minz/200),math.ceil(maxz/200)):
  b=box(i*200,j*200,i*200+200,j*200+200)
  if base.contains(b) or not region.intersects(b):continue
  z,x=np.mgrid[j*200+5:j*200+200:10,i*200+5:i*200+200:10]
  pts=shapely.points(x.flatten(),z.flatten());mask=np.zeros(400,dtype=int)
  mask[grass.query(pts,predicate='within')[0]]=1
  mask[shapely.contains(forest,pts)]=3
  mask[pools.query(pts,predicate='within')[0]]=2
  if scenery.intersects(b) and (mask==3).any():
   Z,X=np.mgrid[j*200+4:j*200+200:8,i*200+4:i*200+200:8]
   X=X.flatten()+rng.uniform(-3,3,625);Z=Z.flatten()+rng.uniform(-3,3,625)
   pp=shapely.points(X,Z);ok=shapely.contains(forest,pp)
   for tree in [pools,exclusion]:ok[tree.query(pp,predicate='within')[0]]=False
   data['t'].extend([[round(float(X[k])),round(float(Z[k])),1] for k in np.flatnonzero(ok)])
  for k in np.flatnonzero(mask==1):
   if random.random()>.13:continue
   p=pts[k]
   if not base.intersects(p) and scenery.intersects(p) and not len(exclusion.query(p,predicate='within')):data['t'].append([p.x,p.y])
  data['land'].append([i,j,''.join(map(str,mask)) if mask.any() else ''])
a=np.vstack([np.asarray(Image.open('/tmp/'+f+'.tif')) for f in ('dem','N46_00_E028')])
b=gaussian_filter(percentile_filter(a[2940:4200,2220:3600],25,4),1.25)
x0,z0=math.floor(minx/20)*20,math.floor(minz/20)*20
z,x=np.mgrid[z0:maxz+40:20,x0:maxx+40:20]
data.update(x0=x0,z0=z0)
e=map_coordinates(b,[((1-.0243)+z/111180)*3600-2940,(.832+x/76020)*3600-2220],order=1,mode='nearest')
data['cols']=x.shape[1];data['rows']=z.shape[0]
np.round(e*10).astype('<u2').tofile('relief.bin')
print('stats',{k:len(v) for k,v in data.items() if isinstance(v,list)})
print('bounds',region.bounds,'elevation range',e.min(),e.max())
# Keep decoration encoded until a taxi is within view. Trees use two local bytes.
from collections import defaultdict
from base64 import b64encode
tiles=defaultdict(lambda:[[],[],bytearray()])
for q,h,k in data.pop('b'):
 i=math.floor(sum(p[0] for p in q)/len(q)/200);j=math.floor(sum(p[1] for p in q)/len(q)/200)
 tiles[i,j][0].append([q,h,k])
for X,Z,*f in data.pop('t'):
 tile=tiles[X//200,Z//200]
 if f:tile[2].extend([int(X%200),int(Z%200)])
 else:tile[1].append([X,Z])
def encode(d):return json.dumps(d,separators=(',',':'),ensure_ascii=False)
parts=[[] for i in range(4)]
for (i,j),(b,t,f) in tiles.items():
 parts[int(i+j)%4].append([int(i),int(j),encode(b),t,b64encode(f).decode()])
for i,part in enumerate(parts):open('blocks%d.json'%i,'w').write(encode(part))
open('ciocana.json','w').write(encode(data))
