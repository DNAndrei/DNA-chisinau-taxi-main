// Încărcarea fișierelor de date ale jocului.
// Orice eroare spune ce fișier a lipsit și de ce, ca jucătorul și raportul `bug` să aibă un motiv clar.
// Lista datelor obligatorii și opționale: docs/Date-incarcate.md

export class DataError extends Error{
  constructor(file,reason,status=0){
    super(file+': '+reason)
    this.name='DataError'
    this.file=file
    this.reason=reason
    this.status=status
  }
}

const fileOf=url=>String(url).split('?')[0]

// Versiunea publicată, din <html data-build> (index.html). În teste, fără document, rămâne goală.
export const BUILD=globalThis.document?.documentElement?.dataset?.build||''

// Adaugă ?v=<build> unei adrese din joc, ca browserul să nu amestece fișiere din lansări diferite.
export function versioned(url,build=BUILD){
  if(!build||/[?&]v=/.test(url))return url
  return url+(url.includes('?')?'&':'?')+'v='+encodeURIComponent(build)
}

// Descarcă un fișier și verifică răspunsul. `kind` este 'json' sau 'binary'.
export async function loadData(url,{kind='json',fetcher=globalThis.fetch}={}){
  const file=fileOf(url)
  let response
  try{response=await fetcher(versioned(url))}
  catch(e){throw new DataError(file,'rețeaua nu a răspuns ('+(e?.message||e)+')')}
  if(!response.ok)throw new DataError(file,'serverul a răspuns '+response.status,response.status)
  // Unele gazde trimit pagina principală în locul unui fișier lipsă: o recunoaștem după tip.
  const type=response.headers?.get?.('content-type')||''
  if(type.includes('text/html'))throw new DataError(file,'serverul a trimis o pagină HTML în locul datelor',response.status)
  if(kind==='binary'){
    const data=await response.arrayBuffer()
    if(!data.byteLength)throw new DataError(file,'fișierul este gol',response.status)
    return data
  }
  const text=await response.text()
  try{return JSON.parse(text)}
  catch{throw new DataError(file,'fișierul este corupt (JSON invalid)',response.status)}
}

// Date fără de care jocul nu poate porni. La eroare arată ecranul de eroare și oprește pornirea
// fără excepții netratate: promisiunea întoarsă nu se mai rezolvă.
export async function required(url,options={}){
  try{return await loadData(url,options)}
  catch(e){
    (options.onError||showLoadError)(e)
    return new Promise(()=>{})
  }
}

// Date fără de care jocul merge mai departe, cu o parte dezactivată.
export async function optional(url,fallback,options={}){
  try{return await loadData(url,options)}
  catch(e){
    console.warn('Date opționale indisponibile · '+e.message);
    (options.onWarning||(()=>{}))(e)
    return typeof fallback==='function'?fallback():fallback
  }
}

// Textul pe care jucătorul îl poate copia într-un raport de eroare.
export function reportText(error,{href=globalThis.location?.href||'',agent=globalThis.navigator?.userAgent||'',time=new Date().toISOString()}={}){
  return ['Jocul nu a pornit.',
    'Fișier: '+(error?.file||'necunoscut'),
    'Motiv: '+(error?.reason||error?.message||String(error)),
    'Adresă: '+href,
    'Browser: '+agent,
    'Ora: '+time].join('\n')
}

let shown=false
export function showLoadError(error,doc=globalThis.document){
  console.error('Eroare la pornire',error)
  if(!doc||shown)return
  shown=true
  doc.getElementById('msg')?.setAttribute('hidden','')
  const box=doc.createElement('div')
  box.id='loadError'
  box.setAttribute('role','alertdialog')
  box.setAttribute('aria-modal','true')
  box.setAttribute('aria-labelledby','loadErrorTitle')
  box.setAttribute('aria-describedby','loadErrorText')
  box.style.cssText='position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;padding:20px;background:#091628cc;touch-action:auto;user-select:text;-webkit-user-select:text'
  const details=reportText(error)
  box.innerHTML=`<div style="max-width:440px;width:100%;background:#101821;border:1px solid #ffffff30;border-radius:17px;padding:20px;display:flex;flex-direction:column;gap:12px">
<h2 id="loadErrorTitle" style="font-size:20px">Jocul nu a putut porni</h2>
<p id="loadErrorText" style="margin:0;font-weight:400;line-height:1.4"></p>
<p style="margin:0;font-weight:400;font-size:13px;color:#cad2db">Verifică conexiunea și încearcă din nou. Dacă eroarea se repetă, copiază detaliile de mai jos într-un raport de eroare.</p>
<pre id="loadErrorDetails" tabindex="0" style="margin:0;padding:10px;max-height:30vh;overflow:auto;white-space:pre-wrap;word-break:break-word;font:12px/1.4 monospace;background:#0b1118;border-radius:10px"></pre>
<div style="display:flex;gap:10px;flex-wrap:wrap"><button type="button" id="loadErrorRetry" style="padding:0 22px;background:#ffcb27;color:#161c23">Încearcă din nou</button><button type="button" id="loadErrorCopy" style="padding:0 22px">Copiază detaliile</button></div></div>`
  box.querySelector('#loadErrorText').textContent='Nu s-a încărcat '+(error?.file||'un fișier necesar')+': '+(error?.reason||error?.message||error)+'.'
  box.querySelector('#loadErrorDetails').textContent=details
  box.querySelector('#loadErrorRetry').onclick=()=>globalThis.location?.reload()
  const copy=box.querySelector('#loadErrorCopy')
  copy.onclick=async()=>{
    try{await globalThis.navigator.clipboard.writeText(details);copy.textContent='Copiat'}
    catch{
      const range=doc.createRange();range.selectNodeContents(box.querySelector('#loadErrorDetails'))
      const sel=doc.getSelection();sel.removeAllRanges();sel.addRange(range);copy.textContent='Selectat: copiază manual'
    }
  }
  doc.body.append(box)
  box.querySelector('#loadErrorRetry').focus()
}

// Un raport se trimite o singură dată, fără reluări automate.
export function sendReport(payload){
  return fetch('/api/reports',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(payload),signal:AbortSignal.timeout(18000)})
}
