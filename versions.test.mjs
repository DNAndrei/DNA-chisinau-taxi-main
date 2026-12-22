import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {checkVersions} from './scripts/versions.mjs'

const html=(modules,extra='')=>`<!doctype html><html lang="ro" data-build="9">${extra}<script>const modules=${JSON.stringify(modules)}</script><script type=module>import './game.js'</script></html>`

function fixture(files){
  const dir=mkdtempSync(join(tmpdir(),'versiuni-'))
  for(const [name,body] of Object.entries(files)){
    mkdirSync(join(dir,name,'..'),{recursive:true})
    writeFileSync(join(dir,name),body)
  }
  return dir
}
function problems(files){
  const dir=fixture(files)
  try{return checkVersions(dir).problems}finally{rmSync(dir,{recursive:true,force:true})}
}

test('dist/ din depozit trece verificarea',()=>{
  const r=checkVersions(fileURLToPath(new URL('./dist/',import.meta.url)))
  assert.deepEqual(r.problems,[])
  assert.ok(r.build)
  assert.ok(r.modules.includes('game.js'))
})

test('un set corect nu are probleme',()=>{
  assert.deepEqual(problems({
    'index.html':html(['game.js','a.mjs','sub/b.mjs','loader.mjs'],'<link rel="stylesheet" data-href="s.css">'),
    's.css':'',
    'game.js':"import {a} from './a.mjs'\nconst b=await import('./sub/b.mjs')\nrequired('city.json')",
    'a.mjs':'export const a=1','sub/b.mjs':"import '../a.mjs'",'city.json':'{}',
    'loader.mjs':'export const x=()=>fetch(1)'}),[])
})

test('versiunea scrisă de mână este respinsă',()=>{
  const found=problems({'index.html':html(['game.js','a.mjs']),'game.js':"import {a} from './a.mjs?v=3'",'a.mjs':''})
  assert.ok(found.some(p=>/a\.mjs\?v=3.*scrisă de mână/.test(p)),found.join('\n'))
})

test('modul importat dar lipsă din listă',()=>{
  const found=problems({'index.html':html(['game.js']),'game.js':"import './a.mjs'",'a.mjs':''})
  assert.ok(found.some(p=>/a\.mjs lipsește din lista/.test(p)),found.join('\n'))
})

test('modul sau fișier de date inexistent',()=>{
  const found=problems({'index.html':html(['game.js','gone.mjs']),'game.js':"import './missing.mjs'\noptional('nu-e.json',{})"})
  assert.ok(found.some(p=>/gone\.mjs din listă nu există/.test(p)))
  assert.ok(found.some(p=>/missing\.mjs nu există/.test(p)))
  assert.ok(found.some(p=>/nu-e\.json nu există/.test(p)))
})

test('fetch direct, href fără versiune și script cu src',()=>{
  const found=problems({'index.html':html(['game.js'],'<link rel="stylesheet" href="s.css"><script type=module src="game.js"></script>'),'game.js':"fetch('x.json')",'s.css':''})
  assert.ok(found.some(p=>/fetch direct/.test(p)))
  assert.ok(found.some(p=>/s\.css folosește href/.test(p)))
  assert.ok(found.some(p=>/ocolește versiunea/.test(p)))
})

test('fără data-build',()=>{
  const found=problems({'index.html':'<html><script>const modules=["game.js"]</script></html>','game.js':''})
  assert.ok(found.some(p=>/data-build/.test(p)))
})
