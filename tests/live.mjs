import assert from 'node:assert/strict'
import {validPaymentMode} from '../payment-mode.mjs'
const prod={SITE:'https://colorelves.com',ENABLE_LIVE:'yes',STRIPE_SECRET:'sk_live_fixture',WEBHOOK_SECRET:'whsec_fixture',MEDIA_URL:'https://colorelves-forest.onrender.com',MEDIA_TOKEN:'x'.repeat(32),ADMIN_SECRET:'fixture',DB:{},MEDIA:{},BOX:{},AI:{}}
assert.ok(validPaymentMode(prod))
for(const field of Object.keys(prod))assert.ok(!validPaymentMode({...prod,[field]:undefined}),field)
assert.ok(!validPaymentMode({...prod,STRIPE_SECRET:'sk_test_fixture'}))
assert.ok(!validPaymentMode({...prod,SITE:'https://staging.example.invalid'}))
assert.ok(validPaymentMode({SITE:'https://staging.example.invalid',STRIPE_SECRET:'sk_test_fixture'}))
console.log('Live checkout isolation passed')

assert.ok(!validPaymentMode({...prod,MEDIA_URL:'https://other.example.com'}))
assert.ok(!validPaymentMode({SITE:'https://preview.example.com',STRIPE_SECRET:'sk_test_fixture',MEDIA_URL:prod.MEDIA_URL}))

const restricted={...prod,STRIPE_SECRET:'rk_live_fixture'}
assert.ok(validPaymentMode(restricted))
assert.ok(!validPaymentMode({...restricted,ENABLE_LIVE:undefined}))
assert.ok(!validPaymentMode({...restricted,SITE:'https://preview.example.com',MEDIA_URL:'https://test.example.com',ENABLE_LIVE:undefined}))
for(const key of ['rk_test_fixture','pk_live_fixture','rk_live_','rk_live_fixture '])
 assert.ok(!validPaymentMode({...prod,STRIPE_SECRET:key}))
