// Inputs are sampled by the fixed-step controller. Speeds are metres per second.
// slide: least side grip kept by a locked rear tyre. assist: arcade side-slip damping.
// tyre: grip share and late: how much later the stability control steps in, both on chassis C only.
// esp: Nm of outer-front braking per rad/s of excess yaw. spin: wheelspin allowed by TRC.
export const profiles = {
 arcade:   {lock:12.0, attack:8, release:19, curve:.33, slide:.64, grip:1.10, assist:2.1, esp:0, pedal:1, spin:.12, tyre:1.03, late:1},
 balanced: {lock:13.6, attack:10,release:16, curve:.24, slide:.52, grip:1, assist:0, esp:2600, pedal:.91, spin:.18, tyre:1, late:1.3},
 sim:      {lock:16, attack:12, release:13, curve:.14, slide:.40, grip:.94, assist:0, esp:0, pedal:.81, spin:.30, tyre:.95, late:2}
}
// Handbrake plus throttle from a standstill. Friction shares are relative to the rolling tyre.
// front: the driven tyres melt and lose grip. rear + rise * speed: a dragged rubber block grips
// more the faster it slides (Grosch), up to `top`. The car settles where the two forces meet.
export const BURNOUT={throttle:.5,speed:4,front:.44,rear:.33,rise:.075,top:.6,
 // Share of the front wheels' speed difference removed per step: full near straight ahead, less on lock.
 couple:1,coupleLock:.3,straight:.35}
// W while still rolling backwards: a firm service brake, just short of ABS on dry asphalt.
export const TURNAROUND={pedal:.68,speed:.3}
export function steerAt(speed,control,tune){
 const v=speed/tune.lock
 const lock=.043+.957/(1+v*v*1.95)
 return control*(1-tune.curve*(1-Math.abs(control)))*lock
}
