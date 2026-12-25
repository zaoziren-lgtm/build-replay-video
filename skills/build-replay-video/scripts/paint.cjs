// Logical coordinates are 1920 by 1080. Only the backing store scales.
const { createCanvas } = require('@napi-rs/canvas')
const W = 1920,
  H = 1080,
  π = Math.PI,
  τ = 2 * π,
  rad = π / 180,
  sin = Math.sin,
  cos = Math.cos,
  abs = Math.abs
const M = '#2fe3cd',
  B = '#5595ff',
  Y = '#ffb12e',
  G = '#42e58e',
  R = '#ff6876',
  P = '#b494ff',
  wh = '#edf5ff',
  sl = '#a2b4ce',
  bg = '#060c16'
const cache = {}
let c,
  t = 0
const clamp = (x) => Math.max(0, Math.min(1, x)),
  lin = (a, b, v = t) => clamp((v - a) / (b - a)),
  smooth = (f) => f * f * (3 - 2 * f),
  S = (a, b, v = t) => smooth(lin(a, b, v)),
  out = (f) => 1 - (1 - f) ** 3,
  lerp = (a, b, u) => a + (b - a) * u
function at(x, y, s, r, fn) {
  c.save()
  c.translate(x, y)
  c.scale(s, s)
  c.rotate(r)
  fn()
  c.restore()
}
function alpha(v, fn) {
  if (v <= 0) return
  c.save()
  c.globalAlpha *= clamp(v)
  fn()
  c.restore()
}
function tile(k, w, h, fn) {
  if (!cache[k]) {
    let old = c,
      can = createCanvas(w, h)
    c = can.getContext('2d')
    fn()
    cache[k] = can
    c = old
  }
  return cache[k]
}
function rr(x, y, w, h, r, fill, stroke, l = 1) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = l
    c.stroke()
  }
}
function clip(x, y, w, h, r, fn) {
  c.save()
  rr(x, y, w, h, r)
  c.clip()
  fn()
  c.restore()
}
function dot(x, y, r, col, edge, l = 1) {
  c.beginPath()
  c.arc(x, y, r, 0, τ)
  if (col) {
    c.fillStyle = col
    c.fill()
  }
  if (edge) {
    c.lineWidth = l
    c.strokeStyle = edge
    c.stroke()
  }
}
function path2(a, col, l = 1, fill) {
  c.beginPath()
  c.moveTo(...a[0])
  for (let p of a.slice(1)) c.lineTo(...p)
  if (fill) {
    c.closePath()
    c.fillStyle = fill
    c.fill()
  }
  if (col) {
    c.strokeStyle = col
    c.lineWidth = l
    c.stroke()
  }
}
function line(x, y, X, Y, col, l = 1) {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(X, Y)
  c.strokeStyle = col
  c.lineWidth = l
  c.stroke()
}
function font(s, w = 500, mono = false) {
  c.font =
    w +
    ' ' +
    s +
    'px ' +
    (mono ? '"Consolas",' : '') +
    '"Microsoft YaHei","Noto Sans CJK SC","Noto Sans SC","PingFang SC","ReplayCJK",sans-serif'
}
function txt(str, x, y, s, col = wh, w = 500, align = 'left', max = 3000, mono = false) {
  font(s, w, mono)
  c.textBaseline = 'middle'
  c.textAlign = align
  c.fillStyle = col
  c.fillText(String(str), x, y, max)
}
function tw(str, s = 24, w = 700, mono = false) {
  font(s, w, mono)
  return c.measureText(str).width
}
function grad(x, y, a, b, colors) {
  let z = c.createLinearGradient(x, y, a, b)
  colors.forEach((v, i) => z.addColorStop(i / (colors.length - 1), v))
  return z
}
function glow(x, y, r, col, opacity = 1) {
  alpha(opacity, () => {
    let z = c.createRadialGradient(x, y, 0, x, y, r)
    z.addColorStop(0, col)
    z.addColorStop(1, col.slice(0, 7) + '00')
    c.fillStyle = z
    c.fillRect(x - r, y - r, r * 2, r * 2)
  })
}
function badge(x, y, str, col, s = 17, h = 32, back = '#0c1528', pt = false) {
  let w = tw(str, s) + s * 1.48 + (pt ? s : 0)
  rr(x, y - h / 2, w, h, h * 0.45, back, col + 'ab', 1.5)
  if (pt) dot(x + s * 0.86, y, s * 0.24, col)
  txt(str, x + s * (pt ? 1.52 : 0.72), y, s, col, 700)
  return w
}
function bgDraw(warm = false) {
  c.drawImage(
    tile('background' + warm, W, H, () => {
      rr(0, 0, W, H, 0, '#05080f')
      glow(316, 190, 960, warm ? '#91600b' : '#0c408a', 0.32)
      glow(1500, 870, 880, '#173a73', 0.28)
      glow(1680, 780, 500, '#00876e', 0.17)
      for (let i = 0; i < W; i += 64) line(i, 0, i, H, '#a2d6ff08')
      for (let j = 0; j < H; j += 64) line(0, j, W, j, '#a2d6ff08')
      for (let x = 0; x < W; x += 128) for (let y = 0; y < H; y += 128) dot(x, y, 1.7, '#9fcaff21')
    }),
    0,
    0,
  )
  for (let i = 0; i < 26; i++) {
    let x = (i * 251 + t * 7) % W,
      y = (i * 159 + 40 * sin(0.6 * t + i)) % H
    dot(x, y, 1.6, '#badbff39')
  }
}
function star(x, y, s, r = 0) {
  at(x, y, s, r, () => {
    glow(0, 0, 200, '#6797ff', 0.38)
    let g = grad(-65, -70, 55, 78, [R, Y, M, B, '#bb79f5'])
    c.fillStyle = g
    c.beginPath()
    c.moveTo(0, -108)
    for (let j = 0; j < 4; j++) {
      c.quadraticCurveTo(7, -10, 100, 0)
      c.rotate(π / 2)
    }
    c.closePath()
    c.fill()
  })
}
function bot(x, y, s, mood = 0) {
  at(x, y + Math.sin(t * 3) * 6 * s, s, 0.065 * sin(t * 3.5), () => {
    glow(0, 0, 178, '#498bff', 0.32)
    at(0, 0, 1, π / 4, () => {
      let g = grad(-80, -80, 80, 75, ['#d78bff', B, M, Y, '#ff7882'])
      rr(-72, -72, 144, 144, 31, g)
      rr(
        -65,
        -65,
        130,
        130,
        26,
        grad(-55, -60, 60, 60, ['#55547b', '#172e4e', '#152532']),
        '#ffffff88',
        2,
      )
    })
    for (let j of [-1, 1]) {
      let u = j * 89,
        v = j * 8 + sin(t * 5) * 7
      dot(u, v, 14, j === 1 ? '#81b9ff' : '#ffd565')
      dot(u - 4, v - 6, 5, '#ffffff9a')
    }
    rr(-64, -40, 128, 79, 37, '#040d1d', '#56c8df', 3)
    for (let j of [-1, 1]) {
      let X = j * 26,
        Y = -5
      c.save()
      c.translate(X, Y)
      c.scale(1, t % 3.5 < 0.11 ? 0.12 : 1)
      if (mood === 2) dot(0, 0, 12, null, wh, 4)
      else if (mood === 1) {
        path2(
          [
            [-10, 3],
            [0, -7],
            [10, 3],
          ],
          wh,
          6,
        )
      } else {
        c.scale(0.7, 1)
        dot(0, 0, 13, wh)
      }
      c.restore()
      rr(X - 6, 14, 12, 4, 2, '#e1849c')
    }
    c.beginPath()
    c.arc(0, 7, 10, 0.12 * π, 0.88 * π)
    c.strokeStyle = wh
    c.lineWidth = 4
    c.stroke()
    star(-14, -111, 0.17, t)
    star(71, -66, 0.09, -t)
  })
}

