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
    if (!still && !frames.src) {
      frames.onload = () => frames.decode().then(startWhenReady, startWhenReady)
      frames.onerror = startWhenReady
      frames.src = new URL('./unfold.webp', import.meta.url)
    }
    if (!visible || still) {
      if (render) {
        // Restore the authored, fully painted frame, including after a mid-swipe exit.
        render(loopFrames, true)
        render = null
        frame = 0
      }
      if (still) delete book.dataset.unfold
      else book.dataset.unfold = 'waiting'
      return
    }
    if (document.hidden || document.querySelector('#viewer[open]')) return
    if (!render) {
      if (!paperReady) {
        // Hold the lightweight first pose while the full strip downloads.
        // An image error resumes immediately. Guard against stalled requests.
        book.dataset.unfold = 'loading'
        frames.loading = 'eager'
        timer = setTimeout(startWhenReady, 8000)
        return
      }
      frame = frames.complete && frames.naturalWidth ? -paperFrames : 0
      render = makeScene()
    }
    tick()
  }

  sync()
  // Start near the two paper balls, even in a short viewport. Only reset
  // after both sheets have left the screen, including their outer edges.
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.target === trigger && entry.isIntersecting && !visible) {
        visible = true
        sync()
      } else if (entry.target === pages && !entry.isIntersecting && visible) {
        visible = false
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
    if (!visible || still) return reset(still)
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
    if (atlas.src || reduce.matches || navigator.connection?.saveData) return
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
      } else if (entry.target === section && !entry.isIntersecting && visible) {
        visible = false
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
  let drawings
  let visible = false
  let timer
  const ages = layers.map(() => -1)

  function tick() {
    drawings.forEach(({ draw }, i) => {
      if (ages[i] < 0 && (!arrowFinished(i) || (i && ages[i - 1] < 3))) return
      draw(++ages[i])
    })
    timer = setTimeout(tick, frameTime)
  }

  function sync() {
    clearTimeout(timer)
    const still = reduce.matches || navigator.connection?.saveData
    if (!visible || still) {
      ages.fill(-1)
      if (drawings) drawings.forEach(drawing => drawing.reset(still))
      else layers.forEach(layer => { layer.style.visibility = still ? '' : 'hidden' })
      return
    }
    if (document.hidden || document.querySelector('#viewer[open]')) return
    if (ages[0] < 0) {
      drawings ??= layers.map(eraDrawing)
      drawings.forEach(drawing => drawing.reset(false))
    }
    // Both rows can enter the viewport at once. Let the photo observer
    // update the arrow state before deciding whether to skip the intro.
    timer = setTimeout(tick, frameTime)
  }

  sync()
  new IntersectionObserver(entries => {
    const entry = entries[entries.length - 1]
    const play = entry.isIntersecting && (visible || entry.intersectionRatio >= .22)
    if (visible === play) return
    visible = play
    sync()
  }, { threshold: [0, .22] }).observe(row)
  document.addEventListener('visibilitychange', sync)
  reduce.addEventListener('change', sync)
  const viewer = document.getElementById('viewer')
  if (viewer) new MutationObserver(sync).observe(viewer, { attributes: true, attributeFilter: ['open'] })
}

if ('IntersectionObserver' in window) {
  if (sheet) observeSheet()
  const photos = document.getElementById('photo-studies')
  const arrowFinished = photos ? observePhotos(photos) : () => true
  const eras = document.getElementById('era-studies')
  if (eras) observeEras(eras, arrowFinished)
}
