import {sendReport} from './loader.mjs'
const fmt=(n,d=2)=>Number.isFinite(n)?n.toFixed(d):'—'
export function bugText({x,z,y,a,speed,street,lab,car,profile,version,xray,hit,mode}){
 const q=car?.state
 const angle=(a*180/Math.PI+450)%360
 const compass=['N','NE','E','SE','S','SV','V','NV'][Math.round(angle/45)%8]
 const wheels=(q?.corners||[]).map(c=>{
  const name=(c.f>0?'Față':'Spate')+(c.r<0?' stânga':' dreapta')
  return name+' · '+(c.grounded==null?'necunoscut':c.grounded?'contact':'liberă')+(Number.isFinite(c.travel)?' · suspensie '+fmt(c.travel*100,1)+' cm':'')+(c.skid?' · derapaj':'')
 })
 return [
 'Chișinău Taxi · versiunea '+version+' · '+new Date().toISOString(),
 street+' · '+mode,
 lab?'Poligon · fără coordonate GPS':'GPS aproximativ · '+fmt(47.0243-z/111180,6)+', '+fmt(28.832+x/76020,6),
 'X '+fmt(x)+' m · Z '+fmt(z)+' m · altitudine Y '+fmt(y)+' m',
 'Orientare '+compass+' '+fmt(angle,1)+'° · '+fmt(Math.abs(speed)*3.6,1)+' km/h'+(speed<-.015?' · marșarier':''),
 car?.jolt?'Jolt · '+profile:car?'Rapier':'Fizică simplificată',
 'Avarii taxi · '+(q?fmt(q.damage*100,1)+'%':'indisponibile')+(q?.overturned?' · răsturnat':'')+(q?.airborne?' · în aer':''),
 ...wheels,
 xray?'X-ray activ · ultimul contact '+(hit||'neînregistrat'):'X-ray oprit'
 ].join('\n')
}

