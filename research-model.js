// Versioned, deterministic U revision. No networking, holdings mutations, AI or history writes.
const AVResearch=(()=>{
 const finite=Number.isFinite,day=86400000,clip=(v,l,h)=>finite(v)?Math.max(0,Math.min(100,100*(v-l)/(h-l))):null;
 const norm=w=>{const sum=Object.values(w).reduce((s,x)=>s+(finite(x)&&x>0?x:0),0);return Object.fromEntries(Object.entries(w).map(([k,v])=>[k,sum>0&&v>0?v/sum:0]))};
 function model(key,name,raw,weights,min,reason='',sources=[],originalCoverage=0,information={}){
  const nominal=norm(weights),parts=Object.keys(weights).map(k=>({key:k,value:finite(raw[k])?raw[k]:null,nominal:nominal[k],information:information[k]??(finite(raw[k])?1:0)}));
  const coverage=parts.reduce((s,p)=>s+(p.value!==null?p.nominal:0),0),score=!reason&&coverage+1e-9>=min?parts.reduce((s,p)=>s+(p.value??0)*p.nominal,0)/coverage:null;
  return {key,name,score,coverage,originalCoverage,informationCoverage:parts.reduce((s,p)=>s+p.nominal*p.information,0),parts:parts.map(p=>({...p,effective:p.value!==null&&score!==null?p.nominal/coverage:0})),reason:reason||(score===null?'核心输入覆盖不足':''),sources:[...new Set(sources.filter(Boolean))],support:parts.filter(p=>p.value>=70).map(p=>p.key),against:parts.filter(p=>p.value!==null&&p.value<=35).map(p=>p.key)}
 }
 function versionAt(cfg,at){return cfg?.active&&finite(at)&&at>=Date.parse(cfg.effectiveFrom)?cfg.version:null}
 function calculate(input,q,at,cfg,original={}){
  const t=input?.symbol||original.symbol||'',kind=t==='IBIT'?'ETF':input?.kind||'unknown',f=input?.financial||{},annual=input?.annual||{},v=input?.valuation||{},sourceOK=u=>typeof u==='string'&&/^https?:\/\//.test(u);
  const dateOK=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&finite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s&&Date.parse(s)<=at;
  const reportOK=sourceOK(f.source)&&dateOK(f.asOf)&&dateOK(f.end)&&Date.parse(f.asOf)>=Date.parse(f.end)&&at-Date.parse(f.end)<=cfg.maxReportAgeDays*day&&at-Date.parse(f.asOf)<=cfg.maxResearchAgeDays*day;
  const usable=input&&dateOK(input.availableFrom)&&kind!=='unknown',risk=[];
  let ys=(Array.isArray(annual.years)?annual.years:[]).filter(y=>finite(y.net)&&dateOK(y.end)&&Date.parse(y.end)<=Date.parse(annual.published)).sort((a,b)=>a.end.localeCompare(b.end));
  if(!sourceOK(annual.source)||!dateOK(annual.published))ys=[];
  if(ys.length>cfg.desiredAnnualYears)ys=ys.slice(-cfg.desiredAnnualYears);
  if(ys.some((y,i)=>i&&(Date.parse(y.end)-Date.parse(ys[i-1].end)<cfg.annualGapDays[0]*day||Date.parse(y.end)-Date.parse(ys[i-1].end)>cfg.annualGapDays[1]*day))||!ys.length||at-Date.parse(ys.at(-1).end)>cfg.maximumAnnualAgeDays*day)ys=[];
  const stable=ys.length>=cfg.minimumAnnualYears?100*ys.filter(y=>y.net>0).length/ys.length:null;
  const cash=reportOK&&f.net>0&&finite(f.ocf)?clip(f.ocf/f.net,...cfg.scales.cash):null;
  const negativeEquity=finite(f.de)&&(f.de<0||f.de>cfg.leverageMaximum)||finite(f.equity)&&(f.equity<=0||f.equity<cfg.minimumEquityFlowRatio*Math.max(Math.abs(f.net||0),Math.abs(f.ocf||0),1));
  if(negativeEquity)risk.push('净资产非正或杠杆口径异常，不按普通负债权益比评分');
  if(reportOK&&f.net<=0)risk.push('当期亏损，现金转换比不适用');
  if(reportOK&&f.ocf<0)risk.push('经营现金流为负');
  if(ys.length&&ys.every(y=>y.net<=0))risk.push('可用历史财年均未盈利');
  const baseReason=!usable?'当前配置无可用证券身份/输入':kind==='ETF'?'ETF不适用企业模型':!reportOK?'财务来源、时点或有效期不满足':negativeEquity?'负净资产或杠杆口径异常':'';
  const leverage=reportOK&&!negativeEquity&&f.de>=0?clip(f.de,...cfg.scales.leverage):null;
  let quality=model('quality','企业质量简版（参考巴菲特理念）',{cash,stability:stable,leverage},cfg.subweights.quality,cfg.minimumModelCoverage,baseReason,[f.source,annual.source,...annual.sources||[]],original.qualityCoverage??input?.originalCoverage?.quality??0,{stability:Math.min(1,ys.length/cfg.desiredAnnualYears)});
  if(kind==='bank'){
   const b=input.bank||{},ok=dateOK(b.published)&&dateOK(b.end)&&at-Date.parse(b.end)<=cfg.maxReportAgeDays*day&&sourceOK(b.source);
   quality=model('quality','银行稳健性简版',{npl:ok?clip(b.npl,...cfg.scales.npl):null,provision:ok?clip(b.provision,...cfg.scales.provision):null,cet1:ok?clip(b.cet1,cfg.bankCET1Minimum,cfg.bankCET1Reference):null},cfg.subweights.bank,1,ok?'':'缺适用银行风险指标',[b.source],0);
  }
  const growth=model('growth','实际营收增长观察（参考林奇理念）',{sales:reportOK?clip(f.sales,...cfg.scales.sales):null},cfg.subweights.growth,1,!usable||kind==='ETF'?'不适用':reportOK?'':'缺可比的实际营收同比',[f.source],input?.originalCoverage?.growth??0);
  const qc=q?.currency||(/^[A-Z]/.test(t)?'USD':t.length===5?'HKD':'CNY');
  const quoteOK=q?.p>0&&sourceOK(q.url)&&dateOK(q.date)&&at-Date.parse(q.date)<=cfg.maxQuoteAgeDays*day;
  // A/H PB already mapped from the validated market PB field. Do not use unlabeled PE as TTM.
  const quotePB=v.metric==='PB'&&q?.pb>0&&/^https:\/\/qt\.gtimg\.cn/.test(q.url||'')&&f.currency===qc;
  const multiple=quotePB?q.pb:v.verified&&v.base>0&&v.anchor>0?v.base*q?.p/v.anchor:null;
  const history=(Array.isArray(v.series)?v.series:[]).filter(z=>finite(z)&&z>0);
  const historyWindowOK=!(v.historyInterval==='quarterly'&&v.observedPriceMonths>0&&(Array.isArray(v.series)?v.series.length:0)>Math.ceil(v.observedPriceMonths/3)+2);
  const valuationOK=historyWindowOK&&quoteOK&&sourceOK(v.source)&&dateOK(v.asOf)&&at-Date.parse(v.asOf)<=90*day&&f.currency===qc&&multiple>0&&history.length>=cfg.valuationMinimumHistory;
  const percentile=valuationOK?100*history.filter(z=>z<=multiple).length/history.length:null;
  const valuation=model('valuation','历史倍数相对估值',{relativeMultiple:percentile===null?null:100-percentile},cfg.subweights.valuation,1,!usable||kind==='ETF'?'不适用':valuationOK?'':!historyWindowOK?'季度倍数超过已收录市场历史窗口，待核验可比区间':!quoteOK?'缺有效报价':f.currency!==qc?'报表币种/ADR股份口径未统一':!v.verified&&!quotePB?'当前倍数口径未核验':'历史倍数或来源不足',[v.source,quotePB?q.url:null],input?.originalCoverage?.valuation??0,{relativeMultiple:valuationOK?Math.min(1,history.length/cfg.valuationDesiredHistory):0});
  if(kind==='bank'){
   const b=input.bank||{},ok=quoteOK&&sourceOK(b.source)&&dateOK(b.published)&&dateOK(b.end)&&at-Date.parse(b.end)<=cfg.maxReportAgeDays*day&&b.currency===qc&&b.bookValuePerShare>0;
   const pb=ok?q.p/b.bookValuePerShare:null;
   const revised=model('valuation','银行账面价值参考',{relativeMultiple:pb===null?null:clip(pb,...cfg.scales.bankPB)},cfg.subweights.valuation,1,ok?'':'缺同币种普通股账面价值及有效报价',[b.source,q?.url],original.valuationCoverage??input?.originalCoverage?.valuation??0);
   Object.assign(valuation,revised,{multiple:pb,percentile:null,metric:'PB',basis:'现价/官方普通股每股净资产；按旧资产价值PB3到0.5映射，不等同合理价值'});
  }
  if(kind!=='bank'){valuation.multiple=multiple;valuation.percentile=percentile;valuation.metric=v.metric;valuation.basis=quotePB?'已映射行情PB与历史PB参考':'已核验日期化倍数按价格折算';}
  const modules=[quality,growth,valuation];for(const m of modules){m.direction=m.score===null?'not-participating':m.score>=cfg.modelSupportThreshold?'support':m.score<=cfg.modelCautionThreshold?'caution':'mixed';const words=m.key==='quality'?['质量较强','质量风险较高','质量表现一般']:m.key==='growth'?['实际增长较快','实际增长偏弱','实际增长温和']:kind==='bank'?['账面倍数较低','账面倍数较高','账面倍数居中']:['历史倍数位置偏低','历史倍数位置偏高','历史倍数居中'];m.judgement=m.score===null?'未参与':words[m.direction==='support'?0:m.direction==='caution'?1:2]}
  const nominal=norm(cfg.moduleWeights),enabled=modules.filter(m=>m.score!==null),effective=norm(Object.fromEntries(enabled.map(m=>[m.key,cfg.moduleWeights[m.key]])));
  const coverage=enabled.reduce((s,m)=>s+nominal[m.key],0),researchScore=Object.values(effective).some(w=>w>0)?enabled.reduce((s,m)=>s+m.score*effective[m.key],0):null;
  const enough=quoteOK&&quality.score!==null&&valuation.score!==null&&coverage+1e-9>=cfg.minimumAggregateCoverage;
  const hardRisk=negativeEquity||reportOK&&f.net<=0||quality.score!==null&&quality.score<cfg.riskThreshold;
  const score=enough&&!hardRisk?researchScore:null;
  const disagreement=enabled.some(m=>m.direction==='support')&&enabled.some(m=>m.direction==='caution');
  for(const note of input?.qualitativeRisks||[])if(typeof note==='string'&&!risk.includes(note))risk.push(note);
  const decision=hardRisk?'风险较高':score===null?'数据不足':score>=cfg.attentionThreshold&&quality.score>=cfg.attentionThreshold&&valuation.score>=60?'重点关注':'观察';
  return {version:cfg.version,at,symbol:t,kind,quoteDate:q?.date||null,quoteCurrency:qc,score,researchScore,coverage:100*coverage,informationCoverage:100*modules.reduce((s,m)=>s+nominal[m.key]*m.informationCoverage,0),modules,disagreement,nominalWeights:nominal,effectiveWeights:effective,enabled:enabled.map(m=>m.key),decision,risk,quoteOK,reportOK,historyYears:ys.length,support:enabled.flatMap(m=>m.support.map(k=>m.name+'：'+k)).slice(0,3),missing:modules.filter(m=>m.score===null).map(m=>({model:m.name,reason:m.reason})),exited:cfg.exited,validation:cfg.validation,fund:kind==='ETF'?original.fund||null:null}
 }
 function evaluate(p,t,price,at,cfg,inputs,legacy,original={}){
  if(!versionAt(cfg,at))return legacy;
  const candidate=inputs?.records?.[t],i=candidate?.symbol===t?candidate:null,q={...(p.quotes[t]||{}),p:price},r=calculate(i,q,at,cfg,{...original,symbol:t});const parts=[...Array(9)].map(()=>null),effectiveWeights=parts.map(()=>0);const indexes={quality:0,growth:1,valuation:2};for(const m of r.modules){parts[indexes[m.key]]=m.score;effectiveWeights[indexes[m.key]]=100*(r.effectiveWeights[m.key]||0)}
  return {...legacy,modelVersion:r.version,parts,effectiveWeights,coverage:r.coverage,score:r.score,decision:r.decision,label:r.risk.length?'风险':!r.quoteOK?'过期':r.score===null?'证据不足':'有效',margin:null,revision:r,analysis:{peerCount:0,lead:null,primary:r.modules[2].multiple,unmatched:r.modules[2].score===null,earned:r.researchScore??0,invalid:false,conflict:false}}
 }
 return {calculate,evaluate,norm,versionAt}
})();
if(typeof module!=='undefined')module.exports=AVResearch
