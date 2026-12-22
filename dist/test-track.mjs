// Repeatable driving tests on a flat, private world: the city, its traffic and the player's car are
// never touched. Runs in the browser (test-track panel) and in Node (scripts/diagnostics.mjs).
// Every drive is scripted, so the same car gives the same numbers every time.
import {createRecorder} from './telemetry.mjs'
const {abs,min,max,hypot,atan2,sin,cos,sqrt,PI,sign,exp}=Math
const DEG=180/PI,H=1/60,clamp=(v,a=0,b=1)=>min(b,max(a,v))

// --- the world -----------------------------------------------------------------------------------
// Strips far apart on one plain. x runs along the strip, z across it.
export const STRIPS={flat:0,hill:2000,bump:4000,kerb:6000}
export const HILL={from:20,to:220,grade:.12},BUMP={from:80,length:4,height:.06},KERB={from:80,to:120,height:.10,rise:2}
/** Ground height of the test plain. The terrain lattice is 2 m, so its kerb rises over 2 m of road. */
export function testHeight(x,z){
 if(abs(z-STRIPS.hill)<90)return HILL.grade*clamp(x-HILL.from,0,HILL.to-HILL.from)
 if(abs(z-STRIPS.bump)<90)return x>BUMP.from&&x<BUMP.from+BUMP.length?BUMP.height*(1-abs(x-BUMP.from-BUMP.length/2)/(BUMP.length/2)):0
 if(z-STRIPS.kerb>1&&z-STRIPS.kerb<90)return KERB.height*clamp(min(x-KERB.from,KERB.to-x)/KERB.rise)
 return 0
}
/** Grounds a test can ask for. x, z are relative to the strip; right of the car is +z. */
export const GROUNDS={
 dry:()=>'asphalt',wet:()=>'wetAsphalt',ice:()=>'ice',
 splitRight:(x,z)=>z>0?'ice':'asphalt',splitLeft:(x,z)=>z<0?'ice':'asphalt'
}
const GROUND_NAMES={dry:'uscat',wet:'ud',ice:'gheață',splitRight:'dreapta pe gheață',splitLeft:'stânga pe gheață'}

// --- the scripted driver ---------------------------------------------------------------------------
// Presses keys like a player. `cruise` holds a speed through the same power request as key K.
const W={KeyW:1},S={KeyS:1},A={KeyA:1},D={KeyD:1},NONE={}
export const hold=(q,kmh,extra)=>({...extra,cruise:clamp(.25*(kmh/3.6-q.velocity)+.012+kmh*.0006,.001,.8)})
/** Steers along z = path(x) with full left / right key presses only. */
export function keysAlong(path,q,z0,dead=.018){
 const ahead=2.5+.5*q.speed,e=atan2(path(q.x+ahead*cos(q.a))-(q.z-z0+0),ahead)-atan2(sin(q.a),cos(q.a))
 return e>dead?D:e<-dead?A:NONE
}
const smooth=(x,a,b)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export const CHANGE={start:20,offset:3.2} // m
const changePath=x=>CHANGE.offset*smooth(x,CHANGE.start+4,CHANGE.start+20)
/** Double lane change after ISO 3888-2: in 12 m, across 13.5 m, 11 m, back 12.5 m, out 12 m. */
export const ELK={start:20,offset:3,gates:[[20,32,0,.35],[45.5,56.5,3,.65],[69,81,0,.75]]}
const elkPath=x=>ELK.offset*(smooth(x,30,46)-smooth(x,55,70))
const SLALOM={from:30,gap:18,gates:8,swing:1.6}
const slalomPath=x=>x<SLALOM.from-9||x>SLALOM.from+SLALOM.gap*SLALOM.gates?0:SLALOM.swing*sin((x-SLALOM.from)/SLALOM.gap*PI+PI/2)

