// Native video controls and full-size image links remain usable without JavaScript.
const feature = document.querySelector('#film video')
const motion = matchMedia('(prefers-reduced-motion: reduce)')

function setupFilm() {
  if (!('IntersectionObserver' in window)) return
  let visible = false
  let autoStart = true

  function sync() {
    if (document.pictureInPictureElement === feature || document.fullscreenElement === feature) return
    if (!visible || document.hidden) {
      if (!feature.paused) {
        feature.pause()
        // Only resume silent playback that the page itself paused.
        autoStart = feature.muted
      }
      return
    }
    if (!autoStart || !feature.paused || feature.ended || motion.matches || navigator.connection?.saveData) return
    autoStart = false
    feature.muted = true
    feature.play().catch(() => { /* The native play control remains available. */ })
  }

  feature.addEventListener('play', () => { autoStart = false })
  document.addEventListener('visibilitychange', sync)
  const observer = new IntersectionObserver(entries => {
    const entry = entries[entries.length - 1]
    // Start halfway into view and keep playing until the whole player leaves.
    if (entry.intersectionRatio >= 0.5) visible = true
    else if (!entry.isIntersecting) visible = false
    else return
    sync()
  }, { threshold: [0, 0.5] })
  observer.observe(feature)
}
setupFilm()

function setupPhone() {
  if (!('IntersectionObserver' in window)) return
  const phone = document.querySelector('#behind .phone')
  if (!phone) return
  const takes = [...phone.querySelectorAll('.take')]
  const clips = takes.map(take => take.querySelector('video'))
  const tracks = phone.querySelectorAll('.clip-track i')
  const button = document.createElement('button')
  button.type = 'button'
  let current = 0
  let visible = false
  let requested

  function updateControl() {
    const clip = clips[current]
    button.toggleAttribute('data-paused', clip.paused)
    const action = clip.paused ? 'Play' : 'Pause'
    button.setAttribute('aria-label', action + ' · ' + clip.getAttribute('aria-label'))
  }

  function sync() {
    const clip = clips[current]
    const auto = !motion.matches && !navigator.connection?.saveData
    const play = visible && !document.hidden && feature.paused &&
      !document.querySelector('#viewer[open]') && (requested ?? auto)
    if (!play) clip.pause()
    else if (clip.paused) clip.play().catch(updateControl)
  }

  clips.forEach((clip, index) => {
    takes[index].hidden = index !== current
    clip.controls = false
    clip.muted = true
    clip.addEventListener('play', updateControl)
    clip.addEventListener('pause', updateControl)
    clip.addEventListener('playing', () => {
      // Prepare the next scene only once the visitor is watching the phone.
      if (!navigator.connection?.saveData) clips[(index + 1) % clips.length].preload = 'auto'
    }, { once: true })
    clip.addEventListener('timeupdate', () => {
      if (current === index && clip.duration) {
        tracks[index].style.setProperty('--progress', clip.currentTime / clip.duration)
      }
    })
    clip.addEventListener('ended', () => {
      takes[index].hidden = true
      clip.currentTime = 0
      current = (index + 1) % clips.length
      takes[current].hidden = false
      tracks.forEach((track, i) => track.style.setProperty('--progress', i < current ? 1 : 0))
      updateControl()
      sync()
    })
  })

  button.addEventListener('click', () => {
    requested = clips[current].paused
    if (!feature.paused) feature.pause()
    sync()
  })
  phone.querySelector('.screen').append(button)
  phone.classList.add('interactive')
  updateControl()
  const observer = new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].intersectionRatio >= .25
    sync()
  }, { threshold: .25 })
  observer.observe(phone)
  motion.addEventListener('change', () => {
    requested = undefined
    sync()
  })
  document.addEventListener('visibilitychange', sync)
  feature.addEventListener('play', sync)
  feature.addEventListener('pause', sync)
  return sync
}
const syncPhone = setupPhone()

