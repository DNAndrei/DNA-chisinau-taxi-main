import assert from 'node:assert/strict'
import {city} from './dist/jolt/city.mjs'
let walls=[]
const zero=()=>0
const car=await city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,inRoad:()=>true,walls:()=>walls,decks:()=>[],lift:zero})
// Replay identical unpowered runs, isolating one bent corner from the
// impulse, engine damage and yaw that normally accompany a collision.
function coast(index=-1,bend=0){
 car.reset(0,0,0,12)
 const s=car.state
 assert.ok(s.corners.every(c=>!c.bend&&!c.spin&&!c.steer))
 if(index>=0)s.corners[index].bend=bend
 for(let i=0;i<90;i++)car.advance(1/60,{})
 return {z:s.z,speed:s.speed,travel:s.corners.map(c=>c.travel),spin:s.corners[0].spin}
}
const base=coast()
for(const [i,c] of car.state.corners.entries()){
 const mild=coast(i,.5),severe=coast(i,1)
 assert.ok(severe.z*Math.sign(c.r)>.4)
 assert.ok(Math.abs(mild.z)<Math.abs(severe.z))
 assert.ok(base.speed>mild.speed&&mild.speed>severe.speed)
 assert.ok(severe.travel[i]<mild.travel[i]&&mild.travel[i]<base.travel[i])
 assert.ok(base.travel[i]-severe.travel[i]>.025)
 const repaired=coast()
 assert.ok(Math.abs(repaired.z)<.05)
 assert.ok(Math.abs(repaired.speed-base.speed)<.05)
 assert.ok(Math.abs(repaired.spin-base.spin)<.5)
 assert.ok(repaired.travel.every((v,j)=>Math.abs(v-base.travel[j])<.005))
}
// A real offset pole strike must select the same corner as the replay.
for(const side of [-1,1])for(const end of [-1,1]){
 const p=[12,.65*side]
 walls=[{a:p,b:p,u:0,v:0,r:.13}]
 car.reset(0,0,end===1?0:Math.PI,20*end)
 for(let i=0;i<70&&!car.hits.length;i++)car.advance(1/60,{})
 assert.ok(car.hits.length)
 for(const c of car.state.corners){
  if(c.f*end>0&&c.r*side*end>0)assert.ok(c.bend>.4)
  else assert.equal(c.bend,0)
 }
 car.advance(1/60,{})
 car.clearParts()
 assert.ok(car.state.corners.every(c=>c.bend===0))
}
