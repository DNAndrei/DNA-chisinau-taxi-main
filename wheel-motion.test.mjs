import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {hatchBody,hatchRadius,rigWheels,hubs,roll,steering,chaseHeading} from './dist/wheel-motion.mjs'

const data=readFileSync('dist/fleet.bin')
let j=0
for(const id of [0,1,3,4,5,6]){
 const count=data.readUInt32LE(j),size=data.readUInt32LE(j+4)
 j+=8
 const pos=new Float32Array(count*3)
 for(let i=0;i<count;i++,j+=16){
  for(let k=0;k<3;k++)pos[3*i+k]=data.readInt16LE(j+2*k)/9000
 }
 const idx=new Uint16Array(data.buffer,data.byteOffset+j,size)
 j+=size*2
 const pivot=rigWheels(id,pos,new Float32Array(pos.length),idx)
 const groups=new Map()
 for(let k=0;k<pos.length;k+=3){
  if(!pivot[k+1])continue
  const key=pivot[k]+','+pivot[k+2]
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push([pos[k]-pivot[k],pos[k+2]-pivot[k+2]])
 }
 console.log(id,[...groups.values()].map(g=>g.length))
 assert.equal(groups.size,4)
 for(const group of groups.values()){
  assert.ok(group.length>=150)
  if(id===5){
   let xx=0,xz=0,zz=0
   for(const [x,z] of group){xx+=x*x;xz+=x*z;zz+=z*z}
   assert.ok(Math.abs(.5*Math.atan2(2*xz,xx-zz))<Math.PI/180)
  }
 }
 for(let i=0;i<size;i+=3){
  const k=3*idx[i]
  for(let h=1;h<=2;h++)assert.equal(pivot[k+1],pivot[3*idx[i+h]+1])
 }
 if(id===5){
  const body=hatchBody(idx,pivot)
  assert.ok(body.length>0&&body.length<size)
  assert.equal(body.length%3,0)
  assert.ok(body.every(i=>!pivot[3*i+1]))
 }
 const car={model:id}
 let sum=0
 for(let i=0;i<100;i++){
  const prev=car.spin||0
  roll(car,.1)
  const d=car.spin-prev
  sum+=Math.atan2(Math.sin(d),Math.cos(d))
 }
 assert.ok(Math.abs(sum*(id===5?hatchRadius:hubs[id][2])+10)<.001)
 roll(car,-10)
 assert.ok(Math.abs(Math.sin(car.spin))<1e-6)
}
assert.equal(j,data.length)
const c={u:1,w:0,edge:[,,{l:10}],f:9}
steering(c,[,,{u:0,v:1},1],.1)
assert.ok(c.wheelAngle>0)
steering(c,false,1)
assert.ok(c.wheelAngle<.001)
assert.ok(Math.abs(chaseHeading(0,.3,5.001)-chaseHeading(0,.3,4.999))<.001)
assert.equal(chaseHeading(2,0,0),2)
