// Driver aids: what this game really has, what each one is doing now, and a silent observer that
// says what a full stability control would have noticed. Pure; it never acts on the car.
// Real system descriptions: Toyota, 2010 Prius New Car Features, "Brake control system: details".
import {profiles} from './jolt/tuning.mjs'
import {VSC} from './jolt/refined.mjs'
const {abs,tan,min,max,exp,sign}=Math
/** real = fitted to the 2010-2015 Prius according to Toyota. game: yes | partial | no.
 *  acts = where its effect enters the physics. */
export const SYSTEMS=[
 {id:'abs',name:'ABS',real:true,game:'yes',acts:'cuplul de frână al fiecărei roți',note:'Patru canale, după alunecarea roții.'},
 {id:'ebd',name:'EBD',real:true,game:'no',note:'Împărțirea față–spate este fixă. Doar ABS oprește blocarea roților din spate.'},
 {id:'ba',name:'Asistență la frânare',real:true,game:'no',note:'Orice apăsare ajunge la frâna maximă; nu se deosebește urgența.'},
 {id:'vsc',name:'VSC (ESP)',real:true,game:'partial',acts:'frâna unei singure roți din față',note:'Există numai în stilul Echilibrat și numai pentru derapajul spatelui.'},
 {id:'trc',name:'TRC',real:true,game:'partial',acts:'cuplul ambelor roți motoare',note:'Taie cuplul comun; nu frânează roata care patinează.'},
 {id:'hac',name:'Pornire în rampă',real:true,game:'no',note:'Există o reținere automată la oprire, care se eliberează imediat la accelerație.'},
 {id:'regen',name:'Frânare regenerativă',real:true,game:'yes',acts:'cuplul roților din față',note:'Preia o parte din pedală și cedează locul etrierelor când lucrează ABS.'},
 {id:'assist',name:'Asistența Arcade',real:false,game:'yes',acts:'forță laterală direct pe caroserie',note:'Nu există pe mașina reală. Nu trece prin anvelope.'}
]
/** What is different on chassis C and D (dist/jolt/refined.mjs). */
export const SYSTEMS_C={
 ebd:{game:'partial',acts:'cuplul de frână al roților din spate',note:'Presiunea din spate scade pe măsură ce greutatea trece în față.'},
 ba:{game:'partial',acts:'viteza cu care crește frâna',note:'Pornește la S apăsat de două ori repede sau la Shift+S. O apăsare simplă rămâne progresivă.'},
 vsc:{game:'yes',acts:'frâna fiecărei roți și cuplul motor',note:'Corectează și derapajul spatelui, și alunecarea feței.'},
 trc:{game:'yes',acts:'frâna roții care patinează și cuplul motor',note:'Roata care ține primește mai departe putere.'},
 hac:{game:'partial',acts:'frânele, când mașina stă',note:'După oprire mașina rămâne pe loc până apeși accelerația.'},
 assist:{game:'no',note:'Scoasă din C și D: nicio forță directă pe caroserie.'}
}
const forC=SYSTEMS.map(s=>({...s,...SYSTEMS_C[s.id]}))
export const systemsOf=car=>car?.refined?forC:SYSTEMS
export const STATUS={none:'neimplementat',profile:'inactiv în acest stil',off:'oprit pentru diagnostic',ready:'pregătit',working:'lucrează'}
/** State of one system on this car now: a key of STATUS. */
export function aidStatus(id,car){
 const q=car?.state,s=systemsOf(car).find(s=>s.id===id)
 if(!s||s.game==='no'||!car?.aids)return 'none'
 const on=car.aids,tune=car.profile||profiles[car.mode]||profiles.arcade
 if(on[id]===false)return 'off'
 if(car.refined&&car.assistLevel==='off'&&(id==='vsc'||id==='trc'))return 'profile'
 if(!car.refined&&(id==='vsc'&&!tune.esp||id==='assist'&&!tune.assist))return 'profile'
 const busy=id==='abs'?q.absActive:id==='vsc'?q.espActive:id==='trc'?q.trcActive:id==='assist'?q.assisting:id==='regen'?q.drivetrain.regen>0:false
 return busy?'working':'ready'
}
/** Reference model and thresholds of the observer. rad/s, rad, s. */
// characteristic (m²/s²) is measured on this car, which steers almost neutrally until the tyres give up:
// ratio of asked to real yaw 1.00-1.08 below 8 m/s² at 50-120 km/h (test-track runs, build 110).
export const WATCH={wheelbase:2.86,characteristic:15000,lag:.12,limit:.98,
 enter:{under:.12,ratio:1.22,beta:.10,betaRate:.35,over:.14},exit:.6,hold:.12,minSpeed:4.2}
