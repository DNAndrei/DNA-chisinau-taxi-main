// Repere construite o singură dată: Catedrala, monumentul lui Ștefan cel Mare și clădirile din `landmarks`.
// Funcțiile primesc explicit tot ce folosesc din game.js prin obiectul `kit`.
// Ordinea apelurilor la rand()/pick() rămâne cea din game.js, ca orașul să iasă identic.
// Relief (#22): H(x,z) dă înălțimea solului. Dacă relieful se schimbă, reperele se mută odată cu el.
const {sin,cos,atan2,min,max,abs,floor,PI}=Math

export function buildCathedral(root,kit){
 const {T,cube,ball,dome,mesh}=kit
 const cream=0xf5df9e,stone=0xfff9ec,lime=0xeee6ce,shade=0xb6a989,roof=0x343b40,glass=0x293038
 let positions=[],colors=[],part=new T.Object3D,color=new T.Color,point=new T.Vector3,angle=0
 const round=new T.CylinderGeometry(1,1,1,48),shaft=new T.CylinderGeometry(.87,1,1,16)
 function add(g,k,x,y,z,w,h,d,r=0){
 part.position.set(x*cos(angle)+z*sin(angle),y,z*cos(angle)-x*sin(angle))
 part.rotation.set(0,angle,r,'YXZ');part.scale.set(w,h,d);part.updateMatrix()
 let p=g.attributes.position,ids=g.index
 color.setHex(k)
 for(let i=0;i<(ids?.count??p.count);i++){
 point.fromBufferAttribute(p,ids?ids.getX(i):i).applyMatrix4(part.matrix)
 positions.push(point.x,point.y,point.z);colors.push(color.r,color.g,color.b)
 }
 }
 const block=(...args)=>add(cube,...args)
 const ring=(y,r,h,k)=>add(round,k,0,y,0,r,h,r)
 function panel(coords){
 let path=new T.Shape(coords.map(([x,y])=>new T.Vector2(x,y)))
 return new T.ShapeGeometry(path)
 }
 const triangle=panel([[-1,0],[1,0],[0,1]])
 const archTop=panel(Array.from({length:13},(_,i)=>[cos(i*PI/12),sin(i*PI/12)]))
 block(0x534c43,0,-.8,0,28.2,3.8,28.2)
 block(cream,0,7,0,28,12,28)
 for(let [y,w,h,k] of [[1.12,28.4,.22,shade],[10.65,28.45,.22,lime],[11.03,28.62,.35,stone],[12.25,28.45,.19,shade],[12.56,28.9,.45,stone],[12.91,29.3,.28,roof]])block(k,0,y,0,w,h,w)
 add(new T.CylinderGeometry(.42,1,1,4,1,false,PI/4),0x525a5c,0,13.54,0,20.55,1.14,20.55)
 for(let face=0;face<4;face++){
 angle=face*PI/2
 for(let j=0;j<7;j++)block(0x716c63,0,.96-j*.154,17.1+j*.29,17.15+j*.29,.17,6.6+j*.59)
 block(0xc0ad7b,0,5.92,14.05,16.9,9.74,.12)
 block(lime,0,4.19,14.22,3.64,6.28,.32)
 block(0x554435,0,3.91,14.42,3,5.72,.16)
 block(0x251f1e,0,3.69,14.53,2.52,5.25,.1)
 block(stone,0,7.37,14.21,4.17,.23,.48)
 for(let side of [-1,1]){
 block(lime,side*12.98,5.84,14.06,.68,9.39,.17)
 block(shade,side*11,5.1,14.03,.86,3.74,.13)
 block(glass,side*11,5.1,14.12,.51,3.31,.1)
 block(stone,side*11,3.28,14.18,1,.21,.23)
 }
 for(let i=0;i<6;i++){
 let X=(i-2.5)*2.97
 add(shaft,stone,X,5.77,18.55,.65,8.64,.65)
 for(let [y,w,h,k] of [[1.22,1.55,.32,lime],[1.5,1.38,.25,stone],[10,1.26,.24,lime],[10.24,1.58,.27,stone]])block(k,X,y,18.55,w,h,w)
 }
 block(lime,0,10.6,16.99,17.1,.5,6.1)
 block(cream,0,11.44,17,17,1.23,6)
 for(let i=-9;i<=9;i++)block(stone,i*.88,11.44,20.04,.28,.84,.16)
 block(stone,0,12.12,17,17.6,.33,6.48)
 add(triangle,cream,0,12.26,20.15,8.85,2.53,1)
 add(archTop,glass,0,12.32,20.2,.95,.93,1)
 for(let i=-1;i<=1;i++)block(shade,i*.38,12.69,20.24,.052,.77,.07)
 for(let side of [-1,1]){
 block(stone,side*4.44,13.55,17,9.34,.32,6.68,-side*.278)
 block(roof,side*4.44,13.77,17,9.52,.14,6.85,-side*.278)
 }
 }
 angle=0
 for(let [y,r,h,k] of [[14.14,7.54,.46,roof],[14.72,7.28,.81,cream],[15.18,7.43,.22,stone],[17.74,7.16,5.08,cream],[19.17,7.22,.13,lime],[20.16,7.33,.25,shade],[20.48,7.62,.44,stone],[21.12,7.27,.91,cream],[21.66,7.51,.22,lime],[21.9,7.29,.34,roof]])ring(y,r,h,k)
 for(let j=0;j<16;j++){
 angle=(j+.5)*PI/8
 for(let [w,z,k] of [[1.06,7.14,stone],[.78,7.22,0x645d50],[.66,7.28,glass]]){
 block(k,0,16.81,z,w*2,3.06,.09)
 add(archTop,k,0,18.33,z+.047,w,w,1)
 }
 block(0x736957,0,17.17,7.35,.065,3.68,.04)
 for(let y of [16.4,17.4,18.34])block(0x766c57,0,y,7.35,1.34,.06,.05)
 }
 angle=0
 add(new T.SphereGeometry(1,64,16,0,2*PI,0,PI/2),roof,0,22,0,7.19,7.97,7.19)
 const rib=new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:17},(_,j)=>new T.Vector3(0,22+7.98*sin(j*PI/32),7.2*cos(j*PI/32)))),16,.085,5,false)
 for(let j=0;j<32;j++){angle=j*PI/16;add(rib,0x1d2428,0,0,0,1,1,1)}
 angle=0
 ring(29.94,1.22,.27,roof);ring(30.89,.94,1.77,stone)
 for(let j=0;j<8;j++){
 angle=j*PI/4;block(glass,0,30.78,.93,.39,1.06,.08);add(archTop,glass,0,31.31,.974,.195,.25,1)
 }
 angle=0
 ring(31.82,1.13,.19,shade)
 add(dome,roof,0,31.9,0,1.09,.93,1.09)
 add(ball,0xcba65c,0,32.88,0,.26,.26,.26)
 block(0x785828,0,34.35,0,1.72,.19,.19)
 block(0x785828,0,33.97,0,.19,2.4,.19)
 let g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.computeVertexNormals()
 mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.82}),root)
}

