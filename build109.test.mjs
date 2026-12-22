// Build 109: sunet Prius, scârțâit, anvelope, semnalizare manuală, ofertă pe minimapă, marginea hărții, Dacia, portieră, Trevor.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import * as T from './dist/three.module.min.js'
import {city} from './dist/jolt/city.mjs'
import {drivetrain,BATTERY,batteryBars,HSD} from './dist/drivetrain-ecvt.mjs'
import {priusMix,engineSample,hybrid,VPNS,BEEP} from './dist/hybrid.mjs'
import {squealMix,SQUEAL} from './dist/tyre-squeal.mjs'
import {roadMix} from './dist/road-audio.mjs'
import {PLACES} from './dist/audio-place.mjs'
import {loadSamples,SAMPLES} from './dist/samples.mjs'
import {createTyres,revolve,isRubber,TYRE} from './dist/tyre-mesh.mjs'
import {createSignals} from './dist/dash-cluster.mjs'
import {clampMarker,offerPoint,OFFER} from './dist/map-marker.mjs'
import {insideCity,CELL} from './dist/city-limits.mjs'
import {DOOR,createDoor} from './dist/doors.mjs'
import {readGlb} from './dist/glb.mjs'
import {createTrevor,poseOf,weigh,HEIGHT} from './dist/trevor.mjs'
import {CONTROLS} from './dist/controls-help.mjs'
import {createSettings} from './dist/settings.mjs'

const dt=1/60,zero=()=>0,text=f=>readFileSync(f,'utf8')
const game=text('dist/game.js'),page=text('dist/index.html')
const car=await city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,inRoad:()=>true,walls:()=>[],decks:()=>[],lift:zero,material:()=>'asphalt'})
const q=car.state

