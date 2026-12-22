// Bits 0/1 front left/right, 2/3 rear left/right, in vehicle space.
export function lampBit(front,side){return (front?1:4)*(side>0?2:1)}
export function frontPower(mask){return 1-((mask&1)+(mask>>1&1))*.5}
export function taxiFailures(loads,hit,damage){
 if(damage>=1)return 15
 if(hit.kind==='roof'||hit.kind==='landing')return 0
 const side=hit.side??hit.r,along=hit.along??hit.f*1.6
 let mask=0
 for(const end of [-1,1])for(const sign of [-1,1]){
  const bit=lampBit(end>0,sign)
  if(hit.width!=null&&Math.abs(hit.f)>=Math.abs(hit.r)&&Math.abs(.62*sign-side)>hit.width*.5+.15+.23*hit.energy)continue
  const force=Math.max(0,hit.f*end*(.6+.58*side*sign),
   hit.r*sign*Math.min(1,Math.max(0,along*end-.7)))
  loads[bit]=(loads[bit]||0)+force*hit.energy
  if(loads[bit]>=.21)mask|=bit
 }
 return mask
}
export function trafficFailures(c){
 if(!c.dents?.length)return c.brokenLights||0
 let mask=c.brokenLights||0
 for(const {f,r,depth} of c.dents){
  if(depth<.32||Math.abs(f)<1.12)continue
  for(const side of [-1,1]){
   const dist=Math.hypot(Math.abs(f)-1.96,r-side*.6)
   if(dist<.36+depth*.78)mask|=lampBit(f>0,side)
  }
 }
 return c.brokenLights=mask
}

// Loss of electrical power must not shatter intact lenses. Track the
// cumulative local load independently, even after a total shutdown.
export function taxiLampDamage(){
 const loads=[]
 let fractured=0,disabled=0
 return {
  impact(hit,damage){
   fractured|=taxiFailures(loads,hit,0)
   disabled|=damage>=1?15:fractured
  },
  // Local loads only. A total electrical failure cannot break a mount.
  mounts(bit){
   const load=loads[bit]||0
   return load>=.76?0:load>=.34?1:load>=.12?2:3
  },
  get disabled(){return disabled},
  broken(bit){return !!(bit&fractured)},
  reset(){loads.length=0;fractured=disabled=0}
 }
}

// chef.bin packs reflectors, bulbs and bumper paint into one solid mesh.
// Join exact positions across normal seams. Rounding welds the left lamp
// to the painted bumper. Keep each connected component on a single part.
export function splitPriusBumper(position,index,front=true){
 const parent=new Map()
 function root(i){
  while(parent.has(i))i=parent.get(i)
  return i
 }
 const points=new Map()
 for(let n=0;n<index.length;n+=3){
  const first=index[n]
  for(let k=n;k<n+3;k++){
   const j=index[k],i=j*3,key=position[i]+','+position[i+1]+','+position[i+2]
   const a=root(first),b=root(j)
   if(b!==a)parent.set(b,a)
   if(points.has(key)){
    const c=root(points.get(key))
    if(c!==a)parent.set(c,a)
   }else points.set(key,j)
  }
 }
 const groups=new Map()
 for(const i of index){
  const id=root(i)
  if(!groups.has(id))groups.set(id,[])
  groups.get(id).push(i)
 }
 const parts=[[],[],[]]
 for(const group of groups.values()){
  const lamp=group.every(i=>{
   const x=Math.abs(position[i*3]),y=position[i*3+1],z=position[i*3+2]
   if(!front)return x>.56&&x<.81&&y>.72&&y<1.19&&z>1.70&&z<2.12
   return x>.46&&x<.82&&y>.60&&y<.87&&z< -1.5&&z> -2.11
  })
  const bit=lamp?lampBit(true,position[group[0]*3]):0
  for(const i of group)parts[bit].push(i)
 }
 return parts
}

