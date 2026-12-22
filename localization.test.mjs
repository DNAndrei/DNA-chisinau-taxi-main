import {city} from './dist/jolt/city.mjs'
import * as T from './dist/three.module.min.js'
import {deformation,deformPanel,restorePanel} from './dist/crumple.mjs'
import fs from 'node:fs'
const zero=()=>0
const car=await city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,inRoad:()=>true,walls:()=>[],decks:()=>[],lift:zero})
let b=fs.readFileSync('dist/prius/chef.bin'),off=b.byteOffset
let panels=[]
for(const [panel,finish,n,m] of JSON.parse(fs.readFileSync('dist/prius/chef.json'))){
 const p=new Float32Array(b.buffer,off,n*9); off+=36*n
 const t=new Uint32Array(b.buffer,off,m);off+=4*m
 if((panel!=='core'&&!panel.includes('Door'))||finish!=='solid')continue
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p.filter((_,i)=>i%9<3),3));g.setIndex(new T.BufferAttribute(t,1))
 const o=new T.Mesh(g)
 panels.push({o,panel,rest:o.position.clone(),rotation:o.quaternion.clone()})
}
import assert from 'node:assert/strict'
const speeds=[20,40,60,100,140]
const left=new Map()
for(const side of [-1,1]){
 const previous=new Map()
 for(const km of speeds){
  car.traffic([])
  car.reset(0,0,0,0)
  const c={x:0,z:side*10,level:0,u:0,w:-side,speed:km/3.6,model:0}
  for(let i=0;i<130&&!car.hits.length;i++){
   c.z+=c.w*c.speed/60
   car.traffic([c])
   car.advance(1/60,{})
  }
  // Keep the measured delta-v and energy. Replace the wide bumper footprint
  // with a narrow contact at each door centre and their seam (local z ≈ .204).
  const hit=car.hits[0]
  assert.ok(hit?.energy>0)
  const suffix=side<0?'L':'R'
  for(const [zone,z] of [['front',-.35],['pillar',.204],['rear',.70]]){
   const label=[side,km,zone].join(' ')
   const dent=deformation({...hit,f:0,r:side,side:.86*side,along:-z,length:.12,height:.72})
   const peaks={}
   for(const item of panels){
    const {panel,o}=item,original=o.geometry
    deformPanel(item,dent)
    let peak=0
    if(item.base){
     const p=o.geometry.attributes.position.array
     for(let j=0;j<p.length;j+=3){
      const x=item.base[j]*side,y=item.base[j+1],localZ=item.base[j+2]
      if(x<0){
       for(let k=0;k<3;k++)assert.equal(p[j+k],item.base[j+k],label)
       continue
      }
      if(panel==='core'&&(Math.abs(localZ-.204)>.12||y<.55||y>1.1))continue
      peak=Math.max(peak,side*(item.base[j]-p[j]))
     }
    }
    peaks[panel]=peak
    restorePanel(item)
    assert.equal(o.geometry,original)
   }
   const front=peaks['frontDoor'+suffix],rear=peaks['rearDoor'+suffix]
   console.log(label,'front, rear, pillar (mm)',[front,rear,peaks.core].map(v=>(v*1000).toFixed(2)))
   const targeted=zone==='pillar'?Math.min(front,rear,peaks.core):zone==='front'?front:rear
   assert.ok(targeted>(previous.get(zone)??0),label)
   previous.set(zone,targeted)
   // Compare mirrored panels in metres. The two meshes are not identical.
   const key=km+' '+zone,values=[front,rear,peaks.core]
   if(side<0)left.set(key,values)
   else values.forEach((v,i)=>assert.ok(Math.abs(v-left.get(key)[i])<.002,label+' mirror '+i))
   if(zone==='pillar'){
    assert.ok(Math.abs(front-rear)<.01,label+' seam')
    assert.ok(peaks.core>0,label+' pillar')
   }else{
    const adjacent=zone==='front'?rear:front
    // Severe impacts widen the footprint. Keep the existing localization
    // limit through 100 km/h and require a dominant primary dent above it.
    assert.ok(adjacent<targeted*(km<=100 ? .1 : 1/3),label+' adjacent door')
    assert.ok(peaks.core<targeted,label+' off-centre pillar')
   }
  }
 }
}
