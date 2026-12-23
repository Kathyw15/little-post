export function openStudio(){
 if(mode()==='print'){
  const guide=document.createElement('a')
  guide.href='Self-print-Tutorial.pdf'
  guide.download='ColorElves-Self-print-Tutorial.pdf'
  guide.textContent='Self-print Tutorial PDF ↓'
  $('awardPDF').after(guide)
 }
 $("awardPDF").onclick=()=>{
  const award=new jspdf.jsPDF({orientation:"landscape",unit:"pt",format:"letter"})
  award.addImage($("diploma").toDataURL("image/jpeg",.98),"JPEG",0,0,792,612)
  award.save("Elf-Certificate.pdf")
 }
let index=0,url=''
function lock(on){
 for(const x of document.querySelectorAll('#studio button,#studio textarea,#studio input'))x.disabled=on
}
function fill(g,color){g.fillStyle=color;g.fillRect(0,0,g.canvas.width,g.canvas.height)}
function label(g,s,y,size,color='#154838'){
 g.textAlign='center';g.fillStyle=color;g.font='bold '+size+'px Georgia';g.fillText(s,g.canvas.width/2,y,g.canvas.width*.88)
}
function fit(g,p,w,h,y){let k=Math.min(w/p.width,h/p.height);g.drawImage(p,(g.canvas.width-p.width*k)/2,y-p.height*k/2,p.width*k,p.height*k)}
// Group neighboring pixels before drawing the entire perimeter of each region.
function outline(p){
 const scale=320/Math.max(p.width,p.height)
 const c=canvas(Math.max(2,p.width*scale),Math.max(2,p.height*scale)),g=c.getContext('2d')
 const w=c.width,h=c.height,n=w*h,detail=Number($('detail').value)
 g.imageSmoothingQuality='high';fill(g,'white');g.drawImage(p,0,0,w,h)
 const a=g.getImageData(0,0,w,h).data
 const edges=Array.from({length:256},()=>[])
 function edge(i,j){
  let d=0
  for(let k=0;k<3;k++)d=Math.max(d,Math.abs(a[i*4+k]-a[j*4+k]))
  edges[d].push(i,j)
 }
 const parent=new Int32Array(n),size=new Int32Array(n).fill(1),limit=new Float32Array(n).fill(255)
 for(let i=0;i<n;i++){
  parent[i]=i
  if(i%w)edge(i,i-1)
  if(i>=w)edge(i,i-w)
 }
 function root(i){
  while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}
  return i
 }
 const minimum=Math.max(30,n*(90-detail)/10000)
 for(let pass=0;pass<2;pass++)edges.forEach((pairs,d)=>{
  for(let k=0;k<pairs.length;k+=2){
   let u=root(pairs[k]),v=root(pairs[k+1])
   if(u===v)continue
   if(pass?Math.min(size[u],size[v])>=minimum:d>Math.min(limit[u],limit[v]))continue
   if(size[u]<size[v])[u,v]=[v,u]
   parent[v]=u;size[u]+=size[v];limit[u]=d+(100-detail)*12/size[u]
  }
 })
 // Smooth labels, not the ink, so every shared edge stays connected.
 let labels=parent.map((_,i)=>root(i)),votes=new Uint16Array(n)
 for(const radius of [4,3,2]){
  const next=labels.slice()
  for(let i=0;i<n;i++){
   const x=i%w,y=Math.floor(i/w)
   const start=Math.max(0,x-radius),end=Math.min(w-1,x+radius)
   let best=labels[i],count=0
   const top=Math.max(0,y-radius),bottom=Math.min(h-1,y+radius)
   for(let row=top;row<=bottom;row++)for(let j=row*w+start;j<=row*w+end;j++){
    let id=labels[j],score=++votes[id]
    if(score>count||score===count&&id===labels[i]){best=id;count=score}
   }
   next[i]=best
   for(let row=top;row<=bottom;row++)for(let j=row*w+start;j<=row*w+end;j++)votes[labels[j]]=0
  }
  labels=next
 }
 const out=canvas(w*4+16,h*4+16),pen=out.getContext('2d')
 fill(pen,'white');pen.translate(8,8);pen.scale(4,4)
 pen.lineWidth=2.4;pen.lineCap='round';pen.lineJoin='round'
 pen.beginPath();pen.rect(0,0,w,h)
 for(let i=0;i<n;i++){
  let x=i%w,y=Math.floor(i/w)
  if(x&&labels[i]!==labels[i-1]){pen.moveTo(x,y);pen.lineTo(x,y+1)}
  if(y&&labels[i]!==labels[i-w]){pen.moveTo(x,y);pen.lineTo(x+1,y)}
 }
 pen.stroke();return out
}
const original=["I've had so much fun exploring your home these past few days!","You've been so good this year that I left you a gift, and it should arrive at your door in a couple of days.","See you next year!"]
const inputs=original.map((line,i)=>{
 let el=document.createElement('textarea');el.value=line;el.maxLength=130;el.setAttribute('aria-label','Sentence '+(i+1));$('words').append(el);return el
})
const linesOf=()=>inputs.map(x=>x.value.trim())
function coverArt(){return $('jacket')}
function opening(g,p,name,caption){
 fill(g,'#10392f')
 label(g,'✦   ColorElves   ✦',69,25,'#f6ce76')
 label(g,'Dear '+name+',',157,66,'#fff7df')
 if(p)fit(g,p,720,765,578)
 let rows=[''];g.font='bold 39px Georgia'
 for(let word of caption.split(/\s+/)){
 if(g.measureText(rows.at(-1)+word).width>630&&rows.at(-1))rows.push('')
 rows[rows.length-1]+=word+' '
 }
 let size=Math.min(39,230/rows.length)
 rows.forEach((s,j)=>label(g,s.trim(),1114+(j-(rows.length-1)/2)*size*1.2,size,'#fff8e6'))
}
function updateGift(){
 $('cover').replaceChildren(coverArt())
 const c=canvas(720,1280)
 opening(c.getContext('2d'),portrait||photos[0],nameOf(),linesOf()[0])
 $('film').poster=c.toDataURL('image/jpeg',.9)
}

