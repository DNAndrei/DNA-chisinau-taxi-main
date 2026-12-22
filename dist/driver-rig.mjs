// The driver in his seat: where everything is in the car, legs and arms that reach for it, the pedals
// and the steering wheel that he moves, and the way out and in. Two-bone reach, constant bone lengths.
// Car frame: x to the right, y up from the road, z to the back, metres. The numbers were measured in
// prius/chef.bin (see docs/Raport-Build-111.md); the model has pedals and a wheel but no front seats.
const {abs,sin,cos,min,max,PI,exp,sqrt,hypot,sign}=Math
const clamp=(v,a=0,b=1)=>min(b,max(a,v))
const step=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
export const POINTS={
 cabinFloor:.32,driverHipPoint:[-.365,.565,.01],driverSeatBase:[-.365,.455,-.10],driverSeatBack:[-.365,.78,.215],driverHeadrest:[-.365,1.19,.335],
 steeringWheelCenter:[-.362,.949,-.419],steeringRadius:.172,steeringTilt:.4355, // rim leans 25 degrees
 acceleratorPedal:[-.172,.45,-.905],brakePedal:[-.33,.45,-.89],footRest:[-.575,.40,-.85],pedalHinge:[0,.60,-.975],
 driverDoorHandle:[-.70,.80,-.22],driverDoorSill:[-.76,.40,-.25],driverRoofClearance:1.42
}
/** Vertices of the steering wheel in the 'core' panel, and boxes around the two pedals. */
export const WHEEL_VERTICES=[30193,37509]
const PEDALS={gas:[[-.19,.415,-.985],[-.155,.6,-.865]],brake:[[-.375,.415,-.985],[-.285,.6,-.865]]}
export const RATIO=14.6 // turns of the steering wheel per turn of the road wheels
const SOLE=.115,HEEL=.08,THIGH=.413,SHIN=.376

/** Middle joint of a limb from a to b, bent towards `pole`. Out of reach: stretched, never longer. */
export function reach(a,b,pole,l1,l2,joint,end){
 let x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],d=hypot(x,y,z)||1e-6
 const far=min(d,(l1+l2)*.998),long=max(far,abs(l1-l2)+.02);x/=d;y/=d;z/=d
 const along=(l1*l1-l2*l2+long*long)/(2*long),out=sqrt(max(0,l1*l1-along*along))
 const k=pole[0]*x+pole[1]*y+pole[2]*z;let u=pole[0]-k*x,v=pole[1]-k*y,w=pole[2]-k*z;const n=hypot(u,v,w)||1e-6
 joint[0]=a[0]+x*along+u/n*out;joint[1]=a[1]+y*along+v/n*out;joint[2]=a[2]+z*along+w/n*out
 end[0]=a[0]+x*long;end[1]=a[1]+y*long;end[2]=a[2]+z*long
 return d<=(l1+l2)
}
/** Ankle for a heel that rests at (heel y, heel z) with the toes up by `pitch`. */
export function ankleOf(y,z,pitch,x,out){
 out[0]=x;out[1]=y+HEEL*sin(pitch)+SOLE*cos(pitch);out[2]=z-HEEL*cos(pitch)+SOLE*sin(pitch);return out
}
// Hands stay on 9 and 3 up to a quarter turn; further on one crosses over while the other holds.
const cross=(t,first,back)=>{ // angle of a hand on the rim for a turn t >= 0, and how far it is lifted off
 if(t<first)return [t,0]
 const u=(t-first)%2.97,f=(t-first-u?back+2.44:first)
 return u<.53?[f+(back-f)*step(0,.53,u),sin(PI*u/.53)]:[back+u-.53,0]
}
/** Where the hands are on the rim for a turn of the wheel, radians, + = to the right. */
export function grips(turn,out={}){
 const t=abs(turn),lead=cross(t,2.18,-.75),trail=cross(t,.96,-.96)
 const [l,r]=turn>=0?[lead,trail]:[trail,lead],s=turn<0?-1:1
 out.left=l[0]*s;out.leftOff=l[1];out.right=r[0]*s;out.rightOff=r[1]
 return out
}
// --- out and in -----------------------------------------------------------------------------------
const curve=(rows,k,out)=>{
 let i=0;while(i<rows.length-2&&k>rows[i+1][0])i++
 const a=rows[i],b=rows[i+1],p=rows[max(0,i-1)],q=rows[min(rows.length-1,i+2)],h=b[0]-a[0],t=clamp((k-a[0])/h)
 for(let j=1;j<a.length;j++){ // flat where the numbers turn round, so nothing overshoots
  const s0=a===p?0:(a[j]-p[j])/(a[0]-p[0]),s1=(b[j]-a[j])/h,s2=q===b?0:(q[j]-b[j])/(q[0]-b[0])
  const m=(u,v)=>u*v<=0?0:2*u*v/(u+v),m0=m(s0,s1)*h,m1=m(s1,s2)*h
  out[j-1]=(2*t**3-3*t*t+1)*a[j]+(t**3-2*t*t+t)*m0+(3*t*t-2*t**3)*b[j]+(t**3-t*t)*m1
 }
 return out
}
const [HX,HY,HZ]=POINTS.driverHipPoint
export const STAND=[-1.17,.925,-.12]
export const TIMES={out:2.15,in:2.35}
// k, then: hips x y z · yaw (+ = to his left) · lean (+ = forwards) · roll (+ = to his left)
const BODY={
 out:[[0,HX,HY,HZ,0,-.33,0],[.12,HX,HY,HZ,.10,-.22,0],[.24,-.39,.555,-.03,.45,.34,.04],[.32,-.43,.555,-.06,.85,.78,.05],[.48,-.58,.58,-.10,1.42,.86,0],[.64,-.82,.66,-.12,1.55,.95,0],[.82,-1.06,.85,-.12,1.57,.42,0],[1,...STAND,1.57,0,0]],
 in:[[0,...STAND,0,0,0],[.16,-1.10,.90,-.10,-.12,.18,-.06],[.27,-1.00,.78,-.05,-.16,.92,-.20],[.35,-.85,.68,-.0,-.16,1.10,-.20],[.46,-.62,.63,.03,-.06,.95,-.18],[.60,-.42,.57,.02,.10,.55,-.03],[.80,HX,HY,HZ,.05,-.22,0],[1,HX,HY,HZ,0,-.33,0]]}
