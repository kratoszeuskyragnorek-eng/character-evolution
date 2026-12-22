// The SVG stores both the pen's centre lines and the final filled outlines.
// Bind the two to the same local pulls so the nib, shadow and ink stay aligned.
const clamp = t => Math.max(0, Math.min(1, t))
const ease = t => t * t * (3 - 2 * t)
const round = n => Math.round(n * 100) / 100
const middle = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
const square = (x, y) => x * x + y * y
const weight = (x, y, pull) => Math.exp(-square(x - pull.x, y - pull.y) / (pull.width ** 2))
const travel = u => .58 * u + .42 * ease(u)

// Split long spans at their Bezier midpoints before bending them. No
// flattening: even the fine inside curves of the 0 and 6 remain cubic.
function bind(path, pulls, span) {
  const home = path.getAttribute('d')
  const move = path.transform.baseVal[0]?.matrix
  const parts = []
  function point([x, y]) {
    const weights = []
    for (const pull of pulls) {
      const w = weight(x + (move?.e || 0), y + (move?.f || 0), pull)
      if (w > .003) weights.push({ pull, x: w * pull.dx, y: w * pull.dy })
    }
    parts.push({ x, y, weights })
  }
  function segment(command, points) {
    const [a, b, c, d] = points
    if (points.some(([x, y]) => square(x - a[0], y - a[1]) > span ** 2)) {
      const ab = middle(a, b)
      const bc = c && middle(b, c)
      const cd = d && middle(c, d)
      const abc = c && middle(ab, bc)
      const bcd = d && middle(bc, cd)
      const mid = d ? middle(abc, bcd) : c ? abc : ab
      segment(command, d ? [a, ab, abc, mid] : c ? [a, ab, mid] : [a, mid])
      segment(command, d ? [mid, bcd, cd, d] : c ? [mid, bc, c] : [mid, b])
    } else {
      parts.push(command)
      points.slice(1).forEach(point)
    }
  }
  // The title contains only absolute M/L/H/V/Q/C/Z commands.
  let last
  for (const [, cmd, args] of home.matchAll(/([MLHVQCZ])([^MLHVQCZ]*)/g)) {
    const values = args.trim().split(/\s+/).map(Number)
    if (cmd === 'Z') parts.push(cmd)
    else if (cmd === 'M') {
      parts.push(cmd)
      last = values
      point(last)
    } else {
      if (cmd === 'H') values.push(last[1])
      if (cmd === 'V') values.unshift(last[0])
      const points = [last]
      for (let i = 0; i < values.length; i += 2) points.push(values.slice(i, i + 2))
      segment(cmd === 'H' || cmd === 'V' ? 'L' : cmd, points)
      last = points.at(-1)
    }
  }
  let bent = false
  return active => {
    if (!active && !bent) return
    bent = active
    const d = active ? parts.map(part => {
      if (typeof part === 'string') return part
      let { x, y } = part
      for (const w of part.weights) {
        x += w.x * w.pull.amount
        y += w.y * w.pull.amount
      }
      return round(x) + ' ' + round(y)
    }).join(' ') : home
    path.setAttribute('d', d)
  }
}

// Read the original curve once. Pressure peaks at each authored turn, not
// at regular time intervals. The return has one small counter-movement.
function prepare(path, date) {
  const [start, end] = path.dataset.frames.split(' ').map(Number)
  const length = path.getTotalLength()
  const count = Math.ceil(length / 2)
  const samples = Array.from({ length: count + 1 }, (_, i) => path.getPointAtLength(length * i / count))
  const pulls = path.dataset.pull.split(';').map(item => {
    const [x, y, dx, dy, width = date ? 29 : 11.5] = item.split(' ').map(Number)
    let best = Infinity, at
    samples.forEach((point, i) => {
      const distance = square(point.x - x, point.y - y)
      if (distance < best) {
        best = distance
        at = i / count
      }
    })
    return { x, y, dx, dy, width, at, amount: 0 }
  })
  // Follow the same flexed spline without measuring the SVG on every frame.
  function position(t, handles) {
    const i = Math.min(count - 1, Math.floor(t * count))
    const a = samples[i], b = samples[i + 1]
    const x = a.x + (b.x - a.x) * (t * count - i)
    const y = a.y + (b.y - a.y) * (t * count - i)
    let dx = 0, dy = 0
    for (const pull of handles) {
      const w = weight(x, y, pull) * pull.amount
      dx += w * pull.dx
      dy += w * pull.dy
    }
    return [round(x + dx), round(y + dy)]
  }
  return { path, start, end, pulls, length, position, flash: Number(path.dataset.flash) }
}

function recoil(age) {
  if (age <= -1.6 || age >= 8) return 0
  if (age < .6) return ease((age + 1.6) / 2.2)
  const t = age - .6
  return Math.cos(t * .99) * Math.exp(-.4 * t) * (1 - ease(t / 7.4))
}

