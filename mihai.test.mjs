import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {prepareMihai,approachHeight} from './dist/mihai.mjs'
import {city} from './dist/jolt/city.mjs'
const read=name=>readFileSync(new URL('./dist/'+name,import.meta.url))
const map=JSON.parse(read('ciocana.json')),bridges=JSON.parse(read('bridges.json'))
const heights=new Uint16Array(read('relief.bin').buffer)
function terrain(x,z){
 const u=(x-map.x0)/20,v=(z-map.z0)/20,i=Math.floor(u)+Math.floor(v)*map.cols
 const row=j=>heights[j]*(1-u%1)+heights[j+1]*(u%1)
 return .1*((1-v%1)*row(i)+(v%1)*row(i+map.cols))
}
const H=(x,z)=>approachHeight(x,z,terrain(x,z),terrain)
const deckMesh=prepareMihai(map.r,bridges,H)
assert.equal(bridges[140][1][0][1],bridges[2895][1].at(-1)[1])
assert.equal(bridges[140][1].at(-1)[1],0)
const zero=()=>0
const car=await city({H,bottom:H,surface:H,walls:()=>[],layer:zero,water:zero,inside:()=>true,inRoad:()=>true,decks:()=>[{deckMesh}]})
const [[x,z],[X,Z]]=map.r[140][0],a=Math.atan2(Z-z,X-x),u=Math.cos(a),w=Math.sin(a)
for(const dir of [1,-1])for(const lane of [1.35,3.98]){
 const d=dir===1?-55:329,r=dir*lane,yaw=Math.atan2(w*dir,u*dir)
 car.reset(x+u*d-w*r,z+w*d+u*r,yaw,17)
 const q=car.state
 let f=d
 for(let i=0;i<1650;i++){
  f=(q.x-x)*u+(q.z-z)*w
  if(dir===1?f>340:f< -56)break
  const side=(q.z-z)*u-(q.x-x)*w
  assert.ok(Math.abs(side-r)<.6,'lane drift at '+f)
  car.advance(1/60,{KeyW:q.velocity<17,thumbX:-(side-r)*dir*.07-Math.sin(q.a-yaw)*1.6})
  assert.equal(q.damage,0)
  if(i>40)assert.ok(!q.airborne,'lost contact at '+f)
 }
 assert.ok(dir===1?f>340:f< -56)
}
