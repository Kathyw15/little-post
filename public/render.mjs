import {personalPage} from './keepsake.mjs'
export async function prepareGift(){
 const printed=order.mode==='deliver'
 function awardFile(){
  const award=new jspdf.jsPDF({orientation:"landscape",unit:"pt",format:"letter"})
  award.addImage($("diploma").toDataURL("image/jpeg",.98),"JPEG",0,0,792,612)
  return award
 }
function fill(g,color){g.fillStyle=color;g.fillRect(0,0,g.canvas.width,g.canvas.height)}
function coverArt(){return $('jacket')}
function storyPage(i){
 const c=printed?canvas(2550,3300):canvas(1275,1650),g=c.getContext('2d')
 if(printed)g.scale(2,2)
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
 g.font='bold 68px Georgia';g.fillStyle='#ffdfa4';g.fillText('✦',637.5,1370);return c
}

 await document.fonts.ready
 const stories=[]
 const cover=await saveAsset(coverArt())
 for(let i=0;i<photos.length;i++){
  $('notice').textContent='Packing story '+(i+1)+' of '+photos.length+'…'
  const c=storyPage(i)
  stories.push(await saveAsset(c))
  c.width=0
 }
 const award=(await call('asset'+scope(),awardFile().output('blob'))).id
 const ends=[]
 if(printed){
  for(const diploma of [null,$('diploma')]){
   const page=personalPage(canvas(2550,3300),initial().name,diploma)
   try{ends.push(await saveAsset(page))}finally{page.width=0}
  }
 }
 await call('submit'+scope(),{cover,award,stories,ends,version:active.version})
}
