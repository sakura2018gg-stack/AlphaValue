const Trades = (() => {
  const header = 'account,market,symbol,time,side,quantity,price,currency,fee,id,position'
  const zones = { US: 'America/New_York', HK: 'Asia/Hong_Kong', CN: 'Asia/Shanghai' }
  function parse(text) {
    const lines = text
      .replace(/^\uFEFF/, '')
      .trimEnd()
      .split(/\r?\n/)
    if (lines.shift() !== header || !lines.length) throw Error('第 1 行需使用模板，并提供成交行')
    return lines.map((line, i) => {
      const fields = line.split(',').map((x) => x.trim())
      const [account, market, symbol, time, side, quantity, price, currency, fee, id, position] = fields
      const fail = (msg) => {
        throw Error('第 ' + (i + 2) + ' 行 · ' + msg)
      }
      if (
        fields.length !== 11 ||
        !account ||
        !['长期', '机动'].includes(position) ||
        !['B', 'S'].includes(side)
      )
        fail('字段、方向或仓位')
      if (!/^[A-Z]{1,6}$/.test(symbol) && !/^\d{5,6}$/.test(symbol)) fail('证券代码')
      const region = /^[A-Z]/.test(symbol) ? 'US' : symbol.length === 5 ? 'HK' : 'CN'
      if (market !== region || currency !== { US: 'USD', HK: 'HKD', CN: 'CNY' }[market]) fail('市场或币种')
      if (
        ![quantity, price, fee].every((v) => /^\d{1,12}(\.\d{1,8})?$/.test(v)) ||
        +quantity <= 0 ||
        +price <= 0
      )
        fail('数量、价格或费用')
      const date = time.slice(0, 10)
      if (
        !/^\d{4}-\d\d-\d\d(T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d{1,3})?)?(Z|[+-]\d\d:\d\d))?$/.test(time) ||
        !Number.isFinite(Date.parse(time)) ||
        new Date(date).toISOString().slice(0, 10) !== date
      )
        fail('日期或时区')
      const zone = zones[market],
        day =
          time === date ? date : new Intl.DateTimeFormat('sv-SE', { timeZone: zone }).format(new Date(time))
      return {
        account,
        market,
        symbol,
        time,
        zone,
        day,
        precision:
          time === date ? '日' : time.includes('.') ? '毫秒' : time.slice(16, 17) === ':' ? '秒' : '分钟',
        side,
        quantity,
        price,
        currency,
        fee,
        id,
        position,
      }
    })
  }
  function preview(db, text) {
    const parsed = parse(text),
      rows = [],
      totals = {},
      seen = new Map(),
      possible = new Set()
    const signature = ({ id, ...row }) => JSON.stringify(row)
    const key = (r) => JSON.stringify([r.account, r.id])
    function track(r) {
      if (r.id) seen.set(key(r), signature(r))
      possible.add(signature(r))
    }
    db.flatMap((b) => b.rows).forEach(track)
    let suspect = 0
    if (!db.some((b) => b.file === text))
      for (const r of parsed) {
        if (r.id && seen.has(key(r))) {
          if (seen.get(key(r)) !== signature(r)) throw Error('同账户成交编号内容冲突')
          continue
        }
        if (!r.id && possible.has(signature(r))) suspect++
        track(r)
        rows.push(r)
        const k = JSON.stringify([r.account, r.market, r.symbol, r.position, r.currency])
        const x = (totals[k] ??= { qty: 0, fee: 0, cash: 0 })
        const amount = (r.side === 'B' ? 1 : -1) * Number(r.quantity)
        x.qty += amount
        x.fee += Number(r.fee)
        x.cash -= amount * Number(r.price) + Number(r.fee)
      }
    return { file: text, rows, suspect, totals }
  }
  return { header, parse, preview }
})()
if (typeof module !== 'undefined') module.exports = Trades
function tradePanel() {
 if(privacy){pop('本机成交记录','<section>隐私模式已隐藏成交明细。请先在持仓页显示明细。</section>','fills');return}
  const db = read('fills24') || []
  const uri = 'data:text/csv;charset=utf-8,' + encodeURIComponent(Trades.header + '\n')
  pop(
    '本机成交记录',
    `<section><a href="${uri}" download="AlphaValue.csv">下载 CSV 表头</a><p>账户别名 · US/HK/CN · 代码 · 交易所日期或带偏移的 ISO 时间 · B/S · 数量 · 价格 · 币种 · 费用 · 成交编号（可空） · 长期/机动</p><small>UTF-8，无引号及字段内逗号。仅核对导入净额，不改持仓。请使用脱敏文件。</small><input type="file" accept=".csv" id="csv24"><div id="preview24"></div></section><div id="batches24"></div>`,
    'fills',
  )
  const box = $('#preview24'),
    list = $('#batches24')
  function redraw() {
    list.innerHTML = db
      .map(
        (b) =>
          '<section>' +
          clockCN(b.at) +
          ' · ' +
          b.rows.length +
          ' 笔<button class="lite">撤销此批</button></section>',
      )
      .join('')
    list.querySelectorAll('button').forEach(
      (b, i) =>
        (b.onclick = () => {
          if (confirm('撤销这批本机记录？')) commit(db.filter((_, j) => j !== i))
        }),
    )
  }
  function commit(next) {
    try {
      if (JSON.stringify(read('fills24') || []) !== JSON.stringify(db)) throw Error('记录已变化，请重新打开')
      save('fills24', next)
      db.splice(0, db.length, ...next)
      redraw()
      box.textContent = '本机记录已更新，重新打开个股查看'
    } catch (e) {
      box.prepend(document.createTextNode('未保存 · ' + e.message))
    }
  }
  redraw()
  $('#csv24').onchange = async (e) => {
    box.textContent = ''
    try {
      const p = Trades.preview(db, await e.target.files[0].text())
      box.innerHTML =
        '<p>新增 ' +
        p.rows.length +
        ' 笔 · 无编号疑似重复 ' +
        p.suspect +
        ' 笔，请核对</p>' +
        Object.entries(p.totals)
          .map(
            ([k, v]) =>
              '<p>' +
              securityBadge(JSON.parse(k)[2]) + esc(JSON.parse(k).join(' · ')) +
              '<br>净数量 ' +
              v.qty.toFixed(8) +
              ' · 费用 ' +
              v.fee.toFixed(8) +
              ' · 净现金 ' +
              v.cash.toFixed(8) +
              '</p>',
          )
          .join('') +
        '<details><summary>逐笔核对</summary>' +
        p.rows.map((r) => '<p>' + securityBadge(r.symbol) + esc(Object.values(r).join(' ')) + '</p>').join('') +
        '</details>'
      if (p.rows.length) {
        const b = document.createElement('button')
        b.className = 'cta'
        b.textContent = '确认本机入库'
        b.onclick = () => commit([...db, { ...p, at: Date.now() }])
        box.append(b)
      }
    } catch (err) {
      box.textContent = err.message
    }
  }
}
function fillMarkers(t, bars, rows, el) {
 if(privacy){const old=el.querySelector('.fills24');if(old)old.remove();return []}
  const fills = (read('fills24') || []).flatMap((x) => x.rows).filter((r) => r.symbol === t)
  let panel = el.querySelector('.fills24')
  if (!panel) {
    panel = document.createElement('details')
    panel.className = 'fills24'
    el.append(panel)
  }
  panel.hidden = !fills.length
  const markers = []
  panel.innerHTML =
    '<summary>原始成交 · ' +
    fills.length +
    ' 笔</summary><small>未复权，按交易日定位。拆合股前后保留原始价格，仅展示买卖。</small>' +
    fills
      .map((r) => {
        const bar = bars.some((b) => b.time === r.day) && rows.find((b) => b.time >= r.day)
        if (bar)
          markers.push({
            time: bar.time,
            position: r.side === 'B' ? 'belowBar' : 'aboveBar',
            color: 'steelblue',
            shape: 'circle',
            text: r.side,
            size: 0.5,
          })
        return (
          '<p>' +
          esc(
            [
              r.day,
              r.account,
              r.position,
              r.side,
              r.quantity + ' × ' + r.price,
              r.currency,
              r.time,
              r.precision,
              bar ? '' : '缺对应日线',
            ].join(' · '),
          ) +
          '</p>'
        )
      })
      .join('')
  return markers
}
function performancePanel(t, d, panel) {
 if(privacy)return
  const fills = (read('fills24') || []).flatMap((x) => x.rows).filter((r) => r.symbol === t)
  const parent = panel.querySelector('.thesis')
  if (!parent || !fills.length || !d?.bars?.length || parent.querySelector('.afterFill')) return
  const market = fills[0].market
  const calendar = Object.fromEntries(
    tradeDays[{ US: 'XNYS', HK: 'XHKG', CN: 'XSHG' }[market]].map((n) => [
      new Date(n * 86400000).toISOString().slice(0, 10),
      1,
    ]),
  )
  const asof = new Intl.DateTimeFormat('sv-SE', { timeZone: fills[0].zone }).format(Date.now())
  const node = document.createElement('details')
  node.className = 'afterFill'
  node.innerHTML = '<summary>成交后标的表现</summary>'
  node.ontoggle = () => {
    if (!node.open || node.childElementCount > 1) return
    node.insertAdjacentHTML(
      'beforeend',
      '<small>成交价至到期收盘 · 未复权，拆合股可能失真 · 不含费用分红，不代表账户收益</small>' +
        fills
          .map(
            (r) =>
              '<p>' +
              esc([r.account, r.day, r.side === 'S' ? '卖出后' : '买入后'].join(' · ')) +
              '<br>' +
              Outcomes.afterFill(r, d.bars, calendar, asof)
                .map((a) => a.h + ' 日 ' + (Number.isFinite(a.gain) ? pct2(a.gain) : a.status))
                .join(' · ') +
              '</p>',
          )
          .join(''),
    )
  }
  parent.append(node)
}
