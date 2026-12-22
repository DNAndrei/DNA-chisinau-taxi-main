// Ordinary traffic and trolleybuses keep the existing 35 m physics budget.
// A sliding wreck already in the simulation can finish its motion nearby.
export function needsBody(c,distance,level){
 if(Math.abs(c.level-level)>=2.4)return false
 return distance<35||(!c.bus&&c.struck&&distance<=85&&moving(c))
}

function moving(c){
 return c.motion&&(Math.hypot(c.motion.x,c.motion.z)>.08||Math.abs(c.yaw||0)>.02)
}

export function retireWreck(c,distance,visible){
 return distance>85&&!visible(c)
}

// Used only without a solver. Integrate the same drag as Jolt's transfer()
// so a camera change or a level boundary cannot store an old impulse.
export function coastWreck(c,dt){
 if(!c.motion)return
 if(moving(c)){
  const drag=Math.exp(-1.35*dt),turn=Math.exp(-2.2*dt)
  c.x+=c.motion.x*(1-drag)/1.35
  c.z+=c.motion.z*(1-drag)/1.35
  const a=Math.atan2(c.w,c.u)-(c.yaw||0)*(1-turn)/2.2
  c.u=Math.cos(a);c.w=Math.sin(a)
  c.motion.x*=drag;c.motion.z*=drag
  c.yaw=(c.yaw||0)*turn
  c.speed=Math.hypot(c.motion.x,c.motion.z)
 }
 if(!moving(c)){
  c.motion.x=c.motion.z=c.speed=c.yaw=0
 }
}
