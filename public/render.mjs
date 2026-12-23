export async function prepareGift(){
 function awardFile(){
  const award=new jspdf.jsPDF({orientation:"landscape",unit:"pt",format:"letter"})
  award.addImage($("diploma").toDataURL("image/jpeg",.98),"JPEG",0,0,792,612)
  return award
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
 const w=c.width,h=c.height,n=w*h,detail=active.draft.detail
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
function coverArt(){return $('jacket')}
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
function page(i){
 let c=canvas(1275,1650),g=c.getContext('2d')
 fill(g,'white');label(g,nameOf()+'’s elf adventures',140,75,'black')
 fit(g,outline(photos[i]),1110,1250,837)
 label(g,'✦   '+(i+1)+'   ✦',1550,46,'black')
 return c
}

 const doc=new jspdf.jsPDF({unit:'pt',format:'letter'})
 await document.fonts.ready
 doc.addImage(coverArt().toDataURL('image/jpeg',.95),'JPEG',0,0,612,792)
 const spreads=[]
 for(let i=0;i<photos.length;i++){
  $('notice').textContent='Making page '+(i+1)+' of '+photos.length+'…'
  await new Promise(r=>setTimeout(r,20))
  const proof=canvas(1530,990),ctx=proof.getContext('2d')
  for(const [side,c] of [storyPage(i),page(i)].entries()){
   ctx.drawImage(c,side*765,0,765,990)
   doc.addPage()
   doc.addImage(c.toDataURL('image/jpeg',.95),'JPEG',0,0,612,792)
   c.width=0
  }
  spreads.push(await saveAsset(proof))
  proof.width=0
 }
 $('notice').textContent='Saving your book and award…'
 const upload=async pdf=>(await call('asset'+scope(),pdf.output('blob'))).id
 const book=await upload(doc),award=await upload(awardFile())
 await call('submit'+scope(),{book,award,spreads,version:active.version})
}