// k, then: ankle x y z · toes up · toes to his left. y counts from the car; on the road the ground is added.
const REST=ankleOf(.32,-.755,.68,-.575,[]),GAS=ankleOf(.32,-.715,.60,-.185,[])
const FOOT={
 out:{L:[[0,...REST,.68,.05],[.07,...REST,.68,.05],[.19,-.63,.55,-.55,.25,.5],[.32,-.86,.53,-.33,.1,1.1],[.45,-1.06,SOLE,-.06,0,1.45],[.84,-1.06,SOLE,-.06,0,1.5],[.93,-1.12,.16,-.04,.05,1.55],[1,-1.17,SOLE,-.02,0,1.57]],
  R:[[0,...GAS,.60,-.05],[.20,...GAS,.60,0],[.33,-.42,.57,-.52,.2,.6],[.47,-.76,.58,-.38,.1,1.2],[.61,-1.08,SOLE,-.27,0,1.5],[.90,-1.08,SOLE,-.27,0,1.55],[1,-1.17,SOLE,-.22,0,1.57]]},
 in:{L:[[0,-1.27,SOLE,-.12,0,0],[.54,-1.15,SOLE,-.14,0,.1],[.66,-1.02,.47,-.30,-.2,.35],[.78,-.80,.55,-.49,.1,.45],[.88,-.62,.50,-.62,.4,.2],[1,...REST,.68,.05]],
  R:[[0,-1.07,SOLE,-.12,0,0],[.04,-1.07,SOLE,-.12,0,0],[.15,-.93,.50,-.30,-.1,-.1],[.25,-.68,.59,-.46,.1,-.2],[.38,-.34,.47,-.66,.3,-.1],[.70,-.24,.44,-.70,.5,-.05],[1,...GAS,.60,-.05]]}}
/** Everything about one moment of getting out or in. way 1 = out, -1 = in; k runs 0..1 both ways. */
export function movePose(way,k,o={hips:[],L:[],R:[]}){
 const id=way>0?'out':'in',b=curve(BODY[id],k,o.hips)
 o.yaw=b[3];o.lean=b[4];o.roll=b[5]
 curve(FOOT[id].L,k,o.L);curve(FOOT[id].R,k,o.R)
 for(const s of ['L','R'])for(const [spot,a,b,c,d] of HANDS[id][s])(o['hand'+s]??={wheel:0,frame:0})[spot]=step(a,b,k)*(1-step(c,d,k))
 o.free=way>0?step(.68,.90,k):1-step(0,.14,k) // arms hang by themselves
 o.gaze=way>0?.55*step(0,.12,k)*(1-step(.22,.55,k)):-.25*step(.10,.24,k)*(1-step(.40,.65,k)) // he looks where he is going first
 return o
}
/** What each hand holds and when: spot, takes hold from..to, lets go from..to. Between two spots the hand
 *  belongs to the body, never to the car. */
