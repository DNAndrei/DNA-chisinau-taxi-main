// Build 111: configurația C, drumul de referință, camera, senzația de viteză, sunetul, șoferul
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from './dist/three.module.min.js'
import {city} from './dist/jolt/city.mjs'
import {TESTS,createTrack,value} from './dist/test-track.mjs'
import {CONFIGS,DEFAULT_CONFIG,configById,checkSetup} from './dist/calibration.mjs'
import {roughAt,origin,roadSurface,PARTS,ROAD} from './dist/road-texture.mjs'
import {height} from './dist/course.mjs'
import {brush} from './dist/jolt/refined.mjs'
import {speedFov,speedLook,createSpeedLook,FOV,MODES} from './dist/speed-view.mjs'
import {createRoadCamera} from './dist/camera-feel.mjs'
import {roadMix,ROLL} from './dist/road-audio.mjs'
import {PLACES} from './dist/audio-place.mjs'
import {priusMix} from './dist/hybrid.mjs'
import {POINTS,STAND,reach,grips,movePose,createRig} from './dist/driver-rig.mjs'
import {BONES} from './dist/trevor.mjs'

const text=p=>readFileSync(new URL(p,import.meta.url),'utf8'),zero=()=>0,none=()=>[],yes=()=>true,h=1/60
const make=(H=zero,rough=null)=>city({H,surface:H,bottom:H,rough,layer:zero,water:zero,lift:zero,inside:yes,inRoad:yes,walls:none,decks:none,material:()=>'asphalt'})
const C=configById('C').setup,track=await createTrack(city)
const results=Object.fromEntries(['A','C'].map(id=>[id,track.runAll(configById(id))])),of=(id,t,v)=>value(results[id],t,v)

