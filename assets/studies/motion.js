import { traceLabel } from './handwriting.js'

// The paper and the pen marks share a twelve-exposure-per-second timeline.
const sheet = document.getElementById('study-lines')
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
const frameTime = 1000 / 12
const loopFrames = 96
const sketchFrames = 15
const paperFrames = 8
const clamp = t => Math.max(0, Math.min(1, t))

function svgElement(tag, attributes) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value)
  return el
}

// The pose stays fixed. Make three slight variations in the direction and
// placement of individual pen strokes, keeping the authored frame as the fourth.
function pencilTakes(strokes, amount) {
  const paths = strokes.map((path, i) => {
    const original = path.getAttribute('d')
    const variants = [original]
    for (let take = 1; take <= 3; take++) {
      let phase = i * 19 + take * 47
      variants.push(original.replace(/-?\d+(?:\.\d+)?/g, n => {
        phase += 2.13
        return Math.round((Number(n) + amount * Math.sin(phase)) * 10) / 10 + ' '
      }))
    }
    return { path, variants }
  })
  let last = 0
  return take => {
    if (take === last) return
    last = take
    for (const { path, variants } of paths) path.setAttribute('d', variants[take])
  }
}

// All centre lines use pathLength=1. The finished state has no dash styling.
function write(path, fraction) {
  path.style.visibility = fraction <= 0 ? 'hidden' : ''
  path.style.strokeDasharray = fraction > 0 && fraction < 1 ? fraction + ' 2' : ''
}

// A compound path contains several pen lifts. Normalise each stroke separately.
function splitStrokes(path) {
  const strokes = path.getAttribute('d').split(/(?=M)/)
  path.setAttribute('pathLength', 1)
  path.removeAttribute('data-pen')
  if (strokes.length === 1) return [path]
  const marks = strokes.map(d => {
    const mark = path.cloneNode(false)
    mark.setAttribute('d', d)
    return mark
  })
  path.replaceWith(...marks)
  return marks
}

// data-pen = first exposure, stagger across the strokes, length of one stroke.
// The intro is consumed once. Afterwards only the changing pencil takes run.
function penPass(...roots) {
  const cues = []
  const takes = []
  for (const root of roots) {
    const cutout = root.id === 'study-title' || root.hasAttribute('data-cutout')
    const title = cutout || root.id === 'overview-title'
    if (cutout) {
      const letters = [...root.querySelector('[data-letters]').children]
      // Keep the three scraps on the same beat and fit longer words into the same pen pass.
      const step = Math.min(1, 8 / (letters.length - 4))
      letters.forEach((letter, i) => {
        const start = i < 3 ? i * 2 : 6 + Math.round((i - 3) * step)
        letter.dataset.pen = start + ' 2 3'
      })
      root.querySelector('[data-flourish]').dataset.pen = '15 4 4'
    }
    for (const scrap of root.querySelectorAll('[data-scrap]')) {
      scrap.style.opacity = '0'
      cues.push({ start: Number(scrap.dataset.scrap), duration: 2, paint: t => {
        scrap.style.opacity = t === 1 ? '' : String(t)
      } })
    }
    for (const item of root.querySelectorAll('[data-pen]')) {
      const [first, span, duration] = item.dataset.pen.split(' ').map(Number)
      const paths = item.matches('path') ? [item] : [...item.querySelectorAll('path')]
      const marks = paths.flatMap(splitStrokes)
      marks.forEach((mark, i) => {
        write(mark, 0)
        const start = first + Math.ceil(span * i / marks.length)
        cues.push({ start, duration, paint: t => write(mark, t) })
      })
      // Grid lines stay straight once drawn. Handwriting moves in local glyph units.
      if (root.closest('#margin-notes') || title) {
        const amount = title ? 1.6 : item.querySelector('title') ? .24 : .78
        takes.push({ begin: first + span + duration, draw: pencilTakes(marks, amount) })
      }
    }
  }
  const order = [0, 1, 2, 1, 3, 0, 2, 3, 1, 2, 0, 3]
  return (frame, finish = false) => {
    for (let i = cues.length - 1; i >= 0; i--) {
      const { start, duration, paint } = cues[i]
      if (frame < start && !finish) continue
      const t = finish ? 1 : clamp((frame - start + 1) / duration)
      paint(t)
      if (t === 1) cues.splice(i, 1)
    }
    takes.forEach(({ draw, begin }, i) => {
      if (frame < begin && !finish) return
      const exposure = Math.floor((frame + i * 3) / (2 + i % 2))
      draw(finish ? 0 : order[exposure % order.length])
    })
    return cues.length > 0 || takes.length > 0
  }
}

