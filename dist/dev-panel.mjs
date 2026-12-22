// Test-track diagnostics. Loaded on demand from the test track and hidden until its button is
// pressed. Simple view: for driving and listening. Technical view: every channel, live.
import {createRecorder,compareSessions,readSession,toCSV,fileName,WHEELS,WHEEL_INDEX,CHANNELS} from './telemetry.mjs'
import {systemsOf,STATUS,aidStatus} from './aids.mjs'
import {createTrack,TESTS,testById} from './test-track.mjs'
import {CONFIGS,PARAMS,configById,judge,plainWords,blindTrial,readParam,withParam,checkSetup,sweep,sensitivity,frameRates,regress} from './calibration.mjs'
import {audioLab,CHANNELS as SOUNDS,MISSING,SPEEDS,steadyDrive,renderDrive,report,meanSpeed,alternate,toWav} from './audio-lab.mjs'
import {FEELINGS,note,notesFile} from './lab-notes.mjs'
import {versioned} from './loader.mjs'
import {city} from './jolt/city.mjs'
const {min,max,abs,atan2,asin,cos,sin,PI,round}=Math
const text=(v,d=1)=>v===null||v===undefined||!Number.isFinite(v)?'—':v.toFixed(d).replace('.',',')
/** Technical categories: channels shown by default and the group of tuning values under them. */
export const CATEGORIES=[
 ['Dinamica vehiculului',['speed','aLong','aLat','aVert','jerkLong','jerkLat','yawRate','pitch','roll','pitchRate','rollRate','course','bodySlip','x','y','z'],null],
 ['Suspensie',WHEELS.flatMap(w=>[w+'.compression',w+'.compressionSpeed',w+'.load',w+'.contact']),'Suspensie'],
 ['Anvelope',WHEELS.flatMap(w=>[w+'.slipRatio',w+'.slipAngle',w+'.forceLong',w+'.forceLat',w+'.gripUsed',w+'.gripAvailable',w+'.along',w+'.omega',w+'.surface']),'Anvelope'],
 ['Direcție',['steerKey','steer','roadWheel','handWheel','yawRate','yawWanted'],'Direcție'],
 ['Frâne',['brakeKey','brakePressure','handbrake',...WHEELS.map(w=>w+'.brakeTorque'),...WHEELS.map(w=>w+'.abs'),'regenPedal','frictionTorque'],'Frâne'],
 ['Stabilitate',['yawWanted','yawRate','understeer','oversteer','skid','bodySlip','vscTorque','arcadePush','absWheels'],'Stabilitate'],
 ['Tracțiune',['tractionShare','throttleKey','throttle','FL.slipRatio','FR.slipRatio','FL.driveTorque','FR.driveTorque','holdBrake'],'Tracțiune'],
 ['Sistem hibrid',CHANNELS.filter(c=>c.group==='hybrid').map(c=>c.name),null],
 ['Sunet',CHANNELS.filter(c=>c.group==='audio').map(c=>c.name),null],
 ['Cameră',CHANNELS.filter(c=>c.group==='camera').map(c=>c.name),null],
 ['Performanță',['frameMs'],null]
]
const LINES=['#5fb5ff','#ffca28','#ff7d6b']

