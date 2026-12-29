function labOverview(r) {
  const trend = r.rows[5],
    quality = r.rows[1]
  return (
    '<small>实验 · ' +
    r.decision +
    ' · 长期质量 ' +
    (quality.score == null ? '—' : fmt(quality.score)) +
    ' · 短期 ' +
    trend.direction +
    ' · ' +
    clockCN(r.at) +
    ' 北京</small>'
  )
}
function showLab(panel, t, d) {
  const box = panel.querySelector('[data-lab]')
  if (!box) return
  box.data = d
  const r = AVLab.run(AVLab.inputs(pack, t, pack.quotes[t], Date.now(), d))
  const opened = box.querySelector('details')?.open
  box.innerHTML = labOverview(r) + labPanel(r)
  box.querySelector('details').open = !!opened
}
function labPanel(r) {
  const s = r.summary
  const reason = (key, title) => {
    const a = r.rows.find((x) => x.score != null && x.source && x[key].length)
    return a
      ? '<p>' +
          title +
          ' · ' +
          a.name +
          ' / ' +
          a[key][0] +
          ' · ' +
          sourceLink(a.source, clockCN(a.published)) +
          '</p>'
      : ''
  }
  return `<details><summary>八模型 · 覆盖 ${fmt(s.coverage * 100)}% · ${s.conflict ? '方向分歧' : '查看依据'}</summary>
 <small>AlphaValue 规则推演 · ${r.version} · 买 / 中性 / 卖 / 证据不足　${s.votes.join(' / ')}</small>
 <p>${s.gap ? esc(s.gap[0] + ' 与 ' + s.gap[1] + ' 相差 ' + fmt(s.gap[2]) + ' 分') : '可比模型不足'}</p>
 ${reason('support', '支持')}${reason('against', '反对')}
 ${r.margin == null ? '' : '<p>实验安全边际 ' + fmt(r.margin) + '%，跨越 15% 时重新核对价格条件。覆盖不足 65% 暂停综合判断。</p>'}
 ${r.rows
   .map(
     (
       a,
       i,
     ) => `<details><summary>${a.name} · ${a.term} · ${a.score == null ? '—' : fmt(a.score)} · ${a.direction}</summary>
 <p>原权重 ${a.weight}% · 有效 ${fmt(s.effective[i] * 100)}% · 覆盖 ${fmt(a.coverage * 100)}%</p>
 <small>${esc(a.reason || a.invalid)} · ${a.source ? sourceLink(a.source, '数据来源') : '缺来源'} · ${clockCN(a.published)} 北京</small>
 ${a.parts.map((p) => '<p>' + p.name + '　' + (p.value == null ? '—' : fmt(p.value)) + ' 分 · ' + p.weight + '% → ' + fmt(p.effective * 100) + '%</p>').join('')}
 </details>`,
   )
   .join('')}</details>`
}