function trail(group, pen, date) {
  const streaks = (date ? [['#ffb656', 18, 78], ['#ffda5b', 15, 47], ['#fff6b8', 12, 16]] :
    [['#ffb451', 7, 42], ['#ffec70', 5.2, 27]]).map(([color, width, range]) => {
    const el = document.createElementNS(group.namespaceURI, 'path')
    el.setAttribute('pathLength', '1')
    el.setAttribute('stroke', color)
    el.setAttribute('stroke-width', pen.path.getAttribute('stroke-width') || width)
    group.append(el)
    return { el, range: range / pen.length }
  })
  let shown = false
  return (progress, opacity) => {
    if (!opacity && !shown) return
    shown = opacity > 0
    for (const { el, range } of streaks) {
      el.setAttribute('opacity', opacity)
      if (!shown) continue
      const from = Math.max(0, progress - range)
      el.setAttribute('d', pen.path.getAttribute('d'))
      el.setAttribute('stroke-dasharray', (progress - from) + ' 2')
      el.setAttribute('stroke-dashoffset', -from)
    }
  }
}

function line(svg, date) {
  const name = date ? '#fl-date' : '#fl-line'
  const glints = svg.querySelector(date ? '#fl-date-glints' : '#fl-glints')
  const star = glints.querySelector('use')
  const curves = glints.querySelector('g')
  const letters = Array.from(svg.querySelector(name).children, (layer, index) => {
    const mask = svg.querySelector('#' + layer.dataset.ink)
    const pens = Array.from(mask.children, path => prepare(path, date))
    const pulls = pens.flatMap(p => p.pulls)
    const span = date ? 13 : 6
    const bend = bind(layer.querySelector('path'), pulls, span)
    for (const pen of pens) {
      pen.bend = bind(pen.path, pulls, span)
      pen.light = trail(curves, pen, date)
    }
    return { layer, index, mask, pens, pulls, bend }
  })
  const start = letters[0].pens[0].start
  const end = letters.at(-1).pens.at(-1).end
  const speed = date ? 1.46 : 1.34
  let lit = false
  function draw(frame, phase) {
    const opening = phase === undefined
    const sweep = opening ? frame : start + (phase - (date ? 3.32 : 1.18)) * 24 * speed
    const light = !opening && sweep >= start && sweep < end + 4
    if (light && !lit) glints.removeAttribute('display')
    if (!light && lit) glints.setAttribute('display', 'none')
    lit = light
    let tip
    for (const letter of letters) {
      const { layer, mask, pens, pulls, bend, index } = letter
      const written = !opening || frame >= pens.at(-1).end
      if (written !== letter.written) {
        if (written) layer.removeAttribute('mask')
        else layer.setAttribute('mask', 'url(#' + mask.id + ')')
        letter.written = written
      }
      for (const pen of pens) {
        const { path, start, end } = pen
        const local = (sweep - start) / (end - start)
        const u = clamp(local)
        const progress = travel(u)
        if (!written && u !== pen.last) {
          path.setAttribute('visibility', u > 0 ? 'visible' : 'hidden')
          path.setAttribute('stroke-dasharray', progress + ' 2')
          pen.last = u
        }
        pen.progress = progress
        for (const [j, pull] of pen.pulls.entries()) {
          // A broader, slower flex ripples through the numerals as FLORIDA
          // lands. The quick impulse follows the pen and returns to rest.
          const age = (progress - pull.at + local - u) * (end - start)
          const wave = !opening && date ? .46 * recoil((phase - .68 - index * .21 - j * .09) * 8) : 0
          pull.amount = (opening ? 1 : .53) * recoil(age) + wave
        }
      }
      const active = pulls.some(p => Math.abs(p.amount) > .001)
      bend(active)
      for (const pen of pens) {
        pen.bend(active)
        if (opening) continue
        const { start, end } = pen
        const fade = clamp((end + 4 - sweep) / 4) * clamp((sweep - start) / 1.1)
        pen.light(pen.progress, fade)
        if (sweep >= start && sweep < end) tip = { pen, pulls }
      }
    }
    if (!light) return
    if (!tip) {
      star.setAttribute('display', 'none')
      return
    }
    const { pen, pulls } = tip
    const t = pen.progress
    const [x, y] = pen.position(t, pulls)
    const flash = pen.flash ? ease(clamp(1 - Math.abs(t - pen.flash) * 5)) : 0
    const radius = (.36 + .78 * flash) * (date ? 1.12 : 1)
    star.removeAttribute('display')
    star.setAttribute('transform', 'translate(' + x + ' ' + y +
      ') rotate(' + round(34 * t - 16) + ') scale(' + round(radius) + ')')
  }
  return draw
}

export function penwork(svg) {
  const top = line(svg, false)
  const date = line(svg, true)
  return (frame, phase) => {
    top(frame, phase)
    date(frame, phase)
  }
}