const palette = [B, M, Y, G, R, P],
  colors = { blue: B, mint: M, amber: Y, green: G, red: R, purple: P }
const center = (q, x, y, size, color = wh, max = 1650) =>
  txt(q, x, y, size, color, 700, 'center', max)
function rich(q, x, y, max, size, col, mid = false) {
  let parts = q.split('*'),
    width = (s) => parts.reduce((l, v, i) => l + tw(v, s) + (i % 2 ? 14 : 0), 0)
  let s = Math.max(17, Math.min(size, Math.floor((max / width(size)) * size)))
  const scale = Math.min(1, max / width(s))
  c.save()
  c.translate(x - (mid ? Math.min(max, width(s)) / 2 : 0), y)
  c.scale(scale, 1)
  let u = 0
  for (let [i, v] of parts.entries()) {
    let w = tw(v, s)
    if (i % 2) {
      rr(u, -s * 0.71, w + 14, s * 1.42, 8, col + '25', col + 'ae', 1.3)
      u += 7
    }
    txt(v, u, 0, s, i % 2 ? col : wh, 700)
    u += w + (i % 2 ? 7 : 0)
  }
  c.restore()
}
function media(frame, box, focus, zoom, p, fill = false) {
  const [x, y, w, h] = box,
    [fx, fy] = focus || [0.5, 0.5]
  const base = (fill ? Math.max : Math.min)(w / frame.width, h / frame.height),
    factor = 1 + ((zoom || 1) - 1) * smooth(p)
  const iw = frame.width * base * factor,
    ih = frame.height * base * factor
  function offset(space, len, pos) {
    return len < space
      ? (space - len) / 2
      : Math.max(space - len, Math.min(0, space / 2 - pos * len))
  }
  const u = x + offset(w, iw, fx),
    v = y + offset(h, ih, fy)
  clip(x, y, w, h, 15, () => {
    rr(x, y, w, h, 0, '#050911')
    c.imageSmoothingQuality = 'high'
    c.drawImage(frame, u, v, iw, ih)
  })
  return [u + iw * fx, v + ih * fy]
}
function banner(sc, index, p, col, target) {
  if (!sc.caption) return
  const right = sc.side ? sc.side === 'right' : index % 2 === 0
  const x = right ? 1810 : 110,
    y = 937,
    dir = right ? -1 : 1,
    bw = 986
  const phase = sc.phase || sc.title?.replaceAll('*', '') || '项目概览'
  const v = out(lin(0, 0.25, p * sc.duration))
  alpha(Math.min(v, lin(0, 0.16, (1 - p) * sc.duration)), () => {
    if (target && sc.focus) {
      const [X, V] = target,
        k = out(lin(0, 0.62, sc.duration * p)),
        start = x + dir * 111
      let xx = lerp(start, X, k),
        yy = lerp(y, V, k)
      c.save()
      c.setLineDash([9, 5])
      c.lineDashOffset = -t * 34
      line(start, y, xx, yy, col + 'de', 2.5)
      c.restore()
      dot(xx, yy, 10, col + '80', wh, 2)
      dot(xx, yy, 18 + 12 * (t % 1), null, col, 2.5)
      if (sc.tag) {
        const bw = tw(sc.tag, 16) + 30
        badge(
          Math.min(1890 - bw, Math.max(26, xx + (xx > 1140 ? -bw - 76 : 76))),
          Math.min(831, yy - 52),
          sc.tag,
          col,
          16,
          31,
        )
      }
    }
    at(x + dir * 120, y + (1 - v) * 38, 1, -dir * 0.017, () => {
      if (right) c.translate(-bw, 0)
      c.shadowColor = '#000000aa'
      c.shadowBlur = 21
      c.shadowOffsetY = 9
      rr(
        0,
        -72,
        bw,
        144,
        23,
        grad(0, -65, bw, 82, ['#081526fa', '#111a31fc', '#0b1525fa']),
        col + 'bd',
        1.6,
      )
      c.shadowBlur = 0
      c.shadowColor = 'transparent'
      c.shadowOffsetY = 0
      let label = sc.phase
        ? 'STEP ' + String(index + 1).padStart(2, '0') + '   ·   ' + phase
        : phase
      let n = badge(24, -48, label.slice(0, 28), col, 16, 26, '#081524', true)
      for (let j = 0; j < 5; j++)
        line(n + 42 + j * 6, -40, n + 42 + j * 6, -43 - 15 * abs(sin(t * 6 + j)), col, 3)
      if (sc.tag)
        at(bw - 36, -68, 1, -0.1, () => {
          let w = tw(sc.tag, 17) + 32
          rr(-w, -16, w, 33, 8, bg, col, 1.5)
          center(sc.tag, -w / 2, 0, 17, col)
        })
      rich(sc.caption, 26, sc.note ? 0 : 14, bw - 56, 34, col)
      if (sc.note) txt(sc.note, 26, 44, 20, sl, 500, 'left', bw - 56)
      line(24, 71, 24 + (bw - 48) * p, 71, grad(0, 0, bw, 0, [col, M, Y]), 3)
    })
    bot(x, y, 0.75, col === R ? 2 : col === G ? 1 : 0)
  })
}
function header(story, sc, col, elapsed, total) {
  rr(0, 0, W, 63, 0, '#050b15')
  star(33, 31, 0.15, t * 0.4)
  txt(story.brand, 62, 32, 22, wh, 700, 'left', 266)
  const all = [...new Set(story.scenes.map((s) => s.phase).filter(Boolean))],
    active = all.indexOf(sc.phase)
  let first = Math.max(0, Math.min(active - 3, all.length - 7))
  let tabs = all.slice(first, first + 7),
    dx = Math.min(189, 1030 / tabs.length)
  for (let [k, label] of tabs.entries()) {
    let x = 356 + k * dx,
      on = k + first === active
    if (on) rr(x - 6, 11, dx - 10, 41, 20, col + '27', col, 1.3)
    dot(x + 10, 31, 4.5, on ? col : k + first < active ? G : '#39485e')
    txt(label, x + 24, 32, 17, on ? wh : sl, 700, 'left', dx - 44)
  }
  let clock = [Math.floor(elapsed / 60), Math.floor(elapsed) % 60]
    .map((i) => String(i).padStart(2, '0'))
    .join(':')
  badge(1774, 31, clock, wh, 17, 31, bg, true)
  badge(1744 - tw(story.mode, 17) - 48, 31, story.mode, M, 17, 31, bg, true)
  line(0, 61, W, 61, '#173042')
  line(0, 61, (W * elapsed) / total, 61, col, 3)
}
function logPanel(story, index, p, col) {
  let x = 1460,
    y = 74
  rr(x, y, 444, 980, 16, '#080b11', '#334052', 1.4)
  txt('>_   ' + story.brand, x + 24, 113, 20, wh, 700, 'left', 300, true)
  txt('步骤摘要', 1874, 113, 16, sl, 500, 'right')
  line(x, 145, 1904, 145, '#253143')
  rr(x + 18, 166, 409, 84, 14, '#161f2c')
  txt(story.title, x + 38, 192, 19, wh, 700, 'left', 364)
  txt(story.subtitle || story.mode, x + 38, 224, 16, sl, 500, 'left', 364)
  const blocks = story.scenes.slice(0, index + 1).filter((s) => s.type === 'step')
  let height = 0,
    rows = []
  for (let [i, b] of blocks.entries()) {
    let on = i === blocks.length - 1
    rows.push([height, b.heading || b.phase, on ? col : wh, true])
    height += 49
    for (let [j, q] of b.lines.entries()) {
      if (!on || p > 0.65 * (j / b.lines.length)) rows.push([height, q, on ? '#d4def0' : sl, false])
      height += 35
    }
    height += 38
  }
  let offset = 307 - Math.max(0, height - 532 - 95 * (1 - out(lin(0, 0.42, p))))
  clip(x + 12, 268, 412, 600, 0, () => {
    for (let [y0, str, color, title] of rows) {
      let y = y0 + offset
      if (title) {
        dot(x + 34, y, 6, color)
        txt(str, x + 53, y, 21, color, 700, 'left', 350)
      } else {
        line(x + 33, y - 17, x + 33, y + 17, '#2e4054', 1.5)
        txt(str, x + 53, y, 17, color, 500, 'left', 354, true)
      }
    }
  })
  rr(x + 17, 883, 410, 133, 16, '#121925', '#273548')
  txt(story.mode, x + 37, 920, 16, sl)
  txt(
    '›  ' + (story.scenes[index].heading || story.scenes[index].phase),
    x + 37,
    967,
    19,
    col,
    600,
    'left',
    350,
  )
}

