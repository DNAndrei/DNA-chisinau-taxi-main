// Outer shape of the Prius for the air flowing over it: bonnet, windscreen, roof, fastback.
// Heights are sampled from the car model (prius/chef.bin) every 20 cm. Pure, no allocation.
const {min,max,abs,floor}=Math
export const WIND={
 from:3,       // m/s: below it steam just rises
 nose:2.25,tail:-2.2,wake:9, // m along the car
 gap:.07,      // m between metal and steam
 decay:.9      // extra ageing per second in the wake
}
const FRONT=2.2,STEP=.2
// Highest point at 0, .65, .75 and .83 m from the centre line, front bumper to tail.
const TOP=[
 [.70,.60,.55,.50],[.84,.70,.58,.52],[.92,.85,.82,.62],[.98,.92,.86,.76],[1.01,.98,.94,.81],[1.03,1.02,1,.84],
 [1.13,1.10,1.06,.87],[1.22,1.19,1.08,.89],[1.30,1.28,1.08,.91],[1.37,1.33,1.08,.93],[1.42,1.34,1.09,.94],[1.45,1.34,1.10,.95],
 [1.47,1.34,1.12,.96],[1.48,1.34,1.10,.97],[1.48,1.33,1.09,.97],[1.47,1.32,1.09,.97],[1.46,1.31,1.09,.90],[1.41,1.31,1.09,.90],
 [1.36,1.28,1.09,.88],[1.31,1.24,1.06,.84],[1.25,1.19,1.01,.76],[1.21,1.14,.91,.70],[1.15,1.05,.85,.65]]
const SIDE=[0,.65,.75,.83],HALF=.93
/** Height of the bodywork above the ground at r (right) and f (forward), metres; 0 beside the car.
 *  hood = how far the front edge of a raised bonnet stands up, metres. */
export function bodyEnvelopeY(r,f,hood=0){
 const w=abs(r)
 if(w>HALF||f>WIND.nose||f<WIND.tail)return 0
 const at=min(TOP.length-1.001,max(0,(FRONT-f)/STEP)),i=floor(at),t=at-i
 let k=0
 while(k<2&&w>SIDE[k+1])k++
 const s=min(1,(w-SIDE[k])/(SIDE[k+1]-SIDE[k])),a=TOP[i],b=TOP[i+1]
 const y=(a[k]+(a[k+1]-a[k])*s)*(1-t)+(b[k]+(b[k+1]-b[k])*s)*t
 return y+(hood&&f>1.1&&w<.72?hood*min(1,(f-1.1)/.9):0)
}
