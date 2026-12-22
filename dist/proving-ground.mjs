// The Poligon as data: one list of zones, and from it the pavement, the grip, the shape of the road and
// the kerbs. The physics, the sound and the picture (course.mjs) all read this file, so what is seen
// under a wheel is always what the wheel stands on. Pure. Metres; x from `origin`, + z = to the right.
import {origin,ROAD} from './road-texture.mjs'
const {abs,min,max,hypot,cos,sin,PI,floor}=Math
const step=(a,b,v)=>{const t=min(1,max(0,(v-a)/(b-a)));return t*t*(3-2*t)}
/** n = number on the signs. start = where the car is put. say = what to do, on the sign. */
export const ZONES=[
 {id:'accel',n:'01',name:'Accelerație',z:0,say:'PLEACĂ DE PE LOC · 0–100'},
 {id:'brake',n:'02',name:'Frânare',z:272,say:'FRÂNEAZĂ LA LINIA ROȘIE'},
 {id:'slalom',n:'03',name:'Slalom',z:32,say:'STÂNGA – DREAPTA PRINTRE CONURI'},
 {id:'skidpad',n:'04',name:'Cerc cu rază constantă',z:740,x:200,start:[200,694],say:'ȚINE CERCUL ȘI CREȘTE VITEZA'},
 {id:'circuit',n:'05',name:'Circuit de manevrabilitate',z:128,say:'URMEAZĂ SĂGEȚILE'},
 {id:'suspension',n:'06',name:'Suspensie',z:96,say:'VALURI · 40–70 KM/H'},
 {id:'bumps',n:'07',name:'Limitatoare de viteză',z:304,say:'3 · 5 · 7 · 10 CM'},
 {id:'kerbs',n:'08',name:'Borduri',z:336,start:[0,340],say:'STÂNGA ROTUNJITE · DREAPTA CU MUCHIE'},
 {id:'worn',n:'09',name:'Asfalt degradat',z:368,say:'GROPI, PETICE, CRĂPĂTURI'},
 {id:'paving',n:'10',name:'Pavaj',z:400,say:'PIATRĂ CUBICĂ'},
 {id:'gravel',n:'11',name:'Pietriș',z:432,say:'ADERENȚĂ MICĂ, DRUM MOALE'},
 {id:'wet',n:'12',name:'Asfalt ud',z:464,say:'FRÂNEAZĂ PE ZONA UDĂ'},
 {id:'winter',n:'13',name:'Zăpadă și gheață',z:496,say:'ÎNTÂI ZĂPADĂ, APOI GHEAȚĂ'},
 {id:'split',n:'14',name:'Aderență diferită stânga / dreapta',z:528,say:'STÂNGA USCAT · DREAPTA GHEAȚĂ'},
 {id:'hill',n:'15',name:'Pornire în rampă',z:560,say:'OPREȘTE PE RAMPĂ, APOI PLEACĂ'},
 {id:'speed',n:'16',name:'Linie dreaptă de viteză',z:620,start:[-50,620],say:'3 KM · 180 KM/H'},
 {id:'jump',n:'A',name:'Rampă și aterizare',z:64,say:'ȚINE CENTRUL RAMPEI'},
 {id:'reference',n:'B',name:'Drum de referință',z:ROAD.z,say:'TOATE DENIVELĂRILE LA RÂND'}
]
export const zone=id=>ZONES.find(z=>z.id===id)
const Z=Object.fromEntries(ZONES.map(z=>[z.id,z.z]))
/** Asphalt south of the old circuit, as rectangles [from x, to x, from z, to z]. */
export const SOUTH=[
 ...['brake','bumps','kerbs','worn','paving','gravel','wet','winter','split','hill'].map(id=>[-24,424,Z[id]-8.5,Z[id]+8.5]),
 [-44,-24,Z.brake-8.5,Z.speed+11],[424,444,Z.brake-8.5,Z.speed+11],[-70,3330,Z.speed-11,Z.speed+11],[188,212,Z.speed+11,Z.skidpad-70]
]
export const SKIDPAD={x:200,z:Z.skidpad,r:76,rings:[30,46,62]}
/** Other ground laid over the asphalt. Exactly these rectangles are drawn, felt and heard. */
export const PATCHES=[
 {zone:'paving',surface:'paving',x0:60,x1:320,z0:Z.paving-8,z1:Z.paving+8,name:'PAVAJ'},
 {zone:'gravel',surface:'gravel',x0:60,x1:320,z0:Z.gravel-8,z1:Z.gravel+8,name:'PIETRIȘ'},
 {zone:'wet',surface:'wetAsphalt',x0:110,x1:320,z0:Z.wet-8,z1:Z.wet+8,name:'UD'},
 {zone:'winter',surface:'packedSnow',x0:60,x1:190,z0:Z.winter-8,z1:Z.winter+8,name:'ZĂPADĂ'},
 {zone:'winter',surface:'ice',x0:210,x1:340,z0:Z.winter-8,z1:Z.winter+8,name:'GHEAȚĂ'},
 {zone:'split',surface:'ice',x0:110,x1:320,z0:Z.split,z1:Z.split+8,name:'GHEAȚĂ · DREAPTA'}
]
export function groundAt(X,z){
 const x=X-origin
 if(z<Z.brake-9||z>Z.split+9)return undefined
 for(const p of PATCHES)if(x>=p.x0&&x<=p.x1&&z>=p.z0&&z<=p.z1)return p.surface
}
export function southPaved(X,z){
 const x=X-origin
 if(z<Z.brake-9)return false
 for(const [a,b,c,d] of SOUTH)if(x>=a&&x<=b&&z>=c&&z<=d)return true
 return hypot(x-SKIDPAD.x,z-SKIDPAD.z)<=SKIDPAD.r
}
/** The hill, in the two-metre lattice of the ground: 12 % up, a landing, 20 % up, a landing, and down. */
export const HILL=[[40,0],[80,4.8],[96,4.8],[118,9.2],[136,9.2],[206,0]]
export function hillHeight(x,z){
 const side=min(1,max(0,(14-abs(z-Z.hill))/4))
 if(!side||x<=40||x>=206)return 0
 for(let i=1;i<HILL.length;i++)if(x<=HILL[i][0]){const [a,p]=HILL[i-1],[b,q]=HILL[i];return side*(p+(q-p)*(x-a)/(b-a))}
 return 0
}
/** Speed bumps: x of the middle, height, half length, flat half length. */
export const HUMPS=[[60,.03,.45,0],[110,.05,.6,0],[160,.07,.9,0],[215,.10,3.4,2]]
const hash=(i,j)=>{const s=sin(i*127.1+j*311.7)*43758.5453;return s-floor(s)}
const noise=(x,z)=>{const i=floor(x),j=floor(z),u=x-i,v=z-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return 2*((1-b)*((1-a)*hash(i,j)+a*hash(i+1,j))+b*((1-a)*hash(i,j+1)+a*hash(i+1,j+1)))-1}
/** Potholes [x, z from the middle, radius, depth] of the worn lane; +depth = a raised patch. */
export const HOLES=[[70,.8,.55,-.030],[82,-.8,.65,-.035],[96,.8,.8,-.045],[112,-.7,.6,-.030],[126,.9,1.4,.022],[140,-.9,1.4,.022],[156,.8,.7,-.050],[170,-.8,.7,-.050],[190,0,2.2,.028],[210,.8,.6,-.035],[216,-.8,.6,-.035],[222,.8,.6,-.035],[240,0,1.6,.025]]
export const WORN={from:56,to:290}
/** Fine shape above the lattice, metres: what the suspension feels. */
export function fineHeight(X,z){
 const x=X-origin
 if(abs(z-Z.bumps)<=8){for(const [c,h,half,flat] of HUMPS){const d=abs(x-c);if(d<half)return d<=flat?h:h*(.5+.5*cos(PI*(d-flat)/(half-flat)))}return 0}
 if(abs(z-Z.worn)<=8&&x>WORN.from&&x<WORN.to){
  const q=z-Z.worn,edge=step(WORN.from,WORN.from+4,x)*(1-step(WORN.to-4,WORN.to,x))
  let h=.006*noise(x/1.7,q/1.3)+.0035*noise(x/.6+31,q/.7)
  for(const [a,b,r,depth] of HOLES){const d=hypot(x-a,q-b);if(d<r)h+=depth*(1-step(.55*r,r,d))}
  return h*edge
 }
 if(abs(z-Z.paving)<=8&&x>=60&&x<=320)return .0045*noise(x/.42,z/.42)+.004*noise(x/2.6+7,z/2.1)
 if(abs(z-Z.gravel)<=8&&x>=60&&x<=320)return .006*noise(x/.7+3,z/.7)+.006*noise(x/3.1,z/2.4+5)
 return 0
}
// --- kerbs: solid, with the same mesh for the wheels, the bumper and the eye ---------------------------
/** Four heights; left of the middle with a rounded edge, right with a sharp one. A strip of road
 *  stays free between them. Then a long pavement edge to climb sideways. */
