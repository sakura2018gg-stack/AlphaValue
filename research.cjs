// Reproducible reference estimates. Anchor to the dated dataset, never to the simulated price.
const data=require('./evidence.json')
const median=a=>{let s=a.filter(x=>Number.isFinite(x)&&x>0).sort((a,b)=>a-b);return s.length?(s[Math.floor(s.length/2)]+s[Math.floor((s.length-1)/2)])/2:null}
function estimate(t,r){
 const multiple=r.series[0], history=r.series.slice(1).filter(v=>v>0)
 const mid=median(history),label=r.metric
 let cap,method,stress=.7
 if(t==='IBIT')return {v:27.35,b:19.145,date:r.asof,source:r.src,note:'基金净值法 · 12 月 24 日每份 NAV 27.35 美元，管理费 0.25%。压力测试假设净值跌 30%。仅同日比较折溢价，不按企业利润定价。'}
 if(t==='600036'){method='银行 · 市净率';cap=1.5}
 else if(label==='PS'){method='盈利不稳定 · 市销率';cap=3;stress=.5}
 else if(label==='PB'){method='周期资产 · 市净率';cap=3;stress=.6}
 else if(r.group==='科技'){method='科技 · 盈利增长约束 PE';cap=18+Math.min(17,Math.max(0,r.eps||0)*.5)}
 else if(r.group==='周期'){method='周期 · 低位 PE';cap=16;stress=.6}
 else{method='稳健经营 · PE';cap=24}
 const target=history.length>=4?Math.min(cap,mid):cap
 const v=r.anchor/multiple*target
 if(!Number.isFinite(v)||v<=0)throw Error(t+' invalid estimate')
 return {v:+v.toFixed(4),b:+(v*stress).toFixed(4),source:r.ratioUrl,date:r.rd,note:method+' 情景。基准按 '+r.anchor+' ÷ '+multiple+' × '+target.toFixed(2)+'。'+(history.length>=4?'历史正倍数中位 '+mid.toFixed(2)+'，取与假设上限 '+cap.toFixed(2)+' 的较低者。':'历史样本不足，使用假设倍数 '+cap+'。')+'压力下调 '+Math.round(100*(1-stress))+'%。模型假设仅供敏感性分析。',scenario:true}
}
function enrich(x){
 x.valuationVersion=3
 x.leadership=require("./leadership.json")
 x.priorEstimates=require("./seed.json").models
 x.research=data
 x.models={...x.models}
 for(const [t,r] of Object.entries(data)){
  if(!x.quotes[t])continue
  x.models[t]=estimate(t,r)
 }
 x.researchDate='2026-12-27'
 return require('./pipeline.cjs').finish(x)
}
module.exports={enrich,estimate}
