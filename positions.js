// book is one selected snapshot. fills24, daily22 and demonstration data are not additive.
function positionFor(data,account,t){
 const specific=data.known[account+':'+t]
 if(specific)return specific
 const matches=Object.values(data.positions).filter(row=>row.split(/\s+/).includes(t))
 return matches.length===1?data.known[t]:undefined
}
function holdingSummary(data,quotes,fx,day){
 const number=v=>typeof v==='number'||(typeof v==='string'&&v.trim())?Number(v):NaN
 const positive=v=>Number.isFinite(v)&&v>0
 const groups=new Map()
 for(const account of Object.keys(data.positions).sort()){
  for(const raw of new Set(data.positions[account].trim().split(/\s+/).filter(Boolean))){
   const a=positionFor(data,account,raw)
   const t=a?.market==='HK'&&/^\d{1,5}$/.test(raw)?raw.padStart(5,'0'):raw
   const region=/^\d{5}$/.test(t)?'HK':/^\d{6}$/.test(t)?'CN':'US'
   const cur={US:'USD',CN:'CNY',HK:'HKD'}[region]
   const parts=Array.isArray(a?.lots)?a.lots:[a]
   const seen=new Map()
   for(const r of parts){
    const lot={...a,...r},qty=number(lot.qty)
    if(qty===0)continue
    const key=JSON.stringify([region,t,lot.shareClass||''])
    if(!groups.has(key))groups.set(key,{t,cur,name:quotes[t]?.name||lot.name||'未命名证券',qty:0,cost:0,prices:new Set(),bases:new Set(),estimated:false})
    const g=groups.get(key)
    if(r?.id!=null){
     const id=String(r.id),signature=JSON.stringify(r)
     if(seen.has(id)){if(seen.get(id)!==signature)g.issue='来源编号冲突';continue}
     seen.set(id,signature)
    }
    if(!positive(qty)||lot.currency!==cur||(lot.market&&lot.market!==region)||lot.derivative||lot.short||lot.splitPending){
      g.issue='数量、币种或证券类型待核';continue
    }
    g.qty+=qty
    const cost=number(lot.cost)
    g.bases.add(JSON.stringify([lot.feesIncluded??null,lot.costBasis||'remaining']))
    if((positive(cost)||(cost===0&&lot.zeroCostVerified===true))&&['unit','total'].includes(lot.costType??'unit')&&
       (!lot.costBasis||lot.costBasis==='remaining')&&!lot.includesRealized)
      g.cost+=lot.costType==='total'?cost:qty*cost
    else g.cost=NaN
    g.estimated||=!!lot.estimated
    if(positive(number(lot.price))&&!lot.adjusted&&(!lot.priceDate||lot.priceDate<=day))g.prices.add(number(lot.price))
   }
  }
 }
 const rows=[...groups.values()]
 let total=0,pnl=0,missing=0,missingCost=false
 for(const g of rows){
  const q=quotes[g.t],rate=g.cur==='CNY'?1:fx?.[g.cur]
  const valid=positive(q?.p)&&q.date&&q.date<=day&&!q.adjusted&&(!q.currency||q.currency===g.cur)
  g.price=valid?q.p:g.prices.size===1?[...g.prices][0]:null
  g.quote=valid?q.date:g.price?'券商快照 · 估算':g.prices.size?'备用价冲突':'缺少报价'
  if(g.issue){g.qty=null;g.price=null}
  if(!Number.isFinite(g.cost)||g.bases.size!==1||g.issue)g.cost=null
  g.unit=g.cost===null?null:g.cost/g.qty
  g.value=g.price===null?null:g.qty*g.price
  g.pnl=g.value===null||g.cost===null?null:g.value-g.cost
  g.returnPct=g.pnl!==null&&g.cost>0?100*g.pnl/g.cost:null
  g.base=g.value!==null&&positive(rate)?g.value*rate:null
  if(g.base===null){missing++;g.issue||=g.value===null?g.quote:'缺少汇率'}
  else {total+=g.base;if(g.pnl===null)missingCost=true;else pnl+=g.pnl*rate}
  g.estimated||=!valid&&g.price!==null
  delete g.prices;delete g.bases
 }
 for(const g of rows)g.weight=!missing&&total>0?100*g.base/total:null
 rows.sort((a,b)=>(b.base??-1)-(a.base??-1)||a.t.localeCompare(b.t))
 return {rows,total:missing===rows.length?null:total,pnl:missing||missingCost||!rows.length?null:pnl,missing,estimated:rows.some(g=>g.estimated)}
}
if(typeof module!=='undefined')module.exports={positionFor,holdingSummary}
