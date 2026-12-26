const fs=require('fs'),{execFileSync}=require('child_process')
process.chdir(__dirname)
const read=(f,d)=>fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'')):d
const today=new Date(Date.now()+28800000).toISOString().slice(0,10)
const symbols=('GOOG NVDA 300408 MSFT 600183 000333 600036 AVGO 300308 ASML 300502 AMZN 300866 002594 DELL CRDO 601899 MU V 300476 300395 SKHY STX MDT GLW ABBV ALAB 300604 AAPL COST PENG 300442 FTNT WM DE 600900 MXL LITE 300124 002384 688825 AMD 300274 002281 688981 300207 ONDS IBIT').split(' ')
const names='谷歌 英伟达 三环集团 微软 生益科技 美的集团 招商银行 博通 中际旭创 阿斯麦 新易盛 亚马逊 安克创新 比亚迪 戴尔 Credo 紫金矿业 美光 Visa 胜宏科技 菲利华 SK海力士 希捷 美敦力 康宁 艾伯维 Astera 长川科技 苹果 好市多 Penguin 润泽科技 飞塔 废物管理 迪尔 长江电力 MaxLinear Lumentum 汇川技术 东山精密 长鑫科技 AMD 阳光电源 光迅科技 中芯国际 欣旺达 Ondas 比特币信托'.split(' ')
const curl=url=>execFileSync(process.platform==='win32'?'curl.exe':'curl',['-fsSL','--retry','2','--max-time','25',url],{encoding:'utf8'})
const codes=symbols.map(t=>(isNaN(t)?'us':t.startsWith('6')?'sh':'sz')+t)
const url='https://qt.gtimg.cn/q='+codes.join(',')
const quotes={}
for(let l of curl(url).split('\n')){
let a=l.split('~'),t=a[2]?.split('.')[0],i=symbols.indexOf(t)
if(i<0)continue
let date=a[30].replace(/^(\d{4})(\d{2})(\d{2}).*/,'$1-$2-$3').slice(0,10)
if(!(Number(a[3])>0)||date>today||!Number.isFinite(Date.parse(date)))throw Error(t)
quotes[t]={name:names[i],tier:i<10?'A':i<27?'B':i<45?'C':'P',date,p:+a[3],pe:+a[39]||null,pb:isNaN(t)?null:+a[46]||null,change:+a[32],url:'https://qt.gtimg.cn/q='+codes[i]}
}
if(Object.keys(quotes).length!==symbols.length)throw Error('行情不全 '+symbols.filter(t=>!quotes[t]))
const research=read('seed.json')
let events=research.events.filter(e=>e.title!=='美联储议息声明')
try{for(let m of curl('https://www.federalreserve.gov/feeds/press_monetary.xml').matchAll(/<item>([\s\S]*?)<\/item>/g)){
let item=m[1],link=item.match(/https:\/\/www.federalreserve.gov\/newsevents\/pressreleases\/monetary\d+a.htm/)?.[0]
if(link&&item.includes('FOMC statement')){events.push({title:'美联储议息声明',date:new Date(item.match(/<pubDate><!\[CDATA\[(.*?)\]\]>/)[1]).toISOString().slice(0,10),url:link,summary:'核对政策利率与融资成本。声明本身不自动扣分。',tickers:[],category:'货币政策'});break}
}}catch(e){console.warn('美联储来源暂不可用')}
let pack={generated:new Date().toISOString(),schema:2,day:today,quotes,events,factors:research.factors,models:research.models||{}}
let html=fs.readFileSync('app.html','utf8')
let logic=html.split('/*MODEL*/')[1]
new Function(logic+'\nvalidate(arguments[0])')(pack)
let json=JSON.stringify(pack),file='imports/AlphaValue-'+today+'.json'
fs.mkdirSync('imports',{recursive:true})
fs.writeFileSync(file+'.tmp',json);fs.renameSync(file+'.tmp',file)
fs.writeFileSync('index.html',html.replace('/*PACK*/null',()=>json.replaceAll('<','\\u003c')))
console.log(file,symbols.length,events.length)
