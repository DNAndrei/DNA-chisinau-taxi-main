import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createSettings,DEFINITIONS} from './dist/settings.mjs'

const memory=(initial={})=>{const m=new Map(Object.entries(initial));return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),m}}
const broken={getItem(){throw new Error('blocat')},setItem(){throw new Error('plin')}}

test('numele cheilor din localStorage nu se schimbă', ()=>{
  assert.deepEqual(Object.fromEntries(Object.entries(DEFINITIONS).map(([n,d])=>[n,d.key])),
    {graphics:'taxi.graphics',hour:'taxi.hour',handling:'taxi.handling',hands:'taxi.hands',view:'taxi.view',drive:'taxi.drive',vpns:'taxi.vpns',reverseBeep:'taxi.reverseBeep',labNotes:'taxi.labNotes',chassis:'taxi.chassis',assist:'taxi.assist',speedView:'taxi.speedView',speedOff:'taxi.speedOff',lessMotion:'taxi.lessMotion',mute:'taxi.mute'})
})

test('fără date salvate: valorile implicite', ()=>{
  const s=createSettings(memory())
  assert.equal(s.get('graphics'),'auto')
  assert.equal(s.get('hour'),0)
  assert.equal(s.get('handling'),null)   // null = rămâne valoarea implicită din pagină
  assert.equal(s.get('hands'),'both')
  assert.equal(s.get('mute'),false)
})

test('valori valide se citesc ca atare', ()=>{
  const s=createSettings(memory({'taxi.graphics':'eco','taxi.hour':'2','taxi.handling':'sim','taxi.hands':'left','taxi.mute':'1'}))
  assert.equal(s.get('graphics'),'eco')
  assert.equal(s.get('hour'),2)
  assert.equal(s.get('handling'),'sim')
  assert.equal(s.get('hands'),'left')
  assert.equal(s.get('mute'),true)
})

test('valori corupte revin la implicit', ()=>{
  const s=createSettings(memory({'taxi.graphics':'ultra','taxi.hour':'7','taxi.handling':'x','taxi.hands':'','taxi.mute':'da'}))
  assert.equal(s.get('graphics'),'auto')
  assert.equal(s.get('hour'),0)
  assert.equal(s.get('handling'),null)
  assert.equal(s.get('hands'),'both')
  assert.equal(s.get('mute'),false)
  for(const bad of ['abc','1.5','-1','NaN',''])assert.equal(createSettings(memory({'taxi.hour':bad})).get('hour'),0,bad)
})

test('scrierea folosește formatul existent', ()=>{
  const m=memory(),s=createSettings(m)
  s.set('graphics','high');s.set('hour',1);s.set('handling','balanced');s.set('hands','right');s.set('mute',true)
  assert.deepEqual(Object.fromEntries(m.m),{'taxi.graphics':'high','taxi.hour':'1','taxi.handling':'balanced','taxi.hands':'right','taxi.mute':'1'})
  s.set('mute',false)
  assert.equal(m.m.get('taxi.mute'),'0')
})

test('stocare blocată sau lipsă: fără erori, valori implicite', ()=>{
  for(const storage of [broken,null,undefined]){
    const s=createSettings(storage)
    assert.doesNotThrow(()=>s.set('graphics','eco'))
    assert.equal(s.get('graphics'),'auto')
    assert.equal(s.get('mute'),false)
    assert.equal(s.get('hands'),'both')
  }
})

test('o setare necunoscută este o eroare de programare', ()=>{
  const s=createSettings(memory())
  assert.throws(()=>s.get('altceva'),/necunoscută/)
  assert.throws(()=>s.set('altceva',1),/necunoscută/)
})
