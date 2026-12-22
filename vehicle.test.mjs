import assert from 'node:assert/strict'
import {vehicle} from './dist/vehicle.mjs'
let walls=[],terrain=()=>0
const car=vehicle((x,z)=>terrain(x,z),()=>walls,()=>true),q=car.state
const gas={ArrowUp:true},brake={ArrowDown:true}
function run(seconds,keys,rate=90){
 for(let i=0;i<Math.round(rate*seconds);i++)car.advance(1/rate,keys)
 assert.ok([q.x,q.z,q.speed,q.pitch,q.roll].every(Number.isFinite))
}
car.reset(0,0,0)
car.reset(0,0,0)
run(1,{ArrowUp:true,thumbY:.7,thumbX:.35})
assert.ok(q.velocity>1&&q.a>0)
run(.4,{ArrowDown:true,thumbY:-1,thumbX:0})
assert.ok(q.velocity<1)
console.log('Analog acceleration, steering and braking passed')
car.reset(0,0,0)
run(4,gas)
const x=q.x
assert.ok(q.velocity>12&&q.pitch>0)
run(1,brake)
assert.ok(q.velocity<6&&q.pitch<0)
run(1,brake)
assert.ok(q.velocity<0)
run(2,{Space:true})
assert.ok(q.speed<.05)
for(let rate of [30,60,120]){
 car.reset(0,0,0)
 run(4,gas,rate)
 assert.ok(Math.abs(q.x-x)<.18)
}
run(.5,{...gas,ArrowRight:true})
assert.ok(q.a>0&&q.roll<0)
let fast=q.steer
car.reset(0,0,0)
run(.5,{ArrowRight:true})
assert.ok(q.steer>fast)
walls=[{a:[20,-10],b:[20,10],l:20}]
car.reset(0,0,0)
run(4,gas)
assert.ok(q.x<18&&q.x>17&&Math.abs(q.velocity)<.15)
run(2,brake)
assert.ok(q.x<15)
walls=[]
terrain=(x,z)=>.12*x+.03*z
car.reset(0,0,0)
run(1,{})
assert.ok(q.speed<.01&&q.pitch>.1&&q.roll>.02)
run(4,gas)
assert.ok(q.x<x)
terrain=(x,z)=>z>0&&x>1?.09:0
car.reset(0,0,0)
assert.equal(new Set(q.corners.map(c=>c.y)).size,2)
assert.ok(q.corners[2].y>q.corners[0].y)
console.log('Vehicle checks passed')
terrain=()=>0
car.reset(0,0,0)
const sedan={x:18,z:0,u:1,w:0}
car.traffic([sedan])
run(4,gas)
assert.ok(sedan.struck && sedan.x>19 && sedan.x-q.x>4)
console.log("rear impact",sedan.x,q.x)
assert.ok(sedan.dents?.some(d=>d.f< -1.7&&d.depth>0))
car.traffic([])
run(3,gas)
assert.ok(q.x>20)
console.log('Traffic contact and clearance passed')

// Full-lock input at city and ring-road speeds, without the handbrake.
for(let seconds of [3,5,9,15]){
 car.reset(0,0,0)
 run(seconds,gas)
 for(let i=0;i<180;i++){
  car.advance(1/90,{...gas,ArrowRight:true})
  assert.ok(Math.abs(q.roll)<.038)
  assert.ok(q.velocity>q.speed*Math.cos(.055))
 }
}
for(const r of [.13,.23,.28,.32]){
 walls=[{a:[20,0],b:[20,0],r}]
 car.reset(0,0,0)
 run(5,gas)
 assert.ok(q.x<18&&q.x>17&&Math.abs(q.velocity)<.15)
}
const shore=vehicle(()=>0,()=>[],(x,z,a)=>x+Math.abs(Math.cos(a))*2<12)
shore.reset(0,0,0)
for(let i=0;i<100;i++)shore.advance(.05,gas)
assert.ok(shore.state.blocked&&shore.state.x<10&&shore.state.x>9.7)
for(let i=0;i<20;i++)shore.advance(.05,brake)
assert.ok(!shore.state.blocked&&shore.state.x<9)
console.log('Cornering, narrow obstacles and shoreline recovery passed')

