const companies22 = {
  GOOG: 'Google|Alphabet|谷歌|Gemini',
  NVDA: 'Nvidia|英伟达|Blackwell',
  MSFT: 'Microsoft|微软|Azure',
  META: 'Meta|Facebook|Instagram|WhatsApp|脸书',
  AMZN: 'Amazon|AWS|亚马逊',
  AVGO: 'Broadcom|博通',
  MU: 'Micron|美光',
  STX: 'Seagate|希捷',
  SKHY: 'SK Hynix|海力士',
  MDT: 'Medtronic',
  GLW: 'Corning',
  ABBV: 'AbbVie',
  ALAB: 'Astera Labs',
  MRVL: 'Marvell',
  AAPL: 'Apple|苹果公司|iPhone',
  IBIT: 'iShares Bitcoin Trust',
  '00700': '腾讯|Tencent|微信',
  '01810': 'Xiaomi|小米',
  '002594': 'BYD',
  300308: 'Zhongji Innolight',
  300502: 'Eoptolink',
  300476: 'Victory Giant',
  600036: 'China Merchants Bank',
  601899: 'Zijin',
  '000333': 'Midea',
  300866: 'Anker',
}
const sectors22 = [
  ['半导体', /semiconductor|chips?\b|GPU|半导体|芯片/i, 'NVDA AVGO MU SKHY ASML ALAB MRVL CRDO'],
  ['光通信', /optical|光通信|光模块/i, '300308 300502 002281 GLW'],
  ['PCB', /PCB|印制电路板|覆铜板/i, '300476 600183'],
  ['数字平台', /AI capex|data cent(?:er|re)|数据中心|AI资本开支/i, 'GOOG AMZN META MSFT DELL NVDA'],
  ['汽车', /electric vehicles?|新能源车|电动汽车/i, '002594 01810'],
  ['消费电子', /smartphone|消费电子|智能手机/i, '01810 AAPL 300866'],
  ['加密资产', /bitcoin|crypto|比特币/i, 'IBIT'],
]
const weights22 = { impact: 30, relation: 25, source: 20, surprise: 15, fresh: 10 }
function rankNews(g) {
  const r = g[0],
    text = g.map((x) => x.title).join(' '),
    held = holdingCodes(),
    pool = [...new Set([...Object.keys(pack.quotes).filter((t) => !watch.hidden.includes(t)), ...held])]
  const direct = pool.filter((t) =>
    [t.length > 2 ? t : '', pack.quotes[t]?.name, ...(companies22[t] || '').split('|')].some(
      (w) =>
        w &&
        (/^[a-z0-9 .]+$/i.test(w)
          ? new RegExp('\\b' + w.replaceAll('.', '\\.') + '\\b', 'i').test(text)
          : text.includes(w)),
    ),
  )
  const sectors = sectors22.filter((x) => x[1].test(text)),
    indirect = pool.filter((t) => !direct.includes(t) && sectors.some((x) => x[2].split(' ').includes(t)))
  const linked = [...direct, ...indirect],
    risk = /bank run|systemic crisis|systemic risk|银行挤兑|系统性危机/i.test(text)
  const official = g.some((x) => x.source === '美联储'),
    big = risk || /FOMC statement|payroll|CPI|tariff|earnings|财报|加息|降息|关税/i.test(text)
  const w = weights22,
    age = Date.now() - r.time
  const score = Math.round(
    w.impact * (big ? 1 : 0.7) +
      w.relation *
        (direct.some((t) => held.includes(t))
          ? 1
          : direct.length
            ? 0.88
            : indirect.length
              ? 0.6
              : big
                ? 0.48
                : 0) +
      w.source * (official ? 1 : 0.7) +
      w.fresh * (age < 86400000 ? 1 : age < 7 * 86400000 ? 0.5 : 0),
  )
  const grade = score >= 90 ? 'S' : score >= 75 ? 'A' : score >= 60 ? 'B' : score >= 40 ? 'C' : 'D'
  const industry = [
    ...new Set([...sectors.map((x) => x[0]), ...direct.map((t) => profiles[t]?.[0]).filter(Boolean)]),
  ]
  const markets = [...new Set(linked.map((t) => ['沪深', '美股', '港股'][marketOf(t)]))]
  return {
    r,
    g,
    score,
    risk,
    grade,
    direct,
    indirect,
    linked,
    industry,
    markets: markets.length ? markets : [official ? '美股' : '全球'],
    type: direct.length ? '个股' : sectors.length ? '行业' : '宏观',
    impact: big ? '重大' : linked.length ? '较大' : '一般',
  }
}
let filter22 = { tab: '全球要闻', days: 1 }
function eventList(t) {
  const f = filter22
  return (pulse.news || [])
    .map((g, i) => ({ ...rankNews(g), i }))
    .filter((a) =>
      t
        ? a.linked.includes(t)
        : Date.now() - a.r.time < f.days * 86400000 &&
          (f.tab === '全球要闻' || (f.tab === '与我相关' ? a.linked : a.direct).length) &&
          (!f.grade ? a.grade !== 'D' || a.risk : a.grade === f.grade) &&
          (!f.source || a.g.some((x) => x.source === f.source)) &&
          ['markets', 'industry', 'linked'].every((k) => !f[k] || a[k].includes(f[k])),
    )
    .sort((a, b) => b.risk - a.risk || b.score - a.score || b.r.time - a.r.time)
    .slice(0, t ? 6 : f.days == 1 ? 10 : 120)
    .map((a) => newsLine(a.g, a.i))
    .join('')
}
function filters22() {
  const rows = (pulse.news || []).map(rankNews)
  const field = (k, title, opts) =>
    `<label>${title} <select onchange="filter22['${k}']=this.value;drawEvents()"><option value="">全部</option>${[...new Set(opts)].map((v) => '<option ' + (filter22[k] === v ? 'selected' : '') + '>' + esc(v) + '</option>').join('')}</select></label>`
  return `<div class="filters22">${['全球要闻', '与我相关', '个股动态'].map((k) => `<button aria-pressed="${filter22.tab === k}" onclick="filter22.tab=this.textContent;drawEvents(this)">${k}</button>`).join('')}</div><details><summary>筛选 · 北京时间</summary><div class="filters22">${field(
    'markets',
    '市场',
    rows.flatMap((x) => x.markets),
  )}${field(
    'industry',
    '行业',
    rows.flatMap((x) => x.industry),
  )}${field(
    'linked',
    '股票',
    rows.flatMap((x) => x.linked),
  )}${field('grade', '等级', ['S', 'A', 'B', 'C', 'D'])}${field(
    'source',
    '来源',
    rows.flatMap((x) => x.g.map((y) => y.source)),
  )}<select aria-label="时间范围" onchange="filter22.days=+this.value;drawEvents()">${[1, 7, 30, 60].map((v) => '<option value="' + v + '" ' + (filter22.days == v ? 'selected' : '') + '>' + v + ' 天</option>').join('')}</select></div></details><div id="events22">${eventList() || '<p>24 小时内暂无匹配事件，可展开筛选查看历史。</p>'}</div>`
}
function drawEvents(btn) {
  if (btn) for (const b of btn.parentNode.children) b.setAttribute('aria-pressed', b === btn)
  if ($('#events22')) $('#events22').innerHTML = eventList() || '<p>所选范围暂无事件</p>'
}
function explain22(g) {
  const a = rankNews(g)
  return `<p>${a.grade} · ${a.type} · ${a.impact} · ${esc(a.markets.join('、'))} · ${esc(a.industry.join('、') || '跨行业')}</p>
 <small>最近收录或更新 ${clockCN(a.r.updated || a.r.fetched || a.r.time)} 北京 · 预期差未知，计 0 分 · 等级只用于排序</small>
 <p>标题直接涉及 ${esc(a.direct.join('、') || '—')}　行业关联 ${esc(a.indirect.join('、') || '—')}</p>
 <p>关联持仓 ${privacy ? '已隐藏' : esc(a.linked.filter((t) => holdingCodes().includes(t)).join('、') || '—')} · 自选 ${esc(a.linked.filter((t) => watch.added.includes(t)).join('、') || '—')}</p>
 ${a.linked.length ? '<p>短期观察价格与成交量，中长期核对订单、毛利率及资本开支。行业需求变化可能影响收入，未验证具体供货关系。</p>' : ''}`
}
