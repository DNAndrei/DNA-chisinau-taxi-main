import {city} from './dist/jolt/city.mjs'
import assert from 'node:assert/strict'
const zero=()=>0,empty=()=>[]
const car=await city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,inRoad:()=>true,walls:empty,decks:empty,lift:zero})
const q=car.state
function step(key={}){car.traffic([]);car.advance(1/60,key);assert.ok(Number.isFinite(q.velocity)&&!q.overturned)}
let lastTurn=0
for(const mode of ['arcade','balanced','sim']){
 car.setMode(mode)
 car.reset(0,0,0)
 let n=0
 while(q.speed<100/3.6&&n<1200){step({ArrowUp:true});n++}
 const start=q.x
 for(let i=0;i<360&&q.speed>.35;i++)step({ArrowDown:true})
 const braking=q.x-start
 car.reset(0,0,0,23)
 for(let i=0;i<30;i++)step()
 for(let i=0;i<18;i++)step({ArrowRight:true})
 const steer=q.corners[0].steer
 for(let i=0;i<60;i++)step()
 const turn=q.a
 car.reset(0,0,0,17)
 for(let i=0;i<30;i++)step()
 for(let i=0;i<24;i++)step({ArrowRight:true,Space:true})
 for(let i=0;i<90;i++)step()
 assert.ok(n<600 && braking>25 && braking<43)
 assert.ok(turn>lastTurn && turn<.26 && q.a>turn && q.a<.55)
 lastTurn=turn
 console.log(mode,{to100:n/60,braking,steer,turn,handbrake:q.a})
}
import {origin,height,paved} from './dist/course.mjs'
const lab=await city({H:height,layer:zero,water:zero,surface:height,bottom:height,inside:()=>true,inRoad:paved,walls:empty,decks:empty,lift:zero})
for(const z of [0,32,64,96,128]){
 lab.reset(origin,z,0)
 let airtime=0,peak=0,roll=0
 for(let i=0;i<720&&lab.state.x<origin+210;i++){
  lab.advance(1/60,{ArrowUp:true})
  const q=lab.state
  if(q.x>origin+105&&q.airborne)airtime+=1/60
  peak=Math.max(peak,q.y);roll=Math.max(roll,Math.abs(q.roll))
 }
 assert.ok(lab.state.x>=origin+210 && !lab.state.overturned)
 if(z===64)assert.ok(airtime>.45 && peak>3 && !lab.state.airborne)
 if(z===96)assert.ok(peak>.25 && peak<.5)
 console.log(z,{airtime,peak,roll,x:lab.state.x,damage:lab.state.damage})
}
