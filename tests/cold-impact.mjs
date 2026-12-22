// node tests/cold-impact.mjs [dist ...] — same Playwright setup as tests/boot.mjs.
// Fresh browser context per pair. Times solid Prius panels only, not GPU frames.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {join} from 'node:path'
import {city} from '../dist/jolt/city.mjs'
const {chromium}=createRequire(import.meta.url)('playwright')

// Replay one real Jolt event identically across all candidate renderers.
const zero=()=>0,p=[12,0],post={a:p,b:p,r:.13,u:0,v:0,l:.01}
const car=await city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,
 inRoad:()=>true,walls:()=>[post],decks:()=>[],lift:zero})
car.reset(0,0,0,20)
for(let i=0;i<90&&!car.hits.length;i++)car.advance(1/60,{})
const [hit]=car.hits
assert.equal(hit?.kind,'body')

// PROFILE_STAGES=1 adds timers only to the copy served inside Playwright.
// Record disjoint intervals. Never time individual vertices: the timer
// overhead would dominate the actual work. Copies count geometry.clone()
// and the baseline position slice, not allocations internal to subdivision.
const stages=process.env.PROFILE_STAGES==='1'
function instrument(source){
 let text=source.toString()
 function replaceOnce(anchor,replacement){
  assert.equal(text.split(anchor).length,2,'Update profiling anchor: '+anchor)
  text=text.replace(anchor,replacement)
 }
 for(const [key,start,end] of [
  ['selection','let affected=false','if(!affected)return'],
  ['displacement','let changed=false','if(changed){']
 ]){
  replaceOnce(start,`const ${key}Start=performance.now();${start}`)
  replaceOnce(end,`globalThis.stageTimes.${key}+=performance.now()-${key}Start;${end}`)
 }
 const baseline='item.base=o.geometry.attributes.position.array.slice()'
 replaceOnce(baseline,`const baseStart=performance.now();${baseline};globalThis.stageTimes.copies+=performance.now()-baseStart`)
 assert.match(text,/function refine\(/)
 const normals=text.includes('function updateNormals(')
  ? "updateNormals=timed('normals',updateNormals)"
  : "proto.computeVertexNormals=timed('normals',proto.computeVertexNormals)"
 return text+`
const proto=T.BufferGeometry.prototype
function timed(key,fn){
 return function(...args){
  const t=performance.now()
  try{return fn.apply(this,args)}
  finally{globalThis.stageTimes[key]+=performance.now()-t}
 }
}
proto.clone=timed('copies',proto.clone)
refine=timed('subdivision',refine)
${normals}
proto.computeBoundingSphere=timed('bounds',proto.computeBoundingSphere)
proto.computeBoundingBox=timed('bounds',proto.computeBoundingBox)
`
}

// PROFILE_IDLE=1 compares the same cached renderer with and without
// preparing the hood and front bumper. Both arms wait for two idle slots.
// Expose the private cache only in the intercepted test module.
const idle=process.env.PROFILE_IDLE==='1'
function idleProbe(source){
 const text=source.toString()
 assert.match(text,/function panelCopy\(/,'PROFILE_IDLE requires the panel cache from #141')
 return text+`
export function prepareForProbe(src){
 const copy=panelCopy(src)
 copy.dispose()
 const g=templates.get(src).geometry
 return [g.index,...Object.values(g.attributes)].reduce((n,a)=>n+a.array.byteLength,0)
}
`
}

async function measure({event,stages,prepare}){
 const T=await import('/three.module.min.js')
 const {deformation,deformPanel,restorePanel,prepareForProbe}=await import('/crumple.mjs')
 const layout=await (await fetch('/prius/chef.json')).json()
 const data=await (await fetch('/prius/chef.bin')).arrayBuffer()
 const parts=[]
 let offset=0
 for(const [panel,finish,n,m] of layout){
  const vertices=new Float32Array(data,offset,9*n)
  offset+=36*n
  const index=new Uint32Array(data,offset,m)
  offset+=4*m
  if(finish!=='solid'||panel.startsWith('wheel_'))continue
  const g=new T.BufferGeometry()
  for(const [j,key] of ['position','normal','color'].entries())
   g.setAttribute(key,new T.BufferAttribute(vertices.filter((_,i)=>Math.floor(i%9/3)===j),3))
  g.setIndex(new T.BufferAttribute(index,1))
  const o=new T.Mesh(g)
  parts.push({panel,o,source:g,rest:o.position.clone(),rotation:o.quaternion.clone()})
 }
 const prep={bytes:0,workMs:0,maxTaskMs:0,overruns:0}
 if(prepareForProbe){
  const start=performance.now()
  for(const name of ['frontBumper','hood']){
   const part=parts.find(p=>p.panel===name)
   const deadline=await new Promise(resolve=>requestIdleCallback(resolve,{timeout:1000}))
   if(!prepare)continue
   const budget=deadline.timeRemaining(),t=performance.now()
   if(stages)globalThis.stageTimes={copies:0,subdivision:0,bounds:0}
   prep.bytes+=prepareForProbe(part.source)
   const elapsed=performance.now()-t
   prep.workMs+=elapsed
   prep.maxTaskMs=Math.max(prep.maxTaskMs,elapsed)
   if(elapsed>budget)prep.overruns++
  }
  prep.waitAndWorkMs=performance.now()-start
 }
 function strike(){
  const times=stages?{subdivision:0,normals:0,bounds:0,selection:0,copies:0,displacement:0}:null
  if(stages)globalThis.stageTimes=times
  const start=performance.now(),dent=deformation(event)
  for(const part of parts)deformPanel(part,dent)
  const ms=performance.now()-start
  if(stages)times.other=ms-Object.values(times).reduce((sum,value)=>sum+value,0)
  const changed=parts.filter(part=>part.base)
  const buffers=changed.flatMap(({o})=>['position','normal'].map(key=>o.geometry.attributes[key].array.slice()))
  for(const part of parts){
   restorePanel(part)
   if(part.o.geometry!==part.source)throw Error('Panel did not reset')
  }
  return {ms,times,panels:changed.map(part=>part.panel),buffers}
 }
 const cold=strike(),repeat=strike()
 async function signature({buffers,ms,times,panels}){
  const bytes=await new Blob(buffers).arrayBuffer()
  const hash=await crypto.subtle.digest('SHA-256',bytes)
  return {ms,times,panels,digest:Array.from(new Uint8Array(hash))}
 }
 return [await signature(cold),await signature(repeat),prep]
}

const dirs=process.argv.slice(2)
if(!dirs.length)dirs.push('dist')
const candidates=[]
for(const dir of dirs){
 const files=new Map()
 for(const name of ['three.module.min.js','crumple.mjs','prius/chef.json','prius/chef.bin'])
  files.set('/'+name,await readFile(join(dir,name)))
 if(stages)files.set('/crumple.mjs',instrument(files.get('/crumple.mjs')))
 if(idle)files.set('/crumple.mjs',idleProbe(files.get('/crumple.mjs')))
 for(const prepare of idle?[false,true]:[false])
  candidates.push({dir,files,prepare,prep:[],cold:[],repeat:[]})
}
function stats(values){
 const sorted=values.slice().sort((a,b)=>a-b)
 const at=p=>+sorted[Math.ceil(sorted.length*p)-1].toFixed(2)
 return {p50:at(.5),p95:at(.95),max:at(1)}
}
function summary(samples){
 const total=stats(samples.map(s=>s.ms))
 if(stages)total.stages=Object.fromEntries(Object.keys(samples[0].times).map(key=>
  [key,stats(samples.map(s=>s.times[key]))]))
 return total
}
const browser=await chromium.launch()
let reference
try{
 for(let i=0;i<20;i++){
  // Rotate order to distribute warm-up and host load.
  for(let j=0;j<candidates.length;j++){
   const c=candidates[(i+j)%candidates.length]
   const page=await browser.newPage()
   try{
    await page.route('**/*',route=>{
     const path=new URL(route.request().url()).pathname
     if(path==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'})
     if(!c.files.has(path))return route.abort()
     return route.fulfill({contentType:path.endsWith('.js')||path.endsWith('.mjs')?'text/javascript':'application/octet-stream',body:c.files.get(path)})
    })
    await page.goto('https://impact.test/')
    const [cold,repeat,prep]=await page.evaluate(measure,{event:hit,stages,prepare:c.prepare})
    if(idle){
     assert.equal(prep.bytes>0,c.prepare)
     c.prep.push(prep)
    }
    assert.ok(cold.panels.includes('frontBumper')&&cold.panels.includes('core'))
    reference??=cold.digest
    for(const sample of [cold,repeat])assert.deepEqual(sample.digest,reference,c.dir)
    c.cold.push(cold)
    c.repeat.push(repeat)
   }finally{await page.close()}
  }
 }
 for(const c of candidates){
  const result={chromium:browser.version(),dir:c.dir,samples:c.cold.length,repeatMs:summary(c.repeat)}
  result[c.prepare?'preparedMs':'coldMs']=summary(c.cold)
  if(idle)result.idle={
   templateBytes:c.prep[0].bytes,
   overruns:c.prep.reduce((n,p)=>n+p.overruns,0),
   slots:c.prep.length*2,
   workMs:stats(c.prep.map(p=>p.workMs)),
   longestTaskMs:stats(c.prep.map(p=>p.maxTaskMs)),
   waitAndWorkMs:stats(c.prep.map(p=>p.waitAndWorkMs))
  }
  console.log(JSON.stringify(result))
 }
}finally{await browser.close()}
