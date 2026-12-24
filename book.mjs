// Embed the same full-page RGB JPEGs shown in the proof, without recompressing.
export async function letterBook(ids,read){
 const pieces=[],offsets=[0]
 let pos=0
 function add(bytes){pieces.push(bytes);pos+=typeof bytes==='string'?bytes.length:bytes.byteLength}
 function obj(id){offsets.push(pos);add(id+' 0 obj\n')}
 add('%PDF-1.4\n')
 obj(1);add('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')
 obj(2);add('<< /Type /Pages /Count '+ids.length+' /Kids ['+ids.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>\nendobj\n')
 for(const [i,id] of ids.entries()){
  const jpg=await read(id),n=3+i*3
  const draw='q 612 0 0 792 0 0 cm /Art Do Q\n'
  obj(n);add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /Art '+(n+2)+' 0 R >> >> /Contents '+(n+1)+' 0 R >>\nendobj\n')
  obj(n+1);add('<< /Length '+draw.length+' >>\nstream\n'+draw+'endstream\nendobj\n')
  obj(n+2);add('<< /Type /XObject /Subtype /Image /Width '+(i?1275:1020)+' /Height '+(i?1650:1320)+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpg.byteLength+' >>\nstream\n')
  add(jpg);add('\nendstream\nendobj\n')
 }
 const xref=pos
 add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n')
 for(const n of offsets.slice(1))add(String(n).padStart(10,'0')+' 00000 n \n')
 add('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n')
 return new Blob(pieces,{type:'application/pdf'})
}
