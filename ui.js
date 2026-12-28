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
 const rows=journal().history?.[t]||[],history=rows.filter(x=>finite(x.score))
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
 <div class="pooltools"><div class="filters">${['全部','A','B'].map(k=>`<button onclick="setGroup(this)" aria-pressed="${k===filter}">${k}</button>`).join('')}</div>
 <select aria-label="排序指标" onchange="sortKey=this.value;draw()">${Object.entries({default:'综合排序',score:'评分',margin:'安全边际',change:'日涨跌',name:'名称'}).map(([k,v])=>`<option value="${k}" ${sortKey===k?'selected':''}>${v}</option>`).join('')}</select>
 ${UI.btn('arrow-down','切换升降序','descending=!descending;draw()','id="direction"')}
 ${UI.btn('layout-grid','切换列表或卡片','cardMode=!cardMode;draw();save("cardMode",cardMode)','id="layout"')}</div>
 <div class="line caption"><small id="found"></small><small>月末走势 · 截至 2026-11</small></div><section class="list" id="list"></section>`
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
 $('#found').textContent=pool.length+' 只 · '+(descending?'降序':'升序')
 list.classList.toggle('cards',cardMode)
 list.innerHTML=pool.map(row).join('')||UI.status('无匹配股票',false,"decisionFilter='';query='';filter='全部';page(1)").replace('重试','重置筛选')
 const moves=[...list.children].map(el=>[el,old.get(el.dataset.t),el.getBoundingClientRect()])
 for(const [el,a,b] of moves)if(a&&b.bottom>0&&b.top<innerHeight&&Math.abs(a.y-b.y)<innerHeight)UI.animate(el,[{transform:`translate(${a.x-b.x}px,${a.y-b.y}px)`},{transform:'none'}])
}
function stockRow(t,q,a,flag,pending,tag){
 const months=pack.research?.[t]?.months
 const extra=a.score===null?(t==='IBIT'?'净值法':pending?'缺'+keys.filter((_,i)=>a.parts[i]===null).join('、'):'覆盖 '+a.coverage+'%'):fmt(a.score)+' 分'
 return `<div class="stock" data-t="${t}"><button class="stockMain" onclick="detail('${t}')"><span class="company"><strong>${esc(q.name)}</strong><small>${['沪深','美股','港股'][marketOf(t)]} ${t} · ${q.tier} · ${q.date.slice(5)}</small></span>
 <span class="mini" title="历史月末收盘 · 截至 2026-11">${months?.length>1?spark(months.slice(-12),months.at(-1)>=months.at(-12)?'var(--rise)':'var(--fall)'):'—'}</span>
 <b class="last">${UI.change('p'+t,q.p,money(t,q.p))}</b>${move(q.change)}
 <span class="stockInfo"><span class="avtag av${decisions.indexOf(flag)}">${tag}</span><span>${UI.change('s'+t,a.score,extra)}</span><span>边际 ${finite(a.margin)?fmt(a.margin)+'%':'—'}</span></span></button>${favorite(t)}</div>`
}
function favorite(t){
 return UI.btn('star','移出股票池 · '+pack.quotes[t].name,"removeSymbol('"+t+"')",'data-star aria-pressed="true"')
}
function portfolio(groups,total,fx,demo){
 const data=[...groups.values()]
 const yuan=v=>'¥ '+Math.round(v).toLocaleString('zh-CN')
 const values=[0,0,0]
 let cost=0,day=0
 for(const g of data){
 values[marketOf(g.t)]+=g.value
 cost+=g.cost*fx[g.cur]
 const q=pack.quotes[g.t]
 day+=q?.previous>0?(q.p-q.previous)*g.qty*fx[g.cur]:NaN
 }
 let end=0
 const slices=values.map((x,i)=>{const start=end;end+=x/total*100;return 'var(--series-'+i+') '+start+'% '+end+'%'}).join(',')
 const pnl=(title,x)=>UI.metric(title,finite(x)?(x>0?'+':'')+yuan(x):'—',x>0?'up':x<0?'down':'')
 return `<section class="assets"><div class="line"><b>${demo?'演示 · ':''}证券市值 · CNY</b>${h('集中度')}</div>
 <div class="big">${total?UI.change(demo?'example':'assets',total,yuan(total)):'—'}</div>
 ${total?`<div class="pair">${pnl('当日浮动 · 按持股数估算',day)}${pnl('持仓浮盈亏'+(data.some(g=>g.est)?' · 估算':''),total-cost)}</div>
 <div class="allocation"><div class="donut" style="background:conic-gradient(${slices})"><b>${groups.size} 只</b></div><div>${values.map((v,i)=>`<div class="line" style="--series:var(--series-${i})"><small>${['沪深','美股','港股'][i]}</small><b>${fmt(v/total*100)}%</b></div>`).join('')}</div></div>`:''}
 <small>不含现金及费用 · 缺价沿用券商截图<br>按各市场最近报价，未计当日交易与汇率变动</small></section>`
}
function prefs(){
 return `<div class="line"><span>${icon('activity')} 动效</span><div class="seg">${['完整','精简','关闭'].map((n,i)=>{const k=['full','limited','off'][i];return `<button data-level="${k}" onclick="UI.motion('${k}')" aria-pressed="${(read('motion')||'full')===k}">${n}</button>`}).join('')}</div></div>`
}
function polishMenu(){
 const list=sheet.querySelectorAll('.settings section>button')
 const symbols=['moon','arrow-up-down','book-open','eye','download','link','unplug','refresh-cw','file-up','rotate-ccw','file-up','trash-2']
 list.forEach((b,i)=>{
 b.insertAdjacentHTML('afterbegin',icon(symbols[i]))
 const suffix=b.querySelector('span')
 if(suffix)suffix.innerHTML=icon('chevron-right')
 if(i===0||i===1||i===3){
 const on=()=>i===3?document.body.classList.contains('large'):root.hasAttribute(i?'data-intl':'data-dark')
 b.setAttribute('role','switch');b.setAttribute('aria-checked',on())
 b.addEventListener('click',()=>b.setAttribute('aria-checked',on()))
 }
 })
}
function reviewBrief(t,a,inst,last,zones,v,conflict){
 const risk=pack.events.filter(e=>e.risk&&e.tickers.includes(t)).length
 return `<div class="briefGrid">${t==='IBIT'?'':UI.metric('质量',fmt(a.parts[0]))+UI.metric('安全边际',finite(a.margin)?pct2(a.margin/100):'—')+UI.metric('机构空间',inst.mean?pct2(inst.mean/pack.quotes[t].p-1):'—')}${UI.metric('短期走势',trend(last,20))}</div>
 <div class="context"><small>VIX ${v?fmt(v[1])+' · '+v[0]:'—'}</small><small class="${risk?'warning':''}">${icon('triangle-alert')} 相关风险 ${risk}</small></div>
 ${last?.MA20?`<small>${last.time} · ${zones.filter(x=>x.id.endsWith('1')).map(x=>x.id+' '+pct2(x.diff)).join(' ')} ${conflict?'估值与走势分歧':''}</small>`:''}`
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
Object.assign(help,{EPS:'每股收益。基本与稀释口径须分开比较。',ROE:'净资产收益率。',ROIC:'投入资本回报率。',FCF:'自由现金流。',TTM:'最近连续十二个月。',YoY:'与上年同期相比。',VIX:'标普 500 未来约 30 天的预期波动率。',MA:'移动平均线，周期跟随图表。',MACD:'快慢指数均线之差与信号线，柱为两者之差的两倍。',BOLL:'布林带，20 期均值上下各两个总体标准差。',ATR:'平均真实波幅。',FY:'完整财年。'})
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
