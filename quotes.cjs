function checkQuote(ok,msg){if(!ok)throw Error(msg)}
const positive=s=>Number(s)>0 && Number.isFinite(Number(s))?Number(s):null
const number=s=>s?.trim() && Number.isFinite(Number(s))?Number(s):null

function parseQuotes(raw,codes,today){
  const quotes={}
  for(const line of raw.split('\n')){
    if(!line.trim()) continue
    const a=line.split('~'), code=line.split('=')[0].slice(2)
    const t=code.slice(2), us=code.startsWith('us')
    checkQuote(codes.includes(code)&&!quotes[t]&&a[2]?.split('.')[0]===t,'代码不符 '+code)
    checkQuote(!us || a[35]==='USD',t+' 币种')
    const date=a[30].replaceAll('/','-').replace(/^(\d{4})(\d{2})(\d{2}).*/,'$1-$2-$3').slice(0,10)
    const p=positive(a[3]),previous=positive(a[4]),open=positive(a[5]),high=positive(a[33]),low=positive(a[34])
    const change=number(a[32])
    checkQuote(p&&previous&&date<=today&&Number.isFinite(Date.parse(date)),t+' 价格或日期')
    checkQuote(change!==null&&Math.abs((p/previous-1)*100-change)<=0.011,t+' 涨跌幅')
    checkQuote((!low||low<=Math.min(p,open??p))&&(!high||high>=Math.max(p,open??p)),t+' 日内区间')
    const volume=number(a[6])
    // 腾讯沪深主板/创业板成交量按手，科创板和美股按股。
    const shares=volume===null?null:volume*(us||code.startsWith('hk')||code.startsWith('sh688')?1:100)
    quotes[t]={name:a[1],date,p,previous,open,high,low,change,shares,turnover:code.startsWith('hk')?null:number(a[38]),
      pe:number(a[39]),pb:us||code.startsWith('hk')?null:number(a[46]),url:'https://qt.gtimg.cn/q='+code}
  }
  checkQuote(Object.keys(quotes).length===codes.length,'行情不全')
  return quotes
}
function codeFor(t){
 if(/^[A-Z]{1,6}$/.test(t))return 'us'+t
 if(/^\d{5}$/.test(t))return 'hk'+t
 if(/^(60|68|00|30)\d{4}$/.test(t))return (t[0]==='6'?'sh':'sz')+t
 return null
}
// Browser and Node use the same validated market fields.
module.exports={parseQuotes,codeFor,embed:html=>html.replace('/*QUOTE_READER*/',()=>require('fs').readFileSync(__filename,'utf8').split('// Browser and Node')[0])}
