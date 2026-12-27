const fs=require('fs'),{execFileSync}=require('child_process')
process.chdir(__dirname)
const read=(f,d)=>fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'')):d
const today=new Date(Date.now()+28800000).toISOString().slice(0,10)
if(process.env.GITHUB_EVENT_NAME==="push" && require("./futu-snapshot.json").day===today){
  fs.copyFileSync("futu-snapshot.json","prior.json")
  require("./fallback.cjs")
  return
}
const {groups}=require('./pool.cjs'),symbols=Object.keys(groups)
const curl=url=>execFileSync(process.platform==='win32'?'curl.exe':'curl',['-fsSL','--retry','2','--max-time','25',url],{encoding:'utf8'})
const codes=symbols.map(require('./quotes.cjs').codeFor)
const url='https://qt.gtimg.cn/q='+codes.join(',')
const quotes=require('./quotes.cjs').parseQuotes(curl(url),codes,today)
symbols.forEach((t,i)=>Object.assign(quotes[t],{name:require('./seed.json').quotes[t].name,tier:groups[t]}))
const research=read('seed.json')
const {events,status}=require('./news.cjs').daily(quotes,today,research.events,url=>
 execFileSync('curl',['-fsSL','--max-time','14',url],{encoding:'utf8',maxBuffer:3000000}))
let pack={generated:new Date().toISOString(),schema:2,day:today,quotes,catalog:{},events,newsStatus:status,factors:research.factors,models:research.models||{}}
require("./research.cjs").enrich(pack)
let html=require('./quotes.cjs').embed(fs.readFileSync('app.html','utf8'))
let logic=html.split('/*MODEL*/')[1]
new Function(logic+'\nvalidate(arguments[0])')(pack)
let json=JSON.stringify(pack),file='imports/AlphaValue-'+today+'.json'
fs.mkdirSync('imports',{recursive:true})
fs.writeFileSync(file+'.tmp',json);fs.renameSync(file+'.tmp',file)
fs.writeFileSync('index.html',html.replace('/*PACK*/null',()=>json.replaceAll('<','\\u003c')))
console.log(file,symbols.length,events.length)
