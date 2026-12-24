// PDF leaf 1 is a recto. The jacket is never part of the interior.
export function interior(spreads,title,certificate){
 if(!title||!certificate||spreads.length<3||spreads.length>10||
  spreads.some(pair=>pair.length!==2||!pair.every(Boolean)))throw Error('Incomplete print spreads')
 const pages=[title,...spreads.flat()]
 // Reserve the last spread for the goodbye letter.
 for(let i=0;i<15-spreads.length;i++){
  const theme=i===14-spreads.length?11:i
  pages.push('/activities/'+theme+'-left.jpg','/activities/'+theme+'-right.jpg')
 }
 return [...pages,certificate]
}

export function personalPage(c,name,award){
 const g=c.getContext('2d')
 g.scale(c.width/850,c.height/1100)
 const green='#104834',red='#ac302b',gold='#bc893c'
 g.fillStyle='#fffaf0';g.fillRect(0,0,850,1100)
 for(const margin of [66,75]){
  g.strokeStyle=margin===66?green:gold;g.lineWidth=margin===66?5:2
  g.strokeRect(margin,margin,850-2*margin,1100-2*margin)
 }
 function label(s,y,font,color){
  g.font=font;g.textAlign='center';g.fillStyle=color;g.fillText(s,425,y,645)
 }
 label('✦     C O L O R E L V E S     ✦',167,'bold 20px Arial',red)
 if(award){
  label('A little applause',275,'italic 64px Georgia',green)
  label('for '+name,346,'bold 50px Georgia',green)
  g.drawImage(award,108,400,634,490)
  label('With love from the North Pole',970,'italic 30px Georgia',red)
 }else{
  label('My Elf Adventures',322,'bold 65px Georgia',green)
  label('This book belongs to',444,'italic 37px Georgia',green)
  label(name,550,'bold 78px Georgia',red)
  g.fillStyle=gold;g.fillRect(165,588,520,2)
  label('Can you find me on every page of our story?',708,'30px Georgia',green)
  label('Bring your crayons. I’ll bring the mischief.',757,'30px Georgia',green)
  label('With love, your elf',879,'italic 40px Georgia',red)
  label('✦',965,'44px Georgia',gold)
 }
 return c
}
