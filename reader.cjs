// Read only fixed upstream endpoints. No fetch of arbitrary URLs supplied by a feed.
function text(html=''){
 return html.replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ')
  .replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&').replace(/\s+/g,' ').trim()
}
function excerpt(raw,title){
 const value=text(raw)
 if(value.length<35||value.includes('http://')||value.includes('https://'))return ''
 if(value.replace(title,'').trim().length<24)return ''
 return value.length>320?value.slice(0,320)+'…':value
}
function federal(event,fetchText){
 if(!/^https:\/\/www\.federalreserve\.gov\/newsevents\/pressreleases\/monetary\d{8}[a-z]\.htm$/.test(event.url))return
 const html=fetchText(event.url)
 const parts=[]
 for(const [,p] of html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)){
  const line=text(p)
  if(/^For media inquiries|^Implementation Note|^Board of Governors of the Federal Reserve System/i.test(line))break
  if(line.length>=50&&!/For release at/i.test(line))parts.push(line)
 }
 if(!parts.length)return
 event.body=parts.join('\n\n').slice(0,14000)
 event.source='美联储'
 const rate=event.body.match(/decided to (raise|lower|maintain) the target range for the federal funds rate[^.]{0,100}? (?:to|at) (\d+(?:-\d\/\d)?) to (\d+(?:-\d\/\d)?) percent/i)
 const pct=s=>s.replace(/(\d+)-(\d)\/(\d)/,(_,n,a,b)=>String(Number(n)+a/b))
 if(rate)event.summary='美联储决定将联邦基金利率目标区间'+({raise:'上调至',lower:'下调至',maintain:'维持在'})[rate[1].toLowerCase()]+pct(rate[2])+'% 至 '+pct(rate[3])+'%。'
 else if(event.title==='美联储经济预测')event.summary='美联储公布本次会议的经济预测，具体数值见原文附表。'
 else event.summary=''
}
function bulletins(raw,names,topics,day){
 const data=JSON.parse(raw)
 const list=data.result?.data?.feed?.list
 if(!Array.isArray(list))throw Error('快讯格式不符')
 const result=[]
 for(const row of list){
  const date=String(row.create_time||'').slice(0,10)
  if(!/^\d{4}-\d\d-\d\d$/.test(date)||date>day||!(Date.parse(day)-Date.parse(date)<=259200000))continue
  const full=text(row.rich_text||row.text||'')
  const tickers=Object.keys(names).filter(t=>full.toLowerCase().includes(names[t].toLowerCase()))
  const topic=topics.find(([,rule])=>rule.test(full))
  if(!topic||(!tickers.length&&topic[0]!=='重大政策')||/传闻|据传|目标价|研报/.test(full))continue
  const title=full.match(/^【(.{4,90}?)】/)?.[1]||full.split(/[。！？]/)[0].slice(0,45)
  const summary=excerpt(full.replace(/^【.*?】/,''),title)
  if(!summary)continue
  result.push({title,date,summary,tickers,category:topic[0],source:'新浪财经 · 7×24',url:'https://finance.sina.com.cn/7x24/'+(/^\d+$/.test(row.id)?'#'+row.id:'')})
 }
 return result
}
module.exports={federal,bulletins,excerpt}

// The rolling finance feed carries publisher-supplied abstracts.
function digest(raw,names,topics,day){
 const list=JSON.parse(raw).result?.data
 if(!Array.isArray(list))throw Error('财经摘要格式不符')
 const out=[]
 for(const row of list){
  const title=text(row.title),time=Number(row.ctime)*1000
  if(!title||!Number.isFinite(time)||!/^(https?:)?\/\/(finance|news|tech)\.sina\.com\.cn\//.test(row.url))continue
  const date=new Date(time+28800000).toISOString().slice(0,10)
  if(date>day||Date.parse(day)-Date.parse(date)>7*86400000)continue
  const summary=excerpt(row.intro||row.summary||'',title)
  const topic=topics.find(([,rule])=>rule.test(title+summary))
  if(!summary||!topic||/传闻|目标价|研报/.test(title))continue
  const tickers=Object.keys(names).filter(t=>(title+summary).toLowerCase().includes(names[t].toLowerCase()))
  if(!tickers.length&&topic[0]!=='重大政策')continue
  out.push({title,date,summary,tickers,category:topic[0],source:text(row.media_name||'新浪财经'),url:row.url.replace(/^(http:)?\/\//,'https://')})
 }
 return out
}
module.exports.digest=digest