// --- reading a run ----------------------------------------------------------------------------------
const peak=a=>a.reduce((m,v)=>max(m,abs(v)),0)
const mean=(a,i=0,j=a.length)=>{let s=0;for(let k=i;k<j;k++)s+=a[k];return j>i?s/(j-i):0}
const rms=(a,i=0,j=a.length)=>{let s=0;for(let k=i;k<j;k++)s+=a[k]*a[k];return j>i?sqrt(s/(j-i)):0}
const part=(a,p)=>{const b=Float32Array.from(a,abs).sort();return b.length?b[min(b.length-1,Math.floor(p*b.length))]:0}
const first=(a,fn,from=0)=>{for(let i=from;i<a.length;i++)if(fn(a[i],i))return i;return -1}
const share=(a,fn)=>{let n=0;for(const v of a)if(fn(v))n++;return a.length?n/a.length:0}
/** One line of a result: id, label for people, value, unit. null = did not happen in the test. */
const m=(id,label,value,unit)=>({id,label,value:Number.isFinite(value)?value:null,unit})
const time=(r,i)=>i<0?NaN:(i+1)*H,after=(i,from)=>i<0?NaN:(i-from)*H
const travelled=(r,i,j)=>i<0||j<0?NaN:hypot(r.x[j]-r.x[i],r.z[j]-r.z[i])
function stopping(r,from){
 const stop=first(r.vLong,v=>v<.15,from),dist=travelled(r,from,stop<0?-1:stop)
 const end=stop<0?r.t.length:stop,most=-min(...r.aLong.subarray(from,end))
 const hot=first(r.aLong,a=>-a>.9*most,from)
 return [m('distance','Distanța de oprire',dist,'m'),m('time','Timpul până la oprire',after(stop,from),'s'),m('peak','Decelerația maximă',most,'m/s²'),
  m('build','Până la 90% din frână',(hot-from+1)*H,'s'),m('jerk','Cea mai bruscă variație',part(r.jerkLong.subarray(from,end),.99),'m/s³'),
  m('last','Smucitura de la oprire',stop<0?NaN:-min(...r.aLong.subarray(max(from,stop-3),stop+3)),'m/s²'),
  m('abs','Timp cu ABS activ',100*share(r.absWheels.subarray(from,end),v=>v>0),'%'),m('yaw','Rotire la oprire',(r.yaw[end-1]-r.yaw[from]),'°'),m('drift','Abatere laterală',r.z[end-1]-r.z[from],'m')]
}
const reach=(r,kmh)=>time(r,first(r.vLong,v=>v>=kmh/3.6))
const turning=(r,i,j)=>[m('lateral','Accelerația laterală',mean(r.aLat,i,j),'m/s²'),m('roll','Înclinarea caroseriei',mean(r.roll,i,j),'°'),
 m('slip','Unghiul de derivă',mean(r.bodySlip,i,j),'°'),m('radius','Raza traiectoriei',abs(mean(r.speed,i,j)/(mean(r.yawRate,i,j)/DEG)),'m')]
/** Side-to-side work on the wheel: how the body follows and how it settles. */
function settle(r,from){
 const top=peak(r.yawRate.subarray(0,from)),calm=first(r.yawRate,(v,i)=>i>=from&&r.yawRate.subarray(i,i+18).every(x=>abs(x)<max(1.2,.05*top)),from)
 return m('settle','Liniștire după manevră',calm<0?NaN:(calm-from)*H,'s')
}
const CHANNELS=['t','x','z','y','speed','vLong','vLat','vVert','aLong','aLat','aVert','jerkLong','jerkLat','yaw','yawRate','roll','pitch','rollRate','pitchRate','bodySlip','roadWheel','steer','throttle','brakePressure',
 'absWheels','tractionShare','vscTorque','arcadePush','holdBrake','skid','understeer','oversteer','iceRpm','iceOn','iceSwitches','regenPedal','frictionTorque',
 ...['FL','FR','RL','RR'].flatMap(w=>['slipRatio','load','contact','brakeTorque','gripUsed','compression'].map(k=>w+'.'+k))]
const columns=rec=>Object.fromEntries(CHANNELS.map(n=>[n,rec.get(n)]))

