// Faza 3: panouri în balamale, roți avariate progresiv, roată desprinsă, curățare completă.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from './dist/three.module.min.js'
import {city} from './dist/jolt/city.mjs'
import {HINGED} from './dist/jolt/damage.mjs'
import {createFx,FX_TYPES} from './dist/fx.mjs'
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})}
const zero=()=>0,dt=1/60
let walls=[]
const make=()=>city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,inRoad:()=>true,walls:()=>walls,decks:()=>[],lift:zero})
const wall={a:[12,-6],b:[12,6],u:0,v:1,l:12},pole=z=>({a:[12,z],b:[12,z],r:.13,u:0,v:0,l:.01})
const run=(car,n,keys={},each)=>{for(let i=0;i<n;i++){car.advance(dt,keys);each?.(car.state,i)}}
// Hit it, then stop just behind the obstacle.
function crash(car,obstacle,km){walls=[obstacle];car.reset(0,0,0,km/3.6);run(car,Math.ceil(2700/km)+40)}
// Every body known to the physics, the renderer's view of it and the WASM heap.
const count=car=>{const seen={};car.inspect((mesh,label)=>{seen[label]=(seen[label]||0)+1},()=>{});return seen}
test('50 km/h în zid: capota și bara atârnă în balamale, bara atinge asfaltul și scoate scântei, apoi se rupe',async()=>{
 const car=await make()
 crash(car,wall,50)
 assert.deepEqual([...car.links.keys()].sort(),['frontBumper','hood'])
 assert.ok(!car.pieces.has('frontBumper')&&!car.pieces.has('hood'))
 const body=car.links.get('frontBumper').body,angles=[]
 run(car,120,{KeyS:true});walls=[]
 let sparks=0,held=0,broke=-1
 run(car,1500,{KeyW:true},(q,i)=>{
  sparks+=q.scrapes.length
  const p=car.links.get('frontBumper')
  if(p){held++;angles.push(p.angle)}else if(broke<0){broke=i;assert.equal(car.pieces.get('frontBumper').body,body,'același corp după rupere')}
 })
 assert.ok(sparks>60,'scântei '+sparks);assert.ok(held>200,'atârnă '+held)
 assert.ok(Math.max(...angles)-Math.min(...angles)>.02,'se leagănă');assert.ok(broke>200,'se rupe la '+broke)
 assert.ok(Math.hypot(body.GetPosition().GetX()-car.state.x,body.GetPosition().GetZ()-car.state.z)>5,'rămâne în urmă')
})
test('piesa atârnată rămâne prinsă la balama și nu mișcă mașina intactă',async()=>{
 const car=await make();crash(car,wall,50);run(car,60)
 const {body,spec}=car.links.get('hood'),q=car.state,c=spec.center,pin=spec.pin
 const b=body.GetPosition(),r=body.GetRotation(),quat=new T.Quaternion(r.GetX(),r.GetY(),r.GetZ(),r.GetW())
 const got=new T.Vector3(pin[0]-c[0],pin[1]-c[1],pin[2]-c[2]).applyQuaternion(quat).add(new T.Vector3(b.GetX(),b.GetY(),b.GetZ()))
 const f=-pin[2],want=new T.Vector3(q.x+f*Math.cos(q.a),q.y+pin[1]+f*q.pitch,q.z+f*Math.sin(q.a))
 assert.ok(got.distanceTo(want)<.06,got.toArray()+' / '+want.toArray())
 assert.ok(q.speed<1.5)
})
test('ușile lovite din lateral se deschid pe partea lovită',async()=>{
 const car=await make();walls=[];car.reset(0,0,0,0)
 for(let i=0;i<4;i++){
  const c={x:.2,z:8,level:0,u:0,w:-1,speed:18,model:0}
  let done=false
  for(let k=0;k<90;k++){if(!done)c.z-=.3;car.traffic(done?[]:[c]);const n=car.hits.length;car.advance(dt,{});if(car.hits.length>n)done=true}
  if(car.links.has('frontDoorR')||car.pieces.has('frontDoorR'))break
 }
 const loose=[...car.links.keys(),...car.pieces.keys()]
 assert.ok(loose.includes('frontDoorR')||loose.includes('rearDoorR'),loose.join())
 assert.ok(!loose.includes('frontDoorL')&&!loose.includes('rearDoorL'))
 // La 100 km/h ușile se smulg și cad pe partea lovită, nu în fața mașinii.
 car.reset(0,0,0,0);let done=false;const c={x:.2,z:8,level:0,u:0,w:-1,speed:28,model:0}
 for(let k=0;k<150;k++){if(!done)c.z-=.46;car.traffic(done?[]:[c]);car.advance(dt,{});if(car.hits.length)done=true}
 for(const name of ['frontDoorR','rearDoorR']){
  const {body}=car.pieces.get(name),q=car.state,dx=body.GetPosition().GetX()-q.x,dz=body.GetPosition().GetZ()-q.z
  assert.ok(dz*Math.cos(q.a)-dx*Math.sin(q.a)>1,name+' '+dx+' '+dz)
 }
})
test('roata: îndoită la 50, blocată la 88, smulsă la 100 km/h; doar pe colțul lovit',async()=>{
 const car=await make(),seen=[]
 for(const km of [50,88,100]){
  crash(car,pole(.65),km);const c=car.state.corners[2]
  seen.push([c.bend,c.jam,c.lost]);car.state.corners.forEach((o,i)=>{if(i!==2)assert.ok(!o.bend&&!o.lost)})
 }
 assert.ok(seen[0][0]>.2&&seen[0][1]===0&&!seen[0][2],seen[0])
 assert.ok(seen[1][1]>.9&&!seen[1][2],seen[1]);assert.ok(seen[2][2],seen[2])
})
test('loviturile repetate la 50 km/h strică roata treptat până la blocare',async()=>{
 const car=await make(),steps=[]
 crash(car,wall,50)
 const c=car.state.corners[2]
 for(let i=0;i<5&&c.jam<.95&&!c.lost;i++){
  steps.push(c.bend);const n=car.hits.length
  run(car,300,{KeyS:true})
  for(let k=0;k<600&&car.hits.length===n;k++)car.advance(dt,{KeyW:true})
 }
 steps.push(c.bend)
 for(let i=1;i<steps.length;i++)assert.ok(steps[i]>=steps[i-1])
 assert.ok(steps.length>2&&c.jam>.9,steps+' '+c.jam)
})
test('roata blocată nu se mai învârte și trage; mașina rămâne stabilă',async()=>{
 const car=await make();walls=[];car.reset(0,0,0,14);const c=car.state.corners[2];c.bend=1
 run(car,30);const spin=c.spin;run(car,60)
 assert.ok(Math.abs(c.spin-spin)<.3,c.spin-spin);assert.ok(c.lock>.8)
 assert.ok(car.state.a>.02,'trage spre roata blocată')
 run(car,240,{},q=>assert.ok(Math.abs(q.roll)<.2&&Number.isFinite(q.x)))
})
test('roată smulsă: corp separat, colțul coboară pe sol, butucul scoate scântei',async()=>{
 const car=await make();walls=[]
 for(const i of [0,1,2,3]){
  car.reset(0,0,0,0);run(car,60);const c=car.state.corners[i],high=car.state.y+c.f*car.state.pitch+c.r*car.state.roll
  car.reset(0,0,0,12);c.breaking=true;let sparks=0
  run(car,240,{},q=>sparks+=q.scrapes.length)
  assert.ok(c.lost&&car.wheels.size===1)
  const q=car.state,low=q.y+c.f*q.pitch+c.r*q.roll
  assert.ok(high-low>.045,'colț '+i+': '+(high-low));assert.ok(sparks>40,'scântei '+sparks)
  const p=car.wheels.get(c.i).body.GetPosition()
  assert.ok(p.GetY()>.2&&p.GetY()<1.2&&Math.hypot(p.GetX()-q.x,p.GetZ()-q.z)>1)
  let shake=0,y=q.y;run(car,120,{},s=>{shake=Math.max(shake,Math.abs(s.y-y));y=s.y});assert.ok(shake<.01,'tremur '+shake)
 }
})
test('reset și reparare: nicio piesă, roata revine, fizica e ca nouă',async()=>{
 const car=await make();walls=[]
 const lap=()=>{car.reset(0,0,0,20);run(car,60,{KeyW:true});run(car,50,{ArrowDown:true});return [car.state.x,car.state.z,car.state.speed]}
 const fresh=lap(),bodies=count(car)
 for(const repair of ['reset','clearParts']){
  crash(car,wall,50);crash(car,pole(.65),110);assert.ok(car.wheels.size===1&&car.links.size)
  repair==='reset'?car.reset(0,0,0,0):car.clearParts()
  assert.equal(car.links.size+car.wheels.size+car.pieces.size,0)
  assert.ok(car.state.corners.every(c=>!c.bend&&!c.lost)&&!car.state.scrapes.length)
  walls=[];const again=lap()
  fresh.forEach((v,i)=>assert.ok(Math.abs(v-again[i])<.02,repair+' '+fresh+' / '+again))
  assert.deepEqual(count(car),bodies)
 }
})
test('120 de avarii și reparări nu cresc memoria WASM',async()=>{
 const car=await make(),{memory}=car
 const cycle=()=>{crash(car,wall,50);car.clearParts();crash(car,pole(-.65),105);car.reset(0,0,0,0)}
 for(let i=0;i<10;i++)cycle()
 const before=memory();for(let i=0;i<50;i++)cycle()
 const after=memory()
 assert.equal(after.bodies,before.bodies);assert.ok(after.used-before.used<20000,JSON.stringify([before,after]))
})
test('scântei: tablă puține și roșiatice, plastic aproape deloc, butuc jet dens și lung',()=>{
 const fx=createFx(T,new T.Scene(),'high'),cam=new T.PerspectiveCamera()
 const state={x:0,y:0,z:0,a:0,speed:14,velocity:14,vx:14,vz:0,corners:[],scrapes:[{x:0,y:0,z:0,vx:14,vz:0,power:1}]}
 const run=part=>{fx.clear();state.scrapes[0].part=part;let most=0;for(let i=0;i<120;i++){fx.drive(dt,state,{ground:zero,soil:()=>false});most=Math.max(most,fx.update(dt,cam))}return most}
 const plastic=run('plastic'),metal=run('metal');assert.ok(fx.paint[0]>fx.paint[2]*3,'roșiatic')
 const hub=run('hub');assert.ok(fx.paint[1]>.6,'galben-alb')
 assert.ok(metal>0&&metal<10,metal);assert.ok(plastic<12,plastic);assert.ok(hub>60&&hub>10*metal,hub)
 assert.ok(FX_TYPES.hub.life>3*FX_TYPES.ember.life)
 state.scrapes.length=0;for(let i=0;i<90;i++)fx.update(dt,cam);assert.equal(fx.mesh.count,0)
})
test('fiecare panou în balama există în modelul Prius, iar centrul e în caroseria lui',()=>{
 const data=readFileSync('dist/prius/chef.bin'),boxes={};let at=data.byteOffset
 for(const [panel,,n,m] of JSON.parse(readFileSync('dist/prius/chef.json'))){
  const v=new Float32Array(data.buffer,at,9*n);at+=36*n+4*m
  const b=boxes[panel]??=new T.Box3();for(let i=0;i<n;i++)b.expandByPoint(new T.Vector3(v[9*i],v[9*i+1],v[9*i+2]))
 }
 for(const [name,s] of Object.entries(HINGED)){assert.ok(boxes[name],name);assert.ok(boxes[name].containsPoint(new T.Vector3(...s.center)),name)}
})
