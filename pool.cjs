const groups=Object.fromEntries(Object.entries(require('./seed.json').quotes).filter(([,q])=>['A','B'].includes(q.tier)).map(([t,q])=>[t,q.tier]))
function scope(x){
 const keep=map=>Object.fromEntries(Object.entries(map||{}).filter(([t])=>Object.hasOwn(groups,t)))
 for(const k of ['quotes','research','leadership','models','priorEstimates','factors','reports','notices'])x[k]=keep(x[k])
 for(const [t,tier] of Object.entries(groups)){
  if(!x.quotes[t])throw Error('缺少 '+t)
  x.quotes[t].tier=tier
 }
 x.poolVersion=2;x.catalog={}
 if(x.futuSync)for(const k of ['updated','retained'])x.futuSync[k]=x.futuSync[k].filter(t=>groups[t])
 x.events=x.events.filter(e=>!e.tickers.length||e.tickers.some(t=>groups[t])).map(e=>({...e,tickers:e.tickers.filter(t=>groups[t])}))
 return x
}
module.exports={scope,groups}
