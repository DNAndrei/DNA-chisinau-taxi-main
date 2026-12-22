import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import * as T from './dist/three.module.min.js'

// Amprenta reperelor și a fațadelor, calculată cu un „kit” fals care înregistrează tot ce desenează.
// Valorile EXPECTED au fost obținute rulând codul vechi din game.js (înainte de R5) cu exact același kit.
// Dacă testul pică după o refactorizare, orașul nu mai iese la fel: verifică în joc înainte să schimbi amprenta.
const EXPECTED={
  landmarks:'e3470371460df6a9',
  facades:'41a0a2c0624def60',
}

const {sin,cos,floor,PI}=Math
function makeKit(){
  let seed=172
  const rand=()=>(seed=seed*16807%2147483647)/2147483647,pick=a=>a[floor(rand()*a.length)]
  const log=[],note=(...a)=>log.push(a.map(v=>v?.isGeometry||v?.isBufferGeometry?'g'+v.type:v?.isMaterial?'m':v?.tag??v))
  const H=(x,z)=>3*sin(x*.011)+2*cos(z*.013)
  const scene=new T.Group
  const cube=new T.BoxGeometry,ball=new T.DodecahedronGeometry(1),circle=new T.CylinderGeometry(1,1,1,14)
  const flat={tag:'flat'},dome=new T.SphereGeometry(1,28,12,0,2*PI,0,PI/2)
  function mesh(g,m,parent,x=0,y=0,z=0){const o=new T.Mesh(g,m);parent.add(o);o.position.set(x,y,z);return o}
  function box(parent,k,x,y,z,w,h,d,g=cube){const o=mesh(g,k.isMaterial?k:new T.MeshStandardMaterial({color:k,roughness:.65}),parent,x,y,z);o.scale.set(w,h,d);return o}
  function local(x,z,rot=-.775){const o=new T.Group;o.position.set(x,H(x,z),z);o.rotation.y=rot;scene.add(o);return o}
  function texture(w,h,draw){
    const calls=[],c=new Proxy({},{get:(_,k)=>(...a)=>calls.push([k,...a]),set:(_,k,v)=>(calls.push(['set',k,v]),true)})
    draw(c);const t=new T.Texture;t.userData.calls=calls;t.userData.size=[w,h];return t
  }
  const segment=(a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||.01;return {a,b,l,u:dx/l,v:dz/l}}
  const kit={T,H,scene,local,box,mesh,texture,rand,pick,segment,flat,cube,ball,circle,dome,
    pt:([x,z],h=0)=>[x,H(x,z)+h,z],
    inst:(...a)=>note('inst',...a),quad:(...a)=>note('quad',...a),tri:(...a)=>note('tri',...a),
    cable:(...a)=>note('cable',...a),pole:(...a)=>note('pole',...a),index:s=>note('index',s.a,s.b),
    indexWall:(a,b)=>note('wall',a,b),inRoad:(x,z)=>((floor(x)*7+floor(z)*13)%11+11)%11===0,
    details:[],styles:Array.from({length:8},(_,i)=>({tag:'style'+i})),centralArea:(x,z)=>x*x+z*z<500*500,
    gem:{tag:'gem'},gov:{tag:'gov'},municipal:{tag:'municipal'}}
  return {kit,log,scene}
}
function fingerprint({log,scene,kit}){
  const h=createHash('sha256')
  h.update(JSON.stringify(log))
  h.update(JSON.stringify(kit.details))
  scene.updateMatrixWorld(true)
  scene.traverse(o=>{
    if(!o.isMesh)return
    h.update(JSON.stringify(o.matrixWorld.elements))
    h.update(Buffer.from(o.geometry.attributes.position.array.buffer))
    if(o.geometry.attributes.color)h.update(Buffer.from(o.geometry.attributes.color.array.buffer))
    h.update(JSON.stringify([o.material.color?.getHex(),o.material.map?.userData.calls,o.material.side,o.material.roughness]))
  })
  return h.digest('hex').slice(0,16)
}
const landmarks=[
  ['orga','Sala cu Orgă',249,211,2.35,27,7,1],
  ['eminescu','Teatrul Național „Mihai Eminescu”',319,282,2.35,35,8,2],
  ['opera','Opera Națională „Maria Bieșu”',-172,-362,-.785,67,10,7],
  ['presedintia','Președinția Republicii Moldova',-296,-458,-.785,87,25,19],
  ['parlament','Parlamentul Republicii Moldova',-420,-335,2.35,87,17,-1],
  ['arta','Muzeul Național de Artă',-131,265,2.35,28,8,285],
  ['teodora','Biserica Sfânta Teodora de la Sihla',-131,371,-2.36,34,10,673],
  ['alee','Aleea Clasicilor',-257,-176,2.37,30,3,-1],
]
export function landmarkPrint({buildCathedral,parkMonument,architecture}){
  const run=makeKit(),{kit}=run
  buildCathedral(kit.local(192,-196),kit)
  parkMonument(kit,-130.3,-136.5)
  for(const entry of landmarks)architecture(entry,kit)
  return fingerprint(run)
}
export function facadePrint({frontage}){
  const run=makeKit(),{kit}=run
  const names=['Casa Guvernului','Primăria Chișinău','Gemeni','Bloc','Strada']
  let n=0
  for(const name of names)for(const l of [2,5,9,24,80,140])for(const [base,top] of [[0,3],[1,12],[2,30]])for(const normal of [-1,1]){
    const a=[n*7-300,n*3-200],ang=n*.37,s=segment(a,[a[0]+l*cos(ang),a[1]+l*sin(ang)])
    frontage(kit,s,top,base,n%5,name,n%3!==0,normal);n++
  }
  return fingerprint(run)
  function segment(a,b){return kit.segment(a,b)}
}

test('reperele (Catedrala, monumentul, clădirile) se construiesc la fel ca înainte',async()=>{
  assert.equal(landmarkPrint(await import('./dist/landmarks.mjs')),EXPECTED.landmarks)
})
test('fațadele se construiesc la fel ca înainte',async()=>{
  assert.equal(facadePrint(await import('./dist/facades.mjs')),EXPECTED.facades)
})
