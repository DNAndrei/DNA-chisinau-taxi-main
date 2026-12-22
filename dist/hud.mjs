// HUD-ul de condus: strada, indicația de virare, distanța, viteza, treapta, banii, media șoferului
// și indicația compactă (#maneuver). Doar afișare; game.js decide ce se arată.
import {roadDistance} from './orders.mjs'
import {averageText} from './economy.mjs'

// Săgețile din indicația compactă.
export const DIRECTIONS={
  right:'M5 20V12Q5 7 10 7H20M15 2L20 7L15 12',
  left:'M19 20V12Q19 7 14 7H4M9 2L4 7L9 12',
  ahead:'M12 21V3M5 10L12 3L19 10',
  back:'M19 21V9A7 7 0 0 0 5 9V16M1 12L5 16L9 12',
  end:'M6 21V3L19 7L6 12'
}

export const speedText=speed=>String(Math.round(speed*3.6))
export const gearText=v=>v<-.1?'R':'D'

// Ce arată indicația compactă. Întoarce null când nu se schimbă nimic de afișat (taxi liber sau parcat).
export function compactCue({free,parkView,longTrip,mode,distance,turn,task}){
  if(free||parkView)return null
  let text=turn.text,side=turn.side||'ahead'
  if(!longTrip&&distance<20){
    side='end';text=task.replace('Trage pe dreapta în cerc','Trage pe dreapta')
  }else if(turn.hidden){
    side='end';text=(mode?'Destinație':'Preluare')+' · '+roadDistance(distance)
  }
  return {side,text}
}

export function createHUD(doc=globalThis.document,{setTimer=setTimeout,clearTimer=clearTimeout}={}){
  const el=id=>doc.getElementById(id)
  const turn=el('turn'),maneuver=el('maneuver')
  let collapse,lastCue=''

  function expand(open){
    clearTimer(collapse)
    maneuver.setAttribute('aria-expanded',String(open))
    if(open)collapse=setTimer(()=>expand(false),4500)
  }
  maneuver.onclick=()=>expand(maneuver.getAttribute('aria-expanded')!=='true')

  return {
    get street(){return el('street').textContent},
    set street(text){el('street').textContent=text},
    get turn(){return {hidden:turn.hidden,text:turn.textContent,side:turn.dataset.side}},
    showTurn(cue,side,street){
      turn.hidden=false
      turn.textContent=cue
      turn.dataset.side=side
      turn.title=street
    },
    hideTurn(){turn.hidden=true},
    money(amount){el('money').textContent=amount},
    rating(driver){
      const r=el('driverRating')
      r.textContent='★ '+averageText(driver)
      r.title='Media șoferului · '+driver.count+' evaluări'
      r.ariaLabel=r.title+' · '+r.textContent
    },
    readout({distance,speed,v}){
      el('dist').textContent=roadDistance(distance)
      el('speed').textContent=speedText(speed)
      el('gear').textContent=gearText(v)
    },
    // Actualizează indicația compactă; nu atinge DOM-ul dacă textul și săgeata sunt aceleași.
    cue(state){
      const c=compactCue({...state,turn:this.turn,task:el('task').textContent})
      if(!c||lastCue===c.side+c.text)return
      lastCue=c.side+c.text
      el('cueIcon').setAttribute('d',DIRECTIONS[c.side]||DIRECTIONS.ahead)
      el('cueText').textContent=c.text
      maneuver.setAttribute('aria-label',c.text+' · Detalii cursă')
    },
    expand
  }
}
