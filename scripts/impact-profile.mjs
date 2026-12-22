// node --expose-gc scripts/impact-profile.mjs (Node >=22.15)
// CPU only. No renderer, GPU buffers or urban route planning.
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import * as T from '../dist/three.module.min.js'
import {deformation,deformPanel,restorePanel} from '../dist/crumple.mjs'

// Inspect the actual physics system, including detached bodies omitted by
// X-ray. Scope the probe to this import, leaving the shipping API unchanged.
const url=new URL('../dist/jolt/city.mjs',import.meta.url).href
const hook=registerHooks({load(id,context,next){
 const result=next(id,context)
 if(id!==url)return result
 const anchor='system.SetContactListener(listener)'
 const source=Buffer.from(result.source).toString()
 assert.ok(source.includes(anchor),'Update the Jolt probe for city.mjs')
 return {...result,source:source.replace(anchor,anchor+
  ';city.stats=()=>({bodies:system.GetNumBodies(),wasm:J.HEAPF32.buffer.byteLength})')}
}})
const {city}=await import(url)
hook.deregister()
assert.ok(global.gc,'Run node --expose-gc scripts/impact-profile.mjs')
const read=file=>readFileSync(new URL('../dist/prius/'+file,import.meta.url))
const data=read('chef.bin'),parts=[]
let offset=data.byteOffset
for(const [panel,finish,n,m] of JSON.parse(read('chef.json'))){
 const vertices=new Float32Array(data.buffer,offset,n*9)
 offset+=36*n
 const index=new Uint32Array(data.buffer,offset,m)
 offset+=4*m
 // Match the solid-panel workload in tests/cold-impact.mjs. Wheels have
 // independent transforms in the game and never enter the dent loop.
 if(finish!=='solid'||panel.startsWith('wheel_'))continue
 const g=new T.BufferGeometry()
 for(const [j,key] of ['position','normal','color'].entries()){
  g.setAttribute(key,new T.BufferAttribute(vertices.filter((_,i)=>Math.floor(i%9/3)===j),3))
 }
 g.setIndex(new T.BufferAttribute(index,1))
 const o=new T.Mesh(g)
 parts.push({panel,o,rest:o.position.clone(),rotation:o.quaternion.clone(),source:g})
}
const zero=()=>0,p=[44,32]
const post={a:p,b:p,r:.13,u:0,v:0,l:.01}
const car=await city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,
 inRoad:()=>true,walls:()=>[post],decks:()=>[],lift:zero})
function reset(){
 car.traffic([])
 car.reset(32,32,0,20)
 for(const part of parts){
  restorePanel(part)
  assert.equal(part.o.geometry,part.source)
 }
 assert.equal(car.pieces.size,0)
 assert.equal(car.hits.length,0)
}
function sample(){
 global.gc()
 const {heapUsed,rss}=process.memoryUsage()
 return {...city.stats(),heapUsed,rss}
}
function distribution(values){
 const sorted=[...values].sort((a,b)=>a-b)
 const at=p=>+sorted[Math.ceil(p*sorted.length)-1].toFixed(3)
 return {n:values.length,p50:at(.5),p95:at(.95),max:at(1)}
}
// 72 km/h into a narrow post. The other vehicles are stationary.
function run(count,frames,first){
 const initial=city.stats().bodies
 const traffic=Array.from({length:count-1},(_,i)=>({
  model:i,x:28+i*6,z:32+(i%2?-6:6),u:1,w:0,speed:0,level:0
 }))
 car.traffic(traffic)
 const base=city.stats().bodies
 assert.equal(base,initial+count-1)
 let hit=false,peak=base
 for(let i=0;i<120;i++){
  const t=performance.now()
  car.traffic(traffic)
  car.advance(1/60,i<60?{}:{KeyS:true})
  for(const event of car.hits){
   if(event.kind!=='body')continue
   const start=performance.now(),dent=deformation(event)
   for(const part of parts)deformPanel(part,dent)
   if(!hit){
    first.push(performance.now()-start)
    assert.ok(parts.some(part=>part.panel==='frontBumper'&&part.base))
    hit=true
   }
  }
  car.hits.length=0
  frames.push(performance.now()-t)
  peak=Math.max(peak,city.stats().bodies)
 }
 assert.ok(hit&&peak>=base+2,'Expected detached hood and bumper')
 for(const name of ['hood','frontBumper'])assert.ok(car.pieces.get(name)?.body,name)
 reset()
 return peak
}
reset()
// Keep the one process-cold sample separate from the repeated runs.
const cold=[]
run(1,[],cold)
assert.equal(cold.length,1)
console.log(JSON.stringify({coldDentMs:+cold[0].toFixed(3),vehicles:1,panels:parts.map(p=>p.panel)}))
for(const count of [1,3,6]){
 const frames=[],first=[],before=sample()
 let peak=0
 for(let i=0;i<20;i++){
  peak=Math.max(peak,run(count,frames,first))
  assert.equal(city.stats().bodies,before.bodies,'Bodies left after reset '+(i+1))
 }
 assert.equal(first.length,20)
 const after=sample()
 console.log(JSON.stringify({vehicles:count,resets:20,stepMs:distribution(frames),
  firstDentMs:distribution(first),peakBodies:peak,before,after}))
}