// --- the tests -----------------------------------------------------------------------------------------
/** The largest heading change, counted through full turns (the heading itself wraps at 180 degrees). */
const turned=r=>{let a=0,m=0;for(const v of r.yawRate){a+=v*H;m=max(m,abs(a))}return m}
// v = km/h at the start; lead = seconds driven before the clock starts; keys(t,q,z0,p) = what is pressed; p = the solver readings of the last step.
const brakeTest=(id,name,v,ground='dry')=>({id,name,group:'Frânare',v,ground,T:ground==='ice'?40:v/18+3,keys:()=>S,until:q=>q.speed<.05,read:r=>stopping(r,0)})
const runUp=(id,name,to,T)=>({id,name,group:'Accelerație',v:0,T,keys:()=>W,until:q=>q.velocity>to/3.6+.3,read:r=>[m('time','0–'+to+' km/h',reach(r,to),'s'),
 m('first','0–20 km/h',reach(r,20),'s'),m('peak','Accelerația maximă',max(...r.aLong),'m/s²'),m('jerk','Cea mai bruscă variație',part(r.jerkLong,.99),'m/s³'),
 m('spin','Patinarea maximă',100*max(0,-min(...r['FL.slipRatio'],...r['FR.slipRatio'])),'%'),m('trc','Timp cu TRC activ',100*share(r.tractionShare,v=>v<.98),'%')]})
const cornerThen=(id,name,after)=>({id,name,group:'Viraj',v:60,lead:.4,T:4,keys:(t,q)=>t<2?hold(q,60,D):after(q),read:r=>{
 const i=120,before=mean(r.yawRate,90,i)
 return [...turning(r,90,i),m('tighten','Cât se strânge virajul',100*(max(...r.yawRate.subarray(i,i+60))/before-1),'%'),m('slipAfter','Deriva maximă după',peak(r.bodySlip.subarray(i).filter((v,j)=>r.speed[i+j]>5)),'°'),
  m('dive','Înclinarea în față',max(...r.pitch.subarray(i,i+60).map(v=>-v)),'°'),m('skid','Timp în derapaj',100*share(r.skid.subarray(i),v=>v!==0),'%')]}})
const laneChange=(id,name,v,braking,ground='dry')=>({id,name,group:'Manevre',v,ground,T:5,keys:(t,q,z0)=>{
  const k=q.x<CHANGE.start?hold(q,v):keysAlong(changePath,q,z0);return braking&&q.x>=CHANGE.start?{...k,KeyS:1}:q.x<CHANGE.start?k:hold(q,v,k)},
 read:(r,{z0})=>{const i=max(0,first(r.x,x=>x>=CHANGE.start)),end=r.t.length,side=r.z.map(z=>z-z0)
  return [m('across','Până la 90% din bandă',after(first(side,z=>z>.9*CHANGE.offset,i),i),'s'),m('overshoot','Depășirea benzii',max(...side)-CHANGE.offset,'m'),
   m('lateral','Accelerația laterală maximă',peak(r.aLat),'m/s²'),m('slip','Deriva maximă',peak(r.bodySlip),'°'),m('roll','Înclinarea maximă',peak(r.roll),'°'),
   m('swing','Rotire rămasă după manevră',rms(r.yawRate,min(end,i+120),end),'°/s'),m('skid','Timp în derapaj',100*share(r.skid.subarray(i),v=>v!==0),'%'),...braking?[m('distance','Distanța de oprire',travelled(r,i,first(r.vLong,v=>v<.15,i)),'m')]:[]]}})
const holdTest=(id,v)=>({id,name:'Viteză constantă '+v+' km/h',group:'Condus lin',v,T:20,keys:(t,q)=>q.velocity*3.6<v-1||q.velocity*3.6<v&&q.drivetrain.asked>1?W:NONE,read:r=>[
 m('spread','Oscilația vitezei',(max(...r.speed)-min(...r.speed))*3.6,'km/h'),m('jerk','Smuciturile (99%)',part(r.jerkLong,.99),'m/s³'),m('ice','Porniri și opriri ale motorului',r.iceSwitches.at(-1),'de ori'),m('rpm','Turația maximă',max(...r.iceRpm),'rpm')]})
const split=(id,name,ground)=>({id,name,group:'Aderență',v:60,ground,T:9,keys:()=>S,until:q=>q.speed<.05,read:r=>stopping(r,0)})
const swing=t=>t<.35?D:t<1.5?{KeyD:1,Space:1}:NONE

