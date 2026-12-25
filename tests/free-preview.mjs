import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
registerHooks({resolve(s,c,n){return s==='cloudflare:workers'?{url:'data:text/javascript,export class DurableObject {}',shortCircuit:true}:n(s,c)}})
const {commerce}=await import('../commerce.mjs')
import {DatabaseSync} from 'node:sqlite'
const db=new DatabaseSync(':memory:')
db.exec('CREATE TABLE mail_limits(email TEXT PRIMARY KEY,expires INTEGER)')
const e={SITE:'https://colorelves.com',MEDIA_URL:'https://colorelves-forest.onrender.com',MEDIA_TOKEN:'mock',MEDIA:{},LIMIT:{limit:async()=>({success:true})},DB:{prepare:q=>({bind:(...args)=>({first:()=>db.prepare(q).get(...args),run:()=>db.prepare(q).run(...args)})})}}
let calls=0,busy=true
const jpeg=new Uint8Array(2000)
jpeg.set([255,216])
global.fetch=async(url,opts)=>{
 calls++
 assert.equal(url,e.MEDIA_URL+'/preview')
 assert.equal(opts.headers['Content-Type'],'image/jpeg')
 return new Response(jpeg,{status:busy?429:200,headers:{'content-type':'image/jpeg'}})
}
const send=(ip,origin=e.SITE)=>commerce(new Request(e.SITE+'/api/free-preview',{method:'POST',body:jpeg,headers:{origin,'CF-Connecting-IP':ip,'Content-Length':String(jpeg.length),'Content-Type':'image/jpeg'}}),e,{})
assert.equal((await send('a','https://invalid.example')).status,403)
assert.equal((await send('a')).status,429)
busy=false
const requests=await Promise.all([send('a'),send('a')])
assert.deepEqual(requests.map(r=>r.status).sort(),[200,409])
for(let n=1;n<100;n++)assert.equal((await send(String(n))).status,200)
assert.equal((await send('extra')).status,409)
assert.equal(calls,101)
console.log('Preview quota and isolation passed')
