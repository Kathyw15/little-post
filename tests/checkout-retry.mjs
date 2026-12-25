import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
registerHooks({resolve(s,c,n){return s==='cloudflare:workers'?{url:'data:text/javascript,export class DurableObject {}',shortCircuit:true}:n(s,c)}})
const {commerce}=await import('../commerce.mjs')
for(const name of ['','Test'])for(const committed of [false,true]){
 let calls=0,writes=0,oid
 globalThis.fetch=async()=>{calls++;return Response.json({id:'cs_test',url:'https://checkout.stripe.com/example'})}
 const DB={
  prepare:()=>({bind:(...args)=>({args,first:async()=>committed?{oid}:null})}),
  batch:async statements=>{
   assert.equal(statements.length,3)
   assert.equal(JSON.parse(statements[2].args[3]).name,name)
   oid=statements[0].args[1]
   if(++writes===1)throw Error('interrupted')
  }
 }
 const SITE='https://example.invalid'
 const e={DB,SITE,MEDIA:{},LIMIT:{limit:async()=>({success:true})},STRIPE_SECRET:'sk_test_example',WEBHOOK_SECRET:'example',RESEND_KEY:'example',MAIL_FROM:'example',MEDIA_URL:SITE,MEDIA_TOKEN:'example'}
 const draft={name,theme:0,award:0,face:0,pronounce:'',custom:'',portrait:'',photos:[]}
 const r=await commerce(new Request(SITE+'/api/checkout',{method:'POST',headers:{Origin:SITE},body:JSON.stringify({draft,qty:1,mode:'print'})}),e,{})
 assert.equal(r.status,200)
 assert.equal(calls,1)
 assert.equal(writes,committed?1:2)
}
