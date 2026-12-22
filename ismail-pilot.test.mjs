import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import init from './dist/jolt/core.mjs'
import {createJoltWorld} from './dist/jolt/jolt-world.js'
import {joinIsmail,ismailDeck,ismailOffset} from './dist/ismail.mjs'
import {city} from './dist/jolt/city.mjs'

const read=name=>readFileSync(new URL('./dist/'+name,import.meta.url))
const map=JSON.parse(read('ciocana.json')),bridges=JSON.parse(read('bridges.json'))
const heights=new Uint16Array(read('relief.bin').buffer)
function H(x,z){
 const u=(x-map.x0)/20,v=(z-map.z0)/20,i=Math.floor(u)+Math.floor(v)*map.cols
 const row=j=>heights[j]*(1-u%1)+heights[j+1]*(u%1)
 return .1*((1-v%1)*row(i)+(v%1)*row(i+map.cols))
}
joinIsmail(map.r,bridges)
assert.ok(!bridges[2689]&&!bridges[2693])
const streets=[]
for(const [way,[points,w,n]] of map.r.entries()){
 let startAt=0
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)
  if(l<.1)continue
  if(Math.max(a[0],b[0])>1550&&Math.min(a[0],b[0])<2450&&Math.max(a[1],b[1])>0&&Math.min(a[1],b[1])<460)
   streets.push({way,w,n,a,b,l,u:dx/l,v:dz/l,startAt,profile:bridges[way]?.[1]})
  startAt+=l
 }
}
function lift(s,f,x,z){
 if(!s.profile)return 0
 if(s.deckMesh)return ismailOffset(s,f,x,z)
 const d=s.startAt+Math.max(0,Math.min(f,s.l)),p=s.profile
 let i=1
 while(i<p.length-1&&p[i][0]<d)i++
 const [a,h]=p[i-1],[b,k]=p[i]
 return h+(k-h)*Math.min(1,(d-a)/(b-a))
}
ismailDeck(streets,H)
const decks=(x,z)=>streets.filter(s=>s.profile&&
 Math.floor((Math.min(s.a[0],s.b[0])-40)/30)<=Math.floor(x/30)&&
 Math.floor((Math.max(s.a[0],s.b[0])+40)/30)>=Math.floor(x/30)&&
 Math.floor((Math.min(s.a[1],s.b[1])-40)/30)<=Math.floor(z/30)&&
 Math.floor((Math.max(s.a[1],s.b[1])+40)/30)>=Math.floor(z/30))
const via=[2693,161,4027,162],east=[8084,9268,9267],west=[230,261,9266,386]
const route=(ids,x)=>streets.find(s=>ids.includes(s.way)&&(s.a[0]-x)*(s.b[0]-x)<=0)
const center=(s,x)=>s.a[1]+(x-s.a[0])*s.v/s.u
function height(ids,x,z){
 const s=route(ids,x)
 return H(x,z)+(s?lift(s,(x-s.a[0])*s.u+(z-s.a[1])*s.v,x,z):0)
}
let surface=H
const car=await city({H,bottom:H,surface:(x,z)=>surface(x,z),walls:()=>[],layer:()=>0,
 water:()=>0,inside:()=>true,inRoad:()=>true,decks,lift})
