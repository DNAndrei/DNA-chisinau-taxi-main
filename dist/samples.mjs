// Optional recordings. Nothing is requested unless its name is listed in audio/index.json,
// so a missing file never leaves an error in the console. See dist/audio/README.md.
import {loadData} from './loader.mjs'
export const SAMPLES={
 'ice-idle':{rpm:1000},'ice-mid':{rpm:2400},'ice-high':{rpm:4200},
 'ev-mg2':{speed:10},'vpns':{speed:4},'tire-roll':{speed:14},'tire-squeal':{},'reverse-beep':{}
}
const stem=file=>String(file).replace(/\.(ogg|wav|mp3|m4a)$/i,'')
/** Resolves to {name: AudioBuffer}. A file that cannot be read or decoded is skipped. */
export async function loadSamples(ctx,load=loadData){
 const found={}
 let files=[]
 try{files=(await load('./audio/index.json')).files}catch{return found}
 if(!Array.isArray(files))return found
 await Promise.all(files.map(async file=>{
  const name=stem(file)
  if(!SAMPLES[name]||/[\\/]/.test(file))return
  try{found[name]=await ctx.decodeAudioData((await load('./audio/'+file,{kind:'binary'})).slice(0))}catch{}
 }))
 return found
}
/** A looping, silent voice for one recording. */
export function sampleVoice(ctx,buffer,output){
 const source=ctx.createBufferSource(),amp=ctx.createGain()
 source.buffer=buffer;source.loop=true;amp.gain.value=0
 source.connect(amp).connect(output);source.start()
 return {set(level,rate,t,tau=.06){
  amp.gain.setTargetAtTime(level,t,tau);source.playbackRate.setTargetAtTime(Math.min(4,Math.max(.25,rate)),t,tau)
 }}
}
