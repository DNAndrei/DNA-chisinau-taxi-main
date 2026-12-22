"""python trolley.py CHISINAU.zip (external.gtfs.ro/chisinau, 16 Nov 2026)"""
import csv, collections, io, json, zipfile, sys
from pathlib import Path
dist=Path(__file__).parent/'dist'
feed=zipfile.ZipFile(sys.argv[1])
def rows(table):
 return csv.DictReader(io.TextIOWrapper(feed.open(table+'.txt'),encoding='utf-8-sig'))
def point(lon,lat):
 return [round((float(lon)-28.832)*76020),round((47.0243-float(lat))*111180)]
routes={r['route_id']:r['route_short_name'] for r in rows('routes') if r['agency_id']=='RTEC' and r['route_type']=='11'}
trips={r['trip_id']:(routes[r['route_id']],r['shape_id']) for r in rows('trips') if r['route_id'] in routes}
calls=collections.defaultdict(list)
for r in rows('stop_times'):
 if r['trip_id'] in trips:calls[r['trip_id']].append((int(r['stop_sequence']),int(r['stop_id'])))
used=set()
patterns=collections.defaultdict(collections.Counter)
for trip,seq in calls.items():
 ids=tuple(i for _,i in sorted(seq))
 patterns[trips[trip]][ids]+=1
 used.update(ids)
stops={int(r['stop_id']):[r['stop_name'],*point(r['stop_lon'],r['stop_lat'])] for r in rows('stops') if int(r['stop_id']) in used}
shapes=collections.defaultdict(list)
for r in rows('shapes'):
 shapes[r['shape_id']].append((int(r['shape_pt_sequence']),point(r['shape_pt_lon'],r['shape_pt_lat'])))
lines=collections.defaultdict(list)
for (route,shape),counts in sorted(patterns.items(),key=lambda x:(int(x[0][0]),x[0][1])):
 routepath=[p for _,p in sorted(shapes[shape])]
 assert routepath
 lines[route].append([routepath,[ids for ids,n in counts.most_common()]])
roads=[]
for file in ['city','ciocana']:
 for line,w,name,kind,*_ in json.loads((dist/(file+'.json')).read_text())['r']:
  if kind in ('trunk','primary','secondary','tertiary','motorway'):roads.append([[round(x),round(z)] for x,z in line])
print(len(lines),len(patterns),len(stops),sum(len(c) for c in patterns.values()),[n for n in lines if len(lines[n])==1])
print([n for n in lines if any('Igor Vieru' in stops[i][0] for _,seq in lines[n] for ids in seq for i in ids)])
(dist/'troleibuze.json').write_text(json.dumps(dict(lines=lines,stops=stops,roads=roads),ensure_ascii=False,separators=(',',':')))
