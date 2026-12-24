import assert from 'node:assert/strict'
import {quoteCost} from '../lulu-cost.mjs'
const order={qty:2,customer:JSON.stringify({name:'Private',address:{line1:'Example',city:'London',country:'GB',postal_code:'SW1A 1AA'}}),shipping:'{"service":"Mail","cost":0}'}
const calls=[]
global.fetch=async(url,init)=>{
 calls.push(new URL(url).pathname)
 assert.ok(!init.body.includes('Private'))
 if(calls.length===1)return Response.json([{carrier_service_name:'Mail',level:'MAIL',currency:'USD',cost_excl_tax:6,min_delivery_date:'a',max_delivery_date:'b'}])
 if(calls.length===2)return Response.json({access_token:'mock'})
 const data=JSON.parse(init.body)
 assert.equal(data.line_items[0].quantity,2)
 assert.equal(data.line_items[0].page_count,32)
 assert.equal(data.shipping_option,'MAIL')
 assert.equal(data.shipping_address.country_code,'GB')
 return Response.json({currency:'USD',total_cost_incl_tax:'20.10',shipping_cost:{total_cost_excl_tax:'6'},total_tax:'1'})
}
assert.ok((await quoteCost({},order)).error)
assert.deepEqual(await quoteCost({LULU_CLIENT_KEY:'test',LULU_CLIENT_SECRET:'mock'},order),{total:20.1,shipping:6,tax:1})
assert.deepEqual(calls,['/shipping-options/','/auth/realms/glasstree/protocol/openid-connect/token','/print-job-cost-calculations/'])
