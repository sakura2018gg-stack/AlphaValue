const fs = require('fs'),
  assert = require('assert/strict'),
  git = (...args) => require('child_process').execFileSync('git', args, { encoding: 'utf8' }).trim()
const file = 'docs/tasks.json',
  page = 'PROGRESS.md',
  read = (f) => fs.readFileSync(f, 'utf8')
function write(f, v) {
  fs.writeFileSync(f + '.tmp', v)
  fs.renameSync(f + '.tmp', f)
}
const now = () => new Date(Date.now() + 28800000).toISOString().slice(0, 19) + ' 北京'
function spec() {
  const book = read('docs/AlphaValue_Codex.md')
  assert(book.includes('修订 2 ｜'))
  let version
  const out = []
  for (const line of book.split('\n')) {
    if (line.startsWith('### ')) version = line.match(/· ([0-9.]+)/)?.[1]
    if (/^\| [A-Z]\d+ /.test(line)) {
      const [, id, dep, scope, title, acceptance] = line.split('|').map((x) => x.trim())
      out.push({ id, version, title, depends_on: dep === '-' ? [] : dep.split(','), scope, acceptance })
    }
  }
  if(fs.existsSync('docs/AlphaValue_V3.4-3.6_Codex.md')){
   const extra=read('docs/AlphaValue_V3.4-3.6_Codex.md')
   const deps={G01:[],G02:['G01'],G03:['G01'],G04:['G01'],G05:['G04'],G06:['G02','G03'],G07:['G06'],G08:['G06'],G09:['G06'],H01:['G01'],H02:['H01','G03','G06'],H03:['G02','G03','G04','G05','G06','G07','G08','G09','H01'],H04:['H03'],I01:['H03'],I02:['H01']}
   deps.I03=['G04','G08','H04'];deps.I04=Object.keys(deps)
   for(const block of extra.split('### ').slice(1)){
    const id=block.slice(0,3);if(!deps[id])continue
    out.push({id,version:id[0]==='G'?'3.4':id[0]==='H'?'3.5':'3.6',title:block.split('（')[0].slice(4).trim(),depends_on:deps[id],scope:'自动',acceptance:block.match(/验收[：:](.*)/)?.[1]?.trim()||block.split(String.fromCharCode(10)).slice(1).join(String.fromCharCode(10)).trim()})
   }
  }
  if(fs.existsSync('docs/AlphaValue_V3.7.md'))for(const line of read('docs/AlphaValue_V3.7.md').split(String.fromCharCode(10))){
    if(!/^\| J\d+(?:-R\d+)? /.test(line))continue
    const [,id,dep,scope,title,acceptance]=line.split('|').map(v=>v.trim())
    out.push({id,version:'3.7',title,depends_on:dep==='-'?[]:dep.split(','),scope,acceptance})
  }
  if(fs.existsSync('docs/AlphaValue_V3.8.md'))for(const line of read('docs/AlphaValue_V3.8.md').split('\n')){
    if(!/^\| K\d+ /.test(line))continue
    const [,id,dep,priority,title,acceptance]=line.split('|').map(v=>v.trim())
    out.push({id,version:'3.8',title,priority,depends_on:dep==='-'?[]:dep.split(','),scope:'自动',acceptance})
  }
  if(fs.existsSync('docs/AlphaValue_V3.8.1.md'))for(const line of read('docs/AlphaValue_V3.8.1.md').split('\n')){
    if(!/^\| P\d+(-[A-Z])? /.test(line))continue
    const [,id,dep,priority,title,acceptance,prior]=line.split('|').map(v=>v.trim())
    out.push({id,version:'3.8.1',title,priority,depends_on:dep==='-'?[]:dep.split(','),scope:'自动',acceptance,related:prior.split(',')})
  }
  const patch='docs/AlphaValue_V3.8.2_Codex.md'
  if(fs.existsSync(patch)){
    const titles=['版本基线','持仓复现','统一计价','持仓树','图标渠道','全幅图标','复盘分层','视觉规范','回归测试','阶段交付']
    const links=['P13 H03','P09','P09 K11','K11 P09','P02 P03','K06 P03','K17','P12','H03 P12','P13']
    for(const line of read(patch).split('\n')){
      if(!/^\| Q\d+ /.test(line))continue
      const [,id,priority,dep,acceptance]=line.split('|').map(v=>v.trim()),i=Number(id.slice(1))-1
      out.push({id,version:'3.8.2',title:titles[i],priority,depends_on:dep==='无'?[]:dep.split(','),scope:'自动',acceptance,related:links[i].split(' ')})
    }
  }
  for(const [i,title] of ['盘点与去冲突','只读查询','任务拆分与上下文控制','控制工具输出与联网','安装验证与回退'].entries())out.push({id:'L0'+(i+1),version:'流程L1',title,scope:'自动',depends_on:i===0?[]:i===4?['L03','L04']:['L0'+(i===3?2:i)],acceptance:'docs/AlphaValue_Codex_Lean.md L0'+(i+1)})
  if(fs.existsSync('docs/task-overrides.json'))for(const [id,patch] of Object.entries(JSON.parse(read('docs/task-overrides.json')))){const t=out.find(t=>t.id===id);if(t)Object.assign(t,patch);else out.push(patch)}
  assert(out.length && new Set(out.map((x) => x.id)).size === out.length)
  return out
}
function check(db) {
  const rows = spec(),
    map = new Map(db.tasks.map((t) => [t.id, t]))
  assert.equal(db.revision, 2)
  assert.equal(rows.length, db.tasks.length)
  assert(db.tasks.filter((t) => t.status === 'ACTIVE').length <= 1)
  function visit(t, path = []) {
    assert(t && !path.includes(t.id), '依赖缺失或环路')
    for (const id of t.depends_on) visit(map.get(id), path.concat(t.id))
  }
  rows.forEach((r, i) => {
    const t = db.tasks[i]
    for (const k in r) assert.deepEqual(t[k], r[k], r.id + ' 任务书不一致 ' + k)
    assert(
      ['TODO', 'ACTIVE', 'VERIFY', 'DONE', 'BLOCKED', 'DECISION', 'DEFERRED', 'SUPERSEDED'].includes(
        t.status,
      ),
    )
    assert(t.revision > 0 && t.updated_at && Array.isArray(t.evidence))
    if (t.status === 'DONE') assert(t.evidence.some((x) => x.trim()))
    if (['BLOCKED', 'DECISION'].includes(t.status)) assert(t.blocked_by)
    if(['3.8.1','3.8.2'].includes(t.version)){
      const levels=['planned','in-progress','code-complete','tested','local-verified','build-verified','deployed','online-verified','blocked','superseded']
      assert(levels.includes(t.delivery||'planned'))
      if(t.status==='DONE')assert(levels.slice(4,8).includes(t.delivery)&&t.evidence.length)
      if(['deployed','online-verified'].includes(t.delivery))assert(t.production_commit)
      if(t.delivery==='online-verified')assert(t.online_evidence)
    }
    visit(t)
  })
}
function pick(db) {
  const ready = (t) =>
    t.scope === '自动' && t.depends_on.every((id) => db.tasks.some((x) => x.id === id && (x.status === 'DONE'||(!t.strictDependencies&&['3.8.1','3.8.2'].includes(t.version)&&x.status==='BLOCKED'&&x.blocked_by&&x.evidence.length))))
  return (
    db.tasks.find((t) => t.status === 'ACTIVE') ||
    ['P0','P1'].map(p=>db.tasks.find(t=>t.version==='3.8.2' && t.priority===p && ready(t) && t.status==='TODO')).find(Boolean) ||
    ['P0','P1'].map(p=>db.tasks.find(t=>t.version==='3.8.1' && t.priority===p && ready(t) && t.status==='TODO')).find(Boolean) ||
    ['P0','P1'].map(p=>db.tasks.find(t=>t.version==='3.8' && t.priority===p && ready(t) && t.status==='TODO')).find(Boolean) ||
    db.tasks.find((t) => ready(t) && t.status === 'VERIFY' && !t.followup) ||
    db.tasks.find((t) => ready(t) && t.status === 'TODO')
  )
}
function render(d) {
  const ts = d.tasks,
    brokers = ts.filter((t) => /^B0[5-8]$/.test(t.id) && t.status === 'BLOCKED'),
    a = ts.find((t) => t.status === 'ACTIVE'),
    n = pick(d),
    done = ts.filter((t) => t.status === 'DONE').reverse().sort((x, y) => y.updated_at.localeCompare(x.updated_at))[0],
    name = (t) => (t ? t.id + ' ' + t.title : '无')
  return (
    [
      '# AlphaValue 开发进度',
      d.updated + ' · ' + d.branch + ' · 仅当前工作区可恢复',
      '最近验收　' + name(done) + ' ' + (done?.evidence.at(-1) || ''),
      '当前工作　' + (d.paused ? '暂停' : a ? name(a) + ' · ' + a.next_action : d.phase || '检查点已保存'),
      '下一项　' +
        (d.paused
          ? '暂停'
          : n
            ? name(n) + ' · ' + n.next_action
            : ts.some(t=>t.version==='3.8.2' && ['VERIFY','BLOCKED'].includes(t.status))
              ? '补验 '+ts.filter(t=>t.version==='3.8.2' && ['VERIFY','BLOCKED'].includes(t.status)).map(t=>t.id+' '+t.next_action).join('、')
            : brokers.length
              ? '收到对应样本后复核 ' + brokers.map((t) => t.id).join('、')
              : d.tasks.find(t=>t.id==='J02-R3' && t.status==='BLOCKED')?.next_action || '无可领取任务'),
      '需要你处理　' +
        (d.need ||
          (brokers.length
            ? '提供' +
              brokers.map((t) => t.blocked_by.split(' 需')[0]).join('、') +
              '的脱敏表头及少量示例行，A 股请注明券商。不要提供账号或凭证。'
            : '无')),
      '|版本|验收 / 自动|阻塞|待验收|候选 / 暂缓|取代|',
      '|---|---|---|---|---|---|',
      ...[...new Set(ts.map((t) => t.version))].map((v) => {
        const list = ts.filter((t) => t.version === v),
          ids = (s) => list.filter((t) => t.status === s).map((t) => t.id)
        return (
          '|' +
          [
            v,
            ids('DONE').length +
              ' / ' +
              list.filter((t) => t.scope === '自动' && t.status !== 'SUPERSEDED').length,
            ...['BLOCKED', 'VERIFY', 'DEFERRED', 'SUPERSEDED'].map((s) => ids(s).join(' ') || '—'),
          ].join('|') +
          '|'
        )
      }),
      ...ts
        .filter((t) => !brokers.includes(t) && ['BLOCKED', 'DECISION'].includes(t.status))
        .map((t) => t.id + ' ' + t.blocked_by),
      d.release,
      d.validation || '',
      '恢复　node progress.cjs check → node progress.cjs focus → [任务及证据](docs/tasks.json) · [变更](docs/decisions.md) · [手册](docs/AlphaValue_Codex.md)',
    ]
      .join('\n\n')
      .replaceAll('|\n\n|', '|\n|') + '\n'
  )
}
function run([cmd, key, status, note, next, delivery]) {
  const d = fs.existsSync(file)
    ? JSON.parse(read(file))
    : { revision: 2, tasks: [], release: '线上 2.2 · 2.3 起未合并、未部署、未在线验证。版本回归见任务证据。' }
  if (cmd === 'import') {
    const old = new Map(d.tasks.map((t) => [t.id, t]))
    assert([...old.keys()].every((id) => spec().some((t) => t.id === id)) && old.size === d.tasks.length)
    d.tasks = spec().map(
      (r) =>
        old.get(r.id) || {
          ...r,
          status: r.scope === '自动' ? 'TODO' : 'DEFERRED',
          revision: 1,
          evidence: [],
          blocked_by: '',
          next_action: r.acceptance,
          updated_at: now(),
        },
    )
  }
  check(d)
  if (cmd === 'status' || cmd === 'check') {
    assert.equal(read(page), render(d), '摘要过期')
    return console.log(cmd === 'status' ? read(page) : 'OK ' + d.tasks.length)
  }
  if (cmd === 'unblock') {
    const t = d.tasks.find((t) => t.id === key)
    assert(t?.status === 'BLOCKED' && status?.trim() && !d.tasks.some((t) => t.status === 'ACTIVE'))
    t.evidence.push(now() + ' 解除条件 ' + status)
    t.blocked_by = ''
    t.status = 'VERIFY'
    t.next_action = t.acceptance
    t.updated_at = now()
  } else if (cmd === 'pause' || cmd === 'resume') d.paused = cmd === 'pause'
  else if (cmd === 'next') {
    if (d.paused) return console.log('暂停')
    const t = pick(d)
    if (!t) return console.log('STOP')
    assert(t.status !== 'ACTIVE', '已领取 ' + t.id)
    Object.assign(t, {
      status: 'ACTIVE',
      ...(['3.8.1','3.8.2'].includes(t.version)?{delivery:'in-progress'}:{}),
      owner: require('crypto').randomUUID(),
      branch: git('branch', '--show-current'),
      base: git('rev-parse', 'HEAD'),
      paths: git('status', '--short'),
      last_test: t.evidence.at(-1) || '待验证',
      updated_at: now(),
    })
    console.log(t.id, t.owner, t.acceptance)
  } else if (cmd === 'save') {
    const t = d.tasks.find((t) => t.status === 'ACTIVE')
    assert(t && key === t.owner && note?.trim() && next)
    Object.assign(t, {
      status,
      paths: git('status', '--short'),
      last_test: note,
      next_action: next,
      updated_at: now(),
      blocked_by: ['BLOCKED', 'DECISION'].includes(status) ? next : '',
    })
    if(['3.8.1','3.8.2'].includes(t.version))t.delivery=delivery||({BLOCKED:'blocked',SUPERSEDED:'superseded',VERIFY:'code-complete'}[status]||'in-progress')
    t.evidence.push(now() + ' ' + note)
    if (status !== 'ACTIVE') delete t.owner
  } else assert(['render', 'import'].includes(cmd))
  check(d)
  if (
    cmd !== 'render' &&
    !(cmd === 'import' && d.updated && read(file) === JSON.stringify(d, null, 2) + '\n')
  ) {
    d.updated = now()
    d.branch = git('branch', '--show-current')
    write(file, JSON.stringify(d, null, 2) + '\n')
  }
  write(page, render(d))
}
function query(cmd,id){
 const d=JSON.parse(read(file))
 assert(d.revision===2&&Array.isArray(d.tasks),'账本格式损坏')
 const ids=new Map(d.tasks.map(t=>[t.id,t]))
 assert(ids.size===d.tasks.length,'任务ID重复')
 const visit=(t,path=[])=>{assert(t&&!path.includes(t.id),'依赖缺失或环路');for(const id of t.depends_on)visit(ids.get(id),path.concat(t.id))}
 for(const t of d.tasks){assert(t.id&&t.revision>0&&Array.isArray(t.depends_on),'任务格式损坏');visit(t)}
 assert(d.tasks.filter(t=>t.status==='ACTIVE').length<=1,'多个活动任务')
 const active=d.tasks.find(t=>t.status==='ACTIVE')
 const blocked=d.tasks.filter(t=>['BLOCKED','DECISION'].includes(t.status))
 const lock=fs.existsSync('.progress.lock')
 const next=d.paused?null:pick(d)
 if(cmd==='brief'){
  const recent=d.tasks.filter(t=>t.status==='DONE').sort((a,b)=>b.updated_at.localeCompare(a.updated_at))[0]
  return ['版本 '+(d.release||d.phase||'未记录'),'当前 '+(active?.id||'无活动任务'),
   '最近通过 '+(recent?.id||'无'),'下一项 '+(d.paused?'暂停':lock?'存在写锁':next?.id||'STOP'),
   '阻塞 '+blocked.length,'需决定 '+(d.need||'无')].join('\n')
 }
 const t=id?d.tasks.find(t=>t.id===id):active||next
 if(id&&!t)throw Error('未找到任务 '+id)
 if(!t)return JSON.stringify({state:'STOP',reason:d.paused?'暂停':lock?'存在写锁':blocked.some(t=>t.status==='DECISION')?'等待确认':blocked.length?'等待材料或阻塞解决':'已完成',next:blocked.map(t=>({id:t.id,reason:t.blocked_by}))})
 const deps=t.depends_on.map(id=>({id,status:d.tasks.find(t=>t.id===id)?.status||'缺失'}))
 return JSON.stringify({id:t.id,revision:t.revision,state:d.paused?'暂停':lock?'存在写锁':active?.id===t.id?'已有会话持有，按原身份恢复':next?.id===t.id?'可按 next 领取':'仅查看，受状态、依赖或授权约束',
  status:t.status,goal:t.title,acceptance:t.acceptance,depends_on:deps,
  constraints:'遵循 AGENTS.md 与 docs/LEAN.md 领域索引。保护历史和私有数据，发布、正式权重、付费及核心源变更须授权。',
  inputs:t.inputs||['docs/LEAN.md','docs/tasks.json #'+t.id,'docs/decisions.md'],
  last_failure:['BLOCKED','DECISION'].includes(t.status)?t.blocked_by:null,
  evidence:t.evidence?.length?'docs/tasks.json #'+t.id+' evidence 最后一条':null,next_action:t.next_action},null,2)
}
if (require.main === module && ['brief','focus'].includes(process.argv[2])) {
 try{console.log(query(process.argv[2],process.argv[3]))}catch(e){console.error(e.message);process.exitCode=1}
} else if (require.main === module) {
  const lock = '.progress.lock'
  fs.writeFileSync(lock, String(process.pid), { flag: 'wx' })
  try {
    run(process.argv.slice(2))
  } finally {
    fs.unlinkSync(lock)
  }
}
module.exports = { check, pick, render, query }
