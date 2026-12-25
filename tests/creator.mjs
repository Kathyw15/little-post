import assert from 'node:assert/strict'
const Origin='http://localhost:8791'
const code='local-test-'+crypto.randomUUID(),email=code+'@example.invalid'
const claim=token=>fetch(Origin+'/api/creator',{method:'POST',headers:{Origin,'Content-Type':'application/json'},body:JSON.stringify({email,code:token,kid:'Jo',mode:'deliver',qty:2})})
assert.equal((await claim('invalid')).status,403)
assert.deepEqual((await Promise.all([claim(code),claim(code)])).map(r=>r.status).sort(),[200,409])
const orders=await (await fetch(Origin+'/api/orders',{headers:{Authorization:'Bearer local-only'}})).json()
const items=orders.items.filter(o=>o.email===email)
assert.equal(items.length,1)
assert.equal(items[0].mode,'print')
assert.equal(items[0].qty,1)
assert.equal(items[0].amount,0)
assert.equal(items[0].gifts.length,1)
console.log('Single digital credit, duplicate race and invalid credit checks passed')
