// Notificările de pe ecran: mesajul scurt (#msg, „toast”) și evaluarea de la final de cursă (#review).
// Doar afișare; game.js decide când apar.
import {starsText} from './economy.mjs'

export const TOAST_MS=2400,REVIEW_MS=4800

// Textele evaluării. `fare` este un număr la plată sau lipsește când cursa a fost întreruptă.
export function reviewText({score,fare,reasons}){
  return {
    stars:starsText(score),
    line:typeof fare==='number'?'  ·  +'+fare+' MDL':'  ·  Cursă întreruptă',
    details:reasons.size?[...reasons].join(' · '):'Călătorie confortabilă'
  }
}

export function createNotices(doc=globalThis.document,{setTimer=setTimeout,clearTimer=clearTimeout}={}){
  const msg=()=>doc.getElementById('msg'),review=()=>doc.getElementById('review')
  let toastTimer=0,reviewTimer=0
  return {
    // Mesaj scurt care dispare singur.
    toast(text){
      const el=msg()
      el.hidden=false;el.textContent=text
      clearTimer(toastTimer);toastTimer=setTimer(()=>el.hidden=true,TOAST_MS)
    },
    // Mesaj care rămâne până la hideMessage (de exemplu în poligon).
    message(text){const el=msg();el.hidden=false;el.textContent=text},
    hideMessage(){msg().hidden=true},
    review(result){
      const el=review(),text=reviewText(result)
      el.querySelector('b').textContent=text.stars
      el.querySelector('span').textContent=text.line
      el.querySelector('div').textContent=text.details
      el.hidden=false
      clearTimer(reviewTimer);reviewTimer=setTimer(()=>el.hidden=true,REVIEW_MS)
    },
    hideReview(){review().hidden=true}
  }
}
