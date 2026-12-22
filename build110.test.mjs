// Build 110: telemetrie, scenarii repetabile, calibrare asistată, audit electronic, diagnostic audio
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {city} from './dist/jolt/city.mjs'
import {profiles} from './dist/jolt/tuning.mjs'
import {CHANNELS,createRecorder,toCSV,readSession,compareSessions,keyBits} from './dist/telemetry.mjs'
import {SYSTEMS,STATUS,aidStatus,createWatch,createSlipLamp} from './dist/aids.mjs'
import {TESTS,createTrack,value} from './dist/test-track.mjs'
import {CONFIGS,PARAMS,configById,judge,plainWords,regress,sweep,withParam,readParam,checkSetup,blindTrial} from './dist/calibration.mjs'
import {VARIANTS,envelope,pulse,wheelHz,toWav,alternate} from './dist/audio-lab.mjs'
import {FEELINGS,note,tally,notesFile} from './dist/lab-notes.mjs'
import {DEFINITIONS} from './dist/settings.mjs'

const text=p=>readFileSync(new URL(p,import.meta.url),'utf8'),zero=()=>0,none=()=>[],yes=()=>true
const make=()=>city({H:zero,surface:zero,bottom:zero,layer:zero,water:zero,lift:zero,inside:yes,inRoad:yes,walls:none,decks:none,material:()=>'asphalt'})
const keysAt=i=>({KeyW:i%220<130,KeyS:i%220>180,KeyD:i%90<25,KeyA:i%90>70,Space:i%400>385})
const drive=(car,n=900)=>{const out=[];for(let i=0;i<n;i++){car.advance(1/60,keysAt(i));const q=car.state;out.push(q.x,q.y,q.z,q.a,q.velocity,q.pitch,q.roll)}return out}
const track=await createTrack(city),baseline=JSON.parse(text('./docs/diagnostic/referinta-109.json')).results
const all=(config,o)=>track.runAll(config,o)

