// Build 112: configurația D (autoritate la volan, aderență, transfer), sunetul anvelopelor, Poligonul,
// frânele de pe butuc, mâinile șoferului, camera Ultra
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from './dist/three.module.min.js'
import {city} from './dist/jolt/city.mjs'
import {REFINED,REFINED_D,ackermann,steerLimit,slideLimit} from './dist/jolt/refined.mjs'
import {ZONES,PATCHES,KERBS,HUMPS,SKIDPAD,kerbsNear,groundAt,inPoligon,zone} from './dist/proving-ground.mjs'
import {height,paved,padSurface,roughAt,origin} from './dist/course.mjs'
import {texture,TEXTURES,tyreMix} from './dist/tyre-voice.mjs'
import {brakeParts,followWheel} from './dist/brake-parts.mjs'
import {speedLook,createSpeedLook} from './dist/speed-view.mjs'
import {TIMES,POINTS,createRig,movePose,within} from './dist/driver-rig.mjs'
import {BONES} from './dist/trevor.mjs'

const zero=()=>0,none=()=>[],yes=()=>true,h=1/60,K=180/Math.PI,file=p=>readFileSync(new URL(p,import.meta.url))
let ground='asphalt'
const car=await city({H:zero,surface:zero,bottom:zero,layer:zero,water:zero,lift:zero,inside:yes,inRoad:yes,walls:none,decks:none,material:()=>ground}),q=car.state
const start=(id,kmh,{aid='on',drive='normal',on='asphalt'}={})=>{ground=on;car.tune({refined:id==='C'?true:id});car.setMode('arcade');car.setAssist(aid);car.setDrive(drive);car.reset(0,0,0,kmh/3.6);for(let i=0;i<15;i++)car.advance(h,{cruise:kmh?.02+kmh*.002:0})}
const run=(s,keys,each)=>{for(let i=0;i<s*60;i++){car.advance(h,typeof keys==='function'?keys(i*h):keys);each?.(i*h)}}
const angle=()=>Math.abs(q.corners[0].steer+q.corners[2].steer)/2*K
const drift=()=>q.speed<2?0:Math.abs(Math.atan2(q.vz*Math.cos(q.a)-q.vx*Math.sin(q.a),Math.abs(q.vx*Math.cos(q.a)+q.vz*Math.sin(q.a))))*K

