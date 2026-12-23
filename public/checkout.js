const names=new Intl.DisplayNames('en',{type:'region'}),usd=n=>'$'+Number(n).toFixed(2)
const country=$('country'),state=$('state'),zip=$('zip'),rates=$('rates')
countries.sort((a,b)=>names.of(a).localeCompare(names.of(b))).forEach(c=>country.add(new Option(names.of(c),c)))
const locale=new Intl.Locale(navigator.language).region
let home=countries.includes(locale)?locale:'US',manual=false,version=0,choice=null,timer
function infer(){
 const z=zip.value.toUpperCase().replace(/[ -]/g,'')
 const ca=/^[ABCEGHJKLMNPRSTVXY]\d[A-Z]\d[A-Z]\d$/.test(z)
 const uk=/^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(z)
 if(!manual)country.value=ca?'CA':uk?'GB':/^\d{9}$/.test(z)&&home==='US'?'US':home
 let code=''
 if(country.value==='US'&&/^\d{5}(\d{4})?$/.test(z)){
  const number=Number(z.slice(0,5))
  code=postalRanges.find(([min,max])=>min<=number&&number<=max)?.[2]||''
 }
 if(country.value==='CA'&&ca)code=({A:'NL',B:'NS',C:'PE',E:'NB',G:'QC',H:'QC',J:'QC',K:'ON',L:'ON',M:'ON',N:'ON',P:'ON',R:'MB',S:'SK',T:'AB',V:'BC',X:/^X0[ABC]/.test(z)?'NU':'NT',Y:'YT'})[z[0]]||''
 if(country.value==='AU'&&/^\d{4}$/.test(z)){
  const n=Number(z)
  code=n>=800&&n<1000?'NT':n>=2600&&n<2620||n>=2900&&n<2921||n>=200&&n<300?'ACT':n>=1000&&n<3000?'NSW':n>=3000&&n<4000||n>=8000&&n<9000?'VIC':n>=4000&&n<5000||n>=9000?'QLD':n>=5000&&n<6000?'SA':n>=6000&&n<7000?'WA':n>=7000&&n<8000?'TAS':''
 }
 state.value=code
 $('region').hidden=!regions.includes(country.value)||!!code
 $('destination').textContent='Shipping to '+names.of(country.value)+(code?' · '+code:'')
}
function reset(){
 clearTimeout(timer);version++;choice=null;$('lookup').querySelector('button').hidden=false;$('total').textContent='';rates.replaceChildren()
}
function schedule(){
 reset();infer()
 const z=zip.value.trim()
 if(z.length>=3&&(!['US','CA','GB','AU'].includes(country.value)||country.value==='GB'&&z.length>=5||state.value))
 timer=setTimeout(()=>$('lookup').requestSubmit(),800)
}
$('two').onchange=()=>{
 $('shipLabel').textContent=$('two').checked?'Free shipping':'Plus shipping'
 schedule()
}
zip.oninput=schedule
country.onchange=()=>{manual=true;schedule()}
state.oninput=reset
infer()
fetch('/api/locale').then(r=>r.json()).then(data=>{
 if(!manual&&!zip.value&&countries.includes(data.country)){home=data.country;infer()}
}).catch(()=>{})
function row(parent,title,o,live){
 let d=document.createElement('div'),total=document.createElement('strong'),sub=document.createElement('small')
 if(live)d.className='rate'
 const pair=$('two').checked
 total.textContent=pair?'$59.98':usd(29.99+Number(o.cost_excl_tax))
 sub.textContent=(pair?'2 × $29.99 · Free standard shipping':'$29.99 + '+usd(o.cost_excl_tax)+' shipping')+' · '+(live?'Lulu arrival ':'')+o.min_delivery_date+' – '+o.max_delivery_date
 if(live){let radio=document.createElement('input');radio.type='radio';radio.name='service';radio.setAttribute('aria-label',title);d.append(radio,total,title,sub);d.onclick=()=>{radio.checked=true;choice={service:title,postcode:zip.value,country:country.value,state:state.value,quantity:pair?2:1,cost:pair?0:o.cost_excl_tax};$('total').textContent='Estimated total '+total.textContent+' USD before tax'}}
 else d.append(title+' · '+total.textContent,document.createElement('br'),sub)
 parent.append(d)
}
$('lookup').onsubmit=async e=>{
 e.preventDefault()
 clearTimeout(timer)
 if(mode()!=='deliver')return
 const z=zip.value.trim().toUpperCase()
 if(!/^[A-Z0-9 -]{2,14}$/.test(z)||country.value==='US'&&!/^\d{5}(-?\d{4})?$/.test(z)){
 rates.textContent='Check your postal code or change the destination.';return
 }
 if(regions.includes(country.value)&&!state.value.trim()){
 $('change').open=true;rates.textContent='We couldn’t match this postcode. Check the destination and add your region code.';return
 }
 let v=++version
 rates.textContent='Checking Lulu delivery options…'
 try{
 const body={country:country.value,state:state.value.trim().toUpperCase(),postcode:z,quantity:$('two').checked?2:1}
 const r=await fetch('/api/shipping',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 if(!r.ok&&r.status!==400)throw Error()
 let options=r.ok?(await r.json()).filter(o=>!o.business_only&&o.currency==='USD'&&o.is_active!==false&&o.cost_excl_tax!=null&&o.min_delivery_date&&o.max_delivery_date):[]
 if(v!==version)return;rates.replaceChildren()
 rates.textContent=options.length?'Estimated total in USD before tax · if sent to print today':'No quote available. Check your postcode or change the destination.'
 options.sort((a,b)=>a.cost_excl_tax-b.cost_excl_tax).slice(0,body.quantity===2?1:options.length).forEach(o=>row(rates,o.carrier_service_name||o.level,o,true))
 const cards=[...rates.querySelectorAll('.rate')]
 if(cards.length){
  cards[0].click()
  $('lookup').querySelector('button').hidden=true
  if(cards.length>1){
   const more=document.createElement('details'),summary=document.createElement('summary')
   summary.textContent='Other delivery options'
   more.append(summary,...cards.slice(1));rates.append(more)
   for(const card of cards)card.addEventListener('click',()=>{
    if(card.parentElement===more){
     const old=rates.querySelector(':scope > .rate')
     rates.insertBefore(card,more);more.append(old);more.open=false
     card.querySelector('input').checked=true
    }
   })
  }
 }
 }catch{if(v===version)rates.textContent='Live rates unavailable. Please retry.'}
}
const mode=()=>document.querySelector('input[name=mode]:checked').value
for(const radio of document.querySelectorAll('input[name=mode]'))radio.onchange=()=>{
 reset();$('receipt').textContent='';$('delivery').hidden=mode()==='print'
 if(mode()==='deliver')schedule()
 if(mode()==='print')$('total').textContent='Self print · $19.99 USD · No shipping'
}
const fallback=[{"id":"7709625749984005409","creator":"lena.tiktokhacker","views":223600000},{"id":"7172533930657189126","creator":"hairbyholliekate","views":85000000},{"id":"7039464462503660847","creator":"mommy_daughter_dancing_","views":59100000},{"id":"7450665948308131114","creator":"unforgettable.chrissy","views":49400000},{"id":"7177810450405526827","creator":"maddieeeee311","views":45600000},{"id":"7445383697118891294","creator":"sam.anthasworld","views":45200000},{"id":"7039530888010681647","creator":"itsalicianicole","views":35800000},{"id":"7173866141591293230","creator":"chanelvanreenen","views":33200000},{"id":"7178406994305387822","creator":"parkerallenstanley","views":30400000},{"id":"7714554072514219294","creator":"itscarissafit","views":24400000}]
const feed=$('feed'), posterIds=new Set(fallback.map(post=>post.id))
function carousel(ids){
 feed.replaceChildren()
 for(const post of ids){
  const id=post.id||post
  const card=document.createElement('article'),frame=document.createElement('iframe'),a=document.createElement('a')
  frame.src='https://www.tiktok.com/player/v1/'+id+'?autoplay=0&controls=1&rel=0'
  frame.title='Elf idea '+(feed.children.length+1);frame.loading='lazy';frame.allowFullscreen=true
  a.href='https://www.tiktok.com/@'+post.creator+'/video/'+id
  a.target='_blank';a.rel='noopener';a.textContent='Open in TikTok ↗'
  const cover=document.createElement('button')
  cover.className='cover'
  cover.setAttribute('aria-label','Play video by @'+post.creator)
  const img=new Image(),play=document.createElement('span')
  img.alt='';img.referrerPolicy='no-referrer'
  const local=posterIds.has(id)
  img.onerror=()=>{
   if(local&&post.poster&&img.src!==post.poster){img.src=post.poster;return}
   img.remove()
   play.className='';play.textContent='Play video'
  }
  img.src=local?'posters/'+id+'.webp':post.poster
  play.className='playIcon'
  cover.append(img,play)
  cover.onclick=()=>{
   for(const other of feed.querySelectorAll('iframe'))other.replaceWith(other.cover)
   frame.cover=cover;frame.allow='autoplay; fullscreen';frame.src=frame.src.replace('autoplay=0','autoplay=1')
   cover.replaceWith(frame)
  }
  const credit=document.createElement('small')
  credit.textContent='@'+post.creator+' · '+new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1}).format(post.views)+' views'
  card.append(cover,credit,a);feed.append(card)
 }
}
let resumeAt=0
function pauseFeed(){resumeAt=Date.now()+6500}
for(const event of ['pointerdown','wheel','keydown'])feed.addEventListener(event,pauseFeed,{passive:true})
function move(direction){
  let end=feed.scrollWidth-feed.clientWidth
  let left=feed.scrollLeft+direction*(feed.firstChild.offsetWidth+14)
  if(direction>0&&feed.scrollLeft>=end-2)left=0
  if(direction<0&&feed.scrollLeft<=2)left=end
  feed.scrollTo({left,behavior:'smooth'})
 }
