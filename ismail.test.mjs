import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {joinIsmail,ismailDeck} from './dist/ismail.mjs'
import {city} from './dist/jolt/city.mjs'
const read=name=>readFileSync(new URL('./dist/'+name,import.meta.url))
const map=JSON.parse(read('ciocana.json')),bridges=JSON.parse(read('bridges.json'))
const heights=new Uint16Array(read('relief.bin').buffer)
function terrain(x,z){
 const u=(x-map.x0)/20,v=(z-map.z0)/20,i=Math.floor(u)+Math.floor(v)*map.cols
 const row=j=>heights[j]*(1-u%1)+heights[j+1]*(u%1)
 return .1*((1-v%1)*row(i)+(v%1)*row(i+map.cols))
}
const count=map.r[8084][0].length
joinIsmail(map.r,bridges)
assert.equal(map.r[8084][0].length,count)
assert.deepEqual(map.r[8084][0].at(-1),map.r[9268][0][0])
assert.deepEqual(map.r[9268][0].at(-1),map.r[9267][0][0])
const streets=[]
// Keep file order. A pre-sorted fixture concealed the v62 cross-deck collision.
for(const way of [230,261,386,1837,8084,9266,9267,9268]){
 const [points,w,n]=map.r[way]
 let startAt=0
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)
  streets.push({way,w,n,a,b,l,u:dx/l,v:dz/l,startAt,profile:bridges[way][1]})
  startAt+=l
 }
}
function lift(s,f){
 const d=s.startAt+f,p=s.profile
 let i=1
 while(i<p.length-1&&p[i][0]<d)i++
 const [a,h]=p[i-1],[b,k]=p[i]
 return h+(k-h)*(d-a)/(b-a)
}
const mesh=ismailDeck(streets,terrain)
const west=streets.find(s=>s.way===9266).deckMesh
assert.ok(mesh&&mesh===west)
// A shared median must not reintroduce v62's long diagonal triangles.
for(let i=0;i<mesh.indices.length;i++){
 const a=mesh.indices[i]*3,b=mesh.indices[i%3===2?i-2:i+1]*3,p=mesh.positions
 assert.ok(Math.hypot(p[a]-p[b],p[a+2]-p[b+2])<4,'unexpected gap between deck rows')
}
const zero=()=>0
const surface=(x,z)=>{
 const s=streets.find(s=>[8084,9268,9267].includes(s.way)&&s.a[0]<=x&&x<=s.b[0])
 return terrain(x,z)+lift(s,(x-s.a[0])/s.u)
}
const car=await city({H:terrain,bottom:terrain,surface,walls:()=>[],layer:zero,water:zero,inside:()=>true,inRoad:()=>true,decks:()=>streets,lift})
car.reset(2188.02,175.65,-41.6*Math.PI/180)
for(let i=0;i<120;i++)car.advance(1/60,{})
assert.ok(car.state.corners.every(c=>c.grounded))
assert.ok(car.state.y>43)
for(const offset of [-1.6,1.6]){
 car.reset(2170,180.25+offset,-.215,12)
 const q=car.state
 for(let i=0;i<360;i++){
  const target=175.5-(q.x-2191.7)*.165+offset
  car.advance(1/60,{KeyW:true,thumbX:1.2*(Math.atan2(target-q.z-2.475,15)-q.a)})
 }
 assert.ok(q.x>2269)
 assert.equal(q.damage,0)
}

// Use the westbound ramp for spawning. Keep all adjacent colliders loaded.
const westCar=await city({H:terrain,bottom:terrain,surface:(x,z)=>{
 const s=streets.find(s=>s.way!==1837&&s.a[0]>=x&&x>=s.b[0])
 return terrain(x,z)+lift(s,(x-s.a[0])*s.u+(z-s.a[1])*s.v)
},walls:()=>[],layer:zero,water:zero,inside:()=>true,inRoad:()=>true,decks:()=>streets,lift})
westCar.reset(2244.76,156.55,167.2*Math.PI/180)
for(let i=0;i<100;i++)westCar.advance(1/60,{})
assert.ok(westCar.state.corners.every(c=>c.grounded))
for(let i=0;i<180;i++)westCar.advance(1/60,{KeyW:true})
assert.ok(westCar.state.x<2235&&westCar.state.velocity>6)
assert.equal(westCar.state.damage,0)
for(const offset of [-1.6,1.6]){
 westCar.reset(2274,151.6+offset,2.92,12)
 const q=westCar.state
 // 100 kW net at the wheels climbs this ramp slower than the old constant 1026 Nm.
 for(let i=0;i<400;i++){
  const target=159.1-(q.x-2241.2)*.177+offset
  westCar.advance(1/60,{KeyW:true,thumbX:1.4*Math.sin(Math.atan2(target-q.z+2.65,-15)-q.a)})
 }
 assert.ok(q.x<2150)
 assert.equal(q.damage,0)
}
