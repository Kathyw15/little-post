const $=id=>document.getElementById(id), photos=[], note=s=>$('status').textContent=s;
function canvas(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c}
function show(){
 $('list').replaceChildren(...photos.map((p,i)=>{
 let b=document.createElement('button');b.style.backgroundImage='url('+p.toDataURL('image/jpeg',.5)+')';b.textContent='✕ ';b.title='Remove photo '+(i+1);b.onclick=()=>{photos.splice(i,1);show()};return b
 }))
 note(photos.length+' of 10 photos · Tap a photo to remove it')
}
$('pick').onclick=()=>$('files').click()
$('files').onchange=async e=>{
 let bad=false
 $('go').disabled=$('pick').disabled=true
 for(let f of e.target.files){
 if(photos.length>=10)break
 let url=URL.createObjectURL(f)
 try{let im=new Image();im.src=url;await im.decode()
 let k=Math.min(1,1400/Math.max(im.width,im.height)),c=canvas(Math.max(1,k*im.width),Math.max(1,k*im.height))
 c.getContext('2d').drawImage(im,0,0,c.width,c.height);photos.push(c)
 }catch{bad=true}finally{URL.revokeObjectURL(url)}
 }
 e.target.value='';show();if(bad)note('Some photos could not open. Try JPG or PNG.')
 $('go').disabled=$('pick').disabled=false
}
const lines=[
"Psst! It's me, your Christmas elf!",
"You've been so kind this year. Santa and I have a special gift for you!",
"I loved my adventures at your house. Did you spot all my hiding places?",
"I turned our favorite memories into a coloring book, just for you!",
"Grab your crayons! I'll be back next year. Merry Christmas!"
]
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
 let x=i/4%w,edge=x>1&&x<w-2&&Math.max(...[0,1,2].map(j=>Math.hypot(a[i+j+8]-a[i+j-8],a[i+j+w*8]-a[i+j-w*8])))>36
 d.data.fill(edge?0:255,i,i+3)
 }
 g.putImageData(d,0,0);return c
}
function book(pics,name){
 let doc=new jspdf.jsPDF({unit:'pt',format:'letter'}),c=canvas(1275,1650),g=c.getContext('2d')
 const prompts=['Design a hat for your elf','Draw the North Pole','Invent a new sleigh','Draw your favorite holiday treat','Decorate a Christmas tree','Draw a cozy elf home','Design a tiny stocking','Draw a reindeer friend','Create a snow globe','Draw a snowy village','Draw your family tradition','Design a gift for a friend','Draw a winter wish','Draw a new hiding spot','Draw a Christmas morning','Draw the next adventure','Write a note to your elf','Draw your elf waving goodbye']
 for(let i=0;i<24;i++){
 if(i)doc.addPage()
 fill(g,'white');g.lineWidth=4;g.strokeRect(65,65,1145,1520)
 label(g,i===0?'My Elf Adventures':i<=pics.length?'Our Christmas Memories':prompts[i-pics.length-1],180,72,'black')
 if(i<=pics.length)fit(g,outline(pics[Math.max(i-1,0)]),1070,1120,825)
 else {g.font='70px Georgia';g.fillText('☆',140,320);g.fillText('☆',1110,1320)}
 label(g,i===0?'A coloring book for '+name:i<=pics.length?'Adventure '+i:'By '+name,1490,55,'black')
 doc.addImage(c.toDataURL('image/jpeg',.92),'JPEG',0,0,612,792)
 }
 return doc.output('blob')
}
async function demo(){
 let im=new Image();im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(document.querySelector('svg')));await im.decode()
 return ['#ffe5bb','#a6d5c3','#ffd3cb','#bad8ee','#ffedb1'].map((color,i)=>{
 let c=canvas(700,780),g=c.getContext('2d');fill(g,color);label(g,['Hello!','A gift for you','Hide & seek','Color me!','See you soon!'][i],130,65)
 g.translate(350,410);g.rotate((i-2)*.12);g.drawImage(im,-350,-197,700,394);return c
 })
}
async function movie(ctx,pics,name){
 let clips=await Promise.all(lines.map(async(_,i)=>ctx.decodeAudioData(await (await fetch(i+'.mp3')).arrayBuffer())))
 let duration=clips.reduce((s,b)=>s+b.duration,0)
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
 function frame(){
 let time=Math.max(0,ctx.currentTime-start),i=ends.findIndex(v=>v>time)
 if(i<0){rec.stop();return}
 fill(g,'#104637');label(g,'✦   NORTH POLE POST   ✦',88,29,'#f9c963');label(g,'Dear '+name+',',186,66,'#fff8e6')
 g.fillStyle='#fff8e6';g.fillRect(40,240,640,690)
 fit(g,pics[Math.floor(time/duration*pics.length)],602,650,585)
 let rows=[''];g.font='bold 42px Georgia'
 for(let word of lines[i].split(' ')){
 if(g.measureText(rows.at(-1)+word).width>610)rows.push('')
 rows[rows.length-1]+=word+' '
 }
 rows.forEach((s,j)=>label(g,s.trim(),1010+j*53,42,'#fff8e6'))
 label(g,'♥',1230,42,'#f9c963')
 note('Making your video · '+Math.floor(time/duration*100)+'% · Keep this tab open')
 requestAnimationFrame(frame)
 }
 frame();return done
}
function link(blob,title,file){
 let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file;a.textContent=title;$('result').append(a);return a.href
}
async function make(sample){
 if(!sample&&photos.length<5)return note('Add at least 5 photos to get started.')
 $('formBox').hidden=true;note('Preparing your keepsakes…')
 let ctx
 try{
 ctx=new AudioContext();await ctx.resume()
 let pics=sample?await demo():photos,name=$('kid').value.trim()||(sample?'Rosie':'little friend')
 link(book(pics,name),'Download coloring book · PDF','elf-book.pdf')
 let blob=await movie(ctx,pics,name),v=document.createElement('video')
 v.controls=v.playsInline=true;v.src=link(blob,'Save video','elf.'+blob.type.split('/')[1]);$('result').prepend(v);note('Your keepsakes are ready. Free during preview.')
 }catch(e){console.error(e);note('Export interrupted. Try the latest Safari or Chrome.')}
 finally{ctx?.close();let b=document.createElement('button');b.textContent='Start over';b.onclick=()=>location.reload();$('result').append(b)}
}
$('go').onclick=()=>make(false);$('sample').onclick=()=>make(true)
