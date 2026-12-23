const scene=new Image(), sheet=new Image(), heads=[]
scene.src='worlds.webp'
sheet.src='faces.webp'
let theme=0, custom=false
function paint(c,style,head,name,photo){
 const g=c.getContext('2d')
 g.save()
 g.scale(c.width/1020,c.height/1320)
 g.drawImage(scene,style*512+5,0,502,1024,0,0,1020,1320)
 g.textAlign='center'
 g.shadowColor='#210d01';g.shadowBlur=6
 function line(text,y,font,color='#fff4d2'){
  g.font=font+' Georgia,serif';g.fillStyle=color;g.fillText(text,510,y,720)
 }
 line(name+'’s',258,'italic bold 103px','#ffd579')
 line('Elf Adventures',363,'bold 106px')
 line('✦   A Christmas Coloring Book   ✦',429,'italic 42px','#ffdc93')
 g.shadowBlur=0
 g.translate(style===0?549:515,style===2?738:757)
 g.rotate(.16)
 if(style===2)g.scale(.86,.86);else g.scale(.94,.94)
 const red=g.createLinearGradient(-77,0,77,0)
 red.addColorStop(0,'#ae0d1b');red.addColorStop(.6,'#f63727');red.addColorStop(1,'#960726')
 function shape(path,color){g.fillStyle=color;g.fill(new Path2D(path))}
 function limb(path,width,light){
  g.lineCap='round';g.lineJoin='round'
  for(const [w,color] of [[width,'#9f101d'],[width-7,light]]){
   g.strokeStyle=color;g.lineWidth=w;g.stroke(new Path2D(path))
  }
 }
 limb('M-32 129 Q-97 183 -134 215 Q-155 234 -179 391',48,'#d32123')
 limb('M38 134 Q37 243 56 275 Q78 317 113 413',49,'#e62b22')
 limb('M-45 -34 Q-136 57 -173 6 L-233 -116',38,'#ef3326')
 limb('M50 -36 Q154 96 194 4 L226 -90',38,'#e92f27')
 shape('M-253 -101 C-288 -175 -247 -217 -232 -145 Q-203 -169 -211 -116 Z M204 -97 Q190 -160 222 -121 C244 -196 281 -145 245 -80 Z','#fff6e1')
 shape('M-55 -48 Q-53 25 -75 139 Q-11 177 76 137 L55 -48Z',red)
 shape('M-97 -39 L-42 -77H44L99 -39L63 -34L46 -8L8 -28L-22 1L-41 -30L-81 -17Z','#fff9e8')
 if(photo){
  g.beginPath();g.arc(0,-157,99,0,7);g.lineWidth=6;g.strokeStyle='#f8ce75';g.stroke();g.clip()
  const n=Math.min(head.width,head.height)
  g.drawImage(head,(head.width-n)/2,(head.height-n)/2,n,n,-99,-256,198,198)
 }else g.drawImage(head,-94,-302,188,249)
 g.restore()
 c.setAttribute('aria-label',name+'’s Elf Adventures')
}
function refreshJacket(){
 if(!portrait||!heads.length)return
 const name=$('kid').value.trim()||'Rosie'
 paint($('jacket'),theme,portrait,name,custom)
 Array.from($('styles').children).forEach((b,i)=>{
  paint(b.firstChild,i,portrait,name,custom)
  b.setAttribute('aria-pressed',i===theme)
 })
}
function useFace(face,uploaded=false){
 custom=uploaded;portrait=face
 Array.from($('avatars').children).forEach((b,i)=>b.setAttribute('aria-pressed',uploaded?b.id==='choose':face===heads[i]))
 $('elfNote').textContent=uploaded?'Using your photo. Tap + to replace it.':'Tap + to use a close-up of your elf’s face.'
 refreshJacket()
}
$('kid').addEventListener('input',refreshJacket)
Promise.all([scene.decode(),sheet.decode()]).then(()=>{
 for(let i=0;i<4;i++){
  const h=canvas(460,620),b=document.createElement('button')
  h.getContext('2d').drawImage(sheet,108+i%2*575,6+Math.floor(i/2)*626,460,620,0,0,460,620)
  heads.push(h);b.append(h);b.setAttribute('aria-label',['Pip','Jingle','Holly','Cocoa'][i])
  b.onclick=()=>useFace(h);$('choose').before(b)
 }
 ;['Moonlit forest','Gingerbread village','Christmas train'].forEach((title,i)=>{
  const b=document.createElement('button')
  b.setAttribute('aria-label',title);b.append(canvas(204,264));b.onclick=()=>{theme=i;refreshJacket()}
  $('styles').append(b)
 })
 $('sample').width=510;$('sample').height=660
 paint($('sample'),0,heads[0],'Rosie',false)
 useFace(portrait||heads[0],custom)
 document.querySelector('.magic').classList.add('ready')
}).catch(()=>{$('elfNote').textContent='Cover art couldn’t load. Please refresh.'})
