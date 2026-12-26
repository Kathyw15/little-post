const region=e=>(e.POSTHOG_REGION||'US').trim().toUpperCase()
const hosts={US:'us.i.posthog.com',EU:'eu.i.posthog.com'}
export function enabled(e){
 return e.SITE==='https://colorelves.com'&&/^phc_[a-zA-Z0-9_-]{10,150}$/.test(e.POSTHOG_TOKEN?.trim())&&['US','EU'].includes(region(e))
}
export function visit(v){
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[47][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v?.id)||typeof v.id!=='string')return
 return {id:v.id,via:['bio','utm','domain','app','click_id'].includes(v.via)?v.via:'unknown',source:['instagram','tiktok','facebook','google','email','referral'].includes(v.source)?v.source:'direct',device:v.device==='mobile'?'mobile':'desktop'}
}
export async function track(e,v,event,mode,at,paidCents){
 if(!enabled(e)||!v)return
 const properties={$session_id:v.id,$process_person_profile:false,$geoip_disable:true,source:v.source,source_method:v.via,tracking_version:3,$device_type:v.device==='mobile'?'Mobile':'Desktop', $host:'colorelves.com',$pathname:'/',$current_url:e.SITE+'/'}
 if(event==='payment_completed'&&Number.isSafeInteger(paidCents)&&paidCents>0){
  properties.paid_cents=paidCents;properties.currency='USD'
 }
 const timestamp=new Date(Number.isSafeInteger(at)&&Math.abs(Date.now()-at)<30000?at:Date.now()).toISOString()
 if(['instagram','tiktok','facebook','google','email'].includes(v.source))properties.utm_source=v.source
 if(['print','deliver'].includes(mode))properties.product=mode==='print'?'digital':'hardcopy'
 try{
  const r=await fetch('https://'+hosts[region(e)]+'/i/v0/e/',{method:'POST',redirect:'manual',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(4500),body:JSON.stringify({api_key:e.POSTHOG_TOKEN.trim(),event,timestamp,distinct_id:v.id,properties})})
  if(!r.ok)console.warn('Traffic analytics unavailable',r.status)
  return r.status
 }catch{console.warn('Traffic analytics unavailable');return 0}
}
const publicEvents=new Set([
 'analytics_check','hero_cta_seen','checkout_cta_seen','delivery_cta_seen','trial_cta_seen','trial_result_seen','zip_started','second_gift_added','custom_elf_clicked',
 'zip_invalid','region_required','shipping_changed','stripe_redirect_requested','checkout_service_error','checkout_validation_error','checkout_network_error',
 'video_played','video_ended','video_error','checkout_returned','trial_seen','picker_cancelled','photo_selected','preview_submitted','preview_received',
 'trial_file_error','trial_limit','trial_busy','trial_rejected','trial_network','trial_service','trial_display','trial_slow','trial_exit',
 '$pageview','product_selected','engaged_10s','name_started','cover_selected','elf_selected','award_selected',
 'sample_viewed','examples_seen','prices_seen','preview_link_clicked','preview_clicked','preview_ready','preview_failed','preview_continue',
 'delivery_opened','quote_requested','quote_shown','quote_empty','quote_failed','checkout_clicked','checkout_missing_name','checkout_missing_quote','checkout_failed',
 'faq_late','faq_bundle','faq_pages','faq_elf','faq_photos','faq_award','faq_review','faq_print','faq_shipping','faq_privacy','faq_help'
])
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
  if(v&&publicEvents.has(b.event)){
   const accepted=await track(e,v,b.event,b.event==='$pageview'?null:b.mode,b.at)
   return new Response(null,{status:accepted>=200&&accepted<300?202:502,headers:{'X-Analytics-Status':String(accepted)}})
  }
 }catch{}
 return empty()
}
