// Door mirror of the 2012-2015 Prius (ZVW30 facelift): a matt foot on the door skin below the
// glass, an arm that climbs outwards and back, and a wedge-shaped housing.
// Model frame: +x right, y up, +z towards the rear.
import * as T from './three.module.min.js'
const {sin,cos,abs,min,sign,PI}=Math
export const MIRROR={
 foot:[.856,.898,-.622],          // where the arm leaves the door: hinge of the folded mirror
 joint:[.911,.950,-.594],         // where it enters the housing: 40% closer than in build 106
 centre:[.965,1.004,-.572],
 half:[.112,.062],front:.104,back:.034,
 sweep:22*PI/180                  // outer end behind the inner one
}
const FOOT={y:.896,z:-.628,half:[.040,.062],rise:.024} // rounded base on the skin
// Door skin of the model, height to half width, between z -.70 and -.50.
export const skin=y=>y<.84?.870:y<.96?.870-(y-.84)*.62:.796-(y-.96)*.30
const PAINT=[1,.5,.001],MATT=[.022,.023,.026]
function surface(points,faces,colors){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
 if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors.flat(),3))
 g.setIndex(faces.flat());g.computeVertexNormals()
 return g
}
// A low rounded pedestal that grows out of the door skin; no edge stands proud of the metal.
function foot(s){
 const rings=7,n=22,points=[[s*(skin(FOOT.y)+FOOT.rise),FOOT.y,FOOT.z]],faces=[]
 for(let i=1;i<=rings;i++){
  const t=i/rings,out=FOOT.rise*(1-t**2.6)-.006*t**8
  for(let j=0;j<n;j++){
   const q=j/n*2*PI,k=v=>sign(v)*abs(v)**.86 // between an ellipse and a rounded rectangle
   const y=FOOT.y+FOOT.half[0]*t*k(sin(q))*(1-.16*cos(q)),z=FOOT.z+FOOT.half[1]*t*k(cos(q))
   points.push([s*(skin(y)+out),y,z])
   const a=1+(i-1)*n+j,b=1+(i-1)*n+(j+1)%n
   if(i===1)faces.push([0,a,b])
   else faces.push([a-n,a,b],[a-n,b,b-n])
  }
 }
 return surface(points,faces,points.map(()=>MATT))
}
// Short blade with a rounded leading edge and a thin trailing one.
function arm(s){
 const [a,b]=[MIRROR.foot,MIRROR.joint],n=14,rings=8,points=[],faces=[]
 const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)
 for(let i=0;i<rings;i++){
  const t=-.25+1.45*i/(rings-1),flare=1+.30*(t-.4)**2 // widens into the foot and into the housing
  for(let j=0;j<n;j++){
   const q=j/n*2*PI,c=cos(q),w=.040*flare*c,h=.0125*flare*sin(q)*(1-.38*c)
   points.push([s*(a[0]+dx*t-h*dy/len),a[1]+dy*t+h*dx/len,a[2]+(b[2]-a[2])*t+w])
   if(i)faces.push([(i-1)*n+j,i*n+j,i*n+(j+1)%n],[(i-1)*n+j,i*n+(j+1)%n,(i-1)*n+(j+1)%n])
  }
 }
 return surface(points,faces,points.map(()=>MATT))
}
// Swept back: the outer end trails, and the glass turns towards the driver by the same angle.
const SWEEP=[cos(MIRROR.sweep),sin(MIRROR.sweep)]
function sweep(s,x,y,z){
 const [X,Y,Z]=MIRROR.centre
 return [s*(X+x*SWEEP[0]-z*SWEEP[1]),Y+y,Z+z*SWEEP[0]+x*SWEEP[1]]
}
// Unit direction to a point of the shell. Fuller than an ellipsoid, thinner towards the door.
function shell(s,a,b,c,grow=0){
 const {half:[w,h],front,back}=MIRROR
 const full=v=>sign(v)*abs(v)**.82
 return sweep(s,full(a)*(w+grow),full(b)*(h+grow)*(1+.10*a)+.006*a,c<0?c*(front+grow)*(1-.22*b*b)*(1-.24*a):min(full(c)*back,back*.82))
}
function housing(s){
 const rows=18,cols=28,points=[],colors=[],faces=[]
 const at=(i,j)=>{const p=PI*i/rows,q=2*PI*j/cols;return [sin(p)*cos(q),cos(p),sin(p)*sin(q)]}
 for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++)points.push(shell(s,...at(i,j)))
 for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
  const a=i*(cols+1)+j,b=a+cols+1
  faces.push([a,b,a+1],[b,b+1,a+1])
 }
 const smooth=surface(points,faces),g=smooth.toNonIndexed()
 // Painted cap above, matt black tray below, with a clean parting line.
 for(const [k] of faces.entries()){
  const i=Math.floor(k/2/cols),paint=i<11
  for(let v=0;v<3;v++)colors.push(paint?PAINT:MATT)
 }
 g.setAttribute('color',new T.Float32BufferAttribute(colors.flat(),3))
 smooth.dispose();return g
}
// Slightly convex, like the real one, so the reflection sweeps across it instead of staying flat.
function glass(s){
 const {half:[w,h],back}=MIRROR,n=32,rings=3,points=[sweep(s,0,0,back+.006)],faces=[],normals=[]
 const normal=(a,b)=>{
  const x=.30*a,y=.20*b,l=Math.hypot(x,y,1)
  normals.push(s*(x*SWEEP[0]-SWEEP[1])/l,y/l,(SWEEP[0]+x*SWEEP[1])/l)
 }
 normal(0,0)
 for(let i=1;i<=rings;i++)for(let j=0;j<n;j++){
  const q=2*PI*j/n,t=i/rings,k=v=>sign(v)*abs(v)**.82,a=t*k(cos(q)),b=t*k(sin(q))
  points.push(sweep(s,a*w*.88,b*h*.86*(1+.10*a)+.006*a,back+.006-.004*t*t));normal(a,b)
  const p=1+(i-1)*n+j,r=1+(i-1)*n+(j+1)%n
  if(i===1)faces.push([0,p,r])
  else faces.push([p-n,p,r],[p-n,r,r-n])
 }
 const g=surface(points,faces)
 g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 return g
}
function led(s){
 const n=16,points=[],faces=[]
 for(let i=0;i<=n;i++){
  const q=.06+1.22*i/n // from the outer edge towards the nose
  for(const b of [-.10,.02])points.push(shell(s,cos(q),b,-sin(q),.0022))
  if(i){const k=i*2;faces.push([k-2,k-1,k],[k-1,k+1,k])}
 }
 return surface(points,faces)
}
/** side -1 left, 1 right. */
export const mirrorParts=side=>({foot:foot(side),arm:arm(side),housing:housing(side),glass:glass(side),led:led(side)})
