// The one list of controls: a compact button under the street name and a window with every key.
export const CONTROLS=[
 ['Condus',[
  [['W','↑'],'Accelerație'],[['S','↓'],'Frână, apoi marșarier'],[['A','D'],'Virează (sau ← →)'],
  [['Shift'],'Kickdown: toată puterea, în orice mod'],[['N'],'Mod ECO / NORMAL / PWR'],[['K'],'Pilot automat de viteză, 25–130 km/h'],[['Spațiu'],'Frână de mână'],[['B'],'Frână de motor'],[['V'],'START / STOP']]],
 ['Lumini și semnale',[
  [['L'],'Faruri: automat, oprite, scurtă, lungă'],[['E'],'Flash cu faza lungă'],[[',','.'],'Semnalizare stânga / dreapta (sau clic pe săgețile de la bord)'],[['X'],'Avarii: pornesc ambele părți'],[['H'],'Claxon']]],
 ['Cameră și taxi',[
  [['C'],'Cameră: aproape, departe, plafon, capotă'],[['Trage'],'Rotește privirea'],
  [['F'],'Deschide portiera; Trevor coboară sau urcă'],[['O'],'Deschide / închide portiera (rămâne deschisă până o închizi)'],[['T'],'Portbagaj, când taxiul stă'],[['R'],'Reset: repară și repune pe drum']]],
 ['Joc',[[['Esc'],'Pauză și setări'],[['M'],'Harta mare'],[['\\'],'Consola de coduri'],[['?'],'Fereastra aceasta']]]
]
export function controlsHelp(bar,freeze){
 const dialog=document.createElement('dialog')
 dialog.id='controls';dialog.setAttribute('aria-labelledby','controlsTitle')
 dialog.innerHTML='<header><h2 id="controlsTitle">Taste și comenzi</h2><button aria-label="Închide">×</button></header><div class="cards">'+
  CONTROLS.map(([title,rows])=>`<section-list><h3>${title}</h3><dl>${rows.map(([keys,text])=>`<dt>${keys.map(k=>`<kbd>${k}</kbd>`).join('')}</dt><dd>${text}</dd>`).join('')}</dl></section-list>`).join('')+'</div>'
 document.body.append(dialog)
 bar.innerHTML='<button id="controlsButton"><kbd>?</kbd>Taste</button>'
 const button=bar.firstChild
 const open=()=>{if(!dialog.open){dialog.showModal();freeze(true)}}
 const close=()=>dialog.close()
 dialog.addEventListener('close',()=>{freeze(false);button.blur()})
 dialog.querySelector('button').onclick=close
 dialog.onclick=e=>{if(e.target===dialog)close()}
 button.onclick=open
 return {open,close,get shown(){return dialog.open}}
}
