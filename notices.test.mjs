import test from 'node:test'
import assert from 'node:assert/strict'
import {createNotices,reviewText,TOAST_MS,REVIEW_MS} from './dist/notices.mjs'
import {starsText} from './dist/economy.mjs'

function fakeDoc(){
  const box=()=>({hidden:true,textContent:''})
  const review={...box(),parts:{b:box(),span:box(),div:box()},querySelector(tag){return this.parts[tag]}}
  const nodes={msg:box(),review}
  return {doc:{getElementById:id=>nodes[id]},nodes}
}
function fakeTimers(){
  const pending=new Map();let id=0
  return {setTimer:(fn,ms)=>{pending.set(++id,{fn,ms});return id},clearTimer:i=>pending.delete(i),pending,
    run(){for(const [i,t] of [...pending]){pending.delete(i);t.fn()}}}
}

// Textele din finishRating, înainte de mutare.
const legacy=(score,fare,reasons)=>({
  stars:starsText(score),
  line:typeof fare==='number'?'  ·  +'+fare+' MDL':'  ·  Cursă întreruptă',
  details:reasons.size?[...reasons].join(' · '):'Călătorie confortabilă'})

test('textele evaluării sunt aceleași ca înainte',()=>{
  for(const score of [5,4.8,4.2,3.1,1])for(const fare of [undefined,0,78,412])
  for(const reasons of [new Set(),new Set(['frânare bruscă']),new Set(['viraj agresiv','trecere pe roșu'])])
    assert.deepEqual(reviewText({score,fare,reasons}),legacy(score,fare,reasons))
  assert.equal(reviewText({score:5,fare:78,reasons:new Set()}).line,'  ·  +78 MDL')
  assert.equal(reviewText({score:5,reasons:new Set()}).line,'  ·  Cursă întreruptă')
})

test('mesajul scurt apare și dispare după 2,4 s; unul nou îl înlocuiește',()=>{
  const {doc,nodes}=fakeDoc(),t=fakeTimers(),n=createNotices(doc,t)
  n.toast('Comenzi pornite')
  assert.deepEqual([nodes.msg.hidden,nodes.msg.textContent],[false,'Comenzi pornite'])
  n.toast('Comandă refuzată')
  assert.equal(t.pending.size,1,'primul cronometru este anulat')
  assert.equal([...t.pending.values()][0].ms,TOAST_MS)
  t.run();assert.equal(nodes.msg.hidden,true)
})

test('mesajul fix rămâne până la hideMessage',()=>{
  const {doc,nodes}=fakeDoc(),t=fakeTimers(),n=createNotices(doc,t)
  n.message('Test la 65 km/h · Apasă accelerația')
  assert.equal(t.pending.size,0)
  assert.equal(nodes.msg.hidden,false)
  n.hideMessage();assert.equal(nodes.msg.hidden,true)
})

test('evaluarea completează cele trei rânduri și dispare după 4,8 s',()=>{
  const {doc,nodes}=fakeDoc(),t=fakeTimers(),n=createNotices(doc,t)
  n.review({score:4.8,fare:120,reasons:new Set(['frânare bruscă'])})
  const p=nodes.review.parts
  assert.deepEqual([p.b.textContent,p.span.textContent,p.div.textContent],[starsText(4.8),'  ·  +120 MDL','frânare bruscă'])
  assert.equal(nodes.review.hidden,false)
  assert.equal([...t.pending.values()][0].ms,REVIEW_MS)
  n.review({score:5,reasons:new Set()})
  assert.equal(t.pending.size,1)
  t.run();assert.equal(nodes.review.hidden,true)
  nodes.review.hidden=false;n.hideReview();assert.equal(nodes.review.hidden,true)
})
