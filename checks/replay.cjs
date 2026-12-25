// Run with node checks/replay.cjs <unused-directory> from the repository root.
// The resulting demo and failure fixtures remain available for manual review.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const cli = path.resolve(__dirname, '../skills/build-replay-video/scripts/replay.cjs')
assert(process.argv[2], 'Supply a new scratch directory')
const root = path.resolve(process.argv[2])
assert(!fs.existsSync(root), 'Choose a new scratch directory')
function run(command, extra = [], failure = false) {
  const r = spawnSync(process.execPath, [cli, command, root, ...extra], {
    encoding: 'utf8',
    timeout: 180000,
  })
  if (r.error) throw r.error
  if (failure) assert.notEqual(r.status, 0, 'Invalid input accepted')
  else assert.equal(r.status, 0, r.stderr)
  return r.stdout
}
run('demo')
run('demo', [], true)
const file = path.join(root, '工程/story.json')
const src = JSON.parse(fs.readFileSync(file, 'utf8'))
run('validate')
run('preview')
assert(fs.statSync(path.join(root, '过程/分镜预览_01.jpg')).size > 1000)
const s = src.scenes.find((s) => s.type === 'step')
function scene(x) {
  fs.writeFileSync(
    file,
    JSON.stringify({ ...src, cover: 0.3, scenes: [{ ...s, duration: 1, ...x }] }),
  )
}
for (let x of [
  { focus: [1.1, 0] },
  { caption: 'unpaired *' },
  { duration: -1 },
  { visual: '../missing.jpg' },
  { type: 'stack', layers: [s.visual] },
]) {
  scene(x)
  run('validate', [], true)
}
scene({})
run('render', ['720'])
const base = path.join(root, '成品', src.title + '_720p30')
const first = fs.readFileSync(base + '.mp4')
assert(first.length > 1024)
assert(fs.readFileSync(base + '.srt', 'utf8').includes('00:00:01,000'))
scene({ visual: '成品/' + path.basename(base) + '.mp4', speed: 2 })
run('validate', [], true)
scene({ visual: '成品/' + path.basename(base) + '.mp4', speed: 0.75, in: 0.125 })
run('render', ['720'])
assert.deepEqual(fs.readFileSync(base + '.mp4'), first)
const result = JSON.parse(fs.readFileSync(base + '_v2.qc.json', 'utf8'))
assert(result.decoded)
assert.equal(Number(result.video.nb_frames), 30)
assert.equal(result.video.height, 720)
assert.equal(result.audio, null)
fs.writeFileSync(file, JSON.stringify(src, null, 2) + '\n')
console.log(
  'Passed: demo, validation failures, preview, encode, clip decode, subtitles, QC, output versioning.',
)
