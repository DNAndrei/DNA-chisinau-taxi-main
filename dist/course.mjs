import * as T from './three.module.min.js'
import {origin,ROAD,PARTS,JOINTS,COVERS,kerbHeight,roadSurface,roughAt as roadShape} from './road-texture.mjs'
import {ZONES,SOUTH,SKIDPAD,PATCHES,KERBS,HUMPS,HOLES,WORN,zone,groundAt,southPaved,hillHeight,fineHeight,kerbMesh} from './proving-ground.mjs'
export {origin}
/** Every zone of the Poligon in the order of the signs: [title, z, id, x]. */
export const lanes=ZONES.map(z=>[z.n+' · '+z.name,z.start?z.start[1]:z.z,z.id,z.start?z.start[0]:0])
export function height(X,z){
 const x=X-origin
 const width=center=>Math.min(1,Math.max(0,(10-Math.abs(z-center))/4))
 const ramp=Math.max(0,Math.min((x-100)*.18,(122-x)*.48))
 const bumps=x>=60&&x<=180?.15*Math.sin((x-60)*Math.PI/8)**2:0
 return width(64)*ramp+width(96)*bumps+kerbHeight(x,z)+hillHeight(x,z)
}
export function paved(X,z){
 const d=Math.hypot(X-origin-Math.max(12,Math.min(390,X-origin)),z-64)
 if(z>240)return southPaved(X,z)
 if(Math.abs(z-ROAD.z)<10&&X-origin>ROAD.from&&X-origin<ROAD.to)return true
 return d<76&&(d>52||Math.abs(z-32)<10||Math.abs(z-64)<10||Math.abs(z-96)<10||X-origin<40||X-origin>366)
}
/** What lies on the asphalt here, or undefined. */
export const padSurface=(X,z)=>roadSurface(X,z)||groundAt(X,z)
/** Fine shape of the road, for the suspension. */
export const roughAt=(X,z)=>z>240?fineHeight(X,z):roadShape(X,z)
/** Small seamless pictures of the grounds, 2 m wide. Drawn once, when the Poligon opens. */
function groundPicture(kind){
 const c=document.createElement('canvas');c.width=c.height=256
 const p=c.getContext('2d');let s=91;const r=()=>(s=s*16807%2147483647)/2147483647
 const fill=v=>{p.fillStyle=v;p.fillRect(0,0,256,256)}
 const dots=(n,size,tone)=>{for(let i=0;i<n;i++){const x=r()*256,y=r()*256,d=size*(.5+r());p.fillStyle=tone(r());for(const a of [0,-256])for(const b of [0,-256]){p.beginPath();p.ellipse(x+a,y+b,d,d*(.6+.4*r()),r()*3,0,7);p.fill()}}}
 if(kind==='paving'){fill('#3f3d3b');for(let j=0;j<16;j++)for(let i=0;i<16;i++){const g=105+r()*55|0;p.fillStyle=`rgb(${g+6},${g},${g-7})`;p.beginPath();p.roundRect(i*16+(j&1)*8-(i===15&&j&1?0:0)+1,j*16+1,14,14,4);p.fill();if(j&1&&i===15){p.beginPath();p.roundRect(-7,j*16+1,14,14,4);p.fill()}}}
 if(kind==='gravel'){fill('#7d7263');dots(1500,5,v=>`hsl(${30+v*12} ${8+v*12}% ${34+v*36}%)`)}
 if(kind==='packedSnow'){fill('#e9eff5');dots(240,16,v=>`rgba(${200+v*55|0},${215+v*40|0},${235+v*20|0},.28)`)}
 if(kind==='ice'){fill('#a9d3e6');dots(60,30,v=>`rgba(255,255,255,${.10+v*.12})`);p.strokeStyle='#f2fbffcc';for(let i=0;i<16;i++){p.lineWidth=.6+r()*1.4;let x=r()*256,y=r()*256;p.beginPath();p.moveTo(x,y);for(let k=0;k<5;k++){x+=r()*70-35;y+=r()*70-35;p.lineTo(x,y)}p.stroke()}}
 if(kind==='wetAsphalt'){fill('#1f2a33');dots(900,1.4,v=>`rgba(${90+v*70|0},${110+v*70|0},${125+v*70|0},.35)`);dots(7,38,()=>'rgba(125,160,185,.20)')}
 if(kind==='grass'){fill('#6f8b52');dots(1700,3.4,v=>`hsl(${82+v*22} ${26+v*12}% ${30+v*18}%)`)}
 const map=new T.CanvasTexture(c);map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}
