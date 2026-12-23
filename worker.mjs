import {initializePreview} from './preview.mjs'
import {highlights} from './tags.mjs'
import {commerce,purge} from './commerce.mjs'
import {reply,collect} from './inbox.mjs'
export {Inbox} from './inbox.mjs'
import shipping from './api/shipping.js'
export default {
 async scheduled(event,env,ctx){ctx.waitUntil(purge(env))},
 async fetch(request,env,ctx){
  if(new URL(request.url).pathname==='/api/tiktok')return highlights()
  if(new URL(request.url).pathname==='/api/locale')return reply({country:request.cf?.country||''})
  const {pathname:path,origin}=new URL(request.url)
  if(path==='/api/preview-init'&&request.method==='POST'&&origin===env.SITE&&origin==='https://feature-guest-studio-little-post.kathytw.workers.dev')return initializePreview(env)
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
