// How hard each tyre slides, 0..1, from read-only car telemetry.
// Smoke and sound share these numbers, so both start and stop together.
const {min,max,abs,atan2}=Math
const ramp=(a,b,v)=>min(1,max(0,(v-a)/(b-a)))
export const sideSlip=(speed,forward,lateral)=>
 ramp(.12,.34,atan2(abs(lateral),abs(forward)))*ramp(4,8,speed)
// c.lock and c.slip come from Jolt. The Rapier fallback reports only c.skid.
export function tyreSlide(c,speed,side=0,out={}){
 out.lock=out.spin=out.side=0
 if(!c||c.lost||c.grounded===false)return out
 out.lock=(c.lock===undefined?(c.skid?.7:0):ramp(.3,.85,c.lock))*ramp(1,4,speed)
 out.spin=ramp(.25,.8,-(c.slip||0))*ramp(1.5,6,c.rub||0)
 out.side=side
 return out
}
