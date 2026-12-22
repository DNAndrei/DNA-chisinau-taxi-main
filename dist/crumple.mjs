import * as T from './three.module.min.js'
const {abs,min,max,sin,cos,hypot,sign}=Math
const fall=t=>t>=1?0:t<=0?1:1-t*t*(3-2*t)

// Split long edges only when the panel is first hit. Shared midpoints preserve
// seams, UVs and paint colours even on the large flat triangles of the doors.
function refine(src){
 const attrs=Object.entries(src.attributes),data=attrs.map(([,a])=>Array.from(a.array))
 const xyz=data[attrs.findIndex(([key])=>key==='position')]
 const mids=new Map(),index=[]
 function split(a,b,c,depth){
  let longest=.12**2,edge=-1
  for(let i=0;i<3;i++){
   const j=3*a,k=3*b,d=(xyz[j]-xyz[k])**2+(xyz[j+1]-xyz[k+1])**2+(xyz[j+2]-xyz[k+2])**2
   if(d>longest){longest=d;edge=i}
   const tmp=a;a=b;b=c;c=tmp
  }
  if(edge<0||depth>=10){index.push(a,b,c);return}
  if(edge===1)[a,b,c]=[b,c,a]
  if(edge===2)[a,b,c]=[c,a,b]
  const key=min(a,b)*1000000+max(a,b)
  let m=mids.get(key)
  if(m===undefined){
   m=xyz.length/3;mids.set(key,m)
   for(let i=0;i<data.length;i++){
    const n=attrs[i][1].itemSize,v=data[i]
    for(let j=0;j<n;j++)v.push((v[a*n+j]+v[b*n+j])*.5)
   }
  }
  split(a,m,c,depth+1);split(m,b,c,depth+1)
 }
 const ids=src.index.array
 for(let i=0;i<ids.length;i+=3)split(ids[i],ids[i+1],ids[i+2],0)
 const g=new T.BufferGeometry()
 attrs.forEach(([key,a],i)=>g.setAttribute(key,new T.Float32BufferAttribute(data[i],a.itemSize)))
 return g.setIndex(index)
}

// Only pristine source buffers are shared. Never retain dents on the template.
const templates=new WeakMap()
function panelCopy(src){
 const attrs=Object.values(src.attributes)
 const previous=templates.get(src)
 if(previous&&previous.index===src.index&&previous.version===src.index.version&&
    previous.attrs.length===attrs.length&&attrs.every((a,i)=>a===previous.attrs[i]&&a.version===previous.versions[i]))
  return previous.geometry.clone()
 const geometry=refine(src)
 templates.set(src,{geometry,index:src.index,version:src.index.version,attrs,versions:attrs.map(a=>a.version)})
 return geometry.clone()
}

// Equivalent to Three's indexed, area-weighted vertex normals. Read packed
// buffers directly instead of constructing vectors for every face.
function updateNormals(g){
 const {position,normal}=g.attributes
 if(!normal||normal.itemSize!==3||position.itemSize!==3||
    !normal.isBufferAttribute||!position.isBufferAttribute||
    !(normal.array instanceof Float32Array)||!(position.array instanceof Float32Array)){
  g.computeVertexNormals()
  return
 }
 const p=position.array,n=normal.array,idx=g.index.array
 n.fill(0)
 for(let i=0;i<idx.length;i+=3){
  const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
  const x=p[c]-p[b],y=p[c+1]-p[b+1],z=p[c+2]-p[b+2]
  const u=p[a]-p[b],v=p[a+1]-p[b+1],w=p[a+2]-p[b+2]
  const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
  n[a]+=nx;n[a+1]+=ny;n[a+2]+=nz
  n[b]+=nx;n[b+1]+=ny;n[b+2]+=nz
  n[c]+=nx;n[c+1]+=ny;n[c+2]+=nz
 }
 for(let i=0;i<n.length;i+=3){
  const x=n[i],y=n[i+1],z=n[i+2]
  const scale=1/(Math.sqrt(x*x+y*y+z*z)||1)
  n[i]=x*scale;n[i+1]=y*scale;n[i+2]=z*scale
 }
 normal.needsUpdate=true
}