// White marker on the opening spread. Each pair takes off one exposure later.
// Lift is a percentage of the letter height, with the feet fixed during squash.
function overviewPass(root) {
  const ink = penPass(root)
  const letters = [...root.querySelector('[data-letters]').children]
  const [left, right] = root.querySelector('[data-impact]').children
  const lift = [0, 0, 12, 24, 30, 31, 26, 16, 0, 0, 7, 9, 5, 0, 0, 0, 0, 0]
  const stretch = [1, .9, 1.09, 1.05, 1.01, 1, 1, 1.06, .86, .96, 1.03, 1, 1, .96, 1, 1, 1, 1]
  return (frame, finish) => {
    ink(frame, finish)
    const beat = frame - 10
    letters.forEach((letter, i) => {
      const age = beat - Math.floor(i / 2)
      if (finish || age < 0) {
        letter.style.transform = ''
        return
      }
      const pose = age % lift.length
      const y = lift[pose] * (i % 2 ? .94 : 1.06)
      const sy = stretch[pose]
      const tilt = (i % 2 ? 1 : -1) * y / 9
      letter.style.transform = `translateY(${-y}%) rotate(${tilt}deg) scale(${1 / Math.sqrt(sy)}, ${sy})`
    })
    const landing = beat % lift.length
    left.style.opacity = !finish && (landing === 8 || landing === 9) ? '1' : '0'
    right.style.opacity = !finish && (landing === 11 || landing === 12) ? '1' : '0'
    return true
  }
}

// Keep the paragraph in normal text flow while the ink lands a few words at a time.
function captionPass(paragraph) {
  const copy = paragraph.textContent
  const words = []
  paragraph.replaceChildren(...copy.split(/(\s+)/).map(token => {
    if (!token.trim()) return token
    const word = document.createElement('span')
    word.textContent = token
    word.style.opacity = '0'
    words.push(word)
    return word
  }))
  let written = 0
  return (frame, finish) => {
    if (written === words.length) return false
    const count = finish ? words.length : Math.round(words.length * clamp((frame - 4) / 13))
    while (written < count) words[written++].style.opacity = ''
    if (written < words.length) return true
    paragraph.textContent = copy
    return false
  }
}