$('back').onclick=()=>{pauseFeed();move(-1)}
$('forward').onclick=()=>{pauseFeed();move(1)}
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
setInterval(()=>{
 if(document.hidden||reduced.matches||Date.now()<resumeAt||feed.querySelector('iframe')||feed.matches(':focus-within')||matchMedia('(hover:hover)').matches&&feed.matches(':hover'))return
 const rect=feed.getBoundingClientRect()
 if(rect.top<innerHeight&&rect.bottom>0)move(1)
},2400)
carousel(fallback)
fetch('/api/tiktok?tag=elfontheshelf-v3',{signal:AbortSignal.timeout(8500)}).then(r=>r.json()).then(ids=>{
 const posts=new Map(fallback.map(p=>[p.id,p]))
 for(const post of ids)if(post.creator&&(posterIds.has(post.id)||post.poster))posts.set(post.id,post)
 const ranked=[...posts.values()].sort((a,b)=>b.views-a.views).slice(0,10)
 if(!resumeAt&&!feed.querySelector('iframe')&&ranked.some((p,i)=>p.id!==fallback[i].id||p.views!==fallback[i].views))carousel(ranked)
}).catch(()=>{/* Local covers remain available offline. */})
$('order').onsubmit=async e=>{
 e.preventDefault()
 const button=e.target.querySelector('button'),msg=$('receipt')
 if(busy||ordered)return
 if(!heads.length||!portrait||!$('kid').value.trim()){msg.textContent='Enter a first name in Step 1.';$('kid').focus();$('kid').placeholder='First name required';return}

 if(mode()==='deliver'&&!choice){msg.textContent='Check shipping, then choose a delivery service.';return}
 lock(true)
 try{
 const r=await fetch('/api/order',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:$('email').value.trim(),mode:mode(),shipping:choice})})
 const result=await r.json()
 if(!r.ok||!result.saved||!result.id||!result.studio)throw Error()
 ordered=true
 $('shipping').hidden=true
 $('demo').hidden=true
 $('explain').textContent='Request received! Choose 5–10 photos, one per adventure.'
 $('elfNote').textContent='Request received! Tap + to add your own elf.'
 document.querySelector('.hero').hidden=true
 lock(false)
 $('make').onclick=()=>{
  if(busy||photos.length<5)return
  if(!$('kid').value.trim())return $('kid').focus()
  if($('honor').value==='custom'&&!$('ownHonor').value.trim())return $('ownHonor').focus()
  $('demo').remove()
  $('studio').innerHTML=result.studio
  $('builder').hidden=true
  $('studio').hidden=false
  $('studio').scrollIntoView()
  load()
 }
 if(requested==='award'){
  $('honor').value='custom'
  $('honor').onchange()
 }
 const target=$(requested==='award'?'ownHonor':requested==='elf'?'choose':'pick')
 target.scrollIntoView({block:'center'})
 target.focus({preventScroll:true})
 }catch{msg.textContent='Request not saved. Please retry on colorelves.com.';lock(false);return}
 async function load(){
  try{
   if(!window.jspdf)await new Promise((resolve,reject)=>{
    const lib=document.createElement('script');lib.src='pdf.js';lib.onload=resolve;lib.onerror=reject;document.head.append(lib)
   })
   const {openStudio}=await import('./render.mjs?v=24')
   openStudio()
  }catch{
   const retry=document.createElement('button')
   retry.textContent='Request saved. Retry loading previews'
   retry.onclick=()=>{retry.remove();load()}
   $('studio').prepend(retry)
  }
 }
}
