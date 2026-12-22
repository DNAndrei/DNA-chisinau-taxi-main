import assert from 'node:assert/strict'
import {city} from './dist/jolt/city.mjs'
let walls=[]
const zero=()=>0
const makeCar=()=>city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,inRoad:()=>true,walls:()=>walls,decks:()=>[],lift:zero})
const car=await makeCar()
import {deformation,deformPanel} from './dist/crumple.mjs'
// Measure the current collision triangles through the same path as X-ray.
function span(carriage=car){
 let result
 carriage.inspect((id,label,kind,hit,dynamic,read)=>{
  if(label!=='Taxi')return
  assert.ok(dynamic&&!hit)
  const v=read(),{x,z,a}=carriage.state
  const along=[]
  for(let i=0;i<v.length;i+=3)along.push((v[i]-x)*Math.cos(a)+(v[i+2]-z)*Math.sin(a))
  result=[Math.max(...along),-Math.min(...along)]
 },()=>{})
 return result
}
const wall={a:[12,-6],b:[12,6],u:0,v:1,l:12}
function strike(end,obstacle=wall){
 walls=[obstacle]
 car.reset(0,0,end>0?0:Math.PI,13*end)
 assert.ok(span().every(d=>Math.abs(d-2.13)<.001))
 for(let i=0;i<90&&!car.hits.length;i++)car.advance(1/60,{})
 assert.equal(car.hits.length,1)
 const [front,back]=span()
 assert.ok(Math.abs((end>0?back:front)-2.13)<.025)
 if(obstacle!==wall)assert.ok(Math.abs(front-2.13)<.025)
 return car.hits[0]
}
const first=strike(1)
let back=false
for(let i=0;i<550&&car.hits.length<2;i++){
 const s=car.advance(1/60,back?{KeyW:true}:{KeyS:true})
 if(s.x<2)back=true
}
const second=car.hits[1]
assert.ok(Math.abs(first.along-2.13)<.001)
assert.ok(second.along<first.along-.06)
assert.ok(span()[0]<second.along-.05)
const rear=strike(-1)
import * as T from './dist/three.module.min.js'
import fs from 'node:fs'
const b=fs.readFileSync('dist/prius/chef.bin')
let off=b.byteOffset
for(const [panel,finish,n,m] of JSON.parse(fs.readFileSync('dist/prius/chef.json'))){
 const p=new Float32Array(b.buffer,off,n*9);off+=n*36
 const t=new Uint32Array(b.buffer,off,m);off+=4*m
 if(!panel.endsWith('Bumper')||finish!=='solid')continue
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(p.filter((_,i)=>i%9<3),3))
 g.setIndex(new T.BufferAttribute(t,1))
 const o=new T.Mesh(g)
 const end=panel==='frontBumper'?1:-1
 const extent=(mesh=o)=>Math.max(...mesh.geometry.attributes.position.array.filter((_,i,a)=>i%3===2&&a[i-1]>.5&&a[i-1]<.85&&Math.abs(a[i-2])<.45).map(v=>-end*v))
 assert.ok(extent()>2.13)
 deformPanel({o,panel,rest:o.position.clone()},deformation(end>0?first:rear))
 const contact=end>0?second.along:span()[1]
 assert.ok(Math.abs(contact-extent())<.035,panel)
 // A light first hit dents the skin without reaching the chassis.
 // Keep that dent when further broad impacts consume the clearance.
 const skin=new T.Mesh(g),item={o:skin,panel,rest:skin.position.clone()}
 const testCar=await makeCar()
 walls=[wall]
 testCar.reset(0,0,end>0?0:Math.PI,6*end)
 let away=false,count=0
 for(let i=0;i<1400&&count<3;i++){
  // Release the brake at rest to rearm reverse.
  const keys=(end>0)!==away?{KeyW:true}:{KeyS:i%30!==0||testCar.state.velocity<-.3}
  const s=testCar.advance(1/60,count?keys:{})
  if(s.x<6)away=false
  if(testCar.hits.length===count)continue
  const hit=testCar.hits[count++]
  away=true
  assert.ok(hit.width>1.6)
  if(count===1){
   assert.ok(hit.energy>0&&hit.energy<.18)
   assert.ok(testCar.state.corners.every(c=>c.bend===0))
   assert.ok(!testCar.pieces.has(panel))
  }
  deformPanel(item,deformation(hit))
  const physical=span(testCar)[end>0?0:1]
  const visual=extent(skin)
  // The collider moves only after the skin clearance (10/12 cm) is used up. The electric-only
  // reverse now hits more gently, so that can take a third impact at the rear.
  if(count===1||count===2&&physical>2.125){
   assert.ok(Math.abs(physical-2.13)<.01)
   assert.ok(visual>physical-.01)
  }
  else assert.ok(Math.abs(physical-visual)<.025,panel+" hit "+count+" "+physical+" vs "+visual)
 }
 assert.equal(count,3)
}
strike(1,{a:[12,.65],b:[12,.65],r:.13,u:0,v:0})
for(let i=0;i<20;i++){
 strike(i%2?1:-1)
 assert.ok(Math.min(...span())<2.12)
}
car.reset(0,0,0)
assert.ok(span().every(d=>Math.abs(d-2.13)<.001))
