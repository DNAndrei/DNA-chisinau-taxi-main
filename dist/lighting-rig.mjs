// Headlamps: light modes (AUTO / OFF / LOW / HIGH), the ECE beam pattern and its two projectors.
// Everything except createBeams() is pure and runs in Node.
const {min,max,abs,exp,sin,cos,atan2,hypot,PI}=Math
const clamp=(v,a,b)=>min(b,max(a,v))

export const MODES=['auto','off','low','high']
export const MODE_NAMES={auto:'Faruri automate',off:'Faruri oprite',low:'Fază scurtă',high:'Fază lungă'}
// AUTO: main beam above `up` m/s, back to dipped below `down`. Clear road needed for `rise` s.
export const AUTO={up:35/3.6,down:28/3.6,rise:.6,fall:.35,posts:2,reach:120}
export function createLights(){
 // low / high = the outer / inner bulb. on = headlamps switched on or flashing.
 const s={mode:'auto',on:false,low:false,high:false,flash:false}
 let clear=0,lost=0
 return {state:s,
  set(mode){if(MODES.includes(mode)){s.mode=mode;clear=lost=0}},
  cycle(){this.set(MODES[(MODES.indexOf(s.mode)+1)%MODES.length]);return s.mode},
  /** hour: 0 day, 1 dusk, 2 night. vehicle = someone ahead would be dazzled, posts = lit lamp posts ahead. */
  step(dt,{hour=0,speed=0,vehicle=false,posts=0,flash=false,parked=false}={}){
   s.flash=flash&&!parked
   if(s.mode!=='auto'){s.high=s.mode==='high';s.on=s.mode!=='off'}
   else{
    const was=s.high
    s.on=hour>0
    // A vehicle cuts the main beam at once; the other reasons may be brief.
    if(!s.on||vehicle){s.high=false;clear=lost=0}
    else if(hour===2&&posts<=AUTO.posts&&speed>(was?AUTO.down:AUTO.up)){lost=0;if((clear+=dt)>=AUTO.rise)s.high=true}
    else{clear=0;if((lost+=dt)>=AUTO.fall)s.high=false}
   }
   if(parked)s.on=s.high=false
   // Main beam adds the inner bulb to the outer one. A flash lights the inner bulb alone.
   s.low=s.on
   if(s.flash)s.on=s.high=true
   return s
  }}
}
/** Is a point (dx,dz from the car, heading u,w) inside the cone where main beam would dazzle? */
export function inBeam(dx,dz,u,w,reach=AUTO.reach){
 const f=dx*u+dz*w,r=dz*u-dx*w
 return f>2&&f<reach&&abs(r)<2.5+f*.2
}

