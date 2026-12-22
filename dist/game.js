import {kerbsNear,inPoligon} from './proving-ground.mjs'
import {configById} from './calibration.mjs'
import {course,origin,height as courseHeight,paved,padSurface,lanes,roughAt} from './course.mjs'
import {transport,busDoors,seatRows} from './transit.mjs'
import {required,optional,loadData,versioned} from './loader.mjs'
import {createPicker,roadDistance,roadLength} from './orders.mjs'
import {offerPanel} from './offer-panel.mjs'
import {createHUD} from './hud.mjs'
import {createNotices} from './notices.mjs'
import {labPanel,tourPanel,menuPanel} from './panels.mjs'
import {buildCathedral,parkMonument,architecture} from './landmarks.mjs'
import {frontage} from './facades.mjs'
import {eastGeometry,buildEast as buildEastSector} from './city-build.mjs'
const transitData=optional('transit.json',null)
import {setupMenu} from './pause.mjs'
const useJolt=new URLSearchParams(location.search).get('physics')!=='rapier'
const physicsReady=useJolt?import('./jolt/city.mjs').catch(e=>console.warn('Jolt',e)):null

import {hybrid} from './hybrid.mjs'
import {createCameraFeel,createRoadCamera,lookHeading} from './camera-feel.mjs'
import {createSpeedLook,createSpeedPass,PARTS as SPEED_PARTS} from './speed-view.mjs'
import {createLights,createBeams,createContact,installBeam,inBeam,MODE_NAMES} from './lighting-rig.mjs'
import {createDash,createSignals,engineLight,dashGear,powerShare,BOOT} from './dash-cluster.mjs'
import {createSlipLamp} from './aids.mjs'
import {createCruise,nextDrive,DRIVE_MODES,FUEL} from './drivetrain-ecvt.mjs'
import {DOOR,createDoor,nearDoor} from './doors.mjs'
import {createTrevor,BONES} from './trevor.mjs'
import {buildBrakes,followWheel} from './brake-parts.mjs'
import {buildCockpit,createRig,movePose,STAND,TIMES,POINTS,RATIO} from './driver-rig.mjs'
import {createTyres} from './tyre-mesh.mjs'
import {clampMarker,offerPoint,pulse,OFFER} from './map-marker.mjs'
import {insideCity} from './city-limits.mjs'
import {controlsHelp} from './controls-help.mjs'
import {VIEWS,MOUNTED,FOLLOW,nextView,damper} from './camera-views.mjs'
import {createLeaks,createStains,FLUID_NAMES} from './fluids.mjs'
import {HATCH,createHatch,nearHatch,loadBay} from './hatch.mjs'
import {mirrorParts,MIRROR} from './prius-mirror.mjs'
installBeam(T.ShaderChunk)
import {createFx} from './fx.mjs'
import {roadAudio} from './road-audio.mjs'
import {createSettings} from './settings.mjs'
import {fareFor,loadDriver,saveDriver,newEvaluation,addLoss,scoreOf,recordScore} from './economy.mjs'
import * as T from './three.module.min.js'
const $=id=>document.getElementById(id),D=await required('city.json'),{sin,cos,hypot,atan2,min,max,abs,floor,PI}=Math,clamp=(v,l,h)=>min(h,max(l,v))
const hud=createHUD(),notices=createNotices(),lab=labPanel(),tour=tourPanel(),menuUI=menuPanel()
let seed=172,rand=()=> (seed=seed*16807%2147483647)/2147483647,pick=a=>a[floor(rand()*a.length)]
const [bridges,E,heights,jobs,[cityRules,outerRules,signals],dispatch,...chunksData]=await Promise.all([
 required('bridges.json'),required('ciocana.json'),required('relief.bin',{kind:'binary'}),
 required('fares.json'),required('rules.json'),optional('dispatch.json',{}),
 ...[0,1,2,3].map(i=>required('blocks'+i+'.json'))])
E.h=new Uint16Array(heights)
import {prepareMihai,approachHeight} from './mihai.mjs'
function H(x,z){
 const h=terrainHeight(x,z)
 return x> -35&&x<95&&z> -2090&&z< -1960?approachHeight(x,z,h,terrainHeight):h
}
function terrainHeight(x,z){
 if(x>origin-1000)return courseHeight(x,z)
 let blend=clamp((max(abs(x),abs(z))-890)/90,0,1)
 if(!blend)return centerHeight(x,z)
 let u=clamp((x-E.x0)/20,0,E.cols-1.001),v=clamp((z-E.z0)/20,0,E.rows-1.001),i=floor(v)*E.cols+floor(u)
 let row=j=>E.h[j]*(1-u%1)+E.h[j+1]*(u%1)
 let height=.1*((1-v%1)*row(i)+(v%1)*row(i+E.cols))
 return blend===1?height:blend*height+(1-blend)*centerHeight(x,z)
}
function centerHeight(x,z){let a=clamp(x/10+100,0,199.99),b=clamp(z/10+100,0,199.99),i=floor(a)+201*floor(b),u=a%1,v=b%1,h=D.h;return ((1-v)*(h[i]*(1-u)+h[i+1]*u)+v*(h[i+201]*(1-u)+h[i+202]*u))*.1}
const scene=new T.Scene,cam=new T.PerspectiveCamera(60,1,.08,800),renderer=document.createElement('canvas').getContext('webgl2')?new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'}):software()
renderer.domElement.id='world';document.body.prepend(renderer.domElement)
let store
try{store=createSettings(localStorage)}catch{store=createSettings(null)}
let quality=store.get('graphics')
let fx=renderer.isWebGLRenderer?createFx(T,scene,quality):null,stains=fx&&createStains(T,scene,quality)
function setQuality(q){
 quality=q;lastEastX=Infinity;lastGardenX=1e5;lastShade=-1e5
 if(renderer.isWebGLRenderer){renderer.shadowMap.enabled=q!=='eco';fx.dispose();fx=createFx(T,scene,q);stains.dispose();stains=createStains(T,scene,q)}
 store.set('graphics',q)
 $('graphics').value=q;resize()
}
$('graphics').value=quality
$('graphics').onchange=e=>setQuality(e.target.value)

function resize(){cam.aspect=innerWidth/innerHeight;cam.fov=cam.aspect<1?75:59;cam.updateProjectionMatrix();renderer.setPixelRatio(min(devicePixelRatio,quality==='eco'?1:quality==='high'?1.85:1.35,(quality==='eco'?950:1550)/max(innerWidth,innerHeight)));renderer.setSize(innerWidth,innerHeight)}
onresize=resize;resize()
const hours=[
 // horizon, zenith, ambient sky, ground, intensity, key, intensity, direction, dusk factor, palette for CPU
 [0xc3dced,0x418ec5,0xcce6ff,0xae9d8b,1.96,0xffe2ae,3.05,[-.96,.79,.43],0,[1,.99,.96]],
 [0xffaa78,0x434a94,0xced3ff,0xb79eaf,1.66,0xff8945,3.3,[-.82,.33,.51],.46,[.94,.7,.63]],
 [0x273c60,0x070d26,0x95baff,0x586299,.95,0xb2cdff,.43,[.6,.8,-.4],1,[.31,.41,.59]]
]
let hour=0,lastShade=-1e5
const ambientSky=new T.HemisphereLight(),sun=new T.DirectionalLight()
const lighting={submerged:{value:0},horizon:{value:new T.Color()},zenith:{value:new T.Color()},solar:{value:new T.Vector3()},twilight:{value:0}}
const photos=await Promise.all(['day','dusk'].map(async name=>{
 try{const t=await new T.TextureLoader().loadAsync(versioned('sky-'+name+'.webp'));t.colorSpace=T.SRGBColorSpace;t.wrapS=T.RepeatWrapping;return t}catch{return null}
}))
lighting.pano={value:photos[0]}
lighting.mixSky={value:0}
const skySample=`
uniform sampler2D pano;
uniform float mixSky;
vec3 skySample(vec3 d,vec3 fallback){
 if(mixSky<.01)return fallback;
 vec2 uv=vec2(.5+atan(d.z,d.x)*.15915494,asin(clamp(d.y,0.,1.))*.63661977);
 return mix(fallback,texture2D(pano,uv).rgb,mixSky*smoothstep(-.012,.09,d.y));
}`
const sky=new T.Mesh(new T.SphereGeometry(640,32,24),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:lighting,
 vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`${skySample}
varying vec3 v;
 uniform vec3 horizon,zenith,solar;
 uniform float twilight,submerged;
 void main(){
 vec3 d=normalize(v);
 float h=clamp(d.y*1.65,0.,1.);
 vec3 skyColor=mix(horizon,zenith,pow(h,.78));
 vec2 a=d.xz/(abs(d.y)+.08);
 float w=sin(a.x*2.+sin(a.y*3.))+sin(a.y*2.7+.6*sin(5.*a.x))+.37*sin(7.*a.y+sin(7.*a.x))+.13*cos(19.*a.x-8.*a.y);
 skyColor=mix(skyColor,horizon,.74*smoothstep(.34,2.3,w)*smoothstep(.04,.26,d.y));
 float q=max(0.,dot(d,solar));
 vec3 radiance=mix(vec3(1.,.61,.22),vec3(.39,.55,1.),step(.9,twilight));
 skyColor+=radiance*(pow(q,16.)*(.46-.38*twilight)+pow(q,370.)*.55+smoothstep(.99963,.99977,q)*2.);
 gl_FragColor=vec4(mix(skySample(d,skyColor),vec3(.007,.124,.18),submerged),1.);
 #include <colorspace_fragment>
 }`
}))
scene.add(sky,ambientSky,sun,sun.target)
const smallScreen=Math.min(innerWidth,innerHeight)<650
if(renderer.isWebGLRenderer){
 renderer.shadowMap.enabled=quality!=='eco'
 renderer.shadowMap.autoUpdate=false
 renderer.shadowMap.type=T.PCFSoftShadowMap
 sun.castShadow=true
 sun.shadow.mapSize.setScalar(smallScreen?768:1536)
 let r=smallScreen?49:71
 Object.assign(sun.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:1,far:340})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.bias=-.00032;sun.shadow.normalBias=.105
}
import {BULBS,buildBulbs,bulbLevels,poseHeadlight,splitPriusBumper,signalGlass,lampBit,frontPower,taxiLampDamage,trafficFailures} from './lamps.mjs'
const taxiLamps=[],lampDamage=taxiLampDamage()
const lights=createLights(),blinkers=createSignals()
// One damaged supply per corner; its level drives the lens, the halo and the beam together.
const LAMP_BITS=[1,2,4,8],contactOf=new Map(LAMP_BITS.map(bit=>[bit,createContact()]))
// Reused every frame, so the lights allocate nothing.
const lightInput={hour:0,speed:0,vehicle:false,posts:0,flash:false,parked:false},signalInput={damage:0}
// A short tap still gives a visible flash.
let flashTime=0
// START / STOP. booting = seconds of the lamp check left before READY.
let ready=true,booting=0
const bulbLight={low:0,high:0}
const lampSites=new Map()
function luminaire(owner,X,Y,Z,s=null){
 if(!lampSites.has(owner))lampSites.set(owner,[])
 lampSites.get(owner).push({X,Y,Z,s})
}
// Without READY only the position lights stay on.
function lightsOn(){return lights.state.on&&ready}
function switchLights(){
 const mode=lights.cycle()
 syncLights()
 toast(MODE_NAMES[mode])
}
// Vehicles and lit lamp posts ahead, for the automatic main beam. A few checks a second are enough.
const ahead={vehicle:false,posts:0,due:0}
function lookAhead(dt){
 if((ahead.due-=dt)>0)return
 ahead.due=.1;ahead.vehicle=false;ahead.posts=0
 const u=cos(a),w=sin(a)
 for(const c of collision?collision.targets:fleet)if(abs((c.level||0)-level)<4&&inBeam(c.x-x,c.z-z,u,w)){ahead.vehicle=true;break}
 if(!testing())for(const list of lampSites.values())for(const s of list){
  const dx=s.X-x,dz=s.Z-z,f=dx*u+dz*w
  if(f>0&&f<60&&abs(dz*u-dx*w)<14)ahead.posts++
 }
}
function lightControl(dt){
 lookAhead(dt)
 const i=lightInput
 i.hour=hour;i.speed=abs(v);i.vehicle=ahead.vehicle;i.posts=ahead.posts;i.flash=!!keys.KeyE||beamHeld||(flashTime-=dt)>0;i.parked=!!parked||!!parkView
 lights.step(dt,i)
 signalInput.damage=car?.state.damage||0
 blinkers.step(dt,signalInput)
}
// A single dynamic mesh for pools of light, plus camera-facing halos.
function nightBatch(){
 const g=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(15000*3),3),rgb=new T.BufferAttribute(new Float32Array(15000*3),3)
 g.setAttribute('position',pos);g.setAttribute('color',rgb)
 const idx=[]
 for(let i=0;i<15000;i+=4)idx.push(i,i+1,i+2,i,i+2,i+3)
 g.setIndex(idx)
 const light=new T.Mesh(g,new T.MeshBasicMaterial({transparent:true,blending:T.AdditiveBlending,vertexColors:true,side:T.DoubleSide,depthWrite:false,fog:false}))
 light.frustumCulled=false;light.renderOrder=4;scene.add(light)
 const glow=texture(64,64,c=>{
 const grad=c.createRadialGradient(32,32,0,32,32,32)
 for(const [t,a] of [[0,1],[.085,.99],[.16,.33],[.4,.1],[1,0]])grad.addColorStop(t,'rgba(255,255,255,'+a+')')
 c.fillStyle=grad;c.fillRect(0,0,64,64)
 })
 const halos=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false}),256)
 halos.frustumCulled=false;halos.renderOrder=5;scene.add(halos)
 const dummy=new T.Object3D,coolBulb=new T.Color(BULBS.low.color),warmBulb=new T.Color(BULBS.high.color),warm=new T.Color(0xffcc81),white=new T.Color(0xfff6df),shade=new T.Color(),spot=new T.Vector3()
 function halo(X,Y,Z,size,color){
 if(halos.count>=256)return
 dummy.position.set(X,Y,Z);dummy.quaternion.copy(cam.quaternion);dummy.scale.setScalar(size);dummy.updateMatrix()
 halos.setMatrixAt(halos.count,dummy.matrix);halos.setColorAt(halos.count++,color)
 }
 let n=0
 function pool(X,Z,u,w,s,beam,power,level=0,reach=19){
 const steps=beam?8:6
 if(n+steps*steps*4>pos.count)return
 const color=beam?white:warm
 function point(i,j){
 const t=i/steps,r=j*2/steps-1
 const f=beam?2+t*reach:(t-.5)*18,b=r*(beam?1.32+t*5:9)
 const px=X+u*f-w*b,pz=Z+w*f+u*b
 const y=H(px,pz)+(s?.profile?lift(s,(px-s.a[0])*s.u+(pz-s.a[1])*s.v,px,pz):level)+.235
 const k=power*(beam?min(1,t*9)*(1-t)**2*(1-r*r)**2:max(0,1-(2*t-1)**2-r*r)**2)
 pos.setXYZ(n,px,y,pz);rgb.setXYZ(n++,k*color.r,k*color.g,k*color.b)
 }
 for(let i=0;i<steps;i++)for(let j=0;j<steps;j++){
 point(i,j);point(i+1,j);point(i+1,j+1);point(i,j+1)
 }
 }
 return ()=>{
 n=0;halos.count=0
 if(hour){
 const night=hour===2?1:.48,items=[]
 for(const list of lampSites.values())for(const site of list){
 const {X,Y,Z}=site,d=(X-cam.position.x)**2+(Z-cam.position.z)**2
 if(d<155**2)items.push({site,d})
 }
 items.sort((a,b)=>a.d-b.d)
 for(const {site:{X,Y,Z,s}} of items)halo(X,Y-.13,Z,3.8,warm)
 for(const c of fleet){
 if(hypot(c.x-x,c.z-z)>130)continue
 for(const sign of [-1,1]){
 if(trafficFailures(c)&lampBit(true,sign))continue
 const [h,r]=c.bus?[.73,.91]:lenses[c.model??0][1],f=c.bus?6:[1.96,1.95,2.025,2.04,2,1.95,1.96][c.model??0]
 const X=c.x+c.u*f-sign*c.w*r,Z=c.z+c.w*f+sign*c.u*r
 halo(X,H(X,Z)+c.level+.16+h,Z,1.6,white)
 }
 const power=frontPower(c.brokenLights||0),shift=power===.5?((c.brokenLights&1) ? .58 : -.58):0
 if(power)pool(c.x-c.w*shift,c.z+c.u*shift,c.u,c.w,c.edge[2],true,.42*night*power,c.level)
 }
 for(const {site:{X,Z,s}} of items.slice(0,quality==='eco'?23:54))pool(X,Z,1,0,s,false,.35*night)
 }
 if(cab.visible)for(const {part,bit,center,inner,rear,sig} of taxiLamps){
  if(!center||lampDamage.disabled&bit)continue
  const p=part.localToWorld(spot.copy(center)),level=contactOf.get(bit).state.level
  if(!rear){
   bulbLevels(lights.state,level,ready,bulbLight)
   // Drawn a little towards the camera: the curved bumper would cut a hard edge into the glow.
   const glow=(at,size,tint)=>{
    const q=part.localToWorld(spot.copy(at)),dx=cam.position.x-q.x,dy=cam.position.y-q.y,dz=cam.position.z-q.z
    const near=dx*cos(a)+dz*sin(a)>0?.5/max(1,hypot(dx,dy,dz)):0
    halo(q.x+dx*near,q.y+dy*near,q.z+dz*near,size*(.4+.6*level),shade.copy(tint).multiplyScalar(level))
   }
   if(bulbLight.low>.03)glow(center,1.15,coolBulb)
   if(bulbLight.high>.03)glow(inner,1.6,warmBulb)
   continue
  }
  // Red bloom: a faint aura by day, a strong halo at night.
  const s=sig.value,red=s.y+.22*s.x*(1-s.y),dark=[.42,.7,1][hour]
  if(red>.02)halo(p.x,p.y+.12,p.z,[.95,1.5,2.1][hour]*(.55+.45*s.y),shade.setRGB(1.1,.03,.02).multiplyScalar(red*dark))
  if(s.z>.02)halo(p.x,p.y-.13,p.z,[.6,1,1.5][hour],shade.setRGB(.9,.95,1).multiplyScalar(s.z*dark))
  if(s.z>.02&&hour)pool(p.x+2*cos(a),p.z+2*sin(a),-cos(a),-sin(a),currentDeck?.profile?currentDeck:null,true,.3*s.z*(hour===2?1:.6),0,7)
 }
 g.setDrawRange(0,n*1.5);light.visible=n>0;halos.visible=halos.count>0
 if(n){pos.needsUpdate=true;rgb.needsUpdate=true}
 if(halos.count){halos.instanceMatrix.needsUpdate=true;halos.instanceColor.needsUpdate=true}
 }
}

function setHour(i){
 hour=i;lastGardenX=1e5
 lighting.pano.value=photos[i]||photos[0]
 lighting.mixSky.value=photos[i]?(i===0?.92:.62):0
 let [low,high,upper,lower,ambient,key,power,dir,tw]=hours[i]
 lighting.horizon.value.set(low);lighting.zenith.value.set(high)
 lighting.solar.value.set(...dir).normalize();lighting.twilight.value=tw
 scene.fog=new T.FogExp2(low,[.00305,.00435,.0052][i])
 ambientSky.color.set(upper);ambientSky.groundColor.set(lower);ambientSky.intensity=ambient
 sun.color.set(key);sun.intensity=power
 lastShade=-1e5
 for(let j=0;j<3;j++)$('hour'+j).setAttribute('aria-pressed',String(j===i))
 store.set('hour',i)
}
const beamPair=createBeams(T,scene),lampAt=new T.Vector3(),lampDir=new T.Vector3(),lampUp=new T.Vector3()
let mainBeam=0,lastBeam=0
function lightFrame(t){
 // A flash is a bulb switched on, not a lens moving: no fade in.
 mainBeam=lights.state.flash?1:mainBeam+((lights.state.high?1:0)-mainBeam)*(1-Math.exp(-min(.1,(t-lastBeam)/1000)*18));lastBeam=t
 // Each beam leaves its own lamp, so a lamp hanging on one clip throws a crooked, swinging beam.
 for(const {part,bit,center,finish} of taxiLamps){
  if(finish!=='beam')continue
  const on=lightsOn()&&cab.visible&&!(lampDamage.disabled&bit)?contactOf.get(bit).state.level:0
  if(on){
   part.localToWorld(lampAt.copy(center))
   lampDir.set(0,0,-1).transformDirection(part.matrixWorld);lampUp.set(0,1,0).transformDirection(part.matrixWorld)
  }
  beamPair.aim(bit-1,lampAt,lampDir,lampUp,on*[1.4,8,15][hour],mainBeam,lights.state.low)
 }
 nightUpdate()
 if(t-lastShade<(smallScreen?185:110))return
 if(lastShade>0&&cam.position.distanceToSquared(sun.target.position)<18)return
 lastShade=t
 let p=sun.target.position
 p.set(Math.round(cam.position.x/6)*6,Math.round(cam.position.y/4)*4,Math.round(cam.position.z/6)*6)
 sun.position.copy(p).addScaledVector(lighting.solar.value,170)
 if(renderer.isWebGLRenderer)renderer.shadowMap.needsUpdate=true
}
// Shared flat walls, streets and window atlases. World-space grain and sky
// reflection keep the texture budget fixed as new neighbourhoods stream in.
function cityMaterial(m){
 let facade=m!==flat&&m!==road&&m!==paving&&m!==lawn
 m.customProgramCacheKey=()=>facade?'building-v1':'street-v1'
 m.onBeforeCompile=shader=>{
 Object.assign(shader.uniforms,lighting)
 shader.vertexShader='varying vec3 townPos;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n townPos=(modelMatrix*vec4(transformed,1.)).xyz;')
 shader.fragmentShader='varying vec3 townPos; uniform sampler2D occlusion;uniform float twilight;uniform vec3 horizon,zenith;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
 vec3 viewDir=normalize(townPos-cameraPosition);
 vec3 wn=inverseTransformDirection(normal,viewMatrix);
 vec2 uvOcc=vec2(.5)+townPos.xz*vec2(1.,-1.)/1024.;
 float occ=texture2D(occlusion,uvOcc).r;
 outgoingLight*=mix(1.,occ,smoothstep(.7,.95,abs(wn.y))*(1.-smoothstep(.46,.5,max(abs(uvOcc.x-.5),abs(uvOcc.y-.5)))));
 ${facade?`
 vec3 base=diffuseColor.rgb;
 float glassMask=smoothstep(.011,.05,base.b-base.r)*smoothstep(.004,.03,base.g-base.r);
 vec3 ray=reflect(viewDir,wn);
 float shine=pow(max(0.,1.-abs(dot(viewDir,wn))),3.);
 vec3 reflection=mix(horizon,zenith,clamp(.24+ray.y*1.9,0.,1.));
 vec2 room=vec2((townPos.x+townPos.z)*.304,townPos.y*.31);
 vec2 pane=floor(room);
 vec2 parallax=vec2(dot(viewDir,vec3(-wn.z,0.,wn.x)),viewDir.y)/max(.4,abs(dot(wn,viewDir)));
 vec2 back=fract(room+parallax*.19);
 float reveal=smoothstep(.04,.2,min(back.x,1.-back.x));
 float blinds=smoothstep(.35,.39,back.y)*(.8+.2*cos(back.y*76.));
 float nearWindow=glassMask*(1.-smoothstep(32.,94.,length(cameraPosition-townPos)));
 outgoingLight=mix(outgoingLight,outgoingLight*(.52+.46*reveal)+vec3(.039,.032,.024)*blinds,nearWindow);
 float occupied=step(.64,fract(dot(pane,vec2(.61803,.38197))+pane.x*pane.y*.013));
 vec3 warm=vec3(1.,.53,.18)*(.42+base.g);
 outgoingLight+=glassMask*(reflection*(.12+shine*.37)+warm*occupied*twilight*(.35+.65*reveal));
 float grit=fract(52.982*fract(dot(floor(townPos.xy*13.+townPos.zy*9.),vec2(.06711,.005837))));
 outgoingLight*=1.+(grit-.5)*.135*(1.-smoothstep(6.,32.,length(townPos-cameraPosition)));
 ` : ''}
 #include <opaque_fragment>`)
 }
 return m
}
function texture(w,h,draw){let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t}
// Broad sky reflections with finer wind ripples near the shore.
const waterMat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
waterMat.userData.lit=true
waterMat.transparent=true;waterMat.opacity=.68;waterMat.depthWrite=false
const depthTint=document.createElement('div')
depthTint.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:1;background:radial-gradient(ellipse at center,#007b891c,#003744bc);opacity:0'
document.body.append(depthTint)
const bubbles=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({color:0xb8ffff,transparent:true,opacity:.48,depthWrite:false}),38)
bubbles.frustumCulled=false;scene.add(bubbles)
function waterView(t){
 const sub=clamp((H(cam.position.x,cam.position.z)-cam.position.y+.12)*2,0,1)*clamp(bedDepth(cam.position.x,cam.position.z),0,1)
 lighting.submerged.value=sub
 depthTint.style.opacity=String(sub)
 scene.fog.color.set(hours[hour][0]).lerp(seaColor,sub)
 scene.fog.density=[.00305,.00435,.0052][hour]+sub*.059
 const depth=H(x,z)-cab.position.y
 bubbles.visible=cab.visible&&depth>.19
 if(!bubbles.visible)return
 bubbles.count=0
 for(let i=0;i<38;i++){
 const h=(t*.0011+i*.617)%3.9
 if(h>depth)continue
 const r=.022+.013*sin(i*61+h)
 bubblePose.position.set(x+sin(i*92)*.91+h*.16, cab.position.y+h,z+cos(i*53)*1.59)
 bubblePose.scale.setScalar(r);bubblePose.updateMatrix()
 bubbles.setMatrixAt(bubbles.count++,bubblePose.matrix)
 }
 bubbles.instanceMatrix.needsUpdate=true
}
const seaColor=new T.Color(0x146278),bubblePose=new T.Object3D
const rippleClock={value:0}
waterMat.onBeforeCompile=shader=>{
 Object.assign(shader.uniforms,lighting,{ripples:rippleClock})
 shader.vertexShader='varying vec3 lakeP;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n lakeP=position;')
 shader.fragmentShader=skySample+'\nvarying vec3 lakeP;uniform vec3 horizon,zenith,solar;uniform float ripples;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
 vec3 eye=normalize(cameraPosition-lakeP);
 vec2 p=lakeP.xz;
 float waves=sin(dot(p,vec2(2.2,6.8))+ripples)+.52*sin(dot(p,vec2(-3.1,14.4))-ripples*1.6)+.22*sin(p.x*11.+p.y*36.+ripples);
 float fade=1.-smoothstep(8.,65.,length(cameraPosition-lakeP));
 float swell=sin(.94*p.y+sin(.66*p.x)+ripples*.63)*.018;
 vec3 n=normalize(vec3(.03*sin(p.x*4.+ripples)*fade,1.,waves*.031*fade+swell));
 vec3 r=reflect(-eye,n);
 float fresnel=pow(1.-clamp(dot(n,eye),0.,1.),3.);
 vec3 reflected=skySample(r,mix(horizon,zenith,smoothstep(-.04,.59,r.y)));
 float caustic=pow(max(0.,waves*.52),4.)*fade;
 outgoingLight=mix(outgoingLight*.48+vec3(.002,.047,.055),reflected,.15+.68*fresnel)+caustic*.095;
 diffuseColor.a=gl_FrontFacing?.57+.36*fresnel:.72;
 outgoingLight+=vec3(1.,.86,.62)*pow(max(dot(r,solar),0.),96.)*.86;
 #include <opaque_fragment>`)
}
const facade=texture(256,256,c=>{for(let i=0;i<4;i++)for(let j=0;j<4;j++){let x=i*64,y=j*64;c.fillStyle='#fffcf2';c.fillRect(x,y,64,64);c.fillStyle='#d5cec2';c.fillRect(x,y,64,3);c.fillStyle='#ada798';c.fillRect(x+13,y+10,38,43);c.fillStyle=pick(['#486073','#617788','#375368','#9aa3a3']);c.fillRect(x+16,y+14,32,36);c.fillStyle='#ecf2ea';c.fillRect(x+31,y+14,2,36);c.fillRect(x+16,y+23,32,2);c.fillRect(x+11,y+51,42,3)}})
// A seamless lane of aggregate, compacted wheel paths and sealed cracks.
const asphalt=texture(256,1024,c=>{
 const saved=seed,pixels=c.createImageData(256,1024)
 for(let y=0;y<1024;y++)for(let i=0;i<256;i++){
 let X=i/256*2*PI,Y=y/1024*2*PI
 let tracks=cos(2*X+.09*sin(Y*3))
 let base=81+8*tracks+4*cos(4*X)+3*sin(7*X+sin(Y*4))+3*cos(5*Y+sin(2*X))
 let k=base+30*(rand()-.5)+12*(rand()-.5)+(rand()<.025?31:0)
 let n=(y*256+i)*4
 pixels.data.set([k,k+3,k+7,255],n)
 }
 c.putImageData(pixels,0,0)
 for(let i=0;i<10;i++){
 let X=rand()*215+20,Y=rand()*820+55
 c.beginPath();c.moveTo(X,Y)
 for(let j=0;j<17;j++){X+=rand()*8-4;Y+=rand()*7;c.lineTo(X,Y)}
 c.lineWidth=2.8;c.strokeStyle='#15171a29';c.stroke()
 c.lineWidth=.85;c.strokeStyle='#191b20a0';c.stroke()
 }
 seed=saved
 for(let i=0;i<65536;i++)rand()
})
let batches=new Map
const flat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),wall=new T.MeshLambertMaterial({map:facade,vertexColors:true,side:T.DoubleSide}),road=new T.MeshLambertMaterial({map:asphalt,side:T.DoubleSide,vertexColors:true})
let col=new T.Color
function tri(m,a,b,c,k,u=1,v=1,flip=false){if(!batches.has(m))batches.set(m,[[],[],[]]);let [p,q,t]=batches.get(m);p.push(...a,...b,...c);col.set(k);for(let i=0;i<3;i++)q.push(col.r,col.g,col.b);if(m.map)t.push(...(flip?[0,0,u,v,0,v]:[0,0,u,0,u,v]))}
function quad(m,a,b,c,d,k,u,v){tri(m,a,b,c,k,u,v);tri(m,a,c,d,k,u,v,true)}
const pt=([x,z],h=0)=>[x,H(x,z)+h,z]
// World-locked paving avoids repeating the same tile at every kerb segment.
const [paving,lawn,canopyMap]=await Promise.all(['stone','grass','foliage'].map(async name=>{
 const img=new Image()
 img.src=versioned(name+'.webp');await img.decode()
 const tex=texture(img.width,img.height,c=>c.drawImage(img,0,0))
 if(name==='foliage')return tex
 return new T.MeshLambertMaterial({vertexColors:true,map:tex,side:T.DoubleSide})
}))
// Reuse the grass grain for dry ground in unclassified parcels.
const soil=lawn.clone()
soil.userData.lit=true
soil.onBeforeCompile=shader=>{
 shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
 #include <map_fragment>
 float fiber=dot(diffuseColor.rgb,vec3(.3,.6,.1));
 diffuseColor.rgb=mix(vec3(.17,.254,.105),vec3(.43,.45,.239),smoothstep(.056,.25,fiber));
 `)
}
function centralArea(x,z){
 return abs(x-z-66)<168&&abs(x+z)<940||hypot(x-174,z+179)<226||hypot(x+235,z-54)<205
}
const gardenCells=new Set()
function groundQuad(m,a,b,c,d,k=0xffffff){
 if(m===lawn&&max(abs(a[0]),abs(a[2]))<950){
  for(const u of [.25,.75])for(const v of [.25,.75]){
   const px=a[0]+(b[0]-a[0])*u+(d[0]-a[0])*v
   const pz=a[2]+(b[2]-a[2])*u+(d[2]-a[2])*v
   gardenCells.add(floor(px/5)*4096+floor(pz/5))
  }
 }
 quad(m,a,b,c,d,k)
 const uv=batches.get(m)[2]
 uv.length-=12
 for(let p of [a,b,c,a,c,d])uv.push((p[0]+p[2])*.17,(p[2]-p[0])*.17)
}
// A single soft occlusion atlas, based on the actual local footprints.
const shadeAtlas=texture(1536,1536,c=>{
 c.fillStyle='white';c.fillRect(0,0,1536,1536)
 c.translate(768,768);c.scale(1.5,1.5)
 c.lineJoin='round'
 for(let [q,h] of D.b){
 if(max(...q[0].map(abs))>540)continue
 c.beginPath()
 for(let p of q)c.lineTo(...p)
 c.closePath()
 for(let r of [6,3,1]){c.lineWidth=r;c.strokeStyle='rgba(0,0,0,.15)';c.stroke()}
 }
})
shadeAtlas.colorSpace=T.NoColorSpace
shadeAtlas.wrapS=shadeAtlas.wrapT=T.ClampToEdgeWrapping
lighting.occlusion={value:shadeAtlas}
function contact(X,Z,w,d,opacity,angle=0){
 if(max(abs(X),abs(Z))>508)return
 let c=shadeAtlas.image.getContext('2d')
 c.save();c.translate(X,Z);c.rotate(angle);c.scale(w,d)
 let g=c.createRadialGradient(0,0,.04,0,0,1)
 g.addColorStop(0,'rgba(0,0,0,'+opacity+')')
 g.addColorStop(.52,'rgba(0,0,0,'+opacity*.47+')')
 g.addColorStop(1,'rgba(0,0,0,0)')
 c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
}

for(let i=-950;i<950;i+=10)for(let j=-950;j<950;j+=10)if(centralArea(i,j))groundQuad(paving,pt([i,j]),pt([i+10,j]),pt([i+10,j+10]),pt([i,j+10]));else quad(flat,pt([i,j]),pt([i+10,j]),pt([i+10,j+10]),pt([i,j+10]),0xbcbba4)
function poly(q,k,y){let v=q.map(([x,z])=>new T.Vector2(x,z)),points=q.map(([x,z])=>[x,y,z]);for(let [a,b,c] of T.ShapeUtils.triangulateShape(v,[]))tri(flat,points[a],points[b],points[c],k)}
let barriers=[],streets=[],nodes=new Map,trees=[],posts=[]
function segment(a,b){let dx=b[0]-a[0],dz=b[1]-a[1],l=hypot(dx,dz)||.01;return {a,b,l,u:dx/l,v:dz/l}}
function close(s,x,z){let f=clamp((x-s.a[0])*s.u+(z-s.a[1])*s.v,0,s.l);let X=s.a[0]+s.u*f,Z=s.a[1]+s.v*f;return {x:X,z:Z,d:hypot(x-X,z-Z),s,f}}
let roadCells=new Map
function near(x,z){let best={d:1e9};for(let s of (roadCells.get(floor(x/30)*4096+floor(z/30))||streets)){let p=close(s,x,z);if(p.d<best.d)best=p}return best}
// A repeatable four-bay elevation. Horizontal courses, lintels and glazing are
// baked into a single texture per style, including for the CPU renderer.
function elevation(style){
 let shop=style>=5,modern=style===2||style===3,classic=style===1||style===4
 let tex=texture(1024,320,c=>{
 const rect=(x,y,w,h,k)=>{c.fillStyle=k;c.fillRect(x,y,w,h)}
 const grad=(x,y,w,h,colors)=>{let g=c.createLinearGradient(x,y,x,y+h);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));rect(x,y,w,h,g)}
 let stone=['#ddd5c5','#f5e4bd','#daa887','#cec8c2','#f4e3bf','#beb8ac','#dfd1bd','#e7e4cc'][style]
 rect(0,0,1024,320,stone)
 for(let row=0;row<12;row++)for(let i=-1;i<13;i++){
 let x=i*92+46*(row%2),y=row*27
 rect(x,y,91,26,'rgba(76,45,24,'+rand()*.07+')')
 rect(x,y,92,1,'#65554838');rect(x,y+1,92,1,'#ffffff75')
 rect(x,y,1,27,'#65554833')}
 for(let i=0;i<4;i++){
 let x=i*256,w=shop?231:modern?218:classic?126:154,l=x+(256-w)/2,y=shop?74:classic?50:46,h=shop?246:classic?217:180
 rect(l-9,y-9,w+18,h+24,'#87796a')
 rect(l-7,y-7,w+14,h+14,'#f3efe3')
 grad(l,y,w,h,['#172631','#658396',pick(['#3f505b','#6d7270','#35414a']),'#1e2c36'])
 for(let j=0;j<7;j++)rect(l+j*w/7,y+rand()*55+72,w/7+1,62+rand()*36,'#121f2b4a')
 if(!shop&&rand()<.66){let r=rand()*89+20;rect(l,y,w,r,'#c7c7bdad');for(let j=1;j<r;j+=5)rect(l,y+j,w,1,'#42464766')}
 if(shop){for(let j=0;j<8;j++){rect(l+rand()*(w-30),210+rand()*70,25,40,'#dbc19b30');rect(l+rand()*(w-38),93,35,3,'#ffdea1')}}
 for(let j=1;j<(modern?4:3);j++)rect(l+w*j/(modern?4:3)-3,y,6,h,shop?'#202934':'#ede7da')
 rect(l,y+48,w,6,shop?'#222b31':'#eee9df')
 grad(l,y,w,35,['#141318ab','#26242300']);rect(l,y,8,h,'#10172266')
 if(!shop){rect(l-19,y+h+9,w+38,10,'#f8f6e8');grad(l-19,y+h+19,w+38,30,['#372d2880','#34271500'])}
 if(classic){
 rect(x+1,10,26,300,'#bbaa91');rect(x+3,10,19,300,'#fff6df')
 rect(l-24,28,w+48,12,'#fff6e3');rect(l-20,40,w+40,5,'#847365')
 c.beginPath();c.arc(x+128,100,66,Math.PI,2*Math.PI);c.strokeStyle='#fffae7';c.lineWidth=7;c.stroke()
 }
 if(style===0&&i===1){rect(x+168,229,70,43,'#a59785');rect(x+166,225,70,41,'#eee8df');for(let j=0;j<11;j++)rect(x+173+j*5,232,3,26,'#676760')}
 }
 if(shop){
 let labels=[['CAFENEA','LIBRĂRIE'],['FLORĂRIE','COFETĂRIE'],['FARMACIE','OPTICĂ']][style-5]
 for(let j=0;j<2;j++){rect(j*512,5,512,66,['#273732','#7b3828','#24565b'][style-5]);c.font='bold 34px Arial';c.textAlign='center';c.fillStyle='#fff5db';c.fillText(labels[j].split('').join(' '),j*512+256,53)}
 }else{rect(0,0,1024,8,'#faf1dd');grad(0,8,1024,28,['#53443366','#493b3400'])}
 for(let i=0;i<22000;i++)rect(rand()*1024,rand()*320,rand()*3,2,rand()<.5?'#64431d13':'#ffffff21')
 })
 return new T.MeshLambertMaterial({map:tex,vertexColors:true,side:T.DoubleSide})
}
const styles=Array.from({length:8},(_,i)=>elevation(i))
function lettering(label,bg,fg){
 return new T.MeshBasicMaterial({map:texture(1024,100,c=>{c.fillStyle=bg;c.fillRect(0,0,1024,100);c.fillStyle=fg;c.font='bold 61px Arial';c.textAlign='center';c.fillText(label,512,73,960)}),vertexColors:true,side:T.DoubleSide})
}
const gem=lettering('G  E  M  E  N  I','#222b33','#f8f5e5'),gov=lettering('GUVERNUL   REPUBLICII   MOLDOVA','#efeadc','#644223'),municipal=lettering('P R I M Ă R I A    C H I Ș I N Ă U','#383732','#ffe2a1')
let details=[]
const facadeKit={T,quad,rand,details,styles,centralArea,gem,gov,municipal}

// Facade centers and outward direction in the local city grid.
const landmarks=[
 ['orga','Sala cu Orgă',249,211,2.35,27,7,1],
 ['eminescu','Teatrul Național „Mihai Eminescu”',319,282,2.35,35,8,2],
 ['opera','Opera Națională „Maria Bieșu”',-172,-362,-.785,67,10,7],
 ['presedintia','Președinția Republicii Moldova',-296,-458,-.785,87,25,19],
 ['parlament','Parlamentul Republicii Moldova',-420,-335,2.35,87,17,-1],
 ['arta','Muzeul Național de Artă',-131,265,2.35,28,8,285],
 ['teodora','Biserica Sfânta Teodora de la Sihla',-131,371,-2.36,34,10,673],
 ['alee','Aleea Clasicilor',-257,-176,2.37,30,3,-1],
 ['stefan','Monumentul lui Ștefan cel Mare',-130.3,-136.5,PI/2,15,5.25,-1],
 ['arc','Arcul de Triumf',49,-53,-.775,26,6,-1],
 ['catedrala','Catedrala Nașterea Domnului',192,-196,-.775,56,14,-1],
 ['primaria','Primăria Chișinău',165,129,2.36,40,9,-1],
 ['guvern','Casa Guvernului',-32,31,2.35,91,13,-1]
]
const customSites=new Set(landmarks.filter(l=>l[7]>=0).map(l=>D.b[l[7]]))
function clearView(x,z){
 // Keep the crossing alleys open between the porticoes and the park edges.
 let lateral=(x-192)*.714+(z+196)*.7,front=-(x-192)*.7+(z+196)*.714
 if(abs(lateral)<155&&abs(front)<9||abs(lateral)<9&&abs(front)<98)return true
 return landmarks.some(([id,name,X,Z,r,d])=>{
 let f=(x-X)*sin(r)+(z-Z)*cos(r),s=(x-X)*cos(r)-(z-Z)*sin(r)
 return f> -3&&f<d+3&&abs(s)<(id==='alee'?3:4+min(25,d*.44)*max(0,1-f/d))
 })
}
// The enclosed Sun City passage sits above the Pușkin carriageway.
function sunCityBridge(q,h){
 const floorY=H(360.1,-152.74)+7.1,top=floorY+h
 const [a,b,c,d]=q
 poly(q,0x514f4a,floorY)
 poly(q,0x837970,top)
 for(let i=0;i<4;i++){
 let s=segment(q[i],q[(i+1)%4])
 function face(m,y,Y,k,u,v,offset=0){
 let p=(t,h)=>[s.a[0]+s.u*t-s.v*offset,h,s.a[1]+s.v*t+s.u*offset]
 quad(m,p(0,y),p(s.l,y),p(s.l,Y),p(0,Y),k,u,v)
 }
 face(styles[3],floorY+.65,top-.35,0xf2eee3,max(1,Math.round(s.l/3.2))/4,4)
 face(flat,floorY,floorY+.65,0x82766c)
 face(flat,top-.35,top,0xe5ded2)
 }
 const axis=segment(a,d),across=segment(a,b)
 let P=(u,v)=>[a[0]+axis.u*u+across.u*v,a[1]+axis.v*u+across.v*v]
 for(let offset of [2.4,axis.l-3.1]){
 for(let v of [.85,across.l-.85]){
 let [X,Z]=P(offset,v),base=H(X,Z)
 details.push([0xafa08b,X,(base+floorY)/2,Z,1.17,floorY-base+.35,1.4,-atan2(axis.v,axis.u)])
 details.push([0x82776b,X,floorY-.38,Z,2.16,.85,1.88,-atan2(axis.v,axis.u)])
 barriers.push(segment(P(offset-.55,v),P(offset+.55,v)))
 }}
 for(let v of [1.5,across.l-1.5])for(let u of [9,14,19]){
 let [X,Z]=P(u,v)
 details.push([0xfff0ce,X,floorY-.058,Z,1.8,.11,.29,-atan2(axis.v,axis.u)])
 }
}

// The east side streams in 200 metre cells. Road connectivity and collision
// footprints stay available independently of what the camera can see.
// Igor Vieru. Each projection has a front and angled returns, batched per tile.
function panelSkin(draw){
 return new T.MeshLambertMaterial({map:texture(384,192,draw),side:T.DoubleSide,vertexColors:true})
}
const slabSkins=['#e8e4dc','#d3ded2','#e1cbab','#c7d7ce'].map((bg,i)=>panelSkin(c=>{
 function rect(k,x,y,w,h){c.fillStyle=k;c.fillRect(x,y,w,h)}
 rect('#746e68',0,0,384,192);rect(bg,2,2,380,188)
 if(i===3){rect('#f1f0e9',0,128,384,61);rect('#656b64',189,0,4,128);return}
 for(let x of [30,223]){
 rect('#9c978b',x-6,36,140,110);rect('#faf7ed',x-3,40,135,105)
 for(let j=0;j<3;j++){
 let X=x+3+j*43;rect(j===1?'#516375':'#839198',X,45,38,92)
 rect('#c4c6be',X,47,9,90);rect('#394959',X,45,38,6)
 }
 rect('#827c70',x-6,146,140,4)
 }
}))
const glazing=['#eeeae1','#63473e','#d1d6cf'].map((frame,i)=>panelSkin(c=>{
 c.fillStyle=frame;c.fillRect(0,0,384,192)
 for(let j=0;j<4;j++){
 let x=j*94+9;c.fillStyle=['#6c818c','#b6c4c7','#384957','#819299'][(j+i)%4];c.fillRect(x,10,86,171)
 c.fillStyle='#e1ddd282';c.fillRect(x,14,18+j*8,167)
 c.fillStyle=frame;c.fillRect(x,49,86,6)
 }
}))
const borderSkin=panelSkin(c=>{
 c.fillStyle='#854f40';c.fillRect(0,0,384,192)
 for(let [k,d] of [['#b2a59a',12],['#f5f0e6',0]]){
 c.fillStyle=k;c.fillRect(0,d,384,30);c.fillRect(0,0,62,135+d);c.fillRect(322,0,62,135+d);c.fillRect(139,94+d,106,38)
 }
})
// Reuse Igor Vieru's visual language on the citywide stock. One shared atlas,
// one vertical strip per facet, regardless of the number of storeys.
const bays=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,map:texture(1024,1024,c=>{
 const rect=(k,x,y,w,h)=>{c.fillStyle=k;c.fillRect(x,y,w,h)}
 const wall=['#ece6dd','#cddacf','#dfc8a9','#e4dfd4']
 const panels=['#e5a48b','#a35f50','#e7e1d5','#d8d8ca']
 for(let i=0;i<8;i++)for(let j=0;j<8;j++){
 c.save();c.translate(i*128,j*128)
 const bay=i>=4,f=i%4,r=(j*5+i*3)%8
 rect('#786e64',0,0,128,128)
 rect(bay?(r===1?'#dad3c6':panels[f]):wall[f],1,2,126,125)
 if(!bay&&f===2)for(let y=2;y<128;y+=4)for(let x=1;x<128;x+=4)rect('#a989681f',x,y,3,3)
 let x=bay?2:23,y=bay?5:24,w=128-x*2,h=bay?73:68,n=bay?4:3
 rect('#524e49',x-2,y-3,w+4,h+7)
 rect(bay&&(r===3||r===5)?'#613e38':'#f9f8f2',x,y,w,h)
 for(let b=0;b<n;b++){
 let l=x+3+b*(w-3)/n,d=(w-3)/n-3
 let g=c.createLinearGradient(0,y,0,y+h)
 g.addColorStop(0,'#2f424b');g.addColorStop(.24,['#7f929e','#a6b3b9','#576e80','#b5bfc0'][(r+b)%4]);g.addColorStop(1,'#394951')
 rect(g,l,y+3,d,h-6)
 if((b+r)%3!==0)rect('#ede9d890',l,y+5,d*(r===2?.88:.36),h-9)
 if(r%3===0)rect('#ebebe4',l,y+18,d,2)
 }
 rect('#f6f1e8',x-1,y+h,w+2,3)
 rect('#3f363444',0,0,128,4);rect('#37343270',0,124,128,3)
 if(!bay&&r===4){
 rect('#463c3566',74,101,34,23);rect('#dbdbd1',71,98,33,22)
 c.fillStyle='#787d7b';c.beginPath();c.arc(83,109,9,0,PI*2);c.fill()
 for(let j=0;j<4;j++)rect('#acaea8',74,102+j*4,18,1)
 }else if(bay&&r===6&&f>1){
 rect('#cccac5',11,80,106,46);rect('#243149',13,82,102,42)
 for(let x=21;x<115;x+=9)rect('#808899',x,82,1,42)
 for(let y=89;y<124;y+=7)rect('#808899',13,y,102,1)
 }else if(bay&&r===2&&f!==2){
 rect('#483f36',8,83,112,1);rect('#8d3444',34,83,25,24);rect('#59778b',62,83,31,34)
 }
 c.restore()
 }
})})
const stairs=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,map:texture(128,128,c=>{
 c.fillStyle='#e3e5de';c.fillRect(0,0,128,128)
 c.fillStyle='#7d7972';c.fillRect(0,0,128,3)
 for(let y of [16,80])for(let x of [13,70]){
 c.fillStyle='#f8f6f1';c.fillRect(x-2,y-2,47,26)
 c.fillStyle='#536473';c.fillRect(x,y,43,22)
 c.fillStyle='#a1abb1';c.fillRect(x+22,y,21,22)
 }
})})
function towerStyle(q){
 let [x,z]=q[0]
 const key=(Math.imul(Math.round(x*10),73856093)^Math.imul(Math.round(z*10),19349663))>>>0
 return key%4===3&&!q.some(([a,b],i)=>{let [c,d]=q[(i+1)%q.length];return (a-c)**2+(b-d)**2>=225})?key-1:key
}
function towerWall(s,top,low,h,hash,passage=false){
 const {a,u,v,l}=s,f=hash%4,levels=max(3,Math.round(h/3.3)),dy=h/levels
 const base=max(low,top-h),first=passage?base:base+dy
 const floors=max(1,Math.round((top-first)/dy)),n=max(1,Math.round(l/3.35)),step=l/n
 const shade=.71+.28*abs(.84*v+.53*u),tint=new T.Color(0xffffff).multiplyScalar(shade)
 const point=(t,y,r=0)=>[a[0]+t*u+r*v,y,a[1]+t*v-r*u]
 function face(m,t1,t2,y,Y,r,d,color,w=1,h=1){
 quad(m,point(t1,y,r),point(t2,y,d),point(t2,Y,d),point(t1,Y,r),color,w,h)
 }
 function skin(i,col,t1,t2,r,d,light=1,start=0,end=1){
 let x=(col+.008+start*.984)/8,x2=(col+.008+end*.984)/8
 let y=((hash>>>5)+i*3)%8/8,Y=y+floors/8
 face(bays,t1,t2,first,top,r,d,light===1?tint:tint.clone().multiplyScalar(light))
 let uv=batches.get(bays)[2],k=uv.length-12
 for(let value of [x,y,x2,y,x2,Y,x,y,x2,Y,x,Y])uv[k++]=value
 }
 if(!passage){
 face(flat,0,l,low,first,0,0,f===0?0xaa493b:0x9d9586)
 for(let i=0;i<n;i++){
 let t=step*(i+.5),w=min(step*.32,1.1)
 face(glazing[1],t-w,t+w,base+dy*.2,base+dy*.8,.035,.035,0x93a1a5)
 }
 }
 if(f>1)face(borderSkin,0,l,top-.08,top+1.23,.035,.035,tint,max(1,Math.round(l/4)))
 else face(flat,0,l,top-.08,top+.28,.02,.02,0x817972)
 if(f===3&&l<15){face(slabSkins[3],0,l,first,top,0,0,tint,max(1,Math.round(l/6)),floors);return}
 for(let i=0;i<n;i++){
 let L=i*step,R=L+step
 if(f===1&&i%6===3){
 face(stairs,L,R,first,top,0,0,tint,1,floors)
 continue
 }
 let bay=l>5&&(n<=3?i===1:f===0?i%4===1:f===1?i%6===1||i%6===4:i%6>0&&i%6<5)
 if(!bay){skin(i,f,L,R,0,0);continue}
 // Chamfered and round projections cast a permanent darker return on the sides.
 let profile=f===0?[[0,0],[.025,.69],[.09,1.08],[.19,1.27],[.81,1.27],[.91,1.08],[.975,.69],[1,0]]:[[0,0],[.12,1.05],[.88,1.05],[1,0]]
 for(let j=1;j<profile.length;j++){
 let [t,r]=profile[j-1],[b,d]=profile[j],p=L+t*step,q=L+b*step
 skin(i,4+f,p,q,r,d,b-t>.5?1:.74,t,b)
 quad(flat,point(p,top),point(q,top),point(q,top,d),point(p,top,r),0x837f76)
 quad(flat,point(p,first),point(q,first),point(q,first,d),point(p,first,r),0x82786c)
 }
 }
}

for(let building of D.b){
 if(customSites.has(building))continue
 let [q,h,n]=building
 if(q[0][0]===350&&q[0][1]===-157.4&&q.length===4){sunCityBridge(q,h);continue}
 let city=n.startsWith('Primăria'),govt=n==='Casa Guvernului',church=n.includes('Catedrala Mitropolitană')
 if(church){
 q.forEach((a,i)=>barriers.push(segment(a,q[(i+1)%q.length])))
 continue
 }
 if(city)h=12
 if(govt)h=26
 let center=q[0],localDetail=Math.abs(center[0]-center[1]-65)<190&&Math.abs(center[0])<400
 let style=city?1:govt||n==='Gemeni'?3:church?4:pick([0,0,1,2,3,4])
 let normal=q.reduce((a,[x,z],i)=>{let b=q[(i+1)%q.length];return a+x*b[1]-z*b[0]},0)>0?-1:1

 if(/Arcul de Triumf/.test(n))continue
 let top=max(...q.map(p=>H(...p)))+h,k=pick([0xffe6bf,0xe3dbce,0xedc49f,0xf5ebd8,0xe3b995,0xd7d9d4])
 poly(q,pick([0x826255,0x806956,0x967965,0x716966]),top)
 q.forEach((a,i)=>{let b=q[(i+1)%q.length],s=segment(a,b);barriers.push(s);let y=min(H(...a),H(...b))-1
 let A=[a[0],top,a[1]],B=[b[0],top,b[1]],tint=new T.Color(k).multiplyScalar(.62+.38*abs(s.u*.83+s.v*.56))
 if(h>=20&&!church&&!govt&&!city&&n!=='Gemeni'){
 towerWall(normal===-1?s:segment(b,a),top,y,h,towerStyle(q));return
 }
 if(localDetail||church||govt)frontage(facadeKit,s,top,y,style,n,localDetail,normal)
 else  quad(styles[style],[a[0],y,a[1]],[b[0],y,b[1]],B,A,tint,max(1,Math.round(s.l/3))/4,Math.max(1,Math.round((top-y)/3.3)))
 quad(flat,A,B,[b[0],top+.42,b[1]],[a[0],top+.42,a[1]],0x625b54)
 quad(flat,pt(a,.01),pt(b,.01),pt([b[0]+4,b[1]-2],.01),pt([a[0]+4,a[1]-2],.01),0x95948a)
 })
}
// Profile distances follow the original OSM way, including across tile cuts.
function lift(s,f,x,z){
 if(!s.profile)return 0
 const offset=ismailOffset(s,f,x,z)
 if(offset!==undefined)return offset
 let q=s.profile,d=s.startAt+clamp(f,0,s.l),i=0,j=q.length-1
 while(j-i>1){let m=(i+j)>>1;if(q[m][0]<d)i=m;else j=m}
 let [a,A]=q[i],[b,B]=q[j]
 return A+(B-A)*clamp((d-a)/(b-a||1),0,1)
}
let level=0,currentDeck=null
function levelAt(X,Z,heading,reference){
 let best=Infinity,choice=null,offset=0
 let list=roadCells.get(floor(X/30)*4096+floor(Z/30))
 if(!list||!list.some(s=>s.profile))return {offset,choice}
 for(let s of list){
 let p=close(s,X,Z)
 if(p.d>s.w/2+4)continue
 let h=lift(s,p.f,X,Z)
 let cost=p.d+(1-abs(s.u*cos(heading)+s.v*sin(heading)))*2
 if(reference!==null)cost+=min(15,abs(h-reference)*2.8)
 if(cost<best){best=cost;choice=s;offset=h}
 }
 return {offset,choice}
}
function selectDeck(X,Z,heading,reset=false,reference=level){
 let p=levelAt(X,Z,heading,reset==="land"?0:reset?null:reference)
 level=p.offset;currentDeck=p.choice
 return Math.round(level)
}
function surface(X,Z){
 return H(X,Z)-immersion(X,Z)+(currentDeck?.profile?lift(currentDeck,(X-currentDeck.a[0])*currentDeck.u+(Z-currentDeck.a[1])*currentDeck.v,X,Z):0)
}
// Use the same 10 m lake mask and 12 m river strips as the renderer.
// The spatial index includes long river segments crossing cell boundaries.
const rivers=new Map()
for(const [line,wet] of E.water)if(wet)for(let k=1;k<line.length;k++){
 const s=segment(line[k-1],line[k])
 for(let i=floor((min(s.a[0],s.b[0])-6)/30);i<=floor((max(s.a[0],s.b[0])+6)/30);i++)
 for(let j=floor((min(s.a[1],s.b[1])-6)/30);j<=floor((max(s.a[1],s.b[1])+6)/30);j++){
 const key=i*4096+j
 if(!rivers.has(key))rivers.set(key,[])
 rivers.get(key).push(s)
 }
}
function lakeTile(X,Z){
 const i=floor(X/200),j=floor(Z/200)
 return max(abs(X),abs(Z))>=950&&sectors.get(i*4096+j)?.land[(floor(Z/10)-20*j)*20+floor(X/10)-20*i]==='2'
}
// Cut the same 4 m diagonals in the visible shore and the physics mask.
function lakeAt(X,Z){
 const wet=lakeTile(X,Z),dx=X-floor(X/10)*10-5,dz=Z-floor(Z/10)*10-5
 if(abs(dx)+abs(dz)<=6)return wet
 const a=X+Math.sign(dx)*10,b=Z+Math.sign(dz)*10
 return lakeTile(a,Z)!==wet&&lakeTile(X,b)!==wet&&lakeTile(a,b)!==wet?!wet:wet
}
function shoreline(X,Z,wet){
 const center=pt([X+5,Z+5]),ring=[]
 for(let [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
 let a=X+5+i*5,b=Z+5+j*5
 if(lakeAt(a-i*.1,b-j*.1)===wet){ring.push(pt([a,b]));continue}
 const u=pt([a-4*i,b]),v=pt([a,b-4*j])
 ring.push(...(i===j?[v,u]:[u,v]))
 tri(wet?flat:waterMat,u,v,pt([a,b]),wet?0x89965a:0x398895)
 }
 if(ring.length===4)return false
 ring.forEach((p,k)=>tri(wet?waterMat:flat,center,p,ring[(k+1)%ring.length],wet?0x398895:0x98a464))
 return true
}
function wetAt(X,Z){
 const lake=lakeAt(X,Z)
 const key=floor(X/30)*4096+floor(Z/30)
 if(!lake&&!rivers.get(key)?.some(s=>close(s,X,Z).d<=6))return false
 // Keep crossings open only inside their actual road footprint and tier.
 return !roadCells.get(key)?.some(s=>{
 let p=close(s,X,Z)
 return p.d<=s.w*.5+.35&&abs(lift(s,p.f)-level)<2.1
 })
}
// Mapped shorelines, synthetic bathymetry. A shared bed for tyres, landings and rendering.
function riverDistance(X,Z){
 let d=Infinity
 for(const s of rivers.get(floor(X/30)*4096+floor(Z/30))||[])d=min(d,close(s,X,Z).d)
 return d
}
function bedDepth(X,Z){
 const distance=riverDistance(X,Z)
 let depth=distance<6?2.36*(.5+.5*cos(distance*PI/6)):0
 if(lakeAt(X,Z)){
  const i=floor(X/10)*10,j=floor(Z/10)*10
  const corner=(a,b)=>lakeTile(a-1,b-1)&&lakeTile(a+1,b-1)&&lakeTile(a-1,b+1)&&lakeTile(a+1,b+1)?1:0
  const smooth=t=>t*t*(3-2*t)
  const u=smooth((X-i)/10),v=smooth((Z-j)/10)
  const row=b=>corner(i,b)*(1-u)+corner(i+10,b)*u
  depth=max(depth,4.35*((1-v)*row(j)+v*row(j+10)))
 }
 return depth
}
function bottom(X,Z){return H(X,Z)-bedDepth(X,Z)}
function immersion(X,Z){
 if(currentDeck?.profile&&level>.18||!wetAt(X,Z))return 0
 return bedDepth(X,Z)
}
function bedTile(X,Z){
 const grid=[]
 for(let i=0;i<=5;i++){
  grid[i]=[]
  for(let j=0;j<=5;j++){
   const a=X+2*i,b=Z+2*j
   grid[i][j]=[a,bottom(a,b)-.025,b]
   if(i&&j)groundQuad(soil,grid[i-1][j-1],grid[i][j-1],grid[i][j],grid[i-1][j],0x758676)
  }
 }
}
// Everything drawn is open; only the outer edge of the land stops the car. See city-limits.mjs.
const hasSector=key=>sectors.has(key)
function insideMap(X,Z){
 if(X>origin-1000)return inPoligon(X,Z)
 return insideCity(X,Z,hasSector)
}
function drivingWalls(X,Z){
 return obstacles(X,Z).filter(s=>s.rail!==undefined?abs(s.rail-level)<2.1:level<3)
}
function crossesRoad(s,f,r){
 const X=s.a[0]+s.u*f-s.v*r,Z=s.a[1]+s.v*f+s.u*r
 const nearby=roadCells.get(floor(X/30)*4096+floor(Z/30))
 return nearby?.some(t=>{
  if(t.way===s.way||abs(t.u*s.u+t.v*s.v)>.97)return false
  let p=close(t,X,Z)
  return p.d<t.w/2+.5&&abs(lift(t,p.f)-lift(s,f))<2.1
 })
}
const gaps=[]
let rebuildRails=false
function breakRail(X,Z){
 gaps.push([X,Z]);rebuildRails=true
}
function conflictsDeck(x,z,r,h){
 const list=roadCells.get(floor(x/30)*4096+floor(z/30))
 return list?.some(s=>{
  if(!s.profile)return false
  const p=close(s,x,z)
  if(p.d>s.w/2+1.85+r)return false
  const deck=H(p.x,p.z)+lift(s,p.f)-H(x,z)
  return deck>-.5&&deck<h+2
 })
}
function bridge(s,hit){
 const {u,v,w,l}=s,edge=w/2+1.36,heading=-atan2(v,u)
 function xy(d,r){return [s.a[0]+u*d-v*r,s.a[1]+v*d+u*r]}
 function P(d,r,h){let [X,Z]=xy(d,r);return [X,H(X,Z)+lift(s,d,X,Z)+h,Z]}
 function beam(d,e,r,width,y,h,color){
 let a=r-width/2,b=r+width/2
 quad(flat,P(d,a,y),P(e,a,y),P(e,b,y),P(d,b,y),color)
 for(let t of [a,b])quad(flat,P(d,t,y),P(e,t,y),P(e,t,y-h),P(d,t,y-h),color)
 }
 const paired=innerIsmail(s,-1)
 const major=s.span&&s.total>50,blue=paired?0xf7f5eb:s.n==='Bulevardul Dacia'?0x267796:0x516978
 for(let d=0;d<l;d+=3){
 let e=min(d+3,l),m=(d+e)/2,h=lift(s,m)
 if(h<.04&&!s.span)continue
 let open=h>(s.span?1.45:2.45)
 let bottom=t=>open?-.96:-lift(s,t)-.35
 for(let side of [-1,1]){
 if(innerIsmail(s,side))continue
 let r=(edge+.35)*side
 if(crossesRoad(s,m,r))continue
 quad(flat,P(d,r,.08),P(e,r,.08),P(e,r,bottom(e)),P(d,r,bottom(d)),open?0x8c8984:0xb7afa1)
 if(!s.span)continue
 const [gx,gz]=xy(m,side*edge)
 if(gaps.some(([x,z])=>hypot(gx-x,gz-z)<5.2))continue
 beam(d,e,side*edge,.43,.48,.42,0xcac8be)
 beam(d,e,side*edge,.11,1.34,.12,blue)
 beam(d,e,side*edge,.08,.91,.08,0x74828a)
 beam(d,e,side*(w/2+.11),.19,.33,.23,0xb7b6ac)
 inst(cube,blue,...P(d,side*edge,.88),.12,.91,.12,heading)
 let rail=segment(xy(d,side*edge),xy(e,side*edge))
 rail.rail=lift(s,m,gx,gz);if(h>1.8)rail.breakAt=()=>breakRail(gx,gz);index(rail,hit)
 }
 if(!open)continue
 let r=edge+.35
 quad(flat,P(d,-r,-.96),P(d,r,-.96),P(e,r,-.96),P(e,-r,-.96),0x5c6061)
 for(let t of [-1,1])beam(d,e,t*edge*.66,.53,-.94,.45,0x494e51)
 }
 for(let d=(12-s.startAt%24+24)%24;d<l;d+=24){
 let [X,Z]=xy(d,0),h=lift(s,d)
 let clear=(roadCells.get(floor(X/30)*4096+floor(Z/30))||[]).every(t=>t.way===s.way||close(t,X,Z).d>t.w/2+4)
 if(h>2.7&&clear){
 let y=H(X,Z)
 inst(cube,0xaba8a1,X,y+(h-1.6)/2,Z,1.7,h-1.25,2.7,heading)
 inst(cube,0x898c8b,X,y+h-1.64,Z,2.1,.76,w*.96,heading)
 index({...segment([X,Z],[X,Z]),r:1.35,pier:h,u,v},hit)
 }
 if(major)for(let side of [-1,1]){
 if(innerIsmail(s,side))continue
 let r=side*edge
 pole(...xy(d,r),.13,hit,h)
 inst(circle,0x485961,...P(d,r,4.7),.105,9.1,.105)
 inst(cube,0x637581,...P(d,r-side*1.12,9.21),.12,.14,2.45,heading)
 luminaire(hit,...P(d,r-side*2.15,9.08),s)
 inst(cube,0xffedc4,...P(d,r-side*2.15,9.08),.52,.17,1.22,heading)
 }
 }
}

function strip(s,w,off,y,k,m=flat,start=0,end=s.l){
 const step=s.source?.deckMesh?.offset?1.5:m===paving?2.5:3
 const position=(f,r)=>{
  const X=s.a[0]+s.u*f-(off+r)*s.v,Z=s.a[1]+s.v*f+(off+r)*s.u
  return [X,H(X,Z)+y+lift(s,f,X,Z),Z]
 }
 if(m===paving){
 for(let f=start;f<end;f+=step){
 let g=min(f+step,end)
 groundQuad(m,position(f,-w/2),position(f,w/2),position(g,w/2),position(g,-w/2),k)
 }
 return
 }
 if(m===road&&w>5){
 let lanes=max(2,Math.round(w/(s.way===undefined?3.45:3.48)))
 for(let i=0;i<lanes;i++)strip(s,w/lanes,off-w/2+w/lanes*(i+.5),y,k,m,start,end)
 return
 }
 if(w>5){let t=Math.ceil(w/5);for(let i=0;i<t;i++)strip(s,w/t,off-w/2+w/t*(i+.5),y,k,m,start,end);return}
 for(let f=start;f<end;f+=step){let g=min(f+step,end);quad(m,position(f,-w/2),position(f,w/2),position(g,w/2),position(g,-w/2),k,w/6,(g-f)/6)
 if(m===road){
 let uv=batches.get(m)[2],a=(f+(s.startAt||0))/14,b=(g+(s.startAt||0))/14
 uv.length-=12;uv.push(0,a,1,a,1,b,0,a,1,b,0,b)
 }
 }
}
function node(p){let key=p.join();if(!nodes.has(key))nodes.set(key,{p,edges:[]});return nodes.get(key)}
function connect(s,d){
 s.dir=d??2
 streets.push(s)
 if(abs(s.dir)>1)return
 const A=node(s.a),B=node(s.b)
 const cost=s.l*(s.type==='service'?4:s.w<7?1.45:1)
 if(d>=0)A.edges.push([B,cost,s,1])
 if(d<=0)B.edges.push([A,cost,s,-1])
}
for(let [id,[q,w,n,type]] of D.r.entries())for(let i=1;i<q.length;i++){
 if(n.includes('Ștefan cel Mare'))w=20
 let s=segment(q[i-1],q[i]);if(s.l<.1)continue
 if(w<4||type=='pedestrian'){
  // Aleea pietonală ocolește parcarea de pe Veronica Micle.
  const corner=p=>p[0]===376.1&&p[1]===501.3?[381.4,503.4]:p
  strip(segment(corner(s.a),corner(s.b)),w,0,.048,0xfff9ed,centralArea(...s.a)?paving:flat);continue
 }
 Object.assign(s,{w,n,type});connect(s,cityRules[id])
 if(centralArea(...s.a)){
 for(let side of [-1,1]){
 strip(s,2.22,side*(w/2+1.09),.097,0xfff7f0,paving,-.7,s.l+.7)
 strip(s,.25,side*(w/2+.135),.167,0xe5ddd0,flat)
 strip(s,.14,side*(w/2-.075),.17,0x403e3b,flat)
 }
 }else for(let side of [-1,1])strip(s,2.25,side*(w/2+1.09),.077,0xebe4d9,paving,-.7,s.l+.7)
 strip(s,w,0,.14,0xffffff,road,-.55,s.l+.55)
 if(w>=6){
 for(let j=9;j<s.l-5;j+=12)for(let side of [-1,1]){
 let r=(w/2+1.6)*side,p=[s.a[0]+j*s.u-r*s.v,s.a[1]+j*s.v+r*s.u]
 if(j%36===9&&w>=7)posts.push([...p,side*s.v,-side*s.u]);else if(rand()<.74)trees.push(p)
 }
 }
}

import {parkedSpaces,parkingStart,parkingArea,drawParking} from './micle.mjs'
drawParking({strip,segment,road,flat,groundQuad,H})

const solarSkin=panelSkin(c=>{
 c.fillStyle='#9ca6b7';c.fillRect(0,0,384,192);c.fillStyle='#273550'
 for(let i=0;i<12;i++)for(let j=0;j<6;j++)c.fillRect(2+i*32,2+j*32,30,30)
})
const marketSkin=panelSkin(c=>{
 c.fillStyle='#bb3329';c.fillRect(0,0,384,192);c.textAlign='center';c.fillStyle='white';c.font='900 110px Arial';c.fillText('N.1',192,108);c.font='bold 58px Arial';c.fillText('city',192,168)
})
function vieruWall(s,roof,low,h,kind){
 let {u,v,l,a}=s
 // Footprints are counter-clockwise in projected X,Z. Positive depth faces the street.
 let P=(f,y,r=0)=>[a[0]+u*f+v*r,y,a[1]+v*f-u*r]
 let face=(mat,k,f,g,y,Y,d=.01,e=d,n=1,m=1)=>quad(mat,P(f,y,d),P(g,y,e),P(g,Y,e),P(f,Y,d),k,n,m)
 let block=(f,y,r,w,H,D,k)=>inst(cube,k,...P(f,y,r),w,H,D,-atan2(v,u))
 let shade=new T.Color(0xffffff).multiplyScalar(.73+.25*abs(v*.84+u*.53))
 if(kind===5){
 face(glazing[1],0x819197,0,l,low,roof,.02,.02,max(1,Math.round(l/4)))
 face(flat,0xbf3028,0,l,roof-1.6,roof+.1,.12)
 if(l>8&&v*(4145-a[0])-u*(-2895-a[1])>0){
 block(l/2,roof-.55,.31,5.1,3,.6,0xb32c24)
 face(marketSkin,0xffffff,l/2+2.5,l/2-2.5,roof-2,roof+.9,.63)
 let y=max(H(...s.a),H(...s.b))+.38
 block(l/2,roof-1.66,1,l,.2,2,0xd53528)
 for(let f of [-4,4])block(l/2+f,(y+roof-1.6)/2,1.8,.12,roof-y-1.6,.12,0x535756)
 for(let r of [0,1.65]){
 for(let f of [-4,0,4])block(l/2+f,y+.72+f*.08,r+.4,.07,1,.07,0x939698)
 quad(flat,P(l/2-4,y+.85,r+.4),P(l/2+4,y+1.49,r+.4),P(l/2+4,y+1.57,r+.4),P(l/2-4,y+.93,r+.4),0x6a7071)
 }
 quad(flat,P(l/2-4,y,.4),P(l/2+4,y+.64,.4),P(l/2+4,y+.64,2.1),P(l/2-4,y,2.1),0xbab5af)
 }
 return
 }
 let peach=kind===1,mint=kind===2,end=kind===4&&l<18
 let levels=max(3,Math.round(h/3.3)),dy=h/levels,base=roof-h
 face(slabSkins[end?3:peach?0:mint?1:2],shade,0,l,base,roof,0,0,max(1,Math.round(l/6.6)),levels)
 face(flat,0x958c7c,0,l,low,base)
 if(peach){
 face(flat,0xb34837,0,l,low,base+3.1,.05)
 for(let t=1.6;t<l-1;t+=3.4){
 face(flat,0xeee7d7,t-.94,t+.94,base+.6,base+2.32,.08)
 face(glazing[1],0x8f9ca5,t-.86,t+.86,base+.7,base+2.24,.1)
 }
 }
 if(!mint&&!peach)face(borderSkin,shade,0,l,roof-.12,roof+1.52,.04,.04,max(1,Math.round(l/4)))
 if(end||l<6)return
 let n=max(1,Math.round(l/3.35)),step=l/n
 for(let i=0;i<n;i++){
 let t=step*(i+.5),w=min(step*.46,1.67)
 if(mint&&i%6===3){
 face(flat,0xe1e0da,t-w,t+w,base,roof,.04)
 for(let j=0;j<levels*2;j++)for(let k of [-.68,.68])face(flat,0x52606a,t+k-.51,t+k+.51,base+j*dy/2+.5,base+j*dy/2+1.05,.08)
 continue
 }
 if(peach?i%4!==1:mint?i%6!==2&&i%6!==4:i%6===0||i%6===5)continue
 let edges=peach?[[-w,0],[-w,.62],[-w*.87,1.04],[-w*.6,1.27],[w*.6,1.27],[w*.87,1.04],[w,.62],[w,0]]:[[-w,.03],[-w*.81,1],[w*.81,1],[w,.03]]
 for(let j=1;j<levels;j++){
 let y=base+j*dy,color=peach?0xe5a38c:mint?pick([0x975e51,0xb37c6c,0xcac1ae]):pick([0xe5dfd3,0xcac6b9,0xefe9dc])
 let g=pick(glazing)
 for(let k=1;k<edges.length;k++){
 let [f,d]=edges[k-1],[b,e]=edges[k],front=f<0&&b>0
 face(flat,new T.Color(color).multiplyScalar(front?1:.76),t+f,t+b,y,y+dy*.39,d,e)
 face(front?g:flat,front?0xffffff:0x778389,t+f,t+b,y+dy*.39,y+dy-.11,d,e)
 face(flat,0x645c57,t+f,t+b,y+dy-.11,y+dy,d,e)
 }
 if(!peach&&!mint&&j===levels-2&&i%6>=3)face(solarSkin,0xffffff,t-w*.78,t+w*.78,y+.04,y+1.25,1.08)
 else if(rand()<.09)block(t,y+.86,1.35,1.35,.96,.04,pick([0xa43b48,0x476288,0xc4bba3]))
 else if(rand()<.13)block(t-.45,y+.6,1.4,.8,.58,.39,0xaea99d)
 }
 block(t,roof+.04,.6,w*2,.12,1.28,0x868179)
 }
}

// Named frontages use mapped building outlines, with a sign on the longest wall.
const districtSigns=[
 ['GARA CHIȘINĂU','#8a4538'],['SOIUZ','#28568e'],['PanCom','#b7462b'],
 ['JUMBO','#12669c'],['ZITY MALL','#363744'],['Shopping MallDova','#b92b53']
].map(([n,bg])=>lettering(n,bg,'#fffaf0'))
function districtWall(s,roof,low,kind,sign){
 const {a,u,v,l}=s
 let P=(f,y,d)=>[a[0]+u*f+d*v,y,a[1]+v*f-d*u]
 let block=(f,y,d,w,h,b,k)=>inst(cube,k,...P(f,y,d),w,h,b,-atan2(v,u))
 let panel=(m,x1,x2,y1,y2,d,k,n=1,t=1)=>quad(m,P(x2,y1,d),P(x1,y1,d),P(x1,y2,d),P(x2,y2,d),k,n,t)
 let station=kind===10
 panel(flat,0,l,low,roof,0,station?0xd9a47e:0xe1dfd7)
 if(l<3)return
 if(station){
 let bays=max(1,Math.round(l/5)),width=l/bays
 for(let j=0;j<bays;j++){
 let f=(j+.5)*width,R=width*.32,Y=roof-5
 panel(glazing[1],f-R,f+R,low+.4,Y,.06,0x617584)
 for(let i=0;i<10;i++){
 let rim=(k,r,d)=>P(f+r*cos(k*PI/10),Y+r*sin(k*PI/10),d)
 tri(flat,P(f,Y,.07),rim(i,R,.07),rim(i+1,R,.07),0x445667)
 quad(flat,rim(i,R,.1),rim(i+1,R,.1),rim(i+1,R+.32,.1),rim(i,R+.32,.1),0xffedcd)
 }
 for(let side of [-1,1])block(f+side*(R+.16),(Y+low)/2,.14,.32,Y-low,.26,0xffedcd)
 }
 block(l/2,roof-.3,.1,l,.6,.87,0xffe6c6)
 }else{
 panel(glazing[2],0,l,low,roof-4,.08,0x7d93a7,max(1,Math.round(l/5)),2)
 block(l/2,roof-4,.35,l,.42,1.15,0x383740)
 block(l/2,roof-.2,.12,l,.35,.45,0x656976)
 for(let f=1;f<l;f+=5)block(f,(roof-4+low)/2,.19,.33,roof-4-low,.31,0xc0c1be)
 }
 if(sign&&l>6){
 let w=min(17,l*.91)
 panel(districtSigns[kind-10],(l-w)/2,(l+w)/2,roof-3.1,roof-.94,.42,0xffffff)
 }
}

// Special buildings keyed by the first vertex of the mapped footprint.
const destinations={
 '5472.6,5126.9':'factory','5437.5,5137.6':'factory','5383.8,5106.1':'factory','5502,4841.8':'factory',
 '1145.2,-4035.8':'church','-1748.1,2957':'studio','-1653.4,2688.2':'studio',
 '7685.3,9686.2':'plane','7767.5,9875.4':'terminal','7862.8,9811.7':'garage',
 '-5229.4,539.8':'hall'
}
const signs={
 studio:lettering('TELERADIO   MOLDOVA','#163e6a','white'),
 terminal:lettering('CHIȘINĂU   •   RMO','#103b65','white'),
 departures:lettering('PLECĂRI    /    DEPARTURES','#163653','#ffe467'),
 garage:lettering('P     PARCARE','#2660a1','white'),
 hall:lettering('PRIMĂRIA  DURLEȘTI','#163e6a','white')
}
function customWall(s,top,base,key){
 const {a,u,v,l}=s
 const P=(f,y,r)=>[a[0]+u*f+r*v,y,a[1]+v*f-r*u]
 const panel=(m,x,X,y,Y,r,k=0xffffff,n=1,t=1)=>quad(m,P(X,y,r),P(x,y,r),P(x,Y,r),P(X,Y,r),k,n,t)
 const box=(f,y,r,w,h,b,k)=>inst(cube,k,...P(f,y,r),w,h,b,-atan2(v,u))
 if(key==='factory'){
 panel(flat,0,l,base,top,0,0x9b6552)
 panel(glazing[2],0,l,top-4,top-1,.12,0x7493a0,Math.ceil(l/4))
 for(let i=1;i<l;i+=6){
 box(i,(base+top)/2,.2,.39,top-base,.39,0xc0ad95)
 if(i+5<l)panel(flat,i+.5,i+5,base,base+5,.11,0x475a62)
 }
 box(l/2,top,.26,l,.4,.78,0x44484a)
 return
 }
 let terminal=key==='terminal',garage=key==='garage',hall=key==='hall'
 let cap=terminal?3:1.9
 panel(flat,0,l,base,top,0,hall?0xf0cd91:garage?0x293443:0xe6e5db)
 if(l<3)return
 if(garage){
 for(let y=top;y>base;y-=2.9)box(l/2,y,.14,l,.95,.45,0xc3c9c8)
 for(let i=1;i<l;i+=6)box(i,(base+top)/2,.23,.55,top-base,.42,0x8293a5)
 }else{
 let n=Math.ceil(l/(terminal?3.5:4.7))
 panel(glazing[2],0,l,base+.24,top-cap,.06,terminal?0x6291ac:0x9caab5,n,terminal?2:3)
 for(let j=0;j<=n;j++)box(j*l/n,(base+top-cap)/2,.18,terminal?.18:.62,top-cap-base,.38,hall?0xffefce:0xd9dfe2)
 box(l/2,top,.16,l,.45,1.15,0x65727a)
 }
 if(terminal&&l>100&&u>0){
 box(l/2,top-7,1.72,l,.46,3.8,0xdae2e8)
 box(l/2,top-7,3.64,l,.22,.12,0x2d639e)
 for(let f=4;f<l;f+=12)box(f,(base+top-7)/2,3.13,.32,top-7-base,.32,0xc9d1da)
 for(let f=10;f<l-7;f+=22){
 panel(signs.departures,f-5,f+5,top-8.3,top-7.23,3.54)
 panel(glazing[0],f-3,f+3,base,top-8.55,.55,0x5c818f,2)
 }
 for(let f of [28,l-28])panel(signs.terminal,f-13,f+13,top-2.85,top-.24,.4)
 }else if(!terminal&&l>10){
 let w=min(17,l*.91)
 panel(signs[key],(l-w)/2,(l+w)/2,top-1.82,top-.22,.68)
 }
}
function broadcastTower(){
 let x=-1716.8,z=2633.7,y=H(x,z)
 for(let j=0;j<20;j++){
 let color=j%4<2?0xb3372c:0xe8e7db
 let edge=(i,k,d=0)=>{let r=.6+11*(1-k/20)**2;return [x+cos(i*PI/2+.785)*(r+d),y+9*k,z+sin(i*PI/2+.785)*(r+d)]}
 for(let i=0;i<4;i++){
 let A=edge(i,j),B=edge(i+1,j),C=edge(i+1,j+1),D=edge(i,j+1)
 quad(flat,A,D,edge(i,j+1,.63),edge(i,j,.63),color)
 for(let [p,q] of [[A,B],[A,C],[B,D]]){
 let up=p=>[p[0],p[1]+.37,p[2]]
 quad(flat,p,q,up(q),up(p),color)
 }
 }
 if(j%5===4)inst(circle,0x666d77,x,y+9*(j+1),z,2+8*(1-j/20)**2,1.25,2+8*(1-j/20)**2)
 }
 inst(circle,0xd64431,x,y+188,z,.33,16,.33)
}
function airportPlane(){
 let x=7680,z=9693,y=H(x,z)+6.4
 inst(circle,0x92989c,x,y-3.5,z,1.4,6,1.4)
 inst(ball,0xf7f8f6,x,y,z,1.85,1.88,17)
 inst(ball,0x2d74ac,x,y,z,1.91,.54,16)
 for(let side of [-1,1]){
 let p=(a,b)=>[x+side*a,y-.43,z+b]
 quad(flat,p(0,-4),p(15,7),p(15,8.7),p(0,3),0xa2afbf)
 inst(ball,0x91a3b6,x+side*2.4,y+.6,z+9,.91,.92,3.5)
 inst(ball,0xd6e0e6,x+side*3,y+5.3,z+13,4,.28,1.47)
 for(let j=-10;j<=7;j++)inst(ball,0x243b51,x+side*1.83*Math.sqrt(1-(j/17)**2),y+.23,z+j,.13,.23,.21)
 }
 tri(flat,[x,y,z+7],[x,y+6,z+15],[x,y,z+15],0x246ca3)
}

const parkBoard=lettering('PARCUL   LA   IZVOR','#235c46','white')
const sectors=new Map(),activeEast=new Map()
function eastCell(i,j){
 let key=i*4096+j
 if(!sectors.has(key))sectors.set(key,{i,j,key,paths:[],roads:[],houses:[],water:[],trees:[],land:[]})
 return sectors.get(key)
}
function cellAt(x,z){return eastCell(floor(x/200),floor(z/200))}
import {joinIsmail,ismailDeck,innerIsmail,ismailOffset} from './ismail.mjs'
import {prepareDacia} from './dacia.mjs'
const dacia=prepareDacia(E.r)
joinIsmail(E.r,bridges)
const mihaiDeck=prepareMihai(E.r,bridges,H)
const extensionStart=streets.length
for(let [way,[q,w,n,type]] of E.r.entries()){
 let [span,profile]=bridges[way]||[]
 if([18,38,139].includes(way)&&!span&&profile?.every(([,h])=>h===0))profile=null
 let total=profile?.at(-1)[0],startAt=0
 if(span&&n==='Bulevardul Dacia'&&total>100)w=10.4
 for(let k=1;k<q.length;k++){
 let s=segment(q[k-1],q[k]);if(s.l<.1)continue
 Object.assign(s,{w,n,type,way,span,profile,total,startAt})
 if(mihaiDeck&&(way===140||way===2895))s.deckMesh=mihaiDeck
 const junction=dacia(way,k);if(junction)s.dacia=junction
 connect(s,outerRules[way])
 let count=Math.ceil(s.l/65)
 for(let j=0;j<count;j++){
 let p=t=>[s.a[0]+s.u*t*s.l/count,s.a[1]+s.v*t*s.l/count]
 cellAt(...p(j+.5)).roads.push(Object.assign(segment(p(j),p(j+1)),{w,n,type,way,span,profile,total,source:s,dir:s.dir,startAt:startAt+j*s.l/count}))
 }
 startAt+=s.l
 }
}
import {prepareRenasterii} from './renasterii.mjs'
prepareRenasterii(streets,H,lift)
const bicDeck=ismailDeck(streets,H)
if(bicDeck)for(let i=1;i<bicDeck.median.length;i++){
 const a=bicDeck.median[i-1],b=bicDeck.median[i]
 if(b[0]-a[0]>1)continue
 const cell=cellAt(a[0],a[1])
 const vertex=(x,z)=>pt([x,z],bicDeck.offset(x,z)+.137)
 ;(cell.median??=[]).push([vertex(a[0],a[1]),vertex(a[0],a[2]),vertex(b[0],b[2]),vertex(b[0],b[1])])
}
for(let part of chunksData)for(let [i,j,packed,trees,canopy] of part){
 Object.assign(eastCell(i,j),{packed,trees,canopy})
}
chunksData.length=0
for(let [q,w] of E.water)for(let k=1;k<q.length;k++){
 let s=segment(q[k-1],q[k]);cellAt(...s.a).water.push([s,w])
}
for(let q of E.paths)for(let k=1;k<q.length;k++){
 let s=segment(q[k-1],q[k]);cellAt(...s.a).paths.push(s)
}

for(let [i,j,mask] of E.land)eastCell(i,j).land=mask
// Setbacks along Igor Vieru, with a clear entrance to the supermarket.
for(let X=3950;X<4325;X+=11){

 let street=E.path.slice(214).reduce((p,b,i,list)=>{
 if(!i)return p
 let s=segment(list[i-1],b),a=close(s,X,-2895)
 return a.d<p.d?a:p
 },{d:Infinity})
 if(street.x>4277)break
 for(let side of [-1,1]){
 let Z=street.z+side*(9.6+2*sin(X))
 if(side===1&&X>4115&&X<4160)continue
 cellAt(X,Z).trees.push([X,Z])
 }
}
let lastEastX=Infinity,lastEastZ=Infinity
function refreshEast(px,pz){
 if(rebuildRails){
  rebuildRails=false;lastEastX=Infinity
  for(let [key,group] of activeEast)if(group.userData.hit.some(([,s])=>s.rail!==undefined)||group.userData.span)unloadEast(key,group)
 }
 if(hypot(px-lastEastX,pz-lastEastZ)<45)return
 lastEastX=px;lastEastZ=pz
 let needed=new Set(),r=renderer.isWebGLRenderer?(innerWidth<850?390:495):245
 for(let i=floor((px-r)/200)-1;i<=floor((px+r)/200)+1;i++)
 for(let j=floor((pz-r)/200)-1;j<=floor((pz+r)/200)+1;j++){
 let k=i*4096+j,cell=sectors.get(k)
 if(!cell||hypot(i*200+100-px,j*200+100-pz)>r+145)continue
 needed.add(k)
 if(!activeEast.has(k)){
 let group=buildEast(cell);activeEast.set(k,group);scene.add(group)
 }
 let group=activeEast.get(k)
 let dx=abs(group.userData.cx-px),dz=abs(group.userData.cz-pz)
 let edge=hypot(max(0,dx-100),max(0,dz-100))
 let nearDetail=edge<(quality==="eco"?112:quality==="high"?270:smallScreen?160:235)+(group.userData.detailed?38:0)
 group.userData.detailed=nearDetail
 for(let o of group.children){
 if(o.userData.closeTree)o.visible=edge<(smallScreen?145:245)
 if(o.userData.wallLOD)o.visible=o.userData.wallLOD===(nearDetail?1:2)
 }
 }
 for(let [key,group] of activeEast)if(!needed.has(key))unloadEast(key,group)
}
function unloadEast(key,group){
 lampSites.delete(group.userData.hit)
 for(let [id,s] of group.userData.hit){
 let list=cells.get(id),i=list.indexOf(s);if(i!==-1)list.splice(i,1)
 if(!list.length)cells.delete(id)
 }
 scene.remove(group)
 group.children.forEach(o=>{if(o.isInstancedMesh)o.dispose();else o.geometry.dispose()})
 activeEast.delete(key)
}
let eastKit
function buildEast(cell){
 // Dependențele sunt luate o singură dată, la primul sector, când toate sunt deja definite.
 eastKit??={H,T,airportPlane,ball,bedDepth,bedTile,bridge,broadcastTower,cable,circle,conflictsDeck,crown,cube,customWall,destinations,districtLeaves,districtWall,flat,foliageMaterial,glazing,groundQuad,inRoad,index,innerIsmail,inst,instances,lakeTile,lawn,leafCards,leaves,lift,luminaire,mesh,nearSignal,paintRoad,parkBoard,paving,pick,pole,poly,pt,quad,rand,renderer,riverDistance,road,segment,sharedEast,shoreline,slabSkins,soil,strip,styles,towerStyle,towerWall,tri,trunk,tuft,vieruWall,waterMat,
  get batches(){return batches},set batches(v){batches=v},
  get seed(){return seed},set seed(v){seed=v}}
 return buildEastSector(cell,eastKit)
}
const {leaves,crown,tuft,trunk,sharedEast}=eastGeometry(T)

for(let s of streets)for(let i=floor((min(s.a[0],s.b[0])-40)/30);i<=floor((max(s.a[0],s.b[0])+40)/30);i++)for(let j=floor((min(s.a[1],s.b[1])-40)/30);j<=floor((max(s.a[1],s.b[1])+40)/30);j++){let k=i*4096+j;if(!roadCells.has(k))roadCells.set(k,[]);roadCells.get(k).push(s)}
let cube=new T.BoxGeometry,ball=new T.DodecahedronGeometry(1),circle=new T.CylinderGeometry(1,1,1,14),instances=new Map
function inst(g,k,x,y,z,w,h,d,r=0){if(!instances.has(g))instances.set(g,[]);let o=new T.Object3D;o.position.set(x,y,z);o.rotation.y=r;o.scale.set(w,h,d);o.updateMatrix();instances.get(g).push([o.matrix,new T.Color(k)])}
let cells=new Map
function index(s,hit){for(let i=floor((min(s.a[0],s.b[0])-5)/20);i<=floor((max(s.a[0],s.b[0])+5)/20);i++)for(let j=floor((min(s.a[1],s.b[1])-5)/20);j<=floor((max(s.a[1],s.b[1])+5)/20);j++){let k=i*4096+j;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(s);if(hit)hit.push([k,s])}}
const signalMap=new Map(signals.map(([X,Z,d])=>[[X,Z].join(),d]))
const arms=new Map()
for(const s of streets)if(s.w>=4&&s.type!=='service'){
 for(const p of [s.a,s.b]){
  const key=p.join()
  if(!arms.has(key))arms.set(key,[])
  arms.get(key).push(s)
 }
}
function paintRoad(s){
 const t=s.source||s,w=s.w,one=abs(t.dir)===1,base=(s.startAt||0)-(t.startAt||0)
 if(w<5.7)return
 const white=0xfffaeb
 function line(off,a,b,width=.14){
  a=max(0,a-base);b=min(s.l,b-base)
  if(a<b)strip(s,width,off,.202,white,flat,a,b)
 }
 let lo=0,hi=t.l
 for(const d of [1,-1]){
  const p=d===1?t.b:t.a,links=arms.get(p.join())||[]
  const cross=links.filter(o=>o!==t&&abs(o.u*t.u+o.v*t.v)<.91)
  const dir=signalMap.get(p.join())
  const signal=dir!==undefined&&!(dir==='forward'&&d<0||dir==='backward'&&d>0)
  const junction=links.length>=3&&cross.length
  if(!junction&&!signal)continue
  const gap=max(signal?3:0,...cross.map(o=>o.w/2+.75))
  const cut=min(t.l,gap)
  if(d===1)hi=t.l-cut
  else lo=cut
  // Infer minor approaches only at unsignalised T junctions. No STOP inventory in extract.
  const minor=junction&&links.length===3&&cross.length===2&&cross.every(o=>o.w>=w+2)&&!signalMap.has(p.join())
  if((signal||minor)&&(!one||d===t.dir)&&t.dir!==2&&t.l>1){
   const back=min(t.l-.32,gap+.38)
   const f=d===1?t.l-back:back
   line(one?0:d*w/4,f-.22,f+.22,(one?w:w/2)-.55)
  }
 }
 if(hi-lo<.25)return
 for(const side of [-1,1]){
  if(side===-1&&t.dacia?.shared){
   for(let j=lo-(t.startAt+lo)%6;j<hi;j+=6)line(-w/2+.1,max(j,lo),min(j+2,hi),.115)
  }else line(side*(w/2-.28),lo,hi,.115)
 }
 const lanes=one?max(1,Math.round(w/3.5)):2*max(1,Math.round(w/7))
 for(let i=1;i<lanes;i++){
  const off=w*(i/lanes-.5)
  if(!one&&i*2===lanes&&(lanes>=4||s.span)){
   for(const r of [-.155,.155])line(r,lo,hi)
   continue
  }
  const a=lo>0?min(hi,lo+10):lo,b=hi<t.l?max(a,hi-10):hi
  line(off,lo,a);line(off,b,hi)
  if(!one&&off===0&&(s.profile||t.type==='primary'))line(off,a,b)
  else for(let j=a-((a+(t.startAt||0))%7);j<b;j+=7)line(off,max(a,j),min(j+3,b))
 }
}
for(let i=0;i<extensionStart;i++)paintRoad(streets[i])
barriers.forEach(s=>index(s))
const labRails=[[-86,-30,486,-30],[-86,222,486,222],[-86,-30,-86,222],[486,-30,486,222],[-88,258,486,258],[-88,258,-88,832],[-88,832,486,832],[486,258,486,600],[486,640,486,832],[486,600,3352,600],[486,640,3352,640],[3345,600,3345,640]].map(([x,z,u,v])=>segment([origin+x,z],[origin+u,v]))
for(const [x,z,r] of [...lanes.map(q=>[q[3]+14,q[2]==='kerbs'?336:q[1],7.3]),[150,272,7.8],[28,336,7.8],[360,32,6.8],...[500,1000,1500,2000,2500,3000].map(n=>[n-50,620,10.8])]){
 for(const side of [-1,1]){
  const p=[origin+x+.1,z+side*r]
  labRails.push({...segment(p,p),r:.11})
 }
}
function obstacles(x,z){if(x>origin-1000)return labRails;return cells.get(floor(x/20)*4096+floor(z/20))||[]}
function pole(x,z,r,hit,rail,signal=false){index({...segment([x,z],[x,z]),r,rail,signal},hit)}
function nearSignal(X,Z){return obstacles(X,Z).some(t=>t.signal&&hypot(X-t.a[0],Z-t.a[1])<2.1)}
function inRoad(x,z){if(parkingArea(x,z))return true;if(x>origin-1000)return paved(x,z);return (roadCells.get(floor(x/30)*4096+floor(z/30))||[]).some(s=>close(s,x,z).d<s.w*.5+.65)}
for(let [x,z,u,v] of posts){if(clearView(x,z)||hypot(x-360,z+153)<12)continue;if(inRoad(x,z))continue;let y=H(x,z);inst(cube,0x3f4548,x,y+4,z,.15,8,.15);inst(cube,0x4f5659,x+u,y+8,z+v,2.2,.12,.13,-atan2(v,u));inst(cube,0xe6e1d3,x+u*2,y+7.86,z+v*2,1.3,.19,.44,-atan2(v,u));luminaire(null,x+u*2,y+7.86,z+v*2);pole(x,z,.12)}
function contains(q,x,z){let yes=false;for(let i=0,j=q.length-1;i<q.length;j=i++){let [a,b]=q[i],[c,d]=q[j];if((b>z)!=(d>z)&&x<(c-a)*(z-b)/(d-b)+a)yes=!yes}return yes}
// A solid branching trunk and individually tilted leaf clusters. Far trees
// retain three crossing crowns while the smaller outer boughs drop out.
const grove=new Map(),twigGeo=new T.CylinderGeometry(.56,1,1,6)
const leafCards=Array.from({length:4},(_,i)=>{
 const plane=new T.PlaneGeometry(1,1),uv=plane.attributes.uv
 for(let j=0;j<uv.count;j++)uv.setXY(j,(i%2+.012+uv.getX(j)*.976)/2,(floor(i/2)+.012+uv.getY(j)*.976)/2)
 return plane
})
const foliageMaterial=new T.MeshLambertMaterial({map:canopyMap,alphaTest:.49,side:T.DoubleSide})
foliageMaterial.shadowSide=T.DoubleSide
const districtLeaves=foliageMaterial.clone();districtLeaves.vertexColors=true;districtLeaves.userData.lit=true
function groveTree(X,Z,h,w){
 const y=H(X,Z),cell=floor(X/84)*4096+floor(Z/84)
 if(!grove.has(cell))grove.set(cell,[])
 let list=grove.get(cell),rot=rand()*6.28,variant=floor(rand()*4)
 let tint=new T.Color().setScalar(.78+rand()*.45)
 let base=new T.Vector3(X,y-.14,Z),fork=new T.Vector3(X+.23*sin(rot),y+h*.39,Z+.23*cos(rot))
 function branch(a,b,r,detail){
 let o=new T.Object3D,dir=b.clone().sub(a)
 o.position.copy(a).lerp(b,.5);o.scale.set(r,dir.length(),r)
 o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());o.updateMatrix()
 list.push([twigGeo,o.matrix,new T.Color(0x584131),detail])
 }
 branch(base,fork,.034*h,false)
 function crown(p,angle,tilt,W,L,detail){
 let o=new T.Object3D
 o.position.copy(p);o.rotation.set(tilt,angle,.12*sin(angle*7),'YXZ')
 o.scale.set(W,L,1);o.updateMatrix()
 list.push([leafCards[variant],o.matrix,tint,detail])
 }
 let top=new T.Vector3(X,y+.73*h,Z)
 for(let i=0;i<3;i++)crown(top,rot+i*PI/3,(i-1)*.23,w*2.35,h*.83,false)
 for(let i=0;i<5;i++){
 let t=rot+i*2.4,r=w*(.35+.3*rand()),p=new T.Vector3(X+sin(t)*r,y+h*(.6+.22*rand()),Z+cos(t)*r)
 branch(fork,p,.016*h,true)
 crown(p,t,.57*signOf(i),w*1.52,h*.52,true)
 }
 function signOf(i){return i%2?1:-1}
 contact(X,Z,1.38,1.38,.68)
 contact(X+h*.31,Z-h*.17,w*1.72,w*1.34,.4)
}

for(let q of D.g){let X=q.map(p=>p[0]),Z=q.map(p=>p[1]);for(let i=max(-800,min(...X));i<min(800,max(...X));i+=7)for(let j=max(-800,min(...Z));j<min(800,max(...Z));j+=7)if(contains(q,i,j)){
 if(renderer.isWebGLRenderer||centralArea(i,j))groundQuad(lawn,pt([i,j],.03),pt([i+7,j],.03),pt([i+7,j+7],.03),pt([i,j+7],.03))
 else quad(flat,pt([i,j],.03),pt([i+7,j],.03),pt([i+7,j+7],.03),pt([i,j+7],.03),0x92ad62);if(rand()<.24)trees.push([i,j])}}
for(let [x,z] of [...D.t,...trees]){
 if(clearView(x,z)||hypot(x-360,z+153)<12)continue
 if(x>-146&&x<-94&&abs(z+136.5)<19)continue
 if(obstacles(x,z).some(s=>close(s,x,z).d<2))continue
 if(abs(x-z-66)<45&&x>-94&&x<139)continue;if(inRoad(x,z))continue;let y=H(x,z),h=5+rand()*5,w=h*.32;if(conflictsDeck(x,z,w*1.6,h*1.6))continue
 // Micle: omit the Alecsandri tree between the chase camera and the taxi.
 // Consume its usual random draws to keep the surrounding trees unchanged.
 if(hypot(x-353.15,z-506.20)<.1){
  for(let j=0;j<(centralArea(x,z)||renderer.isWebGLRenderer?13:12);j++)rand()
  continue
 }
 pole(x,z,.26)
 if(centralArea(x,z)||renderer.isWebGLRenderer){
 let saved=seed
 groveTree(x,z,h*1.29,w*1.18);seed=saved
 for(let j=0;j<13;j++)rand()
 continue
 }
 inst(circle,0x654636,x,y+h*.26,z,.22,h*.54,.22)
 inst(ball,pick([0x72973b,0x568046,0x789b43,0x42764a,0x779638]),x,y+h*.72,z,w,h*.4,w,rand()*3)
 inst(ball,pick([0x94b340,0x669442,0x87a841]),x-.7,y+h*.86,z+.5,w*.8,h*.29,w*.88)
 for(let j=0;j<3;j++){let t=rand()*6.28;inst(ball,pick([0x456331,0x69813d,0x557238]),x+w*.64*cos(t),y+h*(.6+rand()*.19),z+w*.64*sin(t),w*.69,h*.245,w*.65,t)}
 if(abs(x-z-66)<140){
 for(let j=0;j<14;j++){
 let t=j*PI/7,b=t+PI/7,point=a=>pt([x+1.6+w*1.17*cos(a),z-.7+w*.78*sin(a)],.164)
 tri(flat,pt([x+1.6,z-.7],.164),point(t),point(b),0x6a6c62)
 }
 }else inst(circle,0x777962,x+1,y+.1,z-.4,w,.035,w*.78)
}
// Terraced lawns flank the pedestrian axis, with gaps for cross paths.
{
 const pos=(r,f,h=.064)=>pt([49+.714*r+.7*f,-53+.7*r-.714*f],h)
 for(let s of [-1,1])for(let [start,end] of [[6,42],[48,88],[97,109],[125,159],[166,181],[187,220]]){
 const inner=start>160?31:15
 for(let r=inner;r<59;r+=4)for(let f=start;f<end;f+=4){
 let q=Math.min(end,f+4),p=Math.min(59,r+4)
 let [a,,b]=pos(s*(r+p)/2,(f+q)/2)
 if(!inRoad(a,b))groundQuad(lawn,pos(s*r,f),pos(s*p,f),pos(s*p,q),pos(s*r,q))
 }
 for(let r=inner;r<54;r+=.86){
 let [a,y,b]=pos(s*r,start+.47)
 if(inRoad(a,b))continue
 pole(a,b,.41)
 inst(cube,0x405e25,a,y+.18,b,.9,.36,.83,-.775)
 for(let j=0;j<3;j++){
 let [x,h,z]=pos(s*(r+j*.28),start+.47+.19*cos(r*4+j))
 inst(cube,[0xb83947,0xffdfaa,0xe57552][Math.floor(r/5)%3],x,h+.39+.05*sin(r*6+j),z,.23,.14,.26,r+j)
 }
 }
 }
}
function promenade(X,Z,r,lamp){
 if(inRoad(X,Z)||obstacles(X,Z).some(s=>close(s,X,Z).d<1.6))return
 const Y=H(X,Z)+.08
 function piece(f,y,b,w,h,d,k,g=cube){
 inst(g,k,X+cos(r)*f+sin(r)*b,Y+y,Z-sin(r)*f+cos(r)*b,w,h,d,r)
 }
 const iron=0x293535
 if(lamp){
 piece(0,.35,0,.2,.77,.2,iron,circle)
 piece(0,2.38,0,.075,4.1,.075,iron,circle)
 for(let y of [.8,3.8,4.2])piece(0,y,0,.134,.15,.134,0x806344,circle)
 luminaire(null,X,Y+4.66,Z)
 piece(0,4.66,0,.31,.43,.31,0xffefca,ball)
 piece(0,5.04,0,.36,.15,.36,iron,circle)
 piece(0,5.24,0,.094,.19,.094,iron,ball)
 contact(X,Z,1,1,.48);pole(X,Z,.16)
 }else{
 for(let side of [-.87,.87]){
 piece(side,.26,0,.1,.49,.56,iron)
 piece(side,.68,-.25,.075,.65,.08,iron)
 piece(side,.61,0,.068,.07,.63,iron)
 piece(side,.54,.24,.065,.22,.07,iron)
 }
 for(let i=0;i<4;i++)piece(0,.47,-.21+i*.148,2.13,.052,.13,0x9d542d)
 for(let i=0;i<3;i++)piece(0,.63+.15*i,-.3,2.13,.13,.06,0x944c2e)
 piece(1.67,.43,0,.26,.84,.26,0x38504b,circle)
 piece(1.67,.86,0,.28,.05,.28,iron,circle)
 for(let f of [-.79,-.26,.26,.79,1.67])pole(X+cos(r)*f,Z-sin(r)*f,.32)
 contact(X,Z,2,.95,.6,-r)
 }
}
// Keep the main sightlines and footways open through the square.
for(let side of [-1,1])for(let i=0;i<9;i++){
 let f=18+i*13,offset=side*(i<3?10.4:12.5)
 promenade(49+.7*f+.714*offset,-53-.714*f+.7*offset,-.775+PI/2*side,i%2===0)
}
for(let s of streets){
 if(!s.n.includes('Ștefan cel Mare')||s.l<38||!centralArea(...s.a))continue
 for(let side of [-1,1])for(let f=20;f<s.l-14;f+=28){
 let r=(s.w/2+2.6)*side
 promenade(s.a[0]+s.u*f-s.v*r,s.a[1]+s.v*f+s.u*r,-atan2(s.v,s.u)+(side>0?PI:0),false)
 }
}
for(let i of [-1,1])for(let j of [-1,1])contact(49+2.84*(i-j),-53+2.84*(i+j),4,4,.72)
shadeAtlas.needsUpdate=true

function mesh(g,m,parent,x=0,y=0,z=0){let obj=new T.Mesh(g,m)
 if(m.isMeshLambertMaterial){
 if(!g.attributes.normal)g.computeVertexNormals()
 obj.castShadow=m!==road;obj.receiveShadow=true
 if(!m.userData.lit){cityMaterial(m);m.userData.lit=true}
 }else if(m.isMeshStandardMaterial){obj.castShadow=parent!==cab;obj.receiveShadow=true}
 parent.add(obj);obj.position.set(x,y,z);return obj}
function box(parent,k,x,y,z,w,h,d,g=cube){let o=mesh(g,k.isMaterial?k:new T.MeshStandardMaterial({color:k,roughness:.65}),parent,x,y,z);o.scale.set(w,h,d);return o}
let cab=new T.Group;scene.add(cab)
const yellow=0xffac00,black=0x171d24,glass=0x243b51
let wheels=[]
// Analytic sky and skyline reflections avoid a second scene render.
function enamel(material,glass){
 const mirror=glass==='mirror'
 material.customProgramCacheKey=()=>mirror?'taxi-mirror':glass?'taxi-glass':'taxi-paint'
 material.onBeforeCompile=shader=>{
 Object.assign(shader.uniforms,lighting)
 shader.fragmentShader=skySample+'\nuniform vec3 horizon,zenith,solar;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
 vec3 n=inverseTransformDirection(normal,viewMatrix);
 vec3 ray=reflect(-inverseTransformDirection(normalize(vViewPosition),viewMatrix),n);
 float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
 float tower=.075+.12*sin(ray.x*24.)+.042*cos(ray.z*62.);
 vec3 sky=skySample(ray,mix(horizon,zenith,smoothstep(.04,.93,ray.y)));
 vec3 env=mix(horizon*.056,sky,smoothstep(tower-.025,tower+.035,ray.y));
 float glint=pow(max(0.,dot(ray,solar)),155.);
 float chroma=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))-min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b));
 float metal=(1.-smoothstep(.035,.12,chroma))*smoothstep(.13,.62,diffuseColor.g);
 float reflection=.055+.32*edge+metal*.22;
 ${mirror?`
 // A real mirror shows only what is behind the car: sky, skyline and the road running away.
 vec3 lane=mix(horizon*.62,vec3(.10,.105,.115)*(.25+dot(horizon,vec3(.33))),smoothstep(.0,.22,-ray.y));
 outgoingLight=mix(lane,mix(horizon*.30,sky,smoothstep(tower*.6-.02,tower*.6+.02,ray.y)),smoothstep(-.008,.008,ray.y))*vec3(.90,.95,1.)+glint;`
 :glass?'outgoingLight=mix(outgoingLight*.26,env*vec3(.55,.74,.9),.43+edge*.5)+glint*.65;':'outgoingLight=outgoingLight*(1.-.24*reflection)+env*reflection+glint*.84;'}
 #include <opaque_fragment>`)
 }
}

// AirplaneChef, Toyota Prius. Batched by moving panel and finish.
const [layout,bufferTaxi]=await Promise.all([required('prius/chef.json'),required('prius/chef.bin',{kind:'binary'})])
const brakes=new T.MeshStandardMaterial({color:0xaa0911,emissive:0xff0602,side:T.DoubleSide})
const beams=new T.MeshStandardMaterial({color:0xbbcddd,emissive:0xe1f2ff,side:T.DoubleSide})
const finishes={lens:new T.MeshStandardMaterial({color:0x9e0014,transparent:true,opacity:.43,depthWrite:false,roughness:.2}),clear:new T.MeshStandardMaterial({color:0x405068,transparent:true,opacity:.36,depthWrite:false,roughness:.15}),tail:brakes,beam:beams,solid:new T.MeshStandardMaterial({vertexColors:true,metalness:.22,roughness:.32,side:T.DoubleSide}),glass:new T.MeshStandardMaterial({color:0x284662,transparent:true,opacity:.76,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})}
enamel(finishes.solid,false);enamel(finishes.glass,true)
const signalLevels={}
let cursorTaxi=0
for(const [panel,finish,count,num] of layout){
 const g=new T.BufferGeometry(),data=new Float32Array(bufferTaxi,cursorTaxi,count*9)
 cursorTaxi+=count*36
 for(const [j,key] of ['position','normal','color'].entries()){
  const a=new Float32Array(count*3)
  for(let i=0;i<count;i++)for(let h=0;h<3;h++)a[i*3+h]=data[i*9+j*3+h]
  g.setAttribute(key,new T.BufferAttribute(a,3))
 }
 g.setIndex(new T.BufferAttribute(new Uint32Array(bufferTaxi,cursorTaxi,num),1));cursorTaxi+=num*4
 if((panel==='frontBumper'||panel==='rearBumper')&&finish==='solid'){
  const front=panel==='frontBumper'
  const groups=splitPriusBumper(g.attributes.position.array,g.index.array,front)
  for(const [bit,indices] of groups.entries()){
   const geometry=new T.BufferGeometry(),unique=[...new Set(indices)]
   const remap=new Map(unique.map((id,i)=>[id,i]))
   for(const [key,attr] of Object.entries(g.attributes)){
    const values=new Float32Array(unique.length*3)
    unique.forEach((id,i)=>values.set(attr.array.subarray(id*3,id*3+3),i*3))
    geometry.setAttribute(key,new T.BufferAttribute(values,3))
   }
   geometry.setIndex(indices.map(id=>remap.get(id)))
   const part=mesh(geometry,finishes.solid,cab)
   part.name=panel
   if(bit)Object.assign(part.userData,{lampBit:front?bit:bit*4,lampHousing:true})
  }
  continue
 }
 if(['beam','tail','lens','clear'].includes(finish)){
  // The Prius asset combines left and right lamps in one indexed mesh.
  const halves=[[],[]],p=g.attributes.position
  for(let i=0;i<num;i+=3){
   const a=g.index.getX(i)
   halves[Number(p.getX(a)>0)].push(a,g.index.getX(i+1),g.index.getX(i+2))
  }
  for(const [i,indices] of halves.entries()){
   const geometry=g.clone().setIndex(indices),mat=finishes[finish].clone()
   if(finish==='lens'||finish==='clear'){
    const uv=new T.BufferAttribute(new Float32Array(count*2),2)
    for(let j=0;j<count;j++){
     const x=abs(p.getX(j)),y=p.getY(j),z=abs(p.getZ(j))
     uv.setXY(j,finish==='clear'?.5+(x-.65)-(z-1.94):.5+(x-.69)*2-(z-1.98),finish==='clear'?(y-.61)*3.6:(y-.7)*2)
    }
    geometry.setAttribute('uv',uv)
   }
   const part=mesh(geometry,mat,cab);part.name=panel
   const bit=lampBit(panel==='frontBumper',i?1:-1),rear=panel==='rearBumper'
   const center=finish==='beam'?new T.Vector3((i?1:-1)*BULBS.low.halo[0],...BULBS.low.halo.slice(1)):finish==='tail'?new T.Vector3(i ? .69 : -.69,.95,2.10):null
   const sig=signalLevels[bit]??={value:new T.Vector4()}
   // Intact and cracked glass share the same compartments. Copies of the car get plain glass.
   const cover=finish==='clear'||finish==='lens'
   if(cover){part.userData.plain=finishes[finish];signalGlass(mat,sig,rear)}
   part.userData.lampBit=bit
   part.userData.lampCover=finish==='clear'||finish==='lens'
   const lamp={part,mat,bit,center,finish,rear,sig,cover}
   if(finish==='beam'){
    // Two separate light sources in one housing.
    lamp.inner=new T.Vector3((i?1:-1)*BULBS.high.halo[0],...BULBS.high.halo.slice(1))
    lamp.bulbs=buildBulbs(T,texture,i?1:-1)
    part.add(lamp.bulbs.low,lamp.bulbs.high)
   }
   taxiLamps.push(lamp)
  }
  continue
 }
 const part=mesh(g,finishes[finish],cab);part.name=panel
 if(finish==='glass'){part.userData.glass=true;g.setAttribute('uv',new T.BufferAttribute(new Float32Array(count*2),2))}
 if(panel.startsWith('wheel')){
  g.computeBoundingBox();const center=g.boundingBox.getCenter(new T.Vector3)
  part.userData.corner=(center.x>0?2:0)+(center.z>0?1:0)
  part.userData.rest=center.y
  g.translate(-center.x,-center.y,-center.z);part.position.copy(center);wheels.push(part)
 }
}
const hubBrakes=buildBrakes(T,cab.children.find(o=>o.name==='core'&&!o.userData.glass),cab,wheels)
const tyres=createTyres(T,texture)
for(const wheel of wheels)tyres.fit(wheel)
// An optional sidewall photograph, only if textures/index.json lists it.
loadData('./textures/index.json').then(async({files})=>{
 const name='tire-sidewall.jpg'
 if(!files?.includes(name))return
 const image=await loadData('./textures/'+name,{kind:'binary'})
 tyres.photo(await createImageBitmap(new Blob([image],{type:'image/jpeg'}),{imageOrientation:'flipY'}))
}).catch(()=>{})
function badge(label,w,h,x,y,z,bg,fg){
 let map=texture(384,96,c=>{c.fillStyle=bg;c.fillRect(0,0,384,96);c.fillStyle=fg;c.font='bold 80px Arial';c.textAlign='center';c.fillText(label,192,78,350)})
 return mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,alphaTest:.4}),cab,x,y,z)
}
box(cab,black,0,1.49,.16,.693,.062,.293)
box(cab,0xffcb29,0,1.599,.16,.651,.175,.263)
badge('TAXI',.62,.166,0,1.599,.294,'#ffd13c','#111619')
badge('TAXI',.62,.166,0,1.599,.026,'#ffd13c','#111619').rotation.y=PI
badge('KIV  007',.49,.117,0,.79,2.16,'#fbfaf3','#152334').name='hatch'
badge('KIV  007',.48,.112,0,.451,-2.262,'#fcfcf9','#1a2127').rotation.y=PI
cab.children.at(-1).name='frontBumper'
// High-level brake lamp on the bar that splits the rear window.
const stopStrip=box(cab,new T.MeshBasicMaterial({color:0x3a0507}),0,1.213,2.083,.36,.02,.03)
stopStrip.name='hatch';stopStrip.userData.plain=stopStrip.material.clone()
// Pick a single receiver below the body. An overhead span is never a candidate.
function receiver(X,Z,base){
 const ground=H(X,Z),ref=base-ground-.16
 if(ref<.23)return null
 let best=null,delta=min(ref,.95)
 for(const s of roadCells.get(floor(X/30)*4096+floor(Z/30))||[]){
  if(!s.profile)continue
  const p=close(s,X,Z),diff=abs(lift(s,p.f,X,Z)-ref)
  if(p.d<=s.w*.5+1.65&&diff<delta){delta=diff;best=s}
 }
 return best
}
function makeCabShade(){
 const n=160,span=12,steps=12,map=texture(n,n,()=>{})
 map.generateMipmaps=false;map.minFilter=T.LinearFilter
 map.wrapS=map.wrapT=T.ClampToEdgeWrapping
 const ctx=map.image.getContext('2d'),geo=new T.PlaneGeometry(span,span,steps,steps)
 const patch=mesh(geo,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide,fog:false}),scene)
 patch.frustumCulled=false
 // Rounded cross sections in the Prius model frame, including tyre tread and roof sign.
 const samples=[]
 for(const [h,w,front,back] of [[.18,.84,-2.12,2.14],[.64,.88,-2.23,2.22],[.95,.81,-1.58,2.14],[1.44,.67,-.56,1.19],[1.67,.31,.02,.29]]){
  for(const k of [-1,1])for(const z of [front,back])samples.push(new T.Vector3(k*w,h,z+(z<0?.18:-.18)),new T.Vector3(k*w*.72,h,z))
 }
 for(const wheel of wheels)for(const d of [-.16,.16])samples.push(new T.Vector3(wheel.position.x,0,wheel.position.z+d))
 const q=new T.Quaternion(),dir=new T.Vector3(),v=new T.Vector3()
 let mode=-1,oldGap=-1,oldSlope=0,oldCross=0
 function hull(points,opacity,blur){
  if(points.length<3)return
  points.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
  const path=[]
  for(let i=0;i<2;i++){
   const start=path.length
   for(const p of points){
    while(path.length>=start+2){
     const a=path.at(-2),b=path.at(-1)
     if((b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0]))break
     path.pop()
    }
    path.push(p)
   }
   path.pop();points.reverse()
  }
  ctx.beginPath()
  for(const [x,z] of path)ctx.lineTo(n*(.5+x/span),n*(.5+z/span))
  ctx.closePath();ctx.lineJoin='round'
  ctx.globalAlpha=opacity;ctx.fill()
  for(let i=1;i<=4;i++){ctx.globalAlpha=opacity*.17;ctx.lineWidth=blur*i;ctx.stroke()}
 }
 return {patch,update(){
  patch.visible=cab.visible
  if(!cab.visible)return
  const {x:X,y:Y,z:Z}=cab.position
  const deck=receiver(x,z,Y),f=deck?(X-deck.a[0])*deck.u+(Z-deck.a[1])*deck.v:0
  const height=(u,w)=>H(X+u,Z+w)+(deck?lift(deck,f+deck.u*u+deck.v*w,X+u,Z+w):0)
  const base=height(0,0),gap=Y-base-.16,slope=(height(1,0)-height(-1,0))/2,cross=(height(0,1)-height(0,-1))/2
  const sun=lighting.solar.value
  if(mode!==hour||abs(q.dot(cab.quaternion))<.99996||abs(gap-oldGap)>.04||abs(slope-oldSlope)+abs(cross-oldCross)>.025||dir.distanceToSquared(sun)>.0005){
   mode=hour;q.copy(cab.quaternion);dir.copy(sun);oldGap=gap;oldSlope=slope;oldCross=cross
   const rise=max(.35,sun.y-sun.x*slope-sun.z*cross),cast=[],near=[]
   ctx.clearRect(0,0,n,n)
   for(const p of samples){
    v.copy(p).applyQuaternion(q)
    const h=max(0,gap+v.y-slope*v.x-cross*v.z)
    cast.push([v.x-sun.x*h/rise,v.z-sun.z*h/rise])
    if(h<.36)near.push([v.x,v.z])
   }
   hull(cast,[.32,.29,.06][hour],1.45)
   hull(near,.33,1.8)
   map.needsUpdate=true
  }
  const pos=geo.attributes.position
  patch.position.set(X,base,Z)
  for(let j=0,k=0;j<=steps;j++)for(let i=0;i<=steps;i++,k++){
   const u=span*(i/steps-.5),w=span*(j/steps-.5)
   pos.setXYZ(k,u,height(u,w)-base+.204,w)
  }
  pos.needsUpdate=true
 }}
}
// Door mirrors, see prius-mirror.mjs. The glass reflects the same analytic sky as the windows.
const mirrorMatt=new T.MeshStandardMaterial({vertexColors:true,roughness:.85,side:T.DoubleSide})
const mirrorGlass=new T.MeshStandardMaterial({color:0xc8d4dc,roughness:.05,side:T.DoubleSide}),mirrorLeds=[]
enamel(mirrorGlass,'mirror')
for(const side of [-1,1]){
 const parts=mirrorParts(side),led=new T.MeshBasicMaterial({color:0x4a2a10,side:T.DoubleSide})
 for(const [part,g] of Object.entries(parts)){
  const o=mesh(g,part==='housing'?finishes.solid:part==='glass'?mirrorGlass:part==='led'?led:mirrorMatt,cab)
  o.name=side<0?'mirrorL':'mirrorR'
  o.userData.mirror=true
  if(part==='led'){o.userData.plain=led.clone();mirrorLeds.push({mat:led,side,name:o.name})}
 }
}
// Dark carpet behind the boot lid; seen only while the lid is up.
const bootBay=mesh(loadBay(T),new T.MeshStandardMaterial({vertexColors:true,roughness:.97,side:T.DoubleSide}),cab)
bootBay.name='boot';bootBay.visible=false
// Copy the intact taxi before player damage can alter its panels.
const parkedPrius=cab.clone()
parkedPrius.visible=false
parkedPrius.traverse(o=>{if(o.userData.plain)o.material=o.userData.plain})
scene.add(parkedPrius)
// Cut panels share hinge lines with their glazing. No per-vertex warping.
const shell=cab.children.filter(o=>!wheels.includes(o)&&o!==bootBay).map(o=>{
 const rest=o.position.clone(),panel=o.name||(rest.z>1.8?(rest.y<.8?'rearBumper':'hatch'):rest.y>1.4?'roof':'core')
 return {o,rest,panel,rotation:o.quaternion.clone()}
})
// A steering wheel and pedals that move, and front seats, see driver-rig.mjs.
const cockpit=buildCockpit(T,cab.children.find(o=>o.name==='core'&&!o.userData.glass),cab,new T.MeshStandardMaterial({color:0x4a4d52,roughness:.95}))
// One chassis-mounted mesh, independent of the hinged panels.
function powertrain(){
 const positions=[],colors=[],normals=[],indices=[]
 function add(g,k,x=0,y=0,z=0){
  const c=new T.Color(k),base=positions.length/3
  g.translate(x,y,z)
  const {position:p,normal:n}=g.attributes
  for(let i=0;i<p.count;i++){
   positions.push(p.getX(i),p.getY(i),p.getZ(i))
   normals.push(n.getX(i),n.getY(i),n.getZ(i));colors.push(c.r,c.g,c.b)
  }
  for(let i=0;i<(g.index?.count??p.count);i++)indices.push(base+(g.index?g.index.getX(i):i))
  g.dispose()
 }
 const block=(k,x,y,z,w,h,d)=>add(new T.BoxGeometry(w,h,d),k,x,y,z)
 const cap=(k,x,y,z,r,h)=>add(new T.CylinderGeometry(r,r,h,12),k,x,y,z)
 const pipe=(k,r,...points)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),12,r,7,false),k)
 const black=0x14181c,steel=0x67717b,alloy=0xb3babd,grey=0x333a43,orange=0xf56712
 block(black,0,.285,-1.62,1.31,.09,.92)
 block(grey,0,.61,-1.31,1.36,.63,.1)
 for(let s of [-1,1]){
  block(black,s*.628,.55,-1.58,.08,.51,.5)
  block(steel,s*.55,.4,-1.73,.11,.14,.74)
  block(0xf7b918,s*.604,.814,-1.56,.075,.039,.41)
 }
 // Radiator, tie bar, radiator cap and crash reinforcement
 block(black,0,.526,-2.015,1.13,.37,.075)
 for(let i=0;i<16;i++)block(steel,0,.372+i*.02,-2.057,1.06,.008,.012)
 for(let s of [-1,1])block(grey,s*.49,.53,-2.072,.048,.36,.025)
 block(grey,0,.719,-1.993,1.2,.045,.086)
 block(steel,0,.405,-2.102,1.32,.08,.064)
 block(alloy,0,.741,-1.998,.094,.035,.058)
 cap(0xe4b222,.46,.75,-1.99,.034,.02)
 // Combustion engine and four intake runners
 block(steel,-.225,.57,-1.633,.51,.434,.412)
 block(black,-.236,.811,-1.59,.48,.073,.337)
 block(grey,-.23,.85,-1.59,.387,.019,.276)
 for(let i=0;i<4;i++){
  const x=-.397+i*.096
  pipe(black,.039,[x,.79,-1.72],[x,.765,-1.84],[x,.63,-1.91],[x,.58,-1.84])
  block(steel,x,.864,-1.565,.014,.01,.155)
 }
 cap(black,-.4,.874,-1.68,.041,.044)
 cap(0xf4b513,-.067,.8,-1.83,.019,.042)
 // Ribbed inverter cover, insulated leads and coolant reservoir
 block(steel,.28,.59,-1.586,.392,.412,.377)
 block(alloy,.28,.808,-1.586,.399,.038,.374)
 for(let i=0;i<9;i++)block(0x899397,.157+i*.03,.833,-1.57,.013,.018,.25)
 for(let s of [-1,1])for(let t of [-1,1])cap(grey,.28+s*.173,.834,-1.59+t*.15,.012,.014)
 for(let i=0;i<3;i++){
  const x=.146+i*.059
  pipe(orange,.021,[x,.758,-1.75],[x,.758,-1.833],[x+.043,.65,-1.878],[x+.075,.46,-1.82])
 }
 block(0xd9d8bd,.516,.716,-1.855,.128,.116,.166)
 block(0xba635e,.516,.67,-1.855,.13,.048,.168)
 cap(black,.516,.792,-1.855,.039,.036)
 cap(0x2785c0,-.521,.775,-1.827,.041,.042)
 pipe(black,.028,[-.5,.68,-2],[-.524,.739,-1.91],[-.54,.797,-1.68],[-.42,.733,-1.61])
 pipe(grey,.029,[.4,.65,-1.99],[.39,.735,-1.88],[.346,.738,-1.74])
 // Strut towers, washer neck, fuse block and ribbed air intake.
 for(let sign of [-1,1]){
  const X=.542*sign
  cap(0xf1aa12,X,.838,-1.45,.094,.046)
  cap(grey,X,.87,-1.45,.064,.03)
  cap(alloy,X,.886,-1.45,.022,.016)
  for(let j=0;j<3;j++)cap(alloy,X+.076*cos(j*2.094),.868,-1.45+.076*sin(j*2.094),.009,.014)
  block(black,sign*.669,.524,-1.775,.068,.37,.45)
  for(let i=0;i<4;i++)cap(alloy,.59*sign,.837,-1.58-i*.052,.009,.012)
 }
 block(black,.534,.773,-1.654,.119,.13,.175)
 block(0xb5231b,.53,.845,-1.697,.078,.018,.065)
 cap(0xdbdcd7,-.521,.716,-1.827,.033,.092)
 pipe(black,.034,[-.428,.8,-1.505],[-.508,.815,-1.558],[-.526,.791,-1.697],[-.39,.695,-1.879])
 for(let i=0;i<7;i++)add(new T.CylinderGeometry(.038,.038,.009,14).rotateX(1.38),grey,-.521,.805-i*.003,-1.59-i*.014)
 for(let i=0;i<4;i++){
  const X=-.38+i*.091
  block(black,X,.868,-1.489,.051,.035,.057)
  cap(alloy,X,.888,-1.49,.009,.008)
 }
 pipe(grey,.012,[-.55,.885,-1.41],[-.28,.909,-1.397],[.25,.913,-1.41],[.53,.877,-1.435])
 block(black,0,.922,-1.345,1.26,.05,.12)
 for(let i=0;i<32;i++)block(steel,-.574+i*.037,.949,-1.345,.012,.005,.066)
 const g=new T.BufferGeometry()
 for(const [k,v] of Object.entries({position:positions,normal:normals,color:colors}))g.setAttribute(k,new T.Float32BufferAttribute(v,3))
 g.setIndex(indices)
 return mesh(g,new T.MeshStandardMaterial({vertexColors:true,metalness:.18,roughness:.52}),cab)
}
const bay=powertrain()
// Inner liner follows the actual bonnet mesh throughout opening, impact and repair.
for(const {o,panel} of shell)if(panel==='hood'){
 const liner=o.geometry.clone()
 liner.translate(0,-.018,0)
 mesh(liner,new T.MeshStandardMaterial({color:0x24292e,roughness:.94,side:T.DoubleSide}),o)
 for(const side of [-1,1]){
  const rail=box(o,0x44484a,side*.44,.85,-1.721,.028,.027,.686)
  rail.rotation.x=-.329;rail.rotation.y=side*.21
  box(o,0x55595d,side*.49,.963,-1.411,.065,.037,.14).rotation.x=-.23
 }
 box(o,0x383c41,0,.756,-2.014,.93,.025,.035)
 box(o,0x989d9e,0,.733,-2.011,.095,.043,.018)
}
function showHood(angle){
 if(loosePanels.has("hood"))return
 const hinge=new T.Vector3(0,1.015,-1.26)
 for(const {o,panel,rest} of shell)if(panel==='hood'){
  o.rotation.x=angle;o.position.copy(rest).sub(hinge).applyQuaternion(o.quaternion).add(hinge)
 }
}
import {deformation,deformPanel,restorePanel} from './crumple.mjs'
const bonnetParts=shell.filter(t=>t.panel==='hood').flatMap(({o})=>o.children.map(o=>({o,panel:'hood',rest:o.position.clone(),rotation:o.quaternion.clone()})))
const dentParts=[...shell,...bonnetParts,{o:bay,panel:'engineBumper',rest:bay.position.clone(),rotation:bay.quaternion.clone()}]
let damaged=false
let radiator=0,shake=0,demoSpeed=0,demoView=false,inspectTime=0
// A laminated cracked layer attached to each moving window, generated only on impact.
let fractureMap=null
import {glassDamage} from './glass.mjs'
let fractureMaterial
function crackMaterial(){
 if(fractureMaterial)return fractureMaterial
 fractureMap??=texture(1024,512,c=>{
 let seed=547
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function line(points,width,alpha){
 c.beginPath();for(const [x,y] of points)c.lineTo(x,y)
 c.strokeStyle='rgba(8,19,30,.8)';c.lineWidth=width+1.6;c.stroke()
 c.strokeStyle='rgba(227,247,255,'+alpha+')';c.lineWidth=width;c.stroke()
 }
 for(const [cx,cy] of [[338,327],[775,120]]){
 const rays=[]
 for(let i=0;i<25;i++){
 const a=(i+random()*.7)*PI*2/25
 let X=cx,Y=cy,ray=[[cx,cy]]
 for(let j=0;j<21;j++){
 const angle=a+(random()-.5)*.59,d=8+j*4
 X+=cos(angle)*d;Y+=sin(angle)*d;ray.push([X,Y])
 if(j>2&&random()<.33)line([[X,Y],[X+d*cos(angle+.74),Y+d*sin(angle+.74)],[X+d*2*cos(angle+.5),Y+d*2*sin(angle+.5)]],1,.55)
 }
 line(ray,1+random()*2,.85);rays.push(ray)
 }
 for(let i=0;i<25;i++)for(let j=1;j<11;j++)if(random()<.66-j*.036)line([rays[i][j],rays[(i+1)%25][j]],1.6,.68)
 }
 })
 return fractureMaterial=new T.MeshBasicMaterial({map:fractureMap,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3})
}
const windows=glassDamage(shell,crackMaterial)
const shatteredLamp=new T.MeshStandardMaterial({roughness:.89,flatShading:true,side:T.DoubleSide,map:texture(128,128,c=>{
 c.fillStyle='#242932';c.fillRect(0,0,128,128)
 c.strokeStyle='#99a6ae';c.lineWidth=1.6
 for(let i=0;i<17;i++){
  const t=i*2.4,r=19+12*sin(i*7)
  c.beginPath();c.moveTo(64,64);c.lineTo(64+r*cos(t+.28),64+r*sin(t+.28))
  c.lineTo(64+82*cos(t),64+82*sin(t));c.stroke()
 }
})})
const crackedCover=finishes.clear.clone()
crackedCover.map=shatteredLamp.map
crackedCover.opacity=.62
for(const lamp of taxiLamps)if(lamp.cover)lamp.cracked=signalGlass(crackedCover.clone(),lamp.sig,lamp.rear)
let lastKnock=0
function updateLamps(braking,reversing=false,dt=0){
 // Suspension speed shakes a loose lamp.
 let bump=0
 const q=car?.state,jolt=q?abs((q.vy||0)-lastKnock):0
 lastKnock=q?.vy||0;bump=dt?jolt/max(dt,.008)*.12:0
 const turning=blinkers.state,lit=lightsOn(),steady=lit&&lights.state.low
 for(const bit of LAMP_BITS){
  const contact=contactOf.get(bit),was=contact.state.level
  contact.step(dt,lampDamage.disabled&bit?0:lampDamage.mounts(bit),bump,calmView.matches)
  const level=contact.state.level,on=was>.5?1:0,sig=signalLevels[bit].value
  sig.set(steady?level:lights.state.low?.24*level:0,bit>2&&braking?level:0,bit>2&&reversing&&ready?level:0,(bit&5?turning.left:turning.right)?level:0)
 }
 for(const lamp of taxiLamps){
  const {part,mat,bit,finish,bulbs}=lamp,disabled=!!(lampDamage.disabled&bit)
  if(lamp.cover)part.material=lampDamage.broken(bit)&&disabled&&!lampDamage.mounts(bit)?shatteredLamp:lampDamage.mounts(bit)<3?lamp.cracked:mat
  if(finish==='beam'||finish==='tail'){
   part.visible=!disabled
   const level=contactOf.get(bit).state.level
   mat.emissiveIntensity=disabled?0:.05+level*(finish==='beam'?(steady?.16:0):braking?1.6:steady?.45:.04)
   if(bulbs){
    bulbLevels(lights.state,disabled?0:level,ready,bulbLight)
    bulbs.low.material.emissiveIntensity=3.6*bulbLight.low;bulbs.high.material.emissiveIntensity=3.4*bulbLight.high
   }
   if(finish==='beam'&&contactOf.get(bit).state.spark&&lit&&fx&&car){
    part.localToWorld(lampAt.copy(lamp.center))
    for(let i=0;i<3;i++)fx.emit('spark',lampAt.x,lampAt.y,lampAt.z,{vx:car.state.vx||0,vy:.6,vz:car.state.vz||0,spread:.9,power:.8})
   }
  }
 }
 const power=lampDamage.disabled!==15
 stopStrip.material.color.setRGB(power&&braking?1.2:.045,power&&braking?.014:.002,power&&braking?.01:.002)
 for(const {mat,side,name} of mirrorLeds)if(power&&!car?.pieces?.get(name)?.body&&(side<0?turning.left:turning.right))mat.color.setRGB(1.4,.42,.01)
 else mat.color.setRGB(.075,.03,.008)
}
// Crushed metal pushes the bulbs along with the nearest corner of their housing.
for(const {part,bulbs} of taxiLamps)if(bulbs)for(const o of [bulbs.low,bulbs.high]){
 const p=part.geometry.attributes.position,at=new T.Vector3()
 let best=1e9
 for(const i of part.geometry.index.array){
  const d=at.fromBufferAttribute(p,i).distanceToSquared(o.position)
  if(d<best){best=d;o.userData.anchor=i;o.userData.rest=at.clone()}
 }
}
function seatBulbs(){
 for(const {part,bulbs} of taxiLamps)if(bulbs)for(const o of [bulbs.low,bulbs.high]){
  const {home,anchor,rest}=o.userData
  o.position.fromBufferAttribute(part.geometry.attributes.position,anchor).sub(rest).add(home)
 }
}
const loosePanels=new Map()
// Bare hub shown where a wheel used to be; the wheel itself follows its own Jolt body.
const bareHubs=new Map(),hubMetal=new T.MeshStandardMaterial({color:0x4b4f54,metalness:.7,roughness:.5})
const hubDisc=new T.CylinderGeometry(.2,.17,.07,20).rotateZ(PI/2),axleTurn=new T.Quaternion(0,0,Math.SQRT1_2,Math.SQRT1_2)
function showHub(wheel,lost){
 let hub=bareHubs.get(wheel)
 if(!lost){
  if(hub){hub.disc.removeFromParent();hub.free.removeFromParent();bareHubs.delete(wheel);wheel.visible=true}
  return
 }
 if(!hub){
  hub={disc:new T.Mesh(hubDisc,hubMetal),free:wheel.clone()}
  hub.disc.castShadow=true;hub.disc.visible=!hubBrakes // the real disc stays on the car
  cab.add(hub.disc);scene.add(hub.free);bareHubs.set(wheel,hub);wheel.visible=false
 }
 hub.disc.position.copy(wheel.position)
 const body=car.wheels?.get(car.state.corners[wheel.userData.corner].i)?.body
 hub.free.visible=!!body
 if(body)followBody(hub.free,body).quaternion.multiply(axleTurn)
}
function followBody(o,body){
 // Loose parts are drawn at the same blended moment as the car.
 const lag=car.state.view?.lag||0,m=body.GetLinearVelocity(),mx=m.GetX()*lag,my=m.GetY()*lag,mz=m.GetZ()*lag
 const p=body.GetPosition(),q=body.GetRotation()
 o.position.set(p.GetX()-mx,p.GetY()-my,p.GetZ()-mz)
 o.quaternion.set(q.GetX(),q.GetY(),q.GetZ(),q.GetW())
 return o
}
function syncPanels(){
 if(!car?.pieces)return
 // A hanging panel already has a body, centred on a known point of the model.
 for(const [name,p] of car.links||[]){
  let group=loosePanels.get(name)
  if(!group){
   group=new T.Group();loosePanels.set(name,group)
   const mirror=name.startsWith('frontDoor')?'mirror'+name.at(-1):''
   for(const item of shell)if(!item.loose&&(item.panel===name&&!item.o.userData.lampBit||item.panel===mirror)){
    item.loose=true;item.o.position.sub(group.position.fromArray(p.center));group.add(item.o)
   }
   scene.add(group)
  }
  followBody(group,p.body)
 }
 for(const [name,p] of car.pieces){
  // A mirror still fixed to a hanging door stays with that door.
  if(p.mirror&&loosePanels.has('frontDoor'+name.at(-1))&&!loosePanels.has(name))continue
  let group=loosePanels.get(name)
  if(!group){
   group=new T.Group()
   loosePanels.set(name,group)
   for(const item of shell)if(p.bit?item.o.userData.lampBit===p.bit:item.panel===name&&!item.o.userData.lampBit){
    item.loose=true
    group.add(item.o)
   }
   cab.add(group)
   group.position.y=-.09
   group.rotation.z=p.side*.13
  }
  if(p.bit>=4&&group.parent===cab&&!p.body){
   // The tall rear housing swings back around the upper tab.
   const angle=p.mounts===2?.05:(p.tilt??.26)*1.8
   group.rotation.set(-angle,0,0)
   group.position.set(-p.side*.68,-1.16,-1.93).applyQuaternion(group.quaternion)
   group.position.x+=p.side*.68
   group.position.y+=1.16
   group.position.z+=1.93
   continue
  }
  if(p.bit&&group.parent===cab){
   poseHeadlight(group,p)
  }
  if(p.mirror&&!p.body){
   // Fold toward the window around the foot on the door skin.
   const x=p.side*MIRROR.foot[0],z=MIRROR.foot[2]
   group.rotation.set(0,-p.side*1.28,0)
   group.position.set(-x,0,-z).applyQuaternion(group.quaternion)
   group.position.x+=x
   group.position.z+=z
  }
  if(!p.body)continue
  if(group.parent===cab){
   const center=new T.Box3()
   for(const o of group.children){
    if(p.bit){
     // Both lenses share a vertex buffer. Only indexed points belong to this side.
     const g=o.geometry,v=new T.Vector3()
     for(const i of g.index.array)center.expandByPoint(v.fromBufferAttribute(g.attributes.position,i).add(o.position))
     continue
    }
    o.geometry.computeBoundingBox()
    center.union(o.geometry.boundingBox.clone().translate(o.position))
   }
   const pivot=center.getCenter(new T.Vector3())
   for(const o of group.children)o.position.sub(pivot)
   scene.add(group)
  }
  followBody(group,p.body)
 }
}
// Boot lid, see hatch.mjs. Its panels turn about the top hinge from wherever a crash left them.
const hatch=createHatch(),lidHinge=new T.Vector3(...HATCH.hinge),lidTurn=new T.Quaternion(),lidAxis=new T.Vector3(1,0,0)
let lid=null
function poseHatch(angle){
 if(!angle&&!lid)return
 lid??=shell.filter(p=>p.panel==='hatch'&&!p.loose&&!p.o.userData.lampBit).map(({o})=>({o,pos:o.position.clone(),rot:o.quaternion.clone()}))
 lidTurn.setFromAxisAngle(lidAxis,-angle)
 for(const {o,pos,rot} of lid){
  o.position.copy(pos).sub(lidHinge).applyQuaternion(lidTurn).add(lidHinge)
  o.quaternion.copy(lidTurn).multiply(rot)
 }
 bootBay.visible=angle>.01
 if(!angle)lid=null
}
// Driver's door, see doors.mjs. The mirror goes with it.
const driverDoor=createDoor(),doorHinge=new T.Vector3(...DOOR.hinge),doorTurn=new T.Quaternion(),doorAxis=new T.Vector3(0,1,0)
let swung=null
function poseDoor(angle){
 if(!angle&&!swung)return
 swung??=shell.filter(p=>(p.panel===DOOR.panel||p.panel===DOOR.mirror)&&!p.loose).map(({o})=>({o,pos:o.position.clone(),rot:o.quaternion.clone()}))
 doorTurn.setFromAxisAngle(doorAxis,-angle)
 for(const {o,pos,rot} of swung){
  o.position.copy(pos).sub(doorHinge).applyQuaternion(doorTurn).add(doorHinge)
  o.quaternion.copy(doorTurn).multiply(rot)
 }
 if(!angle)swung=null
}
const doorGone=()=>!!car&&(car.pieces?.has(DOOR.panel)||car.links?.has(DOOR.panel)||loosePanels.has(DOOR.panel))
// Opening needs a car at rest; an open door may be pulled shut at any speed.
const doorReady=()=>!(testing()&&collision)&&!parkView&&!demoView&&!aboard&&!transfer&&!car?.state.overturned&&!car?.state.airborne&&
 (parked?nearDoor(x,z,parked):driverDoor.state.wanted||(car?.state.speed??abs(v))<DOOR.speed)
function toggleDoor(){
 if(paused||parkView||demoView||transfer||testing()&&collision)return
 if(!doorReady()){toast(parked?'Mergi lângă portiera șoferului':'Oprește ca să deschizi portiera');return}
 const gone=doorGone()
 if(driverDoor.toggle(gone)==='jammed')toast(gone?'Portieră smulsă · Repară cu R':'Portieră strâmbă · Repară cu R')
}
// What the open door feels: the car's own acceleration, smoothed, and the wind.
const doorPush={along:0,side:0,speed:0}
function hatchFrame(dt){
 if(parked)doorPush.along=doorPush.side=doorPush.speed=0
 poseDoor(driverDoor.step(min(dt,.05),doorPush).angle)

 if(!parked&&(car?.state.speed??abs(v))>HATCH.close)hatch.shut()
 poseHatch(hatch.step(dt).angle)
}
const hatchReady=()=>!(testing()&&collision)&&!parkView&&!demoView&&!aboard&&!car?.state.overturned&&!car?.state.airborne&&
 (parked?nearHatch(x,z,parked):(car?.state.speed??abs(v))<HATCH.speed)
function toggleHatch(){
 if(paused||parkView||demoView)return
 if(!hatchReady()){toast(parked?'Mergi în spatele taxiului':'Oprește ca să deschizi portbagajul');return}
 if(hatch.toggle()==='jammed')toast('Hayon strâmb · Repară cu R')
}
function restoreAttachments(){
 car?.clearParts?.()
 for(const group of loosePanels.values()){
  for(const o of [...group.children])cab.add(o)
  group.removeFromParent()
 }
 loosePanels.clear()
 for(const item of shell)item.loose=false
}
const leaks=createLeaks()
// Drive mode and cruise control.
const cruise=createCruise()
let driveMode=store.get('drive'),fuelNote=0
function switchDrive(){
 if(paused||parked||parkView)return
 driveMode=nextDrive(driveMode);store.set('drive',driveMode);car?.setDrive?.(driveMode)
 toast('Mod '+DRIVE_MODES[driveMode].label)
}
function toggleCruise(){
 if(paused||parked||parkView||demoView||!car?.setDrive)return
 const q=car.state
 const on=ready&&!q.airborne&&!q.overturned?cruise.toggle(q.velocity):cruise.state.on?cruise.toggle(0):null
 toast(on?'Cruise '+Math.round(cruise.state.target*3.6)+' km/h · S oprește':on===false?'Cruise oprit':'Cruise merge între 25 și 130 km/h')
}
function cruiseFrame(dt,k){
 const q=car.state,stop=!ready||q.reversing||q.overturned||!!q.attitude||!!(k.KeyS||k.ArrowDown||k.Space)||k.thumbY<0
 const was=cruise.state.on
 k.cruise=cruise.step(dt,q.velocity,stop)
 if(was&&!cruise.state.on)toast('Cruise oprit')
}
// Tell the driver once at the reserve and once when the tank runs dry.
function fuelFrame(){
 const d=car?.state.drivetrain
 if(!d||d.fuel===undefined)return
 const level=d.fuel<=0?2:d.fuel<=FUEL.reserve?1:0
 if(level>fuelNote)toast(level===2?'Rezervor gol · Mai mergi puțin pe baterie, R alimentează':'Rezervă de combustibil · R alimentează')
 fuelNote=level
}
/** READY on or off. boot = show the lamp check first. */
function power(on,boot=true){
 booting=on&&boot?BOOT:0
 ready=on&&!booting
 car?.setEngine?.(ready)
}
function togglePower(){
 if(paused||parked||parkView||demoView)return
 const on=!(ready||booting)
 power(on)
 if(on)dash.boot()
 else toast('Taxi oprit · V pornește')
}
function powerFrame(dt){
 if(booting&&(booting=max(0,booting-dt))===0){ready=true;car?.setEngine?.(true);driveAudio();toast('READY')}
}
// The other two motion models have no engine switch: let the taxi only roll and brake.
function coast(k){
 if(ready||car?.setEngine)return k
 const back=v<.3
 return {...k,KeyW:0,ArrowUp:0,ShiftLeft:0,ShiftRight:0,thumbY:min(0,k.thumbY||0)*!back,KeyS:back?0:k.KeyS,ArrowDown:back?0:k.ArrowDown}
}
function repair(){
 hatch.reset();poseHatch(0);driverDoor.reset();poseDoor(0);cruise.cancel()
 car?.refuel?.(FUEL.start)
 leaks.reset();stains?.clear();power(true,false)
 restoreAttachments()
 lampDamage.reset();blinkers.reset()
 for(const c of contactOf.values())c.reset()
 updateLamps(false)
 windows.reset()
 doorAngle(0)
 damaged=false
 for(const item of dentParts)restorePanel(item)
 seatBulbs()
 shake=radiator=0
 fx?.clear()
}
function crush(hit){
 hatch.impact(hit);poseHatch(0);driverDoor.impact(hit);poseDoor(0)
 if(hit.energy>.05)cruise.cancel()
 const sealed=!leaks.state.vented
 leaks.impact(hit)
 if(sealed&&leaks.state.vented&&soundOn)roadSound?.hiss()
 lampDamage.impact(hit,car?.state.damage||0)
 if(hit.kind==='roof')windows.shatter()
 doorAngle(0)
 penalty('coliziune',.3+hit.energy*1.2,2)
 const {energy:e,kind}=hit
 if(kind==='roof'){
  for(const item of shell)if(item.panel==='roof')item.o.position.y=item.rest.y-.21
 }else if(kind!=='landing'&&e>0){
  damaged=true
  const dent=deformation(hit)
  windows.impact(dent)
  for(const item of dentParts){
   if(item.loose||item.panel==='hood'&&loosePanels.has('hood'))continue
   const bit=item.o.userData.lampBit
   if(bit&&!lampDamage.broken(bit))continue
   deformPanel(item,dent)
  }
  seatBulbs()
  collision?.playerImpact(hit)
 }
 shake=max(shake,.05+.25*e)
 if(kind==='body'&&hit.f>.6)radiator+=e
 if(car)fx?.impact(hit,car.state)
 if(soundOn)roadSound?.impact(kind==='landing'?0:e)
 if(soundOn&&audio&&gain){
  const t=audio.currentTime,src=audio.createBufferSource(),amp=audio.createGain()
  const buf=audio.createBuffer(1,Math.floor(audio.sampleRate*.52),audio.sampleRate),samples=buf.getChannelData(0)
  let thud=0
  for(let i=0;i<samples.length;i++){
   let u=i/audio.sampleRate,n=Math.random()*2-1
   thud=.9*thud+.1*n
   samples[i]=Math.tanh(3*thud+sin(2*PI*u*(108-88*u))*.7)*Math.exp(-u*12)+n*.32*Math.exp(-u*7)*sin(67*u)
  }
  src.buffer=buf;amp.gain.value=.18+.49*e
  src.connect(amp).connect(gain);src.start(t)
 }
}
const joltMount=new T.Quaternion(0,1,0,0)
const mount=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-PI/2)
const centreOffset=new T.Vector3()

const cabShade=makeCabShade()


let arch=new T.Group;scene.add(arch);arch.position.set(49,H(49,-53),-53);arch.rotation.y=-.775
for(let i of [-1,1])for(let j of [-1,1]){box(arch,0xffebc8,4*i,4,4*j,2.65,8,2.65);box(arch,0xe2c699,4*i,.65,4*j,3,1.3,3);for(let l of [-1,1])box(arch,0xfff1d4,4*i+l,4.5,5.32*j,.32,6,.32,circle);pole(49+2.84*(i-j),-53+2.84*(i+j),1.6)}
for(let [y,w,h,k] of [[8,11.3,.65,0xd3b891],[9,10.6,1.45,0xffeed3],[10,11.6,.5,0xb4976d],[11.7,10,3.2,0xfce6ba],[13.4,11,.4,0xc0ad8e],[13.8,11.5,.4,0xffefd7]])box(arch,k,0,y,0,w,h,w)
box(arch,black,0,11.65,5.1,1.3,.2,1.3,circle).rotation.x=PI/2
box(arch,0xfff7dc,0,11.65,5.22,1.13,.1,1.13,circle).rotation.x=PI/2
box(arch,black,0,12,5.3,.1,.76,.1);box(arch,black,.3,11.65,5.3,.66,.12,.1)
for(let i=0;i<3;i++)box(arch,[0x125db2,0xffcb13,0xc62927][i],i*.85-.85,6.6,0,.86,1.6,.1)
for(let args of details)inst(cube,...args)
function local(x,z,rot=-.775){
 let o=new T.Group;o.position.set(x,H(x,z),z);o.rotation.y=rot;scene.add(o);return o
}
function mast(o,x,y,z,h){
 box(o,0x646469,x,y+h*.5,z,.085,h,.085)
 for(let i=0;i<3;i++)box(o,[0x1944ac,0xffcf1b,0xc93227][i],x+.45+i*.88,y+h-.84,z+sin(i)*.12,.91,1.66,.08)
}
// Corner tower and clock facing the boulevard.
let hall=local(165,129)
let cone=new T.CylinderGeometry(.08,1,1,4)
function clock(o,y,z,r){
 for(let [k,d,size] of [[0x473b32,0,1.15],[0xfff0ce,.09,1]])box(o,k,0,y,z+d* Math.sign(z),r*size,.14,r*size,circle).rotation.x=PI/2
 for(let j=0;j<12;j++){let t=j*PI/6;box(o,black,.82*r*sin(t),y+.82*r*cos(t),z+.18*Math.sign(z),.05,.17,.08).rotation.z=-t}
 for(let t of [.6,-1.3])box(o,black,.28*r*sin(t),y+.28*r*cos(t),z+.2*Math.sign(z),.09,.65*r,.09).rotation.z=-t
}
box(hall,0xe2c893,0,9,0,7.8,19,7.8)
for(let i of [-1,1])box(hall,0xfff4da,3.54*i,9,-3.95,.62,19,.52)
for(let y of [5.4,11.9,13,18.3,19])box(hall,0xffebc3,0,y,0,8.65,.43,8.65)
clock(hall,15.7,-4,1.9)
box(hall,0x424e52,0,22.2,0,6.1,6.1,6.1,cone).rotation.y=PI/4
mast(hall,0,25,0,3.6)
let parliament=local(-32,31)
mast(parliament,0,26,0,8)
let cathedral=local(192,-196)
let dome=new T.SphereGeometry(1,28,12,0,2*PI,0,PI/2)
// Cathedral of the Nativity. Local +Z points toward the bell tower.
// Bake the architectural pieces into one vertex-coloured mesh.

buildCathedral(cathedral,{T,cube,ball,dome,mesh})
function cross(o,y){box(o,0xf6c84a,0,y,0,.24,3.4,.24);box(o,0xf6c84a,0,y+.42,0,2.25,.25,.24)}

let bell=local(132,-136)
for(let [y,w,h] of [[1,12,2],[6,9,9],[11,11,1],[17,7,10],[22,8,1]])box(bell,0xfff4dd,0,y,0,w,h,w)
for(let i of [-1,1]){box(bell,0x313a3c,0,17,3.55*i,3,7,.14);box(bell,0x313a3c,3.55*i,17,0,.14,7,3)}
box(bell,0x495657,0,22.5,0,5,5,5,dome);cross(bell,29);pole(132,-136,5)
// Batch stone courses, capitals and dentils with the street furniture.
{
 const stone=(g,k,x,y,z,w,h,d)=>inst(g,k,49+cos(.775)*x-sin(.775)*z,H(49,-53)+y,-53+sin(.775)*x+cos(.775)*z,w,h,d,-.775)
 for(let [y,w,h,k] of [[.16,3.21,.32,0xad977a],[1.35,3.1,.18,0xffe6be],[7.54,3.08,.22,0xffedcd]]){
 for(let x of [-4,4])for(let z of [-4,4])stone(cube,k,x,y,z,w,h,w)
 }
 for(let i of [-1,1]){
 for(let x of [-5,-3,3,5])for(let y of [1.61,7.19]){
 stone(circle,0xe2c697,x,y,5.32*i,.43,.32,.43)
 stone(circle,0xffefcf,x,y+.18,5.32*i,.46,.085,.46)
 }
 for(let j=-13;j<=13;j++)stone(cube,0xffedc9,j*.4,9.58,5.41*i,.22,.21,.33)
 for(let x of [-3.6,3.6])stone(cube,0xd4b689,x,11.7,5.05*i,.09,2.77,.12)
 }
 for(let [y,w,k] of [[8.39,11.1,0xc0a37b],[9.4,11.06,0xffebce],[10.29,11.2,0xfce6ba],[13.07,10.64,0xd2b689]])stone(cube,k,0,y,0,w,.14,w)
}
clock(arch,11.65,5.3,1.16)
for(let i of [-1,1]){
 for(let j=0;j<22;j++){
 let t=PI*(j+.5)/22
 box(arch,0xffedcd,2.93*cos(t),5.2+2.93*sin(t),4*i,.41,.62,2.65).rotation.z=t-PI/2
 }
 for(let x of [-4.6,-4,4,4.6])box(arch,0xe8cda2,x,11.7,5*i,.28,2.94,.28)
}
function cable(p,q,r=.052,k=0x323738){
 let d=new T.Vector3(...q).sub(new T.Vector3(...p)),o=new T.Object3D
 o.position.set(...p).addScaledVector(d,.5);o.scale.set(r,d.length(),r)
 o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());o.updateMatrix()
 if(!instances.has(cube))instances.set(cube,[])
 instances.get(cube).push([o.matrix,new T.Color(k)])
}
let prev
for(let j=0;j<=18;j++){
 let x=317-j*25,z=x*.98-66,y=H(x,z),p=(r,h)=>[x-.7*r,y+h,z+.714*r]
 for(let side of [-1,1]){
 let [X,Y,Z]=p(side*11.8,0)
 if(inRoad(X,Z))continue
 pole(X,Z,.13);inst(circle,0x434d52,X,Y+3.86,Z,.13,8.2,.13)
 inst(circle,0x252f35,X,Y+.65,Z,.22,1.45,.22)
 }
 cable(p(-11.8,7.8),p(11.8,7.8))
 for(let offset of [-6.4,-5.7,5.7,6.4]){
 cable(p(offset,7.8),p(offset,6.8))
 if(prev)cable(prev(offset,6.8),p(offset,6.8),.063)
 }
 prev=p
}
// Crosswalks, curb stones and signal heads.
for(let s of streets.filter(s=>s.n.includes('Ștefan cel Mare')&&s.l>35)){
 for(let side of [-1,1])strip(s,.24,side*10.15,.2,0xb7b0a1,flat,8,s.l-8)
 if(s.l<95)continue
 for(let side of [-1,1]){
 let f=side===1?10:s.l-10
 for(let i=-9;i<=9;i++)strip(s,.52,i,.234,0xf1eddd,flat,f-1.85,f+1.85)

 }
}
// Fixed park landmark, oriented toward the east entrance.
const sx=-130.3,sz=-136.5,sy=H(sx,sz)

parkMonument({T,H,scene,local,box,mesh,texture,inst,quad,pt,pick,inRoad,pole,index,segment,flat,cube,ball,circle},sx,sz)

// Local coordinates put the front door on z=0 with +z facing the street.

function indexWall(a,b){index(segment(a,b))}
const landmarkKit={T,H,scene,mesh,texture,inst,tri,cable,inRoad,pole,indexWall,flat,cube,ball,circle}
landmarks.slice(0,8).forEach(entry=>architecture(entry,landmarkKit))
function destinationSign(s,word){
 let [X,Z]=s.b,side=s.w||near(X,Z).s.w
 let px=X-s.v*(side*.5+1),pz=Z+s.u*(side*.5+1)
 let leaf=new T.Group;scene.add(leaf);leaf.position.set(px,H(px,pz),pz)
 leaf.rotation.y=atan2(-s.u,-s.v)
 box(leaf,0x69767a,0,1.9,0,.115,3.8,.115)
 let art=texture(768,200,c=>{
 c.fillStyle='#153c72';c.fillRect(0,0,768,200)
 c.strokeStyle='white';c.lineWidth=7;c.strokeRect(10,10,748,180)
 c.fillStyle='white';c.textAlign='center';c.font='bold 43px Arial';c.fillText('C I O C A N A',384,65)
 c.font='bold 82px Arial';c.fillText(word,384,157,690)
 })
 let m=new T.MeshBasicMaterial({map:art})
 for(let dir of [1,-1])mesh(new T.PlaneGeometry(5,1.3),m,leaf,0,3.7,dir*.086).rotation.y=dir===1?0:PI
 box(leaf,0x333e47,0,3.7,0,5.05,1.36,.15)
 pole(px,pz,.085)
}
destinationSign(segment(E.path.at(-2),E.path.at(-1)),'str. Igor Vieru')


// Partition the largest centre buffers once. Keep small materials intact.
const centreTiles=[]
function trackTile(o,limit=520){
 o.computeBoundingSphere?.()
 if(!o.boundingSphere&&!o.geometry.boundingSphere)o.geometry.computeBoundingSphere()
 const sphere=o.boundingSphere||o.geometry.boundingSphere
 centreTiles.push({o,sphere,limit})
}
const tileKey=(X,Z)=>floor(X/155)*4096+floor(Z/155)
for(let [m,[p,c,t]] of batches){
 let tiles=new Map()
 for(let j=0;j<p.length;j+=9){
 let key=p.length<190000?0:tileKey(p[j],p[j+2])
 if(!tiles.has(key))tiles.set(key,[])
 tiles.get(key).push(j)
 }
 for(let list of tiles.values()){
 let g=new T.BufferGeometry
 function attribute(name,src,size){
 let out=new Float32Array(list.length*3*size),k=0
 for(let j of list)for(let i=0;i<3*size;i++)out[k++]=src[j/3*size+i]
 g.setAttribute(name,new T.BufferAttribute(out,size))
 }
 attribute('position',p,3);attribute('color',c,3)
 if(t.length)attribute('uv',t,2)
 let o=mesh(g,m,scene)
 if(m===paving||m===lawn)o.castShadow=false
 trackTile(o)
 }
}
batches.clear()
const solidMaterial=new T.MeshStandardMaterial({flatShading:true,roughness:.8})
function placeBatch(g,list,material,limit){
 let o=new T.InstancedMesh(g,material,list.length)
 o.castShadow=true;o.receiveShadow=true
 list.forEach(([m,k],i)=>{o.setMatrixAt(i,m);o.setColorAt(i,k)})
 scene.add(o);trackTile(o,limit)
 return o
}
for(let [g,list] of instances){
 let cells=new Map()
 for(let item of list){
 let m=item[0].elements,key=tileKey(m[12],m[14])
 if(!cells.has(key))cells.set(key,[])
 cells.get(key).push(item)
 }
 for(let batch of cells.values())placeBatch(g,batch,solidMaterial,g===ball||g===circle?335:390)
}
instances.clear()
const nearGrove=[]
for(let detail of [false,true])for(let geo of [...leafCards,twigGeo]){
 let list=[]
 for(let items of grove.values())for(let [g,m,c,close] of items)if(g===geo&&close===detail)list.push([m,c])
 if(!list.length)continue
 let batch=placeBatch(geo,list,geo===twigGeo?solidMaterial:foliageMaterial,420)
 if(renderer.isWebGLRenderer){
 batch.frustumCulled=false
 nearGrove.push({batch,list,detail})
 }
}
grove.clear()
function meadow(){
 const map=texture(256,128,c=>{
  for(let i=0;i<122;i++){
   const k=i*45.78,x=128+111*sin(k),h=29+(1+cos(k*.52))*38
   c.fillStyle=['#a3bb62','#8ba445','#bad273','#709142'][i%4]
   c.beginPath();c.moveTo(x-3,128);c.quadraticCurveTo(x,128-h*.61,x+17*sin(k*2),128-h);c.lineTo(x+3,128);c.fill()
  }
 })
 const mat=new T.MeshBasicMaterial({map,alphaTest:.45,side:T.DoubleSide})
 mat.onBeforeCompile=shader=>{
  shader.uniforms.windTime=rippleClock
  shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
  #include <begin_vertex>
  vec3 root=instanceMatrix[3].xyz;
  transformed.y*=1.-smoothstep(27.,48.,distance(cameraPosition,root));
  transformed.x+=.048*uv.y*uv.y*sin(root.x*.76+root.z*.53+windTime*2.);
  `)
 }
 const grass=new T.InstancedMesh(new T.PlaneGeometry(1,1).translate(0,.5,0),mat,3400)
 grass.frustumCulled=false;grass.count=0;scene.add(grass)
 const o=new T.Object3D,col=new T.Color
 return (X,Z)=>{
  grass.count=0
  if(quality==='eco')return
  mat.color.set([0xffffff,0xf7b087,0x405879][hour])
  const range=quality==='high'?48:34
  for(let i=floor((X-range)/5);i<=floor((X+range)/5);i++)for(let j=floor((Z-range)/5);j<=floor((Z+range)/5);j++){
   const cx=i*5+2.5,cz=j*5+2.5
   if(hypot(cx-X,cz-Z)>range)continue
   const center=max(abs(cx),abs(cz))<950
   if(center){
    if(!gardenCells.has(i*4096+j))continue
   }else{
    const cell=sectors.get(floor(cx/200)*4096+floor(cz/200))
    const type=cell?.land[(floor(cz/10)-20*floor(cz/200))*20+floor(cx/10)-20*floor(cx/200)]
    if(type!=='1'&&type!=='3')continue
   }
   let seed=(sin(i*12.9898+j*78.233)*4294967295)>>>0
   function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
   for(let k=0;k<(quality==='high'?7:5)&&grass.count<3400;k++){
    const px=i*5+random()*5,pz=j*5+random()*5
    if(inRoad(px,pz)||wetAt(px,pz))continue
    o.position.set(px,H(px,pz)+(center?.014:-.02),pz)
    o.rotation.y=random()*PI;o.scale.set(.65+random()*.68,.13+random()*.16,1);o.updateMatrix()
    grass.setMatrixAt(grass.count,o.matrix);grass.setColorAt(grass.count++,col.setScalar(.52+random()*.44))
   }
  }
  grass.instanceMatrix.needsUpdate=true
  if(grass.instanceColor)grass.instanceColor.needsUpdate=true
 }
}
const refreshMeadow=meadow()
let lastGardenX=1e5,lastGardenZ=1e5
function updateCity(){
 if(!renderer.isWebGLRenderer)return
 let {x:X,z:Z}=cam.position
 if(hypot(X-lastGardenX,Z-lastGardenZ)<9)return
 lastGardenX=X;lastGardenZ=Z;refreshMeadow(X,Z)
 for(let {o,sphere,limit} of centreTiles){
 let d=hypot(X-sphere.center.x,Z-sphere.center.z)-sphere.radius
 o.visible=d<limit*(quality==='eco'?.72:1)
 }
 for(let {batch,list,detail} of nearGrove){
 let k=0,range=detail?(quality==='eco'?38:quality==='high'?118:80):(quality==='eco'?215:345)
 for(let [m,c] of list){
 let pos=m.elements
 if((pos[12]-X)**2+(pos[14]-Z)**2>range*range)continue
 batch.setMatrixAt(k,m);batch.setColorAt(k++,c)
 }
 batch.visible=k>0;batch.count=k
 batch.instanceMatrix.needsUpdate=batch.instanceColor.needsUpdate=true
 }
}

let marker=new T.Group;scene.add(marker)
let gold=new T.MeshBasicMaterial({color:0xffcf19,side:T.DoubleSide})
mesh(new T.RingGeometry(3.35,3.7,48),gold,marker,0,.3,0).rotation.x=-PI/2
mesh(new T.CylinderGeometry(3.6,3.6,0.48,32,1,true),new T.MeshBasicMaterial({color:0xffbf00,transparent:true,opacity:.32,side:T.DoubleSide}),marker,0,.43,0)
let arrow=mesh(new T.ConeGeometry(1,1.8,5),gold,marker,0,4,0);arrow.rotation.x=PI
let x=224,z=150,a=-2.36,v=0,ca=a,paused=false,mode=0,idx=0,earn=0,free=false,meters=0,route=[],lastGPS=0
let parkView=null
// One pointer owns the camera. A second finger can still steer or accelerate.
const view=renderer.domElement,orbit={yaw:0,pitch:0,drag:null,idle:0,tap:null}
const pivot=new T.Vector3(),offset=new T.Vector3(),baseCam=new T.Vector3(),sphere=new T.Spherical()
function resetView(){
 const d=orbit.drag
 orbit.drag=null;orbit.tap=null;orbit.yaw=orbit.pitch=orbit.idle=0
 view.style.cursor='grab'
 if(d&&view.hasPointerCapture(d.id))view.releasePointerCapture(d.id)
}
view.style.cursor='grab'
view.addEventListener('pointerdown',e=>{
 if(paused||orbit.drag||e.button!==0)return
 view.setPointerCapture(e.pointerId)
 orbit.drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:performance.now(),yaw:orbit.yaw,pitch:orbit.pitch,moved:false}
 view.style.cursor='grabbing'
})
function dragView(e){
 const d=orbit.drag
 if(!d||d.id!==e.pointerId)return
 const dx=e.clientX-d.x,dy=e.clientY-d.y
 if(!d.moved&&hypot(dx,dy)<4)return
 d.moved=true;orbit.tap=null
 const angle=d.yaw-dx*PI*1.6/min(900,view.clientWidth)
 orbit.yaw=atan2(sin(angle),cos(angle))
 orbit.pitch=clamp(d.pitch+dy*2/min(900,view.clientHeight),-.8,1.35)
}
view.addEventListener('pointermove',dragView)
function endView(e){
 const d=orbit.drag
 if(!d||d.id!==e.pointerId)return
 if(e.type==='pointerup')dragView(e)
 orbit.drag=null;orbit.idle=0;view.style.cursor='grab'
 const t=performance.now(),last=orbit.tap
 if(e.type==='pointerup'&&!d.moved&&t-d.start<320){
 if(last&&t-last.t<330&&hypot(d.x-last.x,d.y-last.y)<32)resetView()
 else orbit.tap={t,x:d.x,y:d.y}
 }else orbit.tap=null
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])view.addEventListener(type,endView)
window.addEventListener('blur',resetView)
function orbitView(dt,mounted){
 baseCam.copy(cam.position)
 if(!orbit.yaw&&!orbit.pitch)return
 const scenic=parkView&&!['prius','motor'].includes(parkView[0])
 if(!collision?.frozen&&!orbit.drag&&!parkView&&abs(v)>1.2&&(orbit.idle+=dt)>.95){
 const k=Math.exp(-5*dt)
 orbit.yaw*=k;orbit.pitch*=k
 if(abs(orbit.yaw)+abs(orbit.pitch)<.002){orbit.yaw=orbit.pitch=0;return}
 }
 if(mounted)return // the head has already turned with the drag
 if(scenic){
 const [id,,X,Z]=parkView
 pivot.set(X,H(X,Z)+(id==='catedrala'?15:parkView[6]),Z)
 }else pivot.set(x,cab.position.y+.82,z)
 sphere.setFromVector3(offset.subVectors(baseCam,pivot))
 const start=sphere.phi,basePitch=cam.rotation.clone().reorder('YXZ').x
 sphere.theta+=orbit.yaw
 sphere.phi=clamp(start-orbit.pitch,.13,PI/2-.025)
 cam.position.copy(pivot).add(offset.setFromSpherical(sphere))
 cam.position.y=max(cam.position.y,H(cam.position.x,cam.position.z)+.55)
 cam.lookAt(pivot)
 // Preserve the usual forward framing until the player turns to inspect the taxi.
 const blend=min(1,hypot(orbit.yaw,orbit.pitch)*1.5)
 cam.rotateX((basePitch-(start-PI/2))*(1-blend))
}

function visit(place){
 if(collision){collision.close();collision=null}
 if(labRoot){labRoot.visible=false;document.body.classList.remove('testing');$('dispatch').hidden=false}
 if(parked)backToTaxi()
 selectedDrive=''
 resetView()
 demoSpeed=0;demoView=false;inspectTime=0
 restartPhysics=true
 if(place)keys={};else lastGPS=-1e5
 if(parkView?.[0]==='motor')showHood(0)
 parkView=place
 if(place){
 let [id,n,X,Z,r,d]=place
 if(id==='prius'||id==='motor'){x=224;z=150;a=ca=-2.36}
 else{
 let road=near(X+sin(r)*d,Z+cos(r)*d)
 if(id==='alee')road=near(-187,-251)
 if(id==='stefan')road=near(-99,-122)
 x=road.x;z=road.z;a=ca=atan2(road.s.v,road.s.u)
 }
 v=0;lastGPS=-1e5
 tour.caption(n)
 }
 document.body.classList.toggle('scenic',!!place)
}
const tours=[['prius','Toyota Prius · Taxi',0,0,0,0],['motor','Prius · Compartiment motor',0,0,0,0],...landmarks]
for(let place of tours){
 let opt=document.createElement('option');opt.value=place[0];opt.textContent=place[1];$('park').append(opt)
}
$('park').onchange=()=>{let p=tours.find(p=>p[0]===$('park').value);if(p){visit(p);pause(false)}$('park').value=''}
function changePlace(n){visit(tours[(tours.indexOf(parkView)+n+tours.length)%tours.length])}
tour.on({
 before:()=>changePlace(-1),after:()=>changePlace(1),drive:()=>visit(null),
 sights:()=>visit(landmarks.reduce((best,p)=>hypot(x-p[2],z-p[3])<hypot(x-best[2],z-best[3])?p:best))
})
function crossing(id,label,index,d){
 let q=E.r[index][0]
 for(let j=1;j<q.length;j++){
 let s=segment(q[j-1],q[j])
 if(d<=s.l)return [id,label,s.a[0]+s.u*d,s.a[1]+s.v*d,atan2(s.v,s.u)]
 d-=s.l
 }
 throw Error(label)
}
const dropTest=crossing('cadere','Test · Cădere de pe viaduct',6291,193)
dropTest[4]+=1.26
const drives=[
 dropTest,
 ['albisoara','Albișoara · Petru Rareș',687.8,-1428.3,-2.309],
 ['rares','Petru Rareș · Podul peste Bîc',674.3,-1416.4,-1.426],
 ['noapte','Ștefan cel Mare · Noapte',224,150,-2.36],
 ['bulevard','Ștefan cel Mare · Test',224,150,-2.36],
 ['apa','Test · Traversare sub apă',1829,2365,0],
 ['impact','Impact · Mașină oprită',224,150,-2.36],
 ['semafor','Semafor · Bănulescu-Bodoni și Columna',201.1,-427.7,2.348],
 crossing('viaduct','Viaduct · Bulevardul Dacia',6291,35),
 crossing('pod-mihai','Pod · Mihai Viteazul',140,12),
 crossing('pod-ismail','Viaduct · Ismail',4027,8),
 ['ismail-est','Ismail · spre Calea Moșilor',1716,286.9,-.316],
 ['ismail-vest','Ismail · spre Centru',2290,146.15,2.916],
 ['ismail-bic','Ismail · podul peste Bîc',2244.76,156.55,167.2*PI/180],
 crossing('sub-ismail','Albișoara · sub Ismail',3907,21),
 crossing('pod-renasterii','Pod · Renașterii Naționale',31,5),
 crossing('pod-botanica','Pod · Grădina Botanică',285,4),
 crossing('sub-viaduct','Sub viaduct · Melestiu',9322,2),
 ['porti','Botanica · Porțile Orașului',3062,5366.38,-2.38],
 ['gara','Centru · Gara Feroviară',2055.2,1277.5,-.05],
 ['soiuz','Rîșcani · Soiuz',2246.9,-2231.5,-1.29],

 ...Object.entries(jobs).map(([id,[title,street,points]])=>{
 let at=({'posta-veche':-14,sculeni:-35,telecentru:122,muncesti:-13,aeroport:-8,durlesti:-8})[id]??-2
 let p=points.at(at),q=points.at(at+1)
 return ['liber-'+id,title+' · '+street,p[0],p[1],atan2(q[1]-p[1],q[0]-p[0])]
 }),
 ['vieru','Igor Vieru · Blocuri și magazine',3970.6,-2891.8,-.04],
 ['magazin','Igor Vieru · N.1 City',4143.5,-2908,1.54],
 ['padure','Pădurea Rîșcani · Alecu Russo',3008.3,-2011.5,.305],
 ['mircea','Bulevardul Mircea cel Bătrân',4428.3,-2594.3,-1.59],
 ['uzinelor','Zona industrială · Uzinelor',4132,1453.1,.62]
]
let parked=null,aboard=null,requested=false,walkStep=0
let selectedDrive=''
function startDrive(d){
 if(d[0]==='noapte'){lights.set('auto');setHour(2)}
 clearOrders()
 visit(null);keys={};free=true;longTrip=false;mode=0;idx=0;v=0;meters=0
 selectedDrive=d[0];x=d[2];z=d[3];a=ca=d[4];next()
 if(d[0]==='cadere'&&car){demoSpeed=18;demoView=true;toast('Apasă accelerația pentru test')}

 hud.hideTurn();$('free').textContent='Continuă cursa'
 document.querySelector('section').style.display='none'
 hud.street=d[1]
}
for(let [id,label] of drives){
 let opt=document.createElement('option');opt.value=id;opt.textContent=label;$('sector').append(opt)
}
$('sector').onchange=()=>{
 let d=drives.find(d=>d[0]===$('sector').value)
 if(d){startDrive(d);pause(false)}
 $('sector').value=''
}
const missionZones=[
 ['local','Centru · Preluări locale'],['botanica'],['buiucani'],['ciocana','Ciocana · Strada Igor Vieru'],['riscani'],
 ['centru','Piața Gării · Centru'],['posta-veche'],['sculeni'],['telecentru'],['muncesti'],['aeroport'],['durlesti']
]
for(const [id,title] of missionZones)$('fares').add(new Option(title||jobs[id].slice(0,2).join(' · '),id))
$('fares').onchange=()=>{
 const id=$('fares').value
 $('fares').value=''
 if(!id)return
 if(id==='local')central()
 else chooseTrip(id)
 pause(false)
}
import {impactLab} from './impact-lab.mjs'
let labRoot,labLane=0,trial=null,collision=null
const crashLane=lanes.length
const labRuns=[...lanes,['C · Coliziuni',64,'crash',0]]
const crashLab=impactLab(scene,shell,wheels,resetView,()=>newRun(crashLane),{crackMaterial,shatteredLamp,headlights:()=>car.pieces})
const testing=()=>selectedDrive==='poligon'
const tests=$('tests'),handling=$('handling')
for(const [i,[name]] of labRuns.entries()){tests.add(new Option(name,String(i)));$('zonePick').add(new Option(name,String(i)))}
$('zonePick').onchange=()=>{const i=+$('zonePick').value;$('zonePick').blur();newRun(i)}
function newRun(i){
 if(i===crashLane&&!car?.jolt){toast('Coliziunile necesită motorul Jolt');i=0}
 labLane=i;level=0;currentDeck=null
 startDrive(['poligon',labRuns[i][0],origin+(labRuns[i][3]||0),labRuns[i][1],0]);if($('zonePick'))$('zonePick').value=String(i)
 if(i===crashLane){
  collision=crashLab
  const p=collision.start()
  x=p.x;z=p.z;a=ca=0
 }
 labRoot??=course(scene,asphalt);labRoot.visible=true
 document.body.classList.add('testing')
 $('dispatch').hidden=true
 trial={start:null,brake:null,score:0,gate:0,fly:null,air:0,split:'',finish:false,stage:0}
 lab.start(labRuns[i][0],handling.selectedOptions[0].text)
}
tests.onchange=()=>{if(tests.value!==''){newRun(+tests.value);tests.value='';pause(false)}}
function setHandling(){
 car?.setMode?.(handling.value)
 lab.mode(handling.selectedOptions[0].text)
 store.set('handling',handling.value)
}
{const saved=store.get('handling');if(saved)handling.value=saved}
handling.onchange=()=>{setHandling();if(testing())newRun(labLane)}
// The car itself: A = as in build 109/110, B = the experiment of build 110, C = the new one. Kept for the city too.
const chassisButtons=[...document.querySelectorAll('[data-chassis]')]
function showChassis(){for(const b of chassisButtons)b.setAttribute('aria-pressed',b.dataset.chassis===store.get('chassis'))}
function setChassis(id){
 if(!car?.jolt){toast('Varianta mașinii necesită motorul Jolt');return}
 store.set('chassis',id);car.tune(configById(id).setup);showChassis()
 if(testing())newRun(labLane);else restartPhysics=true
}
// Stability and traction control: on, reduced or off. ABS is not touched.
const assistButtons=[...document.querySelectorAll('[data-assist]')]
function setAssist(level){
 store.set('assist',level);car?.setAssist?.(level);$('assist').value=level
 for(const b of assistButtons)b.setAttribute('aria-pressed',b.dataset.assist===level)
}
for(const b of assistButtons)b.onclick=()=>{b.blur();setAssist(b.dataset.assist);toast('VSC și TRC: '+({on:'pornite',soft:'reduse',off:'oprite'})[b.dataset.assist])}
$('assist').onchange=e=>setAssist(e.target.value)
for(const b of chassisButtons)b.onclick=()=>{b.blur();setChassis(b.dataset.chassis);labTools?.chassis(b.dataset.chassis)}
showChassis()
// Test-track diagnostics: loaded only when asked for, dropped with the test track. See docs/Diagnostic-vehicul.md.
let labTools=null,labAsked=false
$('labTools').onclick=async()=>{
 $('labTools').blur()
 if(!car?.jolt){toast('Diagnosticul necesită motorul Jolt');return}
 if(labTools){labTools.toggle();return}
 if(labAsked)return
 labAsked=true
 try{
  const {devPanel}=await import('./dev-panel.mjs')
  labTools=devPanel({car,cam,store,toast,build:document.documentElement.dataset.build,restart:()=>newRun(labLane),home:()=>store.get('chassis'),pick:setChassis,
   audio:()=>audio&&engine&&roadSound?{ctx:audio,engine,road:roadSound,on:soundOn}:null,perf:()=>fps,busy:()=>paused})
  labTools.toggle(true)
 }catch(e){console.warn('Diagnostic',e);toast('Diagnosticul nu s-a încărcat')}
 labAsked=false
}
lab.on({
 retry:()=>newRun(labLane),
 next:()=>newRun((labLane+1)%labRuns.length),
 leave:()=>startDrive(drives.find(d=>d[0]==='bulevard')),
 mode:()=>{handling.selectedIndex=(handling.selectedIndex+1)%3;handling.dispatchEvent(new Event('change'))}
})
// What the stability systems do right now, ten times a second.
let aidTime=0
function aidLine(now){
 if(now<aidTime+.1&&now>=aidTime)return
 aidTime=now
 const q=car?.state,s=car?.stability
 if(!q||!s){$('aidLine').textContent='';return}
 const n=(v,d=0)=>v.toFixed(d).replace('.',','),yaw=q.yawRate||0,b=q.speed>3?atan2(sin(atan2(q.vz,q.vx)-q.a),cos(atan2(q.vz,q.vx)-q.a))*180/PI:0
 const brakes=['FD','FS','SD','SS'].map((k,i)=>s.torque[i]>8?k+' '+n(s.torque[i]):'').filter(Boolean).join(' ')
 $('aidLine').textContent=(s.vsc?'VSC '+(s.over?'spate':'față'):s.trc?'TRC':'VSC –')+(brakes?' · '+brakes+' Nm':'')+(s.cut<.98?' · cuplu −'+n(100-100*s.cut)+' %':'')+
  '\nrotire '+n(abs(yaw)*180/PI)+'/'+n(abs(s.wanted)*180/PI)+' °/s · derapaj '+n(abs(b))+'° · roți '+n(abs(q.corners[0].steer+q.corners[2].steer)*90/PI)+'°'
}
function telemetry(){
 aidLine(car?.state?.clock??performance.now()/1000)
 if(collision){lab.result(collision.update(car.state));return}
 const q=car?.state,r=trial,X=x-origin,speed=abs(q?.speed??v),time=q?.clock??performance.now()/1000
 if(r.finish)return
 if(r.start===null){if(speed<.3)return;r.start=time}
 const seconds=n=>n.toFixed(2).replace('.',',')+' s'
 const elapsed=time-r.start
 const id=labRuns[labLane][2],ro=(n,d=0)=>n.toFixed(d).replace('.',','),kmh=Math.round(speed*3.6)
 let msg=seconds(elapsed)
 // Any zone measures a full stop: speed when the pedal goes down, metres until the car stands.
 const stops=()=>{
  if(q?.braking&&speed>5&&!r.brake&&(keys.KeyS||keys.ArrowDown||keys.thumbY))r.brake=[X,z,kmh]
  if(!r.brake)return kmh+' km/h'
  const d=hypot(X-r.brake[0],z-r.brake[1])
  if(speed<.35)r.finish=true
  else if(!q?.braking)r.brake=null
  return 'De la '+(r.brake?.[2]??kmh)+' km/h: '+ro(d,1)+' m'
 }
 if(id==='accel'||id==='speed'){
  for(const [n,k] of [[50,'a'],[100,'b'],[150,'c'],[180,'d']])if(kmh>=n&&!r[k])r[k]='0–'+n+' '+seconds(elapsed)
  r.top=max(r.top||0,speed*3.6)
  msg=[r.a,r.b,...(id==='speed'?[r.c,r.d]:[])].filter(Boolean).join(' · ')||msg
  if(id==='speed')msg+='  ·  max '+ro(r.top)+' km/h'
  if(q?.braking&&speed>5||r.brake)msg+='  ·  '+stops()
 }else if(id==='slalom'){
  if(r.gate<12&&X>=42+r.gate*24){
   if(abs(z-32-(r.gate%2?3:-3))<2.2)r.score++
   r.gate++
  }
  msg+='  ·  '+r.score+'/12 porți'
  r.finish=X>=360
 }else if(id==='jump'){
  if(X>100&&q?.airborne){r.fly??=time;r.air=max(r.air,time-r.fly)}
  else r.fly=null
  msg=r.air?'În aer · '+seconds(r.air):'Ține centrul rampei'
  r.finish=X>180
 }else if(id==='skidpad'){
  const R=hypot(X-200,z-740)
  msg='Raza '+ro(R)+' m  ·  '+kmh+' km/h  ·  '+ro(speed*speed/max(8,R)/9.81,2)+' g'
 }else if(id==='circuit'){
  if(r.stage===0&&X>385&&z>106)r.stage++
  if(r.stage===1&&X<390&&z<10)r.stage++
  if(r.stage===2&&X<20&&z<10)r.stage++
  if(r.stage===3&&X<14&&z>115)r.stage++
  if(r.stage===4&&X>=14&&z>115)r.finish=true
  msg+='  ·  '+['La capăt, stânga','Revino pe pista 01','Continuă drept','Virează la stânga','Treci linia'][r.stage]
 }else if(id==='hill'){
  const grade=X>40&&X<80?'12 %':X>96&&X<118?'20 %':''
  msg=grade?'Pantă '+grade+'  ·  '+(speed<.1?'stă pe loc':kmh+' km/h'):kmh+' km/h'
 }else msg=stops()
 lab.result((r.finish?'Final · ':'')+msg)
}
function deepLink(){
 if(location.hash==='#coliziuni'){newRun(crashLane);return}
 if(location.hash==='#poligon'){newRun(0);return}
 if(parked)backToTaxi()
 let id=location.hash.slice(1)
 if(id.startsWith('bug,')){
  const [X,Z,Y,heading]=id.slice(4).split(',').map(Number)
  if(![X,Z,Y,heading].every(Number.isFinite)||max(abs(X),abs(Z))>20000||abs(Y)>1500||heading<0||heading>360)return
  const point=navNear(X,Z,Y-H(X,Z))
  const spot=point.d<80&&mapSpot(point,(heading-90)*PI/180)
  if(!spot){toast('Nu există un loc liber în zona raportată.');return}
  startDrive(['raport',point.s.n||'Raport',spot.X,spot.Z,spot.angle])
  available(0,false);restartPhysics=true
  return
 }
 if(id==='jolt'){startDrive(drives.find(d=>d[0]==='bulevard'));return}
 if(!id||id==='taxi'){
  visit(null);keys={}
  const spot=parkingStart((X,Z,angle)=>
   !fleet.some(c=>c.bus?overlapBus(c,X,Z,3):hypot(X-c.x,Z-c.z)<5)&&
   ![...walkers,rider].some(c=>c&&hypot(X-c.x,Z-c.z)<3)&&
   [-1.6,0,1.6].every(d=>{
    const px=X+d*cos(angle),pz=Z+d*sin(angle)
    return !obstacles(px,pz).some(b=>close(b,px,pz).d<1.3+(b.r||0))
   }))
  const fallback=spot?null:mapSpot(navNear(367.6,526.5,0))
  if(spot||fallback){
   ;[x,z,a]=spot||[fallback.X,fallback.Z,fallback.angle]
   ca=a;v=0;level=0;currentDeck=null
  }
  available(.6);return
 }
 if(Object.hasOwn(jobs,id)){chooseTrip(id);return}
 let d=drives.find(d=>d[0]===location.hash.slice(1));if(d){startDrive(d);return}
 if(location.hash==='#ciocana'||location.hash==='#igor-vieru'){chooseTrip();return}
 if(location.hash==='#pasager'){
 central();a=ca=atan2(stand.w,stand.u);x=stand.bx-14*stand.u;z=stand.bz-14*stand.w
 return
 }
 if(location.hash==='#puskin'){
 visit(null)
 let s=near(360,-153).s
 x=360.12-39*s.u;z=-152.74-39*s.v;v=0;ca=a=atan2(s.v,s.u)
 return
 }
 let p=tours.find(t=>t[0]===location.hash.slice(1));if(p)visit(p)}
window.addEventListener('hashchange',deepLink)
let stops=[[-58,-128,'Piața Marii Adunări Naționale'],[-79,300,'31 August 1989'],[277,-282,'Strada Columna'],[-294,295,'Strada București'],[-293,-354,'Ștefan cel Mare'],[248,179,'Ștefan cel Mare'],[82,-304,'Bănulescu-Bodoni'],[19,198,'Strada Pușkin']]
let target,stand,waitTime=0,rider=null,boarding=0
const walkers=[]
function walkable(X,Z){
 return !wetAt(X,Z)&&!inRoad(X,Z)&&!obstacles(X,Z).some(s=>close(s,X,Z).d<(s.r||0)+.46)
}
function curb(X,Z,name){
 let best=Infinity,out
 for(let s of roadCells.get(floor(X/30)*4096+floor(Z/30))||[]){
 if(s.l<15||s.w<5.5||abs(s.dir)>1||s.profile||s.type==='service')continue
 let p=close(s,X,Z)
 for(let sign of [1,-1]){
 if(s.dir&&s.dir!==sign)continue
 let u=sign*s.u,w=sign*s.v
 for(let offset=0;offset<=50;offset+=2)for(let side of offset?[1,-1]:[1]){
 let f=clamp(p.f+side*offset,7,s.l-7)
 let cx=s.a[0]+s.u*f,cz=s.a[1]+s.v*f
 let score=hypot(cx-X,cz-Z)+(s.n.includes(name.split(' ').at(-1))?0:12)
 if(score>=best)continue
 let R=s.w/2+1.14,px=cx-w*R,pz=cz+u*R
 if(![-3,0,3].every(t=>walkable(px+u*t,pz+w*t)))continue
 let r=s.w/2-1.48
 best=score;out={point:close(s,cx,cz),x:px,z:pz,u,w,bx:cx-w*r,bz:cz+u*r}
 }
 }
 }
 return out
}
function next(){
 let [i,j,n]=stops[idx]
 stand=curb(i,j,n)
 showStand(n)
}
function showStand(n){
 target=stand.point;target.approach=stand.u*target.s.u+stand.w*target.s.v;waitTime=boarding=0
 rider=mode?null:{x:stand.x,z:stand.z,u:stand.w,w:-stand.u,coat:0x197e86,skin:0xd19c75,hair:0x352821,guest:true}
 marker.position.set(stand.bx,H(stand.bx,stand.bz),stand.bz)
 marker.scale.set(.55,1,.55)
 $('place').textContent=n;$('task').textContent=mode?'Du pasagerul la':'Preia pasagerul de la bordură';lastGPS=-1e5
}
next()
// The offer stays fixed from first notification to drop-off.
let online=false,pending=null,order=null
const picker=createPicker(dispatch),offerUI=offerPanel()
function dispatchStop({X,Z,zone}){
 let road=navNear(X,Z).s
 let stop=curb(X,Z,road.n)
 if(!stop||!stop.point.s.n||hypot(stop.x-X,stop.z-Z)>30)return
 let s=stop.point.s
 stop.point.approach=Math.sign(stop.u*s.u+stop.w*s.v)
 return Object.assign(stop,{zone,name:s.n})
}
let personal=false
function clearOrders(){
 personal=false
 online=false;pending=order=null;picker.reset()
 $('free').hidden=false;offerUI.hide();$('quote').hidden=true;$('dispatch').textContent='Primește comenzi'
}
function available(seconds=0,receive=true){
 clearOrders();online=receive;picker.reset(seconds);free=true;longTrip=false;mode=0;rider=null;route=[];lastGPS=-1e5
 $('free').hidden=true;if(online)$('dispatch').textContent='Oprește comenzile'
 hud.hideTurn();document.querySelector('section').style.display='none'
}
// Alegerea cursei este în orders.mjs; aici rămân condițiile, afișarea și sunetul.
const orderWorld={
 get x(){return x},get z(){return z},
 stop:dispatchStop,
 pickup:point=>plan(navNear(x,z,level),point),
 path:plan,
 fare:fareFor
}
function offerTick(dt){
 if(!online||pending||order||parkView||!free)return
 const o=picker.tick(dt,orderWorld)
 if(!o)return
 pending=o
 offerUI.show(o)
 if(soundOn)for(let [f,t] of [[740,0],[988,.13]]){
 let oscillator=audio.createOscillator(),volume=audio.createGain(),start=audio.currentTime+t
 oscillator.frequency.value=f;volume.gain.setValueAtTime(.085,start);volume.gain.exponentialRampToValueAtTime(.001,start+.28)
 oscillator.connect(volume).connect(gain);oscillator.start(start);oscillator.stop(start+.3)
 }
}
function beginLeg(path){
 stand=mode?order.to:order.from
 showStand(stand.name)
 setPath(path);progress=0;remaining=tripLength;route=path
 $('quote').textContent=order.price+' MDL';$('quote').hidden=false
 hud.hideTurn()
 document.querySelector('section').style.display='flex'
}
offerUI.onAccept(()=>{
 if(!pending)return
 let path=plan(navNear(x,z,level),pending.from.point)
 if(!path){available(2);toast('Preluare indisponibilă · Căutăm altă cursă');return}
 order=pending;pending=null;free=false;mode=0;meters=0
 offerUI.hide();$('dispatch').textContent='Anulează comanda'
 beginLeg(path)
})
offerUI.onDecline(()=>{if(pending){available(4);toast('Comandă refuzată')}})
const radioOrders=$('radioOrders')
function radioHUD(){
 const hide=!!pending||(!order&&!free)
 if(radioOrders.hidden!==hide)radioOrders.hidden=hide
 const label=online?'Oprește comenzile':'Primește comenzi'
 if(radioOrders.title===label)return
 radioOrders.title=label
 radioOrders.setAttribute('aria-label',label)
 radioOrders.setAttribute('aria-pressed',String(online))
}
// Fără dispatch.json jocul merge mai departe, dar nu primește comenzi.
const noOrders=()=>!picker.available&&(toast('Comenzile nu sunt disponibile acum'),true)
function toggleOffers(){
 if(!online&&noOrders())return
 if(order)online=!online
 else available(.6,!online)
 radioHUD()
 toast(online?'Comenzi pornite':'Comenzi oprite')
}
radioOrders.onclick=$('stopOffers').onclick=toggleOffers
$('dispatch').onclick=()=>{
 if(order){available(4,online);toast('Comandă anulată')}
 else if(online)toggleOffers()
 else if(!noOrders()){visit(null);available();toast('Căutăm o cursă')}
 pause(false)
}

// Only score occupied legs. Count each sustained manoeuvre once.
let driver
try{driver=loadDriver(localStorage)}catch{driver={sum:0,count:0}}
const driverHUD=()=>hud.rating(driver)
driverHUD()
var evaluation
function beginRating(){
 evaluation=newEvaluation(abs(v))
 notices.hideReview()
}
function penalty(reason,points,delay=2){
 const r=evaluation
 if(!r||!mode||free||parkView)return
 addLoss(r,reason,points,delay)
}
function rateDrive(dt,X,Z,A){
 const r=evaluation
 if(!r||!mode||free||parkView||dt<=0)return
 r.age+=dt
 const speed=abs(v),braking=(r.speed-speed)/dt,corner=speed*abs(atan2(sin(a-A),cos(a-A)))/dt
 r.speed=speed
 function sustained(label,condition,time,loss,comfort=false){
 const t=r.timers[label]||0
 if(condition&&t<time&&t+dt>=time){
 if(comfort){
  if(r.comfort<1&&!(r.cool.coliziune>r.age)&&!(r.cool[label]>r.age)){
   const points=min(loss,1-r.comfort)
   penalty(label,points,5);r.comfort+=points
  }
 }else penalty(label,loss,6)
 }
 r.timers[label]=condition?t+dt:0
 }
 sustained('frânare bruscă',braking>7.5,.35,.2,true)
 sustained('viraj agresiv',corner>7,.55,.2,true)
 sustained('viteză peste 70 km/h',speed>70/3.6,4,.3)
 sustained('fără faruri',hour===2&&!lightsOn()&&speed>3,6,.2)
 if(v>1)for(const h of heads){
 if(abs(h.X-x)>22||abs(h.Z-z)>22||aspect(h)!==0||abs(h.Y-H(x,z)-level)>2||h.u*cos(a)+h.w*sin(a)<.8)continue
 const side=(z-h.Z)*h.u-(x-h.X)*h.w+h.R
 if(side<-.2||side>abs(h.R)|| (X-h.X)*h.u+(Z-h.Z)*h.w>=0)continue
 if((x-h.X)*h.u+(z-h.Z)*h.w>=0)penalty('trecere pe roșu',.6,4)
 }
}
function finishRating(fare){
 const r=evaluation
 if(!r)return
 const score=scoreOf(r)
 recordScore(driver,score);driverHUD()
 try{saveDriver(localStorage,driver)}catch{}
 if(typeof fare==='number')passengerExit()
 notices.review({score,fare,reasons:r.reasons});evaluation=null
}
function service(dt){
 const {bx,bz,u,w}=stand,dx=x-bx,dz=z-bz
 let atCurb=abs(dx*u+dz*w)<2.6&&abs(dz*u-dx*w)<.94&&cos(a)*u+sin(a)*w>.86&&level<1
 let stopped=atCurb&&(car?.state.speed??abs(v))<.32
 waitTime=stopped?waitTime+dt:0
 if(rider){
 if(!atCurb)boarding=0
 boarding=clamp(boarding+dt*(waitTime>.55?1.15:-2),0,1)
 let doorX=x-.85*cos(a)-1.38*sin(a),doorZ=z-.85*sin(a)+1.38*cos(a)
 rider.x=stand.x+(doorX-stand.x)*boarding
 rider.z=stand.z+(doorZ-stand.z)*boarding
 excludeTaxi(rider)
 }
 if(waitTime>(mode?.8:1.43)){
 if(order){
 if(!mode){mode=1;meters=0;beginRating();beginLeg(order.path);toast('Pasager preluat')}
 else{
 let price=order.price;earn+=price;hud.money(earn)
 finishRating(price);available(5,online)
 }
 return
 }
 if(mode){
 let fare=fareFor(meters);earn+=fare;hud.money(earn);finishRating(fare)
 }else{beginRating();toast('Pasager preluat');meters=0}
 mode=1-mode;idx=(idx+1)%stops.length;next()
 }else if(hypot(dx,dz)<20){
 $('task').textContent=stopped?(mode?'Pasagerul coboară':'Pasagerul urcă'):atCurb?'Oprește complet':'Trage pe dreapta în cerc'
 }else $('task').textContent=mode?'Du pasagerul la':'Preia pasagerul de la bordură'
}
function navNear(X,Z,ref=null){
 let best=Infinity,out
 for(let s of roadCells.get(floor(X/30)*4096+floor(Z/30))||streets){
 if(abs(s.dir)>1)continue
 let p=close(s,X,Z),score=p.d+(ref===null?0:abs(lift(s,p.f)-ref)*2)
 if(score<best){best=score;out=p}
 }
 return out||near(X,Z)
}
function gps(){
 if(free){hud.street=currentDeck?.n||near(x,z).s.n||'Chișinău';return}
 let p=navNear(x,z,level)
 route=plan(p,target)||[]
 hud.street=route.length?p.s.n||'Chișinău':'Traseu indisponibil'
}
function plan(p,target){
 let dest=target.s,direction=target.approach??dest.dir,queue=[],cost=new Map,prev=new Map
 // A* with a binary heap keeps rerouting bounded on the expanded street network.
 function add(n,d,from){
 if((cost.get(n)??Infinity)<=d)return
 cost.set(n,d);prev.set(n,from)
 let item=[n,d,d+hypot(n.p[0]-target.x,n.p[1]-target.z)],i=queue.length
 while(i>0){let j=(i-1)>>1;if(queue[j][2]<=item[2])break;queue[i]=queue[j];i=j}
 queue[i]=item
 }
 function take(){
 let first=queue[0],tail=queue.pop(),i=0
 if(queue.length){
 while(i*2+1<queue.length){
 let j=i*2+1;if(j+1<queue.length&&queue[j+1][2]<queue[j][2])j++
 if(queue[j][2]>=tail[2])break
 queue[i]=queue[j];i=j
 }
 queue[i]=tail
 }
 return first
 }
 if(p.s===dest&&(!p.approach||(target.f-p.f)*p.approach>=0)&&(!direction||(target.f-p.f)*direction>=0))return [[target.x,target.z],[p.x,p.z]]
 if((p.approach??p.s.dir)<=0||p.f<.05)add(node(p.s.a),p.f)
 if((p.approach??p.s.dir)>=0||p.s.l-p.f<.05)add(node(p.s.b),p.s.l-p.f)
 let end,best=Infinity
 while(queue.length){let [u,d,f]=take();if(f>best)break;if(d!==cost.get(u))continue
 if(u===node(dest.a)&&(direction>=0||target.f<.05)||u===node(dest.b)&&(direction<=0||dest.l-target.f<.05)){let f=d+hypot(u.p[0]-target.x,u.p[1]-target.z);if(f<best){best=f;end=u}}
 for(let [b,w] of u.edges)add(b,d+w,u)}
 if(!end)return null
 let path=[[target.x,target.z]]
 while(end){path.push(end.p);end=prev.get(end)}
 path.push([p.x,p.z])
 return path
}
let map=$('map').getContext('2d')
function* nearbyStreets(){
 for(let i=0;i<extensionStart;i++)yield streets[i]
 for(let i=floor(x/200)-2;i<=floor(x/200)+2;i++)for(let j=floor(z/200)-2;j<=floor(z/200)+2;j++){
 let cell=sectors.get(i*4096+j);if(cell)yield* cell.roads
 }
}
function drawMap(){
 map.fillStyle='#192532';map.fillRect(0,0,440,440);map.save();map.translate(220,220);map.rotate(-a-PI/2);map.translate(-x,-z)
 map.fillStyle='#30594d'
 for(let q of D.g){if(hypot(q[0][0]-x,q[0][1]-z)>550)continue;map.beginPath();for(let p of q)map.lineTo(...p);map.fill()}
 for(let group of activeEast.values()){
 let {cx,cz}=group.userData,cell=cellAt(cx,cz)
 if(abs(cx-x)>410||abs(cz-z)>410||!cell.land.length)continue
 for(let j=0;j<20;j++)for(let i=0;i<20;){
 let k=cell.land[j*20+i],start=i++
 while(i<20&&cell.land[j*20+i]===k)i++
 if(k==='0')continue
 map.fillStyle=k==='2'?'#34536a':k==='3'?'#24533d':'#30594d'
 map.fillRect(cx-100+start*10,cz-100+j*10,10*(i-start)+.5,10.5)
 }
 }
 map.lineCap='round';map.lineJoin='round'
 for(let s of nearbyStreets()){if(abs(x-s.a[0])>310+s.l||abs(z-s.a[1])>260+s.l)continue;map.strokeStyle=s.w>=7?'#718193':'#465563';map.lineWidth=s.w;map.beginPath();map.moveTo(...s.a);map.lineTo(...s.b);map.stroke()}
 for(let [id,name,X,Z] of landmarks){
 if(id==='stefan'||hypot(x-X,z-Z)>210)continue
 map.fillStyle='#112334';map.beginPath();map.arc(X,Z,12,0,PI*2);map.fill()
 map.fillStyle='#ffe3a2';map.beginPath();map.arc(X,Z,7,0,PI*2);map.fill()
}
map.fillStyle='#e7d0a1';map.beginPath();map.arc(sx,sz,12,0,2*PI);map.fill()
 map.fillStyle='#24342d';map.fillRect(sx-6,sz+4,12,3);map.fillRect(sx-3,sz-3,6,7);map.fillRect(sx-2,sz-8,4,5)
 if(parked){map.fillStyle='#ffcb27';map.beginPath();map.arc(parked.x,parked.z,10,0,7);map.fill()}
 if(!parked&&!free&&route.length){map.beginPath();if(!longTrip)map.lineTo(stand.bx,stand.bz);for(let p of route)map.lineTo(...p);map.lineTo(x,z);map.lineWidth=10;map.strokeStyle='#ffcb27';map.stroke()
 let [u,w]=route[0]||[target.x,target.z],m=min(1,191/(hypot(u-x,w-z)||1));map.beginPath();map.arc(x+(u-x)*m,z+(w-z)*m,longTrip&&m<1?0:13,0,7);map.fillStyle='#ffcb27';map.fill();map.lineWidth=4;map.strokeStyle='white';map.stroke()}
 for(let c of fleet){map.fillStyle=c.bus?'#4ed2ff':'#cedbe2';map.beginPath();map.arc(c.x,c.z,c.bus?6:4,0,7);map.fill()}
 const waiting=offerPoint(pending,order)
 if(waiting){
  // A customer waits for an answer: a pulsing yellow dot, on the rim if they are further away.
  const m=clampMarker(waiting.x,waiting.z,x,z),beat=pulse(performance.now()/1000)
  map.beginPath();map.arc(m.x,m.z,OFFER.radius+3+8*beat,0,2*PI);map.fillStyle='rgba(255,214,10,'+(.45-.33*beat).toFixed(2)+')';map.fill()
  map.beginPath();map.arc(m.x,m.z,OFFER.radius,0,2*PI);map.fillStyle='#ffd60a';map.fill();map.lineWidth=4;map.strokeStyle='#1a1405';map.stroke()
 }
 for(let h of heads)if(hypot(h.X-x,h.Z-z)<190){
 map.fillStyle=['#ff4949','#ffc83d','#50ef92'][aspect(h)];map.beginPath();map.arc(h.X,h.Z,4.2,0,7);map.fill()
 }
 map.restore();map.beginPath();map.moveTo(220,192);map.lineTo(239,240);map.lineTo(220,232);map.lineTo(201,240);map.closePath();map.fillStyle='#32baff';map.fill();map.lineWidth=5;map.strokeStyle='white';map.stroke()
}
function toast(t){notices.toast(t)}
let longTrip=false,remaining=0,progress=0,tripPath=[],tripLength=0
let tripName,tripCues
function chooseTrip(id='ciocana'){
 let [title,street,points]=jobs[id]||['Ciocana','Strada Igor Vieru',E.path]
 let from=navNear(...points[0].slice(0,2)),to=navNear(...points.at(-1).slice(0,2))
 let path=plan(from,to)
 if(!path){toast('Traseu indisponibil');return}
 clearOrders()
 tripName=street
 visit(null);keys={};free=false;longTrip=true;mode=1;meters=0;beginRating()
 $('free').textContent='Condu liber'


 document.querySelector('section').style.display='flex'
 setPath(path)
 {let s=tripPath[0];[x,z]=s.a;a=ca=atan2(s.v,s.u);v=0;progress=0}
 let end=tripPath.at(-1).b;target=to
 marker.scale.setScalar(1);marker.position.set(target.x,H(target.x,target.z),target.z);marker.children.slice(3).forEach(o=>o.visible=false)
 $('task').textContent=title;$('place').textContent=street
 lastGPS=-1e5;guide()
}
function central(){
 clearOrders()
 longTrip=false;mode=0;idx=0;free=false;meters=0;visit(null);keys={}
 x=224;z=150;a=ca=-2.36;v=0;next()
 $('free').textContent='Condu liber'
 hud.hideTurn()
 document.querySelector('section').style.display='flex'
}


function closestTrip(){
 let p={d:Infinity}
 for(let i=0;i<tripPath.length;i++){
 let q=close(tripPath[i],x,z);if(q.d<p.d){p=q;p.i=i}
 }
 return p
}
function setPath(path){
 tripLength=0;tripPath=[];tripCues=[]
 for(let i=path.length-1;i>0;i--){
 let s=segment(path[i],path[i-1])
 if(s.l<.05)continue
 s.n=navNear((s.a[0]+s.b[0])/2,(s.a[1]+s.b[1])/2).s.n
 let prev=tripPath.at(-1)
 if(prev){
 let angle=atan2(prev.u*s.v-prev.v*s.u,prev.u*s.u+prev.v*s.v)
 if(abs(angle)>.68)tripCues.push([tripPath.length,angle>0?'Dreapta':'Stânga',angle>0?'right':'left'])
 }
 s.start=tripLength;tripLength+=s.l;tripPath.push(s)
 }
}
const navStrip=new T.BufferGeometry,stripPositions=new T.Float32BufferAttribute(new Float32Array(6*12*3),3)
navStrip.setAttribute('position',stripPositions)
const guides=mesh(navStrip,gold,scene)
guides.frustumCulled=false
guides.visible=false
function paintRoute(p){
 let k=0
 stripPositions.array.fill(0)
 if(p.d<22)for(let d=Math.ceil((progress+5)/15)*15;d<Math.min(progress+95,tripLength-6)&&k<72;d+=15){
 let s=tripPath.find(s=>s.start+s.l>=d)
 for(let sign of [-1,1])for(let [f,r] of [[.86,0],[-.12,1],[-.69,1],[.86,0],[-.69,1],[.29,0]]){
 let X=s.a[0]+s.u*(d-s.start+f)-s.v*r*sign,Z=s.a[1]+s.v*(d-s.start+f)+s.u*r*sign
 stripPositions.setXYZ(k++,X,H(X,Z)+levelAt(X,Z,atan2(s.v,s.u),null).offset+.34,Z)
 }
 }
 stripPositions.needsUpdate=true
 navStrip.setDrawRange(0,k)
}
function guide(){
 let p=closestTrip(),segment=p.s
 progress=segment.start+p.f;remaining=tripLength-progress+p.d
 let delta=atan2(segment.v,segment.u)-a
 let backwards=cos(delta)<-.54
 let cue=backwards?'Întoarce':null,side=backwards?'back':'ahead',street=''
 if(p.d>15){
 let path=plan(navNear(x,z,level),target)
 if(path&&roadLength(path)>.2){
 setPath(path);progress=0;remaining=tripLength;route=path
 p=closestTrip();cue='Traseu recalculat';side='ahead'
 }else{route=[];cue='Traseu indisponibil';side='back'}
 }else{
 route=tripPath.slice(p.i).map(s=>s.b).reverse();route.push([p.x,p.z])
 hud.street=segment.n||near(x,z).s.n||'Chișinău'
 }
 if(!cue&&remaining<55){cue='Oprește în cerc';side='end'}
 paintRoute(p)
 if(!cue){
 for(let [i,label,dir] of tripCues){
 let q=tripPath[i],m=q.start-progress
 if(m<2)continue
 street=q.n;side=dir;cue=label+' · '+roadDistance(m);break
 }
 if(!cue)cue='Înainte · '+roadDistance(remaining)
 }
 hud.showTurn(cue||'Înainte',side,street)
}

// Only instantiate traffic within driving distance. Both the driver and
// scenery use the same directed edges and sampled bridge offsets.
const flow=new T.Group, fleet=[],heads=[],palette=[0x963c32,0xcacccd,0x356497,0xe8e5da,0x47535d,0x364543]
scene.add(flow)
function batch(geometry,n,lit=true){
 let obj=new T.InstancedMesh(geometry,lit?new T.MeshStandardMaterial({roughness:.65}):new T.MeshBasicMaterial(),n)
 obj.count=0;obj.frustumCulled=false;flow.add(obj);return obj
}
const panels=batch(cube,750),bulbs=batch(ball,480,false),pose=new T.Object3D,part=new T.Object3D,tint=new T.Color
function detail(k,f,h,r,L,Y,W,b=panels){
 if(b.count>=b.instanceMatrix.count)return
 part.position.set(f,h,r);part.scale.set(L,Y,W);part.updateMatrix()
 b.setMatrixAt(b.count,part.matrix.premultiply(pose.matrix));b.setColorAt(b.count++,tint.setHex(k))
}
function place(X,Y,Z,u,w,slope=0){
 pose.position.set(X,Y,Z);pose.rotation.set(0,-atan2(w,u),slope,'YXZ');pose.updateMatrix()
}
// Local X is forward. Each silhouette shares its shell and trim across the fleet.
const rolling=[],rubber=0x171b21,chrome=0xb6c1cb,smoke=0x20384b
function parts(){
 let points=[],colors=[]
 function face(a,b,c,d,k){
 let col=new T.Color(k)
 for(let v of [a,b,c,a,c,d]){points.push(...v);colors.push(col.r,col.g,col.b)}
 }
 function loft(rows,k){
 let prev
 for(let [y,l,r,w,e] of rows){
 let next=[[l,y,-w+e],[l+e,y,-w],[r-e,y,-w],[r,y,-w+e],[r,y,w-e],[r-e,y,w],[l+e,y,w],[l,y,w-e]]
 if(prev)for(let i=0;i<8;i++){let j=(i+1)%8;face(prev[i],next[i],next[j],prev[j],k)}
 prev=next
 }
 for(let i=1;i<7;i++)face(prev[0],prev[i+1],prev[i],prev[0],k)
 }
 function box(x,y,z,l,h,w,k,angle=0){
 let p=(a,b,c)=>[x+(a*l*cos(angle)-b*h*sin(angle))/2,y+(a*l*sin(angle)+b*h*cos(angle))/2,z+c*w/2]
 for(let s of [-1,1]){
 face(p(s,-s,-1),p(s,s,-1),p(s,s,1),p(s,-s,1),k)
 face(p(-1,s,-s),p(-1,s,s),p(1,s,s),p(1,s,-s),k)
 face(p(-s,-1,s),p(s,-1,s),p(s,1,s),p(-s,1,s),k)
 }
 }
 function finish(paint=false,n=12){
 let g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 if(!paint)g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.computeVertexNormals()
 let b=batch(g,n)
 Object.assign(b.material,{vertexColors:!paint,side:T.DoubleSide,roughness:paint?.24:.42,metalness:.18})
 enamel(b.material,false);rolling.push(b);return b
 }
 return {face,loft,box,finish}
}
const bodies=[
 // rear deck, rear roof, front roof, roof height, bonnet, post
 [-1.57,-.88,.43,1.45,1.09,-.21],
 [-1.98,-1.7,.44,1.54,1.09,-.28],
 [-1.97,-1.62,.51,1.72,1.18,-.21],
 [-2.05,-1.98,.65,1.96,1.24,.04]
].map(([rear,back,front,height,hood,post],model)=>{
 let shell=parts(),trim=parts(),van=model===3
 shell.loft([[.21,-1.98,2,.77,.13],[.35,-2.11,2.1,.89,.13],[.69,-2.1,2.09,.91,.16],[.83,-2.05,2,.89,.15],[.94,-2,hood,.835,.08]],0xffffff)
 trim.loft([[.938,rear,hood,.837,.085],[height-.055,back,front,.705,.092]],smoke)
 shell.loft([[height-.062,back-.045,front+.04,.727,.08],[height+.012,back+.04,front-.05,.686,.1],[height+.033,back+.22,front-.19,.52,.06]],0xffffff)
 for(let s of [-1,1]){
 let column=(a,b,w,part,k)=>part.face([a-w,.94,s*.843],[a,.94,s*.843],[b,height-.05,s*.712],[b-w,height-.05,s*.712],k)
 column(rear+(van?1.69:.23),back+(van?1.61:.24),van?1.63:.16,shell,0xffffff)
 column(hood-.07,front-.07,.072,shell,0xffffff)
 column(post,post,.093,trim,rubber)
 trim.box(-.04,.274,s*.879,3.8,.084,.047,rubber)
 trim.box(-.07,.929,s*.846,hood-rear,.024,.021,chrome)
 trim.box(.82,1.02,s*.934,.19,.108,.218,rubber)
 trim.box(.757,1.03,s*1.004,.055,.075,.112,chrome)
 for(let j of [post+.18,post-.78])trim.box(j,.824,s*.897,.174,.034,.034,chrome)
 if(model===2)trim.box(-.56,height+.04,s*.55,1.93,.06,.062,rubber)
 }
 trim.box(2.093,.568,0,.033,.252,1.01,rubber)
 for(let y of [.5,.57,.64])trim.box(2.116,y,0,.02,.014,.96,chrome)
 trim.box(-2.086,.263,0,.07,.092,1.44,rubber)
 for(let s of [-1,1]){
 trim.box(s*2.117,.51,0,.045,.155,.52,0xeaf0ed)
 trim.box(s*2.144,.51,s*.223,.014,.147,.05,0x19579d)
 for(let j=-3;j<=3;j++)trim.box(s*2.144,.51,j*.051,.015,.069,.023,rubber)
 }
 trim.box(-2.108,.709,0,.035,.038,1.21,chrome)
 if(van)trim.box(-2.036,1.409,0,.065,.91,.032,rubber)
 for(let s of [-1,1]){
 for(let f of [-1.34,1.34])for(let j=0;j<10;j++){
 let t=PI*(j+.5)/10
 trim.box(f+.349*cos(t),.33+.349*sin(t),s*.908,.118,.043,.039,rubber,t-PI/2)
 }
 trim.box(-2.087,.78,s*.405,.045,.045,.091,0xf5c5a5)
 trim.box(-2.11,.381,s*.64,.034,.045,.2,0xce2313)
 trim.box(2.093,.39,s*.646,.035,.086,.165,rubber)
 trim.box(2.115,.399,s*.646,.022,.03,.121,chrome)
 }
 trim.box(-2.124,.34,0,.03,.034,1.48,rubber)
 trim.box(-2.123,.654,0,.024,.044,.104,chrome)
 if(model!==0){
 trim.box(back-.044,height-.064,0,.14,.083,1.324,rubber)
 trim.box(back-.12,height-.062,0,.02,.046,.53,0xb72a21)
 trim.box(rear-.002,.98,.17,.04,.027,.59,rubber)
 }
 return [shell.finish(true),trim.finish()]
})
function wheelSet(){
 let p=parts()
 for(let s of [-1,1]){
 for(let j=0;j<16;j++){
 let point=(i,r,z)=>[r*cos(i*PI/8),r*sin(i*PI/8),s*z]
 for(let [r,z,R,Z,k] of [[.33,0,.33,.083,rubber],[.33,.083,.30,.109,0x22252a],[.30,.109,.212,.11,rubber],[.212,.11,.185,.115,chrome],[.185,.115,0,.115,0x343a42]])
 p.face(point(j,r,z),point(j+1,r,z),point(j+1,R,Z),point(j,R,Z),k)
 }
 for(let j=0;j<4;j++)p.box(0,0,s*.118,.39,.032,.009,chrome,j*PI/4)
 }
 return p.finish(false,48)
}
const rims=wheelSet(),lamps=batch(cube,108,false)
rolling.push(lamps)
const tyreShadow=batch(new T.PlaneGeometry(5.2,2.64).rotateX(-PI/2),12,false)
tyreShadow.material.map=texture(128,64,c=>{
 c.translate(64,32);c.scale(2,1)
 let g=c.createRadialGradient(0,0,9,0,0,32)
 g.addColorStop(0,'#000b');g.addColorStop(.7,'#0007');g.addColorStop(1,'#0000')
 c.fillStyle=g;c.fillRect(-32,-32,64,64)
})
Object.assign(tyreShadow.material,{transparent:true,depthWrite:false})
rolling.push(tyreShadow)
// Coordinates in each model's normalized space: height, lateral centre, half-height, half-width.
const lenses=[
 [[.89,.63,.115,.145],[.759,.57,.10,.19]],
 [[.67,.585,.082,.265],[.625,.565,.084,.195]],
 [[.435,.54,.067,.19],[.498,.55,.123,.16]],
 [[.75,.58,.061,.15],[.987,.676,.085,.08]],
 [[.632,.575,.064,.188],[.646,.578,.09,.197]],
 [[.69,.619,.09,.122],[.642,.566,.097,.18]],
 [[.79,.663,.173,.088],[.61,.574,.088,.178]]
]
import {hubs,hatchRadius,hatchBody,rigWheels,roll,steering,chaseHeading} from './wheel-motion.mjs'
function vehicleLights(b,i){
 const g=b.geometry
 const pivots=rigWheels(i,g.attributes.position.array,g.attributes.normal.array,g.index.array)
 if(i===5)g.setIndex(new T.BufferAttribute(hatchBody(g.index.array,pivots),1))
 g.setAttribute('hub',new T.BufferAttribute(pivots,3))
 g.setAttribute('wheelMotion',new T.InstancedBufferAttribute(new Float32Array(24),2))
 const flags=new T.InstancedBufferAttribute(new Float32Array(48),4)
 b.geometry.setAttribute('lampState',flags)
 for(let j=0;j<3;j++)b.geometry.setAttribute('dent'+j,new T.InstancedBufferAttribute(new Float32Array(36),3))
 const mat=b.material,base=mat.onBeforeCompile
 mat.customProgramCacheKey=()=> 'traffic-lenses-v1'
 mat.onBeforeCompile=shader=>{
 base(shader)
 shader.uniforms.tailLens={value:new T.Vector4(...lenses[i][0])}
 shader.uniforms.frontLens={value:new T.Vector4(...lenses[i][1])}
 shader.uniforms.glazed={value:i<2?1:0}
 const vary='varying vec3 carLocal; varying vec4 signals; varying float lensGlass,scar;\n'
 shader.vertexShader=`
 attribute vec3 hub;
 attribute vec2 wheelMotion;
 vec3 wheelRotate(vec3 v){
  float a=wheelMotion.x,b=hub.x>0.?wheelMotion.y:0.;
  v.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*v.xy;
  v.xz=mat2(cos(b),sin(b),-sin(b),cos(b))*v.xz;
  return v;
 }
 `+vary+'attribute vec4 lampState; attribute vec3 dent0,dent1,dent2;\n'+shader.vertexShader.replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
 if(hub.y>0.)objectNormal=wheelRotate(objectNormal);`).replace('#include <begin_vertex>',`#include <begin_vertex>
 if(hub.y>0.)transformed=hub+wheelRotate(position-hub);
 scar=0.;
 vec3 hits[3];hits[0]=dent0;hits[1]=dent1;hits[2]=dent2;
 if(hub.y==0.)for(int k=0;k<3;k++){
  vec3 hit=hits[k];
  if(hit.z<=0.)continue;
  vec2 rel=position.xz-hit.xy;
  bool endHit=abs(hit.x)>1.73;
  float edge=endHit?abs(position.x):abs(position.z);
  float mask=endHit?smoothstep(1.31,1.92,edge):smoothstep(.41,.78,edge);
  float crush=hit.z*mask*(1.-smoothstep(.14,1.36,length(rel)))*smoothstep(.13,.41,position.y)*(1.-smoothstep(.95,1.54,position.y));
  float crease=sin(position.y*26.+position.x*11.+position.z*7.);
  if(endHit)transformed.x-=sign(hit.x)*crush*(.49+.043*crease);
  else transformed.z-=sign(hit.y)*crush*(.265+.034*crease);
  transformed.y+=crush*(.104+.057*crease);
  scar=max(scar,crush);
 }
 carLocal=position;signals=lampState;lensGlass=1.-step(.006,length(color.rgb-vec3(.0265,.0638,.1062)));`)
 shader.fragmentShader=vary+'uniform vec4 tailLens,frontLens; uniform float glazed;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
 bool rear=carLocal.x<0.;
 vec4 lens=rear?tailLens:frontLens;
 vec2 zone=abs((vec2(carLocal.y,abs(carLocal.z))-lens.xy)/lens.zw);
 float mask=glazed>.5?step(.9,lensGlass)*step(1.6,abs(carLocal.x))*(1.-smoothstep(1.02,1.14,zone.x)):smoothstep(1.48,1.66,abs(carLocal.x))*(1.-smoothstep(.85,1.04,length(zone)));
 vec3 lit=rear?vec3(.27,.005,.006)+vec3(1.,.026,.009)*(signals.x*2.+signals.y*.32):vec3(.36,.43,.48)+vec3(1.8,1.72,1.45)*signals.y;
 if(signals.z*carLocal.z>0. && abs(carLocal.z)>lens.y+.48*lens.w)lit=vec3(2.,.42,.012);
 float bitIndex=(rear?2.:0.)+(carLocal.z>0.?1.:0.);
 if(mod(floor(signals.w/exp2(bitIndex)),2.)>.5)lit=vec3(.018,.021,.025);
 outgoingLight=mix(outgoingLight,lit,mask*.94*(1.-smoothstep(.25,.68,scar)));
 if(scar>.03){
  float scratch=smoothstep(.86,.99,sin(carLocal.y*157.+sin(carLocal.x*36.+carLocal.z*33.)*1.8));
  outgoingLight=mix(outgoingLight,vec3(.029,.033,.036)+scratch*.31,min(.92,scar*1.2));
 }
 #include <opaque_fragment>`)
 }
}
const brands=[]
let serial=0
async function loadBrands(){
 const img=new Image()
 img.src=versioned('fleet.webp')
 const [data]=await Promise.all([loadData('fleet.bin',{kind:'binary'}),img.decode()])
 const atlas=texture(img.width,img.height,c=>c.drawImage(img,0,0))
 atlas.flipY=false
 const d=new DataView(data)
 for(let j=0;j<data.byteLength;){
  const n=d.getUint32(j,true),m=d.getUint32(j+4,true);j+=8
  const g=new T.BufferGeometry(),p=new Float32Array(n*3),normal=new Float32Array(n*3),col=new Float32Array(n*3),uv=new Float32Array(n*2)
  for(let i=0;i<n;i++,j+=16){
   for(let k=0;k<3;k++){
    p[i*3+k]=d.getInt16(j+k*2,true)/9000
    normal[i*3+k]=d.getInt8(j+6+k)/127
    col[i*3+k]=(d.getUint8(j+9+k)/255)**2.2
   }
   for(let k=0;k<2;k++)uv[i*2+k]=d.getUint16(j+12+k*2,true)/65535
  }
  for(const [key,val] of Object.entries({position:p,normal,color:col,uv}))g.setAttribute(key,new T.BufferAttribute(val,key==='uv'?2:3))
  g.setIndex(new T.BufferAttribute(new Uint16Array(data,j,m),1));j+=2*m
  const b=batch(g,12)
  Object.assign(b.material,{vertexColors:true,map:atlas,roughness:.43,side:T.DoubleSide})
  if(brands.length===2)brands.push(null) // Preserve the model IDs used by physics and lights.
  enamel(b.material,false);vehicleLights(b,brands.length);rolling.push(b);brands.push(b)
 }
}
loadBrands().catch(console.warn)
function hatchWheels(c){
 const [front,rear,,left,right]=hubs[5],scale=hatchRadius/.33
 for(const x of [front,rear])for(const z of [left,right]){
  part.rotation.set(0,x===front?-(c.wheelAngle||0):0,c.spin||0,'YXZ')
  detail(0xffffff,x,hatchRadius,z,scale,scale,1,rims)
 }
 part.rotation.set(0,0,0,'XYZ')
}
function drawAuto(c,k,dist){
 const broken=trafficFailures(c)
 const model=brands[c.model??0]
 if(model){
 detail(0xffffff,0,0,0,1,1,1,model)
 if(c.model===5)hatchWheels(c)
 if(dist<72&&renderer.isWebGLRenderer)detail(0xffffff,0,.054,0,1,1,1,tyreShadow)
 const next=c.edge[2].l-c.f<17&&follow(c.edge)
 const turn=next?(c.u*next[2].v-c.w*next[2].u)*next[3]:0
 const motion=model.geometry.attributes.wheelMotion
 motion.setXY(model.count-1,c.spin||0,c.wheelAngle||0)
 motion.needsUpdate=true
 const signals=model.geometry.attributes.lampState
 signals.setXYZW(model.count-1,c.braking?1:0,hour?1:0,abs(turn)>.29&&flowTime%.72<.37?Math.sign(turn):0,broken)
 signals.needsUpdate=true
 for(let j=0;j<3;j++){
  const attr=model.geometry.attributes['dent'+j],d=c.dents?.[j]
  attr.setXYZ(model.count-1,d?.f??0,d?.r??0,d?.depth??0);attr.needsUpdate=true
 }
 return
 }
 let [body,trim]=bodies[(c.model??0)%4]
 detail(k,0,0,0,1,1,1,body);detail(0xffffff,0,0,0,1,1,1,trim)
 if(dist<72&&renderer.isWebGLRenderer)detail(0xffffff,0,.054,0,1,1,1,tyreShadow)
 let next=c.edge[2].l-c.f<17&&follow(c.edge)
 let turn=next?(c.u*next[2].v-c.w*next[2].u)*next[3]:0
 for(let s of [-1,1]){
 if(!(broken&lampBit(false,s)))detail(c.braking?0xff2414:hour?0xef2616:0x9c1117,-2.077,.764,s*.569,.08,.15,.37,lamps)
 if(!(broken&lampBit(true,s)))detail(hour?0xfff6d2:0xcaddef,2.061,.736,s*.556,.081,.123,.36,lamps)
 if(turn*s>.29&&flowTime%.72<.37)for(let f of [-2.12,2.11])if(!(broken&lampBit(f>0,s)))detail(0xffae12,f,.764,s*.689,.03,.106,.114,lamps)
 for(let f of [-1.34,1.34]){
 part.rotation.z=c.spin||0
 detail(0xffffff,f,.33,s*.841,1,1,1,rims)
 part.rotation.z=0
 }
 }
 if(c.braking&&!c.model&&(broken&12)!==12)detail(0xff3621,-1.586,.96,0,.04,.055,.38,lamps)
}

// Pick a verge after checking all arms, including divided carriageways.
// Keep the stop position on the directed edge even on short connectors.
function siteSignal(end,s,d,u,w){
 const nominal=end.edges.length>2?8:3
 for(const sign of [1,-1])for(const extra of [.97,1.52,2.1,3.2,4.5,6]){
  const R=sign*(s.w/2+extra)
  for(let dist=nominal;dist<=nominal+20;dist+=.8){
   let X=end.p[0]-u*dist-w*R,Z=end.p[1]-w*dist+u*R
   if(inRoad(X,Z)||heads.some(h=>hypot(h.X-X,h.Z-Z)<.95))continue
   if(obstacles(X,Z).some(t=>close(t,X,Z).d<(t.r||0)+.38))continue
   let back=min(s.l*.85,dist),grade=lift(s,d>0?s.l-back:back)
   return {X,Z,R,back,grade}
  }
 }
}

for(let n of nodes.values())for(let edge of n.edges){
 let [end,,s,d]=edge,dir=signalMap.get(end.p.join())
 if(dir===undefined||dir==='forward'&&d<0||dir==='backward'&&d>0||s.type==='service')continue
 let u=d*s.u,w=d*s.v
 const site=siteSignal(end,s,d,u,w)
 if(!site)continue
 const {X,Z,R,back,grade}=site
 // Opposing approaches share a green. Perpendicular approaches alternate.
 let group=heads.find(h=>hypot(h.cx-end.p[0],h.cz-end.p[1])<38)
 let phase=group?(group.phase+(abs(group.u*u+group.w*w)<.7?14:0))%28:0
 edge[4]={X,Z,u,w,R,phase,back,cx:end.p[0],cz:end.p[1],Y:H(X,Z)+grade}
 pole(X,Z,.15,undefined,grade,true)
 heads.push(edge[4])
}
let flowTime=0,spawnTimer=0
function aspect(h){
 let t=(flowTime+h.phase)%28
 return t<10?2:t<13?1:0
}
function lane(edge,f){
 let [dest,,s,d]=edge,u=s.u*d,w=s.v*d,r=min(2.2,s.w*.24),t=s.l-f
 if(s.dacia?.pose)return s.dacia.pose(s.startAt+f)
 let X=dest.p[0]-u*t-w*r,Z=dest.p[1]-w*t+u*r
 return {x:X,z:Z,u,w,level:lift(s,d>0?f:t,X,Z)}
}
function follow(edge){
 let [end,,s,d]=edge,best=-2,out
 for(let e of end.edges){
 let t=e[2],dot=(s.u*t.u+s.v*t.v)*d*e[3]
 if(t===s||dot<-.8||t.w<5||t.type==='service')continue
 let score=dot+(s.n===t.n?.32:0)
 if(score>best){out=e;best=score}
 }
 return out
}
function spawn(){
 let pool=new Set()
 for(let i=-4;i<=4;i+=2)for(let j=-4;j<=4;j+=2){
 for(let s of roadCells.get((floor(x/30)+i)*4096+floor(z/30)+j)||[]){
 if(s.w>=5.6&&s.l>10&&s.type!=='service'&&abs(s.dir)<2)pool.add(s)
 }}
 let choices=[],streetName=near(x,z).s.n
 for(let s of pool)for(let d of [1,-1]){
 if(s.dir&&s.dir!==d)continue
 let edge=node(d>0?s.a:s.b).edges.find(e=>e[2]===s)
 if(!edge||!follow(edge))continue
 let f=(.15+Math.random()*.55)*s.l,p=lane(edge,f),dist=hypot(p.x-x,p.z-z)
 if(dist<(fleet.length?55:24)||dist>154)continue
 choices.push({...p,edge,f,score:dist+Math.random()*48-(s.n===streetName?45:0)})
 }
 choices.sort((a,b)=>a.score-b.score)
 for(let c of choices){
 if(fleet.length>=12)break
 if(fleet.some(t=>hypot(c.x-t.x,c.z-t.z)<22))continue
 fleet.push(Object.assign(c,{speed:0,limit:7+Math.random()*4,color:pick(palette),model:[0,1,3,4,5,6][serial++%6]}))
 }
}
import {needsBody,retireWreck,coastWreck} from './traffic-damage.mjs'
const wreckView=new T.Frustum(),wreckMatrix=new T.Matrix4(),wreckBounds=new T.Sphere(new T.Vector3(),3)
function visibleWreck(c){
 wreckBounds.center.set(c.x,H(c.x,c.z)+c.level+.91,c.z)
 return wreckView.intersectsSphere(wreckBounds)
}
import {tryRejoin,rejoinPose} from './rejoin.mjs'
function trafficStep(dt){
 flowTime+=dt
 for(let i=fleet.length-1;i>=0;i--){
 let c=fleet[i],oldEdge=c.edge,oldF=c.f,s=c.edge[2],gap=Infinity,dist=s.l-c.f,e=c.edge
 if(c.struck&&tryRejoin(c,dt,lane,fleet,parked||{x,z,u:cos(a),w:sin(a),level}))continue
 const distance=hypot(x-c.x,z-c.z)
 if(c.struck&&!c.bus){
  if(retireWreck(c,distance,visibleWreck)){fleet.splice(i,1);continue}
  if(!car||parked||demoView||car.state.attitude||!needsBody(c,distance,level))coastWreck(c,dt)
  continue
 }
 if(c!==aboard&&(c.retire||distance>197)){fleet.splice(i,1);continue}
 if(c.parked&&!c.struck)continue
 if(c.struck){
  if(hypot(c.x-x,c.z-z)>85)c.retire=true
  if(!car&&c.motion){
   c.x+=dt*c.motion.x;c.z+=dt*c.motion.z
   c.motion.x*=Math.exp(-1.6*dt);c.motion.z*=Math.exp(-1.6*dt)
  }
  continue
 }
 if(c.bus){transit.step(c,dt,parked||{x,z,u:cos(a),w:sin(a),level});continue}
 for(let k=0;k<12&&dist<55;k++){
 let h=e[4]
 if(h&&aspect(h)!==2&&dist-h.back>0){gap=min(gap,dist-h.back-3);break}
 e=follow(e)
 if(!e){
 gap=min(gap,dist-2)
 if(dist<2.1&&hypot(c.x-x,c.z-z)>55)c.retire=true
 break
 }
 dist+=e[2].l
 }
 function avoid(t){
 if(t.bus){gap=min(gap,transit.blocks(c,t));return}
 if(t===c||abs(t.level-c.level)>2.3)return
 let dx=t.x-c.x,dz=t.z-c.z,along=dx*c.u+dz*c.w,side=abs(dx*c.w-dz*c.u)
 if(along>0&&side<2.1)gap=min(gap,along-5.6)
 }
 avoid(parked||{x,z,level})
 for(let t of fleet)avoid(t)
 let goal=min(c.limit,Math.sqrt(max(0,6*gap)))
 c.speed+=clamp(goal-c.speed,-6*dt,2.4*dt)
 const travelled=min(max(0,gap),c.speed*dt)
 c.braking=goal<c.speed||c.speed<.5
 c.f+=travelled
 while(c.f>=c.edge[2].l){
 let next=follow(c.edge)
 if(!next)break
 c.f-=c.edge[2].l;c.edge=next
 }
 let p=rejoinPose(c,lane(c.edge,c.f))
 if(fleet.some(t=>t!==c&&abs(p.level-t.level)<2&&(t.bus?overlapBus(t,p.x,p.z,2.1):hypot(p.x-t.x,p.z-t.z)<2.65))||abs(p.level-(parked?.level??level))<2&&hypot(p.x-(parked?.x??x),p.z-(parked?.z??z))<3.15){
 c.f=oldF;c.edge=oldEdge;c.speed=0
 }else{
  roll(c,travelled);Object.assign(c,p)
  if(c.rejoin&&c.f>=c.rejoin.end)c.rejoin=null
 }
 }
}
let crowdTimer=0
function populate(){
 let roads=new Set()
 for(let i=-3;i<=3;i+=2)for(let j=-3;j<=3;j+=2){
 for(let s of roadCells.get((floor(x/30)+i)*4096+floor(z/30)+j)||[])
 if(!s.profile&&s.w>=5.6&&s.l>16&&s.type!=='service')roads.add(s)
 }
 let choices=[...roads].sort((a,b)=>close(a,x,z).d-close(b,x,z).d)
 for(let s of choices.slice(0,40))for(let side of [-1,1]){
 if(walkers.length>=20)return
 let f=clamp(close(s,x,z).f+rand()*120-60,6,s.l-6)
 let r=side*(s.w/2+1.19),X=s.a[0]+s.u*f-s.v*r,Z=s.a[1]+s.v*f+s.u*r
 let d=hypot(X-x,Z-z)
 if(d<10||d>108||!walkable(X,Z)||walkers.some(p=>hypot(p.x-X,p.z-Z)<8))continue
 if(![-2,2].every(t=>walkable(X+s.u*t,Z+s.v*t)))continue
 let sign=rand()<.5?-1:1
 walkers.push({x:X,z:Z,s,u:s.u*sign,w:s.v*sign,speed:.9+rand()*.65,step:rand()*6,coat:pick([0x954636,0x36608b,0x53785c,0x815578,0xd38737,0x354457,0xebe2ce]),skin:pick([0x98664d,0xe2af8a,0xc08661]),hair:pick([0x262222,0x694736,0xb3874e])})
 }
}
// One shared smooth mesh for articulated figures. Local +X faces forward.
function tailored(points,count){
 const b=batch(new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),10),count)
 b.material.roughness=.91;rolling.push(b)
 return b
}
const jacket=tailored([[0,.01],[.91,.013],[.94,.075],[.85,.19],[1,.4],[.97,.466],[.64,.52],[.38,.54],[0,.54]],32)
const sleeve=tailored([[0,-1],[.84,-.88],[1,-.38],[.94,.24],[.79,.88],[0,1]],260)
const human=batch(new T.SphereGeometry(1,8,6),1050)
human.material.roughness=.92
// Cached sun shadows can reuse the previous instance buffers for a frame.
// Moving pedestrians use contactFeet instead of casting a frozen silhouette.
// Keep the same vertex layout even when the first frame has no nearby people.
for(const mesh of [human,jacket,sleeve]){
 mesh.setColorAt(0,new T.Color(0xffffff))
 mesh.instanceColor.setUsage(T.DynamicDrawUsage)
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
}
const contactFeet=batch(new T.PlaneGeometry(.5,.31).rotateX(-PI/2),64,false)
contactFeet.material.map=texture(64,64,c=>{
 const g=c.createRadialGradient(32,32,1,32,32,32)
 g.addColorStop(0,'rgba(8,10,16,.52)');g.addColorStop(.55,'rgba(8,10,16,.21)');g.addColorStop(1,'rgba(8,10,16,0)')
 c.fillStyle=g;c.fillRect(0,0,64,64)
})
Object.assign(contactFeet.material,{transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
rolling.push(human,contactFeet)
function drawPerson(p){
 const phase=p.guest?boarding*8:p.step,walk=p.down||p.alert>0&&(!p.retreat||p.alert<.82)||p.guest&&!boarding?0:1
 const gait=sin(phase)*walk,bob=.029*gait*gait+.004*sin(flowTime*2.7+p.x)
 const y=H(p.x,p.z)+.16+(p.height||0),tilt=p.down?-min(1,p.down*3.4)*1.51:0
 const closeUp=p.guest||hypot(p.x-x,p.z-z)<(quality==='eco'?26:48)
 const variant=p.hair===0x694736||p.hair===0xb3874e
 const pants=[0x374151,0x293848,0x273342,0x56493d][p.coat%4],shoe=variant?0xe6ddce:0x302a29
 const oval=(k,x,h,z,w,t,d)=>detail(k,x,h,z,w,t,d,human)
 function limb(k,x1,y1,x2,y2,z,r){
 part.rotation.z=-atan2(x2-x1,y2-y1)
 detail(k,(x1+x2)/2,(y1+y2)/2,z,r,hypot(x2-x1,y2-y1)*.5+r*.7,r,closeUp&&r>.04?sleeve:human)
 part.rotation.z=0
 }
 const facing=p.alert>0&&!p.down?p.face:atan2(p.w,p.u)
 place(p.x,y+.88+.68*sin(tilt),p.z,cos(facing),sin(facing),tilt)
 if(closeUp){
 detail(p.coat,.012,bob,0,.148,1,variant?.195:.211,jacket)
 oval(0x28272a,.012,.013+bob,0,.147,.034,.18)
 oval(p.skin,.047,.655+bob,0,.092,.093,.092)
 oval(p.hair,.043,.818+bob,0,.102,.069,.113)
 oval(0xe4e1d7,.018,.534+bob,0,.106,.045,.122)
 }
 oval(pants,0,.012+bob,0,.145,.145,.184)
 if(!closeUp)oval(p.coat,0,.276+bob,0,.144,.297,.209)
 oval(p.skin,.016,.586+bob,0,.077,.113,.077)
 oval(p.skin,.028,.728+bob,0,.108,.138,.101)
 oval(p.hair,-.006,.802+bob,0,.117,.094,.108)
 if(variant)oval(p.hair,-.075,.68+bob,0,.098,.189,.124)
 if(closeUp){
 oval(p.skin,.15,.715+bob,0,.028,.037,.023)
 if(variant)oval(0x5b4539,-.15,.297+bob,0,.098,.219,.156)
 else limb(0xdddccf,.14,.08+bob,.121,.524+bob,0,.009)
 }
 for(let i of [-1,1]){
 const stride=gait*i,raise=max(0,cos(phase)*i)*walk
 let ankle=.304*stride-.078*raise,knee=.151*stride+.18*raise+.037,z=.091*i
 let foot=-.804+.144*raise+.038*stride*stride
 if(renderer.isWebGLRenderer&&!p.down){
 const f=ankle+.049,px=p.x+cos(facing)*f-sin(facing)*z,pz=p.z+sin(facing)*f+cos(facing)*z
 detail(0xffffff,f,H(px,pz)+.209-y-.88,z,1-.42*raise,1,1-.42*raise,contactFeet)
 }
 limb(pants,0,.018+bob,knee,-.384+.081*raise,z,.094)
 limb(pants,knee,-.384+.081*raise,ankle,foot,z,.071)
 if(closeUp){
 oval(pants,knee,-.384+.081*raise,z,.078,.09,.075)
 oval(0xc9c6ba,ankle+.049,foot-.052,z,.145,.026,.076)
 }
 oval(shoe,ankle+.049,foot-.01,z,.145,.056,.076)
 let wave=!p.down&&i===1&&(p.guest&&!boarding||p.alert>.58)
 let elbow=wave?.105:-stride*.124-.026,hand=wave?.14:.05-stride*.218
 let elbowY=wave?.675:.17+bob,handY=wave?.921+.028*sin(flowTime*6):-.073+bob+.07*stride*stride
 limb(p.coat,0,.461+bob,elbow,elbowY,.218*i,.074)
 limb(p.coat,elbow,elbowY,hand,handY,.226*i,.058)
 oval(p.skin,hand,handY+(wave?.04:-.036),.226*i,.049,.077,.046)
 if(closeUp){
 oval(p.skin,.004,.719+bob,i*.109,.029,.038,.019)
 oval(0x382b28,.14,.755+bob,.042*i,.011,.009,.012)
 }
 }
}
const pedestrianFront=2.42,pedestrianSide=1.12
function excludeTaxi(p,X=p.x,Z=p.z,check=false){
 if(parked)return hypot(X-parked.x,Z-parked.z)<2.3
 if(level>=2||car?.state.airborne)return false
 const u=cos(a),w=sin(a),f=(X-x)*u+(Z-z)*w,r=(Z-z)*u-(X-x)*w
 if(check)return abs(f)<2.63&&abs(r)<1.32
 if(abs(f)>=pedestrianFront||abs(r)>=pedestrianSide)return false
 let F=f,R=r
 if(pedestrianFront-abs(f)<pedestrianSide-abs(r))F=(f<0?-1:1)*(pedestrianFront+.001)
 else R=(r<0?-1:1)*(pedestrianSide+.001)
 p.x=x+F*u-R*w;p.z=z+F*w+R*u
 return true
}
let doorMotion=null
function doorAngle(angle){
 if(!doorMotion)return
 const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),angle)
 const hinge=new T.Vector3(.82,.72,.22)
 for(const {o,pos,rot} of doorMotion.parts){
 o.position.copy(pos).sub(hinge).applyQuaternion(q).add(hinge)
 o.quaternion.copy(q).multiply(rot)
 }
 if(!angle)doorMotion=null
}
function passengerExit(){
 const u=cos(a),w=sin(a),X=x-.89*u-1.37*w,Z=z-.89*w+1.37*u
 let stop=longTrip?null:stand
 if(!stop){
 const s=navNear(X,Z).s
 for(let d=1;d<=16;d+=.45){
 const tx=X-w*d,tz=Z+u*d
 if(walkable(tx,tz)){stop={x:tx,z:tz,u:s.u,w:s.v,point:{s}};break}
 }
 stop??={x:X-w,z:Z+u,u:s.u,w:s.v,point:{s}}
 }
 const dx=stop.x-X,dz=stop.z-Z,D=max(.01,hypot(dx,dz))
 doorAngle(0)
 doorMotion={t:0,parts:shell.filter(p=>p.panel==='rearDoorR'&&!p.loose).map(({o})=>({o,pos:o.position.clone(),rot:o.quaternion.clone()}))}
 walkers.push({x:X,z:Z,u:dx/D,w:dz/D,step:0,s:stop.point.s,speed:1.28,coat:0x197e86,skin:0xd19c75,hair:0x352821,exit:{stop,time:0}})
}
function reactToHorn(){
 if(level>2)return
 for(const p of walkers){
 const d=hypot(x-p.x,z-p.z)
 if(p.down||p.exit||d>23||d<.01)continue
 p.alert=1.45;p.face=atan2(z-p.z,x-p.x);p.retreat=d<12
 }
}
function stepAside(p,dt){
 p.alert=max(0,p.alert-dt)
 if(p.alert>.82&&p.retreat){
 const X=p.x-cos(p.face)*dt*1.35,Z=p.z-sin(p.face)*dt*1.35
 if(walkable(X,Z)&&!excludeTaxi(p,X,Z,true)){p.x=X;p.z=Z;p.step-=dt*8}
 }
}
function stepOut(p,dt){
 const e=p.exit,s=e.stop
 e.time+=dt
 if(e.time<.44)return
 const dx=s.x-p.x,dz=s.z-p.z,d=hypot(dx,dz)
 if(d<.09||e.time>10){
 p.u=s.u;p.w=s.w;p.exit=null;return
 }
 const step=min(d,dt*p.speed)
 p.u=dx/d;p.w=dz/d;p.x+=step*p.u;p.z+=step*p.w;p.step+=step*5
}
// Sweep the taxi footprint across each frame, including reverse and turns.
function pedestrians(dt,X,Z,A){
 if(parkView||demoView)return
 if(doorMotion){
 const t=doorMotion.t+=dt
 doorAngle(abs(v)>.65?0:1.02*clamp(min(t/.4,(1.6-t)/.52),0,1))
 }
 if((crowdTimer-=dt)<=0){populate();crowdTimer=2}
 let n=max(1,Math.ceil(hypot(x-X,z-Z)/.3)),da=atan2(sin(a-A),cos(a-A))
 let group=!parked&&!free&&!longTrip&&rider?[...walkers,rider]:walkers
 for(let p of group){
 if(hypot(p.x-x,p.z-z)>130){if(p!==rider)p.remove=true;continue}
 const px=p.x,pz=p.z
 if(p.exit&&!p.down)stepOut(p,dt)
 else if(p.alert>0&&!p.down)stepAside(p,dt)
 else if(!p.down&&!p.guest){
 let d=p.speed*dt,nx=p.x+p.u*d,nz=p.z+p.w*d
 if(excludeTaxi(p,nx,nz,true)||!walkable(nx,nz)||close(p.s,nx,nz).f<1||close(p.s,nx,nz).f>p.s.l-1||rider&&!free&&!longTrip&&hypot(nx-rider.x,nz-rider.z)<1.2){
 p.u=-p.u;p.w=-p.w
 }else{p.x=nx;p.z=nz;p.step+=d*5}
 }
 if(!parked&&level<2&&!car?.state.airborne&&!p.dead&&hypot(p.x-x,p.z-z)<4+hypot(x-X,z-Z)){
 for(let i=0;i<=n;i++){
 let t=i/n,b=A+da*t,dx=px-X+(p.x-px-x+X)*t,dz=pz-Z+(p.z-pz-z+Z)*t
 let along=abs(dx*cos(b)+dz*sin(b)),across=abs(dz*cos(b)-dx*sin(b))
 if(along>pedestrianFront||across>pedestrianSide)continue
 let speed=hypot(x-X,z-Z)/max(.001,dt)
 if(!p.down&&speed>.18){
 p.down=.001;p.vx=(x-X)/dt*.32;p.vz=(z-Z)/dt*.32;p.vy=min(3,speed*.3);p.height=0
 if(p.guest){walkers.push(p);rider=null}
 if(mode&&!free){penalty('pieton lovit',4);finishRating(null)}
 if(!free){
 if(order)available(8,online)
 guides.visible=false;free=true;longTrip=false;mode=0;idx=(idx+2-idx%2)%stops.length;next()
 hud.hideTurn();$('free').textContent='Cursă nouă'
 document.querySelector('section').style.display='none'
 toast('Pieton lovit · Cursă anulată')
 }else toast('Pieton lovit')
 }
 if(p.down&&(speed>9||along<1.6&&across<.86)){
 p.dead=true;toast('Accident mortal · Pieton decedat');break
 }
 }
 }
 if(p.down){
 p.down+=dt
 p.x+=p.vx*dt;p.z+=p.vz*dt;p.vx*=Math.exp(-4*dt);p.vz*=Math.exp(-4*dt)
 p.vy-=9.81*dt;p.height=max(0,p.height+p.vy*dt)
 if(p.down>(p.dead?12:5))p.remove=true
 }
 if(!p.down)excludeTaxi(p)
 if(!p.remove&&(!p.exit||p.exit.time>.22))drawPerson(p)
 }
 for(let i=walkers.length-1;i>=0;i--)if(walkers[i].remove)walkers.splice(i,1)
 for(let b of [panels,bulbs,...rolling]){b.instanceMatrix.needsUpdate=true;if(b.instanceColor)b.instanceColor.needsUpdate=true}
}

function overlapBus(t,X,Z,r){
 const dx=X-t.x,dz=Z-t.z
 return abs(dx*t.u+dz*t.w)<6+r&&abs(dx*t.w-dz*t.u)<2.32
}
const transit=transport(await transitData,{streets,node,lift,H,close,aspect,fleet,batch,rolling,place,detail,part,pose,texture,flow,drawPerson,excludeTaxi,inRoad,pole})
for(const {drive} of transit.demos){
 drives.push(drive);$('sector').add(new Option(drive[1],drive[0]))
}
// Sample the driven edge at both axles, independent of the player's deck.
function trafficPose(c){
 const {x:X,z:Z,u,w,level:h}=c,s=c.edge?.[2],d=c.bus?2.96:1.35
 const f=s?(X-s.a[0])*s.u+(Z-s.a[1])*s.v:0
 function axle(t){
  const px=X+t*u,pz=Z+t*w
  if(!s?.profile)return H(px,pz)+h
  const at=f+t*(u*s.u+w*s.v)
  if(at>=0&&at<=s.l)return H(px,pz)+lift(s,at,px,pz)
  // Continue across short map segments without snapping to a crossing road.
  const next=levelAt(px,pz,atan2(w,u),h)
  return H(px,pz)+(next.choice&&abs(next.offset-h)<.9?next.offset:lift(s,at))
 }
 const front=axle(d),rear=axle(-d)
 place(X,(front+rear)*.5+.16,Z,u,w,Math.atan2(front-rear,2*d))
}
function populateMicle(){
 if(hypot(x-365,z-514)>155)return
 parkedSpaces.forEach(([X,Z,angle],slot)=>{
  if(fleet.some(c=>c.micle===slot||hypot(c.x-X,c.z-Z)<4.8)||hypot(x-X,z-Z)<4.8)return
  const s=navNear(X,Z).s
  fleet.push({micle:slot,parked:true,edge:[null,null,s,1],f:-100,limit:0,speed:0,
   color:[0x356497,0x963c32,0xffcb29][slot],model:[0,5,1][slot],
   x:X,z:Z,u:cos(angle),w:sin(angle),level:0})
 })
}
function traffic(dt){
 parkedPrius.visible=false
 for(let b of rolling)b.count=0
 panels.count=bulbs.count=0
 if(restartPhysics){
 fleet.length=0;spawnTimer=0;walkers.length=0;crowdTimer=0
 if(selectedDrive==='impact'){
 const X=x+26*cos(a)-.42*sin(a),Z=z+26*sin(a)+.42*cos(a),s=navNear(X,Z).s
 fleet.push({edge:[null,null,s,1],f:-100,limit:0,speed:0,color:0x224878,model:0,x:X,z:Z,u:cos(a),w:sin(a),level:0,parked:true,braking:true})
 }
 if(selectedDrive==='semafor'){
 let s=navNear(x,z).s,e=node(s.a).edges.find(t=>t[2]===s)
 if(e?.[4]){
 flowTime=15-e[4].phase
 let f=s.l-30
 fleet.push({edge:e,f,limit:10,speed:6,color:0xa93629,...lane(e,f)})
 }
 }
 }
 if(parkView||demoView||testing()){transit.hide();return}
 if(!['impact','semafor'].includes(selectedDrive))populateMicle()
 if(!['impact','semafor'].includes(selectedDrive))transit.spawn(dt,x,z,restartPhysics,selectedDrive,quality==='eco')
 transit.street(x,z,quality==='eco')
 if((spawnTimer-=dt)<=0){spawnTimer=2;spawn()}
 // Use the last rendered camera, including orbit and rear views.
 wreckView.setFromProjectionMatrix(wreckMatrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
 for(let rem=dt;rem>0;rem-=.04)trafficStep(min(.04,rem))
 for(let h of heads){
 if(hypot(h.X-x,h.Z-z)>172)continue
 place(h.X,h.Y,h.Z,h.u,h.w)
 let arm=h.R-Math.sign(h.R)*1.6
 detail(0x535756,0,3.28,0,.135,6.56,.135)
 detail(0x535756,0,6.48,-arm/2,.14,.14,abs(arm)+.24)
 detail(0x1b2024,0,5.81,-arm,.39,1.84,.76)
 detail(0xedece4,.21,5.81,-arm,.045,1.87,.79)
 detail(0x1b2024,0,3.64,0,.35,1.64,.63)
 let state=aspect(h)
 for(let i=0;i<3;i++){
 let k=i===state?[0xff2222,0xffbb14,0x1cff82][i]:0x383538
 detail(k,-.19,4.14-.5*i,0,.11,.203,.203,bulbs)
 detail(k,-.22,6.36-.55*i,-arm,.15,.235,.235,bulbs)
 }
 }
 for(let c of fleet){
 let {x:X,z:Z,color:k}=c
 if(!c.bus){
  steering(c,c.edge[2].l-c.f<6&&follow(c.edge),dt)
  if(c.struck&&c.lastWheelX!=null)roll(c,(X-c.lastWheelX)*c.u+(Z-c.lastWheelZ)*c.w)
  c.lastWheelX=X;c.lastWheelZ=Z
 }
 trafficPose(c)
 let distance=hypot(X-x,Z-z)
 if(c.micle===2&&distance<155){
  parkedPrius.visible=true
  parkedPrius.position.copy(pose.position)
  parkedPrius.rotation.set(pose.rotation.z,pose.rotation.y-PI/2,0,'YXZ')
  continue
 }
 if(c.bus){transit.render(c,distance,hour);continue}
 if(distance<(quality==="eco"?45:quality==="high"?125:82)){drawAuto(c,k,distance);continue}
 detail(k,0,.59,0,4.22,.72,1.78)
 detail(0x243849,c.wagon?-.34:-.19,1.15,0,c.wagon?2.99:2.45,.53,1.57)
 detail(k,c.wagon?-.44:-.26,1.45,0,c.wagon?2.74:2.04,.105,1.55)
 detail(0x18202a,2.115,.49,0,.04,.22,.93)
 detail(0xedece2,-2.116,.52,0,.04,.16,.51)
 for(let r of [-1,1]){
 detail(0x1b2025,-.24,1.17,r*.79,.105,.52,.035)
 detail(c.braking?0xff2616:0x9b160f,-2.12,.78,r*.623,.06,.215,.45)
 detail(0xffefd1,2.12,.77,r*.62,.06,.18,.46)
 for(let f of [-1.34,1.34]){
 detail(0x161a20,f,.33,r*.818,.35,.35,.164,bulbs)
 detail(0x92979c,f,.33,r*.928,.185,.185,.057,bulbs)
 }
 }
 }
 for(let b of [panels,bulbs,...rolling]){b.instanceMatrix.needsUpdate=true;if(b.instanceColor)b.instanceColor.needsUpdate=true}
}

let beamHeld=false
let keys={},audio,gain,engine,roadSound,soundOn=false
let car
try{
 const engine=await physicsReady
 if(engine)car=await engine.city({H,walls:(x,z)=>collision?.post?[...labRails,collision.post]:obstacles(x,z),inRoad,bottom,inside:insideMap,layer:selectDeck,surface,lift,water:immersion,
  rough:roughAt,material:(x,z)=>x>origin-1000?padSurface(x,z):undefined,
  decks:(x,z)=>x>origin-1000?kerbsNear(x,z):(roadCells.get(floor(x/30)*4096+floor(z/30))||[]).filter(s=>s.profile)})
}catch(e){console.warn('Jolt',e)}
if(!car)try{
 car=(await import('./vehicle.mjs')).vehicle(surface,drivingWalls,insideMap,selectDeck,bottom,obstacles,immersion)
}catch(e){console.warn('Rapier',e)}
car?.setDrive?.(driveMode)
if(car?.jolt)car.tune(configById(store.get('chassis')).setup)
setAssist(store.get('assist'))
menuUI.engine(car)
$('compareJolt').onclick=e=>{
 e.preventDefault()
 const url=new URL(location.href)
 if(car?.jolt)url.searchParams.set('physics','rapier')
 else url.searchParams.delete('physics')
 location.assign(url)
}
let restartPhysics=true,boundaryNotice=false

setHandling()
deepLink()
const icon=d=>'<svg viewBox="0 0 24 24"><path d="'+d+'"/></svg>'
const soundIcon=()=>menuUI.sound(soundOn)
soundIcon()
let muted=store.get('mute'),unlockTimer
function audioStatus(){
 soundOn=!!audio&&audio.state==='running'&&!muted
 soundIcon()
}
function startAudio(manual=false){
 if(muted||paused||document.hidden)return
 try{
 if(!audio||audio.state==='closed'){
 // Ask supporting mobile browsers to route through media playback.
 try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
 audio=new (window.AudioContext||window.webkitAudioContext)()
 audio.onstatechange=audioStatus
 }
 if(audio.state!=='running')audio.resume().catch(audioStatus)
 if(!engine){
 gain=audio.createGain();gain.gain.value=0;gain.connect(audio.destination)
 engine=hybrid(audio,gain)
 roadSound=roadAudio(audio,gain)
 }
 gain.gain.setTargetAtTime(.95,audio.currentTime,.015)
 audioStatus()
 if(manual){
 let note=audio.createOscillator(),level=audio.createGain(),now=audio.currentTime
 note.frequency.setValueAtTime(520,now);note.frequency.setValueAtTime(780,now+.095)
 level.gain.setValueAtTime(.001,now);level.gain.linearRampToValueAtTime(.105,now+.015)
 level.gain.exponentialRampToValueAtTime(.001,now+.34)
 note.connect(level).connect(gain);note.start(now);note.stop(now+.35)
 }
 clearTimeout(unlockTimer)
 if(!soundOn)unlockTimer=setTimeout(()=>{
 if(!muted&&!paused&&!document.hidden&&audio.state!=='running')toast('Apasă difuzorul pentru sunet')
 },1400)
 }catch(err){console.warn('Audio',err);toast('Sunet indisponibil · Încearcă Safari')}
}
$('sound').onclick=()=>{
 muted=soundOn
 store.set('mute',muted)
 if(muted){
 releaseHorn()
 gain.gain.setTargetAtTime(0,audio.currentTime,.012)
 audioStatus()
 }else startAudio(true)
}
const hornButton=document.createElement('button')
hornButton.id='horn'
hornButton.ariaLabel='Claxon'
hornButton.innerHTML=icon('M3 10h5l8-5v14l-8-5H3z M6 14l1 5h3l-1-4 M19 9q2 3 0 6 M21 6q4 6 0 12')
$('touch').prepend(hornButton)
const hornInputs=new Set()
let hornVoice=null
function honk(id){
 if(paused||parkView||document.hidden)return
 if(!hornInputs.size)reactToHorn()
 if(muted)return
 driveAudio()
 if(!audio||!gain)return
 hornInputs.add(id)
 if(hornVoice)return
 const amp=audio.createGain(),now=audio.currentTime
 amp.gain.setValueAtTime(0,now)
 amp.gain.linearRampToValueAtTime(.18,now+.017)
 amp.connect(gain)
 const wave=audio.createPeriodicWave(new Float32Array(7),new Float32Array([0,1,.62,.34,.19,.1,.05]))
 const tones=[405,507].map(f=>{
  const osc=audio.createOscillator()
  osc.setPeriodicWave(wave)
  osc.frequency.setValueAtTime(f*.972,now)
  osc.frequency.linearRampToValueAtTime(f,now+.028)
  osc.connect(amp);osc.start()
  return osc
 })
 hornVoice={amp,tones,now}
 hornButton.classList.add('down')
}
function releaseHorn(id){
 if(id===undefined)hornInputs.clear()
 else hornInputs.delete(id)
 if(hornInputs.size||!hornVoice)return
 const {amp,tones,now}=hornVoice
 hornVoice=null;hornButton.classList.remove('down')
 const end=max(audio.currentTime,now+.085)
 amp.gain.setTargetAtTime(0,end,.018)
 tones[0].onended=()=>amp.disconnect()
 for(const osc of tones)osc.stop(end+.11)
}
hornButton.onpointerdown=e=>{hornButton.setPointerCapture(e.pointerId);honk(e.pointerId)}
hornButton.onlostpointercapture=hornButton.onpointercancel=hornButton.onpointerup=e=>releaseHorn(e.pointerId)
window.addEventListener('keydown',e=>{
 if(e.code==='KeyH'&&!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey)honk('key')
})
window.addEventListener('keyup',e=>{if(e.code==='KeyH')releaseHorn('key')})
window.addEventListener('blur',()=>releaseHorn())
function driveAudio(){
 if(!muted&&(!soundOn||audio?.state!=='running'))startAudio()
}
for(let event of ['pointerdown','touchend','click']){
 $('touch').addEventListener(event,driveAudio,{passive:true})
}
window.addEventListener('keydown',e=>{if(!e.repeat&&['ShiftLeft','ShiftRight','KeyW','KeyS','ArrowUp','ArrowDown'].includes(e.code))driveAudio()})
function restoreAudio(){if(audio&&!muted&&!paused)startAudio()}
function suspendAudio(){releaseHorn();if(audio&&audio.state!=='closed')audio.suspend().catch(audioStatus)}
document.addEventListener('visibilitychange',()=>document.hidden?suspendAudio():restoreAudio())
window.addEventListener('pageshow',restoreAudio)
window.addEventListener('pagehide',suspendAudio)
import {consoleTools} from './xray.mjs'
import {bugText} from './bug.mjs'
const diagnostics=consoleTools(T,scene,car,()=>paused,flag=>{
 paused=flag;neutral();keys={};releaseHorn()
 if(flag)suspendAudio();else restoreAudio()
 document.querySelectorAll('.down').forEach(el=>el.classList.remove('down'))
},(xray,hit)=>{
 const q=car?.state,lab=testing()
 const text=bugText({x,z,a,y:parked?H(x,z)+level:q?.y??H(x,z),speed:parked?0:q?.velocity??v,
  street:collision?'Poligon · '+collision.describe():lab?'Poligon':currentDeck?.n||near(x,z).s.n||hud.street,
  mode:parked?(aboard?'În troleibuz':'Pe jos'):'La volan',lab,car,profile:handling.selectedOptions[0].text,
  version:document.documentElement.dataset.build||'local',xray,hit})+
  '\n'+(matchMedia('(pointer:coarse)').matches?'Tactil':'Desktop')+' · '+innerWidth+'×'+innerHeight+' · '+(fps||'—')+' FPS'
 // The default WebGL drawing buffer is cleared after compositing. Render the
 // frozen scene once, without advancing physics or copying any dialog UI.
 try{
  const src=renderer.domElement,canvas=document.createElement('canvas')
  canvas.width=src.width;canvas.height=src.height
  if(renderer.isWebGLRenderer)renderer.render(scene,cam)
  canvas.getContext('2d').drawImage(src,0,0)
  return {text,canvas}
 }catch{return {text}}
})
$('codes').onclick=()=>{pause(false);diagnostics.open()}
const openMenu=setupMenu()
if(!car?.jolt){
 handling.nextElementSibling.hidden=true
 lab.hideMode()
}
function syncLights(){
 $('headSwitch').value=lights.state.mode
 $('headSwitch').dispatchEvent(new Event('change'))
}
// Chosen camera: C or the button on the dash.
let viewName=store.get('view')
function switchView(){
 if(paused||parked||parkView)return
 viewName=nextView(viewName);store.set('view',viewName)
 orbit.yaw=orbit.pitch=0;camY=null
 toast('Cameră · '+VIEWS[viewName].label)
}
const help=controlsHelp($('keys'),flag=>{
 neutral();keys={};paused=flag
 if(flag){resetView();suspendAudio()}else restoreAudio()
})
function pause(flag){
 if(flag)resetView()
 menuUI.reset(car?.state.damage)
 neutral();paused=flag;keys={};document.querySelectorAll('.down').forEach(o=>o.classList.remove('down'));if(flag){openMenu();syncLights();$('menu').showModal();suspendAudio()}else{$('menu').close();restoreAudio()}}
// A repair is local to the taxi. Only an explicit scene change repopulates the city.
function reset(){
 if(testing()){newRun(labLane);return}
 if(parked){backToTaxi();return}
 const p=longTrip?closestTrip():navNear(x,z,level)
 let angle=atan2(p.s.v,p.s.u)
 if(!longTrip&&(p.s.dir===-1||!p.s.dir&&cos(angle-ca)<0))angle+=PI
 const u=cos(angle),w=sin(angle)
 let spot
 for(const d of [0,-3,3,-6,6,-10,10,-15,15,-21,21,-28,28]){
  for(const off of [min(1.7,max(0,(p.s.w||6)/2-1.45)),0]){
   const X=p.x+d*u-w*off,Z=p.z+d*w+u*off
   if(!insideMap(X,Z,angle)||!inRoad(X,Z))continue
   if(fleet.some(c=>abs(c.level-level)<2.4&&(c.bus?overlapBus(c,X,Z,3):hypot(X-c.x,Z-c.z)<5)))continue
   if([...walkers,rider].some(c=>c&&hypot(X-c.x,Z-c.z)<3))continue
   if(drivingWalls(X,Z).some(s=>[-1.35,0,1.35].some(t=>close(s,X+t*u,Z+t*w).d<1.12+(s.r||0))))continue
   spot={X,Z};break
  }
  if(spot)break
 }
 if(!spot){toast('Nu este loc liber pentru taxi');return}
 keys={};resetView();parkView=null;document.body.classList.remove('scenic')
 demoSpeed=0;demoView=false;restartPhysics=false
 x=spot.X;z=spot.Z;a=ca=angle;v=0;lastGPS=-1e5
 repair()
 if(car)car.reset(x,z,a)
 else selectDeck(x,z,a,true)
}
$('pause').onclick=()=>pause(true);$('resume').onclick=()=>pause(false);$('menu').oncancel=()=>pause(false);$('reset').onclick=()=>{reset();pause(false)}
$('free').onclick=()=>{if(personal){endPersonal('Navigare oprită');pause(false);return}free=!free;marker.visible=!free;document.querySelector('section').style.display=free?'none':'';$('free').textContent=free?'Continuă cursa':'Condu liber';pause(false)}
// Keys that act once per press. True = handled.
function tapKey(e){
 if(e.repeat||e.metaKey||e.ctrlKey||e.altKey)return false
 if(e.key==='?'||e.code==='Slash'){if(help.shown)help.close();else if(!paused)help.open();return true}
 const act={KeyC:switchView,KeyT:toggleHatch,KeyV:togglePower,KeyO:toggleDoor,KeyN:switchDrive,KeyK:toggleCruise,KeyF:travelAction,Comma:()=>turnSignal(-1),Period:()=>turnSignal(1)}[e.code]
 if(!act||paused)return false
 act();return true
}
onkeydown=e=>{if(tapKey(e))return;if(help.shown)return;if(e.code==='KeyL'&&!e.repeat&&!e.metaKey&&!e.ctrlKey){switchLights();return}if(e.code==='KeyX'&&!e.repeat&&!e.metaKey&&!e.ctrlKey&&!paused&&!parked){toggleHazard();return}if(e.code==='Escape'&&!paused){e.preventDefault();pause(true)}if(paused)return;if(e.code==='KeyE'&&!e.repeat)flashTime=.2;if(parked&&e.code==='KeyR'){backToTaxi();return}if(parkView&&['ArrowLeft','ArrowRight'].includes(e.code)){changePlace(e.code==='ArrowLeft'?-1:1);return}if(e.code==='KeyR'&&!e.repeat)reset();if(e.code==='KeyB'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&car?.setGear&&!parked){const b=car.state.drivetrain.mode!=='B';car.setGear(b?'B':'D');toast(b?'Treapta B · frână de motor':'Treapta D')}keys[e.code]=1}
onkeyup=e=>keys[e.code]=0;onblur=()=>{keys={};document.querySelectorAll(".down").forEach(o=>o.classList.remove("down"))}
for(let [k,d,name] of [['ArrowLeft','M15 5l-7 7 7 7','Stânga'],['ArrowRight','M9 5l7 7-7 7','Dreapta'],['Space','M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14M9 17V7h4a3 3 0 1 1 0 6H9','Frână de mână'],['ArrowDown','M5 8l7 7 7-7','Frână'],['ArrowUp','M5 15l7-7 7 7','Accelerație']]){
 let b=document.createElement('button');b.innerHTML=icon(d);b.ariaLabel=name;if(k==='Space')b.id='handbrake';if(k==='ArrowDown')b.style.marginLeft='auto'
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys[k]=1;b.classList.add('down')};b.onlostpointercapture=b.onpointercancel=b.onpointerup=()=>{keys[k]=0;b.classList.remove('down')};$('touch').append(b)
}
const beamButton=document.createElement('button')
beamButton.id='beamButton';beamButton.ariaLabel='Faruri: atinge pentru mod, ține apăsat pentru flash'
beamButton.innerHTML=icon('M11 5q9 0 9 7t-9 7q-3-7 0-14ZM8 6L2 7.500M7 10l-6 1M7 14H1M8 18l-6-1.500')
let beamTimer=0
beamButton.onpointerdown=e=>{beamButton.setPointerCapture(e.pointerId);beamButton.classList.add('down');beamTimer=setTimeout(()=>{beamHeld=true;beamTimer=0},260)}
beamButton.onpointerup=()=>{if(beamTimer&&!paused)switchLights()}
beamButton.onlostpointercapture=()=>{clearTimeout(beamTimer);beamTimer=0;beamHeld=false;beamButton.classList.remove('down')}
$('touch').prepend(beamButton)
function turnSignal(side){if(!paused&&!parked)blinkers.turn(side)}
function toggleHazard(){toast(blinkers.toggle()?'Avarii pornite':'Avarii oprite')}
const slipLamp=createSlipLamp()
const dash=createDash($('dash'),{hazard:()=>{if(!paused&&!parked)toggleHazard()},power:togglePower,view:switchView,drive:switchDrive,turn:turnSignal})
const dashState={rpm:0,power:0,on:true,ev:false,gear:'D',engine:'',low:false,high:false,auto:false,abs:false,slip:false,park:false,left:false,right:false,hazard:false,side:0,soc:undefined,fuel:1,flow:0,drive:'',cruise:0}
let restTime=0
function dashFrame(dt){
 const q=car?.state,s=blinkers.state,k=controls()
 restTime=abs(v)<.15&&!(k.KeyW||k.ArrowUp||k.KeyS||k.ArrowDown||k.ShiftLeft||k.ShiftRight)?restTime+dt:0
 dashState.on=ready;dashState.rpm=q?.drivetrain?.rpm||0;dashState.ev=!!q?.drivetrain?.ev
 dashState.power=powerShare(q?.drivetrain)
 dashState.gear=dashGear({reversing:q?q.reversing:v<-.1,overturned:q?.overturned,mode:q?.drivetrain?.mode,rest:restTime,handbrake:!!k.Space})
 // An opened radiator or a leaking circuit lights the lamp at once, long before the tank is empty.
 const open=leaks.leaking('coolant')||leaks.leaking('oil')
 const worn=radiator>.7&&open?'red':engineLight(q?.damage,radiator>.35||open)
 dashState.engine=worn==='red'?worn:leaks.state.engine||worn
 const hsd=q?.drivetrain
 dashState.soc=hsd?.soc;dashState.fuel=hsd?.fuel??1;dashState.flow=hsd?.flow||0;dashState.drive=driveMode;dashState.cruise=cruise.state.on?cruise.state.target:0
 dashState.high=ready&&lights.state.high;dashState.low=ready&&lights.state.low
 dashState.auto=lights.state.mode==='auto';dashState.abs=!!q?.absActive||car?.aids?.abs===false
 dashState.slip=slipLamp.step(dt,!!(q?.trcActive||q?.espActive),!!car?.aids&&!(car.aids.trc&&car.aids.vsc));dashState.park=!!k.Space&&!!q
 dashState.left=s.left;dashState.right=s.right;dashState.hazard=s.hazard;dashState.side=s.side
 dash.update(dt,dashState)
}
const stick=$('stick'),hands=$('hands')
let held=null
function neutral(){
 held=null;delete keys.thumbX;delete keys.thumbY
 stick.style.setProperty('--dx','0px');stick.style.setProperty('--dy','0px')
 stick.classList.remove('held')
}
function handMode(){
 neutral()
 document.body.dataset.hand=parked&&hands.value==='both'?'right':hands.value
 store.set('hands',hands.value)
}
hands.value=store.get('hands')
hands.onchange=handMode;handMode()
function moveStick(e){
 if(e.pointerId!==held)return
 const b=stick.getBoundingClientRect(),r=b.width*.34
 const X=(e.clientX-b.left-b.width/2)/r,Y=(e.clientY-b.top-b.height/2)/r
 const size=max(1,hypot(X,Y))
 const axis=t=>Math.sign(t)*clamp((abs(t)-.17)/.83,0,1)
 keys.thumbX=axis(X)*(.74+.26*abs(axis(X)));keys.thumbY=axis(-Y)
 stick.style.setProperty('--dx',X*r/size+'px');stick.style.setProperty('--dy',Y*r/size+'px')
}
stick.onpointerdown=e=>{
 if(held!==null||paused||parkView)return
 held=e.pointerId;stick.setPointerCapture(held);stick.classList.add('held')
 moveStick(e);driveAudio()
}
stick.onpointermove=moveStick
stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{if(held===e.pointerId)neutral()}
window.addEventListener('blur',neutral)
window.addEventListener('resize',neutral)
document.addEventListener('visibilitychange',()=>{if(document.hidden)neutral()})
// Merge thumb input once for both engines and engine audio, without overwriting keyboard state.
function controls(){
 if(held===null)return keys
 return {...keys,ArrowUp:keys.thumbY>0,ArrowDown:keys.thumbY<0,ArrowLeft:keys.thumbX<0,ArrowRight:keys.thumbX>0}
}
oncontextmenu=e=>e.preventDefault()

function contacts(){return fleet.filter(t=>needsBody(t,hypot(t.x-x,t.z-z),level))}
// Persistent tyre strips. Keep a fixed number of segments, independent of trip length.
function tyreTracks(){
 const capacity=1600,geometry=new T.BufferGeometry(),indices=[]
 const positions=new T.BufferAttribute(new Float32Array(capacity*12),3)
 const colors=new T.BufferAttribute(new Float32Array(capacity*12),3)
 for(let i=0;i<capacity*4;i+=4)indices.push(i,i+1,i+2,i+1,i+3,i+2)
 geometry.setIndex(indices);geometry.setAttribute('position',positions);geometry.setAttribute('color',colors)
 const map=texture(64,8,c=>{
 const grad=c.createLinearGradient(0,0,64,0)
 for(const [t,o] of [[0,0],[.09,.86],[.26,.9],[.29,.34],[.32,.93],[.48,.9],[.5,.38],[.53,.91],[.71,.9],[.74,.35],[.77,.91],[.9,.8],[1,0]])grad.addColorStop(t,'rgba(12,13,16,'+o+')')
 c.fillStyle=grad;c.fillRect(0,0,64,8)
 })
 const uv=[]
 for(let i=0;i<capacity;i++)uv.push(0,0,1,0,0,1,1,1)
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 const marks=new T.Mesh(geometry,new T.MeshBasicMaterial({map,transparent:true,opacity:.77,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,side:T.DoubleSide,vertexColors:true}))
 marks.frustumCulled=false;scene.add(marks);geometry.setDrawRange(0,0)
 const prev=[]
 let cursor=0,count=0
 return function update(){
 const q=car?.state
 if(!q||q.attitude||q.airborne||parkView||immersion(x,z)>.1){prev.length=0;return}
 const u=cos(a),w=sin(a)
 let dirty=false
 for(const [i,c] of q.corners.entries()){
 const X=x+c.f*u-c.r*w,Z=z+c.f*w+c.r*u
 const pt={X,Z,u,w,Y:surface(X,Z)+.171},old=prev[i]
 if(!c.skid||abs(q.velocity)<1.9){prev[i]=null;continue}
 if(!old||hypot(X-old.X,Z-old.Z)>6||abs(pt.Y-old.Y)>1.2){prev[i]=pt;continue}
 if(hypot(X-old.X,Z-old.Z)<.09)continue
 let k=cursor*4
 for(const t of [old,pt])for(const side of [-.104,.104]){
 positions.setXYZ(k,t.X-side*t.w,t.Y,t.Z+side*t.u)
 colors.setXYZ(k++,1,1,1)
 }
 prev[i]=pt;cursor=(cursor+1)%capacity;count=min(capacity,count+1);dirty=true
 }
 if(dirty){positions.needsUpdate=true;geometry.setDrawRange(0,count*6)}
 }
}
const updateTracks=tyreTracks()
// Ground under the taxi for dust and sound. Physics treats pavements as grass, but they are paved.
const ground={kind:'asphalt',x:Infinity,z:Infinity}
function groundKind(){
 if(hypot(x-ground.x,z-ground.z)<1.5)return ground.kind
 ground.x=x;ground.z=z
 if(inRoad(x,z)||currentDeck?.profile)return ground.kind='asphalt'
 const near=navNear(x,z)
 return ground.kind=near.d<near.s.w/2+2.3||centralArea(x,z)?'paving':'grass'
}
const looseSoil=(X,Z)=>groundKind()==='grass'&&!inRoad(X,Z)
const fxGround={ground:surface,soil:looseSoil,steam:0,gas:0,vapour:0,mist:{}}
function driveFx(dt){
 if(!fx)return
 if(car&&!parkView&&!collision?.frozen&&immersion(x,z)<=.1){
  // Only a heavy frontal hit, or several medium ones, opens the radiator.
  const leak=leaks.step(dt)
  car.setSteerLoss?.(leak.steerLoss)
  fxGround.steam=max(clamp((radiator-.7)/.6,0,1),leak.steam)
  fxGround.gas=min(1,leak.gas*1.4);fxGround.vapour=leaks.leaking('coolant')?.35+.65*(1-leak.level.coolant):0
  stains.drip(dt,car.state,leaks,surface)
  for(const n of FLUID_NAMES)fxGround.mist[n]=leaks.leaking(n)?clamp(leaks.state.rate[n]/.025,.25,1):0
  // A bonnet swinging on its hinge lifts the airflow with it; once gone it no longer counts.
  fxGround.hood=.9*sin(min(1.3,abs(car.links?.get('hood')?.angle||0)))
  fx.drive(dt,car.state,fxGround)
 }
 fx.update(collision?.frozen?0:dt,cam,[1,.72,.34][hour])
}
function drive(dt){
 if(!car)return simpleDrive(dt)
 if(labTools&&!testing())labTools.leave() // before the car goes back to the city
 if(restartPhysics){
 refreshEast(x,z)
 repair()
 if(gaps.length){gaps.length=0;rebuildRails=true;refreshEast(x,z)}
 if(collision)car.traffic([])
 car.reset(x,z,a,collision?.launch??0);restartPhysics=false
 }
 if(demoSpeed){
 if(!(keys.thumbY>0||keys.ArrowUp||keys.KeyW||keys.ShiftLeft||keys.ShiftRight)){notices.message('Test la 65 km/h · Apasă accelerația');return}
 car.reset(x,z,a,demoSpeed);demoSpeed=0;notices.hideMessage()
 }
 if(parkView)return
 if(collision?.frozen)return
 car.traffic(collision?collision.targets:car.state.attitude||demoView?[]:contacts())
 const input=coast(controls())
 cruiseFrame(dt,input);fuelFrame()
 labTools?.press(input)
 let q=car.advance(dt,input)
 if(q.attitude){level=max(0,q.y-H(q.x,q.z)-.16);currentDeck=null}
 if(car.hits.length){
  for(const hit of car.hits)crush(hit)
  car.hits.length=0
 }
 syncPanels()
 if(!car.jolt&&q.overturned&&q.attitude&&1-2*(q.attitude.x**2+q.attitude.z**2)<-.5)windows.shatter()
 if(q.overturned&&!q.warned){toast('Taxi răsturnat · Repară din pauză');q.warned=true}
 if(q.blocked&&!boundaryNotice)toast('Limita hărții · Întoarce')
 boundaryNotice=q.blocked
 meters+=hypot(q.x-x,q.z-z)
 const seen=q.view||q
 x=seen.x;z=seen.z;a=seen.a;v=seen.velocity
}
function simpleDrive(dt,keys=coast(controls())){
 selectDeck(x,z,a,restartPhysics);restartPhysics=false
 let boost=keys.ShiftLeft||keys.ShiftRight,brake=keys.KeyS||keys.ArrowDown,gas=!brake&&(boost||keys.KeyW||keys.ArrowUp),turn=Number(!!(keys.KeyD||keys.ArrowRight))-Number(!!(keys.KeyA||keys.ArrowLeft))
 let grade=(surface(x+cos(a)*2,z+sin(a)*2)-surface(x-cos(a)*2,z-sin(a)*2))/4
 v+=dt*((gas?(v<0?12:boost?8:6.4):brake?(v>0?-13:-4):0)-grade*9.81-(.0036+.033*min(1,immersion(x,z)))*v*abs(v))
 v=Math.sign(v)*max(0,abs(v)-dt*(keys.Space?21:(gas||brake)?.32:1.55));v=clamp(v,-8,41)
 let na=a+turn*dt*v*.214/(1+.027*v*v),X=x+cos(na)*v*dt,Z=z+sin(na)*v*dt
 if(!insideMap(X,Z,na)){toast('Limita hărții · Întoarce');v=-v*.25;return}
 for(let c of fleet){
 if(abs(c.level-level)>2.4)continue
 let span=c.bus?4.8:1.25,other=segment([c.x-c.u*span,c.z-c.w*span],[c.x+c.u*span,c.z+c.w*span])
 for(let f of [-1.25,0,1.25]){
 let d=close(other,X+f*cos(na),Z+f*sin(na)).d
 if(d<(c.bus?2.2:1.85)&&d<close(other,x+f*cos(a),z+f*sin(a)).d){
 const dx=X-c.x,dz=Z-c.z
 c.dents=[{f:clamp(dx*c.u+dz*c.w,-2.08,2.08),r:clamp(dz*c.u-dx*c.w,-.85,.85),depth:min(1,abs(v)/16)}]
 c.struck=true;c.braking=true;c.motion={x:.52*v*cos(na),z:.52*v*sin(na)}
 crush({kind:'body',energy:min(1,abs(v)/18),r:0,f:Math.sign(v)})
 v*=-.2;return}
 }
 }
 for(let f of [-1.25,0,1.25])for(let s of drivingWalls(X,Z)){
 let d=close(s,X+f*cos(na),Z+f*sin(na)).d
 if(d<1.04+(s.r||0)&&d<close(s,x+f*cos(a),z+f*sin(a)).d){v*=-.18;return}}
 x=X;z=Z;a=na;meters+=abs(v)*dt;for(let wheel of wheels)wheel.rotation.x-=v*dt/.305;if(hubBrakes)wheels.forEach((w,i)=>followWheel(hubBrakes[i],w))
}
for(let i=0;i<3;i++)$('hour'+i).onclick=()=>{lights.set('auto');syncLights();setHour(i)}
const nightUpdate=nightBatch()
$('headSwitch').onchange=e=>{if(e.target.value!==lights.state.mode)lights.set(e.target.value)}
let initial=store.get('hour')
setHour(location.hash==='#noapte'?2:[0,1,2].includes(initial)?initial:0)
const camFeel=createCameraFeel(),roadCam=createRoadCamera(),swing=damper(FOLLOW.chase),gaze=damper(FOLLOW.look),headTurn=new T.Euler(0,0,0,'YXZ'),headPose=new T.Quaternion(),calmView=matchMedia('(prefers-reduced-motion: reduce)')
let drawnVignette=0,lastSpeed=0,lastHeading=0,camPitch=0,camY=null,last=performance.now(),lastDraw=-500
notices.hideMessage()
// Indicația compactă (#maneuver) este în hud.mjs.
function compactHUD(distance){hud.cue({free,parkView,longTrip,mode,distance})}

// The taxi stays parked in world space while the camera follows the traveller.

function resetInput(){
 neutral();keys={};resetView();releaseHorn()
 document.querySelectorAll('.down').forEach(el=>el.classList.remove('down'))
}
function bodyMode(){
 document.body.dataset.travel=aboard?(aboard.interior?'ride':'outside'):parked?'walk':'drive'
 document.body.dataset.hand=parked&&hands.value==='both'?'right':hands.value
 resetInput()
}
function backToTaxi(){
 if(!parked)return
 if(aboard)aboard.ridden=aboard.interior=false
 ;({x,z,a,level,currentDeck}=parked)
 ca=a;v=0;parked=aboard=transfer=null;requested=false
 bodyMode();refreshEast(x,z);lastGPS=-1e5;lastDraw=-500
 cab.visible=true
}
function clearFoot(X,Z){
 if(!insideMap(X,Z,a)||wetAt(X,Z)&&level<.5)return false
 if(obstacles(X,Z).some(s=>abs((s.rail||0)-level)<2&&close(s,X,Z).d<(s.r||0)+.3))return false
 for(const t of parked?[...fleet,parked]:fleet){
  if(abs(t.level-level)>2)continue
  const dx=X-t.x,dz=Z-t.z
  if(abs(dx*t.u+dz*t.w)<(t.bus?6.28:2.41)&&abs(dx*t.w-dz*t.u)<(t.bus?1.69:1.26))return false
 }
 return !parked||level!==parked.level||!throughDoor(X,Z)
}
// The open door is solid for someone walking towards it.
function throughDoor(X,Z){
 const open=driverDoor.state.angle
 if(open<.25)return false
 const gap=(px,pz)=>{
  const dx=px-parked.x,dz=pz-parked.z,f=dx*parked.u+dz*parked.w+DOOR.hinge[2],r=dz*parked.u-dx*parked.w-DOOR.hinge[0]
  const cf=-cos(open),cr=-sin(open),t=clamp(f*cf+r*cr,0,1.1)
  return hypot(f-cf*t,r-cr*t)
 }
 const d=gap(X,Z)
 return d<.26&&d<gap(x,z)
}
function stepOutAt(t,doors,sides){
 for(const side of sides)for(const f of doors)for(const gap of [0,.45,.95,1.42]){
  const r=((t.bus?2.45:1.68)+gap)*side
  const X=t.x+f*t.u-r*t.w,Z=t.z+f*t.w+r*t.u
  if(!clearFoot(X,Z))continue
  x=X;z=Z;a=ca=atan2(t.w,t.u);walkStep=0;return true
 }
 return false
}
function doorNear(){
 return fleet.find(c=>{
  if(!c.bus||c.struck||c.doors<.66||c.speed>.1||abs(c.level-level)>1.5)return false
  const dx=x-c.x,dz=z-c.z,f=dx*c.u+dz*c.w,r=dz*c.u-dx*c.w
  return r>1.3&&r<4.8&&busDoors.some(k=>abs(f-k)<2.05)
 })
}
const cabinTarget=new T.Vector3(),cabin={f:0,r:.19}
const nearestDoors=f=>[...busDoors].sort((a,b)=>abs(a-f)-abs(b-f))
function inAisle(f,r){
 if(f < -4.98||f>5.04||abs(r)>.996)return false
 if(f>3.9&&r<.2)return false
 if(r<-.102&&abs(f)<4.12)return false
 if(r>.5&&seatRows.some(row=>abs(f-row)<.49))return false
 if(r>.615&&busDoors.some(door=>abs(abs(f-door)-.69)<.24))return false
 return true
}
function walkInside(dt){
 const k=controls(),forward=k.thumbY??(+!!(k.KeyW||k.ArrowUp)-+!!(k.KeyS||k.ArrowDown)),side=k.thumbX??(+!!(k.KeyD||k.ArrowRight)-+!!(k.KeyA||k.ArrowLeft))
 const d=dt*1.65/max(1,hypot(forward,side)),cs=cos(orbit.yaw),sn=sin(orbit.yaw)
 const df=d*(forward*cs+side*sn),dr=d*(side*cs-forward*sn)
 const n=Math.ceil(hypot(df,dr)/.06)
 for(let i=0;i<n;i++){
  if(inAisle(cabin.f+df/n,cabin.r))cabin.f+=df/n
  if(inAisle(cabin.f,cabin.r+dr/n))cabin.r+=dr/n
 }
}
function getOff(){
 const c=aboard
 if(!stepOutAt(c,nearestDoors(cabin.f),[1])){toast('Ieșire blocată');return}
 c.interior=c.ridden=false;aboard=null;requested=false;bodyMode()
}
// On foot: on the driver's side and close enough to walk to the seat.
const doorSide=()=>nearDoor(x,z,parked)||hypot(parked.x-x,parked.z-z)<3.8&&(z-parked.z)*parked.u-(x-parked.x)*parked.w<-1.2
const doorFree=()=>clearFoot(parked.x-.15*parked.u+1.68*parked.w,parked.z-.15*parked.w-1.68*parked.u)
function travelAction(){
 if(testing())return
 if(paused||parkView||demoView||transfer)return
 if(aboard){
  if(aboard.doors>.66||aboard.struck)getOff()
  else requested=!requested
 }else if(!parked){
  if((car?.state.speed??abs(v))>=DOOR.speed||car?.state.airborne||car?.state.overturned||immersion(x,z)>.1){toast('Oprește taxiul pe uscat');return}
  parked={x,z,a,u:cos(a),w:sin(a),level,currentDeck}
  const left=stepOutAt(parked,[-.15,-.45,.05],[-1])
  if(!left&&!stepOutAt(parked,[.6,-.6,0],[1])){parked=null;toast('Lasă loc lângă portieră');return}
  v=0;bodyMode()
  if(left)startTransfer(1);else walkFacing=a+PI/2
 }else{
  const c=doorNear()
  if(c){
   cabin.f=nearestDoors((x-c.x)*c.u+(z-c.z)*c.w)[0];cabin.r=.285
   aboard=c;c.ridden=c.interior=true;requested=false;bodyMode()
   orbit.yaw=cabin.f>2?PI:0
  }else if(doorSide())startTransfer(-1)
  else if(hypot(parked.x-x,parked.z-z)<3.8){
   // Without room at the driver's door he gets in from the side he is on.
   if(doorFree())toast('Mergi la portiera șoferului');else backToTaxi()
  }
  else toast('Apropie-te de o ușă deschisă')
 }
}
function doorHUD(){
 const button=$('doorAction'),show=doorReady()&&!driverDoor.state.jammed&&!doorGone(),text=smallScreen?'Portieră':driverDoor.state.wanted?'Închide portiera':'Deschide portiera'
 if(button.hidden===show)button.hidden=!show
 if($('doorText').textContent!==text)$('doorText').textContent=text
}
function travelHUD(){
 doorHUD()
 const boot=$('hatchAction'),offer=hatchReady()&&!hatch.state.jammed,word=smallScreen?'Portbagaj':hatch.state.wanted?'Închide portbagajul':'Deschide portbagajul'
 if(boot.hidden===offer)boot.hidden=!offer
 if($('hatchText').textContent!==word)$('hatchText').textContent=word
 const button=$('travelAction'),label=$('travelText'),info=$('rideInfo')
 button.hidden=!!(parkView||demoView||transfer||!parked&&((car?.state.speed??abs(v))>=DOOR.speed||car?.state.airborne||car?.state.overturned))
 if(button.hidden)return
 let text='Coboară din taxi',line=''
 if(aboard){
  const c=aboard,open=c.doors>.66||c.struck
  const call=c.route.calls[c.next-(c.wait>0?1:0)]
  text=open?'Coboară':requested?'Anulează oprirea':'Cobor la următoarea'
  line='Linia '+c.route.number+' · '+(c.terminal?'Capăt de traseu':c.struck?'Oprit':(c.wait>0?'Stația ':'Urmează ')+(call?transit.names[call[1]]:c.route.destination))
 }else if(parked){
  const bus=doorNear()
  if(bus)text='Urcă în '+bus.route.number
  else if(doorSide()||hypot(parked.x-x,parked.z-z)<3.8&&!doorFree())text='Urcă în taxi'
  else if(hypot(parked.x-x,parked.z-z)<3.8){text='';line='Mergi la portiera șoferului'}
  else {text='';line='Mergi la o ușă deschisă'}
 }
 if(label.textContent!==text)label.textContent=text
 button.hidden=!text
 if(info.textContent!==line)info.textContent=line
 info.hidden=!line
}
$('travelAction').onclick=travelAction
$('hatchAction').onclick=e=>{toggleHatch();e.currentTarget.blur()}
$('doorAction').onclick=e=>{toggleDoor();e.currentTarget.blur()}
$('returnCab').onclick=backToTaxi
$('busCam').onclick=()=>{if(aboard){aboard.interior=!aboard.interior;bodyMode()
 if(aboard.interior&&cabin.f>2)orbit.yaw=PI}}
// The driver, see trevor.mjs. Until the model has loaded, or if it cannot load, the drawn figure
// stands in for him outside the car.
let actor=null,rig=null,transfer=null,driverClock=0,driverYaw=0
async function loadDriverModel(){
 // The software renderer cannot read bitmaps or skinned meshes.
 if(!renderer.isWebGLRenderer)return
 try{
  const made=await createTrevor(T,await loadData('./models/trevor_gta_5.glb',{kind:'binary'}))
  cab.add(made.root);made.pose('idle',0,1);rig=createRig(T,made,BONES);rig.sit(1,{});renderer.compile?.(made.root,cam,scene)
  actor=made
 }catch(e){console.warn('Trevor · '+e.message)}
}
/** way 1 = out, -1 = in. The door opens first and is left open. k = progress at the seat, w = the few
 *  steps between the doorway and where he was or will be. */
function startTransfer(way){
 const dx=x-parked.x,dz=z-parked.z,to={f:dx*parked.u+dz*parked.w,r:dz*parked.u-dx*parked.w}
 const shut=driverDoor.state.angle<DOOR.angle*.8
 const steps=max(.45,hypot(to.r-STAND[0],to.f+STAND[2])/1.7*(to.f>.8?1.5:1))
 transfer={way,to,k:0,w:way>0?0:1,steps,wait:driverDoor.open(doorGone())&&shut?DOOR.time*.75:0,turned:way<0?PI:0,r:0,f:0,on:false}
 if(way<0)driverYaw-=cab.rotation.y
}
const seatPose={hips:[],L:[],R:[]}
function transferFrame(dt){
 const m=transfer
 if((m.wait-=dt)>0)dt=0
 if(m.way>0){if(m.k<1)m.k=min(1,m.k+dt/TIMES.out);else m.w=min(1,m.w+dt/m.steps)}
 else if(m.w>0)m.w=max(0,m.w-dt/m.steps);else m.k=min(1,m.k+dt/TIMES.in)
 // He first turns to face ahead, on the spot if he must, and only then steps in.
 const turning=m.way<0&&actor&&abs(m.turned)>.2
 if(turning)m.k=0
 m.on=m.way>0?m.k===1:m.w>0||turning
 if(m.on){
  const s=m.w*m.w*(3-2*m.w),round=clamp(m.to.f-.3,0,1),r=m.r,f=m.f
  // From the front wheel he goes round the open door, not through it.
  m.r=STAND[0]+(m.to.r-STAND[0])*s-round*max(0,2.2+m.to.r)*sin(PI*s);m.f=-STAND[2]+(m.to.f+STAND[2])*s
  if(hypot(m.f-f,m.r-r)>.002&&dt)m.head=atan2(-(m.r-r),m.f-f)
 }else{const p=movePose(m.way,m.k,seatPose).hips;m.r=p[0];m.f=-p[2]}
 x=parked.x+m.f*parked.u-m.r*parked.w;z=parked.z+m.f*parked.w+m.r*parked.u
 if(m.way>0&&m.w===1){transfer=null;driverYaw+=cab.rotation.y;walkFacing=PI/2-driverYaw}
 if(m.way<0&&m.k===1)backToTaxi()
}
const turnTo=(from,to,k)=>from+atan2(sin(to-from),cos(to-from))*k
// Height of the ground at a point beside the car, in the car's own frame.
const footing=new T.Vector3()
function groundBeside(r,b){
 footing.set(r,0,b).applyMatrix4(cab.matrixWorld);footing.y=H(footing.x,footing.z)+level+.16
 return clamp(cab.worldToLocal(footing).y,-.35,.35)
}
const seatInput={turn:0,gas:0,brake:0,along:0,across:0,door:null},pull={at:[0,0,0],by:0};let doorSeen=0
function atWheel(dt){
 const q=car?.state,angle=driverDoor.state.angle,moving=!parked&&ready&&!doorGone()&&(abs(angle-doorSeen)>1e-4||transfer?.wait>0)
 doorSeen=angle
 seatInput.turn=(q?.corners[0].steer||0)*RATIO;seatInput.brake=q?.pedal||0;seatInput.gas=ready?q?.throttle||0:0
 seatInput.along=q?.aLong||0;seatInput.across=doorPush.side
 if(moving){
  footing.set(...POINTS.driverDoorHandle).sub(doorHinge).applyAxisAngle(doorAxis,-angle).add(doorHinge)
  pull.at[0]=footing.x;pull.at[1]=footing.y;pull.at[2]=footing.z;pull.by=1-clamp((angle-.35)/.3,0,1)
 }
 seatInput.door=moving&&pull.by>0?pull:null;seatInput.leaving=transfer?.way>0
 cockpit?.set(seatInput.turn,rig.now.gas*(1-rig.now.shift),rig.now.brake)
 rig.sit(dt,seatInput)
}
/** Seat, doorway or street: puts him where the state says and moves his joints. */
function driverFrame(dt,moving=0,heading=0){
 driverClock+=dt
 if(!actor)return
 const o=actor.root,street=parked&&!transfer
 if(o.parent!==(street?scene:cab))(street?scene:cab).add(o)
 o.visible=!aboard
 if(street){
  driverYaw=turnTo(driverYaw,PI/2-heading,1-Math.exp(-dt*11))
  o.position.set(x,H(x,z)+level+.16,z);o.rotation.set(0,driverYaw,0)
  actor.pose(moving?'walk':'idle',moving?walkStep:driverClock,dt,moving)
  if(!moving&&!aboard){
   const c=cos(driverYaw)*.125,s=-sin(driverYaw)*.125,y=o.position.y-level-.16
   rig.plant(clamp(H(x+c,z+s)-y,-.2,.2),clamp(H(x-c,z-s)-y,-.2,.2))
  }
  rig.settle(moving?'walk':'idle',dt)
 }else if(transfer?.on){
  const m=transfer
  driverYaw=turnTo(driverYaw,PI+(m.way<0&&m.w<.55?0:m.head??PI/2),1-Math.exp(-dt*12))
  o.position.set(m.r,groundBeside(m.r,-m.f),-m.f);o.rotation.set(0,driverYaw,0)
  actor.pose('walk',driverClock*8.5,dt,m.w>0?.6:.25);rig.settle('walk',dt);m.turned=atan2(sin(driverYaw-PI),cos(driverYaw-PI))
 }else if(transfer&&(transfer.way<0||transfer.wait<=0)){
  const m=transfer
  m.turned=m.way<0?m.turned*Math.exp(-dt*9):0
  rig.move(m.way,m.k,groundBeside,m.turned);rig.settle('move',dt);driverYaw=o.rotation.y
 }else{
  atWheel(dt);rig.settle('sit',dt,.12);driverYaw=PI
 }
}
function walk(dt){
 const k=controls(),f=k.thumbY??(+!!(k.KeyW||k.ArrowUp)-+!!(k.KeyS||k.ArrowDown)),r=k.thumbX??(+!!(k.KeyD||k.ArrowRight)-+!!(k.KeyA||k.ArrowLeft))
 const length=hypot(f,r),d=dt*(k.ShiftLeft?5:3.7)/max(1,length)
 const heading=a-orbit.yaw,dx=d*(f*cos(heading)-r*sin(heading)),dz=d*(f*sin(heading)+r*cos(heading))
 const steps=Math.ceil(hypot(dx,dz)/.16)
 for(let i=0;i<steps;i++){
  if(clearFoot(x+dx/steps,z))x+=dx/steps
  if(clearFoot(x,z+dz/steps))z+=dz/steps
 }
 selectDeck(x,z,heading)
 walkStep+=length*dt*10
 const angle=length?atan2(dz,dx):heading
 if(length)walkFacing=angle
 if(actor)driverFeet(length)
 else drawPerson({x,z,u:cos(angle),w:sin(angle),step:length?walkStep:0,height:level,coat:0xe9a31a,hair:0x33231f,skin:0xd9a579})
 driverFrame(dt,length?min(1,length):0,walkFacing)
}
let walkFacing=0
// Soft contact shadows under both shoes.
function driverFeet(length){
 const y=H(x,z)+level+.16,u=cos(walkFacing),w=sin(walkFacing),swing=length?sin(walkStep)*.26:0
 place(x,y,z,u,w,0)
 detail(0xffffff,0,.044,0,1.75,1,2,contactFeet)
 for(const i of [-1,1])detail(0xffffff,.05+swing*i,.045,.12*i,1,1,1,contactFeet)
}
function travellerFrame(dt,t){
 if(aboard){
  x=aboard.x;z=aboard.z;a=atan2(aboard.w,aboard.u);level=aboard.level
  if(requested&&aboard.doors>.7){requested=false;getOff()}
 }else if(transfer){transferFrame(dt);if(!parked){driverFrame(dt);return}driverFrame(dt)}
 else walk(dt)
 if(aboard)driverFrame(dt)
 updateLamps(false,false,dt) // indicators and hazards keep blinking on the empty car
 if(engine&&soundOn){
  // The engine may still be charging the battery while he is out.
  const hsd=car?.state.drivetrain
  engine.update(dt,0,noKeys,0,hsd?.iceOn&&hsd.charging&&ready?hsd:null,soundView('near'))
  roadSound?.update(null,groundKind(),dt)
 }
 const y=H(x,z)+level+.16
 if(aboard?.interior){
  walkInside(dt)
  const slope=(H(x+aboard.u,z+aboard.w)-H(x-aboard.u,z-aboard.w))/2
  // Use exactly the chassis transform, including pitch on hills.
  place(x,y,z,aboard.u,aboard.w,slope)
  cam.position.set(cabin.f,1.982,cabin.r).applyMatrix4(pose.matrix)
  const pitch=clamp(orbit.pitch-.15,-1.22,1.15)
  cam.lookAt(cabinTarget.set(cos(orbit.yaw),Math.tan(pitch),-sin(orbit.yaw)).transformDirection(pose.matrix).add(cam.position))
 }else{
  const yaw=a-orbit.yaw,back=aboard?14:4.7
  cam.position.set(x-back*cos(yaw),y+(aboard?5.1:2.55)+orbit.pitch*1.6,z-back*sin(yaw))
  cam.lookAt(x+cos(yaw)*2,y+(aboard?1.45:.95),z+sin(yaw)*2)
 }
 cab.visible=hypot(x-parked.x,z-parked.z)<160
 cabShade.patch.visible=cab.visible;marker.visible=guides.visible=bubbles.visible=false
 pedestrians(dt,x,z,a)
 travelHUD()
 if(t-lastDraw>90){if(!testing())drawMap();lastDraw=t}
 sky.position.copy(cam.position);rippleClock.value=t*.00086
 refreshEast(x,z);updateCity();lightFrame(t);diagnostics.draw();renderer.render(scene,cam)
}

// Where the listener is and what the settings allow, for hybrid.mjs.
const noKeys={},soundOptions={view:'near',vpns:true,beep:true,reversing:false,ready:true}
function soundView(view){
 const o=soundOptions
 o.view=view;o.vpns=$('vpns').value==='on';o.beep=$('reverseBeep').value==='on';o.ready=ready&&!parkView
 o.reversing=!parked&&(car?car.state.reversing:v<-.1)
 return o
}
for(const id of ['vpns','reverseBeep']){
 $(id).value=store.get(id)?'on':'off'
 $(id).onchange=e=>store.set(id,e.target.value==='on')
}
loadDriverModel()

// The feeling of speed, see speed-view.mjs. Belongs to the new car; A and B keep the old camera.
const speedLook=createSpeedLook(),speedPass=renderer.isWebGLRenderer?createSpeedPass(T,renderer):null
const speedOptions={mode:store.get('speedView'),view:'near',parts:{},calm:false},speedMove={vx:0,vy:0,vz:0,height:3,turn:0,quality:'auto'}
speedPass?.warm()
$('speedView').value=speedOptions.mode
$('speedView').onchange=e=>store.set('speedView',speedOptions.mode=e.target.value)
for(const part of SPEED_PARTS){
 const box=$('speed-'+part);speedOptions.parts[part]=!store.get('speedOff').includes(part)
 box.value=speedOptions.parts[part]?'on':'off'
 box.onchange=()=>{speedOptions.parts[part]=box.value==='on';store.set('speedOff',SPEED_PARTS.filter(p=>!speedOptions.parts[p]))}
}
let lessMotion=store.get('lessMotion');$('lessMotion').value=lessMotion?'on':'off'
$('lessMotion').onchange=e=>store.set('lessMotion',lessMotion=e.target.value==='on')
let lastSeat='',lookX=0,lookZ=0

let fps=0,frames=0,since=0
function frame(t){
 requestAnimationFrame(frame);let dt=clamp((t-last)/1000,0,.24);last=t;if(paused){since=frames=0;return}
 if(!since)since=t
 frames++
 if(t-since>=1000){fps=Math.round(1000*frames/(t-since));since=t;frames=0}
 if(parkView&&(keys.ShiftLeft||keys.ShiftRight||keys.KeyW||keys.KeyS||keys.ArrowUp||keys.ArrowDown))visit(null)
 let prevX=x,prevZ=z,prevA=a
 if(!parked)offerTick(dt)
 lightControl(dt)
 powerFrame(dt);hatchFrame(dt)
 traffic(dt)
 if(parked){driveFx(dt);travellerFrame(dt,t);return}
 travelHUD()
 if(car)drive(collision?collision.step(dt):dt);else for(let rem=dt;rem>0;rem-=.015)simpleDrive(min(rem,.015))
 updateTracks()
 driveFx(dt)
 rateDrive(dt,prevX,prevZ,prevA)
 if(!testing())pedestrians(dt,prevX,prevZ,prevA)
 else telemetry()
 if(!parkView&&!free&&!longTrip&&!car?.state.attitude)service(dt)
 let y=surface(x,z)+.16,dx=cos(a),dz=sin(a)
 // Drawn from the blended physics pose: the raw one moves in 60 Hz jumps.
 const seen=car?.state.view||car?.state
 cab.position.set(x,y,z);cab.rotation.order='YXZ';cab.rotation.y=-a-PI/2;cab.rotation.x=Math.atan((surface(x+dx*2,z+dz*2)-surface(x-dx*2,z-dz*2))/4)
 if(car){
 let q=car.state
 y=cab.position.y=seen.y
 cab.rotation.x=Math.atan(seen.pitch);cab.rotation.z=Math.atan(seen.roll)
 if(q.attitude){
  if(car.jolt){cab.position.x+=seen.offsetX;cab.position.z+=seen.offsetZ}
  cab.quaternion.copy(seen.attitude||q.attitude).multiply(car.jolt?joltMount:mount)
 }
 for(let wheel of wheels){
 const c=q.corners[wheel.userData.corner],d=seen.corners[wheel.userData.corner]
 showHub(wheel,!!c.lost)
 wheel.position.y=wheel.userData.rest+(q.attitude&&!car.jolt?0:clamp(d.y-seen.y-c.f*seen.pitch-c.r*seen.roll,-.17,.17))
 const tilt=(c.bend||0)*(1+.5*(c.jam||0))*Math.sign(wheel.position.x)
 wheel.rotation.set(d.spin,-d.steer-.19*tilt,.32*tilt,'YZX')
 }
 if(hubBrakes)for(let i=0;i<wheels.length;i++)followWheel(hubBrakes[i],wheels[i])
 }
 let viewAngle=car?.state.attitude?car.state.flightHeading:a
 const velocity=car?.state
 const courseAngle=atan2(velocity?.vz||0,velocity?.vx||0)
 if(velocity&&!velocity.attitude)viewAngle=chaseHeading(a,courseAngle,v)
 // The bonnet camera moves to the roof edge once the bonnet itself is loose.
 const seat=parkView||collision||car?.state.overturned&&VIEWS[viewName].mounted?'near':viewName==='hood'&&(car?.links?.has('hood')||loosePanels.has('hood'))?'roof':viewName
 const spot=VIEWS[seat],mounted=!!spot.mounted
 // Critically damped, so quick left-right-left never whips the picture. Anything else that sets
 // `ca` (a reset, a teleport, getting out) places the camera at once.
 if(ca!==swing.value){swing.snap(ca);gaze.snap(a)}
 ca=swing.step(viewAngle,dt)
 const aim=gaze.step(a,dt)
 const accel=clamp((v-lastSpeed)/max(dt,.004),-10,7);lastSpeed=v
 camPitch+=(clamp(cab.rotation.x,-.23,.23)-camPitch)*(1-Math.exp(-dt*4))
 const yawRate=atan2(sin(a-lastHeading),cos(a-lastHeading))/max(dt,.004);lastHeading=a
 {const k=1-Math.exp(-dt*9);doorPush.along+=(accel-doorPush.along)*k;doorPush.side+=(clamp(v*yawRate,-9,9)-doorPush.side)*k;doorPush.speed=v}
 driverFrame(dt)
 const pressed=parkView?keys:controls()
 const fresh=!!car?.refined,calm=calmView.matches||lessMotion,q0=car?.state
 const feel=(fresh?roadCam:camFeel)({far:seat==='far',move:speedLook.out.move,course:fresh&&v>3?atan2(sin(courseAngle-a),cos(courseAngle-a)):0,heave:fresh&&!q0.airborne?q0.y-surface(x,z)-.16:0,
  speed:parkView?0:v,accel:fresh?q0.aLong||0:accel,yawRate,roughness:!car||parkView||car.state.airborne?0:{asphalt:0,paving:.35,grass:1}[groundKind()],
  abs:!!car?.state.absActive,steer:parkView||demoView||collision?0:pressed.thumbX??(+!!(pressed.KeyD||pressed.ArrowRight)-+!!(pressed.KeyA||pressed.ArrowLeft)),
  gas:!!(pressed.KeyW||pressed.ArrowUp||pressed.ShiftLeft||pressed.ShiftRight),calm},dt)
 // A cut in the picture starts the effect afresh; it rests in reverse, in photos and when looking around.
 const cut=seat!==lastSeat||hypot(x-lookX,z-lookZ)>max(6,abs(v)*dt*3);lastSeat=seat;lookX=x;lookZ=z
 if(cut)speedLook.cut()
 speedOptions.view=seat;speedOptions.calm=calm;speedOptions.along=car?.state.aLong||0
 const rush=speedLook.step(v,speedOptions,dt,fresh&&!parkView&&!collision&&!q0.attitude&&v>0&&abs(orbit.yaw)<.5)
 if(fresh)feel.fov=rush.fov
 const dim=feel.vignette*(mounted?MOUNTED.vignette:1)
 if(abs(dim-drawnVignette)>.004||!dim&&drawnVignette)$('vignette').style.opacity=drawnVignette=dim>.003?+dim.toFixed(3):0
 const fov=(cam.aspect<1?73:57)+(parkView?0:spot.fov)+feel.fov*(mounted&&!fresh?MOUNTED.fov:1)
 if(abs(cam.fov-fov)>.01){cam.fov=fov;cam.updateProjectionMatrix()}
 const back=(cam.aspect<1?spot.portrait:spot.back)+feel.back,chase=ca+feel.peek,xx=x-back*cos(chase),zz=z-back*sin(chase)
 if(mounted){
 camY=null;cab.updateMatrixWorld()
 cam.position.set(feel.shakeX*MOUNTED.shake,spot.at[1]+feel.shakeY*MOUNTED.shake,-spot.at[0]).applyMatrix4(cab.matrixWorld)
 cam.quaternion.copy(cab.quaternion).multiply(headPose.setFromEuler(headTurn.set(clamp(-spot.tilt-orbit.pitch,-1.2,1.2),orbit.yaw,0)))
 }else if(car?.state.attitude){
 camY=null
 let side=ca
 const far=seat==='far'?1.4:1
 cam.position.copy(baseCam).lerp(centreOffset.set(x-8*far*cos(side),y+3.55*far,z-8*far*sin(side)),1-Math.exp(-dt*5))
 cam.lookAt(x,y+.67,z)
 }else{
 const diving=clamp((H(x,z)-y-1.6)*.65,0,1)
 const height=max(surface(xx,zz)+spot.clear*(1-.4*diving),y+spot.up*(1-.4*diving))
 // Filter bumps out of the camera height, but follow a teleport or a drop at once.
 camY=camY===null||abs(height-camY)>1.5?height:camY+(height-camY)*(1-Math.exp(-dt*(fresh?7:10)))
 cam.position.set(xx-feel.shakeX*sin(ca),camY+feel.shakeY+(feel.heave||0),zz+feel.shakeX*cos(ca))
 const look=lookHeading(ca,aim)+feel.peek,ahead=feel.ahead,side=feel.side+feel.peekSide
 cam.lookAt(x+ahead*cos(look)-side*sin(look),y+spot.look+sin(camPitch)*4-ahead*(feel.dip||0),z+ahead*sin(look)+side*cos(look))
 cam.rotateZ(feel.lean)
 }
 if(demoView&&!demoSpeed&&!car?.state.attitude&&car?.state.damage)demoView=false
 if(shake>.002){cam.position.y+=shake*(mounted?MOUNTED.shake:1)*sin(t*.072);shake*=Math.exp(-dt*8)}
 if(parkView){
 let [id,name,X,Z,r,d,h]=parkView
 if(id==='motor'){
 showHood(1.13)
 const d=max(1.24,1.02/cam.aspect)
 cam.position.set(x+(1.65+d*.78)*cos(a)-.26*d*sin(a),y+.77+d*.66,z+(1.65+d*.78)*sin(a)+.26*d*cos(a))
 cam.lookAt(x+1.69*cos(a),y+.825,z+1.69*sin(a))
 }else if(id==='prius'){
 let dist=cam.aspect<1?max(5.3,3.8/cam.aspect):4.35
 cam.position.set(x+dist*cos(a+2.38),y+1.65,z+dist*sin(a+2.38))
 cam.lookAt(x,y+.67,z)
 }else{
 if(id==='catedrala'){d=cam.aspect<1?63:51;h=15}
 let off=({catedrala:-19,stefan:2.3,presedintia:19,eminescu:6,orga:3,teodora:6})[id]||0
 let cx=X+sin(r)*d+off*cos(r),cz=Z+cos(r)*d-off*sin(r)
 cam.position.set(cx,max(H(cx,cz)+2.35,H(X,Z)+(id==="catedrala"?4.8:id==="orga"?10:h*.4)),cz)
 cam.lookAt(X,H(X,Z)+h,Z)
 }

 }
 orbitView(dt,mounted)
 collision?.view(cam,pivot,offset,sphere,orbit)
 cab.visible=collision?collision.playerVisible:!parkView||['prius','motor'].includes(parkView[0])
 bay.visible=parkView?.[0]==='motor'||damaged
 marker.visible=!parkView&&!free
 cabShade.update()
 if((car?.state.airborne&&!car.state.overturned)||immersion(x,z)>.1)cabShade.patch.visible=false
 sky.position.copy(cam.position)
 {const q=car?.state,k=pressed,pedal=!!(k.KeyS||k.ArrowDown),back=q?q.reversing:v<-.3
  // Strong regeneration (B mode) lights the brake lamps too, as the rules ask above 0.7-1.3 m/s².
  const regen=q?.drivetrain?.mode==='B'&&q.drivetrain.regen>250&&v>4
  updateLamps(!parkView&&(pedal&&!back||!!q?.braking&&!(back&&!pedal&&!k.Space)||regen),!parkView&&back,dt)}
 dashFrame(dt)

 if(engine&&soundOn)engine.update(dt,v,parkView||!ready?noKeys:controls(),cab.rotation.x,parkView?null:car?.state.drivetrain,soundView(mounted?seat:viewName==='far'?'far':'near'))
 if(soundOn&&car&&!parkView)roadSound?.update(collision?.frozen?null:car.state,groundKind(),dt,mounted?seat:viewName==='far'?'far':'near')
 if(labTools&&testing())labTools.frame(dt)
 let guided=longTrip||!!order&&tripPath.length>0
 guides.visible=guided&&!free&&!parkView
 arrow.position.y=4+sin(t*.004)*.4;arrow.rotation.y=t*.002
 if(!testing()&&!parkView&&t-lastGPS>(guided?175:450)){if(guided&&!free)guide();else gps();lastGPS=t}
 if(parkView&&lastGPS<0){gps();lastGPS=0}
 if(!testing()&&!parkView&&t-lastDraw>60){
 let r=navNear(x,z,level)
 if(r.d<r.s.w*.5&&abs(r.s.dir)===1&&(cos(a)*r.s.u+sin(a)*r.s.v)*r.s.dir<-.7&&v>1)hud.street='Sens interzis · '+r.s.n
 }
 if(t-lastDraw>60){
 let distance=longTrip?hypot(target.x-x,target.z-z):hypot(stand.bx-x,stand.bz-z)
 radioHUD();compactHUD(distance)
 hud.readout({distance:guided?remaining:distance,speed:car?.state.speed??abs(v),v});if(!testing())drawMap();lastDraw=t
 if(personal&&distance<7.5&&abs(level-lift(target.s,target.f))<1.8){
 endPersonal('Ai ajuns la destinație')
 }else if(!personal&&!parkView&&!free&&longTrip&&distance<7.5){
 if((car?.state.speed??abs(v))<1.4){
 let fare=fareFor(tripLength);earn+=fare;hud.money(earn)
 finishRating(fare)
 free=true;longTrip=false;mode=0;idx=0;next()
 hud.hideTurn();$('free').textContent='Continuă cursa'
 document.querySelector('section').style.display='none'
 }else toast('Oprește în cerc')
 }
 }
 waterView(t);rippleClock.value=t*.00086;refreshEast(x,z);updateCity();lightFrame(t);diagnostics.draw();renderer.render(scene,cam)
 if(rush.active&&speedPass){
  speedMove.vx=q0.vx;speedMove.vz=q0.vz;speedMove.vy=0;speedMove.height=cam.position.y-y;speedMove.turn=yawRate;speedMove.quality=quality
  cab.updateMatrixWorld();speedPass.draw(cam,cab,rush,speedMove)
 }
}
requestAnimationFrame(frame)


// CPU fallback for browsers without WebGL2. Use the same meshes, camera and depth testing.
function software(){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d'),chunks=new Map,images=new Map
 let previous,painted=0, W,L,frame,depth,bytes,built=false,active=[],focal,m
 function setSize(w,h){previous=null;let scale=min(1,840/w,560/h);canvas.style.width=w+'px';canvas.style.height=h+'px';W=canvas.width=floor(w*scale);L=canvas.height=floor(h*scale);frame=ctx.createImageData(W,L);bytes=frame.data;depth=new Float32Array(W*L)}
 let instCells=new Map
 function record(o,staticObj,single){
 if(o.isInstancedMesh&&single===undefined){
 let mat=new T.Matrix4()
 for(let j=0;j<o.count;j++){
 o.getMatrixAt(j,mat);let k=floor(mat.elements[12]/40)*500+floor(mat.elements[14]/40)
 if(!instCells.has(k))instCells.set(k,[])
 instCells.get(k).push([o,j])
 }
 return
 }
 let g=o.geometry,ind=g.index?.array,p=g.attributes.position,c=g.attributes.color,uv=g.attributes.uv,mat=o.material,tex
 if(mat.map){let img=mat.map.image;if(o===cabShade.patch||!images.has(img))images.set(img,img.getContext('2d').getImageData(0,0,img.width,img.height));tex=images.get(img)}
 let mul=new T.Matrix4(),color=new T.Color(),cnt=o.isInstancedMesh?o.count:1
 for(let j=single??0;j<(single===undefined?cnt:single+1);j++){
 if(o.isInstancedMesh){o.getMatrixAt(j,mul);o.getColorAt(j,color)}else{mul.copy(o.matrixWorld);color.copy(mat.color)}
 let vs=[]
 function vertex(i){let a=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(mul);a.u=tex?uv.getX(i):0;a.v=tex?uv.getY(i):0;return a}
 for(let i=0;i<(ind?.length||p.count);i+=3){
 let k=ind?ind[i]:i,A=vertex(k),B=vertex(ind?ind[i+1]:i+1),C=vertex(ind?ind[i+2]:i+2)
 if(c)color.fromBufferAttribute(c,k)
 let light=1
 if(mat.isMeshStandardMaterial||mat.isMeshLambertMaterial){let n=B.clone().sub(A).cross(C.clone().sub(A)).normalize();light=.77+.32*abs(-n.x*.55+n.y*.75+n.z*.31)}
 let rgb=color.clone().convertLinearToSRGB(),face=[A,B,C,rgb.r*light,rgb.g*light,rgb.b*light,tex,mat.opacity,mat.isMeshLambertMaterial&&mat!==road,mat===road]
 if(staticObj){let key=floor((A.x+B.x+C.x)/120)*500+floor((A.z+B.z+C.z)/120);if(!chunks.has(key))chunks.set(key,[]);chunks.get(key).push(face)}else active.push(face)
 }
 }
 }
 function project(p){let x=p.x-cam.position.x,y=p.y-cam.position.y,z=p.z-cam.position.z
 return [m[0]*x+m[4]*y+m[8]*z,-m[1]*x-m[5]*y-m[9]*z,-m[2]*x-m[6]*y-m[10]*z,p.u,p.v]}
 let hues,upper
 function draw(face){
 let P=face[0],rx=P.x-cam.position.x,rz=P.z-cam.position.z;if(abs(m[0]*rx+m[8]*rz)>35-(m[2]*rx+m[10]*rz)*W/(2*focal))return;let a=project(face[0]),b=project(face[1]),c=project(face[2])
 if(max(a[2],b[2],c[2])<.3||min(a[2],b[2],c[2])>230)return
 if(min(a[2],b[2],c[2])>=.3)return raster(a,b,c,face)
 let out=[],p=c;for(let q of [a,b,c]){if((p[2]<.3)!=(q[2]<.3)){let u=(.3-p[2])/(q[2]-p[2]);out.push(p.map((v,i)=>v+(q[i]-v)*u))}if(q[2]>=.3)out.push(q);p=q}
 for(let i=2;i<out.length;i++)raster(out[0],out[i-1],out[i],face)
 }
 function raster(a,b,c,face){
 let A=1/a[2],B=1/b[2],C=1/c[2],ax=W/2+a[0]*A*focal,ay=L/2+a[1]*A*focal,bx=W/2+b[0]*B*focal,by=L/2+b[1]*B*focal,cx=W/2+c[0]*C*focal,cy=L/2+c[1]*C*focal
 let x0=max(0,Math.ceil(min(ax,bx,cx))),x1=min(W-1,floor(max(ax,bx,cx))),y0=max(0,Math.ceil(min(ay,by,cy))),y1=min(L-1,floor(max(ay,by,cy)))
 if(x0>x1||y0>y1)return
 let det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(abs(det)<.001)return
 let da=(by-cy)/det,db=(cy-ay)/det,tex=face[6]
 for(let y=y0;y<=y1;y++){
 let u=da*(x0-cx)+(cx-bx)*(y-cy)/det,v=db*(x0-cx)+(ax-cx)*(y-cy)/det
 for(let x=x0;x<=x1;x++,u+=da,v+=db){
 let w=1-u-v;if(min(u,v,w)<-.000001)continue
 let t=u*A+v*B+w*C,i=y*W+x;if(t<=depth[i])continue
 let r=255,g=255,bv=255,alpha=face[7]
 if(tex){let U=(u*A*a[3]+v*B*b[3]+w*C*c[3])/t,V=1-(u*A*a[4]+v*B*b[4]+w*C*c[4])/t
 let j=4*(floor((U-floor(U))*tex.width)+floor((V-floor(V))*tex.height)*tex.width);r=tex.data[j];g=tex.data[j+1];bv=tex.data[j+2];alpha*=tex.data[j+3]/255}
 if(alpha>.9)depth[i]=t
 let tint=hours[hour][9],lit=false
 if(hour&&face[8]&&bv>r+13&&g>r+6){
 let X=(u*A*face[0].x+v*B*face[1].x+w*C*face[2].x)/t
 let Y=(u*A*face[0].y+v*B*face[1].y+w*C*face[2].y)/t
 let Z=(u*A*face[0].z+v*B*face[1].z+w*C*face[2].z)/t
 lit=Math.sin(floor((X+Z)*.304)*17+floor(Y*.31)*5)>.37
 if(lit){r=183+r*.35;g=120+g*.39;bv=59+bv*.28}
 }
 if(hour&&face[9]&&t>.024){
 let d=1/t,side=abs((x-W/2)*d/focal)
 let glow=(lightsOn()?hours[hour][8]*frontPower(lampDamage.disabled):0)*clamp((d-9)*.3,0,1)*clamp((36-d)/17,0,1)*clamp(1.5-side/(d*.19),0,1)
 r+=185*glow;g+=127*glow;bv+=65*glow
 }
 let fog=min(1,.000020/(t*t)),k=(1-fog)*alpha;i*=4
 bytes[i]=bytes[i]*(1-alpha)+r*face[3]*k*(lit?1:tint[0])+hues[0]*fog*alpha
 bytes[i+1]=bytes[i+1]*(1-alpha)+g*face[4]*k*(lit?1:tint[1])+hues[1]*fog*alpha
 bytes[i+2]=bytes[i+2]*(1-alpha)+bv*face[5]*k*(lit?1:tint[2])+hues[2]*fog*alpha
 }
 }
 }
 function render(){
 let sig=[hour,parkView?.[0],x,z,a,ca.toFixed(3),orbit.yaw,orbit.pitch,idx,free,W,L,keys.ArrowDown,keys.KeyS,keys.Space,floor(flowTime*10)].join();if(sig===previous&&performance.now()-painted<1000)return;cam.updateMatrixWorld();m=cam.matrixWorldInverse.elements;focal=L/2/Math.tan(cam.fov*PI/360)
 if(!built&&max(abs(x),abs(z))<1200){scene.updateMatrixWorld(true);for(let o of scene.children)if(!o.userData.east&&o!==sky&&o!==cabShade.patch&&o!==marker&&o!==cab&&o!==guides&&o!==flow)o.traverse(o=>{if(o.isMesh)record(o,true)});built=true}
 for(let [key,items] of instCells){
 let dx=Math.round(key/500)*40+20-cam.position.x,dz=(key-Math.round(key/500)*500)*40+20-cam.position.z
 if(dx*dx+dz*dz>165*165)continue
 for(let [o,j] of items)record(o,true,j)
 instCells.delete(key)
 }
 depth.fill(0)
 let channels=k=>[k>>16,(k>>8)&255,k&255]
 hues=channels(hours[hour][0]);upper=channels(hours[hour][1])
 for(let y=0;y<L;y++){let k=clamp(.65-(y/L)*1.95,0,1);for(let i=y*W*4;i<(y+1)*W*4;i+=4){for(let j=0;j<3;j++)bytes[i+j]=hues[j]+(upper[j]-hues[j])*k;bytes[i+3]=255}}
 for(let [key,faces] of chunks){let dx=Math.round(key/500)*40+20-cam.position.x,dz=(key-Math.round(key/500)*500)*40+20-cam.position.z;let radius=abs(dx+cam.position.x-192)<46&&abs(dz+cam.position.z+196)<46?215:142;if(dx*dx+dz*dz>radius*radius||!parkView&&dx*cos(ca)+dz*sin(ca)<-48)continue;for(let f of faces)draw(f)}
 // Keep software rasterization bounded, even after crossing several districts.
 for(let [key,group] of activeEast){
 let dx=group.userData.cx-x,dz=group.userData.cz-z
 if(hypot(max(0,abs(dx)-100),max(0,abs(dz)-100))>190||dx*cos(ca)+dz*sin(ca)<-210){delete group.userData.facets;continue}
 if(!group.userData.facets){
 active=[]
 for(let o of group.children){
 if(!o.visible)continue
 if(o.isInstancedMesh){for(let j=0;j<o.count;j++)record(o,false,j)}
 else record(o,false)
 }
 let localChunks=new Map()
 for(let f of active){
 let n=floor(f[0].x/40)*500+floor(f[0].z/40)
 if(!localChunks.has(n))localChunks.set(n,[])
 localChunks.get(n).push(f)
 }
 group.userData.facets=localChunks
 }
 for(let [n,list] of group.userData.facets){
 let u=Math.round(n/500)*40+20-x,w=(n-Math.round(n/500)*500)*40+20-z
 if(u*u+w*w<181*181&&u*cos(ca)+w*sin(ca)>-62)for(let f of list)draw(f)
 }
 }

 active=[];for(let obj of [cabShade.patch,marker,cab,guides,flow])if(obj.visible){obj.updateMatrixWorld(true);obj.traverse(o=>{if(o.isInstancedMesh){for(let j=0;j<o.count;j++)record(o,false,j)}else if(o.isMesh)record(o,false)})}active.forEach(draw)
 ctx.putImageData(frame,0,0);previous=sig;painted=performance.now()
 }
 return {domElement:canvas,setSize,setPixelRatio(){},render}
}


import {setupAtlas} from './atlas.mjs'
function mapSpot(point,heading=a){
 const {s,f}=point
 const sign=s.dir||((s.u*cos(heading)+s.v*sin(heading))<0?-1:1)
 const u=sign*s.u,w=sign*s.v,angle=atan2(w,u)
 refreshEast(point.x,point.z)
 for(const delta of [0,4,-4,8,-8,13,-13,19,-19,25,-25]){
  const t=clamp(f+delta,min(3,s.l*.5),max(s.l-3,s.l*.5)),h=lift(s,t)
  for(const off of [min(2.2,max(0,s.w*.25)),max(0,s.w*.5-1.6),0]){
   const X=s.a[0]+s.u*t-w*off,Z=s.a[1]+s.v*t+u*off
   if(!insideMap(X,Z,angle)||!inRoad(X,Z)||abs(levelAt(X,Z,angle,null).offset-h)>.6)continue
   if(fleet.some(c=>abs(c.level-h)<2.4&&(c.bus?overlapBus(c,X,Z,3):hypot(X-c.x,Z-c.z)<5)))continue
   if(walkers.some(c=>hypot(X-c.x,Z-c.z)<3))continue
   if([-1.45,0,1.45].some(d=>{
    const px=X+d*u,pz=Z+d*w
    return (h<.2&&wetAt(px,pz)&&!inRoad(px,pz))||obstacles(px,pz).some(b=>(b.rail!==undefined?abs(b.rail-h)<2.1:h<3)&&close(b,px,pz).d<1.17+(b.r||0))
   }))continue
   return {X,Z,angle}
  }
 }
 refreshEast(x,z)
}
function endPersonal(message){
 available(0,false);guides.visible=marker.visible=false;toast(message)
}
setupAtlas({
 roads:streets,zones:dispatch,parks:D.g,rivers:E.water,
 player(){
  if(paused||parkView)return
  if(parked){toast('Urcă în taxi pentru a folosi harta');return}
  return {x,z,a,route:free?null:route,target:free?null:target,custom:personal,active:!personal&&!!(order||mode||!free),online:online||!!pending}
 },
 freeze(){paused=true;resetInput();suspendAudio()},
 unfreeze(){resetInput();paused=false;restoreAudio()},
 stop(){endPersonal('Navigare oprită')},
 preview(point){
  const path=plan(navNear(x,z,level),point)
  if(!path)return {text:'Nu există traseu rutier. Poți folosi teleportarea.'}
  const length=roadLength(path)
  if(length<7.5)return {text:'Ești deja lângă destinație.'}
  return {path,text:roadDistance(length)+' pe traseu'+(point.d>18?' · Punct mutat pe drum':'')}
 },
 apply({point,path},kind){
  const spot=kind==='jump'?mapSpot(point):null
  if(kind==='jump'&&!spot)return 'Nu e loc liber pentru taxi. Alege alt punct pe stradă.'
  if(collision)visit(null)
  available(0,false);evaluation=null;boarding=waitTime=0;demoSpeed=0;demoView=false;selectedDrive=''
  if(spot){
   x=spot.X;z=spot.Z;a=ca=spot.angle;v=0;restartPhysics=false
   repair();if(car)car.reset(x,z,a);else selectDeck(x,z,a,true)
   guides.visible=marker.visible=false;toast(point.s.n||'Ai ajuns')
   return
  }
  personal=true;free=false;longTrip=true;target=point
  setPath(path);progress=0;remaining=tripLength;route=path
  marker.scale.setScalar(1);marker.position.set(point.x,H(point.x,point.z)+lift(point.s,point.f),point.z)
  $('place').textContent=point.s.n||'Punct pe hartă';$('task').textContent='Destinație GPS'
  document.querySelector('section').style.display='flex'
  $('free').hidden=false;$('free').textContent='Oprește GPS'
  guide()
 }
})
