// Assisted calibration on the private test track: candidate setups, parameter sweeps, sensitivity,
// scores and regression against the original car. Nothing here changes the default car.
import {TESTS,testById,value} from './test-track.mjs'
import {profiles} from './jolt/tuning.mjs'
import {BRAKES} from './jolt/brakes.mjs'
const {abs,min,max,sqrt}=Math
const clamp=(v,a=0,b=1)=>min(b,max(a,v))

/** What can be changed on the test track, with the original value and the range that makes sense.
 *  rebuild = springs and bars: applied together with a reset of the car.
 *  Anti-roll bars: Jolt uses this number inside the damper of the strut, so it is not N/m.
 *  4400 behaves like a rigid beam; 100-300 lets the body lean. See docs/Diagnostic-vehicul.md. */
export const PARAMS=[
 {id:'antiRoll',label:'Bare stabilizatoare',group:'Suspensie',base:4400,from:0,to:4400,step:25,unit:'Jolt',rebuild:true},
 {id:'frequency',label:'Frecvența arcurilor',group:'Suspensie',base:1.94,from:1.1,to:2.6,step:.02,unit:'Hz',rebuild:true},
 {id:'damping',label:'Amortizare',group:'Suspensie',base:.84,from:.2,to:1.1,step:.02,unit:'raport',rebuild:true},
 {id:'profile.grip',label:'Aderența anvelopelor',group:'Anvelope',base:1.10,from:.5,to:1.3,step:.02,unit:'×'},
 {id:'profile.slide',label:'Aderență laterală cu frâna de mână',group:'Anvelope',base:.64,from:.2,to:1,step:.02,unit:'×'},
 {id:'profile.lock',label:'Bracaj la viteză',group:'Direcție',base:12,from:6,to:20,step:.2,unit:'m/s²'},
 {id:'profile.attack',label:'Rapiditatea volanului',group:'Direcție',base:8,from:3,to:20,step:.5,unit:'1/s'},
 {id:'profile.release',label:'Revenirea volanului',group:'Direcție',base:19,from:4,to:30,step:.5,unit:'1/s'},
 {id:'foot',label:'Prima apăsare a frânei',group:'Frâne',base:BRAKES.foot,from:.2,to:1,step:.02,unit:'din maxim'},
 {id:'squeeze',label:'Creșterea frânei ținute',group:'Frâne',base:BRAKES.squeeze,from:.2,to:3,step:.05,unit:'1/s'},
 {id:'rise',label:'Întârzierea hidraulică',group:'Frâne',base:BRAKES.rise,from:.02,to:.25,step:.01,unit:'s'},
 {id:'profile.assist',label:'Asistența laterală Arcade',group:'Stabilitate',base:2.1,from:0,to:4,step:.1,unit:'1/s'},
 {id:'profile.esp',label:'VSC existent (Echilibrat)',group:'Stabilitate',base:0,from:0,to:5200,step:100,unit:'Nm/(rad/s)'},
 {id:'profile.spin',label:'Patinare permisă de TRC',group:'Tracțiune',base:.12,from:.04,to:.6,step:.01,unit:'raport'}
]
export const paramById=id=>PARAMS.find(p=>p.id===id)
/** Copy of a setup with one value changed. 'profile.x' lives in the handling profile. */
export function withParam(setup,id,v){
 const next={...setup,profile:{...setup?.profile}}
 if(id.startsWith('profile.'))next.profile[id.slice(8)]=v;else next[id]=v
 return next
}
export function readParam(setup,id,mode='arcade'){
 const p=paramById(id)
 return id.startsWith('profile.')?setup?.profile?.[id.slice(8)]??profiles[mode][id.slice(8)]:setup?.[id]??p.base
}
/** Cleans a setup read from a file: known numbers only, inside their range. */
export function checkSetup(raw){
 if(raw?.refined===true||raw?.refined==='D')return {refined:raw.refined}
 let s={}
 for(const p of PARAMS){
  const v=p.id.startsWith('profile.')?raw?.profile?.[p.id.slice(8)]:raw?.[p.id]
  if(typeof v==='number'&&Number.isFinite(v))s=withParam(s,p.id,clamp(v,p.from,p.to))
 }
 return s
}
/** A is the reference, B a set of numbers on the same physics, C the chassis the game drives by default. */
export const DEFAULT_CONFIG='D'
export const CONFIGS=[
 {id:'A',name:'A — Original',about:'Mașina din Build 109 și 110, neschimbată, cu camera ei.',setup:null},
 {id:'B',name:'B — Experimental',about:'Proba din Build 110: arcuri moi și aderență mai mică pe vechea fizică.',setup:{antiRoll:220,frequency:1.55,damping:.5,foot:.46,squeeze:1.4,rise:.07,profile:{grip:.80,lock:10,attack:7,release:14}}},
 {id:'C',name:'C — Build 111',about:'Refined Hybrid din Build 111, neschimbată: ampatament real, suspensie pe fiecare roată, anvelope, volan și pedale noi. Vezi dist/jolt/refined.mjs.',setup:{refined:true}},
 {id:'D',name:'D — Build 112',about:'C cu mai multă autoritate la volan: poți depăși aderența, spatele se poate desprinde, frâna de mână blochează puntea.',setup:{refined:'D'}}
]
export const configById=id=>CONFIGS.find(c=>c.id===id)

