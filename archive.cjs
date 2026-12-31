const {disclosures}=require('./filings.cjs')
function scan(t,day,old,fetch){
 const records=disclosures(t,day,fetch)
 if(!records.length)throw Error('empty feed')
 const unique=new Map()
 for(const a of [...old?.rows||[],...records]){
  if((Date.parse(day)-Date.parse(a.date))/86400000<=90&&!unique.has(a.url))unique.set(a.url,{...a,seen:a.seen||day})
 }
 let extra=0
 const rows=[...unique.values()].sort((a,b)=>b.date.localeCompare(a.date)).filter(a=>a.management||++extra<=3)
 return {checked:day,rows}
}
function archive(x,prior,day,options={}){
 const html=require('fs').readFileSync('app.html','utf8')
 const at=Math.min(Date.now(),Date.parse(day+'T23:59:59+08:00'))
 const Clock=class extends Date{static now(){return at}}
 const model=new Function('Date',html.split('/*MODEL*/')[1]+html.slice(html.indexOf('function actionFor'),html.indexOf('function peerCodes'))+';return {evaluate,actionFor}')(Clock)
 const previous=prior.history; x.history={}
 const config=options.config||require('./models/u-active.json')
 const revised=require('./research-model.js').versionAt(config,at)
 const inputs=revised?(options.inputs||require('./scripts/u-inputs.cjs').derive(x,at)):null
 x.version=revised||'1.2.1'
 const stamp=new Date().toISOString()
 const round=n=>Number.isFinite(n)?+n.toFixed(4):null
 for(const [t,q] of Object.entries(x.quotes)){
  const rows=x.history[t]=[...(previous?.[t]||[])]
  if(rows.some(a=>a.day===day&&a.version===x.version))continue
  if(q.date>day||x.day>day||Date.parse(x.generated)>at)continue
  const legacy=revised?{score:null,parts:Array(9).fill(null),coverage:0,analysis:{}}:model.evaluate(x,t)
  const a=revised?require('./research-model.js').evaluate(x,t,q.p,at,config,inputs,legacy):legacy
  rows.push({day,recordedAt:stamp,version:x.version,...(revised?{modelVersion:revised,modelCutoff:new Date(at).toISOString(),quoteBasis:q.phase||'阶段未标注的报价参考',quoteTimestamp:q.stamp||null,effectiveWeights:a.effectiveWeights,enabled:a.revision.enabled}:{}),quoteDate:q.date,price:q.p,score:round(a.score),action:revised?a.decision:model.actionFor(a),label:a.label,coverage:a.coverage,parts:a.parts.map(round),margin:round(a.margin),value:x.models[t]?.v,report:x.reports[t].end,modelDate:x.models[t]?.date})
 }
}
module.exports={scan,archive}
