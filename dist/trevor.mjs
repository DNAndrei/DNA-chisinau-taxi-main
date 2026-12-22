// The driver: models/trevor_gta_5.glb. The file has no skeleton and no animations, so the bones,
// their weights and every movement are made here. Model frame: +x his left, y up, +z forwards.
import {readGlb} from './glb.mjs'
const {abs,sin,cos,min,max,exp}=Math
const step=(a,b,v)=>{const t=min(1,max(0,(v-a)/(b-a)));return t*t*(3-2*t)}
export const HEIGHT=1.8
// Joints for a 1.8 m body with the arms held away from the hips: parent, x, y, z.
export const BONES={
 hips:[null,0,.93,0],spine:['hips',0,1.07,0],chest:['spine',0,1.25,0],head:['chest',0,1.50,.01],
 armL:['chest',.195,1.385,0],foreL:['armL',.355,1.155,.01],handL:['foreL',.490,.965,.03],
 armR:['chest',-.195,1.385,0],foreR:['armR',-.355,1.155,.01],handR:['foreR',-.490,.965,.03],
 thighL:['hips',.098,.90,0],shinL:['thighL',.140,.49,-.01],footL:['shinL',.150,.115,-.03],
 thighR:['hips',-.098,.90,0],shinR:['thighR',-.140,.49,-.01],footR:['shinR',-.150,.115,-.03]
}
export const BONE_NAMES=Object.keys(BONES)
/** Moves the vertices so that he is 1.8 m tall, stands on y = 0 and looks along +z. */
export function normalise(parts){
 const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9]
 const each=f=>{for(const p of parts)for(let i=0;i<p.position.length;i+=3)f(p.position,i,p.normal)}
 each((p,i)=>{for(let k=0;k<3;k++){lo[k]=min(lo[k],p[i+k]);hi[k]=max(hi[k],p[i+k])}})
 const scale=HEIGHT/(hi[1]-lo[1]),x=(lo[0]+hi[0])/2
 // Shoes point forwards: compare the soles with the shins.
 let sole=[0,0],shin=[0,0]
 each((p,i)=>{const h=(p[i+1]-lo[1])*scale,s=h<.05?sole:h>.2&&h<.5?shin:null;if(s){s[0]+=p[i+2];s[1]++}})
 const middle=shin[0]/shin[1],turn=sole[0]/sole[1]<middle?-1:1
 each((p,i,n)=>{
  p[i]=turn*(p[i]-x)*scale;p[i+1]=(p[i+1]-lo[1])*scale;p[i+2]=turn*(p[i+2]-middle)*scale-.02
  n[i]*=turn;n[i+2]*=turn
 })
 return {scale,turn}
}
/** Up to four [bone, weight] pairs for a point of the resting body. */
export function weigh(x,y){
 const ax=abs(x),side=x>=0?'L':'R',w={}
 const add=(b,v)=>{if(v>.004)w[b]=(w[b]||0)+v}
 let arm=0
 if(y>1.32)arm=step(.13,.225,ax)*(1-step(1.46,1.5,y))
 else if(y>1.18)arm=step(.178,.232,ax)
 else{const edge=.236+(1.18-y)*.35;arm=step(edge-.02,edge+.02,ax)}
 if(arm){
  const [sx,sy,hx,hy]=[.195,1.385,.49,.965],dx=hx-sx,dy=hy-sy
  const t=((ax-sx)*dx+(y-sy)*dy)/(dx*dx+dy*dy),fore=step(.45,.64,t),hand=step(.95,1.06,t)
  add('arm'+side,arm*(1-fore));add('fore'+side,arm*fore*(1-hand));add('hand'+side,arm*fore*hand)
 }
 const rest=1-arm,leg=rest*(1-step(.82,.97,y))
 if(leg)for(const [s,share] of [['L',step(-.025,.025,x)],['R',1-step(-.025,.025,x)]]){
  const shin=1-step(.42,.56,y),foot=1-step(.08,.15,y),v=leg*share
  add('thigh'+s,v*(1-shin));add('shin'+s,v*shin*(1-foot));add('foot'+s,v*foot)
 }
 const trunk=rest-leg,head=step(1.45,1.53,y),chest=step(1.15,1.33,y),spine=step(.97,1.12,y)
 if(trunk>0){add('head',trunk*head);add('chest',trunk*(1-head)*chest);add('spine',trunk*(1-chest)*spine);add('hips',trunk*(1-spine)*(1-chest))}
 const top=Object.entries(w).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=top.reduce((s,q)=>s+q[1],0)
 return top.map(([b,v])=>[b,v/sum])
}
// Poses: joint -> [x,y,z] rotation, radians. Negative x swings a limb forwards.
const HANG=.47
export function poseOf(name,phase=0,effort=1,out={}){
 for(const b of BONE_NAMES)(out[b]??=[0,0,0]).fill(0)
 out.lift=0
 const set=(b,x=0,y=0,z=0)=>{const q=out[b];q[0]=x;q[1]=y;q[2]=z}
 if(name==='walk'){
  const s=sin(phase),c=cos(phase)
  set('spine',.05*effort,.09*s*effort);set('chest',.03,-.13*s*effort);set('head',-.05)
  for(const [side,k] of [['L',1],['R',-1]]){
   const swing=s*k,raise=max(0,c*k)
   set('thigh'+side,-.50*swing*effort-.12*raise*effort);set('shin'+side,(.10+.95*raise)*effort);set('foot'+side,.16*swing-.14*raise)
   set('arm'+side,.46*swing*effort,0,-k*HANG);set('fore'+side,-.32-.30*effort-.18*max(0,-swing));set('hand'+side,0)
  }
  out.lift=-.025*effort+.03*abs(c)*effort
  return out
 }
 // Standing: breathing and a slow shift of weight, never a T.
 const breath=sin(phase*1.7),sway=sin(phase*.55)
 set('spine',.015*breath,.02*sway,.012*sway);set('chest',-.02*breath);set('head',.03+.015*breath,.10*sin(phase*.37))
 for(const [s,k] of [['L',1],['R',-1]]){
  set('arm'+s,.05+.015*breath,0,-k*(HANG+.01*breath));set('fore'+s,-.22,0,0);set('thigh'+s,0,0,-k*.012);set('shin'+s,.03)
 }
 return out
}
/** Builds the skinned model. `bitmap` turns {mime, bytes} into something a texture accepts. */
export async function createTrevor(T,buffer,bitmap=i=>createImageBitmap(new Blob([i.bytes],{type:i.mime}),{premultiplyAlpha:'none',colorSpaceConversion:'none'})){
 const {json,parts,images}=readGlb(buffer)
 normalise(parts)
 const pictures=await Promise.all(images.map(bitmap))
 const root=new T.Group(),bones={},list=[]
 root.name='trevor'
 for(const name of BONE_NAMES){
  const [parent,x,y,z]=BONES[name],b=new T.Bone(),from=parent?BONES[parent]:[0,0,0,0]
  b.name=name;b.position.set(x-from[1],y-from[2],z-from[3]);bones[name]=b;list.push(b)
  ;(parent?bones[parent]:root).add(b)
 }
 root.updateMatrixWorld(true)
 const skeleton=new T.Skeleton(list),texture=id=>{
  const t=new T.Texture(pictures[json.textures[id].source]);t.flipY=false;t.colorSpace=T.SRGBColorSpace
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;t.needsUpdate=true
  return t
 }
 for(const p of parts){
  const g=new T.BufferGeometry(),n=p.position.length/3,index=new Uint16Array(n*4),weight=new Float32Array(n*4)
  for(let i=0;i<n;i++)weigh(p.position[3*i],p.position[3*i+1]).forEach(([b,v],k)=>{index[4*i+k]=BONE_NAMES.indexOf(b);weight[4*i+k]=v})
  g.setAttribute('position',new T.BufferAttribute(p.position,3));g.setAttribute('normal',new T.BufferAttribute(p.normal,3))
  g.setAttribute('uv',new T.BufferAttribute(p.uv,2))
  g.setAttribute('skinIndex',new T.BufferAttribute(index,4));g.setAttribute('skinWeight',new T.BufferAttribute(weight,4))
  if(p.index)g.setIndex(new T.BufferAttribute(p.index,1))
  const base=p.material.pbrMetallicRoughness?.baseColorTexture,blend=p.material.alphaMode==='BLEND'
  const mat=new T.MeshStandardMaterial({map:base?texture(base.index):null,roughness:.86,metalness:0,side:T.DoubleSide,transparent:blend,alphaTest:blend?.05:0,depthWrite:!blend})
  const o=new T.SkinnedMesh(g,mat)
  o.castShadow=!blend;o.receiveShadow=true;o.frustumCulled=false
  root.add(o);o.bind(skeleton,root.matrixWorld)
 }
 const target={},rest=BONES.hips[2],state=Object.fromEntries(BONE_NAMES.map(b=>[b,[0,0,0]]))
 let first=true
 return {root,bones,
  /** Eases every joint towards a pose. In the car driver-rig.mjs takes over from here. */
  pose(name,phase,dt,effort=1){
   poseOf(name,phase,effort,target)
   const k=first?1:1-exp(-dt*14)
   first=false
   for(const b of BONE_NAMES){
    const q=target[b],r=state[b]
    for(let i=0;i<3;i++)r[i]+=(q[i]-r[i])*k
    bones[b].rotation.set(r[0],r[1],r[2])
   }
   bones.hips.position.y=rest+target.lift
  }}
}
