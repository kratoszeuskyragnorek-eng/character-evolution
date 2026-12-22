// Sample only the light that reaches the paper. Keep the actual screen and
// the full-resolution gallery links independent of the halo.
(() => {
  if (!('IntersectionObserver' in window) || navigator.connection?.saveData) return
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const viewer = document.querySelector('#viewer')
  const visible = new Set()

  function reflectedLight(surface) {
    const prints = surface.matches('.prints')
    const gallery = surface.querySelector('.breakdown')
    const media = [...surface.querySelectorAll(gallery ? 'img' : 'video')]
    const sample = document.createElement('canvas')
    const glow = document.createElement('canvas')
    const source = sample.getContext('2d')
    const light = glow.getContext('2d')
    if (!source || !light || !('filter' in light)) return

    // A 64px colour field with a 24px falloff on each side.
    sample.width = 64
    sample.height = gallery ? 43 : prints ? 28 : 31
    glow.width = sample.width + 48
    glow.height = sample.height + 48
    glow.className = 'screen-spill'
    glow.setAttribute('aria-hidden', 'true')
    // Keep the tablet and phone reflections below the ruled ink. The stack
    // has its own layer for the much weaker reflection of the top print.
    if (prints) surface.prepend(glow)
    else surface.before(glow)

    function paint() {
      if (!surface.classList.contains('lit')) return
      const { width, height } = sample
      if (gallery) {
        source.clearRect(0, 0, width, height)
        const box = gallery.getBoundingClientRect()
        if (!box.width || !box.height) return
        for (const still of media) {
          if (!still.naturalWidth) continue
          const r = still.getBoundingClientRect()
          source.drawImage(still, (r.x - box.x) * width / box.width, (r.y - box.y) * height / box.height,
            r.width * width / box.width, r.height * height / box.height)
        }
      } else if (prints) {
        const top = surface.querySelector('[data-place="top"]')
        const video = top?.querySelector('video.ready')
        const still = top?.querySelector('img')
        source.clearRect(0, 0, width, height)
        if (video?.readyState >= 2) source.drawImage(video, 0, 0, width, height)
        else if (still?.naturalWidth) source.drawImage(still, 0, 0, width, height)
      } else {
        const video = media.find(clip => !clip.closest('.take').hidden)
        if (!video || video.readyState < 2) return
        source.drawImage(video, 0, 0, width, height)
      }
      light.clearRect(0, 0, glow.width, glow.height)
      light.filter = prints ? 'blur(9px) brightness(1.4)' : 'blur(7px) saturate(135%) brightness(1.85)'
      light.drawImage(sample, 24, 24)
    }

    // Both players already emit progress events. Reuse those and refresh
    // the still on a card change even when playback is paused.
    for (const item of media) item.addEventListener(gallery ? 'load' : 'timeupdate', paint)
    if (prints) {
      surface.addEventListener('load', paint, true)
      new MutationObserver(paint).observe(surface, { subtree: true, attributeFilter: ['data-place'] })
    }
    return paint
  }

  const lights = new Map([...document.querySelectorAll('#behind .device, .stacked .prints')].map(surface =>
    [surface, reflectedLight(surface)]))
  const surfaces = [...lights.keys(), ...document.querySelectorAll('.morning, #storyboard, .last-light')]
  function sync() {
    const play = !reduce.matches && !document.hidden && !viewer?.open
    for (const surface of surfaces) {
      const active = play && visible.has(surface)
      if (active === surface.classList.contains('lit')) continue
      surface.classList.toggle('lit', active)
      if (active) lights.get(surface)?.()
    }
  }
  const inView = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) visible.add(target)
      else visible.delete(target)
    }
    sync()
  })
  for (const surface of surfaces) inView.observe(surface)
  reduce.addEventListener('change', sync)
  document.addEventListener('visibilitychange', sync)
  new MutationObserver(sync).observe(viewer, { attributes: true, attributeFilter: ['open'] })
})()
