import assert from 'node:assert/strict'
import {city} from './dist/jolt/city.mjs'
import {setup} from './dist/impact-lab.mjs'
const zero=()=>0
const car=await city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,inRoad:()=>true,walls:()=>[],decks:()=>[],lift:zero})
for(const mode of ['watch','strike','receive','chain','front','rear','free']){
 for(const side of [-1,1])for(const speed of [20,40,60,100,140]){
  const [p,...targets]=setup(mode,side,speed)
  assert.ok(Math.abs(Math.max(p.speed,...targets.map(t=>t.speed))*3.6-(mode==="free"?0:speed))<1e-6)
  car.traffic([])
  car.reset(p.x,p.z,0,p.speed)
  for(let i=0;i<200;i++){
   car.traffic(targets)
   car.advance(1/60,{})
  }
  const scores=[car.state.damage,...targets.map(t=>t.damage)]
  for(const t of targets)for(const hit of t.impacts)assert.ok(Number.isFinite(hit.speed)&&hit.speed>1.3)
  if(mode==='chain')assert.ok(targets[1].x>p.x+21)
  assert.equal(scores[0]>0,!['watch','free'].includes(mode))
  assert.equal(scores[1]>0,mode!=='free')
  if(mode==='watch'||(mode==='chain'&&speed>=40))assert.ok(scores[2]>0)
 }
}