// Orthographic projection of registered, top-to-bottom layer exports.
// Give the planes visible edges and use one camera for the complete stack.
function layerStack(frames, sc, p) {
  const N = frames.length
  const spread = S(0.04, 0.36, p) * (1 - S(0.68, 0.98, p)),
    yaw = -0.24 + 0.45 * p,
    tilt = 0.44 + spread * 0.65
  const ratio = frames[0].width / frames[0].height
  const cs = cos(yaw),
    sn = sin(yaw),
    f = sin(tilt),
    d = cos(tilt)
  const width = Math.min(
    1240 / (abs(cs) + abs(sn) / ratio),
    (722 - 345 * spread) / (d * (abs(sn) + abs(cs) / ratio)),
  )
  const height = width / ratio,
    center = 903,
    base = 506
  glow(center, base, 765, '#063947', 0.57)
  for (let j = N - 1; j >= 0; j--) {
    const shift = (j / (N - 1) - 0.5) * spread * 365 * f
    const y = base + shift,
      img = frames[j],
      col = palette[j % palette.length]
    c.save()
    c.translate(center, y)
    c.scale(1, d)
    c.rotate(yaw)
    c.shadowColor = '#000b'
    c.shadowBlur = 29
    c.shadowOffsetY = 21
    rr(-width / 2, -height / 2 + 12, width, height, 18, '#4d4634')
    c.shadowBlur = 0
    c.shadowOffsetY = 0
    c.shadowColor = 'transparent'
    clip(-width / 2, -height / 2, width, height, 17, () => {
      rr(-width / 2, -height / 2, width, height, 0, '#0b2224')
      c.drawImage(img, -width / 2, -height / 2, width, height)
      rr(
        -width / 2,
        -height / 2,
        width,
        height,
        0,
        grad(-width / 2, -height / 2, width / 2, height / 2, ['#fff2', '#ffffff00', '#00000022']),
      )
    })
    rr(-width / 2, -height / 2, width, height, 17, null, col, 4)
    c.restore()
    alpha(spread, () => {
      const u = center + (width / 2) * cs,
        v = y + (width / 2) * sn * d
      line(u, v, 1590, v, col + 'db', 2)
      dot(u, v, 5, col)
      txt(sc.labels?.[j] || 'L' + (j + 1), 1610, v, 22, wh, 700, 'left', 204)
    })
  }
  badge(80, 126, sc.heading || '分层结构示意', M, 19, 43, bg, true)
}

