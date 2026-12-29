const fs = require('fs'),
  O = require('./outcomes.js'),
  dates = require('./sessions.json')
const read = (f) => JSON.parse(fs.readFileSync(f))
function diagnostics(samples, split = '2027-01-01') {
  return ['样本内', '样本外'].map((label, i) => {
    const set = samples.filter((s) => s.snapshot.date < split === !i)
    const usable = set
      .map(({ snapshot, input }) => ({ e: snapshot.experiment, result: O.measure(input, 90) }))
      .filter(
        ({ e, result }) =>
          result.status === '已到期' &&
          (i || result.end < split) &&
          Number.isFinite(e.summary?.weighted) &&
          e.decision !== '证据不足',
      )
    const coverage = { label, split, total: set.length, usable: usable.length }
    if (usable.length < 30) return coverage
    const sensitivity = Array.from({ length: 8 }, (_, idx) =>
      O.median(
        usable.map(({ e }) => {
          const weights = e.summary.effective,
            delta = 0.1 * weights[idx]
          return Math.abs((e.summary.weighted + delta * e.rows[idx].score) / (1 + delta) - e.summary.weighted)
        }),
      ),
    )
    const bias = O.median(
      usable.map(({ e, result }) =>
        e.decision === '偏买入' ? result.gain : e.decision === '偏卖出' ? -result.gain : null,
      ),
    )
    const correlation = (i, j) => {
      const pairs = usable
        .map(({ e }) => [e.rows[i].score, e.rows[j].score])
        .filter((p) => p.every(Number.isFinite))
      if (pairs.length < 30) return null
      const means = [0, 1].map((k) => pairs.reduce((a, p) => a + p[k], 0) / pairs.length)
      let a = 0,
        b = 0,
        c = 0
      for (const p of pairs) {
        const x = p[0] - means[0],
          y = p[1] - means[1]
        a += x * x
        b += y * y
        c += x * y
      }
      return a * b ? c / Math.sqrt(a * b) : null
    }
    return {
      ...coverage,
      horizon: 90,
      bias,
      sensitivity,
      overlap: ['价值与质量共用负债', '质量与成长共用稳定性'],
      correlations: [correlation(0, 1), correlation(1, 2)],
    }
  })
}
function report(at = Date.now()) {
  const samples = []
  for (const f of fs.globSync('private/baselines/*/*/*.json')) {
    const snapshot = read(f)
    if (!snapshot.experiment || snapshot.revision !== 1 || snapshot.cutoff > at) continue
    const [region, t] = snapshot.id.split('-'),
      market = ['SH', 'SZ'].includes(region) ? 'CN' : region
    const calendar = dates[{ CN: 'XSHG', HK: 'XHKG', US: 'XNYS' }[market]]
    const path = 'data/' + t + '.json',
      d = fs.existsSync(path) ? read(path) : {}
    const rows = (d.symbol === t && d.currency === snapshot.currency ? d.bars || [] : []).map((r) => ({
      day: r.time,
      close: r.close,
      currency: d.currency,
      basis: 'raw',
    }))
    const asof = new Intl.DateTimeFormat('sv-SE', {
      timeZone: market === 'US' ? 'America/New_York' : 'Asia/Shanghai',
    }).format(at)
    if (!snapshot.official?.matched || rows.find((r) => r.day === snapshot.date)?.close !== snapshot.quote.p)
      rows.length = 0
    samples.push({
      snapshot,
      input: {
        start: snapshot.date,
        asof,
        market,
        calendar,
        rows,
        currency: snapshot.currency,
        basis: 'raw',
      },
    })
  }
  return { at, count: samples.length, groups: O.compare(samples), diagnostics: diagnostics(samples) }
}
module.exports = report
report.diagnostics = diagnostics
if (require.main === module) {
  const r = report()
  console.log('原始价格 · 不计费用分红 · 样本', r.count)
  console.table(r.groups)
  console.table(r.diagnostics)
}
