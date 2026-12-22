// Camera, particule și sunet de rulare: limite, legătura cu telemetria reală și densitatea fumului.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from './dist/three.module.min.js'
import {city} from './dist/jolt/city.mjs'
import {createCameraFeel,lookHeading} from './dist/camera-feel.mjs'
import {createFx,FX_TYPES,FX_CAPACITY} from './dist/fx.mjs'
import {roadMix,roadAudio,bandLevel,PUMP} from './dist/road-audio.mjs'
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})}
// Particulele folosesc Math.random; o sămânță fixă (FX_SEED) face testele repetabile.
let seed=+process.env.FX_SEED||4137
Math.random=()=>(seed=seed*16807%2147483647)/2147483647
const zero=()=>0,dt=1/60,ground={ground:zero,soil:()=>false}
const make=(o={})=>city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,inRoad:()=>true,walls:()=>[],decks:()=>[],lift:zero,...o})
const make3D=(q='high')=>createFx(T,new T.Scene(),q)
// Opacity actually seen through the cloud: composite every particle a view ray crosses.
function opacity(fx,cam){
 const m=new T.Matrix4(),pos=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3(),list=[]
 for(let i=0;i<fx.mesh.count;i++){fx.mesh.getMatrixAt(i,m);m.decompose(pos,q,s);list.push([pos.clone(),s.x/2,fx.paint[i*4+3]])}
 const profile=r=>{const k=[[0,1],[.3,.72],[.6,.28],[.85,.05],[1,0]];for(let i=1;i<k.length;i++)if(r<k[i][0])return k[i-1][1]+(k[i][1]-k[i-1][1])*(r-k[i-1][0])/(k[i][0]-k[i-1][0]);return 0}
 let worst=0
 for(const [aim] of list){
  const ray=new T.Ray(cam.position,aim.clone().sub(cam.position).normalize())
  let clear=1
  for(const [p,r,a] of list)clear*=1-a*profile(ray.distanceToPoint(p)/r)
  worst=Math.max(worst,1-clear)
 }
 return worst
}
function follow(fx,car,keys,seconds,each){
 const cam=new T.PerspectiveCamera()
 for(let t=0;t<seconds;t+=dt){
  car.advance(dt,keys);const q=car.state
  cam.position.set(q.x-8*Math.cos(q.a),3.9,q.z-8*Math.sin(q.a));cam.lookAt(q.x,.8,q.z)
  fx.drive(dt,q,ground);fx.update(dt,cam);each?.(q,cam)
 }
 return cam
}
test('camera: FOV, distanță, înclinare și vibrație limitate; revine la zero; fără NaN',()=>{
 const feel=createCameraFeel();let o
 for(let i=0;i<300;i++){o=feel({speed:40,accel:7,yawRate:.8,roughness:1,abs:true},dt);assert.ok(Math.abs(o.shakeX)<.03&&Math.abs(o.shakeY)<.05)}
 assert.ok(o.fov>7&&o.fov<11&&o.back<1.4&&o.side>2&&o.side<4&&o.lean<0&&o.lean>-.06)
 for(let i=0;i<400;i++)o=feel({speed:0},dt)
 assert.ok(o.side===0&&o.lean===0&&Math.abs(o.fov)<.05)
 for(const v of Object.values(feel({speed:NaN,accel:Infinity,yawRate:NaN,roughness:NaN},NaN)))assert.ok(Number.isFinite(v))
})
test('camera: ABS sub 15% din vibrația build-ului 105, iar „mișcare redusă” o oprește',()=>{
 const feel=createCameraFeel();let peak=0
 for(let i=0;i<60;i++)peak=Math.max(peak,Math.abs(feel({speed:15,abs:true},dt).shakeY))
 // Build 105 avea 12 mm; cerința din 106 este sub 10–15%.
 assert.ok(peak>.0005&&peak<.0018,peak)
 for(let i=0;i<60;i++){const o=feel({speed:15,abs:true,yawRate:.5,roughness:1,calm:true},dt);assert.ok(!o.shakeX&&!o.shakeY&&!o.lean&&!o.vignette)}
})
test('camera: la întoarcere completă privirea nu se răsucește spre cameră',()=>{
 let last=lookHeading(0,-Math.PI)
 for(let a=-Math.PI;a<=Math.PI;a+=.01){const h=lookHeading(0,a);assert.ok(Math.abs(h)<=.8&&Math.abs(h-last)<.02);last=h}
})
test('fum: opacitate per particulă în limita 0,08–0,22, mai rar pe eco',()=>{
 for(const type of ['tyre','burnout','dust','steam'])assert.ok(FX_TYPES[type].alpha>=.08&&FX_TYPES[type].alpha<=.22,type)
 assert.ok(FX_CAPACITY.eco<FX_CAPACITY.medium&&FX_CAPACITY.medium<FX_CAPACITY.high)
})
test('mers normal, viraj lin și frânare lină: fără fum și fără pompă ABS',async()=>{
 const car=await make(),fx=make3D()
 for(const [speed,keys] of [[14,{ArrowUp:true}],[11,{ArrowUp:true,thumbX:.35,thumbY:.3}],[14,{ArrowDown:true,thumbY:-.35}]]){
  car.reset(0,0,0,speed);follow(fx,car,{},.4);fx.clear()
  let loud=0
  follow(fx,car,keys,1.5,q=>{loud=Math.max(loud,roadMix(q).pump);assert.equal(fx.mesh.count,0,JSON.stringify(keys))})
  assert.equal(loud,0,JSON.stringify(keys))
 }
})
test('frânare cu ABS: fum subțire și pompă discretă; se risipește repede',async()=>{
 const car=await make(),fx=make3D()
 car.reset(0,0,0,25);let seen=0,worst=0,pump=0
 const cam=follow(fx,car,{ArrowDown:true},2,(q,c)=>{seen=Math.max(seen,fx.mesh.count);worst=Math.max(worst,opacity(fx,c));pump=Math.max(pump,roadMix(q).pump)})
 assert.ok(seen>3,'particule '+seen);assert.ok(worst>.12&&worst<.35,'opacitate '+worst)
 assert.ok(pump>.025&&pump<.05,pump) // sub motorul la croazieră (0,065 RMS)
 for(let i=0;i<80;i++)fx.update(dt,cam)
 assert.equal(fx.mesh.count,0)
})
test('frână de mână: fumul vine doar de la roțile din spate și rămâne transparent',async()=>{
 const car=await make(),fx=make3D()
 car.reset(0,0,0,16);let worst=0,seen=0
 follow(fx,car,{Space:true},1.6,(q,c)=>{seen=Math.max(seen,fx.mesh.count);worst=Math.max(worst,opacity(fx,c))
  for(const c of q.corners)if(c.f>0)assert.ok(c.lock<.3)})
 assert.ok(seen>8,'particule '+seen);assert.ok(worst>.2&&worst<.5,'opacitate '+worst)
})
// Valorile de jos cer ca fumul să se și vadă, nu doar să existe.
test('patinare pe loc: norul crește, dar mașina se vede prin el',()=>{
 const fx=make3D(),cam=new T.PerspectiveCamera();cam.position.set(-8,3.9,0);cam.lookAt(0,.8,0)
 const state={x:0,y:0,z:0,a:0,speed:.3,velocity:.3,vx:0,vz:0,corners:[1,-1].map(r=>({f:1.43,r:.77*r,grounded:true,slip:-1,lock:0,rub:20,surface:'asphalt'}))}
 let early=0,worst=0
 for(let i=0;i<300;i++){fx.drive(dt,state,ground);fx.update(dt,cam);if(i===15)early=opacity(fx,cam);worst=Math.max(worst,i%5?0:opacity(fx,cam))}
 assert.ok(worst>early&&worst<.6,early+' → '+worst)
})
test('praf doar pe pământ, abur doar la radiator spart, scântei doar la impact',()=>{
 const fx=make3D(),cam=new T.PerspectiveCamera(),state={x:0,y:0,z:0,a:0,speed:12,velocity:12,vx:12,vz:0,corners:[1,3,0,2].map(i=>({i,f:i<2?1.43:-1.43,r:i%2?-.77:.77,grounded:true,slip:0,lock:0,rub:0,surface:'grass'}))}
 const run=(o={})=>{fx.clear();for(let i=0;i<60;i++){fx.drive(dt,state,{...ground,...o});fx.update(dt,cam)}return fx.mesh.count}
 assert.equal(run(),0,'trotuar');assert.ok(run({soil:()=>true})>4)
 const [r,,b]=fx.paint;assert.ok(r>b*1.8,'maroniu-gălbui')
 assert.ok(run({steam:1})>3)
 fx.clear();fx.impact({kind:'landing',energy:1,f:0,r:0},state);assert.equal(fx.update(dt,cam),0)
 fx.impact({kind:'body',energy:.8,f:1,r:0},state);assert.ok(fx.update(dt,cam)>10)
 fx.mesh.instanceMatrix.array.forEach(v=>assert.ok(Number.isFinite(v)))
})
test('particule: memorie fixă și densitate independentă de FPS',()=>{
 const cam=new T.PerspectiveCamera(),state={x:0,y:0,z:0,a:0,speed:15,velocity:15,vx:15,vz:0,corners:[{f:1,r:1,grounded:true,slip:.9,lock:1,surface:'asphalt'}]}
 const steady=h=>{const fx=make3D(),paint=fx.paint;let sum=0,n=0;for(let t=0;t<12;t+=h){fx.drive(h,state,ground);fx.update(h,cam);if(t>2){sum+=fx.mesh.count;n++}}assert.equal(fx.paint,paint);return sum/n}
 const a=steady(1/60),b=steady(1/20);assert.ok(Math.abs(a-b)<a*.2,a+' '+b)
 const fx=make3D('eco');for(let i=0;i<999;i++)fx.emit('tyre',0,0,0);assert.ok(fx.update(dt,cam)<=FX_CAPACITY.eco)
})
function fakeAudio(){
 const param=()=>({value:0,setTargetAtTime(v){assert.ok(Number.isFinite(v));this.value=v},setValueAtTime(v){this.value=v},exponentialRampToValueAtTime(){},linearRampToValueAtTime(v){this.value=v},cancelScheduledValues(){}})
 const audio={sampleRate:48000,currentTime:1,state:'running',sources:0,destination:{}}
 const node=o=>({connect:d=>d,disconnect(){},...o})
 audio.createBuffer=(c,n)=>{const d=new Float32Array(n);return {length:n,getChannelData:()=>d}}
 audio.createBufferSource=()=>{audio.sources++;return node({playbackRate:param(),start(){},stop(){}})}
 audio.createOscillator=()=>node({frequency:param(),start(){},stop(){}})
 audio.createBiquadFilter=()=>node({frequency:param(),Q:param()})
 audio.createGain=()=>node({gain:param()})
 return audio
}
test('sunet: noduri fixe la rulare, bătaie de suspensie la denivelare, impact stratificat',()=>{
 const audio=fakeAudio(),road=roadAudio(audio,{}),fixed=audio.sources
 const state={speed:12,velocity:12,a:0,vx:12,vz:0,corners:[{grounded:true,lock:.1,slip:.1,abs:true,travel:.2}]}
 for(let i=0;i<120;i++){audio.currentTime+=dt;state.corners[0].travel=.2+.02*Math.sin(i/8);road.update(state,'asphalt',dt)}
 assert.equal(audio.sources,fixed,'legănarea normală nu bate')
 // Build 112: o lovitură are patru părți (anvelopă, amortizor, caroserie ×2), nu două; 111 rămâne la două.
 state.corners[0].travel-=.06;road.update(state,'asphalt',dt);assert.equal(audio.sources,fixed+4)
 road.update(null,'asphalt',dt);road.impact(.02);assert.equal(audio.sources,fixed+4)
 road.impact(.9);assert.equal(audio.sources,fixed+7)
})
test('sunet: blocarea și derapajul nu scot niciun scârțâit; pompa e joasă și discretă',()=>{
 const corner={grounded:true,lock:1,slip:.9,rub:15,abs:false,surface:'asphalt'}
 const state={speed:12,velocity:9,a:0,vx:9,vz:8,corners:[corner,corner,corner,corner]},still={...state,corners:[]}
 assert.deepEqual(roadMix(state),roadMix(still))
 assert.ok(PUMP.hz.every(f=>f>=85&&f<=160)&&PUMP.lowpass<=300&&PUMP.rate[0]>=10&&PUMP.rate[1]<=14)
 // Pompa cere pedala apăsată, nu doar o supapă care lucrează.
 const pump=n=>roadMix({...state,pedal:1,corners:Array(n).fill({...corner,abs:true})}).pump
 assert.ok(pump(0)===0&&pump(1)>0&&pump(4)<=.045)
 assert.ok(roadMix({...state,scrapes:[{power:1}]}).scrape<=.04)
})
test('sunet: suprafețele se disting, vântul crește, nivelul filtrului e compensat',()=>{
 const s=(speed,o={})=>({speed,velocity:speed,a:0,vx:speed,vz:0,corners:[],...o})
 assert.equal(roadMix(s(12)).rumble,0)
 assert.ok(roadMix(s(12),'grass').rumble>roadMix(s(12),'paving').rumble)
 assert.equal(roadMix(s(7)).wind,0);assert.ok(roadMix(s(13)).wind>0&&roadMix(s(13)).wind<.02);assert.ok(roadMix(s(35)).wind>.04)
 assert.ok(Object.values(roadMix(null)).every(Number.isFinite))
 // Zgomot filtrat numeric, biquad band-pass: nivelul calculat trebuie să fie cel real.
 const rate=48000,f=760,q=14,w=2*Math.PI*f/rate,al=Math.sin(w)/2/q,a0=1+al
 let x1=0,x2=0,y1=0,y2=0,sum=0,seed=99;const n=rate*8
 for(let i=0;i<n;i++){seed=seed*16807%2147483647;const x=seed/1073741824-1,y=(al*(x-x2)+2*Math.cos(w)*y1-(1-al)*y2)/a0;x2=x1;x1=x;y2=y1;y1=y;sum+=y*y}
 assert.ok(Math.abs(Math.sqrt(sum/n)/bandLevel(f,q,rate)-1)<.1)
})
