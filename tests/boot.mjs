// Test de pornire: încarcă jocul în Chromium și eșuează la orice eroare de pagină.
// Cere Playwright instalat separat (nu este dependență a proiectului):
//   npm install --no-save playwright && npx playwright install chromium
// Rulează: npm run test:boot
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname,join,normalize} from 'node:path'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
const require=createRequire(import.meta.url)
let chromium
try{({chromium}=require('playwright'))}catch{
  console.error('Playwright lipsește. Rulează: npm install --no-save playwright && npx playwright install chromium')
  process.exit(2)
}
const dist=fileURLToPath(new URL('../dist/',import.meta.url))
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.webp':'image/webp','.jpg':'image/jpeg','.bin':'application/octet-stream','.mp3':'audio/mpeg','.wav':'audio/wav','.txt':'text/plain'}
const server=createServer(async(req,res)=>{
  const path=normalize(decodeURIComponent(new URL(req.url,'http://x').pathname)).replace(/^(\.\.[/\\])+/,'')
  try{
    const file=join(dist,path.endsWith('/')?path+'index.html':path)
    const body=await readFile(file)
    res.writeHead(200,{'content-type':types[extname(file)]||'application/octet-stream'}).end(body)
  }catch{res.writeHead(404).end('lipsește')}
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const base='http://127.0.0.1:'+server.address().port+'/'
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']})
let failed=0
for(const [name,hash] of [['poligon','#poligon'],['oraș','']]){
  const page=await browser.newPage({viewport:{width:390,height:750}})
  const errors=[],missing=[],logs=[]
  let timing=''
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(['error','warning'].includes(m.type()))logs.push(m.type()+': '+m.text().slice(0,200))})
  page.on('response',r=>{if(r.status()>=400)missing.push(r.status()+' '+r.url().replace(base,''))})
  try{
    const start=Date.now()
    await page.goto(base+hash,{waitUntil:'load'})
    // Consola de coduri se creează la sfârșitul inițializării; este semnalul că jocul a pornit.
    await page.waitForSelector('#codeDialog',{state:'attached',timeout:90000})
    timing=((Date.now()-start)/1000).toFixed(1)+' s'
    // Pe rendarea software din CI, firul principal poate fi ocupat zeci de secunde în oraș.
    await page.waitForSelector('#world',{state:'attached',timeout:90000})
    await page.waitForTimeout(3000)
  }catch(e){
    errors.push('Jocul nu a pornit: '+e.message.split('\n')[0])
    const state=await page.evaluate(()=>({url:location.href,canvases:[...document.querySelectorAll('canvas')].map(c=>c.id||'(fără id)'),body:[...document.body.children].slice(0,12).map(n=>n.tagName+(n.id?'#'+n.id:'')),dialog:!!document.querySelector('#codeDialog')})).catch(x=>({eroare:x.message}))
    errors.push('Stare pagină: '+JSON.stringify(state),...logs.slice(0,8).map(l=>'Consolă · '+l))
  }
  const problems=[...errors,...missing]
  console.log(problems.length?'EȘEC':'OK','·',name,timing&&'· pornit în '+timing,problems.length?'\n  '+problems.join('\n  '):'')
  if(problems.length)failed++
  await page.close()
}
// Fișiere stricate sau lipsă: jocul arată ecranul de eroare (obligatorii) sau pornește mai departe (opționale).
const faults=[
  ['lipsește rules.json','rules.json',{status:404,body:'lipsește'},'rules.json'],
  ['ciocana.json corupt','ciocana.json',{status:200,contentType:'application/json',body:'{"x":'},'corupt'],
  ['fără dispatch.json (opțional)','dispatch.json',{status:404,body:'lipsește'},null]]
for(const [name,file,reply,expected] of faults){
  const page=await browser.newPage({viewport:{width:390,height:750}})
  const errors=[]
  page.on('pageerror',e=>errors.push('Excepție netratată: '+e.message))
  await page.route(url=>new URL(url).pathname.endsWith('/'+file),route=>route.fulfill(reply))
  try{
    await page.goto(base,{waitUntil:'load'})
    if(expected){
      const box=await page.waitForSelector('#loadError',{state:'visible',timeout:90000})
      const text=await box.textContent()
      if(!text.includes(file)||!text.includes(expected))errors.push('Mesaj neclar: '+text.slice(0,200))
      if(await page.$('#codeDialog'))errors.push('Jocul a continuat pornirea după eroare')
      const focused=await page.evaluate(()=>document.activeElement?.id)
      if(focused!=='loadErrorRetry')errors.push('Butonul de reîncercare nu are focus')
    }else{
      await page.waitForSelector('#codeDialog',{state:'attached',timeout:90000})
      if(await page.$('#loadError'))errors.push('Ecranul de eroare a apărut pentru date opționale')
    }
    await page.waitForTimeout(500)
  }catch(e){errors.push('Așteptarea a eșuat: '+e.message.split('\n')[0])}
  console.log(errors.length?'EȘEC':'OK','·',name,errors.length?'\n  '+errors.join('\n  '):'')
  if(errors.length)failed++
  await page.close()
}
await browser.close();server.close()
process.exit(failed?1:0)
