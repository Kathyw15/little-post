// A local sketch only. Neither the input nor the canvas is used for fulfillment.
;(()=>{
 const input=$('tryPhoto'),out=$('tryResult'),status=$('tryStatus')
 $('tryButton').onclick=()=>{window.ceEvent?.('preview_clicked');input.click()}
 input.onchange=async()=>{
  const file=input.files[0]
  if(!file)return
  input.value=''
  $('tryButton').disabled=true
  status.textContent='Sketching your elf…'
  out.hidden=true
  const url=URL.createObjectURL(file)
  try{
   if(file.size>25*1024*1024||file.type==='image/svg+xml')throw Error()
   const photo=new Image()
   photo.src=url
   await photo.decode()
   const c=$('tryCanvas'),g=c.getContext('2d',{willReadFrequently:true})
   const scale=560/Math.max(photo.width,photo.height)
   const w=c.width=Math.round(photo.width*scale),h=c.height=Math.round(photo.height*scale)
   if(Math.min(w,h)<110)throw Error()
   g.fillStyle='#fff';g.fillRect(0,0,w,h)
   g.imageSmoothingQuality='high'
   g.drawImage(photo,0,0,w,h)
   const pixels=g.getImageData(0,0,w,h),d=pixels.data
   const gray=new Float32Array(w*h),tmp=new Float32Array(w*h)
   for(let i=0;i<gray.length;i++)gray[i]=d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11
   // Smooth fine texture before tracing high-contrast edges.
   for(let pass=0;pass<5;pass++){
    for(let i=0;i<gray.length;i++)tmp[i]=i%w===0||i%w===w-1?gray[i]:(gray[i-1]+2*gray[i]+gray[i+1])/4
    for(let i=0;i<gray.length;i++)gray[i]=i<w||i>=gray.length-w?tmp[i]:(tmp[i-w]+2*tmp[i]+tmp[i+w])/4
   }
   d.fill(255)
   for(let i=w+1;i<gray.length-w-1;i++){
    if(i%w===0||i%w===w-1)continue
    const x=gray[i+1]-gray[i-1],y=gray[i+w]-gray[i-w]
    const ink=Math.max(0,Math.sqrt(x*x+y*y)-13)*9
    d[i*4]=d[i*4+1]=d[i*4+2]=Math.max(24,255-ink)
   }
   g.putImageData(pixels,0,0)
   g.save()
   g.translate(w/2,h/2);g.rotate(-.38)
   g.textAlign='center';g.fillStyle='rgba(18,78,60,.32)'
   g.font='bold '+Math.min(24,w/12)+'px Georgia'
   for(let y=-360;y<=360;y+=90)g.fillText('ColorElves • PREVIEW',0,y)
   g.restore()
   out.hidden=false
   status.textContent='Quick sketch · Your finished coloring pages are redrawn without watermarks.'
   $('tryButton').textContent='Try another photo'
   window.ceEvent?.('preview_ready')
   status.scrollIntoView({block:'start'})
  }catch{
   status.textContent='Try a JPG or PNG under 25 MB. Crop very wide photos first.'
   window.ceEvent?.('preview_failed')
  }finally{URL.revokeObjectURL(url);$('tryButton').disabled=false}
 }
 $('tryContinue').onclick=()=>{window.ceEvent?.('preview_continue');orderFirst('files')}
})()
