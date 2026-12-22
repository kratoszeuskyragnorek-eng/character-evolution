// Sample only the light that reaches the paper. Keep the actual screen and
// the full-resolution gallery links independent of the halo.
(() => {
  if (!('IntersectionObserver' in window) || navigator.connection?.saveData) return
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const viewer = document.querySelector('#viewer')
  const visible = new Set()

  function screenLight(device) {
    const gallery = device.querySelector('.breakdown')
    const media = [...device.querySelectorAll(gallery ? 'img' : 'video')]
    const sample = document.createElement('canvas')
    const glow = document.createElement('canvas')
    const source = sample.getContext('2d')
    const light = glow.getContext('2d')
    if (!source || !light || !('filter' in light)) return

    // A 64px colour field with a 24px falloff on each side.
    sample.width = 64
    sample.height = gallery ? 43 : 31
    glow.width = sample.width + 48
    glow.height = sample.height + 48
    glow.className = 'screen-spill'
    glow.setAttribute('aria-hidden', 'true')
    device.prepend(glow)

    function paint() {
      if (!device.classList.contains('lit')) return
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
      } else {
        const video = media.find(clip => !clip.closest('.take').hidden)
        if (!video || video.readyState < 2) return
        source.drawImage(video, 0, 0, width, height)
      }
      light.clearRect(0, 0, glow.width, glow.height)
      light.filter = 'blur(6px) saturate(180%) brightness(1.9)'
      light.drawImage(sample, 24, 24)
    }

    // The tablet is still. Update the phone alongside its playback progress,
    // with no second player, frame loop, or reads of full-size pixel data.
    for (const item of media) item.addEventListener(gallery ? 'load' : 'timeupdate', paint)
    return paint
  }

  const lights = new Map([...document.querySelectorAll('#behind .device')].map(device =>
    [device, screenLight(device)]))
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
