// Verifică versiunile din dist/: o singură sursă (<html data-build> din index.html),
// nicio versiune scrisă de mână și niciun fișier referit care lipsește.
// Folosit de `npm run check`. Regulile sunt descrise în CONTRIBUTING.md („Versiuni și cache”).
import {readdirSync,readFileSync,statSync,existsSync} from 'node:fs'
import {join,relative,posix} from 'node:path'

// Fișiere generate sau de la terți: nu le citim conținutul, dar trebuie să fie în lista de module dacă sunt importate.
const VENDOR=/^(three\.module\.min\.js|rapier\.mjs|jolt\/core\.mjs)$/

const IMPORTS=/(?:^|[;\s])(?:import|export)\s[^'";]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|(?:^|[;\s])import\s*['"]([^'"]+)['"]/g
const DATA=/\b(?:required|optional|loadData|versioned)\(\s*['"]([^'"]+)['"]\s*[,)]/g
const MANUAL=/['"][^'"\s]+\.(?:m?js|json|bin|webp|jpg|png|wav|mp3|css)\?[^'"]*['"]/g

function scripts(dist){
  const out=[]
  ;(function walk(dir){
    for(const name of readdirSync(dir)){
      const p=join(dir,name)
      if(statSync(p).isDirectory())walk(p)
      else if(/\.(mjs|js)$/.test(name))out.push(relative(dist,p).split('\\').join('/'))
    }
  })(dist)
  return out.sort()
}

export function checkVersions(dist){
  const problems=[],html=readFileSync(join(dist,'index.html'),'utf8')
  const build=html.match(/<html[^>]*\sdata-build="([^"]+)"/)?.[1]
  if(!build)problems.push('index.html: lipsește data-build pe <html>')
  let modules=[]
  const list=html.match(/const modules=(\[[^\]]*\])/)?.[1]
  if(!list)problems.push('index.html: lipsește lista `const modules=[...]`')
  else try{modules=JSON.parse(list)}catch{problems.push('index.html: lista de module nu este JSON valid')}
  const listed=new Set(modules)
  for(const m of modules)if(!existsSync(join(dist,m)))problems.push(`index.html: modulul ${m} din listă nu există`)
  if(!listed.has('game.js'))problems.push('index.html: game.js lipsește din lista de module')
  if(/<script[^>]*type=["']?module["']?[^>]*\ssrc=/.test(html))problems.push('index.html: un <script type=module src=…> ocolește versiunea; folosește import în scriptul inline')
  for(const [,href] of html.matchAll(/<link[^>]*rel=["']?stylesheet["']?[^>]*\shref=["']([^"']+)["']/g))
    if(!/^https?:/.test(href))problems.push(`index.html: stilul ${href} folosește href; folosește data-href ca să primească versiunea`)
  for(const [,href] of html.matchAll(/\sdata-href=["']([^"']+)["']/g))
    if(!existsSync(join(dist,href)))problems.push(`index.html: stilul ${href} nu există`)

  for(const file of scripts(dist)){
    if(VENDOR.test(file))continue
    const code=readFileSync(join(dist,file),'utf8'),where=file
    for(const m of code.matchAll(IMPORTS)){
      const spec=m[1]||m[2]||m[3]
      if(!spec.startsWith('.'))continue
      if(spec.includes('?')){problems.push(`${where}: importul ${spec} are versiune scrisă de mână`);continue}
      const target=posix.normalize(posix.join(posix.dirname(file),spec))
      if(!existsSync(join(dist,target)))problems.push(`${where}: importul ${spec} nu există`)
      else if(!listed.has(target))problems.push(`${where}: ${target} lipsește din lista de module din index.html`)
    }
    for(const [,url] of code.matchAll(DATA)){
      if(url.includes('?')){problems.push(`${where}: ${url} are versiune scrisă de mână`);continue}
      if(!existsSync(join(dist,url)))problems.push(`${where}: fișierul ${url} nu există`)
    }
    for(const [text] of code.matchAll(MANUAL))
      if(!problems.some(p=>p.startsWith(where+':')&&p.includes(text.slice(1,-1))))problems.push(`${where}: ${text} are parametri scriși de mână`)
    if(file!=='loader.mjs'&&/\bfetch\s*\(/.test(code))problems.push(`${where}: folosește fetch direct; treci prin loader.mjs`)
  }
  return {build,modules,problems}
}
