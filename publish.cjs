// Only copy the static application and generated public snapshots.
const fs = require('node:fs')
const path = require('node:path')
process.chdir(__dirname)
const html = fs.readFileSync('index.html', 'utf8')
const [, json] = html.match(/let pack=(\{.*?\}),book=read\('book'\)/s) || []
if (!json) throw Error('未找到构建快照')
const pack = JSON.parse(json)
new Function(html.split('/*MODEL*/')[1] + ';validate(arguments[0])')(pack)
fs.mkdirSync('public', { recursive: true })
for (const name of [
  'index.html',
  '192.png',
  '512.png',
  'manifest.webmanifest',
  'sw.js',
  'vendor',
  'data',
]) {
  if (fs.existsSync(name)) fs.cpSync(name, path.join('public', name), { recursive: true })
}
fs.writeFileSync('public/latest.json', JSON.stringify(pack))
console.log('公开目录已构建', pack.day)
