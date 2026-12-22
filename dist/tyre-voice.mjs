// The rubber, rebuilt in build 112. No oscillator is ever connected to the speakers here: every sound
// starts as a short simulation of tread blocks that stick and slip on rough asphalt (the way a bow
// drives a string), written once into five buffers. What the player hears is chosen, for each axle,
// by what its two contact patches do: sliding speed, direction, load and the friction power they burn.
// tyre-squeal.mjs keeps the sound of builds 106-111 for comparison.
const {min,max,abs,sqrt,exp,sin,cos,PI,hypot,floor}=Math
const clamp=(v,a=0,b=1)=>min(b,max(a,Number.isFinite(v)?v:0))
const ease=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
export const RATE=32000
/** blocks = groups of tread blocks: hz = their stiffness, spread between groups; slide = road speed under
 *  them; press, rough = steady and uneven load; loss = damping; noise = grains of asphalt torn past.
 *  seconds differ, so that no two layers ever repeat together. */
export const TEXTURES={
 scrub:{seconds:4.7,blocks:0,noise:1,band:[230,1050],grain:55,uneven:.45},
 squeal:{seconds:6.1,blocks:5,hz:760,spread:.13,slide:.9,press:1.15,rough:.55,loss:.05,noise:.20,band:[500,2600],grain:70,uneven:.35},
 skid:{seconds:5.3,blocks:6,hz:560,spread:.30,slide:1.2,press:1.0,rough:1.0,loss:.09,noise:.62,band:[260,1900],grain:48,uneven:.55},
 lock:{seconds:5.9,blocks:5,hz:330,spread:.34,slide:1.4,press:1.0,rough:1.15,loss:.12,noise:1.0,band:[150,1150],grain:34,uneven:.6},
 spin:{seconds:6.7,blocks:6,hz:980,spread:.24,slide:1.1,press:.95,rough:1.35,loss:.08,noise:1.25,band:[110,820],grain:27,uneven:.75}
}
/** One texture as samples: mean square 1, and its end runs into its start. Pure and repeatable. */
export function texture(name,rate=RATE,seconds=TEXTURES[name].seconds){
 const T=TEXTURES[name],n=floor(seconds*rate),tail=floor(.35*rate),total=n+tail,out=new Float32Array(total),dt=1/rate
 let seed=[...name].reduce((s,c)=>s*31+c.charCodeAt(0)|0,7)&0x7ffffffe|1
 const rnd=()=>(seed=seed*16807%2147483647)/1073741824-1
 const pole=hz=>1-exp(-2*PI*hz*dt)
 // Load on the patch: slow leaning, tread by tread, and the grain of the road.
 const wander=()=>{let a=0,b=0,c=0;const ka=pole(1.7),kb=pole(9),kc=pole(T.grain);return ()=>{const w=rnd();a+=(w-a)*ka;b+=(rnd()-b)*kb;c+=(rnd()-c)*kc;return (a/sqrt(ka)*.5+b/sqrt(kb)*.55+c/sqrt(kc)*.6)}}
 for(let k=0;k<T.blocks;k++){
  const base=T.hz*(1+T.spread*((k+.5)/T.blocks*2-1+.25*rnd())),press=wander(),drift=wander()
  // Three ways in which one group can shake; they are not multiples of each other.
  const ratio=[1,2.07,3.31],mass=[1,1.7,3.2],x=[0,0,0],u=[0,0,0]
  let tune=1,load=1
  for(let i=-floor(.12*rate);i<total;i++){
   if(!(i&15)){tune=1+.022*drift();load=max(0,T.press*(1+T.rough*.5*press()))}
   const v=T.slide-u[0]-u[1]-u[2],s=abs(v)
   // Rubber grips best while it hardly slides: that is what makes it sing.
   const pull=load*(v>0?1:-1)*(s<.02?s/.02:.42+.58/(1+(s-.02)/.16))
   let y=0
   for(let m=0;m<3;m++){
    const w=2*PI*base*ratio[m]*tune
    u[m]+=(pull*w*.42/mass[m]-2*T.loss*w*u[m]-w*w*x[m])*dt;x[m]+=u[m]*dt;y+=u[m]
   }
   if(i>=0)out[i]+=y
  }
 }
 const level=()=>{let s=0;for(const v of out)s+=v*v;return sqrt(s/total)||1}
 if(T.blocks){const a=1/level();for(let i=0;i<total;i++)out[i]*=a}
 // Torn rubber and stones: noise in a band, in uneven bursts.
 const torn=wander(),[lo,hi]=T.band,kl=pole(lo),kh=pole(hi),dust=new Float32Array(total);let a=0,b=0,c=0,g=1,p=0
 for(let i=0;i<total;i++){
  if(!(i&15))g=max(.08,1+T.uneven*torn())
  p+=(g-p)*.02;const w=rnd();a+=(w-a)*kh;c+=(a-c)*kh;b+=(c-b)*kl;dust[i]=(c-b)*p
 }
 let e=0;for(const v of dust)e+=v*v;const d=T.noise/(sqrt(e/total)||1)
 for(let i=0;i<total;i++)out[i]+=dust[i]*d
 const loop=new Float32Array(n)
 for(let i=0;i<n;i++){const t=i/tail;loop[i]=i<tail?out[i]*sin(t*PI/2)+out[n+i]*cos(t*PI/2):out[i]}
 let s=0;for(const v of loop)s+=v*v;const norm=1/sqrt(s/n)
 for(let i=0;i<n;i++)loop[i]*=norm
 return loop
}
/** Loudest each layer may get (RMS before the master gain). [G] by ear and by level against build 111. */
export const LEVEL={scrub:.046,squeal:.150,skid:.150,lock:.112,spin:.155,loose:.065}
/** How much each ground lets rubber sing, and how much it hisses or crunches instead. */
export const GROUND={asphalt:[1,0],wetAsphalt:[.10,.5],paving:[.45,.15],gravel:[0,1],dirt:[0,.8],grass:[0,.7],packedSnow:[0,.45],ice:[0,.10]}
const layer=()=>({scrub:0,squeal:0,skid:0,lock:0,spin:0,loose:0,rub:0,pace:0,side:0,abs:false})
export const tyreState=()=>({front:layer(),rear:layer()})
/** What each axle should sound like now, 0..1 for every layer. Pure; writes into `o`. */
export function tyreMix(state,kind='asphalt',o=tyreState()){
 for(const k in o){const a=o[k];for(const n in a)a[n]=0;a.abs=false}
 if(!state||state.airborne||state.attitude)return o
 const v=abs(state.speed||0),wet=clamp(state.wetness)
 for(const c of state.corners){
  if(c.grounded===false||c.lost)continue
  const a=c.f>0?o.front:o.rear,name=kind==='asphalt'?c.surface||'asphalt':kind
  let [dry,loose]=GROUND[name]||GROUND.asphalt
  if(name==='asphalt'||name==='paving'){loose=max(loose,.5*wet);dry*=1-.9*wet}
  const side=abs(c.side||0),along=c.along??((c.slip||0)>0?-1:1)*(c.rub||0),rub=hypot(along,side)
  // Friction power over what a fully loaded, fully sliding tyre burns at this sliding speed: how hard it works.
  const load=c.load||4900,work=clamp(c.load?(c.heat||0)/(9.5*4900*max(.4,rub)):ease(.02,.2,rub/max(3,v)),0,1.25)
  const angle=side/max(2.5,v),turning=ease(3.5,10,v)
  // Loading up, still gripping: a dry rub that grows with cornering force.
  const press=c.load?ease(.45,1,c.grip||0):ease(.02,.09,angle)
  const spin=along>0?ease(.9,3.5,along)*ease(.12,.4,along/max(1.5,v+along)):0
  const lock=along<0?ease(.8,2.6,-along)*ease(.18,.6,-along/max(1,v)):0
  const slide=turning*(1-max(spin,lock))
  const sing=slide*ease(.062,.17,angle)*ease(.5,1.6,side),drag=slide*ease(.17,.42,angle)*ease(1.6,5,side)
  // A tyre braked to the edge chirps without ever locking.
  const chirp=along<0?.55*ease(.035,.13,-along/max(3,v))*ease(.6,2.4,-along)*(1-lock):0
  const w=sqrt(clamp(work,0,1.2)),part=.62*sqrt(load/4900)
  a.scrub+=part*press*turning*(1-.6*max(sing,lock,spin))*dry
  a.squeal+=part*(1.35*sing*(1-.5*drag)+chirp)*w*dry
  a.skid+=part*1.25*drag*w*dry
  a.lock+=part*2.4*lock*w*dry
  a.spin+=part*2.7*spin*w*dry
  a.loose+=part*max(spin,lock,.8*slide*ease(.06,.2,angle))*loose
  a.rub=max(a.rub,rub);a.pace=max(a.pace,abs(along));a.side+=(c.r<0?-1:1)*rub*load/9800
  if(c.abs)a.abs=true
 }
 for(const k in o){const a=o[k];for(const n in LEVEL)a[n]=min(1,a[n]);a.side=clamp(a.side/max(.8,a.rub),-1,1)}
 return o
}
/** Playing speed of a layer: how fast the tread is dragged over the road, never by the key pressed. */
export const paceOf=(name,a)=>name==='scrub'?.8+.035*min(20,a.rub+4):name==='squeal'?.86+.034*min(9,a.rub):name==='skid'?.80+.028*min(14,a.rub)
 :name==='lock'?.52+.034*min(20,a.rub):name==='spin'?.62+.036*min(18,a.pace):1
