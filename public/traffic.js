(()=>{
 const u=new URL(location.href)
 if(u.origin!=='https://colorelves.com'||u.pathname!=='/'||/^#access/i.test(u.hash)||['orders','status','paid','gift','admin','order','token'].some(k=>u.searchParams.has(k)))return
 const panel=u.search==='?check=traffic'&&!u.hash&&document.getElementById('ce-check')
 const show=text=>{if(panel)panel.textContent=text}
 if(navigator.doNotTrack==='1'||navigator.globalPrivacyControl)return show('浏览器发出了隐私保护信号，已跳过统计')
 if(navigator.webdriver)return show('自动化访问，已跳过统计')
 const tag=(u.searchParams.get('utm_source')||'').toLowerCase()
 let ref=''
 try{if(document.referrer)ref=new URL(document.referrer).hostname}catch{}
 const source=['instagram','tiktok','facebook','google','email'].find(s=>s===tag||ref===s+'.com'||ref.endsWith('.'+s+'.com'))||(ref&&ref!==u.hostname?'referral':'direct')
 // A page-scoped UUIDv7 for PostHog sessions. Do not persist between visits.
 const ms=Date.now().toString(16).padStart(12,'0')
 const random=crypto.randomUUID?crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{
  const n=crypto.getRandomValues(new Uint8Array(1))[0]&15
  return (c==='y'?(n&3)|8:n).toString(16)
 })
 const id=ms.slice(0,8)+'-'+ms.slice(8)+'-7'+random.slice(15)
 const v={id,source,device:matchMedia('(max-width: 768px)').matches?'mobile':'desktop'}
 window.ceVisit=v
 function send(event,mode){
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
 window.ceEvent=send
 const bind=()=>{
 document.querySelectorAll('input[name=mode]').forEach(el=>el.addEventListener('change',()=>send('product_selected',el.value)))
 if(!document.getElementById||panel)return
 const byId=id=>document.getElementById(id)
 const once=(id,type,event)=>byId(id)?.addEventListener(type,()=>send(event),{once:true})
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
    send(entry.target.id==='shots'?'examples_seen':'prices_seen')
   }
  }),{threshold:.25})
  for(const node of [byId('shots'),document.querySelector('.choices')])if(node)observer.observe(node)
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
