const assert = require('node:assert/strict'),
  lab = require('../lab.js')
const at = Date.parse('2026-12-29T06:00Z'),
  meta = { source: 'qa', published: new Date(at).toISOString() }
const x = { symbol: 'QA', kind: '普通', at, quote: { ...meta, price: 80 }, data: { ...meta, value: 120 } }
const run = (data = {}, extra = {}) => lab.run({ ...x, data: { ...x.data, ...data }, ...extra })
const frozen = JSON.stringify(x)
assert.deepEqual(run(), run())
assert.equal(run({ published: new Date(at + 1).toISOString() }).margin, null)
assert.equal(JSON.stringify(x), frozen)
const value = { net: 20, equity: 50, de: 0, pb: 0.5, percentile: 5, stability: 90, current: 2 }
assert.equal(run(value).rows[0].direction, '偏买入')
for (const a of [{ net: -1 }, { equity: -1 }]) assert.equal(run({ ...value, ...a }).rows[0].score, null)
assert.equal(run(value, { kind: '周期' }).rows[0].score, null)
const quality = { ...value, roic: 35, ocf: 30, allocation: 95, value: 50 }
const expensive = run(quality).rows[1]
assert(expensive.score > 70 && expensive.direction !== '偏买入')
assert.equal(expensive.parts[2].value, null)
for (const type of ['慢增长', '稳定', '快速', '周期', '困境反转', '资产型']) {
  const r = run({ type, eps: 20, pe: 15 }).rows[2]
  assert.equal(r.type, type)
  assert.equal(r.peg, ['慢增长', '稳定', '快速'].includes(type) ? 0.75 : null)
}
assert.equal(run({ eps: -2, pe: 15 }).rows[2].peg, null)
const growth = run({ rdSpend: 10 }).rows[3]
assert.equal(growth.researchSpend, 10)
assert.equal(growth.parts[1].value, null)
assert.equal(growth.parts[3].value, null)
const cash = { fcfePerShare: 5, discount: 0.1, terminal: 0.02, growth: 0.06 }
const flow = run(cash).rows[4].flow
assert(
  flow.low < flow.base && flow.base < flow.high && flow.stress < flow.base && Number.isFinite(flow.implied),
)
assert(run({ ...cash, terminal: 0.1 }).rows[4].flow.error)
assert.equal(run({ ...cash, fcfePerShare: 0.0001 }).rows[4].flow.implied, '区间无解')
const tech = {
  ...meta,
  basis: 'raw',
  closed: true,
  bars: Array.from({ length: 40 }, (_, i) => ({
    time: new Date(at - (40 - i) * 86400000).toISOString().slice(0, 10),
    close: 100 + i,
    high: 101 + i,
    low: 99 + i,
    volume: 100,
  })),
}
assert(run({}, { tech }).rows[5].score > 0)
for (const v of [{ bars: [] }, { closed: false }, { basis: 'adj' }])
  assert(run({}, { tech: { ...tech, ...v } }).rows[5].reason)
const macro = { ...meta, market: 'US', rates: 90, economy: 60, industry: 70 }
assert(run({}, { macro, market: 'US' }).rows[6].score > 0)
assert.equal(run({}, { macro, market: 'CN' }).rows[6].score, null)
assert.equal(run({}, { macro: { ...macro, published: '2025-12-01' }, market: 'US' }).rows[6].score, null)
const rating = {
  symbol: 'QA',
  currency: 'USD',
  date: '2026-12-20',
  url: 'https://example.org',
  horizonMonths: 12,
  sameBasis: true,
  target: 120,
}
const inst = { ...meta, revision: 90, rows: ['a', 'b', 'c', 'a'].map((firm) => ({ ...rating, firm })) }
const rate = (rows) => run({}, { inst: { ...inst, rows }, currency: 'USD' }).rows[7]
assert.equal(rate(inst.rows).count, 3)
for (const bad of [{ currency: 'HKD' }, { date: '2025-10-01' }, { sameBasis: false }, { horizonMonths: 6 }])
  assert(rate(inst.rows.map((r) => (r.firm === 'b' ? { ...r, ...bad } : r))).reason)
const sum = lab.combine([
  { weight: 20, score: 80, direction: '偏买入' },
  { weight: 10, score: 50, direction: '偏卖出' },
  { weight: 70, score: null },
])
assert.equal(sum.weighted, 70)
assert.equal(sum.coverage, 0.3)
assert(sum.conflict)
assert.equal(lab.combine([]).weighted, null)
assert.equal(lab.combine([{ weight: 0, score: 50 }]).weighted, null)
assert.equal(run().decision, '证据不足')
const pack = require('../public/latest.json')
for (const [t, kind] of [
  ['META', '普通'],
  ['600036', '金融'],
  ['IBIT', 'ETF'],
]) {
  const q = pack.quotes[t] || { date: '2026-12-28', p: 50 }
  const input = lab.inputs(pack, t, q, at)
  const result = lab.run(input)
  assert.equal(result.kind, kind)
  assert.equal(result.rows.length, 8)
  assert.deepEqual(result, lab.run(JSON.parse(JSON.stringify(input))))
  if (kind !== '普通') assert.equal(result.rows[0].score, null)
}
assert.equal(
  sum.contributions.reduce((n, v) => n + v, 0),
  sum.weighted,
)
const ui = { fmt: (n) => n.toFixed(2), clockCN: (n) => String(n) }
require('node:vm').runInNewContext(require('fs').readFileSync('research-ui.js', 'utf8'), ui)
assert(!ui.labOverview(run(quality)).includes('实验 · 偏买入'))
assert(ui.labOverview(run()).includes('证据不足'))
const weak = {
  ...tech,
  bars: tech.bars.map((v, i) => ({ ...v, close: 100 - i, high: 101 - i, low: 99 - i })),
}
const split = run({ ...quality, value: 120 }, { tech: weak })
assert(split.rows[1].score >= 70 && split.rows[5].score <= 35)
assert(ui.labOverview(split).includes('参考估值条件'))
Object.assign(ui, {AVLab:lab, esc: String, sourceLink: String })
const html = ui.labPanel(split)
assert.equal(html.split('<details>').length - 1, 8)
assert.equal(
  split.summary.votes.reduce((n, v) => n + v, 0),
  8,
)
assert(html.includes(lab.combine(split.rows.filter((r,i)=>i!==5)).votes.join(' / ')) && html.includes('有效'))
assert(ui.labPanel(split).includes('支持 ·'))
assert(!ui.labPanel(run()).includes('支持 ·'))
