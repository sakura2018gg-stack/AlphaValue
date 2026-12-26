const fs=require('fs'),assert=require('node:assert/strict')
process.chdir(__dirname)
const html=fs.readFileSync('index.html','utf8')
new Function(html.split('<script>')[1].split('</script>')[0])
const {evaluate,validate,today}=new Function(html.split('/*MODEL*/')[1]+';return {evaluate,validate,today}')()
const file=fs.readdirSync('imports').filter(f=>/^AlphaValue-.*json$/.test(f)).sort().at(-1)
let x=validate(JSON.parse(fs.readFileSync('imports/'+file)))
assert.equal(Object.keys(x.quotes).length,48)
x.day=today();x.quotes.NVDA.date=x.day;x.models.NVDA={date:x.day,v:200,b:100}
x.factors.NVDA={}
assert.equal(evaluate(x,'NVDA').score,null)
x.events=[]
x.factors.NVDA={moat:100,spread:15,increment:15,growth:30,revenue:20,cash:1.2,debt:0,orders:30,inventory:0,revision:15,date:x.day,shocks:[{beta:1,z:2}],policy:1}
assert.equal(evaluate(x,'NVDA',120).grade,'S+')
assert.equal(evaluate(x,'NVDA',165).grade,'B')
x.events.push({tickers:['NVDA'],policyId:'export',date:x.day,stage:'生效',intensity:1,evidence:1,exposure:-1})
assert.equal(evaluate(x,'NVDA').parts[6],0)
x.events[0].risk=true
assert.equal(evaluate(x,'NVDA').score,null)
x.quotes.NVDA.p=-1;assert.throws(()=>validate(x))
console.log(file,'passed')
