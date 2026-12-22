import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import worker from './worker/reports.mjs'
import {bugText} from './dist/bug.mjs'

const site='https://chisinau-taxi.openghat8.chatgpt.site'
const text=bugText({x:2244.76,z:156.55,y:40.91,a:0,speed:0,version:72,street:'Ismail',mode:'La volan'})
const body={text,description:'Pod blocat pe dreapta'}
const url=site+'/api/reports'
function setup(t){
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 const env={GITHUB_REPORT_TOKEN:'secret-test',DB:{prepare(q){
  const stmt=db.prepare(q)
  return {run:()=>stmt.run(),bind:(...args)=>({run:()=>({meta:stmt.run(...args)}),first:()=>stmt.get(...args)})}
 }}}
 const post=(payload=body,origin=site)=>worker.fetch(new Request(url,{method:'POST',
  headers:{origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'},body:JSON.stringify(payload)}),env)
 const github=t.mock.method(globalThis,'fetch',async()=>Response.json({number:123},{status:201}))
 return {db,env,post,github}
}
test('fără secret, origine străină, date invalide sau captură prea mare',async t=>{
 const {env,post,github}=setup(t)
 assert.equal((await post(body,'https://example.org')).status,403)
 for(const change of [{description:' '},{text:'fake'},{photo:'a'.repeat(270000)},{photo:'<html>'}]){
  assert.equal((await post({...body,...change})).status,400)
 }
 delete env.GITHUB_REPORT_TOKEN
 assert.equal((await post()).status,503)
 assert.equal(github.mock.callCount(),0)
})
test('un singur issue pentru cereri concurente și repetate, captură temporară',async t=>{
 const {env,db,post,github}=setup(t)
 const data={...body,photo:'/9j/2Q==',description:'Dâmb @admin #15 ~~~'}
 const results=await Promise.all([post(data),post(data)])
 assert.ok(results.some(r=>r.status===201))
 assert.deepEqual(await (await post(data)).json(),{number:123,duplicate:true})
 assert.equal(github.mock.callCount(),1)
 const [endpoint,options]=github.mock.calls[0].arguments
 assert.equal(endpoint,'https://api.github.com/repos/lu4sh1i/chisinau-taxi/issues')
 assert.equal(options.redirect,'manual')
 assert.equal(options.headers.Authorization,'Bearer secret-test')
 const issue=JSON.parse(options.body)
 assert.deepEqual(issue.labels,['bug','in-game-report'])
 assert.doesNotMatch(options.body,/@admin|#15|secret-test/)
 assert.match(issue.body,/#bug,2244.76,156.55,40.91,90/)
 const photo=issue.body.match(/https:[^)]+\.jpg/)[0]
 assert.equal((await worker.fetch(new Request(photo),env)).headers.get('Content-Type'),'image/jpeg')
 db.exec('UPDATE reports SET created=0')
 assert.equal((await worker.fetch(new Request(photo),env)).status,404)
})
test('refuz GitHub fără succes fals, reîncercare și limitare',async t=>{
 const {post,github}=setup(t)
 github.mock.mockImplementationOnce(async()=>new Response('no',{status:403}))
 assert.equal((await post()).status,502)
 for(let i=0;i<4;i++)assert.equal((await post({...body,description:body.description+i})).status,201)
 assert.equal((await post()).status,429)
})
test('jocul rămâne accesibil fără token',async()=>{
 const result=await worker.fetch(new Request(site),{ASSETS:{fetch:()=>new Response('joc')}})
 assert.equal(await result.text(),'joc')
})
test('o trimitere neconfirmată poate fi reluată după 5 minute',async t=>{
 const {db,post,github}=setup(t)
 t.mock.method(console,'error',()=>{})
 github.mock.mockImplementationOnce(async()=>{throw new Error('offline')})
 assert.equal((await post()).status,502)
 assert.equal((await post()).status,409)
 db.exec('UPDATE reports SET created=created-301000')
 assert.equal((await post()).status,201)
 assert.equal(github.mock.callCount(),2)
})
test('nu trimite tokenul către o adresă redirecționată',async t=>{
 const {post,github}=setup(t)
 t.mock.method(console,'error',()=>{})
 github.mock.mockImplementationOnce(async()=>Response.redirect('https://example.org/',307))
 assert.equal((await post()).status,502)
 assert.equal(github.mock.callCount(),1)
 assert.equal(github.mock.calls[0].arguments[1].redirect,'manual')
})
