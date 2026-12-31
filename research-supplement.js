// Verified existing-source reuse. Never consumes raw uploaded text or changes scoring rules.
const AVSupplement=(()=>{
 function merge(data,t,batch,at=Date.now()){
  if(!batch||batch.schema!==1||data?.symbol&&data.symbol!==t)return data;
  const s=batch.records?.[t];if(!s||s.symbol!==t)return data;
  const out={...data,symbol:t},useSec=Array.isArray(data.sec)&&data.sec.length>0,key=useSec?'sec':'reports',rows=(data[key]||[]).map(x=>({...x}));let added=0;
  const validDate=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d&&Date.parse(d)<=at;
  for(const r of s.reports||[]){
   if(r.kind!=='FY'||!['USD','EUR','CNY','HKD','KRW'].includes(r.unit)||![r.start,r.end,r.filed].every(validDate)||r.start>=r.end||r.filed<r.end||!/^https?:\/\//.test(r.source))continue;
   // An existing period with another currency or range wins; do not duplicate it under a guessed basis.
   const period=rows.find(x=>x.kind==='FY'&&x.end===r.end);
   if(period&&(period.unit!==r.unit||period.start!==r.start))continue;
   const target=period||{start:r.start,end:r.end,filed:r.filed,kind:'FY',unit:r.unit,source:r.source};
   let n=0;for(const k of ['revenue','net'])if(Number.isFinite(r[k])&&!Number.isFinite(target[k])){target[k]=r[k];n++;}
   if(n){added+=n;if(!period)rows.push(target)}
  }
  if(added){out[key]=rows.sort((a,b)=>a.end.localeCompare(b.end));if(!useSec&&!out.finSource)out.finSource=s.reports.find(r=>r.source)?.source;out.supplementFields=(data.supplementFields||0)+added;out.supplementBasis='复用同期间同币种的既有公开来源；研究回答不是独立来源'}
  return out;
 }
 return {merge};
})();
if(typeof module!=='undefined')module.exports=AVSupplement;
