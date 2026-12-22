// Toyota Prius Gen 3 (ZVW30) power-split hybrid drive. Pure model: no Jolt, DOM or audio.
// The physics applies `wheelTorque`, the cabin audio reads rpm / load / iceOn / regen / mg2Torque.
//
// Planetary set: the sun drives MG1 (30 teeth), the carrier the engine, the ring (78) the wheels.
// MG2 joins the ring through its own reduction. Engine speed is therefore free of road speed,
// apart from the MG1 speed limit, and its torque always reaches the ring in the ratio 78/108.
export const HSD = {
  engineTorque: 142, enginePower: 73e3, powerRpm: 5200, idleRpm: 1000,
  mg2Torque: 207, mg2Power: 60e3, mg2Ratio: 2.636, finalDrive: 3.267,
  ringShare: 78/108, mg1MaxRpm: 13500,
  batteryPower: 27e3, chargePower: 25e3, batteryEnergy: 1.31*3.6e6, efficiency: .93,
  startPower: 17e3, cityPower: 24e3, stopPower: 7e3,   // W asked at the wheels: engine start / stop hysteresis
  cityTop: 45/3.6, glideTop: 74/3.6, glidePower: 6e3, // m/s: electric up to here at light load; engine may stop below this
  // Reverse is electric only: softer pull, governed like the real car's.
  reverseShare: .76, reverseTop: 8, reverseFade: 5, // share of effort, m/s, m/s over which it fades
  coastDecel: .45, engineBrakeDecel: 1.25, // m/s^2 on lift-off in D and in B
}
// When the engine runs on chassis C. Power is averaged first, so a tap on the pedal is not a reason to
// start; once started it stays on long enough to be worth it. Times in s, power in W. Engineering estimate.
export const STEADY={rise:.55,fall:2.2,kick:38e3,stop:8e3,least:5,wait:2.2,motoring:1150}
// Drive modes. limit = share of the full effort that W alone may ask for; rise / fall = how fast the
// pedal request follows the key, 1/s; startPower = W at the wheels before the engine helps.
export const DRIVE_MODES={
 eco:{label:'ECO',limit:.42,rise:2.1,fall:9,startPower:24e3},
 normal:{label:'NORMAL',limit:.72,rise:4.2,fall:12,startPower:17e3},
 pwr:{label:'PWR',limit:1,rise:15,fall:15,startPower:17e3}
}
export const nextDrive=name=>{const k=Object.keys(DRIVE_MODES);return k[(k.indexOf(name)+1)%k.length]}
// Traction battery: the car only uses the middle of it. bars = what the gauge shows for 30-80%.
// 40% = two bars: the engine starts by itself and turns MG1 until chargeTo.
export const BATTERY={empty:.30,full:.80,bars:8,start:.70,low:2,chargeFrom:.40,chargeTo:.50,chargePower:9e3}
export const batteryBars=soc=>min(BATTERY.bars,max(0,Math.round((soc-BATTERY.empty)/(BATTERY.full-BATTERY.empty)*BATTERY.bars)))
// Fuel. A real tank lasts 900 km, far beyond a game session, so it is used `pace` times faster.
export const FUEL={tank:45,density:745,bsfc:235,idle:.12,pace:14,start:.9,reserve:.15,bars:8}
/** Litres per second for an engine power in W, without `pace`. */
export const fuelRate=power=>(FUEL.idle+FUEL.bsfc*power/1e3/3600)/FUEL.density
// Cruise control: K holds the present speed. m/s.
export const CRUISE={from:25/3.6,to:130/3.6,kp:.22,ki:.05,limit:.8}
export function createCruise(){
 const s={on:false,target:0}
 let sum=0
 return {state:s,
  cancel(){s.on=false;sum=0},
  /** true = on, false = off, null = speed out of range. */
  toggle(speed){
   if(s.on){this.cancel();return false}
   if(!(speed>=CRUISE.from-.15&&speed<=CRUISE.to+.15))return null
   s.on=true;s.target=speed;sum=.12
   return true
  },
  /** Pedal share 0..limit, or null when it is off. stop = brake, handbrake or ignition. */
  step(dt,speed,stop){
   if(!s.on)return null
   if(stop||speed<CRUISE.from*.6){this.cancel();return null}
   const error=s.target-speed
   sum=min(CRUISE.limit,max(0,sum+CRUISE.ki*error*dt))
   return min(CRUISE.limit,max(0,CRUISE.kp*error+sum))
  }}
}
const {abs,min,max,exp,sign,PI}=Math
const clamp=t=>min(1,max(0,t))
const RPM=30/PI
// Atkinson full-load torque (Nm): flat, with its peak at 4000 rpm and 73 kW at 5200.
export const engineTorque=rpm=>rpm<700?0:HSD.engineTorque*(rpm<4000?1-.27*((4000-rpm)/3000)**2:1-.056*((rpm-4000)/1200)**2)
// Operating plateau set by pedal and gradient only. Road speed plays no part in it.
export const plateau=(demand,grade)=>min(HSD.powerRpm,1500+3700*clamp(demand)**1.25+3200*min(.16,max(0,grade)))

