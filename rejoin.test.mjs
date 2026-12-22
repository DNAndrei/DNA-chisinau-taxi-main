import assert from 'node:assert/strict'
import {tryRejoin,rejoinPose} from './dist/rejoin.mjs'
import {city} from './dist/jolt/city.mjs'
const lane=(_,f)=>({x:f,z:0,u:1,w:0,level:0})
const taxi=lane(null,0)
const vehicle=()=>({...lane(null,32),z:.32,u:Math.cos(.1),w:Math.sin(.1),f:30,edge:[null,null,{l:100}],speed:0,struck:true,dents:[{depth:.12}]})
function wait(c,others=[],player=taxi){
 for(let i=0;i<61;i++)if(tryRejoin(c,1/60,lane,[c,...others],player))return true
 return false
}
const c=vehicle()
for(let i=0;i<50;i++)assert.ok(!tryRejoin(c,1/60,lane,[c],taxi))
assert.ok(!wait(c,[lane(null,37)]))
assert.ok(!wait(c,[],lane(null,28)))
assert.ok(!wait(c,[{...lane(null,42),bus:true}]))
assert.ok(wait(c,[{...lane(null,35),level:6}]))
assert.equal(c.f,32)
assert.equal(c.dents[0].depth,.12)
const start=rejoinPose(c,lane(null,c.f))
for(const k of ['x','z','u','w','level'])assert.ok(Math.abs(c[k]-start[k])<1e-9)
let prev=start
for(let i=1;i<=80;i++){
 c.f=32+i*.05
 const p=rejoinPose(c,lane(null,c.f))
 assert.ok(p.z<=prev.z&&prev.z-p.z<.007)
 prev=p
}
assert.equal(prev.z,0)
assert.equal(prev.w,0)
for(const change of [{parked:true},{bus:true},{lab:true},{speed:2},{yaw:.5},{z:.8},{u:-1},{level:5},{f:97,x:97},{dents:[{depth:.3}]},{dents:[{depth:.15},{depth:.15}]},{brokenLights:1}]){
 assert.ok(!wait(Object.assign(vehicle(),change)))
}
const light=vehicle()
light.edge[4]={back:65}
assert.ok(!wait(light))

// Low-speed rear impact, followed by a clear lane and the taxi moving away.
const zero=()=>0
const car=await city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,inRoad:()=>true,walls:()=>[],decks:()=>[],lift:zero})
const target={...vehicle(),...lane(null,30),model:0,struck:false,dents:[]}
car.reset(24,0,0,4)
for(let i=0;i<60&&!target.struck;i++){car.traffic([target]);car.advance(1/60,{})}
assert.ok(target.struck)
car.reset(0,0,0)
for(let i=0;i<240;i++){car.traffic([target]);car.advance(1/60,{})}
assert.ok(target.dents.length)
assert.ok(wait(target))
assert.ok(Math.abs(target.f-target.x)<.01)
assert.equal(target.motion,null)
assert.ok(target.dents.length)
