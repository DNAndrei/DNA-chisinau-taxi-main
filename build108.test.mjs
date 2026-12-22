// Build 108: ABS, denivelări, rulare, lichide, baterie și combustibil, becuri, moduri de condus, taste, portieră.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from './dist/three.module.min.js'
import {city} from './dist/jolt/city.mjs'
import {BRAKES} from './dist/jolt/brakes.mjs'
import {roadMix,roadAudio,createBumps,ROLL,BUMP} from './dist/road-audio.mjs'
import {createLeaks,createStains,splashAt,SPLASH} from './dist/fluids.mjs'
import {drivetrain,DRIVE_MODES,nextDrive,BATTERY,batteryBars,FUEL,createCruise,CRUISE} from './dist/drivetrain-ecvt.mjs'
import {batteryTone,fuelBars,dialAngle,HYBRID} from './dist/dash-cluster.mjs'
import {createLights,packBulbs,unpackBulbs,BULB_GAP} from './dist/lighting-rig.mjs'
import {BULBS,bulbLevels} from './dist/lamps.mjs'
import {DOOR,createDoor,nearDoor} from './dist/doors.mjs'
import {CONTROLS} from './dist/controls-help.mjs'

globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})}
const zero=()=>0,dt=1/60
const make=(o={})=>city({H:zero,layer:zero,water:zero,surface:zero,bottom:zero,inside:()=>true,inRoad:()=>true,walls:()=>[],decks:()=>[],lift:zero,material:()=>'asphalt',...o})
const car=await make(),q=car.state
const run=(n,keys,each)=>{for(let i=0;i<n;i++){car.advance(dt,typeof keys==='function'?keys(i):keys);each?.(i)}}
const brake=(v,pedal,abs=true)=>{
 car.setAbs(abs);car.reset(0,0,0,v);run(20,{})
 const x=q.x;let on=0,n=0
 while(q.velocity>.3&&n<900){car.advance(dt,{thumbY:-pedal,ArrowDown:pedal===1});n++;if(q.corners.some(c=>c.abs))on++}
 car.setAbs(true)
 return {d:q.x-x,on:on/n}
}
test('ABS uscat: tace la frânare normală, intră la urgență, oprește mai scurt decât roata blocată',()=>{
 for(const pedal of [.4,.6])assert.equal(brake(20,pedal).on,0,'pedală '+pedal)
 const full=brake(20,1),locked=brake(20,1,false)
 assert.ok(full.on>.3,full.on);assert.ok(full.d<locked.d-.5,[full.d,locked.d].join())
 assert.ok(full.d<23,full.d)
})
test('ABS: cu pedala la podea mașina virează, cu roțile blocate mult mai puțin',()=>{
 for(const wet of [0,1]){
  car.setWetness(wet)
  // Volanul se mișcă după ce pedala e deja la podea; contează cât se abate mașina.
  const swerve=abs=>{car.setAbs(abs);car.reset(0,0,0,25);run(20,{});for(let i=0;i<400&&q.speed>.3;i++)car.advance(dt,{ArrowDown:true,...(i>30?{thumbX:.7}:{})});car.setAbs(true);return Math.abs(q.z)}
  const free=swerve(true),locked=swerve(false)
  assert.ok(free>locked*1.6,[wet,free,locked].join())
 }
 car.setWetness(0)
})
test('ABS: impulsul de eliberare duce frâna la zero și fiecare roată spune de ce',()=>{
 car.reset(0,0,0,22);run(20,{});let zeroed=0,why=''
 run(90,{ArrowDown:true},()=>{for(const c of car.brakeInfo())if(c.abs){if(c.torque===0)zeroed++;if(c.why)why=c.why}})
 assert.ok(zeroed>3,zeroed);assert.match(why,/alunecare/);assert.ok(BRAKES.slipIce<BRAKES.slipHigh)
})
const wheel=(f,travel=.3,grounded=true)=>({f,r:.7,travel,grounded,abs:false,surface:'asphalt'})
const ride=(speed=12)=>({speed,velocity:speed,a:0,vx:speed,vz:0,pedal:0,corners:[wheel(1.35),wheel(-1.35),wheel(1.35),wheel(-1.35)]})
test('denivelări: tremurul și roata atârnată tac, bordura bate o dată, cu pauză pe roată',()=>{
 const b=createBumps(),s=ride();let n=0
 const go=(k,each)=>{for(let i=0;i<k;i++){each?.(i);if(b.step(s,dt))n++}}
 go(60);go(240,i=>s.corners.forEach((c,j)=>c.travel=.3+.004*Math.sin(i*1.9+j)));assert.equal(n,0,'tremur')
 // Contact pierdut un cadru, cu cursa sărită la maximum și înapoi: exact ce făcea vârful podului.
 for(let k=0;k<12;k++){go(1,()=>{s.corners[0].grounded=false;s.corners[0].travel=.33});go(1,()=>{s.corners[0].grounded=true;s.corners[0].travel=.32});go(8)}
 assert.equal(n,0,'contact scurt')
 go(20,()=>{for(const c of s.corners)c.travel=.3});n=0
 go(1,()=>{s.corners[0].travel=.26;s.corners[2].travel=.26});go(1,()=>{s.corners[0].travel=.22;s.corners[2].travel=.22});go(1);assert.equal(n,1,'o singură bătaie pe punte')
 let last=-9,close=9;for(let i=0;i<300;i++){for(const c of s.corners)c.travel=.3-.06*(Math.floor(i/3)%2);if(b.step(s,dt)){close=Math.min(close,(i-last)*dt);last=i}}
 assert.ok(BUMP.cooldown>=.12&&BUMP.cooldown<=.22&&BUMP.air>=.06&&BUMP.air<=.1);assert.ok(close>=BUMP.any-1e-6,close)
})
test('denivelări: rezultatul nu depinde de cadre pe secundă',()=>{
 const count=fps=>{const b=createBumps(),s=ride();let n=0,clock=0,step=0;for(let i=0;i<fps*4;i++){clock+=1/fps;while(clock>1/60){clock-=1/60;step++;for(const c of s.corners)c.travel=.3+.012*Math.sin(step/3)}if(b.step(s,1/fps))n++}return n}
 assert.deepEqual([60,144,240].map(count),[0,0,0])
})
test('rulare: liniște la pas, bas cald apoi textură, fără înalte la viteză mică',()=>{
 const mix=(kmh,kind='asphalt')=>roadMix(ride(kmh/3.6),kind)
 for(const v of [0,2])assert.equal(mix(v).low+mix(v).grain+mix(v).rumble+mix(v).spray,0,v+' km/h')
 assert.ok(mix(10).low<ROLL.low.level*.2&&mix(10).low>.006&&mix(10).grain===0)
 assert.equal(mix(25).grain,0);assert.ok(mix(50).grain>0&&mix(50).low>mix(50).grain*3)
 let prev=0;for(let v=5;v<=130;v+=5){const m=mix(v);assert.ok(m.low>=prev);prev=m.low;assert.ok(m.lowFreq>=45&&m.lowFreq<=160&&m.grainFreq>=250&&m.grainFreq<=650)}
 assert.ok(mix(40,'paving').rumble>0&&mix(40,'grass').rumble>mix(40,'paving').rumble&&mix(40).rumble===0)
 const wet={...ride(15),wetness:1};assert.ok(roadMix(wet).spray>0&&roadMix(ride(15)).spray===0)
})
test('sunetele scurte pornesc și se sting în rampă, nu cu un clic',()=>{
 const src=readFileSync('dist/road-audio.mjs','utf8'),burst=src.slice(src.indexOf('function burst'),src.indexOf('source.stop'))
 assert.match(burst,/setValueAtTime\(0,t\)/);assert.match(burst,/linearRampToValueAtTime\(level/);assert.match(burst,/linearRampToValueAtTime\(0,/)
})
test('lichide: baltă cu picături când stă, stropi rupți și lați în mers, curățare la reparație',()=>{
 let seed=11;const random=()=>(seed=seed*16807%2147483647)/2147483647
 const stains=createStains(T,new T.Scene(),'high',random),leaks=createLeaks()
 leaks.state.rate.oil=1e-5;leaks.state.rate.coolant=1e-5
 const state={x:0,z:0,a:0,speed:0,corners:[]}
 for(let i=0;i<600;i++)stains.drip(dt,state,leaks,zero)
 const pool=stains.stains.slice(0,stains.count),sizes=pool.map(s=>s.size)
 assert.ok(pool.length>6);assert.ok(Math.max(...sizes)>Math.min(...sizes)*5,'dimensiuni variate')
 assert.ok(pool.every(s=>Math.hypot(s.x-1.6,s.z)<1.4))
 const trail=v=>{stains.clear();state.x=0;state.speed=v;const at=[];for(let i=0;i<900;i++){state.x+=v*dt;const n=stains.count;stains.drip(dt,state,leaks,zero);for(let k=n;k<stains.count;k++)at.push([stains.stains[k].x,stains.stains[k].z,stains.stains[k].size,state.x])}return at}
 const slow=trail(3),fast=trail(20),width=a=>Math.sqrt(a.reduce((s,p)=>s+p[1]*p[1],0)/a.length)
 assert.ok(slow.length>30&&fast.length>30);assert.ok(width(fast)>width(slow)*1.8,[width(slow),width(fast)].join())
 const xs=fast.map(p=>p[0]).sort((a,b)=>a-b),gaps=xs.slice(1).map((x,i)=>x-xs[i]),mean=gaps.reduce((a,b)=>a+b)/gaps.length
 assert.ok(Math.max(...gaps)>mean*4,'goluri neregulate, nu o dungă')
 assert.ok(splashAt(25).back>splashAt(3).back&&SPLASH.still===1.5)
 stains.clear();assert.equal(stains.count,0);assert.ok(!stains.mesh.visible)
})
test('baterie: 8 liniuțe între 30 și 80%, culori, motorul pornește singur la două liniuțe',()=>{
 assert.deepEqual([.3,.4,.5,.7,.8,.85].map(batteryBars),[0,2,3,6,8,8])
 assert.equal(batteryTone(6,0),'green');assert.equal(batteryTone(2,0),'amber');assert.equal(batteryTone(5,-9000),'cyan')
 const d=drivetrain(),s=d.state;assert.equal(batteryBars(s.soc),6)
 for(let i=0;i<120;i++)d.step(dt,{});assert.ok(!s.iceOn)
 s.soc=.40;let low=0;for(let i=0;i<60*90;i++){d.step(dt,{});if(s.iceOn)low++}
 assert.ok(low>60);assert.ok(s.soc>=BATTERY.chargeTo&&!s.iceOn,'se reîncarcă și se oprește')
 s.soc=.6;for(let i=0;i<300;i++)d.step(dt,{speed:20,throttle:.2});assert.ok(s.soc<.6,'scade în EV')
 const from=s.soc;for(let i=0;i<300;i++)d.step(dt,{speed:20,brakeTorque:900});assert.ok(s.soc>from,'crește la recuperare')
})
test('combustibil: scade cu sarcina motorului, deloc în electric, rezervă și gol',()=>{
 const use=throttle=>{const d=drivetrain(),s=d.state;for(let i=0;i<1200;i++){s.soc=.62;d.step(dt,{speed:20,throttle})}return FUEL.start-s.fuel}
 assert.equal(use(0),0);assert.ok(use(1)>use(.5)*1.4&&use(.5)>0)
 const d=drivetrain(),s=d.state;s.fuel=0;for(let i=0;i<300;i++)d.step(dt,{speed:10,throttle:1})
 assert.ok(!s.iceOn&&s.wheelTorque>0,'merge pe baterie');s.soc=.3;d.step(dt,{speed:10,throttle:1});assert.ok(s.wheelTorque<1,'apoi se oprește')
 d.reset();assert.ok(s.fuel>=.7&&batteryBars(s.soc)===6)
 assert.deepEqual([1,.9,.5,.12,.001,0].map(fuelBars),[8,8,4,1,1,0]);assert.equal(FUEL.reserve,.15)
 car.refuel(1);assert.equal(q.drivetrain.fuel,1);car.reset(0,0,0,0);assert.ok(q.drivetrain.fuel>=.7)
})
test('faruri: scurta e becul exterior, lunga le aprinde pe amândouă, E doar pe cel interior',()=>{
 const l=createLights(),out=(o={},level=1)=>{l.step(dt,{hour:0,...o});return {...bulbLevels(l.state,level,true,{})}}
 const pick=o=>[o.low>0,o.high>0]
 assert.deepEqual(pick(out()),[false,false]);assert.deepEqual(pick(out({flash:true})),[false,true],'flash ziua, faruri stinse')
 for(let i=0;l.state.mode!=='low'&&i<4;i++)l.next?.()
 if(l.state.mode==='low'){assert.deepEqual(pick(out()),[true,false]);assert.deepEqual(pick(out({flash:true})),[true,true]);l.next();assert.deepEqual(pick(out()),[true,true])}
 assert.deepEqual(bulbLevels({low:true,high:true},0),{low:0,high:0},'fără prinderi');const half=bulbLevels({low:true,high:true},.4);assert.equal(half.low,half.high,'pâlpâie împreună')
 assert.ok(BULBS.low.at[0]>BULBS.high.at[0]&&Math.abs(BULBS.low.at[0]-BULBS.high.at[0]-BULB_GAP)<.001)
 for(const side of [-1,1])for(const low of [true,false])for(const high of [0,.4,1]){const u=unpackBulbs(packBulbs(side,low,high));assert.ok(u.side===side&&u.low===low&&Math.abs(u.high-high)<.004)}
})
test('ECO / NORMAL / PWR: putere diferită, Shift dă tot, atingerile scurte țin viteza lin',()=>{
 const to50=(mode,keys)=>{car.setDrive(mode);car.reset(0,0,0,0);let i=0;while(q.velocity<50/3.6&&i<1500){car.advance(dt,keys);i++}return i*dt}
 const [eco,normal,pwr]=['eco','normal','pwr'].map(m=>to50(m,{KeyW:1}))
 assert.ok(eco>normal*1.4&&normal>pwr*1.15,[eco,normal,pwr].join());assert.ok(eco<11)
 for(const m of ['eco','normal'])assert.ok(Math.abs(to50(m,{KeyW:1,ShiftLeft:1})-pwr)<.25,m+' kickdown')
 car.setDrive('eco');car.reset(0,0,0,40/3.6);let jump=0,p=q.velocity;run(600,i=>i%60<34?{KeyW:1}:{},()=>{jump=Math.max(jump,Math.abs(q.velocity-p)/dt);p=q.velocity})
 assert.ok(jump<1.6,jump);assert.ok(q.velocity*3.6>28&&q.velocity*3.6<52,q.velocity*3.6)
 assert.ok(DRIVE_MODES.eco.limit>=.35&&DRIVE_MODES.eco.limit<=.48&&DRIVE_MODES.normal.limit>=.7&&DRIVE_MODES.normal.limit<=.75)
 assert.deepEqual(['eco','normal','pwr'].map(nextDrive),['normal','pwr','eco']);car.setDrive('pwr')
})
test('cruise: ține viteza între 25 și 130 km/h și cade la frână',()=>{
 const c=createCruise();assert.equal(c.toggle(20/3.6),null);assert.equal(c.toggle(140/3.6),null)
 car.setDrive('normal');car.reset(0,0,0,60/3.6);assert.equal(c.toggle(q.velocity),true)
 let worst=0;run(900,()=>({cruise:c.step(dt,q.velocity,false)}),()=>worst=Math.max(worst,Math.abs(q.velocity-c.state.target)));assert.ok(worst<.6,worst)
 assert.equal(c.step(dt,q.velocity,true),null);assert.ok(!c.state.on);c.toggle(20);assert.equal(c.toggle(20),false)
 assert.ok(CRUISE.from===25/3.6&&CRUISE.to===130/3.6);car.setDrive('pwr')
})
test('taste: E flash, F coboară, O portieră, N mod, K cruise; M rămâne harta',()=>{
 const rows=new Map(CONTROLS.flatMap(([,r])=>r.flatMap(([keys,text])=>keys.map(k=>[k,text]))))
 for(const [k,word] of [['E','lash'],['F','oboar'],['O','ortier'],['T','ortbagaj'],['N','ECO'],['K','vitez'],['V','START'],['C','amer'],['L','arur'],['X','varii'],['M','art'],['Shift','ickdown']])assert.ok(rows.get(k)?.includes(word),k+' '+rows.get(k))
 const game=readFileSync('dist/game.js','utf8'),page=readFileSync('dist/index.html','utf8')
 assert.match(game,/i\.flash=!!keys\.KeyE/);assert.match(game,/KeyF:travelAction/);assert.ok(!/keys\.KeyF|KeyE:travelAction/.test(game))
 assert.match(page,/id="travelText"><\/span><kbd>F<\/kbd>/);assert.ok(!/sau E\.|F pentru flash|, E te lasă|, E cere/.test(page))
 assert.match(page,/data-build="1\d\d"/);assert.match(page,/"doors\.mjs"/)
})
test('portiera șoferului: deschide, se închide de mână, lovitura tare o blochează',()=>{
 const d=createDoor(),go=n=>{for(let i=0;i<n;i++)d.step(dt)}
 assert.equal(d.toggle(),'open');go(60);assert.equal(d.state.angle,DOOR.angle);assert.equal(d.toggle(),'close');go(60);assert.equal(d.state.angle,0)
 assert.equal(d.toggle(true),'jammed','portieră smulsă');d.toggle();go(60);d.impact({kind:'body',side:-.9,along:0,energy:.6});assert.equal(d.state.angle,0);assert.equal(d.toggle(),'jammed')
 d.reset();assert.equal(d.toggle(),'open')
 const t={x:0,z:0,u:1,w:0};assert.ok(nearDoor(.2,-1.7,t)&&!nearDoor(.2,1.7,t)&&!nearDoor(-4,-1.7,t))
})
test('bord: acul stă în afara primei celule CHG',()=>{
 assert.ok(360+dialAngle(0)-HYBRID.from>=12);assert.ok(HYBRID.to-dialAngle(6000)>=12)
})
