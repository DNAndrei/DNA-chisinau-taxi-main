import assert from 'node:assert/strict'
import * as T from './dist/three.module.min.js'
import {city} from './dist/jolt/city.mjs'
import {coastWreck,needsBody,retireWreck} from './dist/traffic-damage.mjs'

const zero=()=>0
const car=await city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,inRoad:()=>true,walls:()=>[],decks:()=>[],lift:zero})
car.reset(0,0,0)
const c={model:0,x:34,z:0,u:1,w:0,level:0,speed:10,motion:{x:10,z:0},yaw:.1,struck:true,dents:[{f:-2,r:0,depth:.53}],brokenLights:12}
const dents=structuredClone(c.dents)
assert.ok(!needsBody({...c,bus:true},36,0))
assert.ok(!needsBody({...c,struck:false},36,0))
assert.ok(!needsBody(c,20,3))
assert.ok(needsBody(c,36,0))
for(let i=0;i<300;i++){
 const active=needsBody(c,Math.hypot(c.x,c.z),0)
 if(!active)coastWreck(c,1/60)
 car.traffic(active?[c]:[])
 car.advance(1/60,{})
}
assert.ok(c.x>39&&c.x<43)
assert.equal(c.speed,0)
assert.equal(c.yaw,0)
const stopped=c.x
car.reset(20,0,0)
for(let i=0;i<60;i++){
 car.traffic([c])
 car.advance(1/60,{})
}
assert.ok(Math.abs(c.x-stopped)<.01)
assert.deepEqual(c.dents,dents)
assert.equal(c.brokenLights,12)

// The fallback is independent of the split into traffic simulation ticks.
function coast(n){
 const t={x:0,z:0,u:1,w:0,motion:{x:10,z:2},yaw:.3}
 for(let i=0;i<n;i++)coastWreck(t,1/n)
 return t
}
const a=coast(30),b=coast(120)
for(const k of ['x','z','u','w','speed','yaw'])assert.ok(Math.abs(a[k]-b[k])<1e-6)
const camera=new T.PerspectiveCamera(60,390/750,.08,800)
const view=new T.Frustum()
const visible=c=>view.intersectsSphere(new T.Sphere(new T.Vector3(c.x,0,c.z),3))
for(const direction of [-1,1]){
 camera.lookAt(0,0,direction)
 camera.updateMatrixWorld()
 view.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
 for(const d of [86,198,250]){
  assert.equal(retireWreck({x:0,z:d*direction},d,visible),false)
  assert.equal(retireWreck({x:0,z:-d*direction},d,visible),true)
 }
 assert.equal(retireWreck({x:0,z:-85*direction},85,visible),false)
}
