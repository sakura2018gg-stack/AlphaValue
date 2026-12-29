const fs = require('node:fs'),
  { day, session } = require('./live.cjs')
const hash = (x) =>
  require('node:crypto')
    .createHash('sha256')
    .update(JSON.stringify(x))
    .digest('hex')
const read = (f) => JSON.parse(fs.readFileSync(f))
function once(file, value) {
  if (fs.existsSync(file)) return false
  const tmp = file + '.' + process.pid + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(value), { mode: 0o600 })
  try {
    fs.linkSync(tmp, file)
    return true
  } catch (e) {
    if (e.code !== 'EEXIST') throw e
    return false
  } finally {
    fs.unlinkSync(tmp)
  }
}
function close(s, t, q, n, dir = 'private/baselines') {
  if (!s.held.includes(t) && !s.watch.includes(t)) return
  const m = session(t, n, s.calendar)
  if (
    m.stage !== 2 ||
    q?.date !== m.date ||
    !q.stamp ||
    q.stamp > n ||
    !session(t, q.stamp, s.calendar).stage ||
    !(q.p > 0)
  )
    return
  const us = /^[A-Z]/.test(t),
    hk = t.length === 5
  const id = (us ? 'US' : hk ? 'HK' : t.startsWith('6') ? 'SH' : 'SZ') + '-' + t
  const folder = dir + '/' + m.date + '/' + id
  fs.mkdirSync(folder, { recursive: true })
  const input = read('public/latest.json'),
    code = fs.readFileSync('app.html', 'utf8').split('/*MODEL*/')[1]
  const ref = hash([input, code])
  once(dir + '/' + ref + '.json', { input, code })
  const { evaluate, weights, keys } = new Function(
    'Date',code + ';return {evaluate,weights,keys}',
  )(class extends Date {static now(){return n}})
  const { received, ...quote } = q
  const usable =
    input.quotes[t] && Date.parse(input.generated) <= n && input.day <= day(n)
  const a = usable
    ? evaluate({ ...input, quotes: { ...input.quotes, [t]: quote } }, t)
    : null
  const file = 'data/' + t + '.json'
  const bars = fs.existsSync(file) ? read(file) : {}
  const daily =
    bars.symbol === t && !bars.failed && Date.parse(bars.checked) <= n
      ? bars.bars?.find((b) => b.time === m.date)
      : null
  const lab=require('./lab.js')
  const experimentInput=lab.inputs(input,t,quote,n,bars)
  const experiment=lab.run(experimentInput)
  const row = {
    id,
    date: m.date,
    currency: us ? 'USD' : hk ? 'HKD' : 'CNY',
    basis: '未复权 · 收盘二次校准',
    official: daily
      ? {
          price: daily.close,
          source: bars.source,
          matched: daily.close === q.p,
        }
      : null,
    quote,
    ref,
    model: hash(code),
    weights,
    score: a?.score ?? null,
    valuation: usable ? (input.models[t] ?? null) : null,
    risk:
      a?.label === '风险'
        ? a.analysis.invalid
          ? '估值数据无效'
          : '模型风险'
        : a
          ? false
          : null,
    label: a?.label ?? null,
    parts: a?.parts ?? null,
    missing: keys.filter((k, i) => a?.parts[i] == null),
  }
  const files = fs.readdirSync(folder).filter((x) => x.endsWith('.json'))
  const digest = hash([row,experiment.version,{...experimentInput,at:null}])
  if (files.some((f) => f.endsWith(digest + '.json'))) return
  const revision = files.length + 1
  if (
    once(folder + '/' + revision + '-' + digest + '.json', {
      ...row,experimentInput,experiment,
      revision,
      received: received ?? null,
      cutoff: n,
    })
  )
    return revision
}
function stale(s, n) {
  return [
    ...new Set([...require('./live.cjs').fixed, ...s.held, ...s.watch]),
  ].filter(
    (t) =>
      session(t, n, s.calendar).state === '交易' &&
      n - (s.quotes[t]?.stamp || 0) > 1200000,
  )
}
function review(s, n = Date.now(), dir = 'private/reviews') {
  fs.mkdirSync(dir, { recursive: true })
  const date = day(n),
    mid = Date.parse(date + 'T00:00:00+08:00'),
    time = new Date(mid + 28800000)
  const sunday = day(mid - time.getUTCDay() * 86400000)
  const duplicate = (s.log || [])
    .filter(([, v]) => v === '新闻 完成')
    .map(([at]) => Math.floor((at - 300000) / 3600000))
  const report = {
    date,
    at: n,
    statsDay: s.day,
    requests: s.requests,
    bytes: s.bytes,
    hits: s.hits,
    stale: stale(s, n),
    heartbeatOld: n - s.beat > 120000,
    newsOld: !s.newsAt || n - Date.parse(s.newsAt) > 7200000,
    repeat: duplicate.length - new Set(duplicate).size,
    failed: Object.entries({ ...s.sources, ...s.jobs })
      .filter(([, v]) => v.failures || v.errors)
      .map(([k]) => k),
    version: read('manifest.webmanifest').version,
  }
  const file = dir + '/' + date + '.json'
  if(once(file, report)&&(report.failed.length||report.stale.length||report.heartbeatOld||report.newsOld||report.repeat)){
    once(dir+'/todo-'+date+'.json',{status:'待核查',date,source:date+'.json',action:'核对异常和恢复情况，开发前领取共享任务锁'})
  }
  const week = dir + '/week-' + sunday + '.json'
  if (
    sunday === date &&
    n >= Date.parse(sunday + 'T09:00:00+08:00') &&
    !fs.existsSync(week)
  ) {
    const rows = Array.from(
      { length: 7 },
      (_, i) => dir + '/' + day(Date.parse(sunday) - i * 86400000) + '.json',
    )
      .filter((f) => fs.existsSync(f))
      .map(read)
    const monthly = +sunday.slice(-2) <= 7
    const feedback = 'private/feedback.json'
    const summary = {
      sunday,
      at: n,
      monthly,
      days: rows.length,
      versions: [...new Set(rows.map((r) => r.version))],
      failures: [...new Set(rows.flatMap((r) => r.failed))],
      alerts: rows.filter(
        (r) => r.stale.length || r.newsOld || r.heartbeatOld || r.repeat,
      ).length,
      bytes: rows.reduce((a, r) => a + r.bytes, 0),
      feedback: fs.existsSync(feedback) ? read(feedback).length : null,
      decision: '当前没有值得新增的功能',
    }
    if (monthly) {
      const files = fs
        .globSync('private/baselines/*/*/*.json')
        .filter((f) => f.split('/').at(-1).startsWith('1-'))
      summary.model = {
        samples: files.length,
        scored: files.filter((f) => read(f).score != null).length,
        performance: require('./report.cjs')(n).diagnostics,
      }
      summary.duplicates =
        '检查同小时新闻任务重复完成 ' +
        rows.reduce((a, r) => a + r.repeat, 0) +
        ' 次，功能语义重复待人工复核'
    }
    once(week, summary)
  }
  return {
    ...read(file),
    week: fs.existsSync(week) && read(week).days ? read(week) : null,
  }
}
module.exports = { review, close, stale }
if(require.main===module){
 const s=read('private/worker.json')
 if(!s.paused&&!fs.existsSync('private/reviews/'+day(Date.now())+'.json'))console.log(review(s))
}
