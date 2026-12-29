const {federal,bulletins,excerpt,digest}=require('./reader.cjs')
const field=(item,key)=>(item.match(new RegExp('<'+key+'(?: [^>]*)?>([\\s\\S]*?)</'+key+'>'))?.[1]||'')
 .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").trim()
const topics=[
 ['重大政策',/宣布降息|宣布加息|央行.{0,9}降准|基准利率.{0,6}(上调|下调)|出口管制法案|加征关税|出口禁令/],
 ['经营变化',/签署.{0,10}合同|重大订单|下调预期|减产|暂停生产|大规模召回|资本开支|投产|反垄断调查|净利润|业绩指引|大规模裁员/],
 ['财务披露',/发布.{0,8}(财报|年报|季报)|业绩预告|发布.{0,8}业绩|上调.{0,6}指引|下调.{0,6}指引|净利润同比|业绩快报/],
 ['重大交易',/重大资产重组|要约收购|宣布收购|完成收购|破产重整|终止上市/],
 ['监管风险',/立案调查|出口禁令|出口管制|反垄断处罚|重大诉讼|暂停交易|债务违约/]
]
function headlines(xml,names,day,fed=false){
 const reports=[]
 for(const [item] of xml.matchAll(/<item>[\s\S]*?<\/item>/g)){
  const time=Date.parse(field(item,'pubDate'))
  if(!Number.isFinite(time))continue
  const date=new Date(time+28800000).toISOString().slice(0,10)
  const age=(Date.parse(day)-Date.parse(date))/86400000
  if(age<0||age>(fed?60:7))continue
  const title=field(item,'title'),url=field(item,'link')
  if(fed){
   if(!/^https:\/\/www\.federalreserve\.gov\/newsevents\/pressreleases\/monetary\d+[a-z]\.htm$/.test(url))continue
   const statement=/issues FOMC statement/i.test(title)
   if(!statement&&!/release economic projections/i.test(title))continue
   reports.push({title:statement?'美联储议息声明':'美联储经济预测',summary:statement?'核对政策利率和声明措辞。':'对照利率、增长和通胀预测的变化。',category:'货币政策',url,date,tickers:[]})
  }else{
   const source=field(item,'source')
   if(!/^https:\/\/news\.google\.com\/(rss\/)?articles\//.test(url)||!source||/传闻|据传|或将|预计将|盘前|股价|值得买|目标价|交易提示|研报/.test(title))continue
   const tickers=Object.keys(names).filter(t=>title.toLowerCase().includes(names[t].toLowerCase()))
   const topic=topics.find(([,rule])=>rule.test(title))
   if(!topic||!tickers.length)continue
   const description=field(item,'description').replace(/&lt;/g,'<').replace(/&gt;/g,'>')
   const short=title.split(' - ')[0]
   const summary=/<(?:a|ol|li)\b/i.test(description)?'':excerpt(description,short)
   reports.push({title:short,category:topic[0],source,summary,headlineOnly:!summary,url,date,tickers})
  }
 }
 return reports
}
function select(items){
 const seen=new Set()
 return items.sort((a,b)=>b.date.localeCompare(a.date)).filter(e=>{
  const key=e.tickers.length?e.tickers.join(',')+e.category+e.date:e.title
  const title=e.title.replace(/\s/g,'')
  if(seen.has(key)||seen.has(e.url)||seen.has(title))return false
  seen.add(title)
  seen.add(key);seen.add(e.url);return true
 }).slice(0,12)
}
function daily(quotes,day,seed,fetchText){
 const reports=[],status={}
 try{
  const xml=fetchText('https://www.federalreserve.gov/feeds/press_monetary.xml')
  const rows=headlines(xml,{},day,true)
  if(!rows.length)throw Error()
  for(const e of select(rows)){
   try{federal(e,fetchText)}catch{console.warn('未获取公告正文',e.date)}
   reports.push(e)
  }
  status.fed=true
 }catch{status.fed=false;console.warn('议息来源未更新')}
 // Retain only the existing directed official monetary-policy dependency.
 const retained=seed.filter(e=>e.risk||e.policyId||e.category.includes('贸易政策')||(!status.fed&&e.category==='货币政策'))
 const events=[...reports.filter(e=>e.body),...select(reports.filter(e=>!e.body&&!e.headlineOnly)).slice(0,10)]
 const headlinesOnly=select(reports.filter(e=>e.headlineOnly))
 events.push(...headlinesOnly.filter(e=>!events.some(x=>x.title===e.title)).slice(0,Math.max(0,12-events.length)))
 for(const e of retained)if(!events.some(r=>r.url===e.url))events.push(e)
 return {events,status}
}
module.exports={daily,headlines,select,field}
