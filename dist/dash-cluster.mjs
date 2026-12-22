// Round instrument cluster, POWER button, warning lamps, indicators and hazard lights.
// hud.mjs still writes the speed digits (#speed); this module owns everything around them.
const {min,max,abs,exp,PI,cos,sin}=Math
const clamp=(v,a,b)=>min(b,max(a,Number.isFinite(v)?v:0))

import {DRIVE_MODES,FUEL,BATTERY,batteryBars} from './drivetrain-ecvt.mjs'
export const engineLight=(damage=0,degraded=false)=>damage>=.65?'red':damage>=.25||degraded?'amber':''
export const dashGear=({reversing,overturned,mode,rest,handbrake}={})=>
 overturned?'N':reversing?'R':rest>(handbrake?.4:2.5)?'P':mode==='B'?'B':'D'
/** Hybrid load: -1 = full charge, 0 = coasting, up to .4 ECO, 1 = full power. */
export function powerShare(d){
 if(!d)return 0
 if(d.regen>0)return -clamp(abs(d.power)/25e3,0,1)
 return clamp(abs(d.power)/92e3,0,1)
}
// Indicators are worked only by the driver: , and . or a click on the arrows. Nothing switches them on
// or off by itself while turning. The hazard lights override them and leave the chosen side as it was.
export const TURN={hz:1.5,crash:.35}
export function createSignals(){
 const s={left:false,right:false,hazard:false,lit:false,side:0}
 let clock=0,last=0
 const restart=()=>{clock=0}
 return {state:s,
  reset(){s.hazard=s.left=s.right=s.lit=false;s.side=clock=last=0},
  toggle(){s.hazard=!s.hazard;restart();return s.hazard},
  /** side: -1 left, 1 right. The same side again switches it off. Returns the active side. */
  turn(side){
   s.side=s.side===side?0:side
   if(!s.hazard)restart()
   return s.side
  },
  /** damage = car damage 0..1. */
  step(dt,{damage=0}={}){
   // A violent crash turns the hazards on by itself, once.
   if(damage-last>=TURN.crash&&!s.hazard){s.hazard=true;restart()}
   last=damage
   clock+=dt
   s.lit=(s.hazard||!!s.side)&&clock*TURN.hz%1<.5
   s.left=s.lit&&(s.hazard||s.side<0);s.right=s.lit&&(s.hazard||s.side>0)
   return s
  }}
}

// Main scale: engine speed. The road speed stays digital in the middle.
export const MAX_RPM=6000,RED_RPM=5400
export const dialAngle=rpm=>-122+244*clamp(rpm,0,MAX_RPM)/MAX_RPM
const at=(deg,r)=>{const t=deg*PI/180;return (100+r*sin(t)).toFixed(2)+' '+(100-r*cos(t)).toFixed(2)}
const arc=(from,to,r)=>`M${at(from,r)}A${r} ${r} 0 ${abs(to-from)>180?1:0} ${to>from?1:0} ${at(to,r)}`
// Hybrid gauge under the scale, left to right: CHG empties leftwards, ECO and PWR fill rightwards.
// The gap left of CHG keeps the needle, at rest on 0, clear of the first cell.
export const HYBRID={from:225,to:135,charge:5,eco:8,power:7,ecoShare:.45}
const CELLS=HYBRID.charge+HYBRID.eco+HYBRID.power
/** How far the gauge is lit, in cells: negative = charging, 0..eco = ECO, beyond = PWR. */
export const hybridCells=share=>share<0?share*HYBRID.charge:share<=HYBRID.ecoShare?share/HYBRID.ecoShare*HYBRID.eco
 :HYBRID.eco+(share-HYBRID.ecoShare)/(1-HYBRID.ecoShare)*HYBRID.power
