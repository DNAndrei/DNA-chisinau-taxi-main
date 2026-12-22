import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import * as T from './dist/three.module.min.js'

// Amprenta sectoarelor construite de buildEast, cu un „kit” fals care înregistrează ce se desenează.
// EXPECTED a fost calculat rulând codul vechi din game.js (înainte de R5, partea 2) cu exact același kit și aceleași sectoare.
// Dacă testul pică după o refactorizare, sectoarele nu mai ies la fel: verifică în joc înainte să schimbi amprenta.
const EXPECTED={webgl:'7f103e15f22eeef9',simple:'dc2475e587eefc00'}

const {sin,cos,floor,abs,hypot}=Math
const tag=name=>({tag:name})

// Sectoare reale din blocks*.json, alese ca să acopere toate tipurile de clădiri, copacii și pădurea,
// plus trei sectoare cu elemente speciale (turnul TV, panoul parcului, piața de pe Igor Vieru).
export function sampleCells(){
  const cells=[],kinds=new Set
  let withTrees=false,withCanopy=false
  for(const f of [0,1,2,3])for(const [i,j,packed,trees,canopy] of JSON.parse(readFileSync(new URL(`./dist/blocks${f}.json`,import.meta.url)))){
    const own=packed?JSON.parse(packed).map(b=>b[2]):[]
    const fresh=own.some(k=>!kinds.has(k))||(!withTrees&&trees.length)||(!withCanopy&&canopy)
    if(!fresh||cells.length>=14)continue
    own.forEach(k=>kinds.add(k));withTrees||=trees.length>0;withCanopy||=!!canopy
    cells.push({i,j,packed,trees,canopy})
  }
  for(const [i,j] of [[-9,13],[-18,-12],[20,-15]])cells.push({i,j,packed:null,trees:[],canopy:''})
  return cells.map((c,n)=>{
    const x0=c.i*200,z0=c.j*200,seg=(a,b)=>segment(a,b)
    const land=Array.from({length:400},(_,k)=>'0123'[(k*7+n)%4]).join('')
    const road=(a,b,w,extra={})=>Object.assign(seg(a,b),{w,type:n%3?'primary':'service',...extra})
    return {...c,key:c.i*4096+c.j,land,
      paths:[seg([x0+20,z0+20],[x0+60,z0+30])],
      water:[[seg([x0+10,z0+150],[x0+90,z0+160]),n%2===0],[seg([x0+120,z0+40],[x0+130,z0+90]),false]],
      roads:[road([x0+5,z0+100],[x0+195,z0+104],10+n%3),road([x0+100,z0+5],[x0+102,z0+60],6),road([x0+50,z0+50],[x0+58,z0+52],5,{span:n===2})],
      median:n===1?[[[x0,0,z0],[x0+5,0,z0],[x0+5,0,z0+5],[x0,0,z0+5]]]:undefined}
  })
}
function segment(a,b){const dx=b[0]-a[0],dz=b[1]-a[1],l=hypot(dx,dz)||.01;return {a,b,l,u:dx/l,v:dz/l}}

