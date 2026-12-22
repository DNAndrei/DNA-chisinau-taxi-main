import {city} from './dist/jolt/city.mjs'
import * as T from './dist/three.module.min.js'
import {deformation,deformPanel,restorePanel} from './dist/crumple.mjs'
import fs from 'node:fs'
const zero=()=>0
const car=await city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,inRoad:()=>true,walls:()=>[],decks:()=>[],lift:zero})
let b=fs.readFileSync('dist/prius/chef.bin'),off=b.byteOffset
let doors=[]
for(const [panel,finish,n,m] of JSON.parse(fs.readFileSync('dist/prius/chef.json'))){
 const p=new Float32Array(b.buffer,off,n*9); off+=36*n
 const t=new Uint32Array(b.buffer,off,m);off+=4*m
 if(!panel.includes('Door')||finish!=='solid')continue
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p.filter((_,i)=>i%9<3),3));g.setIndex(new T.BufferAttribute(t,1))
 const o=new T.Mesh(g)
 doors.push({o,panel,rest:o.position.clone(),rotation:o.quaternion.clone()})
}
import assert from 'node:assert/strict'
// Project the live Jolt triangles onto the lateral axis. Only faces
// crossing the middle of the cabin contribute to the door measurement.
function widths(){
 const half=[0,0],ends=[0,0]
 car.inspect((id,label,kind,hit,dynamic,read)=>{
  if(label!=='Taxi')return
  const v=read(),{x,z,a}=car.state,c=Math.cos(a),s=Math.sin(a)
  for(let i=0;i<v.length;i+=9){
   let lo=Infinity,hi=-Infinity
   const lateral=[]
   for(let j=i;j<i+9;j+=3){
    const dx=v[j]-x,dz=v[j+2]-z,d=dx*c+dz*s
    lo=Math.min(lo,d);hi=Math.max(hi,d)
    lateral.push(dz*c-dx*s)
   }
   for(const r of lateral){
    const side=Number(r>0)
    if(lo<0&&hi>0)half[side]=Math.max(half[side],Math.abs(r))
    if(lo>1||hi< -1)ends[side]=Math.max(ends[side],Math.abs(r))
   }
  }
 },()=>{})
 return {half,ends}
}
const speeds=[20,40,60,100,140]
for(const side of [-1,1]){
 let previous=0
 for(const km of speeds){
  car.traffic([])
  car.reset(0,0,0,0)
  assert.ok(widths().half.every(d=>Math.abs(d-.89)<.002))
  const c={x:0,z:side*10,level:0,u:0,w:-side,speed:km/3.6,model:0}
  for(let i=0;i<130&&!car.hits.length;i++){
   c.z+=c.w*c.speed/60
   car.traffic([c])
   car.advance(1/60,{})
  }
  const dent=deformation(car.hits[0])
  let peak=0
  for(const item of doors){
   const original=item.o.geometry
   deformPanel(item,dent)
   if(!item.panel.endsWith(side<0?'L':'R')){
    assert.equal(item.o.geometry,original)
    continue
   }
   const positions=item.o.geometry.attributes.position.array
   for(let i=0;i<positions.length;i+=3)peak=Math.max(peak,side*(item.base[i]-positions[i]))
   const first=positions.slice()
   deformPanel(item,dent)
   assert.notDeepEqual(positions,first)
   for(let i=0;i<positions.length;i+=3)assert.ok(Math.abs(positions[i]-item.base[i])<=.42001)
   restorePanel(item)
   assert.equal(item.o.geometry,original)
  }
  console.log(side,km,Math.round(peak*1000),'mm')
  const {half,ends}=widths()
  const intrusion=ends[Number(side>0)]-half[Number(side>0)]
  assert.ok(Math.abs(half[Number(side<0)]-ends[Number(side<0)])<.015)
  assert.ok(ends.every(d=>Math.abs(d-.89)<.035))
  assert.ok(Math.abs(intrusion-.68*peak)<.018,km+' km/h: '+intrusion+' vs '+peak)
  assert.ok(peak>previous)
  previous=peak
 }
}
// At a fixed barrier both energies saturate. Intrusion must still progress.
for(const f of [-1,1]){
 const push=km=>f*deformation({f,r:0,energy:1,speed:km/3.6})(0,.68,-2.15*f)[2]
 assert.ok(push(140)>push(100)+.05)
}
