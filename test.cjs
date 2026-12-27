const fs=require('fs'),assert=require('node:assert/strict')
process.chdir(__dirname)
const html=fs.readFileSync('index.html','utf8')
new Function(html.split('<script>')[1].split('</script>')[0])
const {evaluate,validate,today}=new Function(html.split('/*MODEL*/')[1]+';return {evaluate,validate,today}')()
const file=fs.readdirSync('imports').filter(f=>/^AlphaValue-.*json$/.test(f)).sort().at(-1)
let x=validate(JSON.parse(fs.readFileSync('imports/'+file)))
assert.deepEqual(Object.keys(x.quotes).sort(),Object.keys(require('./seed.json').quotes).sort())
x.day=today();x.quotes.NVDA.date=x.day;x.models.NVDA={date:x.day,v:200,b:100}
x.factors.NVDA={}
assert.equal(evaluate(x,'NVDA').score,null)
x.events=[]
x.factors.NVDA={moat:100,spread:15,increment:15,growth:30,revenue:20,cash:1.2,debt:0,orders:30,inventory:0,revision:15,date:x.day,shocks:[{beta:1,z:2}],policy:1}
assert.equal(evaluate(x,'NVDA',120).grade,'S+')
assert.equal(evaluate(x,'NVDA',165).grade,'B')
x.events.push({tickers:['NVDA'],policyId:'export',date:x.day,stage:'生效',intensity:1,evidence:1,exposure:-1})
assert.equal(evaluate(x,'NVDA').parts[6],0)
x.events[0].risk=true
assert.equal(evaluate(x,'NVDA').score,null)
x.quotes.NVDA.p=-1;assert.throws(()=>validate(x))
console.log(file,'passed')

// 腾讯接口的市场代码、交易单位和异常行情。
const {parseQuotes}=require('./quotes.cjs')
function sample(code,price='10'){
 const a=[]
 Object.assign(a,{0:'v_'+code+'="1',2:code.slice(2),3:price,4:'8',5:'9',6:'123',30:'20261224150000',32:'25',33:'11',34:'8',35:'USD',38:'0',39:'',46:'2',47:'9'})
 return a.join('~')
}
const codes=['usNVDA','sh600036','sh688981','sz000333']
const parsed=parseQuotes(codes.map(c=>sample(c)).join('\n'),codes,'2026-12-24')
assert.equal(parsed.NVDA.shares,123)
assert.equal(parsed['688981'].shares,123)
assert.equal(parsed['600036'].shares,12300)
assert.equal(parsed['000333'].shares,12300)
assert.equal(parsed.NVDA.pb,null)
assert.equal(parsed.NVDA.pe,null)
assert.equal(parsed.NVDA.turnover,0)
assert.throws(()=>parseQuotes(sample('usNVDA','12'),['usNVDA'],'2026-12-24'))
assert.throws(()=>parseQuotes(sample('usNVDA'),['usNVDA'],'2026-12-23'))
assert.throws(()=>parseQuotes(sample('usNVDA'),codes,'2026-12-24'))
console.log('Quote checks passed')

// The offline and daily packs must both have research coverage for every symbol.
const study=html.slice(html.indexOf('const profiles='),html.indexOf('let cards='))
const inspect=new Function('pack','evaluate','fmt','money','finite','esc','fields','keys','weights',study+';return {profiles,review}')
const model=new Function(html.split('/*MODEL*/')[1]+';return {fields,keys,weights}')()
const snapshot=validate(JSON.parse(fs.readFileSync('imports/'+file)))
const {profiles,review}=inspect(snapshot,evaluate,String,(_,n)=>String(n),Number.isFinite,String,model.fields,model.keys,model.weights)
for(const t of Object.keys({...snapshot.quotes,...snapshot.catalog}))assert.ok(profiles[t])
snapshot.quotes={...snapshot.quotes,...snapshot.catalog}
for(const [t,q] of Object.entries(snapshot.quotes)){
 assert.equal(profiles[t].length,6)
 const report=review(t,evaluate(snapshot,t),q.p)
 assert.equal(report.split('<summary>').length-1,8)
 assert.doesNotMatch(report,/undefined|NaN|Infinity/)
}
console.log(Object.keys(snapshot.quotes).length,'reports checked')

const {codeFor}=require('./quotes.cjs')
assert.equal(codeFor('01810'),'hk01810')
assert.equal(codeFor('META'),'usMETA')
assert.equal(codeFor('600036'),'sh600036')
assert.equal(codeFor('000333'),'sz000333')
assert.equal(codeFor('TSLA,usNVDA'),null)
assert.equal(snapshot.quotes['01810'].name,'小米集团')
assert.equal(snapshot.quotes.META.name,'Meta')
const hk=sample('hk01810').replace('20261224150000','2026/12/24 16:00:00')
assert.equal(parseQuotes(hk,['hk01810'],'2026-12-24')['01810'].shares,123)
const decide=new Function(study+';return actionFor')()
for(const [score,margin,label,action] of [[null,40,'复核','观察'],[85,30,'复核','可买入'],[75,20,'区间','可建仓'],[39,-5,'等待','建议卖出'],[95,40,'过期','观察'],[95,40,'风险','观察']]){
 assert.equal(decide({score,margin,label}),action)
}
const {headlines,select}=require('./news.cjs')
function item(title){return '<item><title>'+title+'</title><source url="https://example.org">报社</source><link>https://news.google.com/rss/articles/abc</link><pubDate>Thu, 24 Dec 2026 10:00:00 GMT</pubDate></item>'}
const feed=item('小米集团发布年度财报')+item('小米集团股价上涨')+item('无关公司发布年度财报')+item('小米集团发布年度财报')
const reports=headlines(feed,{'01810':'小米集团'},'2026-12-25')
assert.equal(reports.length,2)
assert.equal(select(reports).length,1)
assert.equal(headlines(feed,{'01810':'小米集团'},'2027-01-06').length,0)
console.log('Markets, action thresholds and news filters passed')
