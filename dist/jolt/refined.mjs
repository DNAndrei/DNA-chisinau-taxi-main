// Chassis C, "Refined Hybrid": suspension, tyres, steering and pedals of the Prius, as pure functions.
// jolt-vehicle.js applies them. Nothing here knows about Jolt, the DOM or the frame rate.
// Origin of the numbers: [T] Toyota launch data, [E] engineering estimate, [G] choice for the keyboard.
const {abs,min,max,exp,hypot,tan,atan,sign,PI}=Math
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,DEG=PI/180
export const smooth=(v,a,b)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
export const REFINED={
 // Wheels relative to the middle of the bodywork, metres ahead: 2.70 m apart [T].
 front:1.32,rear:-1.38,trackFront:1.525,trackRear:1.520, // [T]
 frontShare:.61,          // static load on the front axle with a driver [E]: engine, inverter ahead, battery behind the seats
 angularDamping:.08,      // 1/s; Jolt's .5 took the inertia out of every turn
 // Suspension: N/m and N s/m at each wheel [E]. Ride frequencies 1.28 Hz front, 1.42 Hz rear.
 spring:[28600,22500],bump:[2300,1750],rebound:[4300,3400],
 bar:[14000,8000],        // N per metre of left-right difference; the rear axle is a torsion beam
 travel:[.085,.095],      // m from rest: up to the hard stop, and down
 stop:{from:.05,stiffness:2e6}, // progressive bump stop: N/m^2
 // Tyres [E]: brush model. stiffness = N per rad per N of load; grip on dry asphalt at the static load.
 tyre:{grip:1.03,axle:[.97,1.04],front:13,rear:24,hand:.66,load:.10,slide:.80,wide:.88,relax:.30},
 ground:{asphalt:{grip:1,roll:.0115},wetAsphalt:{grip:.70,roll:.0125},gravel:{grip:.60,roll:.028,soft:true},dirt:{grip:.62,roll:.030,soft:true},grass:{grip:.42,roll:.055,soft:true},ice:{grip:.13,roll:.011},paving:{grip:.90,roll:.0165},packedSnow:{grip:.30,roll:.030,soft:true}},
 // Steering [G]: the arrow keys turn a wheel, they are not the wheel.
 lock:34*DEG,hand:52*DEG, // largest road-wheel angle; its fastest turn, 1/s (about two turns of the rim per second)
 reach:.19,               // s for the key to reach the angle that is useful at this speed
 margin:[2.4,1.15],      // degrees beyond the path itself, for the slip of the tyres: in town, on the open road
 ease:.8,easeTime:.15,   // the first moments of a press are slower: small corrections
 home:[.26,.055],          // s, return to centre: parking, moving (caster)
 // Pedals [G].
 gas:{first:2.4,knee:.24,rate:1.05,fall:.11,kick:9},
 brake:{first:.10,slow:1.0,knee:.20,rate:5.6,fall:9,assist:14,twice:.35},
 creep:{speed:2.1,gain:.075,most:.085},
 coast:.62                // m/s^2 of regeneration on lift-off
}
/** Chassis D, Build 112: the same car, with a driver who may ask for more than the tyres have.
 *  Everything not named here is chassis C. */
