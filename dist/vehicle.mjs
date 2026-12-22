// Planar rigid body and impact solver. Four spring/damper supports handle
// vertical motion separately so the streamed map needs no terrain trimesh.
import R from './rapier.mjs'
await R.init()
const {cos,sin,abs,min,max,hypot,atan2,sign}=Math
const clip=(x,l,h)=>max(l,min(x,h)),rot=a=>({x:0,y:-sin(a/2),z:0,w:cos(a/2)})
const mass=1450,step=1/90,zero={x:0,y:0,z:0}
export function vehicle(height,obstacles,inside,layer=()=>0,terrain=height,scenery=()=>[],water=()=>0){
 const world=new R.World(zero)
 world.timestep=step
 world.maxCcdSubsteps=3
 const body=world.createRigidBody(R.RigidBodyDesc.dynamic().enabledTranslations(true,false,true).enabledRotations(false,true,false).setCcdEnabled(true).setCanSleep(false))
 world.createCollider(R.ColliderDesc.roundCuboid(1.95,.36,.63,.24).setMass(mass).setFriction(.3).setRestitution(.12),body)
 const corners=[-1,1].flatMap(side=>[1.415,-1.45].map(f=>({f,r:.77*side,spin:0})))
 const state={corners,steer:0,velocity:0}
 const walls=new Map(),moving=new Map()
 function traffic(cars){
 for(let [c,b] of moving)if(!cars.includes(c)){world.removeRigidBody(b);moving.delete(c)}
 for(let c of cars){
 let pos={x:c.x-ox,y:0,z:c.z-oz},q=rot(atan2(c.w,c.u))
 let b=moving.get(c)
 if(!b){
 b=world.createRigidBody(R.RigidBodyDesc.dynamic().enabledTranslations(true,false,true).enabledRotations(false,true,false).setCcdEnabled(true).setTranslation(pos.x,0,pos.z).setRotation(q))
 world.createCollider(R.ColliderDesc.roundCuboid(c.bus?5.78:1.91,.4,c.bus?1.06:.69,.2).setMass(c.bus?12100:[1140,1260,1490,1730,1100,1050,1160][c.model]||1300).setFriction(.26).setRestitution(.08),b)
 moving.set(c,b)
 }
 if(!c.struck){
  b.setTranslation(pos,true);b.setRotation(q,true)
  b.setLinvel({x:c.u*(c.speed||0),y:0,z:c.w*(c.speed||0)},true)
  b.setAngvel(zero,true)
 }else if(c.motion&&!b.userData){
  b.setLinvel(c.motion,true);b.setAngvel({x:0,y:c.yaw||0,z:0},true)
  b.setLinearDamping(1.35);b.setAngularDamping(2.2);b.userData=true
 }
 }
 }

 let ox,oz,cellX,cellZ,acc=0,vertical=0,pitchRate=0,rollRate=0,fx=0,fz=0
 function clear(){
 for(const c of walls.values())world.removeCollider(c,true)
 traffic([]);walls.clear();cellX=cellZ=Infinity
 }
 let lastLayer
 function sync(x,z,a){
 let tier=layer(x,z,a)
 let i=Math.floor(x/20),j=Math.floor(z/20)
 if(i===cellX&&j===cellZ&&tier===lastLayer)return
 lastLayer=tier;cellX=i;cellZ=j
 const nearby=new Set(obstacles(x,z))
 for(const [s,c] of walls)if(!nearby.has(s)){world.removeCollider(c,true);walls.delete(s)}
 for(const s of nearby){
 if(walls.has(s))continue
 let [X,Z]=s.a,[B,D]=s.b
 let shape=s.r?R.ColliderDesc.cylinder(2,s.r):R.ColliderDesc.cuboid(max(.01,s.l/2),2,.055).setRotation(rot(atan2(D-Z,B-X)))
 shape.setTranslation((X+B)/2-ox,0,(Z+D)/2-oz).setFriction(.25).setRestitution(.1)
 walls.set(s,world.createCollider(shape))
 }
 }
 function sample(c,x,z,a){
 let X=x+c.f*cos(a)-c.r*sin(a),Z=z+c.f*sin(a)+c.r*cos(a)
 return height(X,Z)+.16
 }
 // During a drop the suspension no longer pins the chassis to the road.
 // Use an independent six-axis body over a local terrain mesh, so the city
 // need not be rebuilt as a rigid-body world.
 let flight=null,cooldown=0
 const hits=[]
 function impact(speed,f,r,kind='body'){
  if(speed<2.6||cooldown>0&&kind==='body')return
  const energy=clip((speed-2.6)**1.35/39,0,1)
  state.damage=clip(state.damage+energy*(kind==='landing'?.49:.64),0,1)
  hits.push({speed,f,r,energy,kind})
  cooldown=.16
 }
 function finishFlight(){
  if(flight)flight.world.free()
  flight=null;state.attitude=null;state.airborne=false;state.overturned=false
 }
 function launch(vx,vz,yaw,rail=null){
  const {x,z,y,a}=state,u=cos(a),w=sin(a)
  let sim=new R.World({x:0,y:-9.81,z:0})
  sim.timestep=step
  const pts=[],ids=[]
  for(let j=0;j<=32;j++)for(let i=0;i<=32;i++){
   let X=(i-16)*5,Z=(j-16)*5,k=j*33+i
   pts.push(X,terrain(x+X,z+Z)+.16-y,Z)
   if(i*j)ids.push(k-34,k-1,k,k-34,k,k-33)
  }
  sim.createCollider(R.ColliderDesc.trimesh(new Float32Array(pts),new Uint32Array(ids)).setFriction(.68))
  // Ground-level objects near the predicted landing point.
  const seen=new Set()
  for(let i=0;i<5;i++){
   for(const s of scenery(x+vx*i*.55,z+vz*i*.55)){
    if(seen.has(s)||s.rail>1)continue
    seen.add(s)
    const X=(s.a[0]+s.b[0])/2,Z=(s.a[1]+s.b[1])/2
    const h=s.r?(s.r<.2?6.6:s.r<.3?5:.85):6
    const shape=s.r?R.ColliderDesc.cylinder(h/2,s.r):R.ColliderDesc.cuboid(max(.01,s.l/2),h/2,.055).setRotation(rot(atan2(s.v,s.u)))
    sim.createCollider(shape.setTranslation(X-x,terrain(X,Z)-y+h/2,Z-z))
   }
  }
  // Keep the remaining deck under the rear wheels until they clear the lip.
  if(rail){
   const side=sign((z-rail.a[1])*rail.u-(x-rail.a[0])*rail.v)
   const f=(x-rail.a[0])*rail.u+(z-rail.a[1])*rail.v
   const edgeX=rail.a[0]+rail.u*f,edgeZ=rail.a[1]+rail.v*f
   const deck=[],tri=[]
   for(let i=0;i<=30;i++){
    for(const d of [-.35,6]){
     const X=edgeX+(i-15)*2*rail.u-d*side*rail.v,Z=edgeZ+(i-15)*2*rail.v+d*side*rail.u
     deck.push(X-x,height(X,Z)+.16-y,Z-z)
    }
    const k=2*i
    if(i)tri.push(k-2,k-1,k,k,k-1,k+1)
   }
   sim.createCollider(R.ColliderDesc.trimesh(new Float32Array(deck),new Uint32Array(tri)).setFriction(.18).setRestitution(0))
  }
  // Start with the actual suspension attitude and angular velocity.
  const pitch=Math.atan(state.pitch),bank=-Math.atan(state.roll)
  const cp=cos(pitch/2),sp=sin(pitch/2),cr=cos(bank/2),sr=sin(bank/2),cy=cos(a/2),sy=-sin(a/2)
  const orientation={x:cy*cp*sr+sy*sp*cr,y:sy*cp*cr+cy*sp*sr,z:cy*sp*cr-sy*cp*sr,w:cy*cp*cr-sy*sp*sr}
  const b=sim.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0,.69,0).setRotation(orientation).setCcdEnabled(true).setAngularDamping(.06))
  sim.createCollider(R.ColliderDesc.roundCuboid(1.94,.26,.68,.18).setTranslation(0,-.12,0).setMass(1080).setRestitution(.12),b)
  sim.createCollider(R.ColliderDesc.roundCuboid(1.04,.18,.51,.19).setTranslation(-.16,.41,0).setMass(250).setRestitution(.1),b)
  for(const c of corners)sim.createCollider(R.ColliderDesc.ball(.303).setTranslation(c.f,-.387,c.r).setMass(30).setFriction(.53).setRestitution(.18),b)
  const speed=hypot(vx,vz)
  b.setLinvel({x:vx,y:vertical,z:vz},true)
  b.setAngvel({x:-pitchRate*w-rollRate*u,y:-yaw,z:pitchRate*u-rollRate*w},true)
  flight={world:sim,b,x,y,z,time:0,rest:0,heading:a}
  state.airborne=true;state.airSpeed=speed
 }
 function fly(){
  const o=flight,b=o.b,prev=b.linvel()
  o.time+=step;o.world.step()
  const t=b.translation(),q=b.rotation(),v=b.linvel()
  let nx=2*(q.x*q.y-q.z*q.w),ny=1-2*(q.x*q.x+q.z*q.z),nz=2*(q.y*q.z+q.x*q.w)
  state.x=o.x+t.x-.69*nx;state.y=o.y+t.y-.69*ny;state.z=o.z+t.z-.69*nz
  const X=o.x+t.x,Z=o.z+t.z
  const angle=atan2(2*(q.x*q.z-q.y*q.w),1-2*(q.y*q.y+q.z*q.z))
  state.a=angle;state.speed=hypot(v.x,v.z);state.velocity=v.x*cos(angle)+v.z*sin(angle)
  state.attitude=q;state.flightHeading=o.heading
  state.airborne=o.y+t.y-terrain(X,Z)>.16+1.15
  state.overturned=ny<.42&&hypot(v.x,v.y,v.z)<1.6
  if(state.overturned)state.airborne=false
  for(let c of corners)c.spin-=state.velocity*step/.305
  const dx=prev.x-v.x,dz=prev.z-v.z,loss=hypot(dx,dz)
  if(loss>2.6&&v.y-prev.y<2.6)impact(loss,(dx*cos(angle)+dz*sin(angle))/loss,(dz*cos(angle)-dx*sin(angle))/loss)
  const delta=v.y-prev.y
  if(delta>2.6){
   const tilt=2*(q.x*q.y+q.w*q.z)
   impact(delta,clip(-tilt*4,-1,1),clip(-2*(q.y*q.z-q.w*q.x)*4,-1,1),ny<0?'roof':'landing')
  }
  o.rest=!state.airborne&&abs(v.y)<.8&&ny>.91?o.rest+step:0
  if(o.rest>.22){
   const damage=state.damage,events=hits.slice()
   reset(X,Z,angle,state.velocity,true)
   state.damage=damage;hits.push(...events)
  }
 }

 function reset(x,z,a,initial=0,landed=false){
 finishFlight();hits.length=0;cooldown=0;state.damage=0;state.warned=false
 layer(x,z,a,landed?"land":true);clear();ox=x;oz=z
 body.setTranslation(zero,true);body.setRotation(rot(a),true)
 body.setLinvel({x:initial*cos(a),y:0,z:initial*sin(a)},true);body.setAngvel(zero,true)
 vertical=pitchRate=rollRate=fx=fz=0;if(!landed)acc=0
 for(const c of corners){c.y=sample(c,x,z,a);c.grounded=null;c.spin=0;c.steer=0}
 const [fl,rl,fr,rr]=corners.map(c=>c.y)
 Object.assign(state,{x,z,a,y:(fl+rl+fr+rr)/4,pitch:(fl+fr-rl-rr)/5.73,roll:(fr+rr-fl-rl)/3.08,velocity:initial,speed:abs(initial),steer:0,blocked:false,braking:false})
 }
 function tick(keys){
 cooldown-=step
 if(flight){fly();return}
 let {x,z,a}=state
 if(hypot(x-ox,z-oz)>180){clear();ox=x;oz=z;body.setTranslation(zero,true)}
 sync(x,z,a)
 let u=cos(a),w=sin(a),vel=body.linvel(),yaw=-body.angvel().y
 let v=u*vel.x+w*vel.z,side=u*vel.z-w*vel.x,s=abs(v)
 if(state.y-height(x,z)>.66&&water(x,z)<.02){
  launch(vel.x,vel.z,yaw);return
 }
 if(s>8)for(const [rail] of walls){
  if(!rail.breakAt)continue
  const cross=-vel.x*rail.v+vel.z*rail.u
  if(abs(cross)<8.5)continue
  const dx=x-rail.a[0],dz=z-rail.a[1],d=dz*rail.u-dx*rail.v,f=dx*rail.u+dz*rail.v
  const radius=1.95*abs(w*rail.u-u*rail.v)+.63*abs(u*rail.u+w*rail.v)+.32
  if(d*cross>=0||abs(d)>radius+abs(cross)*step||f<-.9||f>rail.l+.9)continue
  rail.breakAt(x,z)
  impact(abs(cross)*.7,sign(v),clip(side/8,-1,1),'rail')
  // Only the velocity normal to the damaged rail loses momentum.
  launch(vel.x+.24*cross*rail.v,vel.z-.24*cross*rail.u,yaw,rail);return
 }
 let boost=keys.ShiftLeft||keys.ShiftRight,down=keys.KeyS||keys.ArrowDown,up=!down&&(boost||keys.KeyW||keys.ArrowUp),hand=keys.Space
 let input=keys.thumbX??(Number(!!(keys.KeyD||keys.ArrowRight))-Number(!!(keys.KeyA||keys.ArrowLeft)))
 // Limit lateral demand as speed rises, retaining full parking lock.
 let desired=input*(.61/(1+.027*s*s))
 state.steer+=(desired-state.steer)*(1-Math.exp(-step*(input?6.6:14)))
 let braking=up&&v<-.24||down&&v>.24||up&&down
 state.braking=!!(hand||braking)
 const fast=clip((s-15)/9,0,1)
 let motor=braking||hand?0:up?(boost?6.7+.2*fast:4.65+.6*fast)/(1+(.0029-.00145*fast)*s*s):down?-2.9:0
 motor*=(1-.66*state.damage)*(keys.thumbY===undefined?1:Math.abs(keys.thumbY))
 let depth=min(1,water(x,z)*1.6)
 let drag=(.32+depth*(.038*v*v+.35)+(.0021-.0013*fast)*v*v+(!motor?.66:0))*sign(v)
 let brake=braking?9.5*(keys.thumbY===undefined?1:Math.abs(keys.thumbY)):hand?4.4:0
 let demand=clip(motor-drag-sign(v)*brake,-max(0,v)/step+min(0,motor),max(0,-v)/step+max(0,motor))
 let lift=0,pitch=0,roll=0,forward=0,lateral=0,torque=0
 for(let c of corners){
 let y=sample(c,x,z,a),rate=clip((y-c.y)/step,-2,2)
 c.y=y
 let compression=y-state.y-c.f*state.pitch-c.r*state.roll
 let damper=rate-vertical-c.f*pitchRate-c.r*rollRate
 let support=clip(mass*9.81/4+31000*compression+3350*damper,0,12500)
 c.grounded=support>0
 lift+=support;pitch+=support*c.f;roll+=support*c.r
 let front=c.f>0,angle=front?state.steer:0
 c.steer=angle
 let cs=cos(angle),sn=sin(angle),long=v-yaw*c.r,cross=side+yaw*c.f
 let speed=long*cs+cross*sn,slip=cross*cs-long*sn
 let grip=support*(hand&&!front?.24:1.04)
 let drive=mass*demand*(braking?(front?.32:.18):hand?(front?.13:.37):motor?(front?.5:0):.25)
 let corner=-slip*(front?48000:58500)/max(4.5,abs(speed))
 let scale=min(1,grip/max(1,hypot(boost&&motor>0?drive/1.32:drive,corner)))
 c.skid=!!(support>350&&abs(long)>2&&((hand&&!front)||(braking&&abs(demand)>7&&scale<.98)))
 let F=(drive*cs-corner*sn)*scale,S=(drive*sn+corner*cs)*scale
 forward+=F;lateral+=S;torque+=S*c.f-F*c.r
 if(!hand||front)c.spin-=speed*step/.305
 }
 // Acceleration at road level, below the centre of mass, transfers load.
 vertical+=step*(lift/mass-9.81)
 if(depth>0){
  const floorY=corners.reduce((sum,c)=>sum+c.y,0)*.25
  vertical+=(clip((floorY-state.y)*12,-7,7)-vertical)*depth*.15
 }
 pitchRate+=step*(pitch+.49*fx)/2450
 // Anti-roll stiffness acts relative to the road camber.
 let bank=(corners[2].y+corners[3].y-corners[0].y-corners[1].y)/3.08
 rollRate+=step*(roll-.36*fz-59000*(state.roll-bank)-4250*rollRate)/830
 state.y+=vertical*step
 state.pitch=clip(state.pitch+pitchRate*step,-.42,.42)
 state.roll=clip(state.roll+rollRate*step,-.35,.35)
 let grade=(corners[0].y+corners[2].y-corners[1].y-corners[3].y)/5.73
 let slope=bank
 forward-=mass*9.81*grade*(1-.69*depth)
 lateral-=mass*9.81*slope*(1-.69*depth)
 if(!motor&&s<.1&&abs(side)<.16){forward=-mass*v/step;lateral=-mass*side/step;torque=0;body.setAngvel(zero,true)}
 body.applyImpulse({x:(forward*u-lateral*w)*step,y:0,z:(forward*w+lateral*u)*step},true)
 body.applyTorqueImpulse({x:0,y:-torque*step,z:0},true)
 world.step()
 let p=body.translation(),r=body.rotation(),next=body.linvel()
 let X=p.x+ox,Z=p.z+oz
 // Release lane control on contact. Rapier supplies both linear and angular impulse.
 for(const [c,b] of moving){
  const vel=b.linvel(),pos=b.translation()
  // Measure contact impulse in the struck vehicle's frame, including repeat hits.
  const dv=hypot(vel.x-(c.motion?.x??c.u*(c.speed||0)),vel.z-(c.motion?.z??c.w*(c.speed||0)))
  if(dv>1.3){
   const shape=b.collider(0)
   let best=0,point
   world.contactPairsWith(shape,other=>world.contactPair(shape,other,m=>{
    for(let i=0;i<Math.min(m.numContacts(),m.numSolverContacts());i++){
     const impulse=m.contactImpulse(i)
     if(impulse>best){best=impulse;point=m.solverContactPoint(i)}
    }
   }))
   if(point){
    const dx=point.x-pos.x,dz=point.z-pos.z
    const f=clip(dx*c.u+dz*c.w,-2.1,2.1),r=clip(dz*c.u-dx*c.w,-.92,.92)
    const dents=c.dents??=[]
    let dent=dents.find(d=>hypot(d.f-f,d.r-r)<1.1)
    if(!dent){
     dent={f,r,depth:0};dents.unshift(dent);dents.length=Math.min(3,dents.length)
    }
    dent.depth=Math.min(1,dent.depth+(dv-1.3)/10)
   }
  }
  if(!c.struck){
   if(hypot(vel.x-c.u*(c.speed||0),vel.z-c.w*(c.speed||0))<.09)continue
   let touched=false
   world.contactPairsWith(b.collider(0),other=>{
    if(other.parent()===body||other.parent()?.userData)touched=true
   })
   if(!touched)continue
   c.struck=true;b.userData=true;b.setLinearDamping(1.35);b.setAngularDamping(2.2)
  }
  const q=b.rotation()
  c.x=pos.x+ox;c.z=pos.z+oz;c.u=1-2*q.y*q.y;c.w=-2*q.w*q.y
  c.speed=hypot(vel.x,vel.z);c.braking=true;c.motion=vel;c.yaw=b.angvel().y
 }
 let dx=vel.x-next.x,dz=vel.z-next.z,loss=hypot(dx,dz)
 if(loss>2.6){
  const before=hits.length
  impact(loss,(dx*u+dz*w)/loss,(dz*u-dx*w)/loss)
  if(hits.length>before){
   const hit=hits.at(-1),shape=body.collider(0)
   let strongest=0
   world.contactPairsWith(shape,other=>world.contactPair(shape,other,m=>{
    for(let i=0;i<m.numSolverContacts();i++){
     const impulse=i<m.numContacts()?m.contactImpulse(i):0
     if(impulse<=strongest)continue
     strongest=impulse
     const pt=m.solverContactPoint(i),px=pt.x-p.x,pz=pt.z-p.z
     hit.side=clip(pz*u-px*w,-1,1);hit.along=px*u+pz*w
    }
   }))
  }
 }
 state.blocked=!inside(X,Z,atan2(-2*r.w*r.y,1-2*r.y*r.y))
 if(state.blocked){
 body.setTranslation({x:x-ox,y:0,z:z-oz},true);body.setLinvel(zero,true);body.setAngvel(zero,true)
 body.setRotation(rot(a),true);r=rot(a);X=x;Z=z;next=zero
 }
 let delta=atan2(-2*r.w*r.y,1-2*r.y*r.y)-a
 state.a+=atan2(sin(delta),cos(delta))
 state.x=X;state.z=Z
 let speed=hypot(next.x,next.z),limit=next.x*u+next.z*w<0?8:41
 if(speed>limit){next={x:next.x*limit/speed,y:0,z:next.z*limit/speed};body.setLinvel(next,true)}
 state.velocity=next.x*cos(state.a)+next.z*sin(state.a)
 state.speed=hypot(next.x,next.z)
 fx=clip((next.x*u+next.z*w-v)*mass/step,-25000,25000)
 fz=clip((next.z*u-next.x*w-side)*mass/step,-20000,20000)
 }
 return {state,reset,traffic,hits,advance(dt,keys){
 acc+=min(.24,dt)
 while(acc+1e-10>=step){tick(keys);acc-=step}
 return state
 }}
}