const q=car.state
function drive(ids,dir,lane,kmh,change=false,traffic=false){
 const viaduct=ids===via
 const [a,b]=viaduct?[1692,2118]:[2141,2302]
 const start=dir>0?a:b,end=dir>0?b:a,speed=kmh/3.6
 const track=x=>{
  x=Math.max(a,Math.min(b,x))
  const s=route(ids,x)
  const t=change?Math.tanh((x-(a+b)/2)/11):1
  const off=(viaduct?s.w/4:0)+t*lane*(viaduct?s.w/8:1.75)
  return center(s,x)+off/s.u*(viaduct?dir:1)
 }
 surface=(x,z)=>height(ids,x,z)
 car.reset(start,track(start),Math.atan2(track(start+dir*6)-track(start),dir*6),speed)
 // Meet a car and a trolleybus in the opposing lane, at repeatable
 // stations. Keep their Jolt bodies live while they pass the taxi.
 const other=viaduct?via:dir===1?west:east
 const vehicles=[{model:0},{bus:true}]
 let maxError=0,air=0,minSpeed=Infinity
 for(let i=0;i<60*((b-a)/speed+5)&&dir*(end-q.x)>1;i++){
  if(traffic){
   const nearby=[]
   for(const [j,c] of vehicles.entries()){
    const x=end-dir*(speed*i/60-j*30)
    if(x<a||x>b||Math.abs(x-q.x)>35)continue
    const s=route(other,x),u=-dir*Math.abs(s.u),w=u*s.v/s.u
    const z=center(s,x)+(viaduct?3.6:1.75)/u
    Object.assign(c,{x,z,u,w,speed,level:height(other,x,z)-H(x,z)})
    nearby.push(c)
   }
   car.traffic(nearby)
  }
  const d=dir*(5+.35*speed),target=Math.atan2(track(q.x+d)-q.z,d)
  const error=speed-q.velocity
  car.advance(1/60,{KeyW:error>0,KeyS:error<-.3,thumbY:Math.min(1,Math.abs(error)*.5),thumbX:2*Math.sin(target-q.a)})
  maxError=Math.max(maxError,Math.abs(track(q.x)-q.z))
  minSpeed=Math.min(minSpeed,q.velocity)
  if(i>20&&!q.corners.some(c=>c.grounded))air++
  if(maxError>3||q.damage)break
 }
 car.traffic([])
 const info={dir,lane,kmh,viaduct,change,traffic,x:q.x,maxError,minSpeed,air,damage:q.damage}
 assert.ok(dir*(end-q.x)<=1&&maxError<1.3&&!q.damage&&!air&&minSpeed>speed*.7,JSON.stringify(info))
}
for(const dir of [1,-1])for(const ids of [via,dir===1?east:west]){
 for(const lane of [-1,1])for(const speed of [20,40,60]){
  drive(ids,dir,lane,speed)
  drive(ids,dir,lane,speed,false,true)
 }
 drive(ids,dir,1,40,true)
}

// Probe the actual Jolt triangle shapes, including between carriageways.
const world=createJoltWorld(await init())
const meshes=new Set(streets.map(s=>s.deckMesh).filter(Boolean))
assert.equal(meshes.size,3)
for(const mesh of meshes)world.createStaticMesh(mesh)
let maxDelta=0,rays=0
const sections=process.argv.includes('--report'),trace=process.argv.includes('--route')
const report=['structura,x,z,teren_m,asfalt_nominal_m,jolt_m,abatere_cm']
function check(ids,x,z){
 const asphalt=height(ids,x,z)+.15
 const hit=world.castRay({x,y:asphalt+1,z},{x:0,y:-1,z:0},7)
 assert.ok(hit,`no deck at ${x},${z}`)
 const delta=Math.abs(hit.point.y-asphalt)
 assert.ok(delta<.05,`Jolt differs by ${delta} at ${x},${z}`)
 if(sections){
  const name=ids===via?'viaduct':ids===east?'Bic-est':'Bic-vest'
  report.push([name,...[x,z,H(x,z),asphalt,hit.point.y,delta*100].map(v=>v.toFixed(3))].join(','))
 }
 maxDelta=Math.max(maxDelta,delta)
 rays++
}
for(let x=1706;x<2116;x++){
 const s=route(via,x)
 for(const r of [-4.5,-2,0,2,4.5])check(via,x,center(s,x)+r/s.u)
}
for(let x=2146;x<2276;x++){
 const n=center(route(west,x),x),s=center(route(east,x),x),z=(n+s)/2
 assert.ok(Math.abs(height(west,x,z)-height(east,x,z))<.03)
 for(const r of [-1.8,0,1.8]){
  check(west,x,n+r)
  check(east,x,s+r)
 }
 for(const r of [-.1,0,.1])check(r<0?west:east,x,z+r)
}
if(sections)console.log(report.join('\n'))
else if(!trace)console.log({rays,maxDelta})

// Drive below the viaduct on each Albișoara carriageway after teleporting.
for(const way of [3907,6169]){
 const s=streets.find(s=>s.way===way&&s.l>50)
 surface=H
 car.reset(...s.a,Math.atan2(s.v,s.u),10)
 for(let i=0;i<Math.floor((s.l-2)*6);i++){
  car.advance(1/60,{KeyW:q.velocity<10})
  assert.ok(q.y<H(q.x,q.z)+.6&&!q.damage)
 }
 assert.ok(Math.hypot(q.x-s.a[0],q.z-s.a[1])>s.l-5)
}

// Calea Moșilor turning onto the westbound ramp.
const fork=streets.find(s=>s.way===1837&&s.b[0]===2252.2)
surface=(x,z)=>H(x,z)+ismailOffset(fork,0,x,z)
car.reset(2262.2,148.6,Math.atan2(fork.v,fork.u),6)
for(let i=0;i<360;i++){
 const tx=q.x-6,tz=tx>2252.2?center(fork,tx):center(route(west,tx),tx)
 car.advance(1/60,{KeyW:q.velocity<6,thumbX:2*Math.sin(Math.atan2(tz-q.z,-6)-q.a)})
 assert.ok(!q.damage&&!q.airborne)
}
assert.ok(q.x<2233&&Math.abs(q.z-center(route(west,q.x),q.x))<1)

