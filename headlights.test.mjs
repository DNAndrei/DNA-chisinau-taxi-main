import assert from 'node:assert/strict'
import {city} from './dist/jolt/city.mjs'
let walls=[]
const zero=()=>0
const car=await city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,inRoad:()=>true,walls:()=>walls,decks:()=>[],lift:zero})
import {setup} from './dist/impact-lab.mjs'
import {taxiLampDamage} from './dist/lamps.mjs'
for(const side of [-1,1]){
 const bit=side<0?1:2,name=side<0?'headlightL':'headlightR'
 const lamp=taxiLampDamage()
 for(const mounts of [2,1,1,0]){
  lamp.impact({kind:'body',f:1,r:0,side:side*.65,width:.26,energy:.20},1)
  assert.equal(lamp.mounts(bit),mounts)
  assert.equal(lamp.mounts(3^bit),3)
 }
 lamp.reset()
 assert.equal(lamp.mounts(bit),3)
 for(const km of [20,40,60,100,140]){
  const [player,...others]=setup('lamp',side,km)
  const angles=[]
  const p=[player.x+12,player.z+side*.65]
  walls=[{a:p,b:p,r:.13,l:.01,u:0,v:0}]
  car.traffic([])
  car.reset(player.x,player.z,0,player.speed)
  assert.equal(car.pieces.size,0)
  assert.equal(car.lamps.disabled,0)
  for(let i=0;i<Math.ceil(2400/km)+75;i++){
   car.traffic(others)
   car.advance(1/60,{})
   const lampPart=car.pieces.get(name)
   if(km===40&&lampPart?.mounts===1)angles.push(lampPart.tilt)
  }
  assert.ok(car.hits.some(h=>h.kind==='body'&&h.side*side>.6))
  const part=car.pieces.get(name)
  assert.equal(car.lamps.mounts(3^bit),3)
  if(km===20){
   assert.equal(part.mounts,2)
   assert.equal(part.body,null)
  }
  else if(km===40){
   assert.ok(angles.length>30)
   assert.ok(angles.every(a=>a>=.10&&a<=.48))
   assert.ok(Math.max(...angles)-Math.min(...angles)>.12)
   assert.equal(part.mounts,1)
   assert.equal(part.body,null)
  }else{
   assert.equal(part.mounts,0)
   assert.ok(part.body.GetPosition().GetY()<.6)
   assert.notEqual(part.body,car.pieces.get('frontBumper')?.body)
  }
 }
}
car.clearParts()
assert.equal(car.pieces.size,0)

import {readFileSync} from 'node:fs'
import {Group,Vector3} from './dist/three.module.min.js'
import {poseHeadlight,splitPriusBumper} from './dist/lamps.mjs'
const data=readFileSync('dist/prius/chef.bin')
let offset=data.byteOffset,found=false
for(const [panel,finish,n,m] of JSON.parse(readFileSync('dist/prius/chef.json'))){
 const vertex=new Float32Array(data.buffer,offset,9*n)
 offset+=36*n
 const index=new Uint32Array(data.buffer,offset,m)
 offset+=4*m
 if(panel!=='frontBumper'||finish!=='solid')continue
 found=true
 const parts=splitPriusBumper(vertex.filter((_,i)=>i%9<3),index)
 assert.deepEqual(parts.map(a=>a.length/3),[3406,1085,1082])
 assert.equal(parts.flat().length,index.length)
 for(const bit of [1,2]){
  const side=bit===1?-1:1,group=new Group(),pin=new Vector3(side*.47,.8,-2.08)
  const outer=[...new Set(parts[bit])].filter(i=>vertex[i*9]*side>.73)
  assert.ok(outer.length>0)
  for(const tilt of [.10,.26,.48,.10]){
   poseHeadlight(group,{side,mounts:1,tilt})
   group.updateMatrix()
   const points=outer.map(i=>new Vector3().fromArray(vertex,9*i).applyMatrix4(group.matrix))
   assert.ok(points.some(v=>v.z< -2.10))
   const advance=points.reduce((d,v,j)=>d+vertex[outer[j]*9+2]-v.z,0)/points.length
   assert.ok(advance>.15,"outer housing must swing forward by at least 15 cm on average")
   assert.ok(pin.clone().applyMatrix4(group.matrix).distanceTo(pin)<1e-6)
  }
  assert.ok(parts[bit].length>3000)
  assert.ok(parts[bit].every(i=>vertex[9*i]*(bit===1?-1:1)>.46))
 }
}
assert.ok(found)
