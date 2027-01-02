const fs = require('node:fs')
module.exports = (provided) => {
  const read = (f) => fs.readFileSync(__dirname + '/' + f, 'utf8')
  const source=provided||JSON.parse(read('public/latest.json'))
  const saved=JSON.parse(read('assets/u-model-inputs.json'))
  const refreshed=require('./scripts/u-inputs.cjs').derive(source)
  const combined={...saved.records,...refreshed.records}
  const uPayload={schema:saved.schema,availableFrom:saved.availableFrom,records:Object.fromEntries(Object.entries(combined).map(([t,i])=>[t,{symbol:i.symbol,name:i.name,kind:i.kind,availableFrom:i.availableFrom,financial:i.financial,originalCoverage:i.originalCoverage,valuation:i.valuation,qualitativeRisks:i.qualitativeRisks,cashflowValuation:i.cashflowValuation||saved.records[t]?.cashflowValuation||null,annual:{source:i.annual.source,sources:i.annual.sources,published:i.annual.published,years:i.annual.years.map(y=>({end:y.end,net:y.net}))},bank:i.bank?Object.fromEntries(Object.entries(i.bank).filter(([k])=>k!=='fields')):null}]))}
  return require('./quotes.cjs')
    .embed(read('app.html').replace('/*INOVANCE*/null',read('assets/300124.json')))
    .replace('/*STARTUP*/',()=>read('startup.html').replace('/*BRAND_LOGO*/','data:image/png;base64,'+fs.readFileSync(__dirname+'/assets/brand/original/icon-512-before-T01.png').toString('base64')))
    .replace('/*DESIGN*/', () => read('design.css')+read('components.css')+read('motion.css'))
    .replace('/*V2*/', () =>
      ['const icons=' + read('icons.json'), read('analytics.js'),'const researchSupplement='+JSON.stringify(JSON.parse(read('assets/research-supplement.json'))),read('research-supplement.js'),read('display.js'), read('terminal.js'),read('positions.js'),read('ui.js'),read('updates.js'),read('trades.js'),read('lab.js'),'const researchFacts='+read('assets/research-facts.json'),'const uModelConfig='+read('models/u-active.json'),'const uModelInputs='+JSON.stringify(uPayload),'const uPoolOrder='+read('assets/u-pool-order.json'),read('research-model.js'),'const philosophyEvidence='+JSON.stringify(JSON.parse(read('assets/philosophy-evidence.json'))),read('philosophy.js'),read('research-ui.js'),read('u-model-ui.js'),'const brandFiles='+JSON.stringify(require('./brands.cjs')()),'const brandVersions='+JSON.stringify(require('./brands.cjs').versions(require('./brands.cjs')())),read('mobile-ui.js'),'const dayQuotes='+read('assets/quotes.json'),read('today.js'),read('outcomes.js'),'const tradeDays='+JSON.stringify(Object.fromEntries(Object.entries(require('./sessions.json')).map(([market,days])=>[market,Object.keys(days).map(day=>Math.floor(Date.parse(day)/86400000))])))].join(';\n'),
    )
}
// A news-only publication must preserve quotes, model inputs and the journal exactly.
if (require.main === module) {
  const raw = fs.readFileSync(process.argv[2], 'utf8'),
    p = JSON.parse(raw)
  const html = module.exports(p)
  new Function(html.split('/*MODEL*/')[1] + ';validate(arguments[0])')(p)
  if (!Object.keys(require('./pool.cjs').groups).every((t) => p.history?.[t]?.length))
    throw Error('历史记录缺失')
  fs.mkdirSync('imports', { recursive: true })
  fs.writeFileSync('imports/AlphaValue-' + p.day + '.json', raw)
  fs.writeFileSync(
    'index.html',
    html.replace('/*PACK*/null', () => raw.replaceAll('<', '\\u003c')),
  )
}
