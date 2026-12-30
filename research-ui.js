// Independent experiments. Never substitute the 8-model aggregate for the formal decision.
const modelFocus=['格雷厄姆 · 资产与折价','巴菲特与芒格 · 回报与现金流','彼得·林奇 · PEG 与增速','费雪 · 竞争与创新','DCF · 现金流与折现','技术','宏观 · 利率与行业','机构 · 预期与分歧']
function labOverview(r){
 const votes=r.rows.filter((a,i)=>i!==5 && a.score!=null && a.direction!=='证据不足')
 return votes.length? '参考估值条件 · '+votes.length+' 项可判断':'证据不足'
}
function showLab(panel,t,d={}){
 const box=panel.querySelector('[data-lab]')
 if(!box)return
 box.data=d
 const r=AVLab.run(AVLab.inputs(pack,t,pack.quotes[t],Date.now(),d))
 box.innerHTML=labPanel(r)
}
function labPanel(r){
 if(r.kind==='ETF')return '<p>ETF 按净值与跟踪偏差研究，不适用企业评分。</p>'
 const rows=r.rows.map((a,i)=>({...a,i})).filter(a=>a.i!==5&&!a.reason.includes('金融 不适用'))
 const ready=rows.filter(a=>a.score!=null)
 const missing=rows.filter(a=>a.score==null)
 function card(a){
  const direction=a.score==null&&a.coverage>0?'部分输入 · 证据不足':a.direction==='中性'?'观察':a.direction
  const reason=(a.reason==='覆盖不足'?'输入覆盖 '+fmt(a.coverage*100)+'%':a.reason)||[a.support[0]&&a.support[0]+'较强',a.against[0]&&a.against[0]+'偏弱'].filter(Boolean).join('，')||'指标未见明显倾向'
  return `<details class="researchRow"><summary><b>${modelFocus[a.i]}</b><span>${a.score==null?'':fmt(a.score)+' 分 · '}${direction}</span><small>${esc(reason)}</small></summary>
  ${r.stabilityEvidence&&a.i<4?'<p>连续五份年报中 '+r.stabilityEvidence.years.filter(y=>y.net>0).length+' 年盈利 · '+sourceLink(r.stabilityEvidence.source,'财报')+'</p>':''}
  <p>支持 · ${a.support.join('、')||'未发现强证据'}<br>反证 · ${a.against.join('、')||'未发现明确反证'}</p>
  <p>原权重 ${a.weight}% · 输入覆盖 ${fmt(a.coverage*100)}% ${a.source?sourceLink(a.source,'来源'):''}</p>
  ${a.parts.map(p=>'<p>'+esc(p.name)+' · '+(p.value==null?'缺数据':fmt(p.value)+' 分 × '+fmt(p.effective*100)+'%')+'</p>').join('')}</details>`
 }
 const conflict=ready.some(a=>a.direction==='偏买入')&&ready.some(a=>a.direction==='偏卖出')
 return '<h2>研究模型</h2><small>公开理念的规则推演 · '+(conflict?'方向分歧':labOverview(r))+'</small>'+ready.map(card).join('')+
 missing.map(card).join('')
}
