// Only compare first-published observations with a distinct earlier quote date.
const nyClock=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})
function tradingWindow(t,now){
 const market=['XSHG','XNYS','XHKG'][marketOf(t)]
 const [day,time]=(market==='XNYS'?nyClock.format(now):new Date(now+28800000).toISOString().slice(0,16).replace('T',' ')).split(' ')
 const days=tradeDays[market],n=Date.parse(day)/86400000,index=days.indexOf(n)
 return {day,expired:n>days.at(-1),active:index>=0&&time>='09:30',prior:index>0?new Date(days[index-1]*86400000).toISOString().slice(0,10):null}
}
function movement(q,m,a,history,day,prior,version) {
 const reasons=[]
 const age=(Date.parse(day)-Date.parse(q.date))/86400000
 if(!(q.p>0 && finite(q.p) && age===0))return reasons
 if(finite(q.change)&&Math.abs(q.change)>=5)reasons.push(q.change>0?'显著上涨':'显著下跌')
 const prev=history.slice().reverse().find(r=>r.quoteDate<q.date&&r.day<=day&&r.price>0)
 if(!prev||prior===null||(prior&&prev.quoteDate!==prior)||(version&&version!==prev.version)||a.analysis?.unmatched||!finite(a.score)||!finite(prev.score)||!m||!(m.v>0)||!finite(a.margin))return reasons
 const action=actionFor(a)
 if(decisions.includes(prev.action)&&prev.action!=='数据不足'&&action!=='数据不足'&&prev.action!==action)
   reasons.push(prev.action+' → '+action)
 if(!a.analysis?.unmatched&&!m.scenario&&finite(prev.value)&&Math.abs(prev.value-m.v)<=0.000051&&prev.modelDate===m.date&&finite(prev.margin)){
   if(prev.margin<20&&a.margin>=20)reasons.push('进入建仓价格区间')
   else if(prev.margin>=20&&a.margin<20)reasons.push('离开建仓价格区间')
   else if(prev.margin<12&&a.margin>=12&&a.margin<20)reasons.push('进入估值关注区')
 }
 return reasons
}
function dailyWall(day){
 const date=new Date(day+'T12:00:00+08:00')
 const n=Math.floor(Date.parse(day)/86400000)
 const format=(locale,opts)=>new Intl.DateTimeFormat(locale,{timeZone:'Asia/Shanghai',...opts})
 const greg=format('zh-CN',{year:'numeric',month:'long',day:'numeric',weekday:'long'}).format(date)
 const lunar=format('zh-CN-u-ca-chinese',{month:'long',day:'numeric'})
 let moon=''
 if(lunar.resolvedOptions().calendar==='chinese'){
   const parts=lunar.formatToParts(date),get=k=>parts.find(p=>p.type===k)?.value
   const num=Number(get('day')),digits='一二三四五六七八九十'
   if(num>=1&&num<=30)moon='农历'+get('month')+(num===20?'二十':num===30?'三十':['初','十','廿'][Math.floor((num-1)/10)]+digits[(num-1)%10])
 }
 const {year,author,original,translation,source}=dayQuotes[n%dayQuotes.length]
 const file=String((n*7)%30).padStart(2,'0')
 return `<article class="dayWall" data-day="${day}"><img alt="" src="./assets/days/${file}.webp"><div><time>${greg}</time><small>${moon}</small></div><footer><blockquote>${esc(translation)}</blockquote><a href="${esc(source)}" title="${esc(original)}" rel="noopener" target="_blank">${esc(author)} · ${year} 年致股东信 ↗</a></footer></article>`
}
let reviewDays=0,reviewTrades=false
function reviewData(){
 const x=journal(),all=Object.entries(x.history||{}).flatMap(([symbol,rows])=>rows.map(r=>({...r,symbol})))
 const trades=privacy?[]:(read('fills24')||[]).flatMap(x=>x.rows||[])
 if(!trades.length)reviewTrades=false
 if(!all.length&&trades.length)reviewTrades=true
 const start=reviewDays?new Date(Date.now()+28800000-(reviewDays-1)*86400000).toISOString().slice(0,10):''
 const rows=(reviewTrades?trades:all).filter(r=>r.day>=start).sort((a,b)=>b.day.localeCompare(a.day))
 return {rows,both:trades.length&&all.length}
}
function reviewItems(rows,group){
 return rows.map(r=>{
  const t=r.symbol,name=journal().quotes[t]?.name||pack.quotes[t]?.name||'未匹配证券'
  const result=reviewTrades?r.quantity+' 股':finite(r.score)?fmt(r.score)+' 分':'证据不足'
  const event=reviewTrades?(r.side==='B'?'买入':'卖出'):r.action
  const more=reviewTrades?esc(r.currency+' '+r.price+' × '+r.quantity+' 股'):('报价 '+esc(r.quoteDate||'—')+' · '+money(t,r.price)+' · 覆盖 '+esc(r.coverage??'—')+'%')
  return `<details name="${group}"><summary>${securityBadge(t)}<span>${esc(name)}<small>${esc(r.day)} · ${esc(event)}</small></span><strong>${esc(result)}</strong>${icon('chevron-down')}</summary><p>${more}</p>${pack.quotes[t]&&/^[A-Z0-9.]+$/.test(t)?`<button onclick="detail('${t}')">查看研究</button>`:''}</details>`
 }).join('')
}
function archiveRows(offset){
 const {rows}=reviewData()
 $('#archiveRows').innerHTML=reviewItems(rows.slice(offset,offset+20),'fullReview')+
 `<div class="line"><button ${offset?'':'disabled'} onclick="archiveRows(${offset-20})">上一页</button>${1+offset/20} / ${Math.ceil(rows.length/20)}<button ${offset+20>=rows.length?'disabled':''} onclick="archiveRows(${offset+20})">下一页</button></div>`
 $('#archiveRows').closest('dialog').scrollTop=0
}
function showArchive(){
 pop('全部记录','<div class="reviewRows" id="archiveRows"></div>','archive382')
 archiveRows(0)
}
function journalList(){
 const {rows,both}=reviewData()
 return `<div class="reviewBlock"><div class="line">${both?`<button class="guide" onclick="reviewTrades=!reviewTrades;page(3)">${reviewTrades?'交易记录':'历史判断'} ⇄</button>`:reviewTrades?'交易记录':'历史判断'}
 <select aria-label="复盘期间" onchange="reviewDays=+this.value;page(3)">${[0,7,30,90].map(n=>`<option value="${n}" ${n===reviewDays?'selected':''}>${n?'近 '+n+' 天':'全部期间'}</option>`).join('')}</select></div>
 <strong class="reviewCount">${rows.length} 条</strong>
 <div class="reviewRows">${reviewItems(rows.slice(0,3),'recentReview')}</div>
 ${rows.length>3?`<button class="guide" onclick="showArchive()">查看全部（${rows.length}）</button>`:''}</div>`
}
function currencyAmount(unit,v){
 return finite(v)?unit+' '+v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):'—'
}
function fxSnapshot(raw,now=Date.now()){
 const c=raw?.values?.['USD / CNY'],h=raw?.values?.['USD / HKD']
 if(![c,h,raw?.stamp].every(v=>finite(v)&&v>0)||raw.stamp>now||now-raw.stamp>7*86400000)return null
 return {USD:c,HKD:c/h,CNY:1,date:new Date(raw.stamp).toISOString().slice(0,10)}
}
function renewDay(){
 const wall=document.querySelector('.dayWall')
 if(wall&&!document.hidden&&!document.querySelector('dialog[open]'))page(0)
}
document.addEventListener('visibilitychange',renewDay)
function nextMidnight(){
 const now=Date.now()
 const [h,m]=nyClock.format(now).split(' ')[1].split(':').map(Number)
 const untilNY=(1440-h*60-m)*60000-now%60000
 setTimeout(()=>{renewDay();nextMidnight()},50+Math.min(untilNY,86400000-(now+28800000)%86400000))
}
nextMidnight()

function quoteFooter(){
 const groups=new Map()
 for(const [t,q] of Object.entries(pack.quotes)){
  const label=['沪深','美股','港股'][marketOf(t)]
  const stamp=finite(q.stamp)&&q.stamp>0?clockCN(q.stamp):q.date
  if(!stamp)continue
  if(!groups.has(label))groups.set(label,new Set())
  groups.get(label).add(stamp)
 }
 const all=[...new Set([...groups.values()].flatMap(x=>[...x]))]
 const title=all.length===1?'行情截至 '+all[0].replace(/^\d{4}-/,''):'行情时间'
 return '<details class="quoteFooter"><summary>'+esc(all.length?title:'行情时间待核')+'</summary><p>北京时间 · 按价格来源记录</p>'+[...groups].map(([label,values])=>{const a=[...values].sort();return line(label,esc(a[0]+(a.length>1?' 至 '+a.at(-1):'')))}).join('')+'</details>'
}
