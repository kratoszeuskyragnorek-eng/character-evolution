// The original 24 fps reveal plays once. The settled title keeps its SVG
// outlines, shared by the white face and the wine-coloured shadow.
const limit = n => Math.max(0, Math.min(1, n))
const smooth = t => t * t * (3 - 2 * t)
const round = n => Math.round(n * 10000) / 10000

function interpolate(samples, t) {
  const x = limit(t) * (samples.length - 1)
  const i = Math.floor(x)
  return samples[i] + (x - i) * ((samples[i + 1] ?? samples[i]) - samples[i])
}

// The 0 and the 6 have asymmetric Trim Paths curves, sampled at the key poses.
const trims = {
  31: [0,1.38,5.66,12.86,22.59,34.04,46.12,57.82,68.39,77.44,84.86,90.66,94.94,97.83,99.48,100],
  57: [0,.46,1.88,4.33,7.87,12.51,18.21,24.87,32.31,40.28,48.46,56.54,64.25,71.36,77.74,83.3,88,91.87,94.93,97.22,98.8,99.71,100]
}
function script(svg) {
  const letters = svg.querySelectorAll('[data-ink]')
  const pens = Array.from(svg.querySelectorAll('[data-frames]'), path => {
    const [start, end] = path.dataset.frames.split(' ').map(Number)
    path.setAttribute('stroke-dasharray', '100 101')
    path.setAttribute('visibility', 'hidden')
    return { path, start, end, done: false }
  })
  for (const layer of letters) layer.setAttribute('mask', 'url(#' + layer.dataset.ink + ')')
  return frame => {
    if (frame >= 79) {
      for (const layer of letters) layer.removeAttribute('mask')
      return
    }
    for (const pen of pens) {
      const { path, start, end } = pen
      if (frame <= start || pen.done) continue
      path.removeAttribute('visibility')
      const t = limit((frame - start) / (end - start))
      const length = trims[start] ? interpolate(trims[start], t) : smooth(t) * 100
      path.setAttribute('stroke-dashoffset', round(100 - length))
      pen.done = t === 1
    }
  }
}

// The face and its shadow have separate expression selectors in After Effects.
function typesetter(group, duration, frequency) {
  const glyphs = Array.from(group.children, el => ({
    el, position: el.getAttribute('transform'), center: Number(el.dataset.center)
  }))
  return frame => {
    const grow = smooth(limit((frame - 7) / 7))
    const weights = glyphs.map((_, i) => {
      const time = Math.max(0, (frame - i - 1) / 24)
      const tail = time - duration
      return tail < 0 ? .12 * (1 - smooth(time / duration)) :
        -.12 / duration * Math.sin(frequency * Math.PI * 2 * tail) * Math.exp(-9 * tail)
    })
    // Centre the changing tracking on the same baseline as the finished word.
    const spacing = weights.map((weight, i) => (weight + (weights[i + 1] ?? 0)) * .5 * 114 * 4.35479)
    let x = -spacing.slice(0, -1).reduce((sum, n) => sum + n, 0) / 2
    glyphs.forEach(({ el, position, center }, i) => {
      const scale = round(grow * (1 - weights[i]))
      const angle = round(64 * weights[i])
      el.setAttribute('transform', position + ' translate(' + round(center + x) + ' 97.55)' +
        ' rotate(' + angle + ') scale(' + scale + ') translate(' + -center + ' -97.55)')
      x += spacing[i]
    })
  }
}

// The same expanding, rotating ellipse paints each letter in three passes.
const size = [0,.023,.085,.17,.261,.35,.433,.509,.577,.638,.692,.74,.782,.82,.853,.882,.906,.928,.946,.961,.974,.984,.991,.996,.999,1]
const angle = [-16,-13.93,-9.83,-5.19,-.58,3.8,7.88,11.63,15.05,18.14,20.93,23.43,25.66,27.63,29.36,30.86,32.15,33.23,34.12,34.83,35.36,35.73,35.94,36]
const paint = [[304.3,302.3],[382.3,302.3],[465.8,302.3],[557.3,302.3],
  [651.8,310.3],[739.3,310.3],[807.8,310.3]]