function observeLettering() {
  const notes = document.querySelector('#margin-notes')
  for (const label of notes.querySelectorAll('text')) traceLabel(label, svgElement)

  const parts = new Map()
  let timer
  function tick() {
    timer = null
    let running = false
    for (const part of parts.values()) {
      if (!part.visible) continue
      if (part.draw(part.frame++)) running = true
    }
    if (running) timer = setTimeout(tick, frameTime)
  }
  function sync() {
    const still = reduce.matches || navigator.connection?.saveData
    if (still || document.hidden || document.querySelector('#viewer[open]')) {
      clearTimeout(timer)
      timer = null
      if (still) for (const part of parts.values()) part.draw(0, true)
      return
    }
    if (!timer) tick()
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const part = parts.get(entry.target)
      // A quick scroll or a deep link must never leave half a word on the page.
      if (!entry.isIntersecting && (part.visible || entry.boundingClientRect.bottom < 0)) {
        part.draw(0, true)
      }
      part.visible = entry.isIntersecting
    }
    sync()
  })
  function watch(target, draw = penPass(target)) {
    parts.set(target, { draw, visible: false, frame: 0 })
    observer.observe(target)
  }
  const overview = document.querySelector('#overview-title')
  watch(overview, overviewPass(overview))
  watch(document.querySelector('#study-title'))
  for (const heading of document.querySelectorAll('svg[data-cutout]')) watch(heading)
  const caption = document.querySelector('.study-heading p')
  watch(caption, captionPass(caption))
  watch(document.querySelector('.heading-ruling'))
  for (const id of ['header-marks', 'edge-hatching', 'footer-notes']) watch(notes.querySelector('#' + id))

  // Reveal the ruled paper in short bands so the lower lines wait for the scroll.
  const paper = document.querySelector('.book-ruling')
  const [lines, redLine] = paper.querySelectorAll('path')
  const rows = lines.getAttribute('d').split(/(?=M)/)
  for (let i = 0; i < rows.length; i += 7) {
    const band = svgElement('g', {})
    const path = lines.cloneNode(false)
    path.setAttribute('d', rows.slice(i, i + 7).join(''))
    band.append(path)
    paper.append(band)
    watch(band)
  }
  lines.remove()
  const margin = svgElement('g', {})
  margin.append(redLine)
  paper.append(margin)
  watch(margin)
  document.addEventListener('visibilitychange', sync)
  reduce.addEventListener('change', sync)
  new MutationObserver(sync).observe(document.querySelector('#viewer'), { attributes: true, attributeFilter: ['open'] })
  sync()
}

// Reveal the original outlines and pigment together with one marker edge.
function paintModel(model, id = 'moving-nib', placement = '') {
  const clip = svgElement('clipPath', { id })
  const edge = svgElement('path', {
    d: 'M-50 -1300H400V-36L315 0L376 -46L239 15L298 -25L174 33L185 16L61 83L146 20L-50 104Z'
  })
  clip.append(edge)
  model.ownerSVGElement.querySelector('defs').append(clip)
  model.setAttribute('clip-path', 'url(#' + id + ')')
  return t => {
    if (t >= 1) {
      model.removeAttribute('clip-path')
      clip.remove()
    } else {
      edge.setAttribute('transform', placement + 'translate(0 ' + Math.round(-110 + 1090 * t) + ')')
    }
  }
}

