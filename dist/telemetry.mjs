// Flight recorder for the taxi: one row per fixed physics step, off unless someone starts it.
// Pure of DOM and three.js. The rows live in one Float32Array made when the recorder is created;
// nothing is allocated while the car is driven. See docs/Diagnostic-vehicul.md.
import {createWatch} from './aids.mjs'
const {hypot,atan2,cos,sin,abs,min,max,exp,PI}=Math
const DEG=180/PI
export const FORMAT='chisinau-taxi/telemetry@1'
/** Codes of the `surface` channels. */
export const SURFACES=['?','asphalt','wetAsphalt','ice','gravel','dirt','grass','snow']
/** Toyota, UK launch pack 2009: 17.6:1 with 15" wheels. The game itself turns the road wheels. */
export const STEERING_RATIO=17.6
/** Wheels as the driver sees them, and the number each one has in the physics (its local X points left). */
export const WHEELS=['FL','FR','RL','RR'],WHEEL_INDEX=[1,0,3,2]
const REST=.575 // m; REST = the strut at full droop
/** Raw keys, one bit each: 1 W, 2 S, 4 A, 8 D, 16 Space, 32 Shift. */
export const keyBits=k=>!k?0:(k.KeyW||k.ArrowUp?1:0)|(k.KeyS||k.ArrowDown?2:0)|(k.KeyA||k.ArrowLeft||k.thumbX<0?4:0)|(k.KeyD||k.ArrowRight||k.thumbX>0?8:0)|(k.Space?16:0)|(k.ShiftLeft||k.ShiftRight?32:0)
export const SOUNDS=['engine','vpns','mg2','beep','low','grain','spray','squeal','scrub','scrape','rumble','wind','pump']
/** source: input = what the player pressed; solver = read from Jolt or from the model that drives it;
 *  calc = worked out from solver values; estimate = engineering estimate; frame = once per drawn frame,
 *  held between steps; target = loudness asked from the mixer, not what reached the speakers. */
