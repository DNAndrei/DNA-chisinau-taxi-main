// Damaged parts that stay on the car: panels on live Jolt hinges and wheels that seize or
// break away. Panels keep swinging, wear out under load, then become free bodies.
import {LAYER_MOVING,LAYER_DEBRIS} from './jolt-world.js'
const {abs,min,max,sqrt,hypot,sin,sign}=Math
// Model frame of the taxi mesh, metres: +x right, +y up, -z forward, ground at y = 0.
// limit = N at the hinge that tears it off at once; scrape = metres of dragging it survives.
const side=(s,part)=>({...part,center:[s*part.center[0],part.center[1],part.center[2]],pin:[s*part.pin[0],part.pin[1],part.pin[2]],axis:[0,s,0]})
const front={center:[.75,.84,-.30],half:[.07,.55,.56],pin:[.85,.8,-.87],open:1.1,mass:20,limit:9000,friction:2}
const rear={center:[.75,.85,.72],half:[.07,.55,.48],pin:[.85,.8,.21],open:1.05,mass:16,limit:8000,friction:2}
export const HINGED={
 hood:{center:[0,.895,-1.685],half:[.68,.05,.40],pin:[0,1.01,-1.27],axis:[1,0,0],rest:.2,open:1.05,mass:14,limit:5200,friction:1.5,lift:.15},
 frontBumper:{center:[0,.50,-1.90],half:[.82,.30,.20],drop:true,pin:[.80,.60,-1.80],open:.55,mass:7,limit:5200,friction:1,scrape:260},
 rearBumper:{center:[0,.52,1.90],half:[.82,.30,.20],drop:true,pin:[.80,.65,1.80],open:.55,mass:7,limit:5200,friction:1,scrape:260},
 frontDoorR:side(1,front),frontDoorL:side(-1,front),rearDoorR:side(1,rear),rearDoorL:side(-1,rear)
}
const partKind=name=>name?.endsWith('Bumper')?'plastic':'metal'
export function damageRig({world,vehicle,state,groundAt,hard}){
 const {Jolt:J,bodyInterface:bi,physicsSystem:system}=world
 const pending=new Map(),links=new Map(),wheels=new Map(),debris=new Set()
 const vec=new J.Vec3(0,0,0),point=new J.RVec3(0,0,0)
 const pose={x:0,y:0,z:0,qx:0,qy:0,qz:0,qw:1}
 function readPose(){
  const p=vehicle.body.GetPosition(),q=vehicle.body.GetRotation()
  pose.x=p.GetX();pose.y=p.GetY();pose.z=p.GetZ()
  pose.qx=q.GetX();pose.qy=q.GetY();pose.qz=q.GetZ();pose.qw=q.GetW()
 }
 function rotate(q,x,y,z){
  const tx=2*(q.qy*z-q.qz*y),ty=2*(q.qz*x-q.qx*z),tz=2*(q.qx*y-q.qy*x)
  return [x+q.qw*tx+q.qy*tz-q.qz*ty,y+q.qw*ty+q.qz*tx-q.qx*tz,z+q.qw*tz+q.qx*ty-q.qy*tx]
 }
 // The Jolt rig looks along +Z with +X to the left and its origin .72 m above the model's ground.
 const direction=(x,y,z)=>rotate(pose,-x,y,-z)
 function place(x,y,z){const d=direction(x,y-.72,z);return [pose.x+d[0],pose.y+d[1],pose.z+d[2]]}
 // Model orientation = rig orientation times a half turn about Y.
 const modelTurn=()=>({x:-pose.qz,y:pose.qw,z:pose.qx,w:-pose.qy})
 const carry=(b,X,Y,Z)=>{ // give a new body the chassis velocity at that point
  const v=vehicle.body.GetLinearVelocity(),vx=v.GetX(),vy=v.GetY(),vz=v.GetZ()
  const w=vehicle.body.GetAngularVelocity(),wx=w.GetX(),wy=w.GetY(),wz=w.GetZ()
  const c=vehicle.body.GetCenterOfMassPosition(),x=X-c.GetX(),y=Y-c.GetY(),z=Z-c.GetZ()
  vec.Set(vx+wy*z-wz*y,vy+wz*x-wx*z,vz+wx*y-wy*x);b.SetLinearVelocity(vec)
  vec.Set(wx,wy,wz);b.SetAngularVelocity(vec)
 }
 // The latch gives way in the crash, but the panel only swings once the metal has parted. Every
 // new blow restarts the wait, so the hinge never joins the solver in the middle of an impact.
 function loosen(name,side){if(!links.has(name))pending.set(name,{side,wait:.2})}
 function hang(name,struck){
  if(links.has(name))return null
  const s=HINGED[name];readPose()
  const free=struck<0?-1:1,pin=s.drop?[-free*s.pin[0],s.pin[1],s.pin[2]]:s.pin
  // A bumper pivots about its surviving bracket: the struck end drops and trails back.
  const a=s.drop?[0,-.3*free,-free]:s.axis,n=hypot(...a)
  const [X,Y,Z]=place(...s.center),[hx,hy,hz]=s.half
  const body=world.createDynamicBox({x:X,y:Y,z:Z,hx,hy,hz,mass:s.mass,friction:.35,rotation:modelTurn(),activate:true,layer:LAYER_DEBRIS})
  carry(body,X,Y,Z)
  const settings=new J.HingeConstraintSettings(),axis=direction(a[0]/n,a[1]/n,a[2]/n)
  const across=abs(a[1])>.9*n?direction(1,0,0):direction(0,a[2]/n,-a[1]/n)
  const normal=abs(a[0])>.9*n?direction(0,1,0):across
  settings.mSpace=J.EConstraintSpace_WorldSpace
  point.Set(...place(...pin));settings.mPoint1=point;settings.mPoint2=point
  vec.Set(...axis);settings.mHingeAxis1=vec;settings.mHingeAxis2=vec
  vec.Set(...normal);settings.mNormalAxis1=vec;settings.mNormalAxis2=vec
  settings.mLimitsMin=s.rest||0;settings.mLimitsMax=s.open;settings.mMaxFrictionTorque=s.friction
  if(s.rest){ // a crumpled bonnet no longer shuts: it springs ajar and trembles there
   const spring=settings.mLimitsSpringSettings;spring.mFrequency=6;spring.mDamping=.35
  }
  const joint=J.castObject(settings.Create(vehicle.body,body),J.HingeConstraint)
  system.AddConstraint(joint) // the system holds the only reference
  J.destroy(settings)
  const p={name,side:free,spec:s,center:s.center,half:s.half,body,joint,wear:0,angle:0,load:0,axis:[a[0]/n,a[1]/n,a[2]/n]}
  links.set(name,p)
  return p
 }
 /** Break the hinge. The body lives on as loose debris; the caller owns it from here. */
 function release(name){
  const p=links.get(name)
  pending.delete(name)
  if(!p)return null
  links.delete(name);system.RemoveConstraint(p.joint);p.joint=null
  debris.add(p.body)
  return p
 }
 /** A door torn off by the blow itself: a free body, thrown clear on its own side. Null while the
  * other car still presses against it. It keeps half of the car's speed: at full speed a sliding
  * door would catch up with the braking tyres and end up inside the cabin. */
 function fling(name,side){
  readPose()
  const s=HINGED[name],o=place(side*.95,.7,s.center[2]),out=direction(side,0,0)
  if(world.castRay({x:o[0],y:o[1],z:o[2]},{x:out[0],y:out[1],z:out[2]},.9,{ignoreBody:vehicle.body}))return null
  hang(name,side);const p=release(name),v=p.body.GetLinearVelocity()
  vec.Set(.5*v.GetX()+2*out[0],.5*v.GetY()+1,.5*v.GetZ()+2*out[2]);p.body.SetLinearVelocity(vec);p.body.SetFriction(1)
  return p
 }
 const hub=(c,out)=>place(c.r+sign(c.r)*out,.307,-c.f)
 /** Turn a wheel into a free rolling body. Returns false while something blocks its way out. */
 function shed(c){
  if(c.lost||wheels.has(c.i))return true
  readPose()
  const s=sign(c.r),o=hub(c,.12),out=direction(s,0,0)
  if(world.castRay({x:o[0],y:o[1],z:o[2]},{x:out[0],y:out[1],z:out[2]},.42,{ignoreBody:vehicle.body}))return false
  const [X,Y,Z]=hub(c,.24),q=modelTurn(),h=Math.SQRT1_2
  // Cylinder axis is local Y; turn it onto the model's x axis.
  const rotation={x:h*(q.x-q.y),y:h*(q.y+q.x),z:h*(q.z-q.w),w:h*(q.w+q.z)}
  const body=world.createDynamicCylinder({x:X,y:max(Y,groundAt(X,Z)+.33),z:Z,halfHeight:.10,radius:.307,mass:19,friction:.75,rotation,activate:true,layer:LAYER_DEBRIS})
  carry(body,X,Y,Z)
  const v=body.GetLinearVelocity(),vx=v.GetX()+1.6*out[0],vy=v.GetY()+1.1,vz=v.GetZ()+1.6*out[2]
  vec.Set(vx,vy,vz);body.SetLinearVelocity(vec)
  const roll=state.velocity/.307*.6,axle=direction(1,0,0)
  vec.Set(-axle[0]*roll,.8*s,-axle[2]*roll);body.SetAngularVelocity(vec)
  wheels.set(c.i,{body,side:s});debris.add(body);c.lost=true
  return true
 }
 function before(h){
  for(const [name,p] of pending)if((p.wait-=h)<=0){pending.delete(name);hang(name,p.side)}
  for(const p of links.values()){
   if(!p.spec.lift||state.velocity<9)continue
   // Air under a raised bonnet: it flutters from about 60 km/h and stands up near 90.
   const v=state.velocity,torque=p.spec.lift*v*v*(1+.35*sin((state.clock||0)*23))
   readPose();const a=direction(...p.axis)
   vec.Set(a[0]*torque*h,a[1]*torque*h,a[2]*torque*h);p.body.AddAngularImpulse(vec)
  }
 }
 // Lowest point of a box against the road, with its sliding speed.
 // part: what touches the road, because plastic, sheet metal and a bare hub spark differently.
 function scrape(body,half,list,part){
  if(!body.IsActive()||list.length>5)return 0
  const r=body.GetRotation(),q={qx:r.GetX(),qy:r.GetY(),qz:r.GetZ(),qw:r.GetW()},p=body.GetPosition()
  let x=p.GetX(),y=p.GetY(),z=p.GetZ()
  const cx=x,cy=y,cz=z
  for(let i=0;i<3;i++){
   const d=rotate(q,i===0?half[0]:0,i===1?half[1]:0,i===2?half[2]:0),s=d[1]>0?-1:1
   if(abs(d[1])<.02)continue // flat on this axis: keep the middle of the edge
   x+=s*d[0];y+=s*d[1];z+=s*d[2]
  }
  if(y-groundAt(x,z)>.045)return 0
  const v=body.GetLinearVelocity(),lx=v.GetX(),lz=v.GetZ(),w=body.GetAngularVelocity()
  const vx=lx+w.GetY()*(z-cz)-w.GetZ()*(y-cy),vz=lz+w.GetX()*(y-cy)-w.GetY()*(x-cx),speed=hypot(vx,vz)
  if(speed>2.2&&hard(x,z))list.push({part,x,y:groundAt(x,z),z,vx,vz,power:min(1,.25+speed/16)})
  return speed
 }
 /** After each fixed step: loads, wear and scraping. onBreak(name) fires when a hinge gives way. */
 function after(h,steps,list,loose,onBreak){
  readPose()
  for(const p of [...links.values()]){
   const l=p.joint.GetTotalLambdaPosition()
   p.load=sqrt(l.GetX()**2+l.GetY()**2+l.GetZ()**2)*steps/h
   p.angle=p.joint.GetCurrentAngle()
   const slide=scrape(p.body,p.half,list,partKind(p.name))
   p.wear+=max(0,p.load/p.spec.limit-.3)*h*3+(p.spec.scrape?slide*h/p.spec.scrape:0)
    +(p.spec.lift?max(0,state.velocity-24)*h/40:0) // the wind tears a raised bonnet off in the end
   if(p.load>p.spec.limit||p.wear>=1)onBreak(p.name)
  }
  for(const p of loose)if(p.body&&p.half)scrape(p.body,p.half,list,partKind(p.name))
  for(const c of state.corners){
   if(!c.lost||!c.grounded||state.speed<2)continue
   const [x,,z]=place(c.r,0,-c.f)
   if(hard(x,z))list.push({part:'hub',x,y:groundAt(x,z),z,vx:state.vx,vz:state.vz,power:min(1,.3+state.speed/14)})
  }
  // Fresh debris ignores the car until it is clear, so it can never be born inside a solid body.
  if(!debris.size)return
  const right=direction(1,0,0),ahead=direction(0,0,-1)
  for(const b of debris){
   const p=b.GetPosition(),x=p.GetX()-pose.x,y=p.GetY()-pose.y,z=p.GetZ()-pose.z
   if(abs(x*right[0]+y*right[1]+z*right[2])<1.75&&abs(x*ahead[0]+y*ahead[1]+z*ahead[2])<3.05)continue
   bi.SetObjectLayer(b.GetID(),LAYER_MOVING);debris.delete(b)
  }
 }
 function clear(){
  for(const p of links.values()){system.RemoveConstraint(p.joint);world.removeBody(p.body)}
  for(const p of wheels.values())world.removeBody(p.body)
  pending.clear();links.clear();wheels.clear();debris.clear()
 }
 return {links,wheels,loosen,fling,release,shed,before,after,clear}
}
