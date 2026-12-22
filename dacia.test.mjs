import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {prepareDacia,drawDacia} from './dist/dacia.mjs'

const roads=JSON.parse(readFileSync('dist/ciocana.json')).r
const rules=JSON.parse(readFileSync('dist/rules.json'))[1]
const ramp=roads[9511][0],build=prepareDacia(roads)
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const asphalt=[]
for(let k=1;k<ramp.length;k++){
 drawDacia(build(9511,k),{road:'road',flat:'flat',paving:'walk',pt:p=>p,
  quad(m,a,b,c,d){if(m==='road')asphalt.push([a,b,c,d])}})
}
function inside(p,poly){
 const signs=poly.map(([x,z],i)=>{
  const [u,v]=poly[(i+1)%poly.length]
  return (u-x)*(p[1]-z)-(v-z)*(p[0]-x)
 })
 return signs.every(v=>v>=-1e-6)||signs.every(v=>v<=1e-6)
}
test('#74 Dacia: un singur strat pe bretea, fără inversări sau goluri',()=>{
 assert.equal(asphalt.filter(q=>inside([826.96,1542.47],q)).length,1)
 for(const [i,q] of asphalt.entries()){
  assert.ok(inside(q[0],q)&&inside(q[2],q),'secțiune '+i)
  if(i)assert.deepEqual(q.slice(0,2),asphalt[i-1].slice(2).reverse())
 }
 assert.ok(build(9506,4).shared)
 assert.ok(!build(9506,5))
 assert.ok(!prepareDacia([])(9511,1))
})
test('#74 traficul pe întoarcere rămâne pe asfalt și se racordează la ambele sensuri',()=>{
 const trunk=[632,633,9506,9508].flatMap(id=>roads[id][0].slice(1).map((b,i)=>[roads[id][0][i],b]))
 const onRoad=p=>trunk.some(([a,b])=>{
  const u=b[0]-a[0],v=b[1]-a[1]
  const f=Math.max(0,Math.min(1,((p[0]-a[0])*u+(p[1]-a[1])*v)/(u*u+v*v)))
  return dist(p,[a[0]+u*f,a[1]+v*f])<=3.6
 })||asphalt.some(q=>inside(p,q))
 let start=0,prev
 for(let k=1;k<ramp.length;k++){
  const {pose}=build(9511,k),l=dist(ramp[k-1],ramp[k]),n=Math.ceil(l/.25)
  for(let j=0;j<=n;j++){
   const {x,z,u,w}=pose(start+l*j/n)
   for(const r of [-.88,0,.88])assert.ok(onRoad([x-w*r,z+u*r]),[x,z,r].join())
   if(prev){
    assert.ok(dist(prev,[x,z])<.31)
    assert.ok(u*prev[2]+w*prev[3]>.995)
   }
   prev=[x,z,u,w]
  }
  start+=l
 }
 for(const [id,k,f] of [[633,0,0],[9506,4,start]]){
  assert.equal(rules[id],1)
  const [a,b]=roads[id][0].slice(k,k+2),p=build(9511,1).pose(f)
  const [x,z]=f?a:b,r=7.2*.24/dist(a,b)
  assert.ok(dist([p.x,p.z],[x-(b[1]-a[1])*r,z+(b[0]-a[0])*r])<1e-6)
 }
 assert.equal(rules[9511],1)
})
