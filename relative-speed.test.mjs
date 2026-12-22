import assert from 'node:assert/strict'
import {city} from './dist/jolt/city.mjs'
const zero=()=>0
const car=await city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,inRoad:()=>true,walls:()=>[],decks:()=>[],lift:zero})

// Observe Jolt's actual contact patches before transfer clears them. Lack of
// damage alone cannot distinguish a gentle contact from a missed collision.
function taxi(x,z,speed){
 let patch=null
 return {lab:true,x,z,speed,u:1,w:0,level:0,impacts:[],damage:0,spin:0,contacts:0,
  get patch(){return patch},
  set patch(value){if(value)this.contacts++;patch=value}
 }
}
for(const km of [0,20,40,60,100,140])for(const sign of [-1,1]){
 for(const mode of ['together','pass','hit']){
  car.traffic([])
  car.reset(0,15,0)
  const v=km/3.6
  // 2 x 2.11 m half-length. One millimetre of overlap guarantees a
  // manifold without introducing a significant corrective impulse.
  const a=taxi(mode==='together'?-4.219:-8,0,mode==='together'?v:v+12)
  const b=taxi(0,mode==='pass'?sign*2.1:0,v)
  const witness=taxi(0,-sign*5,v)
  const targets=sign===1?[a,b,witness]:[witness,b,a]
  const label=[km,sign,mode].join(' ')
  for(let i=0;i<90;i++){
   car.traffic(targets)
   car.advance(1/60,{})
   if(mode==='pass'&&i===60)assert.ok(a.x>b.x,label)
  }
  for(const c of [a,b]){
   assert.equal(c.contacts>0,mode!=='pass',label)
   assert.equal(c.impacts.length,mode==='hit'?1:0,label)
   assert.equal(c.damage>0,mode==='hit',label)
   assert.equal(!!c.struck,mode==='hit',label)
  }
  if(mode==='hit'){
   assert.ok(a.impacts[0].along>2&&b.impacts[0].along< -2,label)
   assert.ok(Math.abs(a.impacts[0].speed-b.impacts[0].speed)<.1,label)
  }
  assert.equal(witness.contacts,0,label)
  assert.equal(witness.impacts.length,0,label)
  assert.equal(witness.damage,0,label)
  assert.equal(car.hits.length,0,label)
  assert.equal(car.state.damage,0,label)
 }
}

// City traffic uses the pair's normal closing speed instead of lab patches.
// Keep identical geometry and vary only speed difference and lateral gap.
for(const model of [0,1,3,4,5,6])for(const km of [0,60,140]){
 for(const mode of ['together','pass','hit']){
  car.traffic([])
  car.reset(0,15,0)
  const v=km/3.6
  const a={model,x:mode==='together'?-4.219:-8,z:0,u:1,w:0,level:0,speed:mode==='together'?v:v+12}
  const b={...a,x:0,z:mode==='pass'?2.1:0,speed:v}
  const label=[model,km,mode].join(' ')
  for(let i=0;i<60;i++){
   for(const c of [a,b])if(!c.struck)c.x+=c.speed/60
   car.traffic([a,b])
   car.advance(1/60,{})
  }
  if(mode==='pass')assert.ok(a.x>b.x,label)
  for(const c of [a,b]){
   assert.equal(!!c.struck,mode==='hit',label)
   assert.equal(c.dents?.length??0,mode==='hit'?1:0,label)
  }
  if(mode==='hit')assert.ok(a.dents[0].f>2&&b.dents[0].f< -2,label)
 }
}
