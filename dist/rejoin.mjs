// Recover only on the original straight road. The normal driver retains
// control of lights, obstacles, acceleration and routing after handoff.
const {abs,hypot,atan2,cos,sin}=Math
const blendDistance=4

function blocked(c,p,t){
 if(t===c||abs(t.level-p.level)>2)return false
 const dx=t.x-p.x,dz=t.z-p.z
 const along=dx*p.u+dz*p.w,side=abs(dz*p.u-dx*p.w)
 const reach=t.bus?6:2.12,width=t.bus?1.3:.9
 const dot=abs(t.u*p.u+t.w*p.w),cross=abs(t.u*p.w-t.w*p.u)
 return side<1.5+width*dot+reach*cross&&
  abs(along)<(along>=0?5:2.6)+reach*dot+width*cross
}

export function tryRejoin(c,dt,lane,fleet,taxi){
 if(!c.struck||c.bus||c.lab||c.parked||c.retire)return false
 c.rejoin=null
 if(c.speed>.15||abs(c.yaw||0)>.04||hypot(c.motion?.x||0,c.motion?.z||0)>.15){
  c.restTime=0
  return false
 }
 if((c.dents?.reduce((sum,d)=>sum+d.depth,0)??0)>=.25||c.brokenLights)return false
 const road=c.edge[2]
 if(road.dacia?.pose||road.profile)return false
 const origin=lane(c.edge,c.f)
 const f=c.f+(c.x-origin.x)*origin.u+(c.z-origin.z)*origin.w
 const signal=c.edge[4]
 if(f<3||road.l-f<blendDistance+3+(signal?.back??0))return false
 const p=lane(c.edge,f),dx=c.x-p.x,dz=c.z-p.z
 const angle=atan2(c.w*p.u-c.u*p.w,c.u*p.u+c.w*p.w)
 if(hypot(dx,dz)>.4||abs(angle)>.14||abs(c.level-p.level)>.15)return false
 if(blocked(c,p,taxi)||fleet.some(t=>blocked(c,p,t))){
  c.restTime=0
  return false
 }
 c.restTime=(c.restTime||0)+dt
 if(c.restTime<1)return false
 c.rejoin={start:f,end:f+blendDistance,dx,dz,angle,height:c.level-p.level}
 c.f=f;c.speed=0;c.struck=false;c.restTime=0;c.yaw=0;c.motion=null
 return true
}

// Use progress along the road, not a timer: a blocked car must stay still.
export function rejoinPose(c,p){
 const r=c.rejoin
 if(!r)return p
 const t=Math.min(1,Math.max(0,(c.f-r.start)/blendDistance))
 const k=1-t*t*(3-2*t),a=atan2(p.w,p.u)+r.angle*k
 return {...p,x:p.x+r.dx*k,z:p.z+r.dz*k,level:p.level+r.height*k,u:cos(a),w:sin(a)}
}
