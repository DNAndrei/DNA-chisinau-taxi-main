// Listening tools for the test track: solo and mute per channel, the A/B test of the periodic tyre
// hum, and the same drives rendered to WAV. Until something is switched here, the game's own audio
// graph is not touched; release() puts every wire back.
import {hybrid} from './hybrid.mjs'
import {roadAudio,ROLL} from './road-audio.mjs'
const {min,max,abs,sqrt,PI,sin,cos,log10,floor,round}=Math
/** name -> label. `none` lists what people may look for and the game does not have. */
export const CHANNELS={
 engine:'Motor pe benzină',motor:'Motor electric (tonul jos)',inverter:'Invertor (tonul înalt)',vpns:'Avertizare pietoni (VPNS)',beep:'Semnal marșarier',
 rolling:'Rulaj anvelope',strain:'Anvelope aproape de limită',spray:'Apă de pe roți',scrub:'Anvelope pe teren moale',squeal:'Scârțâit (sunetul din 111)',rubber:'Alunecarea anvelopelor (112)',wind:'Vânt',rumble:'Pavaj și iarbă',knocks:'Suspensie, borduri, impact',pump:'Pompa ABS',scrape:'Metal târât'}
export const MISSING=['Ambianța orașului: nu există încă o sursă separată.','Scârțâitul suspensiei: nu există; loviturile de suspensie și impactul au un singur canal.']
/** B = the game. A = the once-per-turn swell of the tyre hum from builds 108-110, kept only to compare.
 *  The swell adds a little power; `gain` takes it back so that both are equally loud. */
export const SWELL=.16
export const VARIANTS={A:{beat:SWELL,gain:1/sqrt(1+SWELL**2/2)},B:{beat:0,gain:1}}
export const SPEEDS=[5,10,20,30,50,70,90,130]

/** Hands on a running audio graph. engine = hybrid(...), road = roadAudio(...). */
export function audioLab(ctx,engine,road){
 const taps=new Map(),muted=new Set();let solo=null,variant='B'
 const wires=name=>engine?.parts[name]||road?.parts[name]||[]
 function tap(name){
  if(taps.has(name))return taps.get(name)
  const list=wires(name).map(([node,dest])=>{const g=ctx.createGain();node.disconnect(dest);node.connect(g).connect(dest);return {node,dest,g}})
  taps.set(name,list);return list
 }
 const only=name=>Array.isArray(solo)?solo.includes(name):solo===name
 const level=name=>(solo?only(name):!muted.has(name))?1:0
 function apply(){
  for(const name of Object.keys(CHANNELS)){
   const v=level(name)
   if(v===1&&!taps.has(name))continue
   for(const {g} of tap(name))g.gain.setTargetAtTime(v,ctx.currentTime,.015)
  }
 }
 const api={
  get variant(){return variant},get solo(){return solo},muted:name=>muted.has(name),
  setVariant(name){
   variant=name;const v=VARIANTS[name],t=ctx.currentTime
   road.beatDepth.gain.setTargetAtTime(v.beat,t,.03)
   // The hum alone is matched: its own gain node, the one the swell moves around.
   road.parts.rolling[0][0].gain.setTargetAtTime(v.gain,t,.03)
  },
  setSolo(name){solo=solo===name?null:name;apply();return solo},
  setMuted(name,on=!muted.has(name)){on?muted.add(name):muted.delete(name);apply();return on},
  /** Everything as the game made it. */
  release(){
   api.setVariant('B');solo=null;muted.clear()
   for(const list of taps.values())for(const {node,dest,g} of list){node.disconnect(g);g.disconnect();node.connect(dest)}
   taps.clear()
  }}
 return api
}

// --- drives for listening -------------------------------------------------------------------------
const corner=c=>({abs:c.abs,surface:c.surface,slip:c.slip,side:c.side,lock:c.lock,rub:c.rub,along:c.along,heat:c.heat,lost:c.lost,travel:c.travel,bump:c.bump,load:c.load,grip:c.grip,r:c.r,grounded:c.grounded,f:c.f})
/** What the sound modules read from the car, once per physics step. */
export function snapshot(q,keys){
 const d=q.drivetrain
 return {v:q.velocity,keys,d:{rpm:d.rpm,load:d.load,iceOn:d.iceOn,regen:d.regen,mg2Torque:d.mg2Torque,mg2Rpm:d.mg2Rpm,charging:d.charging},
  s:{speed:q.speed,velocity:q.velocity,pedal:q.pedal,airborne:q.airborne,attitude:null,wetness:q.wetness||0,scrapes:[],abs:{...q.abs},corners:q.corners.map(corner)}}
}
/** A steady drive at `kmh` on the private track: the same frames feed A and B. */
export function steadyDrive(track,kmh,seconds=6,setup=null){
 const {car}=track,q=car.state,frames=[]
 car.tune(setup);car.setMode('arcade');car.setDrive('normal');car.setWetness(0);car.reset(0,0,0,kmh/3.6)
 for(let i=0;i<120+seconds*60;i++){
  const keys={cruise:min(.8,max(.001,.25*(kmh/3.6-q.velocity)+.012+kmh*.0006))};car.advance(1/60,keys)
  if(i>=120)frames.push(snapshot(q,{}))
 }
 return frames
}
/** Renders frames through the real sound modules, faster than real time.
 *  fps = how often the game would call update(); solo = one channel only. Returns Float32Array. */
