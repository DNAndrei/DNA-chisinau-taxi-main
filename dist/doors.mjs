// Driver's door: opened and closed by hand (O, F, the button), then free on its hinge. It never shuts
// by itself: only the car's own acceleration, the wind or a hit can swing it. Pure state; game.js
// moves the panels. Model frame: +x right, y up, -z forward. The hinge is at the front edge.
const {min,max,hypot,sin,cos,asin,abs,sign,PI}=Math
export const DOOR={
 panel:'frontDoorL',mirror:'mirrorL',hinge:[-.80,.72,-.80],angle:1.08,
 time:.55,speed:3/3.6,reach:1.9,             // s for the full travel by hand; m/s to open; m on foot
 latch:4*PI/180,                             // closing below this angle catches the lock
 lever:1.35,hold:1.15,friction:.7,damping:.9, // rad/s² per m/s²; check strap, rad/s²; 1/s
 wind:.0032,                                 // rad/s² per (m/s)²
 sprung:.45                                  // summed side hits after which the door no longer moves
}
const smooth=t=>t*t*(3-2*t),unsmooth=y=>.5-sin(asin(1-2*min(1,max(0,y)))/3)
const still={along:0,side:0,speed:0}
export function createDoor(){
 const s={wanted:false,angle:0,omega:0,bent:0,jammed:false}
 let travel=0,hand=0 // hand: 1 opening, -1 closing, 0 = free on the hinge
 const move=way=>{hand=way;travel=unsmooth(s.angle/DOOR.angle);s.omega=0;s.wanted=way>0}
 return {state:s,
  reset(){s.wanted=s.jammed=false;s.bent=s.angle=s.omega=travel=hand=0},
  /** gone = the panel hangs or has fallen off. Returns 'open', 'close' or 'jammed'. */
  toggle(gone=false){
   if(s.jammed||gone)return 'jammed'
   move(s.wanted?-1:1)
   return s.wanted?'open':'close'
  },
  /** Opens it if it is not open already; false when it cannot move. */
  open(gone=false){
   if(s.jammed||gone)return false
   if(!s.wanted||s.angle<DOOR.angle*.8)move(1)
   return true
  },
  /** Any hit slams it; a hard one on the driver's side bends it shut until repair. */
  impact(hit){
   s.wanted=false;s.angle=s.omega=travel=hand=0
   if(hit.kind==='body'&&(hit.side??0)<-.5&&abs(hit.along??0)<1.3)s.bent+=hit.energy
   if(s.bent>=DOOR.sprung)s.jammed=true
  },
  /** along, side = acceleration of the car forwards and to the right, m/s². */
  step(dt,{along,side,speed}=still){
   if(hand){
    travel=min(1,max(0,travel+hand*dt/DOOR.time));s.angle=smooth(travel)*DOOR.angle
    if(travel===(hand>0?1:0))hand=0
    return s
   }
   if(!s.wanted)return s
   // The door trails behind its hinge: pulling away swings it shut, braking and right turns fling it open.
   const push=DOOR.lever*(side*cos(s.angle)-along*sin(s.angle))-DOOR.wind*speed*speed*sin(s.angle)
   if(abs(s.omega)<.03&&abs(push)<DOOR.hold)s.omega=0
   else{
    const drag=DOOR.friction*sign(s.omega||push)
    s.omega+=(push-drag-DOOR.damping*s.omega)*dt
   }
   s.angle+=s.omega*dt
   if(s.angle>=DOOR.angle){s.angle=DOOR.angle;s.omega=min(0,-.2*s.omega)}
   if(s.angle<DOOR.latch&&s.omega<=0){s.angle=s.omega=0;s.wanted=false}
   return s
  }}
}
/** On foot beside the driver's door: x,z of the player, t = parked taxi {x,z,u,w}. */
export function nearDoor(x,z,t){
 const dx=x-t.x,dz=z-t.z,f=dx*t.u+dz*t.w,r=dz*t.u-dx*t.w
 return r<-.6&&hypot(f-.2,r+1.1)<DOOR.reach
}