const HANDS={
 out:{L:[['wheel',-2,-1,.0,.14],['frame',.15,.31,.34,.53]],R:[['wheel',-2,-1,.13,.23]]},
 in:{L:[['frame',.08,.26,.26,.42],['wheel',.66,.88,2,3]],R:[['wheel',.30,.44,2,3]]}}
/** Where the left hand steadies him: the front edge of the door opening, fixed to the car. */
export const HOLDS={frame:[-.76,1.02,-.47]}
/** A hand that would have to stretch lets go: 1 within its length, 0 a quarter beyond it. */
export const within=(d,arm)=>1-step(1.0,1.25,d/arm)
// --- the cockpit ----------------------------------------------------------------------------------
/** Takes the steering wheel and the pedals out of the body mesh, so that they can move, and adds the two
 *  front seats that the model lacks. Returns null if the model is another one. */
export function buildCockpit(T,core,cab,paint){
 const g=core.geometry,p=g.attributes.position,all=g.index.array
 if(p.count<=WHEEL_VERTICES[1])return null
 const inside=(v,[lo,hi])=>p.getX(v)>=lo[0]&&p.getX(v)<=hi[0]&&p.getY(v)>=lo[1]&&p.getY(v)<=hi[1]&&p.getZ(v)>=lo[2]&&p.getZ(v)<=hi[2]
 const wheelBox=[[-.55,.77,-.545],[-.17,1.11,-.32]],parts={body:[],wheel:[],gas:[],brake:[]}
 for(let i=0;i<all.length;i+=3){
  const t=[all[i],all[i+1],all[i+2]]
  const name=t.every(v=>v>=WHEEL_VERTICES[0]&&v<=WHEEL_VERTICES[1]&&inside(v,wheelBox))?'wheel':t.every(v=>inside(v,PEDALS.gas))?'gas':t.every(v=>inside(v,PEDALS.brake))?'brake':'body'
  parts[name].push(...t)
 }
 if(parts.wheel.length<20000||!parts.gas.length||!parts.brake.length)return null
 const piece=(ids,pivot,parent)=>{
  const at=new Map(),geo=new T.BufferGeometry(),index=ids.map(v=>{if(!at.has(v))at.set(v,at.size);return at.get(v)})
  for(const [key,a] of Object.entries(g.attributes)){const out=new Float32Array(at.size*a.itemSize);for(const [v,i] of at)for(let k=0;k<a.itemSize;k++)out[i*a.itemSize+k]=a.array[v*a.itemSize+k];geo.setAttribute(key,new T.BufferAttribute(out,a.itemSize))}
  geo.setIndex(index);geo.translate(-pivot[0],-pivot[1],-pivot[2])
  const o=new T.Mesh(geo,core.material);o.castShadow=o.receiveShadow=core.receiveShadow;o.position.set(...pivot);parent.add(o);return o
 }
 const group=new T.Group();cab.add(group)
 const wheel=piece(parts.wheel,POINTS.steeringWheelCenter,group),[,py,pz]=POINTS.pedalHinge
 const gas=piece(parts.gas,[POINTS.acceleratorPedal[0],py,pz],group),brake=piece(parts.brake,[POINTS.brakePedal[0],py,pz],group)
 g.setIndex(new T.BufferAttribute(new all.constructor(parts.body),1))
 const shape=(points)=>{const s=new T.Shape();points.forEach(([z,y],i)=>i?s.lineTo(-z,y):s.moveTo(-z,y));s.closePath();return s}
 const slab=(points,width,x)=>{
  const geo=new T.ExtrudeGeometry(shape(points),{depth:width-.07,bevelEnabled:true,bevelSize:.028,bevelThickness:.035,bevelSegments:3,steps:1});geo.rotateY(PI/2);geo.translate(x-(width-.07)/2,0,0)
  const o=new T.Mesh(geo,paint);o.castShadow=o.receiveShadow=true;group.add(o)
 }
 for(const x of [POINTS.driverHipPoint[0],-POINTS.driverHipPoint[0]]){
  slab([[-.33,.36],[-.34,.445],[-.27,.462],[.02,.418],[.13,.42],[.13,.36]],.50,x)
  slab([[.155,.42],[.175,.60],[.335,1.03],[.375,1.05],[.40,1.02],[.27,.44]],.47,x)
  slab([[.345,1.13],[.375,1.27],[.415,1.27],[.415,1.13]],.27,x)
 }
 // The rim turns about its own column, 25 degrees from level.
 const axis=new T.Vector3(0,sin(POINTS.steeringTilt),cos(POINTS.steeringTilt))
 return {group,wheel,set(turn,gasBy,brakeBy){wheel.quaternion.setFromAxisAngle(axis,-turn);gas.rotation.x=-.16*gasBy;brake.rotation.x=-.17*brakeBy}}
}
// --- the body -------------------------------------------------------------------------------------
/** Puts the bones of trevor.mjs where the car needs them. */
export function createRig(T,actor,BONES){
 const V=()=>[0,0,0],Q=()=>new T.Quaternion(),q0=Q(),q1=Q(),q2=Q(),inv=Q(),e=new T.Euler(),v=new T.Vector3(),M=new T.Matrix4(),ax=new T.Vector3(),ay=new T.Vector3(),az=new T.Vector3()
 const {root,bones}=actor,S={L:1,R:-1},chain={},mv={hips:[],L:[],R:[]},hand={},trunk={hips:Q(),chest:Q()},at={hips:V(),chest:V()}
 const basis=(d,p,out)=>{ay.set(d[0],d[1],d[2]).normalize();az.set(p[0],p[1],p[2]);az.addScaledVector(ay,-az.dot(ay)).normalize();ax.crossVectors(ay,az);return out.setFromRotationMatrix(M.makeBasis(ax,ay,az))}
 const off=n=>[BONES[n][1]-BONES[BONES[n][0]][1],BONES[n][2]-BONES[BONES[n][0]][2],BONES[n][3]-BONES[BONES[n][0]][3]]
 for(const s of ['L','R']){
  const leg=[off('shin'+s),off('foot'+s)],arm=[off('fore'+s),off('hand'+s)]
  chain['leg'+s]={names:['thigh'+s,'shin'+s,'foot'+s],l:leg.map(o=>hypot(...o)),rest:leg.map(o=>basis(o,[0,0,1],Q()).invert()),root:off('thigh'+s),from:'hips'}
  chain['arm'+s]={names:['arm'+s,'fore'+s,'hand'+s],l:arm.map(o=>hypot(...o)),rest:arm.map(o=>basis(o,[0,0,-1],Q()).invert()),root:off('arm'+s),from:'chest'}
 }
 const a=V(),b=V(),joint=V(),end=V(),pole=V(),d1=V(),d2=V(),look=Q()
 const toBody=(p,o)=>{ // car frame -> frame of his root
  v.set(p[0],p[1],p[2]).sub(root.position).applyQuaternion(inv);o[0]=v.x;o[1]=v.y;o[2]=v.z;return o}
 /** target in the frame of the root. weight blends over what pose() wrote. */
 function limb(name,target,bend,weight,last){
  const c=chain[name],base=trunk[c.from],from=at[c.from]
  v.set(...c.root).applyQuaternion(base);a[0]=from[0]+v.x;a[1]=from[1]+v.y;a[2]=from[2]+v.z
  reach(a,target,bend,c.l[0],c.l[1],joint,end)
  for(let i=0;i<3;i++){d1[i]=joint[i]-a[i];d2[i]=end[i]-joint[i]}
  basis(d1,bend,q1).multiply(c.rest[0]);basis(d2,bend,q2).multiply(c.rest[1])
  bones[c.names[0]].quaternion.slerp(q0.copy(base).invert().multiply(q1),weight)
  bones[c.names[1]].quaternion.slerp(q0.copy(q1).invert().multiply(q2),weight)
  if(last)bones[c.names[2]].quaternion.slerp(q0.copy(q2).invert().multiply(last),weight)
 }
 function body(hips,yaw,lean,roll,side,nod,gaze=0){
  root.rotation.y=PI+yaw;root.position.set(hips[0],hips[1]-BONES.hips[2],hips[2]);inv.copy(root.quaternion).invert()
  const set=(n,x,y=0,z=0)=>bones[n].quaternion.setFromEuler(e.set(x,y,z))
  bones.hips.position.y=BONES.hips[2]
  const back=min(0,lean),fore=max(0,lean)
  set('hips',back*.95+fore*.55,0,-roll*.5);set('spine',back*.10+fore*.25,0,-roll*.3-side*.5);set('chest',-back*.22+fore*.20,gaze*.3,-roll*.2-side*.5);set('head',-back*.72-fore*.62+nod,gaze*.7,roll*.6+side*.7)
  trunk.hips.copy(bones.hips.quaternion);at.hips[0]=0;at.hips[1]=BONES.hips[2];at.hips[2]=0
  look.copy(trunk.hips).multiply(bones.spine.quaternion)
  v.set(...off('spine')).applyQuaternion(trunk.hips);at.chest[0]=v.x;at.chest[1]=at.hips[1]+v.y;at.chest[2]=v.z
  v.set(...off('chest')).applyQuaternion(look);for(let i=0;i<3;i++)at.chest[i]+=v.getComponent(i)
  trunk.chest.copy(look).multiply(bones.chest.quaternion)
 }
 const foot=(s,p,up,out,weight=1)=>{ // p = ankle in the car, up = toes up, out = toes to his left (car frame)
  toBody(p,b);const turn=out+PI-root.rotation.y
  pole[0]=sin(turn)*.6+S[s]*.10;pole[1]=.75;pole[2]=.8
  limb('leg'+s,b,pole,weight,look.setFromEuler(e.set(-up,turn,0,'YXZ')));e.order='XYZ'
 }
 const palm=(s,p,weight,curl=.25)=>{toBody(p,b);pole[0]=S[s]*.55;pole[1]=-1;pole[2]=-.25;limb('arm'+s,b,pole,weight,null);if(weight>.01)bones['hand'+s].quaternion.slerp(q0.setFromEuler(e.set(-curl,0,-S[s]*.25)),weight)}
 // A hand that holds nothing: under its own shoulder, on the lap while he sits, along the leg once he stands.
 const loose=(s,up,out)=>{
  const c=chain['arm'+s];v.set(...c.root).applyQuaternion(trunk.chest)
  out[0]=at.chest[0]+v.x+S[s]*(.02+.03*up);out[1]=at.chest[1]+v.y-.36-.14*up;out[2]=at.chest[2]+v.z+.25-.17*up;return out}
 /** One hand from free to a place in the car: the place counts only as far as the arm can reach it. */
 function hold(s,spot,by,p){ // p in the frame of the root, changed in place; returns the real hold
  if(by<=0)return 0
  const c=chain['arm'+s];v.set(...c.root).applyQuaternion(trunk.chest);const sx=at.chest[0]+v.x,sy=at.chest[1]+v.y,sz=at.chest[2]+v.z
  toBody(spot,b);const w=by*within(hypot(b[0]-sx,b[1]-sy,b[2]-sz),c.l[0]+c.l[1])
  for(let i=0;i<3;i++)p[i]+=(b[i]-p[i])*w;return w
 }
 function arm(s,p,weight,curl){pole[0]=S[s]*.55;pole[1]=-1;pole[2]=-.25;limb('arm'+s,p,pole,weight,null);if(weight>.01)bones['hand'+s].quaternion.slerp(q0.setFromEuler(e.set(-curl,0,-S[s]*.25)),weight)}
 let o0=BONES.hips[2]
 const {steeringWheelCenter:C,steeringRadius:R,steeringTilt:tilt}=POINTS
 const rim=(s,angle,lift,out)=>{
  const k=S[s],u=-k*cos(angle),w=k*sin(angle),r=R+.022,near=.050+.06*lift // the wrist lies outside and behind the rim
  out[0]=C[0]+u*r;out[1]=C[1]+w*r*cos(tilt)+near*sin(tilt)-.022;out[2]=C[2]-w*r*sin(tilt)+near*cos(tilt)+.018
  return out
 }
 const now={gas:0,brake:0,side:0,lean:0,shift:0,turn:0,door:0,away:0,L:0,R:0},p=V(),h=V(),last=[...POINTS.driverDoorHandle]
 // Every change of what he does starts from the pose he is in: no joint ever jumps.
 const list=Object.values(bones),snap=list.map(()=>Q());let mode='',left=0,low=0
 return {now,mv,
  settle(name,dt,time=.22){
   if(name!==mode){if(mode){list.forEach((o,i)=>snap[i].copy(o.userData.seen??o.quaternion));low=o0;left=time}mode=name}
   if(left>0){
    left=max(0,left-dt);const s=1-left/time,k=s*s*(3-2*s)
    list.forEach((o,i)=>o.quaternion.copy(q0.copy(snap[i]).slerp(o.quaternion,k)));bones.hips.position.y=low+(bones.hips.position.y-low)*k
   }
   for(const o of list)(o.userData.seen??=Q()).copy(o.quaternion)
   o0=bones.hips.position.y
  },
  /** At the wheel. turn = steering wheel, radians, + right; gas, brake 0..1; ax, ay m/s2, + forwards / + right;
   *  door = {at:[x,y,z],by:0..1} while the left hand is on the door. */
  sit(dt,{turn=0,gas=0,brake=0,along=0,across=0,door=null,leaving=false}){
   const ease=t=>1-exp(-dt/t)
   now.shift+=((brake>.02?1:0)-now.shift)*ease(.045);now.gas+=(gas-now.gas)*ease(.05);now.brake+=(brake-now.brake)*ease(.05)
   now.side+=(clamp(across/9,-1,1)*.10-now.side)*ease(.16);now.lean+=(clamp(-along/9,-1,1)*.07-now.lean)*ease(.14);now.turn=turn
   now.door+=((door?door.by:0)-now.door)*ease(.09)
   now.away+=((leaving?1:0)-now.away)*ease(.10)
   h[0]=HX+now.side*.05;h[1]=HY;h[2]=HZ
   body(h,0,-.33+now.lean,0,now.side,-now.lean*.8,.45*max(now.door,now.away))
   const press=now.gas*(1-now.shift),x=GAS[0]+(-.325-GAS[0])*now.shift
   const up=.60-.17*press-.10*now.brake*now.shift+.10*sin(PI*now.shift)
   ankleOf(.32+.045*now.shift,-.715-.004*now.shift,up,x,p);foot('R',p,up,-.05)
   foot('L',REST,.68,.05)
   grips(turn,hand)
   rim('R',hand.right,hand.rightOff,p);palm('R',p,1)
   // Wheel, door and lap: the door only while it is in reach, and once he is leaving he does not go back to the wheel.
   rim('L',hand.left,hand.leftOff,p);toBody(p,h);loose('L',0,p);for(let i=0;i<3;i++)p[i]=h[i]+(p[i]-h[i])*now.away
   if(door)for(let i=0;i<3;i++)last[i]=door.at[i]
   if(now.door>.001)hold('L',last,now.door,p)
   arm('L',p,1,.25)
  },
  /** On the way out (1) or in (-1); ground(x,z) = height of the road under a foot, in the car's frame. */
  move(way,k,ground,turned=0){
   actor.pose('idle',0,1/60);movePose(way,k,mv);mv.yaw+=turned;body(mv.hips,mv.yaw,mv.lean,mv.roll,0,0,mv.gaze)
   const base=way>0?step(.45,.9,k):1-step(.1,.55,k)
   if(base>0){const lift=ground(mv.hips[0],mv.hips[2])*base;mv.hips[1]+=lift;body(mv.hips,mv.yaw,mv.lean,mv.roll,0,0,mv.gaze)}
   for(const s of ['L','R']){const f=mv[s],out=step(-.72,-.98,f[0])*step(.60,SOLE,f[1]);f[1]+=ground(f[0],f[2])*out;foot(s,f,f[3],f[4])}
   const up=step(.60,.86,mv.hips[1]);if(way>0&&k>.5)now.away=0;now.door=0
   for(const s of ['L','R']){
    const c=mv['hand'+s];loose(s,up,p);rim(s,0,0,h)
    now[s]=hold(s,h,c.wheel*(s==='L'&&way>0?1-now.away:1),p)+hold(s,HOLDS.frame,c.frame,p)
    arm(s,p,1-mv.free,.25-.15*up)
   }
  },
  /** Both feet of a standing man on uneven ground: heights under them, relative to his root. */
  plant(l,r,weight=1){
   inv.copy(root.quaternion).invert()
   const low=min(0,l,r);bones.hips.position.y=BONES.hips[2]+low*weight
   trunk.hips.copy(bones.hips.quaternion);at.hips[0]=0;at.hips[1]=bones.hips.position.y;at.hips[2]=0
   for(const [s,y] of [['L',l],['R',r]]){b[0]=S[s]*.125;b[1]=SOLE+y;b[2]=-.03;pole[0]=S[s]*.12;pole[1]=0;pole[2]=1;limb('leg'+s,b,pole,weight,look.identity())}
  }}
}