export function devPanel({car,cam,store,toast,build,restart,home=()=>'A',pick,audio,perf,busy}){
 const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e}
 // A focused button would answer to Space, which is the handbrake.
 const button=(label,act,props={})=>{const b=el('button',{type:'button',textContent:label,...props});b.onclick=async e=>{b.blur();await act(b,e)};return b}
 const press=(b,on)=>b.setAttribute('aria-pressed',String(!!on))
 const row=(...kids)=>el('div',{className:'row'},...kids)
 const style=el('link',{rel:'stylesheet',href:versioned('dev-panel.css')});document.head.append(style)
 const root=el('div',{id:'devPanel',hidden:true,role:'region',ariaLabel:'Diagnostic'}),bar=el('div',{className:'top'}),nav=el('div',{className:'tabs'}),body=el('div',{className:'scroll'})
 root.append(bar,nav,body);document.body.append(root)

 // --- state ---------------------------------------------------------------------------------------
 const ring=createRecorder(car,{seconds:30}) // always holds the last half minute while the panel is open
 const long=createRecorder(car,{seconds:300})
 let level='simple',tab=0,technical=0,config=home(),setup=configById(home()).setup,trial=null,trialAt=-1,ear=null,lab=null,labFor=null
 let open=false,live=[],since=0,recording=false,kept=null,track=null,trackJob=null,working=false,baseline=null
 let notes=store.get('labNotes'),drawn=0,steps=0,cost=0,frames=0,frameSum=0,frameMax=0
 const aidsOff=new Set()
 const save=(name,data,type)=>{const url=URL.createObjectURL(new Blob([data],{type}));el('a',{href:url,download:name}).click();setTimeout(()=>URL.revokeObjectURL(url),4000)}
 const shownName=()=>trial&&!trial.revealed&&trialAt>=0?trial.names[trialAt]:config==='own'?'Reglaj propriu':configById(config)?.name
 const setupInfo=()=>({config,shownAs:shownName(),setup,handling:car.mode,drive:car.state.drivetrain.drive,aidsOff:[...aidsOff],sound:lab?.variant||'B',build})
 // Both recorders share the one step hook of the car.
 function hook(){
  car.onStep(null)
  if(!open)return
  ring.start();if(recording)long.start()
  car.onStep(h=>{const t=performance.now();ring.step(h);if(recording)long.step(h);cost+=performance.now()-t;steps++})
 }

 /** Runs a long job in slices of 7 ms, so that the picture never stops. */
 const work=(job,shown)=>new Promise((done,fail)=>{
  const turn=()=>{
   const end=performance.now()+7
   try{for(;;){const s=job.next();if(s.done){shown?.(1);done(s.value);return}if(performance.now()>end){shown?.(s.value);break}}}catch(e){fail(e);return}
   setTimeout(turn,9)
  }
  turn()
 })
 const testCar=()=>track?Promise.resolve(track):trackJob??=createTrack(city).then(t=>track=t)
 /** One job at a time: the private car is shared. */
 async function task(status,run){
  if(working){toast('Un test este deja în lucru');return}
  working=true
  const p=el('progress',{max:1,value:0}),line=el('p',{textContent:'Se lucrează…'});status.replaceChildren(line,p)
  try{await run(await testCar(),v=>{p.value=v},line)}
  catch(e){console.warn('Diagnostic',e);status.replaceChildren(el('p',{textContent:'Nu a mers: '+e.message}))}
  working=false
 }

 // --- the car under test ----------------------------------------------------------------------------
 function wear(id,next){
  config=id;setup=next
  if(!trial&&next===configById(id)?.setup)pick(id) // chosen by name: it stays for the city too
  else{car.tune(setup);restart()}
 }
 function choose(id){trial=null;trialAt=-1;wear(id,configById(id).setup);draw()}
 function original(){
  trial=null;trialAt=-1;for(const id of aidsOff)car.setAid(id,true);aidsOff.clear();lab?.release();ear=null
  wear('A',null);draw();toast('Conduci mașina originală, cu sunetul jocului')
 }

 // --- sound -----------------------------------------------------------------------------------------
 function sound(){
  const a=audio()
  if(!a)return null
  if(labFor!==a.engine){lab=audioLab(a.ctx,a.engine,a.road);labFor=a.engine}
  return lab
 }
 const needSound=()=>{const l=sound();if(!l)toast('Pornește sunetul și condu puțin, apoi încearcă din nou');return l}

 // --- simple view -------------------------------------------------------------------------------------
 const SIMPLE=[['Mașina',carTab],['Sunet',soundTab],['Roți',wheelTab],['Teste',testTab],['Părerea ta',feelTab]]
 function carTab(){
  const now=el('p',{textContent:trial&&!trial.revealed?'Test orb: conduci „'+(trialAt<0?'—':trial.names[trialAt])+'”.':'Conduci: '+shownName()+'.'})
  const list=row(...CONFIGS.map(c=>{const b=button(c.name,()=>choose(c.id),{title:c.about});press(b,!trial&&config===c.id);return b}))
  const blind=row(...(trial?trial.names.map((n,i)=>{const b=button(n,()=>{trialAt=i;const c=trial.config(i);wear(c.id,c.setup);draw()});press(b,i===trialAt);return b}):[button('Începe testul orb',()=>{trial=blindTrial(Math.random,['C','D']);trialAt=0;const c=trial.config(0);wear(c.id,c.setup);draw()})]))
  const words=el('div')
  const parts=[now,el('p',{textContent:'Varianta aleasă rămâne și în oraș. D este mașina din acest build, C cea din Build 111; A o readuce oricând pe cea din Build 110.'}),list]
  if(!trial){const about=configById(config)?.about;if(about)parts.push(el('p',{textContent:about}));if(config!=='A')parts.push(button('Ce diferă față de original?',()=>task(words,async(t,p)=>{
    baseline??=await work(t.driveAll(null),v=>p(v/2));const r=await work(t.driveAll({id:config,setup}),v=>p(.5+v/2))
    words.replaceChildren(el('ul',{},...plainWords(baseline,r).map(s=>el('li',{textContent:s})))) })),words)}
  parts.push(el('h3',{textContent:'Test orb'}),el('p',{textContent:trial?'Condu fiecare variantă, notează ce simți la „Părerea ta”, apoi dezvăluie numele.':'C și D primesc nume neutre și o ordine la întâmplare.'}),blind)
  if(trial)parts.push(row(button(trial.revealed?'Încheie testul':'Dezvăluie numele',()=>{if(trial.revealed){choose(home());return}const names=trial.reveal();toast(names.map(n=>n.name+' = '+n.config).join(' · '));draw()})))
  if(trial?.revealed)parts.push(el('p',{textContent:trial.reveal().map(n=>n.name+' = '+configById(n.config).name).join('; ')+'.'}))
  parts.push(el('h3',{textContent:'Înapoi la jocul normal'}),row(button('Revino la original',original)))
  return parts
 }
 function soundTab(){
  const road=audio()?.road,tyre=v=>{const s=needSound();if(!s)return;audio().road.setSound(v);draw()}
  const T111=button('Anvelope 111',()=>tyre('111')),T112=button('Anvelope 112',()=>tyre('112'));press(T111,road?.sound==='111');press(T112,road?.sound==='112')
  const l=sound(),status=el('div')
  const pick=v=>{const s=needSound();if(!s)return;ear=null;s.setVariant(v);draw()}
  const A=button('A · Cu puls (109–110)',()=>pick('A')),B=button('B · Jocul (fără puls)',()=>pick('B'));press(A,!ear&&(l?.variant??'B')==='A');press(B,!ear&&(l?.variant??'B')==='B')
  const hidden=ear?ear.names.map((n,i)=>{const b=button('Sunetul '+(i+1),()=>{ear.at=i;sound()?.setVariant(ear.order[i]);draw()});press(b,ear.at===i);return b})
   :[button('Ascultă fără să știi care e',()=>{const s=needSound();if(!s)return;const order=Math.random()<.5?['A','B']:['B','A'];ear={order,names:order,at:0};s.setVariant(order[0]);draw()})]
  const chips=Object.entries(SOUNDS).map(([id,label])=>{
   const solo=button('Doar',()=>{const s=needSound();if(s){s.setSolo(id);draw()}}),off=button('Mut',()=>{const s=needSound();if(s){s.setMuted(id);draw()}})
   press(solo,l?.solo===id);press(off,l?.muted(id))
   return el('div',{className:'aid'},el('span',{textContent:label}),solo,off)
  })
  const speed=el('select',{ariaLabel:'Viteza fișierului'},...SPEEDS.map(v=>new Option(v+' km/h',v)));speed.value=30
  return [el('h3',{textContent:'Anvelopele: 111 sau 112?'}),el('p',{textContent:'Aceeași mașină, alt sunet. Încearcă un viraj ținut la 70–90 km/h, frâna de mână la 50 și Space + W de pe loc. 112 schimbă și loviturile de suspensie.'}),row(T111,T112),
   el('h3',{textContent:'„Mocănița”: puls sau nu?'}),el('p',{textContent:'Condu constant cu 20–70 km/h și comută între A și B. B scoate numai pulsul de o dată pe rotația roții. Restul sunetului și volumul rămân la fel.'}),row(A,B),
   row(...hidden,...ear?[button('Dezvăluie',()=>{toast('Sunetul 1 = '+ear.order[0]+' · Sunetul 2 = '+ear.order[1]);const v=ear.order[ear.at];ear=null;sound()?.setVariant(v);draw()})]:[]),
   el('h3',{textContent:'Fișiere de ascultat'}),el('p',{textContent:'Același drum, în ordinea A, B, A, B, cu pauză între ele.'}),
   row(speed,button('Fă fișierul WAV',()=>task(status,async(t,p,line)=>{
    const kmh=+speed.value,frames=steadyDrive(t,kmh,8);p(.1);const a=await renderDrive(frames,{variant:'A'});p(.5);const b=await renderDrive(frames,{variant:'B'});p(.9)
    save('mocanita-'+kmh+'kmh-ABAB.wav',toWav(alternate(a,b)),'audio/wav')
    const v=meanSpeed(frames),x=report(a,v),y=report(b,v)
    status.replaceChildren(el('p',{textContent:'Pulsul la '+text(x.wheelHz)+' Hz (o rotație a roții): '+text(100*x.atWheel,0)+'% în A, '+text(100*y.atWheel,0)+'% în B. Diferența de volum: '+text(abs(x.lufs-y.lufs),2)+' LU.'}))}))),status,
   el('h3',{textContent:'Fiecare sunet separat'}),...chips,...MISSING.map(m=>el('p',{textContent:m})),row(button('Toate sunetele la loc',()=>{sound()?.release();ear=null;draw()}))]
 }
 const NS='http://www.w3.org/2000/svg',svg=(tag,at={},...kids)=>{const e=document.createElementNS(NS,tag);for(const k in at)e.setAttribute(k,at[k]);e.append(...kids);return e}
 function wheelTab(){
  const art=svg('svg',{class:'car',viewBox:'0 0 300 250',role:'img','aria-label':'Mașina văzută de sus'})
  art.append(svg('rect',{class:'body',x:105,y:22,width:90,height:206,rx:30}),svg('path',{class:'body',d:'M116 78q34-18 68 0l-7 26h-54ZM122 178h56l5 18q-33 12-66 0Z'}),svg('text',{x:150,y:14},'FAȚĂ'))
  const seen=WHEELS.map((name,n)=>{
   const left=n%2===0,x=left?72:204,y=n<2?44:160,out=left?30:270
   const load=svg('rect',{class:'load',x:x+3,width:18,y,height:0}),stop=svg('rect',{class:'stop',x:left?x-12:x+28,width:8,y,height:0}),pull=svg('rect',{class:'pull',x:left?x-22:x+38,width:8,y,height:0})
   const tyre=svg('rect',{class:'tyre',x,y,width:24,height:52,rx:6}),kg=svg('text',{x:out,y:y+70},''),say=svg('text',{x:out,y:y-8},'')
   art.append(tyre,load,stop,pull,kg,say)
   return {i:WHEEL_INDEX[n],y,tyre,load,stop,pull,kg,say,act:''}
  })
  const bar=(r,y,share)=>{const h=52*min(1,max(0,share));r.setAttribute('height',h.toFixed(1));r.setAttribute('y',(y+52-h).toFixed(1))}
  live.push(()=>{
   const s=ring.sample,p=s.p,trc=car.state.trcActive
   for(const w of seen){
    const c=p.wheels[w.i],vsc=p.esp>0&&w.i===(p.yawRate>0?1:0)
    const act=c.abs?'abs':vsc?'vsc':trc&&w.i<2?'trc':''
    if(act!==w.act)w.tyre.dataset.act=w.act=act
    w.tyre.dataset.air=c.contact?'':'1'
    bar(w.load,w.y,c.fz/9000);bar(w.stop,w.y,c.brake/2050);bar(w.pull,w.y,abs(c.drive)/900)
    w.kg.textContent=c.contact?round(c.fz/9.81)+' kg':'în aer'
    w.say.textContent=act?act.toUpperCase():c.slip<-.12?'patinează':c.slip>.3?'blochează':''
   }
  })
  const rows=systemsOf(car).map(s=>{
   const state=el('small'),can=s.game!=='no'&&['abs','vsc','trc','assist'].includes(s.id),r=el('div',{className:'aid',title:s.note},el('span',{textContent:s.name}),state)
   if(can){const b=button(aidsOff.has(s.id)?'Pornește':'Oprește',()=>{aidsOff.has(s.id)?aidsOff.delete(s.id):aidsOff.add(s.id);car.setAid(s.id,!aidsOff.has(s.id));draw()});r.append(b)}else r.append(el('span'))
   let was='';live.push(()=>{const k=aidStatus(s.id,car);if(k!==was){was=k;state.textContent=STATUS[k];r.dataset.state=k}})
   return r
  })
  const key=(c,t)=>{const i=el('i');i.style.background=c;return el('span',{},i,t)}
  return [art,el('div',{className:'keyline'},key('#5fb5ff','apăsare pe drum'),key('#ff5a48','frână'),key('#3fd884','tracțiune'),key('#ffb01f','contur: ABS'),key('#c77dff','contur: TRC')),
   el('h3',{textContent:'Sisteme electronice'}),el('p',{textContent:'Oprirea este doar pentru diagnostic. La ieșirea din poligon totul revine la normal.'}),...rows]
 }
 function goals(j,base){return j.goals.map((g,i)=>{const b=el('b'),m=el('s');b.style.width=g.score+'%';m.style.left=(base?base.goals[i].score:0)+'%';return el('div',{className:'goal'},el('span',{textContent:g.label}),el('i',{},b,...base?[m]:[]),el('output',{textContent:text(g.score,0)}))})}
 function testTab(){
  const one=el('select',{ariaLabel:'Testul'}),out=el('div')
  for(const g of new Set(TESTS.map(t=>t.group)))one.append(el('optgroup',{label:g},...TESTS.filter(t=>t.group===g).map(t=>new Option(t.name,t.id))))
  const opts=()=>({id:config,setup,mode:car.mode,aids:Object.fromEntries([...aidsOff].map(a=>[a,false]))})
  return [el('p',{textContent:'Testele merg singure, pe o pistă separată, cu o mașină de probă. Tu poți conduce mai departe. Se testează: '+shownName()+'.'}),
   row(one,button('Rulează',()=>task(out,async(t,p)=>{const r=await work(t.drive(testById(one.value),opts()),p);out.replaceChildren(el('table',{},...r.values.map(v=>el('tr',{},el('td',{textContent:v.label}),el('td',{textContent:v.value===null?'nu s-a produs':text(v.value,2)+' '+v.unit})))),el('p',{textContent:'Confort pentru pasager (experimental): '+text(r.comfort,0)+' din 100.'}))}))),
   row(button('Rulează toate cele '+TESTS.length,()=>task(out,async(t,p)=>{
    baseline??=await work(t.driveAll(null),v=>p(v/2));const r=await work(t.driveAll(opts()),v=>p(.5+v/2)),j=judge(r),b=judge(baseline)
    out.replaceChildren(el('h3',{textContent:'Rezultat: '+shownName()}),...goals(j,b),el('p',{textContent:'Linia albă este mașina originală. Notele sunt un reper de lucru, nu un verdict.'}),el('ul',{},...plainWords(baseline,r).map(s=>el('li',{textContent:s}))),
     row(button('Salvează rezultatele',()=>save(fileName('teste','json'),JSON.stringify({format:'chisinau-taxi/teste@1',tested:setupInfo(),results:r,original:baseline,scores:j},null,1),'application/json'))))}))),out]
 }
 function feelTab(){
  const chosen=new Set(),words=el('textarea',{placeholder:'Altceva? Scrie cu vorbele tale.',ariaLabel:'Observație',maxLength:500})
  words.onkeydown=words.onkeyup=e=>e.stopPropagation() // typing must not drive the car
  const chips=row(...FEELINGS.map(f=>{const b=button(f,()=>{chosen.has(f)?chosen.delete(f):chosen.add(f);press(b,chosen.has(f))});press(b,false);return b}))
  return [el('p',{textContent:'Alege ce ai simțit acum. Se salvează împreună cu ultimele 10 secunde de condus și cu varianta încercată. Mașina nu se schimbă singură.'}),chips,words,
   row(button('Salvează observația',()=>{const n=note({feelings:[...chosen],text:words.value,setup:setupInfo(),rec:ring,build});if(!n){toast('Alege o propoziție sau scrie ceva');return}notes=[...notes,n].slice(-60);store.set('labNotes',notes);toast('Observație salvată');draw()})),
   el('h3',{textContent:'Observații salvate: '+notes.length}),el('ul',{},...notes.slice(-5).reverse().map(n=>el('li',{textContent:[...n.feelings,n.text].filter(Boolean).join('; ')+' ('+(n.setup?.shownAs||'')+')'}))),
   row(button('Descarcă observațiile',()=>save(fileName('observatii','json'),JSON.stringify(notesFile(notes,{last:ring.session(setupInfo())})),'application/json')),button('Șterge-le',b=>{if(b.dataset.sure){notes=[];store.set('labNotes',notes);draw()}else{b.dataset.sure=1;b.textContent='Sigur? Apasă din nou'}}))]
 }

 // --- technical view ------------------------------------------------------------------------------------
 function recordBar(){
  const info=el('p')
  live.push(()=>{const s=long.length/60;info.textContent=recording?(long.paused?'Pauză · ':'Se înregistrează · ')+text(s,0)+' s din 300':long.length?'Înregistrare de '+text(s,0)+' s în memorie':'Nicio înregistrare'})
  const need=()=>{if(long.length)return true;toast('Întâi înregistrează ceva');return false}
  const out=el('div'),file=el('input',{type:'file',accept:'.json,application/json',hidden:true})
  const against=(a,b)=>{const names=['speed','aLong','aLat','jerkLong','yawRate','roll','pitch','bodySlip','steer','brakePressure','iceRpm','snd.low','fov']
   out.replaceChildren(el('table',{},el('tr',{},...['Canal','referință, vârf','acum, vârf','diferență RMS'].map(t=>el('th',{textContent:t}))),...compareSessions(a,b,names).map(r=>el('tr',{},...[r.name+' '+r.unit,text(r.peakA,2),text(r.peakB,2),text(r.rms,2)].map(t=>el('td',{textContent:t}))))))}
  file.onchange=async()=>{try{kept=readSession(await file.files[0].text());toast('Referință încărcată');if(long.length)against(kept,long.session())}catch(e){toast(e.message)}file.value=''}
  return [info,row(button(recording?'Oprește':'Înregistrează',()=>{if(recording){long.stop();recording=false}else recording=true;hook();draw()}),
   button('Pauză',()=>{if(recording)long.pause()}),button('Golește',()=>{recording=false;long.start();long.stop();hook();draw()}),
   button('CSV',()=>need()&&save(fileName('telemetrie','csv'),toCSV(long.session(setupInfo())),'text/csv')),button('JSON',()=>need()&&save(fileName('telemetrie','json'),JSON.stringify(long.session(setupInfo())),'application/json'))),
   row(button('Păstrează ca referință',()=>{if(need()){kept=long.session(setupInfo());toast('Referință păstrată')}}),button('Compară cu referința',()=>{if(!kept){toast('Nu există referință');return}if(need())against(kept,long.session())}),button('Încarcă JSON',()=>file.click()),file),out]
 }
 function technicalTab(){
  const [name,names,group]=CATEGORIES[technical],plot=el('canvas',{width:880,height:224}),shown=names.slice(0,3),cells=[]
  const table=el('table',{},...names.map(n=>{const c=CHANNELS.find(c=>c.name===n),v=el('td'),pickBox=el('td',{textContent:n,title:'Sursa: '+c.source});pickBox.style.cursor='pointer'
   const mark=()=>{const i=shown.indexOf(n);pickBox.style.color=i<0?'':LINES[i%3]};pickBox.onclick=()=>{const i=shown.indexOf(n);if(i>=0)shown.splice(i,1);else{shown.push(n);if(shown.length>3)shown.shift()}for(const c of cells)c.mark()}
   cells.push({n,v,c,mark,was:''});mark();return el('tr',{},pickBox,v)}))
  live.push(()=>{for(const c of cells){const v=c.c.get(ring.sample),t=(Number.isFinite(v)?abs(v)>=1000?v.toFixed(0):v.toFixed(2):'—')+' '+c.c.unit;if(t!==c.was)c.v.textContent=c.was=t}graph(plot,shown)})
  const parts=[...recordBar(),el('h3',{textContent:name}),plot,table]
  if(name==='Performanță')parts.push(...performanceRows())
  if(name==='Sunet')parts.push(el('p',{textContent:'Valorile „snd” sunt ținte cerute mixerului, nu nivelul măsurat la difuzor. Pentru măsurare folosește fișierele WAV din „Simplu → Sunet”.'}))
  if(group)parts.push(...tuning(group))
  return parts
 }
 function graph(canvas,names){
  const c=canvas.getContext('2d'),W=canvas.width,Hh=canvas.height,n=min(ring.length,480),from=ring.length-n
  c.clearRect(0,0,W,Hh);c.strokeStyle='#ffffff22';c.lineWidth=2;c.beginPath();c.moveTo(0,Hh/2);c.lineTo(W,Hh/2);c.stroke()
  names.forEach((name,k)=>{
   let lo=Infinity,hi=-Infinity;for(let i=0;i<n;i++){const v=ring.at(name,from+i);if(v<lo)lo=v;if(v>hi)hi=v}
   if(!Number.isFinite(lo))return
   const top=max(abs(lo),abs(hi),1e-3),y=v=>Hh/2-v/top*(Hh/2-26)
   c.strokeStyle=c.fillStyle=LINES[k%3];c.lineWidth=3;c.beginPath();for(let i=0;i<n;i++){const X=i/480*W,Y=y(ring.at(name,from+i));i?c.lineTo(X,Y):c.moveTo(X,Y)}c.stroke()
   c.font='600 20px Arial';c.fillText(name+' ±'+(top>=100?top.toFixed(0):top.toFixed(2)),8+k*286,20)
  })
 }
 function tuning(group){
  const list=PARAMS.filter(p=>p.group===group),out=el('div'),draft={}
  const rows=list.map(p=>{
   const v=readParam(setup,p.id,car.mode),n=el('input',{type:'number',min:p.from,max:p.to,step:p.step,value:+v.toFixed(3),ariaLabel:p.label}),r=el('input',{type:'range',min:p.from,max:p.to,step:p.step,value:v,ariaLabel:p.label})
   n.onkeydown=n.onkeyup=e=>e.stopPropagation()
   const set=x=>{const y=min(p.to,max(p.from,+x));if(!Number.isFinite(y))return;draft[p.id]=y;n.value=r.value=y;if(!p.rebuild){setup=withParam(setup,p.id,y);config='own';trial=null;car.tune(setup)}}
   r.oninput=()=>set(r.value);n.onchange=()=>set(n.value);r.onchange=()=>r.blur()
   return el('div',{className:'param'},el('span',{textContent:p.label+' ('+p.unit+')'+(p.rebuild?' · cu repornire':'')}),n,r)
  })
  const which=el('select',{ariaLabel:'Parametru'},...list.map(p=>new Option(p.label,p.id))),file=el('input',{type:'file',accept:'.json,application/json',hidden:true})
  file.onchange=async()=>{try{const s=checkSetup(JSON.parse(await file.files[0].text()).setup);trial=null;wear('own',s);draw();toast('Reglaj încărcat')}catch{toast('Fișierul nu conține un reglaj')}file.value=''}
  const parts=[el('h3',{textContent:'Reglaje de probă'}),...rows,row(button('Aplică și reia proba',()=>{let s=setup;for(const k in draft)s=withParam(s,k,draft[k]);trial=null;wear('own',s);draw()}),button('Original',original),
   button('Salvează reglajul',()=>save(fileName('reglaj','json'),JSON.stringify({format:'chisinau-taxi/reglaj@1',build,setup},null,1),'application/json')),button('Încarcă',()=>file.click()),file)]
  const T=(head,rowsOf)=>el('table',{},el('tr',{},...head.map(t=>el('th',{textContent:t}))),...rowsOf.map(r=>el('tr',{},...r.map(t=>el('td',{textContent:t})))))
  parts.push(el('h3',{textContent:'Calibrare asistată'}),row(which,button('Baleiază parametrul',()=>task(out,async(t,p)=>{const q=PARAMS.find(x=>x.id===which.value),vals=[0,.25,.5,.75,1].map(k=>q.from+(q.to-q.from)*k),r=await work(sweep(t,q.id,vals,{setup,mode:car.mode}),p)
    out.replaceChildren(T([q.label,...r[0].goals.map(g=>g.label.split(' ')[0])],r.map(x=>[text(x.value,2),...x.goals.map(g=>text(g.score,0))])))}))),
   row(button('Sensibilitate: toți parametrii',()=>task(out,async(t,p)=>{const r=await work(sensitivity(t,{setup,mode:car.mode}),p);out.replaceChildren(el('p',{textContent:'Puncte câștigate sau pierdute când parametrul crește cu 20% din plajă.'}),T(['Parametru',...r[0].goals.map(g=>g.id.slice(0,5))],r.map(x=>[x.label,...x.goals.map(g=>text(g.points,0))])))})),
    button('Regresie față de original',()=>task(out,async(t,p)=>{baseline??=await work(t.driveAll(null),v=>p(v/2));const r=await work(t.driveAll({setup,mode:car.mode}),v=>p(.5+v/2)),d=regress(baseline,r);out.replaceChildren(el('p',{textContent:d.length?d.length+' valori diferă cu peste 5%.':'Nicio valoare nu diferă cu peste 5%.'}),T(['Test','original','acum'],d.slice(0,24).map(x=>[x.name+' · '+x.label,text(x.before,2),text(x.after,2)])))}))),out)
  return parts
 }
 function performanceRows(){
  const out=el('div'),t=el('table'),cells=['Cadre pe secundă','Durata medie a unui cadru, ms','Cel mai lung cadru, ms','Costul înregistrării, ms pe pas','Memoria telemetriei, MB'].map(l=>{const v=el('td');t.append(el('tr',{},el('td',{textContent:l}),v));return v})
  let next=0;live.push(()=>{const now=performance.now();if(now<next)return;next=now+500;const v=[text(perf(),0),text(frameSum/max(1,frames),2),text(frameMax,1),text(cost/max(1,steps),4),text((ring.bytes+long.bytes)/1048576,1)];cells.forEach((c,i)=>c.textContent=v[i]);frameSum=frames=frameMax=cost=steps=0})
  return [t,row(button('Aceleași teste la 30, 60, 120 și 144 FPS',()=>task(out,async(tr,p)=>{const r=await work(frameRates(tr,{setup,mode:car.mode}),p);out.replaceChildren(el('table',{},el('tr',{},el('th',{textContent:'Test'}),...r.map(x=>el('th',{textContent:x.fps}))),...r[0].rows.map((q,i)=>el('tr',{},el('td',{textContent:q.name}),...r.map(x=>el('td',{textContent:text(x.rows[i].value,2)}))))),el('p',{textContent:'Simulare accelerată, nu cadre desenate pe ecran.'}))}))),out]
 }

 // --- drawing the panel -----------------------------------------------------------------------------------
 function draw(){
  if(!open)return
  live=[]
  root.classList.toggle('wide',level!=='simple')
  const S=button('Simplu',()=>{level='simple';draw()},{className:'level'}),E=button('Tehnic',()=>{level='tech';draw()},{className:'level'});press(S,level==='simple');press(E,level!=='simple')
  bar.replaceChildren(S,E,button('Închide',()=>api.toggle(false)))
  const list=level==='simple'?SIMPLE:CATEGORIES,at=level==='simple'?tab:technical
  nav.replaceChildren(...list.map(([n],i)=>{const b=button(n,()=>{if(level==='simple')tab=i;else technical=i;body.scrollTop=0;draw()});press(b,i===at);return b}))
  const keep=body.scrollTop
  body.replaceChildren(...(level==='simple'?SIMPLE[tab][1]():technicalTab()))
  body.scrollTop=keep
 }
 const f=ring.frame,g=long.frame
 const api={
  toggle(on=!open){
   open=on;root.hidden=!on;document.getElementById('labTools').setAttribute('aria-expanded',String(on))
   drawn=0;if(on){hook();draw()}else{if(recording){long.stop();recording=false}car.onStep(null);live=[]}
  },
  press(keys){if(open){ring.press(keys);if(recording)long.press(keys)}},
  /** Once per drawn frame on the test track. */
  frame(dt){
   if(!open||busy())return
   const m=cam.matrixWorld.elements,q=car.state,a=audio(),now=performance.now(),ms=drawn?now-drawn:dt*1000
   drawn=now
   frames++;frameSum+=ms;frameMax=max(frameMax,ms)
   f.camX=cam.position.x;f.camY=cam.position.y;f.camZ=cam.position.z
   f.camYaw=atan2(-m[10],-m[8])*180/PI;f.camPitch=asin(max(-1,min(1,-m[9])))*180/PI;f.camRoll=asin(max(-1,min(1,m[1])))*180/PI
   const lag=f.camYaw*PI/180-q.a;f.camLag=atan2(sin(lag),cos(lag))*180/PI
   f.camBehind=(q.x-cam.position.x)*cos(q.a)+(q.z-cam.position.z)*sin(q.a);f.fov=cam.fov;f.frameMs=ms
   const s=f.sound,e=a?.on?a.engine.levels:null,r=a?.on?a.road.levels:null,slide=a?.road.slide
   s.engine=e?.engine??0;s.vpns=e?.vpns??0;s.mg2=e?.mg2??0;s.beep=e?.beep??0;s.rpm=e?.rpm??0
   s.low=r?.low??0;s.grain=r?.grain??0;s.spray=r?.spray??0;s.scrape=r?.scrape??0;s.rumble=r?.rumble??0;s.wind=r?.wind??0;s.pump=r?.pump??0
   s.beat=lab?.variant==='A'?.16:0;s.squeal=r?slide.level??0:0;s.scrub=r?slide.scrub??0:0;s.bumps=a?.road.hits??0
   if(recording){for(const k in f)if(k!=='sound')g[k]=f[k];for(const k in s)g.sound[k]=s[k]}
   since+=dt
   if(since>.1){since=0;for(const fn of live)fn()}
  },
  /** Leaving the test track: nothing of it may follow the car into the city. */
  leave(){
   if(!open&&config===home()&&!aidsOff.size&&!lab)return
   if(open)api.toggle(false)
   for(const id of aidsOff)car.setAid(id,true);aidsOff.clear()
   lab?.release();lab=labFor=null;ear=trial=null;trialAt=-1
   setup=configById(home()).setup;if(config!==home())car.tune(setup);config=home()
  },
  /** Chosen with the buttons of the test-track panel. */
  chassis(id){trial=null;trialAt=-1;config=id;setup=configById(id).setup;if(open)draw()},
  get state(){return {open,config,setup,recording,notes:notes.length,working}}
 }
 return api
}
