// fleet.bin local axes: +X forward, +Y up, +Z right.
// Front/rear axle, radius, left/right track centres and longitudinal tyre radius.
export const hubs=[
 [1.324,-1.263,.324,-.713,.715,.320],
 [1.366,-1.146,.308,-.772,.805,.293],
 null,
 [.943,-1.393,.320,-.617,.617,.301],
 [1.270,-1.140,.308,-.775,.775,.286],
 [1.195,-1.421,.257,-.710,.710,.344],
 [1.301,-1.288,.271,-.695,.695,.309]
]

// Weld seams for classification only. Keep original UVs, colours and indices.
// Accept whole connected components so a rotating tyre never pulls on a fender.
export function rigWheels(id,p,n,idx){
 const [front,rear,r,left,right,rx]=hubs[id]
 const count=p.length/3, parent=new Uint32Array(count),seen=new Map()
 function root(i){
  while(parent[i]!==i)i=parent[i]=parent[parent[i]]
  return i
 }
 for(let i=0;i<count;i++){
  const k=3*i
  const key=(Math.round(p[k]*9000)*65536+Math.round(p[k+1]*9000))*65536+Math.round(p[k+2]*9000)
  parent[i]=seen.get(key)??i
  seen.set(key,i)
 }
 for(let j=0;j<idx.length;j+=3){
  const a=root(idx[j])
  parent[root(idx[j+1])]=a
  parent[root(idx[j+2])]=a
 }
 const groups=new Map(),pivot=new Float32Array(p.length)
 for(let i=0;i<count;i++){
  const key=root(i)
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(i*3)
 }
 for(const group of groups.values()){
  const first=group[0],x=p[first]>0?front:rear,z=p[first+2]>0?right:left
  // Model 5 was exported steering into a turn. Fit the principal axis of
  // each front wheel separately before restoring its circular profile.
  let angle=0
  if(id===5&&x===front){
   let xx=0,xz=0,zz=0
   for(const k of group){
    const u=p[k]-x,v=p[k+2]-z
    xx+=u*u;xz+=u*v;zz+=v*v
   }
   angle=.5*Math.atan2(2*xz,xx-zz)
  }
  const c=Math.cos(angle),s=Math.sin(angle)
  if(!group.every(k=>{
   const u=p[k]-x,v=p[k+2]-z
   return Math.hypot((u*c+v*s)/rx,(p[k+1]-r)/r)<1.09&&Math.abs(v*c-u*s)<.18
  }))continue
  for(const k of group){
   const u=p[k]-x,v=p[k+2]-z,nx=n[k],nz=n[k+2]
   p[k]=x+(u*c+v*s)*r/rx;p[k+2]=z+v*c-u*s
   n[k]=(nx*c+nz*s)*rx/r;n[k+2]=nz*c-nx*s
   pivot[k]=x;pivot[k+1]=r;pivot[k+2]=z
  }
 }
 return pivot
}

// Model 5 has eccentric rims baked into the tyre mesh. Drop those triangles
// from the body and use the game's concentric wheel set instead.
export const hatchRadius=.295
export function hatchBody(indices,pivot){
 return indices.filter(i=>!pivot[3*i+1])
}

export function roll(car,metres){
 const radius=car.model===5?hatchRadius:hubs[car.model]?.[2]??.33
 car.spin=((car.spin||0)-metres/radius)%(2*Math.PI)
}

export function steering(car,next,dt){
 const remaining=car.edge[2].l-car.f
 const turn=next?(car.u*next[2].v-car.w*next[2].u)*next[3]:0
 const target=car.struck||car.parked?0:.55*turn*Math.max(0,1-remaining/6)
 car.wheelAngle=(car.wheelAngle||0)+(target-(car.wheelAngle||0))*(1-Math.exp(-10*dt))
}

// Ease into course correction instead of snapping at 5 m/s.
export function chaseHeading(a,course,v){
 const t=Math.max(0,Math.min(1,(v-4)/2))
 const slip=Math.atan2(Math.sin(course-a),Math.cos(course-a))
 return a+.4*Math.max(-.5,Math.min(.5,slip))*t*t*(3-2*t)
}