export const TESTS=[
 runUp('0-50','0–50 km/h',50,12),runUp('0-100','0–100 km/h',100,30),
 brakeTest('100-0','100–0 km/h',100),brakeTest('50-0','50–0 km/h',50),brakeTest('20-0','20–0 km/h',20),
 {id:'emergency',name:'Frânare de urgență din accelerație',group:'Frânare',v:70,lead:.3,T:8,keys:t=>t<.5?W:t<.55?NONE:S,until:(q,t)=>t>1&&q.speed<.05,read:r=>stopping(r,33)},
 {id:'gentle',name:'Oprire progresivă la bordură',group:'Condus lin',v:30,T:12,keys:(t,q)=>{const need=q.velocity**2/2/max(.4,25-q.x);return q.velocity>.2&&need>(q.pedal>0?1.1:2.4)?S:NONE},until:q=>q.speed<.03,read:(r,{x0})=>{
   const stop=first(r.speed,v=>v<.1);return [m('miss','Abaterea de la punct',stop<0?NaN:r.x[stop]-25,'m'),m('jerk','Cea mai bruscă variație',part(r.jerkLong,.99),'m/s³'),m('last','Smucitura de la oprire',stop<0?NaN:-min(...r.aLong.subarray(max(0,stop-4),stop+3)),'m/s²'),m('presses','Apăsări ale frânei',r.brakePressure.reduce((n,v,i)=>n+(v>0&&!(r.brakePressure[i-1]>0)?1:0),0),'')]}},
 {id:'parking',name:'Manevre la 5 km/h',group:'Condus lin',v:0,T:9,keys:(t,q)=>{const k=t<4.5?D:A;return q.velocity<5/3.6?hold(q,5,k):k},read:r=>[m('radius','Raza minimă',min(...r.speed.map((v,i)=>v>1&&abs(r.yawRate[i])>8?abs(v/(r.yawRate[i]/DEG)):99)),'m'),
   m('speed','Viteza maximă',max(...r.speed)*3.6,'km/h'),m('lock','Volan stânga–dreapta',after(first(r.steer,v=>v<-.9,270),270),'s'),m('jerk','Smuciturile (99%)',part(r.jerkLong,.99),'m/s³')]},
 holdTest('hold-20',20),holdTest('hold-50',50),
 {id:'slalom',name:'Slalom 18 m, 50 km/h',group:'Manevre',v:50,T:13,keys:(t,q,z0)=>hold(q,50,keysAlong(slalomPath,q,z0)),until:q=>q.x>SLALOM.from+SLALOM.gap*SLALOM.gates+10,read:(r,{z0})=>{
   let e=0,n=0;for(let i=0;i<r.t.length;i++)if(r.x[i]>SLALOM.from&&r.x[i]<SLALOM.from+SLALOM.gap*(SLALOM.gates-1)){e+=(r.z[i]-z0-slalomPath(r.x[i]))**2;n++}
   return [m('error','Abaterea de la traseu',sqrt(e/max(1,n)),'m'),m('lateral','Accelerația laterală maximă',peak(r.aLat),'m/s²'),m('roll','Înclinarea maximă',peak(r.roll),'°'),m('slip','Deriva maximă',peak(r.bodySlip),'°'),m('end','Viteza la ieșire',r.speed.at(-1)*3.6,'km/h')]}},
 {id:'radius',name:'Viraj constant, volan la capăt, 50 km/h',group:'Viraj',v:50,lead:.4,T:5,keys:(t,q)=>hold(q,50,D),read:r=>[...turning(r,180,300),m('response','Răspunsul la volan (63%)',time(r,first(r.yawRate,v=>v>.63*mean(r.yawRate,180,300))),'s'),
   m('transfer','Sarcina pe roțile interioare',100*mean(r['FR.load'].map((v,i)=>(v+r['RR.load'][i])/(v+r['RR.load'][i]+r['FL.load'][i]+r['RL.load'][i])),180,300),'%'),m('push','Forța Arcade',peak(r.arcadePush),'m/s²')]},
 laneChange('lane-change','Schimbare bruscă de bandă, 80 km/h',80,false),
 {id:'elk',name:'Testul elanului (ISO 3888-2, robot pe taste)',group:'Manevre',v:60,T:7,keys:(t,q,z0)=>q.x<ELK.start?hold(q,60):keysAlong(elkPath,q,z0,.012),until:q=>q.x>84,read:(r,{z0})=>{
   const out=ELK.gates.map(([a,b,at,free])=>{let w=0;for(let i=0;i<r.t.length;i++)if(r.x[i]>=a&&r.x[i]<=b)w=max(w,abs(r.z[i]-z0-at)-free);return w})
   return [m('outside','Ieșirea din culoar',max(...out),'m'),m('lateral','Accelerația laterală maximă',peak(r.aLat),'m/s²'),m('roll','Înclinarea maximă',peak(r.roll),'°'),m('slip','Deriva maximă',peak(r.bodySlip),'°'),m('exit','Viteza la ieșire',r.speed.at(-1)*3.6,'km/h'),m('skid','Timp în derapaj',100*share(r.skid,v=>v!==0),'%')]}},
 cornerThen('brake-in-turn','Frână în viraj, 60 km/h',()=>({KeyD:1,KeyS:1})),cornerThen('lift-off','Ridicarea piciorului în viraj, 60 km/h',()=>D),
 {id:'recovery',name:'Revenire după derapaj cu frâna de mână, pe ud',group:'Aderență',v:60,ground:'wet',lead:.3,T:7,keys:(t,q,z0,p)=>{if(t<1.5)return swing(t);const e=atan2(q.vz,q.vx)-q.a,k=atan2(sin(e),cos(e))-.3*p.yawRate;return abs(k)>.06&&q.speed>3?k>0?D:A:NONE},read:r=>{
   const i=90,back=first(r.bodySlip,(v,j)=>r.bodySlip.subarray(j,j+20).every(x=>abs(x)<3),i);return [m('slip','Deriva maximă',peak(r.bodySlip),'°'),m('back','Timpul de revenire',after(back,i),'s'),m('spun','Rotire totală',turned(r),'°'),m('left','Viteza rămasă',r.speed[max(i,back)]*3.6,'km/h')]}},
 {id:'space-w',name:'Spațiu + W de pe loc',group:'Accelerație',v:0,T:4,keys:()=>({KeyW:1,Space:1}),read:r=>[m('moved','Deplasare',travelled(r,0,r.t.length-1),'m'),m('spin','Patinarea roților din față',100*peak(r['FL.slipRatio']),'%'),m('trc','Timp cu TRC activ',100*share(r.tractionShare,v=>v<.98),'%'),m('turn','Rotire',turned(r),'°')]},
 {id:'bump',name:'Denivelare de 6 cm, 50 km/h',group:'Suspensie',strip:'bump',v:50,T:9,keys:(t,q)=>hold(q,50),read:r=>{const i=first(r.x,x=>x>BUMP.from-2),e=min(r.t.length,i+150);return [m('vertical','Accelerația verticală maximă',peak(r.aVert.subarray(i,e)),'m/s²'),
   m('heave','Săritura caroseriei',1e3*(max(...r.y.subarray(i+18,e))-r.y[i-6]),'mm'),m('pitch','Tangajul maxim',peak(r.pitch.subarray(i,e)),'°'),m('air','Roată fără contact',100*share(r['FL.contact'].subarray(i,e),v=>!v),'%'),m('calm','Liniștire',(()=>{let k=i;for(let j=i;j<e;j++)if(abs(r.vVert[j])>.03)k=j;return (k-i)*H})(),'s')]}},
 {id:'kerb',name:'Bordură cu roțile din dreapta, 30 km/h',group:'Suspensie',strip:'kerb',z:1.4,v:30,T:16,keys:(t,q,z0)=>hold(q,30,keysAlong(()=>1.4,q,z0-0,.03)),read:r=>{const i=first(r.x,x=>x>KERB.from-3),e=min(r.t.length,i+150);return [m('vertical','Accelerația verticală maximă',peak(r.aVert.subarray(i,e)),'m/s²'),
   m('roll','Înclinarea maximă',peak(r.roll.subarray(i,e)),'°'),m('air','Roată fără contact',100*share(r['FL.contact'].map((v,j)=>min(v,r['FR.contact'][j],r['RL.contact'][j],r['RR.contact'][j])).subarray(i,e),v=>!v),'%'),m('steer','Abaterea direcției',peak(r.yaw.subarray(i,e)),'°')]}},
 {id:'hill',name:'Pornire în rampă de 12%',group:'Condus lin',strip:'hill',x:60,v:0,T:9,keys:t=>t<3?NONE:W,read:r=>{const at=r.x[0],low=min(...r.x);return [m('back','Alunecare înapoi',max(0,at-low),'m'),m('held','Ținută fără pedală',100*share(r.holdBrake.subarray(60,178),v=>v>0),'%'),m('start','Până la 10 km/h',after(first(r.vLong,v=>v>10/3.6,180),180),'s')]}},
 {id:'high-speed',name:'Stabilitate la 130 km/h',group:'Manevre',v:130,lead:.5,T:6,keys:(t,q)=>hold(q,130,t<.25?D:t<.5?A:NONE),read:r=>[m('lateral','Accelerația laterală maximă',peak(r.aLat),'m/s²'),m('slip','Deriva maximă',peak(r.bodySlip),'°'),settle(r,30),m('drift','Abatere laterală',r.z.at(-1)-r.z[0],'m')]},
 // Grounds the city lacks: only here.
 brakeTest('wet','50–0 km/h pe ud',50,'wet'),brakeTest('ice','50–0 km/h pe gheață',50,'ice'),
 split('split-right','60–0 km/h, dreapta pe gheață','splitRight'),split('split-left','60–0 km/h, stânga pe gheață','splitLeft'),
 {id:'wheelspin',name:'Pornire cu o roată motoare pe gheață',group:'Aderență',v:0,ground:'splitRight',T:8,keys:()=>({ShiftLeft:1}),read:r=>[m('time','0–30 km/h',reach(r,30),'s'),m('spin','Patinarea roții de pe gheață',100*peak(r['FR.slipRatio']),'%'),m('trc','Timp cu TRC activ',100*share(r.tractionShare,v=>v<.98),'%'),
   m('hunt','Tăieri repetate ale cuplului',r.tractionShare.reduce((n,v,i)=>n+(i>1&&v<r.tractionShare[i-1]&&r.tractionShare[i-1]>=r.tractionShare[i-2]?1:0),0),'de ori'),m('yaw','Rotire',turned(r),'°')]},
 {id:'oversteer',name:'Supravirare provocată pe ud, fără corecție',group:'Aderență',v:60,ground:'wet',lead:.3,T:6,keys:swing,read:r=>[m('slip','Deriva maximă',peak(r.bodySlip),'°'),m('spun','Rotire totală',turned(r),'°'),m('skid','Timp în derapaj',100*share(r.skid,v=>v!==0),'%')]},
 {id:'understeer',name:'Subvirare provocată pe ud, 80 km/h',group:'Aderență',v:80,ground:'wet',lead:.3,T:4,keys:(t,q)=>hold(q,80,D),read:r=>[...turning(r,120,240),m('short','Rotire lipsă față de volan',mean(r.understeer,60,240),'°/s'),m('skid','Timp în derapaj',100*share(r.skid,v=>v!==0),'%')]},
 laneChange('avoid','Evitarea unui obstacol, 60 km/h',60,false),laneChange('avoid-brake','Frânare și evitare, 60 km/h',60,true),laneChange('avoid-wet','Frânare și evitare pe ud, 60 km/h',60,true,'wet')
]
export const testById=id=>TESTS.find(t=>t.id===id)