test('telemetria nu schimbă mașina și nu crește în memorie',async()=>{
 const [a,b]=[await make(),await make()];for(const c of [a,b]){c.setMode('arcade');c.reset(0,0,0,8)}
 const rec=createRecorder(b,{seconds:5});rec.start();const bytes=rec.bytes
 assert.deepEqual(drive(b),drive(a),'aceeași traiectorie, bit cu bit')
 assert.equal(rec.length,300,'bufferul circular ține 5 s');assert.equal(rec.bytes,bytes)
 rec.stop();rec.detach();const n=rec.length;drive(b,60);assert.equal(rec.length,n,'oprit înseamnă oprit')
})
test('canalele: nume unice, unități și exportul se citește la loc',async()=>{
 assert.equal(new Set(CHANNELS.map(c=>c.name)).size,CHANNELS.length);assert.ok(CHANNELS.length>=140)
 for(const c of CHANNELS)assert.ok(c.group&&c.source&&typeof c.unit==='string',c.name)
 const car=await make();car.reset(0,0,0,10);const rec=createRecorder(car,{seconds:4});rec.start()
 for(let i=0;i<120;i++){const k=keysAt(i);rec.press(k);car.advance(1/60,k)}
 const s=rec.session({config:'original'}),lines=toCSV(s).trim().split('\n')
 assert.equal(rec.length,120,'un rând la fiecare pas de fizică')
 assert.ok(lines.length>=121);assert.equal(lines.at(-1).split(',').length,lines.at(-2).split(',').length)
 const back=readSession(JSON.stringify(s)),same=compareSessions(s,back,['speed','yawRate','FL.load'])
 assert.equal(same.length,3);for(const r of same)assert.ok(r.rms<1e-3,r.name)
 assert.throws(()=>readSession('{"format":"altceva"}'));assert.notEqual(keyBits({KeyW:1}),keyBits({KeyS:1}))
 const load=['FL','FR','RL','RR'].reduce((n,w)=>n+rec.get(w+'.load')[100],0);assert.ok(load>10000&&load<19000,'sarcina pe roți ~ greutatea: '+load)
})
test('reglajele de probă se retrag complet',async()=>{
 const car=await make(),fresh=await make(),shown=c=>c.tune(null)
 car.setMode('arcade');const factory=shown(car);car.tune(configById('B').setup);assert.notDeepEqual(car.tune(configById('B').setup),factory)
 car.setMode('balanced');assert.equal(car.profile.grip,configById('B').setup.profile.grip,'reglajul rămâne la schimbarea stilului')
 for(const k in profiles.balanced)if(!(k in configById('B').setup.profile))assert.deepEqual(car.profile[k],profiles.balanced[k],'restul vine din stilul nou: '+k)
 car.setMode('arcade');assert.deepEqual(car.tune(null),factory)
 fresh.setMode('arcade');for(const c of [car,fresh])c.reset(0,0,0,8)
 assert.deepEqual(drive(car),drive(fresh),'după retragere, aceeași mașină bit cu bit')
 assert.equal(checkSetup({antiRoll:1e9,strain:1})?.strain,undefined)
 for(const p of PARAMS){const mid=(p.from+p.to)/2,s=withParam(null,p.id,mid);assert.ok(Math.abs(readParam(s,p.id)-mid)<1e-9,p.id)}
})
test('scenariile sunt repetabile și reproduc referința 109',()=>{
 assert.equal(TESTS.length,32);assert.equal(new Set(TESTS.map(t=>t.id)).size,32)
 const a=all(null),b=all(null);assert.deepEqual(a,b,'două rulări, aceleași cifre')
 const drift=regress(baseline,a,.001);assert.deepEqual(drift.map(d=>d.name+' '+d.label),[],'mașina implicită a rămas cea din 109')
 assert.ok(a.every(r=>r.values.every(v=>v.value===null||Number.isFinite(v.value)&&v.value!==-1)))
 assert.equal(value(a,'nu-exista','x'),null)
})
test('variantele A, B, C: diferite, repetabile, fără să schimbe accelerația',()=>{
 const base=judge(baseline).total
 for(const id of ['B','C']){
  const r=all(configById(id));assert.ok(judge(r).total>base,id);assert.ok(regress(baseline,r).length>20,id)
  assert.ok(Math.abs(value(r,'0-50','time')-value(baseline,'0-50','time'))<.15,id)
  assert.ok(value(r,'kerb','vertical')<6&&value(baseline,'kerb','vertical')>12,'bordura '+id)
  assert.ok(plainWords(baseline,r).length>=3)
 }
 assert.deepEqual(plainWords(baseline,baseline),['Nu am măsurat diferențe pe care să le simți la volan.'])
 assert.equal(configById('A').setup,null,'A este mașina din 109, fără reglaje')
})
test('baleierea unui parametru și testul orb',()=>{
 const g=sweep(track,'antiRoll',[200,4400],{tests:TESTS.filter(t=>t.id==='radius')});let s=g.next();while(!s.done)s=g.next()
 assert.equal(s.value.length,2)
 let seed=5;const random=()=>(seed=seed*16807%2147483647)/2147483647,seen=new Set()
 for(let i=0;i<60;i++){const t=blindTrial(random);assert.equal(t.revealed,false);assert.ok(!/[ABC] ·/.test(t.names.join()));seen.add([0,1,2].map(k=>t.config(k).id).join(''));assert.equal(t.reveal().length,3);assert.ok(t.revealed)}
 assert.equal(seen.size,6,'toate ordinele apar')
})
test('sistemele electronice: ce lipsește este declarat, nu simulat',async()=>{
 const car=await make(),by=Object.fromEntries(SYSTEMS.map(s=>[s.id,s]))
 for(const id of ['ebd','ba','hac'])assert.ok(by[id].game!=='yes'&&by[id].note,id)
 assert.equal(STATUS[aidStatus('ebd',car)],'neimplementat');assert.equal(STATUS[aidStatus('ba',car)],'neimplementat')
 car.setMode('arcade');assert.equal(aidStatus('vsc',car),'profile');car.setMode('balanced');assert.equal(aidStatus('vsc',car),'ready')
 car.setAid('vsc',false);assert.equal(aidStatus('vsc',car),'off');car.setAid('vsc',true)
})
test('oprirea unui sistem schimbă mașina doar cât e oprit',()=>{
 const on=track.run('split-right',null),off=track.run('split-right',{id:'A',setup:null,aids:{abs:false}}),again=track.run('split-right',null)
 const yaw=r=>Math.abs(r.values.find(v=>v.id==='yaw').value);assert.ok(yaw(off)>3*yaw(on));assert.ok(Math.abs(yaw(again)-yaw(on))<.3)
 // Resetarea păstrează, ca în 109, turația roților de dinainte: singure, testele diferă ușor; setul complet e identic.
})
test('observatorul nu dă alarme false în viraj curat și vede derapajul',()=>{
 const skid=(id,config)=>value([track.run(id,config)],id,'skid');assert.ok(skid('oversteer')>10)
 const w=createWatch();for(let i=0;i<120;i++)w.step(1/60,{v:12,angle:0,yawRate:0,beta:0,mu:1,grounded:4});assert.equal(w.state.mode,'')
})
test('martorul de alunecare clipește doar când un sistem lucrează',()=>{
 const l=createSlipLamp();assert.equal(l.step(1/60,false),false)
 let on=0,off=0;for(let i=0;i<120;i++)l.step(1/60,true)?on++:off++;assert.ok(on>30&&off>30)
 for(let i=0;i<60;i++)l.step(1/60,false);assert.equal(l.step(1/60,false),false);assert.equal(l.step(1/60,false,true),true,'oprit pentru test = aprins continuu')
 assert.match(text('dist/game.js'),/slipLamp\.step\(dt,!!\(q\?\.trcActive\|\|q\?\.espActive\)/)
 assert.ok(!/TRC OFF|VSC OFF/.test(text('dist/dash-cluster.mjs')),'fără martori decorativi')
})
test('audio: pulsul se măsoară corect; din 111 jocul nu îl mai are',()=>{
 const rate=48000,hz=wheelHz(50),make=depth=>Float32Array.from({length:rate*4},(_,i)=>.2*(1+depth*Math.sin(2*Math.PI*hz*i/rate))*Math.sin(2*Math.PI*180*i/rate))
 assert.ok(Math.abs(pulse(envelope(make(.16)),hz)-.16)<.03);assert.ok(pulse(envelope(make(0)),hz)<.01)
 assert.equal(VARIANTS.A.beat,.16);assert.deepEqual(VARIANTS.B,{beat:0,gain:1});assert.ok(Math.abs(VARIANTS.A.gain*Math.sqrt(1+.16**2/2)-1)<1e-9)
 const wav=toWav(alternate(make(.1),make(0),{part:1}));assert.equal(String.fromCharCode(...new Uint8Array(wav.buffer||wav,0,4)),'RIFF')
})
test('observațiile lui dub: se leagă de configurație și nu modifică nimic',()=>{
 assert.equal(FEELINGS.length,18);assert.equal(note({feelings:[]}),null)
 track.run('50-0',null);const n=note({feelings:['Rulajul pulsează','inventat'],text:' x ',setup:{config:'B'},rec:track.rec,build:'110'})
 assert.deepEqual(n.feelings,['Rulajul pulsează']);assert.equal(n.text,'x');assert.ok(n.moment.brake>5)
 assert.deepEqual(tally([n,n]),{B:{'Rulajul pulsează':2}});assert.equal(notesFile([n]).notes.length,1)
 const d=DEFINITIONS.labNotes;assert.deepEqual(d.parse('{"a":1}'),[]);assert.equal(JSON.parse(d.write(Array(80).fill(n))).length,60)
})
test('panoul: ascuns implicit, la cerere, doar în poligon',()=>{
 const page=text('dist/index.html'),game=text('dist/game.js'),panel=text('dist/dev-panel.mjs')
 assert.match(page,/data-build="1[1-9]\d"/);for(const m of ['aids','telemetry','test-track','calibration','audio-lab','lab-notes','dev-panel'])assert.ok(page.includes('"'+m+'.mjs"'),m)
 assert.ok(!/^import.*dev-panel/m.test(game),'nu se încarcă la pornire');assert.match(game,/await import\('\.\/dev-panel\.mjs'\)/);assert.match(game,/if\(labTools&&!testing\(\)\)labTools\.leave\(\)/)
 assert.match(text('dist/dev-panel.css'),/body:not\(\.testing\) #devPanel\{display:none\}/);assert.match(panel,/hidden:true/)
 for(const c of ['Dinamica vehiculului','Suspensie','Anvelope','Direcție','Frâne','Stabilitate','Tracțiune','Sistem hibrid','Sunet','Cameră','Performanță'])assert.ok(panel.includes("['"+c+"'"),c)
 assert.ok(!/localStorage|fetch\(/.test(panel))
 for(const n of [...panel.matchAll(/'((?:FL|FR)\.\w+|speed|aLong|jerkLong|vscTorque|arcadePush|tractionShare|handWheel|regenPedal|frictionTorque|holdBrake|frameMs)'/g)].map(m=>m[1]))assert.ok(CHANNELS.some(c=>c.name===n),n)
})
