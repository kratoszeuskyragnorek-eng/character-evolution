import { banks, far, near } from './contours.js'

const { sin, cos, PI } = Math
const width = 1920
const tau = PI * 2

// Original position, height, wind speed, opacity, light and shade of each bank.
const layers = {
  H: [1312, 0, 384, 4.7, .71, '#eacdf2', '#e1baeb'],
  G: [0, 0, 180, 3.1, .80, '#eacbf1', '#e0b7ec'],
  F: [-108, 144, 344, 5.9, .56, '#efd9f6', '#e0b9ec'],
  E: [374, 65, 190, 3.7, .47, '#efdcf5', '#e4c2ed'],
  D: [615, 309, 158, 7.4, .59, '#f2dff7', '#e4c1ed'],
  C: [1554, 372, 132, 6.3, .43, '#f5e9f8', '#e6c6ef'],
  B: [1426, 27, 98, 6.8, .40, '#f6eafa', '#e7caf0'],
  A: [1088, 92, 56, 4.4, .17, '#efdafa', '#e0b7ef']
}

// Advect a low-frequency swell and two finer eddies along each traced edge.
// Adjacent points share the same wind field, including the edges of holes.
function clouds(ctx, time) {
  for (const [id, loops] of Object.entries(banks)) {
    const [left, top, height, speed, alpha, light, shade] = layers[id]
    const depth = Math.sqrt(height / 260)
    const phase = time * .23 + top * .08 + left * .011
    // The two banks cut by the frame have extra material beyond the edges.
    // Freestanding clouds drift downwind and wrap only after fully leaving.
    const edge = id === 'G' || id === 'H'
    const x = edge ? left + 78 * sin(time * speed / 78) :
      (left + 660 + speed * time) % 2640 - 660
    if (x > width + 60) continue
    const y = top + 5 * depth * sin(phase * .7)
    const gradient = ctx.createLinearGradient(x, y, x + height * .15, y + height)
    gradient.addColorStop(0, light)
    gradient.addColorStop(1, shade)
    ctx.fillStyle = gradient
    ctx.globalAlpha = alpha * (.96 + .04 * sin(phase))
    ctx.beginPath()
    for (const points of loops) {
      let sx, sy, px, py, startX, startY
      for (let i = 0; i < points.length; i += 2) {
        const u = points[i], v = points[i + 1]
        const swell = u * .016 + v * .008 - phase
        const roll = u * .043 - v * .028 - phase * 1.78
        const wisp = u * .093 + v * .065 - phase * 2.71
        const dx = 13 * sin(swell) + 5 * sin(roll) + 1.65 * cos(wisp)
        const dy = 9 * cos(swell + v * .011) + 4.2 * cos(roll) + 1.6 * sin(wisp)
        const ax = x + u + depth * dx
        const ay = y + v + depth * dy
        if (!i) {
          sx = ax
          sy = ay
        } else {
          const mx = (px + ax) / 2, my = (py + ay) / 2
          if (i === 2) ctx.moveTo(startX = mx, startY = my)
          else ctx.quadraticCurveTo(px, py, mx, my)
        }
        px = ax
        py = ay
      }
      ctx.quadraticCurveTo(px, py, (px + sx) / 2, (py + sy) / 2)
      ctx.quadraticCurveTo(sx, sy, startX, startY)
      ctx.closePath()
    }
    ctx.fill('evenodd')
  }
  ctx.globalAlpha = 1
}