const zone=i=>i<HYBRID.charge?'chg':i<HYBRID.charge+HYBRID.eco?'eco':'pwr'
const ICONS={
 engine:'<path d="M4 9h3l2-2h6l2 3h2V8h2v9h-2v-2h-2l-2 3H9l-2-2H5v-3H3m1-4v4M10 4h5m-2.500 0v3"/>',
 low:'<path d="M12 5q8 0 8 7t-8 7q-2-7 0-14ZM9 6 2 8.500M8.500 10l-7 2.500M8.500 14l-7 2.500M9 18l-7 2.500"/>',
 high:'<path d="M12 5q8 0 8 7t-8 7q-2-7 0-14ZM9 6.500H2M8.500 10H1.500M8.500 14H1.500M9 17.500H2"/>',
 hazard:'<path d="M12 3 22 20H2ZM12 9 17 17.500H7Z"/>',
 power:'<path d="M12 3v8M7 6.200a7.500 7.500 0 1 0 10 0"/>',
 view:'<path d="M3 8h4l2-3h6l2 3h4v11H3Z"/><circle cx="12" cy="13" r="3.500"/>',
 slip:'<path d="M7.500 4.500h9l1.700 5.300v4.700h-2.200v-1.800H8v1.800H5.800V9.800ZM7 9.500h10M7.500 17q2.200 1.300 0 2.600t0 2.600M14.500 17q2.200 1.300 0 2.600t0 2.600"/>',
 park:'<circle cx="12" cy="12" r="7"/><path d="M3.500 5q-4 7 0 14M20.500 5q4 7 0 14"/><text x="12" y="15.200" class="big">P</text>',
 abs:'<circle cx="12" cy="12" r="7"/><path d="M3.500 5q-4 7 0 14M20.500 5q4 7 0 14"/><text x="12" y="14.300">ABS</text>'
}
const BARS=8
/** Cells lit for a share 0..1 of the tank: the last one goes out only when it is dry. */
export const fuelBars=fuel=>fuel>0?max(1,min(FUEL.bars,Math.ceil(fuel*FUEL.bars-.02))):0
/** cyan while charging, amber at two bars or less, else green. flow = W out of the battery. */
export const batteryTone=(bars,flow,was='')=>flow<(was==='cyan'?-300:-1200)?'cyan':bars<=BATTERY.low?'amber':'green'
function energyMarkup(){
 const column=(name,x)=>{let s='';for(let i=0;i<BARS;i++)s+=`<rect x="${x}" y="${77-i*8}" width="17" height="5.600" rx="1.300"/>`;return `<g class="${name}">${s}</g>`}
 return `<svg viewBox="0 0 50 86" aria-hidden="true"><path class="pack" d="M4.500 6.500h15v8h-15ZM7.500 6.500V4.300h2.400v2.200M14.100 6.500V4.300h2.400v2.200M7 10.500h3M14 10.500h3M15.500 9v3"/>
<path class="pump" d="M31 15V5.500q0-1.500 1.500-1.500h4q1.500 0 1.500 1.500V15M29.800 15h9.400M33 6.500h3v2.700h-3ZM38 9h1.500q1 0 1 1v2.500q0 1.200 1.200 1.200t1.200-1.200V7.500L40.500 5"/>${column('charge',3.5)}${column('fuel',28)}</svg>`
}
const icon=name=>`<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`
const ARROW='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12 12 3v5h10v8H12v5Z"/></svg>'
export function dialMarkup(){
 let ticks='',cells=''
 for(let v=0;v<=MAX_RPM;v+=250){
  const big=v%1000===0,mid=v%500===0,a=dialAngle(v)
  ticks+=`<path class="${big?'big':''}${v>=RED_RPM?' red':''}" d="M${at(a,92)}L${at(a,big?81:mid?85:88)}"/>`
  if(big){const [x,y]=at(a,70).split(' ');ticks+=`<text x="${x}" y="${+y+4.2}">${v/1000}</text>`}
 }
 const step=(HYBRID.to-HYBRID.from)/CELLS
 for(let i=0;i<CELLS;i++){
  const a=HYBRID.from+i*step+(i>=HYBRID.charge?-1:1)+(i>=HYBRID.charge+HYBRID.eco?-.6:0)
  cells+=`<path class="${zone(i)}" d="${arc(a-.7,a+step+.7,88)}"/>`
 }
 const label=(cell,text,name)=>{const [x,y]=at(HYBRID.from+cell*step,75.500).split(' ');return `<text class="${name}" x="${x}" y="${+y+2.6}">${text}</text>`}
 return `<svg class="dial" viewBox="0 0 200 200" aria-hidden="true">
<circle class="face" cx="100" cy="100" r="98"/><circle class="rim" cx="100" cy="100" r="96.500"/><path class="track" d="${arc(-122,122,94)}"/>
<path class="redline" d="${arc(dialAngle(RED_RPM),122,94)}"/><path class="rpmArc" pathLength="100" d="${arc(-122,122,94)}"/><g class="ticks">${ticks}</g>
<g class="cells">${cells}</g><g class="zones">${label(HYBRID.charge/2,'CHG','chg')}${label(HYBRID.charge+HYBRID.eco/2,'ECO','eco')}${label(CELLS-HYBRID.power/2,'PWR','pwr')}</g>
<text class="unit" x="100" y="45">×1000 rpm</text>
<g class="needle" transform="rotate(-122 100 100)"><path d="M98 47 99.300 7h1.400L102 47Z"/></g></svg>`
}
/** Seconds of the lamp check after START. */
export const BOOT=.42
export function createDash(root,{hazard,power,view,drive,turn}={}){
 root.insertAdjacentHTML('afterbegin',dialMarkup())
 root.insertAdjacentHTML('beforeend',`<b id="dashGear">D</b>
<i class="tell low">${icon('low')}</i><i class="tell high">${icon('high')}</i><i class="tell auto">A</i><i class="tell ev">EV</i>
<i class="tell cruise"></i><i id="energy" role="img" aria-label="Baterie și combustibil">${energyMarkup()}</i>
<button id="driveMode" aria-label="Mod de condus" title="ECO / NORMAL / PWR · N">${Object.entries(DRIVE_MODES).map(([k,m])=>`<span data-mode="${k}">${m.label}</span>`).join('')}</button><i class="tell badge"></i>
<i class="tell engine">${icon('engine')}</i><i class="tell abs">${icon('abs')}</i>
<i class="tell slip">${icon('slip')}</i><i class="tell park">${icon('park')}</i>
<button class="blink left" id="turnLeft" aria-label="Semnalizare stânga" title="Semnalizare stânga · ," aria-pressed="false">${ARROW}</button><button id="hazard" aria-label="Lumini de avarie" title="Avarii · X" aria-pressed="false">${icon('hazard')}</button><button class="blink right" id="turnRight" aria-label="Semnalizare dreapta" title="Semnalizare dreapta · ." aria-pressed="false">${ARROW}</button>
<button id="viewButton" aria-label="Schimbă camera" title="Cameră · C">${icon('view')}</button>
<button id="power" aria-label="Pornește sau oprește mașina" title="START / STOP · V" aria-pressed="true"><i>READY</i>${icon('power')}<span>POWER</span></button>`)
 const q=s=>root.querySelector(s)
 const needle=q('.needle'),fill=q('.rpmArc'),gear=q('#dashGear'),button=q('#hazard'),start=q('#power')
 const cells=[...root.querySelectorAll('.cells path')]
 const lamps={low:q('.low'),high:q('.high'),auto:q('.auto'),ev:q('.ev'),engine:q('.engine'),abs:q('.abs'),slip:q('.slip'),park:q('.park'),left:q('.left'),right:q('.right')}
 const energy=q('#energy'),charge=[...root.querySelectorAll('.charge rect')],fuel=[...root.querySelectorAll('.fuel rect')]
 const modes=[...root.querySelectorAll('#driveMode span')],badge=q('.badge'),cruise=q('.cruise')
 const shown={charge:-1,fuel:-1}
 // Touch the page only when something changed.
 function lamp(name,value){
  if(shown[name]===value)return
  shown[name]=value
  lamps[name].dataset.on=value
 }
 let rpm=0,load=0,drawnRpm=-1,lit=0,boot=0,on=true
 for(const [el,act] of [[button,hazard],[start,power],[q('#viewButton'),view],[q('#driveMode'),drive],[q('#turnLeft'),turn&&(()=>turn(-1))],[q('#turnRight'),turn&&(()=>turn(1))]])if(act)el.onclick=e=>{e.stopPropagation();act();el.blur()}
 function column(name,bars,n){
  if(shown[name]===n)return
  shown[name]=n
  for(let i=0;i<bars.length;i++)bars[i].dataset.on=i<n?'1':''
 }
 function mark(name,value){if(shown['e'+name]!==value)energy.dataset[name]=shown['e'+name]=value}
 function gauge(value){
  // Bit i = cell i lit.
  let mask=0
  const n=hybridCells(value),zero=HYBRID.charge
  for(let i=0;i<CELLS;i++)if(n<0?i<zero&&i>=zero+n-.35:i>=zero&&i<zero+n-.15)mask|=1<<i
  if(mask===lit)return
  for(let i=0;i<CELLS;i++)if((mask^lit)&1<<i)cells[i].dataset.on=mask&1<<i?'1':''
  lit=mask
 }
 return {
  /** Lamp check and a sweep of the needle, as when the car wakes up. */
  boot(){boot=BOOT},
  update(dt,s){
   boot=max(0,boot-dt)
   const check=boot>0,live=s.on!==false
   if(live!==on||shown.power===undefined){
    on=live;shown.power=1
    start.setAttribute('aria-pressed',String(on))
   }
   const awake=on||check?'on':'off'
   if(shown.awake!==awake)root.dataset.power=shown.awake=awake
   const wake=check?sin(PI*(1-boot/BOOT)):0
   rpm=check?wake*MAX_RPM:rpm+((on?clamp(s.rpm,0,MAX_RPM):0)-rpm)*(1-exp(-dt*11))
   load=check?wake:load+((on?clamp(s.power,-1,1):0)-load)*(1-exp(-dt*7))
   if(!check&&rpm<8&&!s.rpm)rpm=0
   if(abs(rpm-drawnRpm)>4||!rpm&&drawnRpm){
    drawnRpm=rpm
    needle.setAttribute('transform','rotate('+dialAngle(rpm).toFixed(2)+' 100 100)')
    fill.style.strokeDasharray=(rpm/MAX_RPM*100).toFixed(2)+' 100'
   }
   gauge(load)
   if(s.soc!==undefined){
    const bars=batteryBars(s.soc)
    column('charge',charge,check?BARS:bars);column('fuel',fuel,check?BARS:fuelBars(s.fuel))
    mark('tone',batteryTone(bars,on?s.flow:0,shown.etone));mark('low',s.fuel<=FUEL.reserve?'1':'')
   }
   if(shown.drive!==s.drive){
    shown.drive=s.drive
    for(const m of modes)m.dataset.on=m.dataset.mode===s.drive?'1':''
    badge.dataset.mode=s.drive||'';badge.textContent=DRIVE_MODES[s.drive]?.label||''
   }
   const hold=on&&s.cruise?Math.round(s.cruise*3.6):0
   if(shown.cruise!==hold){shown.cruise=hold;cruise.textContent=hold?'CRUISE '+hold:'';root.dataset.cruise=hold?'1':''}
   const letter=on?s.gear:s.gear==='P'?'P':'N'
   if(shown.gear!==letter)gear.textContent=shown.gear=letter
   lamp('low',s.low||check?'1':'');lamp('high',s.high||check?'1':'');lamp('auto',on&&s.auto||check?'1':'')
   lamp('ev',on&&s.ev||check?'1':'')
   lamp('engine',check?'amber':on?s.engine:'');lamp('abs',on&&s.abs||check?'1':'')
   lamp('slip',on&&s.slip||check?'1':'');lamp('park',on&&s.park||check?'1':'')
   lamp('left',s.left?'1':'');lamp('right',s.right?'1':'')
   if(shown.side!==s.side){shown.side=s.side;lamps.left.setAttribute('aria-pressed',String(s.side<0));lamps.right.setAttribute('aria-pressed',String(s.side>0))}
   const press=String(!!s.hazard)
   if(shown.hazard!==press){shown.hazard=press;button.setAttribute('aria-pressed',press)}
   const flash=s.hazard&&s.left?'1':''
   if(shown.flash!==flash){shown.flash=flash;button.dataset.on=flash}
  }}
}
