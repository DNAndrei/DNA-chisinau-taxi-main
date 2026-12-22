const paths={
 codes:'M3 4h18v16H3zM6 9l3 3-3 3m6 0h5',
 handling:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 11h20M12 12v10M9 12a3 3 0 1 0 6 0',
 tests:'M5 22V3h15l-4 5 4 5H5',
 leaveMenu:'M6 6l12 12M6 18L18 6',
 resume:'M6 4l13 8-13 8z',
 playTab:'M3 11l2-6h14l2 6v7H3zM3 11h18M6 15h2m8 0h2M5 18v2m14-2v2',
 settingsTab:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
 helpTab:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 2.8q-1 .4-1 2M12 17v.1',
 dispatch:'M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M8 7a6.5 6.5 0 0 0 0 10m8-10a6.5 6.5 0 0 1 0 10M5 4a11 11 0 0 0 0 16M19 4a11 11 0 0 1 0 16',
 reset:'M3 10a9 9 0 1 1 1 7M3 4v6h6',
 free:'M3 11L21 3l-8 18-2-8z',
 trolleyLink:'M5 5h14v14H5zM5 13h14M8 16h1m6 0h1M8 19v2m8-2v2M9 5l2-3m2 3 2-3',
 fares:'M3 6h2m4 0h12M3 12h2m4 0h12M3 18h2m4 0h12',
 sector:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15',
 park:'M2 9l10-6 10 6zM5 12v6m5-6v6m4-6v6m5-6v6M2 21h20',
 hands:'M9 3h6q3 0 3 3v12q0 3-3 3H9q-3 0-3-3V6q0-3 3-3M11 17h2',
 assist:'M5 21c0-5 6-5 6-9S6 8 6 3m12 18c0-5-6-5-6-9s6-4 6-9',
 vpns:'M4 9v6h4l5 4V5L8 9ZM16 9q2 3 0 6M19 6q4 6 0 12',
 reverseBeep:'M19 6v5q0 4-4 4H5m4-4-4 4 4 4',
 headSwitch:'M4 6q14 0 14 6t-14 6Q1 12 4 6zM17 7l4-2m-1 7h2m-5 5 4 2',
 speedView:'M4 18a9 9 0 1 1 16 0M12 14l5-5M2 6h3m-3 4h2',
 'speed-blur':'M3 7h9M3 12h13M3 17h9m5-10 4 5-4 5',
 'speed-fov':'M12 19L3 6m9 13 9-13M7 12q5-3 10 0',
 'speed-edge':'M3 5h18v14H3zM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 'speed-lens':'M4 4q8 3 16 0-3 8 0 16-8-3-16 0 3-8 0-16',
 'speed-move':'M4 8h10v9H4zM14 11l6-3v9l-6-3M7 4h4',
 lessMotion:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M8 12h8',
 graphics:'M12 3l10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
 compareJolt:'M3 18a10 10 0 1 1 18 0M12 15l4-6M6 14H5m7-7V6m6 8h1',
 creditLink:'M15 3h6v6M11 13L21 3M11 4H4v16h16v-7'
}
export function setupMenu(){
 const get=id=>document.getElementById(id)
 const menu=get('menu'),scroll=get('pauseScroll'),tabs=menu.querySelectorAll('.switcher button')
 let opened
 function glyph(el,id){
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="'+(id==='resume'?'black':'none')+'" stroke="black" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[id]+'"/></svg>'
  el.dataset.glyph=id
  el.style.setProperty('--glyph','url("data:image/svg+xml,'+encodeURIComponent(svg)+'")')
 }
 function collapse(){
  if(!opened)return
  opened.setAttribute('aria-expanded','false')
  opened.nextElementSibling.hidden=true
  opened=null
 }
 function show(tab){
  collapse()
  for(const t of tabs){
   t.setAttribute('aria-pressed',String(t===tab))
   get(t.getAttribute('aria-controls')).hidden=t!==tab
  }
  scroll.scrollTop=0
 }
 for(const t of tabs)t.onclick=()=>show(t)
 for(const id in paths)if(get(id).tagName!=='SELECT')glyph(get(id),id)
 for(const select of menu.querySelectorAll('select')){
  const btn=document.createElement('button'),list=document.createElement('div')
  glyph(btn,select.id)
  btn.className='picker'
  list.className='choices';list.id=select.id+'Options';list.hidden=true
  btn.setAttribute('aria-expanded','false');btn.setAttribute('aria-controls',list.id)
  select.after(btn,list)
  function label(){
   btn.textContent=select.dataset.title
   if(select.value){
    const value=document.createElement('span')
    value.textContent=select.selectedOptions[0].textContent
    btn.append(value)
   }
  }
  select.addEventListener('change',label);label()
  btn.onclick=()=>{
   if(opened===btn){collapse();return}
   collapse()
   list.replaceChildren()
   for(const opt of select.options){
    if(!opt.value)continue
    const row=document.createElement('button')
    row.textContent=opt.textContent
    if(select.value)row.setAttribute('aria-pressed',String(opt.selected))
    row.onclick=()=>{
     collapse();btn.focus({preventScroll:true})
     select.value=opt.value
     select.dispatchEvent(new Event('change',{bubbles:true}))
     if(menu.open)btn.scrollIntoView({block:'nearest'})
    }
    list.append(row)
   }
   list.hidden=false;opened=btn;btn.setAttribute('aria-expanded','true')
   const rect=scroll.getBoundingClientRect(),top=btn.getBoundingClientRect().top
   const bottom=list.getBoundingClientRect().bottom
   if(bottom>rect.bottom||top<rect.top)scroll.scrollTop+=Math.min(top-rect.top,Math.max(0,bottom-rect.bottom+8))
  }
 }
 menu.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&opened){e.preventDefault();opened.focus();collapse()}
 })
 get('leaveMenu').onclick=()=>get('resume').click()
 return ()=>show(get('playTab'))
}
