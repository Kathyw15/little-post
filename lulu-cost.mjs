import shipping from './api/shipping.js'

export async function quoteCost(e,o){
 const a=JSON.parse(o.customer)?.address
 const service=JSON.parse(o.shipping)?.service
 if(!a?.line1||!a.city||!a.country||!a.postal_code||!service)return {error:'Review the delivery address and shipping method.'}
 if(!e.LULU_CLIENT_KEY||!e.LULU_CLIENT_SECRET)return {error:'Configure LULU_CLIENT_KEY and LULU_CLIENT_SECRET in Production secrets.'}
 const country=a.country.toUpperCase(),state=(a.state||'').toUpperCase(),postcode=a.postal_code.toUpperCase()
 let options=[]
 await shipping({method:'POST',body:{country,state,postcode,quantity:o.qty}},{writeHead(){},end(s){options=JSON.parse(s)}})
 const level=options.find(x=>(x.carrier_service_name||x.level)===service)?.level
 if(!level)return {error:'Cannot verify the selected delivery service. Check the address and retry.'}
 const post=(path,headers,body)=>fetch('https://api.lulu.com/'+path,{method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),headers,body})
 const auth=await post('auth/realms/glasstree/protocol/openid-connect/token',{
  Authorization:'Basic '+btoa(e.LULU_CLIENT_KEY+':'+e.LULU_CLIENT_SECRET),'Content-Type':'application/x-www-form-urlencoded'
 },'grant_type=client_credentials')
 const token=auth.ok&&(await auth.json()).access_token
 if(!token)return {error:'Lulu authentication failed. Check the production credentials.'}
 const result=await post('print-job-cost-calculations/',{Authorization:'Bearer '+token,'Content-Type':'application/json'},JSON.stringify({
  currency:'USD',shipping_option:level,
  shipping_address:{street1:a.line1,street2:a.line2||'',city:a.city,country_code:country,postcode,...state&&{state_code:state}},
  line_items:[{pod_package_id:'0850X1100.FC.STD.PB.060UW444.MXX',page_count:32,quantity:o.qty}]
 }))
 const data=result.ok&&await result.json()
 const total=Number(data.total_cost_incl_tax)
 if(data.currency!=='USD'||!Number.isFinite(total)||total<=0)return {error:'No USD cost available. Check destination and shipping option.'}
 const amount=v=>v!=null&&v!==''&&Number.isFinite(Number(v))?Number(v):null
 return {total,shipping:amount(data.shipping_cost?.total_cost_excl_tax),tax:amount(data.total_tax)}
}
