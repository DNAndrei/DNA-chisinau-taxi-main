// Where the listener is. Each camera hears the same sources in another balance and through another
// filter: metal and glass in the way, the engine in front of the microphone, or plain distance.
// Levels are factors on each source; all of it is synthesis, not a recording of these places.
export const PLACES={
 // behind the car, a few metres off: tyres and exhaust side first
 near:{engine:.82,electric:.75,tyres:1,wind:.75,knocks:.95,warn:1,shelf:0,cut:15000,width:.55},
 // far chase: thinner, softer, highs lost on the way
 far:{engine:.58,electric:.35,tyres:.72,wind:.62,knocks:.6,warn:.7,shelf:-5,cut:6200,width:.30},
 // on the bonnet: engine bay under the ear, front tyres close, air in the face
 hood:{engine:1.35,electric:.36,tyres:1.05,wind:1.25,knocks:1.1,warn:.14,shelf:-1,cut:11000,width:.75},
 // above the windscreen, with the cabin around: body-borne lows, glass takes the highs
 roof:{engine:.72,electric:.30,tyres:.78,wind:1.35,knocks:1.25,warn:.14,shelf:-9,cut:3600,width:.45}
}
export const placeOf=view=>PLACES[view]||PLACES.near
/** One group of sources on its way to the listener: gain, highs, and a side. */
export function placeBus(ctx,output,group){
 const input=ctx.createGain(),shelf=ctx.createBiquadFilter(),cut=ctx.createBiquadFilter(),pan=ctx.createStereoPanner?ctx.createStereoPanner():null
 shelf.type='highshelf';shelf.frequency.value=1700;cut.type='lowpass';cut.frequency.value=PLACES.near.cut;cut.Q.value=.5
 // A panner plays a centred source 3 dB lower on each side: give that back.
 const even=pan?Math.SQRT2:1
 input.gain.value=PLACES.near[group]*even
 input.connect(shelf).connect(cut);if(pan)cut.connect(pan).connect(output);else cut.connect(output)
 let now='near'
 return {input,
  set(view,t,side=0){
   const p=placeOf(view)
   if(view!==now){now=view;input.gain.setTargetAtTime(p[group]*even,t,.06);shelf.gain.setTargetAtTime(p.shelf,t,.06);cut.frequency.setTargetAtTime(p.cut,t,.06)}
   pan?.pan.setTargetAtTime(Math.max(-1,Math.min(1,side*p.width)),t,.08)
  }}
}
