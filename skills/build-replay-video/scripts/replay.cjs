const fs = require('node:fs'),
  path = require('node:path'),
  { spawn, spawnSync } = require('node:child_process'),
  { once } = require('node:events')
const { createCanvas, GlobalFonts, loadImage, ImageData } = require('@napi-rs/canvas')
const paint = require('./paint.cjs')
const fps = 30
function need(v, message) {
  if (!v) throw Error(message)
}
function exec(bin, args, opts = {}) {
  const r = spawnSync(bin, args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, ...opts })
  if (r.error) throw r.error
  need(r.status === 0, bin + ' ' + String(r.stderr).slice(-500))
  return r.stdout
}
const ffargs = ['-v', 'error', '-nostdin', '-protocol_whitelist', 'file,pipe']
function probe(file) {
  return JSON.parse(
    exec('ffprobe', [
      '-v',
      'error',
      '-protocol_whitelist',
      'file,pipe',
      '-show_entries',
      'format=duration:stream=codec_type,codec_name,width,height,duration,nb_frames,sample_rate,channels,avg_frame_rate',
      '-of',
      'json',
      file,
    ]),
  )
}
function doctor() {
  need(Number(process.versions.node.split('.')[0]) >= 20, 'Need Node 20+')
  const ff = exec('ffmpeg', ['-v', 'error', '-encoders'])
  need(ff.includes('libx264') && ff.includes(' aac '), 'FFmpeg needs libx264 and AAC')
  exec('ffprobe', ['-version'])
  console.log('OK  Node ' + process.versions.node + ' / Canvas / FFmpeg / ffprobe')
  const fonts = GlobalFonts.families.filter((f) =>
    /YaHei|Noto Sans (CJK )?SC|PingFang SC|WenQuanYi/.test(f.family),
  )
  if (!fonts.length)
    console.warn('Check CJK fonts in preview. Install Noto Sans CJK SC or set story.font.')
}
function init(project, demo) {
  need(!fs.existsSync(project), 'Choose a new project directory. Nothing overwritten.')
  fs.mkdirSync(project, { recursive: true })
  for (let name of ['素材', '工程', '过程', '成品']) fs.mkdirSync(path.join(project, name))
  let spec = demo
    ? require('./example.cjs')(project)
    : {
        title: '新项目',
        subtitle: '操作过程',
        brand: 'BUILD LAB',
        mode: '过程回放',
        scenes: [
          { type: 'challenge', duration: 3, title: '从哪一步开始？', subtitle: '先看输入条件' },
          {
            type: 'step',
            duration: 5,
            visual: '素材/01-画布.png',
            phase: '设计',
            heading: '绘制轮廓',
            lines: ['请填写本次实际步骤'],
            caption: '先确定*项目边界*。',
            focus: [0.5, 0.4],
            zoom: 1.3,
          },
          { type: 'end', duration: 2 },
        ],
      }
  fs.writeFileSync(path.join(project, '工程', 'story.json'), JSON.stringify(spec, null, 2) + '\n')
  fs.writeFileSync(
    path.join(project, 'README.md'),
    '# ' +
      spec.title +
      '\n\n分镜见 工程/story.json。素材路径相对项目目录。成片与字幕在 成品 目录。\n\n## 记录\n',
  )
  console.log('Created', project)
}
function text(v, k, limit = 64) {
  need(
    typeof v === 'string' && v.trim() && v.length <= limit && !/[\x00-\x1f]/.test(v),
    k + ' needs 1–' + limit + ' characters on one line',
  )
}
function num(v, k, a, b) {
  need(Number.isFinite(v) && v >= a && v <= b, k + ' must be ' + a + '…' + b)
}
function arr(v, k, a, b) {
  need(
    Array.isArray(v) && v.length >= a && v.length <= b,
    k + ' requires ' + a + '…' + b + ' entries',
  )
}
function words(v, k, a, b, n) {
  arr(v, k, a, b)
  v.forEach((x) => text(x, k, n))
}
const videoExt = /\.(mp4|webm|mov|mkv|m4v)$/i
function inside(root, file) {
  const rel = path.relative(root, file)
  return rel !== '' && rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel)
}
function prepare(root) {
  root = fs.realpathSync(root)
  function local(name) {
    text(name, 'Relative file path', 320)
    const p = path.resolve(root, name)
    need(
      !path.isAbsolute(name) &&
        inside(root, p) &&
        fs.existsSync(p) &&
        inside(root, fs.realpathSync(p)) &&
        fs.statSync(p).isFile(),
      'Missing or external project file: ' + name,
    )
    return p
  }
  const story = JSON.parse(fs.readFileSync(local('工程/story.json'), 'utf8').replace(/^\uFEFF/, ''))
  if (story.font) {
    const file = local(story.font)
    need(
      /\.(ttf|otf|ttc)$/i.test(file) && GlobalFonts.registerFromPath(file, 'ReplayCJK'),
      'Unable to register font',
    )
  }
  text(story.title, 'title', 38)
  text(story.brand, 'brand', 26)
  text(story.mode, 'mode', 16)
  if (story.subtitle != null) text(story.subtitle, 'subtitle', 50)
  arr(story.scenes, 'scenes', 1, 150)
  let frames = 0
  const meta = new Map()
  function media(name, type) {
    const file = local(name)
    if (!meta.has(file)) meta.set(file, probe(file))
    let data = meta.get(file),
      st = data.streams.find((s) => s.codec_type === type)
    need(st, 'Missing ' + type + ' stream: ' + name)
    return {
      file,
      seconds: Number(st.duration || data.format?.duration),
      width: st.width,
      height: st.height,
    }
  }
  let shots = story.scenes.map((s, i) => {
    const k = 'scene ' + (i + 1) + ' '
    need(
      s &&
        [
          'questions',
          'challenge',
          'reveal',
          'step',
          'showcase',
          'stack',
          'results',
          'end',
        ].includes(s.type),
      k + 'unknown type',
    )
    num(s.duration, k + 'duration', 0.6, 120)
    let n = Math.round(fps * s.duration),
      start = frames
    frames += n
    s.duration = n / fps
    for (const [key, max] of Object.entries({
      caption: 48,
      note: 70,
      phase: 12,
      heading: 32,
      title: 42,
      tag: 18,
      subtitle: 62,
    })) {
      if (s[key] != null) text(s[key], k + key, max)
    }
    for (let v of [s.caption, s.title])
      if (v) need((v.split('*').length - 1) % 2 === 0, k + 'unpaired *')
    if (s.accent != null)
      need(
        ['blue', 'mint', 'green', 'amber', 'red', 'purple'].includes(s.accent),
        k + 'invalid accent',
      )
    if (s.side != null) need(['left', 'right'].includes(s.side), k + 'side left/right')
    if (s.fit != null) need(['contain', 'cover'].includes(s.fit), k + 'fit contain/cover')
    if (s.focus != null) {
      arr(s.focus, k + 'focus', 2, 2)
      s.focus.forEach((f) => num(f, k + 'focus', 0, 1))
    }
    num(s.zoom ?? 1, k + 'zoom', 1, 5)
    if (s.type === 'questions') {
      text(s.title, k + 'title')
      arr(s.cards, k + 'cards', 3, 6)
      s.cards.forEach((card) => {
        need(typeof card === 'string', k + 'cards')
        words(card.split('\n'), k + 'card', 1, 2, 30)
      })
    }
    if (s.type === 'challenge') {
      text(s.title, k + 'title')
      text(s.subtitle, k + 'subtitle')
    }
    if (s.type === 'reveal') words(s.facts, k + 'facts', 1, 4, 32)
    if (s.type === 'step') {
      text(s.phase, k + 'phase', 12)
      words(s.lines, k + 'lines', 1, 8, 55)
    }
    if (s.type === 'results') {
      arr(s.metrics, k + 'metrics', 1, 4)
      s.metrics.forEach((q) => words(q, k + 'metric', 2, 2, 25))
      words(s.lines, k + 'lines', 1, 4, 60)
    }
    if (['step', 'showcase', 'reveal'].includes(s.type)) text(s.visual, k + 'visual', 320)
    let source
    if (s.type === 'stack') {
      words(s.layers, k + 'layers', 2, 6, 320)
      if (s.labels) words(s.labels, k + 'labels', s.layers.length, s.layers.length, 14)
      const planes = s.layers.map((v) => {
        need(/\.(png|jpe?g|webp)$/i.test(v), k + 'layers require images')
        return media(v, 'video')
      })
      need(
        planes.every((v) => v.width === planes[0].width && v.height === planes[0].height),
        k + 'layer image sizes differ',
      )
      source = { planes }
    }
    if (s.visual) {
      need(
        ['step', 'showcase', 'reveal', 'results'].includes(s.type),
        k + 'visual requires a media scene',
      )
      need(
        videoExt.test(s.visual) || /\.(png|webp|jpe?g)$/i.test(s.visual),
        k + 'unsupported visual format',
      )
      source = media(s.visual, 'video')
      source.clip = videoExt.test(s.visual)
      if (source.clip) {
        num(s.in ?? 0, k + 'in', 0, 86400)
        num(s.speed ?? 1, k + 'speed', 0.25, 50)
        need(
          (s.in ?? 0) + s.duration * (s.speed ?? 1) <= source.seconds + 0.03,
          k + 'clip too short: ' + s.visual,
        )
      } else need(s.in == null && s.speed == null, k + 'in/speed require video')
    }
    return { s, i, start, n, source }
  })
  const seconds = frames / fps
  let cover =
    story.cover ?? (shots.find((o) => o.s.type === 'reveal') || shots[0]).start / fps + 0.45
  num(cover, 'cover', 0, seconds - 1 / fps)
  const audio = []
  function input(a, music) {
    need(
      a && /\.(wav|mp3|m4a|aac|flac|ogg)$/i.test(a.file),
      'Audio requires a local music/effect file',
    )
    const src = media(a.file, 'audio'),
      at = music ? 0 : a.at
    num(at, 'audio.at', 0, seconds - 0.01)
    num(a.gainDb ?? 0, 'gainDb', -60, 12)
    need(src.seconds > 0, 'Empty audio: ' + a.file)
    if (music)
      need(
        src.seconds >= seconds - 0.05 || a.loop === true,
        'Music is shorter than video. Supply a longer file or set loop=true.',
      )
    audio.push({ ...src, at, loop: music && a.loop === true, gain: a.gainDb ?? 0 })
  }
  if (story.music) input(story.music, true)
  if (story.cues) {
    arr(story.cues, 'cues', 0, 96)
    story.cues.forEach((a) => input(a, false))
  }
  const dirs = ['过程', '成品'].map((d) => {
    let dir = path.join(root, d)
    fs.mkdirSync(dir, { recursive: true })
    need(inside(root, fs.realpathSync(dir)), 'External output folder')
    return dir
  })
  console.log(
    shots.length +
      ' scenes  /  ' +
      frames +
      ' frames  /  ' +
      seconds.toFixed(3) +
      's  /  ' +
      (audio.length ? 'audio mix' : 'silent'),
  )
  return {
    story,
    root,
    shots,
    seconds,
    frames,
    audio,
    cover: Math.round(cover * fps),
    work: dirs[0],
    dest: dirs[1],
  }
}
// FFmpeg auto-rotates mobile footage. Decode to a bounded stream, even for long clips.
function clipArgs(shot, sample) {
  const { s, source, n } = shot,
    speed = s.speed ?? 1
  const input = (s.in ?? 0) + (sample == null ? 0 : (sample / fps) * speed)
  const filter =
    'setpts=(PTS-STARTPTS)/' +
    speed +
    ',fps=30:round=up,scale=1600:900:force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1,tpad=stop_mode=clone:stop_duration=1'
  return [
    ...ffargs,
    '-ss',
    String(input),
    '-i',
    source.file,
    '-an',
    '-vf',
    filter,
    '-frames:v',
    String(sample == null ? n : 1),
  ]
}
async function poster(shot, i) {
  const src = shot.source
  if (!src) return null
  if (src.planes) return Promise.all(src.planes.map((v) => loadImage(v.file)))
  if (!src.clip) return loadImage(src.file)
  const buf = exec(
    'ffmpeg',
    [...clipArgs(shot, i), '-f', 'image2pipe', '-vcodec', 'png', 'pipe:1'],
    { encoding: null },
  )
  need(buf.length, 'No video frame: ' + src.file)
  return loadImage(buf)
}
async function* visuals(shot) {
  if (!shot.source?.clip) {
    let img = await poster(shot, 0)
    for (let i = 0; i < shot.n; i++) yield img
    return
  }
  // pipe PPM frames so orientation and scaled dimensions travel with each image
  const proc = spawn(
    'ffmpeg',
    [...clipArgs(shot), '-f', 'image2pipe', '-vcodec', 'ppm', 'pipe:1'],
    { stdio: ['ignore', 'pipe', 'inherit'] },
  )
  let done = once(proc, 'exit'),
    count = 0,
    buf = Buffer.alloc(0),
    image,
    bytes
  try {
    for await (let block of proc.stdout) {
      buf = Buffer.concat([buf, block])
      while (buf.length > 32) {
        const m = /^P6\s+(\d+)\s+(\d+)\s+255\n/.exec(buf.toString('ascii', 0, 32))
        need(m, 'Invalid PPM stream')
        const w = +m[1],
          h = +m[2],
          start = m[0].length,
          end = start + 3 * w * h
        if (buf.length < end) break
        if (!image) {
          image = createCanvas(w, h)
          bytes = new Uint8ClampedArray(w * h * 4)
          bytes.fill(255)
        }
        for (let a = start, b = 0; a < end; a += 3, b += 4) {
          bytes[b] = buf[a]
          bytes[b + 1] = buf[a + 1]
          bytes[b + 2] = buf[a + 2]
        }
        image.getContext('2d').putImageData(new ImageData(bytes, w, h), 0, 0)
        buf = buf.subarray(end)
        count++
        yield image
      }
    }
    need((await done)[0] === 0 && count === shot.n, 'Clip decode failed for ' + shot.source.file)
  } finally {
    if (proc.exitCode === null) proc.kill()
  }
}
function ffOutput(plan, canvas, file) {
  const args = [
    '-v',
    'error',
    '-nostdin',
    '-n',
    '-f',
    'rawvideo',
    '-video_size',
    canvas.width + 'x' + canvas.height,
    '-pixel_format',
    'rgba',
    '-framerate',
    '30',
    '-i',
    'pipe:0',
  ]
  let mix = [],
    labels = ''
  for (let [i, a] of plan.audio.entries()) {
    if (a.loop) args.push('-stream_loop', '-1')
    args.push('-protocol_whitelist', 'file,pipe', '-i', a.file)
    mix.push(
      '[' +
        (i + 1) +
        ':a:0]aresample=48000,asetpts=PTS-STARTPTS,volume=' +
        a.gain +
        'dB,adelay=' +
        Math.round(1000 * a.at) +
        ':all=1[a' +
        i +
        ']',
    )
    labels += '[a' + i + ']'
  }
  if (labels) {
    mix.push(
      labels +
        'amix=inputs=' +
        plan.audio.length +
        ':normalize=0:duration=longest,apad,atrim=0:' +
        plan.seconds +
        ',afade=t=out:st=' +
        Math.max(0, plan.seconds - 0.38) +
        ':d=0.36,alimiter=limit=0.85:level=0:latency=1[out]',
    )
    args.push(
      '-filter_complex',
      mix.join(';'),
      '-map',
      '0:v:0',
      '-map',
      '[out]',
      '-c:a',
      'aac',
      '-b:a',
      '224k',
      '-ar',
      '48000',
      '-ac',
      '2',
    )
  } else args.push('-an')
  return [
    ...args,
    '-t',
    String(plan.seconds),
    '-vf',
    'scale=in_range=full:out_range=limited:out_color_matrix=bt709,format=yuv420p',
    '-colorspace',
    'bt709',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-map_metadata',
    '-1',
    '-c:v',
    'libx264',
    '-crf',
    '16',
    '-preset',
    'veryfast',
    '-g',
    '60',
    '-movflags',
    '+faststart',
    file,
  ]
}
function frame(canvas, plan, shot, i, img) {
  paint(canvas, plan.story, shot.i, i / shot.n, (shot.start + i) / fps, plan.seconds, img)
}
function stamp(i) {
  return new Date(Math.round((i * 1000) / fps)).toISOString().slice(11, 23).replace('.', ',')
}
function srt(plan) {
  let i = 0
  return plan.shots
    .filter((q) => q.s.caption)
    .map(
      (q) =>
        [
          String(++i),
          stamp(q.start) + ' --> ' + stamp(q.start + q.n),
          q.s.caption.replaceAll('*', ''),
          q.s.note || '',
        ]
          .filter(Boolean)
          .join('\n') + '\n',
    )
    .join('\n')
}
function unique(dir, prefix) {
  let name = prefix
  for (let i = 2; fs.readdirSync(dir).some((f) => f.startsWith(name + '.')); i++)
    name = prefix + '_v' + i
  return path.join(dir, name)
}
async function preview(plan) {
  const canvas = createCanvas(1280, 720)
  for (let offset = 0; offset < plan.shots.length; offset += 12) {
    const group = plan.shots.slice(offset, offset + 12)
    const index = createCanvas(1440, Math.ceil(group.length / 3) * 300),
      c = index.getContext('2d')
    c.fillStyle = '#101721'
    c.fillRect(0, 0, index.width, index.height)
    for (let [j, s] of group.entries()) {
      let i = Math.floor(s.n * 0.55),
        x = (j % 3) * 480,
        y = Math.floor(j / 3) * 300
      frame(canvas, plan, s, i, await poster(s, i))
      c.drawImage(canvas, x, y, 480, 270)
      c.font = '15px monospace'
      c.fillStyle = '#68f5d2'
      c.fillText(
        String(s.i + 1).padStart(2, '0') + '   ' + stamp(s.start) + '   ' + s.s.type,
        x + 12,
        y + 290,
      )
    }
    let file = unique(plan.work, '分镜预览_' + String(offset / 12 + 1).padStart(2, '0')) + '.jpg'
    fs.writeFileSync(file, index.toBuffer('image/jpeg', 92), { flag: 'wx' })
    console.log(file)
  }
}
function check(file, expected) {
  const info = probe(file),
    v = info.streams.find((s) => s.codec_type === 'video'),
    a = info.streams.find((s) => s.codec_type === 'audio')
  need(v && v.codec_name === 'h264', 'No H.264 video')
  need(v.avg_frame_rate === '30/1', 'Frame rate is not 30 fps')
  if (expected) {
    need(+v.nb_frames === expected.frames, 'Wrong frame count')
    need(v.width === expected.width && v.height === expected.height, 'Wrong resolution')
    need(!!a === !!expected.audio.length, 'Audio track mismatch')
  }
  if (a) need(Math.abs(+v.duration - Number(a.duration)) < 0.08, 'Audio/video duration mismatch')
  const r = spawnSync(
    'ffmpeg',
    [
      '-nostdin',
      '-hide_banner',
      '-nostats',
      '-xerror',
      '-i',
      file,
      '-vf',
      'blackdetect=d=0.25:pix_th=0.10,freezedetect=n=-60dB:d=1.5',
      ...(a ? ['-af', 'ebur128=peak=true:framelog=verbose,silencedetect=d=1.5:n=-48dB'] : []),
      '-f',
      'null',
      '-',
    ],
    { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 },
  )
  need(r.status === 0, 'Decode failed: ' + String(r.stderr).slice(-320))
  const lines = r.stderr.split(/\r?\n/)
  const warnings = lines
    .filter((s) => /black_start|freeze_start|silence_start/.test(s))
    .map((s) => s.replace(/^.*?\] /, ''))
  return {
    decoded: true,
    video: v,
    audio: a || null,
    levels: lines.filter((s) => /^\s+(I:|Peak:)/.test(s)).map((s) => s.trim()),
    review: warnings,
  }
}
async function render(plan, height) {
  const width = (height * 16) / 9
  const canvas = createCanvas(width, height)
  let title = plan.story.title
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}_-]+/gu, '-')
    .slice(0, 45)
  const base = unique(plan.dest, (title || 'Replay') + '_' + height + 'p30')
  let scratch = fs.mkdtempSync(path.join(plan.work, 'render-')),
    file = path.join(scratch, '画面.mp4')
  const proc = spawn('ffmpeg', ffOutput(plan, canvas, file), {
    stdio: ['pipe', 'ignore', 'inherit'],
  })
  let streamError
  proc.stdin.on('error', (e) => {
    streamError = e
  })
  let done = once(proc, 'exit')
  try {
    for (let shot of plan.shots) {
      let i = 0
      for await (let img of visuals(shot)) {
        frame(canvas, plan, shot, i, img)
        if (shot.start + i === plan.cover)
          fs.writeFileSync(path.join(scratch, '封面.jpg'), canvas.toBuffer('image/jpeg', 95))
        if (streamError || proc.exitCode !== null) throw Error('Encoder stopped early')
        if (!proc.stdin.write(Buffer.from(canvas.data()))) await once(proc.stdin, 'drain')
        i++
      }
      console.log(shot.i + 1 + '/' + plan.shots.length, shot.s.type)
    }
    proc.stdin.end()
    need((await done)[0] === 0, 'Encoder failed')
  } finally {
    if (proc.exitCode === null) proc.kill()
  }
  const qa = check(file, { ...plan, width, height })
  const write = (suffix, data) => fs.writeFileSync(base + suffix, data, { flag: 'wx' })
  write('.jpg', fs.readFileSync(path.join(scratch, '封面.jpg')))
  if (srt(plan)) write('.srt', srt(plan))
  write('.qc.json', JSON.stringify(qa, null, 2) + '\n')
  fs.copyFileSync(file, base + '.mp4', fs.constants.COPYFILE_EXCL)
  fs.unlinkSync(file)
  fs.unlinkSync(path.join(scratch, '封面.jpg'))
  fs.rmdirSync(scratch)
  console.log(
    base + '.mp4',
    qa.review.length ? 'Review QC flags: ' + qa.review.length : 'Decoded OK',
  )
}
async function main() {
  const [command, target, flag] = process.argv.slice(2)
  if (command === 'doctor') return doctor()
  if (!target || !['demo', 'init', 'preview', 'validate', 'render', 'check'].includes(command)) {
    console.log(
      'node scripts/replay.cjs doctor | demo NEW_DIR | init NEW_DIR | validate DIR | preview DIR | render DIR [720|1080] | check FILE.mp4',
    )
    process.exitCode = command === '--help' ? 0 : 2
    return
  }
  const p = path.resolve(target)
  if (command === 'demo' || command === 'init') return init(p, command === 'demo')
  if (command === 'check') return console.log(JSON.stringify(check(p), null, 2))
  const plan = prepare(p)
  if (command === 'validate') return
  if (command === 'preview') return preview(plan)
  const size = Number(flag || 1080)
  need([720, 1080].includes(size), 'Select 720 or 1080')
  return render(plan, size)
}
main().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
