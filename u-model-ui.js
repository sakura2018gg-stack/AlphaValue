// U model display reuses existing dialogs/cards. Legacy rendering remains available before the boundary.
const uLegacyEvaluate=evaluate,uLegacyAction=actionFor,uLegacyDisplay=displayAction,uLegacyBrief=reviewBrief,uLegacyReview=review,uLegacyStudy=studyPanel;
function uEnabled(at=Date.now()){return !!AVResearch.versionAt(uModelConfig,at)}
evaluate=function(p,t,price=p.quotes[t]?.p){if(!uEnabled())return p.quotes[t]?uLegacyEvaluate(p,t,price):{score:null,parts:Array(9).fill(null),coverage:0,analysis:{}};return AVResearch.evaluate(p,t,price,Date.now(),uModelConfig,uModelInputs,{score:null,parts:Array(9).fill(null),coverage:0,analysis:{}})}
actionFor=function(a){return a.modelVersion?a.decision:uLegacyAction(a)}
displayAction=function(a){return a.modelVersion?a.decision:uLegacyDisplay(a)}
function uRaw(r,m,p){const i=uModelInputs.records[r.symbol],f=i?.financial||{},b=i?.bank||{};if(p.value===null)return '未参与';if(p.key==='cash')return f.net>0&&finite(f.ocf)?fmt(f.ocf/f.net)+' 倍':'未参与';if(p.key==='stability')return Math.round(p.value*r.historyYears/100)+' / '+r.historyYears+' 个财年盈利';if(p.key==='leverage')return fmt(f.de)+' 倍';if(p.key==='sales')return fmt(f.sales)+'%';if(p.key==='relativeMultiple')return finite(m.multiple)?fmt(m.multiple)+'× '+esc(m.metric):'—';return finite(b[p.key])?fmt(b[p.key])+'%':'—'}
const uParts={cash:'现金转换',stability:'盈利持续',leverage:'杠杆',sales:'实际营收同比',relativeMultiple:'历史倍数位置',npl:'不良贷款率',provision:'拨备覆盖',cet1:'核心一级资本'};
function uSource(u,label){return /^https?:\/\/[^\s"'<>]+$/.test(u||'')?'<a target="_blank" rel="noopener" href="'+esc(u)+'">'+esc(label)+'</a>':''}
function uCards(a,t=a.revision?.symbol,d={}){
 const view=AVPhilosophy.calculate(t,a,uModelInputs.records[t],philosophyEvidence,d,Date.now(),uModelConfig,AVLab,pack.quotes[t]);
 const active=view.methods.filter(m=>m.enabled),inactive=view.methods.filter(m=>!m.enabled);
 const detail=m=>`<details class="researchRow" data-method="${m.key}"><summary><b>${esc(m.name)}</b><span>${esc(m.judgement)}</span><small>${esc(m.reason)}</small></summary>
 <p>${esc(m.context||'')}</p>${finite(m.score)?'<p>独立研究分 '+fmt(m.score)+' / 100</p>':''}
 <div>${m.metrics.map(([label,value])=>'<p>'+esc(label)+' · '+esc(value)+'</p>').join('')}</div>
 <p>支持证据 · ${esc(m.support.join('；')||'未发现足够的正向支持')}</p>
 <p>主要反证 · ${esc(m.against.join('；')||'当前输入未形成明确反证，不等于风险不存在')}</p>
 <p>${m.sources.map((s,i)=>uSource(s,'来源 '+(i+1))).join(' ')}</p>
 <p>${m.participates?'复用现版评分维度，有效权重 '+fmt(m.weight*100)+'%':'不额外参与综合评分，避免重复计权'}</p></details>`;
 return '<section data-philosophy><h2>投资理念分析</h2>'+active.map(detail).join('')+(view.notice&&view.methods.length===0?'<p>'+esc(view.notice)+'</p>':'')+
 (inactive.length?'<div data-methods-inactive>'+inactive.map(m=>'<p data-method="'+m.key+'"><b>'+esc(m.name)+'</b> · 未启用：'+esc(m.reason)+'</p>').join('')+'</div>':'')+
 '<details class="fold"><summary>方法说明</summary><p>'+esc(view.notice||'')+'</p><p>企业质量、当期成长与相对估值沿用现版规则；费雪的长期经营观察不与成长重复加权。只有具备经核验每股现金流和明确假设时才启用现金流估值。</p><p>缺少非核心指标保留有效判断，缺最低必要证据不生成分数；各方法并非大师本人给出的买卖建议。</p></details></section>';
}
function uBrief(t,a){const r=a.revision,good=r.modules.filter(m=>m.score!==null&&m.score>=70).map(m=>m.name.split('（')[0]);const counter=r.modules[2].score!==null&&r.modules[2].score<60?'相对估值尚未达到低位关注条件':r.modules[1].score!==null&&r.modules[1].score<35?'实际营收增长偏弱':'';return '<section class="verdict"><strong class="coreConclusion">'+esc(r.decision)+'</strong>'+(r.score!==null?'<div class="big">'+fmt(r.score)+' <small>/ 100</small></div>':'')+'<p>'+esc(good.length?good.join('、')+'有支持证据':'当前证据尚不足以支持较强判断')+'</p>'+(counter?'<p>'+esc(counter)+'</p>':'')+(r.disagreement?'<p>模型存在分歧，请同时查看反证。</p>':'')+r.risk.map(k=>'<p role="note">'+esc(k)+'</p>').join('')+(r.score===null?'<p>'+esc(r.missing.map(m=>m.reason).join('；')||'综合覆盖不足，暂不作完整判断')+'</p>':'')+'<details><summary>判断依据</summary><p>需要有效企业质量与相对估值同时参与。重点关注表示优先研究，不等于买入。</p><p>模型 '+esc(r.version)+' · 数据价格日期 '+esc(pack.quotes[t]?.date||'未知')+'</p><p>简版输入证据覆盖 '+fmt(r.informationCoverage)+'%，可算模型权重覆盖 '+fmt(r.coverage)+'%。</p></details></section>'}
reviewBrief=function(t,a){return a.modelVersion?uBrief(t,a):uLegacyBrief(t,a)}
review=function(t,a,p){return a.modelVersion?'':uLegacyReview(t,a,p)}
studyPanel=function(t){if(!uEnabled())return uLegacyStudy(t);const i=uModelInputs.records[t];if(!i)return '';const amount=v=>['CNY','USD','HKD'].includes(i.financial.currency)?(()=>{const z=AVDisplay.amount(v,i.financial.currency);return fmt(z.value)+' '+z.unit})():fmt(v)+' 百万 '+esc(i.financial.currency);const amounts=['net','ocf'].filter(k=>finite(i.financial[k])).map(k=>'<p>'+({net:'归母净利润',ocf:'经营现金流'}[k])+' · '+amount(i.financial[k])+'</p>').join('');return '<details class="fold"><summary>财务研究证据</summary><p>'+esc(i.financial.end||'报告期未知')+' · '+esc(i.financial.period||'')+' · '+esc(i.financial.currency||'币种待核')+'</p>'+amounts+'<p>'+uSource(i.financial.source,'财务来源')+'</p><p>年度记录 '+i.annual.years.length+' 份 · '+uSource(i.annual.source,'历史来源')+'</p><p>'+esc(i.financial.availabilityType==='verified-disclosure'?'本轮原始披露核验':'复用已有日期化研究记录，不代表本轮重新核验全部原文')+'</p></details>'}
