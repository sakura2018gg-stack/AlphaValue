const assert = require('assert/strict'),
  O = require('../outcomes.js')
const calendar = require('../sessions.json').XNYS,
  start = '2025-03-06',
  asof = '2026-04-01'
const rows = Object.keys(calendar)
  .filter((k) => k >= start && k <= asof)
  .map((day, i) => ({
    day,
    close: i === 1 ? 80 : 100 + i,
    index: 100 + i / 2,
    currency: 'USD',
    basis: 'raw',
    benchmark: 'SP',
  }))
const x = { market: 'US', calendar, start, asof, rows, currency: 'USD', basis: 'raw', benchmark: 'SP' }
for (const h of O.horizons) {
  const r = O.measure(x, h)
  assert.equal(r.end, rows.find((b) => b.day >= r.due).day)
  assert(r.excess > 0 && r.drawdown < -0.19)
}
assert.equal(O.measure({ ...x, asof: start }, 30).status, '未到期')
assert.equal(O.measure({ ...x, delisted: '2025-04-01' }, 30).status, '退市待核')
assert.equal(O.measure({ ...x, currency: 'CNY' }, 30).status, '缺失')
assert.equal(O.measure({ ...x, feeBps: 100 }, 30).gain, O.measure(x, 30).gain - 0.01)
assert.equal(O.measure(x, 30).end, '2025-04-07')
rows.find((r) => r.day === '2025-04-07').suspended = true
assert.equal(O.measure(x, 30).end, '2025-04-08')
rows[1].split = true
assert.equal(O.measure(x, 30).status, '拆股待复权')
delete rows[1].split
const snapshot = {
  revision: 1,
  cutoff: Date.parse(start),
  date: start,
  experiment: { version: 'qa', rows: [{ name: '价值', direction: '中性' }], decision: '中性' },
}
const groups = O.compare([
  { snapshot, input: x },
  { snapshot, input: { ...x, asof: start } },
  { snapshot, input: { ...x, rows: [] } },
  { snapshot: { ...snapshot, revision: 2 }, input: x },
])
assert.equal(groups.length, 8)
assert(
  groups.every((g) => g.total === 3 && g.pending === 1 && g.missing === 1 && g.mature === 1 && g.excess > 0),
)
assert.deepEqual(
  O.compare([{ snapshot: { ...snapshot, cutoff: Date.parse(asof) + 86400000 }, input: x }]),
  [],
)
const fills = ['B', 'S'].map((side) =>
  O.afterFill(
    { day: start, currency: 'USD', market: 'US', side, price: '95' },
    rows.map((r) => ({ ...r, time: r.day })),
    calendar,
    asof,
  ),
)
assert.deepEqual(fills[0], fills[1])
assert(fills[0][0].gain > 0 && !('accountReturn' in fills[0][0]))
const diagnostics = require('../report.cjs').diagnostics
const samples = Array.from({ length: 30 }, (_, i) => ({
  snapshot: {
    date: start,
    experiment: {
      decision: '偏买入',
      summary: { weighted: i + 5, effective: [0.5, 0.5, 0, 0, 0, 0, 0, 0] },
      rows: Array.from({ length: 8 }, (_, j) => ({ score: i + 10 * j })),
    },
  },
  input: x,
}))
const before = JSON.stringify(samples)
const [inside, outside] = diagnostics(samples)
assert.equal(inside.correlations[0], 1)
assert(inside.sensitivity[0] > 0 && inside.bias > 0)
assert(!('bias' in outside))
assert.equal(before, JSON.stringify(samples))
