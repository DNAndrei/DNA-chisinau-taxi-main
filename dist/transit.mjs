import * as T from './three.module.min.js'
const {min,max,abs,hypot,floor,atan2}=Math
const clamp=(v,l,h)=>max(l,min(h,v))
export const busDoors=[-4.78,.04,4.76],seatRows=[-3.54,-2.7,-1.86,-1.02,1.08,1.92,2.76,3.6]
export function transport(data,{streets,node,lift,H,close,aspect,fleet,batch,rolling,place,detail,part,pose,texture,flow,drawPerson,excludeTaxi,inRoad,pole}){
 if(!data)return {demos:[],spawn(){},street(){},hide(){}}
 const [count,runs,names]=data
 if(streets.length!==count)throw Error('Rebuild transit.json for this street graph')
 const grid=new Map(),routes=[],stations=new Map()
 const key=(x,z)=>floor(x/100)*4096+floor(z/100)
 const boulevard=s=>s.w===20&&s.n.includes('Ștefan cel Mare')
 const lateral=s=>max(1.34,s.w/2-max(1.86,s.w/(2*max(2,Math.round(s.w/3.46)))))
 for(const [number,ids,calls,destination] of runs){
  const route={number,destination,calls,steps:[],length:0}
  routes.push(route)
  for(const id of ids){
   const s=streets[abs(id)-1],d=Math.sign(id)
   const edge=node(d>0?s.a:s.b).edges.find(e=>e[2]===s&&e[3]===d)
   if(!edge)throw Error('Trolley edge '+id)
   const step={s,d,edge,offset:route.length,route}
   route.steps.push(step);route.length+=s.l
   for(let j=0;j<=Math.ceil(s.l/65);j++){
    const f=min(j*65,s.l),k=key(s.a[0]+s.u*f,s.a[1]+s.v*f)
    if(!grid.has(k))grid.set(k,new Set())
    grid.get(k).add(step)
   }
  }
  for(const [f,id] of calls)if(!stations.has(id))stations.set(id,sample(route,f))
 }
 function at(route,f){
  let l=0,h=route.steps.length
  while(l+1<h){const i=(l+h)>>1;if(route.steps[i].offset<=f)l=i;else h=i}
  return l
 }
 function raw(route,f){
  const {s,d,offset,edge}=route.steps[at(route,f)]
  const along=clamp(f-offset,0,s.l),t=d>0?along:s.l-along,u=s.u*d,w=s.v*d,r=lateral(s)
  return {x:s.a[0]+s.u*t-w*r,z:s.a[1]+s.v*t+u*r,level:lift(s,t),u,w,edge}
 }
 // The lane offset can jump at a junction. Filter in distance space,
 // then use the two axle positions to determine body heading.
 function knot(route,i){
  const cache=route.cache??=new Map()
  if(cache.has(i))return cache.get(i)
  let x=0,z=0,total=0
  for(let k=-10;k<=10;k++){
   const w=Math.exp(-k*k/32),p=raw(route,i*2+k)
   x+=w*p.x;z+=w*p.z;total+=w
  }
  const point={x:x/total,z:z/total}
  if(cache.size>512)cache.delete(cache.keys().next().value)
  cache.set(i,point)
  return point
 }
 function track(route,f){
  const i=floor(f/2),t=f/2-i,a=knot(route,i),b=knot(route,i+1)
  return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t}
 }
 function sample(route,f){
  const a=track(route,f-3.25),p=raw(route,f),b=track(route,f+3.25)
  const dx=b.x-a.x,dz=b.z-a.z,l=hypot(dx,dz)
  if(l>.5){p.u=dx/l;p.w=dz/l}
  p.x=(a.x+b.x)/2;p.z=(a.z+b.z)/2
  const deck=p.edge[2].deckMesh
  if(deck?.offset)p.level=deck.offset(p.x,p.z)
  p.scale=clamp(l/6.5,.5,2.4)
  return p
 }
 function example(number){
  const route=routes.find(r=>r.number===number&&r.destination.includes(number===22?'Deleanu':'Miorița')&&r.calls.some(c=>names[c[1]].includes(number===22?'Naționale':'Igor Vieru')))
  const stop=route.calls.find(c=>names[c[1]].includes(number===22?'Naționale':'Igor Vieru'))
  const p=sample(route,stop[0]-19)
  return {route,stop,drive:[number===22?'troleibuz':'troleibuz24','Troleibuz '+number+' · '+names[stop[1]],p.x,p.z,atan2(p.w,p.u)]}
 }
 const demos=[example(22),example(24)]
 let timer=0,nearStops=[],wires=[],lastX=Infinity,lastZ=Infinity
 function add(route,f,wait=0){
  const next=route.calls.findIndex(c=>c[0]>f+.5)
  fleet.push({...sample(route,f),bus:true,route,f,wait,dwell:wait,next:next<0?route.calls.length:next,speed:wait?0:6,doors:0,model:0,braking:!!wait})
 }
 function nearby(x,z){
  const set=new Set()
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
   const group=grid.get(key(x,z)+4096*i+j)
   if(group)for(const step of group)set.add(step)
  }
  return set
 }
 function spawn(dt,x,z,reset,id,eco){
  if(reset){
   timer=0;lastX=Infinity
   const demo=demos.find(o=>o.drive[0]===id&&hypot(x-o.drive[2],z-o.drive[3])<2)
   if(demo)add(demo.route,demo.stop[0],15)
  }
  const traveled=hypot(x-lastX,z-lastZ)
  if((timer-=dt)>0&&traveled<32)return
  timer=2
  const steps=nearby(x,z)
  if(traveled>25){
   lastX=x;lastZ=z
   nearStops=[...stations].filter(([,p])=>hypot(p.x-x,p.z-z)<130)
   wires=[...new Map([...steps].map(t=>[t.edge,t])).values()]
  }
  let buses=fleet.filter(c=>c.bus)
  if(buses.length>=(eco?2:3))return
  const opts=[]
  for(const t of steps){
   const {s,route,d,offset}=t
   if(buses.some(c=>c.route===route))continue
   const p=close(s,x,z)
   const f0=offset+(d>0?p.f:s.l-p.f)
   const f=clamp(f0+(p.d<27?40:0),10,route.length-55)
   const b=sample(route,f),dist=hypot(x-b.x,z-b.z)
   if(dist<(reset?24:78)||dist>148||fleet.some(c=>hypot(c.x-b.x,c.z-b.z)<23))continue
   opts.push({route,f,cost:dist+Math.random()*21+(route.number===22?-5:0)})
  }
  opts.sort((a,b)=>a.cost-b.cost)
  for(const {route,f} of opts){
   if(buses.some(c=>c.route===route))continue
   const p=sample(route,f)
   if(fleet.some(c=>hypot(c.x-p.x,c.z-p.z)<24))continue
   add(route,f);buses.push(fleet.at(-1))
   if(buses.length>=(eco?2:3))break
  }
 }
 function blocks(c,t){
  if(c===t||abs(c.level-t.level)>2.3)return Infinity
  const dx=t.x-c.x,dz=t.z-c.z,along=dx*c.u+dz*c.w,side=abs(dx*c.w-dz*c.u)
  const dot=abs(t.u*c.u+t.w*c.w),cross=abs(t.u*c.w-t.w*c.u)
  const h=t.bus?5.93:2.14,r=t.bus?1.26:.9
  if(along<=0||side>(c.bus?1.35:1.04)+dot*r+cross*h)return Infinity
  return along-(c.bus?6:2.1)-dot*h-cross*r-1.2
 }
 function step(c,dt,taxi){
  if(c.wait>0){
   c.wait=max(0,c.wait-dt);c.braking=true;c.speed=0
   c.doors=clamp(min((c.dwell||6)-c.wait,c.wait)*1.8,0,1)
   return
  }
  const {route,f}=c,stop=route.calls[c.next],end=route.length-f
  if(end<7){
   if(c.ridden){c.terminal=true;c.speed=0;c.wait=c.dwell=8;return}
   c.retire=true;return
  }
  let gap=min(stop?(stop[0]-f)*c.scale:Infinity,blocks(c,taxi)),limit=10.4
  const look=sample(route,f+10)
  const bend=Math.acos(clamp(c.u*look.u+c.w*look.w,-1,1))
  limit=min(limit,Math.sqrt(19/max(.01,bend)))
  for(const t of fleet)gap=min(gap,blocks(c,t))
  for(let i=at(route,f);i<route.steps.length;i++){
   const {edge,offset,s}=route.steps[i],dist=offset+s.l-f,h=edge[4]
   if(dist>65)break
   if(h&&aspect(h)!==2&&dist-h.back>4)gap=min(gap,dist-h.back-6.4)
   if(dist<15&&route.steps[i+1]){
    const b=route.steps[i+1].s
    if(abs(s.u*b.u+s.v*b.v)<.85)limit=4.2
   }
  }
  const goal=min(limit,Math.sqrt(max(0,4*gap)))
  c.speed+=clamp(goal-c.speed,-5*dt,1.8*dt)
  if(gap<=.05)c.speed=0
  c.braking=goal<c.speed||c.speed<.5
  c.f+=min(max(0,gap),c.speed*dt)/c.scale
  const p=sample(route,c.f)
  const turn=clamp(atan2(c.u*p.w-c.w*p.u,c.u*p.u+c.w*p.w),-.57*dt,.57*dt)
  const yaw=atan2(c.w,c.u)+turn
  Object.assign(c,p,{u:Math.cos(yaw),w:Math.sin(yaw)})
  if(stop&&stop[0]-c.f<.12){
   c.dwell=c.wait=8;c.speed=0;c.next++
  }
 }
 const body=batch(new T.BoxGeometry,1300),glass=batch(new T.BoxGeometry,360,false)
 const rounded=batch(new T.SphereGeometry(1,14,10),36)
 const tyre=batch(new T.CylinderGeometry(1,1,1,18).rotateX(Math.PI/2),60)
 const cable=batch(new T.BoxGeometry,1800,false)
 // Umbra troleibuzului e desenată sub el, ca la mașini. Harta de umbre a soarelui se reface rar
 // (vezi lastShade în game.js), așa că o umbră reală rămânea în urmă și pâlpâia în spatele lui.
 const shade=batch(new T.PlaneGeometry(13.2,3.3).rotateX(-Math.PI/2),16,false)
 shade.material.map=texture(256,64,c=>{
  c.shadowColor='rgba(0,0,0,.72)';c.shadowBlur=9;c.shadowOffsetX=1000
  c.fillRect(18-1000,15,220,34)
 })
 Object.assign(shade.material,{transparent:true,depthWrite:false})
 rolling.push(body,glass,tyre,cable,rounded,shade)
 body.material.roughness=.43
 const signs=[],axis=new T.Vector3(0,1,0),dir=new T.Vector3(),rod=new T.Object3D()
 let signIndex=0,cachedWires=null,cachedEco=null,cableCount=0
 const poles=new Set()
 function support(X,Z,r,level){
  const key=Math.round(X*4)+','+Math.round(Z*4)
  if(!poles.has(key)){pole(X,Z,r,undefined,level);poles.add(key)}
 }
 function sign(text,f,y,r,width,height,angle,stop=false){
  let m=signs[signIndex++]
  if(!m){
   const map=texture(512,80,()=>{})
   m=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map,side:T.DoubleSide}))
   m.matrixAutoUpdate=false;flow.add(m);signs.push(m)
  }
  if(m.name!==text){
   const map=m.material.map,g=map.image.getContext('2d')
   g.fillStyle=stop?'#135697':'#100f11';g.fillRect(0,0,512,80)
   g.textBaseline='middle';g.fillStyle=stop?'white':'#ffb631'
   const [num,dest]=text.split('|')
   g.font='900 74px Arial';g.fillText(num,10,44,96)
   g.font='bold 47px Arial';g.fillText(dest.toUpperCase(),stop?14:118,43,stop?484:380)
   map.needsUpdate=true;m.name=text
  }
  m.visible=true;part.position.set(f,y,r);part.rotation.y=angle;part.scale.set(width,height,1);part.updateMatrix()
  m.matrix.multiplyMatrices(pose.matrix,part.matrix);m.matrixWorldNeedsUpdate=true;part.rotation.y=0
 }
 const box=(k,...args)=>detail(k,...args,body)
 const light=(k,...args)=>detail(k,...args,glass)
 function line(a,b,width=.045,color=0x292d32){
  if(cable.count>=1800)return
  dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2])
  rod.position.set(...a).addScaledVector(dir,.5);rod.scale.set(width,dir.length(),width)
  rod.quaternion.setFromUnitVectors(axis,dir.normalize());rod.updateMatrix()
  cable.setMatrixAt(cable.count,rod.matrix);cable.setColorAt(cable.count++,ink.setHex(color))
 }
 const ink=new T.Color()
 function wire(p,r){if(boulevard(p.edge[2]))r+=6.05-lateral(p.edge[2]);const X=p.x-p.w*r,Z=p.z+p.u*r;return [X,H(X,Z)+p.level+6.8,Z]}
 function street(x,z,eco){
  if(salon)salon.visible=false
  signIndex=0
  for(const m of signs)m.visible=false
  if(cachedWires===wires&&cachedEco===eco)cable.count=cableCount
  else{
  cachedWires=wires;cachedEco=eco
  for(const {s,route,offset} of wires){
   if(boulevard(s)&&abs(s.a[0])<310&&abs(s.a[1])<380)continue
   if(close(s,x,z).d>(eco?72:120))continue
   if(s.l>16&&!s.profile){
    for(let d=9;d<s.l;d+=32){
     const x0=s.a[0]+s.u*d,z0=s.a[1]+s.v*d
     if(hypot(x0-x,z0-z)>94)continue
     const edge=s.w/2+1.3,side=route.steps[at(route,offset)].d
     const X=x0-s.v*edge*side,Z=z0+s.u*edge*side
     if(inRoad(X,Z))continue
     support(X,Z,.11,0)
     const y=H(X,Z)
     line([X,y,Z],[X,y+7.25,Z],.11,0x596273)
     const mid=[x0-s.v*side*(lateral(s)-.57),y+7.25,z0+s.u*side*(lateral(s)-.57)]
     line([X,y+7.25,Z],mid,.065)
     line([X,y+6.22,Z],mid,.047)
     const t=raw(route,offset+(side>0?d:s.l-d))
     for(const r of [-.35,.35]){
      const B=wire(t,r)
      line(B,[B[0],y+7.25,B[2]],.036)
     }
    }
   }
   let p=sample(route,offset)
   for(let f=0;f<s.l;f+=18){
    const q=sample(route,offset+min(f+18,s.l))
    for(const side of [-.35,.35])line(wire(p,side),wire(q,side))
    p=q
   }
  }
  cableCount=cable.count
  }
  for(const [id,p] of nearStops){
   if(hypot(p.x-x,p.z-z)>90)continue
   const s=p.edge[2],r=s.w/2-lateral(s)+.8
   const X=p.x-p.w*r,Z=p.z+p.u*r
   if(inRoad(X,Z))continue
   support(X,Z,.1,p.level)
   place(X,H(X,Z)+p.level+.16,Z,p.u,p.w)
   box(0x5c6974,0,1.56,0,.085,3.12,.085)
   box(0x174c98,0,2.88,0,.13,.86,.72)
   light(0xffffff,-.073,2.9,0,.03,.61,.53)
   light(0x16263a,-.096,2.9,0,.03,.44,.38)
   light(0xbde4ec,-.118,2.96,0,.03,.2,.29)
   for(const a of [-1,1])light(0xffffff,-.12,2.76,a*.12,.02,.055,.05)
   box(0x124780,0,2.27,0,.105,.32,1.98)
   sign('|'+names[id],-.061,2.27,0,1.95,.31,-Math.PI/2,true)
  }
 }
 // A single rigid interior shared by all lines. Build the batches only on first boarding.
 let salon
 function buildSalon(){
  const group=new T.Group()
  flow.add(group);group.matrixAutoUpdate=false
  const mesh=(g,n,lit=true)=>{
   const m=batch(g,n,lit)
   group.add(m);return m
  }
  const plastic=new T.BoxGeometry(1,1,1,6,6,6),v=new T.Vector3(),q=new T.Vector3()
  const pos=plastic.attributes.position
  for(let i=0;i<pos.count;i++){
   v.fromBufferAttribute(pos,i);q.copy(v).clampScalar(-.36,.36)
   v.sub(q).setLength(.14).add(q);pos.setXYZ(i,v.x,v.y,v.z)
  }
  plastic.computeVertexNormals()
  const trim=mesh(new T.BoxGeometry,290),seat=mesh(plastic,230),rails=mesh(new T.CylinderGeometry(.5,.5,1,10),140),lamps=mesh(new T.BoxGeometry,50,false)
  const piece=(m,k,f,h,r,L,Y,W,angle=0)=>{
   rod.position.set(f,h,r);rod.rotation.set(0,0,angle);rod.scale.set(L,Y,W);rod.updateMatrix()
   m.setMatrixAt(m.count,rod.matrix);m.setColorAt(m.count++,ink.setHex(k))
  }
  const panel=(...args)=>piece(trim,...args),pad=(...args)=>piece(seat,...args)
  const yellow=0xffbc16,steel=0x9caab5,navy=0x19354c,liner=0xd6dfe2
  const pole=(f,r,y=.43,top=2.8)=>piece(rails,yellow,f,(y+top)/2,r,.041,top-y,.041)
  panel(0x46525b,0,.37,0,11.94,.12,2.48)
  panel(0x64737e,-.62,.432,.2,9.49,.004,.91)
  panel(liner,0,2.88,0,11.94,.16,2.48)
  for(const s of [-1,1]){
   panel(0xebbc48,-.62,.436,.2+s*.449,9.49,.004,.02)
   panel(steel,0,2.78,s*.54,11.8,.05,.22)
   panel(navy,0,2.64,s*1.17,11.9,.35,.17)
   panel(0x899aa6,0,2.7,s*.92,11.9,.2,.34)
   piece(rails,yellow,-.52,2.39,s*.52,.045,10.6,.045,Math.PI/2)
   for(let j=-5;j<=5;j++){
    piece(lamps,0xfffae7,j,2.747,s*.54,.93,.025,.13)
    for(let i=0;i<5;i++)panel(0x405465,j+i*.115,2.595,s*.93,.053,.02,.15)
    if(s<0||![0,5,-5].includes(j)){
     panel(0x263645,j,1.81,s*1.209,.067,1.43,.068)
    }
   }
   for(let f=-5.4;f<4.8;f+=1.6){
    pole(f,s*.52,2.38)
    panel(navy,f+.42,2.265,s*.52,.045,.24,.033)
    pad(yellow,f+.42,2.16,s*.52,.208,.039,.043)
    for(let k of [-1,1])pole(f+.42+k*.086,s*.52,2.05,2.16)
    pad(yellow,f+.42,2.04,s*.52,.208,.038,.043)
   }
  }
  function sill(f,len,r){
   panel(0x71899a,f,.79,r,len,.77,.09)
   panel(navy,f,1.19,r,len,.075,.126)
   panel(navy,f,2.31,r,len,.04,.055)
   panel(steel,f,.49,r,len,.12,.105)
  }
  sill(0,11.93,-1.21)
  for(const [f,len] of [[-5.73,.46],[-2.37,3.38],[2.4,3.29],[5.72,.46]])sill(f,len,1.21)
  panel(navy,-5.91,.86,0,.14,.88,2.48)
  panel(navy,-5.91,2.61,0,.14,.41,2.48)
  for(const k of [-1,1])panel(navy,-5.9,1.83,k*1.17,.16,1.38,.17)
  for(const f of busDoors){
   panel(yellow,f,.44,1.08,1.45,.017,.32)
   panel(0x263440,f,2.57,1.12,1.53,.39,.22)
   for(const k of [-1,1]){
    panel(navy,f+k*.71,1.45,1.19,.08,2.08,.12)
    pole(f+k*.69,.86,.43,2.63)
    pad(navy,f+k*.69,1.36,.86,.085,.19,.09)
    piece(lamps,0xf54226,f+k*.69,1.36,.807,.052,.082,.018)
   }
  }
  function chair(f,r,priority=false){
   const fabric=priority?0xae4147:0x146ea4
   panel(0x394857,f,.635,r,.12,.4,.095)
   pad(navy,f,.84,r,.47,.12,.42)
   pad(fabric,f,.903,r,.42,.092,.393)
   pad(navy,f-.224,1.19,r,.112,.735,.428,.096)
   pad(fabric,f-.167,1.211,r,.08,.56,.387,.096)
   pad(0x34758c,f-.286,1.214,r,.029,.48,.35,.096)
   for(let k of [-1,1])pole(f-.257,r+k*.134,1.51,1.631)
   pad(yellow,f-.257,1.637,r,.047,.045,.304)
  }
  for(const f of seatRows){
   chair(f,-.948);chair(f,-.505)
   if(Math.abs(f)>.9)chair(f,.946,f>2.6)
  }
  for(let i=-2;i<=2;i++)chair(-5.45,i*.455)
  for(const f of [-3.75,-1.22,1.32,3.83])pole(f,-.34)
  panel(navy,4.19,.98,-.6,.085,1.11,1.2)
  pole(4.19,-.036)
  return group
 }
 function render(c,distance,hour){
  const white=0xeaf0f3,blue=0x1768b5,black=0x131e29,window=hour===2?0xa9a895:0x314d60
  const near=distance<74,open=c.struck?0:c.doors,display=c.route.number+'|'+c.route.destination.replace(/^str\. /,'')
  if(c.interior){
   salon??=buildSalon()
   salon.visible=true;salon.matrix.copy(pose.matrix);salon.matrixWorldNeedsUpdate=true
   for(const f of busDoors)for(const k of [-1,1]){
    const center=f+k*(.342+.678*open),r=1.237+.085*open
    for(const j of [-1,1])box(black,center+.312*j,1.4,r,.058,1.95,.049)
    for(const h of [.48,1.08,2.34])box(black,center,h,r,.676,.075,.05)
    box(0x415766,center,.77,r,.66,.54,.04)
    box(0xffbf22,center,1.26,r-.053,.61,.038,.045)
   }
   sign(display,-5.83,2.585,0,1.7,.26,Math.PI/2)
   box(0x252f38,5.81,.88,0,.32,1,2.46)
   box(black,5.61,1.32,-.54,.64,.21,1.23)
   box(0x323d49,5.8,2.65,0,.32,.4,2.48)
   box(black,5.97,1.9,-.15,.06,1.45,.055)
   for(const k of [-1,1]){
    box(black,5.86,1.84,k*1.17,.19,1.95,.15)
    box(black,5.72,2.32,k*1.52,.1,.49,.21)
    box(black,5.73,2.58,k*1.39,.1,.056,.55)
   }
   const oval=(color,f,h,r,L,Y,W)=>detail(color,f,h,r,L,Y,W,rounded)
   oval(0x2d5375,4.74,1.25,-.61,.21,.38,.288)
   oval(0xb98664,4.76,1.58,-.61,.086,.14,.088)
   oval(0xd19b79,4.77,1.72,-.61,.14,.184,.131)
   oval(0x302926,4.75,1.776,-.61,.148,.146,.14)
   for(const k of [-1,1]){
    oval(0xbe8966,4.77,1.71,-.61+k*.131,.028,.044,.022)
    oval(0x284e6e,4.85,1.35,-.61+k*.25,.215,.106,.08)
    oval(0xd19b79,5.12,1.37,-.61+k*.18,.12,.044,.045)
   }
   box(0x202d3b,4.46,1.18,-.61,.15,.65,.56)
   oval(0x233241,4.46,1.51,-.61,.082,.084,.278)
   box(0x1e2833,5.33,1.43,-.07,.2,.26,.38)
   light(0x5495ab,5.22,1.43,-.07,.018,.19,.3)
   for(let j=0;j<6;j++)light(j%3===0?0xff6224:0x9fe5cd,5.47,1.28,.25+j*.065,.02,.035,.04)
   box(0x292f35,5.31,2.38,-.24,.09,.19,.48)
   box(0x778893,5.252,2.38,-.24,.02,.15,.43)
   for(const r of [-.61,.61]){
    part.rotation.x=.22
    box(0x212327,5.95,1.48,r,.03,.035,.91)
    part.rotation.x=0
   }
   sign(display,5.61,2.61,0,1.7,.26,-Math.PI/2)
   return
  }
  if(near)detail(0xffffff,0,.06,0,1,1,1,shade)
  box(white,0,1.64,0,11.86,2.49,2.43)
  box(blue,0,.66,0,11.94,.76,2.48)
  box(black,0,1.98,0,11.98,1.75,2.5)
  box(white,0,2.95,0,11.88,.18,2.46)
  box(0xbfcbd0,-.8,3.19,0,5.6,.33,1.7)
  box(0x737e88,2.9,3.16,0,1.22,.28,1.56)
  for(const side of [-1,1]){
   const r=side*1.257
   box(window,0,2,r,11.76,1.39,.025)
   box(blue,0,1.125,r,11.95,.14,.037)
   box(white,0,.99,r,11.9,.12,.038)
   for(let i=-5;i<=5;i++)box(black,i,2,r*1.014,.078,1.52,.04)
   if(near){
    box(0x658495,0,2.55,r*1.008,11.78,.094,.03)
    box(black,0,2.4,r*1.016,11.82,.05,.04)
    for(let i=-4;i<=4;i+=2){
     box(0x233541,i+.36,1.51,r*1.012,.43,.42,.04)
     box(0x22303d,i+.36,1.82,r*1.012,.22,.24,.05)
    }
    box(black,5.68,2.59,side*1.42,.09,.08,.54)
    box(black,5.68,2.34,side*1.62,.22,.44,.12)
   }
   for(const f of [-3.34,3.04]){
    detail(0x141920,f,.5,side*1.18,.52,.52,.29,tyre)
    detail(0x929eac,f,.5,side*1.337,.312,.312,.05,tyre)
    detail(0x394857,f,.5,side*1.37,.17,.17,.045,tyre)
   }
   box(window,side*6,1.88,0,.04,1.19,2.25)
   box(black,side*5.99,.41,0,.08,.14,2.37)
   box(white,side*6,.99,0,.035,.15,2.4)
   box(0xeee7c6,side*6.045,.64,0,.03,.13,.54)
   sign(display,side*6.025,2.68,0,2.12,.335,side*Math.PI/2)
   for(const k of [-1,1]){
    light(side>0?0xfff6d8:c.braking?0xff2411:0xbc201e,side*6.025,.73,k*.91,.06,.19,.39)
    light(0xff9f22,side*6.025,.55,k*.97,.05,.075,.22)
    light(0xffbd4d,side*5.955,2.95,k*1.08,.04,.06,.12)
   }
  }
  box(black,6.04,1.89,0,.045,1.21,.062)
  for(const f of busDoors){
   box(0x101a22,f,1.51,1.293,1.46,2.4,.045)
   if(open){
    box(0xb7bdbe,f,.4,1.33,1.34,.08,.19)
    for(const s of [-1,1])box(0xffb624,f+s*.54,1.44,1.34,.035,1.98,.04)
   }
   for(const k of [-1,1]){
    const F=f+k*(.35+.63*open)
    box(black,F,1.49,1.353,.69,2.34,.062)
    box(0x435f73,F,1.62,1.395,.55,1.94,.03)
    box(0xbac7cd,F,1.5,1.416,.027,2.19,.027)
   }
  }
  if(near){
   sign(display,1.94,2.54,1.31,2,.34,0)
   box(0x112330,-6.045,1.31,0,.05,.38,2.29)
   for(let i=0;i<5;i++)box(0x46535c,-6.08,1.16+i*.073,0,.035,.028,2.15)
   box(0xe4eeef,-6.025,.87,0,.04,.12,2.32)
   for(const k of [-1,1]){
    box(0x18202d,-6.064,1.99,k*.67,.04,.96,.06)
    box(0x2d3f52,-6.08,2.19,k*.41,.05,.51,.042)
    light(0xff9a22,-6,2.86,k*1.08,.04,.075,.18)
   }
   light(c.braking?0xff3222:0x891714,-6.02,2.9,0,.038,.058,.85)
   sign('|RTEC   •   '+(3100+c.route.number),-6.066,1.7,0,1.05,.19,-Math.PI/2,true)
   for(let i=0;i<11;i++)box(0x5e7181,-2+i*.33,3.2,.856,.16,.17,.02)
  }
  for(const side of [-1,1]){
   const r=side*.35
   const base=[c.x-c.w*r,H(c.x,c.z)+c.level+3.54,c.z+c.u*r]
   const tip=wire(sample(c.route,c.f-5.3),r)
   if(c.struck)tip.splice(0,3,base[0]-5*c.u,base[1]+.3,base[2]-5*c.w)
   line(base,tip,.08,0x354153)
   box(0x25394a,0,3.36,r,1.1,.28,.21)
  }
  if(open&&near){
   const progress=clamp((c.dwell-.62-c.wait)/4.3,0,1)
   for(const k of [-1,1]){
    const f=k>0?.04:4.76,r=1+3.1*(k>0?progress:1-progress)
    if(r<1.38)continue
    const p={x:c.x+c.u*f-c.w*r,z:c.z+c.w*f+c.u*r,u:-c.w*k,w:c.u*k,step:progress*14,coat:k>0?0x9a4f3d:0x327978,skin:0xe1b38c,hair:0x362624,height:c.level}
    if(!excludeTaxi(p,p.x,p.z,true))drawPerson(p)
   }
  }
 }
 return {demos,spawn,step,render,street,blocks,names,hide(){if(salon)salon.visible=false;for(const m of signs)m.visible=false}}
}
