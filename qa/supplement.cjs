// Portable public regression: no private documents, no network, no holdings.
const assert=require('assert/strict'),fs=require('fs'),S=require('../research-supplement.js'),b=require('../assets/research-supplement.json');
const original=JSON.stringify(b);let count=0;
for(const [t,s] of Object.entries(b.records)){
 const a=S.merge({},t,b);assert(a.reports.length);assert.deepEqual(S.merge(a,t,b),a);
 for(const r of s.reports){assert(/^https?:\/\//.test(r.source));const keys=['revenue','net'].filter(k=>Number.isFinite(r[k]));count+=keys.length;const seed={symbol:t,reports:[{...r,...Object.fromEntries(keys.map(k=>[k,0]))}]};const c=S.merge(seed,t,b).reports.find(x=>x.end===r.end);for(const k of keys)assert.equal(c[k],0,'known zero must be preserved');}
}
assert.equal(count,139);assert.equal(Object.keys(b.records).length,28);assert.equal(JSON.stringify(b),original);assert(!S.merge({},'GOOG',b,Date.parse('2000-01-01')).reports);assert.deepEqual(S.merge({symbol:'META'},'GOOG',b),{symbol:'META'});
assert(!S.merge({},'IBIT',b).reports);console.log('Public supplement: 139 exact-source fields, 28 identities, zero preservation, idempotency and future guards passed');

const {mergeAnnual}=require('../scripts/u-inputs.cjs');const prior={financial:{currency:'USD'},annual:{source:'https://example.test/old',published:'2026-02-01',years:[2021,2022,2023,2024,2025].map(y=>({end:y+'-12-31',net:1}))}};
const part={source:'https://example.test/partial',published:'2026-02-01',years:[{end:'2025-12-31',net:1}]};
assert.equal(mergeAnnual(part,prior,'USD',Date.parse('2026-12-31')).years.length,5,'partial cache cannot displace full verified annual series');
assert.equal(mergeAnnual({...part},prior,'EUR',Date.parse('2026-12-31')).years.length,1,'no cross-currency merge');
assert.equal(mergeAnnual({source:part.source,published:'2020-01-01',years:[{end:'2025-12-31',net:0}]},prior,'USD',Date.parse('2026-12-31')).years.at(-1).net,1,'older record must not replace newer evidence');
console.log('Partial annual source preservation and currency/date precedence passed');