test('2ZR-FXE: electric sub 45, pornește la cerere mare, planare sub 75, încărcare la două liniuțe, fuel-cut',()=>{
 const run=(d,n,o)=>{let on=0;for(let i=0;i<n;i++){d.step(dt,typeof o==='function'?o(i):o);on+=d.state.iceOn}return on}
 let d=drivetrain(),s=d.state
 assert.equal(run(d,600,i=>({speed:Math.min(45/3.6,i/45),throttle:.2})),0,'0–45 cu pedală ușoară')
 assert.ok(run(d,120,{speed:15,throttle:1})>60&&s.rpm>1200,'depășire');assert.ok(s.mg2Torque>0,'MG2 ajută')
 run(d,60,{speed:15});assert.ok(!s.iceOn&&s.rpm<50,'pedală ridicată: oprit')
 d=drivetrain();s=d.state;run(d,120,{speed:19,throttle:1});assert.ok(s.iceOn);run(d,600,{speed:19,throttle:.06});assert.ok(!s.iceOn,'planare la 68 km/h')
 d=drivetrain();s=d.state;run(d,300,{speed:26,throttle:.25});assert.ok(s.iceOn,'la 94 km/h rămâne pornit')
 d=drivetrain();s=d.state;assert.equal(batteryBars(BATTERY.chargeFrom),BATTERY.low);s.soc=.40;run(d,120,{});assert.ok(s.charging&&s.iceOn)
 const a=s.rpm;run(d,60,{});assert.ok(Math.abs(s.rpm-a)<25,'ton constant');assert.ok(s.soc>.40)
 run(d,30,{speed:12});assert.ok(!s.iceOn,'fuel-cut și la baterie scăzută')
 const e=d.step(dt,{speed:12,brakeTorque:400});assert.ok(s.regen>0&&s.mg2Torque<0,'recuperare');void e
})
const hsd=o=>({rpm:0,iceOn:false,load:0,mg2Torque:0,mg2Rpm:0,regen:0,...o})
test('VPNS: doar sub 25 km/h, strict zero de la 25, crește cu viteza, estompat în habitaclu, comutator',()=>{
 const at=(kmh,o)=>({...priusMix(hsd(),kmh/3.6,{view:'near',...o})})
 for(const v of [0,25,25.01,40,130,-25])assert.equal(at(v).vpns,0,v+' km/h')
 assert.ok(at(24.5).vpns>0&&at(5).vpns<at(10).vpns&&at(10).vpns<at(18).vpns&&at(5).vpnsHz<at(20).vpnsHz)
 for(const view of ['roof','hood'])assert.ok(at(15,{view}).vpns<.2*at(15).vpns)
 assert.equal(at(15,{vpns:false}).vpns,0);assert.equal(at(15,{ready:false}).vpns,0);assert.ok(VPNS.top===25/3.6)
})
test('invertor: la accelerare și recuperare, urmează roata, mai slab în interior',()=>{
 const at=(o,view='near')=>({...priusMix(hsd(o),10,{view})})
 assert.equal(at({mg2Rpm:3000}).mg2,0,'fără sarcină');assert.ok(at({mg2Torque:120,mg2Rpm:3000}).mg2>0&&at({mg2Torque:-90,mg2Rpm:3000,regen:900}).mg2>0)
 assert.ok(at({mg2Torque:120,mg2Rpm:5000}).mg2Hz>at({mg2Torque:120,mg2Rpm:2000}).mg2Hz);for(const v of ['roof','hood'])assert.ok(PLACES[v].electric<.5*PLACES.near.electric) // din 111, tabelul locurilor din audio-place.mjs
})
test('bip de marșarier: doar în interior, doar în R, cu comutator',()=>{
 const at=o=>priusMix(hsd(),-1,{reversing:true,...o}).beep
 assert.ok(at({view:'roof'})>0&&at({view:'hood'})>0);assert.equal(at({view:'near'}),0);assert.equal(at({view:'far'}),0)
 assert.equal(at({view:'roof',beep:false}),0);assert.equal(at({view:'roof',reversing:false}),0);assert.ok(BEEP.on<BEEP.cycle)
 const data=new Map(),s=createSettings({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)})
 for(const id of ['vpns','reverseBeep']){assert.equal(s.get(id),true);s.set(id,false);assert.equal(s.get(id),false);assert.match(page,new RegExp('id="'+id+'"'))}
})
test('motorul nu pufăie: volum constant de la o rotație la alta, fără înregistrarea veche',()=>{
 for(const rpm of [1000,1450,2400,4500]){
  // Energia pe fiecare jumătate de rotație și pe ferestre de 1/20 s; pufăitul vechi varia cu ~29%.
  const rate=24000,win=Math.round(rate*60/rpm/2),e=[]
  for(let k=0;k<60;k++){let s=0;for(let i=0;i<win;i++)s+=engineSample((k*win+i)/rate*rpm/60,rpm)**2;e.push(Math.sqrt(s/win))}
  const m=e.reduce((a,b)=>a+b)/e.length;assert.ok(Math.max(...e.map(v=>Math.abs(v/m-1)))<.06,rpm+': '+Math.max(...e)/m)
 }
 const src=text('dist/hybrid.mjs');assert.ok(!/cabin\.wav|\bpull\b|\btown\b/.test(src))
 const loud=(rpm,load)=>priusMix(hsd({rpm,iceOn:true,load}),10,{}).engine
 assert.ok(loud(1450,.2)<loud(3000,.6)&&loud(3000,.6)<loud(4500,1));assert.equal(priusMix(hsd(),10,{}).engine,0)
})
test('sunete opționale: nimic cerut dacă lista e goală; fișierele stricate sunt sărite',async()=>{
 const asked=[],ctx={decodeAudioData:async b=>{if(b.byteLength<9)throw Error('stricat');return {ok:1}}}
 const load=files=>async url=>{asked.push(url);return url.endsWith('.json')?{files}:new ArrayBuffer(url.includes('vpns')?4:64)}
 assert.deepEqual(await loadSamples(ctx,load([])),{});assert.deepEqual(asked,['./audio/index.json'])
 assert.deepEqual(Object.keys(await loadSamples(ctx,load(['tire-squeal.ogg','vpns.wav','altceva.ogg','../x/ice-idle.ogg']))),['tire-squeal'])
 assert.deepEqual(await loadSamples(ctx,async()=>{throw Error('404')}),{})
 for(const name of Object.keys(SAMPLES))assert.ok(text('dist/audio/README.md').includes('`'+name+'`'),name)
 assert.equal(typeof hybrid,'function')
})
test('scârțâit: viraj, frână cu ABS întreruptă, roată blocată, burnout; nu pe ud, gheață sau iarbă',()=>{
 const m={},peak=(v,keys,n=150)=>{car.reset(0,0,0,v/3.6);let top=0,zeros=0,loud=0;for(let i=0;i<n;i++){car.advance(dt,typeof keys==='function'?keys(i):keys);squealMix(q,'asphalt',m);top=Math.max(top,m.level);if(i>30){if(m.level<.2*SQUEAL.level)zeros++;if(m.level>.5*SQUEAL.level)loud++}}return {top,zeros,loud}}
 car.setMode('balanced')
 assert.equal(peak(90,{KeyW:1}).top,0);assert.ok(peak(30,{KeyA:1}).top<.1*SQUEAL.level,'viraj lent')
 const corner=peak(110,{KeyA:1}).top;assert.ok(corner>.5*SQUEAL.level,corner);assert.ok(peak(50,{KeyA:1}).top<corner)
 const abs=peak(90,{KeyS:1},110);assert.ok(abs.loud>10&&abs.zeros>5,'se întrerupe cu ABS: '+JSON.stringify(abs))
 assert.ok(peak(60,{Space:1}).top>.7*SQUEAL.level);assert.ok(peak(0,{Space:1,KeyW:1}).top>.7*SQUEAL.level)
 const locked={speed:12,wetness:0,corners:Array.from({length:4},()=>({grounded:true,slip:1,rub:12,side:0,surface:'asphalt'}))}
 const dry=squealMix(locked,'asphalt',{}).level,on=s=>squealMix({...locked,corners:locked.corners.map(c=>({...c,surface:s}))},'asphalt',{})
 assert.ok(squealMix({...locked,wetness:1},'asphalt',{}).level<.15*dry);assert.equal(on('ice').level,0);assert.equal(squealMix(locked,'grass',{}).level,0);assert.ok(on('gravel').scrub>0)
 assert.ok(SQUEAL.hz[0]===780&&SQUEAL.hz[1]===1350);assert.equal(squealMix(null).level,0)
})
test('vânt și rulare: discrete sub 25 km/h, clare peste 30',()=>{
 const at=kmh=>roadMix({speed:kmh/3.6,corners:[]})
 assert.ok(at(12).low>0&&at(12).grain===0&&at(12).wind===0);assert.ok(at(40).wind>0&&at(60).wind>at(40).wind&&at(40).low>at(12).low*2)
})
test('roți: pivot exact în centru, anvelopă rotundă și mată, jantă separată',()=>{
 const layout=JSON.parse(text('dist/prius/chef.json')),bin=readFileSync('dist/prius/chef.bin'),buffer=bin.buffer.slice(bin.byteOffset,bin.byteOffset+bin.length)
 const canvas=()=>({fillRect(){},fillText(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}})
 const tyres=createTyres(T,(w,h,draw)=>{draw(canvas());return new T.Texture()});let at=0,wheels=0
 for(const [panel,,count,num] of layout){
  const data=new Float32Array(buffer,at,count*9),index=new Uint32Array(buffer,at+count*36,num);at+=count*36+num*4
  if(!panel.startsWith('wheel'))continue
  wheels++
  const lo=[9,9,9],hi=[-9,-9,-9];for(let i=0;i<count;i++)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],data[i*9+k]);hi[k]=Math.max(hi[k],data[i*9+k])}
  const c=lo.map((v,k)=>(v+hi[k])/2),g=new T.BufferGeometry(),pos=[],col=[];let sy=0,sz=0,n=0
  for(let i=0;i<count;i++){
   const p=[0,1,2].map(k=>data[i*9+k]-c[k]),k=[6,7,8].map(k=>data[i*9+k]);pos.push(...p);col.push(...k)
   if(isRubber(...k)&&Math.hypot(p[1],p[2])>.325){sy+=p[1];sz+=p[2];n++}
  }
  assert.ok(n>8&&Math.hypot(sy/n,sz/n)<.0005,panel+' excentricitate')
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex([...index])
  const wheel=new T.Mesh(g),group=tyres.fit(wheel);assert.ok(g.index.count<num&&g.index.count>0)
  assert.deepEqual(group.position.toArray(),[0,0,0]);assert.equal(wheel.children.length,1);assert.equal(wheel.clone().children.length,1)
 }
 assert.equal(wheels,4)
 for(const m of [tyres.wall,tyres.tread])assert.ok(m.metalness===0&&m.roughness>=.9&&m.roughness<=.96&&m.envMapIntensity>=.08&&m.envMapIntensity<=.15&&m.bumpMap)
 const t=revolve(TYRE.tread,0);let least=9;for(const i of Array(TYRE.segments).keys()){const a=2*Math.PI*(i+.5)/TYRE.segments;void a;least=Math.min(least,TYRE.radius*Math.cos(Math.PI/TYRE.segments))}
 assert.ok(TYRE.radius-least<.0003,'săritură sub 0,3 mm');assert.ok(t.pos.every(Number.isFinite))
 for(const side of [1,-1]){const w=revolve(TYRE.wall,side);assert.ok(w.normal[0]*side>0||w.normal[3]*side>0)}
})
test('ofertă pe minimapă: la client, pe margine în direcția bună, dispare după acceptare',()=>{
 const near=clampMarker(50,-20,0,0);assert.deepEqual([near.x,near.z,near.outside],[50,-20,false])
 const far=clampMarker(100+3000,200+4000,100,200);assert.ok(far.outside&&Math.abs(Math.hypot(far.x-100,far.z-200)-OFFER.edge)<1e-9&&Math.abs((far.z-200)/(far.x-100)-4/3)<1e-9)
 assert.ok(OFFER.edge+OFFER.radius<=220)
 const pending={from:{point:{x:1,z:2}}};assert.equal(offerPoint(pending,null),pending.from.point);assert.equal(offerPoint(pending,{}),null);assert.equal(offerPoint(null,null),null)
 assert.ok(!/document|getContext/.test(text('dist/orders.mjs')))
})
test('semnalizare: , și . plus clic pe săgeți; niciodată automată; avariile au prioritate',()=>{
 const s=createSignals(),lit=()=>{let l=0,r=0;for(let i=0;i<60;i++){s.step(dt,{steer:1,speed:12});l+=s.state.left;r+=s.state.right}return [l>0,r>0]}
 assert.deepEqual(lit(),[false,false]);s.turn(-1);assert.deepEqual(lit(),[true,false]);s.turn(1);assert.deepEqual(lit(),[false,true])
 s.toggle();assert.deepEqual(lit(),[true,true]);s.toggle();assert.deepEqual(lit(),[false,true]);s.turn(1);assert.deepEqual(lit(),[false,false])
 assert.match(game,/Comma:\(\)=>turnSignal\(-1\),Period:\(\)=>turnSignal\(1\)/);assert.ok(!/signalInput\.steer|n\.steer/.test(game))
 const dash=text('dist/dash-cluster.mjs');for(const id of ['turnLeft','turnRight'])assert.match(dash,new RegExp('<button class="blink (left|right)" id="'+id+'" aria-label="Semnalizare'))
 assert.match(text('dist/dash-cluster.css'),/\.blink\{[^}]*pointer-events:auto;cursor:pointer/)
})
test('Dacia Logan: nicio plăcuță în față sau în spate, nici în textură',()=>{
 const b=readFileSync('dist/fleet.bin');let at=0,model=0
 while(at<b.length){
  const n=b.readUInt32LE(at),m=b.readUInt32LE(at+4),v=at+8,ix=v+16*n
  if(model===0||model===5){ // 5 = modelul 6, Renault Logan
   const key=i=>[0,2,4].map(k=>b.readInt16LE(v+16*i+k)).join(),up=new Map(),find=a=>{while((up.get(a)??a)!==a)a=up.get(a);return a},tris=[]
   for(let i=0;i<m;i+=3){const t=[0,2,4].map(k=>b.readUInt16LE(ix+2*i+k));tris.push(t);const a=find(key(t[0]));up.set(a,a);for(const p of t.slice(1))up.set(find(key(p)),a)}
   const parts=new Map();for(const t of tris){const r=find(key(t[0])),p=parts.get(r)||[[9,9,9],[-9,-9,-9]];for(const i of t)for(let k=0;k<3;k++){const c=b.readInt16LE(v+16*i+2*k)/9000;p[0][k]=Math.min(p[0][k],c);p[1][k]=Math.max(p[1][k],c)}parts.set(r,p)}
   for(const [lo,hi] of parts.values())assert.ok(!(Math.min(Math.abs(lo[0]),Math.abs(hi[0]))>2.05&&hi[0]-lo[0]<.045&&hi[1]-lo[1]<.125&&hi[2]-lo[2]>.45&&hi[2]<.27&&lo[1]>.3&&lo[1]<.5),'model '+model+' '+lo)
  }
  at=ix+2*m;model++
 }
 assert.equal(model,6)
})
test('harta: liberă în tot orașul, oprită doar la marginea exterioară',()=>{
 const cells=new Map();for(const n of [0,1,2,3])for(const [i,j] of JSON.parse(text('dist/blocks'+n+'.json')))cells.set(i*4096+j,[i,j])
 const has=k=>cells.has(k),inner=(i,j)=>i>=-4&&i<4&&j>=-4&&j<4,land=(i,j)=>inner(i,j)||has(i*4096+j)
 assert.ok(cells.size>1000);let open=0,edge=0
 for(const [i,j] of cells.values()){
  let full=true;for(let a=-1;a<=1;a++)for(let c=-1;c<=1;c++)if(!land(i+a,j+c))full=false
  if(full){for(const [f,g] of [[.02,.02],[.5,.5],[.98,.02],[.3,.9]])assert.ok(insideCity((i+f)*CELL,(j+g)*CELL,has),i+','+j);open++}
  else for(const [a,c] of [[1,0],[-1,0],[0,1],[0,-1]])if(!land(i+a,j+c)&&Math.max(Math.abs((i+.5+a)*CELL),Math.abs((j+.5+c)*CELL))>950){assert.ok(!insideCity((i+.5+a*.49)*CELL,(j+.5+c*.49)*CELL,has));edge++}
 }
 assert.ok(open>500&&edge>50,[open,edge].join());for(let x=-900;x<=900;x+=50)assert.ok(insideCity(x,x/2,has))
 assert.ok(!insideCity(1e5,0,has));assert.ok(!/roadCells\.has\(key\)\)return true/.test(game))
})
test('portiera: nu se închide singură la mers constant; plecarea o trântește, frâna o deschide, sub 4° se prinde',()=>{
 const go=(d,n,o)=>{for(let i=0;i<n;i++)d.step(dt,o)},open=()=>{const d=createDoor();d.open();go(d,60);return d}
 let d=open();assert.equal(d.state.angle,DOOR.angle);go(d,3600,{along:0,side:0,speed:0});assert.equal(d.state.angle,DOOR.angle,'pe loc rămâne deschisă')
 go(d,1200,{along:0,side:0,speed:10});assert.ok(d.state.wanted&&d.state.angle>.5,'36 km/h constant')
 go(d,300,{along:4,side:0,speed:8});assert.equal(d.state.angle,0);assert.ok(!d.state.wanted,'zăvorâtă')
 go(d,300,{along:-9,side:4,speed:8});assert.equal(d.state.angle,0,'închisă rămâne închisă')
 d=open();go(d,20,{along:4,side:0,speed:5});const part=d.state.angle;assert.ok(part<DOOR.angle);go(d,60,{along:-7,side:0,speed:5});assert.ok(d.state.angle>part)
 d=open();assert.equal(d.toggle(),'close');go(d,60);assert.equal(d.state.angle,0);assert.ok(Math.abs(DOOR.latch*180/Math.PI-4)<1e-9)
 assert.ok(!/driverDoor\.shut/.test(game));assert.match(page,/id="doorAction"/)
 // F deschide portiera și nimic din urcare sau coborâre nu o închide.
 const f=game.slice(game.indexOf('function startTransfer'),game.indexOf('function driverFrame'));assert.match(f,/driverDoor\.open\(/);assert.ok(!/driverDoor\.(toggle|reset|shut)/.test(f))
})
const file='dist/models/trevor_gta_5.glb'
test('Trevor: fișierul există, 1,8 m, tălpile la 0, schelet propriu, nicio poziție în T',async()=>{
 assert.ok(existsSync(file));const raw=readFileSync(file),buffer=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length)
 assert.ok(raw.length<4e6);const glb=readGlb(buffer);assert.equal(glb.parts.length,7);assert.equal(glb.images.length,8)
 assert.throws(()=>readGlb(new ArrayBuffer(40)))
 const made=await createTrevor(T,buffer,async()=>({width:4,height:4})),box=new T.Box3()
 made.root.traverse(o=>{if(o.isSkinnedMesh){o.geometry.computeBoundingBox();box.union(o.geometry.boundingBox);const w=o.geometry.attributes.skinWeight.array;for(let i=0;i<w.length;i+=4)assert.ok(Math.abs(w[i]+w[i+1]+w[i+2]+w[i+3]-1)<1e-5)}})
 assert.ok(Math.abs(box.min.y)<1e-4&&Math.abs(box.max.y-HEIGHT)<1e-4);assert.ok(HEIGHT>=1.78&&HEIGHT<=1.82)
 const tip=(name,phase)=>{made.root.position.set(0,0,0);for(let i=0;i<90;i++)made.pose(name,phase,dt,1);made.root.updateMatrixWorld(true);return n=>new T.Vector3().setFromMatrixPosition(made.bones[n].matrixWorld)}
 for(const [name,phase] of [['idle',0],['idle',3],['walk',0],['walk',1.6],['walk',4.7]]){const at=tip(name,phase);for(const s of ['L','R']){assert.ok(Math.abs(at('hand'+s).x)<.36,name+' mâna pe lângă corp');assert.ok(at('hand'+s).y<1.15);assert.ok(at('foot'+s).y<.45)}}
 assert.ok(weigh(.5,1).every(([b])=>/L$/.test(b))&&weigh(0,1.7)[0][0]==='head');assert.ok(Object.values(poseOf('walk',1)).flat().every(Number.isFinite))
 // Scaunul, ieșirea și intrarea: din 111 în driver-rig.mjs, verificate în build111.test.mjs.
 assert.match(text('dist/credits.html'),/Guestfvx0008[\s\S]*CC BY 4\.0/)
})
test('„? Taste” și pagina: comenzile noi, fără semnalizare automată',()=>{
 const rows=new Map(CONTROLS.flatMap(([,r])=>r.flatMap(([keys,t])=>keys.map(k=>[k,t]))))
 for(const [k,w] of [[',','emnaliz'],['.','emnaliz'],['X','varii'],['F','Trevor'],['O','portiera'],['T','ortbagaj'],['E','lash'],['L','arur'],['N','ECO'],['Shift','puterea'],['K','vitez'],['B','motor'],['V','START'],['C','amer'],['R','epar'],['H','laxon'],['\\','onsol']])assert.ok(rows.get(k)?.includes(w),k+' '+rows.get(k))
 assert.ok(!/Alt\+[QE]|semnalizare automat|semnalizează singur/i.test(page+text('dist/controls-help.mjs')));assert.match(page,/data-build="1\d\d"/)
 for(const m of ['hybrid','samples','tyre-squeal','tyre-mesh','map-marker','city-limits','glb','trevor'])assert.ok(page.includes('"'+m+'.mjs"'),m)
 assert.ok(HSD.cityTop===45/3.6)
})
