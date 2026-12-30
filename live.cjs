const { promisify } = require('node:util'),
  run = promisify(require('node:child_process').execFile)
const { codeFor, parseQuotes } = require('./quotes.cjs'),
  dates = require('./sessions.json')
const indices = {
  '@SH': ['sh000001', '600036'],
  '@SZ': ['sz399001', '600036'],
  '@HK': ['hkHSI', '01810'],
  '@SP': ['us.INX', 'META'],
  '@NASDAQ': ['us.IXIC', 'META'],
  '@DJ': ['us.DJI', 'META'],
}
const fixed = [
  ...new Set([
    ...Object.keys(require('./pool.cjs').groups),
    '002281',
    '00700',
    'MRVL',
    'AAPL',
    'IBIT',
    '300124',
  ]),
]
const day = (n) => new Date(n + 28800000).toISOString().slice(0, 10)
const zone = { XNYS: 'America/New_York', XSHG: 'Asia/Shanghai', XHKG: 'Asia/Hong_Kong' }
const clocks = Object.fromEntries(
  Object.entries(zone).map(([k, timeZone]) => [
    k,
    new Intl.DateTimeFormat('sv-SE', { timeZone, dateStyle: 'short', timeStyle: 'medium' }),
  ]),
)
function session(t, n, over = {}) {
  t = indices[t]?.[1] || t
  const k = /^[A-Z]/.test(t) ? 'XNYS' : t.length === 5 ? 'XHKG' : 'XSHG',
    us = k === 'XNYS',
    hk = k === 'XHKG'
  const [date, time] = clocks[k].format(n).split(' '),
    m = +time.slice(0, 5).replace(':', '')
  const v = over[k]?.[date] ?? dates[k][date]
  if (!v) return { date, state: over[k]?.[date]===0 ? '休市' : date > Object.keys(dates[k]).at(-1) ? '日历到期' : '休市' }
  const close = v + (hk ? 10 : 0)
  const state =
    m >= close
      ? '收盘'
      : m < 930
        ? us && m >= 400
          ? '盘前'
          : '休市'
        : m >= v
          ? '竞价'
          : !us && m >= (hk ? 1200 : 1130) && m < 1300
            ? '午休'
            : '交易'
  return {
    date,
    state: us && state === '收盘' && m < 2000 ? '盘后' : state,
    stage: m >= close + 20 ? 2 : m >= close ? 1 : 0,
  }
}
function due(s, n) {
  const list = [...new Set([...fixed, ...s.watch, ...s.held, ...(s.activeUntil > n ? [s.active] : [])])]
  return list.filter((t) => {
    const { date, state, stage } = session(t, n, s.calendar),
      last = s.last[t] || 0
    if (stage) return s.closed[t] !== date + '-' + stage && n - last >= 60000
    if (!['交易', '竞价'].includes(state)) return false
    const sec = indices[t]
      ? t.includes('V')
        ? 900
        : 180
      : s.active === t && s.activeUntil > n
        ? 30
        : s.held.includes(t)
          ? 60
          : s.watch.includes(t)
            ? 180
            : 600
    return n - last >= sec * 1000 * s.factor
  })
}
async function batch(list, n, s) {
  const codes = list.map((t) => indices[t]?.[0] || codeFor(t)),
    url = 'https://qt.gtimg.cn/q=' + codes.join(',')
  s.requests++
  const { stdout } = await run(
    'curl',
    [
      '-sS',
      '--compressed',
      '--max-time',
      '12',
      '--max-filesize',
      '500000',
      '-w',
      '\n%{http_code} %{size_download}',
      url,
    ],
    { encoding: 'buffer', timeout: 15000 },
  )
  const lines = new TextDecoder('gb18030').decode(stdout).trim().split('\n')
  const [http, size] = lines.pop().split(' ')
  s.bytes += +size || 0
  if (http !== '200') throw Error('HTTP ' + http)
  const out = {}
  for (const line of lines) {
    const code = line.split('=')[0].slice(2),
      t = list[codes.indexOf(code)]
    if (!codes.includes(code)) continue
    try {
      const us = code.startsWith('us')
      let q
      if (indices[t]) {
        const fields = line.split('~')
        if (fields[2] !== code.slice(2)) continue
        fields[2] = fields[2].replace('.', '')
        const key = code.replace('.', '')
        q = parseQuotes(fields.join('~').replace('v_' + code + '=', 'v_' + key + '='), [key], day(n))[
          key.slice(2)
        ]
        q.url = url.split('=')[0] + '=' + code
      } else q = parseQuotes(line, [code], day(n))[t]
      const a = line.split('~')[30].replace(/\D/g, '')
      if (a.length !== 14) continue
      let stamp = Date.parse(
        q.date +
          'T' +
          a.slice(8, 10) +
          ':' +
          a.slice(10, 12) +
          ':' +
          a.slice(12) +
          (us ? '-05:00' : '+08:00'),
      )
      if (us && clocks.XNYS.format(stamp).slice(11, 13) !== a.slice(8, 10)) stamp -= 3600000
      if (indices[t] && n - stamp > 5 * 86400000) continue
      if (!Number.isFinite(stamp) || stamp > n + 60000 || Math.abs(q.change) > 80) continue
      const market = session(t, stamp, s.calendar)
      out[t] = {
        ...q,
        stamp,
        updated: new Date(stamp + 28800000).toISOString().slice(0, 19).replace('T', ' ') + ' 北京',
        source: '腾讯 · ' + (['收盘', '盘后'].includes(market.state) ? '收盘附近快照' : '可能延迟'),
      }
    } catch {}
  }
  if (!Object.keys(out).length) throw Error('无有效行情，检查币种、时间或字段')
  return out
}
module.exports = { fixed, day, session, due, batch }
// Pages has no private subscriptions. Publish a separate, public-only delta.
if (require.main === module) {
  const fs = require('node:fs'),
    file = 'data/intraday.json',
    n = Date.now()
  const state = fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file))
    : { watch: [], held: [], last: {}, closed: {}, quotes: {}, factor: 1 }
  const utc = new Date(n)
  if (utc.getUTCHours()>=17 && utc.getUTCDay()%6 && state.fxAttempt!==utc.toISOString().slice(0,10)) {
    state.fxAttempt=utc.toISOString().slice(0,10)
    const url="https://api.frankfurter.dev/v1/latest?base=USD&symbols=CNY,HKD"
    try {
      const row=JSON.parse(require("node:child_process").execFileSync("curl",["-fsS","--max-time","9","--max-filesize","65536",url]))
      const stamp=Date.parse(row.date),values={"USD / CNY":row.rates.CNY,"USD / HKD":row.rates.HKD}
      if(row.base==="USD" && stamp<=n && stamp>Math.max(n-604800000,state.spot?.FX?.stamp||0) && Object.values(values).every(x=>Number.isFinite(x)&&x>0)) (state.spot??={}).FX={stamp,values,url}
    }catch{console.warn("汇率不可用，保留原始日期和缓存")}
    fs.writeFileSync(file,JSON.stringify(state))
  }
  const list = due(state, n)
  if(session('600036',n).state==='日历到期') console.warn('沪深日历到期，暂停该市场增量行情')
  if (list.length && !state.denied) {
    state.requests = state.bytes = 0
    batch(list, n, state)
      .then((rows) => {
        for (const [t, q] of Object.entries(rows)) {
          const m = session(t, n)
          if (q.stamp < state.quotes[t]?.stamp) continue
          state.quotes[t] = q
          state.last[t] = n
          if (m.stage && m.date === q.date && ['收盘', '盘后'].includes(session(t, q.stamp).state))
            state.closed[t] = m.date + '-' + m.stage
        }
        state.version = n
        fs.writeFileSync(file, JSON.stringify(state))
      })
      .catch((e) => {
        console.warn(e.message)
        if (/403|401/.test(e.message)) {
          state.denied = true
          fs.writeFileSync(file, JSON.stringify(state))
        }
      })
  }
}
