const names=new Intl.DisplayNames('en',{type:'region'}),usd=n=>'$'+Number(n).toFixed(2)
const country=$('country'),state=$('state'),zip=$('zip'),rates=$('rates')
countries.sort((a,b)=>names.of(a).localeCompare(names.of(b))).forEach(c=>country.add(new Option(names.of(c),c)))
country.value='US'
let version=0
function reset(){
 version++;rates.replaceChildren()
 $('region').hidden=!(state.required=regions.includes(country.value))
 zip.required=!['AE','HK','MO','QA','PA','JM','BS','AG','BZ','DM','FJ','GD','GY','KN','LC','SR','TO','VU','ZW'].includes(country.value)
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
 if(live)d.append(total,title,sub)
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
const video=document.querySelector('dialog video')
$('play').onclick=()=>{$('player').showModal();video.play()}
$('close').onclick=()=>$('player').close()
$('player').onclose=()=>video.pause()
