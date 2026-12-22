// Regulile economiei și ale evaluării șoferului, fără DOM, pentru a putea fi testate.
// Comportamentul este cel din game.js înainte de extragere (Refs #62).

export const BASE_FARE=22        // MDL, taxa de pornire
export const FARE_PER_METRE=.035 // MDL pe metru (35 MDL pe km)

export function fareFor(metres){return Math.round(BASE_FARE+metres*FARE_PER_METRE)}

// Scorul șoferului: media evaluărilor salvate în localStorage (`taxi.driver`).
export const DRIVER_KEY='taxi.driver'
export function validDriver(saved){
  return !!saved&&Number.isInteger(saved.count)&&saved.count>0&&Number.isFinite(saved.sum)
}
export function loadDriver(storage){
  try{
    const saved=JSON.parse(storage.getItem(DRIVER_KEY))
    if(validDriver(saved))return saved
  }catch{}
  return {sum:0,count:0}
}
export function saveDriver(storage,driver){
  try{storage.setItem(DRIVER_KEY,JSON.stringify(driver))}catch{}
}
export function averageText(driver){
  return driver.count?(driver.sum/driver.count).toFixed(1).replace('.',','):'—'
}

// Evaluarea unei curse. `loss` scade din 5 stele; `cool` împiedică repetarea aceluiași motiv.
export function newEvaluation(speed){
  return {loss:0,comfort:0,reasons:new Set(),speed,timers:{},cool:{},age:0}
}
export function addLoss(evaluation,reason,points,delay=2){
  const r=evaluation
  if(r.cool[reason]>r.age)return false
  r.cool[reason]=r.age+delay;r.loss+=points;r.reasons.add(reason)
  return true
}
export function scoreOf(evaluation){
  return Math.max(1,Math.round((5-evaluation.loss)*10)/10)
}
export function recordScore(driver,score){
  driver.sum+=score;driver.count++
  return driver
}
export function starsText(score){
  const stars=Math.round(score)
  return '★'.repeat(stars)+'☆'.repeat(5-stars)+'  '+score.toFixed(1).replace('.',',')+' / 5'
}
