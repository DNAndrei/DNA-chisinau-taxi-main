"""Reconstruct stepped apartment wings along Dacia from OSM building parts."""
import osmium,sys,json
from shapely.geometry import Polygon
from shapely.geometry.polygon import orient
out=[]
for w in osmium.FileProcessor(sys.argv[1]).with_locations('sparse_mem_array').with_areas().with_filter(osmium.filter.EntityFilter(osmium.osm.AREA)).with_filter(osmium.filter.KeyFilter('building:part')):
 ring=next(iter(w.outer_rings()),None)
 if ring is None:continue
 pts=[(round((p.lon-28.832)*76020,1),round((47.0243-p.lat)*111180,1)) for p in ring]
 x,z=pts[0]
 if not (2800<x<3120 and 5180<z<5500):continue
 g=Polygon(pts)
 print(x,z,g.bounds,round(g.area),w.tags.get('building:levels'),w.tags.get('height'))
 if w.tags.get('building:levels') and g.area>75:
  out.append([list(orient(g,1).exterior.coords)[:-1],round(float(w.tags['building:levels'])*3.2,1),9])
json.dump(out,open('../gates.json','w'))