function setupStoryboard() {
  const board = document.querySelector('#storyboard .board')
  let active = null

  function preview(scene) {
    if (scene === active) return
    active?.classList.remove('preview')
    active = scene
    active?.classList.add('preview')
  }

  // The notebook's right-hand sheet is blank at every stage of the fold.
  // Keep the static paper if the atlas is unavailable or still loading.
  if ('IntersectionObserver' in window && !motion.matches && !navigator.connection?.saveData) {
    const preload = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      preload.disconnect()
      const paper = new Image()
      paper.onload = () => board.classList.add('paper-ready')
      paper.src = 'assets/studies/unfold.webp'
    }, { rootMargin: '600px 0px' })
    preload.observe(board)
  }

  for (const scene of board.querySelectorAll('.scene')) {
    const link = scene.querySelector('.frame')
    // Keep the colour key visible until its own pencil study has loaded.
    const draft = scene.querySelector('.draft')
    const sketch = draft.querySelector('img')
    const ready = () => draft.classList.add('ready')
    if (sketch.naturalWidth) ready()
    else sketch.addEventListener('load', ready, { once: true })

    let previewOnTap = false
    link.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') preview(scene)
    })
    link.addEventListener('pointerleave', event => {
      if (event.pointerType === 'mouse' && active === scene) preview(null)
    })
    link.addEventListener('focus', () => {
      if (link.matches(':focus-visible')) preview(scene)
    })
    link.addEventListener('blur', () => {
      if (active === scene) preview(null)
    })

    // A tap previews, a second tap follows the original gallery link.
    // Decide before focus can change the selection, but wait for a click
    // so scrolling through the board never selects a shot.
    link.addEventListener('pointerdown', event => {
      previewOnTap = event.pointerType !== 'mouse' && active !== scene
    })
    link.addEventListener('click', event => {
      if (previewOnTap && event.detail) {
        event.preventDefault()
        preview(scene)
      } else {
        preview(null)
      }
      previewOnTap = false
    })
  }
  document.addEventListener('pointerdown', event => {
    if (active && !active.contains(event.target)) preview(null)
  })
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') preview(null)
  })
}
setupStoryboard()

function setupProcess() {
  const grid = document.querySelector('#process .process-grid')
  let active = null

  function spread(row) {
    if (row === active) return
    active?.classList.remove('opened')
    active = row
    active?.classList.add('opened')
  }

  // Keep the stage name on the page even when its print is in the stack.
  for (const slot of grid.querySelectorAll('.print-slot')) {
    const guide = slot.querySelector('.print-note').cloneNode(true)
    guide.classList.add('print-guide')
    guide.setAttribute('aria-hidden', 'true')
    slot.prepend(guide)
  }
  for (const row of grid.querySelectorAll('.process-row')) {
    // The entire comparison, including the gaps, is one hover target.
    row.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') spread(row)
    })
    row.addEventListener('pointerleave', event => {
      if (event.pointerType === 'mouse' && active === row) spread(null)
    })
    row.addEventListener('focusin', event => {
      if (event.target.matches(':focus-visible')) spread(row)
    })
    row.addEventListener('focusout', event => {
      if (!row.contains(event.relatedTarget) && active === row) spread(null)
    })

    // On touch, a click after the first tap spreads the prints. A swipe
    // never clicks, and subsequent taps on the prints reach the viewer.
    let firstTap = false
    row.addEventListener('pointerdown', event => {
      firstTap = event.pointerType !== 'mouse' && active !== row
    })
    row.addEventListener('click', event => {
      if (firstTap && event.detail) {
        event.preventDefault()
        spread(row)
      } else if (!event.target.closest('.frame')) {
        spread(null)
      }
      firstTap = false
    })
  }
  document.addEventListener('pointerdown', event => {
    if (active && !active.contains(event.target)) spread(null)
  })
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') spread(null)
  })
  grid.classList.add('interactive')
}
setupProcess()

