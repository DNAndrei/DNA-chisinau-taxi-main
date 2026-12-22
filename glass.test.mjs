import * as T from './dist/three.module.min.js'
import {deformation} from './dist/crumple.mjs'
import fs from 'node:fs'
let b=fs.readFileSync('dist/prius/chef.bin'),off=b.byteOffset
let shell=[]
for(const [panel,finish,n,m] of JSON.parse(fs.readFileSync('dist/prius/chef.json'))){
 const p=new Float32Array(b.buffer,off,n*9); off+=36*n
 const t=new Uint32Array(b.buffer,off,m);off+=4*m
 if(finish!=='glass')continue
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p.filter((_,i)=>i%9<3),3));g.setIndex(new T.BufferAttribute(t,1))
 const o=new T.Mesh(g)
 o.userData.glass=true; shell.push({o,panel,original:g})
}
import assert from 'node:assert/strict'
import {glassDamage} from './dist/glass.mjs'
const mat=new T.MeshBasicMaterial(),windows=glassDamage(shell,()=>mat)
const mesh=name=>shell.find(w=>w.panel===name).o
const broken=()=>shell.flatMap(({o,panel})=>o.children.map(()=>panel))
for(const r of [-1,1]){
 const hit=(along,energy)=>windows.impact(deformation({f:0,r,side:r*.85,along,energy,length:.12,height:.72}))
 hit(-1.55,1)
 console.log(broken())
 const core=mesh('core'),p=core.geometry.attributes.position
 assert.equal(core.children.length,1)
 const overlay=core.children[0].geometry
 assert.equal(overlay.attributes.position,p)
 assert.ok([...overlay.index.array].every(i=>p.getX(i)*r>0&&p.getZ(i)>1))
 assert.ok(mesh('hatch').children.length>0)
 const base=shell.find(w=>w.panel==='core').original.attributes.position
 assert.ok([...overlay.index.array].some(i=>r*(base.getX(i)-p.getX(i))>.001))
 windows.reset()
 hit(.35,.15)
 assert.deepEqual(broken(),[])
 hit(.35,.15)
 assert.deepEqual(broken(),['frontDoor'+(r<0?'L':'R')])
 windows.shatter()
 windows.shatter()
 assert.equal(broken().length,11)
 for(const {o} of shell)for(const child of o.children)assert.ok(child.geometry.attributes.uv.array.every(Number.isFinite))
 windows.reset()
 assert.deepEqual(broken(),[])
 for(const {o,original} of shell)assert.equal(o.geometry,original)
}
