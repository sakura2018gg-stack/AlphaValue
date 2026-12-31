const AVLab = (() => {
  const version = '3.8.1-exp2',
    finite = Number.isFinite
  const names = [
    '深度价值',
    '企业质量',
    '合理价格成长',
    '长期成长',
    '现金流折现',
    '技术趋势',
    '宏观周期',
    '机构预期',
  ]
  const weights = [10, 20, 20, 15, 15, 10, 5, 5]
  const term = ['长期', '长期', '中期', '长期', '长期', '短期', '中期', '中期']
  const scale = (x, l, h) =>
    finite(x) && l !== h ? Math.max(0, Math.min(100, ((x - l) * 100) / (h - l))) : null
  const ratio = (a, b) => (finite(a) && finite(b) && b > 0 ? a / b : null)
  function known(item, at, max = 365) {
    if (!item || !item.source) return false
    const stamp = Date.parse(item.published)
    return finite(stamp) && stamp <= at && at - stamp <= max * 86400000
  }
  function model(i, input, parts, reason = '', block = false) {
    parts = parts.map(([k, w, v]) => [k, w, finite(v) && v >= 0 && v <= 100 ? v : null])
    const total = parts.reduce((a, p) => a + p[1], 0),
      used = parts.filter((p) => finite(p[2])).reduce((a, p) => a + p[1], 0)
    const coverage = total ? used / total : 0
    const score = reason || coverage < 0.6 ? null : parts.reduce((a, p) => a + p[1] * (p[2] ?? 0), 0) / used
    const direction =
      score == null || block ? '证据不足' : score >= 70 ? '偏买入' : score <= 35 ? '偏卖出' : '中性'
    return {
      version,
      name: names[i],
      term: term[i],
      weight: weights[i],
      score,
      direction,
      coverage,
      reason: reason || (score == null ? '覆盖不足' : block ? '价格约束未通过' : ''),
      source: input?.source ?? null,
      published: input?.published ?? null,
      parts: parts.map(([name, weight, value]) => ({
        name,
        weight,
        value: value ?? null,
        effective: finite(value) ? weight / used : 0,
      })),
      support: parts.filter((p) => p[2] >= 70).map((p) => p[0]),
      against: parts.filter((p) => finite(p[2]) && p[2] <= 35).map((p) => p[0]),
      invalid: '数据过期、口径变更或覆盖不足时重新核验',
    }
  }

  function dcf({ fcfePerShare: f, discount: r, terminal: g, growth: h }, p) {
    if (![f, r, g, h].every(finite) || f <= 0 || r <= 0 || r <= g || g <= -1 || h < -0.5 || h > 0.5)
      return { error: '缺每股股权现金流或折现假设无效' }
    const pv = (rate, cost = r) => {
      let sum = 0,
        v = f
      for (let i = 1; i <= 5; i++) {
        v *= (1 + rate) / (1 + cost)
        sum += v
      }
      return sum + (v * (1 + g)) / (cost - g)
    }
    let a = -0.5,
      b = 0.5,
      implied = '区间无解'
    if (p && pv(a) <= p && pv(b) >= p) {
      for (let i = 0; i < 55; i++) {
        const mid = (a + b) / 2
        if (pv(mid) < p) a = mid
        else b = mid
      }
      implied = (a + b) / 2
    }
    return { low: pv(h - 0.03), base: pv(h), high: pv(h + 0.03), stress: pv(h, r + 0.01), implied }
  }

  function combine(rows) {
    const applicable = rows.filter((r) => !r.reason?.endsWith('不适用') || r.reason.startsWith('常规'))
    const valid = applicable.filter((r) => finite(r.score) && r.weight > 0)
    const sum = (a) => a.reduce((s, r) => s + r.weight, 0)
    const used = sum(valid),
      coverage = sum(applicable) ? used / sum(applicable) : 0
    const votes = ['偏买入', '中性', '偏卖出', '证据不足'].map(
      (k) => rows.filter((r) => r.direction === k).length,
    )
    const contributions = rows.map((r) => (valid.includes(r) ? (r.score * r.weight) / used : null))
    const ranked = valid.slice().sort((a, b) => b.score - a.score)
    return {
      coverage,
      votes,
      contributions,
      weighted: used ? contributions.reduce((a, v) => a + (v ?? 0), 0) : null,
      conflict: !!(votes[0] && votes[2]),
      gap:
        ranked.length > 1
          ? [ranked[0].name, ranked.at(-1).name, ranked[0].score - ranked.at(-1).score]
          : null,
      effective: rows.map((r) => (valid.includes(r) ? r.weight / used : 0)),
    }
  }
  function run(x) {
    const at = x.at
    if (!finite(at)) throw Error('需要信息截止时间')
    const data = known(x.data, at, 180) ? x.data : {}
    const price = known(x.quote, at, 5) && x.quote.price > 0 ? x.quote.price : null
    const margin = price && data.value > 0 ? 100 * (1 - price / data.value) : null
    const rows = []
    const exempt = ['金融', 'ETF'].includes(x.kind) ? x.kind + ' 不适用' : ''
    const d = data
    const discount = scale(margin, -15, 35)
    rows.push(
      model(
        0,
        d,
        [
          ['PE 历史分位', 20, scale(d.percentile, 100, 0)],
          ['资产价值', 15, scale(d.pb, 3, 0.5)],
          ['负债', 15, scale(d.de, 2, 0)],
          ['盈利稳定', 15, d.stability],
          ['偿债', 10, scale(d.current, 0, 2)],
          ['安全边际', 25, discount],
        ],
        exempt ||
          (!(d.net > 0 && d.equity > 0) || (x.kind === '周期' && !d.normalized)
            ? '需正利润、正净资产及周期正常化依据'
            : ''),
        !(margin >= 15 && margin != null),
      ),
    )
    rows.push(
      model(
        1,
        d,
        [
          ['ROIC', 20, scale(d.roic, 0, 25)],
          ['现金流', 20, scale(ratio(d.ocf, d.net), 0, 1.2)],
          ['壁垒', 20, d.moat],
          ['盈利稳定', 15, d.stability],
          ['资本配置', 15, d.allocation],
          ['财务健康', 10, scale(d.de, 2, 0)],
        ],
        exempt,
        margin == null || margin < 15,
      ),
    )
    const type =
      d.type ||
      (x.kind === '周期' ? '周期' : d.eps > 20 ? '快速' : d.eps >= 8 ? '稳定' : d.eps > 0 ? '慢增长' : null)
    const regular = ['慢增长', '稳定', '快速'].includes(type)
    const peg = regular && d.eps > 0 && d.pe > 0 ? d.pe / d.eps : null
    rows.push({
      ...model(
        2,
        d,
        [
          ['企业类型', 10, regular ? scale(d.sales, -5, 20) : null],
          ['PEG', 20, scale(peg, 3, 0.5)],
          ['EPS 增长', 20, scale(d.eps, 0, 25)],
          ['营收', 15, scale(d.sales, 0, 25)],
          ['持续性', 15, d.stability],
          ['负债', 10, scale(d.de, 2, 0)],
          ['估值成长匹配', 10, discount],
        ],
        exempt || (!regular || !peg ? '常规 PEG 不适用' : ''),
        margin == null || margin < 0,
      ),
      type,
      peg,
    })
    rows.push({
      ...model(
        3,
        d,
        [
          ['行业空间', 20, d.industry],
          ['研发转化', 20, d.conversion],
          ['产品竞争', 20, d.product],
          ['份额', 15, d.share],
          ['新业务', 15, d.newBusiness],
          ['经营持续性', 10, d.stability],
        ],
        exempt,
        margin == null || margin < 0,
      ),
      researchSpend: d.rdSpend ?? null,
    })
    const flow = dcf(d, price)
    rows.push({
      ...model(
        4,
        d,
        [['安全边际', 100, flow.base && price ? scale(100 * (1 - price / flow.base), -15, 35) : null]],
        exempt || flow.error,
      ),
      flow,
    })
    const math = typeof module === 'undefined' ? AVMath : require('./analytics.js')
    const tech = known(x.tech, at, 7) ? x.tech : {}
    const bars = (tech.bars || []).filter((r) => Date.parse(r.time) <= at)
    const b = math.indicators(bars).at(-1) || {}
    const recent = bars.slice(-20)
    rows.push(
      model(
        5,
        tech,
        [
          ['均线', 25, scale(ratio(b.close, b.MA20), 0.9, 1.1)],
          ['MACD', 15, scale(ratio(b.hist, b.close), -0.02, 0.02)],
          ['布林位置', 15, scale(b.pb, 0, 1)],
          ['量价', 20, scale(((b.close - bars.at(-2)?.close) * b.vol) / b.close, -0.05, 0.05)],
          [
            '区间位置',
            15,
            scale(b.close, Math.min(...recent.map((a) => a.low)), Math.max(...recent.map((a) => a.high))),
          ],
          ['相对强弱', 10, tech.relative],
        ],
        tech.basis !== 'raw'
          ? '缺同口径未复权日线'
          : !tech.closed
            ? '尚未确认收盘'
            : bars.length < 34 || at - Date.parse(b.time) > 7 * 86400000
              ? '日线不足或过期'
              : '',
      ),
    )
    const macro = known(x.macro, at, 45) && x.market && x.market === x.macro.market ? x.macro : {}
    rows.push(
      model(6, macro, [
        ['利率', 25, macro.rates],
        ['流动性', 25, macro.liquidity],
        ['经济周期', 20, macro.economy],
        ['行业周期', 20, macro.industry],
        ['政策风险缓冲', 10, macro.policy],
      ]),
    )
    const inst = known(x.inst, at, 180) ? x.inst : {}
    const stats = math.ratings(
      (inst.rows || []).filter((r) => r.horizonMonths === 12 && Date.parse(r.date) + 86400000 <= at),
      x.symbol,
      x.currency,
      new Date(at).toISOString().slice(0, 10),
      180,
    )
    const count = stats.samples.length
    rows.push({
      ...model(
        7,
        inst,
        [
          ['目标空间', 40, scale(ratio(stats.median, price), 0.8, 1.4)],
          ['盈利修订', 25, inst.revision],
          ['评级变化', 20, inst.change],
          ['分歧', 15, scale(ratio(stats.max - stats.min, stats.median), 0.6, 0)],
        ],
        count < 3 ? '可比机构不足三家' : '',
      ),
      count,
    })
    if(x.unavailable)for(const row of rows.slice(0,5)){
      if(row.score==null&&!row.reason.includes('不适用'))row.reason=x.unavailable
    }
    // models
    const summary = combine(rows)
    const decision =
      summary.coverage < 0.65 || margin == null || !price || !rows.slice(0, 5).some((r) => r.score != null)
        ? '证据不足'
        : summary.weighted >= 70 && margin >= 15 && summary.votes[0]
          ? '偏买入'
          : summary.weighted <= 35
            ? '偏卖出'
            : '中性'
    return { version, at, symbol: x.symbol, kind: x.kind, margin, rows, summary, decision, ...(d.stabilityEvidence?{stabilityEvidence:d.stabilityEvidence}:{}), ...(d.inputSources?{inputSources:d.inputSources}:{}), ...(x.evidence?{evidence:x.evidence}:{}) }
  }
  function inputs(p, t, q = {}, at, d = {}, verified = null) {
    q = q || {}
    const market = /^[A-Z]/.test(t) ? 'US' : t.length === 5 ? 'HK' : 'CN'
    const currency = { US: 'USD', HK: 'HKD', CN: 'CNY' }[market]
    const r = p.research?.[t] || {},
      m = p.models?.[t]
    const kind = t === 'IBIT' ? 'ETF' : t === '600036' ? '金融' : r.group === '周期' ? '周期' : '普通'
    const x = { at, symbol: t, kind, market, currency }
    if (r.unit && r.unit!==currency) x.unavailable='报告与报价币种不同'
    else if (r.end && at-Date.parse(r.end)>200*86400000) x.unavailable='财报过期'
    else if (r.asof && at-Date.parse(r.asof)>180*86400000) x.unavailable='研究数据过期'
    const available = Date.parse(p.generated) <= at
    if (
      available && !x.unavailable &&
      r.unit === currency &&
      [r.end, r.asof, r.rd, p.researchDate].every((v) => Date.parse(v) + 86400000 <= at)
    ) {
      const pe = !r.unverified && r.metric === 'PE' && r.anchor > 0 ? (r.series[0] * q.p) / r.anchor : null
      const series = (r.series || []).filter((z) => z > 0)
      x.data = {
        published: p.generated,
        source: r.src,
        ratioUrl: r.ratioUrl,
        asof: r.asof,
        net: r.net,
        roic: r.roic,
        de: r.de,
        ocf: r.ocf,
        eps: r.eps,
        sales: r.sales,
        pe,
        percentile:
          pe && series.length >= 5 ? (100 * series.filter((z) => z <= pe).length) / series.length : null,
        value: kind !== 'ETF' && m && Date.parse(m.date) + 86400000 <= at ? m.v : null,
      }
    }
    if ((q.stamp || available) && Date.parse(q.date)<=at)
      x.quote = {
        price: q.p,
        published: q.stamp ? new Date(q.stamp).toISOString() : p.generated,
        source: q.url,
      }
    if (!q.stamp && at - Date.parse(q.date) > 5 * 86400000) delete x.quote
    if (!known(x.quote, at, 5) && x.data) {
      x.unavailable = '价格缺失或过期'
      x.data.pe = null
      x.data.percentile = null
    }
    if (d.symbol === t) {
      // A complete, point-in-time five-year record only. No imputation for missing years.
      if(x.data && d.finSource && Array.isArray(d.reports) && kind!=='ETF' && kind!=='金融'){
        const fy=d.reports.filter(r=>r.kind==='FY'&&Date.parse(r.end)<=at).sort((a,b)=>a.end.localeCompare(b.end)).slice(-5)
        const day=86400000
        if(fy.length===5 && at-Date.parse(fy[4].end)<=550*day && fy.every((r,i)=>{
          const start=Date.parse(r.start),end=Date.parse(r.end),filed=Date.parse(r.filed)
          return r.unit===currency && finite(r.net) && filed>=end && filed+day<=at &&
            end-start>=350*day && end-start<=375*day && (!i||start-Date.parse(fy[i-1].end)===day)
        })){
          x.data.stability=20*fy.filter(r=>r.net>0).length
          x.data.stabilityEvidence={source:d.finSource,years:fy.map(({end,net,filed})=>({end,net,filed}))}
        }
      }
      if (d.bars?.length)
        x.tech = {
          bars: d.bars.slice(-250),
          source: d.source,
          published: d.checked,
          basis: 'raw',
          closed: !d.failed && d.bars.at(-1).time === q.date,
        }
      if (d.ratings?.length) x.inst = { rows: d.ratings, source: d.ratings[0].url, published: d.ratingAt }
    }
    // Verified disclosures supplement independent experiments only. Formal MODEL is untouched.
    const e=verified, day=86400000
    if(e?.symbol===t && /^https?:\/\//.test(e.source||'') && /^[a-f0-9]{64}$/.test(e.documentHash||'') &&
       Date.parse(e.published)<=at && Date.parse(e.published)>=Date.parse(e.end) &&
       at-Date.parse(e.published)<=180*day && at-Date.parse(e.end)<=200*day){
      x.evidence={source:e.source,sourceLevel:e.sourceLevel,published:e.published,end:e.end,period:e.period,currency:e.currency,
        fields:e.fields,notes:e.displayNotes||[],risks:e.risks||[],missing:e.missing||[],fund:e.fund||null}
      if(kind!=='ETF' && e.period!=='ETF' && ['USD','CNY','HKD'].includes(e.currency)){
        if(!x.data){
          x.data={published:e.published,source:e.source}
          // Same period dimensionless ratios remain usable across quote currencies.
          if(r.end===e.end && r.unit===e.currency && Date.parse(r.asof)<=at && at-Date.parse(r.asof)<=180*day)
            for(const k of ['roic','de'])if(finite(r[k]))x.data[k]=r[k]
        }
        x.data.inputSources={}
        for(const k of ['roic','de']){
          if(r.end!==e.end)delete x.data[k]
          else if(finite(x.data[k]))x.data.inputSources[k]=r.src
        }
        for(const k of ['net','ocf','equity','current','eps','sales','de']){
          if(k==='de' && !Object.hasOwn(e.modelInputs||{},k))continue
          if(finite(e.modelInputs?.[k])){x.data[k]=e.modelInputs[k];x.data.inputSources[k]=e.source}
          else delete x.data[k]
        }
        x.data.published=e.published;x.data.source=e.source;x.data.asof=e.end
        x.data.flowPeriod=e.period;x.data.reportCurrency=e.currency
        if(e.currency!==currency){
          delete x.data.pe;delete x.data.percentile;delete x.data.value
          x.valuationUnavailable='报告与报价币种不同，未计算价格相关估值'
        }
        const h=e.annualProfits, ys=h?.years?.slice().sort((a,b)=>a.year-b.year)
        if(h?.currency===e.currency && /^https?:\/\//.test(h.source||'') && Date.parse(h.published)<=at && ys?.length===5 &&
           ys.every((v,i)=>finite(v.net)&&Number.isInteger(v.year)&&(!i||v.year===ys[i-1].year+1)) &&
           Date.parse(ys[4].year+'-12-31')<=Date.parse(h.published) &&
           at-Date.parse(ys[4].year+'-12-31')<=550*day && /^[a-f0-9]{64}$/.test(h.documentHash||'')){
          x.data.stability=20*ys.filter(y=>y.net>0).length
          x.data.stabilityEvidence={source:h.source,sources:h.sources||[h.source],published:h.published,basis:h.basis,
            years:ys.map(y=>({end:y.year+'-12-31',net:y.net}))}
        }
        if(['报告与报价币种不同','财报过期','研究数据过期'].includes(x.unavailable))delete x.unavailable
      }
    }
    return JSON.parse(JSON.stringify(x))
  }
  return { inputs, run, combine, known, model, weights, dcf, scale }
})()
if (typeof module !== 'undefined') module.exports = AVLab
