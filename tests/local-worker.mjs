import {reminders} from '../commerce.mjs'
// Local-only provider fixtures. Never deploy this entry point.
import worker from '../worker.mjs'
export {Inbox} from '../worker.mjs'
const send=globalThis.fetch
let sent=[], failFirst=true, busyFirst=true
const pausedPages=new Set()
globalThis.fetch=async(input,init)=>{
 const req=new Request(input,init),url=new URL(req.url)
 if(url.hostname==='api.stripe.com'){
  const p=new URLSearchParams(await req.text()),id=p.get('client_reference_id')
  if(p.has('shipping_address_collection[allowed_countries][0]')!==(p.get('phone_number_collection[enabled]')==='true'))throw Error('Incorrect delivery phone settings')
  if(p.get('line_items[0][price_data][unit_amount]')!==(p.has('shipping_options[0][shipping_rate_data][fixed_amount][amount]')?'2599':'999'))throw Error('Incorrect Stripe price')
  if(p.get('allow_promotion_codes')!=='true')throw Error('Missing promotion code field')
  return Response.json({id:'cs_'+id,url:'http://localhost:8791/?paid='+id})
 }
 if(url.hostname==='api.resend.com'){sent.push(await req.json());return Response.json({id:'test'})}
 if(url.hostname==='api.lulu.com')return Response.json([{carrier_service_name:'Standard',cost_excl_tax:'5.50',currency:'USD',min_delivery_date:'2026-12-22',max_delivery_date:'2026-12-25'}])
 if(url.hostname==='mock.invalid'){
  if(url.pathname==='/page'&&busyFirst){busyFirst=false;return new Response(null,{status:429})}
  if(url.pathname==='/page'&&failFirst){failFirst=false;return new Response(null,{status:502})}
  if(url.pathname==='/page'){
   const bytes=new Uint8Array(await req.arrayBuffer())
   if(bytes[2]===255&&bytes.length>1100)return new Response(bytes,{headers:{'Content-Type':'image/jpeg'}})
   if(bytes[2]===42){
    const id=bytes.join(',')
    if(!pausedPages.has(id)){pausedPages.add(id);return new Response(null,{status:422})}
   }
  }
  if(url.pathname==='/page')return new Response(new Uint8Array([255,216,...new Array(1100).fill(0)]),{headers:{'Content-Type':'image/jpeg'}})
  if(url.pathname==='/capabilities')return Response.json({illustration:true})
  const data=await req.json()
  if(url.pathname==='/voice'&&data.spoken==='JOH'&&[0,1].includes(data.tone)&&[0,1,2,3,4,5].includes(data.style))return new Response('RIFF0000WAVE'+data.style+data.tone+crypto.randomUUID(),{headers:{'Content-Type':'audio/wav'}})
  if(data.name!=='Jo'||data.face!==0||![0,1].includes(data.tone)||!atob(data.greeting).startsWith('RIFF'))return new Response(null,{status:400})
  return new Response('0000ftypisom0000',{headers:{'Content-Type':'video/mp4'}})
 }
 if(url.hostname==='www.tiktok.com')return new Response('')
 return send(req)
}
export default {
 async fetch(req,e,ctx){
  const u=new URL(req.url)
  if(!['localhost','127.0.0.1'].includes(u.hostname))return new Response(null,{status:403})
  if(u.pathname==='/test-reminder'&&req.method==='POST'){
   await e.DB.prepare('UPDATE orders SET expires=? WHERE id=?').bind(Date.now()+259200000,u.searchParams.get('order')).run()
   await reminders(e)
   return Response.json({ok:true})
  }
  if(u.pathname==='/test-outbox'&&req.method==='POST'){
   await e.BOX.getByName('outbox').enqueueLetter('test-'+crypto.randomUUID(),JSON.stringify({to:['outbox@example.invalid'],subject:'fixture'}),Date.now()+60000,false)
   return Response.json({ok:true})
  }
  if(u.pathname==='/test-mail')return Response.json(sent)
  return worker.fetch(req,e,ctx)
 }
}