export async function renderDrive(frames,{variant='B',fps=60,view='near',solo=null,rate=48000,sound='112'}={}){
 const Offline=globalThis.OfflineAudioContext
 if(!Offline?.prototype.suspend)throw new Error('Browserul nu poate genera sunet offline; folosește Chrome, Edge sau Safari')
 const T=frames.length/60,ctx=new Offline(1,Math.ceil(T*rate),rate),out=ctx.createGain();out.gain.value=.95;out.connect(ctx.destination)
 const e=hybrid(ctx,out),r=roadAudio(ctx,out,{later:f=>f()}),lab=audioLab(ctx,e,r)
 await e.ready;await r.ready;r.setSound(sound);lab.setVariant(variant);if(solo)lab.setSolo(solo)
 const step=t=>{const f=frames[min(frames.length-1,floor(t*60+1e-6))];e.update(1/fps,f.v,f.keys,0,f.d,{view,ready:true,vpns:true,beep:true});r.update(f.s,'asphalt',1/fps,view)}
 for(let i=1;i<T*fps-1;i++)ctx.suspend(i/fps).then(()=>{step(ctx.currentTime);ctx.resume()})
 step(0)
 return (await ctx.startRendering()).getChannelData(0)
}

// --- measuring ------------------------------------------------------------------------------------
export const decibels=x=>20*log10(max(1e-9,x))
/** Loudness after ITU-R BS.1770 K-weighting, ungated, in LUFS. For 48 kHz. */
export function loudness(x){
 const run=(a,b0,b1,b2,a1,a2)=>{const y=new Float32Array(a.length);let p=0,q=0,r=0,s=0;for(let i=0;i<a.length;i++){const v=b0*a[i]+b1*p+b2*q-a1*r-a2*s;q=p;p=a[i];s=r;r=y[i]=v}return y}
 const y=run(run(x,1.53512485958697,-2.69169618940638,1.19839281085285,-1.69065929318241,.73248077421585),1,-2,1,-1.99004745483398,.99007225036621)
 let s=0;for(const v of y)s+=v*v
 return -.691+10*log10(max(1e-12,s/y.length))
}
/** Loudness curve of a sound, 200 values a second. */
export function envelope(x,rate=48000){
 const hop=round(rate/200),out=new Float32Array(floor(x.length/hop))
 for(let i=0;i<out.length;i++){let s=0;for(let k=i*hop;k<(i+1)*hop;k++)s+=x[k]*x[k];out[i]=sqrt(s/hop)}
 return out
}
/** How deep the loudness swings `hz` times a second: 0 = steady, 1 = from silence to double. */
export function pulse(env,hz){
 let re=0,im=0,sum=0,w=0
 for(let i=0;i<env.length;i++){const h=.5-.5*cos(2*PI*i/(env.length-1)),t=2*PI*hz*i/200;re+=h*env[i]*cos(t);im+=h*env[i]*sin(t);sum+=h*env[i];w+=h}
 return sum?2*sqrt(re*re+im*im)/sum:0
}
/** Strongest swings between .8 and 60 a second, best first. */
export function pulses(env,count=4){
 const all=[];for(let hz=.8;hz<60;hz+=.1)all.push([hz,pulse(env,hz)])
 const tops=all.filter(([,v],i)=>i&&i<all.length-1&&v>=all[i-1][1]&&v>all[i+1][1]).sort((a,b)=>b[1]-a[1]),out=[]
 for(const t of tops){if(out.every(o=>abs(o[0]-t[0])>.5))out.push(t);if(out.length===count)break}
 return out.map(([hz,depth])=>({hz,depth}))
}
/** Mean speed of recorded frames after the first second, km/h. */
export const meanSpeed=frames=>3.6*frames.slice(60).reduce((s,f)=>s+f.v,0)/max(1,frames.length-60)
/** Full turns of a wheel per second. */
export const wheelHz=kmh=>kmh/3.6/ROLL.rim
export function report(x,kmh,rate=48000){
 const cut=x.subarray(rate),env=envelope(cut,rate),hz=wheelHz(kmh)
 let near=0;for(let i=1;i<=6;i++)for(const s of [-1,1])near+=pulse(env,max(.3,hz+s*(.6+.2*i)))/12
 return {kmh,wheelHz:hz,lufs:loudness(cut),atWheel:pulse(env,hz),around:near,strongest:pulses(env)}
}
/** 16-bit mono WAV. */
export function toWav(x,rate=48000){
 const v=new DataView(new ArrayBuffer(44+x.length*2)),text=(at,s)=>{for(let i=0;i<4;i++)v.setUint8(at+i,s.charCodeAt(i))}
 text(0,'RIFF');v.setUint32(4,36+x.length*2,true);text(8,'WAVE');text(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true)
 v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);text(36,'data');v.setUint32(40,x.length*2,true)
 for(let i=0;i<x.length;i++)v.setInt16(44+i*2,max(-1,min(1,x[i]))*32767,true)
 return v.buffer
}
/** A then B then A then B, one second of silence between, equal soft starts. */
export function alternate(a,b,{rate=48000,part=5,rounds=2}={}){
 const n=min(part*rate,a.length,b.length),gap=round(.6*rate),fade=round(.03*rate),out=new Float32Array((n+gap)*2*rounds)
 for(let k=0;k<2*rounds;k++){const x=k%2?b:a,from=x.length-n;for(let i=0;i<n;i++)out[k*(n+gap)+i]=x[from+i]*min(1,i/fade,(n-i)/fade)}
 return out
}
