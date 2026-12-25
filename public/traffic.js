(()=>{
 const u=new URL(location.href)
 if(u.origin!=='https://colorelves.com'||u.pathname!=='/'||navigator.doNotTrack==='1'||navigator.globalPrivacyControl||navigator.webdriver||/^#access/i.test(u.hash)||['orders','status','paid','gift','admin','order','token'].some(k=>u.searchParams.has(k)))return
 const tag=(u.searchParams.get('utm_source')||'').toLowerCase()
 const ref=document.referrer?new URL(document.referrer).hostname:''
 const source=['instagram','tiktok','facebook','google','email'].find(s=>s===tag||ref===s+'.com'||ref.endsWith('.'+s+'.com'))||(ref&&ref!==u.hostname?'referral':'direct')
 // A page-scoped UUIDv7 for PostHog sessions. Do not persist between visits.
 const ms=Date.now().toString(16).padStart(12,'0')
 const random=crypto.randomUUID()
 const id=ms.slice(0,8)+'-'+ms.slice(8)+'-7'+random.slice(15)
 const v={id,source,device:matchMedia('(max-width: 768px)').matches?'mobile':'desktop'}
 window.ceVisit=v
 function send(event,mode){
  fetch('/api/traffic',{method:'POST',credentials:'omit',referrerPolicy:'origin',keepalive:true,body:JSON.stringify({...v,event,mode})}).catch(()=>{})
 }
 send('$pageview')
 document.querySelectorAll('input[name=mode]').forEach(el=>el.addEventListener('change',()=>send('product_selected',el.value)))
})()
