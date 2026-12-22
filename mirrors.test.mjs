import assert from 'node:assert/strict'
import {city} from './dist/jolt/city.mjs'
import {setup} from './dist/impact-lab.mjs'
const zero=()=>0
const car=await city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,inRoad:()=>true,walls:()=>[],decks:()=>[],lift:zero})
for(const side of [-1,1])for(const speed of [20,40,60,100,140]){
 const [p,...targets]=setup('receive',side,speed)
 car.traffic([])
 car.reset(p.x,p.z,0,0)
 assert.equal(car.pieces.size,0)
 for(let i=0;i<180;i++){
  car.traffic(targets)
  car.advance(1/60,{})
 }
 const part=car.pieces.get(side<0?'mirrorL':'mirrorR')
 assert.ok(!car.pieces.has(side<0?'mirrorR':'mirrorL'))
 if(speed===20)assert.equal(part,undefined)
 else if(speed===40){
  assert.ok(part?.mirror)
  assert.equal(part.body,null)
  assert.equal(part.broken,false)
 }else{
  assert.ok(part?.broken)
  if(speed===140)assert.ok(part.body,"mirror should release once cars separate")
  car.traffic([])
  for(let i=0;i<100;i++)car.advance(1/60,{})
  assert.ok(part.body)
  assert.ok(part.body.GetPosition().GetY()<.6)
 }
}
car.clearParts()
assert.equal(car.pieces.size,0)
