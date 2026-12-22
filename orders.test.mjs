import test from 'node:test'
import assert from 'node:assert/strict'
import {createPicker,offerText,roadDistance,roadLength,candidatesOf} from './dist/orders.mjs'
import {offerPanel} from './dist/offer-panel.mjs'
import {fareFor} from './dist/economy.mjs'

const {hypot,floor,min,max}=Math
const seeded=seed=>()=>(seed=seed*16807%2147483647)/2147483647

// O lume de test: zone cu puncte, opriri care uneori lipsesc, trasee drepte sau ocolite.
function makeWorld(seed){
  const r=seeded(seed),dispatch={}
  for(let k=0;k<7;k++)dispatch['Zona'+k]=Array.from({length:3+floor(r()*6)},()=>[floor(r()*9000)-4500,floor(r()*9000)-4500])
  const world={x:0,z:0,
    stop:c=>(c.X+c.Z)%7===0?undefined:{x:c.X+2,z:c.Z-1,zone:c.zone,name:'Str '+((c.X*31+c.Z)%11),point:[c.X,c.Z]},
    pickup:p=>(p[0]%5===0)?undefined:[[world.x,world.z],[p[0],world.z],p],
    path:(a,b)=>(a[0]+b[1])%9===0?undefined:[a,[b[0],a[1]],b],
    fare:fareFor}
  return {dispatch,world}
}

// Codul vechi din game.js (înainte de mutare), adaptat doar ca să primească lumea ca parametru.
function legacy(dispatch,world,random){
  let delay=0,recentZones=[],lastPickup='',nearPool=[],attempt=0
  const zones=Object.keys(dispatch),candidates=zones.flatMap(zone=>dispatch[zone].map(([X,Z])=>({X,Z,zone})))
  const anyOf=list=>list[floor(random()*list.length)]
  function buildOffer(){
    const {x,z}=world
    if(!nearPool.length){
    nearPool=candidates.map(c=>[c,hypot(c.X-x,c.Z-z)]).filter(r=>r[1]>75).sort((a,b)=>a[1]-b[1]).slice(0,30)
    }
    if(!nearPool.length)return
    let index=floor(random()*min(nearPool.length,attempt<8?10:30))
    let from=world.stop(nearPool.splice(index,1)[0][0])
    if(!from||from.name===lastPickup&&attempt<8)return
    let options=zones.filter(k=>k!==from.zone&&k!==recentZones.at(-1))
    let fresh=options.filter(k=>!recentZones.includes(k))
    if(!fresh.length){recentZones=recentZones.slice(-1);fresh=options}
    let dest=anyOf(fresh.length&&attempt<16?fresh:options)
    let [X,Z]=anyOf(dispatch[dest])
    let to=world.stop({X,Z,zone:dest})
    if(!to||hypot(from.x-to.x,from.z-to.z)<700)return
    let pickup=world.pickup(from.point)
    if(!pickup||roadLength(pickup)>max(1800,attempt*400))return
    let path=world.path(from.point,to.point)
    if(!path)return
    let distance=roadLength(path)
    if(distance<750||distance>24000)return
    return {from,to,path,distance,approach:roadLength(pickup),price:fareFor(distance)}
  }
  return {
    reset(d=delay){nearPool=[];attempt=0;delay=d},
    tick(dt){
      if((delay-=dt)>0)return
      attempt++
      let o=buildOffer()
      if(!o){delay=.12;return}
      nearPool=[];attempt=0;lastPickup=o.from.name
      recentZones=recentZones.filter(k=>k!==o.to.zone).concat(o.to.zone)
      return o
    },
    state:()=>({delay,recentZones,lastPickup,attempt,pool:nearPool.length})
  }
}

test('aceleași oferte ca înainte, pe 20 de lumi și 3000 de cadre fiecare',()=>{
  let offers=0
  for(let seed=1;seed<=20;seed++){
    const {dispatch,world}=makeWorld(seed),move=seeded(seed*7)
    const old=legacy(dispatch,world,seeded(seed*13)),now=createPicker(dispatch,{random:seeded(seed*13)})
    for(let frame=0;frame<3000;frame++){
      if(frame%400===0){world.x=floor(move()*6000)-3000;world.z=floor(move()*6000)-3000}
      if(frame%997===0){const d=floor(move()*4);old.reset(d);now.reset(d)}
      const a=old.tick(1/60),b=now.tick(1/60,world)
      assert.deepEqual(b,a,`lumea ${seed}, cadrul ${frame}`)
      if(a)offers++
      const st=old.state()
      assert.deepEqual({delay:now.state.delay,recentZones:now.state.recentZones,lastPickup:now.state.lastPickup,attempt:now.state.attempt,pool:now.state.nearPool.length},st)
    }
  }
  assert.ok(offers>100,'testul trebuie să producă oferte reale, nu doar refuzuri ('+offers+')')
})

test('fără dispatch.json nu există comenzi și nimic nu crapă',()=>{
  const p=createPicker({})
  assert.equal(p.available,false)
  for(let i=0;i<50;i++)assert.equal(p.tick(1,{x:0,z:0,stop(){},pickup(){},path(){},fare:fareFor}),undefined)
})

test('reset golește căutarea și păstrează sau schimbă pauza',()=>{
  const p=createPicker({A:[[0,0]]})
  p.state.attempt=5;p.state.nearPool=[1];p.state.delay=3
  p.reset();assert.deepEqual([p.state.attempt,p.state.nearPool.length,p.state.delay],[0,0,3])
  p.reset(.6);assert.equal(p.state.delay,.6)
})

test('distanțe și textele ofertei',()=>{
  assert.equal(roadDistance(850.4),'850 m')
  assert.equal(roadDistance(2340),'2,3 km')
  assert.equal(roadLength([[0,0],[3,4],[3,10]]),11)
  assert.deepEqual(candidatesOf({A:[[1,2]],B:[[3,4],[5,6]]}).map(c=>c.zone),['A','B','B'])
  assert.deepEqual(offerText({from:{name:'Ismail',zone:'Centru'},to:{name:'Dacia',zone:'Botanica'},approach:620,distance:5400,price:211}),{
    origin:'Ismail · Centru',destination:'Dacia · Botanica',approach:'620 m până la pasager',rideLength:'5,4 km cu pasager',price:'211 MDL'})
})

test('fereastra ofertei completează câmpurile și leagă butoanele',()=>{
  const nodes={}
  const doc={getElementById:id=>nodes[id]??={id,hidden:true,textContent:''}}
  const ui=offerPanel(doc)
  ui.show({from:{name:'A',zone:'Z1'},to:{name:'B',zone:'Z2'},approach:100,distance:1500,price:75})
  assert.equal(nodes.offer.hidden,false)
  assert.equal(ui.open,true)
  assert.equal(nodes.price.textContent,'75 MDL')
  assert.equal(nodes.rideLength.textContent,'1,5 km cu pasager')
  ui.hide();assert.equal(nodes.offer.hidden,true)
  let clicked=0;ui.onAccept(()=>clicked++);ui.onDecline(()=>clicked+=10)
  nodes.accept.onclick();nodes.decline.onclick()
  assert.equal(clicked,11)
})