export function deformation(hit){
 const e=min(1,hit.energy),end=abs(hit.f)>=abs(hit.r)
 const side=hit.side??(end?hit.r:.86*sign(hit.r))
 const along=hit.along??(end?2.12*sign(hit.f):hit.f*1.6)
 const span=min(end?.9:1.75,(end?hit.width:hit.length)*.5||.12)
 const height=max(.43,min(.92,hit.height??.68))
 const direction=sign(end?along:side)||1
 // The gameplay damage meter saturates. Use measured delta-v (m/s)
 // for residual intrusion beyond that point, never the preset road speed.
 const severe=1-fall(((hit.speed??0)-14)/25)
 const loadScale=e*(1+(end?.86:.32)*severe)
 const radius=.23+.38*e+.14*severe
 return function dent(x,y,z,plastic=false){
  const across=end?x-side:-z-along
  const gap=max(0,abs(across)-span)
  if(gap>=radius||y>1.36)return
  const inward=end?2.22+z*direction:.89-x*direction
  if(inward>1.12)return
  const depth=fall(gap/radius)*fall((inward-.1)/(end?1.02:.58))*fall((abs(y-height)-.19)/.58)
  if(depth<=0)return
  const load=depth*loadScale
  const crease=sin(23*across+9*y+4*inward)*cos(16*y-7*inward)
  // Reinforced sill and central pillar yield less than the door skin.
  const reinforcement=end?0:max(fall(abs(along+.16)/.18),fall((y-.28)/.22))
  const push=load*((plastic?.34:.27)+.032*crease)*(1-.32*reinforcement)
  const fold=load*((plastic?-.016:.013)+.032*crease+(end&&y>.75?.085*sin(min(1,inward)*3.14):0))
  return [end?-.035*load*hit.r:-direction*push,fold,end?direction*push:.035*load*hit.f]
 }
}

export function deformPanel(item,dent){
 const {o,panel}=item
 if(o.userData.mirror||o.userData.glass||!o.geometry.index)return
 const plastic=panel.endsWith('Bumper')
 const geometry=o.geometry
 const p=geometry.attributes.position
 const local=item.rest.lengthSq()>.00001
 // Badges and the bonnet braces have their own transforms.
 if(local){
  const d=dent(item.rest.x,item.rest.y,item.rest.z,plastic)
  if(d)o.position.add(new T.Vector3(...d)).sub(item.rest).clampLength(0,.68).add(item.rest)
  return
 }
 if(!item.original){
  if(!geometry.boundingBox)geometry.computeBoundingBox()
  const box=geometry.boundingBox
  if(box.min.y>1.36)return
  let affected=false
  for(let i=0;i<p.count;i++)if(dent(p.getX(i),p.getY(i),p.getZ(i),plastic)){affected=true;break}
  if(!affected)return
  item.original=geometry
  o.geometry=panel==='core'?geometry.clone():panelCopy(geometry)
  item.base=o.geometry.attributes.position.array.slice()
 }
 const g=o.geometry,pos=g.attributes.position,v=pos.array,base=item.base
 let changed=false
 for(let i=0;i<base.length;i+=3){
  const d=dent(base[i],base[i+1],base[i+2],plastic)
  if(!d)continue
  changed=true
  for(let k=0;k<3;k++){
   const cap=k===1?.19:k===0?.42:plastic?.68:.58
   v[i+k]=base[i+k]+max(-cap,min(cap,v[i+k]-base[i+k]+d[k]))
  }
 }
 if(changed){
  pos.needsUpdate=true
  updateNormals(g);g.computeBoundingSphere()
 }
}

export function restorePanel(item){
 if(item.original){
  item.o.geometry.dispose()
  item.o.geometry=item.original
  delete item.original;delete item.base
 }
 item.o.position.copy(item.rest);item.o.quaternion.copy(item.rotation)
}