// Build 112 adaugă D (implicită) lângă C, care rămâne Build 111 neschimbat.
test('A, B, C, D: A nu are reglaje, C e Build 111',()=>{
 assert.deepEqual(CONFIGS.map(c=>c.id),['A','B','C','D']);assert.equal(DEFAULT_CONFIG,'D');assert.deepEqual(configById('C').setup,{refined:true});assert.equal(configById('A').setup,null)
 assert.deepEqual(checkSetup({refined:true}),{refined:true});assert.match(text('dist/index.html'),/id="chassisPick"/)
})
test('C: caroseria se mișcă, dar rămâne stabilă',()=>{
 assert.ok(of('A','radius','roll')<.3);const roll=of('C','radius','roll');assert.ok(roll>2.2&&roll<4.5,'ruliu '+roll)
 assert.ok(of('C','radius','lateral')<9);assert.ok(of('C','kerb','vertical')<4);assert.ok(Math.abs(of('C','lane-change','overshoot'))<.2)
 assert.ok(Math.abs(of('C','split-right','yaw'))<12);assert.ok(of('C','recovery','back')<2)
 for(const r of results.C)for(const v of r.values)assert.ok(v.value===null||Number.isFinite(v.value))
})
test('C: oprire fără smucitură, motorul nu pornește întruna, pornirea păstrează ritmul',()=>{
 assert.ok(of('C','gentle','last')<3&&of('A','gentle','last')>15);assert.ok(of('C','50-0','last')<4)
 assert.ok(of('C','hold-50','ice')<=2&&of('A','hold-50','ice')>20);assert.ok(Math.abs(of('C','0-50','time')-of('A','0-50','time'))<.3)
})
test('C: apăsare scurtă de frână blândă, apăsare lungă sau Shift frână plină, creep și oprire ținută',async()=>{
 const car=await make(),q=car.state;car.setMode('arcade');car.tune(C)
 const tap=(ms,keys)=>{car.reset(0,0,0,50/3.6);for(let i=0;i<30;i++)car.advance(h,{cruise:.05});let p=0,l=q.velocity;for(let i=0;i<60;i++){car.advance(h,i*h*1000<ms?keys:{});p=Math.max(p,(l-q.velocity)/h);l=q.velocity}return p}
 const short=tap(100,{KeyS:1}),long=tap(600,{KeyS:1});assert.ok(short<4&&short>1,'scurt '+short);assert.ok(long>8.5,'lung '+long)
 car.reset(0,0,0,0);for(let i=0;i<480;i++)car.advance(h,i<8?{KeyW:1}:{});const crawl=q.velocity*3.6;assert.ok(crawl>4&&crawl<8,'creep '+crawl)
 for(let i=0;i<120;i++)car.advance(h,{KeyS:1});const x=q.x;for(let i=0;i<180;i++)car.advance(h,{});assert.ok(Math.abs(q.x-x)<.01,'stă pe loc după frână')
})
test('C se retrage complet: A rămâne mașina din 110',async()=>{
 const a=await make(),b=await make(),keys=i=>({KeyW:i%220<130,KeyS:i%220>180,KeyD:i%90<25,KeyA:i%90>70})
 for(const c of [a,b])c.setMode('arcade');b.tune(C)
 // Amândouă merg înainte: o mașină care n-a mers niciodată pornește altfel după reset, și în 110.
 for(const c of [a,b])for(let i=0;i<90;i++)c.advance(h,keys(i))
 b.tune(null)
 for(const c of [a,b])c.reset(0,0,0,8);for(let i=0;i<600;i++){a.advance(h,keys(i));b.advance(h,keys(i))}
 assert.ok(Math.hypot(a.state.x-b.state.x,a.state.z-b.state.z)<1e-9)
})
test('C: aceeași mașină la 30, 60 și 120 de cadre',async()=>{
 const end=[];for(const hz of [30,60,120]){const car=await make();car.setMode('arcade');car.tune(C);car.reset(0,0,0,12);for(let i=0;i<4*hz;i++)car.advance(1/hz,{KeyW:i<2*hz,KeyD:i>=2*hz&&i<3*hz});end.push(car.state)}
 for(const e of end)assert.ok(Math.hypot(e.x-end[1].x,e.z-end[1].z)<.7,JSON.stringify([e.x,e.z]))
})
test('anvelopa: crește treptat, se satură o singură dată',()=>{
 let last=-1;for(let s=0;s<.4;s+=.01){const v=brush(s,13,1);assert.ok(v>=last-1e-12&&v<=1);last=v}assert.equal(brush(0,13,1),0);assert.ok(brush(.02,13,1)<.4)
})
test('drumul de referință: aceeași formă pentru roți, imagine și sunet; orașul e neatins',async()=>{
 assert.equal(roughAt(100,100),0);assert.equal(roughAt(origin+240,0),0);let top=0
 for(let x=-40;x<425;x+=.05)for(const z of [-.8,.8]){const y=roughAt(origin+x,ROAD.z+z);assert.ok(Number.isFinite(y));top=Math.max(top,Math.abs(y))}
 assert.ok(top>.03&&top<.07);assert.equal(roadSurface(origin+370,ROAD.z),'wetAsphalt');assert.equal(new Set(PARTS.map(p=>p.id)).size,PARTS.length)
 const car=await make((x,z)=>height(x,z),roughAt),q=car.state;car.setMode('arcade');car.tune(C)
 car.reset(origin+200,ROAD.z,0,40/3.6);let split=0;for(let i=0;i<260;i++){car.advance(h,{cruise:.05});split=Math.max(split,Math.abs(q.corners[0].bump-q.corners[1].bump))}
 assert.ok(split>.02,'roțile urcă separat')
})
test('câmpul vizual: cifrele cerute, fără trepte și fără puls la apăsări scurte',()=>{
 for(const [v,d] of FOV)assert.ok(Math.abs(speedFov(v)-d)<1e-9);for(let v=1;v<200;v++){const d=speedFov(v)-speedFov(v-1);assert.ok(d>=-1e-9&&d<.2,v+': '+d)}
 const look=createSpeedLook(),o={mode:'cinematic',view:'near',parts:{}};look.step(20,o,h);let lo=99,hi=0
 for(let i=0;i<240;i++){const f=look.step(20+Math.sin(i/6)*.6,o,h).fov;if(i>60){lo=Math.min(lo,f);hi=Math.max(hi,f)}}assert.ok(hi-lo<.12)
})
test('viteza se vede: aproape nimic în oraș, puternic la 160, totul se poate opri',()=>{
 const at=(kmh,o={})=>speedLook(kmh/3.6,{mode:'cinematic',view:'far',...o});assert.ok(at(45).blur<.02&&at(90).blur>.1&&at(160).blur>.9);assert.ok(at(160).blur>at(160,{view:'hood'}).blur)
 for(const o of [{mode:'off'},{calm:true}]){const l=at(170,o);assert.equal(l.blur+l.fov+l.edge+l.lens,0)}
 const part=at(170,{parts:{blur:false}});assert.ok(part.blur===0&&part.fov>0);assert.deepEqual(Object.keys(MODES),['off','natural','cinematic','intense','ultra'])
 const look=createSpeedLook();look.step(45,{mode:'cinematic'},h);for(let i=0;i<60;i++)look.step(45,{mode:'cinematic'},h,false);assert.ok(look.out.blur<.02,'marșarier, foto, răsturnat')
 const page=text('dist/index.html');for(const id of ['speedView','speed-blur','speed-fov','speed-edge','speed-lens','speed-move','lessMotion'])assert.ok(page.includes('id="'+id+'"'),id)
})
test('camera C: rămâne în urmă la accelerare, vine aproape la frână, la fel la orice cadență',()=>{
 const run=(o,hz=60)=>{const c=createRoadCamera();let r;for(let i=0;i<2*hz;i++)r=c(o,1/hz);return {...r}}
 const go=run({speed:15,accel:3}),stop=run({speed:15,accel:-8}),flat=run({speed:15});assert.ok(go.back>flat.back&&stop.back<flat.back&&stop.dip>flat.dip)
 for(const k of ['back','dip','side'])assert.ok(Math.abs(run({speed:15,accel:3,yawRate:.3},30)[k]-run({speed:15,accel:3,yawRate:.3},144)[k])<.02,k)
 assert.equal(run({speed:15,heave:.02}).heave,0,'denivelările mici nu mișcă imaginea');assert.ok(Math.abs(run({speed:15,yawRate:.5}).lean)<.02);assert.equal(run({speed:15,accel:-8,calm:true}).dip,0)
})
test('sunet: fără puls pe rotație, motorul se aude altfel sub sarcină, fiecare cameră cu locul ei',()=>{
 assert.equal(ROLL.beat,0);const hsd=load=>({rpm:1800,iceOn:true,load,mg2Torque:0,mg2Rpm:0,regen:0})
 const idle={...priusMix(hsd(.05),10,{})},pull={...priusMix(hsd(1),10,{})};assert.ok(pull.strong>idle.strong+.5&&pull.bright>idle.bright&&idle.mech>pull.mech)
 const w=(grip)=>({grounded:true,grip,load:4000,r:.77,f:1,surface:'asphalt'}),s=g=>({speed:15,corners:[w(g),w(g),w(g),w(g)]});assert.equal(roadMix(s(.3)).strain,0);assert.ok(roadMix(s(.7)).strain<roadMix(s(.95)).strain)
 assert.ok(PLACES.far.cut<PLACES.near.cut&&PLACES.roof.cut<PLACES.hood.cut&&PLACES.hood.engine>PLACES.near.engine)
})
test('șoferul: oase de lungime constantă, tălpi pe podea, mâini pe volan',()=>{
 const j=[],e=[];for(const t of [[0,.4,.5],[0,-.9,3],[.1,.6,.1]]){reach([0,.9,0],t,[0,0,1],.413,.376,j,e);assert.ok(Math.abs(Math.hypot(j[0],j[1]-.9,j[2])-.413)<1e-6&&Math.abs(Math.hypot(e[0]-j[0],e[1]-j[1],e[2]-j[2])-.376)<1e-6)}
 const bones={},root=new T.Group();for(const n in BONES){const [p,x,y,z]=BONES[n],b=new T.Bone(),f=p?BONES[p]:[0,0,0,0];b.position.set(x-f[1],y-f[2],z-f[3]);bones[n]=b;(p?bones[p]:root).add(b)}
 const rig=createRig(T,{root,bones,pose(){}},BONES),at=n=>new T.Vector3().setFromMatrixPosition(bones[n].matrixWorld),wheel=new T.Vector3(...POINTS.steeringWheelCenter)
 for(const o of [{},{gas:1},{brake:1},{turn:1},{turn:-2.6},{turn:7},{across:8,along:-9}]){
  for(let i=0;i<90;i++)rig.sit(h,o);root.updateMatrixWorld(true)
  for(const s of ['L','R']){const f=at('foot'+s),w=at('hand'+s),k=at('shin'+s);assert.ok(f.y>POINTS.cabinFloor+.08&&f.y<.55,'glezna '+s+' '+f.y);assert.ok(k.y>f.y&&k.y<.95);assert.ok(w.distanceTo(wheel)<.27&&w.distanceTo(wheel)>.1,JSON.stringify(o)+s+w.distanceTo(wheel))}
  assert.ok(at('head').y+.29<POINTS.driverRoofClearance,'sub plafon')
 }
 rig.sit(h,{});for(let i=0;i<60;i++)rig.sit(h,{brake:1});root.updateMatrixWorld(true);assert.ok(Math.abs(at('footR').x-POINTS.brakePedal[0])<.03,'piciorul drept pe frână')
 let last=grips(-9,{});for(let t=-9;t<9;t+=.02){const g=grips(t,{});assert.ok(!(g.leftOff>.01&&g.rightOff>.01),'o mână ține mereu volanul');assert.ok(Math.abs(g.left-last.left)<.2&&Math.abs(g.right-last.right)<.2,'fără salt la '+t);last=g}
})
test('ieșirea și intrarea: continue, distincte, picioarele trec peste prag',()=>{
 const copy=o=>JSON.parse(JSON.stringify(o))
 for(const way of [1,-1]){
  let p=copy(movePose(way,0));for(let k=.005;k<=1.0001;k+=.005){const q=copy(movePose(way,Math.min(1,k)));assert.ok(Math.hypot(...[0,1,2].map(i=>q.hips[i]-p.hips[i]))<.03);for(const s of ['L','R']){assert.ok(Math.hypot(...[0,1,2].map(i=>q[s][i]-p[s][i]))<.09,way+s+k);if(q[s][0]>-.88&&q[s][0]<-.70)assert.ok(q[s][1]>POINTS.driverDoorSill[1]+.05,'peste prag '+way+s+k)}p=q}
  const a=movePose(way,way>0?0:1),seat=copy(a.hips);assert.ok(Math.hypot(...[0,1,2].map(i=>seat[i]-POINTS.driverHipPoint[i]))<1e-9);const b=copy(movePose(way,way>0?1:0).hips);assert.ok(Math.hypot(...[0,1,2].map(i=>b[i]-STAND[i]))<1e-9)
 }
 const out=copy(movePose(1,.5)),back=copy(movePose(-1,.5));assert.ok(Math.abs(out.yaw-back.yaw)>.5,'intrarea nu e ieșirea dată înapoi')
})
test('proba completă are aceleași 32 de scenarii',()=>assert.equal(TESTS.length,32))
test('asistențele lui C: funcția descrisă este cea reală, frâna lucrează roată cu roată',async()=>{
 const {systemsOf,aidStatus,wantedYaw}=await import('./dist/aids.mjs'),{createStability}=await import('./dist/jolt/refined.mjs')
 const car=await make();car.setMode('arcade');assert.equal(aidStatus('vsc',car),'profile');car.tune(C)
 const by=Object.fromEntries(systemsOf(car).map(s=>[s.id,s]));assert.ok(by.vsc.game==='yes'&&by.trc.game==='yes'&&by.assist.game==='no')
 assert.equal(aidStatus('vsc',car),'ready');assert.equal(aidStatus('assist',car),'none');assert.ok(wantedYaw(15,.1,true)>0)
 const say=o=>{const v=createStability();for(let i=0;i<40;i++)v.step(h,{v:16,yaw:0,angle:0,ay:0,mu:1,slip:[0,0,0,0],grounded:[true,true,true,true],drive:0,handbrake:false,wheelbase:2.7,...o});return v.state}
 const calm=say({});assert.ok(!calm.vsc&&!calm.trc&&calm.torque.every(t=>t===0));const slide=say({yaw:.9});assert.ok(slide.vsc&&new Set(slide.torque).size>1,'nu toate roțile la fel')
 const spin=say({v:3,drive:1,slip:[-.8,0,0,0]});assert.ok(spin.trc&&spin.torque[0]>spin.torque[1])
})
