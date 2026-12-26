import {traffic} from './traffic.mjs'
import {highlights} from './tags.mjs'
import {commerce,purge,reminders} from './commerce.mjs'
import {reply,collect} from './inbox.mjs'
import {Inbox as ContactInbox} from './inbox.mjs'
import {produce} from './commerce.mjs'

// One isolated alarm per gift. The contact inbox keeps its own cleanup alarm.
export class Inbox extends ContactInbox {
 // One persistent outbox per environment. No tokens or recipient details in logs.
 async enqueueLetter(id,body,expires,login){
  const store=this.ctx.storage
  this.sql.exec('CREATE TABLE IF NOT EXISTS outbox(id TEXT PRIMARY KEY, body TEXT, due INTEGER, deadline INTEGER, priority INTEGER, attempts INTEGER)')
  const now=Date.now()
  this.sql.exec('INSERT OR IGNORE INTO outbox VALUES(?,?,?,?,?,0)',id,body,now,Math.min(expires-30000,now+12*3600000),login?1:0)
  await store.put('isOutbox',true)
  const alarm=await store.getAlarm()
  if(!alarm||alarm>now+1000)await store.setAlarm(now+600)
 }
 async sendNext(){
  const store=this.ctx.storage,now=Date.now()
  this.sql.exec('DELETE FROM outbox WHERE deadline<=?',now)
  const row=this.sql.exec('SELECT * FROM outbox WHERE due<=? ORDER BY priority DESC,due,rowid LIMIT 1',now).toArray()[0]
  if(row){
   let status=0
   try{
    const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+this.env.RESEND_KEY,'Content-Type':'application/json','Idempotency-Key':row.id},body:row.body,signal:AbortSignal.timeout(10000)})
    status=r.status
    await r.body?.cancel()
   }catch{}
   if(status>=200&&status<300)this.sql.exec('DELETE FROM outbox WHERE id=?',row.id)
   else{
    console.error('Outbound mail retry',status,row.attempts)
    const wait=Math.min(900000,5000*2**Math.min(row.attempts,8))
    this.sql.exec('UPDATE outbox SET attempts=attempts+1,due=? WHERE id=?',Date.now()+wait,row.id)
   }
  }
  const due=this.sql.exec('SELECT min(due) AS due FROM outbox').one().due
  if(due!=null)await store.setAlarm(Math.max(Date.now()+600,due))
 }
 async scheduleGift(id,version){
  await this.ctx.storage.put('job',{id,version,attempt:0})
  await this.ctx.storage.setAlarm(Date.now()+1000)
 }
 async alarm(){
  const store=this.ctx.storage
  const job=await store.get('job')
  if(!job)return await store.get('isOutbox')?this.sendNext():super.alarm()
  let delay
  try{delay=await produce(this.env,job);job.busySince=0;job.busyCount=0}
  catch(err){
   if(err.status===429&&Date.now()-(job.busySince||Date.now())<86400000){
    // Capacity is temporary. Keep the same page and preserve the error budget.
    job.busySince ||= Date.now()
    job.busyCount=(job.busyCount||0)+1
    delay=Math.round(Math.min(60000,4000*2**Math.min(4,job.busyCount-1))*(1+Math.random()))
    const saved=await this.env.DB.prepare("UPDATE gifts SET files=json_set(files,'$.queued',1,'$.updated',?) WHERE id=? AND version=? AND state='processing'").bind(Date.now(),job.id,job.version).run()
    if(!saved.meta.changes)return
   }else{
    console.error('Gift stage failed',err.status||err.name||'unknown',job.attempt)
    job.attempt++
    if(err.status!==424&&job.attempt<=2){
     delay=job.attempt===1?10000:30000
     await this.env.DB.prepare("UPDATE gifts SET files=json_set(files,'$.retrying',1,'$.updated',?) WHERE id=? AND version=? AND state='processing'").bind(Date.now(),job.id,job.version).run()
    }else if(job.attempt<=5&&(await this.env.DB.prepare("SELECT 1 FROM gifts WHERE id=? AND state='proof'").bind(job.id).first())){
     delay=30000*2**job.attempt
    }
    else{
     await this.env.DB.prepare("UPDATE gifts SET state='delayed' WHERE id=? AND version=? AND state='processing'").bind(job.id,job.version).run()
     console.error('Gift rendering or ready email needs attention')
    }
   }
  }
  if((await store.get('job'))?.version!==job.version)return
  if(delay){
   await store.put('job',job)
   await store.setAlarm(Date.now()+delay)
  }else await store.delete('job')
 }
}
import shipping from './api/shipping.js'
export default {
 async scheduled(event,env,ctx){ctx.waitUntil(purge(env));ctx.waitUntil(reminders(env))},
 async fetch(request,env,ctx){
  if(new URL(request.url).pathname==='/api/tiktok')return highlights()
  if(new URL(request.url).pathname==='/api/locale')return reply({country:request.cf?.country||''})
  const {pathname:path,origin}=new URL(request.url)
  if(['GET','HEAD'].includes(request.method)&&/^\/(tt|ig)\/?$/.test(path)){
   if(path.endsWith('/'))return Response.redirect(origin+path.slice(0,-1),302)
   return env.ASSETS.fetch(new Request(origin+'/',request))
  }
  if(path==='/api/traffic')return traffic(request,env,ctx)
  if(path==='/api/inbox'){
   if(!env.INBOX_SECRET||request.headers.get('Authorization')!=='Bearer '+env.INBOX_SECRET)return reply({},403)
   return reply(await env.BOX.getByName('store').list())
  }
  if(path==='/api/contact'){
   if(request.method!=='POST'||request.headers.get('Origin')!==origin)return reply({},403)

   try{
    const raw=await request.text()
    if(raw.length>4096)return reply({},413)
    return await collect(path,JSON.parse(raw),env)
   }catch{return reply({},400)}
  }
  if(path.startsWith('/api/')&&path!='/api/shipping')return commerce(request,env,ctx)
  if(path!='/api/shipping')return env.ASSETS.fetch(request)
  if(request.method!=='POST')return new Response(null,{status:405})
  let body
  try {
   const raw=await request.text()
   if(raw.length>1024)return new Response(null,{status:413})
   body=JSON.parse(raw)
   if(!body)throw Error()
  }catch{return Response.json([],{status:400})}
  let status,headers,response
  await shipping({method:'POST',body},{
   writeHead(code,h){status=code;headers=h},
   end(data){response=new Response(data,{status,headers})}
  })
  return response
 }
}
