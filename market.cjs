const fs = require('node:fs'),
  { execFileSync } = require('node:child_process')
const { field } = require('./news.cjs')
const now = Date.now(),
  stamp = new Date(now).toISOString(),
  day = new Date(now + 28800000).toISOString().slice(0, 10),
  D = 86400000
const valid = (d) =>
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().slice(0, 10) === d &&
  d <= day
const load = (p, f) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p)) : f)
function save(path, x) {
  fs.writeFileSync(path + '.tmp', JSON.stringify(x))
  fs.renameSync(path + '.tmp', path)
}
const status = load('.cache/status.json', {}),
  stats = {}
const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
function get(url, key, hours, parse) {
  const host = new URL(url).host,
    s = (stats[host] ??= { requests: 0, bytes: 0, hits: 0, errors: 0, success: 0 })
  const denied = (status.denied ??= {})
  if (denied[host]) {
    s.errors++
    throw Error('访问受限 ' + host)
  }
  const path = '.cache/' + key + '.json',
    prev = load(path, {})
  if (prev.url === url && now - prev.checked < hours * 3600000 && !process.argv.includes('--force')) {
    s.hits++
    return prev.data
  }
  for (let i = 0; i < 3; i++) {
    try {
      s.requests++
      const meta = execFileSync(
        'curl',
        [
          '-sSfL',
          '--compressed',
          '--max-time',
          '9',
          '--max-filesize',
          '32000000',
          '-A',
          host === 'data.sec.gov'
            ? 'AlphaValue research ' + process.env.AV_SEC_CONTACT
            : 'AlphaValue research https://github.com/sakura2018gg-stack/AlphaValue',
          '-o',
          '.cache/body',
          '-w',
          '%{http_code} %{size_download} %header{etag}',
          ...(prev.etag && prev.url === url ? ['-H', 'If-None-Match: ' + prev.etag] : []),
          url,
        ],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
      )
      const [code, size, etag] = meta.split(' ')
      s.bytes += +size
      if (code === '304') {
        s.hits++
        save(path, { ...prev, checked: now })
        return prev.data
      }
      const data = parse(fs.readFileSync('.cache/body', 'utf8'))
      if (!data?.length) throw Error('空数据')
      s.success++
      save(path, { url, checked: now, data, etag })
      return data
    } catch (e) {
      if (/403|401/.test(e.message)) {
        denied[host] = true
        save('.cache/status.json', status)
      }
      s.errors++
      if (i === 2 || /403|404|401/.test(e.message)) {
        console.warn(host, key, e.status || e.message)
        throw Error(host)
      }
      pause(500 * 2 ** i)
    }
  }
}
const topics = [
  [/bank run|systemic crisis|systemic risk|银行挤兑|系统性危机/i, '金融系统风险', '金融风险'],
  [/FOMC statement/i, '美联储发布议息声明', '货币政策'],
  [/economic projections/i, '美联储发布经济预测', '宏观经济'],
  [/discount rate meetings/i, '美联储公布贴现率会议纪要', '货币政策'],
  [/minutes of the federal open/i, '美联储公布议息会议纪要', '货币政策'],
  [/capital requirement|regulatory capital/i, '美国银行资本监管动态', '金融风险'],
  [/inflation|GDP|payroll|CPI|就业|通胀/i, '通胀与增长数据', '宏观经济'],
  [/tariff|sanction|trade war|关税|出口管制/i, '贸易与制裁动态', '国际贸易'],
  [/interest rate|monetary policy|降息|加息|降准/i, '利率政策动态', '货币政策'],
  [/oil prices|crude oil|conflict|原油/i, '能源供应与地缘风险', '地缘政治'],
  [/bond yields|treasury yields|liquidity/i, '债市与流动性', '全球流动性'],
  [
    /earnings|guidance|buyback|acquisition|merger|price target|CEO|revenue|财报|业绩|回购|并购|减持|处罚|订单|目标价/i,
    '公司经营动态',
    '公司事件',
  ],
  [
    /AI capex|artificial intelligence|bitcoin|crypto|electric vehicle|optical|PCB|光通信|新能源|比特币|数据中心/i,
    '行业动态',
    '产业趋势',
  ],
  [/semiconductor|chip export|半导体/i, '芯片产业动态', '产业政策'],
]
function rss(raw, source) {
  const out = []
  for (const [item] of raw.matchAll(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi)) {
    const read = (k) =>
      field(item, k)
        .replace(/<[^>]*>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    const title = read('title'),
      published = read('pubDate'),
      time = Date.parse(published),
      topic = topics.find((x) => x[0].test(title))
    if (
      !topic ||
      /rumor|could you|you should|传闻|暴富/i.test(title) ||
      !(time <= now && time > now - 60 * D)
    )
      continue
    let link
    try {
      link = new URL(read('link'))
    } catch {
      continue
    }
    if (link.protocol !== 'https:' || (source === '美联储' && link.hostname !== 'www.federalreserve.gov'))
      continue
    for (const k of [...link.searchParams.keys()]) if (/^utm_|^ref$/.test(k)) link.searchParams.delete(k)
    link.hash = ''
    const desc = read('description')
    const translation =
      source === '美联储' &&
      [
        [
          /^Federal Reserve Board announces that its additional capital requirement for the largest and most complex banks will be maintained at 2026 levels through December 31, 2027/,
          '美联储宣布大型复杂银行的额外资本要求维持在 2026 年水平至 2027 年底',
        ],
        [
          /^Agencies issue final rules to modernize the regulatory capital framework/,
          '美国监管机构发布资本监管框架改革最终规则',
        ],
        [/^Federal Reserve issues FOMC statement$/, '美联储发布联邦公开市场委员会声明'],
        [
          /^Federal Reserve Board and Federal Open Market Committee release economic projections/,
          '美联储理事会与联邦公开市场委员会公布经济预测',
        ],
        [/^Minutes of the Board/, '美联储公布理事会贴现率会议纪要'],
        [/^Minutes of the Federal Open Market Committee/, '美联储公布联邦公开市场委员会会议纪要'],
      ].find(([re]) => re.test(title))?.[1]
    out.push({
      source,
      title,
      zh: translation || (/[\u4e00-\u9fff]/.test(title) ? title : topic[1]),
      category: topic[2],
      published,
      time,
      url: link.href,
      summary: desc !== title ? desc.slice(0, 480) : '',
      fetched: stamp,
    })
  }
  return out
}
function group(rows) {
  const groups = []
  for (const r of [...new Map(rows.map((r) => [r.url, r])).values()].sort((a, b) => b.time - a.time)) {
    if (now - r.time > 60 * D) continue
    const words = (a) =>
      new Set(
        a.title
          .toLowerCase()
          .replace(/英伟达|nvda/g, ' nvidia ')
          .replace(/美联储|federal reserve/g, ' fed ')
          .replace(/降息|cuts rates/g, ' rate cut ')
          .replace(/回购|share repurchase/g, ' buyback ')
          .replace(/财报/g, ' earnings ')
          .match(/[a-z0-9.]+|[\u4e00-\u9fff]/g),
      )
    const x = words(r)
    const g = groups.find(([a]) => {
      if (a.time - r.time > D || r.category !== a.category) return false
      const y = words(a)
      if (!x.size || !y.size) return false
      const numbers = (z) =>
        [...z]
          .filter((w) => /^\d/.test(w))
          .sort()
          .join(',')
      if (numbers(x) && numbers(y) && numbers(x) !== numbers(y)) return false
      return [...x].filter((w) => y.has(w)).length / Math.max(x.size, y.size) >= 0.78
    })
    if (g) g.push(r)
    else groups.push([r])
  }
  return groups.slice(0, 120)
}
function bars(raw, t, cut) {
  const d = JSON.parse(raw).data
  if (d?.code !== t) throw Error('证券不符')
  return d.klines.flatMap((line) => {
    const [time, ...n] = line.split(','),
      [open, close, high, low, volume] = n.map(Number)
    if (
      !valid(time) ||
      time > cut ||
      n.some((x) => !x.trim()) ||
      ![open, close, high, low, volume].every(Number.isFinite) ||
      low <= 0 ||
      low > Math.min(open, close) ||
      high < Math.max(open, close) ||
      volume < 0
    )
      return []
    return [{ time, open, close, high, low, volume }]
  })
}
function financial(raw, t) {
  const cn = /^\d{6}$/.test(t),
    hk = /^\d{5}$/.test(t)
  return JSON.parse(raw).result.data.flatMap((r) => {
    const end = (r.REPORTDATE || r.REPORT_DATE || '').slice(0, 10),
      start = cn ? end.slice(0, 4) + '-01-01' : r.START_DATE?.slice(0, 10),
      filed = r.NOTICE_DATE?.slice(0, 10)
    const unit = cn ? 'CNY' : r.CURRENCY_ABBR || '币种待核'
    const rev = cn ? r.TOTAL_OPERATE_INCOME : r.OPERATE_INCOME,
      net = cn ? r.PARENT_NETPROFIT : hk ? r.HOLDER_PROFIT : r.PARENT_HOLDER_NETPROFIT
    if (
      r.SECURITY_CODE !== t ||
      !valid(start) ||
      !valid(end) ||
      end <= start ||
      ((!hk || filed) && (!valid(filed) || filed < end)) ||
      !Number.isFinite(rev) ||
      !Number.isFinite(net)
    )
      return []
    const span = (Date.parse(end) - Date.parse(start)) / D
    const eps = cn ? r.BASIC_EPS : r.DILUTED_EPS
    return [
      {
        start,
        end,
        filed,
        unit,
        kind: span > 350 && span < 380 ? 'FY' : span > 75 && span < 105 ? 'Q' : 'YTD',
        revenue: rev / 1e6,
        net: net / 1e6,
        eps: Number.isFinite(eps) ? eps : null,
      },
    ]
  })
}
function merge(a, b, key) {
  return [...new Map([...a, ...b].map((x) => [x[key], x])).values()].sort((x, y) =>
    x[key].localeCompare(y[key]),
  )
}
function quoteBatch(list, market) {
  const { parseQuotes, codeFor } = require('./quotes.cjs')
  if (process.env.AV_WORKER) return load('private/worker.json', {}).quotes || {}
  const codes = list.map(codeFor)
  const url = 'https://qt.gtimg.cn/q=' + codes.join(',')
  try {
    const rows = get(url, 'daily-' + market, 6, (s) =>
      s.split('\n').flatMap((line) => {
        const code = line.split('=')[0].slice(2)
        if (!codes.includes(code)) return []
        try {
          return Object.entries(parseQuotes(line, [code], day))
        } catch {
          return []
        }
      }),
    )
    return Object.fromEntries(rows)
  } catch {
    return {}
  }
}
function closeCutoff(market, at) {
  const us = market === 'us'
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: us ? 'America/New_York' : 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  )
  const local = parts.year + '-' + parts.month + '-' + parts.day
  return +parts.hour < 17 ? new Date(Date.parse(local) - D).toISOString().slice(0, 10) : local
}
function stock(t, market, q, financialOnly = false) {
  const path = 'data/' + t + '.json',
    d = load(path, { symbol: t, bars: [], reports: [] })
  const cn = /^\d{6}$/.test(t),
    hk = /^\d{5}$/.test(t)
  const sec =
    (cn
      ? t.startsWith('6')
        ? 1
        : 0
      : hk
        ? 116
        : ['V', 'ABBV', 'GLW', 'MDT', 'DELL'].includes(t)
          ? 106
          : 105) +
    '.' +
    t
  const last = d.bars.at(-1)?.time
  const beg = last
    ? new Date(Date.parse(last) - 7 * D).toISOString().slice(0, 10).replaceAll('-', '')
    : '19900101'
  const cut = closeCutoff(market, now)
  const url =
    'https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=' +
    sec +
    '&fields1=f1,f2,f3,f4,f5,f6&fields2=f51,f52,f53,f54,f55,f56&klt=101&fqt=0&beg=' +
    beg +
    '&end=' +
    cut.replaceAll('-', '') +
    '&lmt=1500'
  if (
    q &&
    valid(q.date) &&
    q.date <= cut &&
    [q.open, q.low, q.high, q.p].every((v) => Number.isFinite(v) && v > 0) &&
    Number.isFinite(q.shares) &&
    q.shares > 0
  ) {
    d.daily = merge(
      d.daily || [],
      [{ time: q.date, open: q.open, close: q.p, low: q.low, high: q.high, volume: q.shares }],
      'time',
    )
    d.dailySource = q.url
  }
  if (!financialOnly)
    try {
      const rows = get(url, t + '-bars', 18, (s) => bars(s, t, cut))
      if (last && rows.at(-1).time < last) throw Error('历史倒退')
      d.bars = merge(d.bars, rows, 'time')
      d.source = url
      d.checked = new Date(load('.cache/' + t + '-bars.json').checked).toISOString()
      d.failed = false
    } catch {
      d.failed = true
    }
  let src = require('./bootstrap.json').reports[t]?.source?.replace('pageSize=16', 'pageSize=48')
  if (!src && cn)
    src = require('./bootstrap.json')
      .reports['300395'].source.replace('300395', t)
      .replace('pageSize=16', 'pageSize=48')
  if (!src && hk)
    src = require('./bootstrap.json')
      .reports['01810'].source.replace('01810', t)
      .replace('pageSize=16', 'pageSize=48')
  if (!src && ['AAPL', 'MRVL'].includes(t))
    src = require('./bootstrap.json')
      .reports.META.source.replace('META', t)
      .replace('pageSize=16', 'pageSize=48')
  if (src && t !== 'IBIT')
    try {
      const rows = get(src, t + '-reports', 2.9, (s) => financial(s, t))
      d.reports = merge(
        d.reports.map((x) => ({ ...x, period: x.end + x.kind })),
        rows.map((x) => ({ ...x, period: x.end + x.kind })),
        'period',
      )
      d.finSource = src
      d.finChecked = new Date(load('.cache/' + t + '-reports.json').checked).toISOString()
      d.finFailed = false
    } catch {
      d.finFailed = true
    }
  d.currency = cn ? 'CNY' : hk ? 'HKD' : 'USD'
  const edgar = require('./sec.cjs'),
    secURL = edgar.source(t)
  if (secURL && process.env.AV_SEC_CONTACT)
    try {
      const rows = get(secURL, t + '-sec', 2.9, (s) => edgar.parse(s, t, day))
      d.sec = rows
      d.secSource = secURL
      d.secAt = new Date(load('.cache/' + t + '-sec.json').checked).toISOString()
      d.secFailed = false
    } catch {
      d.secFailed = true
    }
  const file = 'private/' + t + '.json'
  if (fs.existsSync(file) && !process.env.GITHUB_ACTIONS)
    try {
      const input = load(file, {})
      if (input.symbol !== t || input.currency !== d.currency) throw Error('币种或代码不匹配')
      if (Array.isArray(input.ratings)) {
        d.ratings = input.ratings
        d.ratingAt = stamp
      }
      if (input.basis === 'raw' && input.session === 'regular' && /^https:\/\//.test(input.source)) {
        if (Array.isArray(input.bars)) {
          const rows = input.bars.map(({ time, open, high, low, close, volume }) => ({
            time,
            open,
            high,
            low,
            close,
            volume,
          }))
          if (
            rows.length &&
            rows.every(
              (r) =>
                valid(r.time) &&
                r.time <= cut &&
                [r.open, r.close, r.low, r.high, r.volume].every(Number.isFinite) &&
                r.low > 0 &&
                r.low <= Math.min(r.open, r.close) &&
                r.high >= Math.max(r.open, r.close) &&
                r.volume >= 0,
            )
          ) {
            d.imported = merge([], rows, 'time')
            d.importSource = input.source
            d.importAt = stamp
          }
        }
        if (Array.isArray(input.intraday)) {
          const tz = market === 'us' ? 'America/New_York' : 'Asia/Shanghai'
          const calendar = new Intl.DateTimeFormat('en-CA', {
            timeZone: tz,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
          })
          const data = input.intraday.map(({ time, value }) => ({ time, value }))
          if (
            data.length > 1 &&
            data.every(
              (r, i) =>
                Number.isSafeInteger(r.time) &&
                r.time > 0 &&
                r.time <= now / 1000 &&
                r.value > 0 &&
                Number.isFinite(r.value) &&
                (!i || r.time > data[i - 1].time) &&
                calendar.format(r.time * 1000) === input.date,
            )
          ) {
            save('data/' + t + '-minutes.json', { symbol: t, date: input.date, source: input.source, data })
            d.minutes = input.date
          }
        }
      }
    } catch {
      console.warn(t, '授权数据文件无效')
    }
  save(path, d)
}
function run() {
  for (const p of ['.cache', 'data']) fs.mkdirSync(p, { recursive: true })
  const file = 'data/market.json',
    m = load(file, { version: 2, news: [], vix: [] })
  const mode = process.argv[2] || 'all'
  if (['all', 'us', 'pulse'].includes(mode)) {
    const source = 'https://raw.githubusercontent.com/datasets/finance-vix/main/data/vix-daily.csv'
    try {
      const rows = get(source, 'vix', 20, (s) =>
        s
          .split(/\r?\n/)
          .map((l) => l.split(','))
          .filter((a) => valid(a[0]) && a[4] > 0 && Number.isFinite(+a[4]))
          .map((a) => [a[0], +a[4]]),
      )
      m.vix = merge(m.vix, rows, 0).slice(-800)
      m.vixSource = source
      m.vixAt = new Date(load('.cache/vix.json').checked).toISOString()
      m.vixFailed = false
    } catch {
      m.vixFailed = true
    }
  }
  if (['all', 'news', 'pulse'].includes(mode)) {
    let ok = 0
    const feeds = [
      ['美联储', 'https://www.federalreserve.gov/feeds/press_all.xml'],
      ['CNBC', 'https://www.cnbc.com/id/100003114/device/rss/rss.html'],
    ]
    if (process.env.AV_MORE_RSS === '1')
      feeds.push(
        ['MarketWatch', 'https://feeds.content.dowjones.io/public/rss/mw_topstories'],
        ['Yahoo Finance', 'https://finance.yahoo.com/news/rssindex'],
        ['SEC', 'https://www.sec.gov/news/pressreleases.rss'],
        ['BLS', 'https://www.bls.gov/feed/news_release/cpi.rss'],
      )
    m.feedCount = feeds.length
    for (const [name, url] of feeds) {
      try {
        const data = get(url, name + '-v2', 0.85, (s) => rss(s, name))
        m.news = group([
          ...m.news.flat(),
          ...data.map((r) => ({
            ...m.news.flat().find((e) => e.url === r.url && e.title === r.title),
            ...r,
            updated:
              m.news
                .flat()
                .find((e) => e.url === r.url && e.title === r.title && (e.summary === r.summary || e.body))
                ?.updated || stamp,
            priorTitle:
              m.news.flat().find((e) => e.url === r.url && e.title !== r.title)?.title ||
              m.news.flat().find((e) => e.url === r.url)?.priorTitle,
          })),
        ])
        ok++
        m.newsAt = new Date(load('.cache/' + name + '-v2.json').checked).toISOString()
      } catch {}
    }
    m.sources = ok
  }
  for (const group of m.news)
    for (const event of group) {
      if (event.body)
        event.body = event.body.replace(
          /^[\s\S]*?(?=The Committee decided to |Recent indicators suggest |Available indicators suggest )/,
          '',
        )
      if (event.translation) event.summary = event.translation
      if (event.source === '美联储' && !event.body && /FOMC statement/i.test(event.title)) {
        try {
          const [body] = get(event.url, 'fed-' + event.time, 24 * 60, (s) => {
            const e = { url: event.url }
            require('./reader.cjs').federal(e, () => s)
            return e.body
              ? [
                  {
                    body: e.body
                      .replace(
                        /^[\s\S]*?(?=The Committee decided to |Recent indicators suggest |Available indicators suggest )/,
                        '',
                      )
                      .slice(0, 920),
                    summary: e.summary,
                  },
                ]
              : []
          })
          Object.assign(event, body)
          event.translation = body.summary
        } catch {}
      }
    }
  const list = [
    ...new Set([...Object.keys(require('./pool.cjs').groups), '002281', '00700', 'MRVL', 'AAPL', 'IBIT']),
  ]
  if (['us', 'all', 'ratings'].includes(mode) && process.env.AV_RATINGS_URL) {
    try {
      const endpoint = new URL(process.env.AV_RATINGS_URL)
      if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || endpoint.search)
        throw Error('评级源须为不带凭证的 HTTPS 地址')
      const rows = get(endpoint.href, 'ratings', 5.8, (s) => {
        const items = JSON.parse(s)
        if (!Array.isArray(items)) throw Error('评级格式不符')
        return items.filter(
          (x) =>
            list.includes(x.symbol) &&
            x.firm &&
            x.sameBasis === true &&
            valid(x.date) &&
            Number.isFinite(x.target) &&
            x.target > 0 &&
            /^https:\/\//.test(x.url),
        )
      })
      for (const t of list) {
        const path = 'data/' + t + '.json',
          d = load(path, { symbol: t, bars: [], reports: [] })
        const items = rows.filter((x) => x.symbol === t)
        if (!items.length) continue
        d.ratings = items
        d.ratingAt = new Date(load('.cache/ratings.json').checked).toISOString()
        save(path, d)
      }
    } catch {
      console.warn('机构数据更新失败，沿用上次有效记录')
    }
  }
  if (mode === 'notices') {
    const feed = load('data/disclosures.json', {})
    for (const t of Object.keys(require('./pool.cjs').groups)) {
      if (!/^\d/.test(t) && !process.env.AV_SEC_CONTACT) continue
      try {
        feed[t] = require('./archive.cjs').scan(
          t,
          day,
          feed[t],
          (u) => get(u, t + '-notice', 0.48, (raw) => [JSON.parse(raw)])[0],
        )
        pause(250)
      } catch {}
    }
    save('data/disclosures.json', feed)
  }
  const batch = {}
  for (const region of ['us', 'asia']) {
    const tickers = list.filter(
      (t) => (/^\d/.test(t) ? 'asia' : 'us') === region && (mode === 'all' || mode === region || mode === t),
    )
    if (tickers.length) Object.assign(batch, quoteBatch(tickers, region + '-' + tickers.length))
  }
  for (const t of list) {
    const market = /^\d/.test(t) ? 'asia' : 'us'
    if (mode === 'all' || mode === market || mode === t || mode === 'reports') {
      stock(t, market, batch[t], mode === 'reports')
      pause(250)
    }
  }
  const total = (status[day] ??= {})
  for (const [host, row] of Object.entries(stats)) {
    const a = (total[host] ??= {})
    for (const [k, v] of Object.entries(row)) a[k] = (a[k] || 0) + v
  }
  m.stats = total
  m.day = day
  save(file, m)
  save('.cache/status.json', status)
  console.log(JSON.stringify(stats))
}
if (require.main === module) run()
module.exports = { closeCutoff, financial, bars, rss, group, merge }
