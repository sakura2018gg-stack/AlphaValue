"""Offline exchange schedule. pip install exchange-calendars==4.13.4"""
import exchange_calendars as xc, json
from datetime import date,timedelta
from pathlib import Path

# 上证函〔2026〕4229号, 2026-12-23. All closure intervals inclusive.
# Do not extrapolate beyond the exchange notice. Sources in qa/v381/calendar.md.
closures = [(101,103),(205,213),(403,405),(501,505),(609,609),(915,915),(1001,1007)]
def mainland_2027():
    out={}
    for i in range(365):
        d=date(2027,1,1)+timedelta(days=i)
        if d.weekday()<5 and not any(lo<=d.month*100+d.day<=hi for lo,hi in closures):
            out[d.isoformat()]=1500
    assert len(out)==243
    return out

def generate():
    out={}
    for key, zone in [('XSHG','Asia/Shanghai'),('XHKG','Asia/Hong_Kong'),('XNYS','America/New_York')]:
        cal=xc.get_calendar(key,start='2025-01-01',end='2026-12-31' if key=='XSHG' else '2028-12-31')
        out[key]={d.strftime('%Y-%m-%d'):int(r.close.tz_convert(zone).strftime('%H%M')) for d,r in cal.schedule.iterrows()}
    out['XSHG'].update(mainland_2027())
    return out

if __name__=='__main__':
    Path(__file__).with_name('sessions.json').write_text(json.dumps(generate(),separators=(',',':')))