function makeKit(webgl){
  let batches=new Map,seed=172
  const rand=()=>(seed=seed*16807%2147483647)/2147483647,pick=a=>a[floor(rand()*a.length)]
  const log=[],note=(...a)=>log.push(a.map(v=>v?.isBufferGeometry?'g'+v.type:v?.tag??v))
  const instances=new Map,col=new T.Color
  const H=(x,z)=>3*sin(x*.011)+2*cos(z*.013)
  function tri(m,a,b,c,k,u=1,v=1,flip=false){
    if(!batches.has(m))batches.set(m,[[],[],[]])
    const [p,q,t]=batches.get(m);p.push(...a,...b,...c);col.set(k)
    for(let i=0;i<3;i++)q.push(col.r,col.g,col.b)
    if(m.map)t.push(...(flip?[0,0,u,v,0,v]:[0,0,u,0,u,v]))
  }
  const quad=(m,a,b,c,d,k,u,v)=>{tri(m,a,b,c,k,u,v);tri(m,a,c,d,k,u,v,true)}
  function inst(g,k,x,y,z,w,h,d,r=0){if(!instances.has(g))instances.set(g,[]);const o=new T.Object3D;o.position.set(x,y,z);o.rotation.y=r;o.scale.set(w,h,d);o.updateMatrix();instances.get(g).push([o.matrix,new T.Color(k)])}
  function mesh(g,m,parent){const o=new T.Mesh(g,m);parent.add(o);return o}
  const mapped=name=>({tag:name,map:true})
  const leafCards=Array.from({length:4},()=>new T.PlaneGeometry(1,1))
  const kit={T,H,rand,pick,tri,quad,inst,mesh,instances,segment,
    renderer:{isWebGLRenderer:webgl},
    pt:([x,z],h=0)=>[x,H(x,z)+h,z],
    cube:new T.BoxGeometry,ball:new T.DodecahedronGeometry(1),circle:new T.CylinderGeometry(1,1,1,14),
    leaves:new T.IcosahedronGeometry(1,1),crown:new T.IcosahedronGeometry(1),tuft:new T.OctahedronGeometry(1),trunk:new T.CylinderGeometry(.7,1,1,5),
    sharedEast:new T.MeshStandardMaterial({flatShading:true}),
    flat:tag('flat'),lawn:tag('lawn'),soil:tag('soil'),waterMat:tag('water'),road:mapped('road'),paving:mapped('paving'),
    parkBoard:mapped('parkBoard'),foliageMaterial:mapped('foliage'),districtLeaves:tag('districtLeaves'),leafCards,
    styles:Array.from({length:8},(_,i)=>mapped('style'+i)),slabSkins:[0,1,2].map(i=>mapped('slab'+i)),glazing:[0,1,2].map(i=>mapped('glass'+i)),
    destinations:{},
    bedDepth:(x,z)=>((floor(x)+floor(z))%9===0?.2:0),
    riverDistance:(x,z)=>abs(x%97)+abs(z%53),
    lakeTile:(x,z)=>((floor(x/10)*3+floor(z/10))%13===0),
    shoreline:(x,z,water)=>(note('shore',x,z,water),floor(x+z)%3===0),
    inRoad:(x,z)=>((floor(x)*7+floor(z)*13)%11+11)%11===0,
    nearSignal:(x,z)=>((floor(x)+floor(z)*3)%17+17)%17===0,
    conflictsDeck:(x,z,r,h)=>((floor(x)*5+floor(z))%23+23)%23===0,
    innerIsmail:(s,side)=>s.w===11&&side===1,
    lift:(s,t)=>s.span?2:0,
    towerStyle:q=>floor(abs(q[0][0]))%3,
    bedTile:(...a)=>note('bed',...a),groundQuad:(m,...a)=>note('ground',m,...a),strip:(...a)=>note('strip',...a),
    poly:(...a)=>note('poly',...a),pole:(x,z,r,hit,rail)=>note('pole',x,z,r,rail),index:(s,hit)=>{note('index',s.a,s.b);hit?.push([s.a.join(),s])},
    airportPlane:()=>note('plane'),broadcastTower:()=>note('tower'),bridge:s=>note('bridge',s.a),paintRoad:s=>note('paint',s.a),
    luminaire:(hit,...a)=>note('lamp',...a.slice(0,3)),cable:(...a)=>note('cable',...a),
    customWall:(...a)=>note('custom',a[1],a[2],a[3]),districtWall:(s,...a)=>note('district',s.a,...a),
    vieruWall:(s,...a)=>note('vieru',s.a,...a),towerWall:(s,...a)=>note('tower',s.a,...a),
    get batches(){return batches},set batches(v){batches=v},
    get seed(){return seed},set seed(v){seed=v}}
  return {kit,log}
}
export function eastPrint({buildEast},webgl){
  const {kit,log}=makeKit(webgl),h=createHash('sha256')
  for(const cell of sampleCells()){
    const group=buildEast(cell,kit)
    h.update(JSON.stringify([group.userData.cx,group.userData.cz,group.userData.span,group.userData.hit.length]))
    for(const o of group.children){
      h.update(JSON.stringify([o.type,o.material.tag??o.material.type,o.userData.wallLOD,o.castShadow,o.count]))
      for(const a of Object.values(o.geometry.attributes))if(!o.isInstancedMesh)h.update(Buffer.from(a.array.buffer))
      if(o.isInstancedMesh){h.update(Buffer.from(o.instanceMatrix.array.buffer));h.update(Buffer.from(o.instanceColor.array.buffer))}
    }
  }
  h.update(JSON.stringify(log));h.update(String(kit.seed))
  return h.digest('hex').slice(0,16)
}

test('sectoarele se construiesc la fel ca înainte (WebGL)',async()=>{
  assert.equal(eastPrint(await import('./dist/city-build.mjs'),true),EXPECTED.webgl)
})
test('sectoarele se construiesc la fel ca înainte (randare simplă)',async()=>{
  assert.equal(eastPrint(await import('./dist/city-build.mjs'),false),EXPECTED.simple)
})
test('sectoarele restaurează generatorul aleator',async()=>{
  const {buildEast}=await import('./dist/city-build.mjs'),{kit}=makeKit(true)
  const before=kit.seed;buildEast(sampleCells()[0],kit);assert.equal(kit.seed,before)
  assert.equal(kit.instances.size,0);assert.equal(kit.batches.size,0)
})
