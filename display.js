const AVDisplay=(()=>{
function technical(rows){
 const a=rows.at(-1),p=rows.at(-2)
 const macd=!Number.isFinite(a?.hist)||!Number.isFinite(p?.hist)?'数据不足':a.hist>p.hist?'动能增强':'动能转弱'
 const boll=!Number.isFinite(a?.pb)?'数据不足':a.pb<.2?'接近下轨':a.pb>.8?'接近上轨':'轨道内'
 const ma=!a?.MA60?'60期数据不足':a.close<a.MA60?'低于60期均线':'高于60期均线'
 return [['MACD',macd],['布林线',boll],['K线均线',ma]]
}
function amount(v,unit){
 if(!Number.isFinite(v))return {value:null,unit:'金额缺失'}
 if(!['USD','HKD','CNY'].includes(unit))return {value:null,unit:'币种待核'}
 const currency={USD:'美元',HKD:'港元',CNY:'元人民币'}[unit]
 // Existing report amounts are millions of original currency.
 return Math.abs(v)>=1?{value:v/100,unit:'亿'+currency}:{value:v*100,unit:'万'+currency}
}
return {technical,amount}
})()
if(typeof module!=='undefined')module.exports=AVDisplay
