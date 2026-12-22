// Small shape of the road, below what the 2 m ground lattice can hold: joints, manhole covers, patches,
// low bumps. One function of position, so the suspension, the sound and the picture always agree and the
// same spot always feels the same. Only the reference road of the test track has any for now.
/** Where the test track begins on the map, metres east. */
export const origin=24000
const {abs,min,max,sin,cos,floor,PI,hypot}=Math
const step=(a,b,v)=>{const t=min(1,max(0,(v-a)/(b-a)));return t*t*(3-2*t)}
/** Lane of the reference road, metres. x runs along it from the start line. */
export const ROAD={z:176,half:8,from:-40,to:425}
/** What lies where, in driving order. right = only under the right wheels. */
export const PARTS=[
 {id:'smooth',name:'ASFALT NETED',from:20,to:70},
 {id:'worn',name:'ASFALT UZAT',from:70,to:120},
 {id:'joints',name:'ROSTURI',from:125,to:166},
 {id:'covers',name:'CAPACE DE CANAL',from:172,to:206},
 {id:'bumps',name:'DENIVELĂRI MICI',from:212,to:246},
 {id:'speedbump',name:'LIMITATOR DE VITEZĂ',from:256,to:264},
 {id:'kerb1',name:'BORDURĂ · DREAPTA',from:280,to:300},
 {id:'kerb2',name:'BORDURĂ · AMBELE',from:318,to:338},
 {id:'wet',name:'UD',from:352,to:392}
]
export const partAt=x=>PARTS.find(p=>x>=p.from&&x<=p.to)||null
export const JOINTS=Array.from({length:6},(_,i)=>128+7*i)
export const COVERS=[[178,.78],[189,-.78],[200,.78]]
export const BUMPS=[[216,1],[223,-1],[230,1],[237,-1],[243,0]]
export const KERB=.10 // m, in the ground lattice: height() of course.mjs
const hash=(i,j)=>{const s=sin(i*127.1+j*311.7)*43758.5453;return s-floor(s)}
/** Smooth value noise, -1..1. */
export function noise(x,z){
 const i=floor(x),j=floor(z),u=x-i,v=z-j,a=u*u*(3-2*u),b=v*v*(3-2*v)
 return 2*((1-b)*((1-a)*hash(i,j)+a*hash(i+1,j))+b*((1-a)*hash(i,j+1)+a*hash(i+1,j+1)))-1
}
/** Height in metres above the lattice, already smoothed over the length of a contact patch. */
export function roughAt(X,Z){
 const x=X-origin,z=Z-ROAD.z
 if(x<ROAD.from||x>ROAD.to||abs(z)>ROAD.half)return 0
 if(x>=70&&x<=121){ // worn: long waves, patches and coarse stone
  const edge=step(70,73,x)*(1-step(117,121,x))
  return edge*(.0062*noise(x/1.9,z/1.4)+.0035*noise(x/.62+40,z/.7)+.006*step(.35,.6,noise(x/4.2+9,z/2.2+5)))
 }
 if(x>124&&x<167)for(const j of JOINTS){ // a filled groove with one raised lip
  const d=x-j
  if(abs(d)<.4)return .016*step(-.10,0,d)*(1-step(.06,.38,d))-.007*max(0,1-abs(d+.12)/.12)
 }
 if(x>176&&x<202)for(const [cx,cz] of COVERS){ // sunk by 18 mm
  const d=hypot(x-cx,z-cz)
  if(d<.62)return -.018*(1-step(.34,.62,d))
 }
 if(x>213&&x<246)for(const [bx,side] of BUMPS){
  const d=abs(x-bx)
  if(d<.75&&(!side||z*side>-.15))return .032*(.5+.5*cos(PI*d/.75))*(side?step(-.15,.25,z*side):1)
 }
 if(x>256&&x<264){const d=abs(x-260);if(d<1.9)return .06*(1-step(.55,1.9,d))}
 return 0
}
/** Ground under a point of the reference road, or undefined elsewhere. */
export function roadSurface(X,Z){
 const x=X-origin
 if(abs(Z-ROAD.z)<=ROAD.half&&x>=352&&x<=392)return 'wetAsphalt'
}
/** Kerbs live in the lattice, two metres long: called by height() in course.mjs. */
export function kerbHeight(x,z){
 if(abs(z-ROAD.z)>ROAD.half+4)return 0
 const top=(a,b)=>min(1,max(0,min(x-a,b-x)/2))
 return KERB*max(z-ROAD.z>.5?top(280,300):0,top(318,338))
}
/** Roughness 0..1 for the calm sway of the camera and the texture of the tyre noise. */
export const wear=(X,Z)=>{const x=X-origin;return abs(Z-ROAD.z)<=ROAD.half&&x>70&&x<121?1:0}
