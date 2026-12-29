const NewsZH=(()=>{
const dictionary={Fed:'美联储','rate cut':'降息',hawkish:'偏鹰派',dovish:'偏鸽派','Treasury yield':'美国国债收益率',guidance:'业绩指引','earnings beat':'业绩超预期','basis point':'基点','core CPI':'核心CPI',EPS:'每股收益',FCF:'自由现金流'}
const cache=new Map()
function get(r){
 const key=JSON.stringify([r.title,r.zh,r.summary,r.translation])
 if(cache.has(key))return cache.get(key)
 const native=/[\u4e00-\u9fff]/.test(r.title)&&!/[a-z]{4,}/i.test(r.title)
 const verified=false
 const result={title:native?r.title:verified?r.zh:null,pending:!native&&!verified}
 if(cache.size>=250)cache.delete(cache.keys().next().value)
 cache.set(key,result)
 return result
}
return {get,dictionary,cache}
})()
if(typeof module!=='undefined')module.exports=NewsZH
