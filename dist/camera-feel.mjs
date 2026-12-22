// Chase-camera feel: field of view, distance, look-ahead and small shakes.
// Pure model without Three.js, so the limits can be tested in Node.
const {min,max,abs,sin,exp}=Math
const clamp=(v,a,b)=>min(b,max(a,Number.isFinite(v)?v:0))
const soft=t=>t*t*(3-2*t)
// Tunnel vision starts at 60 km/h and is complete at the car's top speed, 180 km/h.
export const TUNNEL={from:60/3.6,to:50,fov:[4,10],vignette:.28}
/** Extra field of view in degrees and edge darkening for a speed in m/s. */
export function tunnel(v){
 const t=clamp((v-TUNNEL.from)/(TUNNEL.to-TUNNEL.from),0,1),k=soft(t)
 return {fov:TUNNEL.fov[0]*soft(clamp(v/TUNNEL.from,0,1))+(TUNNEL.fov[1]-TUNNEL.fov[0])*k,vignette:TUNNEL.vignette*k}
}
// time = seconds to settle into a corner; trend = memory that tells a corner from a wiggle.
export const SWAY={time:.38,trend:.45,peekDelay:.4}
export function createCameraFeel(){
 const s={speed:0,fast:0,lag:0,turn:0,rate:0,trend:0,swing:0,phase:0,pulse:0,abs:0,held:0,side:0,peek:0,peekTo:0,x:0,y:0}
 const out={fov:0,back:0,ahead:7,side:0,lean:0,shakeX:0,shakeY:0,vignette:0,peek:0,peekSide:0}
 // accel m/s², yawRate rad/s (positive = right), roughness 0..1, abs = a channel is cycling,
 // steer -1..1 = wheel held by the driver, gas = throttle pressed, calm = the player asked
 // the system for reduced motion.
 return function step({speed=0,accel=0,yawRate=0,roughness=0,abs:pumping=false,steer=0,gas=false,calm=false},dt){
  const h=clamp(dt,0,.1),v=abs(clamp(speed,-60,60)),ease=k=>1-exp(-h*k)
  s.speed+=(clamp((v-2)/30,0,1)-s.speed)*ease(3.4)
  s.lag+=(clamp(accel,-10,7)*.055-s.lag)*ease(5)
  // Follow what the car does, not the keys. Two equal low-passes in a row are critically damped:
  // a soft start and no overshoot. Quick left-right-left cancels in the trend, a real corner does not.
  const turn=v<3?0:clamp(yawRate,-.8,.8)
  s.trend+=(turn-s.trend)*ease(1/SWAY.trend);s.swing+=(abs(turn)-s.swing)*ease(1/SWAY.trend)
  const steady=s.swing>.02?min(1,abs(s.trend)/s.swing):1
  s.rate+=(turn*steady*steady-s.rate)*ease(2/SWAY.time)
  s.turn+=(s.rate-s.turn)*ease(2/SWAY.time)
  if(!turn&&abs(s.turn)<.002&&abs(s.rate)<.002)s.turn=s.rate=0
  s.fast+=(v-s.fast)*ease(2.2)
  // Stopped with the wheel turned: look a little into the corner before pulling away.
  // Only for a wheel that stays turned: a tap must not move the picture.
  const wheel=v<1.4&&!gas?clamp(steer,-1,1):0,side=abs(wheel)>.3?Math.sign(wheel):0
  s.held=side&&side===s.side?s.held+h:0;s.side=side
  s.peekTo+=((s.held>SWAY.peekDelay?wheel:0)-s.peekTo)*ease(4)
  s.peek+=(s.peekTo-s.peek)*ease(4)
  if(!wheel&&abs(s.peek)<.0005&&abs(s.peekTo)<.0005)s.peek=s.peekTo=0
  // Broken ground: slow irregular sway. ABS: a fast shimmer of about a millimetre.
  s.phase=(s.phase+h*(9+v*.7))%(20*Math.PI)
  s.pulse=(s.pulse+h*2*Math.PI*22)%(2*Math.PI)
  s.abs+=((pumping?1:0)-s.abs)*ease(pumping?30:14)
  const rough=clamp(roughness,0,1)*clamp(v/14,0,1)*.03
  s.y+=(rough*(sin(s.phase)+.5*sin(1.7*s.phase))-s.y)*ease(16)
  s.x+=(rough*.6*sin(1.3*s.phase+1.3)-s.x)*ease(16)
  const rush=tunnel(s.fast)
  out.fov=calm?min(4,rush.fov):rush.fov+s.lag*1.2
  out.vignette=calm?0:rush.vignette
  out.peek=s.peek*.11;out.peekSide=s.peek*.35
  out.back=s.speed*.85+s.lag
  out.ahead=7+s.speed*4
  out.side=s.turn*(1.5+s.speed*3)
  out.lean=calm?0:-s.turn*.05*(.3+s.speed)
  out.shakeX=calm?0:s.x
  out.shakeY=calm?0:s.y+s.abs*.0012*sin(s.pulse)
  return out
 }
}
/** The camera of chassis C. The body leans by itself now, so the picture stays level and only follows:
 *  it falls back under power, comes closer under braking, looks where the car is really going, and
 *  lets short bumps pass. Same inputs and outputs as the one above, plus dip (radians) and heave (m).
 *  accel must come from the physics, course = angle from the nose to the path, + = right. */
