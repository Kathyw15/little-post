const hosts={US:'us.i.posthog.com',EU:'eu.i.posthog.com'}
export function enabled(e){
 return e.SITE==='https://colorelves.com'&&/^phc_[a-zA-Z0-9_-]{10,150}$/.test(e.POSTHOG_TOKEN)&&['US','EU'].includes(e.POSTHOG_REGION)
}
export function visit(v){
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v?.id)||typeof v.id!=='string')return
 return {id:v.id,source:['instagram','tiktok','facebook','google','email','referral'].includes(v.source)?v.source:'direct',device:v.device==='mobile'?'mobile':'desktop'}
}
export async function track(e,v,event,mode){
 if(!enabled(e)||!v)return
 const properties={$process_person_profile:false,$geoip_disable:true,source:v.source,$device_type:v.device==='mobile'?'Mobile':'Desktop', $host:'colorelves.com',$pathname:'/',$current_url:e.SITE+'/'}
 if(['print','deliver'].includes(mode))properties.product=mode==='print'?'digital':'hardcopy'
 try{
  const r=await fetch('https://'+hosts[e.POSTHOG_REGION]+'/i/v0/e/',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(4500),body:JSON.stringify({api_key:e.POSTHOG_TOKEN,event,distinct_id:v.id,properties})})
  if(!r.ok)console.warn('Traffic analytics unavailable',r.status)
  return r.ok
 }catch{console.warn('Traffic analytics unavailable')}
}
export async function traffic(req,e,ctx){
 const empty=()=>new Response(null,{status:204})
 if(!enabled(e)||req.method!=='POST'||req.headers.get('Origin')!==e.SITE||req.headers.get('DNT')==='1'||req.headers.get('Sec-GPC')==='1'||Number(req.headers.get('Content-Length')||Infinity)>450)return empty()
 try{
  const b=await req.json()
  const v=visit(b)
  if(v&&['$pageview','product_selected'].includes(b.event)){
   const accepted=await track(e,v,b.event,b.event==='product_selected'?b.mode:null)
   return new Response(null,{status:accepted?202:502})
  }
 }catch{}
 return empty()
}
