// Embed the same full-page RGB JPEGs shown in the proof, without recompressing.
export async function letterBook(ids,read,printed=false){
 const pieces=[],offsets=[0]
 let pos=0
 function add(bytes){pieces.push(bytes);pos+=typeof bytes==='string'?bytes.length:bytes.byteLength}
 function obj(id){offsets.push(pos);add(id+' 0 obj\n')}
 add(printed?'%PDF-1.5\n':'%PDF-1.4\n')
 obj(1);add('<< /Type /Catalog /Pages 2 0 R '+(printed?'/PageLayout /TwoPageRight ':'')+'>>\nendobj\n')
 obj(2);add('<< /Type /Pages /Count '+ids.length+' /Kids ['+ids.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>\nendobj\n')
 for(const [i,id] of ids.entries()){
  const jpg=await read(id),n=3+i*3
  // Printed pages use white trim margins and extra clearance on the binding edge.
  const draw=printed?'q 558 0 0 722 '+(i%2?18:36)+' 35 cm /Art Do Q\n':'q 612 0 0 792 0 0 cm /Art Do Q\n'
  const [width,height]=printed?jpegSize(jpg):i?[1275,1650]:[1020,1320]
  obj(n);add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /Art '+(n+2)+' 0 R >> >> /Contents '+(n+1)+' 0 R >>\nendobj\n')
  obj(n+1);add('<< /Length '+draw.length+' >>\nstream\n'+draw+'endstream\nendobj\n')
  obj(n+2);add('<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpg.byteLength+' >>\nstream\n')
  add(jpg);add('\nendstream\nendobj\n')
 }
 const xref=pos
 add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n')
 for(const n of offsets.slice(1))add(String(n).padStart(10,'0')+' 00000 n \n')
 add('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n')
 return new Blob(pieces,{type:'application/pdf'})
}

function jpegSize(data){
 const b=new Uint8Array(data)
 for(let i=2;i+8<b.length&&b[i]===255;){
  const marker=b[i+1],size=b[i+2]*256+b[i+3]
  if([192,193,194].includes(marker))return [b[i+7]*256+b[i+8],b[i+5]*256+b[i+6]]
  if(size<2||marker===218)break
  i+=size+2
 }
 throw Error('Invalid interior JPEG')
}
