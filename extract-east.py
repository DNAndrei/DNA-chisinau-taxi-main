"""Extract the street network and building footprints from Geofabrik Moldova."""
import osmium,json,sys
def xy(p):return round((p.lon-28.832)*76020,1),round((47.0243-p.lat)*111180,1)
out={'roads':[],'blocks':[],'green':[],'rivers':[]}
out.update(poi=[],paths=[],areas=[],addresses=[])
ways=osmium.FileProcessor(sys.argv[1]).with_locations('sparse_mem_array').with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
for w in ways:
 if not w.nodes or not w.nodes[0].location.valid():continue
 p=w.nodes[0].location
 if not 28.64<p.lon<29.05 or not 46.82<p.lat<47.18:continue
 t=w.tags; typ=t.get('highway','');name=t.get('name','')
 if name and t.get('building'):out['poi'].append([xy(p),name])
 if 'Igor Vieru' in t.get('addr:street','') or ('Nr.1' in name and p.lon>28.875):
  out['addresses'].append([xy(p),name,t.get('addr:housenumber',''),w.id])
 if typ in ('footway','path','cycleway','steps','pedestrian') and len(w.nodes)>1:
  out['paths'].append([xy(pt) for pt in w.nodes if pt.location.valid()])
 if typ in ('service','primary','secondary','trunk','tertiary','residential','unclassified','living_street','trunk_link','primary_link','secondary_link','tertiary_link','motorway','motorway_link') and t.get('service') not in ('driveway','parking_aisle','drive-through') and t.get('access') not in ('private','no'):
  try:lanes=int(t.get('lanes',0))
  except:lanes=0
  one=t.get('oneway') in ('yes','1','-1') or t.get('junction')=='roundabout'
  pts=[xy(p) for p in w.nodes if p.location.valid()]
  if t.get('oneway')=='-1':pts.reverse()
  if len(pts)>1:
   out['roads'].append([pts,max(lanes*3.35,(7.2 if one else 11) if typ in ('primary','trunk') else (6.6 if one else 9) if typ=='secondary' else 4.7 if typ=='service' else 6.4),name,typ,one,t.get('bridge','')])
 elif t.get('building') and w.is_closed() and len(w.nodes)>3:
  try:h=float(t.get('building:levels',0))*3.35
  except:h=0
  out['blocks'].append([[xy(p) for p in w.nodes if p.location.valid()],round(h,1),t.get('building')])
 elif t.get('leisure') in ('park','garden') or t.get('landuse') in ('grass','forest') or t.get('natural') in ('water','wood'):
  out['green'].append([[xy(p) for p in w.nodes if p.location.valid()],t.get('natural')=='water'])
 elif t.get('waterway')=='river' or t.get('railway')=='rail':
  out['rivers'].append([[xy(p) for p in w.nodes if p.location.valid()],t.get('waterway')=='river'])
print('ways complete',flush=True)
for a in osmium.FileProcessor(sys.argv[1]).with_locations('sparse_mem_array').with_areas().with_filter(osmium.filter.EntityFilter(osmium.osm.AREA)):
 t=a.tags; name=t.get('name','')
 kind='boundary' if (name.lower().startswith(('sectorul ','sector ')) or 'Durlești' in name) and t.get('boundary') else 'wood' if t.get('landuse')=='forest' or t.get('natural')=='wood' else 'park' if t.get('leisure')=='park' else 'lake' if t.get('natural')=='water' else None
 if not kind:continue
 for ring in a.outer_rings():
  p=next(iter(ring))
  if not 28.64<p.lon<29.05 or not 46.82<p.lat<47.18:continue
  out['areas'].append([kind,name,[xy(pt) for pt in ring],[[xy(pt) for pt in hole] for hole in a.inner_rings(ring)]])
  if kind=='boundary':print(name,a.orig_id(),len(ring))
print({k:len(v) for k,v in out.items()})
json.dump(out,open('/tmp/east.json','w'),separators=(',',':'),ensure_ascii=False)
