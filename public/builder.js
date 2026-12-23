const $=id=>document.getElementById(id), photos=[], note=s=>$('status').textContent=s;
function canvas(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c}
const nameOf=()=>$('kid').value.trim()||'little friend'
let portrait=null

let busy=false
function lock(on){
 busy=on
 for(const x of document.querySelectorAll('#builder input,#builder button,#builder select'))x.disabled=on
}
$('choose').onclick=()=>$('elf').click()
$('elf').onchange=async e=>{
 const file=e.target.files[0];if(!file)return
 lock(true);const src=URL.createObjectURL(file)
 try{
 let im=new Image();im.src=src;await im.decode()
 let k=Math.min(1,1200/Math.max(im.width,im.height))
 portrait=canvas(im.width*k,im.height*k);portrait.getContext('2d').drawImage(im,0,0,portrait.width,portrait.height)
 $('choose').textContent='Replace elf portrait'
 $('elfNote').textContent='Portrait added.'
 $('choose').prepend(portrait)
 }catch{$('elfNote').textContent='Try a JPG or PNG photo.'}finally{lock(false);URL.revokeObjectURL(src);e.target.value=''}
}

function selectPhoto(i){
 $('real').replaceChildren(photos[i])
 Array.from($('list').children).forEach((x,j)=>x.setAttribute('aria-pressed',String(i===j)))
}
function render(){
 document.querySelector('.gallery').hidden=!photos.length
 $('list').replaceChildren(...photos.map((p,i)=>{
  const el=document.createElement('button')
  el.style.backgroundImage='url('+p.toDataURL('image/jpeg',.65)+')'
  el.setAttribute('aria-label','Photo '+(i+1))
  el.onclick=()=>selectPhoto(i)
  return el
 }))
 if(photos.length)selectPhoto(photos.length-1)
 $('count').textContent=photos.length?photos.length+' of 10 photos added':''
 $('pick').hidden=photos.length===10
 $('pick').textContent=photos.length?'＋ Add photos':'＋ Choose photos'
}
$('remove').onclick=()=>{
 const i=Array.from($('list').children).findIndex(b=>b.getAttribute('aria-pressed')==='true')
 if(i>=0)photos.splice(i,1)
 render()
}
$('pick').onclick=()=>$('files').click()
$('files').onchange=async e=>{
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
 e.target.value='';render();lock(false)
}
