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
 clearTimeout(timer);version++;choice=null;$('lookup').querySelector('button[type=submit]').hidden=true;updatePrice();rates.replaceChildren()
}
function schedule(){
 reset();infer()
 const z=zip.value.trim()
 if(!$('shippingFields').hidden&&z.length>=2)
 timer=setTimeout(()=>$('lookup').requestSubmit(),800)
}
function giftQuantity(){return Number($('giftCount').value)}
function setGiftQuantity(n){
 $('giftCount').value=String(n)
 $('minusGift').disabled=n===1
 $('plusGift').disabled=n===2
}
function refreshQuote(){
 reset()
 if(zip.value.trim())timer=setTimeout(()=>$('lookup').requestSubmit(),500)
}
state.oninput=refreshQuote
$('minusGift').onclick=()=>{setGiftQuantity(1);refreshQuote()}
$('plusGift').onclick=()=>{setGiftQuantity(2);refreshQuote()}
zip.oninput=schedule
country.onchange=()=>{manual=true;schedule()}
infer()
fetch('/api/locale').then(r=>r.json()).then(data=>{
 if(!manual&&!zip.value&&countries.includes(data.country)){home=data.country;infer()}
}).catch(()=>{})
// Delivery estimates are calendar dates, independent of the shopper's time zone.
function deliveryWindow(first,last){
 const label=date=>{
  const [year,month,day]=date.split('-')
  return {year,month,day:Number(day),short:'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[month-1]+' '+Number(day)}
 }
 const a=label(first),b=label(last)
 if(a.year!==b.year)return a.short+', '+a.year+' – '+b.short+', '+b.year
 if(a.month!==b.month)return a.short+' – '+b.short+', '+b.year
 return a.short+(a.day===b.day?'':'–'+b.day)+', '+b.year
}
function row(parent,service,o,live,best){
 const title=best?'Best shipping option':service
 let d=document.createElement('div'),total=document.createElement('strong'),sub=document.createElement('small')
 if(live)d.className='rate'
 const pair=giftQuantity()===2
 total.textContent=pair?'$51.98':usd(25.99+Number(o.cost_excl_tax))
 sub.textContent=(pair?'2 × $25.99 · Free standard shipping':'$25.99 + '+usd(o.cost_excl_tax)+' shipping')
 const eta=document.createElement('small')
 eta.textContent='Estimated delivery '+deliveryWindow(o.min_delivery_date,o.max_delivery_date)
 eta.style.color='var(--green, #16493e)'
 eta.style.display='block'
 if(live){let radio=document.createElement('input');radio.type='radio';radio.name='service';radio.setAttribute('aria-label',title);d.append(radio,total,title,sub,eta);d.onclick=event=>{if(event.isTrusted)window.ceEvent?.('shipping_changed','deliver');radio.checked=true;choice={service,postcode:zip.value,country:country.value,state:state.value,quantity:pair?2:1,cost:pair?0:o.cost_excl_tax};updatePrice()}}
 else d.append(title+' · '+total.textContent,document.createElement('br'),sub,eta)
 parent.append(d)
}
$('lookup').onsubmit=async e=>{
 e.preventDefault()
 clearTimeout(timer)
 if(mode()!=='deliver'||$('shippingFields').hidden)return
 const z=zip.value.trim().toUpperCase()
 if(!/^[A-Z0-9 -]{2,14}$/.test(z)||country.value==='US'&&!/^\d{5}(-?\d{4})?$/.test(z)){
 window.ceEvent?.('zip_invalid','deliver')
 rates.textContent='Check your postal code or change the destination.';return
 }
 if(regions.includes(country.value)&&!state.value.trim()){
 window.ceEvent?.('region_required','deliver')
 $('change').open=true;rates.textContent='We couldn’t match this postcode. Check the destination and add your region code.';return
 }
 let v=++version
 choice=null
 updatePrice()
 $('lookup').querySelector('button[type=submit]').hidden=true
 rates.textContent='Checking delivery options…'
 try{
 const body={country:country.value,state:state.value.trim().toUpperCase(),postcode:z,quantity:giftQuantity()}
 window.ceEvent?.('quote_requested','deliver')
 const r=await fetch('/api/shipping',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 if(!r.ok&&r.status!==400)throw Error()
 let options=r.ok?(await r.json()).filter(o=>!o.business_only&&o.currency==='USD'&&o.is_active!==false&&o.cost_excl_tax!=null&&o.min_delivery_date&&o.max_delivery_date):[]
 if(v!==version)return;rates.replaceChildren()
 window.ceEvent?.(options.length?'quote_shown':'quote_empty','deliver')
 rates.textContent=options.length?'':'No quote available. Check your postcode or change the destination.'
 options.sort((a,b)=>a.cost_excl_tax-b.cost_excl_tax).slice(0,body.quantity===2?1:options.length).forEach((o,i)=>row(rates,o.carrier_service_name||o.level,o,true,i===0))
 const cards=[...rates.querySelectorAll('.rate')]
 if(cards.length){
  cards[0].click()
  $('lookup').querySelector('button[type=submit]').hidden=true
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
 }catch{if(v===version){window.ceEvent?.('quote_failed','deliver');rates.textContent='Live rates unavailable. Please retry.'}}
 finally{if(v===version)$('lookup').querySelector('button[type=submit]').hidden=!!choice}
}
const mode=()=>document.querySelector('input[name=mode]:checked').value
function updatePrice(){
 const digital=mode()==='print'
 const shipping=!$('shippingFields').hidden
 $('deliveryNext').hidden=digital||shipping
 $('buyGift').hidden=!digital&&(!shipping||!choice)
 const nextButton=$('deliveryNext').hidden?$('buyGift'):$('deliveryNext')
 if(nextButton.previousElementSibling!==$('editorNote'))nextButton.before($('editorNote'))
 $('editorNote').hidden=nextButton.hidden
 $('shipLabel').textContent='Plus shipping'
 const amount=digital?'$9.99':giftQuantity()===2?'$51.98':usd(25.99+Number(choice?.cost||0))
 $('buyGift').textContent=(digital?'Create my gift':'Continue to checkout')+' — '+amount+' →'
}
function closeShipping(){
 $('shippingFields').hidden=true
 $('deliveryNext').setAttribute('aria-expanded','false')
 $('receipt').textContent=''
 setGiftQuantity(1)
 reset()
}
$('deliveryNext').onclick=()=>{
 if(mode()!=='deliver')return
 $('shippingFields').hidden=false
 $('deliveryNext').setAttribute('aria-expanded','true')
 window.ceEvent?.('delivery_opened','deliver')
 schedule()
 zip.focus({preventScroll:true})
 $('shippingFields').scrollIntoView({block:'center'})
}
for(const radio of document.querySelectorAll('input[name=mode]'))radio.onchange=closeShipping
closeShipping()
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
