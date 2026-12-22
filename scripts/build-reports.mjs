// Run in a clean Sites checkout. Keep GitHub's dist/ sources intact.
import {mkdirSync,cpSync,readdirSync,readFileSync,writeFileSync} from 'node:fs'
const root=new URL('../',import.meta.url)
const path=p=>new URL(p,root)
const config=JSON.parse(readFileSync(path('.openai/hosting.json'),'utf8'))
if(config.static||config.d1!=='DB')throw Error('Worker requires DB')
const files=readdirSync(path('dist')).filter(f=>!['server','client','.openai'].includes(f))
for(const dir of ['client','server','.openai'])mkdirSync(path('dist/'+dir),{recursive:true})
for(const file of files)cpSync(path('dist/'+file),path('dist/client/'+file),{recursive:true})
cpSync(path('worker/reports.mjs'),path('dist/server/index.js'))
writeFileSync(path('dist/.openai/hosting.json'),JSON.stringify(config)+'\n')