// The same gust reaches each crown a little later. Keep the bases fixed and
// bend the tops more than the hollows. The sunlit rim follows the new profile.
function canopy(ctx, points, t, front) {
  const shape = new Path2D()
  shape.moveTo(-25, 1130)
  const base = front ? 915 : 820
  const breeze = front ? 1 : .72
  const wavelength = front ? 248 : 354
  let px, py
  for (let i = 0; i < points.length; i += 2) {
    const x = points[i], y = points[i + 1]
    const wave = tau * (.48 * t - x / wavelength)
    const gust = .68 + .32 * sin(t * 1.14 - x * .009)
    const flex = Math.min(1.28, (base - y) / 57) * breeze
    const push = 5.2 * sin(1.62 * t - x * .012) + gust * (4.8 * sin(wave) + 1.4 * cos(1.84 * wave))
    const bob = gust * (1.8 * cos(wave) + .64 * sin(wave * 2.2)) + .045 * Math.abs(push) ** 2
    const ax = x + flex * push, ay = y + flex * bob
    if (i > 0) {
      if (i === 2 || (points[i - 1] > points[i - 3] && points[i - 1] > y)) shape.lineTo(px, py)
      shape.quadraticCurveTo(px, py, (px + ax) / 2, (py + ay) / 2)
    }
    px = ax
    py = ay
  }
  shape.lineTo(px, py)
  shape.lineTo(1950, 1130)
  shape.closePath()
  ctx.save()
  ctx.clip(shape)
  const tones = front ? ['#d48074','#c46662','#bc5558','#b3464e','#ac3745','#a82e3f','#a5283b'] :
    ['#e38d7d','#d3736e','#cb6061','#c45057','#be424e','#ba3948','#b73545']
  for (let i = 0; i < tones.length; i++) {
    ctx.fillStyle = tones[i]
    ctx.fill(shape)
    ctx.translate(-2.15, 2.1)
  }
  ctx.restore()
}

// PostCompose in 1920 × 1080 coordinates. Track the aircraft through the
// original key poses. Extend the old vapour in a smooth arc behind the palm.
// Each row holds x, centre y, and the half-height of the expanded trail.
const arc = [
  [360, 505, 26], [455, 441, 78], [500, 399, 88], [600, 307, 75], [690, 251, 64],
  [762.37, 218.77, 55], [790.02, 202.85, 51], [841, 180.55, 45],
  [875.86, 170, 40], [958.84, 158.23, 33], [1047.44, 163.6, 30],
  [1089.44, 171.88, 27], [1128.3, 182.62, 22], [1194.22, 207.39, 19],
  [1243.32, 231.29, 17], [1276.5, 250.36, 15], [1295.65, 262.71, 13],
  [1302.73, 267.67, 12], [1440, 352, 9]
]

// Interpolate positions and widths with a shared tangent at each knot.
function profile(x, column = 1) {
  let i = 1
  while (i < arc.length - 1 && x > arc[i][0]) i++
  const a = arc[i - 1], b = arc[i]
  const before = arc[i - 2] || a, after = arc[i + 1] || b
  const dx = b[0] - a[0], t = (x - a[0]) / dx
  const left = dx * (b[column] - before[column]) / (b[0] - before[0])
  const right = dx * (after[column] - a[column]) / (after[0] - a[0])
  return a[column] + t * t * (3 - 2 * t) * (b[column] - a[column]) +
    t * (1 - t) * ((1 - t) * left - t * right)
}

const aircraft = new Path2D('M12 0Q11 -1.6 8 -1.6L3 -1.6 -3 -6 -5 -6 -2 -1.5 -8 -1.2 -11 -3.4 -12 -3 -10 .4 -12 1.3 -9 1.6 -2 1.55 -5 5.5 -3 5.5 3 1.55 9 1.45Q11 1.2 12 0Z')

