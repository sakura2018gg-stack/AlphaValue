// Match A-share closing multiples to the actual quote, never to an H share.
const seed=require('./cn.json')
function matches(t,q,a){
 return a?.SECURITY_CODE===t&&a.TRADE_DATE?.slice(0,10)===q.date&&a.CLOSE_PRICE===q.p&&[a.PE_TTM,a.PB_MRQ].every(n=>Number.isFinite(n)&&n>0)
}
function align(x,prior,online,get){
 x.research={...x.research}
 x.cn={}
 for(const [t,source] of Object.entries(seed)){
  const q=x.quotes[t],r=x.research[t]
  let a=[prior.cn?.[t],source].find(v=>matches(t,q,v))
  if(!a&&online){
   Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,400)
   try{a=get(source.url).result.data.find(v=>matches(t,q,v))}catch{console.warn('未核对估值',t)}
  }
  if(!a){
   x.research[t]={...r,unverified:true}
   continue
  }
  x.cn[t]={SECURITY_CODE:t,TRADE_DATE:a.TRADE_DATE,CLOSE_PRICE:q.p,PE_TTM:a.PE_TTM,PE_LAR:a.PE_LAR,PB_MRQ:a.PB_MRQ}
  const multiple=r.metric==='PB'?a.PB_MRQ:a.PE_TTM
  const updated=x.research[t]={...r,cn:{pe:a.PE_TTM,pb:a.PB_MRQ,stat:a.PE_LAR,date:q.date,url:source.url},anchor:q.p,series:[multiple,...r.series.slice(1)]}
  const m=x.models[t]=require('./research.cjs').estimate(t,updated)
  m.source=source.url
  m.note='东方财富 '+q.date+' 收盘'+(r.metric==='PB'?'市净率 MRQ':'市盈率 TTM')+'，历史目标沿用 '+r.rd+' 研究快照。'+m.note
 }
}
module.exports={align,matches}
