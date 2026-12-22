import assert from 'node:assert/strict'
import {bugText} from './dist/bug.mjs'
const data={x:0,z:0,a:-Math.PI/2,y:54,speed:10,street:'Strada Mihai Viteazul',mode:'La volan',version:'56',profile:'Arcade',car:{jolt:true,state:{damage:.13,corners:[{r:-1,f:1,grounded:true,travel:.35},{r:1,f:-1,grounded:false}]}}}
const text=bugText({...data,xray:true,hit:'Parapet #123'})
for(const value of ['47.024300, 28.832000','N 0.0°','36.0 km/h','Jolt · Arcade','13.0%','Față stânga · contact','35.0 cm','Spate dreapta · liberă','Parapet #123'])assert.ok(text.includes(value),value)
const lab=bugText({...data,xray:false,lab:true,speed:-.001})
assert.doesNotMatch(lab,/47.024300|marșarier|Parapet/)
assert.match(lab,/X-ray oprit/)