test('direcție: D ajunge la unghiul la care roțile din față alunecă, apăsarea scurtă rămâne fină',()=>{
 const hold=(id,v,s)=>{start(id,v);let top=0;run(s,{KeyD:1},()=>top=Math.max(top,angle()));return top}
 for(const v of [70,90,130]){const c=hold('C',v,2),d=hold('D',v,2);assert.ok(d>2.5*c&&d<26,`${v} km/h C ${c} D ${d}`);const tap=hold('D',v,.1),old=hold('C',v,.1);assert.ok(tap<old*1.35+.3,`apăsare ${v}: ${old} → ${tap}`)}
 assert.ok(slideLimit(25,1,REFINED_D)>steerLimit(25,1,REFINED)*2)
 const o=ackermann(.5,.6,REFINED_D,[0,0]);assert.ok(o[0]>o[1]&&o[0]-o[1]<.12,'roata din interior virează mai mult')
})
test('subvirare: volanul ținut prea mult lărgește traiectoria, slăbirea lui o strânge',()=>{
 start('D',90);const yaw=[],seen=[],mean=a=>a.reduce((x,y)=>x+y)/a.length;run(2.5,{KeyD:1},()=>{yaw.push(q.yawRate);seen.push(angle())})
 const peak=Math.max(...yaw),wide=mean(yaw.slice(75,120));assert.ok(seen[105]>13&&wide<peak*.75,`mai mult unghi, mai puțină rotire: ${peak} → ${wide}`)
 const push=yaw.at(-1),v=q.speed;run(.6,{thumbX:.35});assert.ok(angle()<9&&q.yawRate/q.speed>push/v*1.1,'mai puțin volan, mai mult viraj')
})
test('ridicarea piciorului și frâna în viraj strâng traiectoria, fără salt',()=>{
 const curve=keys=>{start('D',70);run(1.2,{thumbX:.35,cruise:.3});const before=q.yawRate/q.speed;run(.5,{thumbX:.35,...keys});return q.yawRate/q.speed/before}
 const steady=curve({cruise:.3}),lift=curve({}),brake=curve({KeyS:1,thumbY:-.35});assert.ok(lift>steady&&brake>steady,[steady,lift,brake]+'');assert.ok(brake<2.6)
})
test('frâna de mână rupe spatele în viraj; pe drept oprește fără să rotească',()=>{
 start('D',70);let c=0,d=0;run(3,t=>({KeyD:t<.8?1:0,Space:t>.3&&t<.8?1:0,cruise:.1}),()=>d=Math.max(d,drift()))
 start('C',70);run(3,t=>({KeyD:t<.8?1:0,Space:t>.3&&t<.8?1:0,cruise:.1}),()=>c=Math.max(c,drift()));assert.ok(d>8&&d>2*c,`C ${c} D ${d}`)
 start('D',50);run(1,{Space:1});assert.ok(Math.abs(q.a)*K<8)
})
test('VSC și TRC: pornite, reduse, oprite; oprite, mașina se poate pierde',()=>{
 const flick=aid=>{start('D',130,{aid,drive:'pwr'});let b=0,vsc=0;run(2.4,t=>t<.7?{KeyA:1}:t<1.1?{KeyD:1,KeyS:1}:{KeyD:1},()=>{b=Math.max(b,drift());vsc+=car.stability.vsc?1:0});return {b,vsc}}
 const on=flick('on'),off=flick('off');assert.ok(on.vsc>5&&off.vsc===0);assert.ok(on.b<20&&off.b>on.b*1.6,`${on.b} ${off.b}`);assert.equal(car.assistLevel,'off')
 const spin=aid=>{start('D',0,{aid,drive:'pwr',on:'wetAsphalt'});let s=0;run(1.5,{KeyW:1},()=>s=Math.max(s,...q.corners.map(c=>Math.abs(c.along||0))));return s}
 const off2=spin('off'),on2=spin('on');assert.ok(off2>1.5*on2&&off2<55,`patinarea se oprește la turația motoarelor: ${on2} ${off2} m/s`)
})
test('pornire, viteză maximă și frânare față de 111',()=>{
 const to=(id,v,drive)=>{start(id,0,{drive});let t=0;while(q.speed<v/3.6&&t<40){car.advance(h,{KeyW:1});t+=h}return t}
 const c=to('C',30,'pwr'),d=to('D',30,'pwr');assert.ok(d<c-.2,`0–30 PWR ${c} → ${d}`);assert.ok(to('D',30,'eco')>to('D',30,'normal')&&to('D',30,'normal')>d)
 const stop=id=>{start(id,100);const x=q.x;run(5,{KeyS:1});return q.x-x},a=stop('C'),b=stop('D');assert.ok(b<a-2&&b>38,`100–0 ${a} → ${b}`)
 start('D',170,{drive:'eco'});run(60,{KeyW:1});assert.ok(q.speed*3.6>178&&q.speed*3.6<182,'180 și în ECO: '+q.speed*3.6)
})
test('D la 30, 60 și 120 de cadre: aceeași mașină',()=>{
 const end=fps=>{start('D',80);for(let i=0;i<3*fps;i++){const t=i/fps;car.advance(1/fps,t<1?{KeyW:1}:t<2?{KeyD:1}:{KeyS:1})}return [q.x,q.z,q.speed]},a=end(60)
 for(const f of [30,120])end(f).forEach((v,i)=>assert.ok(Math.abs(v-a[i])<1.2,f+' '+i+' '+(v-a[i])))
})
test('Poligon: 16 zone numerotate, fiecare suprafață e aceeași pentru ochi, fizică și sunet',()=>{
 assert.deepEqual(ZONES.filter(z=>/^\d+$/.test(z.n)).map(z=>+z.n),Array.from({length:16},(_,i)=>i+1))
 for(const z of ZONES){const x=origin+(z.start?z.start[0]:0)+3,y=z.start?z.start[1]:z.z;assert.ok(inPoligon(x,y)&&paved(x,y),z.name)}
 for(const p of PATCHES){const x=origin+(p.x0+p.x1)/2,z=(p.z0+p.z1)/2;assert.equal(padSurface(x,z),p.surface);assert.equal(padSurface(origin+p.x0-.05,z),undefined);assert.equal(padSurface(x,p.z1+.05)===p.surface,false);assert.ok(REFINED.ground[p.surface],p.surface)}
 assert.ok(paved(origin+3000,zone('speed').z)&&height(origin+60,zone('hill').z)>1);for(const [x,up] of HUMPS)assert.ok(Math.abs(roughAt(origin+x,zone('bumps').z)-up)<.004)
 assert.equal(groundAt(origin+100,0),undefined);assert.equal(kerbsNear(origin+60,0).length,0)
})
test('borduri: solide, de 5, 10, 15 și 20 cm, cu muchie și rotunjite; mașina urcă pe ele',async()=>{
 assert.deepEqual([...new Set(KERBS.filter(k=>!k.long).map(k=>k.cm))],[5,10,15,20]);for(const cm of [5,10,15,20])assert.deepEqual(KERBS.filter(k=>k.cm===cm&&!k.long).map(k=>!!k.round).sort(),[false,true])
 const yard=await city({H:height,surface:height,bottom:height,layer:zero,water:zero,lift:zero,inside:inPoligon,inRoad:paved,walls:none,decks:kerbsNear,rough:roughAt,material:padSurface}),s=yard.state;yard.setMode('arcade');yard.tune({refined:'D'})
 const over=(k,z)=>{yard.reset(origin+k.x0-12,z,0,15/3.6);let up=0,roll=0;for(let i=0;i<240;i++){yard.advance(h,{cruise:.06});up=Math.max(up,s.y);roll=Math.max(roll,Math.abs(s.roll)*K)}return [up,roll]}
 const five=KERBS.find(k=>k.cm===5&&!k.round),ten=KERBS.find(k=>k.cm===10&&!k.round),mid=k=>(k.z0+k.z1)/2,a=over(five,mid(five)),b=over(ten,mid(ten)),c=over(ten,ten.z0-.05)
 assert.ok(b[0]-a[0]>.03&&b[1]<1.5,'ambele roți '+[a,b]);assert.ok(c[1]>2.5,'o roată '+c)
})
test('sunetul anvelopelor: texturi fără ton pur, evenimente diferite, derapajul spatelui nu e patinare',()=>{
 for(const name in TEXTURES){const x=texture(name);assert.ok(x.every(Number.isFinite));let best=0,all=0;const n=4096;for(let f=200;f<2600;f+=12){let a=0,b=0;for(let i=0;i<n;i++){const w=.5-.5*Math.cos(2*Math.PI*i/n),p=2*Math.PI*f*i/32000;a+=w*x[i+9000]*Math.cos(p);b+=w*x[i+9000]*Math.sin(p)}const e=a*a+b*b;all+=e;best=Math.max(best,e)}assert.ok(best/all<.35,name+' are un ton: '+best/all)}
 const wheel=(o={})=>({grounded:true,surface:'asphalt',load:3800,grip:.2,rub:0,along:0,slip:0,side:0,lock:0,heat:0,abs:false,f:1,r:.76,...o}),state=(f,r,v=15)=>({speed:v,velocity:v,vx:v,vz:0,a:0,corners:[wheel({...f,f:1.32}),wheel({...f,f:1.32,r:-.76}),wheel({...r,f:-1.38}),wheel({...r,f:-1.38,r:-.76})]})
 const pull=structuredClone(tyreMix(state({},{lock:1,rub:12,along:-12,slip:-1,grip:1,heat:9e3}))),burn=structuredClone(tyreMix(state({rub:9,along:9,slip:3,grip:1,heat:9e3},{},1))),calm=structuredClone(tyreMix(state({},{})))
 assert.ok(pull.rear.lock>.2&&pull.front.lock<.02&&pull.rear.spin<.05);assert.ok(burn.front.spin>.2&&burn.rear.spin<.02&&burn.front.lock<.05)
 for(const a of ['front','rear'])for(const k of ['scrub','squeal','skid','lock','spin'])assert.ok(calm[a][k]<.01,a+k)
})
test('discurile și etrierele vin de pe caroserie pe butuc și urmează roata',()=>{
 const layout=JSON.parse(file('./dist/prius/chef.json')),raw=file('./dist/prius/chef.bin'),buf=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length);let at=0,core=null;const hubs=[]
 for(const [panel,finish,n,num] of layout){const d=new Float32Array(buf,at,n*9);at+=n*36;const ix=new Uint32Array(buf,at,num);at+=num*4
  const pos=new Float32Array(n*3),col=new Float32Array(n*3);for(let i=0;i<n;i++)for(let j=0;j<3;j++){pos[3*i+j]=d[9*i+j];col[3*i+j]=d[9*i+6+j]}
  if(panel==='core'&&finish==='solid')core={pos,col,ix};if(panel.startsWith('wheel')){const b=new T.Box3().setFromArray(pos);hubs.push(b.getCenter(new T.Vector3()).toArray())}}
 const {body,brakes}=brakeParts(core.pos,core.col,core.ix,hubs);assert.equal(brakes.length,4);assert.equal(body.length+brakes.reduce((s,b)=>s+b.disc.length+b.fixed.length,0),core.ix.length)
 brakes.forEach((b,k)=>{assert.ok(b.disc.length>300&&b.fixed.length>900);const box=new T.Box3();for(const v of b.disc)box.expandByPoint(new T.Vector3().fromArray(core.pos,3*v));const c=box.getCenter(new T.Vector3());assert.ok(Math.hypot(c.y-hubs[k][1],c.z-hubs[k][2])<.002,'disc concentric cu roata')})
 const wheel=new T.Object3D(),knuckle=new T.Group(),disc=new T.Object3D();knuckle.add(disc);wheel.position.set(.75,.41,-1.35);wheel.rotation.set(5.1,-.58,.05,'YZX');followWheel({knuckle,disc},wheel);wheel.updateMatrixWorld();knuckle.updateMatrixWorld(true)
 disc.matrixWorld.elements.forEach((v,i)=>assert.ok(Math.abs(v-wheel.matrixWorld.elements[i])<1e-9,'discul = roata'));const axle=o=>new T.Vector3(1,0,0).transformDirection(o.matrixWorld);assert.ok(axle(knuckle).distanceTo(axle(wheel))<1e-9);assert.equal(knuckle.rotation.x,0,'etrierul nu se rotește')
})
test('mâinile: niciodată întinse după ceva de neatins, la 25, 50 și 100 % viteză',()=>{
 assert.equal(within(.5,.512),1);assert.equal(within(.7,.512),0)
 const bones={},root=new T.Group();for(const n in BONES){const [p,x,y,z]=BONES[n],b=new T.Bone(),f=p?BONES[p]:[0,0,0,0];b.position.set(x-f[1],y-f[2],z-f[3]);bones[n]=b;(p?bones[p]:root).add(b)}
 const rig=createRig(T,{root,bones,pose(){for(const s of ['L','R'])for(const n of ['arm','fore','hand'])bones[n+s].quaternion.identity()}},BONES),where=n=>new T.Vector3().setFromMatrixPosition(bones[n].matrixWorld)
 for(const rate of [.25,.5,1])for(const way of [1,-1]){
  for(let i=0;i<60;i++){rig.sit(h,{leaving:false});rig.settle('sit',h,.12)}
  let last=null,frame=0;for(let k=0;k<=1;k+=h*rate/(way>0?TIMES.out:TIMES.in)){
   rig.move(way,k,zero,0);rig.settle('move',h*rate);root.updateMatrixWorld(true);const m=movePose(way,k)
   if(way>0&&k>.6)assert.ok(rig.now.L<.02&&rig.now.R<.02,'în picioare, nimic nu mai e ținut')
   if(way>0&&k>.3&&k<.36)frame=Math.max(frame,rig.now.L);if(m.handR.wheel>.99&&rig.now.R>.99&&k>.12&&way<0)assert.ok(where('handR').distanceTo(new T.Vector3(...POINTS.steeringWheelCenter))<.27)
   const p=where('handL');if(last&&k>.05)assert.ok(p.distanceTo(last)/(h*rate)<9,`${way} ${k} ${p.distanceTo(last)/(h*rate)}`);last=p
  }
  if(way>0)assert.ok(frame>.9,'se ține de rama ușii')
 }
})
test('Ultra: începe mai devreme, obiectivul răspunde la pedale, celelalte moduri fără aceste efecte',()=>{
 const at=(kmh,mode)=>speedLook(kmh/3.6,{mode,view:'near'},{});for(const v of [80,120,170])assert.ok(at(v,'ultra').blur>1.4*at(v,'intense').blur&&at(v,'ultra').fov>at(v,'intense').fov);assert.equal(at(40,'ultra').blur,0)
 for(const m of ['natural','cinematic','intense'])assert.ok(!(at(170,m).colour+at(170,m).dark+at(170,m).kick));const off=speedLook(45,{mode:'ultra',calm:true},{});assert.equal(off.blur+off.fov+off.colour+off.dark,0)
 const lens=along=>{const s=createSpeedLook();let r;for(let i=0;i<90;i++)r=s.step(25,{mode:'ultra',view:'near',along},h);return r.fov};assert.ok(lens(3)>lens(0)+1.5&&lens(-8)<lens(0)-1.5)
})