export const KERBS=[5,10,15,20].flatMap((cm,i)=>[
 {cm,round:false,x0:60+45*i,x1:68+45*i,z0:Z.kerbs+1.2,z1:Z.kerbs+7},
 {cm,round:true,x0:60+45*i,x1:68+45*i,z0:Z.kerbs-7,z1:Z.kerbs-1.2}
]).concat([{cm:12,round:true,long:true,x0:260,x1:340,z0:Z.kerbs+4.5,z1:Z.kerbs+8}])
/** Solid mesh of one kerb, in its own frame (corner x0, z0, road level). Edges rounded across the way. */
export function kerbMesh(k){
 const h=k.cm/100,L=k.x1-k.x0,W=k.z1-k.z0,r=k.round?min(h*.92,.09):0,P=[],I=[]
 // Rings of a rectangle that shrinks as it rises: vertical face, quarter round, flat top.
 const rings=[[0,-.06],[0,h-r]];if(r)for(let i=1;i<=6;i++){const t=i*PI/12;rings.push([r*(1-cos(t)),h-r+r*sin(t)])}
 for(const [inset,y] of rings)P.push(inset,y,inset, L-inset,y,inset, L-inset,y,W-inset, inset,y,W-inset)
 for(let n=0;n<rings.length-1;n++)for(let j=0;j<4;j++){const a=4*n+j,b=4*n+(j+1)%4,c=a+4,d=b+4;I.push(a,c,b, b,c,d)}
 const t=4*(rings.length-1);I.push(t,t+2,t+1, t,t+3,t+2)
 return {positions:new Float32Array(P),indices:I}
}
const solids=KERBS.map((k,i)=>({key:'kerb-'+i,label:'Bordură '+k.cm+' cm',...kerbMesh(k),x:origin+k.x0,y:.16,z:k.z0}))
/** Kerbs close to a point, for the physics. */
export const kerbsNear=(X,z)=>abs(z-Z.kerbs)>40||X<origin-60||X>origin+440?[]:solids
/** The whole area a car may use. */
export const inPoligon=(X,z)=>{const x=X-origin;return x>-90&&x<490&&z>-35&&z<830||x>-90&&x<3360&&abs(z-Z.speed)<22}
