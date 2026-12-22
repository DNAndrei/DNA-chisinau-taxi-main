// Estimated offsets above the city DEM, in metres. X increases towards
// Calea Moșilor on both structures. Keep terrain and riverbed independent.
const smooth=t=>{
 t=Math.max(0,Math.min(1,t))
 return t*t*(3-2*t)
}
const viaduct=x=>8.6*smooth((x-1705)/115)*smooth((2117-x)/125)
// One grade across the median. Blend out north of the Calea Moșilor fork.
const bic=(x,z)=>2.4*smooth((x-2145)/50)*smooth((2276-x)/54)*smooth((z-114)/30)
const east=[8084,9268,9267],west=[386,9266,261,230],upper=[161,4027,162]
const branch=[1837]
const paired=new Set([...east,...west])
export const innerIsmail=(s,side)=>side<0&&paired.has(s.way)

// The eastbound approach ends 4.55 m before the first elevated node.
// Move existing points rather than inserting segments (transit indices).
export function joinIsmail(roads,bridges){
 if(bridges[8084]||bridges[4027]?.[0]!==358089303||
    [...paired,...upper].some(id=>roads[id]?.[2]!=='Strada Ismail')||
    roads[1837]?.[2]!=='Strada Calea Moșilor')return
 const approach=roads[8084][0],deck=roads[9268][0],exit=roads[9267][0]
 if(Math.hypot(approach.at(-1)[0]-deck[0][0],approach.at(-1)[1]-deck[0][1])>5)return
 approach[approach.length-1]=deck[0]
 deck[deck.length-1]=exit[0]=[2243.8,166.9]
 exit[1]=[2258.6,163.5]
 // At the western fork both legacy ramps are flush with the ground.
 // Extra horizontal boxes there protruded up to 11 cm across the slope.
 for(const id of [2689,2693]){
  const ramp=bridges[id]
  if(ramp&&!ramp[0]&&ramp[1].every(([,h])=>h===0))delete bridges[id]
 }
 // Profiles are also used by navigation and by the fallback vehicle.
 for(const id of [...paired,...branch,...upper]){
  const offset=upper.includes(id)?viaduct:bic
  const p=roads[id][0],profile=[[0,offset(...p[0])]]
  let start=0
  for(let i=1;i<p.length;i++){
   const [x,z]=p[i-1],dx=p[i][0]-x,dz=p[i][1]-z
   const l=Math.hypot(dx,dz),n=Math.ceil(l/1.5)
   for(let j=1;j<=n;j++){
    const t=j/n
    profile.push([start+l*t,offset(x+t*dx,z+t*dz)])
   }
   start+=l
  }
  bridges[id]=[bridges[id]?.[0]||0,profile]
 }
}

// Evaluate at the actual tyre / strip vertex, including on clipped render tiles.
export function ismailOffset(s,f,x,z){
 const mesh=(s.source||s).deckMesh
 return mesh?.offset?.(x??s.a[0]+s.u*f,z??s.a[1]+s.v*f)
}

export function ismailDeck(streets,H){
 const byWay=new Map([...paired,...branch,...upper].map(id=>[id,[]]))
 for(const s of streets)if(s.profile&&s.n===(s.way===1837?'Strada Calea Moșilor':'Strada Ismail'))
  byWay.get(s.way)?.push(s)
 // Source order puts 9267 before 9268. Never triangulate across a missing link.
 function chain(ids){
  if(ids.some(id=>!byWay.get(id).length))return
  const parts=ids.flatMap(id=>byWay.get(id).sort((a,b)=>a.startAt-b.startAt))
  if(parts.some((s,i)=>i&&Math.hypot(s.a[0]-parts[i-1].b[0],s.a[1]-parts[i-1].b[1])>.01))return
  return parts
 }
 function build(parts,label,offset,sections,cols=9){
  const positions=[],indices=[]
  sections((x0,z0,x1,z1)=>{
   const base=positions.length/3
   for(let j=0;j<cols;j++){
    const t=j/(cols-1),x=x0+(x1-x0)*t,z=z0+(z1-z0)*t,k=base+j
    positions.push(x,H(x,z)+offset(x,z)+.16,z)
    if(base&&j)indices.push(k-cols-1,k-cols,k,k-cols-1,k,k-1)
   }
  })
  const mesh={key:'ismail-'+label,label,positions,indices,offset}
  for(const s of parts)s.deckMesh=mesh
  return mesh
 }
 // Weld the viaduct to both ramps, and the side street to its own ramp.
 function ribbon(ids,label,offset){
  const parts=chain(ids)
  if(!parts)return
  build(parts,label,offset,row=>{
   for(const [index,s] of parts.entries()){
    const n=Math.ceil(s.l/1.5),r=s.w/2+1.67
    for(let i=index?1:0;i<=n;i++){
     const x=s.a[0]+s.u*s.l*i/n,z=s.a[1]+s.v*s.l*i/n
     row(x+s.v*r,z-s.u*r,x-s.v*r,z+s.u*r)
    }
   }
  })
 }
 ribbon(upper,'Viaduct Ismail · Albișoara',viaduct)
 ribbon(branch,'Calea Moșilor',bic)
 const a=chain(east),b=chain(west)
 if(!a||!b)return
 // Jolt quantizes separate bodies independently. Use a single indexed
 // surface across both directions so the median cannot split after cooking.
 // X stations stop on flush terrain before the approaches converge.
 const rows=[],median=[]
 for(let x=2140;x<=2280;x++){
  const at=parts=>parts.find(s=>(x-s.a[0])*(x-s.b[0])<=0)
  const e=at(a),w=at(b)
  if(!e||!w||e.u<=0||w.u>=0)return
  const edge=s=>s.a[1]+(x-s.a[0])*s.v/s.u+(s.w/2+1.67)/s.u
  rows.push([x,edge(w),x,edge(e)])
  // Leave the at-grade forks open. Fill only between the inner asphalt edges.
  const north=edge(w)-(w.w+1.67)/w.u,south=edge(e)-(e.w+1.67)/e.u
  if(north<south)median.push([x,north-.08,south+.08])
 }
 const deck=build([...a,...b],'Pod Ismail · Bîc',bic,row=>{
  for(const section of rows)row(...section)
 },17)
 deck.median=median
 return deck
}
