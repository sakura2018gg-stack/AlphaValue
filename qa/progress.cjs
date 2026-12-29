const fs = require('fs'),
  assert = require('assert/strict'),
  { spawnSync } = require('child_process')
const cwd = fs.mkdtempSync(require('path').join(require('os').tmpdir(), 'progress-'))
fs.mkdirSync(cwd + '/docs')
for (const f of ['progress.cjs', 'docs/AlphaValue_Codex.md']) fs.copyFileSync(f, cwd + '/' + f)
function cmd(...args) {
  return spawnSync(process.execPath, ['progress.cjs', ...args], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, GIT_DIR: require('path').resolve('.git'), GIT_WORK_TREE: cwd },
  })
}
const run = (...a) => {
  let x = cmd(...a)
  assert.equal(x.status, 0, x.stderr)
  return x.stdout.trim()
}
run('import')
const [id, key] = run('next').split(' ')
assert.equal(id, 'A01')
run('import')
assert(cmd('next').status)
run('save', key, 'DONE', 'isolated test', 'continue')
assert.match(run('next'), /^A02/)
run('check')
const path = cwd + '/docs/tasks.json',
  d = JSON.parse(fs.readFileSync(path))
const { pick, check } = require('../progress.cjs')
assert.equal(pick(d).id, 'A02')
d.tasks[1].status = 'DONE'
d.tasks[2].status = 'DONE'
d.tasks[3].status = 'BLOCKED'
assert.equal(pick(d).id, 'A05')
for (const t of d.tasks) t.status = 'DONE'
assert(!pick(d))
const f = cwd + '/docs/AlphaValue_Codex.md'
fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('| A01 | - |', '| A01 | A02 |'))
assert(cmd('import').status)
const db = JSON.parse(fs.readFileSync(path))
db.tasks[0].depends_on = ['A02']
fs.writeFileSync(path, JSON.stringify(db))
assert.match(cmd('check').stderr, /环路/)
console.log('isolated recovery, claim, revision conflict, cycle, skip, stop passed')
fs.writeFileSync(
  f,
  fs
    .readFileSync(f, 'utf8')
    .replace('| A01 | A02 |', '| A01 | - |')
    .replace('实现本地进度查询', '修订后的本地进度查询'),
)
db.tasks[0].depends_on = []
db.tasks[1].title = db.tasks[1].title.replace('实现本地进度查询', '修订后的本地进度查询')
db.tasks[1].revision++
db.tasks[1].status = 'VERIFY'
fs.writeFileSync(path, JSON.stringify(db))
run('render')
run('check')
assert.match(run('next'), /^A02/)
