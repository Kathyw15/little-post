export function extract(html){
 const data=html.match(/<script[^>]*id="__FRONTITY_CONNECT_STATE__"[^>]*>(.*?)<\/script>/s)
 if(!data)return []
 const list=Object.values(JSON.parse(data[1]).source.data).flatMap(v=>v.videoList||[])
 return list.filter(v=>!v.privateItem&&/^\d{19}$/.test(v.id)&&/^[\w.]+$/.test(v.authorUniqueId)&&/#elfontheshelf\b/i.test(v.desc)&&Number(v.playCount)>0)
 .map(v=>({id:v.id,creator:v.authorUniqueId,views:Number(v.playCount),poster:/^https:\/\/[\w.-]+\.tiktokcdn[\w-]*\.com\//.test(v.coverUrl)?v.coverUrl:null}))
}
export function rank(list){
 const unique=new Map()
 for(const post of list)if(!unique.has(post.id))unique.set(post.id,post)
 return [...unique.values()].sort((a,b)=>b.views-a.views).slice(0,10)
}
export async function highlights(){
 const key='https://colorelves.com/api/tiktok?tag=elfontheshelf-v3',cache=caches.default
 const saved=await cache.match(key)
 if(saved)return saved
 const tags=['elfontheshelf','elfontheshelfideas','elfideas','elfontheshelf2025','elfontheshelf2024']
 const posts=await Promise.all(tags.map(async tag=>{
 try{
 const r=await fetch('https://www.tiktok.com/embed/tag/'+tag,{signal:AbortSignal.timeout(5000)})
 return extract(await r.text())
 }catch{return []}
 }))
 const results=rank(posts.flat())
 const res=Response.json(results,{headers:{'Cache-Control':'public,max-age=3600'}})
 if(results.length===10)await cache.put(key,res.clone())
 return res
}
