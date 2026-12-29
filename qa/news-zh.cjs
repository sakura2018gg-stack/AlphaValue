const assert=require('assert/strict'),N=require('../news-zh.js')
const d=require('../data/market.json')
for(const g of d.news)for(const r of g){assert(N.get(r).pending||N.get(r).title);assert.equal(N.get(r),N.get(r))}
for(const title of ['Fed may not cut rates','UK Treasury yield rises 5 basis points','EPS guidance falls 10%'])assert(N.get({title}).pending)
assert.equal(N.get({title:'传闻：可能降息但未确认'}).title,'传闻：可能降息但未确认')
assert.equal(N.dictionary.hawkish,'偏鹰派')
console.log('cached title display and unresolved translation guards passed')
for(const g of d.news)for(const r of g){
 const a=N.get(r)
 assert(!a.pending&&a.content)
 for(const n of r.title.match(/\d+/g)||[])assert(a.title.includes(n),n)
 assert.notEqual(N.get({...r,summary:'Changed'}),a)
}
assert(N.get({...d.news[0][0],title:d.news[0][0].title+' not'}).pending)
assert(N.get(d.news[2][0]).content.includes('1/4个百分点'))
console.log('All six available items: subjects, numeric tokens, changed content and uncertainty checked')
