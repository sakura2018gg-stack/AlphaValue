const T = require('../thesis.js'),
  assert = require('assert/strict')
const one = T.append([], { reason: '原始' }, 1),
  two = T.append(one, { reason: '修改' }, 2)
assert.deepEqual(two[0], one[0])
assert.equal(T.state(two[1]), '待复核')
assert.equal(one.length, 1)
const rule = { target: 100, drop: 2 }
let prior
const check = (stamp, p, change) => {
  prior = T.alertState(rule, { stamp, p, change }, stamp, prior)
  return prior.fire
}
assert(check(1, 90, -3))
assert(!check(2, 88, -4))
assert(!check(3, 89, -1))
assert(check(4, 89, -2))
assert.equal(T.alertState(rule, { stamp: 1, p: 90, change: -3 }, 1300000), undefined)
const fills = T.sold(
  [
    {
      rows: ['甲', '乙'].map((account) => ({
        account,
        symbol: 'META',
        side: 'S',
        quantity: 2,
        day: '2026-12-28',
      })),
    },
  ],
  'META',
)
assert.equal(fills.length, 2)
assert(fills.every((x) => x.closed == null))
assert.deepEqual(T.sold([], 'META'), [])
