const $=id=>document.getElementById(id), photos=[], note=s=>$('status').textContent=s;
function canvas(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c}
function fill(g,color){g.fillStyle=color;g.fillRect(0,0,g.canvas.width,g.canvas.height)}
function label(g,s,y,size,color='#154838'){
 g.textAlign='center';g.fillStyle=color;g.font='bold '+size+'px Georgia';g.fillText(s,g.canvas.width/2,y,g.canvas.width*.88)
}
function fit(g,p,w,h,y){let k=Math.min(w/p.width,h/p.height);g.drawImage(p,(g.canvas.width-p.width*k)/2,y-p.height*k/2,p.width*k,p.height*k)}
function outline(p){
 let k=850/Math.max(p.width,p.height),c=canvas(Math.max(1,p.width*k),Math.max(1,p.height*k)),g=c.getContext('2d'),w=c.width
 fill(g,'white');g.filter='blur(1.6px)';g.drawImage(p,0,0,w,c.height)
 let d=g.getImageData(0,0,w,c.height),a=d.data.slice()
 for(let i=0;i<a.length;i+=4){
 let x=i/4%w,edge=x>1&&x<w-2&&Math.max(...[0,1,2].map(j=>Math.hypot(a[i+j+8]-a[i+j-8],a[i+j+w*8]-a[i+j-w*8])))>84-Number($('detail').value)
 d.data.fill(edge?0:255,i,i+3)
 }
 g.putImageData(d,0,0);return c
}
const original=["I've had so much fun exploring your home these past few days!","You've been so good this year that I left you a gift, and it should arrive at your door in a couple of days.","See you next year!"]
let sample=true,index=0,url='',busy=false
const inputs=original.map((line,i)=>{
 let el=document.createElement('textarea');el.value=line;el.maxLength=130;el.setAttribute('aria-label','Sentence '+(i+1));$('words').append(el);return el
})
const nameOf=()=>$('kid').value.trim()||'little friend'
const linesOf=()=>inputs.map(x=>x.value.trim())
function page(i){
 let c=canvas(1275,1650),g=c.getContext('2d')
 fill(g,'white');label(g,nameOf()+'’s elf adventures',140,75,'black')
 fit(g,outline(photos[i]),1110,1250,837)
 label(g,'✦   '+(i+1)+'   ✦',1550,46,'black')
 return c
}
function preview(i){
 if(!photos.length){$('pages').replaceChildren();$('page').textContent='Add photos';return}
 index=(i+photos.length)%photos.length
 $('pages').replaceChildren(page(index))
 $('page').textContent='Page '+(index+1)+' of '+photos.length
 Array.from($('list').children).forEach((el,j)=>el.classList.toggle('active',index===j))
}
function invalidate(){
 $('readRow').hidden=true;let v=$('film');v.pause();v.removeAttribute('src');v.load()
 if(url)URL.revokeObjectURL(url);url=''
 $('save').hidden=true;note('')
 $('greeting').textContent='Dear '+nameOf()+','
 $('title').textContent=nameOf()+'’s adventures'
 if(sample&&nameOf()==='Rosie'&&!$('audio').files.length&&linesOf().every((x,i)=>x===original[i]))v.src='example.mp4'
 else if(photos.length)v.poster=photos[0].toDataURL('image/jpeg',.8)
 if(v.hasAttribute('src'))v.removeAttribute('poster')
}
function render(){
 $('list').replaceChildren(...photos.map((p,i)=>{
 let b=document.createElement('button');b.style.backgroundImage='url('+p.toDataURL('image/jpeg',.8)+')'
 b.setAttribute('aria-label','Preview page '+(i+1))
 b.onclick=()=>{preview(i);$('book').scrollIntoView({behavior:'smooth'})}
 if(!sample){let remove=document.createElement('span');remove.textContent='×';remove.onclick=e=>{e.stopPropagation();photos.splice(i,1);render()};b.append(remove)}
 return b
 }))
 $('count').textContent=photos.length+(sample?' sample photos':' of 10 photos')+' · Tap to preview a page'
 $('pick').textContent=sample?'＋ Use my photos':photos.length===10?'Replace all photos':'＋ Add more photos'
 $('pdf').disabled=photos.length<5
 $('film').removeAttribute('poster');invalidate();preview(0)
}
const sprite=new Image()
sprite.src='scenes.png'
async function demo(){
 lock(true)
 try{await sprite.decode();photos.length=0;sample=true
 for(let i=0;i<10;i++){
 let c=canvas(390,390)
 c.getContext('2d').drawImage(sprite,i%5*396.6+5,Math.floor(i/5)*396.5+5,386,386,0,0,390,390);photos.push(c)
 }
 $('kid').value='Rosie';defaults();render()
 }finally{lock(false)}
}
function defaults(){inputs.forEach((x,i)=>x.value=original[i]);$('audio').value='';invalidate()}
$('defaults').onclick=defaults
$('reset').onclick=demo
$('prev').onclick=()=>preview(index-1)
$('next').onclick=()=>preview(index+1)
$('detail').onchange=()=>preview(index)
$('kid').oninput=()=>{invalidate();preview(index)}
$('audio').onchange=invalidate
inputs.forEach(x=>x.oninput=invalidate)
$('pick').onclick=()=>$('files').click()
function lock(on){
 busy=on
 for(const x of document.querySelectorAll('#start button,#start input,#movie button,#movie textarea,#audio'))x.disabled=on
}
$('files').onchange=async e=>{
 lock(true);let bad=0,added=[]
 let replace=sample||photos.length===10
 for(let file of e.target.files){
 if(added.length+(replace?0:photos.length)>=10)break
 let src=URL.createObjectURL(file)
 try{
 let im=new Image();im.src=src;await im.decode()
 let k=Math.min(1,1300/Math.max(im.width,im.height)),c=canvas(k*im.width,k*im.height)
 c.getContext('2d').drawImage(im,0,0,c.width,c.height);added.push(c)
 }catch{bad++}finally{URL.revokeObjectURL(src)}
 }
 if(added.length){if(replace)photos.length=0;sample=false;photos.push(...added)}
 $('notice').textContent=bad?'Some photos did not open. Try JPG or PNG.':e.target.files.length>added.length?'Only the first 10 photos fit.':''
 e.target.value='';render();lock(false)
}
$('pdf').onclick=async()=>{
 let doc=new jspdf.jsPDF({unit:'pt',format:'letter'});$('pdf').disabled=true;lock(true)
 try{for(let i=0;i<photos.length;i++){
 $('pdf').textContent='Drawing page '+(i+1);await new Promise(r=>setTimeout(r,15))
 if(i)doc.addPage()
 doc.addImage(page(i).toDataURL('image/jpeg',.93),'JPEG',0,0,612,792)
 }
 doc.save('Color-Elves.pdf')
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
 fill(g,'#10392f')
 let p=pics[Math.min(pics.length-1,Math.floor(time/duration*pics.length))]
 label(g,'✦   COLOR ELVES   ✦',69,25,'#f6ce76')
 label(g,'Dear '+name+',',157,66,'#fff7df')
 fit(g,p,720,765,578)
 let rows=[''];g.font='bold 39px Georgia'
 for(let word of lines[i].split(/\s+/)){
 if(g.measureText(rows.at(-1)+word).width>630&&rows.at(-1))rows.push('')
 rows[rows.length-1]+=word+' '
 }
 let size=Math.min(39,230/rows.length)
 rows.forEach((s,j)=>label(g,s.trim(),1114+(j-(rows.length-1)/2)*size*1.2,size,'#fff8e6'))
 note('Creating video · '+Math.floor(time/duration*100)+'% · Keep this tab open')
 requestAnimationFrame(frame)
 }
 frame();return done.finally(()=>stream.getTracks().forEach(t=>t.stop()))
}
$('go').onclick=async()=>{
 if(photos.length<5)return note('Add at least 5 photos first.')
 if(!$('kid').value.trim())return note('Enter a first name above.')
 if(linesOf().some(x=>!x))return note('Fill in all three sentences.')
 lock(true);invalidate();note('Preparing your video…')
 let ctx
 try{
 ctx=new AudioContext();await ctx.resume()
 let blob=await movie(ctx,photos,nameOf())
 url=URL.createObjectURL(blob)
 $('film').removeAttribute('poster');$('film').src=url
 $('save').href=url;$('save').download='Color-Elves.'+blob.type.split('/')[1];$('save').hidden=false
 $('readRow').hidden=!(window.speechSynthesis&&!$('audio').files.length&&linesOf().some((x,i)=>x!==original[i]));note('Ready to play!')
 }catch(e){note(e.message+' Try Safari or Chrome.')}
 finally{lock(false);ctx?.close()}
}
demo()
new IntersectionObserver(([entry],observer)=>{
 if(!entry.isIntersecting)return
 observer.disconnect()
 let frame=document.createElement('iframe');frame.title='Recent videos from Elf on the Shelf';frame.width='340';frame.height='470';frame.style.border='0'
 frame.sandbox='allow-scripts allow-popups allow-popups-to-escape-sandbox'
 frame.srcdoc='<style>body{margin:0}</style><blockquote class="tiktok-embed" cite="https://www.tiktok.com/@elfontheshelf" data-unique-id="elfontheshelf" data-embed-type="creator" style="max-width:340px;min-width:288px"><section><a target="_blank" href="https://www.tiktok.com/@elfontheshelf">@elfontheshelf</a></section></blockquote><script async src="https://www.tiktok.com/embed.js"></script>'
 $('feed').append(frame)
},{rootMargin:'300px'}).observe($('ideas'))
$('film').onplay=()=>{
 if($('readRow').hidden||!$('read').checked)return
 speechSynthesis.cancel()
 const speech=new SpeechSynthesisUtterance(linesOf().join(' '))
 speech.lang='en-US';speech.pitch=1.2
 speechSynthesis.speak(speech)
}
$('film').onpause=()=>window.speechSynthesis?.cancel()
