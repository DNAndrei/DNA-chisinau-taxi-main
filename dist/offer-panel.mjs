// Fereastra cu oferta de cursă (#offer din index.html). Doar afișare și butoane; regulile sunt în orders.mjs.
import {offerText} from './orders.mjs'

export function offerPanel(doc=globalThis.document){
  const el=id=>doc.getElementById(id)
  return {
    show(offer){
      const text=offerText(offer)
      for(const id in text)el(id).textContent=text[id]
      el('offer').hidden=false
    },
    hide(){el('offer').hidden=true},
    get open(){return !el('offer').hidden},
    onAccept(fn){el('accept').onclick=fn},
    onDecline(fn){el('decline').onclick=fn}
  }
}
