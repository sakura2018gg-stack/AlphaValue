// SEC Company Facts, USD amounts in millions. Keep only identifiable US GAAP periods.
const issuers = {
  AAPL: 320193,
  NVDA: 1045810,
  GOOG: 1652044,
  MSFT: 789019,
  AVGO: 1730168,
  AMZN: 1018724,
  DELL: 1571996,
  MU: 723125,
  V: 1403161,
  META: 1326801,
  GLW: 24741,
  ABBV: 1551152,
  ALAB: 1736297,
  MRVL: 1835632,
}
const source = (t) =>
  issuers[t]
    ? 'https://data.sec.gov/api/xbrl/companyfacts/CIK' + String(issuers[t]).padStart(10, '0') + '.json'
    : null
const flow = {
  revenue: ['RevenueFromContractWithCustomerExcludingAssessedTax', 'Revenues', 'SalesRevenueNet'],
  net: ['NetIncomeLoss'],
  gross: ['GrossProfit'],
  operating: ['OperatingIncomeLoss'],
  ocf: ['NetCashProvidedByUsedInOperatingActivities'],
  capex: ['PaymentsToAcquirePropertyPlantAndEquipment'],
  repurchases: ['PaymentsForRepurchaseOfCommonStock'],
  dividends: ['PaymentsOfDividendsCommonStock'],
  eps: ['EarningsPerShareDiluted'],
  interest: ['InterestExpenseNonOperating'],
}
const balance = {
  assets: ['Assets'],
  liabilities: ['Liabilities'],
  equity: ['StockholdersEquity'],
  cash: ['CashAndCashEquivalentsAtCarryingValue'],
  currentAssets: ['AssetsCurrent'],
  currentDebt: ['LiabilitiesCurrent'],
  shares: ['CommonStockSharesOutstanding'],
}
function parse(raw, t, asOf) {
  const json = JSON.parse(raw),
    facts = json.facts?.['us-gaap']
  if (!facts || Number(json.cik) !== issuers[t]) throw Error('SEC 发行人不符')
  const periods = new Map(),
    ends = new Map()
  for (const [key, tags] of Object.entries({ ...flow, ...balance })) {
    const u = key === 'eps' ? 'USD/shares' : key === 'shares' ? 'shares' : 'USD'
    for (const tag of tags)
      for (const r of facts[tag]?.units?.[u] || []) {
        if (
          !['10-K', '10-Q', '10-K/A', '10-Q/A'].includes(r.form) ||
          !Number.isFinite(r.val) ||
          !(r.filed <= asOf && r.end <= r.filed) ||
          !/^\d{10}-\d{2}-\d{6}$/.test(r.accn)
        )
          continue
        const days = (Date.parse(r.end) - Date.parse(r.start)) / 86400000
        const kind = days >= 350 && days <= 380 ? 'FY' : days >= 75 && days <= 105 ? 'Q' : null
        const point = key in balance
        if (!point && (!kind || (kind === 'FY' && !r.form.startsWith('10-K')))) continue
        const map = point ? ends : periods,
          id = point ? r.end : r.start + '/' + r.end
        if (!map.has(id)) map.set(id, { start: r.start, end: r.end, kind, unit: 'USD', refs: {} })
        const p = map.get(id)
        if (p.refs[key]?.filed >= r.filed) continue
        p[key] = r.val / (key === 'eps' ? 1 : 1e6)
        p.refs[key] = { filed: r.filed, tag, accn: r.accn }
      }
  }
  return [...periods.values()]
    .filter((p) => p.revenue > 0 && Number.isFinite(p.net))
    .sort((a, b) => a.end.localeCompare(b.end))
    .slice(-60)
    .map((p) => {
      const b = ends.get(p.end)
      if (b) {
        const { refs, start, end, kind, ...amounts } = b
        Object.assign(p, amounts)
        Object.assign(p.refs, refs)
      }
      p.filed = Object.values(p.refs)
        .map((x) => x.filed)
        .sort()
        .at(-1)
      if (Number.isFinite(p.ocf) && p.capex >= 0) p.fcf = p.ocf - p.capex
      return p
    })
}
module.exports = { source, parse }