export function drivetrain({mass=1450,wheelRadius=.307}={}){
 const s={rpm:0,load:0,iceOn:false,regen:0,mg2Torque:0,mg2Rpm:0,mg1Rpm:0,soc:BATTERY.start,fuel:FUEL.start,flow:0,charging:false,wheelTorque:0,power:0,mode:'D',drive:'pwr',ev:true}
 let offTime=0,onTime=0,mean=0
 function reset(){
  Object.assign(s,{rpm:0,load:0,iceOn:false,regen:0,mg2Torque:0,mg2Rpm:0,mg1Rpm:0,soc:BATTERY.start,fuel:FUEL.start,flow:0,charging:false,wheelTorque:0,power:0,ev:true})
  offTime=0;onTime=9;mean=0
 }
 reset()
 /** throttle -1..1 (negative = reverse), brakeTorque = Nm the driver asks from the front axle.
  *  Returns the state; wheelTorque is the signed axle total, positive forward. */
 function step(dt,{speed=0,throttle=0,brakeTorque=0,grade=0,regenAllowed=true,ready=true,coast:drag=HSD.coastDecel,steady=false,launch=null}={}){
  // Switched off: the engine stops and the shaft runs free, without drive or regeneration.
  if(!ready){
   Object.assign(s,{iceOn:false,load:0,regen:0,mg2Torque:0,wheelTorque:0,power:0,ev:false,brakeShare:0,flow:0,charging:false})
   s.rpm*=exp(-dt/.2);if(s.rpm<60)s.rpm=0
   offTime=onTime=0
   return s
  }
  const v=abs(speed),wheel=max(v/wheelRadius,.5),ring=wheel*HSD.finalDrive
  const demand=clamp(abs(throttle)),reverse=throttle<0
  // Uphill in the direction of travel.
  const hill=reverse?-grade:grade
  const mg2Max=min(HSD.mg2Torque,HSD.mg2Power/(ring*HSD.mg2Ratio))*HSD.mg2Ratio*HSD.finalDrive
  const assist=HSD.batteryPower*clamp((s.soc-BATTERY.empty)/.05)
  // Pedal position asks for a share of the tractive effort available at this speed.
  const peak=min((HSD.mg2Torque*HSD.mg2Ratio+HSD.engineTorque*HSD.ringShare)*HSD.finalDrive,
   (HSD.enginePower+HSD.batteryPower)*HSD.efficiency/wheel)
  const governed=reverse?HSD.reverseShare*(1+2*max(0,hill))*clamp((HSD.reverseTop-v)/HSD.reverseFade):1
  const asked=demand*peak*min(1,governed),power=asked*wheel*(1+2*max(0,hill))

  // Electric launch, creep and reverse. The engine joins when the request outgrows the battery.
  // Two bars or less: the engine starts by itself, even at a standstill, and refills the battery.
  // Lifting off while rolling still cuts the fuel at once: the wheels do the charging then.
  const rolling=!demand&&v>2.5
  s.charging=s.fuel>0&&(s.charging?s.soc<BATTERY.chargeTo:s.soc<=BATTERY.chargeFrom)
  mean+=(power-mean)*(1-exp(-dt/(power>mean?STEADY.rise:STEADY.fall)))
  if(!s.fuel)s.iceOn=false
  else if(steady&&!s.charging){
   const own=DRIVE_MODES[s.drive].startPower,from=v>HSD.glideTop?HSD.glidePower:v<=HSD.cityTop?max(HSD.cityPower,own):own
   onTime+=dt
   const now=launch&&s.drive==='pwr'&&demand>.85
   if(!s.iceOn){if(!reverse&&demand&&v>(now?launch.from:1)&&(mean>from||power>(now?launch.engine:STEADY.kick))){s.iceOn=true;onTime=offTime=0}}
   else{
    // Above the glide speed the engine keeps turning, without fuel when the foot is off.
    offTime=reverse||mean<STEADY.stop*(s.drive==='eco'?1.5:1)&&v<HSD.glideTop?offTime+dt:0
    if(reverse||onTime>STEADY.least&&offTime>STEADY.wait)s.iceOn=false
   }
  }
  else if(s.charging&&!rolling){if(!s.iceOn)onTime=0;s.iceOn=true;onTime+=dt;offTime=0}
  else if(!demand||reverse){offTime=0;onTime=0;s.iceOn=false}
  else if(!s.iceOn){
   const from=v>HSD.glideTop?HSD.glidePower:v<=HSD.cityTop?max(HSD.cityPower,DRIVE_MODES[s.drive].startPower):DRIVE_MODES[s.drive].startPower
   if(v>1&&power>from){s.iceOn=true;onTime=0}
  }else{
   onTime+=dt
   offTime=power<HSD.stopPower*(s.drive==='eco'?1.6:1)&&v<HSD.glideTop&&onTime>1.5?offTime+dt:0
   if(offTime>.6)s.iceOn=false
  }
  // B keeps the fuel cut but spins the engine through MG1 as an air pump.
  const pumping=s.mode==='B'&&!demand&&speed>4
  // MG1 cannot overspeed: at low road speed the engine must stay below this line.
  const ceiling=(HSD.mg1MaxRpm*30+ring*RPM*78)/108
  const target=s.iceOn?min(ceiling,max(s.charging?1450:steady&&!demand?STEADY.motoring:HSD.idleRpm,plateau(demand,hill))):pumping?min(3600,1400+75*v):0
  const tau=target>s.rpm?(s.iceOn&&s.rpm<HSD.idleRpm?.16:.38):.2
  s.rpm=target+(s.rpm-target)*exp(-dt/tau)
  if(!target&&s.rpm<60)s.rpm=0

  // Idle charging: a steady fast idle, all of it through MG1.
  const refill=s.charging&&s.iceOn&&s.rpm>HSD.idleRpm*.9?BATTERY.chargePower:0
  let torque=0,battery=0,ice=0
  s.asked=power // W the pedal asks for at the wheels, for the telemetry
  s.regen=0
  if(demand){
   const firing=s.iceOn&&s.rpm>HSD.idleRpm*.9
   const want=max(0,asked*wheel/HSD.efficiency-assist*demand**2)+max(refill,s.soc<.55?6e3*clamp((.55-s.soc)/.1):0)
   // Hard launches also need the engine's mechanical share at the ring; what the wheels do not
   // use then goes through MG1 into the battery, up to its charge limit.
   const push=max(0,asked-mg2Max)/(HSD.ringShare*HSD.finalDrive)*s.rpm/RPM
   const useful=asked*wheel/HSD.efficiency+HSD.chargePower*clamp((.80-s.soc)/.04)
   ice=firing?min(engineTorque(s.rpm),max(want,min(push,useful))/(s.rpm/RPM)):0
   if(firing&&v>1)ice=max(ice,18)
   const icePower=ice*s.rpm/RPM,direct=reverse?0:ice*HSD.ringShare*HSD.finalDrive
   const limit=min(direct+mg2Max,(icePower+assist)*HSD.efficiency/wheel)
   torque=min(asked,max(0,limit))
   s.mg2Torque=(torque-direct)/(HSD.mg2Ratio*HSD.finalDrive)
   // Below 1 m/s the shaft hardly turns: the battery only covers copper losses there.
   battery=v>1?torque*wheel/HSD.efficiency-icePower:2e3*demand
   torque*=sign(throttle)
  }else{
   // Coast regeneration first, then the pedal. Fades out before standstill, where the
   // calipers finish the stop. The battery limits how much it can swallow.
   const fade=clamp((v-1.2)/2.4)
   const coast=mass*wheelRadius*(pumping?HSD.engineBrakeDecel:drag)*fade
   const room=HSD.chargePower*clamp((.80-s.soc)/.04)
   const pump=pumping?min(coast*.55,.18*s.rpm):0
   s.regen=regenAllowed?min(coast-pump+brakeTorque*fade,mg2Max,room/(wheel*HSD.efficiency)):0
   torque=-(s.regen+(regenAllowed?pump:0))*sign(speed)
   s.mg2Torque=-s.regen/(HSD.mg2Ratio*HSD.finalDrive)
   battery=-s.regen*wheel*HSD.efficiency
   if(refill){ice=min(engineTorque(s.rpm),refill/(s.rpm/RPM));battery-=ice*s.rpm/RPM*HSD.efficiency}
  }
  s.flow=battery
  if(s.iceOn&&s.rpm>300)s.fuel=max(0,s.fuel-fuelRate(ice*s.rpm/RPM)*FUEL.pace*dt/FUEL.tank)
  s.soc=min(.85,max(.3,s.soc-battery*dt/HSD.batteryEnergy))
  const load=ice?ice/engineTorque(s.rpm):0
  s.load=load?s.load+(load-s.load)*(1-exp(-dt/.12)):0
  s.ev=!s.iceOn
  s.mg2Rpm=v/wheelRadius*HSD.finalDrive*HSD.mg2Ratio*RPM
  s.mg1Rpm=(s.rpm*108-v/wheelRadius*HSD.finalDrive*RPM*78)/30
  s.wheelTorque=torque;s.power=torque*speed/wheelRadius
  // Share of the regenerated torque that answers the brake pedal: the calipers supply the rest.
  s.brakeShare=demand?0:max(0,min(brakeTorque,s.regen-mass*wheelRadius*drag*clamp((v-1.2)/2.4)))
  return s
 }
 return {state:s,step,reset,setMode(mode){s.mode=mode==='B'?'B':'D'},setDrive(name){if(DRIVE_MODES[name])s.drive=name}}
}
