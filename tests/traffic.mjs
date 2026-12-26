import assert from 'node:assert/strict'
import {traffic,track,visit} from '../traffic.mjs'
const e={SITE:'https://colorelves.com',POSTHOG_TOKEN:'phc_testfixture123',POSTHOG_REGION:'US'}
const calls=[],tasks=[],ctx={waitUntil:p=>tasks.push(p)}
global.fetch=async(url,opts)=>{calls.push([url,JSON.parse(opts.body)]);return Response.json({})}
const data={id:crypto.randomUUID(),event:'$pageview',device:'mobile',source:'tiktok',name:'private',url:'private'}
async function post(b,headers={},env=e){
 const body=JSON.stringify(b)
 const result=await traffic(new Request(e.SITE+'/api/traffic',{method:'POST',headers:{Origin:e.SITE,'Content-Length':String(body.length),...headers},body}),env,ctx)
 await Promise.all(tasks)
 return result.status
}
await post(data,{DNT:'1'})
await post(data,{'Sec-GPC':'1'})
await post(data,{Origin:'https://other.example'})
assert.equal(await post(data,{}, {...e,POSTHOG_TOKEN:''}),204)
await post({...data,event:'payment_completed'})
assert.equal(calls.length,0)
assert.equal(await post(data),202)
assert.equal(calls[0][1].properties.source,'tiktok')
assert.equal(calls[0][1].distinct_id,data.id)
await track({...e,POSTHOG_REGION:'EU'},visit({...data,source:'private'}),'payment_completed','deliver')
assert.equal(calls[1][0],'https://eu.i.posthog.com/i/v0/e/')
assert.equal(calls[1][1].properties.product,'hardcopy')
assert.ok(!JSON.stringify(calls).includes('private'))
console.log('Traffic filtering passed')

global.fetch=async()=>new Response(null,{status:401})
assert.equal(await post(data),502)
import vm from 'node:vm'
import fs from 'node:fs'
const client=fs.readFileSync('public/traffic.js','utf8')
const sent=[]
function load(path,opts={}){
 const context={URL,crypto,location:{href:e.SITE+path},navigator:opts,document:{referrer:'',querySelectorAll:()=>[]},matchMedia:()=>({matches:true}),window:{},fetch:async(_,o)=>sent.push(JSON.parse(o.body))}
 vm.runInNewContext(client,context)
}
load('/?admin')
load('/?orders')
load('/#access=private')
load('/',{globalPrivacyControl:true})
assert.equal(sent.length,0)
load('/?utm_source=instagram&private=secret')
assert.equal(sent.length,1)
assert.equal(sent[0].id[14],'7')
global.fetch=async(_,o)=>{const event=JSON.parse(o.body);calls.push(event);return Response.json({})}
assert.equal(await post(sent[0]),202)
assert.equal(calls.at(-1).properties.$session_id,sent[0].id)
assert.equal(calls.at(-1).properties.utm_source,'instagram')
assert.ok(!JSON.stringify(calls.at(-1)).includes('secret'))
const panel={}
vm.runInNewContext(client,{URL,crypto:{getRandomValues:a=>crypto.getRandomValues(a)},location:{href:e.SITE+'/?check=traffic'},navigator:{},document:{getElementById:()=>panel,referrer:'invalid',querySelectorAll:()=>[]},matchMedia:()=>({matches:true}),window:{},fetch:async(_,o)=>{
 const b=JSON.parse(o.body)
 assert.ok(visit(b))
 assert.equal(b.event,'analytics_check');assert.ok(!o.body.includes('?check'))
 return new Response(null,{status:202,headers:{'X-Analytics-Status':'200'}})
}})
await new Promise(resolve=>setImmediate(resolve))
assert.match(panel.textContent,/已接收 200/)
for(const event of ['preview_ready','prices_seen','quote_empty','checkout_clicked','checkout_missing_name','checkout_failed','faq_award']){
 assert.equal(await post({...data,event,mode:'deliver',postcode:'private',photo:'private'}),202)
 assert.equal(calls.at(-1).event,event)
 assert.equal(calls.at(-1).properties.product,'hardcopy')
 assert.ok(!JSON.stringify(calls.at(-1)).includes('private'))
}
for(const event of ['checkout_started','free_checkout_completed','payment_completed','faq_private']){
 assert.equal(await post({...data,event}),204)
}
const storage=new Map()
function visitPage(path,userAgent='',referrer=''){
 const list=[]
 const sessionStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}
 vm.runInNewContext(client,{URL,crypto,location:{href:e.SITE+path},navigator:{userAgent},sessionStorage,document:{referrer,querySelectorAll:()=>[]},matchMedia:()=>({matches:true}),window:{},fetch:async(_,o)=>list.push(JSON.parse(o.body))})
 return list
}
const first=visitPage('/','Instagram 100')[0]
assert.equal(first.source,'instagram')
assert.equal(visitPage('/')[0].id,first.id)
const next=visitPage('/?utm_source=tt','Instagram','https://instagram.com/')[0]
assert.notEqual(first.id,next.id)
assert.equal(next.source,'tiktok')
storage.set('ceStripe',JSON.stringify({id:next.id,mode:'print'}))
assert.equal(visitPage('/?checkout=cancel#shipping','','https://checkout.stripe.com/')[1].event,'checkout_returned')
storage.clear()
assert.equal(visitPage('/','musical_ly_39')[0].source,'tiktok')
for(const event of ['photo_selected','preview_submitted','preview_received','trial_limit','trial_exit','video_played','checkout_returned']){
 assert.equal(await post({...data,event,via:'private'}),202)
 assert.equal(calls.at(-1).properties.source_method,'unknown')
}
console.log('Attribution, privacy, refresh and return passed')
for(const [path,source] of [['/tt','tiktok'],['/ig','instagram']]){
 const [bio]=visitPage(path+'?utm_source=google','', 'https://facebook.com/')
 assert.equal(bio.source,source)
 assert.equal(visit(bio).via,'bio')
 assert.equal(visitPage('/')[0].source,source)
}
assert.deepEqual(visitPage('/?internal=1'),[])
assert.deepEqual(visitPage('/'),[])
assert.equal(visitPage('/?internal=0')[0].event,'$pageview')
const stamp=Date.now()-800
await post({...data,event:'checkout_cta_seen',at:stamp,paidCents:100})
assert.equal(calls.at(-1).timestamp,new Date(stamp).toISOString())
assert.equal(calls.at(-1).properties.paid_cents,undefined)
await track(e,visit(data),'payment_completed','print',undefined,999)
assert.equal(calls.at(-1).properties.paid_cents,999)
for(const f of ['try','traffic','account','builder','gift-checkout']){
 const src=fs.readFileSync('public/'+f+'.js','utf8')
 for(const [,event] of src.matchAll(/(?:ceEvent\?\.|metric|send)\('([a-z_0-9]+)'/g))
  if(event!=='faq_')assert.equal(await post({...data,event}),202,event)
}
