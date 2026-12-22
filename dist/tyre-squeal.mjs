// Rubber sliding on the road, from what each Jolt wheel really does. Separate from the ABS pump.
const {min,max,abs,sqrt,atan2}=Math
const clamp=(v,a=0,b=1)=>min(b,max(a,Number.isFinite(v)?v:0))
const ease=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
// angle = slip angle in radians, from the peak of the side grip up. brake / spin = longitudinal slip.
export const SQUEAL={level:.062,hz:[780,1350],angle:[.055,.18],brake:[.09,.34],spin:[.16,.55],speed:[8,19],
 surface:{asphalt:1,wetAsphalt:.10,paving:.45,gravel:0,dirt:0,grass:0,ice:0}}
/** How loudly one wheel squeals, 0..1, before the surface. */
export function wheelSlide(c,speed){
 if(!c||c.grounded===false||c.lost)return 0
 const lateral=ease(...SQUEAL.angle,atan2(abs(c.side||0),max(2.5,speed)))*ease(...SQUEAL.speed,speed)
 const slip=c.slip||0
 const along=slip>0?ease(...SQUEAL.brake,slip)*ease(1.2,5,speed):ease(...SQUEAL.spin,-slip)*ease(.6,3,c.rub||0)
 return min(1,sqrt(lateral*lateral+along*along))
}
/** level, freq = the squeal; scrub = loose or wet ground dragged by a sliding tyre. Pure; writes into `m`. */
export function squealMix(state,kind='asphalt',m={}){
 m.level=m.scrub=0;m.freq=SQUEAL.hz[0];m.quick=false
 if(!state||state.airborne||state.attitude)return m
 const speed=abs(state.speed||0),wet=clamp(state.wetness)
 let sum=0,loose=0,fast=0
 for(const c of state.corners){
  const slide=wheelSlide(c,speed)
  if(!slide)continue
  const ground=kind==='asphalt'?c.surface||'asphalt':kind
  const dry=(SQUEAL.surface[ground]??1)*(1-.93*wet)
  sum+=(slide*dry)**2;loose+=(slide*(1-dry))**2
  fast=max(fast,max(abs(c.side||0),c.rub||0))
  if(c.abs)m.quick=true
 }
 m.level=SQUEAL.level*min(1,sqrt(sum)/1.55)
 m.scrub=.05*min(1,sqrt(loose)/1.55)
 m.freq=SQUEAL.hz[0]+(SQUEAL.hz[1]-SQUEAL.hz[0])*clamp(fast/13)
 return m
}
/** Three detuned tones with a restless pitch and a little rasp. `noise` is the shared noise buffer. */
export function squealVoice(ctx,output,noise){
 const amp=ctx.createGain(),soft=ctx.createBiquadFilter(),band=ctx.createBiquadFilter()
 amp.gain.value=0;soft.type='lowpass';soft.frequency.value=2700;soft.Q.value=.4
 band.type='bandpass';band.frequency.value=900;band.Q.value=.7
 band.connect(soft).connect(amp).connect(output)
 const jitter=ctx.createBufferSource(),slow=ctx.createBiquadFilter(),depth=ctx.createGain()
 jitter.buffer=noise;jitter.loop=true;jitter.playbackRate.value=.5
 slow.type='lowpass';slow.frequency.value=17;slow.Q.value=.4;depth.gain.value=620
 jitter.connect(slow).connect(depth);jitter.start()
 const tones=[[1,.5,'triangle'],[1.017,.42,'triangle'],[1.326,.2,'sine']].map(([ratio,level,type])=>{
  const o=ctx.createOscillator(),g=ctx.createGain()
  o.type=type;o.frequency.value=800*ratio;g.gain.value=level
  depth.connect(o.frequency);o.connect(g).connect(band);o.start()
  return [ratio,o]
 })
 const rasp=ctx.createBufferSource(),raspBand=ctx.createBiquadFilter(),raspAmp=ctx.createGain()
 rasp.buffer=noise;rasp.loop=true;rasp.playbackRate.value=1.07
 raspBand.type='bandpass';raspBand.frequency.value=1200;raspBand.Q.value=2.2;raspAmp.gain.value=.75
 rasp.connect(raspBand).connect(raspAmp).connect(band);rasp.start()
 return {amp,set(level,freq,t,tau){
  amp.gain.setTargetAtTime(level*2.1,t,tau)
  band.frequency.setTargetAtTime(freq*1.05,t,.05);raspBand.frequency.setTargetAtTime(freq*1.3,t,.05)
  for(const [ratio,o] of tones)o.frequency.setTargetAtTime(freq*ratio,t,.04)
 }}
}
