"""Generate sector journeys on directed OSM road segments. Run from dist."""
import math,json,networkx as nx
r=json.load(open('/tmp/east.json'))
G=nx.DiGraph()
for q,w,n,k,one,br in r['roads']:
 if k=="service" and not (q[0][0]>7300 and q[0][1]>9200 and n=="Bulevardul Dacia"):continue
 for a,b in zip(q,q[1:]):
  a,b=tuple(a),tuple(b)
  if a==b:continue
  cost=math.dist(a,b)*(1 if k.startswith(('primary','trunk','secondary')) else 1.25 if k=='tertiary' else 2.2)
  G.add_edge(a,b,cost=cost,n=n)
  if not one:G.add_edge(b,a,cost=cost,n=n)
def near(x,z):return min(G,key=lambda p:math.dist(p,(x,z)))
jobs=json.load(open('fares.json'))
stops=[
 ('posta-veche','Poșta Veche','Strada Socoleni',(141,72),(860,-3980)),
 ('sculeni','Sculeni','Strada Calea Ieșilor',(-72,-138),(-4150,-2880)),
 ('telecentru','Telecentru','Șoseaua Hâncești',(-72,-138),(-1800,3060)),
 ('muncesti','Muncești','Șoseaua Muncești',(141,72),(6170,5840)),
 ('aeroport','Aeroport','',(141,72),(7868.9,9881.9)),
 ('durlesti','Durlești','Strada Alexandru cel Bun',(-72,-138),(-5229,540))]
for code,title,street,start,end in stops:
 target=min((b for a,b,k in G.edges(data='n') if k==street or not street),key=lambda p:math.dist(p,end))
 path=nx.shortest_path(G,near(*start),target,weight='cost')
 prev=None;d=0;rows=[];cues=[];last=-100
 for i,(a,b) in enumerate(zip(path,path[1:])):
  n=G[a][b]['n'];rows.append([*a,n])
  if i:
   p=path[i-1]
   angle=math.degrees(math.atan2(b[1]-a[1],b[0]-a[0])-math.atan2(a[1]-p[1],a[0]-p[0]))
   angle=(angle+180)%360-180
   if abs(angle)>32 and d-last>20:
    cues.append([i,'Dreapta' if angle>0 else 'Stânga','right' if angle>0 else 'left'])
    last=d
   if n!=prev or abs(angle)>32:print(i,round(d),a,n,round(angle))
  prev=n;d+=math.dist(a,b)
 print(code,target,round(d))
 rows.append([*target,street]);jobs[code]=[title,street or 'Terminal · Plecări',rows,cues]
jobs['sculeni'][3]=[[66,'Sens giratoriu','ahead'],[93,'Spre Calea Ieșilor','ahead']]
jobs['aeroport'][3].extend([[233,'Ține dreapta · Terminal','right'],[243,'Stânga · Plecări','left']])
jobs['telecentru'][3][-1]=[141,'Întoarce','left']
jobs['posta-veche'][3].insert(1,[64,'Sens giratoriu','ahead'])
json.dump(jobs,open('fares.json','w'),separators=(',',':'),ensure_ascii=False)
