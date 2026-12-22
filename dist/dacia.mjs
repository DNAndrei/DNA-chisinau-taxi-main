// Întoarcerea de la Ciuflea. În extras, axa bretelei merge chiar pe
// marginea bulevardului. Păstrăm nodurile și indicii folosiți de GPS.
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
function offset(p,a,b,r){
 const u=b[0]-a[0],v=b[1]-a[1],l=Math.hypot(u,v)
 return [p[0]-r*v/l,p[1]+r*u/l]
}
export function prepareDacia(roads){
 const q=roads[9511]?.[0],north=roads[633]?.[0],south=roads[9506]?.[0],entry=roads[632]?.[0]
 if(q?.length!==19||q[0].join()!=='827.1,1610.5'||q[18].join()!=='820.1,1550.2'||
    north?.[1]?.join()!==q[0].join()||south?.[4]?.join()!==q[18].join()||
    entry?.[2]?.join()!=='843.3,1498')return ()=>null

 // Fiecare secțiune unește marginea exterioară cu asfaltul existent.
 // Lățimea utilă crește treptat, apoi scade la reintrare.
 const sections=[]
 function shared(points,widths,joining){
  points.forEach((p,i)=>{
   const a=points[i-1]||p,b=points[i+1]||p
   const at=r=>offset(p,a,b,r)
   const end=joining?points.at(-1):points[0]
   const t=Math.min(1,Math.hypot(p[0]-end[0],p[1]-end[1])/34)
   const shift=t*t*(3-2*t)
   sections.push({left:at(-3.6-widths[i]),right:at(-3.48),center:at(1.728-7.028*shift)})
  })
 }
 shared(north.slice(1),[0,1.1,2.1,3.4,3.4,3.4,3.4,3.4,3.4],false)
 for(let i=7;i<=11;i++){
  const at=r=>offset(q[i],q[i-1],q[i+1],r)
  sections.push({left:at(-1.85),right:at(1.85),center:q[i]})
 }
 shared([mix(entry[2],entry[3],.48),...entry.slice(3),...south.slice(0,5)],[3.4,3.4,3.4,3.4,3.4,3.4,2.7,0],true)
 // La intrare și ieșire continuăm poziția benzii simulate pe bulevard.
 sections[0].center=offset(q[0],north[0],north[1],7.2*.24)
 sections.at(-1).center=offset(q[18],south[4],south[5],7.2*.24)
 // Folosim distanța pe curbă pentru a evita salturile la nodurile scurte.
 const path=sections.map(s=>s.center),length=[0]
 for(let i=1;i<path.length;i++)length.push(length[i-1]+Math.hypot(...path[i].map((x,k)=>x-path[i-1][k])))
 const distances=[0]
 for(let i=1;i<q.length;i++)distances.push(distances[i-1]+Math.hypot(q[i][0]-q[i-1][0],q[i][1]-q[i-1][1]))
 function sample(f){
  const d=f*length.at(-1)/distances.at(-1)
  let i=1
  while(i<path.length-1&&length[i]<d)i++
  return mix(path[i-1],path[i],(d-length[i-1])/(length[i]-length[i-1]))
 }
 function point(f){return mix(sample(f),mix(sample(f-2),sample(f+2),.5),.5)}
 function pose(f){
  const [x,z]=point(f),[a,b]=point(f-2),[c,d]=point(f+2),l=Math.hypot(c-a,d-b)
  return {x,z,u:(c-a)/l,w:(d-b)/l,level:0}
 }
 return (way,k)=>{
  if(way===9511){
   // Distribuie desenul între aceleași sectoare ca segmentele hărții.
   const start=Math.round((k-1)*(sections.length-1)/(q.length-1))
   const end=Math.round(k*(sections.length-1)/(q.length-1))
   return {pose,sections:sections.slice(start,end+1),start}
  }
  if(way===633&&k>=2||way===632&&k>=3||way===9508||way===9506&&k<=4)return {shared:true}
 }
}

export function drawDacia({sections,start},{pt,quad,road,flat,paving}){
 for(let i=1;i<sections.length;i++){
  const a=sections[i-1],b=sections[i],l=Math.hypot(a.left[0]-b.left[0],a.left[1]-b.left[1])
  const n=Math.ceil(l/2)
  function band(material,p,q,r,s,y,color){
   for(let j=0;j<n;j++){
    const at=(u,v,k)=>pt(mix(u,v,k/n),y)
    quad(material,at(p,r,j),at(q,s,j),at(q,s,j+1),at(p,r,j+1),color,1,l/n/14)
   }
  }
  band(road,a.left,a.right,b.left,b.right,.15,0xffffff)
  const edge=(p,r)=>offset(p,a.left,b.left,r)
  band(flat,edge(a.left,.2),edge(a.left,.32),edge(b.left,.2),edge(b.left,.32),.202,0xfffaeb)
  band(paving,edge(a.left,-1.8),a.left,edge(b.left,-1.8),b.left,.083,0xeee9e1)
  if(start+i>=9&&start+i<=14)band(flat,edge(a.right,-.32),edge(a.right,-.2),edge(b.right,-.32),edge(b.right,-.2),.202,0xfffaeb)
 }
}