export const CHANNELS=[]
{
 const add=(group,source,rows)=>{for(const [name,unit,get] of rows)CHANNELS.push({group,source,name,unit,get})}
 add('time','solver',[['t','s',s=>s.t]])
 add('vehicle','solver',[['x','m',s=>s.p.cx],['y','m',s=>s.p.cy],['z','m',s=>s.p.cz],['speed','m/s',s=>s.q.speed],
  ['yawRate','deg/s',s=>s.p.yawRate*DEG],['pitchRate','deg/s',s=>s.p.pitchRate*DEG],['rollRate','deg/s',s=>s.p.rollRate*DEG]])
 add('vehicle','calc',[['vLong','m/s',s=>s.vl],['vLat','m/s',s=>s.vr],['vVert','m/s',s=>s.vv],['aLong','m/s2',s=>s.ax],['aLat','m/s2',s=>s.ay],['aVert','m/s2',s=>s.az],
  ['jerkLong','m/s3',s=>s.jx],['jerkLat','m/s3',s=>s.jy],['yaw','deg',s=>s.q.a*DEG],['pitch','deg',s=>atan2(s.q.pitch,1)*DEG],['roll','deg',s=>atan2(s.q.roll,1)*DEG],
  ['course','deg',s=>s.course*DEG],['bodySlip','deg',s=>s.beta*DEG]])
 add('input','input',[['keys','bits',s=>s.keys]])
 add('input','solver',[['throttleKey','0..1',s=>s.p.throttle],['brakeKey','0..1',s=>s.p.brake],['steerKey','-1..1',s=>s.p.steer],['handbrake','0/1',s=>s.p.handbrake],
  ['throttle','-1..1',s=>s.p.drive],['brakePressure','0..1',s=>s.p.wheels[0].pressure],['steer','-1..1',s=>s.p.wheel],['roadWheel','deg',s=>s.p.angle*DEG]])
 add('input','estimate',[['handWheel','deg',s=>s.p.angle*DEG*STEERING_RATIO]])
 WHEELS.forEach((name,n)=>{
  const i=WHEEL_INDEX[n],put=(source,rows)=>add('wheels',source,rows.map(([k,u,g])=>[name+'.'+k,u,s=>g(s.p.wheels[i],s)]))
  put('solver',[['omega','rad/s',c=>c.omega],['slipRatio','ratio',c=>c.slip],['load','N',c=>c.fz],['forceLong','N',c=>c.fx],['forceLat','N',c=>c.fy],
   ['driveTorque','Nm',c=>c.drive],['brakeTorque','Nm',c=>c.brake],['contact','0/1',c=>c.contact],['surface','code',c=>max(0,SURFACES.indexOf(c.surface))],['abs','0/1',c=>c.abs]])
  put('calc',[['along','m/s',(c,s)=>s.along[i]],['slipAngle','deg',(c,s)=>s.slipAngle[i]*DEG],['compression','mm',c=>(c.droop-c.length)*1e3],['compressionSpeed','mm/s',(c,s)=>s.travel[i]*1e3]])
  put('estimate',[['gripUsed','ratio',(c,s)=>s.used[i]],['gripAvailable','N',c=>min(c.peakx,c.peaky)*c.fz]])
 })
 add('hybrid','solver',[['iceRpm','rpm',d=>d.rpm],['iceOn','0/1',d=>+d.iceOn],['iceLoad','0..1',d=>d.load],['powerAtWheels','W',d=>d.power],['shaftTorque','Nm',d=>d.wheelTorque],
  ['mg2Torque','Nm',d=>d.mg2Torque],['mg2Rpm','rpm',d=>d.mg2Rpm],['mg1Rpm','rpm',d=>d.mg1Rpm],['soc','0..1',d=>d.soc],['batteryFlow','W',d=>d.flow],
  ['regenTorque','Nm',d=>d.regen],['regenPedal','Nm',d=>d.brakeShare||0],['frictionTorque','Nm',(d,s)=>s.p.wheels[0].brake+s.p.wheels[1].brake+s.p.wheels[2].brake+s.p.wheels[3].brake],['ev','0/1',d=>+d.ev]].map(([n,u,g])=>[n,u,s=>g(s.q.drivetrain,s)]))
 add('hybrid','calc',[['powerAsked','W',s=>s.q.drivetrain.asked||0],['iceSwitches','count',s=>s.switches]])
 add('aids','solver',[['absWheels','count',s=>s.p.wheels[0].abs+s.p.wheels[1].abs+s.p.wheels[2].abs+s.p.wheels[3].abs],['tractionShare','0..1',s=>s.p.traction],
  ['vscTorque','Nm',s=>s.p.esp],['arcadePush','m/s2',s=>-s.p.assist],['holdBrake','0/1',s=>s.p.hold]])
 add('aids','estimate',[['yawWanted','deg/s',s=>s.watch.wanted*DEG],['understeer','deg/s',s=>s.watch.under*DEG],['oversteer','deg/s',s=>s.watch.over*DEG],['skid','-1 front, 1 rear',s=>s.watch.mode==='over'?1:s.watch.mode?-1:0]])
 add('audio','target',[...SOUNDS.map(n=>['snd.'+n,'RMS',s=>s.f.sound[n]]),['snd.beatHz','Hz',s=>s.f.sound.beat],['snd.engineRpm','rpm',s=>s.f.sound.rpm]])
 add('audio','frame',[['snd.bumps','count',s=>s.f.sound.bumps]])
 add('camera','frame',[['camX','m'],['camY','m'],['camZ','m'],['camYaw','deg'],['camPitch','deg'],['camRoll','deg'],['camBehind','m'],['camLag','deg'],['fov','deg'],['frameMs','ms']].map(([n,u])=>[n,u,s=>s.f[n]]))
}
const INDEX=new Map(CHANNELS.map((c,i)=>[c.name,i]))
export const column=name=>{const i=INDEX.get(name);if(i===undefined)throw new Error('Canal necunoscut: '+name);return i}

