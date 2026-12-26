const query=new URLSearchParams(location.search)
const admin=query.has('admin')
const offset=Number(query.get('offset')||0)
const suffix=offset?'&offset='+offset:''
const hardcopy=admin&&query.get('mode')==='deliver'
const queueFilter=hardcopy&&['ready','address'].includes(query.get('queue'))?'&queue='+query.get('queue'):''
const hub=admin?'/?admin'+(hardcopy?'&mode=deliver'+queueFilter:''):'/?orders'
const records=new WeakMap(),captions=new WeakMap()
let selectedVoice=false,voice=0,voiceEnabled=false,active,order,writing=Promise.resolve(),saveTimer,detail=56,pronounce='',changed=false,revision=0
const panel=$('account')
function element(tag,text,parent=panel){
 const el=document.createElement(tag)
 el.textContent=text;parent.append(el);return el
}
function action(parent,text,fn){
 const el=element('button',text,parent)
 el.onclick=async()=>{
  el.disabled=true
  try{await fn()}catch(err){alert(err.message)}finally{el.disabled=false}
 }
 return el
}
async function call(path,b,raw=false){
 const headers={}
 if(admin)headers.Authorization='Bearer '+sessionStorage.staff
 if(b&&!(b instanceof Blob))headers['Content-Type']='application/json'
 const r=await fetch('/api/'+path,{method:b?'POST':'GET',headers,body:b instanceof Blob?b:JSON.stringify(b),cache:'no-store'})
 if(!r.ok){
  const error=new Error((await r.json().catch(()=>({}))).error||'Please retry.')
  error.code=r.status;throw error
 }
 return raw?r.blob():r.json()
}
const scope=(g=active)=>'?order='+g.oid+'&gift='+g.id
const file=(oid,id)=>'file?order='+oid+'&id='+id
function initial(){
 return {name:$('kid').value.trim(),theme,face:Math.max(0,heads.indexOf(portrait)),award:$('honor').selectedIndex,custom:$('ownHonor').value,detail,pronounce,voice,selectedVoice,photos:[],portrait:''}
}
$('order').onsubmit=async e=>{
 e.preventDefault()
 if(busy||ordered)return
 window.ceEvent?.('checkout_clicked',mode())
 if(mode()==='deliver'&&!choice){window.ceEvent?.('checkout_missing_quote',mode());$('receipt').textContent='Check your shipping quote first.';return}
 lock(true)
 try{
  try{sessionStorage.intent=requested}catch{}
  $('quickError').textContent=''
  const {url,orderId}=await call('checkout',{mode:mode(),qty:giftQuantity(),shipping:choice,visit:window.ceVisit,draft:initial()})
  try{if(window.ceVisit)sessionStorage.setItem("ceStripe",JSON.stringify({id:window.ceVisit.id,mode:mode()}))}catch{}
  window.ceEvent?.('stripe_redirect_requested',mode())
  await window.saveTrial?.(orderId)
  location.assign(url)
 }catch(error){$('quickError').textContent=error.message;window.ceEvent?.('checkout_failed',mode());window.ceEvent?.(!error.code?'checkout_network_error':error.code>=500?'checkout_service_error':'checkout_validation_error',mode());$('receipt').textContent=error.message;lock(false);setGiftQuantity(giftQuantity())}
}
function accountPage(){
 for(const x of document.querySelectorAll('#firstLook,#tryBox,.hero,#builder,#faq,#ideas'))x.hidden=true
 document.querySelector('nav a[href="#faq"]')?.setAttribute('href','/#faq')
 document.querySelector('.offer').href='/#shipping'
 document.querySelector('nav a').href='/?orders&list'
 panel.hidden=false;panel.replaceChildren()
}
function login(){
 accountPage()
 element('h2',admin?'Team access':'My orders')
 element('p',admin?'Use your private staff key.':'Enter the email you used at checkout. We’ll send a one-time link.')
 const input=element('input','');input.type=admin?'password':'email';input.placeholder=admin?'Staff key':'Email address'
 action(panel,admin?'Open dashboard':'Send sign-in link',async()=>{
  if(admin){sessionStorage.staff=input.value;location.reload();return}
  await call('login',{email:input.value})
  panel.replaceChildren();element('p','If you have an active order, check your inbox. The link lasts 15 minutes.')
 }).className='cta'
}
function download(parent,o,id,label,filename){
 action(parent,label,async()=>{
  const data=await call(file(o.id,id),undefined,true)
  const link=document.createElement('a')
  link.href=URL.createObjectURL(data);link.download=filename;link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),60000)
 })
}
function moment(title,message){
 accountPage()
 panel.className='occasion'
 element('span','✦  ColorElves  ✦').className='script'
 element('h2',title)
 element('p',message)
 window.scrollTo(0,0)
}
function artwork(){
 const pair=element('div','')
 pair.className='keepsakes'
 for(const id of ['jacket','diploma']){
  const original=$(id),copy=original.cloneNode(false)
  copy.removeAttribute('id')
  copy.setAttribute('aria-label',id==='jacket'?'Personalized cover':'Award certificate')
  copy.getContext('2d').drawImage(original,0,0)
  pair.append(copy)
 }
}
async function prefill(o,g){
 order=o;active=g
 const d=g.draft
 await artReady
 if(!heads.length)throw Error('Cover artwork unavailable. Reload to try again.')
 document.querySelector('[name=mode][value='+o.mode+']').checked=true
 $('kid').value=d.name;theme=d.theme;detail=d.detail;pronounce=d.pronounce;voice=d.voice||0;selectedVoice=!!d.selectedVoice
 $('honor').selectedIndex=d.award;$('ownHonor').value=d.custom
 $('ownHonor').hidden=$('honor').value!=='custom'
 useFace(d.portrait?await restore(d.portrait):heads[d.face],!!d.portrait)
}
let currentPhoto
function showPhoto(i){
 $('dayTitle').textContent='Day '+(i+1)+' · Your story'
 currentPhoto=photos[i]
 const left=document.createElement('div'),right=document.createElement('div')
 left.className='story';right.className='drawing'
 const heading=element('strong','',left)
 setChapter(left,heading,i)
 element('span','A story about the photo on the right will appear here.',left).id='photoText'
 right.append(currentPhoto)
 element('span','Page order only · Prints as a coloring page',right).className='watermark'
 $('photoBook').replaceChildren(left,right)

}
async function draftStories(){
 const todo=photos.filter(p=>!captions.get(p)?.trim())
 async function next(){
  while(todo.length){
   const p=todo.shift()
   try{
    const k=Math.min(1,512/Math.max(p.width,p.height))
    const mini=canvas(Math.max(1,p.width*k),Math.max(1,p.height*k))
    mini.getContext('2d').drawImage(p,0,0,mini.width,mini.height)
    const body=await new Promise(r=>mini.toBlob(r,'image/jpeg',.72))
    const r=await fetch('/api/caption'+scope(),{method:'POST',body,signal:AbortSignal.timeout(35000)})
    if(!r.ok)continue
    const result=await r.json()
    if(result.caption?.trim())captions.set(p,result.caption)
   }catch{ /* Keep completed pages for a retry. */ }
  }
 }
 await Promise.all([next(),next()])
}
function updateMake(){
 $('make').disabled=busy||!selectedVoice||photos.length<3
}
function orderLink(){
 const link=element('a','← See all orders')
 link.className='orderLink'
 link.href=hub+'&list'+suffix
 link.onclick=async e=>{
  if(!ordered)return
  e.preventDefault()
  if(busy)return
  try{await flush();location.assign(link.href)}catch(err){alert(err.message)}
 }
 panel.prepend(link)
}
function questionLink(parent,o){
 const link=element('a','Got question?',parent)
 link.className='orderQuestion'
 link.href='/contact.html?order='+encodeURIComponent(o.id)
}
function proofReader(o,spreads,cover,review,onPage){
 const pages=[cover,...spreads,null],last=pages.length-1
 const row=element('div','')
 row.className='proofControls'
 const prev=element('button','‹',row);prev.onclick=()=>turn(-1)
 const viewer=element('div','',row)
 viewer.className=review?'proofBook review':'proofBook'
 const next=element('button','›',row);next.onclick=()=>turn(1)
 prev.setAttribute('aria-label','Previous spread');next.setAttribute('aria-label','Next spread')
 const status=element('span','',row)
 status.setAttribute('role','status')
 const cache=new Map()
 let index=0,busy=false,start
 prev.disabled=true
 function load(i){
  if(i<0||i>last)return
  if(!cache.has(i)){
   const spread=document.createElement('div')
   spread.className='bookSpread'
   if(i===last){
    spread.classList.add('closedBook','endPaper')
    element('img','',spread).src='/mark.webp'
    element('strong','The End',spread)
    element('span','✦  ColorElves  ✦',spread)
    cache.set(i,Promise.resolve(spread))
    return cache.get(i)
   }
   if(!i)spread.classList.add('closedBook')
   else if(o.mode==='deliver'&&spreads.length===17)spread.classList.add('paperTrim')
   const images=[].concat(pages[i]).map((id,k)=>{
    if(!id&&i===0){
     const source=$('jacket'),canvas=element('canvas','',spread)
     canvas.width=source.width;canvas.height=source.height
     canvas.getContext('2d').drawImage(source,0,0)
     return
    }
    if(!id){element('div','',spread).style.width='50%';return}
    const img=element('img','',spread)
    img.alt=spread.classList.contains('paperTrim')?'Page '+(2*i-2+k):i?(k?'Coloring page ':'Story spread ')+i:'Book cover'
    img.src=id.startsWith('/activities/')?id:'/api/'+file(o.id,id)
    return img.decode()
   })
   cache.set(i,Promise.all(images).then(()=>spread).catch(()=>{cache.delete(i);return null}))
  }
  return cache.get(i)
 }
 async function turn(dir){
  if(busy)return
  busy=true
  const old=viewer.firstElementChild,target=old?index+dir:index
  if(target<0||target>last){busy=false;return}
  const fresh=await load(target)
  try{
   if(!fresh){
    status.textContent='Page unavailable. Tap an arrow to try again.'
    status.className='pageError'
    return
   }
   status.className=''
   viewer.append(fresh)
   if(old&&old!==fresh&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    if(old.children.length===2&&fresh.children.length===2){
     const front=old.children[dir>0?1:0],back=fresh.children[dir>0?0:1]
     old.children[dir>0?0:1].style.zIndex=1
     front.style.zIndex=back.style.zIndex=2
     const flat={transform:'perspective(1050px) rotateY(0deg)',filter:'brightness(1)'}
     const edge=d=>({transform:'perspective(1050px) rotateY('+d*90+'deg)',filter:'brightness(.76)'})
     const a=front.animate([flat,edge(-dir)],{duration:220,easing:'ease-in',fill:'forwards'})
     const b=back.animate([edge(dir),flat],{duration:220,delay:220,easing:'ease-out',fill:'backwards'})
     await Promise.allSettled([a.finished,b.finished])
     a.cancel();b.cancel()
     for(const img of [...old.children,...fresh.children])img.style.zIndex=''
    }else await fresh.animate([{opacity:0},{opacity:1}],250).finished
   }
   if(old!==fresh)old?.remove()
   index=target
   onPage?.(index===last?null:fresh.querySelector("img:last-child"),index)
   prev.disabled=index===0;next.disabled=index===last
   status.textContent=index===0?'Front cover':index===last?'Back cover':spreads.length===17?'Pages '+Math.max(1,index*2-2)+'–'+Math.min(32,index*2-1):'Day '+index+' of '+spreads.length
   for(const i of cache.keys())if(![index,index-1,index+1].includes(i))cache.delete(i)
   load(index-1);load(index+1)
  }finally{busy=false}
 }
 let swiped=false
 viewer.onclick=e=>{
  if(swiped)return
  const box=viewer.getBoundingClientRect()
  turn(index===0?1:index===last?-1:e.clientX<box.left+box.width/2?-1:1)
 }
 viewer.ontouchstart=e=>{
  swiped=false
  start=e.touches.length===1?e.touches[0]:null
 }
 viewer.ontouchcancel=()=>{start=null}
 viewer.ontouchend=e=>{
  if(!start)return
  const end=e.changedTouches[0],dx=start.clientX-end.clientX
  if(Math.abs(dx)>Math.max(28,Math.abs(start.clientY-end.clientY))){
   swiped=true;turn(Math.sign(dx))
   setTimeout(()=>swiped=false,400)
  }
  start=null
 }
 turn(0)
}
function reviewGift(o,g){
 const leaves=g.files.interior
 const pages=leaves?[ [null,leaves[0]],...Array.from({length:15},(_,i)=>leaves.slice(2*i+1,2*i+3)),[leaves[31],null] ]:g.files.spreads||[]
 const ready=['approved','shipped'].includes(g.state),digital=ready&&o.mode==='print'
 let tools
 if(pages.length)proofReader(o,pages,g.files.cover,!ready,(image,i)=>{
  if(!digital)return
  tools.replaceChildren()
  if(image)mediaSave(tools,i?'Page-'+i+'.jpg':'Cover.jpg',()=>image.src)
  pdfTools(tools,o,g,'book','ColorElves.pdf')
 })
 else element('p','This older draft needs a fresh preview. Please contact us below.')
 if(digital){
  tools=assetTools()
  pdfTools(tools,o,g,'book','ColorElves.pdf')
 }
 element('h3','Your Elf goodbye video')
 const video=element('video','')
 video.playsInline=true;video.controls=true;video.preload='metadata';video.controlsList?.add('nodownload')
 const preview='/forest-gift-'+(g.draft.face+1)+'.mp4'
 if(g.files.sample){
  const track=document.createElement('track')
  Object.assign(track,{kind:'captions',label:'English',srclang:'en',src:'/forest.vtt',default:true})
  video.append(track)
 }
 video.src=g.files.sample?preview:'/api/'+file(o.id,g.files.movie)
 if(ready&&g.files.movie)mediaSave(assetTools(),'Elf.mp4',()=>video.src)
 if(!g.files.sample)element('small','Narrated with an AI-generated voice.')
 if(g.files.sample)element('small','Sandbox sample · AI voice with no personalized greeting. Video downloads are unavailable in this demo.')
 element('h3','Your certificate')
 const award=element('img','')
 award.className='awardPreview';award.alt='Personalized award certificate'
 award.src=$('diploma').toDataURL('image/png')
 if(digital){
  const awardTools=assetTools()
  mediaSave(awardTools,'Award.png',()=>award.src)
  pdfTools(awardTools,o,g,'award','Award.pdf')
 }
 if(g.state!=='proof')return
 element('p',o.mode==='print'?'Confirm to unlock your digital files.':'Confirm to send your book to our print team.')
 if(pages.length)action(panel,"I’m happy with everything",async()=>{
  await call('confirm'+scope(g),{version:g.version});location.reload()
 }).className='cta'
 questionLink(panel,o)
}