export const REFINED_D={...REFINED,id:'D',
 tyre:{...REFINED.tyre,axle:[.99,.93],front:13.5,rear:17,hand:.50,shared:.9,wide:.82,wideFrom:.17,wideTo:.55},
 // A held key keeps turning the wheel, from the useful angle to one where the front tyres slide. [G]
 margin:[3.0,1.9],reach:.23,
 over:{from:.32,to:1.05,slide:1.12}, // s of holding; share of the slip at which the whole contact patch slides
 gas:{...REFINED.gas,first:3.4,rate:1.9},
 brake:{...REFINED.brake,slow:1.15,knee:.15,rate:9.5},
 abs:{keep:.35}, // a released wheel keeps this share of the road torque, so ABS wastes less grip
 // PWR: a floored pedal starts the engine at once, as in the real car, and its direct torque joins MG2's.
 launch:{pace:3.2,engine:6e3,from:.25},
 ackermann:.6, // share of the full difference between the inner and the outer front wheel
 deep:[100/3.6,140/3.6],   // m/s: on the open road a held W goes to the end of the pedal in every mode
 vsc:{over:.15,under:.17,off:.55,brake:4600,most:1100,minSpeed:5,rise:9000,characteristic:900,spin:.12,cut:7,back:2.2,ease:.35}
}
export const CHASSIS={C:REFINED,D:REFINED_D}
/** Useful road-wheel angle at this speed: what the tyres need for the grip there is, and a little more. */
export function steerLimit(v,grip=1,R=REFINED){
 const ay=9.81*R.tyre.grip*grip*(.93-.20*smooth(v,14,36))
 return min(R.lock,atan((R.front-R.rear)*ay/max(1,v*v))+(R.margin[0]+(R.margin[1]-R.margin[0])*smooth(v,8,24))*DEG)
}
/** Inner and outer front wheel for one steering angle: out[0] right, out[1] left. Positive = right. */
export function ackermann(angle,share,R=REFINED,out=[0,0]){
 const t=Math.tan(angle),L=R.front-R.rear,half=R.trackFront/2
 for(let i=0;i<2;i++)out[i]=angle+share*(atan(t*L/(L+(i?1:-1)*half*t))-angle)
 return out
}
/** Road-wheel angle at which the whole front contact patch slides: past it, more wheel gives less turn. */
export function slideLimit(v,grip=1,R=REFINED){
 const mu=R.tyre.grip*R.tyre.axle[0]*grip
 return atan((R.front-R.rear)*9.81*mu*.9/max(1,v*v))+3*mu/R.tyre.front*(R.over?.slide||0)
}
/** Virtual steering wheel. key -1..1, drift = body slip angle: more angle is allowed towards it, to catch a slide. */
export function createSteering(R=REFINED){
 const s={angle:0,rate:0,held:0}
 return {state:s,reset(){s.angle=s.rate=s.held=0},
  step(dt,key,v,grip=1,drift=0){
   const side=sign(key);let lim=min(R.lock,steerLimit(v,grip,R)+(side&&side===sign(drift)?clamp(abs(drift)-.05,0,.3):0)),O=R.over
   const base=lim;if(O&&side)lim=min(R.lock,max(lim,lim+(slideLimit(v,grip,R)-steerLimit(v,grip,R))*smooth(s.held,O.from,O.to)))
   const goal=key*lim,back=!key||s.angle*key<0||abs(goal)<abs(s.angle)
   s.held=key&&s.angle*key>=-1e-4?s.held+dt:0
   const press=min(R.hand,base/R.reach)*(R.ease+(1-R.ease)*clamp(s.held/R.easeTime))
   const home=R.home[0]+(R.home[1]-R.home[0])*smooth(v,1,9)
   let want=0
   if(back){want=-(s.angle-(s.angle*key<0?0:goal))/home;want=sign(want)*clamp(abs(want),0,2.2*R.hand);if(key&&s.angle*key<0)want+=side*press*1.3}
   else want=side*press
   s.rate+=(want-s.rate)*(1-exp(-dt/.018))
   let next=s.angle+s.rate*dt
   if(!back&&(goal-next)*side<0){next=goal;s.rate=0}
   if(!key&&next*s.angle<0){next=0;s.rate=0}
   s.angle=abs(next)<2e-5&&!key?0:next
   return s.angle
  }}
}
/** Foot on two pedals. gas, brake: 0..1 of travel. hard = brake assist (Shift+S, or S twice). */
export function createPedals(R=REFINED){
 const s={gas:0,brake:0,held:0,since:9,hard:false,creep:false,last:0}
 return {state:s,reset(){s.gas=s.brake=s.held=0;s.since=9;s.hard=s.creep=false;s.last=0},
  step(dt,{throttle=0,brake=0,kick=false,v=0,pace=1,handbrake=false}){
   const g=R.gas,b=R.brake
   if(throttle>s.gas)s.gas=min(throttle,s.gas+dt*(kick?g.kick:s.gas<g.knee?g.first*pace:g.rate*pace))
   else s.gas=max(throttle,s.gas-dt*max(1.2,s.gas/g.fall))
   if(s.gas<.004&&!throttle)s.gas=0
   if(brake){
    if(!s.last){s.held=0;s.hard=s.since<b.twice&&v>3}
    if(kick)s.hard=true
    s.held+=dt;s.creep=false
    const rate=s.hard?b.assist:s.held<b.knee?b.slow:b.rate
    s.brake=min(brake,max(s.brake,b.first)+rate*dt)
    s.since=0
   }else{s.since+=dt;s.brake=max(0,s.brake-b.fall*dt);s.hard=false}
   if(throttle&&!brake)s.creep=true
   if(handbrake)s.creep=false
   s.last=brake
   return s
  },
  /** Pressure asked from the calipers. A driver lets the pedal up just before the car stands. */
  ask(v){return s.hard?s.brake:min(s.brake,.13+.30*max(0,v))}
 }
}
/** Brush tyre: share of the grip used by a slip angle; stiffness per unit load, mu = grip. 1 = the whole patch slides. */
export const brush=(slip,stiffness,mu)=>{const z=min(1,stiffness*slip/(3*mu));return z*(3+z*(z-3))}
/** One friction budget per wheel. Writes the largest long / side force per newton of load into `o`.
 *  o keeps the lagged side slip (relaxation length). used = |long force| / load on the last step. */
