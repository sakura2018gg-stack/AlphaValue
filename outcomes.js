const Outcomes = (() => {
  const horizons = [30, 90, 180, 365],
    date = (n) => new Date(n).toISOString().slice(0, 10)
  function measure(input, h) {
    const { start, asof, market, currency, calendar, rows, delisted, basis, benchmark, feeBps = 0 } = input
    if (!horizons.includes(h) || !Number.isFinite(feeBps) || feeBps < 0 || feeBps > 10000)
      throw Error('期限或成本参数无效')
    const due = date(Date.parse(start) + h * 86400000)
    const tag = { market, currency, basis, benchmark, h, due, feeBps }
    const stop = (status) => ({ ...tag, status })
    if (due > asof) return stop('未到期')
    if (delisted && delisted <= due) return stop('退市待核')
    if (!['raw', 'totalReturn'].includes(basis) || !currency || !calendar?.[start])
      return stop('口径或日历缺失')
    const index = new Map(rows.filter((r) => r.day <= asof && r.day >= start).map((r) => [r.day, r]))
    const days = Object.keys(calendar)
      .filter((k) => calendar[k] && k >= start && k <= asof)
      .sort()
    let peak = 0,
      drawdown = 0,
      base
    for (const day of days) {
      if (delisted && day >= delisted) return stop('退市待核')
      const r = index.get(day)
      if (r?.suspended && day !== start) continue
      if (
        !r ||
        r.suspended ||
        !Number.isFinite(r.close) ||
        r.close <= 0 ||
        r.currency !== currency ||
        r.basis !== basis
      )
        return stop('缺失')
      if (basis === 'raw' && r.split) return stop('拆股待复权')
      base ??= r
      peak = Math.max(peak, r.close)
      drawdown = Math.min(drawdown, r.close / peak - 1)
      if (day >= due) {
        const gain = r.close / base.close - 1 - feeBps / 10000
        const comparable =
          benchmark &&
          [base, r].every((v) => v.benchmark === benchmark && Number.isFinite(v.index) && v.index > 0)
        return {
          ...tag,
          status: '已到期',
          end: day,
          gain,
          drawdown,
          excess: comparable ? gain - (r.index / base.index - 1) : null,
        }
      }
    }
    return stop('等待有效交易日')
  }
  function median(values) {
    const a = values.filter(Number.isFinite).sort((a, b) => a - b)
    return a.length ? (a[Math.floor(a.length / 2)] + a[Math.floor((a.length - 1) / 2)]) / 2 : null
  }
  function compare(samples) {
    const groups = new Map()
    for (const { snapshot, input } of samples) {
      const e = snapshot.experiment
      if (
        !e ||
        snapshot.revision !== 1 ||
        snapshot.date > input.asof ||
        snapshot.cutoff >= Date.parse(input.asof) + 86400000
      )
        continue
      for (const h of horizons) {
        const result = measure(input, h)
        for (const m of [...e.rows, { name: '综合', direction: e.decision }]) {
          const key = [
            e.version,
            input.market,
            input.currency,
            input.basis,
            input.benchmark || '无基准',
            h,
            m.name,
            m.direction,
          ].join(' · ')
          if (!groups.has(key)) groups.set(key, [])
          groups.get(key).push(result)
        }
      }
    }
    return [...groups].map(([key, a]) => {
      const done = a.filter((r) => r.status === '已到期'),
        pending = a.filter((r) => r.status === '未到期').length
      return {
        key,
        total: a.length,
        mature: done.length,
        pending,
        missing: a.length - done.length - pending,
        gain: median(done.map((r) => r.gain)),
        excess: median(done.map((r) => r.excess)),
        drawdown: median(done.map((r) => r.drawdown)),
      }
    })
  }
  function afterFill(fill, bars, calendar, asof) {
    const rows = bars
      .filter((b) => b.time >= fill.day)
      .map((b) => ({
        day: b.time,
        close: b.time === fill.day ? Number(fill.price) : b.close,
        currency: fill.currency,
        basis: 'raw',
      }))
    return horizons.map((h) =>
      measure(
        { market: fill.market, calendar, rows, start: fill.day, asof, currency: fill.currency, basis: 'raw' },
        h,
      ),
    )
  }
  return { measure, horizons, compare, median, afterFill }
})()
if (typeof module !== 'undefined') module.exports = Outcomes
