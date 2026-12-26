;(()=>{
 const input=$('tryPhoto'),status=$('tryStatus'),bar=$('tryBar'),result=$('tryResult')
 const motion=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches
 const pause=ms=>new Promise(done=>setTimeout(done,ms))
 function burst(){
  const host=$('tryBurst')
  if(!motion()||!host.animate)return
  for(let i=0;i<48;i++){
   const bit=document.createElement('i'),x=Math.random()*100
   bit.textContent=['✦','✿','❄','•'][i%4]
   bit.style.cssText='left:'+x+'%;color:'+['#ffcf73','#ff9882','#fff9db','#96d9b3'][i%4]
   host.append(bit)
   bit.animate([{transform:'translateY(-30px)'},{transform:'translate('+((Math.random()-.5)*100)+'px,460px) rotate(410deg)',opacity:0}],
    {duration:1400+Math.random()*900,delay:Math.random()*420,fill:'both'}).onfinish=()=>bit.remove()
  }
 }
 async function jpeg(file){
  if(file.size>25*1024*1024||file.type==='image/svg+xml')throw Error()
  const url=URL.createObjectURL(file)
  try{
   const img=new Image()
   img.src=url
   await img.decode()
   const scale=Math.min(1,1280/Math.max(img.width,img.height))
   const c=canvas(Math.round(img.width*scale),Math.round(img.height*scale))
   if(Math.min(c.width,c.height)<96)throw Error()
   const g=c.getContext('2d')
   g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height)
   const blob=await new Promise(done=>c.toBlob(done,'image/jpeg',.87))
   if(!blob||blob.size>1500000)throw Error()
   return blob
  }finally{URL.revokeObjectURL(url)}
 }
 const wipe=$('wipe')
 wipe.onclick=()=>{wipe.dataset.view=wipe.dataset.view==='page'?'photo':'page'}
 $('tryLink').onclick=()=>{
  if(input.disabled)$('tryBox').scrollIntoView()
  else input.click()
 }
 let source
 window.saveTrial=async id=>{
  try{
   sessionStorage.removeItem('trialSource')
   if(!id||!source||!$('keepPhoto').checked)return
   const data=await new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(reader.result)
    reader.onerror=reject
    reader.readAsDataURL(source)
   })
   sessionStorage.setItem('trialSource',JSON.stringify({id,data,expires:Date.now()+3600000}))
  }catch{}
 }
 let pending=false
 const metric=event=>window.ceEvent?.(event)
 input.addEventListener('cancel',()=>metric('picker_cancelled'))
 window.addEventListener('pagehide',()=>{if(pending)metric('trial_exit')})
 input.onclick=()=>window.ceEvent?.('preview_clicked')
 input.onchange=async()=>{
  const file=input.files[0]
  if(!file||input.disabled)return
  $('tryBox').hidden=false
  metric('photo_selected')
  pending=true
  const slow=setTimeout(()=>metric('trial_slow'),15000)
  input.value='';input.disabled=true
  $('tryStart').hidden=true;$('tryLoading').hidden=false
  status.textContent='Preparing your photo…'
  bar.style.width='6%'
  $('tryBox').scrollIntoView({block:'start'})
  let timer,code=0,sent=false
  try{
   const body=await jpeg(file)
   sent=true
   metric('preview_submitted')
   status.textContent='Drawing your elf’s adventure…'
   const start=Date.now()
   timer=setInterval(()=>{bar.style.width=(12+79*(1-Math.exp((start-Date.now())/24000)))+'%'},400)
   const r=await fetch('/api/free-preview',{method:'POST',body,credentials:'omit',referrerPolicy:'origin'})
   code=r.status
   if(!r.ok||r.headers.get('Content-Type')!=='image/jpeg')throw Error()
   metric('preview_received')
   const img=$('tryCanvas')
   img.src=URL.createObjectURL(await r.blob())
   await img.decode()
   clearInterval(timer)
   bar.style.width='100%'
   status.textContent='Look who’s ready to color!'
   if(motion())await pause(450)
   burst()
   if(motion())await pause(300)
   $('tryLoading').hidden=true
   source=body
   result.hidden=false
   $('tryLink').textContent='View my coloring page →'
   $('tryCanvas').scrollIntoView({block:'start'})
   if(motion()&&result.animate)result.animate([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none'}],{duration:520})
   window.ceEvent?.('preview_ready')
  }catch{
   clearInterval(timer)
   $('tryLoading').hidden=true
   $('tryStart').hidden=code===409
   input.disabled=false
   status.textContent=!sent?'Choose a clear JPG or PNG under 25 MB.':code===409?'Today’s free previews have been used up for this network or studio. Try again tomorrow.':code===429?'Our illustrator is busy. Please try again in a minute.':code===424?'We couldn’t draw this photo. Try a different elf photo tomorrow.':'The preview didn’t arrive. Please try again later.'
   metric('preview_failed')
   metric(!sent||code===413?'trial_file_error':code===409?'trial_limit':code===429?'trial_busy':code===424?'trial_rejected':!code?'trial_network':code===200?'trial_display':'trial_service')
  }finally{pending=false;clearTimeout(slow)}
 }
 $('tryContinue').onclick=()=>{
  if(busy||ordered)return
  metric('preview_continue')
  const digital=document.querySelector('[name=mode][value=print]')
  if(digital.checked)window.ceEvent?.('product_selected','print')
  else digital.click()
  requested='files'
  $('order').requestSubmit()
 }
 $('tryPrint').onclick=()=>{
  if(busy||ordered)return
  metric('preview_continue')
  document.querySelector('[name=mode][value=deliver]').click()
  orderFirst('files')
 }
})()
