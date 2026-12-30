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
fs.cpSync('assets/days','public/assets/days',{recursive:true})
const files=require('./brands.cjs')()
fs.mkdirSync('public/assets/logos',{recursive:true})
fs.copyFileSync('assets/logos/NOTICE.txt','public/assets/logos/NOTICE.txt')
fs.mkdirSync('public/assets/logos/normalized',{recursive:true})
// Refuse stale QA bundles or images in a normal publication.
if(!html.includes('const brandFiles='+JSON.stringify(files)+';'))throw Error('Logo 构建模式不一致，请重新构建')
for(const name of fs.readdirSync('public/assets/logos/normalized')){
  const path='assets/logos/normalized/'+name
  if(!Object.values(files).includes(path) && /^(CN|HK|US)-[A-Z0-9]+\.png$/.test(name))fs.unlinkSync('public/'+path)
}
for(const file of Object.values(files))fs.copyFileSync(file,'public/'+file)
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
