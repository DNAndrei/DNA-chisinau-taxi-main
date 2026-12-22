import * as T from './three.module.min.js'
import {glassDamage} from './glass.mjs'
import {taxiLampDamage} from './lamps.mjs'
import {origin} from './course.mjs'
import {deformation,deformPanel,restorePanel} from './crumple.mjs'

export function setup(mode,side,kmh){
 const X=origin-20,Z=64,speed=kmh/3.6
 const taxi=(dx,dz,angle=0,v=0)=>({
  lab:true,x:X+dx,z:Z+dz,u:Math.cos(angle),w:Math.sin(angle),speed:v,
  level:0,impacts:[],spin:0,damage:0
 })
 const player=taxi(0,0),b=taxi(10,8)
 const attacker=taxi(0,side*16,-side*Math.PI/2,speed)
 switch(mode){
  case 'tail':return [taxi(12,0,0,-speed),taxi(10,-8),b]
  case 'lamp':return [taxi(-12,0,0,speed),taxi(10,-8),b]
  case 'receive':return [player,attacker,b]
  case 'strike':return [taxi(-16,0,0,speed),taxi(0,0,side*Math.PI/2),b]
  case 'watch':return [taxi(-10,6),taxi(0,0),attacker]
  case 'chain':return [taxi(-16,0,0,speed),taxi(0,0),taxi(5,0)]
  case 'front':return [player,taxi(16,0,Math.PI,speed),b]
  case 'rear':return [player,taxi(-16,0,0,speed),b]
  case 'free':return [taxi(-15,0),taxi(0,0,Math.PI/2),b]
  default:throw new Error('Probă de impact necunoscută')
 }
}

// Only scan modified buffers after an impact, never in the render loop.
function measure(parts,hit){
 let max=0
 for(const {o,base} of parts){
  if(!base)continue
  const p=o.geometry.attributes.position.array
  for(let i=0;i<p.length;i+=3){
   const dx=p[i]-base[i],dy=p[i+1]-base[i+1],dz=p[i+2]-base[i+2]
   max=Math.max(max,dx*dx+dy*dy+dz*dz)
  }
 }
 const zone=Math.abs(hit.f)>=Math.abs(hit.r)?(hit.f>0?'Față':'Spate'):(hit.r>0?'Dreapta':'Stânga')
 return zone+' · max. '+(Math.sqrt(max)*100).toFixed(1)+' cm'
}

// Clone the pristine cab once. Only damaged panels allocate private buffers.
function makeTarget(scene,shell,wheels,materials){
 const root=new T.Group(),parts=[],tyres=[]
 for(const {o,panel,rest,rotation} of shell){
  const copy=o.clone(false)
  if(o.userData.plain)copy.material=o.userData.plain
  copy.position.copy(rest);copy.quaternion.copy(rotation)
  root.add(copy)
  parts.push({o:copy,panel,rest,rotation,material:copy.material})
 }
 for(const wheel of wheels){
  const copy=wheel.clone() // with its tyre
  root.add(copy);tyres.push(copy)
 }
 const glass=glassDamage(parts,materials.crackMaterial),lights=taxiLampDamage()
 const shade=new T.Mesh(new T.PlaneGeometry(1.8,4.3),new T.MeshBasicMaterial({color:0x10151c,transparent:true,opacity:.38}))
 shade.rotation.x=-Math.PI/2;shade.position.y=.045;root.add(shade)
 root.visible=false;scene.add(root)
 return {
  show(value){root.visible=value},
  reset(){
   root.visible=false
   glass.reset();lights.reset()
   for(const part of parts){
    restorePanel(part)
    if(part.o.userData.lampBit){part.o.material=part.material;part.o.visible=true}
   }
  },
  draw(c){
   root.position.set(c.x,.16,c.z)
   root.rotation.y=Math.atan2(-c.w,c.u)-Math.PI/2
   for(const wheel of tyres)wheel.rotation.x=c.spin
   for(const hit of c.impacts.splice(0)){
    const dent=deformation(hit)
    glass.impact(dent);lights.impact(hit,c.damage)
    for(const part of parts){
     const {lampBit,lampCover}=part.o.userData
     if(lampBit){
      if(!lampCover&&!part.o.userData.lampHousing)part.o.visible=!(lampBit&lights.disabled)
      if(!lights.broken(lampBit))continue
      if(lampCover)part.o.material=materials.shatteredLamp
     }
     deformPanel(part,dent)
    }
    c.report=measure(parts,hit)
   }
  }
 }
}

