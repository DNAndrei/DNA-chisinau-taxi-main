// Setările salvate în browser (localStorage), cu valori implicite și validare, fără DOM.
// Numele cheilor sunt cele existente: nu se schimbă. Vezi docs/Setari-salvate.md (Refs #62).

export const DEFINITIONS={
  graphics:{key:'taxi.graphics',fallback:'auto',parse:v=>['auto','eco','high'].includes(v)?v:'auto'},
  hour:{key:'taxi.hour',fallback:0,parse:v=>{const n=Number(v);return [0,1,2].includes(n)?n:0}},
  handling:{key:'taxi.handling',fallback:null,parse:v=>['arcade','balanced','sim'].includes(v)?v:null},
  chassis:{key:'taxi.chassis',fallback:'D',parse:v=>['A','B','C','D'].includes(v)?v:'D'},
  assist:{key:'taxi.assist',fallback:'on',parse:v=>['on','soft','off'].includes(v)?v:'on'},
  hands:{key:'taxi.hands',fallback:'both',parse:v=>['both','left','right'].includes(v)?v:'both'},
  view:{key:'taxi.view',fallback:'near',parse:v=>['near','far','roof','hood'].includes(v)?v:'near'},
  drive:{key:'taxi.drive',fallback:'normal',parse:v=>['eco','normal','pwr'].includes(v)?v:'normal'},
  vpns:{key:'taxi.vpns',fallback:true,parse:v=>v!=='0',write:b=>b?'1':'0'},
  reverseBeep:{key:'taxi.reverseBeep',fallback:true,parse:v=>v!=='0',write:b=>b?'1':'0'},
  speedView:{key:'taxi.speedView',fallback:'cinematic',parse:v=>['off','natural','cinematic','intense','ultra'].includes(v)?v:'cinematic'},
  // The parts of the speed effect that the player switched off.
  speedOff:{key:'taxi.speedOff',fallback:[],parse:v=>{const a=JSON.parse(v);return Array.isArray(a)?a.filter(n=>['blur','fov','edge','lens','move'].includes(n)):[]},write:a=>JSON.stringify(a)},
  lessMotion:{key:'taxi.lessMotion',fallback:false,parse:v=>v==='1',write:b=>b?'1':'0'},
  labNotes:{key:'taxi.labNotes',fallback:[],parse:v=>{const a=JSON.parse(v);return Array.isArray(a)?a.filter(n=>n&&Array.isArray(n.feelings)).slice(-60):[]},write:a=>JSON.stringify(a.slice(-60))},
  mute:{key:'taxi.mute',fallback:false,parse:v=>v==='1',write:b=>b?'1':'0'}
}

// `storage` poate fi localStorage, un obiect de test sau null (stocare indisponibilă).
export function createSettings(storage){
  function get(name){
    const def=DEFINITIONS[name]
    if(!def)throw new Error('Setare necunoscută: '+name)
    try{return def.parse(storage.getItem(def.key))}catch{return def.fallback}
  }
  function set(name,value){
    const def=DEFINITIONS[name]
    if(!def)throw new Error('Setare necunoscută: '+name)
    try{storage.setItem(def.key,def.write?def.write(value):String(value))}catch{}
  }
  return {get,set}
}