export function parkMonument(kit,sx,sz){
 const {T,H,scene,local,box,mesh,texture,inst,quad,pt,pick,inRoad,pole,index,segment,flat,cube,ball,circle}=kit
 const bronze=0x38554d,light=0x587365,dark=0x1d3432,stone=0xc6a58c,cream=0xe0c2a3
 const root=local(sx,sz,PI/2),orb=new T.SphereGeometry(1,12,9)
 const shape=(g,k,x,y,z,w,h,d)=>box(root,k,x,y,z,w,h,d,g)
 const brick=(k,...args)=>shape(cube,k,...args),oval=(k,...args)=>shape(orb,k,...args)
 function rod(k,p,q,r,r2=r){
 let delta=new T.Vector3(...q).sub(new T.Vector3(...p))
 let obj=mesh(new T.CylinderGeometry(r2,r,delta.length(),10),new T.MeshStandardMaterial({color:k}),root)
 obj.position.set(...p).addScaledVector(delta,.5)
 obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize())
 }
 // Squared limestone plinth and projecting cornices
 for(let [y,h,w,k] of [[-.35,1.1,7.8,0x9a8674],[.3,.22,7,cream],[.52,.22,6.35,stone],[.73,.23,5.7,cream],[1.04,.42,4.4,stone],[1.34,.2,3.8,cream],[1.56,.24,3.3,0x967965],[1.8,.28,3.12,stone],[3.58,3.32,2.88,stone],[3.72,.18,3.04,cream],[3.94,.09,2.97,0xaa866a],[5.16,.22,3.1,cream],[5.36,.18,3.26,0x977761],[5.52,.17,3.35,cream],[5.71,.21,2.94,stone],[5.91,.2,2.62,0x716356],[6.06,.13,2.15,dark]])brick(k,0,y,0,w,h,w)
 for(let i of [-1,1]){brick(cream,1.31*i,3.45,1.45,.14,3.14,.095);brick(0xab886e,1.18*i,3.45,1.46,.06,3.14,.065)}
 const plaque=texture(768,448,c=>{
 c.fillStyle='#c5a38a';c.fillRect(0,0,768,448)
 c.fillStyle='#443d32';c.textAlign='center'
 c.font='bold 72px Georgia,serif';c.fillText('ȘTEFAN CEL MARE',384,139,710)
 c.font='bold 39px Georgia,serif';c.fillText('DOMN AL MOLDOVEI',384,238)
 c.font='49px Georgia,serif';c.fillText('1457 – 1504',384,340)
 })
 mesh(new T.PlaneGeometry(2.31,1.36),new T.MeshBasicMaterial({map:plaque}),root,0,2.88,1.46)
 oval(0xa17e60,0,4.54,1.456,.41,.49,.07)
 for(let i of [-1,1])rod(cream,[0,4.5,1.54],[.28*i,4.78,1.54],.08,.025)
 oval(cream,0,4.4,1.53,.145,.22,.07)
 // Cast figure, pleated mantle, boots and crown
 for(let i of [-1,1]){
 let z=i*.16
 rod(dark,[i*.28,6.19,z],[i*.24,7.32,z],.125,.19)
 oval(bronze,i*.28,6.23,z+.105,.164,.115,.305)
 rod(light,[i*.27,6.82,z],[i*.27,6.91,z],.19)
 }
 let rings=[[7.04,.605,.40],[7.14,.61,.41],[7.9,.51,.33],[8.49,.405,.293],[8.88,.5,.31],[9.12,.54,.27],[9.27,.26,.2]]
 let pts=[],ids=[],N=48
 rings.forEach(([y,w,d],j)=>{for(let i=0;i<N;i++){
 let t=i*2*PI/N,f=1+.07*cos(12*t+.3*j),n=i+j*N,b=(i+1)%N+j*N
 pts.push(w*cos(t)*f,y+.043*cos(3*t),d*sin(t)*f-.08)
 if(j)ids.push(n-N,n,b,b,b-N,n-N)
 }})
 let robe=new T.BufferGeometry;robe.setAttribute('position',new T.Float32BufferAttribute(pts,3));robe.setIndex(ids);robe.computeVertexNormals()
 mesh(robe,new T.MeshStandardMaterial({color:bronze,side:T.DoubleSide}),root)
 oval(dark,0,7.06,-.08,.62,.06,.42)
 oval(light,0,8.4,-.08,.45,.085,.338)
 for(let i of [-1,1]){
 rod(light,[0,8.82,.24],[i*.38,9.21,.1],.055,.083)
 rod(bronze,[i*.41,9.05,-.2],[i*.6,7.05,-.36],.125,.16)
 }
 for(let i=0;i<6;i++)oval(light,0,8.29-i*.2,.27,.03,.032,.031)
 oval(0x687d66,0,8.83,.263,.102,.107,.041)
 rod(bronze,[0,9.1,0],[0,9.51,0],.18)
 oval(dark,0,9.48,-.076,.31,.375,.264)
 oval(light,0,9.52,.067,.223,.275,.211)
 for(let i of [-1,1]){
 oval(dark,.22*i,9.41,.03,.096,.239,.133)
 oval(dark,.089*i,9.545,.263,.067,.019,.016)
 oval(bronze,.065*i,9.407,.27,.09,.04,.034).rotation.z=-i*.34
 oval(light,.22*i,9.58,.03,.046,.069,.061)
 }
 oval(light,0,9.49,.273,.041,.078,.052)
 rod(bronze,[0,9.72,0],[0,9.85,0],.26,.278)
 for(let i=0;i<8;i++){let t=i*PI/4,p=[.264*sin(t),9.83,.264*cos(t)],q=[.34*sin(t),10.02+(i%2?.02:.09),.34*cos(t)]
 rod(light,p,q,.09,.027);oval(light,...q,.044,.045,.044)}
 rod(bronze,[.38,9.05,0],[.55,9.76,.04],.205,.139)
 rod(bronze,[.55,9.76,.04],[.48,10.43,.14],.151,.092)
 oval(light,.48,10.45,.14,.104,.143,.12)
 rod(bronze,[-.39,9.06,0],[-.655,8.59,.05],.197,.141)
 rod(bronze,[-.655,8.59,.05],[-.46,8.54,.48],.156,.116)
 oval(light,-.46,8.54,.49,.133,.105,.113)
 rod(dark,[-.46,8.55,.49],[-.48,6.19,.47],.05,.026)
 brick(bronze,-.46,8.39,.49,.47,.06,.079)
 brick(dark,.48,10.77,.14,.073,.96,.078)
 brick(dark,.48,10.99,.14,.638,.072,.077)
 for(let [x,y] of [[.48,11.25],[.16,10.99],[.8,10.99]])oval(bronze,x,y,.14,.064,.068,.054)
 // Bake the rigid sculpture into one draw call.
 root.updateMatrixWorld(true)
 let pos=[],colors=[]
 for(let obj of root.children.slice()){
 if(obj.material.map)continue
 let g=obj.geometry,attr=g.attributes.position,arr=g.index?.array
 for(let j=0;j<(arr?.length||attr.count);j++){
 let p=new T.Vector3().fromBufferAttribute(attr,arr?arr[j]:j).applyMatrix4(obj.matrixWorld)
 pos.push(...p.toArray());colors.push(...obj.material.color.toArray())
 }
 root.remove(obj)
 }
 let geo=new T.BufferGeometry
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals()
 mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.72}),scene)
 for(let s of [-1,1]){
 index(segment([sx-3.85,sz+s*3.85],[sx+3.85,sz+s*3.85]))
 index(segment([sx+s*3.85,sz-3.85],[sx+s*3.85,sz+3.85]))
 }
 // Frame the entrance while keeping the main walk open.
 for(let row=0;row<3;row++)for(let j=-5;j<=5;j++){
 let X=sx-11-row*7+1.6*sin(j*3+row),Z=sz+j*5.2+row*1.35,Y=H(X,Z)
 if(inRoad(X,Z)||abs(Z-sz)<3)continue
 let ht=8+2.6*cos(j*2.7+row)+row*1.7
 pole(X,Z,.25)
 inst(circle,0x594638,X,Y+ht*.29,Z,.27,ht*.58,.27)
 for(let i=0;i<5;i++){
 let t=i*1.257+row
 inst(ball,[0x365433,0x507335,0x69893c,0x477045,0x63833c][(i+row)%5],X+1.8*cos(t),Y+ht*(.63+.065*i),Z+1.8*sin(t),2.74,3.35,2.77,t)
 }
 }
 for(let side of [-1,1])for(let i=0;i<17;i++){
 let X=sx-6,Z=sz+side*(4.4+i*.52),Y=H(X,Z)
 inst(cube,0x333e38,X,Y+1.1,Z,.055,2.2,.055)
 if(i%8===0)inst(cube,0xab967e,X,Y+1.18,Z,.55,2.36,.55)
 for(let h of [.48,1.96])inst(cube,0x35473d,X,Y+h,Z,.09,.08,.54)
 }
 // Entrance plaza, flower clock and clipped hedges
 for(let i=-13;i<22;i+=2)for(let j=-18;j<18;j+=2){
 let X=sx+i,Z=sz+j
 if(inRoad(X+1,Z+1))continue
 quad(flat,pt([X,Z],.125),pt([X+2,Z],.125),pt([X+2,Z+2],.125),pt([X,Z+2],.125),pick([0xcabbaa,0xc0b2a1,0xc6b7a5]))
 }
 for(let i of [-1,1])for(let j=0;j<12;j++){
 let X=sx-11+j*1.35,Z=sz+i*14
 inst(cube,0x47632e,X,H(X,Z)+.59,Z,1.38,1.2,1.7)
 if(j%3===0)inst(ball,0x637e39,X,H(X,Z)+1.63,Z,1.16,1.23,1.16)
 }
 for(let [r,k] of [[4.7,0xb32d34],[4.15,0xf5ebd6],[3.6,0x527533],[1.66,0xe94039],[1.16,0xffeeee]]){
 for(let j=0;j<58;j++){let t=j*PI/29,X=sx+10+r*cos(t),Z=sz+r*sin(t)
 inst(ball,k,X,H(X,Z)+.36,Z,.39,.255,.39,t)}
 }
}

