import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from './dist/three.module.min.js'
import {deformation,deformPanel,restorePanel} from './dist/crumple.mjs'

const bytes=readFileSync('dist/prius/chef.bin')
let offset=bytes.byteOffset
const tested=[]
for(const [panel,finish,n,m] of JSON.parse(readFileSync('dist/prius/chef.json'))){
 const vertices=new Float32Array(bytes.buffer,offset,n*9)
 offset+=36*n
 const indices=new Uint32Array(bytes.buffer,offset,m)
 offset+=4*m
 if(!panel.includes('Door')||finish!=='solid')continue
 tested.push(panel)
 const source=new T.BufferGeometry()
 const xyz=vertices.filter((_,i)=>i%9<3)
 source.setAttribute('position',new T.BufferAttribute(xyz.slice(),3))
 source.setIndex(new T.BufferAttribute(indices.slice(),1))
 const cars=Array.from({length:3},()=>{
  const o=new T.Mesh(source)
  return {o,panel,rest:o.position.clone(),rotation:o.quaternion.clone()}
 })
 const r=panel.endsWith('R')?1:-1
 const along=panel.startsWith('front')?.49:-.73
 const hit=deformation({r,f:0,energy:.32,side:r*.89,along,length:.24})
 const miss=deformation({r:-r,f:0,energy:.32,side:-r*.89,along,length:.24})
 let disposed=0,baseline
 source.addEventListener('dispose',()=>assert.fail(panel+' shared geometry disposed'))
 for(let i=0;i<20;i++){
  const a=cars[i%3],b=cars[(i+1)%3],witness=cars[(i+2)%3]
  deformPanel(witness,miss)
  assert.equal(witness.o.geometry,source)
  deformPanel(a,hit)
  const first=a.o.geometry.attributes.position.array.slice()
  assert.notDeepEqual(first,a.base)
  baseline??=first
  assert.deepEqual(first,baseline)
  deformPanel(b,hit)
  assert.notEqual(a.o.geometry,b.o.geometry)
  for(const item of [a,b])item.o.geometry.addEventListener('dispose',()=>disposed++)
  const geometry=a.o.geometry
  deformPanel(a,hit)
  assert.equal(a.o.geometry,geometry)
  assert.notDeepEqual(geometry.attributes.position.array,first)
  restorePanel(a)
  restorePanel(a)
  assert.equal(disposed,2*i+1)
  assert.deepEqual(b.o.geometry.attributes.position.array,first)
  restorePanel(b)
  assert.equal(disposed,2*i+2)
  for(const item of cars){
   assert.equal(item.o.geometry,source)
   assert.equal(item.base,undefined)
   assert.equal(item.original,undefined)
  }
  assert.deepEqual(source.attributes.position.array,xyz)
  assert.deepEqual(source.index.array,indices)
 }
}
assert.deepEqual(tested.sort(),['frontDoorL','frontDoorR','rearDoorL','rearDoorR'])
