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
const ev={type:'checkout.session.completed',livemode:false,data:{object:{metadata:{order},id:'cs_'+order,mode:'payment',currency:'usd',payment_status:'paid',customer_details:{email},payment_intent:'pi_'+order,amount_total:1998}}}
await api('stripe',ev,400)
const pay=async (status=200)=>api('stripe',ev,status,{'stripe-signature':stripe.webhooks.generateTestHeaderString({payload:JSON.stringify(ev),secret:'whsec_local'})})
ev.data.object.amount_total=0;await pay(400)
ev.data.object.amount_total=998
ev.data.object.total_details={amount_discount:999};await pay(400)
ev.data.object.total_details.amount_discount=1000;await pay();await pay()
delete ev.data.object.total_details
const {items}=await api('orders')
assert.equal(items[0].amount,998)
assert.equal(items[0].gifts[0].draft.name,draft.name)
assert.equal(items.length,1)
assert.equal(items[0].gifts.length,2)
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
const delivery=await api('checkout',{mode:'deliver',qty:2,draft,shipping:{country:'US',postcode:'10001',state:'NY',service:'Standard',cost:0}})
const did=new URL(delivery.url).searchParams.get('paid')
const original=ev.data.object
ev.data.object={...original,metadata:{order:did},id:'cs_'+did,amount_total:5198,payment_intent:'pi_'+did,customer_details:{phone:'+12125550123',email:did+'@example.invalid'},collected_information:{shipping_details:{name:'Test Recipient',address:{line1:'1 Test St',line2:'Unit 2',city:'New York',state:'NY',country:'US',postal_code:'10001'}}}}
await pay()
const missing=await api('checkout',{mode:'deliver',qty:2,draft,shipping:{country:'US',postcode:'10001',state:'NY',service:'Standard',cost:0}})
const mid=new URL(missing.url).searchParams.get('paid')
ev.data.object={...ev.data.object,id:'cs_'+mid,metadata:{order:mid},customer_details:{email:mid+'@example.invalid'}}
await pay()
const staffHeaders={Authorization:'Bearer local-only'}
assert.ok((await api('orders?mode=deliver&queue=address',null,200,staffHeaders)).items.some(o=>o.id===mid))
await api('address?order='+mid,{},409,staffHeaders)
await api('address?order='+mid,{phone:'+12125550124'},200,staffHeaders)
ev.data.object=original
const queue=await api('orders?mode=deliver',null,200,{Authorization:'Bearer local-only'})
assert.ok(queue.items.some(o=>o.id===did&&o.gifts.length===2))
assert.ok(queue.items.every(o=>o.mode==='deliver'))
const savedDelivery=queue.items.find(o=>o.id===did)
assert.equal(savedDelivery.status,'paid')
assert.equal(savedDelivery.address.phone,'+12125550123')
assert.equal(savedDelivery.address.name,'Test Recipient')
assert.equal(savedDelivery.address.address.line2,'Unit 2')
assert.equal(queue.items.find(o=>o.id===mid).address.phone,'+12125550124')
assert.ok(queue.counts.total>0)
assert.ok(!(await api("orders?mode=deliver&queue=ready",null,200,{Authorization:"Bearer local-only"})).items.some(o=>o.id===did))
await api("quote?order="+did,{},409,{Authorization:"Bearer local-only"})
await api('save'+q,{draft,version:1},403)
console.log('Guest checkout, totals, signature, replay, draft isolation, shipping and magic links passed')
// Exercise an approved identical duplicate and keep a later remake private.
await api('checkout',{mode:'print',qty:1,draft}).then(async result=>{
 const oid=new URL(result.url).searchParams.get('paid')
 const orderEvent=ev.data.object
 orderEvent.id='cs_'+oid
 orderEvent.metadata.order=oid
 orderEvent.amount_total=999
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
const ready={...draft,selectedVoice:true,pronounce:"JOH",photos:Array.from({length:3},()=>({id:photo,text:'A little adventure'}))}
ready.photos[1].id=await upload('image/jpeg',new Uint8Array([255,216,42,...crypto.getRandomValues(new Uint8Array(8)),255,217]))
const saved=await api('save'+q,{version:1,draft:ready})
await api('greeting'+q,{version:0},409)
const listen=async(voice=0)=>await (await fetch(base+'/api/greeting'+q,{method:'POST',headers:{Origin:base,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify({version:saved.version,voice})})).text()
const heard=await listen()
assert.match(heard,/^RIFF/)
assert.match(await listen(2),/^RIFF0000WAVE10/)
assert.match(await listen(3),/^RIFF0000WAVE11/)
assert.equal(await listen(),heard)
const pdf=await upload('application/pdf','%PDF-test')
const files={stories:ready.photos.map(p=>p.id),cover:photo,award:pdf,version:saved.version}
await api('submit'+q,files)
const waiting=(await api('orders')).items.find(x=>x.id===order).gifts[0]
assert.equal(waiting.state,'processing')
assert.equal(waiting.files,null)
assert.equal(waiting.canResume,false)
await api("resume"+q,{version:waiting.version},409)
async function waitForGift(state){
 for(let n=0;n<450;n++){
  const gift=(await api('orders')).items.find(x=>x.id===order).gifts[0]
  if(gift.state===state)return gift
  await new Promise(r=>setTimeout(r,200))
 }
 assert.fail('Timeout waiting for '+state)
}
const paused=await waitForGift('delayed')
assert.equal(paused.completed,1)
assert.equal(paused.canResume,true)
await api('resume'+q,{version:paused.version})
await waitForGift('proof')
console.log('Page 2 rejection, saved first page and resume passed')
await api('save'+q,{version:saved.version+1,draft},409)
const target=items[0].gifts[1].id
const signed={version:paused.version+2}
const proof=(await api("orders")).items.find(x=>x.id===order).gifts[0]
assert.equal(proof.files.spreads.length,3)
assert.equal(new Set(proof.files.spreads.map(pair=>pair[1])).size,2)
const clip=await fetch(base+"/api/file?order="+order+"&id="+proof.files.movie,{headers:{Cookie:cookie,Range:"bytes=0-1"}})
assert.equal(clip.status,206)
assert.equal((await clip.arrayBuffer()).byteLength,2)
await api('file?order='+order+'&id='+pdf,null,403)
await api('confirm'+q,{version:0},409)
await api('share'+q,{key:'book'},403)
await api('confirm'+q,signed)
await api('confirm'+q,signed,409)
assert.equal((await fetch(base+'/api/file?order='+order+'&id='+pdf,{headers:{Cookie:cookie}})).status,200)
await api('share'+q,{key:'cover'},403)
const shared=await api('share'+q,{key:'award'})
assert.equal(await (await fetch(shared.url)).text(),'%PDF-test')
assert.equal((await fetch(shared.url+'bad')).status,404)
const videoLink=await api('share'+q,{key:'movie'})
assert.equal((await fetch(videoLink.url,{headers:{Range:'bytes=0-1'}})).status,206)
await api('redeem',{token:new URL(shared.url).searchParams.get('token')},401)
const copy={version:0,source:gift,sourceVersion:signed.version+1}
await api('duplicate?order='+order+'&gift='+target,copy)
await api('change'+q,{note:'Change the name'})
await api('manage'+q,{action:'remake'},409)
await api('manage'+q,{action:'remake'},200,{Authorization:'Bearer local-only'})
const pair=(await api('orders')).items.find(x=>x.id===order)
assert.equal((await fetch(shared.url)).status,404)
assert.equal(pair.gifts[0].state,'remaking')
assert.equal(pair.gifts[1].state,'approved')
assert.deepEqual(pair.gifts[1].files,pair.gifts[0].files)
console.log('Single delivery scope, email lookup, exact copy, post-approval lock and staff handoff passed')
for(let n=0;n<2;n++)assert.ok((await fetch(base+'/test-reminder?order='+order,{method:'POST'})).ok)
const inbox=(await (await fetch(base+'/test-mail')).json()).filter(m=>m.to[0]===email)
for(const subject of ['We have something special to show you','A little piece of this holiday to keep','Have you saved your little keepsakes?']){
 const matching=inbox.filter(m=>m.subject===subject)
 assert.equal(matching.length,1,subject)
 assert.match(matching[0].html,/mail\/elf.png/)
}
assert.ok(inbox.some(m=>m.text.includes('?status='+gift+'#access=')))
console.log('Review, approval and deduplicated reminder passed')
const countMail=async()=> (await (await fetch(base+'/test-mail')).json()).filter(m=>m.subject==='fixture').length
const before=await countMail()
await fetch(base+'/test-outbox',{method:'POST'})
for(let n=0;n<20&&await countMail()===before;n++)await new Promise(r=>setTimeout(r,200))
assert.equal(await countMail(),before+1)
console.log('Durable email delivery passed')
const freeOrder=new URL((await api('checkout',{mode:'print',qty:1,draft})).url).searchParams.get('paid')
ev.data.object={...original,id:'cs_'+freeOrder,metadata:{order:freeOrder},status:'complete',payment_status:'no_payment_required',payment_intent:null,amount_total:0,total_details:{amount_discount:999}}
await pay();await pay()
assert.ok((await api('orders')).items.some(o=>o.id===freeOrder&&o.amount===0))
console.log('Full promotion passed')
