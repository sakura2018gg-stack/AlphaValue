const assert = require('node:assert/strict'),
  fs = require('node:fs')
const { close, review, stale } = require('../review.cjs')
const dir = fs.mkdtempSync(
  require('node:path').join(require('node:os').tmpdir(), 'av23-'),
)
const n = Date.parse('2026-12-29T16:25:00-05:00')
const s = {
  held: ['META'],
  watch: ['META', 'ZZZZ'],
  log: [],
  quotes: {},
  jobs: {},
  sources: {},
  requests: 35,
  bytes: 100,
  hits: 1,
}
const q = {
  date: '2026-12-29',
  stamp: n - 1500000,
  p: 700,
  received: n,
  url: 'https://qt.gtimg.cn/q=usMETA',
}
assert.equal(close(s, 'META', q, n, dir), 1)
assert.equal(close(s, 'META', { ...q, received: n + 1 }, n + 1, dir), undefined)
assert.equal(close(s, 'META', { ...q, p: 701 }, n + 2, dir), 2)
assert.equal(close(s, 'META', { ...q, date: '2026-12-30' }, n, dir), undefined)
assert.equal(close(s, 'META', { ...q, stamp: n - 3600000 }, n, dir), undefined)
assert.equal(close(s, 'ZZZZ', q, n, dir), 1)
const rows = fs
  .globSync(dir + '/*/*/*.json')
  .map((f) => JSON.parse(fs.readFileSync(f)))
assert.equal(rows.length, 3)
assert.equal(
  rows.find((r) => r.id === 'US-META' && r.revision === 1).quote.p,
  700,
)
assert.equal(rows.find((r) => r.id === 'US-ZZZZ').score, null)
assert(stale(s, n - 3600000).includes('META'))
assert(!stale(s, Date.parse('2026-12-26T15:00:00Z')).includes('META'))
const sunday = Date.parse('2027-01-03T09:00:00+08:00')
const a = review(s, sunday, dir)
assert(a.week.monthly)
assert.deepEqual(a, review(s, sunday + 1, dir))
assert.equal(s.requests, 35)
console.log(
  'Revision retention, missing fields, stale, weekend and monthly idempotency passed',
)
const {due}=require('../live.cjs')
const pending={...s,closed:{},last:{META:n},factor:1}
assert(!due(pending,n+59000).includes('META'))
assert(due(pending,n+60000).includes('META'))
pending.closed.META='2026-12-29-2'
assert(!due(pending,n+60000).includes('META'))
assert.equal(fs.globSync(dir+'/todo-*.json').length,0)
const clean={...s,beat:sunday,newsAt:new Date(sunday).toISOString()}
review(clean,sunday,dir+'/clean')
assert.equal(fs.globSync(dir+'/clean/todo-*.json').length,0)
for(const row of rows)assert.deepEqual(require('../lab.js').run(row.experimentInput),row.experiment)
