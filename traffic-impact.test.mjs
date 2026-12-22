import assert from 'node:assert/strict'
import {city} from './dist/jolt/city.mjs'
let walls=[]
const zero=()=>0
const car=await city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,inRoad:()=>true,walls:()=>walls,decks:()=>[],lift:zero})
const npc=(model,x,z,u,w,speed)=>({model,x,z,u,w,speed,level:0})
function collision(cars){
 car.traffic([])
 car.reset(0,20,0)
 for(let i=0;i<90;i++){
  for(const c of cars)if(!c.struck){
   c.x+=c.speed*c.u/60
   c.z+=c.speed*c.w/60
  }
  car.traffic(cars)
  car.advance(1/60,{})
 }
 assert.equal(car.hits.length,0)
 assert.equal(car.state.damage,0)
}
for(const model of [0,1,3,4,5,6])for(const side of [-1,1]){
 const a=npc(model,0,side*9,0,-side,14)
 const b=npc(model,0,0,1,0,0)
 const spare=npc(model,10,0,1,0,0)
 collision([a,b,spare])
 assert.ok(a.struck&&b.struck)
 assert.ok(a.dents[0].f>2&&Math.abs(a.dents[0].r)<.05)
 assert.ok(side*b.dents[0].r>.8&&Math.abs(b.dents[0].f)<.05)
 assert.ok(side*b.z<-.5)
 assert.ok(!spare.struck&&!spare.dents)
 const saved=structuredClone(b.dents)
 car.traffic([])
 car.traffic([b,spare])
 car.advance(1/60,{})
 assert.deepEqual(b.dents,saved)
 assert.ok(!spare.dents)
}
// A stopped car can receive separate dents at opposite ends in a pile-up.
const left=npc(0,-8,0,1,0,14),center=npc(1,0,0,1,0,0),right=npc(3,8,0,-1,0,14)
collision([left,center,right])
assert.equal(center.dents.length,2)
assert.ok(center.dents.some(d=>d.f>2)&&center.dents.some(d=>d.f< -2))
assert.ok(left.dents[0].f>2&&right.dents[0].f>2)
const slow=npc(0,-5,0,1,0,1),stopped=npc(0,0,0,1,0,0)
collision([slow,stopped])
assert.ok(!slow.struck&&!stopped.struck&&!slow.dents&&!stopped.dents)
const upper=npc(0,-8,0,1,0,12)
upper.level=5
collision([upper,stopped])
assert.ok(!upper.struck&&!stopped.struck)
