"""Isolated proxy outage. Uses a real Tencent request on recovery."""
from pathlib import Path
import tempfile,shutil,os,subprocess,time,json
with tempfile.TemporaryDirectory() as d:
 p=Path(d)
 for f in ['service.cjs','live.cjs','review.cjs','manifest.webmanifest','quotes.cjs','pool.cjs','seed.json','sessions.json']:
  shutil.copy(f,p)
 (p/'service.cjs').write_text((p/'service.cjs').read_text().replace('port = 8832','port=18832').replace("if (!s.paused || force) {","if(false){"))
 (p/'public').mkdir();(p/'public/index.html').touch()
 curl=shutil.which('curl')
 (p/'curl').write_text('#!/bin/sh\nif test -f outage; then export HTTPS_PROXY=http://127.0.0.1:1 https_proxy=http://127.0.0.1:1; fi\nexec '+curl+' "$@"\n')
 (p/'curl').chmod(0o700);(p/'outage').touch()
 env=dict(os.environ,PATH=d+':'+os.environ['PATH'])
 proc=subprocess.Popen(['node','service.cjs'],cwd=d,env=env)
 try:
  time.sleep(.7)
  def request(cmd):
   subprocess.run([curl,'-sSf','-H','Origin: http://127.0.0.1:18832','-H','X-AV: 22','-d',json.dumps({'cmd':cmd}),'http://127.0.0.1:18832/worker'],stdout=subprocess.DEVNULL,check=True)
  def state():return json.loads((p/'private/worker.json').read_text())
  if not (p/'private/worker.json').exists() or not state()['jobs'].get('行情'):request('now')
  time.sleep(1);print(state()['jobs'],flush=True)
  assert state()['jobs']['行情']['failures']==1
  assert subprocess.run(['node','service.cjs'],cwd=d,env=env,stderr=subprocess.DEVNULL,timeout=4).returncode!=0
  (p/'outage').unlink()
  for i in range(40):
   time.sleep(1)
   if state()['count']:break
  assert state()['count']==1 and state()['jobs']['行情']['failures']==0
  print('恢复成功',state()['requests'],state()['bytes'],len(state()['quotes']))
 finally:proc.terminate();proc.wait()
