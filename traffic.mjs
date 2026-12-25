const region=e=>(e.POSTHOG_REGION||'US').trim().toUpperCase()
const hosts={US:'us.i.posthog.com',EU:'eu.i.posthog.com'}
export function enabled(e){
 return e.SITE==='https://colorelves.com'&&/^phc_[a-zA-Z0-9_-]{10,150}$/.test(e.POSTHOG_TOKEN?.trim())&&['US','EU'].includes(region(e))
}
export function visit(v){
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[47][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v?.id)||typeof v.id!=='string')return
 return {id:v.id,source:['instagram','tiktok','facebook','google','email','referral'].includes(v.source)?v.source:'direct',device:v.device==='mobile'?'mobile':'desktop'}
}
export async function track(e,v,event,mode){
 if(!enabled(e)||!v)return
 const properties={$session_id:v.id,$process_person_profile:false,$geoip_disable:true,source:v.source,$device_type:v.device==='mobile'?'Mobile':'Desktop', $host:'colorelves.com',$pathname:'/',$current_url:e.SITE+'/'}
 if(['instagram','tiktok','facebook','google','email'].includes(v.source))properties.utm_source=v.source
 if(['print','deliver'].includes(mode))properties.product=mode==='print'?'digital':'hardcopy'
 try{
  const r=await fetch('https://'+hosts[region(e)]+'/i/v0/e/',{method:'POST',redirect:'manual',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(4500),body:JSON.stringify({api_key:e.POSTHOG_TOKEN.trim(),event,distinct_id:v.id,properties})})
  if(!r.ok)console.warn('Traffic analytics unavailable',r.status)
  return r.status
 }catch{console.warn('Traffic analytics unavailable');return 0}
}
export async function traffic(req,e,ctx){
 const empty=(reason='invalid')=>new Response(null,{status:204,headers:{'X-Analytics-Reason':reason}})
 if(req.method==='GET'&&new URL(req.url).hostname==='colorelves.com'){
  const state=e.SITE!=='https://colorelves.com'?'site':!e.POSTHOG_TOKEN?'missing':!['US','EU'].includes(region(e))?'region':!enabled(e)?'format':'configured'
  return Response.json({state},{headers:{'Cache-Control':'no-store'}})
 }
 if(!enabled(e))return empty('configuration')
 if(req.method!=='POST'||req.headers.get('Origin')!==e.SITE)return empty('origin')
 if(req.headers.get('DNT')==='1'||req.headers.get('Sec-GPC')==='1')return empty('privacy')
 if(Number(req.headers.get('Content-Length'))>450)return empty()
 try{
  const reader=req.body.getReader()
  let body=''
  const decoder=new TextDecoder()
  while(true){
   const {value,done}=await reader.read()
   if(done)break
   if(value.length+body.length>450){reader.cancel();return empty()}
   body+=decoder.decode(value)
  }
  const b=JSON.parse(body)
  const v=visit(b)
  if(v&&['$pageview','product_selected'].includes(b.event)){
   const accepted=await track(e,v,b.event,b.event==='product_selected'?b.mode:null)
   return new Response(null,{status:accepted>=200&&accepted<300?202:502,headers:{'X-Analytics-Status':String(accepted)}})
  }
 }catch{}
 return empty()
}
