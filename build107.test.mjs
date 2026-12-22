// Build 107: marșarier → D, START/STOP, căderi, ABS, burnout, cameră, semnalizări, lichide, portbagaj.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from './dist/three.module.min.js'
import {city} from './dist/jolt/city.mjs'
import {roadMix,roadAudio,pumpRuns,PUMP} from './dist/road-audio.mjs'
import {createCameraFeel} from './dist/camera-feel.mjs'
import {VIEWS,VIEW_NAMES,nextView,damper,FOLLOW} from './dist/camera-views.mjs'
import {createSignals,TURN,hybridCells,HYBRID} from './dist/dash-cluster.mjs'
import {createFx,burnoutStage,FX_TYPES} from './dist/fx.mjs'
import {createLeaks,createStains,FLUID_NAMES,STAIN_CAPACITY} from './dist/fluids.mjs'
import {createHatch,nearHatch,HATCH} from './dist/hatch.mjs'
import {MIRROR,mirrorParts} from './dist/prius-mirror.mjs'
import {CONTROLS} from './dist/controls-help.mjs'

globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})}
const zero=()=>0,dt=1/60
const make=(g=zero)=>city({H:g,layer:zero,water:zero,surface:g,bottom:g,inside:()=>true,inRoad:()=>true,walls:()=>[],decks:()=>[],lift:zero,material:()=>'asphalt'})
const flat=await make()