// Keep the large backlit arc from the first frame. The old vapour drifts
// slowly in place, while new vapour leaves the tail as a fine bright line.
function contrail(ctx, tail, time, size) {
  const start = arc[0][0]
  const gradient = ctx.createLinearGradient(start, 0, tail, 0)
  gradient.addColorStop(0, 'rgba(255,215,164,0)')
  gradient.addColorStop(.18, 'rgba(255,218,182,.58)')
  gradient.addColorStop(.48, 'rgba(248,203,178,.72)')
  gradient.addColorStop(.72, 'rgba(250,214,199,.74)')
  gradient.addColorStop(.91, 'rgba(255,235,215,.72)')
  gradient.addColorStop(1, 'rgba(255,250,231,.93)')

  const edge = []
  for (let x = tail; x >= start; x -= 4) {
    const age = tail - x
    const spread = 1 - Math.exp(-((age / 100) ** 1.65))
    const roll = sin(.029 * x - time * .16) + .47 * sin(.057 * x + time * .19)
    const eddy = sin(.13 * x - time * .36) + .6 * cos(.255 * x - time * .43)
    const wind = 5 * sin(.012 * x + time * .09) + 2.4 * roll + .84 * eddy
    const y = profile(x) + spread * wind
    const radius = .72 * size + spread * profile(x, 2) * (1 + .058 * roll + .032 * eddy)
    edge.push([x, y, radius])
  }
  ctx.save()
  ctx.fillStyle = gradient
  // Feather the rim without a full-canvas blur. The highlights and silhouette
  // use the same positions, including where the trail meets the tail.
  for (const [scale, opacity] of [[1.23, .025], [1.11, .06], [1.02, .11], [.94, .12], [.84, .075], [.72, .04]]) {
    ctx.globalAlpha = opacity
    ctx.beginPath()
    for (const [x, y, radius] of edge) ctx.lineTo(x, y - radius * scale)
    for (let i = edge.length - 1; i >= 0; i--) {
      const [x, y, radius] = edge[i]
      ctx.lineTo(x, y + radius * scale)
    }
    ctx.fill()
  }

  const core = ctx.createLinearGradient(tail - 100, 0, tail, 0)
  core.addColorStop(0, 'rgba(255,244,218,0)')
  core.addColorStop(1, 'rgba(255,252,239,.86)')
  ctx.globalAlpha = 1
  ctx.strokeStyle = core
  ctx.lineWidth = 1.25 * size
  ctx.beginPath()
  for (let i = 0; i <= 25; i++) ctx.lineTo(edge[i][0], edge[i][1])
  ctx.stroke()
  ctx.restore()
}

function flight(ctx, time) {
  // Start at the nine-second pose. Perspective foreshortens the remaining
  // distance so the jet recedes without ever reversing or resetting onscreen.
  const start = 1243.32, horizon = 1440
  const depth = 1 / (1 + time * (540 / 55) / (horizon - start))
  const x = horizon - (horizon - start) * depth
  const size = .66 + .34 * depth
  const angle = Math.atan((profile(x + 1) - profile(x - 1)) / 2)
  contrail(ctx, x - 9.8 * size * cos(angle), time, size)
  ctx.save()
  ctx.translate(x, profile(x))
  ctx.rotate(angle)
  ctx.scale(size, size)
  ctx.fillStyle = '#fffaee'
  ctx.fill(aircraft)
  ctx.restore()
}

function surface(holder, top, height, maxWidth, left = 0, span = width) {
  const canvas = document.createElement('canvas')
  holder.append(canvas)
  const ctx = canvas.getContext('2d')
  function resize(cssWidth) {
    const pixels = Math.min(maxWidth, Math.ceil(cssWidth * devicePixelRatio * span / width))
    const rows = Math.ceil(pixels * height / span)
    if (!pixels || (canvas.width === pixels && canvas.height === rows)) return
    canvas.width = pixels
    canvas.height = rows
    ctx.setTransform(pixels / span, 0, 0, rows / height, -left * pixels / span, -top * rows / height)
  }
  function clear() {
    ctx.clearRect(left, top, span, height)
    return ctx
  }
  return { resize, clear }
}

export function weather(box, stage) {
  const sky = surface(box('clouds', [0, 0, width, 540]), 0, 540, 1536)
  // Keep drifting cloud edges from cutting through the pale left end.
  const jet = surface(box('aircraft', [352, 60, 1120, 510]), 60, 510, 1240, 352, 1120)
  let grove
  let pending, previous, time = 0
  function paint() {
    flight(jet.clear(), time)
    clouds(sky.clear(), time)
    const ctx = grove.clear()
    canopy(ctx, far, time - .37, false)
    canopy(ctx, near, time, true)
  }
  function resize() {
    const size = stage.getBoundingClientRect().width
    for (const layer of [sky, jet, grove]) layer.resize(size)
    paint()
  }
  function tick(now) {
    if (previous === undefined) previous = now
    if (now - previous >= 1000 / 30 - 1) {
      time += Math.min(.1, (now - previous) / 1000)
      previous = now
      paint()
    }
    pending = requestAnimationFrame(tick)
  }
  return {
    plant() {
      grove = surface(box('canopy', [0, 658, width, 272]), 658, 272, 1920)
      box('understory', [0, 928, width, 152])
    },
    mount() {
      resize()
      new ResizeObserver(resize).observe(stage)
    },
    play() {
      if (pending === undefined) pending = requestAnimationFrame(tick)
    },
    pause() {
      cancelAnimationFrame(pending)
      pending = previous = undefined
    }
  }
}
