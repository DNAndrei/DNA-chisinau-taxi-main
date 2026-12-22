// Tyres rolling on the road, ABS pump, dragging metal, wind, suspension and metal impacts.
// Sliding tyres come from tyre-voice.mjs (tyre-squeal.mjs = the sound of build 111, for comparison); engine, motor and warning sounds from hybrid.mjs.
import {squealMix,squealVoice} from './tyre-squeal.mjs'
import {tyreVoice} from './tyre-voice.mjs'
import {placeBus} from './audio-place.mjs'
import {loadSamples,sampleVoice,SAMPLES} from './samples.mjs'
const {min,max,abs,sqrt,PI}=Math
const clamp=(v,a=0,b=1)=>min(b,max(a,Number.isFinite(v)?v:0))
/** The pump may sound only while a channel really cycles, the driver is on the pedal and the car
 *  is above the speed where ABS lets go. Stability control uses the same valves without the pedal. */
export function pumpRuns(state){
 return !!state&&!state.airborne&&!state.attitude&&abs(state.speed)>PUMP.minSpeed&&(state.pedal||0)>.05&&state.corners.some(c=>c.abs)
}
const ease=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
// Tyre noise on tarmac, m/s. low: warm 60-170 Hz hum. grain: the texture of the road, from ~28 km/h.
// Until build 110 `beat` was .16: the hum swelled once per turn of the wheel and sounded like a steam
// engine. The level makes up for the power that swell added.
export const ROLL={low:{from:.8,to:8,level:.0684,freq:[92,118]},grain:{from:7.8,to:22,level:.013,freq:[330,560]},
 spray:{from:3.5,to:20,level:.03},rim:1.93,beat:0}
/** Kerbs, potholes and landings, told apart from ordinary suspension travel. Pure.
 *  A wheel that merely droops over a crest makes no noise: only a fast compression, or tyres
 *  meeting the road again after real air time, count. */
