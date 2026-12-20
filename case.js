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

function setupLoops() {
  if (!('IntersectionObserver' in window)) return
  const loops = [...document.querySelectorAll('.loop video')]
  const visible = new Set()
  const requested = new Map()

  function sync() {
    for (const clip of loops) {
      const auto = !motion.matches && !navigator.connection?.saveData
      const play = visible.has(clip) && !document.hidden && feature.paused &&
        !document.querySelector('#viewer[open]') && (requested.get(clip) ?? auto)
      if (!play) clip.pause()
      else if (clip.paused) clip.play().catch(() => {
        if (clip.paused) clip.nextElementSibling?.setAttribute('data-paused', '')
      })
    }
  }

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.intersectionRatio >= 0.1) visible.add(entry.target)
      else visible.delete(entry.target)
    }
    sync()
  }, { threshold: [0, 0.1] })

  for (const clip of loops) {
    clip.controls = false
    clip.muted = true
    const button = document.createElement('button')
    button.type = 'button'
    clip.after(button)
    function updateControl() {
      button.toggleAttribute('data-paused', clip.paused)
      const action = clip.paused ? 'Play' : 'Pause'
      button.setAttribute('aria-label', action + ' · ' + clip.getAttribute('aria-label'))
    }
    button.addEventListener('click', () => {
      if (!feature.paused) feature.pause()
      requested.set(clip, clip.paused)
      sync()
    })
    clip.addEventListener('play', updateControl)
    clip.addEventListener('pause', updateControl)
    clip.addEventListener('error', () => {
      button.remove()
      clip.controls = true
    }, { once: true })
    updateControl()
    observer.observe(clip)
  }
  motion.addEventListener('change', () => {
    requested.clear()
    sync()
  })
  document.addEventListener('visibilitychange', sync)
  feature.addEventListener('play', sync)
  feature.addEventListener('pause', sync)
  return sync
}
const syncLoops = setupLoops()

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
      if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      frames = [...grid.querySelectorAll('.frame')]
      show(frames.indexOf(link))
      viewer.showModal()
      syncLoops?.()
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
    syncLoops?.()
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
