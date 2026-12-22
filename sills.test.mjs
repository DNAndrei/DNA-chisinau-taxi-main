import assert from "node:assert/strict"
import {city} from './dist/jolt/city.mjs'
const zero=()=>0
let pole
const car=await city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,inRoad:()=>true,walls:()=>[pole],decks:()=>[],lift:zero})
import * as T from './dist/three.module.min.js'
import {readFileSync} from 'node:fs'
import {deformation,deformPanel,restorePanel} from './dist/crumple.mjs'

// The rocker panels and upper wheel arches are both part of the solid core.
// Sample only the outer skin, above the tyres for the two arches.
const zones=[['front arch',1.43,.64,.89],['front sill',.45,.16,.30],
 ['rear sill',-.55,.16,.30],['rear arch',-1.43,.64,.89]]
const data=readFileSync('dist/prius/chef.bin')
let offset=data.byteOffset
const source=new T.BufferGeometry()
for(const [panel,finish,n,m] of JSON.parse(readFileSync('dist/prius/chef.json'))){
 if(panel==='core'&&finish==='solid'){
  const vertices=new Float32Array(data.buffer,offset,n*9)
  source.setAttribute('position',new T.BufferAttribute(vertices.filter((_,i)=>i%9<3),3))
  source.setIndex(new T.BufferAttribute(new Uint32Array(data.buffer,offset+36*n,m),1))
  break
 }
 offset+=36*n+4*m
}
const o=new T.Mesh(source),item={o,panel:'core',rest:o.position.clone(),rotation:o.quaternion.clone()}
const rest=source.attributes.position.array
function sample(side,before){
 const after=o.geometry.attributes.position.array
 return zones.map(([name,along,low,high])=>{
  let peak=0,count=0
  for(let i=0;i<rest.length;i+=3){
   if(rest[i]*side<.76||Math.abs(rest[i+2]+along)>.18||rest[i+1]<low||rest[i+1]>high)continue
   count++
   peak=Math.max(peak,side*(before[i]-after[i]))
  }
  assert.ok(count,name)
  return peak
 })
}
const previous=new Map(),left=new Map()
for(const side of [-1,1])for(const km of [60,100,140])for(const [name,x] of zones){
 const point=[x,side*(km===60?1.65:4)]
 pole={a:point,b:point,r:.06,u:1,v:0}
 car.traffic([])
 car.reset(0,0,0)
 const npc={x:0,z:-side*10,level:0,u:0,w:side,speed:km/3.6,model:0}
 for(let frame=0;frame<150&&car.hits.length<2;frame++){
  if(!car.hits.length)npc.z+=npc.w*npc.speed/60
  car.traffic(car.hits.length?[]:[npc])
  car.advance(1/60,{})
 }
 const label=[side,km,name].join(' ')
 const [first,post]=car.hits
 assert.ok(first?.side*side<0&&post?.side*side>.8,label)
 deformPanel(item,deformation(first))
 const before=o.geometry.attributes.position.array.slice()
 deformPanel(item,deformation(post))
 assert.equal(post.kind,'body',label)
 assert.ok(Math.abs(post.along-x)<.03,label)
 const peaks=sample(side,before)
 const target=zones.findIndex(zone=>zone[0]===name)
 assert.ok(peaks[target]>0,label)
 for(let i=0;i<zones.length;i++)if(i!==target)assert.equal(peaks[i],0,label)
 const after=o.geometry.attributes.position.array
 for(let i=0;i<rest.length;i+=3)if(rest[i]*side<0){
  for(let j=i;j<i+3;j++)assert.equal(after[j],before[j],label+' opposite')
 }
 const mirror=km+' '+name
 if(side<0)left.set(mirror,peaks[target])
 else assert.ok(Math.abs(peaks[target]-left.get(mirror))<.002,label+' mirror')
 restorePanel(item)
 // The taxi can roll into the pole. Hold the patch location fixed in
 // a separate control to isolate how the measured impulse affects depth.
 const control={...post,f:0,r:side,side:.89*side,along:x,length:.12,height:name.endsWith('sill') ? .43 : .75}
 deformPanel(item,deformation(control))
 const fixed=sample(side,rest)[target]
 const key=side+' '+name
 assert.ok(fixed>(previous.get(key)??0),label+' fixed patch')
 previous.set(key,fixed)
 console.log(label,'height m, actual mm, fixed mm',post.height.toFixed(2),
  (1000*peaks[target]).toFixed(2),(1000*fixed).toFixed(2))
 restorePanel(item)
 assert.equal(o.geometry,source)
}
