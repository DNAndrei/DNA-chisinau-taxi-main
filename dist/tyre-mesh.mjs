// Round, matt tyres for the taxi. The source model has the right centre but only 16 flat sides,
// 5.8 mm lower than its corners, which looked like a hop when the wheel turned.
const {PI,sin,cos,hypot}=Math
export const TYRE={radius:.3265,bead:.242,segments:80,
 // Outer half of the section: [distance from the middle of the wheel, radius].
 wall:[[.099,.242],[.1125,.252],[.1165,.262],[.1172,.284],[.1140,.302],[.1060,.3155],[.0960,.3225]],
 tread:[[.0960,.3225],[.0800,.3256],[.0400,.3265],[-.0400,.3265],[-.0800,.3256],[-.0960,.3225]],
 material:{color:0xffffff,metalness:0,roughness:.93,envMapIntensity:.1}}
/** Rubber in the source mesh: near-black and outside the rim. */
export const isRubber=(r,g,b)=>r<.03&&g<.03&&b<.04
/** Surfaces of revolution about x. side = 0 tread, ±1 = wall on that side. Pure arrays. */
export function revolve(points,side,segments=TYRE.segments){
 const pos=[],normal=[],uv=[],index=[],n=points.length
 for(let i=0;i<=segments;i++){
  const t=2*PI*i/segments,c=cos(t),s=-sin(t)
  for(let j=0;j<n;j++){
   const [x,r]=points[j],a=points[Math.max(0,j-1)],b=points[Math.min(n-1,j+1)]
   const nx=b[1]-a[1],nr=a[0]-b[0]
   const l=hypot(nx,nr)||1,m=side||1
   pos.push(m*x,r*c,r*s);normal.push(m*nx/l,nr/l*c,nr/l*s)
   uv.push(side<0?1-i/segments:i/segments,side?(r-points[0][1])/(points[n-1][1]-points[0][1]):j/(n-1))
  }
 }
 // Triangles face the way their normals do.
 const face=(a,b,c)=>{
  const at=k=>[pos[3*k],pos[3*k+1],pos[3*k+2]],[p,q,r]=[at(a),at(b),at(c)]
  const u=q.map((v,k)=>v-p[k]),w=r.map((v,k)=>v-p[k])
  const x=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]]
  index.push(a,...(x[0]*normal[3*a]+x[1]*normal[3*a+1]+x[2]*normal[3*a+2]<0?[c,b]:[b,c]))
 }
 for(let i=0;i<segments;i++)for(let j=0;j<n-1;j++){const a=i*n+j;face(a,a+n,a+1);face(a+1,a+n,a+n+1)}
 return {pos,normal,uv,index}
}
/** Sidewall drawing; relief = grey height map instead of colour. */
export function drawSidewall(c,w,h,relief=false){
 const ink=(tone,height)=>relief?`rgb(${height},${height},${height})`:tone
 c.fillStyle=ink('#1b1d1f',96);c.fillRect(0,0,w,h)
 // Top of the picture = tread edge, bottom = rim.
 const ring=(y,t,tone,height)=>{c.fillStyle=ink(tone,height);c.fillRect(0,y*h,w,Math.max(1,t*h))}
 for(let y=.03;y<.17;y+=.024)ring(y,.010,'#141618',60)      // concentric ribs at the shoulder
 ring(.20,.012,'#26292c',150)
 ring(.70,.012,'#26292c',150)
 for(let y=.73;y<.82;y+=.022)ring(y,.009,'#141618',60)
 ring(.85,.085,'#232629',190)                              // rim protector
 ring(.945,.02,'#111315',50)
 c.textBaseline='middle';c.textAlign='center'
 const text=(s,x,y,size,style,tone,height,width)=>{c.font=`${style} ${size*h}px Arial`;c.fillStyle=ink(tone,height);c.fillText(s,x*w,y*h,width*w)}
 for(let k=0;k<2;k++){
  text('PILOT SPORT',.14+k*.5,.45,.34,'italic 900','#5a6066',235,.23)
  text('195/65 R15  91H',.345+k*.5,.38,.17,'bold','#4a4f54',205,.13)
  text('TUBELESS  ·  RADIAL  ·  E11',.345+k*.5,.57,.085,'bold','#3b4044',180,.13)
  // Speed-line flash after the name.
  c.fillStyle=ink('#3a3f44',190)
  for(let q=0;q<6;q++)c.fillRect((.445+k*.5+q*.007)*w,(.32+q*.02)*h,.0035*w,.26*h)
 }
}
export function drawTread(c,w,h,relief=false){
 const ink=(tone,height)=>relief?`rgb(${height},${height},${height})`:tone
 c.fillStyle=ink('#1c1e20',170);c.fillRect(0,0,w,h)
 c.fillStyle=ink('#0b0c0d',20)
 for(const y of [.24,.42,.58,.76])c.fillRect(0,(y-.018)*h,w,.036*h)
 c.strokeStyle=ink('#101213',50);c.lineWidth=w*.02
 for(let x=-1;x<8;x++)for(const [y0,y1,lean] of [[0,.22,.06],[.78,1,-.06],[.44,.56,.04]]){
  c.beginPath();c.moveTo((x/7+.02)*w,y0*h);c.lineTo((x/7+.02+lean)*w,y1*h);c.stroke()
 }
}
/** Shared geometry and materials; `texture(w,h,draw)` makes a CanvasTexture. */
export function createTyres(T,texture){
 const geometry=(points,side)=>{
  const {pos,normal,uv,index}=revolve(points,side),g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index)
  return g
 }
 const make=(draw,w,h,repeat,bumpScale)=>{
  const map=texture(w,h,c=>draw(c,w,h)),bumpMap=texture(w,h,c=>draw(c,w,h,true))
  bumpMap.colorSpace=T.NoColorSpace
  for(const t of [map,bumpMap]){t.repeat.set(repeat,1);t.anisotropy=8}
  return new T.MeshStandardMaterial({...TYRE.material,map,bumpMap,bumpScale})
 }
 const wall=make(drawSidewall,2048,256,1,1.1),tread=make(drawTread,256,256,12,1.6)
 const parts=[[geometry(TYRE.wall,1),wall],[geometry(TYRE.wall,-1),wall],[geometry(TYRE.tread,0),tread]]
 return {wall,tread,
  /** Drops the faceted rubber of a wheel mesh and hangs the round tyre on the same axle. */
  fit(wheel){
   const g=wheel.geometry,col=g.attributes.color,src=g.index.array,keep=[]
   const rubber=i=>isRubber(col.getX(i),col.getY(i),col.getZ(i))
   for(let i=0;i<src.length;i+=3)if(!(rubber(src[i])&&rubber(src[i+1])&&rubber(src[i+2])))keep.push(src[i],src[i+1],src[i+2])
   g.setIndex(keep)
   const group=new T.Group();group.name='tyre'
   for(const [shape,material] of parts){const o=new T.Mesh(shape,material);o.receiveShadow=true;group.add(o)}
   wheel.add(group)
   return group
  },
  /** An optional photograph replaces the drawn sidewall. */
  photo(image){
   const t=new T.Texture(image);t.colorSpace=T.SRGBColorSpace;t.wrapS=T.RepeatWrapping;t.anisotropy=8;t.needsUpdate=true
   wall.map=t;wall.bumpMap=null;wall.needsUpdate=true
  }}
}
