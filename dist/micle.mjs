// Axă paralelă cu trotuarul de pe Vasile Alecsandri.
const u=-Math.SQRT1_2,v=Math.SQRT1_2
const pt=(d,r)=>[370+d*u+r*v,491+d*v-r*u]
const x=364.62,z=514.01,a=Math.atan2(526.5-z,367.6-x)
const taxi=(d,r)=>[x+d*Math.cos(a)-r*Math.sin(a),z+d*Math.sin(a)+r*Math.cos(a)]
// Profilul marginii dinspre clădiri și curba străzii, în metri.
const profile=[[2,15.9],[8,15.9],[14,18.3],[21,20],[29,18],[34,14],[38,9],[41,5]]
function edge(d){
 for(let i=1;i<profile.length;i++){
  const [b,t]=profile[i],[a,s]=profile[i-1]
  if(d<=b)return s+(t-s)*(d-a)/(b-a)
 }
 return 0
}
const spaces=[]
for(const [start,count,r,angle] of [[4,11,4.8,Math.PI/4],[4,5,13.1,-3*Math.PI/4]]){
 for(let i=0;i<count;i++)spaces.push([...pt(start+i*3,r),angle])
}
const player=spaces[6]
export const parkedSpaces=[spaces[3],spaces[12],spaces[8]]
const starts=[player,...spaces.filter(p=>p!==player&&!parkedSpaces.includes(p))]
export function parkingStart(clear){
 return starts.find(p=>clear(...p))?.slice()
}
export function parkingArea(X,Z){
 const d=(X-370)*u+(Z-491)*v,r=(X-370)*v-(Z-491)*u
 const f=(X-x)*Math.cos(a)+(Z-z)*Math.sin(a),s=(Z-z)*Math.cos(a)-(X-x)*Math.sin(a)
 return (d>=2&&r>=1.8&&r<=edge(d))||(f>=3&&f<=12.85&&Math.abs(s)<=3)
}
export function drawParking({strip,segment,road,flat,groundQuad,H}){
 function vertex(d,i){
  const [X,Z]=pt(d,1.8+(edge(d)-1.8)*i/6)
  return [X,H(X,Z)+.135,Z]
 }
 for(let d=2;d<41;d++)for(let i=0;i<6;i++)
  groundQuad(road,vertex(d,i),vertex(d,i+1),vertex(d+1,i+1),vertex(d+1,i))
 strip(segment(taxi(3,0),taxi(12.85,0)),6,0,.15,0xffffff,road)
 const yellow=0xffc326
 for(const [i,[X,Z,angle]] of spaces.entries()){
  const p=(d,r)=>[X+d*Math.cos(angle)-r*Math.sin(angle),Z+d*Math.sin(angle)+r*Math.cos(angle)]
  const line=(d,r,e,s,w=.11)=>strip(segment(p(d,r),p(e,s)),w,0,.181,spaces[i]===player?yellow:0xf6f3df,flat)
  line(-2.65,-1.5,-2.65,1.5)
  for(const side of [-1,1]){
   if(spaces[i]===player||(side===1?spaces[i+1]!==player:i===0||i===15))line(-2.65,side*1.5,2.65,side*1.5)
   line(2.65,side*1.5,2.65,side*1.13)
  }
 }
}