/** Values sampled once per drawn frame. The game writes into it; tests leave it as it is (NaN = no reading). */
export function frameSlot(){
 const sound={beat:NaN,rpm:NaN,bumps:0};for(const n of SOUNDS)sound[n]=NaN
 return {camX:NaN,camY:NaN,camZ:NaN,camYaw:NaN,camPitch:NaN,camRoll:NaN,camBehind:NaN,camLag:NaN,fov:NaN,frameMs:NaN,sound}
}
const wheelSlot=()=>({omega:0,length:REST,droop:REST,contact:0,fz:0,fx:0,fy:0,mux:0,muy:0,peakx:1,peaky:1,drive:0,brake:0,pressure:0,side:0,slip:0,surface:'asphalt',abs:0})
/** seconds = how much is kept; older rows are written over. */
export function createRecorder(car,{seconds=120,rate=60}={}){
 const N=CHANNELS.length,rows=Math.ceil(seconds*rate),data=new Float32Array(rows*N),watch=createWatch(),four=()=>new Float64Array(4)
 const s={q:car.state,p:{cx:0,cy:0,cz:0,rollRate:0,pitchRate:0,yawRate:0,wheels:[wheelSlot(),wheelSlot(),wheelSlot(),wheelSlot()]},f:frameSlot(),watch:watch.state,
  t:0,vl:0,vr:0,vv:0,ax:0,ay:0,az:0,jx:0,jy:0,course:0,beta:0,keys:0,switches:0,along:four(),slipAngle:four(),travel:four(),used:four()}
 const seen={v:0,angle:0,yawRate:0,beta:0,mu:1,grounded:4,refined:false},length=four()
 let count=0,fresh=true,running=false,paused=false,px=0,py=0,pz=0,fx=0,fy=0,ice=false,listener=null
 function sample(h){
  const {q,p}=s,u=cos(q.a),w=sin(q.a)
  car.probe(p,h)
  if(fresh){px=q.vx;py=q.vy;pz=q.vz;ice=q.drivetrain.iceOn;for(let i=0;i<4;i++)length[i]=p.wheels[i].length}
  s.vl=q.vx*u+q.vz*w;s.vr=q.vz*u-q.vx*w;s.vv=q.vy
  const ax=(q.vx-px)/h,az=(q.vz-pz)/h
  s.ax=ax*u+az*w;s.ay=az*u-ax*w;s.az=(q.vy-py)/h
  px=q.vx;py=q.vy;pz=q.vz
  // Jerk of the acceleration a body can feel: smoothed over 50 ms, or every step would be a spike.
  const k=1-exp(-h/.05),nx=fresh?s.ax:fx+(s.ax-fx)*k,ny=fresh?s.ay:fy+(s.ay-fy)*k
  s.jx=fresh?0:(nx-fx)/h;s.jy=fresh?0:(ny-fy)/h;fx=nx;fy=ny
  s.course=q.speed>.5?atan2(q.vz,q.vx):q.a
  s.beta=q.speed>1.5?atan2(s.vr,abs(s.vl)):0
  if(q.drivetrain.iceOn!==ice){ice=q.drivetrain.iceOn;s.switches++}
  let grounded=0,mu=0
  for(let i=0;i<4;i++){
   const c=p.wheels[i],{r,f}=q.corners[i],turn=i<2?p.angle:0
   const vf=s.vl-r*p.yawRate,vs=s.vr+f*p.yawRate
   s.along[i]=vf*cos(turn)+vs*sin(turn)
   s.slipAngle[i]=q.speed>1.5?atan2(vs*cos(turn)-vf*sin(turn),abs(s.along[i])):0
   s.travel[i]=(length[i]-c.length)/h;length[i]=c.length
   s.used[i]=c.fz>1?hypot(c.fx/c.peakx,c.fy/c.peaky)/c.fz:0
   grounded+=c.contact;mu+=c.peaky/4
  }
  seen.v=s.vl;seen.angle=p.angle;seen.yawRate=p.yawRate;seen.beta=s.beta;seen.mu=mu;seen.grounded=grounded
  seen.refined=!!car.refined;watch.step(h,seen)
  fresh=false
  if(running&&!paused){
   for(let i=0,at=count%rows*N;i<N;i++)data[at+i]=CHANNELS[i].get(s)
   count++;s.t+=h
  }
  listener?.(s,h)
 }
 const length_=()=>min(count,rows)
 const api={sample:s,frame:s.f,channels:CHANNELS,
  get running(){return running},get paused(){return paused},get length(){return length_()},get lost(){return max(0,count-rows)},get bytes(){return data.byteLength},
  /** The keys in use now; call it before car.advance(). */
  press(keys){s.keys=keyBits(keys)},
  /** The function that takes one step; for whoever owns the hook of the car (see dev-panel.mjs). */
  step:sample,
  /** Live values without recording. fn(sample,h) after every step. */
  attach(fn=()=>{}){listener=fn;fresh=true;car.onStep(sample)},
  detach(){listener=null;running=false;car.onStep(null)},
  start(){count=0;s.t=0;s.switches=0;watch.reset();fresh=true;running=true;paused=false;car.onStep(sample)},
  pause(on=!paused){paused=on},
  stop(){running=false;if(!listener)car.onStep(null);return length_()},
  /** Value of channel `name` in row `row`, oldest first. */
  at(name,row){return data[((count>rows?count:0)+row)%rows*N+column(name)]},
  /** A whole channel as a new array: for reports, never in the frame loop. */
  get(name){const n=length_(),out=new Float32Array(n),c=column(name),from=count>rows?count:0;for(let i=0;i<n;i++)out[i]=data[(from+i)%rows*N+c];return out},
  session(meta={}){return {format:FORMAT,meta,rate,lost:api.lost,channels:CHANNELS.map(({name,unit,group,source})=>({name,unit,group,source})),columns:Object.fromEntries(CHANNELS.map(c=>[c.name,Array.from(api.get(c.name),v=>Number.isFinite(v)?+v.toPrecision(6):null)]))}}
 }
 return api
}
/** One header line with name [unit] {source}, then a row per physics step. Empty = no reading. */
export function toCSV(session){
 const names=session.channels.map(c=>c.name),cols=names.map(n=>session.columns[n]),n=cols[0].length
 const lines=[session.channels.map(c=>c.name+' ['+c.unit+'] {'+c.source+'}').join(',')]
 for(let i=0;i<n;i++)lines.push(cols.map(c=>c[i]??'').join(','))
 return lines.join('\n')+'\n'
}
export function readSession(text){
 const s=JSON.parse(text)
 if(s?.format!==FORMAT||!Array.isArray(s.channels)||!s.columns)throw new Error('Fișierul nu este o înregistrare de telemetrie')
 return s
}
/** Channel by channel: mean, peak and RMS difference of two sessions, on their common length. */
export function compareSessions(a,b,names=a.channels.map(c=>c.name)){
 const out=[]
 for(const name of names){
  const p=a.columns[name],q=b.columns[name]
  if(!p||!q)continue
  const n=min(p.length,q.length);let used=0,ma=0,mb=0,pa=0,pb=0,sum=0,worst=0
  for(let i=0;i<n;i++){
   if(p[i]===null||q[i]===null)continue
   used++;ma+=p[i];mb+=q[i];pa=max(pa,abs(p[i]));pb=max(pb,abs(q[i]))
   const d=q[i]-p[i];sum+=d*d;worst=max(worst,abs(d))
  }
  if(used)out.push({name,unit:a.channels.find(c=>c.name===name).unit,samples:used,meanA:ma/used,meanB:mb/used,peakA:pa,peakB:pb,rms:Math.sqrt(sum/used),worst})
 }
 return out
}
export const fileName=(kind,ext,when=new Date())=>'taxi-'+kind+'-'+when.toISOString().slice(0,19).replace(/[:T]/g,'-')+'.'+ext