/** Each goal is a set of measurements: [test, value, worst, best]. Beyond best nothing is gained.
 *  The ends are our choice (engineering estimate or game design), never Toyota data. */
export const GOALS=[
 {id:'stability',label:'Stabilitate',of:[['high-speed','slip',8,1],['lift-off','slipAfter',12,3],['brake-in-turn','slipAfter',15,3],['split-right','yaw',-25,-4],['recovery','slip',45,10]]},
 {id:'handling',label:'Maniabilitate',of:[['slalom','error',1.6,.5],['lane-change','across',2.6,1.4],['parking','radius',6.4,5.2]]},
 {id:'precision',label:'Precizie',of:[['elk','outside',1.8,.2],['lane-change','overshoot',.9,.15],['gentle','miss',2.5,.3]]},
 {id:'comfort',label:'Confort',of:[['bump','vertical',7,2.5],['kerb','vertical',14,2.5],['gentle','jerk',110,25],['50-0','last',11,3]]},
 {id:'transfer',label:'Mișcarea caroseriei',of:[['radius','roll',.2,3],['50-0','peak',12,8.8],['brake-in-turn','dive',.3,1.6]]},
 {id:'response',label:'Răspuns la comenzi',of:[['radius','response',.55,.2],['50-0','build',.7,.2],['0-50','first',3,1.9]]},
 {id:'limit',label:'Comportament la limită',of:[['radius','lateral',12.5,9.3],['understeer','lateral',9,6.5],['avoid-brake','slip',14,3],['avoid-wet','slip',18,3]]},
 {id:'recovery',label:'Recuperarea aderenței',of:[['recovery','back',3,.4],['split-right','distance',34,24],['wet','distance',22,14]]}
]
/** 0..100 per goal and overall. Missing values (a test that never finished) count as 0. */
export function judge(results){
 const goals=GOALS.map(g=>{
  const parts=g.of.map(([test,id,worst,best])=>{const v=value(results,test,id);return v===null?0:clamp((v-worst)/(best-worst))})
  return {id:g.id,label:g.label,score:100*parts.reduce((a,b)=>a+b,0)/parts.length}
 })
 return {goals,total:goals.reduce((a,g)=>a+g.score,0)/goals.length,comfort:results.reduce((a,r)=>a+r.comfort,0)/results.length}
}
/** Every value against a baseline: which moved by more than `share` of itself. */
export function regress(base,now,share=.05){
 const out=[]
 for(const a of base){
  const b=now.find(r=>r.id===a.id)
  if(!b){out.push({test:a.id,name:a.name,missing:true});continue}
  a.values.forEach((v,i)=>{
   const w=b.values[i],d=v.value===null||w.value===null?v.value===w.value?0:Infinity:abs(w.value-v.value)
   const rel=d/max(abs(v.value||0),.05)
   if(rel>share)out.push({test:a.id,name:a.name,label:v.label,unit:v.unit,before:v.value,after:w.value,change:rel})
  })
 }
 return out.sort((a,b)=>b.change-a.change)
}
const goalTests=()=>[...new Set(GOALS.flatMap(g=>g.of.map(o=>o[0])))].map(testById)
/** One parameter over a list of values: scores and results of each. A generator, like the track. */
export function* sweep(track,id,values,{setup=null,tests=goalTests(),...o}={}){
 const out=[]
 for(const [i,v] of values.entries()){
  const g=track.driveAll({setup:withParam(setup,id,v)},{tests,...o});let s=g.next()
  while(!s.done){yield (i+s.value)/values.length;s=g.next()}
  out.push({value:v,results:s.value,...judge(s.value)})
 }
 return out
}
/** How much each goal moves, in points, when a parameter moves by 10% of its range each way. */
export function* sensitivity(track,{setup=null,params=PARAMS,mode='arcade'}={}){
 const out=[],tests=goalTests()
 for(const [i,p] of params.entries()){
  const at=readParam(setup,p.id,mode),d=.1*(p.to-p.from),g=sweep(track,p.id,[max(p.from,at-d),min(p.to,at+d)],{setup,tests,mode})
  let s=g.next();while(!s.done){yield (i+s.value)/params.length;s=g.next()}
  const [lo,hi]=s.value
  out.push({id:p.id,label:p.label,from:lo.value,to:hi.value,goals:hi.goals.map((x,j)=>({id:x.id,points:x.score-lo.goals[j].score}))})
 }
 return out
}
/** The same drives at several frame rates: largest difference from 60 FPS, as a share. */
export function* frameRates(track,config=null,{rates=[30,60,120,144],tests=['50-0','20-0','0-50','radius','high-speed'].map(testById)}={}){
 const runs=[]
 for(const [i,fps] of rates.entries()){const g=track.driveAll(config,{tests,fps});let s=g.next();while(!s.done){yield (i+s.value)/rates.length;s=g.next()}runs.push({fps,results:s.value})}
 const base=runs.find(r=>r.fps===60).results,key={'50-0':'distance','20-0':'distance','0-50':'time',radius:'lateral','high-speed':'lateral'}
 return runs.map(r=>({fps:r.fps,rows:tests.map(t=>({test:t.id,name:t.name,value:value(r.results,t.id,key[t.id]),off:value(r.results,t.id,key[t.id])/value(base,t.id,key[t.id])-1}))}))
}
/** A blind trial: the three candidates under neutral names, in random order. reveal() ends it. */
export function blindTrial(random=Math.random,ids=['A','B','C']){
 const order=[...ids]
 for(let i=order.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
 let open=false
 return {names:order.map((_,i)=>'Varianta '+(i+1)),config:i=>configById(order[i]),get revealed(){return open},reveal(){open=true;return order.map((id,i)=>({name:'Varianta '+(i+1),config:id}))}}
}
const ro=(v,d=1)=>v===null||!Number.isFinite(v)?'—':v.toFixed(d).replace('.',',')
/** The differences a driver could notice, in plain words. base, now = results of runAll. */
export function plainWords(base,now){
 const v=(t,i)=>[value(now,t,i),value(base,t,i)],out=[]
 const say=(t,i,least,text)=>{const [a,b]=v(t,i);if(a!==null&&b!==null&&abs(a-b)>=least)out.push(text(a,b))}
 say('50-0','distance',.3,(a,b)=>`De la 50 km/h oprește în ${ro(a)} m, față de ${ro(b)} m.`)
 say('100-0','distance',1,(a,b)=>`De la 100 km/h oprește în ${ro(a)} m, față de ${ro(b)} m.`)
 say('50-0','build',.04,(a,b)=>`Frâna ajunge aproape de maxim în ${ro(a,2)} s, față de ${ro(b,2)} s.`)
 say('radius','roll',.4,(a,b)=>`În viraj strâns caroseria se înclină ${ro(abs(a))}°, față de ${ro(abs(b))}°.`)
 say('radius','lateral',.4,(a,b)=>`Ține virajul cu ${ro(a/9.81,2)} g, față de ${ro(b/9.81,2)} g.`)
 say('kerb','vertical',1,(a,b)=>`Pe bordură lovitura este de ${ro(a)} m/s², față de ${ro(b)} m/s².`)
 say('bump','vertical',.6,(a,b)=>`Pe denivelare lovitura este de ${ro(a)} m/s², față de ${ro(b)} m/s².`)
 say('radius','response',.04,(a,b)=>`Răspunde la volan în ${ro(a,2)} s, față de ${ro(b,2)} s.`)
 say('oversteer','slip',4,(a,b)=>`La derapajul provocat pe ud spatele fuge ${ro(a,0)}°, față de ${ro(b,0)}°.`)
 return out.length?out:['Nu am măsurat diferențe pe care să le simți la volan.']
}
