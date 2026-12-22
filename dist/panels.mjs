// Panourile mici din jurul jocului: poligonul, turul de obiective și starea meniului.
// Doar afișare și butoane; regulile (cronometre, poziții, fizică) rămân în game.js.

const svg=d=>'<svg viewBox="0 0 24 24"><path d="'+d+'"/></svg>'

// Textele butonului de sunet.
export function soundButton(on){
  return {
    pressed:String(on),
    label:on?'Oprește sunetul':'Pornește sunetul',
    html:svg('M3 9h4l5-5v16l-5-5H3z '+(on?'M16 8q4 4 0 8M19 5q7 7 0 14':'M16 9l6 6M22 9l-6 6'))
  }
}

// Motorul de fizică folosit și butonul de comparație.
export function engineText(car){
  return {
    label:car?.jolt?'Jolt · suspensie independentă':car?'Rapier · suspensie independentă':'Mod simplu',
    compare:car?.jolt?'Treci la Rapier':'Treci la Jolt'
  }
}

export function resetText(damage){
  return damage?'Repară și repoziționează · '+Math.round(damage*100)+'% avarii':'Repoziționează taxiul'
}

// Panoul poligonului (#runName, #result, #runMode și butoanele de sub el).
export function labPanel(doc=globalThis.document){
  const el=id=>doc.getElementById(id)
  return {
    start(name,mode){el('runName').textContent=name;el('result').textContent='Accelerează pentru start';el('runMode').textContent=mode},
    result(text){el('result').textContent=text},
    mode(text){el('runMode').textContent=text},
    hideMode(){el('runMode').hidden=true},
    on({retry,next,leave,mode}){el('retryLab').onclick=retry;el('nextLab').onclick=next;el('leaveLab').onclick=leave;el('runMode').onclick=mode}
  }
}

// Turul de obiective (#caption, #before, #after, #sights, #drive).
export function tourPanel(doc=globalThis.document){
  const el=id=>doc.getElementById(id)
  return {
    caption(text){el('caption').textContent=text},
    on({before,after,sights,drive}){el('before').onclick=before;el('after').onclick=after;el('sights').onclick=sights;el('drive').onclick=drive}
  }
}

// Starea afișată în meniu: sunetul, motorul de fizică și butonul de repoziționare.
export function menuPanel(doc=globalThis.document){
  const el=id=>doc.getElementById(id)
  return {
    sound(on){
      const b=el('sound'),t=soundButton(on)
      b.setAttribute('aria-pressed',t.pressed)
      b.setAttribute('aria-label',t.label)
      b.innerHTML=t.html
    },
    engine(car){const t=engineText(car);el('engineLabel').textContent=t.label;el('compareJolt').textContent=t.compare},
    reset(damage){el('reset').textContent=resetText(damage)}
  }
}
