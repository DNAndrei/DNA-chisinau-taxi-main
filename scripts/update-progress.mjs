// Actualizează lista de probleme-copil din issue-urile părinte (de ex. #58) după starea reală din GitHub.
// Rulează în CI (.github/workflows/progress.yml) sau local: node scripts/update-progress.mjs [--dry-run] [număr...]
// Cere GitHub CLI (`gh`) autentificat. Nu modifică nimic în afara corpului issue-ului părinte.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'

export const START='<!-- progress:start -->',END='<!-- progress:end -->'
export const STAGES=['Planificat','În lucru','Blocat','În testare','Finalizat']

// "Refactorizare R0 · Titlu" -> {code:'R0',title:'Titlu'}
export function parseTitle(title,number){
  const m=/^\S+\s+(\S+)\s+·\s+(.+)$/.exec(title)
  return m?{code:m[1],title:m[2]}:{code:'#'+number,title}
}

// Numără pașii bifați din secțiunea „Pași de verificat”.
export function countSteps(body=''){
  const section=/##\s+Pași de verificat\s*\n([\s\S]*?)(?=\n##\s|$)/.exec(body)?.[1]??''
  let done=0,total=0
  for(const line of section.split('\n')){
    const m=/^\s*[-*]\s+\[([ xX])\]/.exec(line)
    if(m){total++;if(m[1]!==' ')done++}
  }
  return {done,total}
}

// PR-urile care leagă un issue prin „Refs/Closes/Fixes/Resolves #N”.
export function linkedPulls(number,pulls){
  const re=new RegExp(`\\b(?:refs|closes|fixes|resolves)\\s+#${number}(?!\\d)`,'i')
  return pulls.filter(p=>re.test(p.body||''))
}

// Regulile stadiilor din CONTRIBUTING.md, derivate din date:
// închis -> Finalizat; etichetă „blocat” -> Blocat; PR deschis -> În testare (ciornă -> În lucru);
// PR integrat și toți pașii bifați -> În testare; PR integrat dar pași rămași -> În lucru;
// responsabil -> În lucru; altfel Planificat.
export function stageOf(issue,pulls,steps){
  if(issue.state==='closed')return 'Finalizat'
  if((issue.labels||[]).some(l=>/^bloca[tc]|^blocked$/i.test(l.name||l)))return 'Blocat'
  const open=pulls.filter(p=>p.state==='open'),merged=pulls.filter(p=>p.merged_at)
  if(open.some(p=>!p.draft))return 'În testare'
  if(open.length)return 'În lucru'
  if(merged.length)return steps.total&&steps.done===steps.total?'În testare':'În lucru'
  if((issue.assignees||[]).length)return 'În lucru'
  return 'Planificat'
}

export function renderLine(issue,pulls){
  const {code,title}=parseTitle(issue.title,issue.number)
  const steps=countSteps(issue.body)
  const stage=stageOf(issue,linkedPulls(issue.number,pulls),steps)
  const box=issue.state==='closed'?'x':' '
  const progress=steps.total?` (${steps.done}/${steps.total})`:''
  return `- [${box}] #${issue.number} — **${code} · ${stage}** — ${title}${progress}`
}
export function renderList(children,pulls){
  return children.slice().sort((a,b)=>a.number-b.number).map(c=>renderLine(c,pulls)).join('\n')
}

export function replaceBetween(body,text){
  const a=body.indexOf(START),b=body.indexOf(END)
  if(a<0||b<a)throw new Error(`Lipsesc marcajele ${START} și ${END} în corpul issue-ului`)
  return body.slice(0,a+START.length)+'\n'+text+'\n'+body.slice(b)
}

// ---- Acces la GitHub prin `gh` ----
const repo=process.env.GITHUB_REPOSITORY||'lu4sh1i/chisinau-taxi'
function gh(args,input){
  return JSON.parse(execFileSync('gh',['api',...args],{encoding:'utf8',input,maxBuffer:64*1024*1024})||'null')
}
function pages(path){
  const all=[]
  for(let page=1;page<50;page++){
    const rows=gh(['-X','GET',path,'-f','per_page=100','-f','page='+page])
    all.push(...rows)
    if(rows.length<100)break
  }
  return all
}
export function update(parent,{dryRun=false}={}){
  const issue=gh([`repos/${repo}/issues/${parent}`])
  const children=pages(`repos/${repo}/issues/${parent}/sub_issues`)
  const pulls=pages(`repos/${repo}/pulls?state=all`)
  const next=replaceBetween(issue.body,renderList(children,pulls))
  if(next===issue.body){console.log(`#${parent}: fără modificări`);return false}
  console.log(`#${parent}: lista se actualizează`)
  if(dryRun){console.log(renderList(children,pulls));return true}
  gh(['-X','PATCH',`repos/${repo}/issues/${parent}`,'--input','-'],JSON.stringify({body:next}))
  return true
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2),dryRun=args.includes('--dry-run')
  let parents=args.filter(a=>/^\d+$/.test(a)).map(Number)
  if(!parents.length)parents=JSON.parse(readFileSync(fileURLToPath(new URL('./progress-parents.json',import.meta.url)),'utf8')).parents
  let failed=0
  for(const p of parents){try{update(p,{dryRun})}catch(e){failed++;console.error(`#${p}: ${e.message}`)}}
  process.exit(failed?1:0)
}
