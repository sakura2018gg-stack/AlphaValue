const AVMath = (() => {
  const day = 86400000,
    ma = [5, 10, 20, 50, 60, 120, 200, 250],
    avg = (a) => a.reduce((x, y) => x + y, 0) / a.length
  function aggregate(rows, period) {
    if (period === '日') return rows
    const result = []
    for (const b of rows) {
      const d = new Date(b.time)
      d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
      const id = period === '周' ? d.toISOString().slice(0, 10) : b.time.slice(0, 7)
      const a = result.at(-1)
      if (!a || a.id !== id) result.push({ ...b, id })
      else
        Object.assign(a, {
          time: b.time,
          close: b.close,
          high: Math.max(a.high, b.high),
          low: Math.min(a.low, b.low),
          volume: a.volume + b.volume,
        })
    }
    return result
  }
  function indicators(rows, closeOnly = false) {
    let fast, slow, signal
    const tr = [],
      out = []
    rows.forEach((b, i) => {
      const a = { ...b },
        prev = out.at(-1),
        price = b.close
      const ema = (v, p, n) => (p == null ? v : p + (2 * (v - p)) / (n + 1))
      fast = ema(price, fast, 12)
      slow = ema(price, slow, 26)
      const dif = fast - slow
      if (i >= 25) {
        a.dif = dif
        signal = ema(dif, signal, 9)
      }
      if (i >= 33) {
        a.dea = signal
        a.hist = 2 * (dif - signal)
      }
      for (const n of ma)
        if (i >= n - 1) a['MA' + n] = avg(rows.slice(i + 1 - n, i + 1).map((x) => x.close))
      if (!closeOnly)
        tr.push(Math.max(a.high, prev?.close ?? price) - Math.min(a.low, prev?.close ?? price))
      if (!closeOnly && i >= 13) a.atr = avg(tr.slice(-14))
      if (a.MA20) {
        const win = rows.slice(i - 19, i + 1)
        const sd = Math.sqrt(avg(win.map((x) => (x.close - a.MA20) ** 2)))
        a.upper = a.MA20 + 2 * sd
        a.lower = a.MA20 - 2 * sd
        a.width = (4 * sd) / a.MA20
        if (sd) a.pb = (price - a.lower) / (4 * sd)
        if (prev?.MA20 && prev.close <= prev.MA20 && price > a.MA20) a.cross = 1
        if (prev?.MA20 && prev.close >= prev.MA20 && price < a.MA20) a.cross = -1
      }
      if (!closeOnly && i >= 20) {
        const past = rows.slice(i - 20, i),
          v = avg(past.map((x) => x.volume))
        if (v) a.vol = b.volume / v
        if (price > Math.max(...past.map((x) => x.high))) a.breakout = 1
        if (price < Math.min(...past.map((x) => x.low))) a.breakout = -1
      }
      out.push(a)
    })
    return out
  }
  function divergence(rows) {
    const sample = rows.slice(-80)
    for (const sign of [1, -1]) {
      const pivots = []
      for (let i = 2; i < sample.length - 2; i++) {
        const b = sample[i]
        if (!Number.isFinite(b.dea)) continue
        if (
          sample
            .slice(i - 2, i + 3)
            .every((x, j) => j === 2 || (sign * (b.close - x.close) > 0 && sign * (b.dif - x.dif) > 0))
        )
          pivots.push(i)
      }
      const [a, b] = pivots.slice(-2)
      if (
        b - a >= 5 &&
        sample.length - b <= 8 &&
        sign * (sample[b].close - sample[a].close) > 0 &&
        sign * (sample[b].dif - sample[a].dif) < 0
      )
        return (sign > 0 ? '顶' : '底') + '背离候选 ' + sample[a].time + ' / ' + sample[b].time
    }
    return '无确认背离'
  }
  function levels(rows) {
    const a = rows.at(-1)
    if (!a?.atr || rows.length < 20) return []
    const tol = a.atr * 0.45,
      candidates = [],
      win = rows.slice(-250)
    const add = (v, label) => {
      if (v > 0) candidates.push({ v, label })
    }
    for (let i = 2; i < win.length - 2; i++) {
      const b = win[i],
        around = win.slice(i - 2, i + 3)
      if (around.every((x) => b.high >= x.high)) add(b.high, '前高')
      if (around.every((x) => b.low <= x.low)) add(b.low, '前低')
      if (b.breakout && b.vol > 1.5) add(b.close, '放量突破')
    }
    for (const key of ['MA20', 'MA60', 'MA120', 'MA250', 'upper', 'lower'])
      add(a[key], key === 'upper' ? '上轨' : key === 'lower' ? '下轨' : key)
    const groups = []
    for (const x of candidates.sort((x, y) => x.v - y.v)) {
      let g = groups.at(-1)
      if (!g || x.v - g.min > 2 * tol) {
        g = { min: x.v, values: [], labels: new Set() }
        groups.push(g)
      }
      g.values.push(x.v)
      g.labels.add(x.label)
    }
    const zones = groups
      .map((g) => {
        const v = avg(g.values),
          lo = v - tol,
          hi = v + tol
        let hits = 0,
          last = -5
        win.forEach((b, i) => {
          if (i - last > 2 && [b.high, b.low].some((x) => x >= lo && x <= hi)) {
            hits++
            last = i
          }
        })
        return {
          lo,
          hi,
          v,
          hits,
          labels: [...g.labels],
          strong: hits >= 3 && g.labels.size > 1,
          diff: v / a.close - 1,
        }
      })
      .sort((x, y) => Math.abs(x.diff) - Math.abs(y.diff))
    return ['S', 'R'].flatMap((k) => {
      const selected = []
      for (const z of zones)
        if (
          (k === 'S' ? z.hi < a.close : z.lo > a.close) &&
          selected.every((x) => Math.abs(x.v - z.v) > 2 * tol) &&
          selected.length < 3
        )
          selected.push({ ...z, id: k + (selected.length + 1) })
      return selected
    })
  }
  function ratings(rows, t, currency, date, days) {
    const clean = rows
      .filter(
        (r) =>
          r.symbol === t &&
          r.currency === currency &&
          r.sameBasis === true &&
          typeof r.firm === 'string' &&
          r.firm.trim() &&
          r.target > 0 &&
          Number.isFinite(r.target) &&
          /^https:\/\//.test(r.url) &&
          /^\d{4}-\d\d-\d\d$/.test(r.date) &&
          Date.parse(r.date) <= Date.parse(date) &&
          new Date(r.date).toISOString().startsWith(r.date),
      )
      .sort((a, b) => b.date.localeCompare(a.date))
    const used = new Map()
    for (const r of clean) {
      const k = String(r.firmId || r.firm)
        .toLowerCase()
        .trim()
      if (!used.has(k) && Date.parse(date) - Date.parse(r.date) <= days * day) used.set(k, r)
    }
    const samples = [...used.values()],
      v = samples.map((x) => x.target).sort((a, b) => a - b)
    return {
      clean,
      samples,
      min: v[0],
      max: v.at(-1),
      mean: v.length ? avg(v) : null,
      median: v.length ? (v[Math.floor(v.length / 2)] + v[Math.floor((v.length - 1) / 2)]) / 2 : null,
    }
  }
  function periods(rows, kind) {
    const q = rows.filter((x) => x.kind === 'Q')
    if (kind !== 'TTM') return rows.filter((x) => x.kind === kind)
    return q.flatMap((r, i) => {
      const p = q.slice(i - 3, i + 1)
      if (
        i < 3 ||
        r.unit === '币种待核' ||
        !p.every(
          (x, k) => x.unit === r.unit && (!k || Date.parse(x.start) - Date.parse(p[k - 1].end) === day),
        )
      )
        return []
      return [
        {
          ...r,
          kind,
          start: p[0].start,
          revenue: p.reduce((s, x) => s + x.revenue, 0),
          net: p.reduce((s, x) => s + x.net, 0),
          eps: null,
        },
      ]
    })
  }
  return { aggregate, indicators, levels, ma, ratings, periods, divergence }
})()
if (typeof module !== 'undefined') module.exports = AVMath
