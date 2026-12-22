import {preview} from './bug.mjs'
export function consoleTools(T,scene,car,paused,freeze,snapshot){
 const dialog=document.createElement('dialog'),badge=document.createElement('button')
 dialog.id='codeDialog';badge.id='xrayBadge';badge.hidden=true
 dialog.innerHTML=`<form><label for="commandLine">Consolă de coduri</label><div><input id="commandLine" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="32" placeholder="help"><button>OK</button><button type="button" aria-label="Închide">×</button></div><button type="button" id="bugButton">Raportează o eroare</button><ul id="codeList" hidden></ul><small role="status"></small></form>`
 const css=document.createElement('style')
 css.textContent=`
 #codeDialog{box-sizing:border-box;width:min(380px,92vw);padding:16px;background:#101b27;margin:15vh auto auto;font:600 15px system-ui}
 #codeDialog div{display:flex;gap:6px;margin:10px 0}
 #codeDialog input,#codeDialog button{position:static;box-sizing:border-box;min-width:0;height:44px;border:1px solid #ffffff36;border-radius:10px;background:#253442;color:white;font:600 16px system-ui;padding:0 12px;touch-action:manipulation}
 #codeDialog input{flex:1;user-select:text;font:16px monospace;outline-color:#ffce32}
 #codeDialog button:first-of-type{background:#ffce32;color:#101b27}
 #codeDialog small{color:#d8e6f3}
 #codeDialog #bugButton{width:100%;margin:0 0 10px;background:#253442;color:white}
 #codeList{list-style:none;margin:0 0 10px;padding:0;display:grid;gap:6px}
 #codeList li{display:flex;gap:10px;align-items:baseline;padding:8px 10px;border:1px solid #ffffff1f;border-radius:10px;background:#0b1520}
 #codeList b{font:700 14px monospace;color:#ffce32;min-width:52px}
 #codeList span{font-size:13px;color:#d8e6f3;font-weight:500}
 #xrayBadge:not([hidden]){position:fixed;display:block;top:24%;left:50%;transform:translateX(-50%);z-index:6;background:#07121ded;color:#80ebff;border:1px solid currentColor;border-radius:10px;padding:8px 12px;width:max-content;max-width:90vw;font:600 12px/1.45 system-ui;white-space:pre-line;touch-action:manipulation}
 `
 css.textContent+='#absPanel{position:fixed;left:14px;top:38%;z-index:6;margin:0;padding:10px 14px;border-radius:12px;background:#07121de6;color:#d8e6f3;font:600 12px/1.6 Consolas,monospace;pointer-events:none;max-width:94vw;white-space:pre-wrap}'
 document.head.append(css);document.body.append(dialog,badge)
 const form=dialog.firstChild,input=form.querySelector('input'),hint=form.lastChild,list=form.querySelector('#codeList')
 let overlay,frame
 function open(){
  if(paused()||document.querySelector('dialog[open]'))return
  freeze(true)
  frame=snapshot(!!overlay,overlay?.lastContact())
  input.value='';list.hidden=true;hint.textContent='Scrie help pentru lista de coduri.'
  dialog.showModal();input.focus()
 }
 function close(){if(dialog.open){dialog.close();dialog.querySelector('#bugPreview')?.remove();form.hidden=false;frame=null;freeze(false)}}
 const commands=[['bug','Raport de eroare cu captură și date de diagnostic'],['xray','Arată formele de coliziune Jolt'],['abs','ABS pe fiecare roată: alunecare, frână, motivul activării'],['plin','Umple rezervorul și bateria'],['rezerva','Lasă 12% combustibil, pentru probă'],['help','Afișează această listă']]
 function showHelp(){
  list.replaceChildren(...commands.map(([name,text])=>{const li=document.createElement('li'),b=document.createElement('b'),span=document.createElement('span');b.textContent=name;span.textContent=text;li.append(b,span);return li}))
  list.hidden=false;hint.textContent=''
 }
 function report(){form.hidden=true;preview(dialog,frame,close)}
 form.querySelector('#bugButton').onclick=report
 function toggle(){
  if(overlay){overlay.dispose();overlay=null;badge.hidden=true;badge.textContent=''}
  else{overlay=wireframe(T,scene,car,badge);badge.hidden=false}
 }
 badge.onclick=toggle;badge.ariaLabel='Oprește X-ray'
 // Live ABS readings, ten times a second.
 let panel=null,due=0
 function toggleAbs(){
  if(panel){panel.remove();panel=null;return}
  panel=document.createElement('pre');panel.id='absPanel';document.body.append(panel)
 }
 function drawAbs(){
  const now=performance.now()
  if(!panel||now<due)return
  due=now+100
  const q=car.state,names=['FS','SS','FD','SD']
  panel.textContent='ABS '+(q.absActive?'ACTIV '+(q.abs?.rate||0).toFixed(1)+' Hz':'liber')+' · '+(q.speed*3.6).toFixed(0)+' km/h · pedală '+Math.round((q.pedal||0)*100)+'%\n'+
   car.brakeInfo().map((c,i)=>names[i]+'  alunecare '+(c.slip*100).toFixed(0).padStart(3)+'%  frână '+c.torque.toFixed(0).padStart(4)+' Nm  '+(c.abs?c.why||'activ':'—')).join('\n')
 }
 dialog.oncancel=e=>{e.preventDefault();close()}
 form.querySelector('[type=button]').onclick=close
 form.onsubmit=e=>{
  e.preventDefault()
  const code=input.value.trim().toLowerCase()
  if(code==='bug'){report();return}
  if(code==='help'){showHelp();input.select();return}
  if(code==='abs'){if(!car?.brakeInfo){hint.textContent='ABS necesită motorul Jolt.';return}toggleAbs();close();return}
  if(code==='plin'||code==='rezerva'){car?.refuel?.(code==='plin'?1:.12);close();return}
  if(code!=='xray'){list.hidden=true;hint.textContent='Cod necunoscut. Scrie help pentru lista de coduri.';input.select();return}
  if(!car?.inspect){hint.textContent='X-ray necesită motorul Jolt.';return}
  toggle();close()
 }
 window.addEventListener('keydown',e=>{
  if(dialog.open){
   e.stopImmediatePropagation()
   if(e.key==='Escape'){e.preventDefault();close()}
   return
  }
  if((e.key==='\\'||e.code==='Backslash')&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!paused()&&!e.target.matches?.('input,textarea,select,[contenteditable]')){
   e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)open()
  }
 },true)
 window.addEventListener('keyup',e=>{if(dialog.open)e.stopImmediatePropagation()},true)
 return {open,draw(){overlay?.draw();drawAbs()}}
}

