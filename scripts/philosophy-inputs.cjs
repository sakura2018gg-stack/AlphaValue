// One-time reuse of already downloaded, dated annual reports. No network or private research text.
const fs=require('fs'),catalog=require('../model-revision.cjs'),inputs=require('../assets/u-model-inputs.json'),day=864e5;
const now=Date.now(),records={};
for(const [t,i] of Object.entries(inputs.records)){
 const d=catalog.cached(t),rows=(d.reports||[]).filter(r=>r.kind==='FY'&&r.unit===i.financial.currency&&Number.isFinite(r.revenue)&&r.revenue>0&&Date.parse(r.filed)<=now&&Date.parse(r.filed)>=Date.parse(r.end)&&Date.parse(r.end)-Date.parse(r.start)>=350*day&&Date.parse(r.end)-Date.parse(r.start)<=380*day).sort((a,b)=>a.end.localeCompare(b.end)).slice(-5);
 if(rows.length&&/^https?:\/\//.test(d.finSource||''))records[t]={symbol:t,currency:i.financial.currency,source:d.finSource,years:rows.map(({start,end,filed,revenue,unit})=>({start,end,filed,revenue,unit})),basis:'复用已存在日期化财务记录，不把富途汇总视为独立来源'};
}
fs.writeFileSync('assets/philosophy-evidence.json',JSON.stringify({schema:1,records},null,2)+'\n');console.log('Existing annual revenue evidence persisted for '+Object.keys(records).length+' securities; 0 new requests');
