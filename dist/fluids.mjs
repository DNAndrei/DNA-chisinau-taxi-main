// Fluids lost from the engine bay: which hit opens which circuit, what that does to the car,
// and the stains left on the road. The leak model is pure; the stains are one fixed instanced pool.
const {min,max,abs,hypot,sqrt}=Math
const clamp=(v,a=0,b=1)=>min(b,max(a,Number.isFinite(v)?v:0))
// at = place under the car (forward, right), metres. dry = seconds until it has mostly evaporated.
export const FLUIDS={
 oil:{color:0x17110c,alpha:.86,at:[1.42,.24],pool:.46,dry:0,shine:1},
 gearbox:{color:0x64101a,alpha:.72,at:[1.30,-.34],pool:.36,dry:0,shine:1},
 steering:{color:0xb9702a,alpha:.55,at:[1.16,.05],pool:.26,dry:0,shine:.8},
 coolant:{color:0xe6a2bf,alpha:.5,at:[1.92,-.08],pool:.56,dry:70,shine:.6}
}
export const FLUID_NAMES=Object.keys(FLUIDS)
/** Tanks and holes. rate = share of the tank lost per second. */
export function createLeaks(){
 const s={rate:{},level:{},gas:0,vented:false,steam:0,steerLoss:0,engine:''}
 const open=(name,rate)=>{s.rate[name]=max(s.rate[name],rate)}
 function reset(){
  for(const n of FLUID_NAMES){s.rate[n]=0;s.level[n]=1}
  s.gas=s.steam=s.steerLoss=0;s.vented=false;s.engine=''
 }
 reset()
 return {state:s,reset,
  /** A hit as reported by the physics: energy 0..1, along/side in metres, kind. */
  impact(hit){
   const e=clamp(hit.energy),along=hit.along??2.1*Math.sign(hit.f||0),side=hit.side??0
   const nose=hit.kind==='body'&&along>1.2,below=hit.kind==='landing'&&hit.speed>7.5
   if(nose&&e>.14&&!s.vented&&(hit.height??.6)<.85){s.vented=true;s.gas=1.7} // the condenser is the first thing hit
   if(nose&&e>.3)open('coolant',.008+.035*e)
   if(nose&&e>.5||below)open('oil',.004+.018*max(e,.4))
   if(nose&&e>.64||hit.kind==='landing'&&hit.speed>9.5)open('gearbox',.004+.014*max(e,.4))
   if(hit.kind==='body'&&along>.6&&e>.36&&(nose||abs(side)>.5))open('steering',.005+.012*e)
  },
  step(dt){
   for(const n of FLUID_NAMES)if(s.rate[n])s.level[n]=max(0,s.level[n]-s.rate[n]*dt)
   s.gas=max(0,s.gas-dt)
   const oil=1-s.level.oil,water=1-s.level.coolant
   s.steerLoss=.3*clamp((1-s.level.steering-.25)/.6)
   s.engine=oil>.55||water>.85?'red':oil>.18||water>.3?'amber':''
   s.steam=max(.75*clamp((water-.12)/.4),.6*clamp((oil-.5)/.4))
   return s
  },
  leaking:n=>s.rate[n]>0&&s.level[n]>0
 }
}
export const STAIN_CAPACITY={eco:240,medium:560,high:880}
// Below `still` the fluid falls straight down and pools; above it the airflow tears it into drops.
export const SPLASH={still:1.5,spread:[.05,.034,.8],back:[.10,.055],rest:.34,size:[.035,.13],big:.25}
/** How far from the leak a drop may land: sideways sigma and longest drag backwards, metres. Pure. */
export const splashAt=v=>({side:min(SPLASH.spread[2],SPLASH.spread[0]+SPLASH.spread[1]*v),back:SPLASH.back[0]+SPLASH.back[1]*v,
 stretch:1+min(1.3,v/16)})
// Outline of a drop: three waves around the rim and a soft grain, all moved by one number per drop.
const BLOB=`
 vec2 q=(vUv-.5)*2.;float th=atan(q.y,q.x),s=vBlob;
 float rim=.76+.105*sin(th*2.+s)+.075*sin(th*3.+s*2.3)+.05*sin(th*5.+s*4.1)+.03*sin(th*9.+s*7.7);
 float rd=length(q),wet=1.-smoothstep(rim-.13-.10*fract(s*3.7),rim,rd);
 wet*=.80+.20*sin(q.x*5.+s*3.)*sin(q.y*6.-s*5.);
 if(wet<.01)discard;
 diffuseColor.a*=wet;`
