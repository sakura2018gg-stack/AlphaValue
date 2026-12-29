const assert = require('assert/strict'),
  T = require('../trades.js')
const a = '甲,US,META,2026-12-29T02:00:00Z,B,0.12345678,500.15,USD,0.01,,长期'
const file = T.header + '\n' + a
assert.equal(T.parse(file)[0].day, '2026-12-28')
assert.equal(T.parse(file)[0].quantity, '0.12345678')
for (const bad of [
  a.slice(1),
  a.replace('USD', 'CNY'),
  a.replace('12-29', '02-30'),
  a.replace('12345678', '123456789'),
])
  assert.throws(() => T.parse(file + '\n' + bad), /第 3 行/)
const batch = T.preview([], file + '\n' + a)
assert.equal(batch.suspect, 1)
assert.equal(batch.rows.length, 2)
assert.equal(Object.values(batch.totals)[0].fee, 0.02)
assert.equal(T.preview([batch], batch.file).rows.length, 0)
const ids = file.replace(',,', ',x,')
assert.equal(
  T.preview([T.preview([], ids)], ids + '\n' + a.replace('甲', '乙').replace(',,', ',x,')).rows.length,
  1,
)
const vm = require('vm'),
  fs = require('fs')
const pnl = {},
  ctx = { privacy:false, read: () => [T.preview([], file + '\n乙,US,META,2026-12-29,S,2,250,USD,0,,机动')], esc: (x) => x }
vm.runInNewContext(fs.readFileSync('trades.js', 'utf8'), ctx)
const bars = [{ time: '2026-12-28' }, { time: '2026-12-29' }]
assert.equal(ctx.fillMarkers('META', bars, bars, { querySelector: () => pnl }).length, 2)
assert(pnl.innerHTML.includes('500.15') && pnl.innerHTML.includes('250') && !pnl.innerHTML.includes('清仓'))
assert.equal(ctx.fillMarkers('META', bars.slice(1), bars.slice(1), { querySelector: () => pnl }).length, 1)
