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
 g.translate(510,style===2?865:914)
 if(style===2)g.scale(.88,.88)
 const red=g.createLinearGradient(-100,0,100,0)
 red.addColorStop(0,'#ac0a20');red.addColorStop(.5,'#fa3025');red.addColorStop(1,'#940421')
 function shape(path,color){g.fillStyle=color;g.fill(new Path2D(path))}
 g.fillStyle='#53334b44';g.beginPath();g.ellipse(0,306,194,24,0,0,7);g.fill()
 for(let side of [-1,1]){
  g.save();g.scale(side,1)
  g.fillStyle='#fff5df';g.fillRect(31,116,46,153)
  g.fillStyle='#d41b23';for(let y=140;y<260;y+=35)g.fillRect(31,y,46,18)
  shape('M23 245H83Q105 286 149 262Q162 328 24 307Z','#241f30')
  g.restore()
 }
 shape('M-62 -22Q-183 28 -198 -114L-150 -119Q-129 -38 -54 -82L54 -82Q146 -54 174 51L132 62L81 15L108 141Q0 172 -108 141Z',red)
 shape('M-193 -93C-262 -141 -195 -199 -171 -140Q-125 -155 -150 -104Z M130 51C104 131 215 121 174 39Z','#fff7e6')
 shape('M-94 77Q0 93 94 77L99 111Q0 128 -99 111Z','#362132')
 g.strokeStyle='#fbc155';g.lineWidth=10;g.strokeRect(-27,82,54,38)
 shape('M-119 -52L-64 -93H64L119 -52L74 -14L43 -34L0 2L-44 -34L-77 -14Z','#fff6df')
 if(photo){
  g.beginPath();g.arc(0,-226,164,0,7);g.stroke();g.clip()
  const n=Math.min(head.width,head.height)
  g.drawImage(head,(head.width-n)/2,(head.height-n)/2,n,n,-164,-390,328,328)
 }else g.drawImage(head,-154,-456,308,397)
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