// --- comfort -------------------------------------------------------------------------------------------
/** Experimental comfort of the passenger, 0..100, from a recorder or its columns. It feeds nothing:
 *  the rating, fares and rewards of the game do not know about it. Weights are ours, not a standard. */
export const COMFORT={lateral:[1.2,5],along:[1,4],vertical:[.35,2.5],jerk:[2.5,16],body:[2,12],hard:3.5,impact:4}
export function comfort(get){
 const r=n=>typeof get==='function'?get(n):get.get?get.get(n):get[n]
 const along=r('aLong'),side=r('aLat'),up=r('aVert'),jl=r('jerkLong'),js=r('jerkLat'),n=along.length,minutes=max(1/60,n*H/60)
 const loss=([ok,bad],v)=>clamp((v-ok)/(bad-ok))
 const seen={along:rms(along),lateral:rms(side),vertical:rms(up),jerk:part(jl.map((v,i)=>hypot(v,js[i])),.95),body:hypot(rms(r('rollRate')),rms(r('pitchRate')))}
 let hard=0,impacts=0,turns=0,was=0
 for(let i=1;i<n;i++){
  if(along[i]<-COMFORT.hard&&along[i-1]>=-COMFORT.hard)hard++
  if(abs(up[i])>COMFORT.impact&&abs(up[i-1])<=COMFORT.impact)impacts++
  const s=abs(side[i])>2?sign(side[i]):0;if(s&&was&&s!==was)turns++;if(s)was=s
 }
 const parts={along:loss(COMFORT.along,seen.along),lateral:loss(COMFORT.lateral,seen.lateral),vertical:loss(COMFORT.vertical,seen.vertical),jerk:loss(COMFORT.jerk,seen.jerk),body:loss(COMFORT.body,seen.body)}
 const events=min(.35,(hard*.05+impacts*.06+turns*.03)/max(1,minutes))
 const score=100*max(0,1-events-(.2*parts.along+.2*parts.lateral+.2*parts.vertical+.3*parts.jerk+.1*parts.body))
 return {score,...seen,hard,impacts,turns,parts}
}