export const BUMP={speed:1.05,braking:1.7,travel:.014,air:.085,cooldown:.18,any:.12,settle:.3}
export function createBumps(){
 const wheels=Array.from({length:4},()=>({travel:NaN,off:0,wait:0,drop:0,since:0}))
 let gap=0,fresh=BUMP.settle
 const s={contact:1,axle:'front'}
 return {state:s,
  reset(){for(const w of wheels){w.travel=NaN;w.off=w.wait=w.drop=w.since=0}gap=0;fresh=BUMP.settle;s.contact=1},
  /** 0 = silence, otherwise how hard the hit was, up to 1. */
  step(state,dt){
   if(!state||!(dt>0))return 0
   gap-=dt;fresh-=dt
   let best=0,hit=-1,down=0
   const floor=state.pedal>.05?BUMP.braking:BUMP.speed
   for(let i=0;i<4;i++){
    const w=wheels[i],c=state.corners[i],now=c?.travel
    w.wait-=dt
    if(!Number.isFinite(now)){w.travel=NaN;w.drop=0;continue}
    // Contact flickers for a tick or two on every seam: believe it only after `air` seconds.
    const flown=w.off
    w.off=c.grounded===false?w.off+dt:0
    if(w.off<BUMP.air)down++
    if(!Number.isFinite(w.travel)){w.travel=now;continue}
    // Physics runs at 60 Hz whatever the screen does, so time the change between two real readings.
    w.since+=dt
    if(now===w.travel&&w.since<.05)continue
    const rate=(w.travel-now)/max(w.since,1/60)
    w.drop=rate>.25?w.drop+w.travel-now:0
    w.travel=now;w.since=0
    const landed=flown>=BUMP.air&&!w.off,need=landed?floor*.8:floor
    if(rate>need&&(landed||w.drop>BUMP.travel)&&w.wait<=0&&rate-need>=best){best=rate-need+1e-6;hit=i}
   }
   s.contact=down/4
   if(hit<0||gap>0||fresh>0||!(state.speed>2))return 0
   // The other wheel of the axle meets the same edge: one sound for both.
   gap=BUMP.any
   const f=state.corners[hit].f;s.axle=f>0?'front':'rear'
   for(let i=0;i<4;i++)if(i===hit||state.corners[i]?.f===f)wheels[i].wait=BUMP.cooldown
   return .12+.88*clamp(best/2.4)
  }}
}
/** Loudness targets (RMS, before the master gain) from car.state. Pure. */
export function roadMix(state,kind='asphalt'){
 const mix={pump:0,scrape:0,rumble:0,rumbleFreq:300,low:0,lowFreq:ROLL.low.freq[0],grain:0,grainFreq:ROLL.grain.freq[0],beat:0,spray:0,wind:0,windFreq:700,strain:0,strainFreq:420,side:0}
 if(!state)return mix
 const v=abs(clamp(state.speed,0,60))
 if(!state.airborne&&!state.attitude){
  // Low and soft: felt under the engine, never on top of it.
  if(pumpRuns(state)){
   let pumping=0
   for(const c of state.corners)if(c.abs)pumping++
   mix.pump=.026+.004*pumping
  }
  let drag=0
  for(const s of state.scrapes||[])drag=max(drag,s.power)
  mix.scrape=.04*sqrt(drag)
  const move=clamp((v-1)/11)
  mix.rumble=kind==='grass'?.085*move:kind==='paving'?.06*move:0
  mix.rumbleFreq=kind==='paving'?330+v*9:190+v*6
  if(kind==='asphalt'){
   let stones=0,ice=0,setts=0,snow=0
   for(const c of state.corners){if(c.surface==='gravel'||c.surface==='dirt')stones++;if(c.surface==='ice')ice++;if(c.surface==='paving')setts++;if(c.surface==='packedSnow')snow++;if(c.surface==='grass')stones+=.8}
   const {low,grain,spray,rim}=ROLL,firm=1-.8*(ice+snow)/4
   mix.low=low.level*ease(low.from,low.to,v)*(.62+.38*clamp(v/32))*firm
   mix.lowFreq=low.freq[0]+(low.freq[1]-low.freq[0])*clamp(v/33)
   mix.grain=grain.level*ease(grain.from,grain.to,v)*firm
   mix.grainFreq=grain.freq[0]+(grain.freq[1]-grain.freq[0])*clamp((v-grain.from)/25)
   mix.beat=v/rim
   mix.spray=spray.level*ease(spray.from,spray.to,v)*max(clamp(state.wetness),state.corners.some(c=>c.surface==='wetAsphalt')?1:0)
   // Chassis C knows how hard each tyre works: the rubber is heard loading up before it lets go.
   let work=0,left=0,right=0
   for(const c of state.corners){
    const u=c.grounded===false?0:ease(.52,1.02,c.grip||0),e=u*(c.load||0)/4000*(c.surface==='asphalt'||!c.surface?1:.35)
    work+=e*e;if(c.r<0)left+=e;else right+=e
   }
   mix.strain=.034*min(1,sqrt(work)/1.6)*ease(2.5,13,v)
   mix.strainFreq=300+9*v+140*min(1,work)
   mix.side=left+right>.02?(right-left)/(left+right+.4):0
   if(stones)mix.rumble=.075*move*stones/4,mix.rumbleFreq=420+v*8
   if(setts)mix.rumble=.06*move*setts/4,mix.rumbleFreq=330+v*9
   if(snow)mix.rumble=.034*move*snow/4,mix.rumbleFreq=240+v*4
  }
 }
 // A fine breath from about 28 km/h: with the engine off, tyres and air are all there is to hear.
 mix.wind=.072*clamp((v-7.6)/30)**1.35
 mix.windFreq=480+v*22
 return mix
}
// RMS of uniform white noise after a biquad band-pass. Dividing by it makes the targets
// above real loudness; without it a narrow filter leaves almost nothing to hear.
export const bandLevel=(freq,q,rate)=>sqrt(1/3)*sqrt(min(1,PI*freq/q/rate))
// Pump motor and valve block: two clean tones swelling at the pace of the valves. No noise at all.
export const PUMP={hz:[104,156],rate:[10,14],lowpass:240,attack:.05,release:.045,minSpeed:3.8}
export function roadAudio(ctx,output,{later}={}){
 const rate=ctx.sampleRate,noise=ctx.createBuffer(1,Math.floor(rate*5.3),rate),data=noise.getChannelData(0)
 let seed=7717
 for(let i=0;i<data.length;i++){seed=seed*16807%2147483647;data[i]=seed/1073741824-1}
 // Silences everything if the frame loop stops calling update().
 const bus=ctx.createGain();bus.gain.value=0;bus.connect(output)
 const tyres=placeBus(ctx,bus,'tyres'),air=placeBus(ctx,bus,'wind'),blows=placeBus(ctx,output,'knocks')
 let rough=0,last=[0,0,0,0]
 function voice(freq,q,dest,pace){
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),amp=ctx.createGain()
  source.buffer=noise;source.loop=true;source.playbackRate.value=pace
  filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=q;amp.gain.value=0
  source.connect(filter).connect(amp).connect(dest);source.start()
  return {source,amp,set(level,f,t,tau){
   filter.frequency.setTargetAtTime(f,t,.05)
   amp.gain.setTargetAtTime(level/bandLevel(f,q,rate),t,tau)
  }}
 }
 // Rolling: two noise bands, the lower one breathing at the pace of the wheel.
 const rolling=ctx.createGain(),beat=ctx.createOscillator(),beatDepth=ctx.createGain()
 rolling.gain.value=1;beat.type='sine';beat.frequency.value=4;beatDepth.gain.value=ROLL.beat
 rolling.connect(tyres.input);beat.connect(beatDepth).connect(rolling.gain);beat.start()
 const low=voice(ROLL.low.freq[0],.85,rolling,.47),grain=voice(ROLL.grain.freq[0],.9,tyres.input,.77),spray=voice(1900,.6,tyres.input,1.03)
 const bumps=createBumps(),strain=voice(420,1.1,tyres.input,.94),squeal=squealVoice(ctx,tyres.input,noise),scrub=voice(430,.8,tyres.input,.71),slide={}
 let rollSample=null,squealSample=null
 loadSamples(ctx).then(found=>{
  if(found['tire-roll'])rollSample=sampleVoice(ctx,found['tire-roll'],bus)
  if(found['tire-squeal'])squealSample=sampleVoice(ctx,found['tire-squeal'],bus)
 }).catch(()=>{})
 // Build 112: rubber on asphalt for each axle, each on its own side of the picture.
 const frontTyres=placeBus(ctx,bus,'tyres'),rearTyres=placeBus(ctx,bus,'tyres'),slideBus={front:ctx.createGain(),rear:ctx.createGain()}
 slideBus.front.connect(frontTyres.input);slideBus.rear.connect(rearTyres.input)
 const rubber=tyreVoice(ctx,slideBus,noise,later?{later}:{})
 let sound='112'
 const scrape=voice(520,.8,bus,.91),rumble=voice(300,.9,tyres.input,.83),wind=voice(700,.7,air.input,1.11)
 // tones -> swell (0..1, a raised sine) -> low-pass -> gate. The gate is at exactly 0 when shut.
 const pumpGate=ctx.createGain(),pumpSoft=ctx.createBiquadFilter(),swell=ctx.createGain(),depth=ctx.createGain()
 pumpGate.gain.value=0;pumpSoft.type='lowpass';pumpSoft.frequency.value=PUMP.lowpass;pumpSoft.Q.value=.5
 swell.gain.value=.5;depth.gain.value=.5
 swell.connect(pumpSoft).connect(pumpGate).connect(bus)
 const tone=(type,hz,level,dest)=>{
  const osc=ctx.createOscillator(),amp=ctx.createGain()
  osc.type=type;osc.frequency.value=hz;amp.gain.value=level
  osc.connect(amp).connect(dest);osc.start()
  return osc
 }
 tone('triangle',PUMP.hz[0],1,swell);tone('sine',PUMP.hz[1],.45,swell)
 const pace=ctx.createOscillator();pace.type='sine';pace.frequency.value=12
 pace.connect(depth).connect(swell.gain);pace.start()
 let pumpLevel=0
 // A linear ramp reaches zero; an exponential one would leave a tail.
 function setPump(level,t){
  if(level===pumpLevel)return
  const g=pumpGate.gain,from=pumpLevel
  if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(t)
  else{g.cancelScheduledValues(t);g.setValueAtTime(from,t)}
  g.linearRampToValueAtTime(level,t+(level?PUMP.attack:PUMP.release))
  pumpLevel=level
 }
 // Knocks from the road and metal, apart from the steady voices.
 const knocks=ctx.createGain();knocks.connect(blows.input)
 // attack: a noise burst that starts at full level is heard as a click.
 function burst(level,freq,q,duration,attack=.004){
  const t=ctx.currentTime,source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),amp=ctx.createGain()
  source.buffer=noise;filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=q
  amp.gain.setValueAtTime(0,t)
  amp.gain.linearRampToValueAtTime(level/bandLevel(freq,q,rate),t+attack)
  amp.gain.exponentialRampToValueAtTime(.001,t+duration)
  amp.gain.linearRampToValueAtTime(0,t+duration+.018)
  source.connect(filter).connect(amp).connect(knocks)
  source.onended=()=>amp.disconnect()
  source.start(t,Math.random()*4);source.stop(t+duration+.025)
 }
 // One wheel over an edge, in the order it happens: the tyre takes it, the damper stops the wheel, the
 // body panel answers. The rear beam is lighter and looser than the front struts, so it sounds shorter and higher.
 function knock(hit,axle){
  const k=axle==='rear'?1.22:1
  burst(.05+.20*hit,74*k,.8,.15,.008)
  burst(.026+.115*hit,168*k,3.2,.15,.010);burst(.016+.080*hit,297*k,4.5,.12,.012);burst(.006+.040*hit*hit,540*k,3.5,.09,.012)
 }
 let asked=null,hits=0
 return {
  /** For audio-lab.mjs: where each channel leaves this module ([node, destination]), the breathing of
   *  the tyre hum, and the last loudness targets. Reading them changes nothing. */
  parts:{rolling:[[rolling,tyres.input],[grain.amp,tyres.input]],strain:[[strain.amp,tyres.input]],spray:[[spray.amp,tyres.input]],scrub:[[scrub.amp,tyres.input]],squeal:[[squeal.amp,tyres.input]],rubber:[[slideBus.front,frontTyres.input],[slideBus.rear,rearTyres.input]],scrape:[[scrape.amp,bus]],
   rumble:[[rumble.amp,tyres.input]],wind:[[wind.amp,air.input]],pump:[[pumpGate,bus]],knocks:[[knocks,blows.input]]},
  /** '112' = the rebuilt tyres and suspension, '111' = as before. Both run on the same car. */
  setSound(name){sound=name==='111'?'111':'112'},get sound(){return sound},ready:rubber.ready,rubber,
  beatDepth,get levels(){return asked},slide,get hits(){return hits},
  update(state,kind,dt,view='near'){
   if(ctx.state==='closed')return
   const t=ctx.currentTime,mix=asked=roadMix(state,kind)
   const hit=bumps.step(state,dt),touch=bumps.state.contact
   const own=rollSample?0:1
   // The same small bumps that move the wheels, as a coarser, louder road.
   let shake=0
   if(state)for(let i=0;i<4;i++){const b=state.corners[i]?.bump||0;shake+=abs(b-last[i])/max(dt,.004);last[i]=b}
   rough+=(min(1,shake/.55)-rough)*(1-Math.exp(-dt/(shake/.55>rough?.03:.14)))
   if(rough>.01){mix.rumble=max(mix.rumble,.060*rough);mix.rumbleFreq=210+4*abs(state?.speed||0)}
   tyres.set(view,t,mix.side);air.set(view,t);blows.set(view,t)
   const fresh=sound==='112'&&rubber.alive
   rubber.update(state,kind,dt,view,fresh?1:0)
   frontTyres.set(view,t,rubber.mix.front.side);rearTyres.set(view,t,rubber.mix.rear.side)
   strain.set(fresh?0:mix.strain*touch,mix.strainFreq,t,.05)
   low.set(mix.low*touch*own,mix.lowFreq,t,.12);grain.set(mix.grain*touch*own,mix.grainFreq,t,.16)
   rollSample?.set((mix.low+mix.grain)*touch*4,.6+.4*abs(state?.speed||0)/SAMPLES['tire-roll'].speed,t,.12)
   // While ABS works the squeal must break off with every release of the valve.
   squealMix(state,kind,slide)
   const tau=slide.quick?.011:.032
   squeal.set(squealSample||fresh?0:slide.level,slide.freq,t,tau);squealSample?.set(fresh?0:slide.level*4,.8+.4*(slide.freq-780)/570,t,tau)
   scrub.set(fresh?0:slide.scrub,430,t,.05)
   spray.set(mix.spray*touch,1500+mix.beat*70,t,.15)
   if(mix.beat)beat.frequency.setTargetAtTime(max(.5,mix.beat),t,.1)
   scrape.set(mix.scrape,520,t,.05);rumble.set(mix.rumble*touch,mix.rumbleFreq,t,.09);wind.set(mix.wind,mix.windFreq,t,.16)
   // Tone level for the wanted RMS: triangle and sine together, times the swell (.61 RMS).
   setPump(mix.pump?mix.pump/.40:0,t)
   if(mix.pump)pace.frequency.setTargetAtTime(max(PUMP.rate[0],min(PUMP.rate[1],state.abs?.rate||12)),t,.08)
   bus.gain.cancelScheduledValues(t);bus.gain.setTargetAtTime(1,t,.02);bus.gain.setTargetAtTime(0,t+.35,.04)
   if(hit&&sound==='112'){hits++;knock(hit,bumps.state.axle)}
   else if(hit){hits++;burst(.05+.19*hit,88,.9,.17,.02);burst(.012+.085*hit,290,1.2,.10,.018)}
  },
  /** Refrigerant leaving a split condenser: one short soft breath. */
  hiss(){if(ctx.state!=='closed'){burst(.035,3100,.8,1.1);burst(.02,1700,.9,.7)}},
  /** Adds bent metal and glass over the body thud played by game.js. */
  impact(energy){
   const e=clamp(energy)
   if(e<.06||ctx.state==='closed')return
   burst(.06+.16*e,820,2.4,.22+.2*e);burst(.04+.11*e,2150,3,.16+.22*e)
   if(e>.35)burst(.09*e,5200,1.6,.5)
  }
 }
}
