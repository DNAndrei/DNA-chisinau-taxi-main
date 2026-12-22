// Same Playwright setup as tests/boot.mjs.
// node tests/lamp-replay.mjs 97 ../combined97/dist /tmp/replay left tail mirror
// Omit the scenarios to run the original headlight replay.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {createServer} from 'node:http'
import {readFile,mkdir} from 'node:fs/promises'
import {extname,resolve,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
const {chromium}=createRequire(import.meta.url)('playwright')
const [build,root=fileURLToPath(new URL('../dist/',import.meta.url)),out,side='right',...scenarios]=process.argv.slice(2)
assert.match(build||'',/^\d+$/,'Pass the expected build number')
assert.ok(['right','left'].includes(side))
const cases={
 lamp:{mode:'lamp',label:'Far',reset:'fix',hits:[['40','suspendat'],['60','desprins']]},
 tail:{mode:'tail',label:'Stop',reset:'fix',hits:[['40','suspendat'],['60','desprins']]},
 mirror:{mode:'receive',label:'Oglindă',reset:'fixă',hits:[['40','pliată'],['140','desprinsă']]}
}
if(!scenarios.length)scenarios.push('lamp')
for(const name of scenarios)assert.ok(Object.hasOwn(cases,name),'Unknown scenario '+name)
const dist=resolve(root)
const html=await readFile(resolve(dist,'index.html'),'utf8')
assert.equal(html.match(/data-build="(\d+)"/)?.[1],build,'Wrong dist build')
if(out)await mkdir(out,{recursive:true})
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm'}
const server=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname
 const file=resolve(dist,path==='/'?'index.html':'.'+decodeURIComponent(path))
 try{
  assert.ok(file.startsWith(dist+sep))
  const data=await readFile(file)
  res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'}).end(data)
 }catch{res.writeHead(404).end()}
})
await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok))
let browser
try{
 browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']})
 const page=await browser.newPage({viewport:{width:390,height:750}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(120000)
 await page.goto('http://127.0.0.1:'+server.address().port+'/#coliziuni')
 assert.equal(await page.locator('html').getAttribute('data-build'),build)
 const info=page.locator('#impactInfo')
 for(const name of scenarios){
  const {mode,label,reset,hits}=cases[name]
  await page.selectOption('#collisionMode',mode)
  await page.selectOption('#collisionSide',side==='right'?'1':'-1')
  async function capture(stage){
   const key=[build,side,name,stage].join('-')
   console.log(key,await info.textContent())
   if(out)await page.screenshot({path:resolve(out,key+'.png')})
  }
  for(const [km,state] of hits){
   await page.selectOption('#collisionSpeed',km)
   await page.click('#collisionPlay')
   await page.waitForFunction(()=>document.querySelector('#collisionPlay').textContent==='Continuă',null,{timeout:360000})
   if(name==='mirror')await page.click('#isolateTaxi')
   await capture(km)
   assert.ok((await info.textContent()).endsWith(label+' '+state))
   await page.click('#retryLab')
   await page.click('#collisionCamera')
   await page.waitForFunction(expected=>document.querySelector('#impactInfo').textContent.endsWith(expected),label+' '+reset)
   await capture(km+'-reset')
  }
 }
 assert.deepEqual(errors,[])
}finally{
 await browser?.close()
 server.close()
}
