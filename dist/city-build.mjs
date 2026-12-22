import {drawDacia} from './dacia.mjs'
// Construirea unui sector de 200 × 200 m din afara centrului: teren, apă, alei, clădiri, străzi, stâlpi și copaci.
// game.js îl apelează când sectorul intră în raza de încărcare (vezi refreshEast) și îl descarcă cu unloadEast.
// Tot ce vine din game.js trece prin `kit`. Două valori sunt și scrise de aici, deci sunt proprietăți cu getter/setter:
//  - kit.batches: lotul de geometrie curent (pereții apropiați/îndepărtați se scriu în loturi separate pentru LOD);
//  - kit.seed: generatorul aleator e reîncărcat per sector, ca fiecare sector să arate la fel de fiecare dată.
// Ordinea apelurilor rand()/pick() trebuie păstrată, altfel orașul arată altfel.
// Relief (#22): H(x,z), pt(), lift(), bedDepth(), riverDistance(), lakeTile() și shoreline() depind de relief și de albia râului.
const {sin,cos,atan2,min,max,abs,floor,PI}=Math

// Geometriile comune ale copacilor din sectoare. Se creează o singură dată, din game.js, în același loc ca înainte.
export function eastGeometry(T){
 const leaves=new T.IcosahedronGeometry(1,1)
 {
  let p=leaves.attributes.position
  for(let i=0;i<p.count;i++){
  let x=p.getX(i),y=p.getY(i),z=p.getZ(i),w=.97+.1*sin(x*17+y*9+z*13)+.052*cos(z*11-y*27)
  p.setXYZ(i,x*w,y*w,z*w)
  }
  leaves.computeVertexNormals()
 }
 const crown=new T.IcosahedronGeometry(1),tuft=new T.OctahedronGeometry(1),trunk=new T.CylinderGeometry(.7,1,1,5)
 const sharedEast=new T.MeshStandardMaterial({flatShading:true})
 return {leaves,crown,tuft,trunk,sharedEast}
}

