import test from 'node:test'
import assert from 'node:assert/strict'
import {soundButton,engineText,resetText,labPanel,tourPanel,menuPanel} from './dist/panels.mjs'

function fakeDoc(){
  const nodes={}
  const make=id=>{const attrs={};return {id,hidden:false,textContent:'',innerHTML:'',onclick:null,setAttribute:(k,v)=>attrs[k]=String(v),getAttribute:k=>attrs[k]??null}}
  return {doc:{getElementById:id=>nodes[id]??=make(id)},nodes}
}

// Codul vechi din game.js, copiat neschimbat.
const icon=d=>'<svg viewBox="0 0 24 24"><path d="'+d+'"/></svg>'
const legacySound=on=>({pressed:String(on),label:on?'Oprește sunetul':'Pornește sunetul',html:icon('M3 9h4l5-5v16l-5-5H3z '+(on?'M16 8q4 4 0 8M19 5q7 7 0 14':'M16 9l6 6M22 9l-6 6'))})
const legacyEngine=car=>({label:car?.jolt?'Jolt · suspensie independentă':car?'Rapier · suspensie independentă':'Mod simplu',compare:car?.jolt?'Treci la Rapier':'Treci la Jolt'})
const legacyReset=car=>car?.state.damage?'Repară și repoziționează · '+Math.round(car.state.damage*100)+'% avarii':'Repoziționează taxiul'

test('textele meniului sunt aceleași ca înainte',()=>{
  for(const on of [true,false])assert.deepEqual(soundButton(on),legacySound(on))
  for(const car of [undefined,null,{jolt:true},{jolt:false},{}])assert.deepEqual(engineText(car),legacyEngine(car))
  for(const damage of [0,undefined,.004,.25,.999,1])assert.equal(resetText(damage),legacyReset({state:{damage}}))
  assert.equal(resetText(undefined),legacyReset(undefined))
})

test('panoul poligonului',()=>{
  const {doc,nodes}=fakeDoc(),lab=labPanel(doc)
  lab.start('01 · Frânare','Echilibrat')
  assert.deepEqual([nodes.runName.textContent,nodes.result.textContent,nodes.runMode.textContent],['01 · Frânare','Accelerează pentru start','Echilibrat'])
  lab.result('Final · 4,2 s');assert.equal(nodes.result.textContent,'Final · 4,2 s')
  lab.mode('Simulare');assert.equal(nodes.runMode.textContent,'Simulare')
  lab.hideMode();assert.equal(nodes.runMode.hidden,true)
  const seen=[];lab.on({retry:()=>seen.push('r'),next:()=>seen.push('n'),leave:()=>seen.push('l'),mode:()=>seen.push('m')})
  for(const id of ['retryLab','nextLab','leaveLab','runMode'])nodes[id].onclick()
  assert.deepEqual(seen,['r','n','l','m'])
})

test('turul și meniul',()=>{
  const {doc,nodes}=fakeDoc(),tour=tourPanel(doc),menu=menuPanel(doc)
  tour.caption('Arcul de Triumf');assert.equal(nodes.caption.textContent,'Arcul de Triumf')
  const seen=[];tour.on({before:()=>seen.push(-1),after:()=>seen.push(1),sights:()=>seen.push('s'),drive:()=>seen.push('d')})
  for(const id of ['before','after','sights','drive'])nodes[id].onclick()
  assert.deepEqual(seen,[-1,1,'s','d'])
  menu.sound(false)
  assert.equal(nodes.sound.getAttribute('aria-pressed'),'false')
  assert.equal(nodes.sound.getAttribute('aria-label'),'Pornește sunetul')
  assert.match(nodes.sound.innerHTML,/^<svg/)
  menu.engine({jolt:true});assert.deepEqual([nodes.engineLabel.textContent,nodes.compareJolt.textContent],['Jolt · suspensie independentă','Treci la Rapier'])
  menu.reset(.31);assert.equal(nodes.reset.textContent,'Repară și repoziționează · 31% avarii')
})
