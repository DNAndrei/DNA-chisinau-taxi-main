// OSM 24858481 and its southern approach. Keep the lower street independent.
export function prepareMihai(roads,bridges,H){
 const ids=[2895,140]
 if(bridges[140]?.[0]!==24858481)return null
 const positions=[],indices=[],samples=[],sections=[]
 let at=0
 for(const id of ids){
  const [q,width]=roads[id],profile=bridges[id][1]
  for(const [d,h] of profile)samples.push([at+d,h])
  for(let i=1;i<q.length;i++){
   const [x,z]=q[i-1],dx=q[i][0]-x,dz=q[i][1]-z,len=Math.hypot(dx,dz)
   sections.push({x,z,u:dx/len,v:dz/len,len,at,width})
   at+=len
  }
 }
 // Round the changes of grade without introducing steps at way boundaries.
 const raw=d=>{
  const i=samples.findIndex(([s])=>s>=d)
  if(i<1)return 0
  const [a,h]=samples[i-1],[b,k]=samples[i]
  return h+(k-h)*(d-a)/(b-a||1)
 }
 const smooth=d=>{
  let h=0
  for(let j=-10;j<=10;j++)h+=raw(d+j)*(11-Math.abs(j))/121
  const t=Math.min(1,Math.max(0,(at-d)/6))
  return h*t*t*(3-2*t)
 }
 for(const id of ids){
  const offset=id===140?sections[1].at:0,len=id===140?at-offset:sections[1].at
  bridges[id][1]=Array.from({length:Math.ceil(len)+1},(_,i)=>[Math.min(i,len),smooth(offset+Math.min(i,len))])
 }
 // Shared rows at joins. Sample across the road as well as along it.
 const cols=9
 for(const s of sections){
  const n=Math.ceil(s.len/2)
  for(let i=positions.length?1:0;i<=n;i++){
   const d=s.len*i/n,h=smooth(s.at+d),base=positions.length/3
   for(let j=0;j<cols;j++){
    const r=(j/(cols-1)-.5)*(s.width+3.34)
    const x=s.x+s.u*d-s.v*r,z=s.z+s.v*d+s.u*r
    positions.push(x,H(x,z)+h+.16,z)
    const k=base+j
    if(base&&j)indices.push(k-cols-1,k-cols,k,k-cols-1,k,k-1)
   }
  }
 }
 return {key:'mihai-24858481',positions,indices}
}

// The elevation grid slopes across the northern junction by about 10%.
// Blend the carriageway into a shared grade, tapering out on adjoining roads.
export function approachHeight(x,z,h,terrain){
 const u=.738460237,v=-.674297025,dx=x-44.1,dz=z+2041
 const d=dx*u+dz*v,r=Math.abs(dz*u-dx*v)
 if(d<=-84||d>=40||r>=19)return h
 const t=Math.min(1,(d+84)/46,(40-d)/28,(19-r)/11)
 const y=terrain(44.1+d*u,-2041+d*v)
 return h+(y-h)*t*t*(3-2*t)
}
