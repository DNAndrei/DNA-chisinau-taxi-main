// The waiting offer on the minimap. Pure: no DOM, no canvas state.
const {hypot,sin,PI}=Math
export const OFFER={edge:188,radius:12,pulse:1.15}
/** Where to draw a point (x,z) on a map centred on (px,pz): inside, or on the rim in its direction. */
export function clampMarker(x,z,px,pz,edge=OFFER.edge){
 const dx=x-px,dz=z-pz,d=hypot(dx,dz),k=d>edge?edge/d:1
 return {x:px+dx*k,z:pz+dz*k,outside:d>edge,distance:d}
}
/** 0..1, once every OFFER.pulse seconds. */
export const pulse=t=>.5+.5*sin(2*PI*t/OFFER.pulse)
/** The customer of an order that is offered but not accepted yet, or null. */
export function offerPoint(pending,order){
 const p=!order&&pending?.from?.point
 return p&&Number.isFinite(p.x)&&Number.isFinite(p.z)?p:null
}
