const icon = (k) => '<svg aria-hidden="true" class="ic" viewBox="0 0 24 24">' + icons[k] + '</svg>'
const root = document.documentElement
for (const key of ['dark', 'intl']) root.toggleAttribute('data-' + key, !!read(key))
function preference(k, btn) {
  const on = root.toggleAttribute('data-' + k)
  try {
    save(k, on)
  } catch {}
  btn.querySelector('small').textContent =
    k === 'dark' ? (on ? '深色' : '浅色') : on ? '绿涨红跌' : '红涨绿跌'
}
const cache = new Map(),
  pending = new Map(),
  counts = { hits: 0, network: 0 }
async function snapshot(k, force = false) {
  const ttl = k === 'market' ? 1 : 12
  const key = 'v2:' + k
  let old = cache.get(k) || read(key)
  if (!old && 'caches' in window) {
    try {
      const entry = await (
        await caches.open('av-v2-data')
      ).match('./data/' + encodeURIComponent(k) + '.json')
      if (entry) old = await entry.json()
    } catch {}
  }
  if (pending.has(k)) return pending.get(k)
  if (!force && old && Date.now() - old.at < ttl * 3600000) {
    cache.set(k, old)
    counts.hits++
    return old.data
  }
  const job = (async () => {
    try {
      counts.network++
      const r = await fetch('./data/' + encodeURIComponent(k) + '.json', {
        cache: 'no-cache',
        signal: AbortSignal.timeout(9000),
      })
      if (!r.ok) throw Error()
      const data = await r.json()
      if (k === 'market' ? data.version !== 2 : data.symbol !== k) throw Error()
      const value = { at: Date.now(), data }
      cache.set(k, value)
      try {
        if ('caches' in window)
          await (
            await caches.open('av-v2-data')
          ).put('./data/' + encodeURIComponent(k) + '.json', new Response(JSON.stringify(value)))
        else if (k === 'market') save(key, value)
      } catch {}
      return data
    } catch {
      return { ...old?.data, offline: true }
    }
  })()
  pending.set(k, job)
  try {
    return await job
  } finally {
    pending.delete(k)
  }
}
const clockCN = (t) =>
  t ? new Date(+new Date(t) + 28800000).toISOString().slice(0, 16).replace('T', ' ') : '—'
