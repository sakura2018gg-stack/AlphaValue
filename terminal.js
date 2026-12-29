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
function sentiment(rows) {
  return rows
    .slice(251)
    .map(([d, v], i) => [d, (100 * rows.slice(i, i + 252).filter((x) => x[1] > v).length) / 252])
}
function dial(rows, own) {
  if (rows.length < 2) return '<section>样本不足</section>'
  const [date, value] = rows.at(-1),
    delta = value - rows.at(-2)[1]
  const cuts = own ? [0, 20, 40, 60, 80, 100] : [0, 12, 20, 30, 40, Math.max(60, Math.ceil(value))]
  const names = own
    ? ['极度恐惧', '恐惧', '中性', '贪婪', '极度贪婪']
    : ['极低波动', '常态波动', '波动升高', '高度紧张', '极端波动']
  const level = names[cuts.slice(1, -1).filter((x) => value >= x).length]
  const point = (v, r) => {
    const a = (v / cuts.at(-1)) * Math.PI
    return [100 - r * Math.cos(a), 100 - r * Math.sin(a)]
  }
  const old = (n) => fmt(rows.findLast((x) => Date.parse(x[0]) <= Date.parse(date) - n * 86400000)?.[1])
  const colors = ['#e35360', '#ea9144', '#a5b5c8', '#48baa3', '#009675']
  if (!own) colors.reverse()
  return `<section><div class="line"><b>${own ? 'AV 情绪 · 自建' : 'VIX · 美股'}</b><small>${date}</small></div><div class="dial"><div>
 <svg viewBox="0 0 200 141">${colors.map((c, i) => `<path d="M${point(cuts[i], 82)} A82 82 0 0 1 ${point(cuts[i + 1] - 0.5, 82)}" fill="none" stroke="${c}" stroke-width="13"/>`).join('')}
 <path class="needle" style="--turn:${Math.max(-50,Math.min(50,-180*delta/cuts.at(-1)))}deg" d="M${point(value, 64)} L${point(value, 95)}" stroke="var(--ink)" stroke-width="4"/>
 <text x="100" y="91" text-anchor="middle" class="bigval">${fmt(value)}</text><text x="100" y="114" text-anchor="middle">${level}</text><text x="14" y="119">0</text><text x="190" y="119" text-anchor="end">${cuts.at(-1)}</text></svg></div>
 <div>${[
   ['日变化', (delta > 0 ? '+' : '') + fmt(delta)],
   ['一周前', old(7)],
   ['30 天前', old(30)],
   ['一年前', old(365)],
 ]
   .map(([k, v]) => `<div class="line"><small>${k}</small><b>${v}</b></div>`)
   .join('')}${spark(rows.slice(-30).map((x) => x[1]))}</div></div></section>`
}
let pulse = {}
function direction(r) {
  if (!r.body) return '待判'
  if (r.summary?.includes('上调至')) return '成长股承压'
  if (r.summary?.includes('下调至')) return '估值利好'
  if (r.summary?.includes('维持在')) return '中性'
  return '待判'
}
function newsLine(g, i) {
  const r = g[0],a=rankNews(g)
  return `<button class="headline"  onclick="macro(${i})"><small> ${(read('seen22')||[]).includes(r.url+r.title)?'已读':'●'} ${a.risk?'风险优先':a.grade} · ${direction(r)}</small><b>${esc(r.zh===r.title?r.zh:r.zh+" · "+r.title)}</b><small>${clockCN(r.time).slice(5)}</small></button>`
}
function macro(i) {
  const g = pulse.news[i],
    r = g[0]
  save('seen22',[...new Set([r.url+r.title,...(read('seen22')||[])])].slice(0,200));drawEvents()
  const bank = r.category === '金融风险',
    us = r.source === '美联储'
  const related = Object.keys(pack.quotes).filter(
    (t) =>
      !watch.hidden.includes(t) &&
      g.some(
        (x) =>
          x.title.toLowerCase().includes(pack.quotes[t].name.toLowerCase()) &&
          pack.quotes[t].name.length > 2,
      ),
  )
  pop(
    '全球财经 · ' + r.category,
    `<div class="reading"><h3>${esc(r.zh)}</h3>${explain22(g)}
 ${g.map((x) => `<p>${esc(x.title)}</p>${x.priorTitle?'<small>此前标题 · '+esc(x.priorTitle)+'</small>':''}<small>${esc(x.published)} · 北京 ${clockCN(x.time)}</small><p>${esc(x.summary || x.body || '仅依据标题初步判断，正文待核实')}</p>${sourceLink(x.url, x.source + ' 原文')}${x.body ? '<details><summary>原文节选</summary>' + esc(x.body) + '</details>' : ''}`).join('<hr>')}
 <p>${us ? '官方发布' : '媒体报道，待核实'} · ${new Set(g.map((x) => x.source)).size} 个来源 · 独立核实情况未知</p>
 <b>${us ? '美股' : '全球市场'} · ${direction(r)} · ${r.body ? '模型初判，短期关注利率重定价' : '强度待核实'}</b><p>${bank ? '若资本要求提高，银行可分配利润和信贷扩张空间可能收窄。跟踪最终生效日期与资本缓冲。' : r.category === '货币政策' ? '若利率路径高于预期，融资成本与估值折现率可能上升。关注两年期美债收益率和成长股估值。' : '关注后续官方数据、盈利修订和风险溢价变化。'}</p>
 <small>预期差、提前定价与持续期缺少证据。标题关联 · ${esc(related.join('、') || '—')}</small></div>`,
    'macro:' + i,
  )
}
async function marketPanel(force = false,silent=false) {
  const el = $('#pulse')
  if (!el) return
  const button=el.querySelector('.marketbox button')
  if(force&&!silent&&button)iconFeedback(button)
  const d = await snapshot('market', force)
  if(force&&!silent&&el.isConnected)UI.notice(d.offline?'连接异常 · 保留缓存':'已读取快照 · '+clockCN(d.newsAt),d.offline)
  if (!el.isConnected) return
  pulse = d
  const rows = d.vix || [],
    items = d.news || [],
    recent = items.filter((g) => Date.now() - g[0].time < 86400000).slice(0, 10)
  el.innerHTML = `<h2>${icon('gauge')}市场情绪</h2>${
    rows.length
      ? `<div class="pulsegrid">${dial(rows, false)}${dial(sentiment(rows), true)}</div>
 <details><summary>${d.vixFailed || d.offline ? '更新失败 · ' : ''}历史收盘 · 指标口径与来源</summary>
 <p>VIX 衡量标普 500 未来约 30 天预期波动，不表示跌幅。产品分界为 12、20、30、40。AV 情绪是近 252 个交易日 VIX 高于当日的占比 × 100，每 20 分一档，与 VIX 同源，非 CNN 指数。曲线为最近 30 个交易日。</p>${sourceLink(d.vixSource, 'Cboe 数据镜像')} · 北京 ${clockCN(d.vixAt)}</details>`
      : UI.status('暂无波动率快照',true,'marketPanel(true)')
  }
 <section class="marketbox"><div class="line"><h2>${icon('newspaper')}全球财经</h2><button title="重新读取已发布快照" aria-label="刷新市场快照" onclick="marketPanel(true)">${icon('refresh-cw')}</button></div>
 <small>北京 ${clockCN(d.newsAt)} · ${d.offline || !d.sources ? '更新失败' : d.sources + ' / '+(d.feedCount||2)+' 来源可用'}</small>
 ${filters22()}</section>`
}
function diagnostics() {
  const s = pulse.stats || {}
  return `<details><summary>${icon('database')} 新模块流量 · ${pulse.day || '—'}</summary><p>本机命中 ${counts.hits} / ${counts.network + counts.hits} · AI 调用 0</p>${Object.entries(
    s,
  )
    .map(
      ([k, v]) =>
        `<p>${esc(k)}<br>请求 ${v.requests} · ${v.bytes} B · 命中 ${v.hits} · 错误 ${v.errors} · 成功率 ${v.requests ? fmt(100 * (1 - v.errors / v.requests)) + '%' : '—'}</p>`,
    )
    .join('')}</details>`
}
function monthlyView(el, months, t) {
  const data = AVMath.indicators(
    months.map((close, i) => ({
      close,
      time: new Date(Date.UTC(2026, 11 - months.length + i, 1)).toISOString().slice(0, 7),
    })),
    true,
  )
  const last = data.at(-1)
  let range = months.length
  const keys = ['MA5', 'MA10', 'MA20', 'MA60', 'upper', 'lower'].filter((k) => finite(last[k]))
  const active = new Set(['MA20'])
  const colors = ['#e6a431', '#7c7ae0', '#ce8031', '#10a387', '#a26fc5', '#a26fc5']
  const name = (k) => ({ upper: '布林上轨', lower: '布林下轨' })[k] || k
  function draw() {
    const subset = data.slice(-range)
    const lines = ['close', ...keys.filter((k) => active.has(k))]
    const values = subset.flatMap((b) => lines.map((k) => b[k])).filter(finite)
    const lo = Math.min(...values),
      hi = Math.max(...values)
    const x = (i) => 5 + (i * 490) / (subset.length - 1 || 1),
      y = (v) => 125 - (114 * (v - lo)) / (hi - lo || 1)
    const line = (k, c) =>
      '<polyline pathLength="1" fill="none" stroke="' +
      c +
      '" stroke-width="' +
      (k === 'close' ? 2.8 : 1.8) +
      '" points="' +
      subset.map((b, i) => (finite(b[k]) ? [x(i), y(b[k])].join(',') : '')).join(' ') +
      '"/>'
    el.innerHTML = `<div class="tools">${[
      [6, '6M'],
      [12, '1Y'],
      [36, '3Y'],
      [months.length, 'MAX'],
    ]
      .filter(([n]) => n <= months.length)
      .map(([n, k]) => `<button data-n="${n}" class="${range === n ? 'active' : ''}">${k}</button>`)
      .join('')}<small>月收盘变化 ${pct2(last.close / subset[0].close - 1)}</small></div>
 <div class="readout" role="status"></div><svg class="plot" viewBox="0 0 500 140" aria-label="月末收盘与均线">
 ${[0, 0.5, 1].map((n) => `<path stroke="var(--edge)" d="M0 ${y(lo + n * (hi - lo))}h500"/>`).join('')}
 ${line('close', 'var(--brand)')}${keys.map((k, i) => (active.has(k) ? line(k, colors[i]) : '')).join('')}<circle r="4" fill="var(--brand)"/></svg>
 <div class="line"><small>${subset[0].time}</small><small>${last.time}</small></div>
 <div class="tools">${keys.map((k, i) => `<button data-key="${k}" style="border-bottom:2px solid ${colors[i]}" aria-pressed="${active.has(k)}" class="${active.has(k) ? 'active' : ''}">${name(k)}</button>`).join('')}</div>
 <details><summary>月线指标 · ${last.time}</summary><small>月收盘 ${money(t, last.close)} · MA20 ${fmt(last.MA20)} · DIF ${fmt(last.dif)} / DEA ${fmt(last.dea)} · MACD 柱 ${fmt(last.hist)}<br>布林带 ${fmt(last.lower)}–${fmt(last.upper)} · %B ${fmt(last.pb)}<br>研究快照 · ${months.length} 个月。均线为月数，MACD 柱为 2 × (DIF − DEA)，布林带为 20 月均值 ± 2 倍总体标准差。历史复权方式待核实，未拼接现价。</small></details>`
    const svg = el.querySelector('svg'),
      point = svg.querySelector('circle')
    function select(i) {
      const b = subset[i]
      point.setAttribute('cx', x(i))
      point.setAttribute('cy', y(b.close))
      el.querySelector('.readout').textContent =
        b.time +
        ' · ' +
        money(t, b.close) +
        '　' +
        keys
          .filter((k) => active.has(k))
          .map((k) => name(k) + ' ' + fmt(b[k]))
          .join('　')
    }
    select(subset.length - 1)
    svg.onpointermove = svg.onpointerdown = (e) => {
      const rect = svg.getBoundingClientRect()
      select(
        Math.max(
          0,
          Math.min(
            subset.length - 1,
            Math.round(((e.clientX - rect.left) / rect.width) * (subset.length - 1)),
          ),
        ),
      )
    }
    el.querySelectorAll('button').forEach(
      (b) =>
        (b.onclick = () => {
          const k = b.dataset.key
          if (k) active.has(k) ? active.delete(k) : active.add(k)
          else range = +b.dataset.n
          draw()
        }),
    )
  }
  draw()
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
function technicalText(rows, zones) {
  const a = rows.at(-1),
    p = rows.at(-2)
  if (!a?.MA20) return '<small>少于 20 根，趋势与支撑压力暂不判断。</small>'
  const range = (z) => (z ? fmt(z.lo) + '–' + fmt(z.hi) : '—')
  const z = (k) => zones.find((x) => x.id === k)
  const structure = !a.MA60
    ? '样本不足'
    : a.MA5 > a.MA20 && a.MA20 > a.MA60
      ? '多头排列'
      : a.MA5 < a.MA20 && a.MA20 < a.MA60
        ? '空头排列'
        : '交错'
  return `<p>短 / 中 / 长　${[20, 60, 250].map((n) => trend(a, n)).join(' / ')} · ${structure} · 量比 ${fmt(a.vol)}×</p>
 <small>MA20 分界 ${fmt(a.MA20)} · ${a.cross ? '收盘' + (a.cross > 0 ? '上穿' : '下穿') + '中轨' : p.MA20 ? '中轨斜率 ' + fmt(a.MA20 - p.MA20) : ''} ${a.low > p.high ? '向上跳空' : a.high < p.low ? '向下跳空' : ''}<br>
 MACD　DIF ${fmt(a.dif)} / DEA ${fmt(a.dea)} / 柱 ${fmt(a.hist)} ${finite(p.hist) ? (a.hist * p.hist < 0 ? (a.hist > 0 ? '金叉' : '死叉') : Math.abs(a.hist) > Math.abs(p.hist) ? '动能增强' : '动能收缩') : ''}<br>
 ${AVMath.divergence(rows)}<br> BOLL　${[a.lower, a.MA20, a.upper].map(fmt).join(' / ')} · 带宽 ${fmt(100 * a.width)}% ${finite(p.width) ? (a.width > p.width ? '扩张' : '收窄') : ''} · %B ${fmt(a.pb)}</small>
 <details open><summary>关键区域 · ATR14 ${fmt(a.atr)}</summary>${zones.map((x) => `<div class="line smallrow"><b>${x.id}　${range(x)}</b><span>${pct2(x.diff)}</span></div><small>${x.labels.join('、')} · 触及 ${x.hits} 次 · ${x.strong ? '多重验证' : '参考'} · 距离 ${fmt(x.v - a.close)}</small>`).join('') || '有效区域不足'}</details>
 <p>条件推演 · ${z('R1') ? '收盘突破 ' + fmt(z('R1').hi) + '，关注 ' + range(z('R2')) : '上方样本不足'}。${z('S1') ? '跌破 ' + fmt(z('S1').lo) + '，关注 ' + range(z('S2')) : '下方样本不足'}。${z('R1') && z('S1') ? '其间按区间震荡观察。' : ''}</p>
 <details><summary>算法与失效条件</summary><small>短中长按收盘与 MA20 / 60 / 250 比较。量比相对前 20 根。背离要求收盘与 DIF 同时形成严格五根局部极值，相邻拐点至少相距五根，最近拐点在末八根内，价格创新极值而 DIF 反向。MACD 12/26/9，柱为 2 × (DIF − DEA)。布林带取 20 期均值 ± 2 倍总体标准差。近 250 根左右各两根确认极值，合并均线、轨道、放量新高低，区域半宽 0.45 ATR。高低触及至少间隔三根；三次且有两类依据为多重验证。收盘穿越外沿，原支撑或压力失效。箭头标记突破前 20 根极值。未复权，除权附近信号需复核。</small></details>`
}
async function minutes(button, el, t, date) {
  button.disabled = true
  let box = el.querySelector('.minutes')
  if (box) {
    box.hidden = !box.hidden
    button.disabled = false
    return
  }
  try {
    const r = await fetch('./data/' + encodeURIComponent(t) + '-minutes.json', {
      signal: AbortSignal.timeout(8000),
    })
    const src = await r.json()
    if (src.symbol !== t || src.date !== date || !src.data.length) throw Error()
    const L = await loadCharts()
    if (!el.isConnected) return
    box = document.createElement('div')
    box.className = 'minutes'
    box.innerHTML =
      '<small>' +
      esc(date) +
      ' · 正常交易时段 · ' +
      sourceLink(src.source, '分时来源') +
      '</small><div class="minuteChart" style="height:210px"></div>'
    button.after(box)
    const time = (v) =>
      new Date(v * 1000).toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: marketOf(t) === 1 ? 'America/New_York' : 'Asia/Shanghai',
      })
    const graph = L.createChart(box.querySelector('.minuteChart'), {
      autoSize: true,
      localization: { timeFormatter: time },
      timeScale: { timeVisible: true, tickMarkFormatter: time },
    })
    graph.addLineSeries().setData(src.data)
    graph.timeScale().fitContent()
    el.closest('dialog').addEventListener('close', () => graph.remove(), { once: true })
  } catch {
    button.textContent = '分时加载失败，重试'
  } finally {
    button.disabled = false
  }
}
async function technical(el, d, t) {
  const bars = d.bars?.length ? d.bars : d.daily || [],
    source = d.bars?.length ? d.source : d.dailySource
  const months = pack.research?.[t]?.months || []
  const fallback = months.length
    ? `<details open><summary>月末收盘 · 截至 2026-11</summary>${spark(months)}<small>${months.length} 个月 · 研究快照，非日 K</small></details>`
    : ''
  el.innerHTML = `<div class="line"><h2>${icon('chart-candlestick')}技术分析</h2>${bars.length ? '<button aria-label="切换全屏" title="切换全屏" class="full">' + icon('maximize') + '</button>' : ''}</div><small>${d.offline || d.failed ? '历史源异常 · ' : ''}${bars.length ? sourceLink(source, d.sourceName || (d.bars?.length ? '东方财富' : '腾讯逐日快照')) + ' · 未复权 · ' + d.currency + ' · ' + '<span style="white-space:nowrap">' + bars.at(-1).time + '</span>' + ' · ' + bars.length + ' 日' : '暂无日线'}</small>`
  if (d.minutes) {
    const b = document.createElement('button')
    b.className = 'guide'
    b.textContent = '1D 分时 · ' + d.minutes
    b.onclick = () => minutes(b, el, t, d.minutes)
    el.append(b)
  }
  if (bars.length < 2) {
    el.querySelector('.full')?.remove()
    el.insertAdjacentHTML(
      'beforeend',
      '<p role="status">日线不足' +
        (months.length ? ' · 仅展示月收盘' : '') +
        '</p><div class="monthly"></div>',
    )
    if (months.length) monthlyView(el.querySelector('.monthly'), months, t)
    return
  }
  if(bars.length < 20 && months.length){el.insertAdjacentHTML("beforeend",'<p>日线不足 20 根 · 补充历史月末价</p><div class="monthly"></div>');monthlyView(el.querySelector(".monthly"),months,t)}
  let L
  try {
    L = await loadCharts()
  } catch {
    el.innerHTML += fallback + '图表库加载失败'
    return
  }
  if (!el.isConnected) return
  const ranges = ['5D', '1M', '3M', '6M', '1Y', '3Y', '5Y', 'MAX']
  let period = '日',
    range = '6M',
    graph,
    rows,
    custom
  const enabled = new Set(['MA5', 'MA20', 'MA60', 'MACD', '成交量', '关键区'])
  const tools = (options, attr) => options.map((k) => `<button data-${attr}="${k}">${k}</button>`).join('')
  el.insertAdjacentHTML(
    'beforeend',
    `<div class="tools">${tools(['日', '周', '月'], 'period')}${tools(ranges, 'range')}</div>
 <details><summary>指标与自定义日期</summary><div class="tools">${tools([...AVMath.ma.map((n) => 'MA' + n), 'MACD', 'BOLL', '成交量', '关键区'], 'ind')}<input type="date" aria-label="起始日期"><input type="date" aria-label="结束日期"><button class="apply">应用</button></div></details>
 <div class="readout" role="status"></div><div class="chart"></div><small class="change"></small><div class="signals"></div><small>TradingView Lightweight Charts™ © 2025 ${sourceLink('https://www.tradingview.com/', 'TradingView, Inc.')}</small>`,
  )
  const box = el.querySelector('.chart'),
    info = el.querySelector('.readout')
  const color = (k) =>
    getComputedStyle(root)
      .getPropertyValue('--' + k)
      .trim()
  const up = color('rise'),
    down = color('fall')
  function mark() {
    el.querySelectorAll('.tools button').forEach((b) => {
      const active = b.dataset.period === period || b.dataset.range === range || enabled.has(b.dataset.ind)
      b.classList.toggle('active', active)
      b.setAttribute('aria-pressed', active)
    })
  }
  function zoom() {
    mark()
    const end = rows.at(-1).time
    const from = new Date(end)
    if (range !== 'MAX')
      from.setUTCMonth(
        from.getUTCMonth() - ({ '1M': 1, '3M': 3, '6M': 6, '1Y': 12, '3Y': 36, '5Y': 60 }[range] || 0),
      )
    const left =
      custom?.[0] ||
      (range === 'MAX'
        ? rows[0].time
        : range === '5D'
          ? bars.at(-5)?.time || bars[0].time
          : from.toISOString().slice(0, 10))
    const right = custom?.[1] || end
    const selected = rows.filter((x) => x.time >= left && x.time <= right)
    const msg = el.querySelector('.change')
    if (!selected.length) {
      msg.textContent = '所选日期无数据，保留原视图'
      return
    }
    graph
      .timeScale()
      .setVisibleLogicalRange({
        from: rows.indexOf(selected[0]) - 0.5,
        to: rows.indexOf(selected.at(-1)) + 1,
      })
    msg.textContent =
      selected[0].time +
      ' 至 ' +
      selected.at(-1).time +
      ' · 收盘变化 ' +
      pct2(selected.at(-1).close / selected[0].close - 1)
  }
  function drawChart(keep=false) {
    const current=keep?graph?.timeScale().getVisibleLogicalRange():null
    graph?.remove()
    rows = AVMath.indicators(AVMath.aggregate(bars, period))
    const zones = AVMath.levels(rows)
    if (!enabled.has('成交量') && !enabled.has('MACD')) box.style.height = '310px'
    else box.style.height = ''
    graph = L.createChart(box, {
      autoSize: true,
      layout: { background: { color: color('panel') }, textColor: color('muted') },
      grid: { vertLines: { visible: false }, horzLines: { color: color('edge') } },
      timeScale: { minBarSpacing: 0.1 },
      rightPriceScale: {
        scaleMargins: {
          top: 0.08,
          bottom: enabled.has('MACD') ? 0.39 : enabled.has('成交量') ? 0.24 : 0.06,
        },
      },
    })
    const candles = graph.addCandlestickSeries({
      upColor: up,
      downColor: down,
      wickUpColor: up,
      wickDownColor: down,
      borderVisible: false,
    })
    candles.setData(rows)
    if (rows.length >= 20 && enabled.has('关键区')) {
      const win = rows.slice(-20),
        mean = win.reduce((s, b) => s + b.close, 0) / 20
      const slope = win.reduce((s, b, i) => s + (b.close - mean) * (i - 9.5), 0) / 665
      const trendLine = graph.addLineSeries({
        color: color('muted'),
        lineStyle: 2,
        lineWidth: 2,
        lastValueVisible: false,
        priceLineVisible: false,
        crosshairMarkerVisible: false,
      })
      trendLine.setData([0, 19].map((i) => ({ time: win[i].time, value: mean + slope * (i - 9.5) })))
    }
    candles.setMarkers(
      rows
        .filter((r) => r.breakout)
        .map((r) => ({
          time: r.time,
          position: r.breakout > 0 ? 'belowBar' : 'aboveBar',
          color: r.breakout > 0 ? up : down,
          shape: r.breakout > 0 ? 'arrowUp' : 'arrowDown',
          size: 0.55,
        })).concat(fillMarkers(t,bars,rows,el)).sort((a,b)=>a.time.localeCompare(b.time)),
    )
    function lineSeries(key, c, scale = 'right') {
      const line = graph.addLineSeries({
        color: c,
        priceScaleId: scale,
        lineWidth: 1,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
      })
      line.setData(rows.filter((b) => finite(b[key])).map((b) => ({ time: b.time, value: b[key] })))
    }
    AVMath.ma.forEach((n, i) => {
      if (enabled.has('MA' + n))
        lineSeries(
          'MA' + n,
          ['#cf8620', '#4889ff', '#8873df', '#069b92', '#da6393', '#35a155', '#bf783a', '#628ac1'][i],
        )
    })
    if (enabled.has('BOLL')) for (const k of ['upper', 'lower', 'MA20']) lineSeries(k, '#3598b9')
    for (const [name, key, top, bottom] of [
      ['MACD', 'hist', 0.84, 0.01],
      ['成交量', 'volume', enabled.has('MACD') ? 0.64 : 0.8, enabled.has('MACD') ? 0.18 : 0.01],
    ]) {
      if (!enabled.has(name)) continue
      const series = graph.addHistogramSeries({
        priceScaleId: key,
        priceLineVisible: false,
        lastValueVisible: false,
      })
      series.setData(
        rows
          .filter((b) => finite(b[key]))
          .map((b) => ({
            time: b.time,
            value: b[key],
            color: ((key === 'hist' ? b.hist : b.close - b.open) >= 0 ? up : down) + '99',
          })),
      )
      graph.priceScale(key).applyOptions({ scaleMargins: { top, bottom } })
      if (key === 'hist') {
        lineSeries('dif', '#c28d23', key)
        lineSeries('dea', '#4e91eb', key)
      }
    }
    if (enabled.has('关键区'))
      for (const z of zones) {
        const c = z.diff > 0 ? '#dd941c' : '#368ae4'
        const band = graph.addBaselineSeries({
          baseValue: { type: 'price', price: z.lo },
          topFillColor1: c + '21',
          topFillColor2: c + '21',
          topLineColor: c + '66',
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
        })
        band.setData(rows.slice(-35).map((b) => ({ time: b.time, value: z.hi })))
        candles.createPriceLine({
          price: z.v,
          title: z.id + ' ' + pct2(z.diff),
          color: c,
          lineStyle: 2,
          lineWidth: 1,
        })
        for (const v of [z.lo, z.hi])
          candles.createPriceLine({
            price: v,
            color: c + '66',
            axisLabelVisible: false,
            lineWidth: 1,
            lineStyle: 1,
          })
      }
    function show(b) {
      info.textContent =
        b.time +
        '　开 ' +
        fmt(b.open) +
        ' 高 ' +
        fmt(b.high) +
        ' 低 ' +
        fmt(b.low) +
        ' 收 ' +
        fmt(b.close) +
        '　量 ' +
        b.volume.toLocaleString() +
        ' ' +
        (d.bars?.length ? '源单位' : '股')
    }
    show(rows.at(-1))
    graph.subscribeCrosshairMove((e) => show(rows.find((x) => x.time === e.time) || rows.at(-1)))
    el.querySelector('.signals').innerHTML = technicalText(rows, zones)
    zoom()
    if(current)graph.timeScale().setVisibleLogicalRange(current)
  }
  box.ondblclick = () => {
    range = '6M'
    custom = null
    zoom()
  }
  el.onclick = (e) => {
    const b = e.target.closest('button')
    if (!b) return
    if (b.classList.contains('full')) {
      if (document.fullscreenElement) document.exitFullscreen()
      else el.requestFullscreen?.().catch(() => (info.textContent = '设备不支持全屏'))
      return
    }
    const k = b.dataset.ind
    if (k) {
      if (enabled.has(k)) enabled.delete(k)
      else enabled.add(k)
      drawChart(true)
    }
    if (b.dataset.period) {
      period = b.dataset.period
      drawChart()
    }
    if (b.dataset.range) {
      range = b.dataset.range
      custom = null
      zoom()
    }
    if (b.classList.contains('apply')) {
      custom = [...el.querySelectorAll('input')].map((x) => x.value)
      range = '自定义'
      zoom()
    }
  }
  drawChart()
  el.closest('dialog')?.addEventListener('close', () => graph.remove(), { once: true })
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
    const lo = Math.min(min, q.p),
      hi = Math.max(max, q.p)
    const pos = (v) => (100 * (v - lo)) / (hi - lo || 1)
    const count = (n) => samples.filter((r) => r.category === n).length
    const trend = (n) => {
      const items = samples.filter(
        (r) => Date.parse(today()) - Date.parse(r.date) <= n * 86400000 && r.previous > 0,
      )
      return items.length
        ? n +
            ' 日 ↑' +
            items.filter((r) => r.target > r.previous).length +
            ' ↓' +
            items.filter((r) => r.target < r.previous).length
        : n + ' 日 —'
    }
    el.innerHTML = `<h2>${icon('landmark')}机构评级与目标价</h2>${d.ratingAt ? '<small>采集 ' + clockCN(d.ratingAt) + '</small>' : ''}
 <div class="line"><small>现价 · ${q.date}</small><b>${cash(q.p)}</b></div>
 <div class="line"><small>AlphaValue 基准</small><b>${m ? cash(m.v) : '—'}</b></div>
 ${clean.length ? `<div class="tools">${[90, 180, 365].map((v) => `<button data-days="${v}" class="${v === days ? 'active' : ''}">${v} 天</button>`).join('')}</div>` : ''}
 ${
   samples.length
     ? `<p>公开样本自汇总 · ${samples.length} 家 ${samples.length < 3 ? ' · 样本不足' : ''}</p>
 <div class="avscale" style="background:linear-gradient(to right,var(--edge) ${pos(min)}%,var(--brand) ${pos(min)}% ${pos(max)}%,var(--edge) ${pos(max)}%)"><i title="现价" style="left:${pos(q.p)}%"></i></div>
 <small>目标区间 ${cash(min)} – ${cash(max)} · 圆点为现价</small>
 <p>均值 ${cash(mean)}（${pct2(mean / q.p - 1)}） · 中位 ${cash(median)}</p>
 <small>买入 ${count('买入')} · 持有 ${count('持有')} · 卖出 ${count('卖出')} · ${trend(30)} / ${trend(90)}</small>`
     : UI.status('暂无同期同币种目标价')
 }
 ${clean
   .map(
     (
       r,
     ) => `<details><summary>${esc(r.firm)} · ${cash(r.target)} · ${pct2(r.target / q.p - 1)} ${samples.includes(r) ? '' : '历史'} </summary>
 <p>${r.date} · ${esc(r.analyst || '—')} · ${esc(r.rating || '—')} · ${esc(r.action || '—')} · ${esc(r.horizon || '期限未披露')}</p>
 <p>前值 ${r.previous > 0 ? cash(r.previous) + ' · ' + pct2(r.target / r.previous - 1) : '—'}　${esc(r.note)} ${sourceLink(r.url, '研报来源')}</p></details>`,
   )
   .join('')}`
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
  return `<section><b>${name} · ${fmt(v)}</b><br><small>${date} · ${unit} · 同比 ${growth}</small>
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
      rows = AVMath.periods(data, kind).slice(-n)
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
              return mini(name, points, u)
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
 <small>${(sec ? d.secFailed : d.finFailed) || d.offline ? '历史源异常 · ' : ''}${charts ? sourceLink(sec ? d.secSource : d.finSource, sec ? 'SEC · US GAAP' : '东方财富') + ' · ' + kind + ' · ' + rows.length + ' 期 · ' + clockCN(sec ? d.secAt : d.finChecked) : '缺少可比报表，不填补缺期'}</small>
 ${compound}<div class="fin">${charts}</div>
 ${kind === 'FY' && g?.margin && g?.dil ? `<p>已核验年度快照 · ${g.checked} · ${sourceLink(g.financial, '财务表')}</p><div class="fin">${mini('营业利润率', g.margin.slice(-n), '%')}${mini('净稀释', g.dil.slice(-n), '%')}</div>` : ''}
 <details><summary>报告日期及口径说明</summary>${rows.map((x) => '<small>' + esc(x.start) + ' – ' + esc(x.end) + ' · 披露 ' + esc(x.filed || '—') + '</small><br>').join('')}<p>自由现金流为经营现金流减购建固定资产支出，流动比率为流动资产除以流动负债。FY 为完整财年，Q 仅取独立季度，TTM 为四个连续单季之和。归母净利率为归母净利润除以营业收入。会计准则以原报表为准。净稀释为正表示股数增加。</p></details>`
    el.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => render(+b.dataset.tab)))
  }
  render(1)
}
function opening(t) {
  const q = pack.quotes[t],
    m = pack.models[t],
    a = evaluate(pack, t)
  return `<div class="overview" data-live="${t}"><div><span class="pricehero">${UI.change('hero'+t,q.p,money(t,q.p))}</span> ${move(q.change)}<small>${esc(q.updated || q.date)} · ${esc(q.source||"行情快照")}${!navigator.onLine?" · 离线":!q.stamp||Date.now()-q.stamp>1200000?" · 历史快照":""}</small></div>
 ${t === 'IBIT' ? '<b>ETF · 净值跟踪</b>' : `<div><small>${m?.scenario ? '情景基准' : '自主估值'}</small><b>${m ? money(t, m.v) : '—'}</b></div><div class="scorelabel">${UI.ring(a.score)}<small>${a.label}</small></div>`}</div>
 <div data-block="brief" role="status"></div>
 <div data-lab></div>
 <div class="jump">${Object.entries({
   price: t === 'IBIT' ? '行情' : '估值',
   tech: '技术',
   ...(t === 'IBIT' ? {} : { rating: '机构', fin: '财报' }),
   stories: '资讯',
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
    const rows = AVMath.indicators(d.bars?.length ? d.bars : d.daily || []),
      last = rows.at(-1),
      zones = AVMath.levels(rows)
    const q = pack.quotes[t],
      a = evaluate(pack, t),
      v = pulse.vix?.at(-1)
    const inst = AVMath.ratings(d.ratings || [], t, ['CNY', 'USD', 'HKD'][marketOf(t)], today(), 180)
    const conflict =
      finite(a.margin) && last?.MA20 && last.time === q.date && a.margin * (last.close - last.MA20) < 0
    brief.innerHTML=reviewBrief(t,a,inst,last,zones,v,conflict)
    showLab(panel,t,d)
    performancePanel(t,d,panel)
    if(d.offline)brief.insertAdjacentHTML('beforeend',UI.status('研究数据未更新 · 保留可用快照',true,'retryDetail(this,"'+t+'")'))
    if(force&&!silent&&d.offline&&take('tech').querySelector('h2'))return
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
    technical(take('tech'), d, t).catch(() => fallback('tech'))
  })
}
