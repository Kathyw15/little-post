import assert from 'node:assert/strict'
import {interior} from '../public/keepsake.mjs'
import {letterBook} from '../book.mjs'
import {readFileSync} from 'node:fs'
for(let count=3;count<=10;count++){
 const pairs=Array.from({length:count},(_,i)=>['story'+i,'drawing'+i])
 const pages=interior(pairs,'title','award')
 assert.equal(pages.length,32)
 assert.equal(new Set(pages).size,32)
 assert.equal(pages[0],'title')
 assert.equal(pages[31],'award')
 for(let page=2;page<=30;page+=2){
  const pair=pages.slice(page-1,page+1)
  if(page<=count*2)assert.deepEqual(pair,pairs[page/2-1])
  else {
   assert.match(pair[0],/-left.jpg$/)
   assert.equal(pair[1],pair[0].replace('left','right'))
  }
 }
 const pdf=await letterBook(pages,id=>readFileSync('public'+(id.startsWith('/')?id:'/activities/0-left.jpg')),true)
 assert.equal((Buffer.from(await pdf.arrayBuffer()).toString('latin1').match(/\/Type \/Page /g)||[]).length,32)
}
console.log('3–10 photos: 32 pages, correct spread parity and order')
