// Display-only helpers shared by the four views and all dialogs.
const UI=(()=>{
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let mode=read('motion')||'full'
 function motion(next){
 if(next){mode=next;try{save('motion',mode)}catch{}}
 root.dataset.motion=mode==='off'?'off':reduced.matches?'limited':mode
 document.querySelectorAll('[data-level]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.level===mode))
 if(root.dataset.motion!=='full')document.getAnimations().forEach(a=>a.cancel())
 }
 motion();reduced.addEventListener('change',()=>motion())
 const animate=(el,frames,speed='normal')=>{
 if(!el||document.hidden||root.dataset.motion!=='full'||!el.animate)return
 for(const a of el.getAnimations())if(a.id==='feedback')a.cancel()
 const css=getComputedStyle(root)
 const a=el.animate(frames,{duration:parseFloat(css.getPropertyValue('--time-'+speed)),easing:css.getPropertyValue('--ease-smooth')})
 a.id='feedback'
 }
 const btn=(k,label,fn,extra='')=>`<button type="button" class="ib" title="${esc(label)}" aria-label="${esc(label)}" onclick="${esc(fn)}" ${extra}>${icon(k)}</button>`
 const status=(message,error=false,retry='')=>`<div class="empty" role="status">${icon(error?'circle-alert':'inbox')}<span>${esc(message)}</span>${retry?`<button class="guide" onclick="${esc(retry)}">${icon('refresh-cw')} 重试</button>`:''}</div>`
 const skeleton=(kind='chart')=>`<div role="status" aria-label="加载中" class="skeleton ${kind}"><i></i><i></i><i></i></div>`
 const track=(n,label)=>`<div class="track" role="img" aria-label="${esc(label)}"><i style="width:${Math.min(100,Math.max(0,n))}%"></i></div>`
 const metric=(k,v,kind='')=>`<div class="datum"><small>${k}</small><b class="${kind}">${v}</b></div>`
 let timer
 function notice(text,fail=false){
 document.querySelector('.toast')?.remove();clearTimeout(timer)
 const node=document.createElement('div');node.className='toast';node.setAttribute('role','status')
 node.innerHTML=icon(fail?'circle-alert':'check')+esc(text)
 document.body.append(node)
 if(node.showPopover){node.popover='manual';node.showPopover()}
 timer=setTimeout(()=>node.remove(),fail?4800:2000)
 }
 async function copy(button,text){
 try{await navigator.clipboard.writeText(text);button.innerHTML=icon('check');setTimeout(()=>button.innerHTML=icon('copy'),1500)}catch{notice('无法复制，请长按代码',true)}
 }
 async function busy(b,fn){
 if(b.disabled)return
 const svg=b.querySelector('svg')
 b.disabled=true;b.setAttribute('aria-busy','true')
 try{const ok=await fn()
 if(svg&&ok!==false){svg.replaceWith(...[]);b.insertAdjacentHTML('afterbegin',icon('check'));setTimeout(()=>b.querySelector('svg')?.replaceWith(svg),1200)}
 }finally{b.disabled=false;b.removeAttribute('aria-busy')}
 }
 const last=new Map()
 function change(key,value,html){
 const before=last.get(key);last.set(key,value)
 const dir=finite(before)&&finite(value)&&before!==value?(before<value?'gain':'loss'):''
 return `<span class="tick ${dir}">${html}</span>`
 }
 function ring(score){
 return `<span class="ring" style="--score:${finite(score)?score:0}"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" pathLength="100"/><circle cx="20" cy="20" r="17" pathLength="100"/></svg><b>${fmt(score)}</b></span>`
 }
 function scorePanel(t,a,p,wrap){
 const rows=journal().history?.[t]||[],history=rows.filter(x=>finite(x.score)&&(x.modelVersion||x.version)===(a.modelVersion||'1.2.1'))
 const prev=rows.at(-1)?.day===today()?rows.at(-2):rows.at(-1)
 const delta=finite(prev?.score)&&finite(a.score)?a.score-prev.score:null
 const current=p===pack.quotes[t].p
 const label=finite(a.score)?displayAction(a):'未评级'
 const summary=wrap.querySelector('summary')
 summary.innerHTML=icon('chart-pie')+' '+summary.innerHTML+' · '+label
 wrap.querySelectorAll('.dimensions details').forEach((d,i)=>{
 const s=d.querySelector('summary')
 s.insertAdjacentHTML('afterend',track(weights[i]*5,'权重 '+weights[i]+'%，最长 20%'))
 s.append(s.querySelector('strong'))
 s.querySelector('strong').insertAdjacentHTML('beforeend',finite(a.parts[i])?track(a.parts[i],keys[i]+'得分 '+fmt(a.parts[i])):'')
 })
 const cuts=[];let offset=0
 weights.forEach((w,i)=>{cuts.push('var(--series-'+i+') '+offset+'% '+(offset+w)+'%');offset+=w})
 wrap.querySelectorAll('.dimensions details').forEach((d,i)=>d.style.setProperty('--series','var(--series-'+i+')'))
 summary.insertAdjacentHTML('afterend',`<div class="scorebox"><div class="donut" style="background:conic-gradient(${cuts.join(',')})"><b>权重</b></div><div>${metric('综合评分',fmt(a.score)+' / 100')}<small>覆盖 ${a.coverage}%</small></div>${current&&history.length>1?`<div class="hist"><small>有效评分 · ${history.length} 次${finite(delta)?' · 较 '+prev.day+' '+(delta>0?'+':'')+fmt(delta):''}</small>${spark(history.map(x=>x.score))}</div>`:''}</div>`)
 }
 function calculator(panel,t,m,q,refresh){
 const input=panel.querySelector('#price')
 if(!input)return
 const step=marketOf(t)===2?.001:.01
 input.min=step;input.step='any';input.inputMode='decimal'
 input.insertAdjacentHTML('afterend',`<div class="stepper">${btn('minus','下调价格','this.closest("dialog").nudge(-1)')}<span></span>${btn('plus','上调价格','this.closest("dialog").nudge(1)')}</div><div class="scale"><input type="range" aria-label="模拟价格滑块" min="${step}" step="${step}" max="${Math.max(q.p,m.v,m.b)*2}"><div class="line"><small>压力 ${money(t,m.b)}</small><small>基准 ${money(t,m.v)}</small></div></div>`)
 const stepper=panel.querySelector('.stepper'),slider=panel.querySelector('.scale input')
 stepper.querySelector('span').replaceWith(input)
 const digits=step===.001?3:2
 panel.setPrice=v=>{input.value=v===q.p?String(v):v.toFixed(digits);input.oninput()}
 panel.nudge=n=>panel.setPrice(Math.max(step,(input.valueAsNumber||q.p)+step*n))
 input.oninput=()=>{
 const v=input.valueAsNumber
 if(v>0){slider.max=Math.max(+slider.max,v);slider.value=v}
 refresh(v)
 }
 slider.oninput=()=>panel.setPrice(slider.valueAsNumber)
 slider.value=q.p
 }
 return {motion,animate,btn,status,skeleton,track,metric,notice,copy,busy,change,ring,scorePanel,calculator}
})()
let sortKey='default',descending=true,cardMode=read('cardMode')===true
function poolTools(){
 return `<div class="searchbox">${icon('search')}<input id="query" type="search" aria-label="搜索股票或代码" placeholder="名称或代码 · 搜索 / 添加" oninput="query=this.value;draw()"></div><div id="lookup" aria-live="polite"></div>
 <div class="pooltools">
 <select aria-label="排序指标" onchange="sortKey=this.value;draw()">${Object.entries({default:'综合排序',score:'评分',margin:'安全边际',change:'日涨跌',name:'名称'}).map(([k,v])=>`<option value="${k}" ${sortKey===k?'selected':''}>${v}</option>`).join('')}</select>
 ${UI.btn('arrow-down','切换升降序','descending=!descending;draw()','id="direction"')}
 ${UI.btn('layout-grid','切换列表或卡片','cardMode=!cardMode;draw();save("cardMode",cardMode)','id="layout"')}</div>
 <section class="list" id="list"></section>`
}
function setGroup(b){
 filter=b.textContent
 b.parentNode.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b))
 draw()
}
function stockList(pool){
 const list=$('#list')
 const old=new Map([...list.children].map(el=>[el.dataset.t,el.getBoundingClientRect()]))
 if(sortKey==='default'){if(!descending)pool.reverse()}
 else{
 const values=new Map(pool.map(t=>[t,(['name','change'].includes(sortKey)?pack.quotes[t]:evaluate(pack,t))[sortKey]]))
 pool.sort((a,b)=>{const x=values.get(a),y=values.get(b);return x==null||y==null?(x==null)-(y==null):(descending?-1:1)*(sortKey==='name'?x.localeCompare(y,'zh'):x-y)})
 }
 $('#direction').setAttribute('aria-label',descending?'当前降序，切换升序':'当前升序，切换降序')
 $('#direction').classList.toggle('asc',!descending)
 $('#layout').innerHTML=icon(cardMode?'list':'layout-grid')
 $('#layout').setAttribute('aria-pressed',cardMode)

 list.classList.toggle('cards',cardMode)
 list.innerHTML=pool.map(row).join('')||UI.status('无匹配股票',false,"decisionFilter='';query='';filter='全部';page(1)").replace('重试','重置筛选')
 const moves=[...list.children].map(el=>[el,old.get(el.dataset.t),el.getBoundingClientRect()])
 for(const [el,a,b] of moves)if(a&&b.bottom>0&&b.top<innerHeight&&Math.abs(a.y-b.y)<innerHeight)UI.animate(el,[{transform:`translate(${a.x-b.x}px,${a.y-b.y}px)`},{transform:'none'}])
}
function stockRow(t,q,a,flag,pending,tag){
 const months=pack.research?.[t]?.months
 const extra=a.score===null?(t==='IBIT'?'净值法':pending?'缺'+keys.filter((_,i)=>a.parts[i]===null).join('、'):'覆盖 '+a.coverage+'%'):fmt(a.score)+' 分'
 return `<div class="stock" data-t="${t}"><button class="stockMain" onclick="detail('${t}')"><span class="securityName">${securityBadge(t)}<span class="company"><strong>${esc(q.name)}</strong><small>${['沪深','美股','港股'][marketOf(t)]}</small></span></span>
 <span class="mini" title="历史月末收盘 · 截至 2026-11">${months?.length>1?spark(months.slice(-12),months.at(-1)>=months.at(-12)?'var(--rise)':'var(--fall)'):'—'}</span>
 <b class="last">${UI.change('p'+t,q.p,money(t,q.p))}</b>${move(q.change)}
 <span class="stockInfo"><span class="avtag av${decisions.indexOf(flag)}">${tag}</span><span>${UI.change('s'+t,a.score,extra)}</span><span>边际 ${finite(a.margin)?fmt(a.margin)+'%':'—'}</span></span></button>${favorite(t)}</div>`
}
function favorite(t){
 return UI.btn('star','移出股票池 · '+pack.quotes[t].name,"removeSymbol('"+t+"')",'data-star aria-pressed="true"')
}
function portfolio(summary,fx,accounts){
 const {rows,total,pnl,missing,estimated}=summary
 if(!rows.length)return '<section class="noBook">当前没有持仓</section>'
 const amt=(unit,x)=>privacy?'••••••':x==null?'待核':currencyAmount(unit,x)
 const change=(unit,x)=>privacy?'••••••':x==null?'待核':'<span class="'+(x>0?'up':x<0?'down':'')+'">'+(x>0?'+':'')+amt(unit,x)+'</span>'
 const pct=x=>privacy?'••••••':x==null?'待核':(x>0?'+':'')+fmt(x)+'%'
 const list=rows.map(g=>{
  const open=Object.hasOwn(pack.quotes,g.t)||(typeof researchFacts!=='undefined'&&!!researchFacts.records?.[g.t])
  const label=securityBadge(g.t)+'<span>'+esc(g.name)+(g.weight==null?'':'<small>'+fmt(g.weight)+'%</small>')+'</span>'
  return `<article class="positionRow" data-symbol="${esc(g.t)}">
   ${open?'<button class="holdingName" onclick="detail(this.parentNode.dataset.symbol)">'+label+'</button>':'<div class="holdingName">'+label+'</div>'}
   <details><summary aria-label="${esc(g.name)}持仓明细"><span>${amt(g.cur,g.value)}<small>浮盈亏 ${change(g.cur,g.pnl)}</small></span>${icon('chevron-down')}</summary>
   <div class="holdingFacts">${line('数量',privacy?'••••••':g.qty==null?'待核':g.qty.toLocaleString('zh-CN',{maximumFractionDigits:10})+' 股')}
   ${line('加权每股成本',amt(g.cur,g.unit))}${line('剩余总成本',amt(g.cur,g.cost))}
   ${line('浮动盈亏',change(g.cur,g.pnl))}${line('浮动收益率',pct(g.returnPct))}
   ${line('计价依据',g.price==null?'待核':amt(g.cur,g.price)+' · '+esc(g.quote))}
   ${g.cur!=='CNY'?line('折算市值',amt('CNY',g.base)):''}</div></details>
   ${g.issue||g.estimated?'<small class="holdingIssue">'+esc(g.issue||'含估算数据')+'</small>':''}</article>`
 }).join('')
 let extra=''
 if(!missing&&total>0){
  const industries={'300124':'工业自动化','300207':'电池','002594':'汽车',TSLA:'汽车','300395':'材料','300476':'电子元件','01810':'消费电子',META:'互联网',ONDS:'通信与无人系统',IBIT:'数字资产'}
  const weights=new Map()
  for(const g of rows){
   const label=Object.hasOwn(industries,g.t)?industries[g.t]:'其他'
   weights.set(label,(weights.get(label)||0)+g.weight)
  }
  extra+='<details class="fold"><summary>行业分布</summary>'+[...weights].sort((a,b)=>b[1]-a[1]).map(([label,w])=>line(label,fmt(w)+'%')).join('')+'</details>'
 }
 if(total!=null&&!missing)extra+='<details class="fold"><summary>压力测试</summary>'+[10,20,30].map(n=>line('同步下跌 '+n+'%','−'+amt('CNY',total*n/100))).join('')+'</details>'
 if(accounts)extra+='<details class="fold"><summary>现金 · 不计入证券市值</summary>'+line('华泰可用',amt('CNY',accounts['A股']?.available))+line('富途现金',amt('USD',accounts['富途']?.cashUSD))+line('现金购买力',amt('USD',accounts['富途']?.cashBuyingPowerUSD))+'</details>'
 return `<section class="assets"><small>${missing?'已核市值':'总持仓市值'}${estimated?' · 含估算':''}</small><div class="amountHeading"><div class="big">${amt('CNY',total)}</div><button class="ib amountEye" aria-label="${privacy?'显示金额':'隐藏金额'}" aria-pressed="${!privacy}" onclick="toggleAmounts()">${icon(privacy?'eye-off':'eye')}</button></div>
 <div>合计浮盈亏　${change('CNY',pnl)}</div>${missing?'<small>'+missing+' 只未计入，组合占比待核</small>':''}</section>
 <section class="holdingsList">${list}</section>${fx.date?'<small>折算汇率 · '+esc(fx.date)+'</small>':''}${extra}`
}
function prefs(){
 return `<div class="line"><span>${icon('activity')} 动效</span><div class="seg">${['完整','精简','关闭'].map((n,i)=>{const k=['full','limited','off'][i];return `<button data-level="${k}" onclick="UI.motion('${k}')" aria-pressed="${(read('motion')||'full')===k}">${n}</button>`}).join('')}</div></div>`
}
function polishMenu(){
 for(const b of document.querySelectorAll('.settings section>button')){
  const action=b.getAttribute('onclick')||''
  const k=action.includes('dark')?'moon':action.includes('intl')?'arrow-up-down':action.includes('manual')?'book-open':action.includes('resize')?'eye':action.includes('install')?'download':action.includes('disconnect')?'unplug':action.includes('connectLocal')?'link':action.includes('syncAV')?'refresh-cw':action.includes('choose')?'file-up':action.includes('rollback')?'rotate-ccw':action.includes('clearBook')?'trash-2':'database'
  b.insertAdjacentHTML('afterbegin',icon(k))
  const suffix=b.querySelector('span');if(suffix)suffix.innerHTML=icon('chevron-right')
 }
}
function reviewBrief(t,a){
 const m=pack.models[t],etf=t==='IBIT'
 const valid=m&&!a.analysis?.unmatched&&!etf&&!['风险','过期'].includes(a.label)&&finite(a.margin)
 const title=etf?'净值跟踪':a.analysis?.unmatched?'待核验':a.score==null?'暂不评级':actionFor(a)
 const caution=a.label==='风险'?'存在风险或估值口径冲突，暂停判断':a.label==='过期'?'报价或模型已过期':a.analysis?.unmatched?'估值数据尚未对齐，暂停价格判断':null
 const reason=etf?'不使用企业估值模型':caution||(!m?'缺少可靠估值依据':a.score==null?'证据覆盖 '+a.coverage+'%，不足以形成完整判断':(a.margin>=20?'已达到价格折让线':a.margin<0?'现价高于估值基准':'折让未达到建仓线')+' · 综合 '+fmt(a.score)+' 分')
 const quality=finite(a.parts[0])?fmt(a.parts[0])+' 分':'证据不足'
 return `<section class="conclusion"><strong>${title}</strong><p class="${caution?'riskText':''}">${reason}</p>
 ${etf?'':'<div class="briefGrid">'+UI.metric('企业质量',quality)+UI.metric('安全边际',valid?fmt(a.margin)+'%':'—')+
 UI.metric(valid&&m.scenario?'情景基准':'估值基准',valid?money(t,m.v):'—')+
 UI.metric('建仓价格条件',valid&&!m.scenario&&a.score!=null?'≤ '+money(t,Math.floor(m.v*80)/100):'依据不足')+'</div>'}</section>`
}
function selectJump(button,el){
 for(const b of button.parentElement.children)b.toggleAttribute('data-active',b===button)
 el?.scrollIntoView({block:'start',behavior:root.dataset.motion==='full'?'smooth':'instant'})
}
function lineFeedback(panel){
 const slot=panel.querySelector('#calc .metric b')
 UI.animate(slot,[{opacity:.55},{opacity:1}],'fast')
}
function condense(panel){
 for(const p of panel.querySelectorAll('[data-block=study] .rpanswer p')){
 const d=document.createElement('details')
 d.innerHTML='<summary>依据</summary>'
 if(/风险|暂停评级|过期|冲突|差异|为负/.test(p.textContent))continue
 p.replaceWith(d);d.append(p)
 }
}
Object.assign(help,{EPS:'每股收益。基本与稀释口径分别比较。',ROE:'净资产收益率。',ROIC:'投入资本回报率。',FCF:'自由现金流。',TTM:'最近连续十二个月。',FY:'完整财年。'})
function iconFeedback(b){
 b.setAttribute('aria-busy','true')
 b.disabled=true
}
function bindingMotion(){
 document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(b&&!b.disabled)UI.animate(b,[{transform:'scale(.97)'},{transform:'scale(1)'}],'instant')
 },true)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)document.getAnimations().forEach(a=>a.cancel())})
}
bindingMotion()