function makeScene() {
  const pencil = []
  const notes = penPass(
    document.querySelector('.sheet-ruling'),
    document.querySelector('#character [data-layer="guides"]'),
    document.querySelector('#page-notes')
  )
  const intro = []
  const rhythm = []
  const all = (root, selector) => [...root.querySelectorAll(selector)]

  // Give each exposure a start frame and a hold. Completed actions drop out.
  function cue(start, duration, paint) {
    paint(0)
    intro.push({ start, duration, paint })
  }
  function beat(start, duration, paint) {
    let running = false
    rhythm.push(frame => {
      const t = (frame - start) / duration
      if (t >= 0 && t < 1) {
        running = true
        paint(t)
      } else if (running) {
        running = false
        paint(1)
      }
    })
  }
  function follow(paths, start, span) {
    paths.forEach((path, i) => cue(start + Math.floor(span * i / paths.length), 4, t => write(path, t)))
  }

  // Lead each drawing with one long arc, then lay in the axes and shorter guides.
  // Every pass finishes before the first ink stroke on that drawing.
  function sketch(layer, start) {
    const passes = [
      [0, 5, 8], // start, stagger and stroke duration in frames
      [5, 4, 5],
      [8, 3, 4]
    ]
    all(layer, '[data-pass="construction"]').forEach((group, i) => {
      const [offset, stagger, duration] = passes[i]
      const marks = all(group, '[data-stroke="construction"]')
      marks.forEach((mark, j) => {
        const delay = Math.ceil(stagger * j / Math.max(1, marks.length - 1))
        cue(start + offset + delay, duration, t => write(mark, t * (1.35 - .35 * t)))
      })
    })
  }

  const takes = [0, 1, 2, 1, 3, 0, 2, 3]
  const drawings = [
    // Local units per pen movement differ between the four original view boxes.
    ['head', 0, 1.65], ['front', 5, 1.03], ['profile', 10, 1.04], ['model', 15, .66]
  ]
  drawings.forEach(([name, sketchStart, weight], index) => {
    const start = sketchStart + sketchFrames
    const layer = sheet.querySelector('#drawing-' + name)
    const ink = all(layer, '[data-stroke="ink"]')
    const plan = all(layer, '[data-stroke="construction"]')
    const hatches = all(layer, '[data-slot="hatch"] > [data-part]')
    const retrace = pencilTakes(ink.concat(plan), weight)
    const shade = pencilTakes(all(layer, '[data-stroke="hatch"]'), weight * 1.45)
    pencil.push((frame, finish) => {
      if (finish) {
        retrace(0)
        shade(0)
        return
      }
      // Hold some frames longer, with the hatch slightly behind the outline.
      retrace(takes[Math.floor((frame + index * 3) / 3) % 8])
      shade(takes[Math.floor((frame + index * 3 + 1) / 3) % 8])
    })

    if (name === 'model') {
      cue(sketchStart, 20, paintModel(layer))
    } else {
      sketch(layer, sketchStart)
      follow(ink, start, 10)
      for (const mark of all(layer, '[data-scratch], [data-fill]')) {
        cue(start + (mark.hasAttribute('data-fill') ? 5 : 8), 4, t => {
          mark.style.opacity = t === 1 ? '' : String(t)
        })
      }
    }
    hatches.forEach((group, i) => {
      const marks = all(group, 'path')
      const when = Math.floor(i / hatches.length * 11)
      const draw = t => marks.forEach((path, j) => write(path, clamp(t * 3 - j / marks.length * 2)))
      cue(start + 6 + when, 5, draw)
      beat(8 + index * 18 + when, 6, draw)
    })
  })

  // The pale, dry fibres at the edges land on the last pass of the marker.
  all(sheet, '[data-swipe]').forEach((group, i) => {
    const [nib, ...fibres] = group.children
    const swipe = t => {
      write(nib, t)
      for (const fibre of fibres) fibre.style.visibility = t < .85 ? 'hidden' : ''
    }
    cue(sketchFrames + 9 + Math.floor(i * .68), 5, swipe)
    beat(71 + Math.floor(i * .56), 5, swipe)
  })

  // Short, hand-drawn accents cross the crop boundaries, then recede.
  const accents = [
    ['orbit', 2, 10], ['blink', 9, 6], ['crown', 15, 7], ['print', 23, 8],
    ['speed', 32, 6], ['skid', 35, 7], ['outline', 46, 9], ['fold', 51, 7],
    ['sun', 58, 8], ['shine', 63, 7], ['under-chin', 75, 6], ['palette', 85, 9]
  ]
  for (const [name, start, duration] of accents) {
    const group = sheet.querySelector('#accent-' + name)
    const marks = all(group, 'path')
    beat(start, duration, t => {
      group.style.opacity = t === 1 ? '' : String(clamp((1 - t) * 3.8))
      marks.forEach((mark, i) => write(mark, t === 1 ? 1 : clamp(t * 3.6 - i % 3 * .28)))
    })
  }

  return (frame, finish = false) => {
    notes(frame, finish)
    for (let i = intro.length - 1; i >= 0; i--) {
      const { start, duration, paint } = intro[i]
      if (frame < start) continue
      const t = clamp((frame - start) / duration)
      paint(t)
      if (t === 1) intro.splice(i, 1)
    }
    for (const draw of pencil) draw(frame, finish)
    const inkFrame = Math.max(0, frame - sketchFrames)
    for (const draw of rhythm) draw(finish ? 0 : inkFrame % loopFrames)
  }
}

