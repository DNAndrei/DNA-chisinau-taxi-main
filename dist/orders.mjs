// Alegerea comenzilor de la dispecerat, fără DOM.
// game.js decide când se pot primi comenzi și arată oferta; aici se alege doar cursa.
// Ordinea apelurilor la `random` este aceeași ca înainte de mutare (vezi orders.test.mjs).

const {hypot,floor,min,max}=Math

export function roadDistance(m){return m>=1000?(m/1000).toFixed(1).replace('.',',')+' km':Math.round(m)+' m'}

export function roadLength(path){
  let sum=0
  for(let i=1;i<path.length;i++)sum+=hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1])
  return sum
}

// Punctele din dispatch.json: {zonă: [[X,Z],...]} → listă plată de candidați.
export function candidatesOf(dispatch){
  return Object.keys(dispatch).flatMap(zone=>dispatch[zone].map(([X,Z])=>({X,Z,zone})))
}

// `world` dă poziția taxiului și accesul la rețeaua de drumuri:
//   x, z            poziția taxiului
//   stop(c)         oprirea de la bordură pentru un punct {X,Z,zone}, sau nimic
//   pickup(point)   traseul de la taxi la punctul de preluare, sau nimic
//   path(a,b)       traseul dintre două puncte de oprire, sau nimic
//   fare(m)         prețul pentru o cursă de m metri
export function createPicker(dispatch,{random=Math.random}={}){
  const zones=Object.keys(dispatch),candidates=candidatesOf(dispatch)
  const anyOf=list=>list[floor(random()*list.length)]
  const s={delay:0,recentZones:[],lastPickup:'',nearPool:[],attempt:0}

  function build(world){
    const {x,z}=world
    if(!s.nearPool.length)
      s.nearPool=candidates.map(c=>[c,hypot(c.X-x,c.Z-z)]).filter(r=>r[1]>75).sort((a,b)=>a[1]-b[1]).slice(0,30)
    if(!s.nearPool.length)return
    const index=floor(random()*min(s.nearPool.length,s.attempt<8?10:30))
    const from=world.stop(s.nearPool.splice(index,1)[0][0])
    if(!from||from.name===s.lastPickup&&s.attempt<8)return
    const options=zones.filter(k=>k!==from.zone&&k!==s.recentZones.at(-1))
    let fresh=options.filter(k=>!s.recentZones.includes(k))
    if(!fresh.length){s.recentZones=s.recentZones.slice(-1);fresh=options}
    const dest=anyOf(fresh.length&&s.attempt<16?fresh:options)
    const [X,Z]=anyOf(dispatch[dest])
    const to=world.stop({X,Z,zone:dest})
    if(!to||hypot(from.x-to.x,from.z-to.z)<700)return
    const pickup=world.pickup(from.point)
    if(!pickup||roadLength(pickup)>max(1800,s.attempt*400))return
    const path=world.path(from.point,to.point)
    if(!path)return
    const distance=roadLength(path)
    if(distance<750||distance>24000)return
    return {from,to,path,distance,approach:roadLength(pickup),price:world.fare(distance)}
  }

  return {
    state:s,
    available:!!candidates.length,
    // Golește căutarea curentă; `delay` secunde până la următoarea încercare.
    reset(delay=s.delay){s.nearPool=[];s.attempt=0;s.delay=delay},
    // Apelat la fiecare cadru cât timp se pot primi comenzi. Întoarce o ofertă sau nimic.
    tick(dt,world){
      if((s.delay-=dt)>0)return
      s.attempt++
      const o=build(world)
      if(!o){s.delay=.12;return}
      s.nearPool=[];s.attempt=0;s.lastPickup=o.from.name
      s.recentZones=s.recentZones.filter(k=>k!==o.to.zone).concat(o.to.zone)
      return o
    }
  }
}

// Textele afișate în fereastra ofertei.
export function offerText(o){
  return {
    origin:o.from.name+' · '+o.from.zone,
    destination:o.to.name+' · '+o.to.zone,
    approach:roadDistance(o.approach)+' până la pasager',
    rideLength:roadDistance(o.distance)+' cu pasager',
    price:o.price+' MDL'
  }
}