// --- running ----------------------------------------------------------------------------------------------
/** createTrack(city): `city` is the factory from jolt/city.mjs. One private car, kept for all runs. */
export async function createTrack(city){
 let ground=GROUNDS.dry,strip=0
 const zero=()=>0,yes=()=>true,none=()=>[]
 const car=await city({H:testHeight,surface:testHeight,bottom:testHeight,layer:zero,water:zero,lift:zero,inside:yes,inRoad:yes,walls:none,decks:none,material:(x,z)=>ground(x,z-strip)})
 const rec=createRecorder(car,{seconds:32})
 /** Drives one test. A generator, so the browser can spread it over many frames: it yields every
  *  `slice` frames and returns the result. fps = how often the driver and the camera would run. */
 function* drive(test,config=null,{fps=60,slice=60,mode='arcade',session=false}={}){
  const dt=1/fps,z0=STRIPS[test.strip||'flat'],lead=test.lead??.25,v=test.v/3.6,x0=test.x??-v*lead
  car.setMode(config?.mode||mode);car.setDrive(config?.drive||'normal');car.setWetness(0)
  car.tune(config?.setup||null);for(const id of ['abs','vsc','trc','assist'])car.setAid(id,config?.aids?.[id]!==false)
  ground=GROUNDS.dry;strip=z0
  car.reset(x0,z0+(test.z||0),0,0);for(let i=0;i<30;i++)car.advance(H,NONE) // springs at rest, ground built
  car.reset(x0,z0+(test.z||0),0,v)
  const q=car.state
  ground=GROUNDS[test.ground||'dry']
  if(v)for(let t=0;t<lead-1e-6;t+=dt)car.advance(dt,hold(q,test.v))
  rec.start()
  const frames=Math.round(test.T*fps)
  for(let i=0;i<frames;i++){
   const k=test.keys(i/fps,q,z0,rec.sample.p);rec.press(k);car.advance(dt,k)
   if(i>4&&test.until?.(q,i/fps))break
   if(i%slice===slice-1)yield i/frames
  }
  rec.stop()
  const r=columns(rec),values=test.read(r,{z0,x0})
  return {id:test.id,name:test.name,group:test.group,ground:GROUND_NAMES[test.ground||'dry'],fps,seconds:rec.length*H,values,comfort:comfort(r).score,...session?{session:rec.session({test:test.id,config:config?.id||'A'})}:{}}
 }
 const finish=g=>{let s=g.next();while(!s.done)s=g.next();return s.value}
 return {car,rec,drive,run:(test,config,o)=>finish(drive(typeof test==='string'?testById(test):test,config,o)),
  /** All tests one after another; yields 0..1. */
  *driveAll(config,{tests=TESTS,...o}={}){const out=[];for(const [i,t] of tests.entries()){const g=drive(t,config,o);let s=g.next();while(!s.done){yield (i+s.value)/tests.length;s=g.next()}out.push(s.value)}return out},
  runAll(config,o){return finish(this.driveAll(config,o))}}
}
export const value=(results,test,id)=>results.find(r=>r.id===test)?.values.find(v=>v.id===id)?.value??null
