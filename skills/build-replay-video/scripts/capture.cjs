// Reads the current canvas of a user-selected session. No project edits or switching.
const fs = require('node:fs'),
  path = require('node:path'),
  { spawnSync } = require('node:child_process')
const [project, session, label, mode = 'canvas'] = process.argv.slice(2)
if (
  !project ||
  !session ||
  !label ||
  !/^[-a-zA-Z0-9_]+$/.test(session) ||
  !/^[\p{L}\p{N}_-]{1,70}$/u.test(label) ||
  !['canvas', 'pcb', 'sch'].includes(mode)
) {
  console.error('node scripts/capture.cjs PROJECT SESSION LABEL [canvas|pcb|sch]')
  process.exit(2)
}
function invoke(code) {
  const bin = process.env.EDA_CLI || (process.platform === 'win32' ? 'lceda-pro.exe' : 'lceda-pro')
  const r = spawnSync(
    bin,
    ['invoke', '--session', session, '--code-file', '-', '--timeout', '60000'],
    { input: code, encoding: 'utf8', maxBuffer: 12 * 1024 * 1024, timeout: 70000 },
  )
  if (r.error) throw r.error
  const data = JSON.parse(r.stdout)
  if (!data.ok || r.status !== 0) throw Error(data.error?.message || 'EDA invocation failed')
  return data.value
}
const target = path.join(fs.realpathSync(project), '素材')
fs.mkdirSync(target, { recursive: true })
if (fs.realpathSync(target) !== target) throw Error('Use a local, non-linked asset directory')
const base = path.join(target, label)
if (fs.existsSync(base + '.png') || fs.existsSync(base + '.json'))
  throw Error('Pick another label to preserve existing files')
const encoded = invoke(`
const blob=await eda.dmt_EditorControl.getCurrentRenderedAreaImage()
if(!blob?.size)throw Error('Activate a schematic page or PCB first')
const bytes=new Uint8Array(await blob.arrayBuffer())
let s=''
for(let k=0;k<bytes.length;k+=10000)s+=String.fromCharCode(...bytes.slice(k,k+10000))
return btoa(s)`)
const png = Buffer.from(encoded, 'base64')
if (png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a')
  throw Error('Expected PNG from the active document')
fs.writeFileSync(base + '.png', png, { flag: 'wx' })
console.log(base + '.png')
let details
if (mode === 'pcb')
  details = invoke(`
const stack=await eda.pcb_Layer.getStackup()
const drc=await eda.pcb_Drc.checkDetailed()
const rats=await eda.pcb_Document.getRatlines()
return {layers:stack.layers.filter(l=>l.kind==='copper').map(l=>l.layerId),
 parts:(await eda.pcb_PrimitiveComponent.getAll()).length,
 vias:(await eda.pcb_PrimitiveVia.getAll()).length,
 rules:await eda.pcb_Drc.getCurrentRuleConfigurationName(),
 state:drc.state,failedItems:drc.failedItems,totalCount:drc.totalCount,ratlines:rats.items.length}`)
if (mode === 'sch')
  details = invoke(`
const v=await eda.sch_Drc.check(true,false,true)
if(!Array.isArray(v))throw Error('Unable to read schematic checks')
return {total:v.length,groups:v.reduce((d,x)=>{const key=x.type+' '+x.rule;d[key]=(d[key]||0)+1;return d},{})}`)
if (details) {
  if (
    mode === 'pcb' &&
    (!details.layers?.length ||
      !details.state ||
      ![
        details.totalCount,
        details.failedItems,
        details.ratlines,
        details.parts,
        details.vias,
      ].every(Number.isInteger))
  )
    throw Error('Incomplete PCB response. Do not infer a pass.')
  fs.writeFileSync(base + '.json', JSON.stringify(details, null, 2) + '\n', { flag: 'wx' })
  console.log(details)
}
