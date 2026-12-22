// Prius cabin and exterior mix: engine, MG2 and inverter, pedestrian warning (VPNS), reverse beep.
// Every channel is independent and continuous. Tyres, squeal and wind live in road-audio.mjs.
// Loops run on the audio thread with smoothed controls, so rendering stalls do not interrupt them.
import {drivetrain,HSD} from './drivetrain-ecvt.mjs'
import {placeBus} from './audio-place.mjs'
import {loadSamples,sampleVoice,SAMPLES} from './samples.mjs'
const {sin,cos,PI,exp,min,max,abs}=Math
const clamp=t=>min(1,max(0,t))
const ramp=(lo,hi,x)=>{const t=clamp((x-lo)/(hi-lo));return t*t*(3-2*t)}
// Up to and including build 108 the engine was a recording whose loudness beats 45.6 times a second,
// half its 91 Hz tone, and wanders at 3-9 Hz. Played at .62-.8 of its speed for a slow engine the
// beats fell to about 28 a second: separate puffs. Here the voice is a sum of steady crank orders.
// Index = crank order: 2 is the firing order of an inline four. Phases are spread to avoid pulses.
export const ENGINE={
 low:{1:.015,2:.30,4:1,6:.10,8:.20},      // 1000-1500 rpm: one round hum
 high:{1:.03,2:1,4:.52,6:.26,8:.15,10:.05},
 // Under load the exhaust and the gas forces lead; without it the valve gear and the pumps do.
 strong:{1:.01,2:.95,3:.02,4:.80,5:.02,6:.42,8:.24,10:.12,12:.07},
 phase:{1:0,2:.4,4:2.1,6:4.4,8:1.3,10:5.2,3:.9,5:3.3,12:2.6},
 blend:[1500,3000]
}
/** One sample of the engine voice, turn = crank revolutions. For tests; the game uses the same table. */
export function engineSample(turn,rpm,load=0){
 const k=ramp(...ENGINE.blend,rpm),s=clamp(load)**.75;let y=0
 for(const [table,share] of [[ENGINE.low,(1-k)*(1-.8*s)],[ENGINE.high,k*(1-.8*s)],[ENGINE.strong,.85*s]])
  for(const n in table)y+=share*table[n]*cos(2*PI*n*turn+ENGINE.phase[n])
 return y
}
export const VPNS={from:.25,full:15/3.6,fade:20/3.6,top:25/3.6,level:.030,hz:[392,560],inside:.14}
export const BEEP={hz:1020,on:.46,cycle:1,level:.030}
export const INVERTER={order:24,hz:[620,5200],level:.0085,regen:.62}
const inCabin=view=>view==='roof'||view==='hood'
/** Loudness (RMS before the master gain) and pitch of every channel. Pure; writes into `m`. */
export function priusMix(hsd,v,o={},m={}){
 const speed=abs(v),inside=inCabin(o.view),on=o.ready!==false
 const spinning=hsd.rpm>600,load=clamp(hsd.load||0)
 // Engine. Charging is a light, constant tone.
 m.engine=!on&&!spinning?0:spinning?(hsd.iceOn?.024+.062*load**.8:.012):0
 m.rpm=hsd.rpm
 m.bright=480+hsd.rpm*.15+1500*load
 // How much of the voice is gas work, and how much bare mechanism: 1000 rpm on charge is not 1000 rpm uphill.
 m.strong=spinning?load**.75:0
 m.mech=spinning?.0065*clamp(hsd.rpm/4200)**1.2*(1.25-.5*load):0
 // Pedestrian warning: exactly silent from 25 km/h.
 m.vpns=on&&o.vpns!==false&&speed>VPNS.from&&speed<VPNS.top
  ?VPNS.level*(.35+.65*ramp(VPNS.from,VPNS.full,speed))*ramp(VPNS.from,.9,speed)*(1-ramp(VPNS.fade,VPNS.top,speed))*(inside?VPNS.inside:1):0
 m.vpnsHz=VPNS.hz[0]+(VPNS.hz[1]-VPNS.hz[0])*clamp(speed/VPNS.top)
 // MG2 and inverter: heard while it really pulls or regenerates, with a pitch tied to the wheels.
 const torque=clamp(abs(hsd.mg2Torque||0)/HSD.mg2Torque*1.6)
 m.mg2=on?INVERTER.level*ramp(.4,3,speed)*torque**.6*(1-.55*ramp(16,36,speed))*(hsd.regen>0?INVERTER.regen:1):0
 m.mg2Hz=min(INVERTER.hz[1],INVERTER.hz[0]+abs(hsd.mg2Rpm||0)/60*INVERTER.order*.62*(hsd.regen>0?.88:1))
 m.upper=hsd.regen>0?.16:.34 // recovery is rounder than acceleration
 // Reverse beep: a cabin sound only.
 m.beep=on&&o.beep!==false&&o.reversing&&inside?BEEP.level:0
 return m
}
export function hybrid(ctx,output){
 const bus=ctx.createBiquadFilter()
 bus.type='highpass';bus.frequency.value=38;bus.Q.value=.6
 const block=placeBus(ctx,output,'engine'),electric=placeBus(ctx,output,'electric')
 bus.connect(block.input)
 const filter=(type,freq,q,gain=0)=>{const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;if(gain)f.gain.value=gain;return f}
 const gain=(value=0)=>{const g=ctx.createGain();g.gain.value=value;return g}
 const osc=(type,freq,dest)=>{const o=ctx.createOscillator();if(typeof type==='string')o.type=type;else o.setPeriodicWave(type);o.frequency.value=freq;o.connect(dest);o.start();return o}
 const wave=table=>{
  const n=13,re=new Float32Array(n),im=new Float32Array(n)
  for(const k in table){re[k]=table[k]*cos(ENGINE.phase[k]);im[k]=-table[k]*sin(ENGINE.phase[k])}
  return ctx.createPeriodicWave(re,im,{disableNormalization:true})
 }
 // Engine: two steady order tables -> intake and exhaust formants -> soft low-pass.
 const engine=gain(),soft=filter('lowpass',900,.5),body=filter('peaking',165,.8,3.5),intake=filter('peaking',560,.9,3)
 body.connect(intake).connect(soft).connect(engine).connect(bus)
 const lowMix=gain(1),highMix=gain(0),strongMix=gain(0);for(const g of [lowMix,highMix,strongMix])g.connect(body)
 const lowOsc=osc(wave(ENGINE.low),18,lowMix),highOsc=osc(wave(ENGINE.high),18,highMix),strongOsc=osc(wave(ENGINE.strong),18,strongMix)
 // Air through the intake: steady noise, never gated by the crank.
 const rate=24000,hiss=ctx.createBuffer(1,rate*4,rate),data=hiss.getChannelData(0)
 let seed=9421
 for(let i=0;i<data.length;i++){seed=seed*16807%2147483647;data[i]=seed/1073741824-1}
 const air=ctx.createBufferSource(),airBand=filter('bandpass',420,.8),airGain=gain()
 air.buffer=hiss;air.loop=true;air.connect(airBand).connect(airGain).connect(bus);air.start()
 // Valve gear, chain and injectors: a dry whisper that does not grow with load.
 const mechBand=filter('bandpass',2600,.7),mech=gain();air.connect(mechBand).connect(mech).connect(bus)
 // MG1 turns the engine over and lets it down: a soft low push, not a starter motor.
 const thudGain=gain(),thud=osc('sine',46,thudGain);thudGain.connect(bus)
 let firing=false
 // VPNS: a small chord with a slow shimmer, from under the bonnet.
 const vpns=gain(),vpnsBand=filter('bandpass',620,.55),shimmer=gain(0),chord=gain(1)
 chord.connect(vpnsBand).connect(vpns).connect(output)
 const notes=[[1,.8,'sine'],[1.5,.5,'sine'],[2.01,.34,'triangle'],[3.02,.14,'sine']].map(([ratio,level,type])=>{const g=gain(level);g.connect(chord);return [ratio,osc(type,400*ratio,g)]})
 osc('sine',.7,shimmer);shimmer.connect(chord.gain)
 // Inverter: two close high tones.
 const mg2=gain(),whine=filter('lowpass',6200,.4);whine.connect(mg2).connect(electric.input)
 const upper=gain(.42);upper.connect(whine)
 const whineLow=osc('sine',900,whine),whineHigh=osc('sine',1350,upper)
 const beeper=gain(),beepSoft=filter('lowpass',2600,.5);beepSoft.connect(beeper).connect(output)
 osc('triangle',BEEP.hz,beepSoft)
 // Recordings, if any are listed, take over their own channel only.
 let ice=null,mg2Sample=null,vpnsSample=null,beepSample=null
 const ready=loadSamples(ctx).then(found=>{
  const names=['ice-idle','ice-mid','ice-high']
  if(names.every(n=>found[n]))ice=names.map(n=>({...sampleVoice(ctx,found[n],bus),rpm:SAMPLES[n].rpm}))
  if(found['ev-mg2'])mg2Sample=sampleVoice(ctx,found['ev-mg2'],output)
  if(found.vpns)vpnsSample=sampleVoice(ctx,found.vpns,output)
  if(found['reverse-beep'])beepSample=sampleVoice(ctx,found['reverse-beep'],output)
  return Object.keys(found).length>0
 }).catch(()=>false)
 let run=0,own=null,beepClock=0
 const m={},none={}
 // hsd is the live power-split state of the Jolt car. Without it (Rapier or the simple
 // fallback) the same model runs here from the pedals, so there is one set of rules.
 function update(dt,v,keys,grade=0,hsd=null,options=none,time=ctx.currentTime){
  const up=!!(keys.KeyW||keys.ArrowUp||keys.ShiftLeft||keys.ShiftRight),down=!!(keys.KeyS||keys.ArrowDown)
  const brake=keys.Space||down&&v>.24||up&&v<-.24||up&&down
  const power=up&&!brake&&v>=-.24
  if(!hsd){
   own??=drivetrain()
   hsd=own.step(min(dt,.1),{speed:v,throttle:brake?0:power?.9:down?-1:0,brakeTorque:brake?1500:0,grade})
  }
  priusMix(hsd,v,options,m)
  const goal=m.engine>0?1:0
  run=goal+(run-goal)*exp(-dt/(goal?.22:.08))
  const set=(p,value,tau=.065)=>p.setTargetAtTime(value,time,tau)
  const level=m.engine*run,high=ramp(...ENGINE.blend,m.rpm),crank=max(8,m.rpm/60)
  if(m.rpm>200){set(lowOsc.frequency,crank,.05);set(highOsc.frequency,crank,.05);set(strongOsc.frequency,crank,.05)}
  set(engine.gain,ice?0:level*1.25,.07);set(lowMix.gain,(1-high)*(1-.8*m.strong),.1);set(highMix.gain,high*(1-.8*m.strong),.1);set(strongMix.gain,.85*m.strong,.1)
  set(body.gain,1.5+4*m.strong,.1);set(intake.gain,.5+6*m.strong,.1);set(mech.gain,ice?0:m.mech*run*6,.09)
  if(!!hsd.iceOn!==firing){
   firing=!!hsd.iceOn;const g=thudGain.gain,push=firing?.05:.028
   g.cancelScheduledValues(time);g.setTargetAtTime(push,time,.03);g.setTargetAtTime(0,time+.11,firing?.12:.16)
  }
  block.set(options.view,time);electric.set(options.view,time);set(upper.gain,m.upper,.08)
  set(soft.frequency,m.bright,.1)
  set(airGain.gain,ice?0:level*(.30+.85*m.strong),.09);set(airBand.frequency,300+m.rpm*.10+160*m.strong,.12)
  if(ice){
   const at=m.rpm<2400?clamp((m.rpm-1000)/1400):1+clamp((m.rpm-2400)/1800)
   ice.forEach((s,i)=>s.set(level*4*max(0,1-abs(at-i)),m.rpm/s.rpm,time))
  }
  // Closing is quick: 30 ms constant, inaudible within a quarter of a second.
  set(vpns.gain,vpnsSample?0:m.vpns*1.5,m.vpns?.09:.03)
  for(const [ratio,o] of notes)set(o.frequency,m.vpnsHz*ratio,.09)
  vpnsSample?.set(m.vpns*4,.7+.6*abs(v)/VPNS.top,time)
  set(mg2.gain,mg2Sample?0:m.mg2*1.3,.05)
  set(whineLow.frequency,m.mg2Hz,.05);set(whineHigh.frequency,m.mg2Hz*1.498,.05)
  mg2Sample?.set(m.mg2*4,abs(v)/SAMPLES['ev-mg2'].speed,time)
  beepClock=m.beep?(beepClock+dt)%BEEP.cycle:0
  set(beeper.gain,beepSample?0:m.beep&&beepClock<BEEP.on?m.beep*1.7:0,.006)
  beepSample?.set(m.beep*4,1,time,.01)
  return run<.01?0:m.rpm
 }
 // Channels for audio-lab.mjs: [node, destination]. The electric motor and the inverter are the low
 // and the high tone of one synthetic voice.
 const parts={engine:[[engine,bus],[airGain,bus],[mech,bus],[thudGain,bus]],motor:[[whineLow,whine]],inverter:[[upper,whine]],vpns:[[vpns,output]],beep:[[beeper,output]]}
 return {update,ready,parts,levels:m,get samples(){return {ice:!!ice,mg2:!!mg2Sample,vpns:!!vpnsSample,beep:!!beepSample}}}
}