/** Where the axles are from each camera: [gain, highest frequency] for front and rear. */
export const AXLES={near:{front:[.80,5200],rear:[1,9000]},far:{front:[.85,4200],rear:[1,5200]},hood:{front:[1.12,9000],rear:[.55,2600]},roof:{front:[.95,3600],rear:[.85,3000]}}
/** `noise` = the shared white noise. Buffers are written one at a time, between frames. */
export function tyreVoice(ctx,outputs,noise,{later=f=>setTimeout(f,0),recorded={}}={}){
 const names=Object.keys(TEXTURES),axles={},mix=tyreState();let alive=false
 for(const side of ['front','rear']){
  const amp=ctx.createGain(),tone=ctx.createBiquadFilter()
  tone.type='lowpass';tone.Q.value=.4;tone.frequency.value=AXLES.near[side][1]
  amp.connect(tone).connect(outputs[side])
  const hiss=ctx.createBufferSource(),band=ctx.createBiquadFilter(),level=ctx.createGain()
  hiss.buffer=noise;hiss.loop=true;hiss.playbackRate.value=side==='front'?.71:.64;band.type='bandpass';band.frequency.value=900;band.Q.value=.5;level.gain.value=0
  hiss.connect(band).connect(level).connect(amp);hiss.start()
  axles[side]={amp,tone,level,band,layers:{},walk:0,step:0,heard:{}}
 }
 function add(name,samples,rate){
  if(ctx.state==='closed')return
  const buffer=samples.getChannelData?samples:ctx.createBuffer(1,samples.length,rate)
  if(buffer!==samples)buffer.getChannelData(0).set(samples)
  for(const side of ['front','rear']){
   const source=ctx.createBufferSource(),gain=ctx.createGain()
   source.buffer=buffer;source.loop=true;gain.gain.value=0
   source.connect(gain).connect(axles[side].amp)
   source.start(0,buffer.duration*(side==='front'?.13:.58))
   axles[side].layers[name]={source,gain}
  }
 }
 const ready=names.reduce((p,name)=>p.then(()=>new Promise(done=>later(()=>{add(name,recorded[name]||texture(name),RATE);done()}))),Promise.resolve()).then(()=>{alive=true}).catch(()=>{})
 let seed=4177
 return {mix,ready,get alive(){return alive},axles,
  update(state,kind,dt,view='near',level=1){
   tyreMix(state,kind,mix)
   const t=ctx.currentTime,place=AXLES[view]||AXLES.near
   for(const side in axles){
    const a=axles[side],m=mix[side]
    a.amp.gain.setTargetAtTime(place[side][0]*level,t,.05);a.tone.frequency.setTargetAtTime(place[side][1],t,.06)
    // No two moments alike: the pitch leans about by a few percent, slowly and without a pattern.
    seed=seed*16807%2147483647;a.step+=((seed/1073741824-1)*.9-a.step)*min(1,dt*7);a.walk+=(a.step-a.walk)*min(1,dt*5)
    for(const name in a.layers){
     const {source,gain}=a.layers[name],want=m[name]*LEVEL[name],was=a.heard[name]||0
     // It bites quickly and lets go more slowly, as warm rubber does; under ABS it follows each release.
     gain.gain.setTargetAtTime(want,t,m.abs?.014:want>was?.030:name==='scrub'?.10:.085);a.heard[name]=want
     source.playbackRate.setTargetAtTime(paceOf(name,m)*(1+.10*a.walk),t,.07)
    }
    a.level.gain.setTargetAtTime(m.loose*LEVEL.loose*3.2,t,.05);a.band.frequency.setTargetAtTime(600+55*min(20,m.rub),t,.08)
   }
  }}
}
