import assert from 'node:assert/strict'
import {validPaymentMode} from '../payment-mode.mjs'
const prod={SITE:'https://colorelves.com',ENABLE_LIVE:'yes',STRIPE_SECRET:'sk_live_fixture',WEBHOOK_SECRET:'whsec_fixture',MEDIA_URL:'https://live.example.invalid',MEDIA_TOKEN:'x'.repeat(32),ADMIN_SECRET:'fixture',DB:{},MEDIA:{},BOX:{},AI:{}}
assert.ok(validPaymentMode(prod))
for(const field of Object.keys(prod))assert.ok(!validPaymentMode({...prod,[field]:undefined}),field)
assert.ok(!validPaymentMode({...prod,STRIPE_SECRET:'sk_test_fixture'}))
assert.ok(!validPaymentMode({...prod,SITE:'https://staging.example.invalid'}))
assert.ok(validPaymentMode({SITE:'https://staging.example.invalid',STRIPE_SECRET:'sk_test_fixture'}))
console.log('Live checkout isolation passed')