function setupPrintDeck() {
  const deck = document.querySelector('#illustrations .print-deck')
  if (!deck || !('IntersectionObserver' in window)) return
  const pile = deck.querySelector('.prints')
  const cards = [...pile.querySelectorAll('.deck-card')]
  const controls = deck.querySelector('.deck-controls')
  const count = controls.querySelector('.deck-count')
  const viewer = document.getElementById('viewer')
  let index = cards.findIndex(card => card.hasAttribute('data-cover'))
  let visible = false
  let requested
  let drag = null
  let swiped = false
  const at = delta => cards[(index + delta + cards.length) % cards.length]

  // One silent player follows the top print, using the original film's edit points.
  const clip = document.createElement('video')
  clip.muted = true
  clip.playsInline = true
  clip.preload = 'none'
  clip.setAttribute('aria-hidden', 'true')
  const play = document.createElement('button')
  play.type = 'button'
  play.className = 'play-print'
  const still = document.createElement('canvas')
  still.setAttribute('aria-hidden', 'true')
  let start, end, frame

  function updateButton() {
    play.classList.toggle('playing', !clip.paused)
    play.setAttribute('aria-label', (clip.paused ? 'Play' : 'Pause') + ' · ' + at(0).querySelector('img').alt)
  }
  function tick() {
    if (clip.paused) return
    if (!clip.seeking) {
      if (clip.currentTime < start - .04 || clip.currentTime >= end) clip.currentTime = start
      else if (clip.readyState >= 2) clip.classList.add('ready')
    }
    frame = requestAnimationFrame(tick)
  }
  function sync() {
    const auto = !motion.matches && !navigator.connection?.saveData
    if (!visible || viewer.open || document.hidden || !feature.paused || !(requested ?? auto)) {
      clip.pause()
      return
    }
    if (!clip.src) clip.src = feature.currentSrc || feature.src
    if (clip.paused && !clip.error) {
      if (!clip.classList.contains('ready')) clip.currentTime = start
      clip.play().catch(updateButton)
    }
  }
  clip.addEventListener('play', () => {
    updateButton()
    cancelAnimationFrame(frame)
    tick()
  })
  clip.addEventListener('pause', () => {
    cancelAnimationFrame(frame)
    updateButton()
  })
  clip.addEventListener('error', () => {
    clip.classList.remove('ready')
    play.remove()
  })
  play.addEventListener('click', () => {
    requested = clip.paused
    if (!feature.paused) feature.pause()
    sync()
  })

  function show(next, direction = 0) {
    const old = at(0)
    const focus = document.activeElement
    const moving = direction && !motion.matches
    clip.pause()
    // Let the departing sheet carry the exact frame that was playing.
    still.remove()
    if (moving && clip.classList.contains('ready') && clip.readyState >= 2) {
      still.width = Math.min(clip.videoWidth, Math.ceil(clip.clientWidth * devicePixelRatio))
      still.height = Math.round(still.width * clip.videoHeight / clip.videoWidth)
      still.getContext('2d').drawImage(clip, 0, 0, still.width, still.height)
      old.querySelector('.frame').append(still)
    }
    clip.classList.remove('ready')
    index = (next + cards.length) % cards.length
    const top = at(0)
    for (const card of cards) {
      card.classList.remove('toss', 'reveal', 'fan', 'settle', 'dragging')
      if (card !== old) card.style.removeProperty('--release')
      const place = card === top ? 'top' : card === at(-1) ? 'left' : card === at(1) ? 'right' : null
      if (place) card.dataset.place = place
      else delete card.dataset.place
      card.querySelector('a').inert = card !== top
    }
    if (moving) {
      // Reset any previous throw before a rapid second turn.
      void pile.offsetWidth
      old.classList.add('toss')
      top.style.setProperty('--from', direction)
      top.classList.add('reveal')
      at(direction).classList.add('fan')
    }
    const link = top.querySelector('.frame')
    start = Number(top.dataset.in)
    end = Number(top.dataset.out)
    clip.playbackRate = Number(top.dataset.rate || 1)
    link.append(clip)
    if (!clip.error) top.append(play)
    count.textContent = String(index + 1).padStart(2, '0')
    updateButton()
    if (focus === play) play.focus({ preventScroll: true })
    else if (old.contains(focus)) link.focus({ preventScroll: true })
    sync()
  }
  function turn(direction) {
    show(index + direction, direction)
  }

  controls.querySelector('.back').onclick = () => turn(-1)
  controls.querySelector('.forward').onclick = () => turn(1)
  pile.addEventListener('animationend', event => {
    const card = event.target
    if (!card.matches('.deck-card')) return
    if (card.contains(still)) still.remove()
    card.classList.remove('toss', 'reveal', 'fan', 'settle')
    card.style.removeProperty('--release')
  })
  pile.addEventListener('click', event => {
    if (swiped && event.detail) {
      event.preventDefault()
      return
    }
    const card = event.target.closest('.deck-card')
    if (!card || card === at(0)) return
    event.preventDefault()
    turn(card === at(1) ? 1 : -1)
  })
  document.addEventListener('keydown', event => {
    if (!visible || viewer.open || drag || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.target !== document.body && !deck.contains(event.target)) return
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      turn(event.key === 'ArrowLeft' ? -1 : 1)
    }
  })

  // Only capture a horizontal gesture. Vertical touches still scroll the notebook.
  pile.addEventListener('dragstart', event => event.preventDefault())
  pile.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button || event.target.closest('button')) return
    swiped = false
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, width: at(0).offsetWidth }
  })
  pile.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return
    const dx = event.clientX - drag.x
    if (!swiped) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(event.clientY - drag.y)) return
      swiped = true
      pile.setPointerCapture(event.pointerId)
      at(0).classList.remove('reveal', 'settle')
    }
    if (motion.matches) return
    const pull = Math.tanh(dx / drag.width * 4)
    at(0).style.setProperty('--release', 'translate(' + 16 * pull + '%, ' + (-2 - 5 * Math.abs(pull)) + '%) rotate(' + (6 * pull - 1.8) + 'deg) scale(1.02)')
    at(0).classList.add('dragging')
  })
  function release(event) {
    if (!drag || drag.id !== event.pointerId) return
    const dx = event.clientX - drag.x
    const flip = swiped && event.type === 'pointerup' && Math.abs(dx) > Math.min(52, drag.width * .15)
    drag = null
    if (flip) turn(dx < 0 ? 1 : -1)
    else if (swiped) {
      at(0).classList.remove('dragging')
      at(0).classList.add('settle')
    }
  }
  document.addEventListener('pointerup', release)
  document.addEventListener('pointercancel', release)
  pile.addEventListener('lostpointercapture', event => {
    // Touch moves capture from the image to the pile on the first drag.
    if (event.target === pile) release(event)
  })
  deck.classList.add('stacked')
  controls.hidden = false
  show(index)
  const observer = new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].intersectionRatio >= .3
    sync()
  }, { threshold: .3 })
  observer.observe(pile)
  motion.addEventListener('change', () => {
    requested = undefined
    sync()
  })
  document.addEventListener('visibilitychange', sync)
  feature.addEventListener('play', sync)
  feature.addEventListener('pause', sync)
  new MutationObserver(sync).observe(viewer, { attributes: true, attributeFilter: ['open'] })
}
setupPrintDeck()