export function preview(dialog,frame,close){
 const panel=document.createElement('div')
 panel.id='bugPreview'
 panel.innerHTML=`<style>
 #codeDialog:has(#bugPreview){width:min(500px,94vw);margin:auto;max-height:92dvh;overflow:auto;overscroll-behavior:contain}
 #codeDialog #bugPreview{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;color:white;text-align:left}
 #bugPreview header{display:flex;align-items:center;justify-content:space-between;font-size:18px}
 #bugPreview canvas{position:static;display:block;width:100%;height:auto;max-height:24dvh;object-fit:contain;background:#08121b;border-radius:10px;touch-action:pan-y}
 #bugPreview textarea,#bugPreview pre{box-sizing:border-box;width:100%;min-width:0;margin:0;padding:10px;border:1px solid #ffffff25;background:#09131e;color:#eff6fc;border-radius:10px;font:16px/1.35 system-ui;user-select:text;-webkit-user-select:text;touch-action:pan-y}
 #bugPreview pre{font:12px/1.45 monospace;white-space:pre-wrap;overflow-wrap:anywhere;max-height:20dvh;overflow:auto}
 #codeDialog #bugPreview .exports{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
 #codeDialog #bugPreview .exports button{padding:0 3px;font-size:clamp(12px,3.55vw,14px)}
 #bugPreview .exports button:first-child,#bugPreview .exports:has(.share[hidden]) button:last-child{grid-column:1/-1}
 #bugPreview .exports button:disabled{opacity:.55}
 #bugPreview .exports button{flex:auto;font-size:14px;padding:0 9px}
 #bugPreview small{font:400 12px/1.35 system-ui;text-transform:none;letter-spacing:normal}
 #codeDialog #bugPreview header button{background:#253442;color:white;width:38px;height:38px}
 #bugPreview .exports button[hidden]{display:none}
 #codeDialog #bugPreview .exports{margin:0;gap:8px}
 #codeDialog #bugPreview .sendReport{width:100%;background:#ffce32;color:#101b27}
 #codeDialog #bugPreview .sendReport:disabled{opacity:.6}
 #codeDialog #bugPreview .attach{display:flex;align-items:center;gap:8px;font-size:14px}
 #codeDialog #bugPreview .attach[hidden]{display:none}
 #codeDialog #bugPreview .attach input{flex:none;width:20px;height:20px;accent-color:#ffce32}
 #codeDialog #bugPreview .receipt{color:#ffdc71;overflow-wrap:anywhere}
 </style><header>Raport de eroare<button aria-label="Închide raportul">×</button></header>
 <textarea rows="2" maxlength="1600" placeholder="Ce s-a întâmplat?" aria-label="Descriere"></textarea><pre></pre>
 <label class="attach"><input type="checkbox">Include captura din joc</label>
 <small>Descrierea și diagnosticul ajung în GitHub la echipa jocului. Evită datele personale. Oricine are linkul capturii o poate vedea 7 zile.</small>
 <button class="sendReport" type="button">Trimite pe GitHub</button>
 <small class="receipt" role="status"></small>
 <small class="local" role="status">Nimic nu se trimite automat.</small>
 <div class="exports"><button disabled>Copiează textul și poza</button><button>Copiează textul</button><button disabled>Copiează poza</button><button>Salvează poza</button><button class="share">Distribuie</button><button>Anulează</button></div>`
 dialog.append(panel)
 const [exit,send,both,copy,photo,save,share,cancel]=panel.querySelectorAll('button')
 const note=panel.querySelector('.local'),desc=panel.querySelector('textarea'),details=panel.querySelector('pre')
 details.textContent=frame.text
 const attach=panel.querySelector('.attach input'),receipt=panel.querySelector('.receipt')
 attach.parentElement.hidden=!frame.canvas
 send.onclick=async()=>{
  const description=desc.value.trim()
  if(description.length<5){receipt.textContent='Descrie problema în cel puțin 5 caractere.';desc.focus();return}
  send.disabled=desc.disabled=attach.disabled=true
  receipt.textContent='Se trimite…'
  try{
   const payload={description,text:frame.text}
   if(attach.checked)payload.photo=compress(frame.canvas)
   const response=await sendReport(payload)
   if(!response.ok){
    receipt.textContent=({400:'Verifică descrierea sau încearcă fără captură.',409:'Raportul este în curs de verificare. Revino mai târziu.',
     429:'Prea multe rapoarte. Încearcă peste o oră.',503:'Trimiterea nu este configurată. Poți copia raportul.'})[response.status]||'GitHub nu a confirmat trimiterea. Poți copia raportul.'
    return
   }
   const result=await response.json()
   if(!Number.isSafeInteger(result.number)||result.number<1)throw Error()
   send.textContent=(result.duplicate?'Deja raportat · #':'Issue creat · #')+result.number
   receipt.textContent=result.duplicate?'Există deja un raport similar. Nu am trimis o copie.':'GitHub a confirmat primirea raportului.'
   send.onclick=null
  }catch{receipt.textContent='Trimiterea nu a fost confirmată. Poți reîncerca sau copia raportul.'}
  finally{if(send.onclick)send.disabled=desc.disabled=attach.disabled=false}
 }
 exit.onclick=cancel.onclick=close
 const text=()=>[desc.value.trim(),frame.text].filter(Boolean).join('\n\n')
 copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(text());note.textContent='Text copiat.'}
  catch{
   const temp=document.createElement('textarea')
   temp.value=text();panel.append(temp);temp.focus();temp.select()
   if(document.execCommand?.('copy')){note.textContent='Text copiat.';temp.remove()}
   else note.textContent='Copiază manual textul selectat.'
  }
 }
 save.disabled=true;share.hidden=true
 function unavailable(){both.hidden=photo.hidden=save.hidden=true;note.textContent='Captura nu este disponibilă. Poți copia textul.'}
 if(!frame.canvas)unavailable()
 else{
  panel.querySelector('header').after(frame.canvas)
  try{frame.canvas.toBlob(blob=>{
   if(!panel.isConnected)return
   if(!blob){unavailable();return}
   const file=new File([blob],'chisinau-taxi-'+Date.now()+'.png',{type:'image/png'})
   if(navigator.clipboard?.write&&window.ClipboardItem){
    // One item works on platforms that only keep the first item. Rich editors
    // can paste the combined HTML, while other apps can choose PNG or text.
    const reader=new FileReader()
    photo.disabled=false
    photo.onclick=()=>write(false)
    both.onclick=()=>write(true)
    reader.onload=()=>{both.disabled=false}
    reader.onerror=()=>{both.hidden=true;note.textContent='Copiază textul și poza separat.'}
    reader.readAsDataURL(blob)
    async function write(combined){
     try{
      const data={}
      if(combined){
       const plain=text(),pre=document.createElement('pre'),img=document.createElement('img')
       pre.textContent=plain;img.src=reader.result;img.alt='Captură din Chișinău Taxi'
       data['text/html']=new Blob([pre.outerHTML,img.outerHTML],{type:'text/html'})
       data['text/plain']=new Blob([plain],{type:'text/plain'})
      }
      data['image/png']=blob
      await navigator.clipboard.write([new ClipboardItem(data)])
      note.textContent=combined?'Text și poză copiate. Dacă apare doar una, copiază separat.':'Poză copiată.'
     }catch{
      note.textContent=combined?'Copierea împreună a eșuat. Încearcă butoanele separate.':'Nu pot copia poza. Folosește „Salvează poza”.'
     }
    }
   }else{
    both.hidden=photo.hidden=true
    note.textContent='Browserul nu permite copierea pozei. Poți salva poza și copia textul.'
   }
   save.disabled=false
   save.onclick=()=>{
    const link=document.createElement('a')
    link.href=URL.createObjectURL(file);link.download=file.name
    panel.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
   }
   if(navigator.share&&navigator.canShare?.({files:[file]})){
    share.hidden=false
    share.onclick=async()=>{
     try{await navigator.share({title:'Chișinău Taxi',text:text(),files:[file]})}
     catch(e){if(e.name!=='AbortError')note.textContent='Poți salva poza și copia textul separat.'}
    }
   }
  },'image/png')}catch{unavailable()}
 }
 dialog.scrollTop=0;exit.focus({preventScroll:true})
}

function compress(source){
 const c=document.createElement('canvas')
 for(const size of [1152,800,540]){
  const scale=Math.min(1,size/Math.max(source.width,source.height))
  c.width=Math.round(source.width*scale);c.height=Math.round(source.height*scale)
  c.getContext('2d').drawImage(source,0,0,c.width,c.height)
  const data=c.toDataURL('image/jpeg',.72).split(',')[1]
  if(data&&data.length<=240000)return data
 }
 throw Error('Captură prea mare')
}
