import test from 'node:test'
import assert from 'node:assert/strict'
import {parkedSpaces,parkingStart,parkingArea} from './dist/micle.mjs'
import {readFileSync} from 'node:fs'
test('Veronica Micle: 16 locuri și ieșire în strada cu sens unic',()=>{
 const road=JSON.parse(readFileSync('dist/city.json')).r[69]
 assert.equal(road[2],'Strada Veronica Micle')
 assert.equal(JSON.parse(readFileSync('dist/rules.json'))[0][69],1)
 const [x,z,a]=parkingStart(()=>true)
 assert.equal(a,Math.PI/4)
 assert.equal(parkedSpaces.length,3)
 const seen=new Set()
 for(let i=0;i<16;i++){
  let n=0
  const [u,v,heading]=parkedSpaces[i-13]??parkingStart(()=>n++===i)
  seen.add([u,v].join())
  for(const d of [-2.3,2.3])for(const r of [-1,1])
   assert.ok(parkingArea(u+d*Math.cos(heading)-r*Math.sin(heading),v+d*Math.sin(heading)+r*Math.cos(heading)))
 }
 assert.equal(seen.size,16)
 const [X,Z]=road[0].at(-2)
 const [exitX,exitZ]=[364.62,514.01]
 for(let i=0;i<=100;i++)assert.ok(parkingArea(exitX+(X-exitX)*i/100,exitZ+(Z-exitZ)*i/100))
 assert.equal(parkingStart(()=>false),undefined)
})