// Cross the median at the worst v63 height mismatch. Stop, reverse and
// accelerate from the joints after unloading the other structure.
for(const x of [2214,2241,2250]){
 const z=center(route(west,x),x)
 surface=(x,z)=>height(west,x,z)
 car.reset(x,z,Math.PI/2)
 for(let i=0;i<90;i++)car.advance(1/60,{})
 assert.ok(q.corners.every(c=>c.grounded))
 for(let i=0;i<154;i++){
  car.advance(1/60,{KeyW:q.velocity<4})
  assert.ok(!q.airborne&&!q.damage,JSON.stringify({x,i,y:q.y,z:q.z,damage:q.damage}))
 }
 assert.ok(q.z>z+7)
}
for(const [ids,x,dir] of [[via,1781.8,1],[west,2241.2,-1],[via,2066.2,-1],[east,2191.7,1]]){
 const s=route(ids,x),z=center(s,x)
 surface=(x,z)=>height(ids,x,z)
 car.reset(x,z,Math.atan2(s.v,s.u)+(ids===via&&dir<0?Math.PI:0))
 for(let i=0;i<90;i++)car.advance(1/60,{})
 assert.ok(q.corners.every(c=>c.grounded))
 for(let i=0;i<50;i++)car.advance(1/60,{KeyS:true})
 assert.ok((q.x-x)*dir<-1&&!q.damage,JSON.stringify({x,dx:q.x-x,v:q.velocity,damage:q.damage}))
 for(let i=0;i<300;i++)car.advance(1/60,{KeyW:true})
 assert.ok((q.x-x)*dir>4&&!q.damage,JSON.stringify({x,dx:q.x-x,v:q.velocity,damage:q.damage}))
}

// Full corridor, including the at-grade link by Calea Basarabiei. Four
// consecutive runs exercise unloading/reloading over more than 2 km.
const path=['proba,timp_s,x,z,y,viteza_kmh,distanta_cumulata_m,daune']
let travelled=0
for(const [run,dir] of [1,-1,1,-1].entries()){
 const ids=dir===1?east:west
 const start=dir===1?1694:2298,end=dir===1?2298:1694
 function target(x){
  x=Math.max(1694,Math.min(x,2298))
  const s=route(via,x)
  if(s)return center(s,x)+dir*2.7/s.u
  if(dir>0&&x<2139.1)return 189.6-(x-2120.1)*.025
  const road=route(ids,x)
  return center(road,x)+1.4/road.u
 }
 surface=(x,z)=>height(x<=2120.1?via:ids,x,z)
 car.reset(start,target(start),Math.atan2(target(start+dir*6)-target(start),dir*6),11)
 for(let i=0;i<3800&&dir*(end-q.x)>1;i++){
  const x=q.x,z=q.z
  const d=dir*9,angle=Math.atan2(target(q.x+d)-q.z,d)
  car.advance(1/60,{KeyW:q.velocity<11,thumbX:2*Math.sin(angle-q.a)})
  travelled+=Math.hypot(q.x-x,q.z-z)
  if(trace&&(i%15===0||dir*(end-q.x)<=1))
   path.push([run+1,...[(i+1)/60,q.x,q.z,q.y,q.velocity*3.6,travelled,q.damage].map(v=>v.toFixed(3))].join(','))
  assert.ok(!q.damage&&q.velocity>8&&Math.abs(q.z-target(q.x))<2.5,
   JSON.stringify({dir,x:q.x,z:q.z,error:q.z-target(q.x),damage:q.damage}))
 }
 assert.ok(dir*(end-q.x)<=1)
}

// v62: all four tyres can have support even when the chassis catches.
surface=(x,z)=>height(west,x,z)
car.reset(2244.76,156.55,167.2*Math.PI/180)
for(let i=0;i<100;i++)car.advance(1/60,{})
const startX=q.x,startZ=q.z
for(let i=0;i<180;i++){
 car.advance(1/60,{KeyW:true})
 car.inspect((id,label,kind,hit)=>{
  if(kind==='deck')assert.ok(!hit,`chassis touched ${label} at ${q.x},${q.z}`)
 },()=>{})
}
const distance=Math.hypot(q.x-startX,q.z-startZ)
assert.ok(distance>10&&q.damage===0)
assert.ok(travelled>2400)
if(trace)console.log(path.join('\n'))
else if(!sections)console.log('v62, 3s:',distance.toFixed(2),'m · corridor:',travelled.toFixed(1),'m')