async function statusPage(o,g){
 if(g.legacy){
  moment('Update your preview','Your photos and stories are saved. Reopen your draft to make a preview of every page.')
  orderLink()
  action(panel,'Reopen my draft',async()=>{
   await call('refresh'+scope(g),{version:g.version})
   location.replace('/?gift='+g.id+suffix)
  }).className='cta'
  return
 }
 const ready=['approved','shipped'].includes(g.state)&&(g.files?.movie||g.files?.sample)&&g.files.book&&g.files.award
 if(g.state==='proof'){
  moment('Your gift is ready!', 'A little holiday magic for '+g.draft.name+'.')
  panel.classList.add('unwrapped')
  orderLink()
  if(!g.files.stories){
   action(panel,'Reopen with new illustrations',async()=>{
    if(!confirm('Replace the old preview with a draft? Your photos and stories will be kept.'))return
    await call('refresh'+scope(g),{version:g.version})
    location.replace('/?gift='+g.id+suffix)
   })
  }
  const ribbon=element('div','')
  ribbon.className='ribbon'
  const open=action(panel,'Unwrap my gift →',async()=>{
   await prefill(o,g)
   ribbon.remove();open.remove()
   panel.classList.add('opened')
   panel.querySelector('p').textContent='Check every page and watch your video before confirming.'
   reviewGift(o,g)
  })
  open.className='cta'
  return
 }
 const draft=g.state==='draft'
 const review=['review','remaking'].includes(g.state)
 const who=g.draft.name||'your child'
 moment(ready?(o.mode==='print'?'Your gift is ready!':g.state==='shipped'?'Your book has shipped!':'Thank you for confirming!'):draft?'Let’s make it yours':review?'Your change is with our team':g.state==='delayed'?'Your gift is paused':'Your gift is in the works',
 ready&&o.mode==='deliver'?(g.state==='shipped'?'Tracking · '+g.tracking:'Your printed book order is with our print team. We’ll email you when it ships.'):ready?'A little Christmas magic for '+who+'. Your downloads are below.':draft?'Your choices are saved. Pick up where you left off.':review?'We’ll email you when your updated gift is ready.':g.state==='delayed'?'Your photos and stories are saved.':'We’re making your coloring book and elf video.')
 orderLink()

 if(['processing','delayed'].includes(g.state)){
  const total=g.draft.photos.length
  const bar=element('div','')
  bar.className='giftMeter'
  bar.setAttribute('role','progressbar');bar.setAttribute('aria-label','Gift progress')
  const fill=element('div','',bar)
  const stage=element('strong','')
  stage.setAttribute('role','status')
  const info=element('small','')
  const resume=action(panel,'Resume making my gift',async()=>{
   await call('resume'+scope(g),{version:g.version})
   location.reload()
  })
  const paused=g.state==='delayed'
  if(!paused)element('div','').className='festive'
  let target=10,started=performance.now(),intro=!paused&&!g.completed&&!matchMedia('(prefers-reduced-motion: reduce)').matches
  function display(percent){
   fill.style.width=percent+'%'
   bar.setAttribute('aria-valuenow',Math.round(percent))
  }
  function enter(t){
   const part=Math.min(1,Math.max(0,(t-started)/6500))
   display(part*10)
   if(part<1)requestAnimationFrame(enter)
   else{intro=false;fill.style.transition='width .8s ease';requestAnimationFrame(()=>display(target))}
  }
  function track(next){
   const done=next.completed||0
   target=10+80*done/total+(next.bookReady?5:0)
   if(!intro)display(target)
   stage.textContent=next.queued?'In line · '+done+' of '+total+' pages ready':paused?(done<total?'Paused at page '+(done+1)+'/'+total:'Book illustrated · Video pending'):done<total?'Illustrating page '+(done+1)+'/'+total:next.bookReady?'Finishing your elf video…':'Binding your coloring book…'
   resume.hidden=!next.canResume
   info.textContent=paused?(next.canResume?'Resume when you’re ready.':'Please contact us for help.') :next.canResume?'Taking longer than expected. Your progress is saved.':'You can close this page. We’ll email you when your gift is ready.'
  }
  track(g)
  if(intro)requestAnimationFrame(enter)
  else fill.style.transition='width .8s ease'
  panel.track=track
  panel.disconnected=()=>info.textContent='Checking your connection. We’ll try again shortly.'
 }
 await prefill(o,g)
 if(!ready&&g.draft.name)artwork()
 if(draft)action(panel,'Customize my gift →',()=>location.assign('/?gift='+g.id+suffix)).className='cta'
 if(ready){
  reviewGift(o,g)
  giftActions(o,g)
  element('small','Download by '+new Date(o.expires).toLocaleDateString())
  questionLink(panel,o)
 }
 if(o.status==='address_review')element('p','Your shipping address is under review.')
 if(!draft&&!ready)setTimeout(async function refresh(){
  try{
   const r=await call('orders?offset='+offset)
   const current=r.items.find(x=>x.id===o.id)
   const next=current?.gifts.find(x=>x.id===g.id)
   if(!next)return dashboard(r.items,r.more)
   if(next.state!==g.state||next.version!==g.version)return statusPage(current,next)
   if(next.state==="processing")panel.track?.(next)
  }catch(err){if(err.code===401)return login();panel.disconnected?.()}
  setTimeout(refresh,document.hidden?60000:10000+Math.random()*5000)
 },4000)
}
function downloads(card,o,g){
    if(admin&&g.files.interior){
     download(card,o,g.files.cover,'Front cover artwork','Front-cover.jpg')
     download(card,o,g.files.book,'32-page interior','Interior.pdf')
    }else if(admin||o.mode==='print')download(card,o,g.files.book,'Coloring book','ColorElves.pdf')
    if(admin||o.mode==='print')download(card,o,g.files.award,'Certificate','Award.pdf')
    if(g.files.movie)download(card,o,g.files.movie,'Video','Elf.mp4')
    if(o.mode==='print')element('a','Self-print Tutorial PDF',card).href='Self-print-Tutorial.pdf'
}
function iconButton(parent,label,fn,icon='download'){
 const paths={download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',share:'M12 16V3m-5 5 5 5M6 10H4v11h16V10h-2',email:'M2 5h20v14H2z M2 5l10 8L22 5'}
 const btn=action(parent,label,fn)
 btn.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[icon]+'"/></svg>')
 return btn
}
function saveBlob(data,name){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(data);link.download=name;link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}
async function giftBlob(url){
 const r=await fetch(url)
 if(!r.ok)throw Error('Please reload your order and try again.')
 return r.blob()
}
function mediaSave(parent,name,url){
 let prepared
 const btn=iconButton(parent,'Save',async()=>{
  if(!prepared){
   btn.lastChild.textContent='Preparing…'
   try{
    const blob=await giftBlob(url())
    prepared=new File([blob],name,{type:blob.type})
   }finally{btn.lastChild.textContent='Save'}
  }
  const data={files:[prepared]}
  if(navigator.share&&navigator.canShare?.(data)){
   if(navigator.userActivation?.isActive===false){
    btn.lastChild.textContent='Tap to save'
    return
   }
   try{await navigator.share(data);return}
   catch(err){if(err.name==='AbortError')return}
  }
  saveBlob(prepared,name)
 })
 btn.title='Save '+name
 return btn
}
function assetTools(){
 const tools=element('div','')
 tools.className='assetTools'
 return tools
}
function pdfTools(parent,o,g,key,name){
 iconButton(parent,'PDF',async()=>saveBlob(await call(file(o.id,g.files[key]),undefined,true),name)).setAttribute('aria-label','Download '+name)
 iconButton(parent,'Email',async()=>{
  const {url,expires}=await call('share'+scope(g),{key})
  const body='Here’s your ColorElves '+(key==='book'?'coloring book':'certificate')+'.\n'+url+'\n\nAnyone with this link can view this file until '+new Date(expires).toLocaleString()+'.'
  location.href='mailto:?subject='+encodeURIComponent('ColorElves · '+name)+'&body='+encodeURIComponent(body)
 },'email')
}
function giftActions(o,g){
 const bar=element('div','')
 bar.className='giftBar'
 const digital=o.mode==='print'
 if(digital||g.files.movie){
  const all=iconButton(bar,'Download all',async()=>{
   all.lastChild.textContent='Preparing…'
   try{
    const {zipSync}=await import('./gift-zip.mjs')
    const files={}
    async function add(name,url){
     const blob=await giftBlob(url)
     files[name]=new Uint8Array(await blob.arrayBuffer())
    }
    if(digital){
     await add('ColorElves.pdf','/api/'+file(o.id,g.files.book))
     await add('Award.pdf','/api/'+file(o.id,g.files.award))
     await add('Self-print-Tutorial.pdf','/Self-print-Tutorial.pdf')
    }
    if(g.files.movie)await add('Elf.mp4','/api/'+file(o.id,g.files.movie))
    saveBlob(new Blob([zipSync(files,{level:0})],{type:'application/zip'}),'ColorElves.zip')
   }finally{all.lastChild.textContent='Download all'}
  })
 }
 const share=iconButton(bar,'Share the app with a friend',async()=>{
  const url=new URL('/',location.origin).href
  if(navigator.share){
   try{await navigator.share({title:'ColorElves',text:'Turn your elf adventures into a coloring book!',url});return}
   catch(err){if(err.name==='AbortError')return}
  }
  try{
   await navigator.clipboard.writeText(url)
   share.lastChild.textContent='App link copied ✓'
   setTimeout(()=>share.lastChild.textContent='Share the app with a friend',2500)
  }catch{location.href='mailto:?subject=ColorElves&body='+encodeURIComponent(url)}
 },'share')
}
function dashboard(items,more,counts){
 accountPage()
 element('span',admin?'ColorElves team':'Welcome back').className='script'
 element('h2',admin?'Order queue':'My Elf Gifts')
 if(admin)element('a',hardcopy?'Show all orders':'Hard copy orders').href=hardcopy?'/?admin':'/?admin&mode=deliver'
 if(hardcopy&&counts){
  const nav=element('p','')
  for(const [key,label] of [['total','All hard copies'],['ready','Ready for review'],['address','Address issues']]){
   const tail=key==='total'?'':'&queue='+key
   const link=element(tail===queueFilter?'strong':'a',label+' ('+counts[key]+')',nav)
   if(tail!==queueFilter)link.href='/?admin&mode=deliver'+tail
   if(key!=='address')nav.append(' · ')
  }
  element('small','Manual review only. Checking costs does not send books to print.')
 }
 if(!items.length)element('p','No active gifts found.')
 if(!admin)action(panel,'Find more orders by email',login)
 for(const o of items){
  const group=element('article','')
  element('b',(o.mode==='print'?'Self-print':'Hard copy')+' · '+usd(o.amount/100),group)
  element('small','Save before '+new Date(o.expires).toLocaleDateString(),group)
  if(o.status==='address_review')element('p','Address needs manual review. Please contact us before printing.',group)
  if(admin){
   element('p',o.email,group)
   element('small','Order '+o.id,group)
   if(o.address?.address){
    const address=o.address.address
    element('p',[o.address.name,o.address.phone,address.line1,address.line2,address.city,address.state,address.postal_code,address.country,o.shipping.service].filter(Boolean).join(' · '),group)
   }
   if(o.mode==='deliver'&&o.status==='paid'&&o.gifts.length===o.qty&&o.gifts.every(g=>g.state==='approved')){
    const price=element('p','',group)
    action(group,'Check Lulu cost',async()=>{
     price.textContent='Checking…'
     try{
      const r=await call('quote?order='+encodeURIComponent(o.id),{})
      price.textContent=['Lulu estimate incl. tax '+usd(r.total),r.shipping!=null&&'Shipping before tax '+usd(r.shipping),r.tax!=null&&'Tax '+usd(r.tax)].filter(Boolean).join(' · ')
     }catch(err){price.textContent=err.message}
    })
   }
   if(o.payment)element('a','View payment or refund in Stripe',group).href='https://dashboard.stripe.com/'+(o.test?'test/':'')+'payments/'+encodeURIComponent(o.payment)
   let phone
   if(o.status==='address_review'&&!o.address?.phone){
    phone=element('input','',element('label','Recipient phone with country code',group))
    phone.type='tel'
    phone.autocomplete='off'
   }
   if(o.status==='address_review')action(group,'Confirm shipping address reviewed',async()=>{
    if(confirm('Address and shipping price confirmed with customer?')){
     await call('address?order='+o.id,{phone:phone?.value.trim()});location.reload()
    }
   })
  }
  for(const g of o.gifts){
   const card=element('div','',group)
   element('h3','Gift '+g.slot+(g.draft.name?' · '+g.draft.name:''),card)
   element('p',({proof:'Awaiting parent approval',processing:'In production',delayed:'Production delayed',draft:'In progress',review:'Change requested',remaking:'Our team is remaking this gift',approved:o.mode==='deliver'?'Approved · Print queue':'Approved',shipped:'Shipped · '+g.tracking})[g.state],card)
   const manage=async(action,tracking)=>{await call('manage'+scope(g),{action,tracking});location.reload()}
   if(admin&&g.request)element('p',g.request,card)
   if(['processing','delayed'].includes(g.state)&&admin)action(card,'Run production',async()=>{await call('retry'+scope(g),{});location.reload()})
   if(!admin&&g.state!=='draft'){
    action(card,['approved','shipped'].includes(g.state)?'View gift':g.state==='proof'?'Review gift':'View progress',()=>location.assign('/?status='+g.id+suffix))
    continue
   }
   if(admin&&g.state==='review')action(card,'Start manual remake',()=>manage('remake'))
   if(admin&&g.state==='approved'&&o.mode==='deliver'&&o.status==='paid')action(card,'Mark shipped',()=>{
    const tracking=prompt('Tracking number');if(tracking)return manage('ship',tracking)
   })
   if(g.state===(admin?'remaking':'draft')){
    const link='/?'+(admin?'admin&':'')+'gift='+g.id+suffix
    action(card,g.draft.photos.length?'Continue editing':'Start fresh',()=>location.assign(link)).className='cta'
    const source=o.gifts.find(x=>x.id!==g.id&&x.draft.photos.length)
    if(!admin&&source&&!g.draft.photos.length){
     if(source.state==='approved')action(card,'Use an identical copy',async()=>{
      if(confirm('Approve an identical gift, including the same name, photos and video?')){
       await call('duplicate'+scope(g),{source:source.id,version:g.version,sourceVersion:source.version})
       location.reload()
      }
     })
     action(card,'Duplicate gift '+source.slot+' & personalize',async()=>{
      await call('save'+scope(g),{draft:source.draft,version:g.version})
      location.assign(link)
     })
    }
   }
   if(g.files&&['approved','shipped'].includes(g.state)){
    downloads(card,o,g)

   }
  }
 }
 if(offset)action(panel,'Newer orders',()=>location.assign(hub+'&offset='+Math.max(0,offset-40)))
 if(more)action(panel,'Older orders',()=>location.assign(hub+'&offset='+(offset+40)))
 action(panel,'Sign out',async()=>{delete sessionStorage.staff;await call('logout',{});location.assign('/')})
}
async function saveAsset(c){
 if(records.has(c))return records.get(c)
 const jpg=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.89))
 if(!jpg)throw Error('Could not prepare photo.')
 const {id}=await call('asset'+scope(),jpg)
 records.set(c,id);return id
}
async function persist(){
 const d=initial(),snapshot=photos.slice()
 if(custom)d.portrait=await saveAsset(portrait)
 for(const p of snapshot)d.photos.push({id:await saveAsset(p),text:captions.get(p)||''})
 const result=await call('save'+scope(),{draft:d,version:active.version})
 active.version=result.version;active.draft=d
}
function flush(){
 clearTimeout(saveTimer);saveTimer=null
 const mark=revision
 $('progress').textContent='Saving…'
 writing=writing.catch(()=>{}).then(persist).then(()=>{
  if(mark===revision){changed=false;$('progress').textContent='✓ Saved · Gift '+active.slot}
 }).catch(e=>{$('progress').textContent='Not saved · '+e.message;throw e})
 return writing
}
function queueSave(){
 if(!active||!ordered)return
 changed=true;revision++
 $('progress').textContent='Unsaved changes'
 clearTimeout(saveTimer);saveTimer=setTimeout(()=>flush().catch(()=>{}),700)
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&changed&&saveTimer)flush().catch(()=>{})
})
window.addEventListener('beforeunload',e=>{if(changed){e.preventDefault();e.returnValue=''}})
async function restore(id){
 const blob=await call(file(order.id,id),undefined,true)
 const img=new Image();img.src=URL.createObjectURL(blob)
 try{
  await img.decode();const c=canvas(img.width,img.height)
  c.getContext('2d').drawImage(img,0,0);records.set(c,id);return c
 }finally{URL.revokeObjectURL(img.src)}
}
function trialSource(){
 try{
  const item=JSON.parse(sessionStorage.getItem('trialSource'))
  if(item&&item.expires>Date.now()&&!query.has('checkout'))return item
  sessionStorage.removeItem('trialSource')
 }catch{}
}
trialSource()
async function edit(o,g){
 await prefill(o,g)
 const d=g.draft
 for(const p of d.photos){
  const img=await restore(p.id)
  photos.push(img);captions.set(img,p.text)
 }
 const trial=trialSource()
 let imported=false
 if(!admin&&trial?.id===o.id&&o.id&&g.id===o.gifts[0].id&&!g.version&&!photos.length){
  try{
   const img=new Image()
   img.src=trial.data
   await img.decode()
   const page=canvas(img.width,img.height)
   page.getContext('2d').drawImage(img,0,0)
   photos.push(page)
   imported=true
   sessionStorage.removeItem('trialSource')
  }catch{}
 }
 ordered=true
 $('nameOptional').hidden=true
 $('kid').required=true
 $('honor').onchange()
 render()
 $('shipping').hidden=true;$('builder').hidden=false
 $('progress').hidden=false;$('progress').textContent='Gift '+g.slot+' · Changes save automatically'
 if(imported)queueSave()
 panel.replaceChildren()
 orderLink()

 if(admin&&g.request)element('p','Requested changes · '+g.request)
 $('greetingStep').hidden=false
 $('book').querySelector('.step').textContent='Step Three'
 $('explain').textContent='Choose 3–10 photos. Each one becomes a day in your book.'
 voicePicker()
 $('kid').addEventListener('input',()=>{if(currentPhoto&&photos.includes(currentPhoto))setChapter($('photoBook').firstChild,$('photoBook').querySelector('strong'),photos.indexOf(currentPhoto))})
 updateMake()
 $('builder').addEventListener('input',e=>{if(e.target.type!=='file')queueSave()})
 $('builder').addEventListener('click',e=>{if(e.target.closest('#avatars button:not(#choose),#styles button'))queueSave()})
 $('make').onclick=async()=>{
  if(busy||photos.length<3||!selectedVoice)return
  if(!initial().name)return $('kid').focus()
  if($('honor').value==='custom'&&!$('ownHonor').value.trim())return $('ownHonor').focus()
  lock(true)
  $('greetingAudio').pause()
  $('creating').oncancel=e=>e.preventDefault()
  $('creating').showModal()
  $('notice').className='working'
  $('notice').textContent='Preparing your previews…'
  try{
   await flush()
   if(photos.some(p=>!captions.get(p)?.trim())){
    await draftStories()
    await flush()
    if(photos.some(p=>!captions.get(p)?.trim()))throw Error('Your photos are saved. Tap Create my previews again to finish the stories.')
   }
   if(voiceEnabled){
    $('notice').textContent='Preparing your elf’s greeting…'
    try{await call('greeting'+scope(),{version:active.version},true)}
    catch(err){
     // A busy or sleeping renderer can be retried by the background job.
     if([400,409,422].includes(err.code))throw err
    }
    $('notice').textContent='Preparing your previews…'
   }
   if(!window.jspdf)await new Promise((res,rej)=>{
    const lib=document.createElement('script');lib.src='pdf.js';lib.onload=res;lib.onerror=()=>rej(Error('PDF tools failed to load'));document.head.append(lib)
   })
   const {prepareGift}=await import('./render.mjs?v=42')
   await prepareGift()
   location.replace(admin?hub+suffix:'/?status='+active.id+suffix)
  }catch(error){$('creating').close();$('notice').className='';$('notice').textContent=error.message;lock(false);updateMake()}
 }
 let intent
 try{intent=sessionStorage.intent;delete sessionStorage.intent}catch{}
 if(!d.name)$('kid').focus()
 if(intent==='award'&&!g.version){$('honor').value='custom';$('honor').onchange()}
 if(d.name&&intent==='elf')$('choose').focus()
 window.scrollTo(0,0)
}
async function boot(){
 if(!admin&&location.hash.startsWith('#access=')){
  const token=location.hash.slice(8);history.replaceState(null,'','/?orders')
  accountPage()
  try{await call('redeem',{token});location.replace(query.has('status')?'/?status='+encodeURIComponent(query.get('status')):'/?orders')}catch{login();element('p','Please request a new link.')}
  return
 }
 if(!admin&&!['orders','paid','gift','status'].some(k=>query.has(k)))return
 accountPage()
 if(admin&&!sessionStorage.staff)return login()
 element('p',query.has('paid')?'Confirming your payment…':'Opening your gifts…')
 const {items,more,counts,voiceEnabled:enabled}=await call('orders?offset='+offset+(hardcopy?'&mode=deliver'+queueFilter:''))
 voiceEnabled=enabled
 if(query.has('paid')){
  const paid=items.find(o=>o.id===query.get('paid'))
  if(!paid){
   const attempts=Number(sessionStorage.poll||0)+1;sessionStorage.poll=attempts
   if(attempts<=12){setTimeout(()=>location.reload(),2500);return}
   delete sessionStorage.poll;login();element('p','Still waiting for payment confirmation. Check your email before trying again.');return
  }
  delete sessionStorage.poll
  const first=paid.gifts[0]
  history.replaceState(null,'','/?status='+first.id)
  if(first.state!=='draft'||first.version)return statusPage(paid,first)
  if(!first.draft.name){
   history.replaceState(null,'','/?gift='+first.id)
   await edit(paid,first)
   $('progress').textContent='Payment confirmed! Add your child’s first name to personalize your gift.'
   return
  }
  moment('Thank you for your purchase!', 'Your payment is confirmed. Now it’s time to customize '+(paid.gifts.length===2?'your two gifts':first.draft.name+'’s gift')+'!')
  orderLink();panel.classList.add('cheer')
  await prefill(paid,first);artwork()
  action(panel,'Start customizing →',()=>location.assign('/?gift='+first.id)).className='cta'
  return
 }
 for(const o of items){
  const target=o.gifts.find(x=>x.id===query.get('status'))
  if(!admin&&target)return statusPage(o,target)
  const g=o.gifts.find(x=>x.id===query.get('gift'))
  if(!admin&&g&&g.state!=='draft')return statusPage(o,g)
  if(g&&g.state===(admin?'remaking':'draft'))return edit(o,g)
 }
 if(!admin&&!query.has('list')&&items.length===1&&items[0].gifts.length===1)return statusPage(items[0],items[0].gifts[0])
 dashboard(items,more,counts)
}
boot().catch(err=>{
 if(err.code===401){if(admin)delete sessionStorage.staff;login();return}
 accountPage();element('p',err.message);action(panel,'Try again',()=>location.reload())
})
function voicePicker(){
 const audio=$('greetingAudio'),status=$('voiceStatus'),buttons=[$('warm'),$('bright')]
 const refresh=$('newPair'),previous=$('prevPair'),input=$('pronunciation')
 input.value=pronounce
 let clips=[],epoch=0,timer
 const mark=()=>{
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(selectedVoice&&i===voice%2)))
  $('book').hidden=!selectedVoice
 }
 function reset(){
  epoch++;refresh.disabled=true;previous.disabled=true;audio.pause();audio.removeAttribute('src')
  clips.forEach(url=>URL.revokeObjectURL(url));clips=[]
  buttons.forEach(b=>b.disabled=true)
 }
 async function load(){
  clearTimeout(timer)
  if(!initial().name){status.textContent='Enter a name in Step 1.';return}
  if(busy){timer=setTimeout(load,600);return}
  reset()
  const run=epoch,base=voice-voice%2
  refresh.disabled=true;previous.hidden=base===0;mark()
  refresh.textContent='Generating…'
  status.textContent='Preparing two greetings…'
  try{
   await flush()
   if(run!==epoch)return
   const results=await Promise.allSettled(buttons.map(async(b,i)=>{
    let clip
    for(let n=0;n<5;n++){
     if(run!==epoch)return
     try{clip=await call('greeting'+scope(),{voice:base+i,version:active.version},true);break}
     catch(err){
      if(err.code!==429||n===4)throw err
      await new Promise(resolve=>setTimeout(resolve,(1000+Math.random()*1000)*2**n))
     }
    }
    if(run===epoch){clips[i]=URL.createObjectURL(clip);b.disabled=false}
   }))
   if(run!==epoch)return
   const failed=results.find(x=>x.status==='rejected')
   if(!clips[voice%2]&&!selectedVoice){mark();updateMake()}
   status.textContent=failed?failed.reason.message:''
  }catch(err){if(run===epoch)status.textContent=err.message}
  finally{if(run===epoch){previous.disabled=false
   refresh.disabled=base===10&&clips.filter(Boolean).length===2
   refresh.textContent=refresh.disabled?'Last pair':base===10||!clips.length?'↻ Try again':'↻ Generate two new greetings'}}
 }
 for(const event of ['playing','pause','ended','error','emptied'])audio.addEventListener(event,()=>{
  buttons.forEach((b,i)=>b.classList.toggle('playing',!audio.paused&&audio.src===clips[i]))
 })
 buttons.forEach((b,i)=>b.onclick=()=>{
  if(!clips[i]||busy)return
  voice=voice-voice%2+i;selectedVoice=true;mark();updateMake();queueSave()
  audio.src=clips[i];audio.play().catch(()=>{audio.hidden=false})
 })
 function changePair(step){
  if(busy)return
  if(step){
   voice=voice-voice%2+step;selectedVoice=false;updateMake();queueSave()
  }
  load()
 }
 previous.onclick=()=>{if(voice>=2)changePair(-2)}
 refresh.onclick=()=>changePair(clips.length&&voice<10?2:0)
 function defer(){
  reset();mark();updateMake();clearTimeout(timer)
  timer=setTimeout(load,950)
 }
 $('kid').addEventListener('input',()=>{voice=0;selectedVoice=false;defer()})
 input.oninput=()=>{pronounce=input.value;voice=0;selectedVoice=false;defer()}
 defer()
}