function observeSheet() {
  const book = sheet.closest('.sketchbook')
  const pages = book.querySelector('.loose-pages')
  const trigger = document.createElement('span')
  trigger.className = 'paper-trigger'
  const frames = new Image()
  frames.alt = ''
  frames.className = 'paper-frames'
  frames.loading = location.hash === '#study-lines' || location.hash === '#character' ? 'eager' : 'lazy'
  frames.fetchPriority = 'high'
  frames.decoding = 'async'
  pages.append(trigger, frames)
  let paperReady = false
  let visible = false
  let unfolded = false
  let render
  let timer
  let frame = 0

  function tick() {
    if (frame < 0) {
      // Eight rendered poses share one 2 × 4 strip. Hold each for one exposure.
      const pose = paperFrames + frame
      frames.style.transform = `translate(${-50 * (pose % 2)}%, ${-25 * Math.floor(pose / 2)}%)`
      book.dataset.unfold = 'playing'
    } else {
      if (frame === 0) delete book.dataset.unfold
      render(frame)
    }
    frame++
    timer = setTimeout(tick, frameTime)
  }

  function startWhenReady() {
    paperReady = true
    if (!render) sync()
  }

  function sync() {
    clearTimeout(timer)
    const still = reduce.matches || navigator.connection?.saveData
    if (!still && !unfolded && !frames.src) {
      frames.onload = () => frames.decode().then(startWhenReady, startWhenReady)
      frames.onerror = startWhenReady
      frames.src = new URL('./unfold.webp', import.meta.url)
    }
    if (!visible || still) {
      if (still) unfolded = true
      if (render) render(loopFrames, true)
      if (unfolded) delete book.dataset.unfold
      else book.dataset.unfold = 'waiting'
      return
    }
    if (document.hidden || document.querySelector('#viewer[open]')) return
    if (!render) {
      if (!unfolded && !paperReady) {
        // Hold the lightweight first pose while the full strip downloads.
        // An image error resumes immediately. Guard against stalled requests.
        book.dataset.unfold = 'loading'
        frames.loading = 'eager'
        timer = setTimeout(startWhenReady, 8000)
        return
      }
      render = makeScene()
      if (unfolded) render(loopFrames, true)
      else frame = frames.complete && frames.naturalWidth ? -paperFrames : 0
    }
    if (unfolded) frame = Math.max(frame, loopFrames)
    tick()
  }

  sync()
  // Start near the two paper balls. On return, keep the page open and resume
  // just the pencil variations, even if the viewer left during the first pose.
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.target === trigger && entry.isIntersecting && !visible) {
        visible = true
        sync()
      } else if (entry.target === pages && !entry.isIntersecting &&
        (visible || entry.boundingClientRect.bottom < 0)) {
        visible = false
        unfolded = true
        sync()
      }
    }
  })
  observer.observe(pages)
  observer.observe(trigger)
  document.addEventListener('visibilitychange', sync)
  reduce.addEventListener('change', sync)
  const viewer = document.getElementById('viewer')
  if (viewer) new MutationObserver(sync).observe(viewer, { attributes: true, attributeFilter: ['open'] })
}