export function impactLab(scene,shell,wheels,resetCamera,retry,materials){
 const el=id=>document.getElementById(id)
 const panel=el('collisionPanel'),mode=el('collisionMode'),side=el('collisionSide'),speed=el('collisionSpeed')
 const play=el('collisionPlay'),slow=el('collisionSlow'),camera=el('collisionCamera')
 const models=[makeTarget(scene,shell,wheels,materials),makeTarget(scene,shell,wheels,materials)]
 const labels=['Tu','B','C','Drum','Toți']
 const isolate=el('isolateTaxi'),info=el('impactInfo')
 let alone=false,playerReport=''
 const marker=new T.Mesh(new T.BoxGeometry(.26,3.6,.26),new T.MeshStandardMaterial({color:0xff8024}))
 marker.visible=false
 scene.add(marker)
 let post=null
 let actors=[],focus=0,stopped=true,freezeAt=null,auto=true
 function stop(value){
  stopped=value
  if(!value)alone=false
  play.textContent=value?'▶ Start':'Pauză'
 }
 function select(index){
  focus=index
  if(index>=3)alone=false
  camera.textContent='Vedere · '+labels[index]
  resetCamera()
 }
 isolate.onclick=()=>{alone=!alone}
 play.onclick=()=>stop(!stopped)
 slow.onclick=()=>{
  const active=slow.getAttribute('aria-pressed')!=='true'
  slow.setAttribute('aria-pressed',String(active))
  slow.textContent=active?'× 0,25':'× 1'
 }
 camera.onclick=()=>select((focus+1)%5)
 for(const input of [mode,side,speed])input.onchange=retry
 return {
  get post(){return post},
  close(){
   marker.visible=false;post=null
   panel.hidden=true
   for(const model of models)model.reset()
  },
  start(){
   alone=false;playerReport=''
   actors=setup(mode.value,+side.value,+speed.value)
   panel.hidden=false
   marker.visible=mode.value==='lamp'||mode.value==='tail'
   post=null
   if(marker.visible){
    const point=[origin-20,64+.65*Number(side.value)]
    post={a:point,b:point,r:.13,l:.01,u:0,v:0}
    marker.position.set(point[0],1.8,point[1])
   }
   side.disabled=!['lamp','tail','receive','strike','watch'].includes(mode.value)
   speed.disabled=mode.value==='free'
   auto=mode.value!=='free';freezeAt=null
   stop(auto)
   select(!auto||['strike','chain'].includes(mode.value)?3:4)
   return actors[0]
  },
  get targets(){return actors.slice(1)},
  get launch(){return actors[0].speed},
  playerImpact(hit){playerReport=measure(shell,hit)},
  get playerVisible(){return !alone||focus===0},
  get frozen(){return stopped},
  step(dt){return stopped?0:slow.getAttribute('aria-pressed')==='true'?dt*.25:dt},
  update(q){
   actors[0]=q
   models.forEach((m,i)=>m.draw(actors[i+1]))
   if(auto&&actors.some(c=>c.damage)){
    freezeAt??=q.clock+(marker.visible?1.1:mode.value==='chain'?.95:.38)
    if(q.clock>=freezeAt){
     auto=false
     stop(true)
     play.textContent='Continuă'
     select(['watch','strike','chain'].includes(mode.value)?1:0)
    }
   }
   models.forEach((m,i)=>m.show(!alone||focus===i+1))
   isolate.hidden=!stopped||focus>=3
   isolate.textContent=alone?'Arată toate':'Izolează'
   info.textContent=focus===0?playerReport:actors[focus]?.report||''
   if(focus===0&&marker.visible){
    const rear=mode.value==='tail'
    const part=materials.headlights().get((rear?'taillight':'headlight')+(+side.value<0?'L':'R'))
    info.textContent+=(rear?' · Stop ':' · Far ')+(part?.body?'desprins':part?.mounts===0?'blocat':part?.mounts===1?'suspendat':part?.mounts===2?'slăbit':'fix')
   }
   if(focus===0&&mode.value==='receive'){
    const mirror=materials.headlights().get(+side.value<0?'mirrorL':'mirrorR')
    info.textContent+=' · Oglindă '+(mirror?.body?'desprinsă':mirror?.broken?'blocată':mirror?'pliată':'fixă')
   }
   info.parentElement.hidden=!info.textContent&&isolate.hidden
   return actors.map((c,i)=>labels[i]+' '+Math.round(c.damage*100)+'%').join('   ·   ')
  },
  view(cam,pivot,offset,sphere,orbit){
   if(focus===3)return
   if(focus===4){
    // Frame the test pad from above, leaving the upper HUD clear on phones.
    pivot.set(origin-20,0,mode.value==='watch'||mode.value==='receive'?64+Number(side.value)*3:64)
    sphere.set(cam.aspect<1?32:29,Math.max(.15,Math.min(1.42,.58-orbit.pitch)),orbit.yaw)
    cam.position.copy(pivot).add(offset.setFromSpherical(sphere))
    cam.lookAt(pivot)
    if(cam.aspect<1)cam.rotateX(.13)
    return
   }
   const c=actors[focus],a=focus===0?c.a:Math.atan2(c.w,c.u)
   const sign=side.disabled?1:+side.value
   if(marker.visible&&focus===0){
    const end=mode.value==='tail'?-1:1
    pivot.set(c.x+end*1.6*Math.cos(a),.65,c.z+end*1.6*Math.sin(a))
    sphere.set(cam.aspect<1?4.7:3.6,Math.max(.15,Math.min(1.48,1.22-orbit.pitch)),end*sign*.8-a+orbit.yaw+(sign<0?Math.PI:0))
   }else{
    pivot.set(c.x,1,c.z)
    sphere.set(cam.aspect<1?7.2:6,Math.max(.15,Math.min(1.48,1.14-orbit.pitch)),sign*.52-a+orbit.yaw+(sign<0?Math.PI:0))
   }
   cam.position.copy(pivot).add(offset.setFromSpherical(sphere))
   cam.lookAt(pivot)
  },
  describe(){return [mode.value,side.value,speed.value+' km/h',el('result').textContent,info.textContent].join(' · ')}
 }
}