// A steep drop must preserve forward motion without traction in midair.
for(const fps of [30,60,90]){
 const drop=vehicle(x=>x<6?10:0,()=>[],()=>true,()=>0,()=>0)
 drop.reset(0,0,0,15)
 for(let i=0;i<fps;i++)drop.advance(1/fps,gas)
 assert.ok(drop.state.airborne&&drop.state.x>13&&drop.state.y>7&&drop.state.y<10)
 const speed=drop.state.speed
 for(let i=0;i<fps*.3;i++)drop.advance(1/fps,brake)
 assert.ok(Math.abs(drop.state.speed-speed)<.1)
 for(let i=0;i<fps*3;i++)drop.advance(1/fps,{})
 assert.ok(!drop.state.airborne&&drop.state.damage>0)
 assert.ok(drop.hits.some(h=>h.kind==='landing'))
 drop.reset(0,0,0)
 assert.equal(drop.state.damage,0)
 assert.equal(drop.hits.length,0)
}
let broken=false
const rail={a:[8,-10],b:[8,10],u:0,v:1,l:20,breakAt:()=>{broken=true}}
const test=vehicle(()=>9,()=>[rail],()=>true,()=>0,()=>0)
test.reset(0,0,0,6)
for(let i=0;i<150;i++)test.advance(1/90,{})
assert.ok(!broken&&test.state.x<6&&test.state.damage>0)
test.reset(0,0,0,18)
for(let i=0;i<60;i++)test.advance(1/90,{})
assert.ok(broken&&test.state.airborne&&test.state.damage>0)
console.log('Drop, impact damage, repair and barrier checks passed')

car.reset(0,0,0,16)
const crossing={x:7,z:1.2,u:0,w:1,speed:0}
car.traffic([crossing])
run(.6,{})
assert.ok(crossing.struck&&crossing.x>7.5&&Math.abs(crossing.u)>.04)
console.log("offset impact",crossing.x,crossing.u)
assert.ok(crossing.dents?.some(d=>Math.abs(d.r)>.6&&d.depth>0))

// Zero initial rotation, free fall from rest. Check acceleration independently of FPS.
for(const fps of [30,60,90]){
 let platform=15
 const fall=vehicle(()=>platform,()=>[],()=>true,()=>0,()=>0)
 fall.reset(0,0,0)
 const start=fall.state.y
 platform=0
 fall.advance(1/90,{})
 for(let i=0;i<fps;i++)fall.advance(1/fps,{})
 const distance=start-fall.state.y
 assert.ok(Math.abs(distance-4.905)<.04)
 assert.ok(Math.abs(fall.state.attitude.z)<.001)
 console.log(fps,'fps: vertical drop after 1s',distance)
}
walls=[]
function launchSpeed(keys){
 car.reset(0,0,0)
 run(1,keys)
 return q.velocity
}
const normalStart=launchSpeed(gas)
for(const key of ['ShiftLeft','ShiftRight']){
 assert.ok(launchSpeed({[key]:true})>normalStart*1.2)
 assert.ok(launchSpeed({...gas,[key]:true})>normalStart*1.2)
 assert.ok(launchSpeed({...brake,[key]:true})<=0)
}
console.log('Shift throttle and braking checks passed')
car.reset(0,0,0,16)
run(.2,{})
assert.ok(!q.corners.some(c=>c.skid))
run(.1,{Space:true})
assert.ok(q.corners.every(c=>c.skid===(c.f<0)))
car.reset(0,0,0,16)
run(.25,brake)
assert.ok(q.corners.some(c=>c.skid))
console.log("Brake and handbrake traces passed")
