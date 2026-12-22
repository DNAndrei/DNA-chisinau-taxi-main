// Verificări rapide fără dependențe: sintaxa modulelor din dist/, versiunile (scripts/versions.mjs)
// și spații goale la final de rând.
// Rulează: npm run check
import {existsSync,readdirSync,readFileSync,statSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join,relative} from 'node:path'
import {spawnSync} from 'node:child_process'
import {checkVersions} from './versions.mjs'
const root=fileURLToPath(new URL('..',import.meta.url))
const files=[]
;(function walk(dir){
  for(const name of readdirSync(dir)){
    const p=join(dir,name)
    if(statSync(p).isDirectory())walk(p)
    else if(/\.(mjs|js)$/.test(name)&&!/(three\.module\.min|rapier)\.(mjs|js)$/.test(name))files.push(p)
  }
})(join(root,'dist'))
let bad=0
for(const file of files){
  // Toate fișierele din dist/ sunt module ES; verificăm sintaxa fără a le executa.
  const r=spawnSync(process.execPath,['--check','--input-type=module'],{input:readFileSync(file)})
  if(r.status){bad++;console.error('Sintaxă invalidă:',relative(root,file));console.error(String(r.stderr).split('\n').slice(0,4).join('\n'))}
}
console.log(`${files.length-bad}/${files.length} fișiere din dist/ au sintaxă validă`)
const versions=checkVersions(join(root,'dist'))
for(const p of versions.problems)console.error('Versiuni:',p)
if(versions.problems.length)bad++
else console.log(`Versiuni: build ${versions.build}, ${versions.modules.length} module în import map, fără versiuni scrise de mână`)
// O arhivă descărcată nu are .git; acolo nu există diferențe de verificat.
const diff=existsSync(join(root,'.git'))?spawnSync('git',['diff','--check'],{cwd:root,encoding:'utf8'}):{status:0}
if(diff.status){bad++;console.error(diff.stdout||diff.stderr)}
process.exit(bad?1:0)
