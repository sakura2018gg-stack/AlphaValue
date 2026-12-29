const assert = require('node:assert/strict')
const { session, due, fixed } = require('../live.cjs')
const { slot } = require('../service.cjs')
const time = (s) => Date.parse(s + '+08:00')
const is = (t, s, state) => assert.equal(session(t, time(s)).state, state)
is('META', '2026-07-06T21:30', '交易')
is('META', '2026-12-28T21:30', '盘前')
is('META', '2026-12-28T22:30', '交易')
is('META', '2026-12-25T02:10', '盘后')
is('META', '2026-12-25T22:30', '休市')
is('01810', '2026-12-24T12:06', '竞价')
is('01810', '2026-12-24T12:11', '收盘')
is('01810', '2026-12-28T12:11', '午休')
is('300308', '2026-12-28T11:31', '午休')
is('300308', '2026-10-01T10:30', '休市')
const n = time('2026-12-28T22:40')
const s = {
  last: { META: n - 30000 },
  watch: ['META', 'META'],
  held: ['META'],
  active: 'META',
  activeUntil: n + 1,
  closed: {},
  factor: 1,
}
assert.deepEqual(
  due(s, n).filter((t) => t === 'META'),
  ['META'],
)
assert(!due(s, n - 1).includes('META'))
assert(!due(s, n + 20000).includes('META'))
assert(due(s, n + 30000).includes('META'))
assert(!due(s, time('2026-12-26T15:00')).length)
assert.equal(slot(time('2026-12-28T23:05')) - slot(time('2026-12-28T23:04')), 1)
assert.equal(slot(time('2026-12-28T23:05')), slot(time('2026-12-29T00:04')))
const { group } = require('../market.cjs'),
  title = 'Nvidia earnings',
  now = Date.now()
assert.equal(
  group([
    { title, time: now, url: 'a' },
    { title: '英伟达财报', time: now, url: 'b' },
  ]).length,
  1,
)
console.log('交易日、半日、DST、休市、优先级、新闻时钟与双语样例通过')
const {mergeEvents}=require('../market.cjs')
const feed=['a','b'].map(url=>({url,time:Date.now(),title:'Meta earnings 50',summary:'50'}))
const initial=mergeEvents([],feed,1)
assert.equal(initial.length,1)
assert.equal(initial[0].length,2)
assert.deepEqual(mergeEvents(initial,feed,2),initial)
assert.equal(mergeEvents(initial,[{...feed[0],summary:'51'}],3)[0][0].updated,3)