// The two bulbs of each headlamp in the stock housing, for the right side (mirror x for the left).
// low: projector with a lens, towards the wing. high: open reflector, next to the grille.
export const BULBS={
 low:{at:[.667,.715,-1.912],radius:.0295,halo:[.667,.715,-2.045],color:0xcfe0ff},
 high:{at:[.568,.711,-1.956],radius:.0565,halo:[.568,.711,-2.095],color:0xffd48c}
}
/** Light given by each bulb, 0..1. level = supply of the whole lamp, so both flicker as one. */
export function bulbLevels(state,level=1,ready=true,out={}){
 out.low=ready&&state.low?level:0
 out.high=ready&&state.high?level:0
 return out
}
/** Meshes of both bulbs; `side` -1 left, 1 right. They hang from the lamp and follow it when it breaks. */
export function buildBulbs(T,texture,side){
 const make=(name,geometry,map,rough)=>{
  const {at,color}=BULBS[name]
  const mat=new T.MeshStandardMaterial({map,emissiveMap:map,color:0x8d98a3,emissive:color,emissiveIntensity:0,roughness:rough,metalness:.35})
  const o=new T.Mesh(geometry,mat)
  o.position.set(at[0]*side,at[1],at[2]);o.name='bulb-'+name
  o.userData.plain=mat.clone();o.userData.home=o.position.clone()
  return o
 }
 const ring=(c,r,fill)=>{c.beginPath();c.arc(64,64,r,0,7);c.fillStyle=fill;c.fill()}
 // Lens: clear centre, dark cut-off shield in its lower half, bright rim.
 const lens=texture(128,128,c=>{
  c.fillStyle='#1b2026';c.fillRect(0,0,128,128);ring(c,62,'#59636d');ring(c,56,'#f2f6fb')
  const g=c.createRadialGradient(54,46,4,64,64,56);g.addColorStop(0,'#ffffff');g.addColorStop(.55,'#d3dde6');g.addColorStop(1,'#7d8a96')
  ring(c,55,g)
 })
 // Reflector: stepped facets around a small bulb.
 const bowl=texture(128,128,c=>{
  c.fillStyle='#a9b3bc';c.fillRect(0,0,128,128)
  for(let i=0;i<20;i++)for(let j=0;j<4;j++){
   c.beginPath();c.arc(64,64,62-j*13,i*Math.PI/10,(i+1)*Math.PI/10);c.lineTo(64,64)
   c.fillStyle=(i+j)%2?'#c9d2da':'#7f8b96';c.fill()
  }
  ring(c,15,'#4a535c');ring(c,10,'#ffffff')
 })
 const dome=new T.SphereGeometry(BULBS.low.radius,20,8,0,Math.PI*2,0,Math.PI/2).rotateX(-Math.PI/2).scale(1,1,.55)
 // Flat mapping, seen from the front.
 const p=dome.attributes.position,uv=dome.attributes.uv,r=BULBS.low.radius*2
 for(let i=0;i<p.count;i++)uv.setXY(i,.5-p.getX(i)/r,.5+p.getY(i)/r)
 return {low:make('low',dome,lens,.18),high:make('high',new T.CircleGeometry(BULBS.high.radius,28).rotateY(Math.PI),bowl,.3)}
}

// Signal compartments inside the stock lenses, cut by height on the rear lamps and by width on
// the front ones: brake and tail on top, amber indicator, clear reversing light at the bottom.
export const ZONES={brake:[.965,1.165],turn:[.880,.945],reverse:[.765,.860],front:.715}
/** sig = {value: Vector4(tail, brake, reverse, turn)}, each 0..1. Colours skip shading, so sun cannot wash them out. */
export function signalGlass(material,sig,rear){
 const band=([a,b])=>`smoothstep(${a.toFixed(3)}-.006,${a.toFixed(3)}+.006,lampPos.y)*(1.-smoothstep(${b.toFixed(3)}-.006,${b.toFixed(3)}+.006,lampPos.y))`
 material.customProgramCacheKey=()=>rear?'signal-rear':'signal-front'
 material.onBeforeCompile=shader=>{
  shader.uniforms.sig=sig
  shader.vertexShader='varying vec3 lampPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n lampPos=position;')
  shader.fragmentShader='varying vec3 lampPos;uniform vec4 sig;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',rear?`
  float red=${band(ZONES.brake)},amber=${band(ZONES.turn)},clear=${band(ZONES.reverse)};
  float ribs=.86+.14*cos(lampPos.y*420.);
  outgoingLight=mix(outgoingLight,outgoingLight*.5+vec3(.30,.33,.36),clear*.6);
  outgoingLight=mix(outgoingLight,outgoingLight*.5+vec3(.26,.10,.02),amber*.6);
  vec3 tail=vec3(.40,.004,.003)*sig.x*(1.-sig.y)+vec3(1.25,.016,.010)*ribs*sig.y;
  vec3 glow=tail*(red+.35*sig.y*(1.-red)*(1.-clear*sig.z)*(1.-amber*sig.w))+vec3(1.15,1.2,1.3)*clear*sig.z+vec3(1.4,.40,.01)*amber*sig.w;
  float on=clamp(max(max(red*max(sig.x*.8,sig.y),.45*sig.y),max(clear*sig.z,amber*sig.w)),0.,1.);
  outgoingLight=mix(outgoingLight,glow,on);diffuseColor.a=max(diffuseColor.a,on);
  #include <opaque_fragment>`:`
  float amber=smoothstep(${(ZONES.front-.008).toFixed(3)},${(ZONES.front+.008).toFixed(3)},abs(lampPos.x));
  outgoingLight=mix(outgoingLight,outgoingLight*.5+vec3(.36,.13,.02),amber*.55);
  outgoingLight=mix(outgoingLight,vec3(1.5,.42,.01),amber*sig.w);diffuseColor.a=max(diffuseColor.a,amber*max(.55,sig.w));
  #include <opaque_fragment>`)
 }
 return material
}

// Rotate around the inner mounting tab in cab coordinates. Swing the
// outer edge forward while the last fastener carries the lamp's weight.
export function poseHeadlight(group,p){
 const s=p.side,tilt=p.mounts===2?.045:(p.tilt??.26)
 const yaw=p.mounts===2?.06:.60+.4*tilt
 group.rotation.set(0,s*yaw,-s*tilt,'ZYX')
 const x=s*.47,y=.8,z=-2.08
 group.position.set(-x,-y,-z).applyQuaternion(group.quaternion)
 group.position.x+=x
 group.position.y+=y
 group.position.z+=z
}