function wireframe(T,scene,car,badge){
 const cache=new Map(),layers={}
 for(const [name,color,opacity] of [['ground',0x9baebc,.23],['deck',0x22dbff,.52],['wall',0xffb52b,.85],['vehicle',0xbe95ff,.9],['hit',0xff3049,1],['wheel',0x47ff81,1]]){
  const g=new T.BufferGeometry(),m=new T.LineBasicMaterial({color,opacity,transparent:true,depthTest:false,depthWrite:false,fog:false})
  const obj=new T.LineSegments(g,m)
  obj.frustumCulled=false;obj.renderOrder=900+Object.keys(layers).length;scene.add(obj)
  layers[name]={obj,data:[]}
 }
 let recent='',lastId=-1,until=0
 function draw(){
  const {x,z}=car.state,seen=new Set(),support=new Set()
  for(const l of Object.values(layers))l.data.length=0
  car.inspect((id,label,kind,hit,dynamic,read)=>{
   seen.add(id)
   let item=cache.get(id)
   if(dynamic||!item){item={v:read(),label};cache.set(id,item)}
   if(hit){lastId=id;recent=label+' #'+id;until=performance.now()+1200}
   const a=item.v,out=layers[hit||id===lastId&&performance.now()<until?'hit':kind].data
   for(let i=0;i<a.length;i+=9){
    if(kind!=='wall'&&((a[i]-x)**2+(a[i+2]-z)**2>24**2))continue
    for(let k=0;k<9;k+=3){
     const j=i+k,h=i+(k+3)%9
     out.push(a[j],a[j+1],a[j+2],a[h],a[h+1],a[h+2])
    }
   }
  },(id,x,y,z)=>{
   support.add(cache.get(id)?.label||'Suprafață')
   layers.wheel.data.push(x-.23,y,z,x+.23,y,z,x,y-.12,z,x,y+.42,z,x,y,z-.23,x,y,z+.23)
  })
  for(const id of cache.keys())if(!seen.has(id))cache.delete(id)
  for(const {obj,data} of Object.values(layers)){
   let g=obj.geometry,p=g.attributes.position
   if(!p||p.array.length<data.length){
    g.dispose();obj.geometry=g=new T.BufferGeometry()
    p=new T.BufferAttribute(new Float32Array(Math.max(768,data.length*2)),3).setUsage(T.DynamicDrawUsage)
    g.setAttribute('position',p)
   }
   p.array.set(data);p.needsUpdate=true;g.setDrawRange(0,data.length/3)
  }
  const hit=performance.now()<until
  const txt='X-RAY   ·   '+(hit?recent:[...support].join(' + ')||'Fără sprijin')+'   ×'
  if(badge.textContent!==txt)badge.textContent=txt
  badge.style.color=hit?'#ff7b82':'#80ebff'
 }
 return {draw,lastContact:()=>recent,dispose(){for(const {obj} of Object.values(layers)){scene.remove(obj);obj.geometry.dispose();obj.material.dispose()}cache.clear()}}
}