function block(svg) {
  const create = tag => document.createElementNS(svg.namespaceURI, tag)
  const original = svg.querySelector('#fl-typeset')
  const template = svg.querySelector('#fl-word')
  const group = create('g')
  const shadow = template.cloneNode(true)
  shadow.removeAttribute('id')
  shadow.setAttribute('transform', 'translate(5 9)')
  const cut = create('clipPath')
  cut.id = 'fl-paint'
  for (const path of template.children) cut.append(path.cloneNode(true))
  const colours = create('g')
  colours.setAttribute('clip-path', 'url(#fl-paint)')
  const brushes = []
  paint.forEach(([x, y], i) => {
    const factor = i < 3 ? .52 : .561667
    const base = 'translate(' + round(x - 107 * factor) + ' ' + round(y + 153 * factor) + ')'
    for (const [j, fill] of ['#6d1835', '#5cb0ff', '#fff'].entries()) {
      const el = create('ellipse')
      el.setAttribute('fill', fill)
      el.setAttribute('cx', '-3.383')
      el.setAttribute('cy', '-141.954')
      el.setAttribute('rx', '108')
      el.setAttribute('ry', '143')
      el.setAttribute('display', 'none')
      colours.append(el)
      brushes.push({ el, base, factor, white: j === 2, start: 3 * i + 5 * j })
    }
  })
  group.append(shadow, cut, colours)
  group.setAttribute('display', 'none')
  original.after(group)
  original.setAttribute('display', 'none')
  const moveShadow = typesetter(shadow, .41, .5)
  const moveFace = typesetter(cut, .51, .4)
  return frame => {
    if (!group.isConnected || frame <= 7) return
    if (frame >= 43) {
      group.remove()
      original.removeAttribute('display')
      return
    }
    group.removeAttribute('display')
    moveShadow(frame)
    moveFace(frame)
    for (const brush of brushes) {
      const { el, start, base, white, factor } = brush
      const t = frame - start
      if (t <= 0 || brush.done) continue
      el.removeAttribute('display')
      const s = factor * interpolate(size, t / 25)
      const sx = round(s * (white ? 1.01014 : .995))
      const sy = round(s * (white ? 1.33502 : 1.31502))
      el.setAttribute('transform', base + ' rotate(' + round(interpolate(angle, t / 23)) +
        ') scale(' + sx + ' ' + sy + ')')
      brush.done = t >= 25
    }
  }
}

// The paired takeoff, landing and smaller rebound follow the 12 fps Overview
// lettering. The tighter space above FLORIDA calls for a shorter jump.
const lift = [0, 0, 6, 12, 15, 15.5, 13, 8, 0, 0, 3.5, 4.5, 2.5, 0, 0]
const stretch = [1, .94, 1.04, 1.02, 1.005, 1, 1, 1.025, .91, .978, 1.018, 1, 1, .98, 1]
const clearance = [0, 0, 3, 7, 10, 11, 11, 11, 10, 8, 5, 3, 2, 1]

function bounce(svg) {
  const tagline = svg.querySelector('#fl-tagline')
  const weave = svg.querySelector('#fl-weave path')
  const resting = weave.getAttribute('d')
  const letters = Array.from(svg.querySelector('#fl-word').children, el => ({
    el, center: Number(el.dataset.center), home: el.getAttribute('transform'),
    origin: DOMMatrix.fromMatrix(el.transform.baseVal.getItem(0).matrix)
  }))
  // The R and I pass in front of the date. Their moving silhouettes must
  // uncover the gold strokes beneath their feet as they leave the baseline.
  const overlaps = {
    3: [[44.59, 55.74], [86.4, 55.74], [86.4, 97.55], [44.59, 97.55]],
    4: [[41.81, 57.6], [41.81, 97.55], [22.56, 97.55]]
  }
  let last = -1
  return frame => {
    const pose = frame < 1 || frame >= lift.length + 2 ? -1 : frame
    if (pose === last) return
    last = pose
    const rise = clearance[pose]
    if (rise) tagline.setAttribute('transform', 'translate(0 ' + -rise + ')')
    else tagline.removeAttribute('transform')
    let cut = 'M350 270H720V425H350Z'
    letters.forEach(({ el, center, home, origin }, i) => {
      const age = pose - Math.floor(i / 2)
      const y = (lift[age] || 0) * (i % 2 ? .94 : 1.06)
      const sy = stretch[age] ?? 1
      const tilt = (i % 2 ? 1 : -1) * y / 12
      const matrix = origin.translate(center, 97.55 - y).rotate(tilt)
        .scale(sy ** -.28, sy).translate(-center, -97.55)
      el.setAttribute('transform', y || sy !== 1 ? matrix.toString() : home)
      if (overlaps[i]) {
        cut += 'M' + overlaps[i].map(([x, y]) => {
          const p = matrix.transformPoint({ x, y })
          return round(p.x) + ' ' + round(p.y)
        }).join('L') + 'Z'
      }
    })
    weave.setAttribute('d', pose < 0 ? resting : cut)
  }
}

