import {reply,collect,caption} from './inbox.mjs'
export {Inbox} from './inbox.mjs'
import shipping from './api/shipping.js'
export default {
 async fetch(request,env){
  if(new URL(request.url).pathname==='/api/tiktok'){
   const cache=caches.default,key='https://colorelves.com/api/tiktok?covers=2'
   try{
    const cached=await cache.match(key)
    if(cached)return cached
    const html=await (await fetch('https://www.tiktok.com/embed/@elfontheshelf',{signal:AbortSignal.timeout(4500)})).text()
    const posts=new Map()
    for(const segment of html.split(/@elfontheshelf\/video\//).slice(1)){
     const id=segment.slice(0,19)
     if(!/^\d{19}$/.test(id)||posts.has(id))continue
     const raw=segment.match(/poster="([^"]+)"/)?.[1]||segment.match(/<img[^>]+src="([^"]+?(?:tos-|tiktokx-)[^"]+)"/)?.[1]
     const poster=raw?.replaceAll('&amp;','&')
     if(poster?.includes('photomode'))continue
     const valid=poster&&/^https:\/\/[\w.-]+\.(?:tiktokcdn[\w-]*|tiktokv|byteoversea|ibytedtos)\.com\//.test(poster)
     posts.set(id,{id,poster:valid?poster:null})
    }
    const ids=Array.from(posts.values()).sort((a,b)=>b.id.localeCompare(a.id)).slice(0,8)
    if(ids.length>=3){
     const response=Response.json(ids,{headers:{'Cache-Control':'public,max-age=3600'}})
     await cache.put(key,response.clone());return response
    }
   }catch{}
   return Response.json([])
  }
  const {pathname:path,origin}=new URL(request.url)
  if(path==='/api/inbox'){
   if(!env.INBOX_SECRET||request.headers.get('Authorization')!=='Bearer '+env.INBOX_SECRET)return reply({},403)
   return reply(await env.BOX.getByName('store').list())
  }
  if(['/api/contact','/api/order','/api/caption'].includes(path)){
   if(request.method!=='POST'||request.headers.get('Origin')!==origin)return reply({},403)
   if(path==='/api/caption')return caption(request,env)
   try{
    const raw=await request.text()
    if(raw.length>4096)return reply({},413)
    return await collect(path,JSON.parse(raw),env)
   }catch{return reply({},400)}
  }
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