// Beam coordinates are slopes seen from the lamp: x right, y up (.01 = 1 cm per metre).
// Right-hand traffic: flat and lowered on the left, a 15 degree ramp to a raised step on the right.
export const ECE={drop:-.012,ramp:Math.tan(15*PI/180),step:.07,edge:.004,range:[48,120],half:[17,40]}
export const cutoff=x=>ECE.drop+min(ECE.step,max(0,x)*ECE.ramp)
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)}
/** Relative brightness. Same formula as BEAM_GLSL. */
export function lowBeam(x,y){
 const d=cutoff(x)-y,k=smooth(-ECE.edge,ECE.edge,d),b=max(0,d)
 return k*(exp(-((x-.06)**2)/.17)*(.2+exp(-b/.05))+.2*exp(-x*x/.9-b/.3))+.01*exp(-x*x-y*y)
}
export const highBeam=(x,y)=>1.7*exp(-x*x/.06-((y-.02)**2)/.02)+.55*exp(-x*x/.4-((y-.03)**2)/.09)
export const reach=(d,high)=>{
 const mix=i=>ECE[i][0]+(ECE[i][1]-ECE[i][0])*high
 // Real lamps are weaker towards the bumper, so the road in front of the car is not burnt out.
 return (.3+.7*smooth(2,16,d))*(1-smooth(.6,1,d/mix('range')))/(1+(d/mix('half'))**2)
}
const f=v=>Number(v).toFixed(5)
// Both projectors are ordinary SpotLights, so every lit material receives them: road, kerbs, walls,
// bridges, trees, people and cars. Three fields of the light carry other values here:
// coneCos = minus the sine of the lamp's roll, distance = range, decay = both bulbs, see packBulbs().
// The light sits at the outer bulb; the main beam leaves the inner one, BULB_GAP nearer the grille.
export const BULB_GAP=.099
const FULL=.998
/** side -1 left / 1 right, low 0 or 1, high 0..1 -> one number: sign, 2 if dipped is lit, main share. */
export const packBulbs=(side,low,high)=>side*((low?2:0)+min(FULL,max(.0005,high)))
export function unpackBulbs(v){const m=abs(v),low=m>=2;return {side:v<0?-1:1,low,high:m-(low?2:0)}}
export const BEAM_GLSL=`void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
 light.color=vec3(0.);light.visible=false;
 vec3 ray=geometryPosition-spotLight.position;
 float d=length(ray);
 light.direction=-ray/max(d,.001);
 vec3 axis=-spotLight.direction;
 float along=dot(ray,axis);
 vec3 sky=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
 vec3 right=normalize(cross(axis,sky)),up=cross(right,axis);
 float s=-spotLight.coneCos,c=sqrt(max(0.,1.-s*s));
 float far=max(along,.15),x=dot(ray,right*c-up*s)/far,y=dot(ray,up*c+right*s)/far;
 float bulbs=abs(spotLight.decay),dipped=step(2.,bulbs),high=bulbs-2.*dipped;
 // Same axis, seen from the inner bulb.
 float inner=x+sign(spotLight.decay)*${f(BULB_GAP)}*c/far;
 float cut=${f(ECE.drop)}+min(${f(ECE.step)},max(0.,x)*${f(ECE.ramp)});
 float under=cut-y,b=max(0.,under);
 float soft=max(${f(ECE.edge)},fwidth(under)*.75);
 if(along<.15||d>spotLight.distance||spotLight.color.g<=0.)return;
 float k=smoothstep(-soft,soft,under);
 float low=k*(exp(-(x-.06)*(x-.06)/.17)*(.2+exp(-b/.05))+.2*exp(-x*x/.9-b/.3))+.01*exp(-x*x-y*y);
 float main=1.7*exp(-inner*inner/.06-(y-.02)*(y-.02)/.02)+.55*exp(-inner*inner/.4-(y-.03)*(y-.03)/.09);
 // The lens splits colours along the cut-off: a thin blue-white line.
 float rim=exp(-under*under/(4.*soft*soft))*exp(-x*x/.2)*(1.-high);
 float fall=(.3+.7*smoothstep(2.,16.,d))*(1.-smoothstep(.6,1.,d/spotLight.distance))/(1.+pow(d/mix(${f(ECE.half[0])},${f(ECE.half[1])},high),2.));
 // Outer bulb cool, inner bulb warm.
 light.color=spotLight.color*fall*(dipped*(low+rim*vec3(.10,.2,.42))+high*main*vec3(1.1,1.,.84));
 light.visible=true;
 // A road is lit at a grazing angle that no display can show; tilt the light up a little.
 light.direction=normalize(light.direction+sky*.24);
}`
/** Swap the engine's round spot for the pattern above. Call before any material is compiled. */
export function installBeam(chunks){
 const key='lights_pars_begin',src=chunks[key],start=src.indexOf('void getSpotLightInfo(')
 if(start<0)return false
 let end=src.indexOf('{',start),depth=0
 for(;end<src.length;end++){
  if(src[end]==='{')depth++
  if(src[end]==='}'&&!--depth)break
 }
 chunks[key]=src.slice(0,start)+BEAM_GLSL+src.slice(end+1)
 return true
}
/** Roll of a lamp about its own axis, from its forward and up vectors (y up world). */
export function lampRoll(dir,up){
 const n=hypot(dir.x,dir.z)||1,rx=-dir.z/n,rz=dir.x/n // right = dir x up
 const ux=-rz*dir.y,uy=rz*dir.x-rx*dir.z,uz=rx*dir.y
 return clamp(atan2(up.x*rx+up.z*rz,up.x*ux+up.y*uy+up.z*uz),-1.3,1.3)
}
export function createBeams(T,scene){
 const lights=[0,1].map(()=>{
  const light=new T.SpotLight(0xf4f6ff,0,ECE.range[0],1,0,0)
  scene.add(light,light.target);return light
 })
 return {lights,
  /** index 0 left, 1 right; position = outer bulb; dir and up are world unit vectors. */
  aim(index,position,dir,up,power,high,low=true){
   const light=lights[index]
   light.intensity=power
   if(!power)return
   light.position.copy(position).addScaledVector(dir,.12)
   light.target.position.copy(light.position).addScaledVector(dir,10)
   light.angle=PI/2+lampRoll(dir,up)
   light.decay=packBulbs(index?1:-1,low,high)
   light.distance=ECE.range[0]+(ECE.range[1]-ECE.range[0])*high
  }}
}

/** Supply of one lamp on damaged mounts, 0..1. 3 mounts steady, 2 dips on bumps, 1 bad contact, 0 dead. */
export function createContact(random=Math.random){
 const s={level:1,spark:false}
 let clock=0,next=0,lit=true,dark=0,dip=0,weak=1
 return {state:s,
  reset(){s.level=1;s.spark=false;clock=next=dark=dip=0;lit=true;weak=1},
  step(dt,mounts,bump=0,calm=false){
   s.spark=false
   if(mounts>=3){s.level=1;return 1}
   if(mounts<=0){s.level=0;return 0}
   if(calm){s.level=mounts===2?1:.55;return s.level} // no strobing when reduced motion is asked for
   if(mounts===2){
    if(bump>1.4&&dip<=0)dip=.06+.09*random()
    dip-=dt
    return s.level+=((dip>0?.3:1)-s.level)*(1-exp(-dt*45))
   }
   // One clip left: the wire opens and closes at 8-22 Hz, sometimes for longer.
   if(dark>0){
    dark-=dt
    if(dark<=0){s.spark=true;weak=.45;lit=true;next=clock+.12}
   }else if((clock+=dt)>=next){
    lit=!lit
    next=clock+.5/(8+14*random())*(lit?1+3*random():1)
    weak=min(1,weak+.08)
    if(random()<.02+min(.2,bump*.05)){dark=.2+random();lit=false}
   }
   const target=dark>0?0:lit?weak:.22*weak
   return s.level+=(target-s.level)*(1-exp(-dt*60))
  }}
}
