import assert from 'node:assert/strict'
import {test} from 'node:test'
import {fareFor,loadDriver,saveDriver,averageText,newEvaluation,addLoss,scoreOf,recordScore,starsText,validDriver} from './dist/economy.mjs'

const memory=(initial={})=>{const m=new Map(Object.entries(initial));return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),m}}

test('tarif: 22 MDL plus 35 MDL pe km, rotunjit', ()=>{
  assert.equal(fareFor(0),22)
  assert.equal(fareFor(1000),57)
  assert.equal(fareFor(4000),162)
  assert.equal(fareFor(14),22)     // 22,49 se rotunjește în jos
  assert.equal(fareFor(14.3),23)   // 22,5005 se rotunjește în sus
  assert.equal(fareFor(15),23)     // 22,525
})

test('scorul șoferului: valori valide se păstrează', ()=>{
  const s=memory({'taxi.driver':JSON.stringify({sum:9.5,count:2})})
  assert.deepEqual(loadDriver(s),{sum:9.5,count:2})
})

test('scorul șoferului: lipsă sau corupt înseamnă pornire de la zero', ()=>{
  const zero={sum:0,count:0}
  assert.deepEqual(loadDriver(memory()),zero)
  for(const bad of ['not json','null','[]','{}','{"sum":5}','{"count":2}','{"sum":"x","count":2}','{"sum":5,"count":0}','{"sum":5,"count":1.5}','{"sum":5,"count":-1}','{"sum":null,"count":1}'])
    assert.deepEqual(loadDriver(memory({'taxi.driver':bad})),zero,bad)
  assert.deepEqual(loadDriver({getItem(){throw new Error('blocat')}}),zero)
})

test('salvarea nu aruncă dacă spațiul de stocare este blocat', ()=>{
  assert.doesNotThrow(()=>saveDriver({setItem(){throw new Error('plin')}},{sum:1,count:1}))
  const s=memory();saveDriver(s,{sum:4.5,count:1})
  assert.deepEqual(JSON.parse(s.m.get('taxi.driver')),{sum:4.5,count:1})
})

test('media afișată', ()=>{
  assert.equal(averageText({sum:0,count:0}),'—')
  assert.equal(averageText({sum:9.5,count:2}),'4,8')
  assert.equal(averageText({sum:5,count:1}),'5,0')
})

test('penalizări: același motiv nu se repetă în intervalul de răcire', ()=>{
  const r=newEvaluation(0)
  assert.equal(addLoss(r,'coliziune',.5),true)
  assert.equal(addLoss(r,'coliziune',.5),false)
  assert.equal(r.loss,.5)
  r.age=2.1
  assert.equal(addLoss(r,'coliziune',.5),true)
  assert.equal(r.loss,1)
  assert.equal(addLoss(r,'viteză',.3,6),true)
  r.age=7
  assert.equal(addLoss(r,'viteză',.3,6),false)
  assert.deepEqual([...r.reasons],['coliziune','viteză'])
})

test('scorul unei curse: între 1 și 5, cu o zecimală', ()=>{
  const r=newEvaluation(0)
  assert.equal(scoreOf(r),5)
  r.loss=.34;assert.equal(scoreOf(r),4.7)
  r.loss=3.9;assert.equal(scoreOf(r),1.1)
  r.loss=3.96;assert.equal(scoreOf(r),1)   // 1,04 se rotunjește la 1,0
  r.loss=4;assert.equal(scoreOf(r),1)
  r.loss=40;assert.equal(scoreOf(r),1)
})

test('înregistrarea scorului și textul stelelor', ()=>{
  const d={sum:0,count:0}
  recordScore(d,4.7);recordScore(d,5)
  assert.deepEqual(d,{sum:9.7,count:2})
  assert.equal(starsText(5),'★★★★★  5,0 / 5')
  assert.equal(starsText(4.7),'★★★★★  4,7 / 5')
  assert.equal(starsText(2.4),'★★☆☆☆  2,4 / 5')
  assert.equal(starsText(1),'★☆☆☆☆  1,0 / 5')
})

test('validDriver respinge valorile nevalide', ()=>{
  assert.equal(validDriver(null),false)
  assert.equal(validDriver({sum:Infinity,count:1}),false)
  assert.equal(validDriver({sum:3,count:1}),true)
})
