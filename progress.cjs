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
    visit(t)
  })
}
function pick(db) {
  const ready = (t) =>
    t.scope === '自动' && t.depends_on.every((id) => db.tasks.some((x) => x.id === id && x.status === 'DONE'))
  return (
    db.tasks.find((t) => t.status === 'ACTIVE') ||
    db.tasks.find((t) => ready(t) && t.status === 'VERIFY') ||
    db.tasks.find((t) => ready(t) && t.status === 'TODO')
  )
}
function render(d) {
  const ts = d.tasks,
    brokers = ts.filter((t) => /^B0[5-8]$/.test(t.id) && t.status === 'BLOCKED'),
    a = ts.find((t) => t.status === 'ACTIVE'),
    n = pick(d),
    done = ts.filter((t) => t.status === 'DONE').sort((x, y) => y.updated_at.localeCompare(x.updated_at))[0],
    name = (t) => (t ? t.id + ' ' + t.title : '无')
  return (
    [
      '# AlphaValue 开发进度',
      d.updated + ' · ' + d.branch + ' · 仅当前工作区可恢复',
      '最近验收　' + name(done) + ' ' + (done?.evidence.at(-1) || ''),
      '当前工作　' + (d.paused ? '暂停' : a ? name(a) + ' · ' + a.next_action : '检查点已保存'),
      '下一项　' +
        (d.paused
          ? '暂停'
          : n
            ? name(n) + ' · 按依赖及任务顺序'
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
      '恢复　node progress.cjs check → [任务及证据](docs/tasks.json) · [变更](docs/decisions.md) · [手册](docs/AlphaValue_Codex.md)',
    ]
      .join('\n\n')
      .replaceAll('|\n\n|', '|\n|') + '\n'
  )
}
function run([cmd, key, status, note, next]) {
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
if (require.main === module) {
  const lock = '.progress.lock'
  fs.writeFileSync(lock, String(process.pid), { flag: 'wx' })
  try {
    run(process.argv.slice(2))
  } finally {
    fs.unlinkSync(lock)
  }
}
module.exports = { check, pick, render }
