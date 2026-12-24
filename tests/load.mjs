// Only use the local mock provider Worker. Never submit load to a public URL.
import assert from 'node:assert/strict'
import Stripe from 'stripe'
const stripe=new Stripe('sk_test_local'),base='http://localhost:8791'
const draft={name:'Jo',pronounce:'',custom:'',portrait:'',face:0,award:0,theme:0,photos:[]}
const run=crypto.randomUUID(),ids=new Set(),errors={},times={}
const inbox=async()=>{const r=await fetch(base+'/test-mail');assert.ok(r.ok);return r.json()}
assert.ok(Array.isArray(await inbox()))
async function request(path,b,cookie='',signature=''){
 const t=performance.now()
 const r=await fetch(base+'/api/'+path,{method:b?'POST':'GET',headers:{Origin:base,Cookie:cookie,'CF-Connecting-IP':'192.0.2.'+(next%250),'Content-Type':'application/json','stripe-signature':signature},body:b&&JSON.stringify(b),signal:AbortSignal.timeout(60000)})
 if(!r.ok)throw Error(path+' '+r.status)
 const result=await r.json()
 ;(times[path]??=[]).push(performance.now()-t)
 return [result,r.headers.get('set-cookie')?.split(';')[0]]
}
async function buyer(i){
 const deliver=i%5===0,qty=i%4?1:2
 const [cs,cookie]=await request('checkout',{mode:deliver?'deliver':'print',qty,draft,shipping:{country:'US',postcode:'10001',state:'NY',service:'Standard',cost:qty===1?5.5:0}})
 const order=new URL(cs.url).searchParams.get('paid')
 assert.ok(order&&!ids.has(order));ids.add(order)
 const ev={type:'checkout.session.completed',livemode:false,data:{object:{metadata:{order},id:'cs_'+order,mode:'payment',currency:'usd',payment_status:'paid',customer_details:{email:run+'-'+i+'@example.invalid'},payment_intent:'pi_'+order,amount_total:deliver?(qty===2?5998:3549):1999*qty,collected_information:{shipping_details:{address:{country:'US',postal_code:'10001'}}}}}}
 const sig=stripe.webhooks.generateTestHeaderString({payload:JSON.stringify(ev),secret:'whsec_local'})
 await request('stripe',ev,'',sig)
 if(i%10===0)await request('stripe',ev,'',sig)
 const [{items}]=await request('orders',null,cookie)
 assert.ok(items.length===1&&items[0].id===order&&items[0].status==='paid'&&items[0].gifts.length===qty)
}
const start=performance.now()
let next=0,passed=0
await Promise.all(Array.from({length:40},async()=>{
 while(next<1000){
  try{await buyer(next++);passed++}catch(e){errors[e.message]=(errors[e.message]||0)+1}
 }
}))
const sent=(await inbox()).filter(m=>m.to[0].startsWith(run))
console.log({passed,seconds:(performance.now()-start)/1000,orders:ids.size,emails:sent.length,recipients:new Set(sent.map(m=>m.to[0])).size,errors})
for(const [name,values] of Object.entries(times)){
 values.sort((a,b)=>a-b)
 console.log(name,values.length,'p95 ms',Math.round(values[Math.floor(values.length*.95)]))
}
assert.equal(passed,1000);assert.equal(sent.length,1000);assert.equal(new Set(sent.map(m=>m.to[0])).size,1000)
