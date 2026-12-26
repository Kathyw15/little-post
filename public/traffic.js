(()=>{
 const u=new URL(location.href)
 const bio=u.pathname==='/tt'?'tiktok':u.pathname==='/ig'?'instagram':''
 if(bio)try{history.replaceState(history.state,'','/'+u.hash)}catch{}
 if(u.origin!=='https://colorelves.com'||(!bio&&u.pathname!=='/')||/^#access/i.test(u.hash)||['orders','status','paid','gift','admin','order','token'].some(k=>u.searchParams.has(k)))return
 const panel=u.search==='?check=traffic'&&!u.hash&&document.getElementById('ce-check')
 const show=text=>{if(panel)panel.textContent=text}
 if(navigator.doNotTrack==='1'||navigator.globalPrivacyControl)return show('浏览器发出了隐私保护信号，已跳过统计')
 if(navigator.webdriver)return show('自动化访问，已跳过统计')
 const tag=(u.searchParams.get('utm_source')||'').toLowerCase()
 let ref=''
 try{if(document.referrer)ref=new URL(document.referrer).hostname}catch{}
 const known=['instagram','tiktok','facebook','google','email']
 const ua=navigator.userAgent||''
 const explicit=known.includes(tag)?tag:tag==='ig'?'instagram':tag==='tt'?'tiktok':''
 const domain=known.find(s=>ref===s+'.com'||ref.endsWith('.'+s+'.com'))
 const app=/Instagram/i.test(ua)?'instagram':/musical_ly|BytedanceWebview.*TikTok|TikTok|trill\//i.test(ua)?'tiktok':''
 const ad=u.searchParams.has('ttclid')?'tiktok':u.searchParams.has('igshid')?'instagram':''
 let source=bio||explicit||ad||domain||app||(ref&&ref!==u.hostname?'referral':'direct')
 let via=bio?'bio':explicit?'utm':ad?'click_id':domain?'domain':app?'app':source==='direct'?'unknown':'domain'
 const storageKey='ceVisit2'
 const ms=Date.now().toString(16).padStart(12,'0')
 const random=crypto.randomUUID?crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{
  const n=crypto.getRandomValues(new Uint8Array(1))[0]&15
  return (c==='y'?(n&3)|8:n).toString(16)
 })
 let id=ms.slice(0,8)+'-'+ms.slice(8)+'-7'+random.slice(15)
 let back
 try{
  const old=JSON.parse(sessionStorage.getItem(storageKey))
  if(old&&known.concat('referral','direct').includes(old.source)&&['bio','app','domain','utm','click_id','unknown'].includes(old.via)&&Date.now()-old.at<1800000&&/^[a-f0-9-]{36}$/.test(old.id)&&
    (source===old.source||source==='direct'||ref==='checkout.stripe.com')){
   id=old.id;source=old.source;if(!explicit&&!bio)via=old.via
  }
  if(u.hash==='#shipping'){
   const pending=JSON.parse(sessionStorage.getItem('ceStripe'))
   if(pending?.id===id)back=pending.mode
   sessionStorage.removeItem('ceStripe')
  }
 }catch{}
 const v={id,source,via,device:matchMedia('(max-width: 768px)').matches?'mobile':'desktop'}
 window.ceVisit=v
 function send(event,mode){
  try{sessionStorage.setItem(storageKey,JSON.stringify({...v,at:Date.now()}))}catch{}
  const label=(mode?'产品选择':'首页访问')+' · '+id.slice(-8)+' · '
  show(label+'发送中…')
  try{fetch('/api/traffic',{method:'POST',credentials:'omit',referrerPolicy:'origin',keepalive:true,body:JSON.stringify({...v,event,mode})})
   .then(r=>{
    if(!panel)return
    const status=r.headers.get('X-Analytics-Status')
    if(r.status===202&&/^2[0-9]{2}$/.test(status))show(label+'PostHog 接口已接收 '+status)
    else show(label+'站点 '+r.status+' · '+(r.headers.get('X-Analytics-Reason')||('PostHog '+(status||'无回执'))))
   }).catch(()=>show(label+'请求失败，请检查网络或内容拦截设置'))}catch{show(label+'请求失败')}
 }
 send('$pageview')
 if(back)send('checkout_returned',back)
 window.ceEvent=send
 const bind=()=>{
 document.querySelectorAll('input[name=mode]').forEach(el=>el.addEventListener('change',()=>send('product_selected',el.value)))
 if(!document.getElementById||panel)return
 const byId=id=>document.getElementById(id)
 const once=(id,type,event)=>byId(id)?.addEventListener(type,()=>send(event),{once:true})
 const video=document.querySelector?.('#elfMovie video')
 for(const [type,event] of [['playing','video_played'],['ended','video_ended'],['error','video_error']])
  video?.addEventListener(type,()=>send(event),{once:true})
 once('kid','input','name_started')
 once('styles','click','cover_selected')
 once('avatars','click','elf_selected')
 once('honor','change','award_selected')
 once('tryLink','click','preview_link_clicked')
 document.querySelectorAll('#faq details').forEach((el,i)=>{
  const topics=['late','bundle','pages','elf','photos','award','review','print','shipping','privacy','help']
  el.querySelector('summary').addEventListener('click',()=>{if(!el.open&&topics[i])send('faq_'+topics[i])})
 })
 if(window.IntersectionObserver){
  const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
   if(entry.isIntersecting&&entry.intersectionRatio>=.25){
    observer.unobserve(entry.target)
    send(entry.target.id==='tryButton'?'trial_seen':entry.target.id==='shots'?'examples_seen':'prices_seen')
   }
  }),{threshold:.25})
  for(const node of [byId('shots'),byId('tryButton'),document.querySelector('.choices')])if(node)observer.observe(node)
 }
 let timer
 const start=()=>{clearTimeout(timer);if(!document.hidden)timer=setTimeout(()=>{
  document.removeEventListener('visibilitychange',start)
  send('engaged_10s')
 },10000)}
 document.addEventListener('visibilitychange',start)
 start()
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind)
 else bind()
})()
