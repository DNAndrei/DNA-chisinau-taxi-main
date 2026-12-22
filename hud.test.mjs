import test from 'node:test'
import assert from 'node:assert/strict'
import {createHUD,compactCue,speedText,gearText,DIRECTIONS} from './dist/hud.mjs'
import {roadDistance} from './dist/orders.mjs'

// DOM minimal: elemente cu textContent, hidden, dataset, atribute și un contor de scrieri.
function fakeDoc(){
  const nodes={},writes={count:0}
  const make=id=>{
    const attrs={},node={id,hidden:false,dataset:{},title:'',ariaLabel:'',onclick:null,_text:'',
      get textContent(){return this._text},set textContent(v){writes.count++;this._text=String(v)},
      setAttribute(k,v){writes.count++;attrs[k]=String(v)},getAttribute:k=>attrs[k]??null,attrs}
    return node
  }
  return {doc:{getElementById:id=>nodes[id]??=make(id)},nodes,writes}
}

// compactHUD din game.js înainte de mutare, cu starea primită ca parametri.
function legacyCue({free,parkView,longTrip,mode,distance,turn,task}){
  if(free||parkView)return null
  let text=turn.text,side=turn.side||'ahead'
  if(!longTrip&&distance<20){
  side='end';text=task.replace('Trage pe dreapta în cerc','Trage pe dreapta')
  }else if(turn.hidden){
  side='end';text=(mode?'Destinație':'Preluare')+' · '+roadDistance(distance)
  }
  return {side,text}
}

test('indicația compactă este aceeași ca înainte în toate combinațiile',()=>{
  let cases=0
  for(const free of [false,true])for(const parkView of [false,true])for(const longTrip of [false,true])
  for(const mode of [0,1])for(const distance of [0,5,19.9,20,150,2400])for(const hidden of [false,true])
  for(const side of [undefined,'left','end'])for(const task of ['Trage pe dreapta în cerc','Du pasagerul']){
    const state={free,parkView,longTrip,mode,distance,turn:{hidden,text:'Virează la dreapta · 80 m',side},task}
    assert.deepEqual(compactCue(state),legacyCue(state));cases++
  }
  assert.equal(cases,1152)
})

test('viteza și treapta',()=>{
  assert.equal(speedText(13.9),'50')
  assert.equal(speedText(0),'0')
  assert.equal(gearText(-.2),'R')
  assert.equal(gearText(-.05),'D')
})

test('strada, virarea, banii, media și citirile',()=>{
  const {doc,nodes}=fakeDoc(),hud=createHUD(doc)
  hud.street='Strada Ismail';assert.equal(hud.street,'Strada Ismail')
  hud.showTurn('Virează la stânga · 120 m','left','Strada Columna')
  assert.deepEqual(hud.turn,{hidden:false,text:'Virează la stânga · 120 m',side:'left'})
  assert.equal(nodes.turn.title,'Strada Columna')
  hud.hideTurn();assert.equal(hud.turn.hidden,true)
  hud.money(340);assert.equal(nodes.money.textContent,'340')
  hud.rating({sum:0,count:0});assert.equal(nodes.driverRating.textContent,'★ —')
  hud.rating({sum:9.6,count:2});assert.equal(nodes.driverRating.textContent,'★ 4,8')
  assert.equal(nodes.driverRating.title,'Media șoferului · 2 evaluări')
  assert.equal(nodes.driverRating.ariaLabel,'Media șoferului · 2 evaluări · ★ 4,8')
  hud.readout({distance:1530,speed:-2,v:-1});assert.deepEqual([nodes.dist.textContent,nodes.speed.textContent,nodes.gear.textContent],['1,5 km','-7','R'])
})

test('indicația compactă scrie în DOM doar când se schimbă',()=>{
  const {doc,nodes,writes}=fakeDoc(),hud=createHUD(doc)
  doc.getElementById('task').textContent='Du pasagerul'
  hud.showTurn('Înainte · 300 m','ahead','')
  const state={free:false,parkView:false,longTrip:false,mode:1,distance:300}
  hud.cue(state)
  assert.equal(nodes.cueText.textContent,'Înainte · 300 m')
  assert.equal(nodes.cueIcon.getAttribute('d'),DIRECTIONS.ahead)
  assert.equal(nodes.maneuver.getAttribute('aria-label'),'Înainte · 300 m · Detalii cursă')
  const before=writes.count
  hud.cue(state);hud.cue(state)
  assert.equal(writes.count,before)
  hud.cue({...state,free:true});assert.equal(writes.count,before)
  hud.cue({...state,distance:10});assert.equal(nodes.cueIcon.getAttribute('d'),DIRECTIONS.end)
})

test('detaliile cursei se deschid la apăsare și se închid singure',()=>{
  const {doc,nodes}=fakeDoc(),timers=[]
  const hud=createHUD(doc,{setTimer:(fn,ms)=>timers.push({fn,ms}),clearTimer:()=>{}})
  nodes.maneuver.onclick()
  assert.equal(nodes.maneuver.getAttribute('aria-expanded'),'true')
  assert.equal(timers.at(-1).ms,4500)
  timers.at(-1).fn()
  assert.equal(nodes.maneuver.getAttribute('aria-expanded'),'false')
  nodes.maneuver.onclick();nodes.maneuver.onclick()
  assert.equal(nodes.maneuver.getAttribute('aria-expanded'),'false')
})