// Each column is one textured cutout. Its seven poses give way to the
// original layered print. Only the arrows use the second, independent clock.
function observePhotos(section) {
  const prints = [...section.querySelectorAll('.print-turn')]
  const poses = 7
  const trigger = document.createElement('span')
  trigger.className = 'print-trigger'
  section.append(trigger)
  const arrowRow = section.querySelector('#photo-arrows')
  const arrows = [...arrowRow.children].map((group, i) => {
    const [line, tip] = group.firstElementChild.children
    return { group, line, tip, duration: [12, 10, 11, 14, 11][i] }
  })
  const atlas = new Image()
  let ready = false
  let usePoses = false
  let visible = false
  let canDraw = false
  let settled = false
  let frame = 0
  let pen = 0
  let timer

  function reset(still) {
    frame = pen = 0
    for (const print of prints) {
      print.classList.remove('turning')
      print.parentElement.classList.remove('printed')
    }
    for (const { group } of arrows) group.classList.remove('tracing')
    if (still) delete section.dataset.turn
    else section.dataset.turn = 'waiting'
  }

  function tick() {
    if (frame === 0) section.dataset.turn = 'opening'
    const turning = frame < poses + prints.length
    if (turning) {
      prints.forEach((print, i) => {
        const pose = frame - i
        if (pose < 0 || pose > poses) return
        if (pose === poses || !usePoses) {
          print.classList.remove('turning')
          print.parentElement.classList.add('printed')
        } else {
          print.classList.add('turning')
          print.style.backgroundPosition = (100 * i / (prints.length - 1)) + '% ' +
            (100 * pose / (poses - 1)) + '%'
        }
      })
    }

    // Let each photograph settle before the first pen stroke. If the arrows
    // are still below the fold, wait here without advancing their clock.
    if (frame >= poses && (canDraw || pen)) {
      let done = true
      arrows.forEach(({ group, line, tip, duration }, i) => {
        const age = pen - 2 * i
        if (!pen) group.classList.add('tracing')
        if (age >= duration + 2) {
          group.classList.remove('tracing')
          return
        }
        done = false
        const t = clamp(age / duration)
        write(line, t * (1.2 - .2 * t))
        write(tip, clamp((age - duration) / 2))
      })
      if (done) {
        settled = true
        reset(true)
        return
      }
      section.dataset.turn = 'drawing'
      pen++
    }
    frame++
    if (turning || pen) timer = setTimeout(tick, frameTime)
  }

  function start() {
    ready = true
    if (!frame) sync()
  }

  function sync() {
    clearTimeout(timer)
    const still = reduce.matches || navigator.connection?.saveData
    if (still) settled = true
    if (!visible || settled) return reset(settled)
    if (document.hidden || document.querySelector('#viewer[open]')) return
    if (!ready) {
      section.dataset.turn = 'loading'
      timer = setTimeout(start, 8000)
    } else if (section.dataset.turn) {
      if (!frame) usePoses = !!atlas.naturalWidth
      tick()
    }
  }

  // Warm the atlas during the previous section. No image or timers are
  // required for a static visit, including when reduced motion is enabled.
  function prepare() {
    if (settled || atlas.src || reduce.matches || navigator.connection?.saveData) return
    atlas.onload = () => atlas.decode().then(start, start)
    atlas.onerror = start
    atlas.fetchPriority = 'high'
    atlas.src = new URL('./collage/unfold.webp', import.meta.url)
  }
  const preload = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    preload.disconnect()
    prepare()
  }, { rootMargin: '1000px 0px' })
  preload.observe(section)
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.target === arrowRow) {
        canDraw = entry.isIntersecting && entry.intersectionRatio >= .25
        if (canDraw && !pen && frame > poses + prints.length) sync()
      } else if (entry.target === trigger && entry.isIntersecting && !visible) {
        visible = true
        prepare()
        sync()
      } else if (entry.target === section && !entry.isIntersecting &&
        (visible || entry.boundingClientRect.bottom < 0)) {
        visible = false
        settled = true
        sync()
      }
    }
  }, { threshold: [0, .25] })
  observer.observe(section)
  observer.observe(trigger)
  observer.observe(arrowRow)
  document.addEventListener('visibilitychange', sync)
  reduce.addEventListener('change', () => {
    if (visible) prepare()
    reset(reduce.matches)
    sync()
  })
  const viewer = document.getElementById('viewer')
  if (viewer) new MutationObserver(sync).observe(viewer, { attributes: true, attributeFilter: ['open'] })
  sync()

  // A direct visit to the figures can skip the photographs altogether.
  return i => !visible || !canDraw || !section.dataset.turn ||
    (section.dataset.turn === 'drawing' && !arrows[i].group.classList.contains('tracing'))
}

