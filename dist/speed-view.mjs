// The feeling of speed: a wider lens, and the edges of the picture streaming past while the middle
// stays sharp. The upper half is pure and tested in Node; createSpeedPass() is the one GPU pass.
// The pass copies the finished picture and redraws it, so the scene, its materials and its
// anti-aliasing stay as they are, and below its starting speed it costs nothing at all.
const {min,max,abs,exp,tan,PI,hypot}=Math
const clamp=(v,a=0,b=1)=>min(b,max(a,Number.isFinite(v)?v:0))
const step=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
/** Extra degrees of view at a speed in km/h, joined smoothly. */
export const FOV=[[0,0],[30,0],[50,1],[70,2],[90,4],[110,6],[130,8],[150,10],[180,12]]
export function speedFov(kmh){
 const v=clamp(kmh,0,180);let i=0
 while(i<FOV.length-2&&v>FOV[i+1][0])i++
 const [a,p]=FOV[i],[b,q]=FOV[i+1],slope=k=>k<=0||k>=FOV.length-1?0:(FOV[k+1][1]-FOV[k-1][1])/(FOV[k+1][0]-FOV[k-1][0])
 const h=b-a,t=(v-a)/h,m=slope(i)*h,n=slope(i+1)*h
 return max(0,(2*t**3-3*t*t+1)*p+(t**3-2*t*t+t)*m+(3*t*t-2*t**3)*q+(t**3-t*t)*n)
}
/** fov, blur, edge, lens, move = strength of each part. */
export const MODES={
 off:{label:'Dezactivată',fov:0,blur:0,edge:0,lens:0,move:.6},
 natural:{label:'Naturală',fov:.55,blur:.5,edge:.35,lens:.4,move:.8},
 cinematic:{label:'Cinematică',fov:1,blur:1,edge:.8,lens:.8,move:1},
 intense:{label:'Intensă',fov:1.25,blur:1.5,edge:1.2,lens:1.2,move:1.15},
 // Not a stronger 'intense': it starts earlier, the lens answers the pedals, the colours part at the rim of the
 // picture along the way it streams, and the corners close in. The middle keeps the same sharp window.
 ultra:{label:'Ultra Cinematic · experimentală',fov:1.55,blur:2.3,edge:1.7,lens:1.9,move:1.35,ultra:1}
}
/** The far chase view is the cinematic one; views from the bodywork show less, they tire sooner. */
export const PROFILES={near:{fov:1,blur:.85,edge:.8,lens:.8},far:{fov:1.1,blur:1.15,edge:1,lens:1},hood:{fov:.6,blur:.8,edge:.8,lens:.4},roof:{fov:.6,blur:.8,edge:.6,lens:.4}}
export const PARTS=['blur','fov','edge','lens','move']
export const SHUTTER=1/26 // s of travel that the streaks cover at full strength
/** Targets for a speed in m/s. parts = switches of the player. Writes into `o`. */
export function speedLook(v,{mode='cinematic',view='near',parts={},calm=false},o={}){
 const m=calm?MODES.off:MODES[mode]||MODES.cinematic,p=PROFILES[view]||PROFILES.near,kmh=max(0,v)*3.6
 const on=k=>parts[k]===false?0:m[k]
 o.fov=speedFov(kmh)*on('fov')*p.fov
 // Hardly there in town, plain on the open road, strong from 160.
 const u=m.ultra||0,rise=u?.42*step(48,92,kmh)+.58*step(80,175,kmh):.10*step(42,72,kmh)+.90*step(62,168,kmh)
 o.blur=rise*on('blur')*p.blur
 o.edge=step(u?50:70,170,kmh)*on('edge')*p.edge
 o.lens=step(u?55:75,175,kmh)*on('lens')*p.lens
 o.colour=u*on('edge')/m.edge*p.edge*step(60,165,kmh)||0;o.dark=u*on('edge')/m.edge*p.edge*step(75,180,kmh)||0
 o.kick=u*(on('fov')/m.fov||0)*p.fov*step(12,60,kmh)
 o.move=calm||parts.move===false?0:m.move
 return o
}
/** Follows the speed with a little weight, so that taps on W never pump the picture. */
export function createSpeedLook(){
 let seen=0,fresh=true,push=0
 const out={fov:0,blur:0,edge:0,lens:0,move:1,colour:0,dark:0,kick:0,active:false}
 return {out,
  /** A cut: teleport, reset, another camera, a photo. The next frame starts from the truth. */
  cut(){fresh=true},
  step(v,options,dt,allowed=true){
   const goal=allowed?max(0,v):0
   seen=fresh?goal:seen+(goal-seen)*(1-exp(-min(.2,max(0,dt))/(goal>seen?.55:allowed?.4:.12)))
   // The lens opens while he is pressed into the seat and closes under braking, in degrees.
   const want=allowed?clamp((options.along||0)*.85,-3.5,3.2):0;push=fresh?0:push+(want-push)*(1-exp(-min(.2,max(0,dt))/.32))
   fresh=false
   speedLook(seen,options,out);out.fov=max(0,out.fov+push*out.kick);out.active=out.blur+out.edge+out.lens>.012
   return out
  }}
}
export const SAMPLES={eco:7,auto:14,high:22}
const FRAGMENT=`
precision highp float;
uniform sampler2D picture;
uniform vec2 lens,point;   // half size of the picture at one metre; where the car is heading, same units
uniform vec3 up,side;      // of the world, seen by the camera
uniform vec3 power;        // metres covered while the shutter is open, edge softness, lens bend
uniform vec2 room;         // metres above the road, metres to the sides
uniform mat4 toCar;
uniform float turn;
uniform vec3 ultra;        // colours apart, dark corners, longest streak
varying vec2 at;
float box(vec3 o,vec3 d,vec3 c,vec3 h){
 vec3 n=(c-o)/d,k=abs(h/d),a=n-k,b=n+k;
 float near=max(max(a.x,a.y),a.z),far=min(min(b.x,b.y),b.z);
 return step(near,far)*step(0.,far);
}
float car(vec3 ray){
 vec3 o=toCar[3].xyz,d=mat3(toCar)*ray+vec3(1e-5);
 vec3 body=vec3(0.,.60,.03),half1=vec3(.93,.46,2.25),roof=vec3(0.,1.18,.15),half2=vec3(.72,.36,1.35);
 float a=max(box(o,d,body,half1),box(o,d,roof,half2));
 float b=max(box(o,d,body,half1+.10),box(o,d,roof,half2+.10));
 float c=max(box(o,d,body,half1+.22),box(o,d,roof,half2+.22));
 return a*.4+b*.35+c*.25;
}
void main(){
 vec2 p=(at-.5)*2.*lens;
 float r=length((at-.5)*2.*vec2(1.,.92));
 // Bend the edges outwards by reading further in: the picture never runs out.
 vec2 bent=(at-.5)*(1.-power.z*.055*smoothstep(.35,1.35,r)*r);
 float keep=car(vec3(p,-1.));
 vec2 q=bent*2.*lens;
 vec3 ray=vec3(q,-1.);
 // A corridor stands in for the depth: the road below, fronts and trees at the sides.
 float down=-dot(ray,up),across=abs(dot(ray,side));
 float near=max(down/room.x,across/room.y);
 vec2 flow=(q-point)*near*power.x+vec2(turn,0.)*.5;
 float centre=smoothstep(.16,.72,length((q-point)/lens));
 vec2 path=(flow*centre+(q-point)*power.y*.045*smoothstep(.62,1.25,r))*(1.-keep)/(2.*lens);
 float size=length(path);path*=min(1.,ultra.z/max(size,1e-5));
 float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 vec3 sum=vec3(0.),weight=vec3(0.);
 for(int i=0;i<COUNT;i++){
  float t=(float(i)+grain)/float(COUNT);
  vec3 w=(1.-.45*t)*(1.+ultra.x*(1.-2.*t)*vec3(.75,0.,-.75));
  sum+=w*texture2D(picture,clamp(.5+bent+path*t,vec2(.0015),vec2(.9985))).rgb;weight+=w;
 }
 gl_FragColor=vec4(sum/weight*(1.-ultra.y*.42*smoothstep(.72,1.42,r)*(1.-keep)),1.);
}`
export function createSpeedPass(T,renderer){
 const uniforms={picture:{value:null},lens:{value:new T.Vector2()},point:{value:new T.Vector2()},up:{value:new T.Vector3()},side:{value:new T.Vector3()},
  power:{value:new T.Vector3()},room:{value:new T.Vector2(3,9)},toCar:{value:new T.Matrix4()},turn:{value:0},ultra:{value:new T.Vector3(0,0,.13)}}
 // Every quality has its program from the start: nothing is compiled while driving.
 const materials=Object.fromEntries(Object.entries(SAMPLES).map(([name,n])=>[name,new T.ShaderMaterial({uniforms,defines:{COUNT:n},depthTest:false,depthWrite:false,toneMapped:false,
  vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:FRAGMENT})]))
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),materials.auto),stage=new T.Scene(),lensCamera=new T.OrthographicCamera(-1,1,1,-1,0,1)
 quad.frustumCulled=false;stage.add(quad)
 const size=new T.Vector2(),heading=new T.Vector3(),turned=new T.Quaternion()
 let texture=null,ok=true
 const setSize=()=>{
  renderer.getDrawingBufferSize(size)
  if(texture&&texture.image.width===size.x&&texture.image.height===size.y)return
  texture?.dispose();texture=new T.FramebufferTexture(size.x,size.y);texture.minFilter=texture.magFilter=T.LinearFilter;texture.generateMipmaps=false
  uniforms.picture.value=texture
 }
 return {
  materials,get ok(){return ok},
  warm(){try{for(const m of Object.values(materials)){quad.material=m;renderer.compile(stage,lensCamera)}}catch{ok=false}},
  /** After the scene is on the canvas. look = createSpeedLook().out; move = metres per second, in the world. */
  draw(cam,cab,look,{vx,vy=0,vz,height,turn=0,quality='auto'}){
   if(!ok||!look.active)return false
   const v=hypot(vx,vz)
   if(v<3)return false
   try{
    setSize();turned.copy(cam.quaternion).invert();heading.set(vx,vy,vz).applyQuaternion(turned)
    if(heading.z>-.35*v)return false // looking away from where the car goes
    const half=tan(cam.fov*PI/360),u=uniforms
    u.lens.value.set(half*cam.aspect,half);u.point.value.set(heading.x/-heading.z,heading.y/-heading.z)
    u.up.value.set(0,1,0).applyQuaternion(turned);u.side.value.set(1,0,0).applyQuaternion(cam.quaternion);u.side.value.y=0;u.side.value.normalize().applyQuaternion(turned)
    u.power.value.set(-heading.z*SHUTTER*look.blur,look.edge,look.lens);u.ultra.value.set(look.colour||0,look.dark||0,.13+.07*(look.colour||0));u.room.value.x=max(.9,height);u.turn.value=clamp(turn,-.8,.8)*SHUTTER*look.blur
    u.toCar.value.copy(cab.matrixWorld).invert().multiply(cam.matrixWorld)
    renderer.copyFramebufferToTexture(texture)
    quad.material=materials[quality]||materials.auto
    const clear=renderer.autoClear,shadows=renderer.shadowMap.autoUpdate
    renderer.autoClear=false;renderer.shadowMap.autoUpdate=false
    renderer.render(stage,lensCamera)
    renderer.autoClear=clear;renderer.shadowMap.autoUpdate=shadows
   }catch(e){ok=false;console.warn('Viteză · '+e.message);return false}
   return true
  },
  dispose(){texture?.dispose();for(const m of Object.values(materials))m.dispose();quad.geometry.dispose()}
 }
}
