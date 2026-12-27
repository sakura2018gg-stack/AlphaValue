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
function archive(x,prior,day){
 const html=require('fs').readFileSync('app.html','utf8')
 const model=new Function(html.split('/*MODEL*/')[1]+html.slice(html.indexOf('function actionFor'),html.indexOf('function peerCodes'))+';return {evaluate,actionFor}')()
 const previous=prior.history; x.history={}
 x.version='1.2.0'
 const stamp=new Date().toISOString()
 const round=n=>Number.isFinite(n)?+n.toFixed(4):null
 for(const [t,q] of Object.entries(x.quotes)){
  const rows=x.history[t]=[...(previous?.[t]||[])]
  if(rows.some(a=>a.day===day))continue
  const a=model.evaluate(x,t)
  rows.push({day,recordedAt:stamp,version:x.version,quoteDate:q.date,price:q.p,score:round(a.score),action:model.actionFor(a),label:a.label,coverage:a.coverage,parts:a.parts.map(round),margin:round(a.margin),value:x.models[t]?.v,report:x.reports[t].end,modelDate:x.models[t]?.date})
 }
}
module.exports={scan,archive}