export const ROAD_CAMERA={weight:.24,far:1.35,back:.085,near:.075,dip:.0032,look:.42,lean:.012}
export function createRoadCamera(){
 const s={fast:0,a:0,push:0,pushRate:0,turn:0,turnRate:0,course:0,peek:0,peekTo:0,held:0,side:0,jolt:0,sink:0,abs:0,pulse:0}
 const out={fov:0,back:0,ahead:7,side:0,lean:0,shakeX:0,shakeY:0,vignette:0,peek:0,peekSide:0,dip:0,heave:0}
 // Two equal low-passes: starts softly, never overshoots, the same at any frame rate.
 const follow=(value,rate,goal,time,h)=>{const w=2/time,x=w*h,d=exp(-x),off=s[value]-goal,t=(s[rate]+w*off)*h;s[rate]=(s[rate]-w*t)*d;s[value]=goal+(off+t)*d}
 return function step({speed=0,accel=0,yawRate=0,course=0,heave=0,far=false,move=1,steer=0,gas=false,calm=false,abs:pumping=false},dt){
  const h=clamp(dt,0,.1),v=abs(clamp(speed,-60,60)),ease=k=>1-exp(-h*k),C=ROAD_CAMERA
  s.fast+=(v-s.fast)*ease(2.2)
  follow('push','pushRate',clamp(accel,-10,6),C.weight,h)
  follow('turn','turnRate',v<1.5?0:clamp(yawRate,-.9,.9),.30,h)
  s.course+=((v<4?0:clamp(course,-.6,.6))-s.course)*ease(5)
  const wheel=v<1.4&&!gas?clamp(steer,-1,1):0,side=abs(wheel)>.3?Math.sign(wheel):0
  s.held=side&&side===s.side?s.held+h:0;s.side=side
  s.peekTo+=((s.held>SWAY.peekDelay?wheel:0)-s.peekTo)*ease(4);s.peek+=(s.peekTo-s.peek)*ease(4)
  // Of a big bump the camera takes a part, later than the car. Of small ones nothing.
  const big=Math.sign(heave)*max(0,abs(clamp(heave,-.4,.4))-.035)
  s.sink+=(big*.45-s.sink)*ease(5)
  s.pulse=(s.pulse+h*2*Math.PI*22)%(2*Math.PI);s.abs+=((pumping?1:0)-s.abs)*ease(pumping?30:14)
  const k=(calm?0:move)*(far?C.far:1),run=clamp(s.fast/38,0,1)
  out.back=(.55+.45*(far?1:0))*run+k*(s.push>0?s.push*C.back:s.push*C.near)
  out.dip=calm?0:clamp(-s.push*C.dip*k,-.02,.035)
  out.ahead=7+5*run
  // Metres sideways at the point looked at: from the path that is driven, not from the key.
  out.side=(s.turn*C.look*min(v,30)*.55+s.course*3)*(calm?.6:1)
  out.lean=calm?0:-s.turn*C.lean*(.4+run)
  out.peek=s.peek*.11;out.peekSide=s.peek*.35;out.heave=calm?0:s.sink
  out.shakeY=calm?0:s.abs*.0008*sin(s.pulse);out.shakeX=0
  out.vignette=calm?0:.22*soft(clamp((s.fast-22)/26,0,1))
  return out
 }
}
// Direction the camera looks along. In a slide or spin the car can point far from the
// chase direction; a raw heading would aim the camera back at itself.
export const lookHeading=(chase,heading)=>chase+.8*sin(heading-chase)
