import assert from 'node:assert/strict'
import {test} from 'node:test'
import {parseTitle,countSteps,linkedPulls,stageOf,renderLine,renderList,replaceBetween,START,END} from './scripts/update-progress.mjs'

const issue=(o={})=>({number:62,state:'open',title:'Refactorizare R3 · Economie și setări',body:'## Pași de verificat\n\n- [x] unu\n- [ ] doi\n\n## Urmărire\n- [ ] altceva',labels:[],assignees:[],...o})
const pr=(o={})=>({number:70,state:'open',draft:false,merged_at:null,body:'Refs #62 · parte din #58',...o})

test('titlul: cod și text', ()=>{
  assert.deepEqual(parseTitle('Refactorizare R0 · Verificări automate',59),{code:'R0',title:'Verificări automate'})
  assert.deepEqual(parseTitle('Titlu fără cod',7),{code:'#7',title:'Titlu fără cod'})
})

test('pașii se numără doar din secțiunea Pași de verificat', ()=>{
  assert.deepEqual(countSteps(issue().body),{done:1,total:2})
  assert.deepEqual(countSteps('fără secțiune'),{done:0,total:0})
  assert.deepEqual(countSteps('## Pași de verificat\n- [X] a\n- [x] b'),{done:2,total:2})
})

test('PR-urile se leagă doar prin Refs/Closes/Fixes/Resolves cu numărul exact', ()=>{
  const pulls=[pr(),pr({number:71,body:'Refs #620'}),pr({number:72,body:'vezi #62'}),pr({number:73,body:'closes #62'})]
  assert.deepEqual(linkedPulls(62,pulls).map(p=>p.number),[70,73])
  assert.equal(linkedPulls(58,[pr()]).length,0)   // numărul părintelui din „parte din #58” nu contează
})

test('stadii: Planificat, În lucru, Blocat, În testare, Finalizat', ()=>{
  const none={done:0,total:0},part={done:1,total:2},all={done:2,total:2}
  assert.equal(stageOf(issue(),[],none),'Planificat')
  assert.equal(stageOf(issue({assignees:[{login:'a'}]}),[],none),'În lucru')
  assert.equal(stageOf(issue({labels:[{name:'blocat'}]}),[pr()],none),'Blocat')
  assert.equal(stageOf(issue({labels:[{name:'blocat'}],state:'closed'}),[],none),'Finalizat')
  assert.equal(stageOf(issue(),[pr()],part),'În testare')
  assert.equal(stageOf(issue(),[pr({draft:true})],part),'În lucru')
  assert.equal(stageOf(issue(),[pr({state:'closed',merged_at:'2026-12-17'})],part),'În lucru')
  assert.equal(stageOf(issue(),[pr({state:'closed',merged_at:'2026-12-17'})],all),'În testare')
  assert.equal(stageOf(issue(),[pr({state:'closed',merged_at:null})],part),'Planificat')   // PR închis fără integrare
  assert.equal(stageOf(issue({state:'closed'}),[],none),'Finalizat')
})

test('linia are caseta, stadiul și progresul', ()=>{
  assert.equal(renderLine(issue(),[pr()]),'- [ ] #62 — **R3 · În testare** — Economie și setări (1/2)')
  assert.equal(renderLine(issue({state:'closed',body:''}),[]),'- [x] #62 — **R3 · Finalizat** — Economie și setări')
})

test('lista este sortată după număr', ()=>{
  const out=renderList([issue({number:63,title:'X R4 · b'}),issue({number:59,title:'X R0 · a'})],[])
  assert.deepEqual(out.split('\n').map(l=>l.match(/#(\d+)/)[1]),['59','63'])
})

test('înlocuirea păstrează textul din jur și este idempotentă', ()=>{
  const body=`înainte\n${START}\nvechi\n${END}\ndupă`
  const once=replaceBetween(body,'nou')
  assert.equal(once,`înainte\n${START}\nnou\n${END}\ndupă`)
  assert.equal(replaceBetween(once,'nou'),once)
  assert.throws(()=>replaceBetween('fără marcaje','x'),/marcajele/)
})
