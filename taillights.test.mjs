import {setup} from './dist/impact-lab.mjs'
import assert from 'node:assert/strict'
import {city} from './dist/jolt/city.mjs'
let walls=[]
const zero=()=>0
const car=await city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,inRoad:()=>true,walls:()=>walls,decks:()=>[],lift:zero})
for(const side of [-1,1])for(const speed of [20,40,60,100,140]){
 const [player,...targets]=setup("tail",side,speed)
 const p=[player.x-12,player.z+side*.65],bit=side<0?4:8
 walls=[{a:p,b:p,r:.13,l:.01,u:0,v:0}]
 car.traffic([])
 car.reset(player.x,player.z,0,player.speed)
 assert.equal(car.pieces.size,0)
 assert.equal(car.lamps.disabled,0)
 car.traffic(targets)
 for(let i=0;i<Math.ceil(3000/speed)+80;i++)car.advance(1/60,{})
 const part=car.pieces.get(side<0?"taillightL":"taillightR")
 assert.equal(car.lamps.mounts(12^bit),3)
 if(speed===20)assert.equal(part.mounts,2)
 else if(speed===40){assert.equal(part.mounts,1);assert.equal(part.body,null)}
 else {assert.ok(part.body);assert.notEqual(part.body,car.pieces.get("rearBumper")?.body)}
}
car.clearParts()
assert.equal(car.pieces.size,0)
import {readFileSync} from 'node:fs'
import {splitPriusBumper} from './dist/lamps.mjs'
const data=readFileSync('dist/prius/chef.bin')
let offset=data.byteOffset,found=false
for(const [panel,finish,n,m] of JSON.parse(readFileSync('dist/prius/chef.json'))){
 const vertex=new Float32Array(data.buffer,offset,9*n)
 offset+=36*n
 const index=new Uint32Array(data.buffer,offset,m)
 offset+=4*m
 if(panel!=='rearBumper'||finish!=='solid')continue
 found=true
 const parts=splitPriusBumper(vertex.filter((_,i)=>i%9<3),index,false)
 assert.deepEqual(parts.map(a=>a.length/3),[1068,653,664])
 assert.equal(parts.flat().length,index.length)
 for(const bit of [1,2]){
  assert.ok(parts[bit].length>0)
  assert.ok(parts[bit].every(i=>vertex[9*i]*(bit===1?-1:1)>.56))
 }
}
assert.ok(found)
