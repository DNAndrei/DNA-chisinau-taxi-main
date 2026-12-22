import assert from 'node:assert/strict'
import {city} from './dist/jolt/city.mjs'
let walls=[]
const zero=()=>0
const car=await city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,inRoad:()=>true,walls:()=>walls,decks:()=>[],lift:zero})
// At 39 and 42 m/s the old 60 Hz solver let the front corner through
// the pole and caught the door instead. Nearby speeds are phase controls.
for(const [radius,offset] of [[.13,.65],[.06,.75]]){
 for(const side of [-1,1])for(const speed of [100/3.6,140/3.6,39,42]){
  const z=side*offset,label=[radius,z,speed].join(' ')
  walls=[{a:[12,z],b:[12,z],u:0,v:0,r:radius}]
  car.reset(0,0,0,speed)
  assert.equal(car.pieces.size,0)
  assert.equal(car.hits.length,0)
  for(let i=0;i<45;i++)car.advance(1/60,{})
  const hits=car.hits.filter(h=>h.kind==='body')
  assert.equal(hits.length,1,label)
  assert.ok(Math.abs(hits[0].along-2.13)<.02,label)
  assert.ok(Math.abs(hits[0].side-z)<.02,label)
  assert.ok(car.state.x<12,label)
  const name=side<0?'headlightL':'headlightR'
  assert.deepEqual([...car.pieces.keys()].sort(),['frontBumper',name],label)
  const lamp=car.pieces.get(name)
  assert.equal(lamp.mounts,0,label)
  const bumper=car.pieces.get('frontBumper')
  for(let i=0;i<180;i++)car.advance(1/60,{KeyS:true})
  assert.ok(bumper.body,label)
  assert.equal(car.pieces.get('frontBumper'),bumper,label)
  assert.equal(car.pieces.size,2,label)
  assert.ok(lamp.body,label)
  assert.notEqual(lamp.body,bumper.body,label)
 }
}
car.reset(0,0,0)
assert.equal(car.pieces.size,0)
assert.ok(car.state.corners.every(c=>c.bend===0))
