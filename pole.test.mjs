import assert from "node:assert/strict"
import {city} from './dist/jolt/city.mjs'
import {readFileSync} from 'node:fs'
import * as T from './dist/three.module.min.js'
import {deformation,deformPanel,restorePanel} from './dist/crumple.mjs'

const bytes=readFileSync('dist/prius/chef.bin')
let offset=bytes.byteOffset
const panels=[]
for(const [panel,finish,n,m] of JSON.parse(readFileSync('dist/prius/chef.json'))){
 const vertices=new Float32Array(bytes.buffer,offset,n*9)
 offset+=36*n
 const indices=new Uint32Array(bytes.buffer,offset,m)
 offset+=4*m
 if(finish!=='solid'||(panel!=='core'&&!panel.includes('Door')))continue
 const source=new T.BufferGeometry()
 source.setAttribute('position',new T.BufferAttribute(vertices.filter((_,i)=>i%9<3),3))
 source.setIndex(new T.BufferAttribute(indices,1))
 const o=new T.Mesh(source)
 panels.push({panel,o,source,rest:o.position.clone(),rotation:o.quaternion.clone()})
}

// Replay the actual two Jolt contacts in order on the same Prius. Compare
// against the state after the first hit, not against an undamaged car.
function measure(side,label){
 const [first,second]=car.hits.slice(0,2).map(deformation)
 let initialDent=0
 const peaks={}
 for(const item of panels){
  const {o,panel,source}=item
  deformPanel(item,first)
  const before=item.base&&o.geometry.attributes.position.array.slice()
  deformPanel(item,second)
  const {base}=item
  const after=o.geometry.attributes.position.array
  let peak=0
  const prior=before||base
  if(base)for(let i=0;i<base.length;i+=3){
   if(side*base[i]<0){
    initialDent=Math.max(initialDent,side*(prior[i]-base[i]))
    for(let k=i;k<i+3;k++)assert.equal(after[k],prior[k],label+' opposite side')
    continue
   }
   if(panel==='core'&&(Math.abs(base[i+2]-.204)>.12||base[i+1]<.55||base[i+1]>1.1))continue
   peak=Math.max(peak,side*(prior[i]-after[i]))
  }
  peaks[panel]=peak
  restorePanel(item)
  assert.equal(o.geometry,source)
 }
 assert.ok(initialDent>0,label+' initial strike')
 const suffix=side<0?'L':'R'
 return [peaks['frontDoor'+suffix],peaks['rearDoor'+suffix],peaks.core]
}
const previous=new Map(),left=new Map()
const zero=()=>0
let pole
const car=await city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,inRoad:()=>true,walls:()=>[pole],decks:()=>[],lift:zero})
for(const side of [-1,1])for(const km of [60,100,140])for(const x of [.35,-.204,-.70]){
 const p=[x,side*(km===60?1.65:4)]
 pole={a:p,b:p,r:.06,u:1,v:0}
 car.reset(0,0,0)
 const c={x:0,z:-side*10,level:0,u:0,w:side,speed:km/3.6,model:0}
 // Release the NPC after the first impulse. At 60 km/h the nearby pole
 // catches the sliding taxi before the first contact delay expires.
 let first,second
 const label=[side,km,x].join(' ')
 for(let i=0;i<150;i++){
  if(!car.hits.length)c.z+=c.w*c.speed/60
  car.traffic(car.hits.length?[]:[c])
  const {x:cx,z,a}=car.state
  car.advance(1/60,{})
  if(car.hits.length&&first===undefined)first=i
  if(car.hits.length>=2&&second===undefined){
   second=i
   const [npc,h]=car.hits
   assert.ok(npc.side*side<0&&h.side*side>.8,label)
   assert.equal(h.kind,'body')
   const expected=(x-cx)*Math.cos(a)+(p[1]-z)*Math.sin(a)
   assert.ok(Math.abs(h.along-expected)<.01,label)
   assert.ok(Math.abs(h.length-2*pole.r)<.01,label)
   if(km===60)assert.ok((second-first)/60<.16,label)
  }
  if(second!==undefined&&i-second>=9)break
 }
 // Suspension damage can cause a separate landing after the pole strike.
 assert.equal(car.hits.filter(h=>h.kind==='body').length,2,label)
 assert.ok(car.hits.slice(2).every(h=>h.kind==='landing'&&h.speed>4),label)
 assert.ok(second>first,label)
 const peaks=measure(side,label),[front,rear,pillar]=peaks
 const seam=x===-.204
 const primary=seam?pillar:x>0?front:rear
 const key=side+' '+x
 assert.ok(primary>(previous.get(key)??0),label+' progressive intrusion')
 previous.set(key,primary)
 if(seam){
  assert.ok(front>0&&rear>0,label+' both doors')
  assert.ok(Math.abs(front-rear)<.01,label+' seam balance')
 }else{
  assert.ok((x>0?rear:front)<primary*.1,label+' adjacent door')
  assert.ok(pillar<primary,label+' pillar')
 }
 const mirror=km+' '+x
 if(side<0)left.set(mirror,peaks)
 else peaks.forEach((v,i)=>assert.ok(Math.abs(v-left.get(mirror)[i])<.002,label+' mirror '+i))
 console.log(label,'front, rear, pillar (mm)',peaks.map(v=>(1000*v).toFixed(2)))
}
