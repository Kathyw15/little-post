import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const read=name=>readFileSync('public/'+name,'utf8')
const js=read('account.js')
assert.doesNotMatch(read('index.html'),/id=editStory|id=caption/)
assert.doesNotMatch(read('builder.js'),/draftStories/)
assert.equal(js.match(/draftStories\(/g).length,2)
assert.ok(js.indexOf('await draftStories()')>js.indexOf("$('make').onclick"))
let count=0
const photos=Array.from({length:5},()=>({width:500,height:400}))
const captions=new WeakMap()
const make={}
const ctx=vm.createContext({photos,captions,busy:false,selectedVoice:true,$:()=>make,scope:()=>'',AbortSignal,
 canvas:()=>({getContext:()=>({drawImage(){}}),toBlob:f=>f({})}),
 fetch:async()=>({ok:++count!==2,json:async()=>({caption:'A story'})})})
vm.runInContext(js.slice(js.indexOf('async function draftStories'),js.indexOf('function orderLink'))+';updateMake()',ctx)
assert.equal(make.disabled,false)
assert.equal(count,0)
await ctx.draftStories()
assert.equal(count,5)
await ctx.draftStories()
assert.equal(count,6)
assert.ok(photos.every(p=>captions.has(p)))
