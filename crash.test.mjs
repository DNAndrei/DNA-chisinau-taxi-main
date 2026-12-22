import assert from 'node:assert/strict'
import {city} from './dist/jolt/city.mjs'
let walls=[]
const zero=()=>0
const car=await city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,inRoad:()=>true,walls:()=>walls,decks:()=>[],lift:zero})
import {deformation,deformPanel,restorePanel} from './dist/crumple.mjs'
import {taxiFailures,taxiLampDamage} from './dist/lamps.mjs'
import * as T from './dist/three.module.min.js'
function impact(z,speed=14){
 walls=[z==null?{a:[12,-5],b:[12,5],u:0,v:1,l:10}:{a:[12,z],b:[12,z],l:.01,u:0,v:0,r:.13}]
 car.reset(0,0,0,speed)
 for(let i=0;i<Math.ceil(800/speed)+24;i++)car.advance(1/60,{})
 assert.equal(car.hits.length,1)
 return car.hits[0]
}
for(const z of [-.65,0,.65]){
 const h=impact(z)
 assert.ok(Math.abs(h.side-z)<.02 && Math.abs(h.width-.26)<.02)
 const dent=deformation(h)
 assert.ok(dent(z,.75,-2.1)[2]>.1)
 assert.equal(dent(z? -z:.78,.75,-2.1),undefined)
 assert.equal(taxiFailures([],h,0),z<0?1:z>0?2:0)
 const lamps=taxiLampDamage()
 lamps.impact(h,1)
 assert.equal(lamps.disabled,15)
 assert.equal(lamps.broken(1),z<0)
 assert.equal(lamps.broken(2),z>0)
 assert.equal(lamps.broken(12),false)
}
const wall=impact(null)
assert.ok(wall.width>1.7)
for(const x of [-.7,0,.7])assert.ok(deformation(wall)(x,.75,-2.1)[2]>.1)
assert.ok(deformation(impact(0,9))(0,.75,-2.1)[2]<deformation(impact(0,17))(0,.75,-2.1)[2])
const original=new T.BoxGeometry(.1,.6,1).translate(.82,.68,-.49)
const o=new T.Mesh(original)
const item={o,panel:'frontDoorR',rest:o.position.clone(),rotation:o.quaternion.clone()}
const side=deformation({f:0,r:1,energy:.88,side:.89,along:.49,height:.68,length:.24})
deformPanel(item,side)
const first=o.geometry.attributes.position.array.slice()
assert.ok(Math.min(...first.filter((_,i)=>i%3===0))<.7)
deformPanel(item,deformation({f:-1,r:0,energy:.7,side:.42,along:-2.1,width:.3}))
assert.deepEqual(o.geometry.attributes.position.array,first)
deformPanel(item,side)
assert.notDeepEqual(o.geometry.attributes.position.array,first)
restorePanel(item)
assert.equal(o.geometry,original)
impact(0,20)
assert.equal(car.pieces.size,2)
assert.ok(car.pieces.get('hood').body)
for(let i=0;i<180;i++)car.advance(1/60,{KeyS:true})
for(const p of car.pieces.values()){
 assert.ok(p.body)
 assert.ok(p.body.GetPosition().GetY()<.7)
}
impact(.65,20)
assert.ok(car.state.corners[2].bend>.4)
assert.equal(car.state.corners[0].bend,0)
assert.ok(car.state.corners[2].steer>0)
car.reset(0,0,Math.PI,-20)
assert.equal(car.pieces.size,0)
assert.ok(car.state.corners.every(c=>c.bend===0))
for(let i=0;i<80;i++)car.advance(1/60,{})
assert.deepEqual([...car.pieces.keys()].sort(),['rearBumper','taillightL'])
assert.ok(car.pieces.get('taillightL').body)
assert.notEqual(car.pieces.get('taillightL').body,car.pieces.get('rearBumper').body)
car.clearParts()
assert.equal(car.pieces.size,0)
