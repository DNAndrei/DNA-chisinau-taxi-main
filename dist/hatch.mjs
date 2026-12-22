// Boot lid on its top hinge, plus a plain carpeted load bay for the suitcases to come.
// Model frame: +x right, y up, +z towards the rear.
const {min,max,PI}=Math
export const HATCH={
 hinge:[0,1.415,1.20],angle:69*PI/180,time:.95, // s for the full travel
 reach:2.3,speed:2/3.6,close:7/3.6,             // m to the bumper on foot; m/s to open; m/s that shuts it
 ajar:.12,jam:.5,                               // share of the travel left on a bent lid; rear hits that bend it
 bay:{x:.56,y:[.63,1.37],z:[1.20,1.98],sill:.80,top:.46} // load bay; sill and top = height and half width where the lid closes
}
const smooth=t=>t*t*(3-2*t)
/** Pure state: share 0..1 of the travel, how badly the lid is bent, what the player asked for. */
export function createHatch(){
 const s={wanted:false,share:0,angle:0,bent:0,jammed:false}
 let travel=0
 const place=()=>{s.share=s.jammed?HATCH.ajar:smooth(travel);s.angle=s.share*HATCH.angle}
 return {state:s,
  reset(){s.wanted=s.jammed=false;s.bent=travel=0;place()},
  /** 'open', 'close' or 'jammed'. */
  toggle(){
   if(s.jammed)return 'jammed'
   s.wanted=!s.wanted
   return s.wanted?'open':'close'
  },
  shut(){s.wanted=false},
  /** Rear end hits spring the lock and bend the lid; it then stays ajar until repair. */
  impact(hit){
   const along=hit.along??2.1*Math.sign(hit.f||0)
   if(hit.kind!=='body'||along>-1.5)return
   s.bent+=hit.energy
   if(s.bent>=HATCH.jam)s.jammed=true
  },
  step(dt){
   const goal=s.wanted?1:0,move=dt/HATCH.time
   travel=goal>travel?min(1,travel+move):max(goal,travel-move)
   place()
   return s
  }}
}
/** Near enough on foot to reach the lid: x,z of the player, t = parked taxi {x,z,u,w}. */
export function nearHatch(x,z,t){
 const dx=x-t.x,dz=z-t.z,f=dx*t.u+dz*t.w,r=dz*t.u-dx*t.w
 return f<-1.2&&Math.hypot(f+2.3,r)<HATCH.reach
}
/** Floor, side walls and seat back, closed up to the lid so the cabin is not seen. slots = two suitcases. */
export function loadBay(T){
 const {x,y:[floor,top],z:[front,back],sill,top:narrow}=HATCH.bay,positions=[],colors=[],normals=[]
 function face(a,b,c,d,n,k){
  for(const p of [a,b,c,a,c,d]){positions.push(...p);normals.push(...n);colors.push(k,k*1.02,k*1.06)}
 }
 const F=floor,h=top,shelf=1.0,belt=x-.02
 face([-x,F,front],[-x,F,back],[x,F,back],[x,F,front],[0,1,0],.060)
 for(const r of [-1,1]){
  const n=[-r,.12,0]
  // Lower trim up to the belt, then the pillar leaning in towards the roof.
  face([r*x,F,front],[r*x,F,back],[r*x,sill,back],[r*belt,shelf,front],n,.040)
  face([r*belt,shelf,front],[r*x,sill,back],[r*x,sill,back],[r*narrow,h,front],n,.030)
  // Raised moulding along the floor.
  face([r*x,F+.07,front],[r*x,F+.07,back],[r*(x-.035),F+.07,back],[r*(x-.035),F+.07,front],[0,1,0],.075)
  face([r*(x-.035),F,front],[r*(x-.035),F,back],[r*(x-.035),F+.07,back],[r*(x-.035),F+.07,front],[-r,0,0],.050)
 }
 // Seat backs, split in the middle, and the dark bulkhead above them.
 face([-x,F,front],[-.01,F,front+.03],[-.01,shelf,front+.03],[-belt,shelf,front],[0,.1,1],.050)
 face([.01,F,front+.03],[x,F,front],[belt,shelf,front],[.01,shelf,front+.03],[0,.1,1],.050)
 face([-belt,shelf,front],[belt,shelf,front],[narrow,h,front],[-narrow,h,front],[0,0,1],.016)
 // Bright sill plate at the edge, as on the real car.
 face([-x,F+.004,back-.05],[-x,F+.004,back],[x,F+.004,back],[x,F+.004,back-.05],[0,1,0],.16)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.userData.slots=[[-.27,floor,1.58],[.27,floor,1.58]]
 return g
}
