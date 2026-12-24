import fs from 'node:fs'
const production=process.argv.includes('--production')
const cfg=JSON.parse(fs.readFileSync('wrangler.jsonc'))
if(production){
 const id=process.env.D1_ID?.toLowerCase()
 if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)||id.startsWith('00000000-')||cfg.previews.d1_databases.some(db=>db.database_id===id)){
  throw Error('Provide a dedicated production D1_ID')
 }
 delete cfg.previews
 cfg.workers_dev=false
 cfg.preview_urls=false
}
Object.assign(cfg,{
 compatibility_date:'2025-12-01',
 compatibility_flags:['nodejs_compat'],
 d1_databases:[{binding:'DB',database_name:'colorelves-orders',database_id:production?process.env.D1_ID:'00000000-0000-0000-0000-000000000001'}],
 r2_buckets:[{binding:'MEDIA',bucket_name:'colorelves-private'}],
 triggers:{crons:['*/15 * * * *']},
 vars:{SITE:production?'https://colorelves.com':'http://localhost:8791'}
})
if(production)cfg.vars.MEDIA_URL='https://colorelves-forest.onrender.com'
if(!production){
 delete cfg.ai;delete cfg.routes
 cfg.name='colorelves-local'
 cfg.main='tests/local-worker.mjs'
 cfg.vars={...cfg.vars,ADMIN_SECRET:'local-only',MEDIA_URL:'https://mock.invalid',MEDIA_TOKEN:'local-only',STRIPE_SECRET:'sk_test_local',WEBHOOK_SECRET:'whsec_local',MAIL_FROM:'test@example.invalid',RESEND_KEY:'local'}
}
fs.writeFileSync(production?'production-commerce.json':'local-commerce.json',JSON.stringify(cfg,null,2))