function eraDrawing(layer, index) {
  const contours = pencilTakes([...layer.querySelectorAll('[data-stroke="ink"]')], .47)
  const shade = pencilTakes([...layer.querySelectorAll('[data-stroke="hatch"]')], .76)
  const patches = [...layer.querySelectorAll('[data-start]')].map(group => ({
    start: Number(group.dataset.start),
    marks: [...group.children]
  }))
  const takes = [0, 1, 2, 1, 3, 0, 2, 3]
  let paint

  function reset(still) {
    paint?.(1)
    paint = null
    layer.style.visibility = still ? '' : 'hidden'
    contours(0)
    shade(0)
    for (const { marks } of patches) {
      for (const mark of marks) write(mark, still ? 1 : 0)
    }
  }

  function draw(age) {
    if (age === 0) {
      // One shared edge reveals pigment, outline and texture together.
      paint = paintModel(layer, 'era-nib-' + index, 'translate(45 30) scale(.6 .58) ')
      layer.style.visibility = ''
    }
    if (age <= 17) paint(age / 17)
    for (const { start, marks } of patches) {
      const step = age - start
      if (step < 0 || step > 5) continue
      marks.forEach((mark, i) => write(mark, clamp((step - 3 * i / marks.length) / 2)))
    }
    // Alternate small pencil variations without moving the whole figure.
    const exposure = age + index
    const take = takes[Math.floor(exposure / 3) % takes.length]
    if (exposure % 3 === 0) contours(take)
    if (exposure % 3 === 1) shade(take)
  }
  return { draw, reset }
}

function observeEras(row, arrowFinished) {
  const layers = [...row.querySelectorAll('[data-layer]')]
  const dates = [...document.querySelectorAll('#era-dates > g')].map(date => penPass(date))
  let drawings
  let visible = false
  let timer
  const ages = layers.map(() => -1)

  function tick() {
    drawings.forEach(({ draw }, i) => {
      if (ages[i] < 0 && (!arrowFinished(i) || (i && ages[i - 1] < 3))) return
      draw(++ages[i])
      // Start the year just before the marker reaches the bottom of its figure.
      if (ages[i] >= 13) dates[i](ages[i] - 13)
    })
    timer = setTimeout(tick, frameTime)
  }

  function sync() {
    clearTimeout(timer)
    const still = reduce.matches || navigator.connection?.saveData
    if (!visible || still) {
      const complete = still || !!drawings || ages[0] >= 0
      if (complete) {
        ages.fill(loopFrames)
        dates.forEach(date => date(0, true))
      }
      if (drawings) drawings.forEach(drawing => drawing.reset(complete))
      else layers.forEach(layer => { layer.style.visibility = complete ? '' : 'hidden' })
      return
    }
    if (document.hidden || document.querySelector('#viewer[open]')) return
    if (!drawings) {
      drawings = layers.map(eraDrawing)
      drawings.forEach(drawing => drawing.reset(ages[0] >= 0))
    }
    // Both rows can enter the viewport at once. Let the photo observer
    // update the arrow state before deciding whether to skip the intro.
    timer = setTimeout(tick, frameTime)
  }

  sync()
  new IntersectionObserver(entries => {
    const entry = entries[entries.length - 1]
    const play = entry.isIntersecting && (visible || entry.intersectionRatio >= .22)
    if (!entry.isIntersecting && entry.boundingClientRect.bottom < 0) ages.fill(loopFrames)
    else if (visible === play) return
    visible = play
    sync()
  }, { threshold: [0, .22] }).observe(row)
  document.addEventListener('visibilitychange', sync)
  reduce.addEventListener('change', sync)
  const viewer = document.getElementById('viewer')
  if (viewer) new MutationObserver(sync).observe(viewer, { attributes: true, attributeFilter: ['open'] })
}

if ('IntersectionObserver' in window) {
  observeLettering()
  if (sheet) observeSheet()
  const photos = document.getElementById('photo-studies')
  const arrowFinished = photos ? observePhotos(photos) : () => true
  const eras = document.getElementById('era-studies')
  if (eras) observeEras(eras, arrowFinished)
}
