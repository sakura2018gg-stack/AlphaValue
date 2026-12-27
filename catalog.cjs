const {parseQuotes,codeFor}=require('./quotes.cjs')
const codes='00700 TSLA 09988 600519 300750 JD PDD BIDU NFLX TSM INTC 03690 09868 02015 01211 601318 000063'.split(' ').map(codeFor)
function catalog(raw,today){
 const out={}
 for(const line of raw.split('\n')){
  const code=line.split('=')[0].slice(2)
  if(!codes.includes(code))continue
  try{
   const t=code.slice(2),q=parseQuotes(line,[code],today)[t]
   out[t]={...q,tier:'C'}
  }catch{console.warn('跳过未核验的备选报价',code)}
 }
 return out
}
module.exports={catalog,codes}