export function architecture([id,name,X,Z,r,d,focus,index],kit){
 const {T,H,scene,mesh,texture,inst,tri,cable,inRoad,pole,indexWall,flat,cube,ball,circle}=kit
 const y=H(X,Z),u=cos(r),v=sin(r)
 function at(x,z){return [X+u*x+v*z,Z-v*x+u*z]}
 function piece(g,k,x,h,z,w,t,l,rotation=0){let [a,b]=at(x,z);inst(g,k,a,y+h,b,w,t,l,r+rotation)}
 const B=(...a)=>piece(cube,...a),C=(...a)=>piece(circle,...a)
 const ivory=0xf5ebd4,stone=0xcabd9f,navy=0x284152,slate=0x43515a,blue=0x227ab0,sand=0xd9bfa0,red=0x985e41,white=0xf3f3eb,ink=0x273337
 const half=new T.SphereGeometry(1,20,9,0,PI*2,0,PI/2)
 function roof(x,h,z,w,t,k){piece(half,k,x,h,z,w,t,w)}
 function front(k,x,h,z,w,t,l=.35){B(k,x,h,z,w,t,l)}
 function block(k,x,z,width,depth,height){
 B(k,x,height/2-1,z,width,height+2,depth)
 let corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>at(x+i*width/2,z+j*depth/2))
 corners.forEach((p,i)=>indexWall(p,corners[(i+1)%4]))
 }
 function column(x,z,h,k=ivory,radius=.47){
 C(k,x,h/2,z,radius,h,radius)
 for(let h1 of [.55,h-.53]){B(k,x,h1,z,radius*2.85,.64,radius*2.85);C(stone,x,h1+.35,z,radius*1.35,.17,radius*1.35)}
 }
 function stairs(w,n,z){for(let i=0;i<n;i++)B(stone,0,i*.16-.54,z-i*.42,w-i*.2,1.3,.52)}
 function label(text,w,h,z,k='#373d43',bg='#ecdfc8'){
 let map=texture(1024,92,c=>{c.fillStyle=bg;c.fillRect(0,0,1024,92);c.fillStyle=k;c.font='bold 55px Georgia';c.textAlign='center';c.fillText(text,512,66,990)})
 let [a,b]=at(0,z);mesh(new T.PlaneGeometry(w,w*.09),new T.MeshBasicMaterial({map}),scene,a,y+h,b).rotation.y=r
 }
 function pediment(w,h,z,k=ivory){
 let point=(x,dy)=>{let [a,b]=at(x,z);return [a,y+dy,b]}
 tri(flat,point(-w/2,h),point(w/2,h),point(0,h+w*.168),k)
 for(let s of [-1,1])cable(point(w/2*s,h),point(0,h+w*.168),.34,k)
 front(k,0,h,z,w+.45,.41,.8)
 }
 function archWindow(x,h,z,w,t,trim=ivory){
 let a=h+t-w/2
 front(trim,x,h+(a-h)/2,z,w+.49,a-h,.3);piece(half,trim,x,a,z,w/2+.24,w/2+.24,.18)
 front(navy,x,h+(a-h)/2,z+.19,w,a-h,.23)
 let p=(dx,dy)=>{let [m,n]=at(x+dx,z+.36);return [m,y+a+dy,n]}
 for(let j=0;j<16;j++)tri(flat,p(0,0),p(w*.5*cos(j*PI/16),w*.5*sin(j*PI/16)),p(w*.5*cos((j+1)*PI/16),w*.5*sin((j+1)*PI/16)),navy)
 for(let i of [-1,1])front(0x475967,x+i*w*.28,h+(a-h)/2,z+.317,.055,a-h)
 for(let i=1;i<4;i++)front(ink,x,h+i*(a-h)/4,z+.335,w,.053,.04)
 front(ink,x,a,z+.39,w,.11,.08);front(ink,x,h+t/2,z+.4,.09,t,.09)
 front(stone,x,h,z+.39,w+.48,.19,.41)
 }
 function sideWindows(w,l,h,levels,n){
 for(let side of [-1,1])for(let f=0;f<levels;f++)for(let j=0;j<n;j++)
 B(navy,side*(w/2+.035),h*(f+.55)/levels,-(j+.5)*l/n,.12,h*.58/levels,l*.57/n)
 }
 if(id==='orga'){
 block(white,0,-25,23.5,50,13)
 sideWindows(23.5,50,13,2,12)
 for(let i=-2;i<=2;i++)archWindow(i*4.25,2.7,.15,2.93,8.1,stone)
 for(let i=-2.5;i<3;i++){column(i*4.25,.84,11.9,white,.43);front(0x548779,i*4.25,11.22,.96,1.01,1.24,1)}
 front(white,0,12.25,.67,24.5,1.43,2.1);pediment(15.6,13,1.81)
 label('S A L A   C U   O R G Ă',11,12.32,1.75)
 for(let i of [-1,1]){B(slate,i*10.88,13.3,-23,.35,.4,48);C(white,i*10.7,13.7,.2,.44,1,.44);roof(i*10.7,14.2,.2,.5,.75,slate)}
 roof(0,13,-10,5.2,2.43,slate);stairs(16,12,5.7)
 }else if(id==='eminescu'){
 block(sand,0,-29,28,58,14.3);sideWindows(28,58,14,2,11)
 for(let j=-3;j<=3;j++){front(navy,j*3.93,3.8,.14,2.05,4.91);front(navy,j*3.93,10,.14,1.94,3.29);front(ivory,j*3.93,11.8,.21,2.65,.32)}
 stairs(20,14,9.5)
 for(let j=-1.5;j<2;j++)column(j*4.2,4.4,13.3,ivory,.72)
 B(ivory,0,13.68,2.35,18,1.95,5.76);pediment(18.9,14.64,5.28,sand)
 label('TEATRUL NAȚIONAL   MIHAI EMINESCU',16,13.82,5.54)
 front(white,0,14.48,.2,29,.46,1.08)
 }else if(id==='opera'){
 block(0x827667,0,-52,65,84,20);sideWindows(65,84,20,3,14)
 B(slate,0,17,-3,74,3.4,21);B(stone,0,18.79,-3,75,.38,22)
 B(navy,0,8.9,-9.6,64,14,.91)
 for(let i=-10;i<=10;i++)front(0xc8b296,i*3,9,-8.99,.23,13.5)
 for(let i=-3.5;i<4;i++){B(white,i*9.15,8,4,1.02,16,1.12);B(white,i*9.15,8,-2,1.02,16,1.12)}
 label('OPERA NAȚIONALĂ   •   MARIA BIEȘU',35,17,7.61,'#f5dfb8','#424449')
 stairs(55,23,14);B(stone,0,1.47,-2,64,3.98,15)
 for(let i of [-1,1])front(0x953735,i*22,7,-4,4.2,7)
 }else if(id==='presedintia'){
 block(0x845d30,0,0,32,32,39)
 for(let side=0;side<4;side++){
 let angle=side*PI/2
 for(let i=-4;i<=4;i++){
 let x=i*3.7
 piece(cube,i%2===0?white:0x624b33,x*cos(angle)+17*sin(angle),21,-x*sin(angle)+17*cos(angle),i%2===0?3.13:4.15,i%2===0?46:37,3,angle)
 }
 }
 for(let j of [-3,-1,1,3]){
 let x=j*3.7
 for(let f=0;f<10;f++){
 front(f%3===0?0x4f443d:0x68513a,x,2+f*3.78,18.55,3.8,3.45,.17)
 front(0xc39553,x,2+f*3.78,18.68,.105,3.41,.13)
 front(0xe4b565,x,3.83+f*3.78,18.68,3.96,.14,.12)
 }
 }
 front(0x35404b,0,3.58,18.91,12,6,1)
 B(white,0,6.7,20.44,15,.57,5.24)
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if(i&&j)B(white,i*15.55,22,j*15.55,6.12,47,6.12)
 C(0xdda239,0,43.2,0,6.44,6.6,6.44);roof(0,46.5,0,6.44,5.8,0xffbb39);C(0xe4c485,0,55,0,.24,7,.24)
 for(let i=0;i<3;i++)B([0x1558b3,0xffce04,0xc22328][i],1.09+i*2.05,57,0,2.1,3.2,.14)
 stairs(25,11,23)
 }else if(id==='parlament'){
 for(let side of [-1,1]){
 let a=-side*.207
 function wing(k,i,h,z,w,t,l){piece(cube,k,side*27+i*cos(a)+z*sin(a),h,5.6-i*sin(a)+z*cos(a),w,t,l,a)}
 wing(white,0,14,-10,56,32,21)
 for(let j=-8;j<=8;j++)for(let f=0;f<7;f++)wing(navy,j*3,4+f*3.79,.61,1.82,2.65,.21)
 for(let j=-9;j<=9;j++)wing(ivory,j*3+1.5,16,.91,.36,28.5,.87)
 wing(0x717271,0,30,0,57,.76,4)
 let p=at(side*54,11.7);indexWall(at(0,0),p);indexWall(p,at(side*54,-10));indexWall(at(side*54,-10),at(0,-21))
 }
 B(navy,0,14,.9,16,31,3)
 for(let i=-1.5;i<2;i++)B(ivory,i*5.25,14.7,3,1.16,31.2,2.6)
 label('PARLAMENTUL REPUBLICII MOLDOVA',21,5.6,4.87)
 stairs(34,20,12)
 }else if(id==='arta'){
 block(0xc9845e,0,-10,89,20,12.4);sideWindows(89,20,12,2,5)
 for(let i=-12;i<=12;i++){
 let x=i*3.41
 front(stone,x,3,.11,2.39,4.6);front(navy,x,3,.33,1.7,3.96)
 archWindow(x,6.4,.16,2.11,4.5,ivory)
 front(ivory,x,5.55,.47,3.42,.32)
 }
 for(let i of [-10,-2,2,10]){front(stone,i*3.41,7,.46,1.17,14,.85);roof(i*3.41,14,.45,1.07,1.4,slate)}
 front(ivory,0,12.5,.17,90,.52);front(sand,0,13.7,.35,15,2.15);pediment(14.55,14.77,.72,stone)
 label('MUZEUL NAȚIONAL DE ARTĂ',13,13.5,.61);stairs(7,6,2.63)
 }else if(id==='teodora'){
 block(sand,0,-13,15,26,10);sideWindows(15,26,10,1,6)
 for(let i of [-1,1]){archWindow(i*5,2,.07,2.45,5.6);C(stone,i*5.8,10,0,1.91,8.4,1.91);roof(i*5.8,14.2,0,2.34,3.1,blue)}
 for(let i of [-1,1]){
 for(let j=0;j<4;j++)C(ivory,i*5.8,7.6+2.1*j,0,2.01,.22,2.01)
 archWindow(i*5.8,8.35,1.93,1.4,4.9,stone)
 }
 for(let i=0;i<4;i++)front(stone,0,1.4+i*1.72,.38,15.4,.15,.29)
 archWindow(0,.27,1,4.56,6.3,stone);roof(0,8,0,4.35,3.32,blue)
 C(ivory,0,13,-12,5.1,7,5.1);roof(0,16.5,-12,6,5.4,blue)
 for(let [x,h,z] of [[-5.8,17.4,0],[5.8,17.4,0],[0,22,-12]]){C(0xe9bb55,x,h+1,z,.1,2.51,.1);B(0xe9bb55,x,h+1.42,z,1.15,.16,.17)}
 }else if(id==='alee'){
 for(let i=0;i<12;i++)for(let side of [-1,1]){
 let [a,b]=at(side*4.7,47-i*12),base=H(a,b)
 if(inRoad(a,b))continue
 pole(a,b,.65)
 inst(cube,0x806454,a,base+1.15,b,1.16,2.3,1.16,r)
 inst(cube,0xbe9d81,a,base+2.3,b,1.28,.22,1.28,r)
 inst(ball,0x3c504c,a,base+2.71,b,.41,.45,.67,r)
 inst(ball,0x384843,a,base+3.26,b,.31,.4,.32,r)
 let [tx,tz]=at(side*8,47-i*12)
 inst(circle,0x644733,tx,H(tx,tz)+2.6,tz,.33,5.2,.33)
 inst(ball,0x5d8436,tx,H(tx,tz)+6.9,tz,3.6,4.3,3.4)
 }
 }
}
