import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {prepareRenasterii} from './dist/renasterii.mjs'
import {city} from './dist/jolt/city.mjs'
const read=name=>readFileSync(new URL('./dist/'+name,import.meta.url))
const map=JSON.parse(read('ciocana.json')),bridges=JSON.parse(read('bridges.json'))
const heights=new Uint16Array(read('relief.bin').buffer)
function terrain(x,z){
 const u=(x-map.x0)/20,v=(z-map.z0)/20,i=Math.floor(u)+Math.floor(v)*map.cols
 const row=j=>heights[j]*(1-u%1)+heights[j+1]*(u%1)
 return .1*((1-v%1)*row(i)+(v%1)*row(i+map.cols))
}
const streets=[3248,31,32,45,44,7208].map(way=>{
 const [[a,b],w,n]=map.r[way],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)
 return {a,b,w,n,way,l,u:dx/l,v:dz/l,profile:bridges[way][1]}
})
function lift(s,d){
 const q=s.profile
 let i=1
 while(i<q.length-1&&q[i][0]<d)i++
 const [a,h]=q[i-1],[b,k]=q[i]
 return h+(k-h)*Math.min(1,(d-a)/(b-a))
}
const deck=prepareRenasterii(streets,terrain,lift)
assert.ok(deck&&streets.every(s=>s.deckMesh===deck))
const zero=()=>0
const car=await city({H:terrain,bottom:terrain,surface:terrain,walls:()=>[],layer:zero,water:zero,inside:()=>true,inRoad:()=>true,decks:()=>streets,lift})
// Report v57: heading 233 degrees clockwise from north, at the sidewalk seam.
const x=1281.61,z=-1270.94,a=143*Math.PI/180
for(const speed of [0,6,14,0]){
 car.reset(x,z,a,speed)
 const q=car.state
 if(!speed){
  for(let i=0;i<120;i++)car.advance(1/60,{})
  assert.ok(q.corners.every(c=>c.grounded))
 }
 for(let i=0;i<105;i++)car.advance(1/60,{KeyW:true})
 assert.ok(q.velocity>speed)
 assert.ok(Math.hypot(q.x-x,q.z-z)>speed*1.75)
 assert.equal(q.damage,0)
}
