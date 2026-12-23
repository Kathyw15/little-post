import fs from 'node:fs'
const production=process.argv.includes('--production')
const cfg=JSON.parse(fs.readFileSync('wrangler.jsonc'))
if(production&&!process.env.D1_ID)throw Error('Provide D1_ID')
Object.assign(cfg,{
 compatibility_date:'2025-12-01',
 compatibility_flags:['nodejs_compat'],
 d1_databases:[{binding:'DB',database_name:'colorelves-orders',database_id:production?process.env.D1_ID:'00000000-0000-0000-0000-000000000001'}],
 r2_buckets:[{binding:'MEDIA',bucket_name:'colorelves-private'}],
 triggers:{crons:['*/15 * * * *']},
 vars:{SITE:production?'https://colorelves.com':'http://localhost:8791'}
})
if(!production){
 delete cfg.ai;delete cfg.routes
 cfg.name='colorelves-local'
 cfg.main='tests/local-worker.mjs'
 cfg.vars={...cfg.vars,ADMIN_SECRET:'local-only',MEDIA_URL:'https://mock.invalid',MEDIA_TOKEN:'local-only',STRIPE_SECRET:'sk_test_local',WEBHOOK_SECRET:'whsec_local',MAIL_FROM:'test@example.invalid',RESEND_KEY:'local'}
}
fs.writeFileSync(production?'production-commerce.json':'local-commerce.json',JSON.stringify(cfg,null,2))
