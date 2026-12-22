import assert from 'node:assert/strict'
import {city} from './dist/jolt/city.mjs'
let walls=[],decks=[],height=0
const zero=()=>0
const car=await city({H:zero,layer:zero,water:zero,surface:()=>height,bottom:zero,inside:()=>true,inRoad:()=>true,walls:()=>walls,decks:()=>decks,lift:()=>9})
const q=car.state
function run(n,k={},traffic=[]){
 for(let i=0;i<n;i++){
  car.traffic(traffic)
  car.advance(1/60,k)
  assert.ok([q.x,q.z,q.speed,q.y,q.a].every(Number.isFinite))
 }
}
car.reset(0,0,0)
run(110,{ArrowUp:true,thumbY:.8,thumbX:.35})
assert.ok(q.velocity>2&&q.z>.05)
run(90,{ArrowDown:true})
assert.ok(q.velocity<.5)
const other={x:12,z:.45,speed:0,u:1,w:0,level:0,model:0}
car.reset(0,0,0,17)
run(60,{},[other])
assert.ok(other.struck&&other.x>13&&other.dents.length&&q.damage>0)
car.reset(0,0,0)
assert.equal(q.damage,0)
assert.ok(other.struck)
console.log('Analog controls, contact, dents, reset passed')
walls=[{a:[10,0],b:[10,0],u:0,v:0,r:.15,l:.01}]
car.reset(0,0,0,23)
run(60)
assert.ok(q.damage>0&&q.x<10)
walls=[]
decks=[{a:[-30,0],l:60,u:1,v:0,w:8}]
car.reset(-14,0,0,12)
run(90)
assert.ok(q.x>0&&q.y<1)
height=9
car.reset(0,0,Math.PI/2,16)
run(60)
assert.ok(q.airborne&&q.y<9&&q.y>3)
run(140)
assert.ok(q.y<2&&q.damage>0)
console.log('Pole, underpass, gravity and landing passed')
height=0;decks=[]
const bus={x:14,z:0,u:1,w:0,speed:0,bus:true,level:0}
car.reset(0,0,0,13)
run(40,{},[bus])
assert.ok(bus.struck&&bus.x>14&&q.damage>0&&q.x<8)
console.log('Trolleybus rear impact passed')
