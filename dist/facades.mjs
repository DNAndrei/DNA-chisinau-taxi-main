// Fațadele clădirilor din centru: etaje, vitrine, cornișe și inscripții.
// Funcțiile primesc explicit tot ce folosesc din game.js prin obiectul `kit`.
// Ordinea apelurilor la rand()/pick() rămâne cea din game.js, ca orașul să iasă identic.
// Relief (#22): H(x,z) dă înălțimea solului. Dacă relieful se schimbă, reperele se mută odată cu el.
const {sin,cos,atan2,min,max,abs,floor,PI}=Math

export function frontage(kit,s,top,base,style,name,nearby,normal){
 const {T,quad,rand,details,styles,centralArea,gem,gov,municipal}=kit
 let {u,v,l,a}=s,dx=-v*normal,dz=u*normal
 const p=(t,y,r=0)=>[a[0]+u*t+dx*r,y,a[1]+v*t+dz*r]
 const block=(t,y,r,w,h,d,k)=>details.push([k,...p(t,y,r),w,h,d,-atan2(v,u)])
 const panel=(m,t,y,r,w,h,k=0xffffff,cols=1,rows=1)=>{
 let a=t-w/2,b=t+w/2
 if(normal<0)[a,b]=[b,a]
 quad(m,p(a,y,r),p(b,y,r),p(b,y+h,r),p(a,y+h,r),k,cols,rows)}
 let isGov=name==='Casa Guvernului',city=name.startsWith('Primăria'),mall=name==='Gemeni'
 let bays=max(1,Math.round(l/(city?3.9:isGov?4.1:3.35))),step=l/bays
 let count=max(1,Math.round((top-base)/(city?5.8:3.5))),floorH=(top-base)/count
 let shop=nearby&&l>6&&!city&&!isGov&&count>=2,shade=.66+.34*max(0,-dx*.8+dz*.6)
 let k=new T.Color(0xffffff).multiplyScalar(shade)
 let start=shop?base+floorH:base
 panel(styles[style],l/2,start,0,l,top-start,k,bays/4,count-(shop?1:0))
 if(shop)panel(styles[5+floor(rand()*3)],l/2,base,.01,l,floorH,k,max(1,Math.round(bays/4)),1)
 if(!nearby||l<3)return
 block(l/2,top,.09,l,.45,.52,0xe3dbc9)
 block(l/2,top-.43,.09,l,.25,.25,0x645d54)
 block(l/2,base+floorH,.15,l,.31,.52,0xd1c4ad)
 if(centralArea(...a)&&l>7&&count>=2){
 let stone=city?0xffefcf:0xe6dac3
 for(let side of [.32,l-.32]){
 block(side,(top+base)*.5,.115,.56,top-base,.32,stone)
 for(let floor=1;floor<count;floor++)block(side,base+floor*floorH,.22,.78,.28,.46,0xfff3da)
 }
 for(let f=1;f<count;f++){
 let y=base+f*floorH
 block(l/2,y-.12,.15,l,.11,.41,0x897761)
 if(isGov||mall)continue
 for(let j=0;j<bays;j++){
 let t=(j+.5)*step
 block(t,y+.17*floorH,.2,step*.73,.14,.52,stone)
 block(t,y+.87*floorH,.12,step*.74,.16,.34,0xf4e4cb)
 }
 }
 if(shop){
 for(let j=0;j<=bays;j++)block(step*j,base+floorH*.43,.08,.14,floorH*.86,.28,0x3e4748)
 for(let j=0;j<bays;j+=2){
 let t=(j+.5)*step
 block(t,start-1.09,1,.92*step,.23,.09,style===0?0x803432:0x214742)
 for(let k=-2;k<=2;k++)block(t+step*k*.18,start-1.09,1.05,.07,.22,.03,0xe0d4b8)
 }
 }
 }

 if(isGov||city){
 for(let j=0;j<=bays;j++){
 block(j*step,(top+base)/2,.28,city?.47:.82,top-base,.76,0xece3d0)
 block(j*step,top-.72,.37,city?.76:1.04,.39,1.04,0xfff3d9)
 }
 }
 if(!city&&!isGov&&!mall&&l>8&&count>2){
 for(let j=1;j<bays;j+=3)for(let f=1;f<min(6,count);f++){
 let t=step*(j+.5),y=base+f*floorH+.25
 block(t,y,.54,step*.86,.22,1.24,0xa39a8b)
 block(t,y+.55,1.12,step*.85,.9,.09,0x53616b)
 block(t,y+1.02,1.12,step*.87,.08,.14,0x262b30)
 for(let side of [-1,1])block(t+side*step*.41,y+.52,.57,.09,1,1.12,0xbfb8aa)
 }}
 if(shop){for(let j=0;j<bays;j+=2)block((j+.5)*step,start-.95,.51,step*.92,.17,1.12,style===0?0x904734:0x264f4c)}
 if((isGov&&l>130)||(mall&&l>46)||(city&&l>75)){
 let w=isGov?29:mall?23:19
 block(l/2,base+floorH+.18,1.4,w,.48,3.8,0x57534c)
 panel(isGov?gov:mall?gem:municipal,l/2,base+floorH,3.35,w,w*.1)
 for(let j of [-1,1])block(l/2+j*(w/2-.6),base+floorH/2,2.88,.53,floorH,.56,0xd6cbb3)
 }
}
