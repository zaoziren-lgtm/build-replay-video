// Draw original, clearly illustrative inputs. No third-party assets required.
const { createCanvas } = require('@napi-rs/canvas')
const fs = require('node:fs'),
  path = require('node:path')
module.exports = function example(dir) {
  const spec = require('../assets/example.json')
  const shots = spec.scenes.filter((x) => x.type === 'step')
  for (const [index, shot] of shots.entries()) {
    const image = createCanvas(1600, 900),
      c = image.getContext('2d')
    const mode = index + 1
    c.fillStyle = '#040b13'
    c.fillRect(0, 0, 1600, 900)
    function box(x, y, w, h, r, fill, edge, l = 2) {
      c.beginPath()
      c.roundRect(x, y, w, h, r)
      if (fill) {
        c.fillStyle = fill
        c.fill()
      }
      if (edge) {
        c.strokeStyle = edge
        c.lineWidth = l
        c.stroke()
      }
    }
    function circle(x, y, r, fill) {
      c.fillStyle = fill
      c.beginPath()
      c.arc(x, y, r, 0, Math.PI * 2)
      c.fill()
    }
    function label(x, y, v, color, size = 22) {
      c.fillStyle = color
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = 'bold ' + size + 'px Consolas, monospace'
      c.fillText(v, x, y)
    }
    for (let x = 0; x < 1600; x += 22)
      for (let y = 0; y < 900; y += 22) circle(x, y, 1.3, '#3e577069')
    const g = c.createLinearGradient(0, 0, 1400, 850)
    g.addColorStop(0, '#134746')
    g.addColorStop(1, '#072521')
    box(210, 38, 1180, 824, 60, g, '#50e1be', 3)
    box(223, 51, 1154, 798, 48, null, '#467974')
    for (let x of [268, 1332])
      for (let y of [100, 800]) {
        circle(x, y, 28, '#c0a264')
        circle(x, y, 20, '#090f16')
      }
    label(800, 85, 'M A T R I X    /    1 6', '#cbf1e5', 26)
    label(800, 811, 'REV A    •    4 × 4     /     ILLUSTRATION', '#9fb5a9', 19)
    for (let i = 0; i < 4; i++) {
      let x = 416 + i * 256,
        y = 162 + i * 184
      if (mode !== 1) {
        box(x - 8, 117, 16, 639, 7, i === 2 ? '#62afff' : '#38659f')
        label(x, 778, 'C' + (i + 1), '#9fcaff', 18)
      }
      if (mode !== 2) {
        box(293, y - 7, 1013, 14, 7, i === 1 ? '#ffae45' : '#bc6942')
        label(258, y, 'R' + (i + 1), '#ffd488', 18)
      }
    }
    for (let i = 0; i < 16; i++) {
      let x = 416 + (i % 4) * 256,
        y = 162 + Math.floor(i / 4) * 184
      let sel = i === 6 && mode === 3,
        fg = sel ? '#56ffe1' : '#8ab6a6'
      box(x - 85, y - 72, 170, 144, 17, null, fg, 3)
      for (let d of [-1, 1]) {
        box(x + 73 * d - 14, y - 19, 28, 38, 5, '#e1bf83')
        circle(x + 73 * d, y, 6, '#503d2e')
      }
      box(x - 64, y - 60, 128, 120, 15, '#06161e', '#486f73', 3)
      if (sel) {
        c.shadowColor = '#27ffaf'
        c.shadowBlur = 34
      }
      box(x - 53, y - 53, 106, 100, 11, sel ? '#36e5bd' : '#253643', fg, 2)
      c.shadowBlur = 0
      label(x, y - 4, 'K' + String(i + 1).padStart(2, '0'), sel ? '#04252b' : '#dfefe7', 30)
      circle(x - 41, y + 39, 3, fg)
    }
    fs.writeFileSync(path.join(dir, shot.visual), image.toBuffer('image/png'), { flag: 'wx' })
  }
  return spec
}
