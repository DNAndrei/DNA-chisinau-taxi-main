// Thin particles: tyre smoke, dust, steam and impact sparks. One fixed pool in a
// single draw call. Persistent rubber marks stay in tyreTracks() in game.js.
import {tyreSlide,sideSlip} from './tyre-feel.mjs'
import {bodyEnvelopeY,WIND} from './body-wind.mjs'
const {min,max,abs,sin,cos,exp,random}=Math
// alpha = peak opacity of one particle; grow = size multiplier gained over its life;
// rise = vertical acceleration; wind = share of the breeze it picks up per second.
export const FX_TYPES={
 tyre:{color:0xa9b4c4,to:0xd3d9e0,alpha:.2,size:.7,grow:2.1,life:.95,rise:.5,drag:1.7,wind:1.2},
 burnout:{color:0xcbd3de,to:0xeef1f5,alpha:.17,size:.5,grow:2.8,life:1.45,rise:.55,drag:1.5,wind:1.2},
 dust:{color:0x9c8350,to:0xc2ad7c,alpha:.18,size:.65,grow:2.2,life:1.05,rise:.12,drag:1.9,wind:1.4},
 steam:{color:0xe6ecf0,to:0xffffff,alpha:.18,size:.3,grow:3.6,life:1.5,rise:1.1,drag:1,wind:1.1,aero:true},
 spark:{color:0xffa23c,to:0xff5a14,alpha:.95,size:.07,grow:-.4,life:.4,rise:-9,drag:.6,wind:0,glow:true},
 // Sheet metal on the road: few short red-orange sparks. Bumper plastic: dark crumbs, hardly a spark.
 ember:{color:0xff7a2a,to:0xc42a08,alpha:.9,size:.085,grow:-.5,life:.24,rise:-8,drag:1.6,wind:0,glow:true},
 crumb:{color:0x23262a,to:0x3a3d40,alpha:.8,size:.055,grow:0,life:.42,rise:-9,drag:.9,wind:0},
 // Bare hub or brake disc carrying the corner: a dense white-yellow jet that skips far behind.
 hub:{color:0xfffbe2,to:0xffb327,alpha:1,size:.17,grow:-.45,life:1.05,rise:-6.5,drag:.45,wind:0,glow:true},
 // Refrigerant boils off at once; coolant only steams while the car stands.
 gas:{color:0xf2f7fa,to:0xffffff,alpha:.2,size:.16,grow:6.5,life:.5,rise:.35,drag:3.2,wind:2},
 vapour:{color:0xeef2f4,to:0xffffff,alpha:.13,size:.18,grow:3.4,life:1.1,rise:.75,drag:1.2,wind:.8},
 // Fluids whipped off the floor of the car by the airflow, one look per circuit.
 mistOil:{color:0x2c241d,to:0x4a433b,alpha:.34,size:.1,grow:1.6,life:.5,rise:-3.2,drag:1.6,wind:.5},
 mistGearbox:{color:0x7a1c26,to:0x9a4a50,alpha:.3,size:.09,grow:1.6,life:.48,rise:-3.2,drag:1.6,wind:.5},
 mistSteering:{color:0xb9793a,to:0xcda06c,alpha:.28,size:.09,grow:1.6,life:.48,rise:-3.2,drag:1.6,wind:.5},
 mistCoolant:{color:0xe9b6cb,to:0xf3dbe5,alpha:.3,size:.11,grow:2.2,life:.55,rise:-2.6,drag:1.8,wind:.7},
 glass:{color:0xcfe4ea,to:0xcfe4ea,alpha:.6,size:.05,grow:0,life:.65,rise:-9.5,drag:.3,wind:0}
}
// Particles per second for one tyre at full slide.
export const FX_RATE={tyre:12,burnout:9,dust:13,steam:12,ember:13,crumb:16,plasticEmber:1.6,hub:150,gas:70,vapour:5,mist:30}
const MIST=[['oil','mistOil',.24],['gearbox','mistGearbox',-.34],['steering','mistSteering',.05],['coolant','mistCoolant',-.08]]
// Smoke of a burnout held for t seconds: peak opacity, puff size, life, rate and how charred it is.
const STAGES=[[0,.10,1,1,1,0],[1.2,.30,1.25,1.12,1.15,0],[3.5,.70,2,1.55,1.5,.12],[6.5,.92,2.5,1.9,1.7,1]]
export function burnoutStage(t,out={}){
 let i=0
 while(i<STAGES.length-2&&t>=STAGES[i+1][0])i++
 const a=STAGES[i],b=STAGES[i+1],k=min(1,max(0,(t-a[0])/(b[0]-a[0])))
 out.alpha=a[1]+(b[1]-a[1])*k;out.size=a[2]+(b[2]-a[2])*k;out.life=a[3]+(b[3]-a[3])*k
 out.rate=a[4]+(b[4]-a[4])*k;out.char=a[5]+(b[5]-a[5])*k
 return out
}
export const FX_CAPACITY={eco:90,medium:200,high:320}
export function createFx(T,scene,quality='medium'){
 const capacity=FX_CAPACITY[quality]||FX_CAPACITY.medium,share=quality==='eco'?.55:1
 const canvas=document.createElement('canvas');canvas.width=canvas.height=64
 const ctx=canvas.getContext('2d'),grad=ctx.createRadialGradient(32,32,0,32,32,32)
 for(const [t,o] of [[0,1],[.3,.72],[.6,.28],[.85,.05],[1,0]])grad.addColorStop(t,'rgba(255,255,255,'+o+')')
 ctx.fillStyle=grad;ctx.fillRect(0,0,64,64)
 const map=new T.CanvasTexture(canvas),geometry=new T.PlaneGeometry(1,1)
 const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,vertexColors:true})
 const mesh=new T.InstancedMesh(geometry,material,capacity)
 // Four colour components per instance turn on per-particle opacity in Three.js.
 const paint=new Float32Array(capacity*4),colors=new T.InstancedBufferAttribute(paint,4)
 colors.setUsage(T.DynamicDrawUsage);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('color',colors)
 mesh.name='fx';mesh.frustumCulled=false;mesh.renderOrder=6;mesh.count=0;mesh.visible=false
 scene.add(mesh)
 const looks={}
 for(const [type,spec] of Object.entries(FX_TYPES))looks[type]={spec,from:new T.Color(spec.color),to:new T.Color(spec.to)}
 const pool=Array.from({length:capacity},()=>({age:1,span:1,x:0,y:0,z:0,vx:0,vy:0,vz:0,size:0,power:0,floor:-Infinity,twist:0,look:null,alpha:0,thick:0,char:0}))
 // The car as an obstacle for steam, refreshed by drive().
 const air={on:false,x:0,y:0,z:0,u:1,w:0,vx:0,vz:0,speed:0,hood:0}
 const dummy=new T.Object3D(),due=new Array(24).fill(0),slide={},stage={},charred=new T.Color(0x23272f)
 let cursor=0,clock=0,burning=0,scorch=null
 function emit(type,x,y,z,{vx=0,vy=0,vz=0,spread=.5,power=1,floor=-Infinity}={}){
  const look=looks[type],p=pool[cursor];cursor=(cursor+1)%capacity
  p.look=look;p.age=0;p.span=look.spec.life*(.75+.5*random())
  p.x=x+(random()-.5)*.25;p.y=y+random()*.1;p.z=z+(random()-.5)*.25
  p.vx=vx+(random()-.5)*2*spread;p.vy=vy+random()*spread*.6;p.vz=vz+(random()-.5)*2*spread
  p.size=look.spec.size*(.8+.4*random());p.power=power;p.floor=floor;p.twist=random()*6.3
  p.alpha=look.spec.alpha;p.thick=p.char=0
  if(scorch){p.alpha=scorch.alpha;p.span*=scorch.life;p.size*=scorch.size;p.char=scorch.char;p.thick=min(1,(scorch.alpha-.1)/.6)}
 }
 /** Carry a steam particle over the bodywork like smoke in a wind tunnel. Returns its fade. */
 function stream(p,dt,radius){
  const f=(p.x-air.x)*air.u+(p.z-air.z)*air.w
  if(f>WIND.nose+.3||f<-WIND.wake)return 1
  let r=(p.z-air.z)*air.u-(p.x-air.x)*air.w
  const v=air.speed,k=1-exp(-dt*9)
  if(f>=WIND.tail){
   const top=air.y+bodyEnvelopeY(r,f,air.hood)
   if(top<=air.y)return 1
   const floor=top+WIND.gap+radius*.45
   // The boundary layer drags the steam along at a fifth of the car's speed.
   p.vx+=(air.vx*.2-p.vx)*k;p.vz+=(air.vz*.2-p.vz)*k
   if(f<.9){const out=Math.sign(r||.01)*v*.035;p.vx+=(-air.w*out-(p.vx-air.vx*.2))*k*.5;p.vz+=(air.u*out-(p.vz-air.vz*.2))*k*.5}
   if(p.y<floor){p.y=floor;p.vy=max(0,p.vy)}
   else p.vy+=((floor+.05-p.y)*7-p.vy)*k // stays attached instead of lifting off
   return 1
  }
  // Behind the hatch the flow breaks up: it rolls, sinks a little and thins out fast.
  const swirl=v*.22,phase=clock*9+p.twist
  p.vy+=(sin(phase)*swirl*.5-.25*v*.12-p.vy)*k
  const out=cos(phase*.8)*swirl*.6
  p.vx+=(air.vx*.3-air.w*out-p.vx)*k;p.vz+=(air.vz*.3+air.u*out-p.vz)*k
  p.age+=dt*WIND.decay
  return max(0,1-(WIND.tail-f)/(WIND.wake+WIND.tail))
 }
 // Rates are per second, so density does not depend on the frame rate.
 function flow(slot,dt,rate,make){
  due[slot]=min(3,due[slot]+dt*rate*share)
  while(due[slot]>=1){due[slot]--;make()}
 }
 /** state = car.state; ground(X,Z) = height; soil = is loose ground here; steam 0..1. */
 function drive(dt,state,{ground,soil,steam=0,hood=0,gas=0,vapour=0,mist=null}){
  // Steam wraps the car as drawn, so use the blended pose when there is one.
  const seen=state.view||state
  air.on=!state.attitude;air.x=seen.x;air.y=seen.y||0;air.z=seen.z;air.u=cos(seen.a);air.w=sin(seen.a)
  air.vx=state.vx||0;air.vz=state.vz||0;air.speed=max(0,state.velocity);air.hood=hood
  const {x,z,a,speed,velocity,corners}=state,vx=state.vx||0,vz=state.vz||0,u=cos(a),w=sin(a)
  const side=sideSlip(speed,velocity,vz*u-vx*w)
  // A fast car leaves its smoke behind: emit more often so the trail stays continuous.
  const trail=1+min(1.5,speed/12)
  // How long the tyres have been burning. Lifting off cools them quickly.
  burning=state.burnout?min(6.5,burning+dt):max(0,burning-5*dt)
  if(burning)burnoutStage(burning,stage)
  corners.forEach((c,i)=>{
   if(c.grounded===false||c.lost||c.surface==='ice'||c.surface==='packedSnow'||c.surface==='wetAsphalt')return // nothing burns there
   const X=x+c.f*u-c.r*w,Z=z+c.f*w+c.r*u
   tyreSlide(c,speed,side,slide)
   if(c.surface==='grass'||c.surface===undefined&&soil(X,Z)){
    if(!soil(X,Z))return
    const work=max(slide.lock,slide.spin,slide.side),roll=min(1,max(0,(speed-3)/14))*.4
    const power=max(work,roll)
    if(power>.03)flow(i,dt,FX_RATE.dust*power*trail,()=>emit('dust',X,ground(X,Z)+.18,Z,{vx:vx*.3,vz:vz*.3,spread:.6,power:.55+.45*power}))
    return
   }
   if(slide.spin>.15){
    // Wheelspin throws smoke backwards; it boils out of the arch beside the car, not under it.
    const out=Math.sign(c.r),px=X-.24*out*w-.15*u,pz=Z+.24*out*u-.15*w
    const held=burning&&c.f>0
    flow(i,dt,FX_RATE.burnout*slide.spin*(held?stage.rate:1),()=>{scorch=held?stage:null;emit('burnout',px,ground(X,Z)+.2,pz,{vx:vx*.3-u*1.5-w*out*.75,vz:vz*.3-w*1.5+u*out*.75,spread:.6,floor:ground(X,Z),power:held?1:.6+.4*slide.spin});scorch=null})
    return
   }
   const work=max(slide.lock,slide.side*.8,c.abs&&speed>6?.4:0)
   if(work>.08)flow(i,dt,FX_RATE.tyre*work*trail,()=>emit('tyre',X,ground(X,Z)+.2,Z,{vx:vx*.35,vz:vz*.35,spread:.45,power:.45+.55*work}))
  })
  // Metal on the road: hanging panels, bare hubs. Sparks trail behind, close to the ground.
  state.scrapes?.forEach((s,i)=>{
   if(i>5)return
   if(s.part==='hub'){
    // Sparks leave at road speed relative to the car, so the jet stands far behind it.
    flow(5+i,dt,FX_RATE.hub*s.power,()=>emit('hub',s.x,s.y+.04,s.z,{vx:s.vx*.22,vy:.9+2.8*random()*s.power,vz:s.vz*.22,spread:1.3,floor:s.y+.03,power:.7+.3*random()}))
    return
   }
   const plastic=s.part==='plastic'
   if(plastic)flow(5+i,dt,FX_RATE.crumb*s.power,()=>emit('crumb',s.x,s.y+.04,s.z,{vx:s.vx*.55,vy:.3+.8*random(),vz:s.vz*.55,spread:.6,floor:s.y+.02,power:.6+.4*random()}))
   flow(11+i,dt,(plastic?FX_RATE.plasticEmber:FX_RATE.ember)*s.power,()=>emit('ember',s.x,s.y+.04,s.z,{vx:s.vx*.7,vy:.4+1.1*random()*s.power,vz:s.vz*.7,spread:.7,floor:s.y+.03,power:.55+.45*random()}))
  })
  // Under the nose: refrigerant in a short jet, and warm puffs of coolant when nothing blows them away.
  if(gas>0)flow(17,dt,FX_RATE.gas*min(1,gas),()=>{
   const r=(random()-.5)*.5
   // Moving, the airflow splits the jet around the bumper and leaves it behind.
   const blown=min(1,speed/8),keep=.8-.5*blown,jet=2.2*(1-blown),out=Math.sign(r||1)*speed*.16
   emit('gas',x+2.05*u-r*w,state.y+.34,z+2.05*w+r*u,{vx:vx*keep+u*jet-w*out,vy:-.5+.7*blown,vz:vz*keep+w*jet+u*out,spread:1.3,floor:ground(x,z)+.17,power:.6+.4*random()})
  })
  if(vapour>0&&speed<1.2)flow(18,dt,FX_RATE.vapour*vapour,()=>{
   const r=(random()-.5)*.7
   emit('vapour',x+2.1*u-r*w,state.y+.25,z+2.1*w+r*u,{vx:u*.25,vy:.2,vz:w*.25,spread:.18,floor:ground(x,z)+.17,power:.7+.3*random()})
  })
  // Fine spray under the floor and behind the bumper; mist[name] = how strongly that circuit leaks.
  if(mist&&speed>3&&!state.airborne&&!state.attitude)for(let i=0;i<MIST.length;i++){
   const [name,type,at]=MIST[i],much=mist[name]
   if(much>0)flow(19+i,dt,FX_RATE.mist*much*min(1,(speed-3)/11),()=>{
    const tail=random()<.6,f=tail?-2.15-random()*.35:1-random()*2.6,out=(random()-.5)*2
    const r=at*.6+out*(tail?.55:.8),push=out*(.5+speed*.07)
    emit(type,x+f*u-r*w,ground(x,z)+.17+(tail?.1+.16*random():.05),z+f*w+r*u,{vx:vx*.5-w*push,vy:tail?.5+.5*random():.15,vz:vz*.5+u*push,spread:.5,floor:ground(x,z)+.17,power:.5+.5*random()})
   })
  }
  if(steam>0&&!state.attitude)flow(4,dt,FX_RATE.steam*(.35+.65*steam)*trail,()=>{
   const r=(random()-.5)*.8
   // Slow car: rises almost straight up, nudged towards the windscreen.
   const slow=speed<WIND.from,drift=slow?1:.35
   emit('steam',x+1.75*u-r*w,state.y+.92,z+1.75*w+r*u,{vx:vx*drift-(slow?.25*u:0),vy:slow?.7:.1,vz:vz*drift-(slow?.25*w:0),spread:slow?.25:.12,power:.75+.25*steam})
  })
 }
 /** Sparks fan out from the struck corner and keep part of the car's motion. */
 function impact(hit,state){
  if(hit.kind==='landing'||hit.energy<.08)return
  const {x,z,a}=state,u=cos(a),w=sin(a),end=abs(hit.f)>=abs(hit.r)
  const f=hit.along??(end?2.1*Math.sign(hit.f):hit.f*1.6),r=hit.side??(end?hit.r*.7:.88*Math.sign(hit.r))
  const X=x+f*u-r*w,Z=z+f*w+r*u,Y=state.y+(hit.kind==='roof'?.15:min(.9,max(.35,hit.height??.6)))
  const vx=(state.vx||0)*.5,vz=(state.vz||0)*.5,kick=1.5+3.5*hit.energy
  const ox=(hit.f*u-hit.r*w)*-kick,oz=(hit.f*w+hit.r*u)*-kick
  const n=Math.round((5+18*hit.energy)*share)
  for(let i=0;i<n;i++)emit('spark',X,Y,Z,{vx:vx+ox,vy:.8+2.4*random(),vz:vz+oz,spread:1.4+2*hit.energy,power:.7+.3*random()})
  if(hit.energy>.35)for(let i=0;i<n/3;i++)emit('glass',X,Y+.15,Z,{vx,vy:1.2,vz,spread:1.4})
 }
 /** light = scene brightness; smoke is unlit and would otherwise glow at night. */
 function update(dt,cam,light=1){
  clock+=dt
  const bx=.9+.5*sin(clock*.31),bz=.5*sin(clock*.23+1)
  let n=0
  for(const p of pool){
   if(p.age>=1)continue
   p.age+=dt/p.span
   if(p.age>=1)continue
   const {spec,from,to}=p.look,damp=exp(-spec.drag*dt)
   p.vx=p.vx*damp+bx*spec.wind*dt;p.vz=p.vz*damp+bz*spec.wind*dt;p.vy=p.vy*damp+spec.rise*dt
   p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt
   if(p.y<p.floor){p.y=p.floor;p.vy=abs(p.vy)*.45}
   let width=p.size*(1+spec.grow*p.age),fade=1
   if(spec.aero){
    if(air.on&&air.speed>=WIND.from)fade=stream(p,dt,width/2)
    if(p.age>=1)continue
    // Never a veil in front of the lens.
    const near=Math.hypot(p.x-cam.position.x,p.y-cam.position.y,p.z-cam.position.z)
    fade*=min(1,max(0,(near-1.6)/2.4))
   }
   // Thick smoke clears in front of the lens too, so a burnout never blinds the driver.
   if(p.thick)fade*=min(1,max(0,(Math.hypot(p.x-cam.position.x,p.y-cam.position.y,p.z-cam.position.z)-width*.35-.6)/2))
   // Smoke sits on the road: a puff sunk into it would show a hard edge.
   dummy.position.set(p.x,spec.glow?p.y:max(p.y,p.floor+width*.4),p.z);dummy.quaternion.copy(cam.quaternion)
   dummy.scale.setScalar(width);dummy.updateMatrix()
   const k=n*4,t=p.age,shade=spec.glow?1:light
   // Char darkens a puff towards smoky blue-black; it is darkest near the tyre.
   const c=p.char*(1-.45*t)
   paint[k]=((from.r+(to.r-from.r)*t)*(1-c)+charred.r*c)*shade
   paint[k+1]=((from.g+(to.g-from.g)*t)*(1-c)+charred.g*c)*shade
   paint[k+2]=((from.b+(to.b-from.b)*t)*(1-c)+charred.b*c)*shade
   paint[k+3]=p.alpha*p.power*fade*min(1,t*16)*(1-t**(1+1.4*p.thick))**1.3
   mesh.setMatrixAt(n++,dummy.matrix)
  }
  air.on=false // valid for one frame: a parked or hidden car leaves the steam alone
  mesh.count=n;mesh.visible=n>0
  if(n){mesh.instanceMatrix.needsUpdate=true;colors.needsUpdate=true}
  return n
 }
 function clear(){burning=0;for(const p of pool)p.age=1;due.fill(0);mesh.count=0;mesh.visible=false}
 return {emit,drive,impact,update,clear,mesh,paint,capacity,
  dispose(){scene.remove(mesh);mesh.dispose();geometry.dispose();material.dispose();map.dispose()}}
}
