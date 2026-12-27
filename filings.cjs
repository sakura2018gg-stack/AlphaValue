// Free public feeds. Unconfirmed values never overwrite the last verified figures.
const {execFileSync}=require('node:child_process')
const cik={SKHY:'2120882',NVDA:'1045810',GOOG:'1652044',MSFT:'789019',ASML:'937966',AVGO:'1730168',AMZN:'1018724',DELL:'1571996',MU:'723125',V:'1403161',META:'1326801',STX:'1137789',MDT:'1613103',GLW:'24741',ABBV:'1551152',ALAB:'1736297',CRDO:'1807794'}
const date=v=>/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))
function get(url){
 const raw=execFileSync('curl',['-fsSL','--max-time','4','--compressed','-A','AlphaValue financial research https://github.com/sakura2018gg-stack/AlphaValue',url],{maxBuffer:24000000,timeout:14000})
 return JSON.parse(raw.toString().replace(/^\uFEFF/,''))
}
function disclosures(t,day,fetch=get){
 if(cik[t]){
  const d=fetch('https://data.sec.gov/submissions/CIK'+cik[t].padStart(10,'0')+'.json')
  if(+d.cik!==+cik[t]||!d.tickers.includes(t))throw Error('SEC ticker')
  const a=d.filings.recent
  return a.form.flatMap((form,i)=>{
   if(!date(a.filingDate[i])||a.filingDate[i]>day||!/^\d{10}-\d\d-\d{6}$/.test(a.accessionNumber[i]))return []
   const relevant=/^8-K/.test(form)&&/(^|,| )5\.02(,| |$)/.test(a.items[i])
   if(!relevant&&!['DEF 14A','10-Q','10-K','20-F','6-K'].includes(form))return []
   return [{date:a.filingDate[i],title:relevant?'董事及高管任免或薪酬披露 · 8-K 5.02':form+' · 公司披露',management:relevant||form==='DEF 14A',url:'https://www.sec.gov/Archives/edgar/data/'+Number(cik[t])+'/'+a.accessionNumber[i].replaceAll('-','')+'/'+a.accessionNumber[i]+'-index.html'}]
  }).slice(0,12)
 }
 
 const u='https://np-anotice-stock.eastmoney.com/api/security/ann?sr=-1&page_size=50&page_index=1&ann_type='+(t==='01810'?'H':'A')+'&stock_list='+t
 return fetch(u).data.list.filter(x=>x.codes.some(c=>c.stock_code===t)&&date(x.notice_date.slice(0,10))&&x.notice_date.slice(0,10)<=day&&/^AN\d+$/.test(x.art_code)).map(x=>({date:x.notice_date.slice(0,10),title:x.title,management:/董事(?!会决议|会会议|會會議)|高级管理人员|辭任|委任|總經理|首席執行官|執行董事|高管|总经理|辞职|离任|聘任|财务总监/.test(x.title),url:'https://data.eastmoney.com/notices/detail/'+t+'/'+x.art_code+'.html'})).slice(0,30)
}
module.exports={filings,disclosures,get}
function filings(t,day,fetch=get,url=require('./bootstrap.json').reports[t].source){
 const cn=t.length===6&&/^\d+$/.test(t), hk=t==='01810'
 const rows=fetch(url).result.data.flatMap(r=>{
  const end=(r.REPORTDATE||r.REPORT_DATE||'').slice(0,10),start=cn?end.slice(0,4)+'-01-01':r.START_DATE?.slice(0,10)
  const filed=r.NOTICE_DATE?.slice(0,10),unit=cn?'CNY':hk?'币种待核':r.CURRENCY_ABBR
  const rev=cn?r.TOTAL_OPERATE_INCOME:r.OPERATE_INCOME,net=cn?r.PARENT_NETPROFIT:hk?r.HOLDER_PROFIT:r.PARENT_HOLDER_NETPROFIT
  if(t!==r.SECURITY_CODE||!date(end)||!date(start)||start>end||end>day||(!hk||filed)&&(!date(filed)||filed>day||filed<end)||!Number.isFinite(net)||!Number.isFinite(rev)||rev<=0||!unit)return []
  return [{start,end,filed,seen:day,unit,revenue:rev/1e6,net:net/1e6,sales:cn?r.YSTZ:r.OPERATE_INCOME_YOY,profitGrowth:cn?r.SJLTZ:hk?r.HOLDER_PROFIT_YOY:r.PARENT_HOLDER_NETPROFIT_YOY,eps:cn?r.BASIC_EPS:r.DILUTED_EPS,source:url}]
 }).sort((a,b)=>b.end.localeCompare(a.end))
 const top=rows[0]
 if(!top)throw Error('财报校验失败 '+t)
 const span=r=>(Date.parse(r.end)-Date.parse(r.start))/86400000
 const quarters=rows.filter(r=>span(r)>75&&span(r)<105&&r.unit===top.unit).slice(0,8)
 const annual=rows.filter(r=>span(r)>350&&span(r)<380&&r.unit===top.unit)
 function sum(k,n){
  if(quarters.length===8&&quarters[0]===top&&quarters.every((r,i)=>!i||Date.parse(quarters[i-1].start)-Date.parse(r.end)===86400000)){
   const a=quarters.slice(n*4,n*4+4)
   if(a.every(r=>Number.isFinite(r[k])))return a.reduce((s,r)=>s+r[k],0)
  }
  const y=annual[n]
  if(!y||Math.abs((Date.parse(top.end)-Date.parse(y.end))/86400000-n*365)>375)return null
  if(top===annual[0])return Math.abs((Date.parse(top.end)-Date.parse(y.end))/86400000-n*365)<10?y[k]:null
  if(!cn)return null
  const prev=i=>rows.find(r=>r.end===String(+top.end.slice(0,4)-i)+top.end.slice(4))
  const a=prev(n),b=prev(n+1)
  return b&&y.end.slice(0,4)===b.end.slice(0,4)&&[a?.[k],b[k],y[k]].every(Number.isFinite)?y[k]+a[k]-b[k]:null
 }
 const change=k=>{const a=sum(k,0),b=sum(k,1);return Number.isFinite(a)&&b>0?100*(a/b-1):null}
 if(!hk)top.rolling={sales:change('revenue'),eps:change('eps')}
 return top
}
