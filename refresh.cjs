const fs=require('fs'),{execFileSync}=require('child_process')
process.chdir(__dirname)
const read=(f,d)=>fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'')):d
const today=new Date(Date.now()+28800000).toISOString().slice(0,10)
if(process.env.GITHUB_EVENT_NAME==="push" && require("./futu-snapshot.json").day===today){
  fs.copyFileSync("futu-snapshot.json","prior.json")
  require("./fallback.cjs")
  return
}
const symbols=('GOOG NVDA 300408 MSFT 600183 000333 600036 AVGO 300308 ASML 300502 AMZN 300866 002594 DELL CRDO 601899 MU V 300476 300395 SKHY STX MDT GLW ABBV ALAB 300604 AAPL COST PENG 300442 FTNT WM DE 600900 MXL LITE 300124 002384 688825 AMD 300274 002281 688981 300207 ONDS IBIT 01810 META').split(' ')
const names='谷歌 英伟达 三环集团 微软 生益科技 美的集团 招商银行 博通 中际旭创 阿斯麦 新易盛 亚马逊 安克创新 比亚迪 戴尔 Credo 紫金矿业 美光 Visa 胜宏科技 菲利华 SK海力士 希捷 美敦力 康宁 艾伯维 Astera 长川科技 苹果 好市多 Penguin 润泽科技 飞塔 废物管理 迪尔 长江电力 MaxLinear Lumentum 汇川技术 东山精密 长鑫科技 AMD 阳光电源 光迅科技 中芯国际 欣旺达 Ondas 比特币信托 小米集团 Meta'.split(' ')
const curl=url=>execFileSync(process.platform==='win32'?'curl.exe':'curl',['-fsSL','--retry','2','--max-time','25',url],{encoding:'utf8'})
const codes=symbols.map(require('./quotes.cjs').codeFor)
const url='https://qt.gtimg.cn/q='+codes.join(',')
const quotes=require('./quotes.cjs').parseQuotes(curl(url),codes,today)
symbols.forEach((t,i)=>Object.assign(quotes[t],{name:names[i],tier:i>=48?'B':i<10?'A':i<27?'B':i<45?'C':'P'}))
const research=read('seed.json')
const {events,status}=require('./news.cjs').daily(quotes,today,research.events,url=>
 execFileSync('curl',['-fsSL','--max-time','14',url],{encoding:'utf8',maxBuffer:3000000}))
const {catalog,codes:extra}=require('./catalog.cjs')
let available={}
try{
 const raw=execFileSync('curl',['-fsSL','--max-time','14','https://qt.gtimg.cn/q='+extra.join(',')])
 available=catalog(new TextDecoder('gb18030').decode(raw),today)
}catch{console.warn('备选报价未更新')}
let pack={generated:new Date().toISOString(),schema:2,day:today,quotes,catalog:available,events,newsStatus:status,factors:research.factors,models:research.models||{}}
require("./research.cjs").enrich(pack)
let html=require('./quotes.cjs').embed(fs.readFileSync('app.html','utf8'))
let logic=html.split('/*MODEL*/')[1]
new Function(logic+'\nvalidate(arguments[0])')(pack)
let json=JSON.stringify(pack),file='imports/AlphaValue-'+today+'.json'
fs.mkdirSync('imports',{recursive:true})
fs.writeFileSync(file+'.tmp',json);fs.renameSync(file+'.tmp',file)
fs.writeFileSync('index.html',html.replace('/*PACK*/null',()=>json.replaceAll('<','\\u003c')))
console.log(file,symbols.length,events.length)