function highlights(svg) {
  const glints = svg.querySelector('#fl-glints')
  const band = glints.querySelector('rect')
  const star = glints.querySelector('use')
  // Pick up light on the S, the loop of the W and the last upstroke of the N.
  const tips = [[377, 227, .82], [523, 229, 1.08], [714, 226, .9]]
  let visible = false
  return t => {
    if (t <= 0 || t >= 1) {
      if (visible) glints.setAttribute('display', 'none')
      visible = false
      return
    }
    if (!visible) glints.removeAttribute('display')
    visible = true
    const x = 299 + t * 480
    band.setAttribute('transform', 'translate(' + round(x) + ' 241) skewX(-23)')
    const tip = tips.find(([u]) => Math.abs(x + 6 - u) < 54)
    if (!tip) {
      star.setAttribute('display', 'none')
      return
    }
    const [u, v, size] = tip
    const phase = (x + 6 - u) / 54
    const radius = size * smooth(1 - Math.abs(phase))
    star.removeAttribute('display')
    star.setAttribute('transform', 'translate(' + u + ' ' + v + ') rotate(' +
      round(phase * 28 + 9) + ') scale(' + round(radius) + ')')
  }
}

export function lettering(cover) {
  const svg = cover.querySelector('#florida-title')
  const gold = svg.querySelector('#fl-gold')
  const jump = bounce(svg)
  const shine = highlights(svg)
  let draw, stamp, last, pending, wake, elapsed = 0
  const end = 79
  const period = 5, shineStart = 1.32, shineTime = 1.5
  let complete = false
  function render(frame) {
    if (!complete) {
      draw?.(frame)
      stamp?.(frame)
      if (frame < end) return
      complete = true
      draw = stamp = undefined
    }
    // Let the line catch the light as the last pair settles, then hold.
    const seconds = ((frame - end) / 24) % period
    jump(Math.floor(seconds * 12) - 2)
    shine((seconds - shineStart) / shineTime)
    if (seconds >= shineStart + shineTime) return (period - seconds) * 1000
  }
  function resume() {
    wake = undefined
    pending = requestAnimationFrame(tick)
  }
  function tick(now) {
    if (last !== undefined) elapsed += now - last
    last = now
    const hold = render(elapsed * .024)
    if (hold) {
      pending = undefined
      wake = setTimeout(resume, hold)
    } else resume()
  }
  function sync(play, still) {
    if (still || !play) {
      cancelAnimationFrame(pending)
      clearTimeout(wake)
      if (wake !== undefined) elapsed += performance.now() - last
      last = pending = wake = undefined
      if (still) {
        elapsed = end / .024
        render(end)
        cover.classList.add('typeset')
      }
    } else if (pending === undefined && wake === undefined) {
      if (!complete && !draw) {
        draw = script(svg)
        stamp = block(svg)
        cover.classList.add('typeset')
      }
      resume()
    }
  }
  // Restrict the moving highlight to the strokes of the gold date.
  function reflect(x) {
    gold.setAttribute('gradientTransform', 'translate(' + round(x * 1920 / 1.65 - 428) + ' 70)')
  }
  return { sync, reflect }
}
