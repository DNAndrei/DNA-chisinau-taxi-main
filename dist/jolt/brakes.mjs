// Hydraulic brakes with one ABS channel per wheel, plus the cable handbrake on the rears.
// Pure model: slip in, torque out. No Jolt or DOM access.
const {min,max,exp,abs}=Math
export const BRAKES={
 torque:[2050,2050,1020,1020],  // Nm at full pedal, FL FR RL RR
 handbrake:1900,                // Nm per rear wheel, enough to lock it on dry asphalt
 rise:.05,                      // s, hydraulic build-up
 foot:.62,squeeze:.8,           // a stamped pedal reaches this share at once, the rest at `squeeze` per second
 inertia:.9,                    // kg m^2 of a wheel, as in Jolt
 slipLow:.08,slipHigh:.20,      // ABS steps in past the grip peak and hands back well below it
 slipIce:.13,slipSoft:.34,      // the same on zero grip, where the peak comes early, and on ground a tyre digs into
 reapply:1.0,ramp:7.5,top:1.25, // share of the measured road torque put back, its rise per second and its limit
 calm:.16,                      // s at full request without a new slip: the channel hands back
 leadFrom:260,lead:900,         // Nm and Nm/s: how far the front wheel on the better side may run ahead;
                                // it steps back while the car turns away
 minSpeed:3.5,                  // m/s: below it a wheel may lock cleanly
 capacity:[5200,5200,3600,3600],// J/K of disc + caliper
}
export function brakes(){
 const wheels=BRAKES.torque.map(()=>({pressure:0,foot:0,hold:0,road:0,omega:0,phase:0,quiet:0,pulses:0,torque:0,temp:20,why:''}))
 // The pedal map of this car: the test track may try another one.
 const map={foot:BRAKES.foot,squeeze:BRAKES.squeeze,rise:BRAKES.rise}
 const absActive=[false,false,false,false],brakeTemp=[20,20,20,20]
 function reset(){
  wheels.forEach((w,i)=>{Object.assign(w,{pressure:0,foot:0,hold:0,road:0,omega:0,phase:0,quiet:0,pulses:0,torque:0,temp:20,why:''});absActive[i]=false;brakeTemp[i]=20})
 }
 const threshold=(grip,soft)=>soft?BRAKES.slipSoft:BRAKES.slipIce+(BRAKES.slipHigh-BRAKES.slipIce)*min(1,max(0,(grip-.3)/.7))
 // phase 0 = driver pressure, 1 = released, 2 = re-applied.
 // Nothing here is timed: the wheel's own slip opens the valve, its recovery closes it, and the
 // pressure put back is the torque the road was just seen to carry.
 function channel(w,i,dt,demand,slip,omega,speed,grounded,grip,soft,keep=0){
  if(demand<60||speed<BRAKES.minSpeed||!grounded){
   w.phase=0;w.quiet=0;absActive[i]=false
   w.why=!grounded?'fără contact':speed<BRAKES.minSpeed?'sub '+(BRAKES.minSpeed*3.6).toFixed(0)+' km/h':''
   return demand
  }
  if(!api.enabled){absActive[i]=false;w.phase=0;w.why='ABS oprit';return demand}
  const high=threshold(grip,soft)
  if(w.phase===1){
   // No brake torque at all until the tyre has spun the wheel back up.
   if(slip>BRAKES.slipLow)return slip<.5?w.road*keep:0
   w.phase=2;w.quiet=0;w.hold=w.road*BRAKES.reapply
  }else if(slip>high){
   // A sliding tyre gives all it has: brake torque plus what the wheel lost shows how much.
   const road=w.torque+BRAKES.inertia*(omega-w.omega)/dt
   const seen=min(BRAKES.torque[i]*1.2,max(35,road))
   w.road=w.phase?w.road+(seen-w.road)*.6:seen
   w.phase=1;w.pulses++;absActive[i]=true
   w.why='alunecare '+(slip*100).toFixed(0)+'% > '+(high*100).toFixed(0)+'%'
   return w.road*(slip<.5?keep:0)
  }else if(w.phase===2){
   w.hold=min(w.road*BRAKES.top,w.hold+w.road*BRAKES.ramp*dt)
   if(w.hold>=w.road*BRAKES.top)w.road*=1.02 // the road got better: look for more
  }else return demand
  if(w.hold>=demand){
   w.quiet+=dt
   if(w.quiet>BRAKES.calm){w.phase=0;absActive[i]=false;w.why='';return demand}
  }
  return min(demand,w.hold)
 }
 /** pedal 0..1; regen = Nm of the front axle request already met by MG2;
  *  slip/omega/grounded/grip (1 = dry asphalt), soft (loose ground) per wheel; extra = stability torque per wheel. */
 function step(dt,{pedal,handbrake,regen=0,slip,omega,grounded,speed,extra,grip,soft,tyres,turning=false,abs:own}){
  // Chassis C: less pressure behind as the weight moves forward (EBD), no more torque on the better rear
  // wheel than on the worse one, and a slow build-up across the front axle on a split surface.
  const rear=tyres?min(1,1.85*(tyres[2].load+tyres[3].load+1)/(tyres[0].load+tyres[1].load+1)):1
  wheels.forEach((w,i)=>{
   // A key is all or nothing, a leg is not: the last part of the travel takes time.
   w.foot=pedal>map.foot&&speed>BRAKES.minSpeed?min(pedal,max(w.foot,map.foot)+map.squeeze*dt):pedal
   w.pressure+=(w.foot-w.pressure)*(1-exp(-dt/(!pedal?.008:pedal<w.pressure?.025:map.rise)))
   if(!pedal&&w.pressure<.01)w.pressure=0
   const fade=1-.35*min(1,max(0,(w.temp-420)/350))
   const wanted=max(0,w.pressure*BRAKES.torque[i]*(i<2?1:rear)*fade-(i<2?regen/2:0))+(extra?.[i]||0)
   let most=Infinity
   if(tyres&&(absActive[i^1]||wheels[i^1].phase)&&speed>BRAKES.minSpeed){
    const other=wheels[i^1].road*1.1
    if(i>1)most=max(60,other)
    else{w.lead=max(0,min(2000,(w.lead||0)+(turning?-9*BRAKES.lead:own?.lead||BRAKES.lead)*dt));most=other+(own?.leadFrom||BRAKES.leadFrom)+w.lead}
   }else w.lead=0
   w.torque=channel(w,i,dt,min(wanted,most+(extra?.[i]||0)),slip[i],abs(omega[i]),speed,grounded[i],grip?.[i]??1,!!soft?.[i],own?.keep||0)
   w.omega=abs(omega[i])
   const cable=handbrake&&i>1?BRAKES.handbrake:0
   const heat=(w.torque+cable)*abs(omega[i])
   w.temp+=dt*(heat/BRAKES.capacity[i]-(w.temp-20)*(.004+.0009*speed))
   brakeTemp[i]=w.temp
  })
  return wheels
 }
 // enabled=false lets the wheels lock, to compare and to test.
 const api={wheels,map,absActive,brakeTemp,step,reset,enabled:true}
 return api
}
