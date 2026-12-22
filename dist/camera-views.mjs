// The four driving cameras and the calm chase motion behind the first two. Pure, without Three.js.
const {min,max,exp,atan2,sin,cos}=Math
// back/up/clear: distance, height over the car and over the ground, metres. look = aim height.
// mounted views sit on the bodywork: at = forward, up in the model; tilt = radians downwards.
export const VIEWS={
 near:{label:'Aproape',back:6.05,portrait:7.7,up:2.95,clear:2.35,look:.70,fov:0},
 far:{label:'Departe',back:11.4,portrait:13.2,up:5.5,clear:4.4,look:.7,fov:-2},
 roof:{label:'Plafon',mounted:true,at:[.50,1.63],tilt:.085,fov:8},
 hood:{label:'Capotă',mounted:true,at:[1.30,1.165],tilt:.05,fov:10}
}
export const VIEW_NAMES=Object.keys(VIEWS)
export const nextView=name=>VIEW_NAMES[(VIEW_NAMES.indexOf(name)+1)%VIEW_NAMES.length]
/** What a mounted camera keeps of the speed effects: enough to feel fast, not enough to tire. */
export const MOUNTED={fov:.55,vignette:.35,shake:.3}
/** Critically damped follower of an angle: no overshoot, whatever the frame rate. time in s. */
export function damper(time){
 let value=0,speed=0,set=false
 return {
  get value(){return value},
  snap(v){value=v;speed=0;set=true},
  step(goal,dt,quick=time){
   if(!set)this.snap(goal)
   const h=min(.1,max(0,dt)),w=2/quick,x=w*h,decay=exp(-x)
   const off=atan2(sin(value-goal),cos(value-goal)),t=(speed+w*off)*h
   speed=(speed-w*t)*decay
   value=goal+(off+t)*decay
   return value
  }}
}
// Seconds the camera takes to swing behind the car, and to turn its gaze with the bonnet.
export const FOLLOW={chase:.34,look:.30}