export function course(scene,asphalt){
 const root=new T.Group();scene.add(root);root.position.x=origin
 const white=0xf5f2dd,yellow=0xffc229,red=0xe34c38,dark=0x203342,green=0x24827b
 const cube=new T.BoxGeometry(),cone=new T.CylinderGeometry(.055,.245,.78,9),leaf=new T.IcosahedronGeometry(1,0)
 const batches=new Map(),tmp=new T.Object3D()
 function box(x,y,z,l,h,w,c,r=0,g=cube){
  if(!batches.has(g))batches.set(g,[])
  tmp.position.set(x,y,z);tmp.scale.set(l,h,w);tmp.rotation.y=r;tmp.updateMatrix()
  batches.get(g).push([tmp.matrix.clone(),new T.Color(c)])
 }
 function plate(w,h,draw){
  const c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*h/w)
  draw(c.getContext('2d'),c.width,c.height)
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  return map
 }
 function board(text,x,z,w,color=dark,y=4.8){
  const map=plate(w,w/6.4,(p,W,H)=>{p.fillStyle='#'+color.toString(16).padStart(6,'0');p.fillRect(0,0,W,H)
   p.fillStyle='#ffcb28';p.fillRect(0,H-12,W,12);p.fillStyle='white';p.font='900 92px Arial';p.textAlign='center';p.fillText(text,W/2,111,W-79)})
  const o=new T.Mesh(new T.PlaneGeometry(w,w/6.4),new T.MeshBasicMaterial({map}))
  const base=height(origin+x,z)
  o.position.set(x,base+y,z);o.rotation.y=-Math.PI/2;root.add(o)
  box(x+.11,base+y,z,.2,w/6.4,w,dark)
  for(const s of [-1,1])box(x+.1,base+y/2,z+s*(w/2-.2),.2,y,.2,dark)
 }
 /** The gate of a zone: number, name, and what to do there. */
 function gate(q){
  const x=(q.start?q.start[0]:0)+14,z=q.id==='skidpad'?q.start[1]:q.z,w=15,h=3.3
  const map=plate(w,h,(p,W,H)=>{p.fillStyle='#142332';p.fillRect(0,0,W,H);p.fillStyle='#ffca28';p.fillRect(0,0,210,H)
   p.fillStyle='#142332';p.font='900 '+(q.n.length>1?150:170)+'px Arial';p.textAlign='center';p.fillText(q.n,105,H*.74,190)
   p.textAlign='left';p.fillStyle='white';p.font='900 78px Arial';p.fillText(q.name.toUpperCase(),240,H*.47,W-270)
   p.fillStyle='#ffca28';p.font='700 46px Arial';p.fillText(q.say,240,H*.80,W-270)})
  const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));o.position.set(x,5.6,z);o.rotation.y=-Math.PI/2;root.add(o)
  box(x+.11,5.6,z,.2,h,w,dark);for(const s of [-1,1])box(x+.1,2.8,z+s*7.3,.2,5.6,.2,dark)
 }
 /** Letters on the road, read by a driver heading east. An arrow is drawn, not typed. */
 function paint(text,x,z,w,h,color='#f5f2dd',arrow=0){
  const map=plate(w,h,(p,W,H)=>{p.clearRect(0,0,W,H);p.fillStyle=color
   if(arrow){p.translate(W/2,H/2);p.scale(1,1);p.rotate(arrow-1);p.beginPath();const u=Math.min(W,H)/2;for(const [i,j] of [[0,-.95],[.55,-.2],[.18,-.2],[.18,.95],[-.18,.95],[-.18,-.2],[-.55,-.2]])p.lineTo(i*u,j*u);p.fill();return}
   p.font='900 '+Math.round(H*.86)+'px Arial';p.textAlign='center';p.textBaseline='middle';p.fillText(text,W/2,H*.54,W*.98)})
  const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-6}))
  o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(0,0,1),new T.Vector3(1,0,0),new T.Vector3(0,1,0)))
  o.position.set(x,.172,z);root.add(o)
 }
 const grassMap=groundPicture('grass')
 // Same two-metre lattice as the physics heightfield.
 const g=new T.PlaneGeometry(576,256,288,128).rotateX(-Math.PI/2).translate(200,0,96)
 const p=g.attributes.position
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i)
  p.setY(i,height(origin+x,z)+(x>=68&&x<=264&&Math.abs(z-ROAD.z)<=6?.05:.15)) // room for the fine road below
  g.attributes.uv.setXY(i,x/7,z/7)
 }
 g.computeVertexNormals()
 // The same test that decides the grip decides the picture: asphalt where paved(), grass elsewhere.
 {
  const W=2048,H=1024,c=document.createElement('canvas');c.width=W;c.height=H
  const d=c.getContext('2d'),image=d.createImageData(W,H)
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){const n=(j*W+i)*4;image.data[n]=image.data[n+1]=image.data[n+2]=paved(origin-88+(i+.5)*576/W,-32+(j+.5)*256/H)?255:0;image.data[n+3]=255}
  d.putImageData(image,0,0)
  const mask=new T.CanvasTexture(c);mask.flipY=false;mask.channel=1
  const at=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){at[2*i]=(p.getX(i)+88)/576;at[2*i+1]=(p.getZ(i)+32)/256}
  g.setAttribute('uv1',new T.BufferAttribute(at,2))
  const lawn=new T.Mesh(g,new T.MeshLambertMaterial({map:grassMap}));lawn.receiveShadow=true;root.add(lawn)
  const base=new T.Mesh(g,new T.MeshLambertMaterial({map:asphalt,alphaMap:mask,alphaTest:.5,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));base.receiveShadow=true;root.add(base)
 }
 box(1500,-.1,400,4400,.3,1700,0x7d9560)
 const arc=(t,r)=>[t<0?12+r*Math.sin(t):390+r*Math.sin(t),64-r*Math.cos(t)]
 for(const side of [-1,1]){
  for(let i=0;i<80;i++){
   const t=side*(i+.5)*Math.PI/80
   if(i%4===0){
    const [x,z]=arc(t,64)
    box(x,.183,z,3,.02,.22,white,-t)
   }
   for(const r of [54,74]){
    const [x,z]=arc(t,r)
    box(x,.19,z,r*.041,.06,1.3,i%2?white:red,-t)
   }
  }
  for(let i=0;i<143;i++){
   const x=-84+i*4
   box(x,.65,side<0?-30:222,4,1,.6,i%4<2?white:red)
   if(i%4===0){
    box(x,4,side<0?-41:233,.55,8,.55,0x584337)
    box(x,8,side<0?-41:233,4,5+i%3,4,i%8?0x47754c:0x305b3f,0,leaf)
   }
  }
  for(let i=-7;i<=55;i++)box(200+side*286,.67,4*i,1,1.1,4,dark)
 }
 for(const q of ZONES)gate(q)
 for(const z of [0,32,64,96,128,ROAD.z]){
  for(let i=0;i<22;i++)for(let row=0;row<2;row++)box(14+row*.58,.172,z-6.1+i*.58,.58,.02,.58,(row+i)%2?white:dark)
  for(const s of [-1,1]){
   box(202,.173,z+s*8.6,376,.023,.16,white)
   for(let i=0;i<35;i++)box(25+i*10,.18,z+s*7.9,3,.03,.13,yellow)
  }
 }
 for(let i=0;i<12;i++){
  const x=42+i*24
  for(const sign of [-1,1]){
   const z=32+(i%2?3:-3)+sign*3
   box(x,.2,z,.57,.1,.57,dark);box(x,.62,z,1,1,1,0xff6422,0,cone);box(x,.61,z,.34,.11,.34,white)
  }
 }
 for(let i=0;i<6;i++)for(const side of [-1,1]){
  box(372+i*2,.193,128+side*2,3,.04,.5,yellow,Math.PI/4)
  box(34-i*2,.193,side*2,3,.04,.5,yellow,Math.PI/4)
 }
 for(let i=0;i<8;i++)box(100+i*10,.19,0,.28,.04,13,i<5?yellow:red)
 for(const x of [100,200,300])paint(x+' m',x+3,0,5,2.2)
 paint('',30,128,3,5,'#ffc229',1)
 board('FINIȘ',360,32,14,green)
 // The reference road: its fine shape is drawn from the same function the suspension reads.
 {
  const roughAt=roadShape,fine=new T.PlaneGeometry(200,16,1400,32).rotateX(-Math.PI/2).translate(166,0,ROAD.z),q=fine.attributes.position
  for(let i=0;i<q.count;i++){const x=q.getX(i),z=q.getZ(i);q.setY(i,.16+roughAt(origin+x,z));fine.attributes.uv.setXY(i,x/7,z/7)}
  fine.computeVertexNormals()
  const skin=new T.Mesh(fine,new T.MeshLambertMaterial({map:asphalt,color:0xd2d2d6}));skin.receiveShadow=true;root.add(skin)
  for(const j of JOINTS)box(j-.12,.168,ROAD.z,.10,.012,16,0x15181c)
  for(const [x,z] of COVERS){box(x,.148,ROAD.z+z,1.02,.012,1.02,0x4d5358,0,new T.CylinderGeometry(.5,.5,1,20));box(x,.150,ROAD.z+z,.7,.012,.7,0x2f3438,0,new T.CylinderGeometry(.5,.5,1,20))}
  for(let i=0;i<8;i++)box(260,.226,ROAD.z-7+i*2,1.0,.012,1,i%2?white:yellow)
  for(const [from,to,half] of [[280,300,1],[318,338,0]])for(let i=0;i<8;i++){const w=half?7.5:16,z=ROAD.z+(half?4.25:0);box(from+1+(i&1)*(to-from-2),.27,z-w/2+w*(i+.5)/8,.3,.03,w/8,i>>1&1?white:red)}
  for(const p of PARTS){box(p.from,.17,ROAD.z,.14,.02,15,white);board(p.name,p.from+2,ROAD.z-11,9,dark,3.4)}
  box(372,.166,ROAD.z,40,.02,15.4,0x263640)
 }
 for(const x of [105,109,113])for(const s of [-1,1])box(x,height(origin+x,64)+.22,64+s*4,1,.18,1,yellow)
 for(let i=0;i<6;i++){
  const x=65+i*48
  box(x,5,-58,42,10,27,0xabc0ca);box(x,10,-58,44,.65,29,dark)
  for(const s of [-12,0,12])box(x+s,3.8,-44.3,9,7.6,.6,0x486074)
  box(x,8.5,-44,42,.6,.7,i%2?yellow:red)
 }
 south()
 function south(){
  const over=(level,extra)=>new T.MeshLambertMaterial({polygonOffset:true,polygonOffsetFactor:-level,polygonOffsetUnits:-2*level,...extra})
  const tarmac=over(1,{map:asphalt})
  function sheet(x0,x1,z0,z1,material,y=.15,scale=7,cell=0,shape){
   const l=x1-x0,w=z1-z0,o=new T.PlaneGeometry(l,w,cell?Math.ceil(l/cell):1,cell?Math.ceil(w/cell):1).rotateX(-Math.PI/2).translate((x0+x1)/2,0,(z0+z1)/2),a=o.attributes.position
   for(let i=0;i<a.count;i++){const x=a.getX(i),z=a.getZ(i);a.setY(i,y+(shape?shape(origin+x,z):0));o.attributes.uv.setXY(i,x/scale,z/scale)}
   if(shape)o.computeVertexNormals()
   const m=new T.Mesh(o,material);m.receiveShadow=true;root.add(m);return m
  }
  const Z=Object.fromEntries(ZONES.map(q=>[q.id,q.z])),lawn=new T.MeshLambertMaterial({map:grassMap})
  // Grass, with a gap under the worn road, whose holes go below it, and under the hill.
  for(const [a,b,c,d] of [[-90,490,224,Z.worn-8.5],[-90,490,Z.worn+8.5,Z.hill-16],[-90,490,Z.hill+16,Z.speed+22],[490,3360,Z.speed-22,Z.speed+22],[-90,490,Z.speed+22,832],[-90,-24,Z.worn-8.5,Z.worn+8.5],[424,490,Z.worn-8.5,Z.worn+8.5]])sheet(a,b,c,d,lawn,.145,2)
  sheet(-90,490,Z.hill-16,Z.hill+16,lawn,.145,2,2,height)
  for(const [a,b,c,d] of SOUTH){
   if(c===Z.worn-8.5){sheet(a,WORN.from,c,d,tarmac);sheet(WORN.to,b,c,d,tarmac);
    // Holes are darker and patches fresher, from the same numbers that shape them.
    const worn=sheet(WORN.from,WORN.to,c,d,over(1,{map:asphalt,vertexColors:true}),.16,7,.2,fineHeight),at=worn.geometry.attributes.position,tone=new Float32Array(at.count*3)
    for(let i=0;i<at.count;i++){const x=at.getX(i),z=at.getZ(i)-Z.worn;let k=1.12
     for(const [u,v,r,h] of HOLES){const l=Math.hypot(x-u,z-v);if(l<r)k=h<0?.30+.62*Math.max(0,(l/r-.55)/.45):.62}
     tone[3*i]=tone[3*i+1]=tone[3*i+2]=k}
    worn.geometry.setAttribute('color',new T.BufferAttribute(tone,3))}
   else if(c===Z.hill-8.5)sheet(a,b,c,d,tarmac,.15,7,2,height)
   else sheet(a,b,c,d,tarmac)
  }
  const disc=new T.CircleGeometry(SKIDPAD.r,72).rotateX(-Math.PI/2).translate(SKIDPAD.x,.15,SKIDPAD.z),q=disc.attributes.position
  for(let i=0;i<q.count;i++)disc.attributes.uv.setXY(i,q.getX(i)/7,q.getZ(i)/7)
  const pad=new T.Mesh(disc,tarmac);pad.receiveShadow=true;root.add(pad)
  // Other grounds: the rectangles of PATCHES, no more and no less.
  const skins={};for(const p of PATCHES){
   const wet=p.surface==='wetAsphalt'||p.surface==='ice',map=skins[p.surface]??=groundPicture(p.surface)
   const material=wet?new T.MeshPhongMaterial({map,shininess:90,specular:0x8fa6b5,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6}):over(3,{map})
   sheet(p.x0,p.x1,p.z0,p.z1,material,.162,2)
   const mid=(p.z0+p.z1)/2,w=p.z1-p.z0
   box(p.x0,.172,mid,.3,.02,w,yellow);box(p.x1,.172,mid,.3,.02,w,yellow)
   paint(p.name,p.x0-5,mid,Math.min(9,w),2.4,'#ffc229')
   for(const s of p.zone==='split'?[1]:[-1,1])for(let x=p.x0;x<=p.x1;x+=26)box(x,.62,(p.z0+p.z1)/2+s*(w/2+1.1),.14,.95,.14,p.surface==='ice'||p.surface==='packedSnow'?0x4aa3d8:p.surface==='wetAsphalt'?0x2f6fb5:0xc98a3a)
  }
  // Start boxes, edge lines and arrows of every lane.
  for(const id of ['brake','bumps','kerbs','worn','paving','gravel','wet','winter','split','hill']){
   const z=Z[id]
   for(let i=0;i<26;i++)for(let row=0;row<2;row++)box(8+row*.6,.172,z-7.5+i*.6,.6,.02,.6,(row+i)%2?white:dark)
   if(id!=='hill')for(const s of [-1,1])box(200,.173,z+s*8.25,448,.022,.16,white)
   if(id!=='kerbs')paint('',24,z,2.2,5,'#f5f2dd',1);paint(ZONES.find(q=>q.id===id).n,36,z,4.5,3.6)
   box(400,.172,z,.4,.02,16,green)
  }
  // 02: brake at the red line, read the distance on the road.
  box(150,.173,Z.brake,1.2,.022,16.4,red);paint('FRÂNĂ',142,Z.brake,11,3.4,'#ffffff');board('FRÂNEAZĂ LA LINIA ROȘIE',150,Z.brake,16,0xad352d)
  for(let d=10;d<=100;d+=10){box(150+d,.173,Z.brake,d%50?.18:.4,.022,16.4,d%50?white:yellow);for(const s of [-1,1])paint(String(d),151.4+d,Z.brake+s*6.4,2.4,1.5)}
  for(const s of [-1,1])for(let d=0;d<=100;d+=10)box(150+d,.6,Z.brake+s*8.9,.3,.8,.3,d%20?0xff6422:white,0,cone)
  // 04: three circles with their radius.
  SKIDPAD.rings.forEach((r,k)=>{const n=Math.round(r*2.2);for(let i=0;i<n;i++)if(i%4<3||k===1){const t=i*2*Math.PI/n;box(SKIDPAD.x+r*Math.sin(t),.172,SKIDPAD.z-r*Math.cos(t),2*Math.PI*r/n*1.03,.02,k===1?.24:.16,k===1?yellow:white,-t)}
   paint('R '+r+' m',SKIDPAD.x+22,SKIDPAD.z-Math.sqrt(r*r-22*22)-3,6,1.8)})
  for(let i=0;i<48;i++){const t=i*Math.PI/24;if(Math.abs(Math.sin(t))<.2&&Math.cos(t)>0)continue;box(SKIDPAD.x+(SKIDPAD.r+1.5)*Math.sin(t),.62,SKIDPAD.z-(SKIDPAD.r+1.5)*Math.cos(t),1,1,1,i%2?0xff6422:white,0,cone)}
  // 07: the same profile the suspension reads, striped so that its height can be seen.
  const striped=new T.MeshLambertMaterial({map:plate(16,2,(p,W,H)=>{for(let i=0;i<16;i++){p.fillStyle=i%2?'#22262b':'#ffc229';p.fillRect(i*W/16,0,W/16+1,H)}})})
  for(const [x,h,half] of HUMPS){
   const o=new T.PlaneGeometry(2*half,16,Math.max(20,Math.ceil(half*16)),1).rotateX(-Math.PI/2).translate(x,0,Z.bumps),a=o.attributes.position
   for(let i=0;i<a.count;i++){const X=a.getX(i),zz=a.getZ(i);a.setY(i,.164+fineHeight(origin+X,Math.max(Z.bumps-8,Math.min(Z.bumps+8,zz))));o.attributes.uv.setXY(i,(zz-Z.bumps+8)/16,.5)}
   o.computeVertexNormals();const m=new T.Mesh(o,striped);m.receiveShadow=true;root.add(m)
   paint(Math.round(h*100)+' cm',x-half-4,Z.bumps,6,2.2,'#ffc229')
   for(const s of [-1,1]){box(x,1.1,Z.bumps+s*9,.12,2.2,.12,dark);box(x,2.1,Z.bumps+s*9,.1,.8,.8,yellow,0)}
  }
  // 08: solid kerbs, from the mesh the wheels meet.
  const stone=new T.MeshLambertMaterial({color:0xd0cbc0,flatShading:true})
  for(const k of KERBS){
   const m=kerbMesh(k),o=new T.BufferGeometry();o.setAttribute('position',new T.BufferAttribute(m.positions,3));o.setIndex(m.indices);o.computeVertexNormals()
   const seen=new T.Mesh(o,stone);seen.position.set(k.x0,.16,k.z0);seen.receiveShadow=seen.castShadow=true;root.add(seen)
   const mid=(k.z0+k.z1)/2,w=k.z1-k.z0
   // Red and white blocks on the top edge, a hand behind the face, so the height reads from afar.
   if(!k.long){for(let i=0;i<8;i++)box(k.x0+.42,.16+k.cm/100+.004,k.z0+w*(i+.5)/8,.5,.012,w/8-.02,i%2?white:red)
    paint(k.cm+' cm',k.x0-4,mid,5,2.2,'#ffc229');paint(k.round?'ROTUNJITĂ':'MUCHIE',k.x0-7,mid,5.2,1.4)
    box(k.x0-.25,.173,mid,.3,.02,w,yellow)}
   else{for(let i=0;i<40;i++)box(k.x0+2*(i+.5),.16+k.cm/100+.004,k.z0+.25,1.98,.012,.3,i%2?white:red);paint('URCĂ DIN LATERAL · 12 cm',300,Z.kerbs+1.4,14,1.7,'#ffc229')}
  }
  board('MIJLOC: 2 ROȚI  ·  MARGINE: 1 ROATĂ',28,Z.kerbs,16,dark,4.8)
  for(const [x,z,r,d] of HOLES)if(d<0)for(let i=0;i<10;i++){const t=i*Math.PI/5;box(x+(r+.12)*Math.cos(t),.171,Z.worn+z+(r+.12)*Math.sin(t),(r+.12)*.5,.012,.13,yellow,-t)}
  // 14: the line between grip and ice.
  box(215,.174,Z.split,210,.024,.3,red);paint('USCAT',105,Z.split-4,6.5,2.4)
  // 15: how steep it is, and where to stop.
  board('RAMPĂ 12 %',44,Z.hill-13,8,dark,3);board('RAMPĂ 20 %',98,Z.hill-13,8,0xad352d,3)
  for(const x of [66,108])box(x,height(origin+x,Z.hill)+.17,Z.hill,.5,.05,15,x===66?yellow:red)
  // 16: the long straight.
  for(const s of [-1,1])box(1630,.173,Z.speed+s*10.4,3400,.022,.2,white)
  for(let x=-40;x<3320;x+=12)box(x,.172,Z.speed,5,.02,.18,white)
  for(let x=100;x<3300;x+=100)for(const s of [-1,1]){box(x,.55,Z.speed+s*12.5,.16,1.1,.16,white);box(x,.95,Z.speed+s*12.5,.18,.22,.18,red)}
  for(let x=500;x<=3000;x+=500)board(x===2500||x===3000?(x===3000?'STOP · 300 M':'FRÂNEAZĂ · RĂMÂN 800 M'):x+' M',x-50,Z.speed,22,x>2000?0xad352d:dark,6.4)
  box(3345,.8,Z.speed,1.2,1.3,40,red)
 }
 for(const [geo,list] of batches){
  const mesh=new T.InstancedMesh(geo,new T.MeshLambertMaterial(),list.length)
  list.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
  root.add(mesh)
 }
 return root
}
