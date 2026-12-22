import test from 'node:test'
import assert from 'node:assert/strict'
import {city} from './dist/jolt/city.mjs'
import {brakes,BRAKES} from './dist/jolt/brakes.mjs'
const zero=()=>0,dt=1/60
const make=(o={})=>city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,inRoad:()=>true,walls:()=>[],decks:()=>[],lift:zero,...o})
const four=v=>[v,v,v,v]
function stop(car,speed,keys={ArrowDown:true}){
 car.reset(0,0,0,speed)
 for(let i=0;i<20;i++)car.advance(dt,{})
 const q=car.state,x=q.x,v=q.speed
 const log={slips:[],locks:[0,0,0,0],switches:[0,0,0,0],frames:0,lateral:0}
 let old=four(0)
 for(let i=0;i<900&&q.speed>.35;i++){
  car.advance(dt,keys)
  if(q.speed<4.5)continue
  log.frames++
  q.corners.forEach((c,j)=>{
   if(c.abs)log.slips.push(c.lock)
   if(c.lock>.95)log.locks[j]++
   // One pulse = slip rising through the top of the dry window.
   if(old[j]<=BRAKES.slipHigh&&c.lock>BRAKES.slipHigh)log.switches[j]++
   old[j]=c.lock
  })
 }
 return {...log,distance:(q.x-x)*(v?(speed/v)**2:1),z:q.z,a:q.a}
}
test('canalul ABS eliberează complet roata care alunecă și lasă blocajul sub prag',()=>{
 const b=brakes(),input={pedal:1,handbrake:false,omega:four(40),grounded:four(true),speed:15}
 // Build 106: pedala ajunge la 62% imediat și la capăt în încă ~0,85 s; cuplul maxim e 2050 Nm.
 for(let i=0;i<70;i++)b.step(dt,{...input,slip:four(.05)})
 assert.ok(b.wheels[0].torque>1950&&!b.absActive[0])
 b.step(dt,{...input,slip:[1,.05,.05,.05],omega:[0,40,40,40]})
 assert.equal(b.wheels[0].torque,0)
 assert.deepEqual(b.absActive,[true,false,false,false])
 assert.ok(b.wheels[1].torque>1950)
 b.step(dt,{...input,slip:four(1),speed:3})
 assert.ok(b.wheels.every(w=>w.torque>900)&&!b.absActive.some(Boolean))
 assert.ok(b.brakeTemp[0]>20)
})
test('frânare plină: alunecare în jurul ferestrei, puls 10–17 Hz, traiectorie dreaptă',async()=>{
 const car=await make()
 for(const mode of ['arcade','balanced','sim']){
  car.setMode(mode)
  const r=stop(car,100/3.6),mean=r.slips.reduce((a,b)=>a+b,0)/r.slips.length
  assert.ok(r.distance>34&&r.distance<44,mode+' '+r.distance)
  assert.ok(mean>.06&&mean<.19,mode+' '+mean)
  assert.ok(r.locks.every(n=>n===0),mode+' '+r.locks)
  for(const n of r.switches){const hz=n/r.frames*60;assert.ok(hz>9&&hz<17,mode+' '+hz)}
  assert.ok(Math.abs(r.z)<.1&&Math.abs(r.a)<.01,mode)
 }
})
test('ud, pietriș, iarbă și gheață lungesc oprirea; ABS intră mai repede când alunecă',async()=>{
 let surface='asphalt'
 const car=await make({material:()=>surface}),q=car.state
 // Prima clipă în care ABS lucrează, la pedală plină.
 const first=()=>{car.reset(0,0,0,20);for(let i=0;i<20;i++)car.advance(dt,{});for(let i=0;i<90;i++){car.advance(dt,{ArrowDown:true});if(q.corners.some(c=>c.abs))return i*dt}return 9}
 const take=(kind,wet=0)=>{surface=kind;car.setWetness(wet);const r={...stop(car,20),first:first()};car.setWetness(0);return r}
 const dry=take('asphalt'),wet=take('asphalt',1),gravel=take('gravel'),grass=take('grass'),ice=take('ice')
 console.log('72 km/h, m:',{dry:dry.distance,wet:wet.distance,gravel:gravel.distance,grass:grass.distance,ice:ice.distance})
 assert.ok(wet.distance>dry.distance*1.3&&gravel.distance>dry.distance*1.25&&grass.distance>dry.distance*1.5&&ice.distance>dry.distance*3)
 assert.ok(ice.distance>grass.distance&&grass.distance>wet.distance)
 for(const r of [wet,gravel,grass,ice])assert.ok(r.first<dry.first,[r.first,dry.first].join())
})
test('aderență diferită stânga–dreapta trage mașina, fără să o răsucească',async()=>{
 const car=await make({material:(x,z)=>z>0?'grass':'asphalt'})
 car.setMode('sim')
 const r=stop(car,22)
 assert.ok(Math.abs(r.a)>.005&&Math.abs(r.a)<.6,r.a)
})
test('frâna de mână blochează numai roțile din spate și oprește mai slab decât pedala',async()=>{
 const car=await make(),q=car.state
 car.reset(0,0,0,17)
 for(let i=0;i<20;i++)car.advance(dt,{})
 const spin=q.corners.map(c=>c.spin)
 for(let i=0;i<30;i++)car.advance(dt,{Space:true})
 for(const [i,c] of q.corners.entries()){
  if(c.f<0)assert.ok(c.lock>.95&&c.skid&&Math.abs(c.spin-spin[i])<2.5)
  else assert.ok(c.lock<.1&&!c.skid&&Math.abs(c.spin-spin[i])>18)
 }
 assert.ok(q.speed<15.5&&q.speed>10,q.speed)
 const hand=stop(car,17,{Space:true}).distance,foot=stop(car,17).distance
 assert.ok(hand>foot*1.5,[hand,foot].join())
})
test('frâna de mână cu volan rotește mașina progresiv în toate profilurile',async()=>{
 const car=await make(),q=car.state
 for(const mode of ['arcade','balanced','sim']){
  car.setMode(mode);car.reset(0,0,0,17)
  const at=[]
  for(let i=0;i<96;i++){car.advance(dt,{ArrowRight:true,Space:true});if(i%24===23)at.push(q.a)}
  assert.ok(at.every((v,i)=>v>(at[i-1]??0)),mode)
  assert.ok(at[3]>.7&&at[3]<2.2,mode+' '+at)
  assert.ok(!q.overturned)
 }
})
