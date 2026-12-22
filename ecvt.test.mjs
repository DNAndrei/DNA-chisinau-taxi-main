import test from 'node:test'
import assert from 'node:assert/strict'
import {drivetrain,engineTorque,HSD} from './dist/drivetrain-ecvt.mjs'
import {city} from './dist/jolt/city.mjs'
const dt=1/60
function run(d,seconds,input){for(let i=0;i<Math.round(seconds/dt);i++)d.step(dt,input);return d.state}
const zero=()=>0
const make=(o={})=>city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,inRoad:()=>true,walls:()=>[],decks:()=>[],lift:zero,...o})

test('datele ZVW30: 142 Nm la 4000 rpm și circa 73 kW la 5200',()=>{
 assert.equal(engineTorque(4000),142)
 const kw=engineTorque(5200)*5200*Math.PI/30/1000
 assert.ok(Math.abs(kw-73)<1,kw)
})
test('plecare lentă și marșarier numai electric',()=>{
 const d=drivetrain()
 let s=run(d,3,{speed:3,throttle:.25})
 assert.ok(!s.iceOn&&s.rpm===0&&s.mg2Torque>0&&s.wheelTorque>0)
 s=run(d,3,{speed:-3,throttle:-1})
 assert.ok(!s.iceOn&&s.wheelTorque<0&&s.ev)
})
test('platoul de turație depinde de sarcină și pantă, nu de viteză',()=>{
 const d=drivetrain(),at=[]
 for(const speed of [18,22,26,30])at.push(run(d,4,{speed,throttle:.9}).rpm)
 assert.ok(Math.max(...at)-Math.min(...at)<15,at.join())
 const light=run(drivetrain(),5,{speed:20,throttle:.4}).rpm
 const hill=run(drivetrain(),5,{speed:20,throttle:.4,grade:.1}).rpm
 assert.ok(light>1800&&light<at[0]-800&&hill>light+250,[light,hill,at[0]].join())
 assert.ok(run(drivetrain(),5,{speed:25,throttle:1,grade:.1}).rpm<=HSD.powerRpm+1)
})
test('MG1 nu depășește turația maximă la viteză mică',()=>{
 const d=drivetrain()
 for(const speed of [2,5,9,14])assert.ok(run(d,2,{speed,throttle:1}).mg1Rpm<HSD.mg1MaxRpm*1.03)
})
test('la ridicarea piciorului injecția se taie imediat și motorul se oprește',()=>{
 const d=drivetrain();run(d,4,{speed:22,throttle:.9})
 const before=d.state.rpm,s=d.step(dt,{speed:22})
 assert.ok(!s.iceOn&&s.load===0&&s.rpm<before&&s.regen>0&&s.wheelTorque<0)
 assert.ok(run(d,.3,{speed:22}).rpm<before*.3)
 assert.equal(run(d,1,{speed:22}).rpm,0)
})
test('regenerare progresivă, stinsă la oprire și limitată de baterie',()=>{
 const at=(speed,brakeTorque)=>drivetrain().step(dt,{speed,brakeTorque}).regen
 assert.ok(at(12,400)>at(12,0)&&at(12,0)>0)
 assert.equal(at(1,2000),0)
 assert.ok(at(1.8,2000)<at(3,2000))
 assert.ok(at(30,5000)*30/.307*HSD.efficiency<=HSD.chargePower+1)
 const d=drivetrain();d.state.soc=.8
 assert.equal(d.step(dt,{speed:20,brakeTorque:1000}).regen,0)
})
test('modul B frânează mai tare și învârte motorul fără injecție',()=>{
 const a=drivetrain(),b=drivetrain();b.setMode('B')
 const s=run(a,1,{speed:20}),t=run(b,1,{speed:20})
 assert.ok(t.wheelTorque<s.wheelTorque*1.5&&t.rpm>1500&&!t.iceOn&&t.load===0)
})
test('mașina: 0–100 în fereastra unui Prius, platou constant, putere sub 100 kW',async()=>{
 const car=await make(),q=car.state
 car.reset(0,0,0)
 let n=0,peak=0,at=[]
 while(q.speed<100/3.6&&n<900){car.advance(dt,{ArrowUp:true});n++;peak=Math.max(peak,q.drivetrain.power);if(q.speed>23)at.push(q.drivetrain.rpm)}
 assert.ok(n/60>8.5&&n/60<11,n/60)
 assert.ok(peak<100e3,peak)
 assert.ok(at.length>30&&Math.max(...at)-Math.min(...at)<25)
 // Lift-off on the road: engine off, slower than a free roll.
 const v=q.speed
 for(let i=0;i<120;i++)car.advance(dt,{})
 assert.equal(q.drivetrain.rpm,0)
 const coast=v-q.speed
 car.setGear('B');car.reset(0,0,0,v)
 for(let i=0;i<120;i++)car.advance(dt,{})
 assert.ok(coast>.7&&coast<2.5&&v-q.speed>coast*1.4,[coast,v-q.speed].join())
})