/** Stains on the road. Nothing is allocated after start; the oldest stain is reused. */
export function createStains(T,scene,quality='medium',random=Math.random){
 const capacity=STAIN_CAPACITY[quality]||STAIN_CAPACITY.medium
 const geometry=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
 const material=new T.MeshPhongMaterial({transparent:true,depthWrite:false,vertexColors:true,shininess:70,specular:0x39424a,
  polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3})
 material.defines={...material.defines,USE_UV:''}
 material.onBeforeCompile=sh=>{
  sh.vertexShader='attribute float blob;varying float vBlob;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBlob=blob;')
  sh.fragmentShader='varying float vBlob;\n'+sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n{'+BLOB+'}')
 }
 const mesh=new T.InstancedMesh(geometry,material,capacity)
 const paint=new Float32Array(capacity*4),colors=new T.InstancedBufferAttribute(paint,4)
 const blob=new Float32Array(capacity),shapes=new T.InstancedBufferAttribute(blob,1)
 for(const b of [colors,shapes,mesh.instanceMatrix])b.setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('color',colors);geometry.setAttribute('blob',shapes)
 mesh.name='stains';mesh.frustumCulled=false;mesh.renderOrder=1;mesh.count=0;mesh.visible=false
 scene.add(mesh)
 const stains=Array.from({length:capacity},()=>({x:0,y:0,z:0,fluid:null,age:0,alpha:0,size:0}))
 const looks={},trail={}
 for(const n of FLUID_NAMES){looks[n]=new T.Color(FLUIDS[n].color);trail[n]={x:0,z:0,slot:-1,lobe:-1,volume:0,turn:0,drop:0,wait:0,phase:random()*6}}
 const basis=new T.Matrix4(),ahead=new T.Vector3(),up=new T.Vector3(),right=new T.Vector3()
 const last={a:0,v:0},sway={v:0}
 let cursor=0,count=0,tick=0,clock=0,dirty=false
 const between=(a,b)=>a+(b-a)*random()
 const bell=()=>(random()+random()+random()-1.5)/1.5 // -1..1, mostly near the middle
 /** Lay a flat drop on the ground. u,w = its long direction. */
 function lay(slot,name,x,z,u,w,length,width,alpha,ground){
  const y=ground(x,z),gx=(ground(x+.4,z)-ground(x-.4,z))/.8,gz=(ground(x,z+.4)-ground(x,z-.4))/.8
  up.set(abs(gx)<.6?-gx:0,1,abs(gz)<.6?-gz:0).normalize()
  ahead.set(u,0,w).addScaledVector(up,-(u*up.x+w*up.z)).normalize();right.crossVectors(up,ahead)
  basis.makeBasis(right.multiplyScalar(width),up,ahead.multiplyScalar(length)).setPosition(x,y+.173,z)
  mesh.setMatrixAt(slot,basis)
  const s=stains[slot],c=looks[name],k=slot*4
  s.x=x;s.y=y;s.z=z;s.fluid=name;s.alpha=alpha;s.size=width
  paint[k]=c.r;paint[k+1]=c.g;paint[k+2]=c.b;paint[k+3]=alpha
  dirty=true
 }
 function take(){
  const slot=cursor;cursor=(cursor+1)%capacity;count=min(capacity,count+1);stains[slot].age=0;blob[slot]=random()*40
  for(const n of FLUID_NAMES){const t=trail[n];if(t.slot===slot)t.slot=-1;if(t.lobe===slot)t.lobe=-1} // the pool came round to a live puddle
  return slot
 }
 function pool(dt,n,t,spec,x,z,flow,ground){
  if(t.slot<0||hypot(x-t.x,z-t.z)>t.drop){
   t.slot=take();t.lobe=take();t.x=x;t.z=z;t.volume=.03;t.turn=random()*6.3;t.drop=between(.3,.8);t.wait=.3
  }
  // One puddle that spreads with the square root of what has run out, with a lobe on one side.
  t.volume=min(1,t.volume+dt*flow*.05)
  const size=1.9*spec.pool*sqrt(t.volume),c=Math.cos(t.turn),s=Math.sin(t.turn),shift=.36*size
  const alpha=spec.alpha*min(1,.45+t.volume)
  lay(t.slot,n,t.x,t.z,c,s,size*1.22,size,alpha,ground)
  if(t.lobe>=0)lay(t.lobe,n,t.x+shift*c-.5*shift*s,t.z+shift*s+.5*shift*c,s,-c,size*.72,size*.55,alpha*.85,ground)
  // Splashes around it, fewer as the puddle grows.
  if((t.wait-=dt)<=0&&t.volume<.95){
   t.wait=between(.35,1.5)/flow
   const turn=random()*6.3,far=size*between(.55,.95)+between(.03,.16),d=between(.02,.065)
   lay(take(),n,t.x+far*Math.cos(turn),t.z+far*Math.sin(turn),Math.cos(turn),Math.sin(turn),d*between(1,1.5),d,spec.alpha*between(.4,.95),ground)
  }
 }
 function splash(dt,n,t,spec,x,z,u,w,v,flow,ground){
  t.slot=t.lobe=-1
  if((t.wait-=dt)>0)return
  // The body sways and the film under it lets go in pulses, never as a line.
  const pulse=.5+.32*Math.sin(clock*2.1+t.phase)+.24*Math.sin(clock*5.3+t.phase*2.7)+.5*sway.v
  if(pulse<SPLASH.rest){t.wait=between(.06,.22);return}
  t.wait=between(.03,.24)/(.6+.7*flow*pulse)
  const at=splashAt(v),drops=1+Math.floor(random()*(3+3*flow*min(1.2,pulse)))
  const middle=bell()*at.side
  for(let i=0;i<drops;i++){
   const side=middle*.6+bell()*at.side,back=random()*at.back+(i?random()*.35:0)
   const d=random()<.12?between(SPLASH.size[1],SPLASH.big):between(...SPLASH.size)*(.75+.35*flow)
   // Thrown sideways, a drop lands at a slant.
   const skew=clamp(side*.6,-.5,.5)+bell()*.5,c=Math.cos(skew),s=Math.sin(skew)
   lay(take(),n,x-back*u-side*w,z-back*w+side*u,u*c-w*s,w*c+u*s,d*at.stretch*between(.85,1.4),d,spec.alpha*between(.45,1),ground)
  }
 }
 /** state = car.state, leaks = createLeaks(), ground(X,Z) = height. */
 function drip(dt,state,leaks,ground){
  const seen=state.view||state,u=Math.cos(seen.a),w=Math.sin(seen.a),v=state.speed||0
  const off=state.airborne||state.attitude
  clock+=dt
  if(dt>0){
   const turn=Math.atan2(Math.sin(seen.a-last.a),Math.cos(seen.a-last.a))/dt*v,push=(v-last.v)/dt
   sway.v+=(min(1,(abs(turn)+abs(push))/7)-sway.v)*min(1,dt*6)
   last.a=seen.a;last.v=v
  }
  for(const n of FLUID_NAMES){
   const t=trail[n],spec=FLUIDS[n]
   if(off||!leaks.leaking(n)){t.slot=t.lobe=-1;continue}
   const [f,r]=spec.at,x=seen.x+f*u-r*w,z=seen.z+f*w+r*u,flow=clamp(leaks.state.rate[n]/.03,.25,1)
   if(v<SPLASH.still)pool(dt,n,t,spec,x,z,flow,ground)
   else splash(dt,n,t,spec,x,z,u,w,v,flow,ground)
  }
  // Coolant dries, oil stays. Once a second is plenty.
  if((tick+=dt)>1){
   for(let i=0;i<count;i++){
    const s=stains[i],dry=FLUIDS[s.fluid].dry
    if(!dry)continue
    s.age+=tick;paint[i*4+3]=s.alpha*max(.18,1-s.age/dry);dirty=true
   }
   tick=0
  }
  flush()
 }
 function flush(){
  if(!dirty)return
  dirty=false;mesh.count=count;mesh.visible=count>0
  mesh.instanceMatrix.needsUpdate=true;colors.needsUpdate=true;shapes.needsUpdate=true
 }
 function clear(){
  cursor=count=0;tick=0;mesh.count=0;mesh.visible=false;dirty=false;sway.v=0
  for(const n of FLUID_NAMES){const t=trail[n];t.slot=t.lobe=-1;t.wait=0}
 }
 return {drip,clear,mesh,paint,capacity,stains,get count(){return count},
  dispose(){scene.remove(mesh);mesh.dispose();geometry.dispose();material.dispose()}}
}
