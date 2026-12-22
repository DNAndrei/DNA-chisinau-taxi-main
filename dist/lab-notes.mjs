// What the driver felt, kept next to what the car was doing at that moment. Pure: no DOM, no storage.
import {comfort} from './test-track.mjs'
const {abs,max,min}=Math
export const FEELINGS=['Mașina pare prea ușoară','Mașina pare prea grea','Mașina plutește','Suspensia este prea rigidă','Suspensia este prea moale','Mașina se înclină prea mult',
 'Volanul este prea sensibil','Volanul reacționează prea lent','Frâna este prea agresivă','Accelerația este prea bruscă','Mașina pierde prea ușor aderența','Mașina pare lipită artificial de asfalt',
 'Nu simt suficient viteza','Camera se mișcă prea mult','Motorul sună artificial','Sunetul este obositor','Rulajul pulsează','Scârțâitul pare artificial']
export const NOTES='chisinau-taxi/observatii@1',KEEP=60
/** The last `seconds` of a running recorder in a few numbers. */
export function moment(rec,seconds=10,rate=60){
 const n=rec.length,k=min(n,seconds*rate)
 if(k<30)return null
 const cut=name=>rec.get(name).subarray(n-k),top=a=>a.reduce((m,v)=>max(m,abs(v)),0),avg=a=>a.reduce((s,v)=>s+v,0)/a.length,share=a=>a.reduce((s,v)=>s+(v>0),0)/a.length
 const speed=cut('speed')
 return {seconds:k/rate,speedAvg:3.6*avg(speed),speedMax:3.6*top(speed),accel:max(0,...cut('aLong')),brake:max(0,...cut('aLong').map(v=>-v)),lateral:top(cut('aLat')),roll:top(cut('roll')),slip:top(cut('bodySlip')),
  jerk:top(cut('jerkLong')),abs:share(cut('absWheels')),trc:1-min(...cut('tractionShare')),vsc:share(cut('vscTorque')),skid:share(cut('skid').map(abs)),engineSwitches:cut('iceSwitches').at(-1)-cut('iceSwitches')[0],comfort:comfort(cut).score}
}
/** One observation. setup = what the car really was; shown = the name the driver saw (blind trials hide it). */
export function note({feelings,text='',setup,rec=null,build='',when=new Date()}){
 const known=(feelings||[]).filter(f=>FEELINGS.includes(f))
 if(!known.length&&!text.trim())return null
 return {when:when.toISOString(),build,feelings:known,text:text.trim().slice(0,500),setup,moment:rec?moment(rec):null}
}
export const notesFile=(notes,extra={})=>({format:NOTES,notes,...extra})
/** Which feelings repeat on which setup. A hint for the engineer; it changes nothing by itself. */
export function tally(notes){
 const out={}
 for(const n of notes)for(const f of n.feelings){const k=n.setup?.config||'A';(out[k]??={})[f]=(out[k][f]||0)+1}
 return out
}
