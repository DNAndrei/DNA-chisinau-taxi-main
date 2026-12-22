export function setupAtlas({roads,zones,parks,rivers,player,preview,apply,freeze,unfreeze,stop}){
 const el=document.createElement('dialog'),mini=document.getElementById('map')
 el.id='atlas';el.ariaLabel='Harta Chișinăului'
 const icon=d=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+d+'"/></svg>'
 const pin=icon('M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0')
 el.innerHTML=`<div class="topbar"><div class="finder">${icon('M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0')}<input type="search" aria-label="Caută în Chișinău" placeholder="Caută o stradă sau un sector" autocomplete="off"><div class="matches"></div></div><button id="closeMap" autofocus aria-label="Închide harta">${icon('M5 5l14 14M19 5 5 19')}</button></div>
 <div class="field"><canvas aria-label="Selectează destinația"></canvas><div class="tools">
 <button id="fitGPS" hidden title="Vezi tot traseul" aria-label="Vezi tot traseul">${icon('M4 8V4h4m8 0h4v4m0 8v4h-4m-8 0H4v-4M7 16l4-7 3 5 3-6')}</button>
 <button id="zoomIn"  aria-label="Mărește">${icon('M5 12h14M12 5v14')}</button><button id="zoomOut" aria-label="Micșorează">${icon('M5 12h14')}</button>
 <button id="locate" aria-label="Poziția mea">${icon('M12 2v3m0 14v3M2 12h3m14 0h3M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0M12 11v2')}</button></div><small>© OpenStreetMap contributors</small></div>
 <div class="sheet"><div class="inner"><div class="summary">${pin}<div aria-live="polite"><strong></strong><span class="sub"></span></div><button id="stopGPS" hidden>Oprește GPS</button></div>
 <div class="actions" hidden><button id="goGPS">${icon('M12 3 3 21l9-4 9 4z')}Condu aici</button><button id="jumpGPS">${icon('M13 2 4 14h7l-1 8 10-13h-8z')}Teleportează-te</button></div></div></div>`
 document.body.append(el)
 const $=s=>el.querySelector(s),canvas=$('canvas'),ctx=canvas.getContext('2d'),input=$('input'),matches=$('.matches')
 const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 let W,H,cx,cz,k,P,selection,frame,cache,streets,labels,low
 const px=x=>W/2+(x-cx)*k,py=z=>H/2+(z-cz)*k
 const world=(u,v)=>[cx+(u-W/2)/k,cz+(v-H/2)/k]
 function build(){
  streets=roads.filter(s=>Math.abs(s.dir)<=1)
  const names=new Map()
  cache=[new Path2D(),new Path2D(),new Path2D()]
  for(const s of streets){
   const b=cache[s.w>=10?2:s.w>=6?1:0];b.moveTo(...s.a);b.lineTo(...s.b)
   if(!s.n)continue
   if(!names.has(s.n))names.set(s.n,[])
   names.get(s.n).push(s)
  }
  labels=Object.entries(zones).map(([name,pts])=>({name,zone:true,point:pts[Math.floor(pts.length/2)],center:pts.reduce(([x,z],[a,b])=>[x+a/pts.length,z+b/pts.length],[0,0])}))
  for(const [name,list] of names){
   const s=list[Math.floor(list.length/2)]
   labels.push({name,point:[(s.a[0]+s.b[0])/2,(s.a[1]+s.b[1])/2]})
  }
  for(const t of labels)t.key=norm(t.name)
 }
 function redraw(){if(!frame)frame=requestAnimationFrame(draw)}
 function resize(){
  W=canvas.clientWidth;H=canvas.clientHeight
  const ratio=Math.min(devicePixelRatio,2)
  canvas.width=W*ratio;canvas.height=H*ratio
  ctx.setTransform(ratio,0,0,ratio,0,0)
  low=Math.min(W/21500,H/20500);redraw()
 }
 function draw(){
  frame=0;if(!el.open)return
  ctx.fillStyle='#142535';ctx.fillRect(0,0,W,H)
  ctx.save();ctx.translate(W/2,H/2);ctx.scale(k,k);ctx.translate(-cx,-cz)
  ctx.fillStyle='#204739'
  for(const q of parks){ctx.beginPath();for(const p of q)ctx.lineTo(...p);ctx.fill()}
  ctx.strokeStyle='#23618a';ctx.lineWidth=Math.max(9,1.8/k)
  for(const [q,wet] of rivers)if(wet){ctx.beginPath();for(const p of q)ctx.lineTo(...p);ctx.stroke()}
  ctx.lineJoin=ctx.lineCap='round'
  for(let i=0;i<3;i++){
   ctx.strokeStyle=['#354b5e','#52697c','#8599a8'][i]
   ctx.lineWidth=Math.max([.55,1,1.6][i]/k,[3,5,9][i]);ctx.stroke(cache[i])
  }
  const route=selection?.path||(!selection&&P.route)
  if(route?.length){
   ctx.beginPath();for(const t of route)ctx.lineTo(...t);ctx.lineTo(P.x,P.z)
   for(const [w,color] of [[8,'#102133'],[4,'#ffcb27']]){ctx.strokeStyle=color;ctx.lineWidth=w/k;ctx.stroke()}
  }
  ctx.restore()
  const used=[],shown=new Set()
  function label(name,X,Z,zone){
   const u=px(X),v=py(Z)
   if(shown.has(name)||u<0||u>W||v<14||v>H-12)return
   ctx.font=zone?'bold 14px Arial':'12px Arial';ctx.textAlign='center'
   const r=ctx.measureText(name).width/2
   if(u<r+5||u>W-r-5||u+r>W-65&&v>H-230)return
   if(used.some(([x,z,w])=>Math.abs(u-x)<w+r+13&&Math.abs(v-z)<25))return
   shown.add(name);used.push([u,v,r]);ctx.strokeStyle='#142535';ctx.lineWidth=4;ctx.strokeText(name,u,v)
   ctx.fillStyle=zone?'#f3f6fa':'#d5e0e9';ctx.fillText(name,u,v)
  }
  for(const t of labels)if(t.zone)label(t.name,...t.center,true)
  if(k>.075)for(const s of streets)if(s.n&&s.l*k>23&&s.w*k>1.1)label(s.n.replace(/^Strada /,'').replace(/^Bulevardul /,'Bd. '),(s.a[0]+s.b[0])/2,(s.a[1]+s.b[1])/2)
  ctx.save();ctx.translate(px(P.x),py(P.z));ctx.rotate(P.a)
  ctx.beginPath();ctx.moveTo(12,0);ctx.lineTo(-9,8);ctx.lineTo(-5,0);ctx.lineTo(-9,-8);ctx.closePath()
  ctx.fillStyle='#38baff';ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke();ctx.restore()
  const t=selection?.point||(!selection&&P.target)
  if(t){
   const u=px(t.x),v=py(t.z)
   ctx.beginPath();ctx.moveTo(u,v);ctx.arc(u,v-18,12,2.52,Math.PI*2+.62);ctx.closePath()
   ctx.fillStyle='#ffcb27';ctx.fill();ctx.strokeStyle='#101c29';ctx.lineWidth=2;ctx.stroke()
   ctx.beginPath();ctx.arc(u,v-18,4,0,7);ctx.fillStyle='#122231';ctx.fill()
  }
 }
 function summary(title,sub){
  $('strong').textContent=title;$('.sub').textContent=sub
  $('.actions').hidden=!selection
  $('#stopGPS').hidden=!P.custom||!!selection
  $('#fitGPS').hidden=!(selection?selection.path:P.route)?.length
  if(selection)$('#goGPS').disabled=!selection.path
  if(W!==canvas.clientWidth||H!==canvas.clientHeight)resize()
  redraw()
 }
 const pointers=new Map()
 function closeMap(){
  pointers.clear();el.close();unfreeze()
 }
 function open(){
  P=player();if(!P||el.open)return
  freeze();if(!cache)build()
  el.showModal();input.value='';matches.replaceChildren();selection=null
  cx=P.x;cz=P.z;k=.115
  summary(P.custom?P.target.s.n||'Destinație GPS':'Unde mergem?',P.custom?'Selectează alt punct pentru a schimba traseul.':'Atinge harta sau caută după nume.')
  resize()
 }
 function choose(X,Z,street){
  let best=Infinity,point
  for(const s of streets){
   if(street&&s.n!==street)continue
   const f=Math.max(0,Math.min(s.l,(X-s.a[0])*s.u+(Z-s.a[1])*s.v))
   const x=s.a[0]+s.u*f,z=s.a[1]+s.v*f,d=Math.hypot(X-x,Z-z)
   if(d<best){point={s,f,x,z,d};best=d}
  }
  if(!point||best>Math.min(450,Math.max(70,34/k))){
   selection=null;summary('Alege un punct mai aproape de drum','Poți mări harta pentru o selecție precisă.');return
  }
  selection={point,...preview(point)}
  const note=P.active?'Cursa actuală va fi anulată. ':P.online?'Comenzile se vor opri. ':''
  summary(point.s.n||'Drum fără nume',note+selection.text)
  cx=point.x;cz=point.z;redraw()
 }
 for(const [id,kind] of [['#goGPS','gps'],['#jumpGPS','jump']])$(id).onclick=()=>{
  const error=apply(selection,kind)
  if(error)summary('Destinație indisponibilă',error)
  else closeMap()
 }
 $('#stopGPS').onclick=()=>{stop();closeMap()}
 $('#closeMap').onclick=closeMap
 el.oncancel=e=>{e.preventDefault();closeMap()}
 mini.tabIndex=0;mini.role='button';mini.title='Deschide harta · M';mini.ariaLabel=mini.title
 mini.onclick=open
 mini.onkeydown=e=>{if(['Enter','Space'].includes(e.code)){e.preventDefault();open()}}
 window.addEventListener('keydown',e=>{
  if(el.open&&e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeMap();return}
  if(e.code==='KeyM'&&!e.repeat&&!e.metaKey&&!e.ctrlKey&&e.target!==input){
   e.preventDefault();e.stopImmediatePropagation();if(el.open)closeMap();else open()
  }else if(el.open){if(e.code==='Enter'&&e.target===input){e.preventDefault();matches.firstChild?.click()}e.stopImmediatePropagation()}
 },true)
 function dismiss(){matches.replaceChildren();input.blur()}
 input.oninput=()=>{
  const q=norm(input.value.trim());matches.replaceChildren();if(!q)return
  const hits=labels.filter(t=>t.key.includes(q)).sort((a,b)=>a.key.indexOf(q)-b.key.indexOf(q)||a.key.length-b.key.length).slice(0,7)
  for(const t of hits){
   let b=document.createElement('button');b.textContent=t.name+(t.zone?' · sector':'')
   b.onclick=()=>{dismiss();input.value=t.name;k=t.zone?.1:.34;choose(...t.point,t.zone?null:t.name)}
   matches.append(b)
  }
  if(!hits.length){const b=document.createElement('button');b.textContent='Niciun rezultat';b.disabled=true;matches.append(b)}
 }
 input.onfocus=input.oninput
 
 function zoom(f,u=W/2,v=H/2){
  const [X,Z]=world(u,v)
  k=Math.max(low,Math.min(2.4,k*f));cx=X-(u-W/2)/k;cz=Z-(v-H/2)/k;redraw()
 }
 $('#fitGPS').onclick=()=>{
  const points=selection?.path||P.route
  let l=P.x,r=P.x,t=P.z,b=P.z
  for(const [x,z] of points){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,z);b=Math.max(b,z)}
  k=Math.max(low,Math.min(.8,(W-118)/(r-l||1),(H-96)/(b-t||1)))
  cx=(l+r)/2+20/k;cz=(t+b)/2-8/k;redraw()
 }
 $('#zoomIn').onclick=()=>zoom(1.7)
 $('#zoomOut').onclick=()=>zoom(1/1.7)
 $('#locate').onclick=()=>{cx=P.x;cz=P.z;k=.38;redraw()}
 canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0017),e.offsetX,e.offsetY)}
 let moved
 canvas.onpointerdown=e=>{
  if(e.button!==0)return
  dismiss();canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,[e.clientX,e.clientY,e.clientX,e.clientY]);moved=pointers.size>1
 }
 canvas.onpointermove=e=>{
  const p=pointers.get(e.pointerId);if(!p)return
  const [u,v]=p,X=e.clientX,Y=e.clientY
  if(Math.hypot(X-p[2],Y-p[3])>5)moved=true
  if(!moved)return
  const other=[...pointers.values()].find(q=>q!==p)
  if(other){
   const [ox,oy]=other,r=canvas.getBoundingClientRect()
   zoom(Math.hypot(X-ox,Y-oy)/Math.max(1,Math.hypot(u-ox,v-oy)),(u+ox)/2-r.left,(v+oy)/2-r.top)
  }
  const scale=other?2*k:k;cx-=(X-u)/scale;cz-=(Y-v)/scale;p[0]=X;p[1]=Y;redraw()
 }
 canvas.onpointerup=e=>{
  if(pointers.delete(e.pointerId)&&!moved)choose(...world(e.offsetX,e.offsetY))
 }
 canvas.onpointercancel=e=>pointers.delete(e.pointerId)
 new ResizeObserver(()=>{if(el.open)resize()}).observe(canvas)
}
