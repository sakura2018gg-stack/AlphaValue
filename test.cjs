const fs=require('fs'),assert=require('node:assert/strict')
process.chdir(__dirname)
const html=fs.readFileSync('index.html','utf8')
new Function(html.split('<script>')[1].split('</script>')[0])
const {evaluate,validate,today}=new Function(html.split('/*MODEL*/')[1]+';return {evaluate,validate,today}')()
const file=fs.readdirSync('imports').filter(f=>/^AlphaValue-.*json$/.test(f)).sort().at(-1)
let x=validate(JSON.parse(fs.readFileSync('imports/'+file)))
assert.deepEqual(Object.keys(x.quotes).sort(),Object.keys(require('./pool.cjs').groups).sort())
delete x.research
x.day=today();x.quotes.NVDA.date=x.day;x.models.NVDA={date:x.day,v:200,b:100}
x.factors.NVDA={}
x.leadership.NVDA={...x.leadership.NVDA,checked:today()}
assert.equal(evaluate(x,'NVDA').score,null)
x.events=[]
x.factors.NVDA={moat:100,spread:15,increment:15,growth:30,revenue:20,cash:1.2,debt:0,orders:30,inventory:0,revision:15,date:x.day,shocks:[{beta:1,z:2}],policy:1}
assert.ok(evaluate(x,'NVDA',120).score>=95)
assert.ok(!('grade' in evaluate(x,'NVDA',165)))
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
const study=html.slice(html.indexOf('const profiles='),html.indexOf('function dashboard(r)'))
const inspect=new Function('pack','evaluate','fmt','money','finite','esc','fields','keys','weights',study+';return {profiles,review}')
const model=new Function(html.split('/*MODEL*/')[1]+';return {fields,keys,weights}')()
const snapshot=validate(JSON.parse(fs.readFileSync('imports/'+file)))
const {profiles,review}=inspect(snapshot,evaluate,String,(_,n)=>String(n),Number.isFinite,String,model.fields,model.keys,model.weights)
for(const t of Object.keys({...snapshot.quotes,...snapshot.catalog}))assert.ok(profiles[t])
snapshot.quotes={...snapshot.quotes,...snapshot.catalog}
for(const [t,q] of Object.entries(snapshot.quotes)){
 assert.equal(profiles[t].length,6)
 const report=review(t,evaluate(snapshot,t),q.p)
 assert.equal(report.split('<summary>').length-1,9)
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
for(const [score,margin,label,action] of [[60,10,'等待','观察'],[null,40,'复核','数据不足'],[85,30,'复核','可买入'],[75,20,'区间','可建仓'],[39,-5,'等待','建议卖出'],[95,40,'过期','数据不足'],[95,40,'风险','数据不足']]){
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

const {bulletins,digest,federal,excerpt}=require('./reader.cjs')
const newsTitle='小米集团发布年度财报'
const newsBody='测试快讯：年度报告已公布，内容包括全年收入、经营利润、各业务分部的销售情况以及季度研发支出。'
const companies={'01810':'小米集团'},rules=[['财务披露',/财报/]]
const testBulletins={result:{data:{feed:{list:[{id:123,rich_text:'【'+newsTitle+'】'+newsBody,create_time:'2026-12-24 13:00'}]}}}}
assert.equal(bulletins(JSON.stringify(testBulletins),companies,rules,'2026-12-24')[0].summary,newsBody)
assert.equal(excerpt(newsTitle,newsTitle),'')
const sampleDigest={result:{data:[{title:newsTitle,ctime:Date.parse('2026-12-24')/1000,url:'https://finance.sina.com.cn/test',intro:newsBody}]}}
assert.equal(digest(JSON.stringify(sampleDigest),companies,rules,'2026-12-24')[0].summary,newsBody)
const notice={url:'https://www.federalreserve.gov/newsevents/pressreleases/monetary20261209a.htm'}
federal(notice,()=>'<p>The Committee decided to raise the target range for the federal funds rate to 4 to 4-1/4 percent.</p><p>For media inquiries, contact the press office.</p>')
assert.match(notice.summary,/4.25%/)
assert.doesNotMatch(notice.body,/inquiries/)
console.log('Article ingestion checks passed')
const pos=new Function('const finite=Number.isFinite;'+html.slice(html.indexOf('function positionScore'),html.indexOf('function decisionBar'))+';return positionScore')()
for(const [p,val] of [[10,100],[15,50],[20,0],[21,null]])assert.equal(pos({low:10,high:20,p}),val)
assert.equal(pos({low:10,high:10,p:10}),null)
const live=validate(JSON.parse(fs.readFileSync('imports/'+file)))
const hist=new Function('const finite=Number.isFinite;'+html.slice(html.indexOf('function historyRank'),html.indexOf('function studyPanel'))+';return historyRank')()
assert.equal(hist([1,2,3,4],2,4),50)
assert.equal(hist([1,2,3],2,4),null)
assert.equal(hist([1,null,null,3],2,4),null)
assert.equal(Object.keys(live.research).length,29)
for(const t of Object.keys(live.research)){
 const r=live.research[t],a=evaluate(live,t)
 assert.ok(live.models[t].v>0&&live.models[t].b<=live.models[t].v)
 assert.ok(r.months.every(n=>n>0)&&r.months.length<=60)
 assert.ok(a.parts.every(p=>p===null||(Number.isFinite(p)&&p>=0&&p<=100)))
 if(t==='IBIT'){assert.equal(a.margin,null);assert.equal(a.score,null);continue}
 assert.ok([r.fcf,r.debt,r.sales,r.series[0]].every(Number.isFinite),t)
 if(a.analysis.conflict||a.coverage!==100)assert.equal(a.score,null)
}
console.log('Research panels, evidence and model safeguards passed')
const fixture=structuredClone(live)
const nv=fixture.quotes.NVDA
const ref=fixture.research.NVDA
fixture.day=nv.date=ref.rd=fixture.researchDate=today()
fixture.models.NVDA.date=today()
nv.pe=ref.series[0]*4
delete nv.peTTM
assert.equal(evaluate(fixture,'NVDA').analysis.conflict,false)
nv.peTTM=ref.series[0]*nv.p/ref.anchor*1.25
assert.equal(evaluate(fixture,'NVDA').analysis.conflict,true)
assert.equal(evaluate(fixture,'NVDA').score,null)
delete nv.peTTM
fixture.events=[]
assert.equal(evaluate(fixture,'NVDA').parts[5],50)
fixture.events=[{title:'美联储议息声明',date:today(),summary:'上调',url:'https://www.federalreserve.gov/newsevents/pressreleases/monetary-test.htm',tickers:[]}]
assert.equal(evaluate(fixture,'NVDA').parts[5],25)
assert.equal(evaluate(fixture,'300308').parts[5],50)
fixture.events[0].summary='下调'
assert.equal(evaluate(fixture,'NVDA').parts[5],75)
assert.ok(live.models['600036'].note.includes('银行'))

const governing=new Function(html.split('/*MODEL*/')[1]+';return {leadershipScore,weights}')()
assert.equal(governing.weights.reduce((a,b)=>a+b),100)
assert.equal(Object.keys(live.leadership).length,29)
assert.equal(governing.leadershipScore({checked:today(),role:'C'},today()).total,40)
assert.equal(governing.leadershipScore({checked:today(),role:'S'},today()).total,60)
assert.equal(governing.leadershipScore({checked:'2000-01-01'},today()),null)
for(const g of Object.values(live.leadership))assert.ok(g.manager&&g.founder&&g.src.startsWith('https://')&&g.url.startsWith('https://'))
const daily=JSON.parse(fs.readFileSync('imports/'+file))
const archiveDay=process.argv.includes('--snapshot')?daily.day:today()
assert.ok(archiveDay<=today()&&daily.day===archiveDay)
assert.deepEqual(['A','B'].map(g=>Object.values(daily.quotes).filter(q=>q.tier===g).length),[10,19])
for(const t of Object.keys(daily.quotes)){
 assert.ok(daily.reports[t].revenue>0&&daily.reports[t].end<=today())
 assert.ok(daily.notices[t].checked<=today())
 const records=daily.history[t]
 assert.ok(records.length&&records.at(-1).day===archiveDay)
 assert.equal(new Set(records.map(a=>a.day+":"+(a.modelVersion||a.version))).size,records.length)
}
const original=JSON.stringify(daily.history)
daily.quotes.NVDA.p=1
require('./archive.cjs').archive(daily,daily,archiveDay)
const before=JSON.parse(original)
for(const [t,rows] of Object.entries(before)) assert.deepEqual(daily.history[t].slice(0,rows.length),rows,'旧版本历史不可覆盖')
const once=JSON.stringify(daily.history)
require('./archive.cjs').archive(daily,daily,archiveDay)
assert.equal(JSON.stringify(daily.history),once,'同版本重复归档必须幂等')
assert.throws(()=>require('./filings.cjs').filings('NVDA',today(),()=>({result:{data:[{SECURITY_CODE:'V'}]}})))
console.log('Reports, A/B groups and daily archive passed')
const cnSeed=require('./cn.json'),{matches}=require('./cn.cjs')
for(const [t,z] of Object.entries(cnSeed)){
 const q={p:z.CLOSE_PRICE,date:z.TRADE_DATE.slice(0,10)}
 assert.ok(matches(t,q,z))
 assert.ok(!matches(t,{...q,p:q.p+1},z))
 assert.ok(!matches(t,{...q,date:'2020-01-01'},z))
 assert.ok(!matches(t,q,{...z,SECURITY_CODE:'999999'}))
 const r=daily.research[t]
 if(r.cn){
  assert.equal(r.anchor,daily.quotes[t].p)
  assert.equal(r.cn.date,daily.quotes[t].date)
  assert.equal(r.series[0],r.metric==='PB'?r.cn.pb:r.cn.pe)
 }else assert.ok(r.unverified&&evaluate(daily,t).score===null)
}
assert.equal(cnSeed['600036'].PB_MRQ.toFixed(2),'0.94')
assert.equal(cnSeed['000333'].PE_TTM.toFixed(2),'15.09')
console.log('A-share price, date and multiple checks passed')

require('./qa/supplement.cjs')
