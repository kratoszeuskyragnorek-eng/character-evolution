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

// The reference crosses 540 scene units in 11 seconds. Take 55 seconds over
// the same span and orient the fuselage along the tangent of a continuous arc.
const velocity = 540 / 55
const lifetime = 39
const altitude = x => 158 + .000126 * (x - 932) ** 2 + 5 * sin(x / 188)
const aircraft = new Path2D('M12 0Q11 -1.6 8 -1.6L3 -1.6 -3 -6 -5 -6 -2 -1.5 -8 -1.2 -11 -3.4 -12 -3 -10 .4 -12 1.3 -9 1.6 -2 1.55 -5 5.5 -3 5.5 3 1.55 9 1.45Q11 1.2 12 0Z')

// A sample stays at the position where it was shed. Age determines its
// diffusion radius, crosswind displacement and remaining optical density.
function contrail(ctx, nose, time) {
  const x = nose - 10
  const gradient = ctx.createLinearGradient(x, 0, x - velocity * lifetime, 0)
  gradient.addColorStop(0, 'rgba(255,251,224,.8)')
  gradient.addColorStop(.14, 'rgba(255,244,218,.56)')
  gradient.addColorStop(.45, 'rgba(255,230,205,.30)')
  gradient.addColorStop(.77, 'rgba(255,234,217,.13)')
  gradient.addColorStop(1, 'rgba(255,233,218,0)')
  ctx.fillStyle = gradient
  const wake = []
  for (let i = 0; i <= 96; i++) {
    const age = lifetime * i / 96
    const px = x - velocity * age
    const billow = sin(px * .07 - time * .28) + .42 * cos(px * .134 - time * .44)
    const py = altitude(px) + age * (.15 * sin(px * .027 - time * .15) + .062 * billow - .17)
    const radius = .64 + (.079 * age ** 1.45) * (1 + .14 * billow)
    wake.push([px, py, radius])
  }
  // Nested ribbons soften the edges as the vapour disperses.
  for (const scale of [1.32, 1.08, .89, .73, .56, .39]) {
    ctx.globalAlpha = .19
    ctx.beginPath()
    for (let i = 0; i < wake.length; i++) {
      const [x, y, r] = wake[i]
      ctx.lineTo(x, y - r * scale)
    }
    for (let i = wake.length - 1; i >= 0; i--) {
      const [x, y, r] = wake[i]
      ctx.lineTo(x, y + r * scale)
    }
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

function flight(ctx, time) {
  const span = 1960
  const x = (1067 + time * velocity) % span - 20
  contrail(ctx, x, time)
  // Keep the previous wake dispersing off the right edge after the plane wraps.
  if (x < lifetime * velocity) contrail(ctx, x + span, time)
  ctx.save()
  ctx.translate(x, altitude(x))
  ctx.rotate(Math.atan((altitude(x + 1) - altitude(x - 1)) / 2))
  ctx.fillStyle = '#fffaee'
  ctx.fill(aircraft)
  ctx.restore()
}

function surface(holder, top, height, maxWidth) {
  const canvas = document.createElement('canvas')
  holder.append(canvas)
  const ctx = canvas.getContext('2d')
  function resize(cssWidth) {
    const pixels = Math.min(maxWidth, Math.ceil(cssWidth * devicePixelRatio))
    const rows = Math.ceil(pixels * height / width)
    if (!pixels || (canvas.width === pixels && canvas.height === rows)) return
    canvas.width = pixels
    canvas.height = rows
    ctx.setTransform(pixels / width, 0, 0, canvas.height / height, 0, -top * canvas.height / height)
  }
  function clear() {
    ctx.clearRect(0, top, width, height)
    return ctx
  }
  return { resize, clear }
}

export function weather(box, stage) {
  const jet = surface(box('aircraft', [0, 92, width, 270]), 92, 270, 2400)
  const sky = surface(box('clouds', [0, 0, width, 540]), 0, 540, 1536)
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
