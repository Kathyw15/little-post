module.exports=async function handler(req,res){
 const finish=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
 if(req.method!=='POST')return finish(405,[])
 try{
 let body=req.body
 if(!body){let s='';for await(const chunk of req){s+=chunk;if(s.length>1024)return finish(413,[])}body=JSON.parse(s)}
 let {country,state,postcode}=body
 if(!/^[A-Z]{2}$/.test(country)||!/^[A-Z0-9]{0,4}$/.test(state)||!/^[A-Z0-9 -]{0,14}$/.test(postcode))return finish(400,[])
 let r=await fetch('https://api.lulu.com/shipping-options/',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(9000),body:JSON.stringify({
 currency:'USD',line_items:[{quantity:body.quantity===2?2:1,page_count:24,pod_package_id:'0850X1100.BW.STD.SS.060UW444.GXX'}],
 shipping_address:{country,...state&&{state},...postcode&&{postcode}}})})
 if(!r.ok)return finish(r.status===400?400:503,[])
 let options=await r.json()
 finish(200,options.filter(o=>!o.business_only&&o.is_active!==false&&o.currency==='USD'&&o.cost_excl_tax!=null&&o.min_delivery_date&&o.max_delivery_date))
 }catch{finish(503,[])}
}