const captions=new WeakMap()
function storyPage(i){
 const c=canvas(1275,1650),g=c.getContext('2d')
 fill(g,storyColor(i))
 const [day,home]=chapterLines(i)
 g.textAlign='left';g.fillStyle='#ffdfa4'
 g.font='800 115px Nunito, sans-serif'
 const prefix=day.slice(0,6)
 g.fillText(prefix,100,202)
 const x=100+g.measureText(prefix).width
 g.font='700 136px Festive, cursive'
 g.fillText(day.slice(6),x,202)
 g.font='800 86px Nunito, sans-serif'
 g.fillText(home,100,307,1075)
 g.fillStyle='#fff9e9';g.textAlign='center';g.textBaseline='middle'
 const words=(captions.get(photos[i])||'').trim().split(/\s+/)
 let rows,size=80
 for(;size>=36;size-=2){
  g.font=size+'px Reader, sans-serif'
  rows=['']
  for(const word of words){
   const next=(rows.at(-1)+' '+word).trim()
   if(rows.at(-1)&&g.measureText(next).width>1095)rows.push(word)
   else rows[rows.length-1]=next
  }
  if(rows.length*size*1.32<=755)break
 }
 rows.forEach((s,j)=>g.fillText(s,637.5,825+(j-(rows.length-1)/2)*size*1.32,1095))
 g.textBaseline='alphabetic'
 label(g,'✦',1370,68,'#ffdfa4');return c
}
$('caption').oninput=()=>{
 if(photos[index])captions.set(photos[index],$('caption').value)
 $('story').textContent=$('caption').value
}
let x0
$('spread').ontouchstart=e=>x0=e.touches[0].clientX
$('spread').ontouchend=e=>{let dx=e.changedTouches[0].clientX-x0;if(Math.abs(dx)>45)preview(index-Math.sign(dx))}
$('share').onclick=async()=>{
 try{
 const blob=await (await fetch(url)).blob()
 const f=new File([blob],$('save').download,{type:blob.type})
 await navigator.share({files:[f],title:'ColorElves'})
 }catch{note('Download the video and attach it in Mail.')}
}
function page(i){
 let c=canvas(1275,1650),g=c.getContext('2d')
 fill(g,'white');label(g,nameOf()+'’s elf adventures',140,75,'black')
 fit(g,outline(photos[i]),1110,1250,837)
 label(g,'✦   '+(i+1)+'   ✦',1550,46,'black')
 return c
}
function preview(i){
 $('real').replaceChildren()
 $('story').textContent=$('caption').value=''
 $('chapter').textContent=''
 if(!photos.length){$('pages').replaceChildren();$('page').textContent='Add photos';return}
 index=(i+photos.length)%photos.length
 
 setChapter($('left'),$('chapter'),index)
 $('story').textContent=$('caption').value=captions.get(photos[index])||''
 $('pages').replaceChildren(page(index))
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('pages').animate([{transform:'perspective(600px) rotateY(-40deg)',transformOrigin:'left',opacity:.4},{transform:'none',opacity:1}],{duration:330})
 $('page').textContent='Spread '+(index+1)+' of '+photos.length
 Array.from($('list').children).forEach((el,j)=>{el.classList.toggle('active',index===j);el.setAttribute('aria-pressed',String(index===j))})
}
function invalidate(){
 $('readRow').hidden=true;let v=$('film');v.pause();v.removeAttribute('src');v.load()
 if(url)URL.revokeObjectURL(url);url=''
 $('share').hidden=true;$('save').hidden=true;note('')

 updateGift()
}
function defaults(){inputs.forEach((x,i)=>x.value=original[i]);$('audio').value='';invalidate()}
$('defaults').onclick=defaults
$('prev').onclick=()=>preview(index-1)
$('next').onclick=()=>preview(index+1)
$('detail').onchange=()=>preview(index)
$('audio').onchange=invalidate
inputs.forEach(x=>x.oninput=invalidate)
$('pdf').onclick=async()=>{
 const empty=photos.findIndex(p=>!captions.get(p)?.trim());if(empty>=0){preview(empty);$('caption').focus();$('aiStatus').textContent='Write a sentence for this page or choose AI captions.';return}
 let doc=new jspdf.jsPDF({unit:'pt',format:'letter'});$('pdf').disabled=true;lock(true)
 try{
 await Promise.allSettled([document.fonts.load('800 115px Nunito'),document.fonts.load('80px Reader'),document.fonts.load('700 136px Festive')])
 for(let i=0;i<photos.length;i++){
 $('pdf').textContent='Drawing page '+(i+1);await new Promise(r=>setTimeout(r,15))
 if(!i){
 doc.addImage(coverArt().toDataURL('image/jpeg',.95),'JPEG',0,0,612,792)
 }
 doc.addPage()
 doc.addImage(storyPage(i).toDataURL('image/jpeg',.95),'JPEG',0,0,612,792)
 doc.addPage()
 doc.addImage(page(i).toDataURL('image/jpeg',.93),'JPEG',0,0,612,792)
 }
 doc.save('ColorElves.pdf')
 }finally{$('pdf').textContent='Download coloring book ↓';$('pdf').disabled=false;lock(false)}
}
async function movie(ctx,pics,name){
 const lines=linesOf(),file=$('audio').files[0],custom=lines.some((x,i)=>x!==original[i])
 let clips=file?[await ctx.decodeAudioData(await file.arrayBuffer())]:custom?[]:await Promise.all(lines.map(async(_,i)=>ctx.decodeAudioData(await (await fetch('voice'+i+'.mp3')).arrayBuffer())))
 let duration=clips.reduce((s,b)=>s+b.duration,0)||Math.max(14,lines.join(' ').length/14)
 if(duration>60||duration<5)throw Error('Choose a recording between 5 and 60 seconds.')
 let c=canvas(720,1280),g=c.getContext('2d'),dest=ctx.createMediaStreamDestination(),stream=c.captureStream(24)
 stream.addTrack(dest.stream.getAudioTracks()[0])
 let mimeType=['video/mp4;codecs=avc1.42E01F,mp4a.40.2','video/mp4','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
 if(!mimeType)throw Error()
 let rec=new MediaRecorder(stream,{mimeType}),chunks=[]
 let done=new Promise((resolve,reject)=>{rec.ondataavailable=e=>chunks.push(e.data);rec.onstop=()=>resolve(new Blob(chunks,{type:mimeType.split(';')[0]}));rec.onerror=reject})
 let t=0,ends=[]
 rec.start()
 let start=ctx.currentTime+.2
 for(let clip of clips){
 let src=ctx.createBufferSource();src.buffer=clip;src.connect(dest);src.start(start+t);t+=clip.duration;ends.push(t)
 }
 if(clips.length!==3){let sum=0;ends=lines.map(x=>duration*(sum+=x.length)/lines.join("").length)}
 function frame(){
 let time=Math.max(0,ctx.currentTime-start),i=ends.findIndex(v=>v>time)
 if(i<0){rec.stop();return}
 const intro=portrait?Math.min(2.5,duration*.25):0
 const offset=portrait?1:0
 const pos=time<intro?0:offset+Math.floor((time-intro)/(duration-intro)*(pics.length-offset))
 opening(g,pics[Math.min(pics.length-1,pos)],name,lines[i])
 note('Creating video · '+Math.floor(time/duration*100)+'% · Keep this tab open')
 requestAnimationFrame(frame)
 }
 frame();return done.finally(()=>stream.getTracks().forEach(t=>t.stop()))
}
$('go').onclick=async()=>{
 if(photos.length<5)return note('Add at least 5 photos in Step 2 first.')
 if(!$('kid').value.trim())return note('Enter a first name above.')
 if(linesOf().some(x=>!x))return note('Fill in all three sentences.')
 lock(true);invalidate();note('Preparing your video…')
 let ctx
 try{
 ctx=new AudioContext();await ctx.resume()
 let blob=await movie(ctx,portrait?[portrait,...photos]:photos,nameOf())
 url=URL.createObjectURL(blob)
 $('film').removeAttribute('poster');$('film').controls=true;$('film').src=url
 $('save').href=url;$('save').download='ColorElves.'+blob.type.split('/')[1];$('save').hidden=false;$('share').hidden=!navigator.share
 $('readRow').hidden=!(window.speechSynthesis&&!$('audio').files.length&&linesOf().some((x,i)=>x!==original[i]));note('Ready to play!');$('film').play().catch(()=>{})
 }catch(e){note(e.message+' Try Safari or Chrome.')}
 finally{lock(false);ctx?.close()}
}
$('film').onplay=()=>{
 if($('readRow').hidden||!$('read').checked)return
 speechSynthesis.cancel()
 const speech=new SpeechSynthesisUtterance(linesOf().join(' '))
 speech.lang='en-US';speech.pitch=1.2
 speechSynthesis.speak(speech)
}
$('film').onpause=()=>window.speechSynthesis?.cancel()
$('draft').onclick=async()=>{
 const missing=photos.filter(p=>!captions.get(p)?.trim())
 if(!missing.length){$('aiStatus').textContent='Every story has text. Clear one to redraft it.';return}
 lock(true);$('pdf').disabled=true
 let failed=0
 try{
 for(const [i,p] of missing.entries()){
  $('aiStatus').textContent='Writing '+(i+1)+' of '+missing.length+'…'
  const scale=Math.min(1,512/Math.max(p.width,p.height)),mini=canvas(Math.max(1,p.width*scale),Math.max(1,p.height*scale))
  mini.getContext('2d').drawImage(p,0,0,mini.width,mini.height)
  try{
   const body=await new Promise(r=>mini.toBlob(r,'image/jpeg',.72))
   const r=await fetch('/api/caption',{method:'POST',body,signal:AbortSignal.timeout(30000)})
   if(!r.ok)throw Error()
   const result=await r.json()
   if(!result.caption)throw Error()
   captions.set(p,result.caption);preview(photos.indexOf(p))
  }catch{failed++}
 }
 $('aiStatus').textContent=failed?failed+' captions unavailable. Type your own or retry.':'Review each story before printing.'
 }finally{lock(false);$('pdf').disabled=photos.length<5}
}

$('title').textContent=nameOf()+'’s adventures'
$('aiBox').hidden=false
updateGift();preview(0)
}
