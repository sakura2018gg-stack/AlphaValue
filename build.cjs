const fs = require('node:fs')
module.exports = () => {
  const read = (f) => fs.readFileSync(__dirname + '/' + f, 'utf8')
  return require('./quotes.cjs')
    .embed(read('app.html').replace('/*INOVANCE*/null',read('assets/300124.json')))
    .replace('/*STARTUP*/',()=>read('startup.html'))
    .replace('/*DESIGN*/', () => read('design.css')+read('components.css')+read('motion.css'))
    .replace('/*V2*/', () =>
      ['const icons=' + read('icons.json'), read('analytics.js'),read('display.js'), read('terminal.js'),read('positions.js'),read('ui.js'),read('updates.js'),read('trades.js'),read('lab.js'),read('research-ui.js'),'const brandFiles='+JSON.stringify(require('./brands.cjs')()),'const brandVersions='+JSON.stringify(require('./brands.cjs').versions(require('./brands.cjs')())),read('mobile-ui.js'),'const dayQuotes='+read('assets/quotes.json'),read('today.js'),read('outcomes.js'),'const tradeDays='+JSON.stringify(Object.fromEntries(Object.entries(require('./sessions.json')).map(([market,days])=>[market,Object.keys(days).map(day=>Math.floor(Date.parse(day)/86400000))])))].join(';\n'),
    )
}
// A news-only publication must preserve quotes, model inputs and the journal exactly.
if (require.main === module) {
  const raw = fs.readFileSync(process.argv[2], 'utf8'),
    p = JSON.parse(raw)
  const html = module.exports()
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
