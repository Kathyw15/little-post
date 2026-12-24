import {highlights} from './tags.mjs'
import {commerce,purge,reminders} from './commerce.mjs'
import {reply,collect} from './inbox.mjs'
import {Inbox as ContactInbox} from './inbox.mjs'
import {produce} from './commerce.mjs'

// One isolated alarm per gift. The contact inbox keeps its own cleanup alarm.
export class Inbox extends ContactInbox {
 async scheduleGift(id,version){
  await this.ctx.storage.put('job',{id,version,attempt:0})
  await this.ctx.storage.setAlarm(Date.now()+1000)
 }
 async alarm(){
  const store=this.ctx.storage
  const job=await store.get('job')
  if(!job)return super.alarm()
  let delay
  try{delay=await produce(this.env,job)}
  catch(err){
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