function paint(canvas, story, index, p, elapsed, total, frame) {
  c = canvas.getContext('2d')
  t = elapsed
  c.save()
  c.scale(canvas.width / W, canvas.height / H)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  let sc = story.scenes[index],
    col = colors[sc.accent] || [B, M, G][index % 3],
    entrance = out(lin(0, 0.42, p * sc.duration)),
    target
  bgDraw(sc.type === 'questions')
  switch (sc.type) {
    case 'questions': {
      rich(sc.title, 960, 92, 1680, 54, Y, true)
      sc.cards.forEach((q, j) => {
        const k = out(lin(j * 0.08, j * 0.08 + 0.38, p * sc.duration)),
          x = 394 + (j % 3) * 563,
          y = 344 + Math.floor(j / 3) * 280
        const accent = palette[(j + 2) % palette.length]
        alpha(k, () =>
          at(x, y + 54 * (1 - k), 0.93 + 0.07 * k, 0.028 * sin(2.4 * j + t * 0.9), () => {
            rr(-250, -109, 500, 218, 21, '#111928', accent + 'ba', 2)
            rr(-236, -96, 472, 185, 15, '#162031')
            dot(-193, -53, 21, grad(-211, -80, -172, -31, [accent, '#30435c']))
            txt('Q  /  0' + (j + 1), -156, -52, 19, sl, 700)
            let rows = q.split('\n')
            rows.forEach((r, i) => center(r, 0, (rows.length === 1 ? 20 : 4) + i * 38, 28, wh, 416))
            line(-208, 76, -148, 76, accent, 3)
          }),
        )
      })
      break
    }
    case 'challenge': {
      let u = lin(0.6, 1, p)
      at(960, 415 + 50 * (1 - entrance), 0.94 + 0.06 * entrance, 0, () => {
        badge(-tw(story.brand, 22) / 2 - 26, -144, story.brand, M, 22, 44, bg, true)
        center(sc.title, 0, -28, 86, wh, 1690)
        center(sc.subtitle, 0, 93, 88, M, 1720)
      })
      alpha(Math.sin(π * u), () => {
        glow(960, 530, 900, '#081228', 1)
        star(960, 530, 2.1 * sin(π * u), u * π)
      })
      break
    }
    case 'reveal': {
      let title = sc.title || story.title
      badge(442, 98, story.brand + '   /   ' + story.mode, M, 19, 38, bg, true)
      rich(title, 442, 199, 1300, 73, M)
      at(0, 40 * (1 - entrance), 1, 0, () => {
        rr(440, 282, 1342, 514, 27, '#050e19', '#344a64', 2)
        media(frame, [456, 299, 824, 480], sc.focus, sc.zoom || 1.06, p)
        rr(456, 299, 824, 480, 16, null, M + 'b1', 1.6)
        txt(sc.subtitle || story.subtitle || story.title, 1315, 390, 34, wh, 700, 'left', 434)
        sc.facts.forEach((q, j) => {
          dot(1325, 477 + j * 61, 6, palette[j])
          txt(q, 1348, 477 + j * 61, 25, sl, 600, 'left', 396)
        })
        bot(246, 522, 1.5, 1)
      })
      break
    }
    case 'step': {
      header(story, sc, col, t, total)
      rr(16, 74, 1433, 980, 14, '#111a26', '#384657')
      txt(sc.heading || sc.phase, 44, 111, 21, wh, 700, 'left', 1030)
      txt(sc.tag || story.mode, 1410, 111, 18, col, 600, 'right')
      target = media(frame, [28, 146, 1409, 814], sc.focus, sc.zoom || 1.05, p, sc.fit === 'cover')
      logPanel(story, index, p, col)
      break
    }
    case 'stack':
      header(story, sc, col, t, total)
      layerStack(frame, sc, p)
      break
    case 'showcase': {
      header(story, sc, col, t, total)
      target = media(frame, [49, 83, 1822, 862], sc.focus, sc.zoom || 1.04, p, sc.fit === 'cover')
      rr(49, 83, 1822, 862, 15, null, col + 'aa', 2)
      badge(79, 127, sc.heading || sc.phase || story.title, col, 20, 45, '#091121ef', true)
      break
    }
    case 'results': {
      glow(180, 120, 970, '#137858', 0.24)
      badge(109, 82, story.mode, G, 19, 38, bg, true)
      txt(sc.title || story.title, 109, 173, 57, wh, 700, 'left', 1685)
      let dx = 1700 / sc.metrics.length
      sc.metrics.forEach(([name, value], j) => {
        let x = 110 + dx * j,
          C = palette[(j + 1) % 4]
        let u = out(lin(j * 0.12, j * 0.12 + 0.5, p * sc.duration))
        alpha(u, () =>
          at(x, 250 + 39 * (1 - u), 1, 0, () => {
            rr(0, 0, dx - 19, 190, 18, '#091729', C + 'ba', 1.5)
            line(17, 1, dx - 36, 1, C, 4)
            txt(name, 27, 52, 23, sl, 600, 'left', dx - 72)
            txt(value, 27, 123, 53, C, 700, 'left', dx - 72)
          }),
        )
      })
      rr(110, 471, frame ? 998 : 1680, 329, 17, '#081323', '#324562', 1.5)
      sc.lines.forEach((q, i) => {
        let y = 539 + 66 * i
        dot(156, y, 6, G)
        txt(q, 184, y, 26, wh, 500, 'left', frame ? 879 : 1500)
      })
      if (frame) {
        media(frame, [1131, 471, 658, 329], sc.focus, 1.02, p)
        rr(1131, 471, 658, 329, 15, null, G + 'ba', 1.4)
      }
      break
    }
    case 'end':
      bot(960, 372 + (1 - entrance) * 95, 1.5, 1)
      center(sc.title || story.title, 960, 633, 62)
      center(sc.subtitle || story.subtitle || story.brand, 960, 723, 28, sl)
      center(story.mode, 960, 799, 21, M)
  }
  if (sc.type === 'step' || sc.type === 'showcase')
    rr(0, 779, W, 301, 0, grad(0, 779, 0, H, ['#040b1300', '#050b15ea']))
  banner(sc, story.scenes.slice(0, index).filter((s) => s.phase).length, p, col, target)
  if (!index) alpha(1 - S(0, 0.14, t), () => rr(0, 0, W, H, 0, bg))
  if (index === story.scenes.length - 1)
    alpha(S(total - 0.34, total, t), () => rr(0, 0, W, H, 0, bg))
  c.restore()
}
module.exports = paint
