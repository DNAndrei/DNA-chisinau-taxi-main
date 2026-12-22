// Rulează scenariile de diagnostic fără browser. Fizica este cea din joc, dar simulată accelerat.
//   node scripts/diagnostics.mjs                    mașina originală, comparată cu referința salvată
//   node scripts/diagnostics.mjs --config B         o variantă A, B sau C
//   node scripts/diagnostics.mjs --test 50-0        un singur scenariu
//   node scripts/diagnostics.mjs --mode balanced    alt stil de condus
//   node scripts/diagnostics.mjs --out fisier.json  salvează rezultatele
//   node scripts/diagnostics.mjs --fps              aceleași teste la 30, 60, 120 și 144 FPS
import {readFileSync,writeFileSync} from 'node:fs'
import {city} from '../dist/jolt/city.mjs'
import {createTrack,testById} from '../dist/test-track.mjs'
import {configById,frameRates,judge,plainWords,regress} from '../dist/calibration.mjs'
const args=process.argv.slice(2),get=n=>{const i=args.indexOf('--'+n);return i<0?null:args[i+1]}
const config=configById(get('config')||'A'),mode=get('mode')||'arcade',only=get('test')
if(!config||only&&!testById(only)){console.error('Variantă sau scenariu necunoscut');process.exit(1)}
const track=await createTrack(city),fixed=v=>v===null?'—':v.toFixed(2)
const show=r=>{console.log('\n'+r.name+' ('+r.ground+')');for(const v of r.values)console.log('  '+v.label+': '+fixed(v.value)+' '+v.unit)}
if(args.includes('--fps')){const g=frameRates(track,{setup:config.setup,mode});let s=g.next();while(!s.done)s=g.next();console.table(s.value[0].rows.map((q,i)=>({test:q.name,...Object.fromEntries(s.value.map(x=>[x.fps,fixed(x.rows[i].value)]))})))}
else if(only)show(track.run(only,config,{mode}))
else{
 const results=track.runAll(config,{mode}),baseline=JSON.parse(readFileSync(new URL('../docs/diagnostic/referinta-109.json',import.meta.url))).results
 results.forEach(show)
 const score=judge(results);console.log('\nNote (reper de lucru):');for(const g of score.goals)console.log('  '+g.label+': '+Math.round(g.score))
 console.log('\nFață de Build 109:');for(const t of plainWords(baseline,results))console.log('  '+t)
 console.log('  Valori care diferă cu peste 5%: '+regress(baseline,results).length)
 if(get('out'))writeFileSync(get('out'),JSON.stringify({format:'chisinau-taxi/teste@1',config:config.id,mode,results,scores:score},null,1))
}