// Keep punctuation and suffixes still. Each place locks to its printed digit in turn.
function setupResults() {
  if (!('IntersectionObserver' in window) || motion.matches || navigator.connection?.saveData) return

  function shuffle(stat) {
    const value = stat.textContent
    const slots = []
    const row = document.createElement('span')
    row.setAttribute('aria-hidden', 'true')
    for (const char of value) {
      if (!/\d/.test(char)) {
        row.append(char)
        continue
      }
      const slot = document.createElement('span')
      slot.textContent = char
      if (char === '1') slot.style.setProperty('--squeeze', '.63')
      slots.push(slot)
      row.append(slot)
    }
    stat.setAttribute('aria-label', value)
    stat.replaceChildren(row)
    const start = performance.now()
    const firstLock = 530 + Math.random() * 180
    function step() {
      const elapsed = performance.now() - start
      if (motion.matches || document.hidden || elapsed >= firstLock + (slots.length - 1) * 145) {
        stat.textContent = value
        stat.removeAttribute('aria-label')
        return
      }
      slots.forEach((slot, index) => {
        if (elapsed >= firstLock + index * 145) {
          slot.removeAttribute('data-roll')
          return
        }
        const previous = Number(slot.dataset.roll ?? slot.textContent)
        slot.dataset.roll = (previous + 1 + Math.floor(Math.random() * 9)) % 10
        slot.style.setProperty('--tilt', (Math.random() * 5 - 2.5) + 'deg')
      })
      setTimeout(step, 78)
    }
    step()
  }

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.intersectionRatio < .45) continue
      observer.unobserve(entry.target)
      if (!motion.matches) shuffle(entry.target)
    }
  }, { threshold: .45 })
  document.querySelectorAll('#result dd').forEach(stat => observer.observe(stat))
}
setupResults()

function setupViewer() {
  const viewer = document.querySelector('#viewer')
  if (!viewer.showModal) return
  const image = viewer.querySelector('img')
  const caption = viewer.querySelector('figcaption')
  let frames = []
  let current = 0

  function show(index) {
    current = (index + frames.length) % frames.length
    const frame = frames[current]
    image.src = frame.href
    image.alt = frame.querySelector('img').alt
    caption.textContent = (current + 1) + ' / ' + frames.length + '  ·  ' + image.alt
  }

  document.querySelectorAll('[data-gallery]').forEach(grid => {
    grid.addEventListener('click', event => {
      const link = event.target.closest('.frame')
      if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      frames = [...grid.querySelectorAll('.frame')]
      show(frames.indexOf(link))
      viewer.showModal()
      syncPhone?.()
    })
  })

  viewer.querySelector('.close').addEventListener('click', () => viewer.close())
  viewer.querySelector('.previous').addEventListener('click', () => show(current - 1))
  viewer.querySelector('.next').addEventListener('click', () => show(current + 1))
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close()
  })
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') show(current - 1)
    if (event.key === 'ArrowRight') show(current + 1)
  })
  viewer.addEventListener('close', () => {
    image.removeAttribute('src')
    syncPhone?.()
  })

  let start
  viewer.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null
  }, { passive: true })
  viewer.addEventListener('touchend', event => {
    if (!start) return
    const end = event.changedTouches[0]
    const dx = end.clientX - start.clientX
    const dy = end.clientY - start.clientY
    if (Math.abs(dx) > Math.max(50, Math.abs(dy) * 2)) show(current - Math.sign(dx))
    start = null
  })
}
setupViewer()
