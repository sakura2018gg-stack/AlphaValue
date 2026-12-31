// Independent research lenses over existing evidence. No fetches, holdings writes or aggregate recalculation.
const AVPhilosophy=(()=>{
 const finite=Number.isFinite,day=864e5;
 const date=(s,at)=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&finite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s&&Date.parse(s)<=at;
 const url=s=>/^https?:\/\/[^\s"'<>]+$/.test(s||'');
 const n=v=>finite(v)?v.toLocaleString('zh-CN',{maximumFractionDigits:2}):'未核验';
 const labels={cash:'现金转换',stability:'盈利持续',leverage:'财务杠杆',sales:'实际营收同比',npl:'不良贷款',provision:'拨备覆盖',cet1:'核心一级资本'};
 const off=(key,name,reason)=>({key,name,enabled:false,score:null,judgement:'未启用',reason,metrics:[],support:[],against:[],sources:[],participates:false,weight:0});
 function annual(t,input,saved,data,at,cfg){
  const h=saved?.records?.[t],sources=[],ys=new Map();
  const add=(rows,source)=>{if(!url(source))return;for(const r of rows||[]){
   if(r.kind&&r.kind!=='FY'||r.unit!==input?.financial?.currency||!finite(r.revenue)||r.revenue<=0||![r.start,r.end,r.filed].every(d=>date(d,at))||r.filed<r.end)continue;
   const span=(Date.parse(r.end)-Date.parse(r.start))/day;if(span<350||span>380)continue;
   const old=ys.get(r.end);if(!old||r.filed>=old.filed)ys.set(r.end,{...r,source});
  }};
  if(h?.symbol===t&&h.currency===input?.financial?.currency)add(h.years,h.source);
  if(data?.symbol===t){add(data.reports,data.finSource);add(data.sec,data.secSource)}
  const years=[...ys.values()].sort((a,b)=>a.end.localeCompare(b.end)).slice(-cfg.desiredAnnualYears);
  if(years.length<cfg.minimumAnnualYears)return {reason:'缺至少三个可比完整财年的营收记录'};
  if(at-Date.parse(years.at(-1).end)>cfg.maximumAnnualAgeDays*day)return {reason:'最新完整年度记录过期'};
  if(years.some((r,i)=>i&&((Date.parse(r.end)-Date.parse(years[i-1].end))/day<cfg.annualGapDays[0]||(Date.parse(r.end)-Date.parse(years[i-1].end))/day>cfg.annualGapDays[1])))return {reason:'年度记录不连续，无法核验增长持续性'};
  const duration=(Date.parse(years.at(-1).end)-Date.parse(years[0].end))/(365.25*day),cagr=100*((years.at(-1).revenue/years[0].revenue)**(1/duration)-1),declines=years.slice(1).filter((y,i)=>y.revenue<years[i].revenue).length;
  return {years,cagr,declines,sources:[...new Set(years.map(y=>y.source))]};
 }
 function calculate(t,a,input,saved,data,at,cfg,lab,quote){
  const r=a?.revision,methods=[];
  if(t==='IBIT'||r?.kind==='ETF')return {methods:[],notice:'ETF不适用普通企业投资理念，沿用基金专项研究。'};
  const f=input?.financial||{},mods=r?.modules||[],q=mods.find(m=>m.key==='quality'),g=mods.find(m=>m.key==='growth'),v=mods.find(m=>m.key==='valuation');
  const mapped=(m,key,name,reason,judgement,metrics,support,against,context)=>{
   if(!m||!finite(m.score))return off(key,name,m?.reason||'缺有效来源与必要输入');
   return {key,name,enabled:true,score:m.score,judgement,reason,metrics,support,against,sources:m.sources,participates:!!r.effectiveWeights?.[m.key],weight:r.effectiveWeights?.[m.key]||0,context};
  };
  const b=input?.bank||{},qm=r?.kind==='bank'?[
   ['不良贷款率',n(b.npl)+'%'],['拨备覆盖率',n(b.provision)+'%'],['核心一级资本',n(b.cet1)+'%']
  ]:[['经营现金流 / 归母净利润',f.net>0&&finite(f.ocf)?n(f.ocf/f.net)+' 倍':null],['财务杠杆（既有口径）',finite(f.de)?n(f.de)+' 倍':null],['可用盈利记录',n(r?.historyYears)+' 个财年']].filter(([,v])=>v!==null);
  const supports=m=>(m?.parts||[]).filter(p=>p.value!==null&&p.value>=cfg.modelSupportThreshold).map(p=>(labels[p.key]||p.key)+'有支持证据');
  const counters=m=>(m?.parts||[]).filter(p=>p.value!==null&&p.value<=cfg.modelCautionThreshold).map(p=>(labels[p.key]||p.key)+'偏弱');
  methods.push(mapped(q,'buffett','巴菲特 / 芒格',r?.kind==='bank'?'从资产质量、拨备和资本缓冲判断银行稳健性。':f.net>0&&finite(f.ocf)?'经营现金流覆盖利润 '+n(f.ocf/f.net)+' 倍，结合盈利持续性判断质量。':'用可得盈利记录和杠杆证据判断质量，现金转换比暂不可用。',q?.judgement||'质量证据不足',qm,supports(q),[...counters(q),...(r?.risk||[]).filter(s=>/净资产|经营现金流|亏损/.test(s))],'质量判断不等于现价值得买；ROIC、壁垒和资本配置未核验时不补默认分。'));
  if(!methods[0].enabled&&r?.reportOK&&(q?.parts||[]).some(p=>finite(p.value))){
   const risk=(r.risk||[]).filter(s=>/净资产|杠杆|经营现金流|亏损/.test(s));
   methods[0]={key:'buffett',name:'巴菲特 / 芒格',enabled:true,score:null,judgement:risk.length?'财务质量有风险':'质量证据部分可用',reason:risk[0]||'可用现金流或盈利记录支持局部研究，尚不足以给出整体评分。',metrics:qm,support:supports(q),against:[...counters(q),...risk],sources:q.sources,participates:false,weight:0,context:'保留有效的局部质量判断；不把缺失指标记为中性，也不绕过正式模型的评分门槛。质量与价格分别判断。'};
  }
  methods.push(mapped(g,'lynch','彼得·林奇','实际营收同比 '+n(f.sales)+'%，增长强弱与估值便宜分别判断。',g?.judgement||'成长证据不足',[['实际营收同比',n(f.sales)+'%'],['报告期',f.end||'未核验']],supports(g),[...counters(g),...(v?.score!==null&&v?.score<=cfg.modelCautionThreshold?['当前估值倍数位置偏高，增长不等于便宜']:[])],'复用实际成长简版；未核验EPS口径和预测时不计算PEG，不将周期反弹直接等同持续成长。'));
  const valueReason=r?.kind==='bank'?'当前PB '+n(v?.multiple)+' 倍，参照普通股账面价值。':finite(v?.percentile)?'当前'+(v.metric||'估值')+'位于可比历史约 '+n(v.percentile)+'% 分位。':'缺可比估值依据。';
  methods.push(mapped(v,'graham','格雷厄姆',valueReason,v?.judgement||'估值证据不足',[['当前倍数',n(v?.multiple)+' × '+(v?.metric||'')],['可比历史分位',finite(v?.percentile)?n(v.percentile)+'%':'本方法不使用历史分位']],v?.direction==='support'?['当前倍数处于相对较低区域']:[],[...(v?.direction==='caution'?['当前倍数位于相对较高区域']:[]),...(r?.risk||[]).filter(s=>/净资产|杠杆/.test(s))],'这是基于价值纪律的相对估值简版，不是完整清算价值模型；低倍数不能证明内在折价或安全边际。'));
  const h=annual(t,input,saved,data,at,cfg);
  if(!r||h.reason)methods.push(off('fisher','费雪',h.reason||'缺可用证券输入'));
  else methods.push({key:'fisher',name:'费雪',enabled:true,score:null,judgement:h.cagr<=0?'长期营收收缩':h.declines?'增长轨迹有波动':'增长轨迹向上',reason:h.years.length+'个财年营收年复合 '+n(h.cagr)+'%，期间 '+h.declines+' 次同比下降。',metrics:[['年复合增长',n(h.cagr)+'%'],...h.years.map(y=>[y.end,n(y.revenue)+' 百万 '+y.unit])],support:h.cagr>0?['可比年度营收总体增长']:[],against:[...(h.declines?['记录中存在 '+h.declines+' 次年度营收下降']:[]),...(h.cagr<=0?['期末营收未超过期初']:[])],sources:h.sources,participates:false,weight:0,context:'仅对长期经营轨迹给出独立判断；行业空间、研发转化和竞争优势尚未核验。不凭营收增长认定护城河，且不与实际成长维度重复计权。'});
  const d=input?.cashflowValuation,ass=d?.assumptions;
  const price=quote?.p;
  const valid=r?.quoteOK&&finite(price)&&price>0&&d?.verified===true&&/^[a-f0-9]{64}$/.test(d.documentHash||'')&&d.symbol===t&&d.currency===r.quoteCurrency&&d.flowType==='FCFE'&&d.perShareBasis==='diluted'&&['FY','TTM'].includes(d.period)&&url(d.source)&&date(d.reportEnd,at)&&date(d.published,at)&&d.published>=d.reportEnd&&at-Date.parse(d.reportEnd)<=cfg.maxReportAgeDays*day&&at-Date.parse(d.published)<=cfg.maxResearchAgeDays*day&&ass?.confirmed===true&&url(ass.source)&&date(ass.published,at)&&at-Date.parse(ass.published)<=cfg.maxResearchAgeDays*day;
  if(!valid)methods.push(off('dcf','现金流估值','缺经核验的每股股权现金流或明确折现假设。'));
  else{
   const flow=lab.dcf(d,price);if(flow.error)methods.push(off('dcf','现金流估值',flow.error));
   else {const margin=100*(1-price/flow.base),score=lab.scale(margin,-15,35);methods.push({key:'dcf',name:'现金流估值',enabled:true,score,judgement:price<flow.low?'低于假设估值区间':price>flow.high?'高于假设估值区间':'位于假设估值区间',reason:'基于经核验FCFE和明确折现假设，结果对假设敏感。',metrics:[['每股FCFE',n(d.fcfePerShare)+' '+d.currency],['折现率',n(d.discount*100)+'%'],['永续增长',n(d.terminal*100)+'%'],['假设估值区间',n(flow.low)+'–'+n(flow.high)+' '+d.currency]],support:price<flow.base?['现价低于基准假设价值']:[],against:['高折现率压力值 '+n(flow.stress)+' '+d.currency],sources:[d.source,ass.source],participates:false,weight:0,context:'复用已有五年DCF函数，单列假设敏感性；未与现版综合评分重复计权。'})}
  }
  return {methods,version:'philosophy-view-v1',notice:'基于公开理念的规则化研究，非投资大师本人意见。'};
 }
 return {calculate,annual};
})();
if(typeof module!=='undefined')module.exports=AVPhilosophy;
