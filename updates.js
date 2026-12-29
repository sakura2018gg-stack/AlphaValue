const workerMode = location.origin === 'http://127.0.0.1:8832'
let workerState,
  workerVersion,
  checking = false,
  seenNews = '',
  lastAlert = ''
function patchLive(rows) {
  indices22()
  let changed = false
  for (const [t, r] of Object.entries(rows)) {
    const q = pack.quotes[t]
    if (
      !q ||
      q.date > r.date ||
      q.stamp > r.stamp ||
      (q.stamp === r.stamp && q.p === r.p && q.shares === r.shares) ||
      !Number.isFinite(r.p) ||
      r.p <= 0 ||
      !codeFor(t) ||
      localAV?.quotes[t]?.date >= r.date
    )
      continue
    const rule=read('thesis:'+t)?.at(-1)
    if(rule?.target){
      const key='trigger:'+t+':'+rule.version
      const result=Thesis.alertState(rule,r,Date.now(),read(key))
      if(result)try{save(key,result);if(result.fire)UI.notice(t+' 价格达到复核条件 '+r.p)}catch{UI.notice('提醒状态保存失败',true)}
    }
    const old = q.p
    Object.assign(q, r, { name: q.name })
    changed = true
    for (const node of document.querySelectorAll('.stock[data-t="' + t + '"]'))
      node.querySelector('.stockMain').innerHTML = (() => {
        const tmp = document.createElement('div')
        tmp.innerHTML = row(t)
        return tmp.querySelector('.stockMain').innerHTML
      })()
    for (const hero of document.querySelectorAll('dialog[open] [data-live="' + t + '"]')) {
      const panel = hero.closest('dialog'),
        scroll = panel.scrollTop,
        tmp = document.createElement('div')
      tmp.innerHTML = opening(t)
      hero.innerHTML = tmp.firstElementChild.innerHTML
      showLab(panel,t,panel.querySelector("[data-lab]")?.data)
      const section = panel.querySelector('.liveFacts')
      if (section) section.innerHTML = facts(t, q)
      const reset = panel.querySelector('.presets button')
      if (reset) reset.onclick = () => panel.setPrice(q.p)
      const input = panel.querySelector('#price')
      if (input && document.activeElement !== input && !input.dataset.edited && input.valueAsNumber === old)
        panel.setPrice(q.p)
      panel.scrollTop = scroll
    }
  }
  if (changed && j === 3 && !view.contains(document.activeElement)) {
    const opened = [...view.querySelectorAll('details')].map((x) => x.open),
      y = scrollY
    if ($('#wallet22')) $('#wallet22').innerHTML = holdings()
    view.querySelectorAll('details').forEach((x, i) => (x.open = !!opened[i]))
    scrollTo(0, y)
  }
}
async function pollWorker(cmd = 'sync', factor) {
  if (!workerMode || (cmd === 'sync' && (document.hidden || checking))) return
  checking = true
  try {
    const response = await fetch('/worker', {
      method: 'POST',
      headers: { 'X-AV': '22' },
      signal: AbortSignal.timeout(5000),
      body: JSON.stringify({
        cmd,
        factor,
        noticeAt: workerState?.noticeAt,
        historyAt: workerState?.historyAt,
        version: workerVersion,
        watch: watch.added,
        held: holdingCodes(),
        active: document.querySelector('dialog[open] [data-live]')?.dataset.live,
      }),
    })
    if (!response.ok) throw Error()
    const d = await response.json()
    if (d.notices) Object.assign((base.notices ??= {}), d.notices)
    if (d.history) Object.assign((base.history ??= {}), d.history)
    workerState = d
    indices22()
    if (d.quotes) {
      liveRows = d.quotes
      patchLive(liveRows)
      workerVersion = d.version
    }
    if (book && read('daily22')?.at(-1)?.day !== today()) {
      const records = read('daily22') || []
      records.push({
        day: today(),
        at: Date.now(),
        positions: book.positions,
        known: book.known,
        quotes: Object.fromEntries(holdingCodes().map((t) => [t, liveRows[t] || pack.quotes[t]])),
      })
      try {
        save('daily22', records.slice(-30))
      } catch {
        warnWorker('持仓快照空间不足')
      }
    }
    if (d.newsAt && seenNews !== d.newsAt) {
      seenNews = d.newsAt
      if ($('#pulse')) await marketPanel(true, true)
      else pulse = await snapshot('market', true)
    }
    const warning =
      d.error ||
      (d.stale.length && '行情超过20分钟或缺失 · ' + d.stale.length + ' 只') ||
      Object.values(d.jobs).find((a) => a.failures)?.error ||
      (d.markets.includes('日历到期') && '交易日历待更新') ||
      (d.latest && Date.now() - d.latest > 72 * 3600000 && '财经事件已超过三天未更新')
    if (warning && warning !== lastAlert) warnWorker(warning)
    if (!warning) lastAlert = ''
    if (cmd !== 'sync') UI.notice('后台已响应 · ' + (d.paused ? '已暂停' : '运行中'))
  } catch (e) {
    workerState = null
    if (lastAlert !== '本机后台未连接') warnWorker('本机后台未连接')
    console.warn(e)
  } finally {
    checking = false
    paintWorker()
  }
}
function warnWorker(msg) {
  lastAlert = msg
  UI.notice(msg, true)
  if (read('notify22') && window.Notification?.permission === 'granted')
    new Notification('AlphaValue', { body: msg })
}
async function notify22() {
  if (!window.Notification) return UI.notice('当前浏览器不支持通知', true)
  save('notify22', !read('notify22') && (await Notification.requestPermission()) === 'granted')
  paintWorker()
}
function paintWorker() {
  const el = $('#workerInfo'),
    d = workerState
  if (!el) return
  if (!workerMode || !d) {
    el.innerHTML = workerMode
      ? '等待本机服务响应 · 检查端口 8832'
      : '静态版 · 基础包每日 16:37，新闻每小时第 5 分钟计划更新。分钟行情和任务控制请启动本机服务。'
    return
  }
  const errors = Object.values({ ...d.jobs, ...d.sources }).reduce((a, v) => Math.max(a, v.failures || 0), 0)
  const important = (pulse.news || []).filter(
    (g) => dayCN22(g[0].time) === d.day && rankNews(g).score >= 75,
  ).length
  const expanded = el.querySelector('details')?.open
  el.innerHTML = `<div class="line"><b>${icon('database')} ${d.paused ? '已暂停' : d.activeJob || '运行中'}</b><small>北京 · ${clockCN(d.beat)}</small></div>
 ${d.activeJob ? '<progress aria-label="任务执行中"></progress>' : ''}
 <small>沪深日历至 ${esc(d.expiry || '—')} · 到期后暂停该市场</small>
 <p>沪深 / 香港 / 美国　${d.markets.join(' · ')}</p>
 <small>上次成功 ${clockCN(d.ok)}　下次新闻 ${d.paused ? '暂停' : clockCN(d.next)}</small>
 <h2>今日采集</h2>
 <div class="line">行情批次 ${d.count}　事件 ${d.news}　重要 ${important}</div>
 <p>请求 ${d.requests} 次 · ${fmt(d.bytes / 1024)} KB · AI 0 次</p>
 <small>缓存命中 ${d.hits} 次 · 本机快照命中率 ${counts.hits + counts.network ? Math.round((100 * counts.hits) / (counts.hits + counts.network)) + '%' : '—'} · 连续失败 ${errors} 次 · 异常行情 ${d.stale.length} 只</small>
 <p>${esc(d.error || lastAlert || '')}</p>
 <p>本地复盘 · ${d.review?esc(d.review.date)+' · 异常来源或任务 '+d.review.failed.length+' · 过期 '+d.review.stale.length+' · 同小时重复 '+d.review.repeat:'待执行'}<br>${d.review?.week?esc(d.review.week.sunday+' 周报 · '+d.review.week.decision):'周日 09:00 汇总'}</p>
 <h2>来源与任务</h2>
 ${Object.entries({ ...d.jobs, ...d.sources })
   .map(
     ([key, x]) =>
       `<div class="line"><span>${esc(key)}</span><small>${x.failures ? '异常 × ' + x.failures : x.errors ? '部分失败' : '正常'} · ${clockCN(x.at || x.ok).slice(5)}</small></div>`,
   )
   .join('')}
 <details><summary>最近任务日志</summary>${d.log.map(([n, m]) => '<p>' + clockCN(n) + ' ' + esc(m) + '</p>').join('')}</details>`
  if (expanded) el.querySelector('details').open = true
  const label = $('#notify22')
  if (label) label.textContent = read('notify22') ? '关闭浏览器通知' : '开启浏览器通知'
}
function center22() {
  pop(
    '数据更新管理',
    `<div class="settings"><section id="workerInfo"></section><section>${
      workerMode
        ? `<button onclick="pollWorker('now')">${icon('refresh-cw')}立即更新</button><button onclick="pollWorker('pause')">暂停任务</button><button onclick="pollWorker('resume')">恢复任务</button><button onclick="pollWorker('retry')">重试失败任务</button><button onclick="pollWorker('check')">检查本机连接</button><button id="notify22" onclick="notify22()">开启浏览器通知</button>
 <label>行情间隔 <select onchange="pollWorker('config',+this.value)">${[1, 2, 5].map((v) => '<option ' + (workerState?.factor === v ? 'selected' : '') + ' value="' + v + '">' + v + ' 倍</option>').join('')}</select></label>`
        : '<button onclick="syncAV(true)">检查云端数据包</button>'
    }</section></div>`,
    'updates',
  )
  paintWorker()
  pollWorker()
}
function startWorker() {
  if (!workerMode) {
    cloudDelta()
    setInterval(cloudDelta, 600000)
    window.addEventListener('focus', cloudDelta)
  }
  if (workerMode) {
    pollWorker()
    setInterval(pollWorker, 15000)
    window.addEventListener('focus', () => pollWorker())
    window.addEventListener('online', () => pollWorker())
  }
  setInterval(() => {
    if (!document.hidden && $('#pulse') && !workerMode) marketPanel(true, true)
  }, 3600000)
}
const dayCN22 = (n) => new Date(n + 28800000).toISOString().slice(0, 10)
async function cloudDelta() {
  if (workerMode || document.hidden || location.protocol !== 'https:') return
  try {
    const res = await fetch('./data/intraday.json', { cache: 'no-cache', signal: AbortSignal.timeout(9000) })
    if (res.ok) {
      const d = await res.json()
      if (d.version > 0) {
        liveRows = d.quotes
        patchLive(liveRows)
      }
    }
  } catch {
    console.warn('小时行情不可用，沿用上次数据')
  }
}
function indices22() {
  const el = $('#indices22')
  if (!el) return
  el.innerHTML = Object.entries(liveRows)
    .filter(([t]) => t.startsWith('@'))
    .map(
      ([t, q]) =>
        `<div class="line"><span>${esc(q.name)}<small>${clockCN(q.stamp)} 北京</small></span><b>${UI.change(t, q.p, fmt(q.p))}</b>${move(q.change)}</div>`,
    )
    .join('')
  for (const [k, a] of Object.entries(workerState?.spot || {}))
    for (const [key, value] of Object.entries(a.values))
      el.insertAdjacentHTML(
        'beforeend',
        '<div class="line">' +
          sourceLink(a.url, key) +
          '<small>' +
          clockCN(a.stamp).slice(0, k === 'BTC' ? 16 : 10) +
          '</small><b>' +
          fmt(value) +
          '</b></div>',
      )
  el.closest('details').hidden = !el.childElementCount
}