const pct2 = (n) => (finite(n) ? (n > 0 ? '+' : '') + fmt(n * 100) + '%' : '—')
const sourceLink = (u, label) =>
  url(u)
    ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(label)} ${icon('external-link')}</a>`
    : ''
function spark(values, color = 'var(--brand)') {
  const min = Math.min(...values),
    span = Math.max(...values) - min || 1
  return `<svg class="plot" viewBox="0 0 160 30"><polyline pathLength="1" fill="none" stroke="${color}" stroke-width="2" points="${values.map((v, i) => [(i * 158) / (values.length - 1 || 1) + 1, 27 - (24 * (v - min)) / span].join(',')).join(' ')}"/></svg>`
}
let pulse={}
function diagnostics(){
 return '<details><summary>数据读取诊断</summary><p>本机缓存 '+counts.hits+' 次 · 网络读取 '+counts.network+' 次</p></details>'
}
let chartLib
function loadCharts() {
  if (!chartLib)
    chartLib = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = './vendor/charts.js'
      script.onload = () => resolve(window.LightweightCharts)
      script.onerror = () => {
        chartLib = null
        reject(Error('图表库不可用'))
      }
      document.head.append(script)
    })
  return chartLib
}
function trend(a, n) {
  const v = a?.['MA' + n]
  return !v ? '—' : a.close > v ? '偏强' : a.close < v ? '偏弱' : '持平'
}
function institution(el, d, t) {
  const q = pack.quotes[t],
    m = pack.models[t],
    currency = ['CNY', 'USD', 'HKD'][marketOf(t)]
  const cash = (v) => money(t, v)
  function show(days = 180) {
    const { clean, samples, min, max, mean, median } = AVMath.ratings(
      d.ratings || [],
      t,
      currency,
      today(),
      days,
    )
    const absent=(d.ratings||[]).filter(r=>r.symbol===t&&r.currency===currency&&r.sameBasis===true&&r.target==null&&r.firm&&/^https:\/\//.test(r.url)&&r.date<=today()&&Date.parse(today())-Date.parse(r.date)<=days*86400000)
    const records=new Map()
    for(const r of [...samples,...absent].sort((a,b)=>b.date.localeCompare(a.date))){
      const key=String(r.firmId||r.firm).trim().toLowerCase()
      if(!records.has(key))records.set(key,r)
    }
    el.innerHTML='<h2>'+icon('landmark')+'机构评级与目标价</h2>'+
      ([...records.values()].map(r=>'<details><summary>'+esc(r.firm)+' · '+(r.target>0?cash(r.target):'目标价未披露')+' · '+esc(r.rating||r.category||'评级未披露')+'</summary><p>'+esc(r.date)+' · '+esc(r.action||'')+'</p><p>旧目标价 '+(r.previous>0?cash(r.previous):'未披露')+' '+sourceLink(r.url,'原始报道')+'</p></details>').join('')||'<p>暂无可核验目标价</p>')
    el.querySelectorAll('[data-days]').forEach((b) => (b.onclick = () => show(+b.dataset.days)))
  }
  show()
}
function mini(name, arr, unit) {
  const values = arr.filter((x) => finite(x[1]))
  if (!values.length) return ''
  const max = Math.max(0, ...values.map((x) => x[1])),
    min = Math.min(0, ...values.map((x) => x[1]))
  const step = 260 / arr.length,
    y = (v) => 16 + (92 * (max - v)) / (max - min || 1)
  const [date, v] = values.at(-1),
    prev = values.find(
      (x) => Math.abs(Date.parse(date) - Date.parse(x[0]) - 365 * 86400000) < 10 || +date - 1 === +x[0],
    )?.[1]
  const growth = finite(prev)
    ? unit === '%'
      ? fmt(v - prev) + ' pp'
      : prev > 0 && v >= 0
        ? pct2(v / prev - 1)
        : '跨零或负基期，见原值'
    : '—'
  const number=v=>finite(v)&&v!==0&&Math.abs(v)<.01?v.toPrecision(3):fmt(v)
  return `<section><b>${name} · ${number(v)}</b><br><small>${date} · ${unit} · 同比 ${growth}</small>
 <svg class="plot" viewBox="0 0 260 134"><path d="M0 ${y(0)}H260" stroke="var(--muted)"/>${arr.map(([k, n], i) => `<g><title>${k} · ${fmt(n)} ${unit}</title>${finite(n) ? `<rect x="${step * (i + 0.18)}" y="${Math.min(y(n), y(0))}" width="${step * 0.64}" height="${Math.abs(y(n) - y(0))}" rx="2" fill="${n < 0 ? 'var(--bad)' : 'var(--brand)'}"/>` : ''}${arr.length <= 5 || i === 0 || i === arr.length - 1 ? `<text x="${step * (i + 0.5)}" y="126" text-anchor="middle">${String(k).slice(0, 4)}</text>` : ''}</g>`).join('')}</svg>
 <details><summary>明细</summary>${arr.map((x) => `<div class="line"><small>${x[0]}</small>${fmt(x[1])}</div>`).join('')}</details></section>`
}
function financialPanel(el, d, t) {
  const g = pack.leadership?.[t],
    sec = d.sec?.length > 0,
    data = sec ? d.sec : d.reports || []
  const tabs = [
    ['FY', 3],
    ['FY', 5],
    ['FY', 10],
    ['Q', 8],
    ['Q', 12],
    ['TTM', 12],
    ['YTD', 8],
  ]
  function render(idx) {
    const [kind, n] = tabs[idx],
      rows = AVMath.periods(data, kind).filter(r=>r.end<=today()).slice(-n)
    const unit = rows.at(-1)?.unit
    const metrics = [
      ['营业收入', 'revenue'],
      ['归母净利润', 'net'],
      ['归母净利率', 'net', 'revenue'],
      ['每股收益', 'eps'],
      ['毛利率', 'gross', 'revenue'],
      ['营业利润率', 'operating', 'revenue'],
      ['经营现金流', 'ocf'],
      ['资本支出', 'capex'],
      ['自由现金流', 'fcf'],
      ['自由现金流利润率', 'fcf', 'revenue'],
      ['资产负债率', 'liabilities', 'assets'],
      ['现金及等价物', 'cash'],
      ['流动比率', 'currentAssets', 'currentDebt'],
      ['利息保障倍数', 'operating', 'interest'],
      ['股份回购', 'repurchases'],
      ['普通股股息', 'dividends'],
      ['发行在外股数', 'shares'],
    ]
    const charts =
      rows.length && rows.every((x) => x.unit === unit)
        ? metrics
            .map(([name, k, den]) => {
              const mult = ['interest', 'currentDebt'].includes(den)
              const points = rows.map((x) => [
                x.end,
                den ? (x[den] > 0 && finite(x[k]) ? (x[k] / x[den]) * (mult ? 1 : 100) : null) : x[k],
              ])
              const u = den
                ? mult
                  ? '×'
                  : '%'
                : k === 'eps'
                  ? unit + '/股'
                  : k === 'shares'
                    ? '百万股'
                    : '百万 ' + unit
              let values=points,label=u
              if(!den&&!['eps','shares'].includes(k)){
                const valid=points.map(x=>x[1]).filter(finite)
                const useYi=valid.some(v=>Math.abs(v)>=1)
                const currency={USD:'美元',HKD:'港元',CNY:'元人民币'}[unit]
                values=points.map(([date,v])=>[date,currency&&finite(v)?v*(useYi?.01:100):null])
                label=currency?(useYi?'亿':'万')+currency:'币种待核'
              }
              const chart=mini(name, values, label)
              return ['revenue','net','ocf','fcf'].includes(k)&&!den?chart:chart?'<details><summary>'+name+'</summary>'+chart+'</details>':''
            })
            .join('')
        : ''
    const full = data.filter((x) => x.kind === 'FY'),
      end = full.at(-1),
      start = full.find(
        (x) => Math.abs(Date.parse(end.end) - Date.parse(x.end) - 1826 * 86400000) < 12 * 86400000,
      )
    const compound =
      kind === 'FY' &&
      start &&
      start.unit === end.unit &&
      start.unit !== '币种待核' &&
      start.revenue > 0 &&
      end.revenue > 0
        ? '<p>五年营收复合增长 ' + pct2((end.revenue / start.revenue) ** 0.2 - 1) + '</p>'
        : ''
    el.innerHTML = `<h2>${icon('chart-column')}财报趋势</h2>
 ${data.length ? `<div class="tools">${tabs.map(([k, n], i) => `<button data-tab="${i}" class="${i === idx ? 'active' : ''}">${k === 'FY' ? n + ' 年' : k === 'Q' ? n + ' 季' : k === 'YTD' ? '累计' : k}</button>`).join('')}</div>` : ''}
 <small>${(sec ? d.secFailed : d.finFailed) || d.offline ? '历史源异常 · ' : ''}${charts ? sourceLink(sec ? d.secSource : d.finSource, sec ? 'SEC · US GAAP' : '东方财富') + ' · ' + kind + ' · ' + rows.length + ' 期' : '缺少可比报表，不填补缺期'}</small>
 ${compound}<div class="fin">${charts}</div>
 ${kind === 'FY' && g?.margin && g?.dil ? `<p>${sourceLink(g.financial, '财务表')}</p><div class="fin">${mini('营业利润率', g.margin.slice(-n), '%')}${mini('净稀释', g.dil.slice(-n), '%')}</div>` : ''}
 <details><summary>报告日期及口径说明</summary>${rows.map((x) => '<small>' + esc(x.start) + ' – ' + esc(x.end) + ' · 披露 ' + esc(x.filed || '—') + '</small><br>').join('')}<p>自由现金流为经营现金流减购建固定资产支出，流动比率为流动资产除以流动负债。FY 为完整财年，Q 仅取独立季度，TTM 为四个连续单季之和。归母净利率为归母净利润除以营业收入。会计准则以原报表为准。净稀释为正表示股数增加。</p></details>`
    el.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => render(+b.dataset.tab)))
  }
  render(1)
}
function opening(t) {
  const q = pack.quotes[t],
    m = pack.models[t],
    a = evaluate(pack, t)
  return `<div class="overview" data-live="${t}"><div><span class="pricehero">${UI.change('hero'+t,q.p,money(t,q.p))}</span> ${move(q.change)} ${q.previous?'<span>'+money(t,q.p-q.previous)+'</span>':''}${!navigator.onLine?"<small>离线</small>":!q.stamp||Date.now()-q.stamp>1200000?"":""}</div>
 ${t === 'IBIT' ? '<b>ETF · 净值跟踪</b>' : `<div><small>${m?.scenario ? '情景基准' : '自主估值'}</small><b>${m ? money(t, m.v) : '—'}</b></div>`}</div>
 <div data-block="brief" role="status"></div>

 <div class="jump">${Object.entries({
   price: t === 'IBIT' ? '行情' : '估值',
   tech: '行情',
   ...(t === 'IBIT' ? {} : { rating: '机构', fin: '财报' }),
   stories: '复盘',
   ...(t === 'IBIT' ? {} : { basis: '依据' }),
 })
   .map(([k, v]) => `<button onclick="jumpTo(this,'${k}')">${v}</button>`)
   .join('')}</div>`
}
function jumpTo(btn, k) {
  const el = btn.closest('dialog').querySelector('[data-block="' + k + '"]')
  if (el?.tagName === 'DETAILS') el.open = true
  selectJump(btn,el)
}
function arrange(panel, t) {
  const take = (k) => panel.querySelector('[data-block="' + k + '"]')
  const basis = take('basis')
  const scoring = [...panel.querySelectorAll('details.fold')].find((x) =>
    x.querySelector('summary').textContent.includes('评分依据'),
  )
  if (scoring) basis.append(scoring)
  const study = take('study')
  if (study.firstElementChild?.classList.contains('rph')) study.after(...[...study.children].slice(1))
  const disclosures = [...panel.querySelectorAll('details.fold')].find((x) =>
    x.querySelector('summary').textContent.includes('管理层与公司公告'),
  )
  if (disclosures) take('stories').append(disclosures)
  if (t !== 'IBIT') study.after(take('stories'), take('fin'))
  else study.after(take('stories'))

  const price=take('price'),tech=take('tech')
  price.before(tech)
  const lab=document.createElement('section');lab.setAttribute('data-lab','');price.after(lab)
  const history=take('study')
  if(take('rating'))lab.after(take('rating'))
  if(take('rating'))take('rating').after(history)
  if(take('fin'))history.after(take('fin'))
  panel.append(take('stories'),basis)
  const brief=take('brief')
  brief.innerHTML=reviewBrief(t,evaluate(pack,t),{},null,[],null,false)
  readPanels(panel,t)
}
function retryDetail(button,t){
 const panel=button.closest('dialog')
 iconFeedback(button)
 readPanels(panel,t,true)
}
function readPanels(panel,t,force=false){
 const take=k=>panel.querySelector('[data-block="'+k+'"]')
 const price=take('price'),brief=take('brief')
 snapshot(t,force).then((d) => {
    if (!price.isConnected) return
    if (d.imported?.length && (!d.bars?.length || d.imported.at(-1).time >= d.bars.at(-1).time))
      d = { ...d, bars: d.imported, sourceName: '授权导入', source: d.importSource, failed: false }
    const rows = d.bars?.length ? d.bars : d.daily || [],
      last = null,
      zones = []
    const q = pack.quotes[t],
      a = evaluate(pack, t),
      v = null
    const inst = AVMath.ratings(d.ratings || [], t, ['CNY', 'USD', 'HKD'][marketOf(t)], today(), 180)
    const conflict =
      finite(a.margin) && last?.MA20 && last.time === q.date && a.margin * (last.close - last.MA20) < 0
    brief.innerHTML=reviewBrief(t,a,inst,null,[],null,false)
    showLab(panel,t,d)

    if(d.offline)brief.insertAdjacentHTML('beforeend',UI.status('研究数据未更新 · 保留可用快照',true,'retryDetail(this,"'+t+'")'))
    if(force&&d.offline&&take('tech').querySelector('h2'))return
    const fallback = (key) => {
      take(key).textContent = '数据格式异常，未展示该模块'
    }
    if (t !== 'IBIT') {
      try {
        institution(take('rating'), d, t)
      } catch {
        fallback('rating')
      }
      try {
        financialPanel(take('fin'), d, t)
      } catch {
        fallback('fin')
      }
    }
    restoreDetail(panel,t)
    priceChart(take('tech'), d, t).catch(() => fallback('tech'))
  })
}

async function priceChart(el,d,t){
 const rows=d.bars?.length?d.bars:d.daily||[]
 if(!rows.length){el.remove();return}
 el.innerHTML='<h2>行情</h2><div class="basicChart" style="height:220px"></div>'
 try{
 const L=await loadCharts()
 if(!el.isConnected)return
 const graph=L.createChart(el.querySelector('.basicChart'),{autoSize:true,height:220,layout:{background:{color:getComputedStyle(root).getPropertyValue('--panel').trim()},textColor:getComputedStyle(root).getPropertyValue('--ink').trim()}})
 const candles=graph.addCandlestickSeries()
 candles.setData(rows)
 if(!privacy)candles.setMarkers(fillMarkers(t,rows,rows,el))
 graph.timeScale().fitContent()
 el.closest('dialog').addEventListener('close',()=>graph.remove(),{once:true})
 }catch{el.textContent='行情图暂不可用'}
}
