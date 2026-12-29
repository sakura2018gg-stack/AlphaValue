const NewsZH=(()=>{
const dictionary={Fed:'美联储','rate cut':'降息',hawkish:'偏鹰派',dovish:'偏鸽派','Treasury yield':'美国国债收益率',guidance:'业绩指引','earnings beat':'业绩超预期','basis point':'基点','core CPI':'核心CPI',EPS:'每股收益',FCF:'自由现金流'}
const reviewed=typeof module==='undefined'?newsTranslations:require('./news-translations.json')
const cache=new Map()
const keyFor=r=>JSON.stringify([r.title,r.summary||'',r.body||''])
function get(r){
 const key=keyFor(r)
 if(cache.has(key))return cache.get(key)
 const native=/[\u4e00-\u9fff]/.test(r.title)&&!/[a-z]{4,}/i.test(r.title)
 const verified=reviewed[key]
 const result=verified?{...verified,pending:false}:{title:native?r.title:null,content:native&&r.summary&&!/[a-z]{4,}/i.test(r.summary)?r.summary:null,pending:!native}
 if(cache.size>=250)cache.delete(cache.keys().next().value)
 cache.set(key,result)
 return result
}
return {get,dictionary,cache,keyFor}
})()
if(typeof module!=='undefined')module.exports=NewsZH
