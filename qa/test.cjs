const assert = require('node:assert/strict')
const { aggregate, indicators, levels, ratings, periods } = require('../analytics.js')
const { financial, bars, group, merge, rss } = require('../market.cjs')
const sec = require('../sec.cjs')
const date = (i) => new Date(Date.UTC(2023, 0, i + 1)).toISOString().slice(0, 10)
// Numeric fixtures are confined to tests.
const rows = Array.from({ length: 270 }, (_, i) => ({
  time: date(i),
  open: 1 + i,
  close: 1 + i,
  high: 2 + i,
  low: i + 0.5,
  volume: i + 1,
}))
const all = indicators(rows),
  a = all.at(-1)
assert.equal(a.MA5, 268)
assert.equal(a.MA250, 145.5)
assert.equal(all[248].MA250, undefined)
assert.equal(a.MA20, 260.5)
assert.equal(a.upper, 260.5 + 2 * Math.sqrt(33.25))
assert.equal(a.hist, 2 * (a.dif - a.dea))
assert.ok(Math.abs(a.dif - 7) < 1e-6)
assert.ok(Math.abs(a.dea - 7) < 1e-6)
assert.equal(a.atr, 2)
assert.deepEqual(indicators(rows.slice(0, 200)), all.slice(0, 200))
assert.ok(levels(all).some((z) => z.id === 'S1' && z.hi < a.close))
assert.equal(levels(all.slice(0, 9)).length, 0)
assert.equal(aggregate(rows.slice(0, 2), '周').length, 2)
assert.equal(aggregate(rows.slice(0, 31), '月')[0].volume, 496)
const report = {
  symbol: '01810',
  currency: 'HKD',
  firm: 'test',
  sameBasis: true,
  date: '2024-02-01',
  target: 10,
  url: 'https://example.org',
}
const cases = [
  report,
  { ...report, date: '2024-01-01', target: 2 },
  { ...report, currency: 'USD', firm: 'currency' },
  { ...report, sameBasis: false, firm: 'ratio' },
  { ...report, date: '2025-02-01', firm: 'future' },
  { ...report, firm: 'other', target: 12 },
]
assert.equal(ratings(cases, '01810', 'HKD', '2024-05-15', 90).samples.length, 0)
assert.equal(ratings(cases, '01810', 'HKD', '2024-05-15', 180).median, 11)
assert.equal(ratings(cases, '01810', 'HKD', '2024-05-15', 180).mean, 11)
assert.equal(ratings(cases, '01810', 'USD', '2024-05-15', 180).samples.length, 1)
assert.equal(ratings(cases, '00700', 'HKD', '2024-05-15', 180).samples.length, 0)
const q = [0, 90, 181, 273].map((i, j) => ({
  start: date(i),
  end: date([89, 180, 272, 364][j]),
  kind: 'Q',
  revenue: 20,
  net: -1,
  unit: 'USD',
}))
assert.equal(periods(q, 'TTM')[0].net, -4)
assert.equal(periods(q.slice(1), 'TTM').length, 0)
q[2].unit = 'HKD'
assert.equal(periods(q, 'TTM').length, 0)
const cn = {
  SECURITY_CODE: '300395',
  REPORTDATE: '2023-09-30',
  NOTICE_DATE: '2023-10-30',
  TOTAL_OPERATE_INCOME: 1e6,
  PARENT_NETPROFIT: -1e6,
}
assert.equal(financial(JSON.stringify({ result: { data: [cn] } }), '300395')[0].kind, 'YTD')
const raw = JSON.stringify({
  data: { code: '300395', klines: ['2023-01-01,1,2,3,1,50', '2023-01-02,1,2,1,1,0'] },
})
assert.equal(bars(raw, '300395', '2023-03-01').length, 1)
assert.throws(() => bars(raw, '300476', '2023-03-01'))
assert.deepEqual(merge([{ time: 'a', v: 1 }], [{ time: 'a', v: 2 }], 'time'), [{ time: 'a', v: 2 }])
const fact = (val) => ({
  units: {
    USD: [
      {
        val,
        start: '2022-01-01',
        end: '2022-12-31',
        filed: '2023-02-01',
        form: '10-K',
        accn: '0000000000-23-000001',
      },
    ],
  },
})
const facts = JSON.stringify({
  cik: 320193,
  facts: {
    'us-gaap': {
      Revenues: fact(1e8),
      NetIncomeLoss: fact(-1e6),
      NetCashProvidedByUsedInOperatingActivities: fact(4e6),
      PaymentsToAcquirePropertyPlantAndEquipment: fact(1e6),
    },
  },
})
assert.equal(sec.parse(facts, 'AAPL', '2023-02-02')[0].fcf, 3)
assert.equal(sec.parse(facts, 'AAPL', '2023-01-20').length, 0)
const xml =
  '<item><title>Federal Reserve issues FOMC statement</title><link>https://www.federalreserve.gov/example?utm_source=abc</link><pubDate>' +
  new Date(Date.now() - 60000).toUTCString() +
  '</pubDate></item>'
const [event] = rss(xml, '美联储')
assert.equal(event.url, 'https://www.federalreserve.gov/example')
assert.equal(group([event, event, { ...event, url: 'https://example.org' }])[0].length, 2)
assert.equal(
  group([event, { ...event, url: 'https://example.org', time: event.time - 90000000 }]).length,
  2,
)
console.log('V2 analytics, quote integrity, rating windows, fiscal periods, SEC and RSS checks passed')
const { closeCutoff } = require('../market.cjs')
assert.equal(closeCutoff('us', Date.parse('2026-12-22T20:30Z')), '2026-12-21')
assert.equal(closeCutoff('us', Date.parse('2026-12-22T22:30Z')), '2026-12-22')
assert.equal(closeCutoff('us', Date.parse('2026-06-22T21:30Z')), '2026-06-22')
assert.equal(closeCutoff('asia', Date.parse('2026-06-22T09:00Z')), '2026-06-22')