/** The yaw rate the steering asks for: steady cornering of a car this long, as if grip had no end. */
export const wantedYaw=(v,angle,refined=false)=>v*tan(angle)/((refined?2.70:WATCH.wheelbase)*(1+v*v/(refined?VSC.characteristic:WATCH.characteristic)))
/** The most this ground can turn the car at this speed. */
export const possibleYaw=(v,mu)=>WATCH.limit*mu*9.81/max(3,abs(v))
/** mode: '' | 'under' (front skids) | 'over' (rear skids). brake = the wheels a complete VSC would
 *  use for it, as physics wheel numbers; cut = share of the drive torque it would remove. */
export function createWatch(){
 const s={wanted:0,under:0,over:0,beta:0,betaRate:0,mode:'',brake:null,cut:0,events:0}
 const sets={under:[[0,1,2],[0,1,3]],over:[[1,3],[0,2]]} // [turning right, turning left]
 let calm=0
 return {state:s,
  reset(){s.wanted=s.under=s.over=s.beta=s.betaRate=s.cut=calm=0;s.mode='';s.brake=null;s.events=0},
  /** Right is positive. mu = peak side grip of the ground, grounded = wheels touching. */
  step(h,{v,angle,yawRate,beta,mu,grounded=4,refined=false}){
   if(abs(v)<WATCH.minSpeed||grounded<3||v<0){s.under=s.over=s.betaRate=s.cut=0;s.beta=beta;s.wanted=yawRate;s.mode='';s.brake=null;return s}
   s.wanted+=(wantedYaw(v,angle,refined)-s.wanted)*(1-exp(-h/WATCH.lag))
   const rate=(beta-s.beta)/h;s.betaRate+=(rate-s.betaRate)*(1-exp(-h/.05));s.beta=beta
   const turn=sign(abs(yawRate)>.03?yawRate:s.wanted)||1,e=WATCH.enter
   // Front skid: less rotation than asked, in the asked direction.
   const asked=abs(s.wanted),real=yawRate*sign(s.wanted||1),short=max(0,asked-real)
   s.under=asked>max(0,real)*e.ratio?short:0
   // Rear skid: more rotation than asked, or a slip angle that is large and still growing.
   s.over=max(0,yawRate*turn-min(possibleYaw(v,mu),max(0,s.wanted*turn)))
   const sliding=abs(beta)>e.beta&&s.betaRate*sign(beta)>e.betaRate&&beta*turn<0
   const was=s.mode,next=s.over>e.over||sliding?'over':s.under>e.under?'under':''
   if(next){if(next!==was)s.events++;s.mode=next;calm=0}
   else if(was){
    // Leaves only after the error has stayed well below the entry level for a while.
    const left=was==='over'?s.over/e.over+max(0,abs(beta)/e.beta-1):s.under/e.under
    calm=left<WATCH.exit?calm+h:0
    if(calm>WATCH.hold)s.mode=''
   }
   s.brake=s.mode?sets[s.mode][turn>0?0:1]:null
   s.cut=s.mode==='under'?min(.8,s.under*1.6):s.mode==='over'?min(.6,s.over):0
   return s
  }}
}
/** The slip lamp of the dash, after Toyota's description: it blinks while TRC or VSC works and stays
 *  lit when one of them is out of service (here: switched off for a test). Hill-start assist, the third
 *  reason on the real car, does not exist in the game. */
export function createSlipLamp(){
 let left=0,clock=0
 return {step(dt,working,off=false){
  left=working?.7:max(0,left-dt);clock=left?clock+dt:0
  return off||left>0&&clock*2.5%1<.5
 }}
}
