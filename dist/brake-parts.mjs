// The brakes of the taxi. In the source model the discs, calipers and dust shields are welded to the body
// shell, so they stayed level and pointed straight ahead while the wheel in front of them moved.
// Here they come off the shell and hang from the hub: body → knuckle (up and down, steering, camber) → caliper
// and shield; knuckle → disc (turns with the wheel).
const {hypot,abs}=Math
/** Triangles of the shell that belong to the brake behind each hub. Pure arrays.
 *  hubs = [[x,y,z]…]; returns {body, brakes:[{disc:[],fixed:[]}…]} as lists of vertex numbers. */
export function brakeParts(position,color,index,hubs){
 const body=[],near=hubs.map(()=>[]),at=v=>[position[3*v],position[3*v+1],position[3*v+2]]
 for(let i=0;i<index.length;i+=3){
  const t=[index[i],index[i+1],index[i+2]]
  const k=hubs.findIndex(([x,y,z])=>t.every(v=>{const p=at(v);return p[0]*x>0&&abs(p[0])>.725&&abs(p[0])<.84&&hypot(p[1]-y,p[2]-z)<.19}))
  k<0?body.push(...t):near[k].push(t)
 }
 return {body,brakes:near.map((list,k)=>{
  // Connected pieces: the disc is the bright one round the hub, everything else is bolted to the knuckle.
  const parent=new Map(),seen=new Map(),root=v=>{while(parent.get(v)!==v)v=parent.get(v);return v}
  for(const t of list)for(const v of t)if(!parent.has(v)){
   parent.set(v,v);const key=at(v).map(n=>Math.round(n*2e4)).join(),same=seen.get(key)
   if(same===undefined)seen.set(key,v);else parent.set(root(v),root(same))
  }
  for(const [a,b,c] of list){parent.set(root(b),root(a));parent.set(root(c),root(a))}
  const pieces=new Map()
  for(const t of list){const r=root(t[0]);if(!pieces.has(r))pieces.set(r,[]);pieces.get(r).push(t)}
  const disc=[],fixed=[],[,y,z]=hubs[k]
  for(const piece of pieces.values()){
   let y0=9,y1=-9,z0=9,z1=-9,light=0
   for(const v of piece.flat()){const p=at(v);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1]);z0=Math.min(z0,p[2]);z1=Math.max(z1,p[2]);light=Math.max(light,color[3*v+1])}
   const round=hypot((y0+y1)/2-y,(z0+z1)/2-z)<.012&&y1-y0>.2&&light>.2
   ;(round?disc:fixed).push(...piece.flat())
  }
  return {disc,fixed}
 })}
}
/** Takes the brakes off the shell. Returns one {knuckle,disc} per wheel, or null for another model. */
export function buildBrakes(T,core,cab,wheels){
 const g=core.geometry,all=g.index.array,hubs=wheels.map(w=>w.position.toArray())
 const {body,brakes}=brakeParts(g.attributes.position.array,g.attributes.color.array,all,hubs)
 if(!brakes.every(b=>b.disc.length&&b.fixed.length))return null
 const piece=(ids,pivot,parent)=>{
  const at=new Map(),geo=new T.BufferGeometry(),index=ids.map(v=>{if(!at.has(v))at.set(v,at.size);return at.get(v)})
  for(const [key,a] of Object.entries(g.attributes)){const out=new Float32Array(at.size*a.itemSize);for(const [v,i] of at)for(let k=0;k<a.itemSize;k++)out[i*a.itemSize+k]=a.array[v*a.itemSize+k];geo.setAttribute(key,new T.BufferAttribute(out,a.itemSize))}
  geo.setIndex(index);geo.translate(-pivot[0],-pivot[1],-pivot[2])
  const o=new T.Mesh(geo,core.material);o.receiveShadow=core.receiveShadow;parent.add(o);return o
 }
 g.setIndex(new T.BufferAttribute(new all.constructor(body),1))
 return brakes.map((b,i)=>{
  const knuckle=new T.Group();knuckle.position.fromArray(hubs[i]);cab.add(knuckle)
  piece(b.fixed,hubs[i],knuckle)
  return {knuckle,disc:piece(b.disc,hubs[i],knuckle)}
 })
}
/** Puts the brake where its wheel is. The wheel turns last, about its own axle, so the knuckle is the same
 *  turn without it. */
export function followWheel(brake,wheel){
 brake.knuckle.position.copy(wheel.position)
 brake.knuckle.rotation.set(0,wheel.rotation.y,wheel.rotation.z,'YZX')
 brake.disc.rotation.x=wheel.rotation.x
}
