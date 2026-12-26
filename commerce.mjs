import {enabled,visit,track} from './traffic.mjs'
import creatorHashes from './creator-hashes.mjs'
import {quoteCost} from './lulu-cost.mjs'
import {isLiveKey,validPaymentMode,liveMedia} from './payment-mode.mjs'
import {letter} from './letters.mjs'
import {interior} from './public/keepsake.mjs'
import {letterBook} from './book.mjs'
import Stripe from 'stripe'
import shipping from './api/shipping.js'
import {reply,caption} from './inbox.mjs'

function completeRecipient(ship,quote){
 const a=ship?.address
 const fields=[ship?.name,a?.line1,a?.city,a?.country,a?.postal_code]
 if(quote?.state||['US','CA','AU'].includes(a?.country))fields.push(a?.state)
 return fields.every(x=>typeof x==='string'&&x.trim())&&/^\d{7,15}$/.test((ship?.phone||'').replace(/[ ()+.\-]/g,''))
}
const day=86400000, uid=()=>crypto.randomUUID()
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),n=>n.toString(16).padStart(2,'0')).join('')
const sql=(e,q,...args)=>e.DB.prepare(q).bind(...args)
const rows=async(...args)=>(await sql(...args).all()).results
function check(ok,status=400,message='Check your details and try again.'){
 if(!ok)throw reply({error:message},status)
}
function clean(s,n){check(typeof s==='string'&&s.length<=n);return s.trim()}
function data(d){
 check(d && Array.isArray(d.photos)&&d.photos.length<=10&&[0,1,2].includes(d.theme)&&[0,1,2,3].includes(d.award)&&[0,1,2,3].includes(d.face))
 const photos=d.photos.map(p=>({id:clean(p.id,36),text:clean(p.text,140)}))
 return {selectedVoice:d.selectedVoice===true,voice:Number.isInteger(d.voice)&&d.voice>=0&&d.voice<12?d.voice:0,name:clean(d.name,22),pronounce:clean(d.pronounce,36),face:d.face,theme:d.theme,award:d.award,custom:clean(d.custom,42),portrait:clean(d.portrait,36),detail:Math.max(20,Math.min(75,Number(d.detail)||56)),photos}
}
async function json(req){
 const raw=await req.text()
 check(raw.length<16000)
 try{return JSON.parse(raw)}catch{check(false)}
}
function cookie(hash,seconds){return '__Host-ce='+hash+'; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age='+seconds}
async function session(e,oid,email,seconds=86400){
 const token=uid()+uid()
 await sql(e,"INSERT INTO access VALUES(?,'session',?,?,?)",await digest(token),oid,email,Date.now()+seconds*1000).run()
 const r=reply({ok:true});r.headers.set('Set-Cookie',cookie(token,seconds));return r
}
async function mail(e,email,oid,type,g){
 const token=uid()+uid(),hash=await digest(token)
 const expires=oid?(await sql(e,'SELECT expires FROM orders WHERE id=?',oid).first()).expires:Date.now()+900000
 await sql(e,"INSERT INTO access VALUES(?,?,?,?,?)",hash,oid?'gift':'link',oid,email,expires).run()
 const message=letter(type,{site:e.SITE,token,oid,expires,gift:g?.id,name:g&&JSON.parse(g.draft).name})
 const body=JSON.stringify({from:e.MAIL_FROM,to:[email],...message})
 if(e.SITE!=='http://localhost:8791')return e.BOX.getByName('outbox').enqueueLetter(hash,body,expires,type==='login')
 const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+e.RESEND_KEY,'Content-Type':'application/json'},body})
 check(response.ok,503,'Email delivery unavailable.')
}
function stripe(e){
 check(e.STRIPE_SECRET&&e.WEBHOOK_SECRET,503,'Checkout is not open yet.')
 return new Stripe(e.STRIPE_SECRET,{httpClient:Stripe.createFetchHttpClient(),maxNetworkRetries:1})
}
async function checkout(e,b,origin,ctx){
 check(e.RESEND_KEY&&e.MAIL_FROM&&e.SITE&&e.MEDIA_URL&&e.MEDIA_TOKEN,503,'Checkout is not open yet.')
 const api=stripe(e)
 check(origin===e.SITE&&validPaymentMode(e),503,'Checkout is unavailable. Please try again later.')
 const {mode,qty}=b
 check(['print','deliver'].includes(mode)&&[1,2].includes(qty)&&!b.items)
 const d=data(b.draft)
 check(!d.photos.length&&!d.portrait)
 const id=uid(),now=Date.now(),unit=mode==='print'?999:2599
 let address=null,cost=0
 const params={
  mode:'payment',allow_promotion_codes:true,client_reference_id:id,metadata:{order:id},
  success_url:e.SITE+'/?paid='+id,cancel_url:e.SITE+'/?checkout=cancel#shipping',
  line_items:[{quantity:qty,price_data:{currency:'usd',unit_amount:unit,product_data:{name:'ColorElves · '+(mode==='print'?'Self-print':'Hard Copy + Delivery')}}}]
 }
 if(mode==='deliver'){
  const {country,state,postcode,service}=b.shipping||{}
  check(country&&postcode&&service)
  let opts=[]
  await shipping({method:'POST',body:{country,state,postcode,quantity:qty}},{writeHead(){},end(s){opts=JSON.parse(s)}})
  const options=opts.filter(x=>x.min_delivery_date&&x.max_delivery_date).sort((a,b)=>a.cost_excl_tax-b.cost_excl_tax)
  const selected=qty===2?options[0]:options.find(x=>(x.carrier_service_name||x.level)===service)
  check(selected,409,'Refresh shipping options first.')
  cost=qty===2?0:Math.round(Number(selected.cost_excl_tax)*100)
  check(cost===Math.round(Number(b.shipping.cost)*100),409,'Shipping changed. Please refresh your quote.')
  address={country,state,postcode,level:selected.level,service:selected.carrier_service_name||selected.level,cost}
  params.phone_number_collection={enabled:true}
  params.custom_text={shipping_address:{message:"Use the recipient’s full name, delivery address including apartment or unit, and phone number for the carrier. Use your own email for order updates."}}
  params.shipping_address_collection={allowed_countries:[country]}
  params.shipping_options=[{shipping_rate_data:{type:'fixed_amount',fixed_amount:{amount:cost,currency:'usd'},display_name:qty===2?'Free standard shipping':service}}]
 }
 const v=enabled(e)&&visit(b.visit)
 if(v)params.metadata.traffic=JSON.stringify(v)
 let cs
 try{
  cs=await api.checkout.sessions.create(params,{idempotencyKey:id,maxNetworkRetries:2})
  if(!cs.url||!cs.id)throw Error('Missing checkout session')
 }catch(err){
  console.error('Checkout Stripe',err.type,err.statusCode,err.requestId)
  const ref=err.statusCode===403?'PAY-403':err.statusCode===401?'PAY-401':'PAY'
  return reply({error:'We couldn’t open Stripe. Please try again. ('+ref+')'},503)
 }
 const token=uid()+uid(),hash=await digest(token)
 const batch=()=>e.DB.batch([
  sql(e,"INSERT INTO access VALUES(?,'session',?,?,?)",hash,id,null,now+day),
  sql(e,'INSERT INTO orders(id,mode,qty,amount,created,expires,checkout,shipping) VALUES(?,?,?,?,?,?,?,?)',id,mode,qty,unit*qty+cost,now,now+2*day,cs.id,JSON.stringify(address)),
  ...Array.from({length:qty},(_,i)=>sql(e,'INSERT INTO gifts(id,oid,slot,draft) VALUES(?,?,?,?)',uid(),id,i+1,JSON.stringify(i?{...d,name:''}:d)))
 ])
 // Retry only the atomic database write, never create another Stripe session.
 for(let attempt=0;attempt<2;attempt++){
  try{
   await batch()
   break
  }catch(err){
   console.error('Checkout storage',err.name,attempt)
   // A lost acknowledgement can follow a successful commit.
   const saved=await sql(e,'SELECT oid FROM access WHERE hash=?',hash).first().catch(()=>null)
   if(saved?.oid===id)break
   if(attempt)return reply({error:'We couldn’t save your order. Please try again. (SAVE)'},503)
   await new Promise(resolve=>setTimeout(resolve,300))
  }
 }
 if(v)ctx.waitUntil(track(e,v,'checkout_started',mode))
 return Response.json({url:cs.url,orderId:id},{headers:{'Set-Cookie':cookie(token,86400),'Cache-Control':'no-store'}})
}
async function webhook(req,e,ctx){
 let event
 const api=stripe(e)
 try{
  event=await api.webhooks.constructEventAsync(await req.text(),req.headers.get('stripe-signature'),e.WEBHOOK_SECRET,300,Stripe.createSubtleCryptoProvider())
 }catch{check(false)}
 check(event.livemode===isLiveKey(e.STRIPE_SECRET))
 const s=event.data.object
 if(event.type==='charge.refunded'&&s.refunded){
  await sql(e,"UPDATE orders SET status='refunded' WHERE payment=?",s.payment_intent).run()
 }
 if(!['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(event.type))return reply({ok:true})
 const discount=s.total_details?.amount_discount??0
 const free=s.payment_status==='no_payment_required'&&s.amount_total===0&&discount>0&&s.status==='complete'
 if(s.payment_status!=='paid'&&!free)return reply({ok:true})
 const o=await sql(e,'SELECT * FROM orders WHERE checkout=? AND id=?',s.id,s.metadata.order).first()
 // Stripe signs both amounts. Pending orders include shipping and store the pre-discount total.
 check(Number.isSafeInteger(discount)&&discount>=0&&Number.isSafeInteger(s.amount_total)&&s.amount_total>=0)
 check(o&&(o.status==='pending'?s.amount_total+discount:s.amount_total)===o.amount&&s.currency==='usd'&&s.mode==='payment'&&s.customer_details.email)
 const email=s.customer_details.email.toLowerCase(),details=s.collected_information?.shipping_details||s.shipping_details
 const ship=o.mode==='deliver'?{name:details?.name,address:details?.address,phone:details?.phone||s.customer_details.phone||''}:null
 const quote=JSON.parse(o.shipping)
 const norm=z=>(z||'').replace(/[\s-]/g,'').toUpperCase()
 const mismatch=o.mode==='deliver'&&(!quote||!completeRecipient(ship,quote)||ship.address.country!==quote.country||
  norm(ship.address.postal_code)!==norm(quote.postcode)||(quote.state&&norm(ship.address.state)!==norm(quote.state)))
 const paidUpdate=await sql(e,"UPDATE orders SET status=?,email=?,payment=?,amount=?,customer=?,expires=? WHERE id=? AND status='pending'",mismatch?'address_review':'paid',email,s.payment_intent??null,s.amount_total,JSON.stringify(ship||null),Date.now()+30*day,o.id).run()
 const claim=await sql(e,"UPDATE orders SET notified=1 WHERE id=? AND notified=0 AND status IN ('paid','address_review') RETURNING id",o.id).first()
 if(paidUpdate.meta.changes&&s.metadata.traffic){
  try{ctx.waitUntil(track(e,visit(JSON.parse(s.metadata.traffic)),s.amount_total>0?'payment_completed':'free_checkout_completed',o.mode,undefined,s.amount_total))}catch{}
 }
 if(claim){
  try{await mail(e,email,o.id,'paid')}
  catch(err){await sql(e,'UPDATE orders SET notified=0 WHERE id=?',o.id).run();throw err}
 }
 return reply({ok:true})
}
const editable=(g,staff)=>g.state===(staff?'remaking':'draft')
async function store(e,oid,kind,bytes,mime){
 const id=uid()
 const inserted=await sql(e,'INSERT INTO assets SELECT ?,?,?,0 WHERE (SELECT count(*) FROM assets WHERE oid=?)<120',id,oid,kind,oid).run()
 check(inserted.meta.changes,429,'Storage limit reached. Please contact us.')
 await e.MEDIA.put(oid+'/'+id,bytes,{httpMetadata:{contentType:mime}})
 await sql(e,'UPDATE assets SET ready=1 WHERE id=?',id).run()
 return id
}
async function requireFiles(e,oid,ids,kind){
 if(!ids.length)return
 const result=await rows(e,'SELECT id FROM assets WHERE oid=? AND kind=? AND ready=1 AND id IN ('+ids.map(()=>'?').join(',')+')',oid,kind,...ids)
 check(result.length===new Set(ids).size)
}
async function schedule(e,g){
 await e.BOX.getByName('gift:'+g.id).scheduleGift(g.id,g.version)
}
// Cache only within the paid order. Negative timestamps lease in-flight renders.
async function cachedMedia(e,oid,kind,parts,preview,create){
 const id=await digest(JSON.stringify([e.VIDEO_VERSION||'forest1',oid,kind,...parts]))
 const old=await sql(e,'SELECT ready FROM assets WHERE id=?',id).first()
 if(old?.ready===1)return id
 const lease=-Date.now()
 const claim=await sql(e,`INSERT INTO assets SELECT ?,?,?,?
 WHERE (SELECT COUNT(*) FROM assets WHERE oid=? AND kind=?)<?
 ON CONFLICT(id) DO UPDATE SET ready=excluded.ready WHERE assets.ready<0 AND assets.ready>?`,
 id,oid,kind,lease,oid,kind,preview?12:60,lease+120000).run()
 check(claim.meta.changes,429,'Preview busy or limit reached. You can still submit your gift.')
 try{
  const bytes=await create()
  await e.MEDIA.put(oid+'/'+id,bytes,{httpMetadata:{contentType:kind==='drawing'?'image/jpeg':kind==='movie'?'video/mp4':'audio/wav'}})
  check((await sql(e,'UPDATE assets SET ready=1 WHERE id=? AND ready=?',id,lease).run()).meta.changes,409)
  return id
 }catch(err){
  await sql(e,'DELETE FROM assets WHERE id=? AND ready=?',id,lease).run()
  throw err
 }
}
async function renderMedia(e,path,payload,mime){
 check(new URL(e.MEDIA_URL).origin!==liveMedia||e.SITE==='https://colorelves.com',503,'Media is unavailable in this preview.')
 const photo=path==='page'||path==='preview'
 const r=await fetch(e.MEDIA_URL.replace(/\/$/,'')+'/'+path,{method:'POST',headers:{Authorization:'Bearer '+e.MEDIA_TOKEN,'Content-Type':photo?'image/jpeg':'application/json'},body:photo?payload:JSON.stringify(payload),signal:AbortSignal.timeout(95000),redirect:'manual'})
 if(r.status===429)throw reply({error:'All elves are busy. Please try again shortly.'},429)
 if(!r.ok)console.error('Media endpoint failed',path,r.status)
 if(photo&&[422,424].includes(r.status))throw new Response(null,{status:424})
 check(path!=='voice'||r.status!==422,422,'Try a shorter pronunciation for your greeting.')
 check(r.ok&&r.headers.get('content-type')?.includes(mime),503,path==='capabilities'?'The illustration service is updating. Your draft is saved. Please try again later.':'Media service unavailable. Please retry.')
 return new Uint8Array(await r.arrayBuffer())
}
async function greeting(e,oid,d,preview=false){
 const spoken=d.pronounce||d.name
 check(d.name&&spoken&&!/[\p{Cc}\p{Cf}]/u.test(spoken+d.name))
 check(e.MEDIA_URL&&e.MEDIA_TOKEN,503,'Voice preview is not connected yet.')
 const id=await cachedMedia(e,oid,'greeting',['elf2',spoken,d.voice||0],preview,async()=>{
  const bytes=await renderMedia(e,'voice',{spoken,tone:(d.voice||0)%2,style:Math.floor((d.voice||0)/2)},'audio/wav')
  check(bytes.length<=220000&&bytes.length>12&&new TextDecoder().decode(bytes.slice(0,4))==='RIFF',502)
  return bytes
 })
 const audio=await e.MEDIA.get(oid+'/'+id)
 check(audio,503)
 return audio
}
async function giftVideo(e,oid,d){
 const audio=await greeting(e,oid,d)
 return cachedMedia(e,oid,'movie',[d.face,d.name,audio.key],false,async()=>{
  const wav=new Uint8Array(await audio.arrayBuffer())
  let s=''
  for(let i=0;i<wav.length;i+=8192)s+=String.fromCharCode(...wav.subarray(i,i+8192))
  const bytes=await renderMedia(e,'movie',{name:d.name,face:d.face,tone:(d.voice||0)%2,greeting:btoa(s)},'video/mp4')
  check(bytes.length>12&&new TextDecoder().decode(bytes.slice(4,8))==='ftyp',502)
  return bytes
 })
}
function productionStatus(g){
 const f=JSON.parse(g.files)||{}
 const active=g.state==='processing'
 const stale=active&&Date.now()-(f.updated||0)>180000
 return {queued:active&&!!f.queued,completed:f.spreads?.length||0,bookReady:!!f.book,retrying:active&&!!f.retrying,
  canResume:!!f.stories&&(stale||g.state==='delayed')&&(f.printResumes||0)<4}
}
export async function produce(e,job){
 const g=await sql(e,'SELECT * FROM gifts WHERE id=?',job.id).first()
 if(!g)return
 const o=await sql(e,"SELECT * FROM orders WHERE id=? AND status IN ('paid','address_review') AND expires>?",g.oid,Date.now()).first()
 if(!o)return
 if(g.state==='processing'&&g.version===job.version){
  const sample=e.SITE==='https://feature-guest-studio-little-post.kathytw.workers.dev'&&e.STRIPE_SECRET?.startsWith('sk_test_')&&(!e.MEDIA_URL||!e.MEDIA_TOKEN)
  if(!sample&&(!e.MEDIA_URL||!e.MEDIA_TOKEN))throw new Error('Media configuration missing')
  const draft=JSON.parse(g.draft),files=JSON.parse(g.files)
  if(files.stories&&!files.book){
   const read=async id=>(await e.MEDIA.get(o.id+'/'+id)).arrayBuffer()
   const i=files.spreads.length
   if(i<draft.photos.length){
    const source=draft.photos[i].id
    const page=await cachedMedia(e,o.id,'drawing',['ink1',source],false,async()=>{
     const bytes=await renderMedia(e,'page',await read(source),'image/jpeg')
     check(bytes[0]===255&&bytes[1]===216&&bytes.length>1024,502)
     return bytes
    })
    files.spreads.push([files.stories[i],page])
   }else{
    let pdf
    if(files.ends){
     files.interior=interior(files.spreads,...files.ends)
     pdf=await letterBook(files.interior,async id=>{
      if(!id.startsWith('/activities/'))return read(id)
      const res=await e.ASSETS.fetch(new URL(id,e.SITE).href)
      check(res.ok,502)
      return res.arrayBuffer()
     },true)
    }else pdf=await letterBook([files.cover,...files.spreads.flat()],read)
    files.book=await store(e,o.id,'pdf',pdf,'application/pdf')
   }
   files.updated=Date.now();files.retrying=false;files.queued=false
   await sql(e,"UPDATE gifts SET files=? WHERE id=? AND version=? AND state='processing'",JSON.stringify(files),g.id,g.version).run()
   job.attempt=0
   return 1000
  }
  const movie=sample?null:await giftVideo(e,o.id,JSON.parse(g.draft))
  const result=await sql(e,"UPDATE gifts SET state='proof',files=?,version=version+1 WHERE id=? AND state='processing' AND version=? AND EXISTS(SELECT 1 FROM orders WHERE id=? AND status IN ('paid','address_review') AND expires>?)",
   JSON.stringify({...files,movie,sample:!!sample}),g.id,g.version,o.id,Date.now()).run()
  if(!result.meta.changes)return
 }else if(g.state!=='proof'||g.version!==job.version+1)return
 await mail(e,o.email,o.id,'proof',g)
}
async function serveAsset(req,e,oid,id,kind){
  const movie=kind==='movie'
  const obj=await e.MEDIA.get(oid+'/'+id,movie?{range:req.headers}:{})
  check(obj,404)
  const headers={}
  if(movie){
   headers['Accept-Ranges']='bytes'
   const length=obj.range?.length??obj.range?.suffix??obj.size
   headers['Content-Length']=String(length)
   if(obj.range){
    const start=obj.range.offset??obj.size-length
    headers['Content-Range']='bytes '+start+'-'+(start+length-1)+'/'+obj.size
   }
  }
  return new Response(obj.body,{status:headers['Content-Range']?206:200,headers:{...headers,'Cache-Control':'private, no-store','Content-Type':obj.httpMetadata.contentType,'X-Content-Type-Options':'nosniff'}})
}
function shareable(g,mode,key){
 if(!g||!['approved','shipped'].includes(g.state))return
 if(key!=='movie'&&!(mode==='print'&&['book','award'].includes(key)))return
 return JSON.parse(g.files||'{}')?.[key]
}
async function route(req,e,ctx){
 const url=new URL(req.url),path=url.pathname.slice(5),now=Date.now()
 check(e.DB&&e.MEDIA,503,'Order services are not configured.')
 if(path==='stripe'&&req.method==='POST'){
  check(url.origin===e.SITE,403)
  check(e.SITE==='https://colorelves.com'?isLiveKey(e.STRIPE_SECRET):e.STRIPE_SECRET?.startsWith('sk_test_'),503)
  return webhook(req,e,ctx)
 }
 check(req.method==='POST'||req.method==='GET',405)
 if(req.method==='POST')check(req.headers.get('Origin')===e.SITE,403)
 const post=req.method==='POST'
 if(post&&path==='free-preview'){
  check(e.SITE==='https://colorelves.com'&&url.origin===e.SITE&&e.MEDIA_TOKEN&&e.MEDIA_URL===liveMedia,503)
  const ip=req.headers.get('CF-Connecting-IP')
  check(ip&&e.LIMIT&&(await e.LIMIT.limit({key:'preview:'+ip})).success,429)
  const size=Number(req.headers.get('Content-Length'))
  check(req.headers.get('Content-Type')==='image/jpeg'&&size>512&&size<=1500000,413)
  const bytes=new Uint8Array(await req.arrayBuffer())
  check(bytes.length===size&&bytes[0]===255&&bytes[1]===216,400)
  // One successful preview per network per UTC day. Reserve atomically before any paid call.
  const dayKey='trial:'+Math.floor(now/86400000)+':'
  const key=dayKey+await digest(e.MEDIA_TOKEN+dayKey+ip)
  const reserved=await sql(e,`INSERT OR IGNORE INTO mail_limits(email,expires)
    SELECT ?,? WHERE (SELECT count(*) FROM mail_limits WHERE email GLOB ?)<100 RETURNING email`,
    key,now+86400000,dayKey+'*').first()
  check(reserved,409,'Daily preview limit reached.')
  try{
   const image=await renderMedia(e,'preview',bytes,'image/jpeg')
   check(image.length>1024&&image[0]===255&&image[1]===216,502)
   return new Response(image,{headers:{'Content-Type':'image/jpeg','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
  }catch(error){
   if(error instanceof Response&&error.status===429)await sql(e,'DELETE FROM mail_limits WHERE email=?',key).run()
   throw error
  }
 }
 if(!post&&path==='shared'){
  const hash=await digest(url.searchParams.get('token')||'')
  const grant=await sql(e,"SELECT kind,oid FROM access WHERE hash=? AND expires>? AND kind LIKE 'share:%'",hash,now).first()
  check(grant,404)
  const [,gift,key,id]=grant.kind.split(':')
  const g=await sql(e,"SELECT g.state,g.files,o.mode FROM gifts g JOIN orders o ON g.oid=o.id WHERE g.id=? AND o.id=? AND o.expires>? AND o.status IN ('paid','address_review')",gift,grant.oid,now).first()
  check(id&&shareable(g,g?.mode,key)===id,404)
  const response=await serveAsset(req,e,grant.oid,id,key==='movie'?'movie':'pdf')
  response.headers.set('Referrer-Policy','no-referrer')
  response.headers.set('X-Robots-Tag','noindex, nofollow')
  response.headers.set('Content-Disposition','inline; filename="'+({movie:'Elf.mp4',book:'ColorElves.pdf',award:'Award.pdf'})[key]+'"')
  return response
 }
 if(post&&path==='creator'){
  check(e.LIMIT&&(await e.LIMIT.limit({key:path+req.headers.get('CF-Connecting-IP')})).success,429)
  check(e.SITE==='https://colorelves.com'||e.SITE==='http://localhost:8791',403)
  check(e.RESEND_KEY&&e.MAIL_FROM&&e.MEDIA_TOKEN&&e.MEDIA_URL,503)
  const b=await json(req),codeHash=await digest(clean(b.code,64))
  const local=e.SITE==='http://localhost:8791'
  check(local?/^local-test-[0-9a-f-]{36}$/.test(b.code):creatorHashes.includes(codeHash)&&now<Date.parse('2027-01-22T08:00:00Z'),403,'This invitation is invalid or expired.')
  const email=clean(b.email,180).toLowerCase(),name=clean(b.kid,22)
  check(name&&/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email))
  const id=uid(),checkout='creator-'+codeHash
  const draft=data({name,pronounce:'',portrait:'',custom:'',photos:[],theme:0,award:0,face:0})
  // UNIQUE checkout reserves the invitation atomically. Orders outlive the campaign.
  try{
   await e.DB.batch([
    sql(e,"INSERT INTO orders(id,mode,qty,amount,created,expires,checkout,status,email,notified) VALUES(?,'print',1,0,?,?,?,'paid',?,1)",id,now,now+30*day,checkout,email),
    sql(e,'INSERT INTO gifts(id,oid,slot,draft) VALUES(?,?,1,?)',uid(),id,JSON.stringify(draft))
   ])
  }catch(err){
   if(await sql(e,'SELECT id FROM orders WHERE checkout=?',checkout).first())return reply({error:'Already claimed. Use Find an existing gift with your original email.'},409)
   throw err
  }
  ctx.waitUntil(mail(e,email,id,'paid').catch(()=>console.error('Creator gift email unavailable')))
  return reply({ok:true})
 }
 if(post&&['login','checkout'].includes(path)){
  check(e.LIMIT&&(await e.LIMIT.limit({key:path+req.headers.get('CF-Connecting-IP')})).success,429)
  const b=await json(req)
  if(path==='checkout')return checkout(e,b,url.origin,ctx)
  const email=clean(b.email,180).toLowerCase()
  check(/^[^\s@,;<>]+@[^\s@,;<>]+$/.test(email))
  const lock=await sql(e,'INSERT INTO mail_limits VALUES(?,?) ON CONFLICT(email) DO UPDATE SET expires=excluded.expires WHERE mail_limits.expires<? RETURNING email',email,now+60000,now).first()
  if(lock)ctx.waitUntil((async()=>{
   if(await sql(e,"SELECT id FROM orders WHERE email=? AND status IN ('paid','address_review') AND expires>?",email,now).first())await mail(e,email,null,'login')
  })().catch(()=>console.error('Login mail unavailable')))
  return reply({ok:true})
 }
 if(post&&path==='redeem'){
  const key=await digest((await json(req)).token)
  const a=await sql(e,"SELECT * FROM access WHERE kind='gift' AND hash=? AND expires>?",key,now).first() ||
   await sql(e,"DELETE FROM access WHERE kind='link' AND hash=? AND expires>? RETURNING *",key,now).first()
  check(a,401,'This link expired or was already used. Request a new one.')
  return session(e,a.oid,a.oid?null:a.email)
 }
 const hash=await digest(req.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-ce=([^;]+)/)?.[1]||'')
 if(post&&path==='logout'){
  await sql(e,'DELETE FROM access WHERE hash=?',hash).run()
  const r=reply({ok:true});r.headers.set('Set-Cookie',cookie('',0));return r
 }
 const staff=!!e.ADMIN_SECRET&&req.headers.get('Authorization')==='Bearer '+e.ADMIN_SECRET
 if(req.headers.has('Authorization')&&!staff)check(false,401,'Invalid staff key.')
 const a=staff?{}:await sql(e,"SELECT * FROM access WHERE hash=? AND expires>? AND kind='session'",hash,now).first()
 check(a,401,'Please sign in again.')
 if(path==='orders'&&!post){
 const offset=Number(url.searchParams.get('offset')||0)
 check(Number.isSafeInteger(offset)&&offset>=0&&offset<=10000000)
 const hardcopy=staff&&url.searchParams.get('mode')==='deliver'
 const issue="(status='address_review' OR coalesce(json_extract(customer,'$.phone'),'')='')"
 const ready="NOT "+issue+" AND status='paid' AND (SELECT COUNT(*) FROM gifts WHERE oid=orders.id AND state='approved')=orders.qty"
 const filter=url.searchParams.get('queue')
 const condition=filter==='ready'?ready:filter==='address'?issue:"1"
 const counts=hardcopy?await sql(e,`SELECT COUNT(*) AS total, COUNT(CASE WHEN ${ready} THEN 1 END) AS ready, COUNT(CASE WHEN ${issue} THEN 1 END) AS address FROM orders WHERE mode='deliver' AND expires>? AND status IN ('paid','address_review')`,now).first():undefined
 const scope=staff?(hardcopy?"mode='deliver' AND "+condition:"1"):a.oid?'id=?':'email=?'
 const orders=await rows(e,`SELECT * FROM orders WHERE ${scope} AND expires>? AND status IN ('paid','address_review') ORDER BY created DESC,id LIMIT 41 OFFSET ?`,...(staff?[]:[a.oid||a.email]),now,offset)
  const more=orders.length>40
  orders.splice(40)

  const items=[]
  const all=orders.length?await rows(e,'SELECT * FROM gifts WHERE oid IN ('+orders.map(()=>'?').join(',')+') ORDER BY slot',...orders.map(o=>o.id)):[]
  for(const o of orders){
   const gifts=all.filter(g=>g.oid===o.id)
   items.push({id:o.id,mode:o.mode,status:o.mode==='deliver'&&!JSON.parse(o.customer)?.phone?'address_review':o.status,expires:o.expires,amount:o.amount,
    ...(staff?{qty:o.qty,payment:o.payment,test:e.STRIPE_SECRET.startsWith('sk_test_'),email:o.email,address:JSON.parse(o.customer),shipping:JSON.parse(o.shipping)}:{}),
    gifts:gifts.map(g=>({...g,draft:JSON.parse(g.draft),...productionStatus(g),legacy:!JSON.parse(g.files)?.stories&&['processing','delayed','proof'].includes(g.state)&&!JSON.parse(g.files)?.spreads?.length,files:['processing','delayed'].includes(g.state)?null:JSON.parse(g.files)}))})
  }
  return reply({items,more,counts,voiceEnabled:!!(e.MEDIA_URL&&e.MEDIA_TOKEN)})
 }
 const o=await sql(e,"SELECT * FROM orders WHERE id=? AND expires>? AND status IN ('paid','address_review') AND (?=1 OR id=? OR email=?)",url.searchParams.get('order')||'',now,staff?1:0,a.oid||null,a.email||null).first()
 check(o,403)
 const recipient=JSON.parse(o.customer),delivery=JSON.parse(o.shipping)
 if(post&&path==='quote'){
  check(staff,403)
  check(o.mode==='deliver'&&o.status==='paid'&&completeRecipient(recipient,delivery),409)
  const approved=await sql(e,"SELECT COUNT(*) AS n FROM gifts WHERE oid=? AND state='approved'",o.id).first()
  check(approved.n===o.qty,409,'All books must be approved first.')
  try{
   const quote=await quoteCost(e,o)
   return reply(quote,quote.error?503:200)
  }catch{return reply({error:'Cost lookup unavailable. Retry later.'},503)}
 }
 if(post&&staff&&path==='address'){
  check(o.mode==='deliver'&&recipient&&(o.status==='address_review'||!recipient.phone),409)
  const {phone}=await json(req)
  if(typeof phone==='string'&&/^\+?[0-9 ()-]{7,25}$/.test(phone))recipient.phone=phone
  check(completeRecipient(recipient,delivery),409,'A complete recipient name, address and valid phone are required.')
  const result=await sql(e,"UPDATE orders SET status='paid',customer=? WHERE id=? AND status=? AND customer=?",JSON.stringify(recipient),o.id,o.status,o.customer).run()
  check(result.meta.changes,409)
  return reply({ok:true})
 }
 if(!post&&path==='file'){
  const id=url.searchParams.get('id')
  const asset=await sql(e,'SELECT kind FROM assets WHERE oid=? AND id=? AND ready=1',o.id,id).first()
  check(asset,404)
  if(asset.kind!=='photo'){
   const related=await rows(e,"SELECT state,files FROM gifts WHERE oid=? AND files IS NOT NULL",o.id)
   check(related.some(g=>{
    const f=JSON.parse(g.files)
    if(['proof','approved','shipped'].includes(g.state)&&asset.kind==='drawing')return f.spreads?.flat().includes(id)
    if(g.state==='proof')return asset.kind==='movie'&&f.movie===id
    if(!['approved','shipped'].includes(g.state))return false
    return f.movie===id||((staff||o.mode==='print')&&[f.book,f.award].includes(id))
   }),403)
  }
  return serveAsset(req,e,o.id,id,asset.kind)
 }
 check(post,405)
 const g=await sql(e,'SELECT * FROM gifts WHERE oid=? AND id=?',o.id,url.searchParams.get('gift')).first()
 check(g,404)
 if(!staff&&path==='share'){
  const key=(await json(req)).key
  const id=shareable(g,o.mode,key)
  check(id,403)
  check((await e.LIMIT.limit({key:'share:'+g.id})).success,429)
  const token=uid()+uid(),expires=Math.min(o.expires,now+day)
  await sql(e,'INSERT INTO access VALUES(?,?,?,NULL,?)',await digest(token),'share:'+g.id+':'+key+':'+id,o.id,expires).run()
  return reply({url:e.SITE+'/api/shared?token='+token,expires})
 }
 if(!staff&&path==='refresh'){
  const {version}=await json(req)
  check(['processing','delayed','proof'].includes(g.state)&&!JSON.parse(g.files)?.stories&&version===g.version,409)
  const updated=await sql(e,"UPDATE gifts SET state='draft',files=NULL,version=version+1 WHERE id=? AND state=? AND version=?",g.id,g.state,version).run()
  check(updated.meta.changes,409)
  return reply({ok:true})
 }
 if(!staff&&path==='confirm'){
  const {version}=await json(req)
  check(g.state==='proof'&&g.version===version,409)
  const f=JSON.parse(g.files)
  check(f?.spreads?.length&&f.book&&f.award&&(f.movie||(f.sample&&e.STRIPE_SECRET?.startsWith('sk_test_')&&e.SITE==='https://feature-guest-studio-little-post.kathytw.workers.dev')),409)
  const saved=await sql(e,"UPDATE gifts SET state='approved',version=version+1 WHERE id=? AND state='proof' AND version=?",g.id,version).run()
  check(saved.meta.changes,409)
  if(o.mode==='print'&&f.movie)ctx.waitUntil(mail(e,o.email,o.id,'approved',g))
  return reply({ok:true})
 }
 if(path==='change'&&!staff){
  const note=clean((await json(req)).note,1500)
  check(note)
  const changed=await sql(e,"UPDATE gifts SET request=?,state='review',version=version+1 WHERE id=? AND state IN ('proof','approved','shipped')",note,g.id).run()
  check(changed.meta.changes,409)
  return reply({ok:true})
 }
 if(!staff&&path==='resume'){
  const {version}=await json(req)
  check(version===g.version&&productionStatus(g).canResume,409,'This gift has changed. Refresh the page.')
  const updated=await sql(e,`UPDATE gifts SET state='processing',version=version+1,
   files=json_set(files,'$.updated',?,'$.retrying',0,'$.printResumes',coalesce(json_extract(files,'$.printResumes'),0)+1)
   WHERE id=? AND version=? AND state=? AND files=? RETURNING *`,Date.now(),g.id,g.version,g.state,g.files).first()
  check(updated,409,'Making progress. Refresh to see the latest page.')
  await schedule(e,updated)
  return reply({ok:true})
 }
 if(staff&&path==='retry'&&['processing','delayed'].includes(g.state)){
  check(e.MEDIA_URL&&e.MEDIA_TOKEN,503,'Connect the video service first.')
  const updated=await sql(e,"UPDATE gifts SET state='processing',version=version+1 WHERE id=? AND version=? RETURNING *",g.id,g.version).first()
  check(updated,409)
  await schedule(e,updated)
  return reply({ok:true})
 }
 if(staff&&path==='manage'){
  const {action,tracking}=await json(req)
  const ship=action==='ship'
  check(ship?o.mode==='deliver'&&o.status==='paid'&&completeRecipient(recipient,delivery)&&clean(tracking,100):action==='remake')
  const update=await sql(e,'UPDATE gifts SET state=?,tracking=?,version=version+1 WHERE id=? AND state=?',ship?'shipped':'remaking',ship?tracking:null,g.id,ship?'approved':'review').run()
  check(update.meta.changes,409)
  if(ship)ctx.waitUntil(mail(e,o.email,o.id,'shipped',g))
  return reply({ok:true})
 }
 check(editable(g,staff),409,'This gift is locked. Request a manual change.')
 if(path==='duplicate'&&!staff){
  const {source,version,sourceVersion}=await json(req)
  const src=await sql(e,"SELECT * FROM gifts WHERE id=? AND oid=? AND state='approved' AND version=?",source,o.id,sourceVersion).first()
  check(src&&src.id!==g.id&&src.files,409)
  const result=await sql(e,"UPDATE gifts SET draft=?,files=?,state='approved',version=version+1 WHERE id=? AND state='draft' AND version=? AND EXISTS(SELECT 1 FROM gifts WHERE id=? AND state='approved' AND version=?)",src.draft,src.files,g.id,version,source,sourceVersion).run()
  check(result.meta.changes,409)
  return reply({ok:true})
 }
 if(path==='caption')return caption(req,e)
 if(path==='asset'){
  const type=req.headers.get('Content-Type'),pdf=type==='application/pdf'
  const limit=pdf?24000000:2500000
  check((pdf||type==='image/jpeg')&&Number(req.headers.get('content-length'))<=limit,413)
  const bytes=new Uint8Array(await req.arrayBuffer())
  check(bytes.length<=limit&&(pdf?new TextDecoder().decode(bytes.slice(0,5))==='%PDF-':bytes[0]===255&&bytes[1]===216))
  return reply({id:await store(e,o.id,pdf?'pdf':'photo',bytes,type)})
 }
 const b=await json(req)
 if(path==='greeting'){
  check(b.version===g.version,409,'Reload your latest draft.')
  const draft=JSON.parse(g.draft)
  if(b.voice!==undefined){
   check(Number.isInteger(b.voice)&&b.voice>=0&&b.voice<12)
   draft.voice=b.voice
  }
  const audio=await greeting(e,o.id,draft,true)
  return new Response(audio.body,{headers:{'Content-Type':'audio/wav','Cache-Control':'private, no-store'}})
 }
 if(path==='save'){
  const d=data(b.draft)
  await requireFiles(e,o.id,[d.portrait,...d.photos.map(x=>x.id)].filter(Boolean),'photo')
  const v=await sql(e,'UPDATE gifts SET draft=?,version=version+1 WHERE id=? AND version=? AND state=? RETURNING version',JSON.stringify(d),g.id,b.version,g.state).first()
  check(v,409,'Gift changed in another tab. Reload to continue.')
  return reply(v)
 }
 const d=JSON.parse(g.draft)
 if(path==='submit'){
  check(d.selectedVoice,400,"Choose a greeting first.")
  check(b.version===g.version&&d.name&&d.photos.length>=3&&d.photos.every(p=>p.text)&&b.cover&&b.award)
  await requireFiles(e,o.id,[b.award],'pdf')
  check(Array.isArray(b.stories)&&b.stories.length===d.photos.length)
  const ends=o.mode==='deliver'?b.ends:null
  if(o.mode==='deliver')check(Array.isArray(ends)&&ends.length===2&&ends.every(id=>typeof id==='string'&&id.length===36)&&ends[0]!==ends[1],409,'Refresh this page to prepare your printed book.')
  await requireFiles(e,o.id,[b.cover,...b.stories,...(ends||[])],'photo')
  check(e.MEDIA_URL&&e.MEDIA_TOKEN,503,'Illustrations are not connected yet. Your draft is saved.')
  const ready=await renderMedia(e,'capabilities',{},'application/json')
  check(JSON.parse(new TextDecoder().decode(ready)).illustration,503)
  const job=await sql(e,"UPDATE gifts SET state='processing',files=?,version=version+1 WHERE id=? AND state=? AND version=? RETURNING *",
    JSON.stringify({ends,cover:b.cover,award:b.award,stories:b.stories,spreads:[],updated:Date.now()}),g.id,g.state,b.version).first()
  check(job,409)
  await schedule(e,job)
  return reply({ok:true})
 }
 check(false,404)
}
export async function commerce(req,e,ctx){
 try{return await route(req,e,ctx)}
 catch(err){if(err instanceof Response)return err;console.error('Order service error',err.name);return reply({error:'Service unavailable. Try again.'},503)}
}
// The 15-minute cleanup trigger also picks up orders in their 72-hour window.
// The key cannot collide with a sign-in email. A short lease allows recovery after a crash.
export async function reminders(e,now=Date.now()){
 const due=await rows(e,`SELECT o.id,o.email,o.expires FROM orders o
  WHERE o.status IN ('paid','address_review') AND o.expires>? AND o.expires<=?
  AND EXISTS (SELECT 1 FROM gifts g WHERE g.oid=o.id AND g.state IN ('approved','shipped')
    AND (json_extract(g.files,'$.movie') IS NOT NULL OR (o.mode='print' AND json_extract(g.files,'$.book') IS NOT NULL)))
  AND NOT EXISTS (SELECT 1 FROM mail_limits m WHERE m.email='expiry:'||o.id AND m.expires>?)
  ORDER BY o.expires LIMIT 40`,now+2*day,now+3*day,now)
 for(const o of due){
  const key='expiry:'+o.id
  const claimed=await sql(e,'INSERT INTO mail_limits VALUES(?,?) ON CONFLICT(email) DO UPDATE SET expires=excluded.expires WHERE mail_limits.expires<=? RETURNING email',key,now+600000,now).first()
  if(!claimed)continue
  try{
   await mail(e,o.email,o.id,'reminder')
   await sql(e,'UPDATE mail_limits SET expires=? WHERE email=?',o.expires,key).run()
  }catch(err){console.error('Reminder delivery failed',err.status||err.name)}

 }
}
export async function purge(e){
 const now=Date.now()
 for(const {id} of await rows(e,'SELECT id FROM orders WHERE expires<=? LIMIT 50',now)){
  const files=await rows(e,'SELECT id FROM assets WHERE oid=?',id)
  if(files.length)await e.MEDIA.delete(files.map(f=>id+'/'+f.id))
  await sql(e,'DELETE FROM orders WHERE id=?',id).run()
 }
 await e.DB.batch(['access','mail_limits'].map(t=>sql(e,'DELETE FROM '+t+' WHERE expires<=?',now)))
}