test('R → W: după 5 s de marșarier, W oprește ferm și pleacă imediat înainte',()=>{
 for(const mode of ['arcade','balanced','sim'])for(const seconds of [2,5,12]){
  flat.setMode(mode);flat.reset(0,0,0,0)
  for(let i=0;i<seconds*60;i++)flat.advance(dt,{ArrowDown:true})
  const from=flat.state.velocity*3.6,tag=mode+' '+seconds+' s '+from
  assert.ok(from<-15&&from>-36,tag) // marșarier limitat, nu 100 km/h
  let stop=0,go=0,last=flat.state.velocity
  for(let i=1;i<240&&!go;i++){
   flat.advance(dt,{ArrowUp:true});const v=flat.state.velocity
   assert.ok(v>last-.05,tag+': nu mai accelerează în spate');last=v
   if(!stop&&v>=0)stop=i*dt
   if(v>5/3.6)go=i*dt
  }
  assert.ok(stop&&stop<2,tag+' oprire '+stop);assert.ok(go&&go-stop<.7,tag+' plecare '+go)
 }
 flat.setMode('arcade')
})
test('START/STOP: oprit nu pleacă nici în D, nici în R, dar frânează; pornit pleacă',()=>{
 flat.reset(0,0,0,0);flat.setEngine(false)
 for(const key of ['ArrowUp','ArrowDown']){for(let i=0;i<120;i++)flat.advance(dt,{[key]:true});assert.ok(Math.abs(flat.state.velocity)<.1,key+flat.state.velocity)}
 assert.equal(flat.state.drivetrain.rpm,0)
 flat.reset(0,0,0,15);flat.setEngine(false);for(let i=0;i<150;i++)flat.advance(dt,{ArrowDown:true});assert.ok(flat.state.speed<1,'frâna merge')
 flat.setEngine(true);flat.reset(0,0,0,0);for(let i=0;i<120;i++)flat.advance(dt,{ArrowUp:true});assert.ok(flat.state.velocity>5)
})
test('cădere cu botul în jos: 6–10 m distrug fața; o treaptă mică nu',async()=>{
 const drop=async(h,v)=>{
  const car=await make(x=>x<6?h:0);car.reset(0,0,0,v)
  for(let i=0;i<360;i++)car.advance(dt,car.state.x<8?{thumbY:.4,ArrowUp:car.state.velocity<v}:{})
  return car
 }
 for(const [h,v] of [[6,6],[8,12],[10,12]]){
  const car=await drop(h,v),tag=h+' m '+v+' m/s',lost=[...car.pieces.keys(),...car.links.keys()]
  assert.ok(car.state.damage>=.65,tag+' '+car.state.damage)
  assert.ok(car.hits.some(q=>q.fall&&q.kind==='body'&&q.along>1.2),tag)
  for(const part of ['headlightL','headlightR','frontBumper','hood'])assert.ok(lost.includes(part),tag+' '+part)
  assert.ok(car.state.corners.some(c=>c.f>0&&c.bend>.2),tag+' roată')
  const leaks=createLeaks();car.hits.forEach(leaks.impact)
  assert.ok(leaks.leaking('oil')&&leaks.leaking('coolant'),tag)
 }
 assert.ok((await drop(2,12)).state.damage<.2)
})
const audio=()=>{
 const param=()=>({value:0,log:[],setTargetAtTime(v){this.value=v},setValueAtTime(v){this.value=v},linearRampToValueAtTime(v,t){this.value=v;this.log.push([v,t])},exponentialRampToValueAtTime(){},cancelScheduledValues(){}})
 const node=o=>({connect:d=>d,disconnect(){},...o}),gains=[],a={sampleRate:48000,currentTime:1,state:'running',destination:{},gains}
 a.createBuffer=(c,n)=>{const d=new Float32Array(n);return {length:n,getChannelData:()=>d}}
 a.createBufferSource=()=>node({playbackRate:param(),start(){},stop(){}})
 a.createOscillator=()=>node({frequency:param(),start(){},stop(){}})
 a.createBiquadFilter=()=>node({frequency:param(),Q:param()})
 a.createGain=()=>{const g=node({gain:param()});gains.push(g);return g}
 return a
}
test('ABS: sunet doar cu ABS activ, pedală apăsată și peste 3,8 m/s; altfel exact zero, stins în ≤ 60 ms',()=>{
 const corner={grounded:true,lock:.1,slip:.1,abs:true,travel:.2},on={speed:12,velocity:12,a:0,vx:12,vz:0,pedal:1,corners:[corner],abs:{rate:12}}
 assert.ok(pumpRuns(on)&&roadMix(on).pump>0)
 for(const off of [{pedal:0},{pedal:undefined},{speed:3.5},{airborne:true},{corners:[{...corner,abs:false}]}])assert.equal(roadMix({...on,...off}).pump,0,JSON.stringify(off))
 const ctx=audio(),road=roadAudio(ctx,{});road.update(on,'asphalt',dt)
 const gate=ctx.gains.find(g=>g.gain.log.length);assert.ok(gate.gain.value>0)
 ctx.currentTime=2;road.update({...on,pedal:0},'asphalt',dt)
 const [level,at]=gate.gain.log.at(-1);assert.equal(level,0);assert.ok(at-2>=.03&&at-2<=.06,at)
 ctx.currentTime=3;road.update(null,'asphalt',dt);assert.equal(gate.gain.value,0)
 assert.ok(PUMP.minSpeed>=3.5&&PUMP.minSpeed<=4)
})
test('ABS în fizică: fără pedală pompa tace, chiar în slalom la limită; la oprire tace',()=>{
 flat.reset(0,0,0,28)
 for(let i=0;i<240;i++){flat.advance(dt,{thumbX:Math.sign(Math.sin(i/25)),ArrowUp:true});assert.equal(roadMix(flat.state).pump,0)}
 flat.reset(0,0,0,25);let heard=0
 for(let i=0;i<300;i++){flat.advance(dt,{ArrowDown:i<240&&flat.state.velocity>.2});if(roadMix(flat.state).pump)heard++;if(flat.state.speed<3.5)assert.equal(roadMix(flat.state).pump,0)}
 assert.ok(heard>20)
})
test('burnout: FL și FR se învârt la fel; fumul crește în trei trepte și se înnegrește',()=>{
 for(const steer of [0,.2]){
  flat.reset(0,0,0,0)
  for(let i=0;i<420;i++){flat.advance(dt,{Space:true,ArrowUp:true,thumbX:steer});if(i>90){const [l,,r]=flat.state.corners;assert.ok(Math.abs(l.rub-r.rub)<.15*Math.max(l.rub,r.rub),steer+' '+l.rub+' '+r.rub)}}
 }
 const at=t=>burnoutStage(t,{})
 assert.ok(at(0).alpha>=.1&&at(1.2).alpha>=.28-.02&&at(1.2).alpha<=.35);assert.ok(at(3.4).alpha>=.65&&at(3.5).alpha<=.75);assert.ok(at(9).alpha>=.72&&at(9).alpha<=.92)
 assert.equal(at(1).char,0);assert.ok(at(9).char>.9);let last=at(0);for(let t=.1;t<9;t+=.1){const s=at(t);assert.ok(s.alpha>=last.alpha&&s.size>=last.size&&s.char>=last.char);last=s}
 // Același unghi de vedere: gri deschis la început, cărbune după 6 s.
 const fx=createFx(T,new T.Scene(),'high'),cam=new T.PerspectiveCamera();cam.position.set(-20,4,0)
 const state={x:0,y:0,z:0,a:0,speed:.6,velocity:.6,vx:.6,vz:0,burnout:true,corners:[1,-1].map(r=>({f:1.43,r:.77*r,grounded:true,slip:-1,lock:0,rub:14,surface:'asphalt'}))}
 const look=[];for(let i=0;i<480;i++){fx.drive(dt,state,{ground:zero,soil:()=>false});fx.update(dt,cam);if(i===50||i===470){let r=1,a=0;for(let k=0;k<fx.mesh.count;k++){r=Math.min(r,fx.paint[k*4]);a=Math.max(a,fx.paint[k*4+3])}look.push([r,a])}}
 assert.ok(look[0][0]>.4&&look[0][1]<.35,look[0]);assert.ok(look[1][0]<.2&&look[1][1]>.6,look[1])
})
test('cameră: A-D-A-D nu o clatină, virajul ținut o mișcă fără depășire',()=>{
 const sway=(steer,seconds)=>{
  flat.reset(0,0,0,50/3.6);const feel=createCameraFeel(),swing=damper(FOLLOW.chase);swing.snap(0)
  let last=0,peak=0,first=0
  for(let i=0;i<seconds*60;i++){
   flat.advance(dt,{thumbX:steer(i*dt),thumbY:.2,ArrowUp:true})
   const a=flat.state.a,rate=(a-last)/dt;last=a;const o=feel({speed:flat.state.velocity,yawRate:rate},dt)
   first=Math.max(first,Math.abs(o.side));if(i>90)peak=Math.max(peak,Math.abs(o.side))
  }
  return {peak,first}
 }
 const wiggle=sway(t=>.6*(Math.floor(t/.35)%2?1:-1),5),corner=sway(()=>.6,4)
 assert.ok(wiggle.peak<.05*corner.peak&&wiggle.first<.4*corner.peak,wiggle.peak+' / '+corner.peak) // build 106: 37%
 const d=damper(.34);d.snap(0);let top=0;for(let i=0;i<180;i++)top=Math.max(top,d.step(1,dt));assert.ok(top<=1.0001&&top>.99,top)
 const a=damper(.34),b=damper(.34);a.snap(0);b.snap(0);for(let i=0;i<60;i++)a.step(1,1/60);for(let i=0;i<30;i++)b.step(1,1/30);assert.ok(Math.abs(a.value-b.value)<.001,'independent de FPS')
 const tap=createCameraFeel();let peek=0;for(let i=0;i<60;i++)peek=Math.max(peek,Math.abs(tap({steer:i<15?1:0},dt).peek));assert.equal(peek,0,'o apăsare scurtă pe loc')
 assert.deepEqual(VIEW_NAMES,['near','far','roof','hood']);assert.equal(nextView('hood'),'near');assert.ok(VIEWS.near.back<7.85&&VIEWS.far.back>9)
})
test('semnalizare: niciodată singură; avariile merg oricând',()=>{
 const s=createSignals(),run=(n,o)=>{let on=0;for(let i=0;i<n;i++){s.step(dt,o);on+=s.state.left||s.state.right}return on}
 assert.equal(run(240,{steer:1,speed:-4}),0);assert.equal(run(240,{steer:1,speed:0,reversing:true}),0);assert.equal(run(240,{steer:1,speed:1}),0)
 assert.equal(run(240,{steer:.9,speed:10}),0,'nici la viraj strâns, din build 109')
 assert.deepEqual(Object.keys(TURN),['hz','crash'])
 s.toggle();assert.ok(run(120,{speed:-3,reversing:true})>0)
})
test('lichide: fiecare lovitură deschide circuitul ei; urme fixe ca număr, curățate la reset',()=>{
 const leaks=createLeaks(),hit=(o)=>leaks.impact({kind:'body',along:2.1,side:0,f:1,height:.4,speed:10,...o})
 hit({energy:.2});assert.ok(leaks.state.gas>0);assert.ok(FLUID_NAMES.every(n=>!leaks.leaking(n)),'doar freon')
 leaks.reset();hit({energy:.4,along:-2.1});assert.ok(!leaks.state.gas&&FLUID_NAMES.every(n=>!leaks.leaking(n)),'spatele nu curge')
 hit({energy:.9});assert.ok(FLUID_NAMES.every(leaks.leaking))
 const seen=[];for(let i=0;i<120*60;i++){const e=leaks.step(dt).engine;if(e!==seen.at(-1))seen.push(e)}
 assert.deepEqual(seen,['','amber','red']);assert.ok(leaks.state.steerLoss>.2&&leaks.state.steerLoss<=.3);assert.ok(leaks.state.steam>.5)
 const scene=new T.Scene(),stains=createStains(T,scene,'eco'),state={x:0,y:0,z:0,a:0,speed:10}
 const wet=createLeaks();wet.impact({kind:'body',energy:.9,along:2.1,f:1,height:.4,speed:15})
 const paint=stains.paint;for(let i=0;i<3000;i++){state.x+=10*dt;stains.drip(dt,state,wet,zero)}
 assert.equal(stains.count,STAIN_CAPACITY.eco);assert.equal(stains.paint,paint)
 const before=stains.count;state.speed=0;for(let i=0;i<200;i++)stains.drip(dt,state,wet,zero);assert.equal(stains.count,before)
 assert.ok(stains.mesh.instanceMatrix.array.every(Number.isFinite));stains.clear();assert.equal(stains.count,0);assert.equal(stains.mesh.count,0)
})
test('servodirecție: cu ulei pierdut mașina virează mai puțin; reset o repară',()=>{
 const turn=loss=>{flat.reset(0,0,0,8);flat.setSteerLoss(loss);for(let i=0;i<60;i++)flat.advance(dt,{thumbX:.6,thumbY:.2,ArrowUp:true});return Math.abs(flat.state.a)}
 const full=turn(0),less=turn(.3);assert.ok(less<.9*full&&less>.5*full,less+' / '+full)
})
test('portbagaj: se deschide lin la 65–72°, se blochează la impact în spate, reset îl închide',()=>{
 const h=createHatch(),deg=()=>h.state.angle*180/Math.PI
 assert.equal(h.toggle(),'open');let last=0;for(let i=0;i<90;i++){h.step(dt);assert.ok(deg()>=last-1e-9&&deg()-last<3);last=deg()}
 assert.ok(deg()>=65&&deg()<=72);assert.equal(h.toggle(),'close');for(let i=0;i<90;i++)h.step(dt);assert.equal(deg(),0)
 h.impact({kind:'body',along:2.1,energy:1});assert.ok(!h.state.jammed)
 h.impact({kind:'body',along:-2.1,energy:.7});h.step(dt);assert.equal(h.toggle(),'jammed');assert.ok(deg()>5&&deg()<12)
 h.reset();assert.ok(!h.state.jammed&&deg()===0)
 const taxi={x:0,z:0,u:1,w:0};assert.ok(nearHatch(-3.2,0,taxi)&&!nearHatch(3.2,0,taxi)&&!nearHatch(-8,0,taxi));assert.ok(HATCH.speed<=2/3.6)
})
test('bord: CHG la stânga, ECO până la 45%, PWR complet; oglinzi trase spre spate 18–26°',()=>{
 assert.equal(hybridCells(-1),-HYBRID.charge);assert.equal(hybridCells(HYBRID.ecoShare),HYBRID.eco);assert.equal(hybridCells(1),HYBRID.eco+HYBRID.power)
 const deg=MIRROR.sweep*180/Math.PI;assert.ok(deg>=18&&deg<=26)
 const g=mirrorParts(1).housing;g.computeBoundingBox();assert.ok(g.boundingBox.max.x<1.1,'carcasa stă aproape de ușă')
 const keys=CONTROLS.flatMap(([,rows])=>rows.flatMap(([k])=>k));for(const k of ['W','S','A','D','Spațiu','B','L','F','X','C','T','E','V','R','H','\\'])assert.ok(keys.includes(k),k)
 assert.ok(FX_TYPES.hub)
})
