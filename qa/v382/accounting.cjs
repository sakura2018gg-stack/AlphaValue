const {holdingSummary}=require('../../positions.js'),assert=require('node:assert/strict')
const A={qty:100,cost:20,price:24,currency:'HKD'},B={qty:50,cost:26,price:27,currency:'HKD'}
const book={positions:{A:'01810',B:'01810'},known:{'A:01810':A,'B:01810':B}}
const q=p=>({p,date:'2026-12-29'}),quotes={'01810':q(24),META:q(100),'300124':q(200)}
const run=(x=book,qs=quotes,fx={HKD:7.2/8,USD:7.2})=>holdingSummary(x,qs,fx,'2026-12-30')
const before=JSON.stringify(book)
const a=run(),r=a.rows[0]
assert.deepEqual([a.rows.length,r.qty,r.cost,r.unit,r.value,r.pnl,r.returnPct.toFixed(2),a.total],[1,150,3300,22,3600,300,'9.09',3240])
const conflict=run(book,{})
assert.deepEqual(conflict,run({...book,positions:{B:'01810',A:'01810'}},{}))
assert.deepEqual([conflict.total,conflict.rows[0].value,conflict.rows[0].cost],[null,null,3300])
const mix={positions:{A:'01810 META 300124',B:'01810'},known:{...book.known,META:{qty:1,cost:90,currency:'USD'},300124:{qty:1,cost:150,currency:'CNY'}}}
assert.equal(run(mix).total,4160);assert.equal(run(mix).rows[0].weight.toFixed(2),'77.88')
assert.equal(run(mix).pnl,392)
assert.deepEqual(run({...book,positions:{A:'01810 01810',B:'01810'}}),a)
const change=b=>run({...book,known:{...book.known,'B:01810':{...B,...b}}})
assert.equal(change({cost:null}).pnl,null);assert.equal(change({cost:null}).total,3240)
assert.equal(change({costType:'total',cost:1300}).rows[0].unit,22)
assert.equal(change({feesIncluded:true}).pnl,null)
assert.equal(change({qty:-1}).total,null)
assert.equal(change({qty:0}).rows[0].qty,100)
const partial=run(mix,quotes,{})
assert.equal(partial.total,200);assert.equal(partial.missing,2);assert(partial.rows.every(x=>x.weight===null))
assert.equal(partial.rows.find(x=>x.cur==='HKD').value,3600)
const snap=(lots,b=0)=>run({positions:book.positions,known:{'A:01810':{currency:'HKD',lots},'B:01810':{...A,qty:b}}})
const lot={id:1,qty:50,cost:20}
assert.equal(snap([lot,lot,{...lot,id:2}]).rows[0].qty,100)
assert.equal(snap([{...lot,qty:100}]).total,snap([lot],50).total)
assert.equal(snap([{...lot,qty:25.5}]).rows[0].cost,510)
assert.equal(snap([{...lot,qty:0}]).rows.length,0)
assert.equal(snap([{...lot,cost:0,zeroCostVerified:true}]).rows[0].returnPct,null)
assert.equal(snap([{...lot,cost:0}]).pnl,null)
assert.equal(JSON.stringify(book),before)
console.log('跨户、倒序冲突、三币种、重复、余仓、转仓、清仓、缺成本、零成本、缺汇率通过')
