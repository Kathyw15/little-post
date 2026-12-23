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
 g.translate(482,style===2?746:785)
 g.rotate(.09)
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
 // Far leg passes behind the candy cane.
 limb('M10 121 Q165 157 155 198 L63 336',46,'#c51b22')
 g.save()
 g.rotate(-.33)
 const cane=new Path2D('M-388 143 H247 C383 143 383 -62 258 -62 Q178 -62 178 12')
 g.lineCap='round'
 for(const [width,color] of [[67,'#892138'],[61,'#fff6df'],[59,'#e3162a']]){
  g.lineWidth=width;g.strokeStyle=color
  if(width===59){g.lineCap='butt';g.setLineDash([36,38])}
  g.stroke(cane)
 }
 g.setLineDash([]);g.translate(0,-16);g.lineWidth=7;g.strokeStyle='#ffffff82';g.stroke(cane)
 g.restore()
 limb('M-45 -34 Q-136 57 -173 6 L-233 -116',38,'#ef3326')
 shape('M-253 -101 C-288 -175 -247 -217 -232 -145 Q-203 -169 -211 -116 Z','#fff6e1')
 shape('M-55 -48 Q-53 25 -75 139 Q-11 177 76 137 L55 -48Z',red)
 shape('M-97 -39 L-42 -77H44L99 -39L63 -34L46 -8L8 -28L-22 1L-41 -30L-81 -17Z','#fff9e8')
 limb('M-31 128 Q86 169 82 211 Q76 228 -108 342',51,'#e82726')
 limb('M46 -36 Q78 34 147 68',37,'#e82a23')
 shape('M129 82 Q137 45 166 46 C207 53 202 102 179 108 Q151 114 129 82','#fffae8')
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
 drawAward()
 paint($('jacket'),theme,portrait,name,custom)
 Array.from($('styles').children).forEach((b,i)=>{
  paint(b.firstChild,i,portrait,name,custom)
  b.setAttribute('aria-pressed',i===theme)
 })
}
function useFace(face,uploaded=false){
 custom=uploaded;portrait=face
 Array.from($('avatars').children).forEach((b,i)=>b.setAttribute('aria-pressed',uploaded?b.id==='choose':face===heads[i]))
 $('elfNote').textContent=uploaded?'Using your photo. Tap + to replace it.':ordered?'Tap + to use a close-up of your elf’s face.':'Tap + to order with your own elf.'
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
 $('awardSample').getContext('2d').drawImage($('diploma'),0,0,880,680)
 document.querySelector('.magic').classList.add('ready')
}).catch(()=>{$('elfNote').textContent='Cover art couldn’t load. Please refresh.'})

function drawAward(){
 if(!portrait)return
 const c=$('diploma'),g=c.getContext('2d')
 const title=($('honor').value==='custom'?$('ownHonor').value.trim():$('honor').value)||$('honor').options[0].text
 const name=$('kid').value.trim()||'Rosie', prize='An Elf Adventure Book'
 c.setAttribute('aria-label',[title,name,prize].join(' — '))
 const ink='#123f39',red='#b82f31',gold='#ce9136',cream='#fffae9'
 function disk(x,y,r,color){
  g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill()
 }
 function text(str,y,font,color=ink,x=880,max=1430){
  g.textAlign='center';g.fillStyle=color;g.font=font;g.fillText(str,x,y,max)
 }
 g.save()
 g.fillStyle=cream;g.fillRect(0,0,c.width,c.height)
 g.lineWidth=35
 for(let x=-1400;x<1800;x+=104){
  g.strokeStyle=(x+1400)%208===0?ink:red
  g.beginPath();g.moveTo(x,0);g.lineTo(x+1360,1360);g.stroke()
 }
 g.fillStyle=cream;g.fillRect(42,42,1676,1276)
 for(const [n,col,w] of [[63,ink,6],[80,gold,3]]){
  g.strokeStyle=col;g.lineWidth=w;g.strokeRect(n,n,1760-2*n,1360-2*n)
 }
 for(const x of [90,1670])for(const y of [90,1270]){
  g.save();g.translate(x,y);g.scale(x===90?1:-1,y===90?1:-1)
  for(const angle of [.06,.64,1.34]){
   g.save();g.rotate(angle);g.fillStyle=ink;g.beginPath();g.ellipse(72,0,78,22,0,0,7);g.fill();g.restore()
  }
  for(const [a,b] of [[0,0],[44,8],[14,42]])disk(a,b,23,red)
  g.restore()
 }
 for(const x of [285,1475]){
  text('✦',320,'100px Georgia',gold,x)
  text('✧',761,'88px Georgia',gold,x)
  text('✦',665,'44px Georgia',red,x===285?210:1550)
 }
 disk(880,217,120,'#f8e8bb')
 g.save();g.beginPath();g.arc(880,217,119,0,7);g.clip()
 if(custom){
  const n=Math.min(portrait.width,portrait.height)
  g.drawImage(portrait,(portrait.width-n)/2,(portrait.height-n)/2,n,n,760,97,240,240)
 }else g.drawImage(portrait,790,99,180,238)
 g.restore()
 text('N O R T H   P O L E    •    H O N O R   R O L L',402,'bold 36px Georgia')
 text(title,548,'bold 119px Georgia',red)
 text('Proudly presented to',635,'italic 56px Georgia')
 text(name,814,'bold 174px Pen, Georgia',ink,880,1040)
 g.fillStyle=gold;g.fillRect(352,848,1056,3)
 text('Y O U R   P R I Z E',935,'bold 37px Georgia',red)
 text(prize,1039,'bold 76px Georgia')
 text('With love, your elf',1192,'bold 91px Pen, cursive',ink)
 for(let i=0;i<18;i++)disk(1424+85*Math.cos(i*.349),1160+85*Math.sin(i*.349),21,gold)
 disk(1424,1160,91,red);disk(1424,1160,82,cream)
 text('★',1198,'109px Georgia',gold,1424)
 g.restore()
}
let lastAward=$('honor').value
$('honor').onchange=()=>{
 if(!ordered&&$('honor').value==='custom'){
  $('honor').value=lastAward
  orderFirst('award')
  return
 }
 lastAward=$('honor').value
 $('ownHonor').hidden=$('honor').value!=='custom'
 if(!$('ownHonor').hidden)$('ownHonor').focus()
 drawAward()
}
$('ownHonor').oninput=drawAward
document.fonts.ready.then(drawAward)
