const names=new Intl.DisplayNames('en',{type:'region'}),usd=n=>'$'+Number(n).toFixed(2)
const country=$('country'),state=$('state'),zip=$('zip'),rates=$('rates')
countries.sort((a,b)=>names.of(a).localeCompare(names.of(b))).forEach(c=>country.add(new Option(names.of(c),c)))
country.value='US'
let version=0,choice=null
function reset(){
 version++;choice=null;$('total').textContent='';rates.replaceChildren()
 $('region').hidden=!(state.required=regions.includes(country.value))
 zip.required=true
 zip.placeholder=country.value==='US'?'10001':zip.required?'Postal code':'Optional'
 state.placeholder=country.value==='US'?'NY':'Region code'
}
country.onchange=()=>{zip.value=state.value='';reset()}
$('lookup').oninput=reset;reset()
function row(parent,title,o,live){
 let d=document.createElement('div'),total=document.createElement('strong'),sub=document.createElement('small')
 if(live)d.className='rate'
 total.textContent=usd(29.99+Number(o.cost_excl_tax))
 sub.textContent='$29.99 + '+usd(o.cost_excl_tax)+' shipping · '+(live?'Lulu arrival ':'')+o.min_delivery_date+' – '+o.max_delivery_date
 if(live){let radio=document.createElement('input');radio.type='radio';radio.name='service';radio.setAttribute('aria-label',title);d.append(radio,total,title,sub);d.onclick=()=>{radio.checked=true;choice={service:title,postcode:zip.value,country:country.value,state:state.value,cost:o.cost_excl_tax};$('total').textContent='Estimated total '+total.textContent+' USD before tax'}}
 else d.append(title+' · '+total.textContent,document.createElement('br'),sub)
 parent.append(d)
}
for(let [key,o] of Object.entries(examples)){
 let [c,s,z]=key.split(' ');row($('examples'),names.of(c)+' '+z,o,false)
}
$('lookup').onsubmit=async e=>{
 e.preventDefault()
 let v=++version
 rates.textContent='Checking Lulu delivery options…'
 try{
 let address={country:country.value,...state.required&&{state:state.value.trim().toUpperCase()},...zip.value&&{postcode:zip.value.trim().toUpperCase()}}
 let r=location.hostname.endsWith('.github.io')?await fetch('https://api.lulu.com/shipping-options/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({currency:'USD',line_items:[{quantity:1,page_count:24,pod_package_id:'0850X1100.BW.STD.SS.060UW444.GXX'}],shipping_address:address})}):await fetch('/api/shipping',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({country:country.value,state:state.required?state.value.trim().toUpperCase():'',postcode:zip.value.trim().toUpperCase()})})
 if(!r.ok&&r.status!==400)throw Error()
 let options=r.ok?(await r.json()).filter(o=>!o.business_only&&o.currency==='USD'&&o.is_active!==false&&o.cost_excl_tax!=null&&o.min_delivery_date&&o.max_delivery_date):[]
 if(v!==version)return
 rates.textContent=options.length?'Estimated total in USD before tax · if sent to print today':'No quote available. Check your postal and region codes or try another destination.'
 options.sort((a,b)=>a.cost_excl_tax-b.cost_excl_tax).forEach(o=>row(rates,o.carrier_service_name||o.level,o,true))
 }catch{if(v===version)rates.textContent='Live rates unavailable. Please retry or view the dated examples below.'}
}
const mode=()=>document.querySelector('input[name=mode]:checked').value
for(const radio of document.querySelectorAll('input[name=mode]'))radio.onchange=()=>{
 reset();$('receipt').textContent='';$('delivery').hidden=mode()==='print'
 if(mode()==='print')$('total').textContent='Self print · $24.99 USD · No shipping'
}
const fallback=['7722292207809465614','7721809566236790030','7721461637634444574','7721125577255587086','7720791622165794062','7720749569721584910']
function carousel(ids){
 const feed=$('feed')
 for(const post of ids){
  const id=post.id||post
  const card=document.createElement('article'),frame=document.createElement('iframe'),a=document.createElement('a')
  frame.src='https://www.tiktok.com/player/v1/'+id+'?autoplay=0&controls=1&rel=0'
  frame.title='Elf idea '+(feed.children.length+1);frame.loading='lazy';frame.allowFullscreen=true
  a.href='https://www.tiktok.com/@elfontheshelf/video/'+id
  a.target='_blank';a.rel='noopener';a.textContent='Open in TikTok ↗'
  const cover=document.createElement('button')
  cover.className='cover';cover.textContent='▶ Play video'
  const placeholder=()=>{
   const pic=new Image();pic.src='adventures/'+String(feedIndex+1).padStart(2,'0')+'.webp'
   pic.alt='Color Elves illustration for TikTok link';cover.prepend(pic)
   const tag=document.createElement('small');tag.textContent='Color Elves sample cover';tag.className='tag';cover.append(tag)
  }
  const feedIndex=feed.children.length
  if(post.poster){
   const img=new Image();img.alt='TikTok preview from @elfontheshelf';img.referrerPolicy='no-referrer'
   img.loading='lazy';img.src=post.poster;img.onerror=()=>{img.remove();placeholder()};cover.prepend(img)
  }else placeholder()
  cover.onclick=()=>{
   for(const other of feed.querySelectorAll('iframe'))other.replaceWith(other.cover)
   frame.cover=cover;frame.allow='autoplay; fullscreen';frame.src=frame.src.replace('autoplay=0','autoplay=1')
   cover.replaceWith(frame)
  }
  card.append(cover,a);feed.append(card)
 }
 function move(direction){
  let end=feed.scrollWidth-feed.clientWidth
  let left=feed.scrollLeft+direction*(feed.firstChild.offsetWidth+14)
  if(direction>0&&feed.scrollLeft>=end-2)left=0
  if(direction<0&&feed.scrollLeft<=2)left=end
  feed.scrollTo({left,behavior:'smooth'})
 }
 $('back').onclick=()=>move(-1);$('forward').onclick=()=>move(1)
}
fetch('/api/tiktok?covers=2',{signal:AbortSignal.timeout(6000)}).then(r=>r.json()).then(ids=>carousel(Array.isArray(ids)&&ids.length?ids:fallback)).catch(()=>carousel(fallback))
$('order').onsubmit=async e=>{
 e.preventDefault()
 const button=e.target.querySelector('button'),msg=$('receipt')
 if(!portrait||!$('kid').value.trim()){msg.textContent='Add a full-body elf photo and a name in Step 1.';return}
 if(sample||photos.length<5){msg.textContent='Add your own 5–10 photos in Step 2.';return}
 if(mode()==='deliver'&&!choice){msg.textContent='Check shipping, then choose a delivery service.';return}
 button.disabled=true
 try{
 const r=await fetch('/api/order',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:$('email').value.trim(),mode:mode(),shipping:choice})})
 const result=await r.json()
 if(!r.ok||!result.saved)throw Error()
 msg.textContent='Request received · '+result.id.slice(0,8)+'. No charge or email sent. Save your video and PDF above.'
 }catch{msg.textContent='Request not saved. Please retry at colorelves.com.';button.disabled=false}
}
