export const isLiveKey=key=>typeof key==='string'&&/^(sk|rk)_live_[a-zA-Z0-9]+$/.test(key)
export const liveMedia='https://colorelves-forest.onrender.com'
export function validPaymentMode(e){
 if(e.SITE==='https://colorelves.com'){
  return e.ENABLE_LIVE==='yes'&&isLiveKey(e.STRIPE_SECRET)&&
   e.WEBHOOK_SECRET?.startsWith('whsec_')&&e.MEDIA_URL===liveMedia&&
   e.MEDIA_TOKEN?.length>=32&&!!e.ADMIN_SECRET&&!!e.DB&&!!e.MEDIA&&!!e.BOX&&!!e.AI
 }
 return e.MEDIA_URL!==liveMedia&&e.STRIPE_SECRET?.startsWith('sk_test_')&&e.ENABLE_LIVE!=='yes'
}
