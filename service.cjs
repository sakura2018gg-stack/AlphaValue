const fs = require('node:fs'),
  http = require('node:http'),
  { promisify } = require('node:util')
const run = promisify(require('node:child_process').execFile)
const { fixed, day, session, due, batch } = require('./live.cjs'),
  { codeFor } = require('./quotes.cjs')
process.chdir(__dirname)
const port = 8832,
  host = '127.0.0.1:' + port,
  path = 'private/worker.json',
  hour = 3600000
const load = (p, d) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p)) : d)
const save = (p, x) => {
  fs.writeFileSync(p + '.tmp', JSON.stringify(x), { mode: 0o600 })
  fs.renameSync(p + '.tmp', p)
}
const s = load(path, { watch: [], held: [], factor: 1, last: {}, closed: {}, quotes: {}, jobs: {}, log: [] })
let busy = false,
  error = '',
  manual = false,
  requested = false,
  activeJob = ''
function log(message) {
  s.log.unshift([Date.now(), message])
  s.log.length = Math.min(s.log.length, 100)
}
function persist() {
  try {
    save(path, s)
    error = ''
  } catch {
    error = '状态写入失败，请检查磁盘'
  }
}
function fail(job, e) {
  job.failures = (job.failures || 0) + 1
  job.error =
    e.code === 7
      ? '无法连接网络或代理'
      : e.code === 28
        ? '网络超时'
        : /403|401/.test(e.message)
          ? 'HTTP 403/401 访问受限'
          : e.message.slice(0, 90)
  job.retry = Date.now() + Math.min(hour, 15000 * 2 ** Math.min(8, job.failures - 1))
  if (/403|401/.test(job.error)) job.blocked = true
  log((activeJob || '行情') + ' · ' + job.error)
}
async function task(name, slot, fn, force = false) {
  const j = (s.jobs[name] ??= {})
  if (j.blocked || (!force && (j.slot === slot || j.retry > Date.now()))) return
  if (name !== '行情') activeJob = name
  try {
    await fn()
    Object.assign(j, { slot, ok: Date.now(), failures: 0, retry: 0, error: '' })
    s.ok = j.ok
    log(name + ' 完成')
  } catch (e) {
    fail(j, e)
  } finally {
    if (name !== '行情') activeJob = ''
    persist()
  }
}
async function collect(mode) {
  const { stdout } = await run(process.execPath, ['market.cjs', mode], {
    timeout: 480000,
    windowsHide: true,
    env: { ...process.env, AV_WORKER: '1' },
  })
  const stats = JSON.parse(stdout.trim().split('\n').at(-1))
  for (const [k, x] of Object.entries(stats)) {
    s.requests += x.requests
    s.bytes += x.bytes
    s.hits += x.hits
    s.sources[k] = {
      ...x,
      at: Date.now(),
      failures: x.errors && !x.success && !x.hits ? (s.sources[k]?.failures || 0) + 1 : 0,
    }
  }
  if (!Object.values(stats).some((x) => x.success || x.hits)) {
    const denied = load('.cache/status.json', {}).denied || {}
    if (Object.keys(stats).length && Object.keys(stats).every((k) => denied[k])) throw Error('403 来源已停用')
    throw Error('来源不可用，保留上次快照')
  }
}
async function spot(key, url) {
  s.requests++
  const { stdout } = await run(
    'curl',
    ['-sSf', '--compressed', '--max-filesize', '65536', '--max-time', '9', '-w', '\n%{size_download}', url],
    { timeout: 12000, encoding: 'utf8' },
  )
  const lines = stdout.trim().split('\n')
  s.bytes += Number(lines.pop()) || 0
  const row = JSON.parse(lines.join('\n'))
  let stamp, values
  if (key === 'BTC') {
    stamp = Date.parse(row.time)
    values = { 'BTC / USD': Number(row.price) }
  } else {
    if (row.base !== 'USD' || !/^\d{4}-\d\d-\d\d$/.test(row.date)) throw Error('汇率字段异常')
    stamp = Date.parse(row.date)
    values = { 'USD / CNY': row.rates.CNY, 'USD / HKD': row.rates.HKD }
  }
  if (
    !stamp ||
    stamp > Date.now() + 60000 ||
    Date.now() - stamp > (key === 'BTC' ? 1800000 : 7 * 86400000) ||
    Object.values(values).some((v) => !(Number.isFinite(v) && v > 0))
  )
    throw Error('数值或行情时间异常')
  ;(s.spot ??= {})[key] = { stamp, values, url }
}
function slot(n, period = hour, offset = 300000) {
  return Math.floor((n - offset) / period)
}
let quoteBusy = false
async function quotesTick(force = false) {
  if (quoteBusy || (s.paused && !force)) return
  quoteBusy = true
  const n = Date.now()
  try {
    const list = force || s.pendingQuote ? [...new Set([...fixed, ...s.watch, ...s.held])].filter(t=>!['休市','日历到期','午休'].includes(session(t,n,s.calendar).state)) : due(s, n)
    if (list.length)
      await task(
        '行情',
        n,
        async () => {
          s.pendingQuote = force || s.pendingQuote
          for (let i = 0; i < list.length; i += 50) {
            const part = list.slice(i, i + 50),
              rows = await batch(part, n, s)
            let skipped = 0
            for (const t of part) {
              const q = rows[t],
                market = session(t, n, s.calendar)
              s.last[t] = n
              if (!q || q.stamp < s.quotes[t]?.stamp) {
                skipped++
                if (market.stage) s.last[t] = n + 540000
                continue
              }
              q.received=Date.now()
              s.quotes[t] = q
              if(market.stage===2)try{
                const revision=require('./review.cjs').close(s,t,q,q.received)
                if(revision)log(t+' 收盘基线 v'+revision)
              }catch(e){log('收盘基线写入失败 '+e.message);continue}
              if (market.stage) {
                if (
                  q.date === market.date &&
                  ['收盘', '盘后'].includes(session(t, q.stamp, s.calendar).state)
                )
                  s.closed[t] = market.date + '-' + market.stage
                else if (s.closeRetry?.[t] === market.date + '-' + market.stage) {
                  s.closed[t] = s.closeRetry[t]
                  log(t + ' 收盘未核实')
                } else {
                  ;(s.closeRetry ??= {})[t] = market.date + '-' + market.stage
                  s.last[t] = n + 540000
                }
              }
            }
            s.count++
            s.version = Date.now()
            if (skipped) log('行情未通过校验 ' + skipped + ' 只')
          }
          s.pendingQuote = false
        },
        force,
      )
  } finally {
    quoteBusy = false
  }
}
async function tick() {
  if (busy) {
    if (!s.paused) await quotesTick()
    return
  }
  if (s.paused && !manual) return
  busy = true
  const n = Date.now(),
    force = manual
  manual = false
  try {
    if (s.day !== day(n)) {
      Object.assign(s, { day: day(n), requests: 0, bytes: 0, hits: 0, count: 0, sources: {}, news: 0 })
    }
    try {
      s.calendar = load('private/calendar.json', {})
    } catch {
      log('交易日历格式错误')
    }
    await quotesTick(force)
    const reviewDay=day(n)
    if(!s.paused&&n>=Date.parse(reviewDay+'T09:00:00+08:00')&&s.review?.date!==reviewDay){
      try{s.review=require('./review.cjs').review(s,n);log('本地复盘完成');persist()}catch(e){log('复盘失败 '+e.message)}
    }
    if (!s.paused || force) {
      // Global news collection retired by J12; directed financial feeds remain.
      if (!s.paused && new Date(n).getUTCDay()%6 && new Date(n).getUTCHours()>=17)
        await task('汇率', new Date(n).toISOString().slice(0,10), () =>
          spot('FX','https://api.frankfurter.dev/v1/latest?base=USD&symbols=CNY,HKD'))
      if (!s.paused) await task('财报', slot(n, 3 * hour, 0), () => collect('reports'))
      if (!s.paused && process.env.AV_RATINGS_URL)
        await task('评级', slot(n, 6 * hour, 0), () => collect('ratings'))
      for (const [mode, h] of [
        ['us', 23.5],
        ['asia', 9],
      ]) {
        if (s.paused) break
        let idx = slot(n, 24 * hour, h * hour)
        while (new Date((idx * 24 + h) * hour).getUTCDay() % 6 === 0) idx--
        if ((mode==='us'?['META']:['01810','600036']).some(t=>['收盘','盘后'].includes(session(t,n,s.calendar).state)))
          await task(mode, idx, () => collect(mode))
      }
      if (!s.paused && new Date(n + 28800000).getUTCHours() >= 17)
        await task('评级档案', s.day, async () => {
          const p = load('public/latest.json'),
            prior = load('private/history.json', p.history)
          for (const [t, q] of Object.entries(p.quotes))
            if (s.quotes[t]?.date >= q.date) Object.assign(q, s.quotes[t])
          require('./archive.cjs').archive(p, { history: prior }, s.day)
          save('private/history.json', p.history)
          s.historyAt = Date.now()
        })
      if (!s.paused)
        await task('备份', s.day, async () => {
          const dir = 'private/backup-' + s.day
          fs.mkdirSync(dir, { recursive: true })
          save(dir + '/worker.json', s)
          if (fs.existsSync('private/history.json'))
            fs.copyFileSync('private/history.json', dir + '/history.json')
          fs.cpSync('data', dir + '/data', { recursive: true })
          for (const k of fs.readdirSync('private'))
            if (/^backup-\d{4}-\d\d-\d\d$/.test(k) && k.slice(7) < day(n - 7 * 86400000))
              fs.rmSync('private/' + k, { recursive: true })
        })
    }
  } catch (e) {
    log('调度异常 ' + e.message)
  } finally {
    busy = false
    s.beat = Date.now()
    if (requested || !s.written || s.beat - s.written > 60000) {
      s.written = s.beat
      persist()
    }
    if (requested) {
      requested = false
      setImmediate(tick)
    }
  }
}
function status() {
  const n = Date.now(),
    markets = ['600036', '01810', 'META'].map((t) => session(t, n, s.calendar).state)
  const stale=require('./review.cjs').stale(s,n)
  return {
    ...s,
    closeRetry: undefined,
    expiry: Object.keys(require('./sessions.json').XSHG).at(-1),
    calendar: undefined,
    watch: undefined,
    held: undefined,
    last: undefined,
    closed: undefined,
    quotes: undefined,
    log: s.log.slice(0, 12),
    markets,
    stale,
    activeJob: quoteBusy ? '行情' : activeJob,
    error,
    next: (slot(n) + 1) * hour + 300000,
  }
}
// The personal mapping is served only after the loopback Host check.
const personalBrands = require('./brands.cjs')({personal:true})
const brandPaths = new Set(Object.values(personalBrands))
async function route(req, res) {
  const send = (code, x) => {
    res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify(x))
  }
  if (req.headers.host !== host) return send(403, {})
  const p = req.url.split('?')[0]
  if (p === '/worker') {
    if (req.method !== 'POST' || req.headers.origin !== 'http://' + host || req.headers['x-av'] !== '22')
      return send(403, {})
    let raw = ''
    for await (const b of req) {
      raw += b
      if (raw.length > 16000) return send(413, {})
    }
    const { cmd, watch, held, active, factor, version, historyAt } = JSON.parse(raw)
    if (cmd === 'sync') {
      const valid = (a) => [...new Set(a.filter((x) => typeof x === 'string' && codeFor(x)))].slice(0, 150)
      const prior = JSON.stringify([s.watch, s.held])
      s.watch = valid(watch)
      s.held = valid(held)
      if (prior !== JSON.stringify([s.watch, s.held])) persist()
      if (active && codeFor(active)) {
        s.active = active
        s.activeUntil = Date.now() + 45000
      }
    }
    if (cmd === 'pause') s.paused = true
    if (cmd === 'resume') s.paused = false
    if (cmd === 'now') manual = true
    if (cmd === 'retry')
      for (const j of Object.values(s.jobs))
        if (j.failures && !j.blocked) {
          j.retry = 0
          j.slot = null
          if (j === s.jobs['行情']) manual = true
        }
    if ([1, 2, 5].includes(factor)) s.factor = factor
    if (cmd !== 'sync') {
      persist()
      requested = busy
      void tick()
    }
    return send(200, {
      ...status(),
      history: historyAt !== s.historyAt ? load('private/history.json', {}) : undefined,
      quotes: version === s.version ? undefined : s.quotes,
    })
  }
  const key = p === '/' ? 'index.html' : p.slice(1)
  if (
    !/^assets\/days\/(?:[0-2]\d\.webp|credits\.txt|LICENSE\.txt)$/.test(key) && key !== 'assets/logos/NOTICE.txt' && !brandPaths.has(key) && !/^(index\.html|sw\.js|manifest\.webmanifest|latest\.json|192\.png|512\.png|vendor\/[\w.-]+\.js|data\/[\w.-]+\.json)$/.test(
      key,
    )
  )
    return send(404, {})
  const file = brandPaths.has(key) ? key : key.startsWith('data/') && fs.existsSync(key) ? key : 'public/' + key
  if (!fs.existsSync(file)) return send(404, {})
  res.writeHead(200, {
    'Content-Type':
      { html: 'text/html; charset=utf-8', js: 'text/javascript', txt: 'text/plain; charset=utf-8', webp:'image/webp',png: 'image/png' }[key.split('.').pop()] ||
      'application/json',
    'Cache-Control': 'no-cache',
    'X-Frame-Options': 'DENY',
  })
  if (key === 'index.html') {
    const html = await fs.promises.readFile(file,'utf8')
    return res.end(html.replace(/const brandFiles=\{[^;]*\};/, () =>
      'const brandFiles='+JSON.stringify(personalBrands)+';').replace(/const brandVersions=\{[^;]*\};/,()=> 'const brandVersions='+JSON.stringify(require('./brands.cjs').versions(personalBrands))+';'))
  }
  if (/^data\/[A-Z0-9]+\.json$/.test(key) && file===key && fs.existsSync('public/'+key)) {
    const local=load(key,{}), fallback=load('public/'+key,{})
    if(local.symbol===fallback.symbol && local.finFailed && !local.reports?.length && fallback.reports?.length){
      return res.end(JSON.stringify({...local,reports:fallback.reports,finSource:fallback.finSource,secSource:fallback.secSource,offline:true}))
    }
  }
  fs.createReadStream(file)
    .on('error', () => res.destroy())
    .pipe(res)
}
if (require.main === module) {
  fs.mkdirSync('private', { recursive: true, mode: 0o700 })
  if (!fs.existsSync('public/index.html')) throw Error('先构建 public')
  http
    .createServer((req, res) =>
      route(req, res).catch(() => {
        res.writeHead(400)
        res.end()
      }),
    )
    .listen(port, '127.0.0.1', () => {
      console.log('AlphaValue http://' + host)
      log('启动')
      setInterval(tick, 5000)
      tick()
    })
}
module.exports = { slot, route }
