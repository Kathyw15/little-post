import assert from 'node:assert/strict'
import Stripe from 'stripe'
const stripe=new Stripe('sk_test_local')
const base='http://localhost:8791'
let cookie=''
async function api(path,body,expected=200,headers={}){
 const r=await fetch(base+'/api/'+path,{method:body?'POST':'GET',headers:{Origin:base,Cookie:cookie,'Content-Type':'application/json',...headers},body:body&&JSON.stringify(body)})
 const out=await r.text()
 assert.equal(r.status,expected,path+' '+out.slice(0,120))
 if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
 return JSON.parse(out)
}
const draft={name:'Jo',pronounce:'',custom:'',portrait:'',face:0,award:0,theme:0,photos:[]}
await api('order',{},401)
await api('checkout',{mode:'mixed',qty:2,draft},400)
const {url}=await api('checkout',{mode:'print',qty:2,draft})
const order=new URL(url).searchParams.get('paid')
assert.deepEqual((await api('orders')).items,[])
const email=order+'@example.invalid'
const ev={type:'checkout.session.completed',livemode:false,data:{object:{metadata:{order},id:'cs_'+order,mode:'payment',currency:'usd',payment_status:'paid',customer_details:{email},payment_intent:'pi_'+order,amount_total:3998}}}
await api('stripe',ev,400)
const pay=async (status=200)=>api('stripe',ev,status,{'stripe-signature':stripe.webhooks.generateTestHeaderString({payload:JSON.stringify(ev),secret:'whsec_local'})})
ev.data.object.amount_total=0;await pay(400)
ev.data.object.amount_total=3998;await pay();await pay()
const {items}=await api('orders')
assert.equal(items[0].gifts[0].draft.name,draft.name)
assert.equal(items.length,1);assert.equal(items[0].gifts.length,2)
const gift=items[0].gifts[0].id,q='?order='+order+'&gift='+gift
await api('save'+q,{draft,version:0})
await api('save'+q,{draft,version:0},409)
await api('save'+q,{draft:{...draft,photos:[{id:'unknown',text:''}]},version:1},400)
await api('logout',{})
await api('orders',null,401)
const messages=(await (await fetch(base+'/test-mail')).json()).filter(m=>m.to[0]===email)
assert.equal(messages.length,1)
const token=messages[0].text.match(/access=(\S+)/)[1]
await api('redeem',{token});await api('redeem',{token})
assert.equal((await api('orders')).items[0].id,order)
await api('checkout',{mode:'deliver',qty:1,draft,shipping:{country:'US',postcode:'10001',state:'NY',service:'Standard',cost:0}},409)
await api('checkout',{mode:'deliver',qty:2,draft,shipping:{country:'US',postcode:'10001',state:'NY',service:'Standard',cost:0}})
await api('save'+q,{draft,version:1},403)
console.log('Guest checkout, totals, signature, replay, draft isolation, shipping and magic links passed')
// Exercise an approved identical duplicate and keep a later remake private.
await api('checkout',{mode:'print',qty:1,draft}).then(async result=>{
 const oid=new URL(result.url).searchParams.get('paid')
 const orderEvent=ev.data.object
 orderEvent.id='cs_'+oid
 orderEvent.metadata.order=oid
 orderEvent.amount_total=1999
 orderEvent.payment_intent='pi_'+oid
 await pay()
 const owned=(await api('orders')).items
 assert.equal(owned.length,1)
 assert.equal(owned[0].gifts.length,1)
 await api('login',{email})
 await new Promise(r=>setTimeout(r,600))
 const all=(await (await fetch(base+'/test-mail')).json()).filter(m=>m.to[0]===email)
 const login=all.find(m=>m.subject.includes('sign-in'))
 const once=login.text.match(/access=(\S+)/)[1]
 await api('redeem',{token:login.text.match(/access=(\S+)/)[1]})
 await api('redeem',{token:once},401)
 assert.equal((await api('orders')).items.length,2)
})
async function upload(type,body){
 const r=await fetch(base+'/api/asset'+q,{method:'POST',headers:{Origin:base,Cookie:cookie,'Content-Type':type},body})
 assert.equal(r.status,200);return (await r.json()).id
}
const photo=await upload('image/jpeg',new Uint8Array([255,216,255,217]))
const ready={...draft,photos:Array.from({length:5},()=>({id:photo,text:'A little adventure'}))}
const saved=await api('save'+q,{version:1,draft:ready})
const pdf=await upload('application/pdf','%PDF-test')
const files={book:pdf,award:pdf,version:saved.version}
await api('submit'+q,files)
const waiting=(await api('orders')).items.find(x=>x.id===order).gifts[0]
assert.equal(waiting.state,'processing')
assert.equal(waiting.files,null)
for(let n=0;n<75;n++){if((await api('orders')).items.find(x=>x.id===order).gifts[0].state==='approved')break;await new Promise(r=>setTimeout(r,100))}
await api('save'+q,{version:saved.version+1,draft},409)
const target=items[0].gifts[1].id
const copy={version:0,source:gift,sourceVersion:saved.version+2}
await api('duplicate?order='+order+'&gift='+target,copy)
await api('change'+q,{note:'Change the name'})
await api('manage'+q,{action:'remake'},409)
await api('manage'+q,{action:'remake'},200,{Authorization:'Bearer local-only'})
const pair=(await api('orders')).items.find(x=>x.id===order)
assert.equal(pair.gifts[0].state,'remaking')
assert.equal(pair.gifts[1].state,'approved')
assert.deepEqual(pair.gifts[1].files,pair.gifts[0].files)
console.log('Single delivery scope, email lookup, exact copy, post-approval lock and staff handoff passed')
