"""Offline exchange schedule. pip install exchange-calendars==4.13.4"""
import exchange_calendars as xc, json
from pathlib import Path
out={}
for key, zone in [('XSHG','Asia/Shanghai'),('XHKG','Asia/Hong_Kong'),('XNYS','America/New_York')]:
    cal=xc.get_calendar(key,start='2025-01-01',end='2026-12-31' if key=='XSHG' else '2028-12-31')
    out[key]={d.strftime('%Y-%m-%d'):int(r.close.tz_convert(zone).strftime('%H%M')) for d,r in cal.schedule.iterrows()}
Path('sessions.json').write_text(json.dumps(out,separators=(',',':')))