export function tyreLimits(o,dt,{along,across,rim,load,mu,soft,front,used,cable,want=0},R=REFINED){
 const T=R.tyre,v=abs(along),grip=mu*T.grip*T.axle[front?0:1]*clamp(1-T.load*(load/3556-1),.72,1.12)
 // The tyre needs road, not time, to build its side force.
 const slip=abs(across)/max(v,.6)
 o.lag+=(min(3,slip)-o.lag)*min(1,(v+.8)*dt/T.relax)
 const calm=clamp(1-v/3.5) // parking: the rubber simply holds
 let side=max(brush(o.lag,front?T.front:T.rear,grip),calm)
 const wide=soft?1:1-(1-T.wide)*smooth(o.lag,T.wideFrom||.22,T.wideTo||.7)
 // C: braking gets what cornering leaves. D: pedal and wheel ask for the same grip and share it.
 const long=T.shared?min(1,max(used,want*T.shared)/grip):min(1,used/grip),both=hypot(long,side)
 if(both>1)side/=both
 let x=Math.sqrt(max(.0025,1-(side*(1-calm))**2)),y=side*wide
 // Locked or spinning: one kinetic force against the slide.
 const dx=abs(along-rim),d=hypot(dx,across),k=dx/max(v,abs(rim),1),t=d>.3?smooth(k,.14,.42):0
 if(t){const kinetic=soft?1:T.slide+.1*(1-t);x+=(kinetic*dx/d-x)*t;y+=(max(cable?T.hand:0,kinetic*abs(across)/d)-y)*t} // hand [G]: a handbrake slide a keyboard can catch
 o.use=min(1.2,hypot(long,brush(o.lag,front?T.front:T.rear,grip)));o.grip=grip;o.slip=o.lag;o.x=grip*max(.03,x);o.y=grip*max(.03,y)
 return o
}
/** Electronic stability and traction. Acts only through wheel brakes (Nm, FR FL RR RL) and a torque cut. */
export const VSC={over:.10,under:.13,off:.55,brake:5200,most:1150,minSpeed:5,rise:9000,characteristic:900,spin:.10,spinMost:.35,cut:7,back:1.6}
export function createStability(R=REFINED){
 const V=R.vsc||VSC
 const ask=[0,0,0,0],spin=[0,0] // kept, so that a step makes no garbage
 const s={over:0,under:0,wanted:0,cut:1,torque:[0,0,0,0],vsc:false,trc:false,mode:''}
 let spinning=0,expected=0
 return {state:s,reset(){expected=0;s.over=s.under=0;s.cut=1;s.torque.fill(0);s.vsc=s.trc=false;s.mode='';spinning=0},
  /** yaw, angle: positive to the right. slip: + = braking slip, - = spin. on = {vsc,trc}. */
  step(dt,{v,yaw,angle,ay,mu,slip,grounded,drive,handbrake,wheelbase,vsc=true,trc=true,yield:late=1,force=1}){
   const T=s.torque,live=vsc&&v>V.minSpeed&&!handbrake
   const free=v*tan(angle)/(wheelbase*(1+v*v/V.characteristic)),most=.93*mu*9.81/max(4,v)
   s.wanted=clamp(free,-most,most)
   // The body follows the wheel with a delay: compare it with what it should be doing by now.
   expected+=(s.wanted-expected)*(1-exp(-dt/.13))
   const turn=sign(abs(yaw)>.05?yaw:expected),e=(yaw-expected)*turn
   const a=V.over*late,b=V.under*late
   s.over=live&&(s.mode==='over'?e>a*V.off:e>a)?e-a*V.off:0
   s.under=live&&!s.over&&abs(expected)>.12&&(s.mode==='under'?e<-b*V.off:e<-b)?-e-b*V.off:0
   s.mode=s.over?'over':s.under?'under':''
   const right=turn>0;ask.fill(0)
   // Too much rotation: brake the outer side. Too little: the inner rear wheel, and less power.
   if(s.over){const n=min(V.most,s.over*V.brake)*force;ask[right?1:0]=n;ask[right?3:2]=.25*n}
   if(s.under)ask[right?2:3]=min(320,s.under*1500)*force
   spin[0]=grounded[0]?max(0,-slip[0]):0;spin[1]=grounded[1]?max(0,-slip[1]):0
   const low=min(spin[0],spin[1]),high=max(spin[0],spin[1])
   s.trc=trc&&v>.4&&drive>0&&!handbrake&&high>V.spin
   spinning=s.trc?min(1,spinning+dt*5):max(0,spinning-dt*4)
   // One wheel spins: brake that one, so the other still pulls. Both spin: less torque.
   if(spinning)for(let i=0;i<2;i++)ask[i]=max(ask[i],spinning*min(700,1500*max(0,spin[i]-low-.03)))
   for(let i=0;i<4;i++)T[i]+=clamp(ask[i]-T[i],-V.rise*1.4*dt,V.rise*dt)
   const goal=clamp(1-(trc&&drive>0?2.6*max(0,low-V.spin*.6)+.5*max(0,high-.3):0)-(s.under?min(V.ease||.6,2*s.under)*force:0)-(s.over?min(.5,s.over):0),.12,1)
   s.cut+=clamp(goal-s.cut,-V.cut*dt,V.back*dt)
   s.vsc=!!(s.over||s.under)&&v>V.minSpeed
   return s
  }}
}
