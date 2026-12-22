import test from 'node:test'
import assert from 'node:assert/strict'
import {loadData,required,optional,reportText,DataError} from './dist/loader.mjs'

const reply=(body,{status=200,type='application/json'}={})=>async()=>({
  ok:status>=200&&status<300,status,
  headers:{get:k=>k==='content-type'?type:null},
  text:async()=>body,
  arrayBuffer:async()=>new TextEncoder().encode(body).buffer})

test('JSON valid se încarcă',async()=>{
  assert.deepEqual(await loadData('a.json',{fetcher:reply('{"x":1}')}),{x:1})
})

test('404 numește fișierul fără parametrii de versiune',async()=>{
  await assert.rejects(loadData('bridges.json?v=28',{fetcher:reply('nu',{status:404,type:'text/plain'})}),
    e=>e instanceof DataError&&e.file==='bridges.json'&&e.status===404&&/404/.test(e.reason))
})

test('JSON corupt dă un motiv clar',async()=>{
  await assert.rejects(loadData('rules.json',{fetcher:reply('{"x":')}),e=>e.file==='rules.json'&&/corupt/.test(e.reason))
})

test('pagina HTML în locul datelor este respinsă',async()=>{
  await assert.rejects(loadData('city.json',{fetcher:reply('<!doctype html>',{type:'text/html; charset=utf-8'})}),e=>/HTML/.test(e.reason))
})

test('rețea căzută',async()=>{
  await assert.rejects(loadData('city.json',{fetcher:async()=>{throw new TypeError('Failed to fetch')}}),e=>e.file==='city.json'&&/rețeaua/.test(e.reason))
})

test('fișier binar gol este respins, cel plin trece',async()=>{
  await assert.rejects(loadData('relief.bin',{kind:'binary',fetcher:reply('',{type:'application/octet-stream'})}),e=>/gol/.test(e.reason))
  const data=await loadData('relief.bin',{kind:'binary',fetcher:reply('ab',{type:'application/octet-stream'})})
  assert.equal(data.byteLength,2)
})

test('obligatoriu: la eroare anunță o dată și nu mai continuă',async()=>{
  const seen=[]
  const pending=required('city.json',{fetcher:reply('',{status:500}),onError:e=>seen.push(e.file)})
  const result=await Promise.race([pending.then(()=>'rezolvat'),new Promise(r=>setTimeout(()=>r('în așteptare'),50))])
  assert.equal(result,'în așteptare')
  assert.deepEqual(seen,['city.json'])
})

test('opțional: întoarce valoarea de rezervă și avertizează',async()=>{
  const seen=[],warn=console.warn
  console.warn=()=>{}
  try{
    assert.deepEqual(await optional('dispatch.json',{},{fetcher:reply('',{status:404}),onWarning:e=>seen.push(e.file)}),{})
    assert.equal(await optional('transit.json',()=>null,{fetcher:reply('{')}),null)
  }finally{console.warn=warn}
  assert.deepEqual(seen,['dispatch.json'])
})

test('textul pentru raport conține fișierul și motivul',()=>{
  const text=reportText(new DataError('rules.json','serverul a răspuns 404',404),{href:'https://x/',agent:'Test',time:'T'})
  assert.match(text,/Fișier: rules\.json/)
  assert.match(text,/Motiv: serverul a răspuns 404/)
  assert.match(text,/Browser: Test/)
})

test('versiunea se adaugă o singură dată',async()=>{
  const {versioned}=await import('./dist/loader.mjs')
  assert.equal(versioned('city.json','68'),'city.json?v=68')
  assert.equal(versioned('a.json?x=1','68'),'a.json?x=1&v=68')
  assert.equal(versioned('a.json?v=3','68'),'a.json?v=3')
  assert.equal(versioned('city.json',''),'city.json')
})

test('fără document (în teste), loadData cere adresa neschimbată',async()=>{
  const seen=[]
  await loadData('city.json',{fetcher:async url=>{seen.push(url);return reply('{}')()}})
  assert.deepEqual(seen,['city.json'])
})