export function buildEast(cell,kit){
 const {H,T,airportPlane,ball,bedDepth,bedTile,bridge,broadcastTower,cable,circle,conflictsDeck,crown,cube,customWall,destinations,districtLeaves,districtWall,flat,foliageMaterial,glazing,groundQuad,inRoad,index,innerIsmail,inst,instances,lakeTile,lawn,leafCards,leaves,lift,luminaire,mesh,nearSignal,paintRoad,parkBoard,paving,pick,pole,poly,pt,quad,rand,renderer,riverDistance,road,segment,sharedEast,shoreline,slabSkins,soil,strip,styles,towerStyle,towerWall,tri,trunk,tuft,vieruWall,waterMat}=kit
 const nearWalls=new Map,farWalls=new Map
 const group=new T.Group();group.userData.east=true;group.userData.cx=cell.i*200+100;group.userData.cz=cell.j*200+100
 const saved=kit.seed;kit.seed=1+abs(cell.key*1237)%2147483645
 let x0=cell.i*200,z0=cell.j*200
 for(let i=0;i<20;i++)for(let j=0;j<20;j++){
 let X=x0+i*10,Z=z0+j*10
 if(X>=-950&&X<950&&Z>=-950&&Z<950)continue
 let type=cell.land[j*20+i]
 const channel=riverDistance(X+5,Z+5)<13.2
 if(type==='2'||channel)bedTile(X,Z)
 if(channel&&type!=='2')continue
 if((type==='2'||lakeTile(X-5,Z+5)||lakeTile(X+15,Z+5))&&shoreline(X,Z,type==='2'))continue
 if(type!=='2'){
 groundQuad(type==="1"||type==="3"?lawn:soil,pt([X,Z]),pt([X+10,Z]),pt([X+10,Z+10]),pt([X,Z+10]),type==='3'?0x92ac82:0xffffff)
 continue
 }
 quad(waterMat,pt([X,Z]),pt([X+10,Z]),pt([X+10,Z+10]),pt([X,Z+10]),0x398895)
 }
 for(let s of cell.paths)strip(s,2.1,0,.065,0xe2d3bb,paving)
 for(let [s,water] of cell.water){
 if(water)strip(s,12,0,.052,0x398895,waterMat)
 else{strip(s,2.1,0,.032,0x8f8475);for(let n of [-.7,.7])strip(s,.115,n,.053,0x41434a)}
 }
 if(cell.i===-9&&cell.j===13)broadcastTower()
 if(cell.i===-18&&cell.j===-12){
 let y=H(-3449,-2321)
 for(let x of [-3453,-3445])inst(cube,0x5d4838,x,y+2.3,-2321,.23,5,.23)
 quad(parkBoard,[-3454,y+3.45,-2321],[-3444,y+3.45,-2321],[-3444,y+4.9,-2321],[-3454,y+4.9,-2321],0xffffff)
 }
 group.userData.hit=[]
 if(cell.i===-18&&cell.j===-12)for(let x of [-3453,-3445])pole(x,-2321,.23,group.userData.hit)
 for(let [q,h,kind] of cell.packed?JSON.parse(cell.packed):[]){
 let special=destinations[q[0].join(',')]
 if(special==='plane'){airportPlane();continue}
 if(kind!==6&&kind<20)for(let i=0;i<q.length;i++)index(segment(q[i],q[(i+1)%q.length]),group.userData.hit)
 let roof=max(...q.map(p=>H(...p)))+h
 if(special==='church'){
 let x=1157,z=-4038
 inst(circle,0xffe6b9,x,roof+2,z,3.8,4,3.8)
 inst(ball,0x488887,x,roof+4.3,z,4.2,3.6,4.2)
 inst(circle,0xe1b356,x,roof+8.1,z,.16,3,.16)
 inst(cube,0xe1b356,x,roof+8.8,z,1.4,.15,.15)
 special=null
 }
 let longest=kind>=10?max(...q.map((p,i)=>segment(p,q[(i+1)%q.length]).l)):0
 let style=styles[h>21?pick([0,2,3]):pick([0,1,2,3,4])]
 let tint=new T.Color(pick([0xffedd7,0xf3ebdf,0xe9d2bd,0xefd4ae,0xe2e1d8]))
 poly(q,h>18?0x767778:pick([0x815e52,0x72685b,0x896461]),roof)
 for(let i=0;i<q.length;i++){
 let a=q[i],b=q[(i+1)%q.length],s=segment(a,b),low=min(H(...a),H(...b))-.65
 if(kind>=10){districtWall(s,roof,kind>=20?max(H(...a),H(...b))+4.22:low,kind>=20?kind-10:kind,s.l>longest*.68);continue}
 if(kind===6)low=max(H(...a),H(...b))+4.22
 if(special){customWall(s,roof,low,special);continue}
 else if(kind>0&&kind<6){vieruWall(s,roof,low,h,kind);continue}
 if(kind===7){
 let center=q.reduce((r,p)=>[r[0]+p[0]/q.length,r[1]+p[1]/q.length],[0,0])
 tri(flat,[a[0],roof,a[1]],[b[0],roof,b[1]],[center[0],roof+2.35,center[1]],new T.Color(cell.key%2?0xa35f44:0x55616f).multiplyScalar(.7+.3*abs(s.u)))
 }
 let top=p=>[p[0],roof,p[1]],bottom=p=>[p[0],low,p[1]]
 if(kind===9){
 let levels=Math.round(h/3.2),n=max(1,Math.round(s.l/3.4))
 let at=(t,y,r)=>[a[0]+s.u*t+s.v*r,y,a[1]+s.v*t-s.u*r]
 quad(slabSkins[0],bottom(a),bottom(b),top(b),top(a),0xf4eee3,n*.5,levels)
 for(let j=0;j<n;j++){
 let t=s.l*(j+.5)/n,w=s.l/n*.47
 if(j%3===0)inst(cube,0xeee6d4,...at(t,roof-h/2,.27),w*2,h,.61,-atan2(s.v,s.u))
 else{
 quad(glazing[2],at(t-w,roof-h,.14),at(t+w,roof-h,.14),at(t+w,roof,.14),at(t-w,roof,.14),0x6a8591,1,levels)
 for(let f=1;f<=levels;f++){
 let y=roof-h+f*3.2
 quad(flat,at(t-w,y-1.08,.22),at(t+w,y-1.08,.22),at(t+w,y,.22),at(t-w,y,.22),0xe6e1d4)
 }
 }
 }
 continue
 }
 if(h>=20){
 const regular=kit.batches
 if(renderer.isWebGLRenderer){
 kit.batches=farWalls
 quad(slabSkins[towerStyle(q)%3],bottom(a),bottom(b),top(b),top(a),0xffffff,max(1,Math.round(s.l/6.7)),max(1,Math.round((roof-low)/3.35)))
 kit.batches=nearWalls
 }
 towerWall(s,roof,low,h,towerStyle(q),kind===6)
 kit.batches=regular
 continue
 }
 if(s.l>6&&h>=5){
 const yaw=-atan2(s.v,s.u),X=(a[0]+b[0])/2,Z=(a[1]+b[1])/2
 inst(cube,0x867c72,X,roof-.19,Z,s.l,.29,.45,yaw)
 inst(cube,0xe5d6be,X,roof-.41,Z,s.l,.16,.34,yaw)
 inst(cube,0x82786b,X,low+.56,Z,s.l,1.18,.32,yaw)
 }
 quad(style,bottom(a),bottom(b),top(b),top(a),tint.clone().multiplyScalar(.58+.42*abs(.84*s.v-.53*s.u)),max(1,Math.round(s.l/3.3))/4,max(1,Math.round((roof-low)/3.35)))
 }
 }
 if(cell.i===20&&cell.j===-15){
 // Retail forecourt and low awning beside the market.
 strip(segment([4144,-2890],[4144,-2854]),28,0,.07,0xc0bcb2)
 for(let i=0;i<5;i++)strip(segment([4131+i*3,-2874],[4131+i*3,-2869]),.1,0,.11,0xf3ebdb)
 let y=H(4157,-2853)
 inst(cube,0xc09580,4157,y+1.5,-2853,9,3,7)
 inst(cube,0x843d3b,4157,y+3,-2857,9.5,.35,3.8)
 inst(cube,0x41494b,4157,y+1.7,-2856.6,8,2,.15)
 for(let X of [4153,4161])inst(cube,0x603329,X,y+1.5,-2858,.13,3,.13)
 }
 for(const points of cell.median||[])quad(flat,...points,0x535659)
 for(let s of cell.roads){
 const merge=s.source?.dacia
 if(merge?.pose){drawDacia(merge,kit);continue}
 let w=s.w
 if(s.span)group.userData.span=true
 if(s.profile)bridge(s,group.userData.hit)
 for(let side of [-1,1]){
 if(innerIsmail(s,side)||side===-1&&merge?.shared)continue
 strip(s,1.8,side*(w/2+.86),.083,0xeee9e1,paving,-.5,s.l+.5)
 if(w>=6)strip(s,.19,side*(w/2+.1),.138,0xbcb7ac)
 }
 strip(s,w,0,.15,0xffffff,road,-.55,s.l+.55)
 if(s.type==="service")continue
 paintRoad(s)
 if(s.l<13||s.span||s.profile&&lift(s,s.l/2)>1)continue
 for(let j=8;j<s.l-2;j+=22)for(let side of [-1,1]){
 let off=(w/2+1.23)*side,X=s.a[0]+j*s.u-s.v*off,Z=s.a[1]+j*s.v+s.u*off,Y=H(X,Z)
 if(inRoad(X,Z)||nearSignal(X,Z))continue
 if(w>=8&&side===1){
 if(conflictsDeck(X,Z,1.3,8))continue
 pole(X,Z,.13,group.userData.hit,lift(s,j))
 inst(cube,0x42494d,X,Y+4,Z,.15,8,.15)
 inst(cube,0x42494d,X+s.v,Y+8,Z-s.u,2.3,.14,.15,-atan2(-s.u,s.v))
 luminaire(group.userData.hit,X+2*s.v,Y+7.86,Z-2*s.u,s)
 inst(cube,0xe1dfd2,X+2*s.v,Y+7.86,Z-2*s.u,1.3,.16,.46,-atan2(-s.u,s.v))
 }else if(rand()<.74)tree(X,Z)
 }
 }
 // Crossed foliage cards are merged per streamed cell, including woodland.
 function foliage(X,Z,h,w){
 let angle=X*2+Z*5,variant=floor(abs(angle))%4,y=H(X,Z)
 let tint=new T.Color().setScalar(.85+.21*cos(angle))
 for(let i=0;i<3;i++){
 let a=angle+PI*i/3
 let p=(s,t)=>[X+s*w*cos(a)*1.12+t*.3*sin(a),y+h*(.32+.81*t),Z+s*w*sin(a)*1.12-t*.3*cos(a)]
 quad(foliageMaterial,p(-1,0),p(1,0),p(1,1),p(-1,1),tint)
 let u=kit.batches.get(foliageMaterial)[2],v=leafCards[variant].attributes.uv
 u.length-=12
 for(let j of [2,3,1,2,1,0])u.push(v.getX(j),v.getY(j))
 }
 }
 function tree(X,Z){
 if(bedDepth(X,Z)>.1)return
 let y=H(X,Z),h=7.1+rand()*5,w=h*.34
 if(conflictsDeck(X,Z,w*1.14+.35,h*1.14)){rand();rand();rand();return}
 pole(X,Z,.23,group.userData.hit)
 for(let j=0;j<9;j++){
 let pointAt=t=>pt([X+cos(t)*w*.47,Z+sin(t)*w*.32],.111)
 tri(flat,[X,y+.111,Z],pointAt(j*PI*2/9),pointAt((j+1)*PI*2/9),0x828467)
 }
 inst(circle,0x5d4838,X,y+h*.24,Z,.215,h*.5,.215)
 if(renderer.isWebGLRenderer){
 foliage(X,Z,h,w)
 for(let i=0;i<3;i++){
 let t=X+Z+i*2.094
 cable([X,y+.27*h,Z],[X+cos(t)*w*.55,y+h*.54,Z+sin(t)*w*.55],.144,0x584337)
 }
 rand();rand();rand();return
 }
 inst(leaves,pick([0x537a42,0x517647,0x486642,0x839d55]),X,y+h*.67,Z,w,h*.42,w,rand()*3)
 inst(tuft,0x72954b,X-.65,y+h*.81,Z+.44,w*.85,h*.3,w*.84,rand()*3)
 }
 let localTrees=cell.trees.slice(),canopy=atob(cell.canopy||'')
 for(let i=0;i<canopy.length;i+=2)localTrees.push([x0+canopy.charCodeAt(i),z0+canopy.charCodeAt(i+1),1])
 for(let [X,Z,forest] of localTrees){
 if(inRoad(X,Z))continue
 if(nearSignal(X,Z))continue
 if(!forest){tree(X,Z);continue}
 let y=H(X,Z),h=10+rand()*9,w=3.8+rand()*2.5
 let tint=pick([0x36592d,0x557c38,0x668632,0x456637,0x739449,0x3b693c])
 if(conflictsDeck(X,Z,w*1.14+.35,h*1.14)){rand();rand();rand();continue}
 pole(X,Z,.28,group.userData.hit)
 inst(trunk,0x503b2b,X,y+h*.27,Z,.27,h*.59,.27)
 if(renderer.isWebGLRenderer){
 foliage(X,Z,h,w)
 for(let i=0;i<6;i++){
 let root=a=>pt([X+cos(a)*w*.83,Z+sin(a)*w*.7],.04)
 tri(flat,pt([X,Z],.046),root(i*PI/3),root((i+1)*PI/3),0x526539)
 }
 rand();rand();rand();continue
 }
 inst(crown,tint,X,y+h*.69,Z,w,h*.4,w*.91,rand()*6)
 inst(tuft,pick([0x688d42,0x739746,0x597c36]),X+1.6,y+h*.79,Z-.85,w*.72,h*.33,w*.73,rand()*6)
 }
 for(let [pool,lod] of [[kit.batches,0],[nearWalls,1],[farWalls,2]])for(let [m,[p,c,t]] of pool){
 let g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));if(t.length)g.setAttribute('uv',new T.Float32BufferAttribute(t,2));
 let obj=mesh(g,m===foliageMaterial?districtLeaves:m,group);obj.userData.wallLOD=lod
 if(m===waterMat||m===foliageMaterial||m===lawn||m===soil||m===paving)obj.castShadow=false
 }
 kit.batches.clear()
 for(let [g,list] of instances){let o=new T.InstancedMesh(g,sharedEast,list.length);o.castShadow=true;o.receiveShadow=true;list.forEach(([m,k],i)=>{o.setMatrixAt(i,m);o.setColorAt(i,k)});if(g===tuft||g===trunk&&!renderer.isWebGLRenderer)o.userData.closeTree=true;group.add(o)}
 instances.clear();kit.seed=saved;return group
}
