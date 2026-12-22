import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from './dist/three.module.min.js'
import {city} from './dist/jolt/city.mjs'
import {createCameraFeel,tunnel} from './dist/camera-feel.mjs'
import {createLights,createContact,inBeam,cutoff,lowBeam,highBeam,reach,installBeam,ECE,AUTO} from './dist/lighting-rig.mjs'
import {createSignals,engineLight,dashGear,powerShare,dialAngle,TURN} from './dist/dash-cluster.mjs'
import {mirrorParts,MIRROR,skin} from './dist/prius-mirror.mjs'
import {bodyEnvelopeY,WIND} from './dist/body-wind.mjs'
import {createFx,FX_TYPES} from './dist/fx.mjs'

globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})}
const zero=()=>0,dt=1/60
let surface='asphalt'
const car=await city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,inRoad:()=>true,walls:()=>[],decks:()=>[],lift:zero,material:()=>surface})

test('ABS: pe uscat, frâna până la 70% nu îl pornește; pe ud, iarbă și gheață intră mai ușor',()=>{
 const onset=(kind,pedal)=>{
  surface=kind;car.reset(0,0,0,70/3.6)
  let frames=0
  for(let i=0;i<150&&car.state.speed>5;i++){car.advance(dt,{ArrowDown:true,thumbY:pedal});if(car.state.absActive)frames++}
  surface='asphalt';return frames
 }
 for(const pedal of [.3,.5,.7])assert.equal(onset('asphalt',pedal),0,'uscat '+pedal)
 assert.ok(onset('asphalt',1)>10)
 assert.ok(onset('ice',.5)>10);assert.ok(onset('grass',.7)>10);assert.ok(onset('wetAsphalt',.9)>10)
})
test('burnout: față în gol, spate blocat, târâre stabilă 1,5–4,5 km/h',()=>{
 for(const mode of ['arcade','balanced','sim']){
  car.setMode(mode);car.reset(0,0,0,0)
  let top=0
  for(let i=0;i<1200;i++){
   car.advance(dt,{Space:true,ArrowUp:true})
   const kmh=car.state.velocity*3.6,[fl,rl,fr,rr]=car.state.corners
   top=Math.max(top,kmh)
   if(i>240){
    assert.ok(kmh>1.5&&kmh<4.5,mode+' '+kmh)
    assert.ok(fl.rub>6&&fr.rub>6,mode)
   }
  }
  assert.ok(Math.abs(car.state.a)<.05,mode)
  // Fără impuls fals: la eliberarea accelerației mașina se oprește singură.
  for(let i=0;i<60;i++)car.advance(dt,{Space:true})
  assert.ok(Math.abs(car.state.velocity)<.1,mode)
 }
 car.setMode('arcade')
})
test('cameră: viraje alternate la 20/60/100 km/h, poziția desenată nu sare la cadre neregulate',()=>{
 for(const kmh of [20,60,100]){
  car.reset(0,0,0,kmh/3.6)
  let raw=0,smooth=0,yaw=0,last=null,t=0
  for(let i=0;i<900;i++){
   const step=[1/144,1/144,1/75,1/60,1/50][i*7%5];t+=step
   car.advance(step,{thumbX:.4*Math.sign(Math.sin(t*2)),thumbY:.3,ArrowUp:true})
   const q=car.state,v=q.view
   if(last&&i>60){
    const d=(p,o)=>Math.hypot(p.x-o.x,p.z-o.z)/step
    smooth=Math.max(smooth,Math.abs(d(v,last.view)-q.speed)/q.speed)
    raw=Math.max(raw,Math.abs(d(q,last)-q.speed)/q.speed)
    yaw=Math.max(yaw,Math.abs(v.a-last.view.a)/step)
   }
   last={x:q.x,z:q.z,view:{x:v.x,z:v.z,a:v.a}}
  }
  assert.ok(raw>.5,'poziția brută sare: '+raw)
  assert.ok(smooth<.08,kmh+' '+smooth)
  assert.ok(yaw<2,kmh+' '+yaw)
 }
})
test('cameră: tunel de viteză 4° → 10° cu vinietă, privire în curbă doar pe loc',()=>{
 assert.equal(tunnel(0).fov,0);assert.equal(tunnel(55/3.6).vignette,0)
 assert.ok(Math.abs(tunnel(60/3.6).fov-4)<.1);assert.ok(Math.abs(tunnel(50).fov-10)<.01);assert.ok(Math.abs(tunnel(50).vignette-.28)<.001)
 let last=0;for(let v=0;v<60;v+=.5){const {fov}=tunnel(v);assert.ok(fov>=last&&fov-last<.6);last=fov}
 const run=(o,n=120)=>{const f=createCameraFeel();let r;for(let i=0;i<n;i++)r=f(o,dt);return {...r}}
 const deg=run({steer:1}).peek*180/Math.PI
 assert.ok(deg>3&&deg<8,deg);assert.ok(run({steer:-1}).peek<0)
 assert.equal(run({steer:1,gas:true}).peek,0);assert.equal(run({steer:1,speed:3}).peek,0)
 assert.equal(run({speed:50,calm:true}).vignette,0)
})
test('faruri ECE: linie joasă la stânga, rampă de 15° la dreapta, margine clară',()=>{
 assert.equal(cutoff(-.3),ECE.drop);assert.equal(cutoff(-.01),ECE.drop)
 assert.ok(Math.abs((cutoff(.2)-cutoff(.1))/.1-Math.tan(15*Math.PI/180))<1e-9)
 assert.equal(cutoff(.9),ECE.drop+ECE.step)
 for(const x of [-.2,0,.2]){
  assert.ok(lowBeam(x,cutoff(x)-.02)>20*lowBeam(x,cutoff(x)+.02),x)
  assert.ok(lowBeam(x,cutoff(x)-.02)>lowBeam(x,cutoff(x)-.2),x)
 }
 assert.ok(lowBeam(.15,.01)>10*lowBeam(-.15,.01),'mai sus la dreapta')
 assert.ok(highBeam(0,.15)>10*lowBeam(0,.15),'faza lungă urcă pe fațade')
 assert.equal(reach(48,0),0);assert.ok(reach(35,0)>.05);assert.ok(reach(95,1)>.03);assert.equal(reach(120,1),0)
 const chunk={...T.ShaderChunk};assert.ok(installBeam(chunk))
 assert.equal(chunk.lights_pars_begin.split('void getSpotLightInfo(').length,2)
 assert.ok(chunk.lights_pars_begin.includes('uniform HemisphereLight'))
})
test('moduri faruri: AUTO, flash, trafic și histerezis',()=>{
 const l=createLights(),run=(s,o)=>{for(let i=0;i<s*60;i++)l.step(dt,o)},night={hour:2,speed:14}
 assert.deepEqual([l.cycle(),l.cycle(),l.cycle(),l.cycle()],['off','low','high','auto'])
 run(1,{hour:0});assert.ok(!l.state.on)
 l.step(dt,{hour:0,flash:true});assert.ok(l.state.on&&l.state.high)
 l.step(dt,{hour:0});assert.ok(!l.state.on)
 run(.4,night);assert.ok(l.state.on&&!l.state.high);run(.5,night);assert.ok(l.state.high)
 l.step(dt,{...night,vehicle:true});assert.ok(!l.state.high,'revine imediat la întâlnire')
 run(1,night);run(1,{...night,speed:30/3.6});assert.ok(l.state.high,'histerezis')
 run(1,{...night,speed:7});assert.ok(!l.state.high);run(1,{...night,speed:9});assert.ok(!l.state.high)
 run(1,{...night,posts:AUTO.posts+2});assert.ok(!l.state.high)
 assert.ok(inBeam(60,3,1,0)&&!inBeam(-20,0,1,0)&&!inBeam(20,30,1,0))
})
test('far pe o singură prindere: pâlpâie; fără prinderi e stins',()=>{
 let seed=7;const c=createContact(()=>(seed=seed*16807%2147483647)/2147483647)
 let dark=0,lit=0,sparks=0
 for(let i=0;i<1200;i++){const v=c.step(dt,1,.5);if(v<.3)dark++;if(v>.6)lit++;if(c.state.spark)sparks++}
 assert.ok(dark>100&&lit>100&&sparks>0)
 assert.equal(c.step(dt,0),0);assert.equal(c.step(dt,3),1)
 for(let i=0;i<100;i++)assert.equal(c.step(dt,1,0,true),.55)
})
test('semnalizare din taste, avarii și martor motor',()=>{
 const s=createSignals(),run=(n,o)=>{const r=[];for(let i=0;i<n;i++){s.step(dt,o);r.push([s.state.left,s.state.right])}return r}
 assert.ok(run(60,{steer:.3}).every(([l,r])=>!l&&!r))
 // Build 109: semnalizarea e doar manuală; volanul nu mai contează.
 run(280,{steer:.8,speed:6});assert.equal(s.state.side,0);s.turn(1)
 const on=run(240,{steer:-.8,speed:6});assert.equal(s.state.side,1);assert.ok(on.every(([l])=>!l))
 let flashes=0;for(let i=1;i<on.length;i++)if(on[i][1]&&!on[i-1][1])flashes++
 assert.ok(Math.abs(flashes/4-TURN.hz)<=.3,flashes)
 run(60,{steer:0});assert.equal(s.state.side,1,'rămâne până o oprește șoferul');assert.equal(s.turn(1),0)
 s.toggle();assert.ok(run(60,{}).every(([l,r])=>l===r));s.toggle()
 assert.ok(run(60,{}).every(([l,r])=>!l&&!r))
 s.step(dt,{damage:.7});assert.ok(s.state.hazard);s.toggle();run(30,{damage:.7});assert.ok(!s.state.hazard,'rămâne oprit de șofer')
 assert.deepEqual([0,.24,.25,.64,.65].map(d=>engineLight(d)),['','','amber','amber','red']);assert.equal(engineLight(0,true),'amber')
 assert.deepEqual([dashGear({}),dashGear({reversing:true}),dashGear({mode:'B'}),dashGear({rest:3}),dashGear({overturned:true})],['D','R','B','P','N'])
 assert.ok(powerShare({regen:1,power:-20e3})<0&&powerShare({regen:0,power:90e3})>.9&&powerShare(null)===0)
 assert.deepEqual([dialAngle(0),dialAngle(3000),dialAngle(9000)],[-122,0,122])
})
test('oglinzi: picior pe ușă sub geam, braț la 38–48°, simetrice',()=>{
 const [a,b]=[MIRROR.foot,MIRROR.joint],angle=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI
 assert.ok(angle>38&&angle<48,angle);assert.ok(b[2]>a[2],'spre spate');assert.ok(a[1]<.96,'sub linia geamului')
 assert.ok(Math.abs(a[0]-skin(a[1]))<.03,'pivotul e la tabla ușii')
 const left=mirrorParts(-1),right=mirrorParts(1)
 for(const name in right){
  const l=left[name],r=right[name];for(const g of [l,r])g.computeBoundingBox()
  assert.ok(Math.abs(l.boundingBox.min.x+r.boundingBox.max.x)<1e-6,name)
  assert.ok([...r.attributes.normal.array].every(Number.isFinite),name)
 }
 assert.ok(right.glass.attributes.normal.getZ(0)>.9,'oglinda privește spre spate')
})
test('abur: ocolește profilul caroseriei, se rupe după hayon și nu trece de 0,18',()=>{
 assert.ok(FX_TYPES.steam.alpha<=.18);assert.equal(bodyEnvelopeY(1.2,0),0)
 assert.ok(bodyEnvelopeY(0,0)>1.4&&bodyEnvelopeY(0,1.8)<1&&bodyEnvelopeY(0,1.9,.8)>bodyEnvelopeY(0,1.9)+.5)
 const scene=new T.Scene(),fx=createFx(T,scene,'high'),cam=new T.PerspectiveCamera();cam.position.set(-9,3,0)
 for(const hood of [0,.7]){
  fx.clear();let seen=0,x=0
  const state={x:0,y:0,z:0,a:0,speed:12,velocity:12,vx:12,vz:0,clock:0,corners:[],scrapes:[]},m=new T.Matrix4()
  for(let i=0;i<240;i++){
   x+=12*dt;state.x=x;state.clock+=dt;cam.position.x=x-9
   fx.drive(dt,state,{ground:()=>0,soil:()=>null,steam:1,hood});fx.update(dt,cam)
   for(let n=0;n<fx.mesh.count;n++){
    fx.mesh.getMatrixAt(n,m);const px=m.elements[12]-x,y=m.elements[13],pz=m.elements[14],top=bodyEnvelopeY(pz,px,hood)
    if(top){seen++;assert.ok(y>=top+WIND.gap*.9,[px,y,top].join())}
   }
  }
  assert.ok(seen>200,seen)
 }
})
