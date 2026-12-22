"""Generate sector journeys on directed OSM road segments. Run from dist."""
import math,json,networkx as nx
r=json.load(open('/tmp/east.json'))
G=nx.DiGraph()
for q,w,n,k,one,br in r['roads']:
 if k=='service':continue
 for a,b in zip(q,q[1:]):
  a,b=tuple(a),tuple(b)
  if a==b:continue
  cost=math.dist(a,b)*(1 if k.startswith(('primary','trunk','secondary')) else 1.25 if k=='tertiary' else 2.2)
  G.add_edge(a,b,cost=cost,n=n)
  if not one:G.add_edge(b,a,cost=cost,n=n)
def near(x,z):return min(G,key=lambda p:math.dist(p,(x,z)))
jobs={}
for code,title,street,start,end in [
 ('riscani','Rîșcani','Bulevardul Moscova',(141,72),(2650,-3650)),
 ('buiucani','Buiucani','Strada Alba Iulia',(-72,-138),(-5150,-1866)),
 ('botanica','Botanica','Bulevardul Dacia',(141,72),(4436,6650)),
 ('centru','Centru','Piața Gării',(141,72),(2060,1300))]:
 target=min((b for a,b,k in G.edges(data='n') if k==street),key=lambda p:math.dist(p,end))
 path=nx.shortest_path(G,near(*start),target,weight='cost')
 prev=None;d=0;rows=[]
 for a,b in zip(path,path[1:]):
  n=G[a][b]['n'];rows.append([*a,n])
  if n!=prev:print(round(d),a,n)
  prev=n;d+=math.dist(a,b)
 print(code,target,round(d))
 rows.append([*target,street]);jobs[code]=[title,street,rows]
json.dump(jobs,open('fares.json','w'),separators=(',',':'),ensure_ascii=False)
