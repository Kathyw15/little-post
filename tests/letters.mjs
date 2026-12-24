import assert from 'node:assert/strict'
import {statSync} from 'node:fs'
import {letter} from '../letters.mjs'
for(const type of ['paid','proof','login','approved','shipped','reminder']){
 const login=type==='login'
 const {html,text,subject}=letter(type,{site:'https://colorelves.com',name:'A & <B>',oid:login?null:'order',expires:1800000000000,token:'example'})
 assert.ok(html.includes('bgcolor="#09452f"') && html.includes("linear-gradient(#09452f,#09452f)"))
 assert.ok(!/christmas/i.test(html+text+subject))
 assert.ok(!html.includes('<B>'))
 if(type==='proof'||type==='shipped')assert.ok(html.includes('A &amp; &lt;B&gt;'))
 assert.equal(html.includes('15 minutes'),login)
 assert.equal(html.includes('contact.html?order='),!login)
 assert.ok(text.includes('#access=example')&&html.includes('#access=example'))
 const images=[...html.matchAll(/src="https:\/\/colorelves.com(\/mail\/[^"]+)"/g)]
 assert.equal(images.length,2)
 const bytes=images.reduce((n,[,path])=>n+statSync('public'+path).size,0)
 assert.ok(bytes<14000)
 console.log(type,bytes)
}
