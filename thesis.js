const Thesis = (() => {
  function append(history, item, at) {
    if (!item.reason?.trim()) throw Error('请填写投资理由')
    return [...history, { ...item, at, version: history.length + 1 }]
  }
  function state(row) {
    return row?.invalidated === true ? '已手动确认失效' : '待复核'
  }
  function alertState(rule, q, now, prior) {
    if (
      !rule?.target ||
      rule.invalidated ||
      !q?.stamp ||
      now - q.stamp > 1200000 ||
      now < q.stamp ||
      q.stamp <= prior?.stamp ||
      !(q.p > 0)
    )
      return
    if (rule.drop && !Number.isFinite(q.change)) return
    const met = q.p <= Number(rule.target) && (!rule.drop || q.change <= -Number(rule.drop))
    return { met, stamp: q.stamp, fire: met && !prior?.met }
  }
  function sold(db, t) {
    const latest = new Map()
    for (const r of db.flatMap((b) => b.rows)) {
      if (r.symbol !== t || r.side !== 'S') continue
      const key = JSON.stringify([r.account, r.position])
      if (!latest.has(key) || latest.get(key).day < r.day) latest.set(key, r)
    }
    return [...latest.values()]
  }
  return { append, state, alertState, sold }
})()
if (typeof module !== 'undefined') module.exports = Thesis
function thesisPanel(t) {
  const history = read('thesis:' + t) || [],
    r = history.at(-1) || {}
  return `<details class="thesis"><summary>投资逻辑 · ${history.length} 版</summary>
 ${Thesis.sold(privacy?[]:read('fills24') || [], t)
   .map(
     (r) =>
       '<p>' +
       esc(
         r.account +
           ' · ' +
           r.position +
           ' · ' +
           r.day +
           ' 卖出 ' +
           r.quantity +
           ' @ ' +
           r.price +
           ' ' +
           r.currency,
       ) +
       ' · 剩余仓位未知</p>',
   )
   .join('')}
 <form onsubmit="return saveThesis(this,'${t}')">
 ${Object.entries({
   reason: '投资理由',
   evidence: '支持证据',
   against: '反证',
   exit: '失效条件',
   recheck: '卖出后重新评估条件',
 })
   .map(
     ([key, title]) =>
       '<label>' +
       title +
       '<input name="' +
       key +
       '" value="' +
       esc(String(r[key] || '')).replaceAll('"', '&quot;') +
       '"></label>',
   )
   .join('')}
 <label>到价提醒（不高于）<input type="number" min="0.0001" step="any" name="target" value="${Number(r.target) || ''}"></label>
 <label>同时要求跌幅达到 %（可空）<input type="number" min="0" step="any" name="drop" value="${Number(r.drop) || ''}"></label>
 <label><input type="checkbox"  name="invalidated">确认逻辑已失效</label>
 <button class="cta">保存新版本</button></form>
 ${history
   .slice()
   .reverse()
   .map(
     (x) =>
       '<details><summary>v' +
       x.version +
       ' · ' +
       clockCN(x.at) +
       ' · ' +
       Thesis.state(x) +
       '</summary><p>' +
       [x.reason, x.evidence, x.against, x.exit, x.recheck].map((v) => esc(v || '—')).join(' / ') +
       '</p></details>',
   )
   .join('')}</details>`
}
function saveThesis(form, t) {
  try {
    const item = Object.fromEntries(new FormData(form))
    item.invalidated = !!item.invalidated
    save('thesis:' + t, Thesis.append(read('thesis:' + t) || [], item, Date.now()))
    const el = form.closest('details')
    el.outerHTML = thesisPanel(t).replace('<details ', '<details open ')
    UI.notice('投资逻辑已保存')
  } catch (e) {
    UI.notice(e.message, true)
  }
  return false
}
