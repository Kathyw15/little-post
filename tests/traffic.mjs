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
