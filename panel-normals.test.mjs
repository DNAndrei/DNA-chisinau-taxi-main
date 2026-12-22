import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from './dist/three.module.min.js'
import {deformation,deformPanel,restorePanel} from './dist/crumple.mjs'

const data=readFileSync('dist/prius/chef.bin')
let offset=data.byteOffset
const tested=[]
for(const [panel,finish,n,m] of JSON.parse(readFileSync('dist/prius/chef.json'))){
 const vertices=new Float32Array(data.buffer,offset,n*9)
 offset+=36*n
 const index=new Uint32Array(data.buffer,offset,m)
 offset+=4*m
 if(finish!=='solid'||!['core','frontBumper','frontDoorR'].includes(panel))continue
 const g=new T.BufferGeometry()
 for(const [j,key] of ['position','normal','color'].entries())
  g.setAttribute(key,new T.BufferAttribute(vertices.filter((_,i)=>Math.floor(i%9/3)===j),3))
 g.setIndex(new T.BufferAttribute(index,1))
 const item=()=>({o:new T.Mesh(g),panel,rest:new T.Vector3(),rotation:new T.Quaternion()})
 const a=item(),b=item()
 const dent=deformation(panel==='frontDoorR'?{f:0,r:1,along:.5,energy:.7}:{f:1,r:0,width:1.3,energy:.8})
 deformPanel(a,dent)
 assert.ok(a.base,panel)
 deformPanel(b,dent)
 const first=b.o.geometry.clone()
 assert.deepEqual(first.attributes.position.array,a.o.geometry.attributes.position.array)
 assert.notEqual(a.o.geometry.attributes.normal.array,b.o.geometry.attributes.normal.array)
 for(let i=0;i<2;i++){
  const actual=a.o.geometry,reference=actual.clone()
  reference.computeVertexNormals()
  assert.deepEqual(actual.attributes.normal.array,reference.attributes.normal.array,panel)
  deformPanel(a,dent)
 }
 for(const key of ['normal','color','position'])
  assert.deepEqual(b.o.geometry.attributes[key].array,first.attributes[key].array)
 restorePanel(a)
 restorePanel(b)
 assert.equal(a.o.geometry,g)
 // Compare shared source instances to a fresh copy after successive impacts.
 // Use an independent source and cache for the reference mesh.
 const reference=item()
 reference.o.geometry=g.clone()
 const impacts=[
  {f:1,r:0,side:-.61,width:.26},{f:0,r:1,along:.5,length:.12},
  {f:-1,r:0,side:.61,width:.26},{f:0,r:-1,along:-.6,length:.12},
  {f:1,r:.2,side:0,width:1.8},{f:0,r:1,along:-.2,length:1.6}
 ]
 for(const hit of impacts){
  const local=deformation({...hit,energy:.85,speed:24})
  deformPanel(a,local)
  deformPanel(reference,(x,y,z,plastic)=>local(x,y,z,plastic))
  for(const key of ['position','normal'])
   assert.deepEqual(a.o.geometry.attributes[key].array,reference.o.geometry.attributes[key].array,panel+' '+key)
 }
 restorePanel(a)
 restorePanel(reference)
 // A source edit must invalidate any refined copy retained across repairs.
 g.attributes.color.setX(0,.375)
 g.attributes.color.needsUpdate=true
 deformPanel(a,dent)
 assert.equal(a.o.geometry.attributes.color.getX(0),.375)
 restorePanel(a)
 tested.push(panel)
}
assert.deepEqual(tested.sort(),['core','frontBumper','frontDoorR'])
