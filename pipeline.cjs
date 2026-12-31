const fs=require('node:fs')
const {groups,scope}=require('./pool.cjs'),{filings,get}=require('./filings.cjs')
function published(){
 let error
 for(let i=0;i<3;i++){
  try{
   const data=get('https://sakura2018gg-stack.github.io/AlphaValue/latest.json?v='+Date.now())
   if(!Object.keys(groups).every(t=>data.quotes?.[t]))throw Error('上次快照不完整')
   return data
  }catch(e){error=e}
 }
 throw error
}
function mergeHistory(previous,incoming){
 const key=row=>row.day+'|'+(row.modelVersion||row.version)
 const kept=new Map(previous.map(row=>[key(row),row]))
 for(const row of incoming)if(!kept.has(key(row)))kept.set(key(row),row)
 return [...kept.values()].sort((a,b)=>a.day.localeCompare(b.day))
}
function localJournal(x,day){
 const folder=__dirname+'/imports'
 if(!fs.existsSync(folder))return x
 const files=fs.readdirSync(folder).filter(f=>/^AlphaValue-\d{4}-\d{2}-\d{2}\.json$/.test(f)&&f.slice(11,21)<=day).sort().reverse()
 for(const f of files){
 const last=JSON.parse(fs.readFileSync(folder+'/'+f,'utf8'))
 if(!Object.keys(groups).every(t=>Array.isArray(last.history?.[t])))continue
 const history={}
 for(const t of Object.keys(groups)){
 history[t]=mergeHistory(last.history[t],x.history?.[t]||[])
 }
 return {...x,history}
 }
 return x
}
function finish(x){
 scope(x)
 const day=new Date(Date.now()+28800000).toISOString().slice(0,10)
 const online=['schedule','workflow_dispatch'].includes(process.env.GITHUB_EVENT_NAME)
 const prior=process.env.GITHUB_ACTIONS==='true'?published():localJournal(x,day)
 const base=require('./bootstrap.json')
 if(prior.version?.startsWith('1.2.')&&!Object.keys(groups).every(t=>prior.history?.[t]?.length))throw Error('历史记录不完整')
 const {scan,archive}=require('./archive.cjs')
 require('./cn.cjs').align(x,prior,online,get)
 const until=Date.now()+260000
 for(const t of Object.keys(groups)){
  let last=prior.reports?.[t]||base.reports[t]
  x.reports[t]=last
  x.notices[t]=prior.notices?.[t]||base.notices[t]
  if(online&&Date.now()<until){
   Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,350)
   try{
    const r=filings(t,day)
    if(r.end<last.end)throw Error('旧期')
    if(r.end===last.end)r.seen=last.seen
    x.reports[t]={...r,checked:day}
   }catch{console.warn(t,'沿用最近财报')}
   if(Date.now()<until){
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,350)
    try{x.notices[t]=scan(t,day,x.notices[t])}catch{console.warn(t,'沿用最近公告')}
   }
  }
 }
 archive(x,prior,day)
 return x
}
module.exports={finish,localJournal,mergeHistory}
