"""Run from repository root. Never export balances, account IDs or transactions."""
import csv, json, re, glob
from pathlib import Path

def inventory():
    names = {}
    labels = {'MRVL':'Marvell Technology','CRWV':'CoreWeave'}
    for f in glob.glob('imports/*.json')+['bootstrap.json','seed.json','futu-snapshot.json','public/latest.json']:
        if not Path(f).exists(): continue
        d=json.load(open(f))
        for key in ('quotes','catalog'):
            names.update({t:q['name'] for t,q in d.get(key,{}).items()})
    aliases=dict(re.findall("'([^']+)':'([^']+)'",Path('app.html').read_text().split('const aliases={')[1].split('}')[0]))
    for name,t in aliases.items(): names.setdefault(t,name)
    for t in Path('catalog.cjs').read_text().split("const codes='")[1].split("'")[0].split():
        names.setdefault(t,t)
    for f in glob.glob('private/*.csv'):
        for r in csv.DictReader(open(f,encoding='utf-8-sig')):
            if r.get('symbol'): names.setdefault(r['symbol'],labels.get(r['symbol'],r['symbol']))
    for f in glob.glob('private/*.json'):
        d=json.load(open(f))
        if isinstance(d,dict):
            for v in d.get('positions',{}).values():
                for t in v.split(): names.setdefault(t,t)
    for p in Path('data').glob('*.json'):
        if re.fullmatch('[A-Z0-9]+',p.stem): names.setdefault(p.stem,p.stem)
    return {('HK' if len(t)==5 else 'CN')+':'+t if t.isdigit() else 'US:'+t:n for t,n in sorted(names.items())}
if __name__=='__main__': print(json.dumps(inventory(),ensure_ascii=False,indent=2))
