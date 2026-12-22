import {taxiLampDamage} from '../lamps.mjs'
import init from './core.mjs'
import {createJoltWorld,createHeightfieldRing} from './jolt-world.js'
import {WheeledVehicle} from './jolt-vehicle.js'
import {damageRig} from './damage.mjs'
import {profiles} from './tuning.mjs'
import {BRAKES} from './brakes.mjs'
import {REFINED} from './refined.mjs'
import {Quaternion} from '../three.module.min.js'
export async function city({rough=null,H,walls,inRoad,material,bottom,inside,layer,surface,decks,lift,water}){
 const world=createJoltWorld(await init())
 const heightAt=(x,z)=>bottom(x,z)+.16
 const ring=createHeightfieldRing(world,(cx,cz)=>{
  const heights=new Float32Array(33*33)
  for(let j=0;j<=32;j++)for(let i=0;i<=32;i++)heights[j*33+i]=heightAt(cx*64+i*2,cz*64+j*2)
  return {heights,cells:32}
 },{chunkSize:64,radius:1,keepRadius:2,buildsPerFrame:2})
 const spawn={x:224,z:150},yaw=Math.PI/2+2.36
 const vehicle=new WheeledVehicle(world,{spawn,yaw,heightAt,airGravity:1,maxPitchRoll:Math.PI,waterMaxLift:0,waterDrag:.5,waterDragK:.18,spawnClearance:.02,mass:1450,halfExtents:[.89,.58,2.13],wheelRadius:.307,wheelWidth:.205,halfTrack:.77,halfWheelbase:1.43,mountY:.09,suspRest:.46,suspFrequency:1.94,suspDamping:.84,antiRoll:4400,comDrop:.28,topSpeed:50,differentials:[[0,1,1]]})
 const env={surfaceAt:(x,z)=>material?.(x,z)??(inRoad(x,z)?'asphalt':'grass'),heightAt,groundContact:true,wetness:0,roughAt:rough}
 const state={engineOn:true,pedal:0,corners:[1,3,0,2].map(i=>({i,f:i<2?1.43:-1.43,r:i%2?-.77:.77})),damage:0,drivetrain:vehicle.hsd.state}
 const {Jolt:J,bodyInterface:bi,physicsSystem:system}=world
 const {sin,cos,abs,hypot,atan2,min,max,sqrt,PI}=Math
 const paved=(x,z)=>env.surfaceAt(x,z)!=='grass'
 const rig=damageRig({world,vehicle,state,groundAt:(x,z)=>surface(x,z)+.16,hard:paved})
 state.scrapes=[];state.abs={rate:12.5,loose:0,releases:0}
 // The pose to draw: blended between the last two fixed steps. The frame rate never matches the
 // 60 Hz physics exactly, so the raw pose would jump by a whole step now and then.
 // lag = seconds between this pose and the raw one.
 const view=state.view={x:0,y:0,z:0,a:0,pitch:0,roll:0,speed:0,velocity:0,offsetX:0,offsetZ:0,attitude:null,lag:0,corners:state.corners.map(()=>({y:0,spin:0,steer:0}))}
 const rawPose=()=>({x:0,y:0,z:0,a:0,pitch:0,roll:0,velocity:0,offsetX:0,offsetZ:0,q:{x:0,y:0,z:0,w:1},wheels:state.corners.map(()=>({y:0,spin:0,steer:0}))})
 let older=rawPose(),newer=rawPose()
 const BLENDED=['x','y','z','pitch','roll','velocity','offsetX','offsetZ']
 const tilt=new Quaternion(),tiltTo=new Quaternion()
 function capture(){
  [older,newer]=[newer,older]
  const {x,y,z,a,pitch,roll,velocity}=state
  newer.x=x;newer.y=y;newer.z=z;newer.offsetX=state.offsetX||0;newer.offsetZ=state.offsetZ||0
  newer.a=a;newer.pitch=pitch;newer.roll=roll;newer.velocity=velocity
  const q=vehicle.body.GetRotation(),n=newer.q
  n.x=q.GetX();n.y=q.GetY();n.z=q.GetZ();n.w=q.GetW()
  for(let i=0;i<4;i++){const c=state.corners[i],w=newer.wheels[i];w.y=c.y;w.spin=c.spin;w.steer=c.steer}
 }
 function blend(t){
  const mix=(a,b)=>a+(b-a)*t
  view.lag=(1-t)*world.fixedDt
  for(const k of BLENDED)view[k]=mix(older[k],newer[k])
  view.a=older.a+atan2(sin(newer.a-older.a),cos(newer.a-older.a))*t
  view.attitude=state.attitude&&tilt.copy(older.q).slerp(tiltTo.copy(newer.q),t)
  for(let i=0;i<4;i++){const c=view.corners[i],a=older.wheels[i],b=newer.wheels[i];c.y=mix(a.y,b.y);c.spin=mix(a.spin,b.spin);c.steer=mix(a.steer,b.steer)}
 }
 const shapes=new Map(),roads=new Map(),moving=new Map(),hits=[]
 const pos=new J.RVec3(0,0,0),rot=new J.Quat(0,0,0,1),vec=new J.Vec3(0,0,0)
 const turn=a=>({x:0,y:sin(a/2),z:0,w:cos(a/2)})
 function velocity(body,x,y,z){
  vec.Set(x,y,z);body.SetLinearVelocity(vec)
 }
 // Keep the road deck and the terrain below it as independent colliders.
 function bridge(s){
  const slabs=[]
  const y=d=>H(s.a[0]+s.u*d,s.a[1]+s.v*d)+lift(s,d)+.16
  const a=-atan2(s.v,s.u)/2
  for(let d=0;d<s.l;d+=4){
   const e=min(d+4,s.l),m=(d+e)/2,h=y(d),k=y(e),b=atan2(k-h,e-d)/2
   slabs.push(world.createStaticBox({x:s.a[0]+s.u*m,z:s.a[1]+s.v*m,y:(h+k)/2-.18,
    hx:hypot(e-d,k-h)/2+.05,hy:.18,hz:s.w/2+1.67,
    rotation:{x:sin(a)*sin(b),y:sin(a)*cos(b),z:cos(a)*sin(b),w:cos(a)*cos(b)}}))
  }
  return slabs
 }
 let lastX=Infinity,lastZ=Infinity,leftDelay=0,rightDelay=0
 function sync(x,z){
  ring.update(x,z);world.pumpRetired()
  if(hypot(lastX-x,lastZ-z)<3)return
  lastX=x;lastZ=z
  const nearby=new Set(walls(x,z))
  for(const [s,b] of shapes)if(!nearby.has(s)){world.removeBody(b);shapes.delete(s)}
  for(const s of nearby){
   if(shapes.has(s))continue
   const x=(s.a[0]+s.b[0])/2,z=(s.a[1]+s.b[1])/2
   const rail=s.rail!==undefined&&!s.r
   shapes.set(s,world.createStaticBox({x,z,y:H(x,z)+(s.rail||0)+(s.pier?(s.pier-1.6)/2:rail?.82:1),
    hx:s.pier?.85:s.r||max(.06,s.l/2),hy:s.pier?(s.pier-1.25)/2:rail?.66:2.6,hz:s.r||.09,rotation:turn(-atan2(s.v,s.u))}))
  }
  const spans=new Set(decks(x,z).map(s=>s.deckMesh||s))
  for(const [s,list] of roads)if(!spans.has(s)){list.forEach(b=>world.removeBody(b));roads.delete(s)}
  for(const s of spans)if(!roads.has(s))roads.set(s,s.indices?[world.createStaticMesh(s)]:bridge(s))
 }
 // Project the contact patch into the Prius frame before impulses rotate it.
 // Only numeric values survive the solver callback (WASM pointers are borrowed).
 const listener=new J.ContactListenerJS(),taxiPointer=J.getPointer(vehicle.body)
 const targets=new Map()
 function recordTarget(c,points,base){
  let l=Infinity,r=-Infinity,a=Infinity,b=-Infinity
  for(let i=0;i<points.size();i++){
   const pt=points.at(i),dx=base.GetX()+pt.GetX()-c.x,dz=base.GetZ()+pt.GetZ()-c.z
   const f=dx*c.u+dz*c.w,t=dz*c.u-dx*c.w
   l=min(l,t);r=max(r,t);a=min(a,f);b=max(b,f)
  }
  if(points.size())c.patch={side:(l+r)/2,along:(a+b)/2,width:r-l,length:b-a,height:.72}
 }
 // City cars only. Resolve both contact patches before the solver moves
 // either car. Never retain borrowed WASM vectors across a physics step.
 const actors=new Map(),trafficHits=new Map()
 function recordCar(actor,other,points,base,closing){
  if(points.empty())return
  const {c,b,mass}=actor,p=b.GetPosition()
  let f=0,r=0
  for(let i=0;i<points.size();i++){
   const point=points.at(i)
   const dx=base.GetX()+point.GetX()-p.GetX(),dz=base.GetZ()+point.GetZ()-p.GetZ()
   f+=dx*c.u+dz*c.w
   r+=dz*c.u-dx*c.w
  }
  // Apportion closing speed by mass, independently of other contacts.
  const speed=closing*other.mass/(mass+other.mass)
  if(!trafficHits.has(c))trafficHits.set(c,new Map())
  const hits=trafficHits.get(c)
  if((hits.get(other.c)?.speed??0)<speed)hits.set(other.c,{f:f/points.size(),r:r/points.size(),speed})
 }
 let patch
 // Last velocity in free fall, and how squarely the nose or tail then meets the ground.
 const fall={x:0,y:0,z:0,time:9,normal:0,steep:0,calm:0,left:0,right:0},FALL={memory:.3,speed:4.5,gain:.6}
 listener.OnContactValidate=()=>J.ValidateResult_AcceptAllContactsForThisBodyPair
 listener.OnContactRemoved=()=>{}
 listener.OnContactAdded=listener.OnContactPersisted=(one,two,ptr)=>{
  if(targets.size){
   const first=targets.get(one),second=targets.get(two)
   if(first||second){
    const contact=J.wrapPointer(ptr,J.ContactManifold)
    if(first)recordTarget(first,contact.mRelativeContactPointsOn1,contact.mBaseOffset)
    if(second)recordTarget(second,contact.mRelativeContactPointsOn2,contact.mBaseOffset)
   }
  }
  if(one!==taxiPointer&&two!==taxiPointer){
   const a=actors.get(one),b=actors.get(two)
   if(!a||!b)return
   const m=J.wrapPointer(ptr,J.ContactManifold),n=m.mWorldSpaceNormal
   // GetLinearVelocity reuses a WASM temporary. Copy A before reading B.
   const v=a.b.GetLinearVelocity(),ax=v.GetX(),az=v.GetZ()
   const w=b.b.GetLinearVelocity()
   const closing=(ax-w.GetX())*n.GetX()+(az-w.GetZ())*n.GetZ()
   if(closing>2.6){
    recordCar(a,b,m.mRelativeContactPointsOn1,m.mBaseOffset,closing)
    recordCar(b,a,m.mRelativeContactPointsOn2,m.mBaseOffset,closing)
   }
   return
  }

  const m=J.wrapPointer(ptr,J.ContactManifold)
  const points=one===taxiPointer?m.mRelativeContactPointsOn1:m.mRelativeContactPointsOn2
  if(points.empty())return
  const n=m.mWorldSpaceNormal
  const nx=n.GetX(),ny=n.GetY(),nz=n.GetZ(),weight=Math.abs(vx*nx+vy*ny+vz*nz)
  // Terrain arrives one triangle at a time: gather the whole width of the strike.
  const ground=abs(ny)>.6&&fall.time<FALL.memory
  if(patch&&patch.weight>weight&&!ground)return
  const base=m.mBaseOffset,p=vehicle.body.GetPosition(),q=vehicle.body.GetRotation()
  const i=-q.GetX(),j=-q.GetY(),k=-q.GetZ(),w=q.GetW()
  const bx=base.GetX()-p.GetX(),by=base.GetY()-p.GetY(),bz=base.GetZ()-p.GetZ()
  let l=Infinity,r=-Infinity,a=Infinity,b=-Infinity,y=0
  for(let t=0;t<points.size();t++){
   const point=points.at(t),X=bx+point.GetX(),Y=by+point.GetY(),Z=bz+point.GetZ()
   const u=2*(j*Z-k*Y),v=2*(k*X-i*Z),s=2*(i*Y-j*X)
   const side=-(X+w*u+j*s-k*v),along=Z+w*s+i*v-j*u
   y+=Y+w*v+k*u-i*s
   l=min(l,side);r=max(r,side);a=min(a,along);b=max(b,along)
  }
  if(ground){fall.left=min(fall.left,l);fall.right=max(fall.right,r)}
  if(patch&&patch.weight>weight)return
  patch={side:(l+r)/2,along:(a+b)/2,height:.72+y/points.size(),width:r-l,length:b-a,weight}
  // The bodywork meets the ground: compare it with the velocity of the last moment in free fall.
  if(ground){
   // Slope of the road itself: the solver's normal may be the face of the car instead.
   const gx=(surface(state.x+1,state.z)-surface(state.x-1,state.z))/2,gz=(surface(state.x,state.z+1)-surface(state.x,state.z-1))/2
   const flat=abs(gx)<1&&abs(gz)<1,gl=flat?hypot(gx,1,gz):1,ux=flat?-gx/gl:0,uy=1/gl,uz=flat?-gz/gl:0
   fall.normal=abs(fall.x*ux+fall.y*uy+fall.z*uz)
   const fx=2*(q.GetX()*q.GetZ()+w*q.GetY()),fy=2*(q.GetY()*q.GetZ()-w*q.GetX()),fz=1-2*(q.GetX()**2+q.GetY()**2)
   fall.steep=abs(fx*ux+fy*uy+fz*uz)
  }
 }
 system.SetContactListener(listener)
 function impact(speed,f,r,kind='body',scale=.64){
  const threshold=targets.size&&kind==='body'?1.3:2.6
  // Only a confirmed lateral patch can bypass the opposite side's delay.
  // Unknown, end and vertical impacts retain the shared debounce.
  const side=kind==='body'&&abs(r)>abs(f)&&patch?.side*r>0?Math.sign(r):0
  if(speed<=threshold||kind==='body'&&((side<=0&&leftDelay>0)||(side>=0&&rightDelay>0)))return
  if(side<=0)leftDelay=.16
  if(side>=0)rightDelay=.16
  const energy=min(1,(speed-threshold)**1.35/39)
  state.damage=min(1,state.damage+energy*(kind==='landing'?.49:scale))
  hits.push({speed,f,r,energy,kind,...(kind==="body"?patch:null)});damageParts(hits.at(-1))
 }
 // A fall onto the bodywork. `landing` alone would only add to the damage meter and spare every
 // part, so a nose or tail first impact is treated as the end collision it really is. Speed is the
 // full 3D one before the solver touched it: the part into the ground crushes, a share of the rest
 // is lost to ploughing. All of the weight stands on one end, hence the gain for a steep attitude.
 function crashLanding(){
  if(!fall.normal||!patch)return false
  const steep=min(1,max(0,(fall.steep-.16)/.44)),total=hypot(fall.x,fall.y,fall.z)
  const end=abs(patch.along)>1.1&&steep>0&&fall.normal>FALL.speed
  if(!end)return false
  const slide=max(0,total*total-fall.normal**2)
  const speed=sqrt(fall.normal**2+.3*steep*slide)*(1+FALL.gain*steep)
  Object.assign(patch,{height:.62,side:(fall.left+fall.right)/2,width:max(fall.right-fall.left,.5),fall:true})
  leftDelay=rightDelay=0;fall.time=9;fall.normal=0;fall.calm=.35
  impact(speed,Math.sign(patch.along),0,'body',.8)
  return true
 }
 function railCheck(h,x,z,u,w,vx,vy,vz){
  for(const s of shapes.keys()){
   if(!s.breakAt||abs(state.y-H(x,z)-s.rail)>2)continue
   const cross=vz*s.u-vx*s.v,dx=x-s.a[0],dz=z-s.a[1]
   const f=dx*s.u+dz*s.v,d=dz*s.u-dx*s.v
   if(abs(cross)<8.5||d*cross>=0||f<-1||f>s.l+1)continue
   if(abs(d)>2.13*abs(w*s.u-u*s.v)+.89*abs(u*s.u+w*s.v)+.22+abs(cross)*h)continue
   s.breakAt()
   for(const [t,b] of shapes)if(t.breakAt&&hypot(t.a[0]-s.a[0],t.a[1]-s.a[1])<5.2){
    world.removeBody(b);shapes.delete(t)
   }
   impact(abs(cross)*.7,Math.sign(vx*u+vz*w),0,'rail')
   velocity(vehicle.body,vx+.24*cross*s.v,vy,vz-.24*cross*s.u)
   break
  }
 }
 // AI controls vehicles until contact. Apply solver velocity and yaw to the struck car.
 function traffic(cars){
  for(const [c,b] of moving)if(!cars.includes(c)){targets.delete(J.getPointer(b));actors.delete(J.getPointer(b));world.removeBody(b);moving.delete(c)}
  for(const c of cars){
   if(!moving.has(c)){
    const mass=c.lab?1450:c.bus?12100:[1140,1260,1490,1730,1100,1050,1160][c.model]||1300
    const b=world.createDynamicBox({x:c.x,y:H(c.x,c.z)+c.level+(c.bus?1.77:.91),z:c.z,hx:c.bus?5.98:2.11,hz:c.bus?1.26:.89,hy:c.bus?1.24:.48,
     mass,friction:.3,activate:true})
    bi.SetGravityFactor(b.GetID(),0);moving.set(c,b)
    if(c.lab)targets.set(J.getPointer(b),c)
    if(!c.bus&&!c.lab)actors.set(J.getPointer(b),{c,b,mass})
   }
   const b=moving.get(c),a=-atan2(c.w,c.u)/2
   pos.Set(c.x,H(c.x,c.z)+c.level+(c.bus?1.77:.91),c.z);rot.Set(0,sin(a),0,cos(a))
   bi.SetPositionAndRotation(b.GetID(),pos,rot,J.EActivation_Activate)
   velocity(b,c.motion?.x??c.u*(c.speed||0),0,c.motion?.z??c.w*(c.speed||0))
   vec.Set(0,c.yaw||0,0);b.SetAngularVelocity(vec)
  }
 }
 function addDent(c,f,r,speed){
  if(speed<=1.3)return
  const dents=c.dents??=[]
  let dent=dents.find(d=>hypot(d.f-f,d.r-r)<1.1)
  if(!dent){dent={f,r,depth:0};dents.unshift(dent);dents.length=min(3,dents.length)}
  dent.depth=min(1,dent.depth+(speed-1.3)/10)
 }
 function transfer(h,x,z){
  for(const [c,b] of moving){
   const contact=system.WereBodiesInContact(b.GetID(),vehicle.bodyId)
   const hits=trafficHits.get(c)
   if(!c.lab&&!contact&&!hits&&!c.struck)continue
   const p=b.GetPosition(),q=b.GetRotation(),v=b.GetLinearVelocity()
   const vx=v.GetX(),vz=v.GetZ(),dv=hypot(vx-(c.motion?.x??c.u*c.speed),vz-(c.motion?.z??c.w*c.speed))
   if(c.lab){
    // Jolt owns both targets between steps, even without player contact.
    if(c.patch&&dv>1.3){
     const dx=(c.motion?.x??c.u*c.speed)-vx,dz=(c.motion?.z??c.w*c.speed)-vz
     const energy=min(1,(dv-1.3)**1.35/39)
     c.impacts.push({...c.patch,speed:dv,f:(dx*c.u+dz*c.w)/dv,r:(dz*c.u-dx*c.w)/dv,energy})
     c.damage=min(1,c.damage+.64*energy)
     c.struck=true
    }
    c.patch=null
    c.spin-=((p.GetX()-c.x)*c.u+(p.GetZ()-c.z)*c.w)/.307
   }else if(!c.struck&&!hits&&dv<.09)continue
   if(hits)for(const hit of hits.values())addDent(c,hit.f,hit.r,hit.speed)
   if(!c.lab&&contact&&dv>1.3){
    const dx=x-p.GetX(),dz=z-p.GetZ(),f=max(-2.1,min(2.1,dx*c.u+dz*c.w)),r=max(-.9,min(.9,dz*c.u-dx*c.w))
    const dents=c.dents??=[]
    let dent=dents.find(d=>hypot(d.f-f,d.r-r)<1.1)
    if(!dent){dent={f,r,depth:0};dents.unshift(dent);dents.length=min(3,dents.length)}
    dent.depth=min(1,dent.depth+(dv-1.3)/10)
   }
   if(!c.lab)c.struck=true
   c.braking=!!c.struck;c.x=p.GetX();c.z=p.GetZ()
   const a=-2*atan2(q.GetY(),q.GetW()),drag=c.struck?Math.exp(-(c.lab?.65:1.35)*h):1
   c.u=cos(a);c.w=sin(a);c.speed=hypot(vx,vz)*drag
   c.motion={x:vx*drag,y:0,z:vz*drag};c.yaw=b.GetAngularVelocity().GetY()*Math.exp(-2.2*h)
   velocity(b,c.motion.x,0,c.motion.z);vec.Set(0,c.yaw,0);b.SetAngularVelocity(vec)
  }
 }
 env.waterLevelAt=(x,z)=>water(x,z)>.12?H(x,z):null
 let vx,vy,vz
 // Broken mounts persist until repair. A trapped bumper waits for clearance
 // instead of spawning a rigid body inside a wall or the chassis.
 const lamps=taxiLampDamage()
 const pieces=new Map(),strain={mirrorL:0,mirrorR:0,frontBumper:0,rearBumper:0,hood:0,frontDoorL:0,frontDoorR:0,rearDoorL:0,rearDoorR:0}
 // Broad end impacts only. The stock central bumper skins protrude
 // about 10/12 cm beyond the collider. Keep clearance for the wheel wells.
 let front=2.13,rear=2.13,frontCrush=0,rearCrush=0
 let leftDent=0,rightDent=0,sideDirty=false
 function refit(){
  const f=2.13-max(0,frontCrush-.10),r=2.13-max(0,rearCrush-.12)
  if(f===front&&r===rear&&!sideDirty)return
  if(leftDent||rightDent)vehicle.fitCabin(-r,f,leftDent,rightDent)
  else vehicle.fitChassisBox(.89,-r,f)
  sideDirty=false
  front=f;rear=r
 }
 // Wheel settings belong to this constraint. Always derive changes from
 // the factory values so repeated hits and repairs cannot compound them.
 const mounts=state.corners.map(c=>{
  const wheel=vehicle.constraint.GetWheel(c.i)
  const settings=J.castObject(wheel.GetSettings(),J.WheelSettingsWV)
  return {c,wheel,settings,length:settings.mSuspensionMaxLength,drag:settings.mAngularDamping,bend:0,lost:false}
 })
 function syncSuspension(){
  for(const m of mounts){
   const bend=m.c.bend||0
   if(m.bend===bend&&m.lost===!!m.c.lost)continue
   m.bend=bend;m.lost=!!m.c.lost
   // The last quarter of the damage folds the wheel into its arch until it stops turning.
   const t=min(1,max(0,(bend-.72)/.26))
   Object.assign(vehicle.wheelDamage[m.c.i],{jam:t*t*(3-2*t),lost:m.lost})
   m.settings.mRadius=m.lost?.22:vehicle.o.wheelRadius
   m.settings.mSuspensionMaxLength=m.length-(m.lost?0:.075*bend)
   m.settings.mAngularDamping=m.drag+3*bend*bend
   // The bars are nearly rigid and would hold the car level on three wheels.
   const bars=vehicle.constraint.GetAntiRollBars(),torn=mounts.some(n=>n.c.lost)
   for(let i=0;i<bars.size();i++)bars.at(i).mStiffness=torn||vehicle.refined?0:vehicle.o.antiRoll
  }
 }
 function clearParts(){
  if(leftDent||rightDent){leftDent=rightDent=0;sideDirty=true}
  frontCrush=rearCrush=0
  refit()
  for(const p of pieces.values())if(p.body)world.removeBody(p.body)
  pieces.clear();lamps.reset();rig.clear();state.scrapes.length=0
  for(const key in strain)strain[key]=0
  for(const c of state.corners){c.bend=c.hurt=0;c.lost=c.breaking=false}
  syncSuspension()
 }
 function damageParts(hit){
  if(hit.kind!=='body')return
  lamps.impact(hit,state.damage)
  // A narrow post or a wheel strike must not shrink the entire cabin.
  // For contacts spanning both doors use the reinforced pillar response.
  if(abs(hit.r)>abs(hit.f)&&hit.side*hit.r>0&&hit.length/2-abs(hit.along)>=.58&&hit.energy>.04){
   const left=hit.side<0,old=left?leftDent:rightDent
   const next=min(.24,old+.20*hit.energy)
   if(next!==old){
    if(left)leftDent=next
    else rightDent=next
    sideDirty=true
   }
  }
  for(const bit of [1,2,4,8]){
   const mounts=lamps.mounts(bit),side=bit===1||bit===4?-1:1
   const name=(bit<4?'headlight':'taillight')+(side<0?'L':'R')
   if(mounts===3)continue
   if(!pieces.has(name))pieces.set(name,{name,bit,side,body:null})
   const lamp=pieces.get(name)
   if(mounts===1&&lamp.mounts!==1){
    lamp.tilt=.10
    lamp.omega=min(5,hit.energy*8)
   }
   lamp.mounts=mounts
  }
  // Only a side contact overlapping the front door can load the stalk.
  if(abs(hit.r)>abs(hit.f)&&hit.side*hit.r>0&&abs(hit.along-.60)<=(hit.length||0)/2+.14){
   const side=Math.sign(hit.r),name=side<0?'mirrorL':'mirrorR'
   strain[name]+=hit.energy*abs(hit.r)
   if(strain[name]>=.14){
    if(!pieces.has(name))pieces.set(name,{name,side,mirror:true,body:null})
    pieces.get(name).broken=strain[name]>=.34
   }
  }
  const {f,r,energy:e}=hit,end=abs(f)>=abs(r)
  const side=hit.side??(end?r:.89*Math.sign(r)),along=hit.along??(end?2.13*Math.sign(f):f*1.6)
  // The bumper skin yields even below the suspension damage threshold.
  // Accumulate that travel before refit subtracts the initial clearance.
  if(end&&along*f>0&&abs(along)>1.8&&hit.width/2-abs(side)>=.65){
   if(along>0)frontCrush=min(.30,frontCrush+.30*e)
   else rearCrush=min(.32,rearCrush+.30*e)
  }
  if(e<.18)return
  for(const c of state.corners){
   const gap=max(0,abs(side-c.r)-(hit.width||0)/2)
   const distance=max(0,abs(along-c.f)-(hit.length||0)/2)
   const load=e*max(0,1-gap/.55)*max(0,1-max(0,distance-.38)/1.12)
   // Above about 70 km/h the crash energy scale is full, so speed itself deepens the damage.
   const blow=max(0,load-.27)*1.45*(1+max(0,hit.speed-19)/10)
   c.bend=min(1,(c.bend||0)+blow)
   // Bend stops at a seized wheel. A harder or repeated blow tears it off; a wide wall shares the load.
   c.hurt=(c.hurt||0)+blow*(1-.35*min(1,(hit.width||0)/1.7))
   if(c.hurt>1.15)c.breaking=true
  }
  function stress(name,amount){
   if(pieces.has(name))return
   strain[name]+=amount
   if(strain[name]>=1){
    const p=rig.release(name)
    pieces.set(name,p?Object.assign(p,{side}):{name,side,body:null})
   }else if(strain[name]>=.5)rig.loosen(name,side)
  }
  // Doors: only a contact overlapping the door skin loads its latch and hinges.
  if(!end&&side*r>0)for(const [name,mid,reach] of [['frontDoor',.30,.45],['rearDoor',-.72,.38]]){
   const gap=max(0,abs(along-mid)-(hit.length||0)/2-reach)
   if(gap<.12)stress(name+(side>0?'R':'L'),e*2.2)
  }
  if(abs(along)>1.65){
   stress(along>0?'frontBumper':'rearBumper',e*(end?1.22:.84))
   if(along>0&&end)stress('hood',e*(1.045-.24*abs(side)))
  }
 }
 function releaseParts(){
  for(const c of state.corners)if(c.breaking&&!c.lost&&!state.overturned)rig.shed(c)
  if(!pieces.size)return
  const {x,y,z,a,vx,vz}=state,u=cos(a),w=sin(a)
  for(const p of pieces.values()){
   if(p.body||state.overturned)continue
   if(p.name?.includes('Door')){Object.assign(p,rig.fling(p.name,p.side)||{});continue}
   if(p.mirror){
    if(!p.broken)continue
    // From its foot on the door: the housing starts where it was bolted, just clear of the shell.
    const s=p.side,dx=x+.585*u,dz=z+.585*w,dy=y+1.0+.585*state.pitch
    if(world.castRay({x:dx-w*s*.89,y:dy,z:dz+u*s*.89},
     {x:-w*s,y:0,z:u*s},.46,{ignoreBody:vehicle.body}))continue
    const b=p.body=world.createDynamicBox({x:dx-w*s*1.03,y:dy,z:dz+u*s*1.03,
     hx:.13,hy:.10,hz:.085,mass:1.1,rotation:turn(-a-PI/2),activate:true})
    velocity(b,vx-w*s*1.2,.3,vz+u*s*1.2)
    vec.Set(4*s,3,5*s);b.SetAngularVelocity(vec)
    continue
   }
   if(p.bit){
    if(p.mounts)continue
    // Release outboard of the chassis, clear of the bumper and impact post.
    const rear=p.bit>=4,d=rear?-1.91:1.91,s=p.side
    const dx=x+d*u,dz=z+d*w,dy=y+(rear?.95:.71)+d*state.pitch
    if(world.castRay({x:dx-w*s*.89,y:dy,z:dz+u*s*.89},
     {x:-w*s,y:0,z:u*s},.65,{ignoreBody:vehicle.body}))continue
    const b=p.body=world.createDynamicBox({x:dx-w*s*1.22,y:dy,z:dz+u*s*1.22,
     hx:rear?.10:.19,hy:rear?.22:.098,hz:rear?.19:.24,mass:2.4,rotation:turn(-a-PI/2),activate:true})
    velocity(b,vx-w*s*1.5,.35,vz+u*s*1.5)
    vec.Set(3*s,2*s,4);b.SetAngularVelocity(vec)
    continue
   }
   const hood=p.name==='hood',sign=p.name==='rearBumper'?-1:1
   const d=hood?1.46:sign*2.46,h=hood?1.65:.52
   if(!hood&&[-.78,-.4,0,.4,.78,p.side].some(s=>world.castRay(
    {x:x+2*u*sign-w*s,y:y+h,z:z+2*w*sign+u*s},{x:u*sign,y:0,z:w*sign},.81,{ignoreBody:vehicle.body})))continue
   const b=p.body=world.createDynamicBox({x:x+d*u,y:y+h+d*state.pitch,z:z+d*w,
    hx:hood?.69:.81,hy:hood?.085:.19,hz:hood?.46:.24,mass:hood?14:7,
    rotation:turn(-a-PI/2),activate:true})
   p.half=hood?[.69,.085,.46]:[.81,.19,.24]
   const kick=hood?-2.8:sign*.75
   const sideways=hood?(p.side>0?-2.8:2.8):0
   velocity(b,vx+kick*u-w*sideways,hood?3.3:.1,vz+kick*w+u*sideways)
   vec.Set(-w*(hood?4:1.6),p.side*2,u*(hood?4:1.6));b.SetAngularVelocity(vec)
  }
 }
 function reset(x,z,a,speed=0){
  clearParts()
  hits.length=0;leftDelay=rightDelay=0;fall.time=9;fall.normal=fall.calm=0;steerLoss=0;lastX=Infinity
  layer(x,z,a,true);sync(x,z)
  const y=surface(x,z)+.16
  for(const {wheel,c} of mounts){
   wheel.SetAngularVelocity(speed/vehicle.o.wheelRadius)
   wheel.SetRotationAngle(0)
   wheel.SetSteerAngle(0)
   vehicle._spin[c.i]=0
  }
  vehicle.reset({x,z,y:y+.79},PI/2-a)
  // A rolling start on a descent must follow the road instead of launching
  // horizontally. Ignore discontinuities such as the edge of a drop.
  const dx=1.43*cos(a),dz=1.43*sin(a)
  const grade=speed?(surface(x+dx,z+dz)-surface(x-dx,z-dz))/2.86:0
  velocity(vehicle.body,speed*cos(a),abs(grade)<.2?speed*grade:0,speed*sin(a))
  Object.assign(state,{x,y,z,a,velocity:speed,speed,damage:0,attitude:null,flightHeading:a,overturned:false,warned:false,roof:false,airborne:false,blocked:false,pitch:0,roll:0})
  for(const c of state.corners)Object.assign(c,{y,grounded:null,travel:null,spin:0,steer:0,skid:false})
  state.reversing=false
  capture();capture();blend(1)
 }
 // Called after every fixed step while a recorder is attached; null in normal play.
 let stepHook=null
 function after(h){
  state.clock=(state.clock||0)+h;const {position:p,quaternion:q,yaw}=vehicle.pose
  const up=1-2*(q.x*q.x+q.z*q.z),a=PI/2-yaw,u=cos(a),w=sin(a)
  const v=vehicle.body.GetLinearVelocity(),dx=vx-v.GetX(),dz=vz-v.GetZ(),loss=hypot(dx,dz)
  transfer(h,p.x,p.z)
  fall.calm-=h
  if(up>-.5&&crashLanding()){}
  else if(fall.calm>0&&vy<-4&&up>-.5){} // the same blow, still being absorbed
  else if(up<-.5&&!state.roof&&(v.GetY()-vy>.25||loss>1||p.y-heightAt(p.x,p.z)<.65)){impact(max(6,-vy,loss),0,0,'roof');state.roof=true}
  else if(vy<-4&&v.GetY()-vy>2.5)impact(-vy,0,0,'landing')
  else if(loss>(targets.size?1.3:2.6))impact(loss,(dx*u+dz*w)/loss,(dz*u-dx*w)/loss)
  // Damped torsion about the last mount, driven by the chassis
  // velocity change in the transverse plane on each physics substep.
  if(pieces.size)for(const lamp of pieces.values()){
   if(!lamp.bit||lamp.mounts!==1)continue
   lamp.omega+=lamp.side*(dz*u-dx*w)*.45+(v.GetY()-vy)*.6
   lamp.omega+=h*(85*(.26-lamp.tilt)-3.4*lamp.omega)
   const tilt=lamp.tilt+h*lamp.omega
   lamp.tilt=max(.10,min(.48,tilt))
   if(lamp.tilt!==tilt)lamp.omega*=-.25
  }
  refit()
  state.scrapes.length=0
  rig.after(h,substeps,state.scrapes,pieces.values(),name=>pieces.set(name,rig.release(name)))
  if(!inside(p.x,p.z,a)){
   vehicle.reset({x:state.x,z:state.z,y:state.y+.72},PI/2-state.a)
   state.speed=state.velocity=0;state.blocked=true;capture();stepHook?.(h);return
  }
  const pitch=2*(q.y*q.z-q.x*q.w),roll=-2*(q.x*q.y+q.w*q.z)
  const airborne=vehicle.airborne
  if(up>.5)state.flightHeading=a
  const attitude=up<.85||airborne&&abs(v.GetY())>2?q:null
  state.offsetX=attitude?-1.44*(q.x*q.y-q.w*q.z):0
  state.offsetZ=attitude?-1.44*(q.y*q.z+q.w*q.x):0
  state.aLong=(v.GetX()*u+v.GetZ()*w-(vx*u+vz*w))/h
  state.yawRate=-vehicle.body.GetAngularVelocity().GetY() // rad/s, + = to the right
  Object.assign(state,{x:p.x,z:p.z,y:p.y-.72*up,a,speed:vehicle.speed,velocity:v.GetX()*u+v.GetZ()*w,
   vx:v.GetX(),vy:v.GetY(),vz:v.GetZ(),pitch,roll,airborne,attitude,overturned:up<.3,blocked:false,braking:vehicle.braking,reversing:vehicle.reversing,burnout:vehicle.burnout,
   absActive:vehicle.absActive.some(Boolean),pedal:vehicle.pedal,throttle:vehicle.refined?vehicle.refined.pedals.state.gas:max(0,input.throttle||0),espActive:vehicle.espActive,trcActive:vehicle.trcActive,assisting:vehicle.assistAccel!==0})
  for(const c of state.corners){
   c.y=state.y+c.f*pitch+c.r*roll+.72+.09-vehicle._susp[c.i]-.307+(vehicle.refined?vehicle.bump[c.i]:0)
   c.steer=c.i<2?vehicle.wheelSteer[c.i]:0;c.spin=-vehicle._spin[c.i]
   c.grounded=vehicle.wheelContacts[c.i].grounded;c.travel=vehicle._susp[c.i]-vehicle.bump[c.i]
   c.abs=vehicle.absActive[c.i];c.slip=vehicle.slipRatio[c.i];c.side=vehicle.sideSlip[c.i]
   c.lock=vehicle.lockAmount[c.i];c.brakeTemp=vehicle.brakeTemp[c.i]
   c.jam=vehicle.wheelDamage[c.i].jam;c.bump=vehicle.bump[c.i];c.load=vehicle.refined?vehicle.tyres[c.i].load:0;c.grip=vehicle.refined?vehicle.tyres[c.i].use||0:0
   c.lost=!!c.lost
   // Read-only cues for smoke and sound: ground type and tread speed over it, m/s.
   c.surface=vehicle.wheelContacts[c.i].surface
   c.rub=c.grounded&&!c.lost?abs(vehicle._omega[c.i]*vehicle.o.wheelRadius-state.velocity):0
   // Friction at the contact patch: sliding speed both ways (m/s) and the power it burns (W).
   c.along=c.lost?0:vehicle.rubLong[c.i]
   c.heat=c.grounded&&!c.lost&&c.load?vehicle.tyres[c.i].heat||0:0
   // Rubber is left only by a tyre that really slides: lock-up, ABS peaks or wheelspin.
   c.skid=c.grounded&&!c.lost&&c.surface!=='ice'&&c.surface!=='packedSnow'&&c.surface!=='wetAsphalt'&&state.speed>1.9&&(c.lock>.22||c.slip<-.3)
  }
  capture()
  stepHook?.(h)
 }
 let steerLoss=0
 const input={mode:'arcade',ready:true}
 // Pace and depth of the ABS cycle for the pump sound, the camera and the wheels.
 let counted=0,window=0
 function readAbs(dt){
  let loose=0,n=0,releases=0
  for(const w of vehicle.brakes.wheels)releases+=w.pulses
  state.abs.releases=releases // one count each time a valve drops the pressure
  for(const c of state.corners)if(c.abs){loose+=1-vehicle.grip[c.i];n++}
  if(!n){window=0;counted=releases;return}
  state.abs.loose=loose/n
  // Releases per second of one working channel, as they really happen.
  window+=dt
  if(window>.3){state.abs.rate=max(6,min(15,(releases-counted)/n/window));window=0;counted=releases}
 }
 let substeps=1
 // At high speed a post can penetrate past the corner in one tick and
 // resolve as a side hit. Subdivide only within reach of a narrow obstacle.
 function postSteps(h){
  const travel=h*hypot(vx,vz)
  if(travel<=.18)return 1
  for(const s of shapes.keys()){
   if(!s.r||s.pier)continue
   const dx=(s.a[0]+s.b[0])*.5-state.x,dz=(s.a[1]+s.b[1])*.5-state.z
   // Taxi half-diagonal plus the post half-diagonal and one tick of motion.
   if(dx*dx+dz*dz<=(2.32+1.42*s.r+travel)**2)return min(5,Math.ceil(travel/.18))
  }
  return 1
 }
 function advance(dt,k){
  sync(state.x,state.z)
  const brake=!!(k.ArrowDown||k.KeyS),boost=k.ShiftLeft||k.ShiftRight
  input.brake=brake?abs(k.thumbY??1):0;input.handbrake=!!k.Space
  input.ready=state.engineOn
  input.throttle=(brake?0:boost?1:(k.KeyW||k.ArrowUp) ? .89*(k.thumbY??1):0)*(1-.5*state.damage)
  input.kick=!!boost;input.cruise=k.cruise??null
  input.steer=k.thumbX??(Number(!!(k.ArrowRight||k.KeyD))-Number(!!(k.ArrowLeft||k.KeyA)))
  syncSuspension()
  const [fl,rl,fr,rr]=state.corners
  const pull=(fr.bend-fl.bend)*.19+(rr.bend-rl.bend)*.08
  input.steer=max(-1,min(1,input.steer*(1-.23*max(fl.bend,fr.bend))*(1-steerLoss)+pull))
  const alpha=world.step(dt,h=>{
   trafficHits.clear()
   patch=null;leftDelay-=h;rightDelay-=h
   const v=vehicle.body.GetLinearVelocity()
   vx=v.GetX();vy=v.GetY();vz=v.GetZ()
   if(vehicle.airborne){fall.x=vx;fall.y=vy;fall.z=vz;fall.time=0}else fall.time+=h
   fall.normal=0;fall.left=Infinity;fall.right=-Infinity
   if(hypot(vx,vz)>8.5)railCheck(h,state.x,state.z,cos(state.a),sin(state.a),vx,vy,vz)
   env.substeps=substeps;vehicle.update(h,input,env);rig.before(h)
  },after,h=>substeps=postSteps(h))
  blend(alpha)
  readAbs(dt)
  releaseParts()
  layer(state.x,state.z,state.a,false,state.y-.16-H(state.x,state.z))
  return state
 }
 // Read the live Jolt shapes only while the diagnostic overlay is enabled.
 function inspect(emit,wheel){
  const scale=new J.Vec3(1,1,1)
  try{
   function show(b,label,kind,dynamic=false){
    const id=b.GetID().GetIndexAndSequenceNumber()
    const hit=b!==vehicle.body&&system.WereBodiesInContact(b.GetID(),vehicle.bodyId)
    emit(id,label,kind,hit,dynamic,()=>{
     const tris=new J.ShapeGetTriangles(b.GetShape(),b.GetWorldSpaceBounds(),b.GetCenterOfMassPosition(),b.GetRotation(),scale)
     try{
      const start=tris.GetVerticesData()/4
      return J.HEAPF32.slice(start,start+tris.GetVerticesSize()/4)
     }finally{J.destroy(tris)}
    })
   }
   show(vehicle.body,"Taxi","vehicle",true)
   for(const [s,b] of shapes)show(b,s.pier?'Pilon':s.signal?'Semafor':s.r?'Stâlp / copac':s.rail!==undefined?'Parapet':'Perete','wall')
   for(const [s,list] of roads)for(const b of list)show(b,s.label||(s.key?'Pod Mihai Viteazul':'Pod / rampă'),'deck')
   for(const [key,b] of ring.bodies){
    const x=(Math.floor(key/65536)-32768)*64,z=(key%65536-32768)*64
    if(abs(state.x-x-32)<56&&abs(state.z-z-32)<56)show(b,'Teren','ground')
   }
   for(const [c,b] of moving)show(b,c.bus?'Troleibuz':'Mașină','vehicle',true)
   for(const p of rig.links.values())show(p.body,'Piesă în balama','vehicle',true)
   for(const p of rig.wheels.values())show(p.body,'Roată desprinsă','vehicle',true)
   for(let i=0;i<4;i++){
    const w=vehicle.constraint.GetWheel(i)
    if(!w.HasContact())continue
    const p=w.GetContactPosition()
    wheel(w.GetContactBodyID().GetIndexAndSequenceNumber(),p.GetX(),p.GetY(),p.GetZ())
   }
  }finally{J.destroy(scale)}
 }
 /** Everything the solver knows about this step, written into `o` (see telemetry.mjs). Reads only:
  *  forces are the impulses Jolt really applied, divided by the time they acted. */
 function probe(o,h){
  const b=vehicle.body,scale=substeps/h
  let t=b.GetCenterOfMassPosition();o.cx=t.GetX();o.cy=t.GetY();o.cz=t.GetZ()
  // Angular velocity in the road frame of the car: roll about its nose, pitch about its left side.
  t=b.GetAngularVelocity();const wx=t.GetX(),wy=t.GetY(),wz=t.GetZ(),u=cos(state.a),w=sin(state.a)
  o.rollRate=wx*u+wz*w;o.pitchRate=wx*w-wz*u;o.yawRate=-wy
  o.throttle=input.throttle;o.brake=input.brake;o.steer=input.steer;o.handbrake=input.handbrake?1:0
  o.drive=vehicle._drive;o.wheel=vehicle._steer;o.angle=vehicle._steerAngle
  o.traction=vehicle._traction;o.esp=vehicle.espTorque;o.assist=vehicle.assistAccel;o.hold=vehicle._holdBrake?1:0
  const set=vehicle.custom||profiles[input.mode]||profiles.arcade
  const share=vehicle.hsd.state.wheelTorque*(vehicle._drive?vehicle._traction:1)/2
  for(let i=0;i<4;i++){
   const {wheel}=vehicle.wheels[i],c=o.wheels[i],touch=wheel.HasContact()
   c.omega=wheel.GetAngularVelocity();c.length=wheel.GetSuspensionLength();if(vehicle.refined)c.droop=vehicle.wheels[i].settings.mSuspensionMaxLength;c.contact=touch?1:0
   c.fz=touch?wheel.GetSuspensionLambda()*scale:0
   c.fx=touch?wheel.GetLongitudinalLambda()*scale:0
   c.fy=touch?wheel.GetLateralLambda()*scale:0
   // What the tyre could give at its present slip, on each axis: Jolt limits them one by one.
   c.mux=touch?wheel.mCombinedLongitudinalFriction:0;c.muy=touch?wheel.mCombinedLateralFriction:0
   c.drive=i<2?share:0;c.brake=vehicle.brakes.wheels[i].torque+(input.handbrake&&i>1?BRAKES.handbrake:0)
   c.pressure=vehicle.brakes.wheels[i].pressure;c.side=vehicle.sideSlip[i];c.slip=vehicle.slipRatio[i]
   c.surface=vehicle.wheelContacts[i].surface;c.abs=vehicle.absActive[i]?1:0
   // The best this tyre can do on this ground, from the same tables as the solver (its curves peak at 1.2).
   const ground=vehicle.o.surfaces[c.surface]||vehicle.o.surfaces.asphalt,wet=env.wetness*ground.wet
   if(vehicle.refined){c.peakx=c.peaky=vehicle.tyres[i].grip;continue}
   c.peakx=sqrt(1.2*set.grip*ground.long*(1-vehicle.o.wetLong*wet));c.peaky=sqrt(1.2*set.grip*ground.lat*(1-vehicle.o.wetLat*wet))
  }
  return o
 }
 const FACTORY={antiRoll:vehicle.o.antiRoll,frequency:vehicle.o.suspFrequency,damping:vehicle.o.suspDamping,...vehicle.brakes.map}
 /** Test track only: try other suspension, pedal and handling numbers on the same car.
  *  Missing fields go back to the factory value; tune(null) restores all of them. Follow it with
  *  reset(): the springs are not meant to change under a moving car. */
 let extra=null
 const wearProfile=()=>{vehicle.custom=extra?{...profiles[input.mode],...extra}:null}
 function tune(setup){
  if(vehicle.refined){vehicle.setRefined(false);for(const c of state.corners){c.f=c.i<2?1.43:-1.43;c.r=c.i%2?-.77:.77}
  for(const m of mounts){m.length=vehicle.o.suspRest*vehicle.o.suspMaxFrac;m.drag=.2;m.bend=-1}}
  const s={...FACTORY,...setup},g=9.81
  const sag=f=>g/(2*PI*f)**2
  vehicle.o.antiRoll=s.antiRoll;vehicle.o.suspFrequency=s.frequency;vehicle.o.suspDamping=s.damping
  for(const {settings} of vehicle.wheels){
   settings.mSuspensionSpring.mFrequency=s.frequency;settings.mSuspensionSpring.mDamping=s.damping
   // A softer spring would let the body sink: preload keeps the ride height of the factory car.
   settings.mSuspensionPreloadLength=max(0,sag(s.frequency)-sag(FACTORY.frequency))
  }
  const bars=vehicle.constraint.GetAntiRollBars()
  for(let i=0;i<bars.size();i++)bars.at(i).mStiffness=s.antiRoll
  for(const k of ['foot','squeeze','rise'])vehicle.brakes.map[k]=s[k]
  extra=setup?.profile||null;wearProfile()
  if(setup?.refined){
   vehicle.setRefined(setup.refined);vehicle.brakes.map.foot=1
   for(const c of state.corners){const w=vehicle.wheelDefs[c.i];c.f=w.z;c.r=-w.x}
   for(const m of mounts){m.length=m.settings.mSuspensionMaxLength;m.drag=0;m.bend=-1}
  }
  syncSuspension()
  return s
 }
 const memory=()=>({bodies:system.GetNumBodies(),used:J.JoltInterface.prototype.sGetTotalMemory()-J.JoltInterface.prototype.sGetFreeMemory()})
 return {memory,pieces,links:rig.links,wheels:rig.wheels,lamps,clearParts,inspect,state,advance,reset,traffic,hits,jolt:true,setMode(mode){input.mode=mode;wearProfile()},
  setEngine(on){state.engineOn=!!on},
  /** Share of steering lost with the power steering fluid, 0..1. */
  setSteerLoss(value){steerLoss=max(0,min(.4,value||0))},
  setAbs(on){vehicle.brakes.enabled=!!on},
  /** Diagnostics: a function called after each fixed step, or null. */
  onStep(fn){stepHook=fn},probe,tune,
  /** Diagnostics: switch one aid off to see the car without it. name = abs, vsc, trc, assist. */
  setAid(name,on){if(name==='abs')vehicle.brakes.enabled=!!on;else if(name in vehicle.off)vehicle.off[name]=!on},
  get aids(){return {abs:vehicle.brakes.enabled,vsc:!vehicle.off.vsc,trc:!vehicle.off.trc,assist:!vehicle.off.assist}},
  /** Chassis C is on. */
  get refined(){return !!vehicle.refined},/** 'C' or 'D', or '' for the old chassis. */
  get chassis(){return vehicle.refined?vehicle.refined.p.id||'C':''},
  /** Stability and traction control of C and D: 'on', 'soft' (later and weaker) or 'off'. ABS stays. */
  setAssist(level){const l=['on','soft','off'].includes(level)?level:'on';vehicle.assistLevel=l;vehicle.off.vsc=vehicle.off.trc=l==='off'},
  get assistLevel(){return vehicle.assistLevel},
  /** What VSC and TRC are doing now (see refined.mjs); null on the old chassis. */
  get stability(){return vehicle.refined?.stability.state||null},
  get creeping(){return !!vehicle.creeping},
  get mode(){return input.mode},get profile(){return vehicle.custom},
  /** Live brake channel of each corner for the debug overlay and the tests. */
  brakeInfo:()=>state.corners.map(c=>({slip:c.slip,omega:vehicle._omega[c.i],speed:state.velocity,torque:vehicle.brakes.wheels[c.i].torque,abs:c.abs,why:vehicle.brakes.wheels[c.i].why,grip:vehicle.grip[c.i]})),
  setDrive(name){input.drive=name;vehicle.hsd.setDrive(name)},
  /** Fill the tank and the battery without touching the car; share 0..1 of the tank. */
  refuel(share=1){const d=vehicle.hsd.state;d.fuel=max(0,min(1,share));if(share)d.soc=max(d.soc,.7)},
  setGear(mode){vehicle.hsd.setMode(mode)},setWetness(value){env.wetness=state.wetness=max(0,min(1,value))}}
}
