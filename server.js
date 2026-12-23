const fs=require('node:fs')
require('node:http').createServer((req,res)=>{
 const path=req.url.split('?')[0]
 if(path==='/api/shipping')return require('./api/shipping')(req,res)
 const file=path==='/'?'index.html':path.slice(1)
 const mime={webp:'image/webp',png:'image/png',html:'text/html',js:'text/javascript',mp3:'audio/mpeg',mp4:'video/mp4',css:'text/css',pdf:'application/pdf'}[file.split('.').pop()]
 if(!mime||!/^(adventures\/)?[-.\w]+$/.test(file)||!fs.existsSync('public/'+file)){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',mime);fs.createReadStream('public/'+file).pipe(res)
}).listen(3000,'0.0.0.0')
