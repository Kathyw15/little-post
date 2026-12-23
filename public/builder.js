const $=id=>document.getElementById(id), photos=[], note=s=>$('status').textContent=s;
function canvas(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c}
const nameOf=()=>$('kid').value.trim()||'little friend'
let portrait=null

let busy=false, ordered=false, requested='files'
function orderFirst(kind){
 requested=kind
 $('guide').textContent='After payment, you can '+({elf:'upload your elf portrait',award:'write a custom award',files:'add your 5–10 adventure photos'})[kind]+'.'
 $('shipping').scrollIntoView({block:'start'})
}
function lock(on){
 busy=on
 for(const x of document.querySelectorAll('#builder input,#builder button,#builder select'))x.disabled=on
}
$('choose').onclick=()=>ordered?$('elf').click():orderFirst('elf')
$('elf').onchange=async e=>{
 if(!ordered){e.target.value="";return}
 const file=e.target.files[0];if(!file)return
 lock(true);const src=URL.createObjectURL(file)
 try{
 let im=new Image();im.src=src;await im.decode()
 let k=Math.min(1,1200/Math.max(im.width,im.height))
 portrait=canvas(im.width*k,im.height*k);portrait.getContext('2d').drawImage(im,0,0,portrait.width,portrait.height)
 useFace(portrait,true);queueSave()
 }catch{$('elfNote').textContent='Try a JPG or PNG photo.'}finally{lock(false);URL.revokeObjectURL(src);e.target.value=''}
}

function selectPhoto(i){
 if(ordered)showPhoto(i)
 Array.from($('list').children).forEach((x,j)=>x.setAttribute('aria-pressed',String(i===j)))
}
function render(){
 $('sort').hidden=photos.length<1
 $('demo').hidden=ordered
 $('make').hidden=photos.length<5
 document.querySelector('.gallery').hidden=!photos.length
 $('list').replaceChildren(...photos.map((p,i)=>{
  const el=document.createElement('button')
  el.style.backgroundImage='url('+p.toDataURL('image/jpeg',.65)+')'
  el.setAttribute('aria-label','Photo '+(i+1))
  el.onclick=()=>selectPhoto(i)
  return el
 }))
 $('photoEditor').hidden=!photos.length
 if(photos.length)selectPhoto(photos.length-1)
 $('count').textContent=photos.length?photos.length+' of 10 photos added':''
 $('pick').hidden=photos.length===10
 $('pick').textContent=photos.length?'＋ Add photos':'＋ Upload my photos'
}
$('remove').onclick=()=>{
 const i=Array.from($('list').children).findIndex(b=>b.getAttribute('aria-pressed')==='true')
 if(i>=0)photos.splice(i,1)
 render();updateMake();queueSave()
}
$('pick').onclick=()=>ordered?$('files').click():orderFirst('files')
$('files').onchange=async e=>{
 if(!ordered){e.target.value="";return}
 lock(true);let bad=0,added=[]
 let replace=false
 for(let file of e.target.files){
 if(added.length+(replace?0:photos.length)>=10)break
 let src=URL.createObjectURL(file)
 try{
 let im=new Image();im.src=src;await im.decode()
 let k=Math.min(1,1300/Math.max(im.width,im.height)),c=canvas(k*im.width,k*im.height)
 c.getContext('2d').drawImage(im,0,0,c.width,c.height);added.push(c)
 }catch{bad++}finally{URL.revokeObjectURL(src)}
 }
 if(added.length){if(replace)photos.length=0;photos.push(...added)}
 $('notice').textContent=bad?'Some photos did not open. Try JPG or PNG.':e.target.files.length>added.length?'Only the first 10 photos fit.':''
 e.target.value='';render();lock(false);queueSave();draftStories(added)
}

const sampleLines=[
 'I floated in on a tiny parachute, just in time for Christmas!',
 'Three rolls of paper later, I was a snowman!',
 'I gave the bananas silly faces so you’d smile at breakfast.',
 'I read the bears a bedtime story. One of them snored!',
 'All aboard the shoe train! Next stop, the North Pole.'
]
const sampleArt=sampleLines.map((text,i)=>{
 const art=new Image()
 art.src="adventures/0"+(i+1)+".png"
 art.alt=text
 return art
})
let page=0, startX=null
function chapterLines(i){
 const name=$('kid').value.trim()||'Rosie'
 return ["Elf’s Day "+(i+1),'at '+name+'’s Home']
}
function storyColor(i){return i%2?'#984b4c':'#16493e'}
function setChapter(side,heading,i){
 const [day,home]=chapterLines(i)
 const script=document.createElement('em')
 script.textContent=day.slice(6)
 heading.replaceChildren(day.slice(0,6),script,'\n'+home)
 side.style.backgroundColor=storyColor(i)
}
$('kid').addEventListener('input',()=>{
 const heading=$('spread')?.querySelector('.story strong')
 if(heading)setChapter(heading.parentElement,heading,page)
})
function turn(i,animate=true){
 const book=$('spread'),forward=(i===0&&page===4)||(i>page&&i-page!==4)
 const left=document.createElement('div'),right=document.createElement('div')
 left.className='story';right.className='drawing'
 const heading=document.createElement('strong'),copy=document.createElement('span')
 setChapter(left,heading,i)
 copy.textContent=sampleLines[i]
 left.append(heading,copy)
 right.append(sampleArt[i])
 book.replaceChildren(left,right)
 if(animate&&page!==i&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  // Animate only a paper highlight so neither page can mirror across the spine.
  const leaf=document.createElement('div')
  leaf.className='leaf '+(forward?'drawing':'story')
  leaf.setAttribute('aria-hidden','true')
  leaf.style.background='linear-gradient(90deg,#a4875b22,#fff9eaae,#80491c24)'
  book.append(leaf)
  leaf.animate([
   {transform:'rotateY(0deg)',opacity:0},
   {opacity:.85,offset:.35},
   {transform:forward?'rotateY(-89deg)':'rotateY(89deg)',opacity:0}
  ],{duration:300,easing:'ease-out',fill:'forwards'}).onfinish=()=>leaf.remove()
 }
 page=i
 Array.from($('shots').children).forEach((item,n)=>item.setAttribute('aria-pressed',n===page))
 $('pageHint').textContent='Sample '+(i+1)+' of 5 · Swipe or tap to turn'
}
sampleLines.forEach((text,i)=>{
 const button=document.createElement('button'),img=new Image()
 img.src='adventures/0'+(i+1)+'.webp';img.alt=text
 button.append(img);button.onclick=()=>turn(i);$('shots').append(button)
})
turn(0,false)
$('spread').onpointerdown=e=>{startX=e.clientX}
$('spread').onpointercancel=()=>{startX=null}
$('spread').onpointerup=e=>{
 if(startX===null)return
 const rect=e.currentTarget.getBoundingClientRect(),dx=e.clientX-startX
 const next=Math.abs(dx)>18?dx<0:e.clientX>rect.left+rect.width/2
 startX=null
 turn((page+(next?1:4))%5)
}
