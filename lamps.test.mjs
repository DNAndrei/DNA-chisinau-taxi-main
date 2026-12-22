import assert from 'node:assert/strict'
import {frontPower,taxiLampDamage,taxiFailures,trafficFailures} from './dist/lamps.mjs'
const impact=(f,r,energy=1,kind='body')=>({f,r,energy,kind})
for(const [f,r,mask] of [[.8,.6,2],[.8,-.6,1],[-.8,-.6,4],[-.8,.6,8],[1,0,3],[-1,0,12]]){
 assert.equal(taxiFailures([],impact(f,r),0),mask)
 assert.equal(trafficFailures({dents:[{f:2*Math.sign(f),r,depth:.9}]}),mask)
}
assert.equal(taxiFailures([],impact(1,0,.1),0),0)
assert.equal(taxiFailures([],impact(1,0,1,'landing'),.4),0)
assert.equal(taxiFailures([],impact(0,0),1),15)
const loads=[]
for(let i=0;i<3;i++)assert.equal(taxiFailures(loads,impact(1,0,.1),0),0)
assert.equal(taxiFailures(loads,impact(1,0,.1),0),3)
const car={dents:[{f:2,r:.6,depth:.7}]}
assert.equal(trafficFailures(car),2)
car.dents=[{f:-2,r:-.6,depth:.7}]
assert.equal(trafficFailures(car),6)
assert.deepEqual([0,1,2,3,12,15].map(frontPower),[1,.5,.5,0,1,0])

// A narrow impact may dent the bumper before the lamp mounting fails.
const lamps=taxiLampDamage()
for(const [f,side,bit] of [[1,-1,1],[1,1,2],[-1,-1,4],[-1,1,8]]){
 const hit={...impact(f,0,.12),side:.62*side,width:.18}
 lamps.impact(hit,.2)
 assert.equal(lamps.disabled,0)
 assert.equal(lamps.broken(15),false)
 lamps.impact(hit,.4)
 assert.equal(lamps.disabled,bit)
 assert.equal(lamps.broken(bit),true)
 assert.equal(lamps.broken(15^bit),false)
 lamps.impact(impact(0,0,1,'landing'),1)
 assert.equal(lamps.disabled,15)
 assert.equal(lamps.broken(15^bit),false)
 lamps.impact({...hit,side:-hit.side,energy:1},1)
 assert.equal(lamps.broken(f>0?3^bit:12^bit),true)
 lamps.reset()
 assert.equal(lamps.disabled,0)
 assert.equal(lamps.broken(15),false)
}
