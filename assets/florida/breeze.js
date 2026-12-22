import { atlas, cuts, flight, fronds, palms } from './motion-data.js'
import { lettering } from './lettering.js'

// One static frame is enough before the header enters view or when motion is off.
const cover = document.querySelector('.cover[data-layer="florida"]')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const connection = navigator.connection
const units = pixels => (pixels / 19.2) + 'cqw'
const percent = (pixels, size) => (100 * pixels / size).toFixed(5) + '%'
const translate = (x, y, w, h) => 'translate(' + percent(x, w) + ', ' + percent(y, h) + ')'
const texture = name => new URL('./' + name + '.webp', import.meta.url).href
const textures = ['city', 'street', 'inlet', 'sunburst', 'sprites', 'fronds', 'bay', 'walk', 'junction']

// Interpolate the sampled poses once. The browser runs the resulting keyframes
// on its own timeline, with no requestAnimationFrame loop or scroll handler.
function cycle(samples, duration, pose) {
  const keys = []
  const count = samples.length
  for (let i = 0; i < count; i++) {
    const next = samples[(i + 1) % count]
    const before = samples[(i + count - 1) % count]
    const after = samples[(i + 2) % count]
    const offset = i * .5 / duration
    keys.push({ transform: pose(samples[i]), offset })
    const between = samples[i].map((n, k) =>
      (9 * (n + next[k]) - before[k] - after[k]) / 16)
    keys.push({ transform: pose(between), offset: (offset + Math.min((i + 1) * .5 / duration, 1)) / 2 })
  }
  keys.push({ ...keys[0], offset: 1 })
  return keys
}

function compose(title) {
  const stage = document.createElement('div')
  stage.className = 'florida'
  stage.setAttribute('aria-hidden', 'true')
  const animations = []

  function box(name, rect, parent = stage) {
    const el = document.createElement('div')
    el.dataset.part = name
    const [x, y, w, h] = rect
    Object.assign(el.style, { left: units(x), top: units(y), width: units(w), height: units(h) })
    parent.append(el)
    return el
  }
  function plate(name, file, rect, [w, h] = rect.slice(2), parent) {
    const el = box(name, rect, parent)
    const [, , , , u = 0, v = 0] = rect
    Object.assign(el.style, {
      backgroundImage: 'url("' + texture(file) + '")',
      backgroundSize: units(w) + ' ' + units(h),
      backgroundPosition: units(-u) + ' ' + units(-v)
    })
    return el
  }
  const sprite = name => plate(name, 'sprites', cuts[name], atlas)
  function loop(el, keys, seconds, phase = 0, options = {}) {
    animations.push([el, keys, {
      duration: seconds * 1000, delay: -phase * 1000, iterations: Infinity, ...options
    }])
  }

  // Slide a feathered window past the trail, keeping the trail fixed in the sky.
  const [left, , width, height, u, v] = cuts.trail
  const reveal = box('contrail', cuts.trail)
  const trail = plate('trail', 'sprites', [0, 0, width, height, u, v], atlas, reveal)
  const jet = sprite('jet')
  const tracks = []
  const smoke = []
  const anchor = []
  for (const [t, x, y, angle] of flight) {
    const offset = (t - 1) / 18
    const transform = translate(x - 1047.44, y - 163.6, 36, 19) + ' rotate(' + (angle - 23.3) + 'deg)'
    tracks.push({ offset, transform, opacity: Math.min(1, (t - 1) / 1.5, (12 - t) / 2) })
    const shift = x - left - width - 7
    smoke.push({ offset, transform: translate(shift, 0, width, 1), opacity: Math.min(1, (t - 1) / 2) })
    anchor.push({ offset, transform: translate(-shift, 0, width, 1) })
  }
  tracks.push({ ...tracks.at(-1), offset: 1 })
  smoke.push({ ...smoke.at(-1), offset: .86, opacity: 0 }, { ...smoke[0], offset: 1 })
  anchor.push({ ...anchor.at(-1), offset: .86 }, { ...anchor[0], offset: 1 })
  loop(reveal, smoke, 18, 5)
  loop(trail, anchor, 18, 5)
  loop(jet, tracks, 18, 5)

  // Each cloud bank has its own drift rate. The edge clouds include overscan.
  const drift = { cloudH: 4.72, cloudG: 0, cloudF: 5.89, cloudE: 3.22,
    cloudD: 9.32, cloudC: 7.8, cloudB: 8.4, cloudA: 2.96 }
  for (const [name, speed] of Object.entries(drift)) {
    const el = sprite(name)
    if (!speed) continue
    const distance = speed * 7
    loop(el, [-1, 1].map(side => ({
      transform: translate(side * distance, 0, cuts[name][2], 1)
    })), 21, 10.5, { direction: 'alternate', easing: 'ease-in-out' })
  }
  sprite('sun')
  plate('inlet', 'inlet', [0, 570, 1920, 160])
  // Only the visible water moves. The last eight source frames are blended
  // into the beginning of this two-second loop to hide the seam.
  const water = box('reflections', [648, 570, 1000, 160])
  const strip = plate('ripples', 'bay', [0, 0, 1000, 160 * 24], undefined, water)
  loop(strip, { transform: ['translateY(0)', 'translateY(-100%)'] }, 2, 0, { easing: 'steps(24)' })
  // All five bows point east. Reset out of view, behind the hotel and the leaves.
  const boats = { launch: 3.66, yacht: 2.25, cutter: 3.7, speedboat: 5.53, sailboat: 2.74 }
  for (const [name, speed] of Object.entries(boats)) {
    const [x, , width] = cuts[name]
    const start = 64
    const end = 1700
    const route = [start, end].map(left => translate(left - x, 0, width, 1))
    loop(sprite(name), { transform: route }, (end - start) / speed, (x - start) / speed)
  }
  plate('skyline', 'city', [0, 156, 1920, 924])

  // The signal and the two waves of traffic share time in the source comp.
  // Repeat the first junction sequence, adding an amber return to red.
  const period = 9
  const phase = 5.4
  const junction = (name, rect) => plate(name, 'junction', rect, [608, 254])
  const signal = (name, column, stops) => {
    const lamp = junction(name, [902, 826, 136, 145, 8 + 152 * column, 8])
    if (stops) loop(lamp, stops.map(([time, opacity]) =>
      ({ offset: time / period, opacity })), period, phase)
  }
  signal('red', 0)
  signal('red-amber', 1, [[0, 0], [3.125, 0], [3.71, 1], [5.05, 1], [5.1, 0], [9, 0]])
  signal('green', 2, [[0, 0], [4.46, 0], [5.04, 1], [8.21, 1], [8.28, 0], [9, 0]])
  signal('amber', 3, [[0, 0], [7.89, 0], [8.2, 1], [8.5, 1], [8.96, 0], [9, 0]])

  // The crown and the top of its trunk share the same moving joint.
  for (const [name, { duration, joint, base, keys }] of Object.entries(palms)) {
    const trunk = sprite(name + 'Trunk')
    const fan = sprite(name + 'Fan')
    const [, top, , height] = cuts[name + 'Trunk']
    const [x, y, w, h] = cuts[name + 'Fan']
    const length = base - joint[1]
    trunk.style.transformOrigin = '50% ' + percent(base - top, height)
    fan.style.transformOrigin = percent(joint[0] - x, w) + ' ' + percent(joint[1] - y, h)
    loop(trunk, cycle(keys, duration, ([dx, dy]) =>
      'matrix(1,0,' + -dx / length + ',' + (1 - dy / length) + ',0,0)'), duration, 5)
    loop(fan, cycle(keys, duration, ([dx, dy, angle]) =>
      translate(dx, dy, w, h) + ' rotate(' + angle + 'deg)'), duration, 5)
  }

  // X samples at sixteenths of each original eased pass. The two houses
  // hide the cars while they return to their starting lane between signals.
  const west = [1244,1242,1236,1224,1205,1175,1131,1068,986,904,839,794,764,745,733,726,724]
  const east = [830,833,840,854,877,908,947,991,1032,1067,1095,1117,1133,1144,1151,1155,1156]
  const leader = [830,832,840,853,873,900,933,971,1011,1048,1080,1106,1126,1140,1149,1155,1156]
  const follower = [830,831,835,841,851,865,883,906,935,970,1010,1052,1090,1121,1141,1153,1156]
  function drive(id, start, end, samples, y, width, height, u) {
    const car = junction('car-' + id, [-width / 2, y, width, height, u, 169])
    const key = (time, x, opacity) => ({
      offset: time / period, transform: translate(x, 0, width, 1), opacity
    })
    const from = samples === west ? 1244 : 789
    const to = samples.at(-1)
    loop(car, [
      key(0, from, 0), key(start - .27, from, 0), key(start - .26, from, 1),
      ...samples.map((x, i) => key(start + (end - start) * i / (samples.length - 1), x, 1)),
      key(end + .02, to, 0), key(period, to, 0)
    ], period, phase)
  }
  drive(7, 1.19, 3.39, west, 999, 158, 77, 439)
  drive(6, 1.08, 3.03, west, 991, 158, 77, 439)
  drive(5, 2.01, 3.96, west, 997, 135, 65, 288)
  drive(4, 4.96, 6.38, leader, 1006, 129, 65, 8)
  drive(3, 4.96, 6.58, follower, 999, 119, 61, 153)
  drive(2, 6.17, 7.67, east, 1006, 129, 65, 8)
  drive(1, 6.75, 8.21, east, 999, 129, 65, 8)
  function walk(id, y, from, to, seconds, phase) {
    const frames = id === 2 ? 14 : 19
    const body = box('pedestrian', [from - 64, y - 60, 128, 120])
    const poses = plate('walk', 'walk', [0, 0, 128 * frames, 120, 0, id * 120], [2432, 360], body)
    loop(poses, { transform: ['translateX(0)', 'translateX(-100%)'] }, frames / 12, 0,
      { easing: 'steps(' + frames + ')' })
    loop(body, { transform: ['translateX(0)', translate(to - from, 0, 128, 1)] }, seconds, phase)
  }
  walk(2, 1030, 1180, 590, 26.8, 9.08)
  plate('street', 'street', [0, 490, 1920, 590])
  const light = sprite('light')
  const flicker = [{ offset: 0, opacity: 1 }]
  for (const [tick, end, value] of [[60,62,.18],[80,82,.16],[89,90,.15],[112,114,.1],
    [120,122,.22],[142,145,.06],[152,154,.16],[164,167,.15],[170,172,0]]) {
    flicker.push({ offset: tick / 180, opacity: value }, { offset: end / 180, opacity: 1 })
  }
  loop(light, flicker.map(key => ({ ...key, easing: 'steps(1, end)' })), 12)
  walk(0, 1003, 500, 1980, 17.7, 3.46)

  // The uncropped flare in PostCompose pivots at (950, 484). Its scale,
  // rotation and intensity have independent keys. Pointer offsets are additive.
  const rays = plate('sunlight', 'sunburst', [532.669, 31.446, 819, 828])
  const ease = 'cubic-bezier(.33333, 0, .66667, 1)'
  const arrive = { iterations: 1, fill: 'both', easing: ease }
  loop(rays, { scale: ['1.01', '2.53'] }, 49 / 24, 0, arrive)
  loop(rays, { transform: ['rotate(-42deg)', 'rotate(0deg)'] }, 100 / 24, -2 / 24, arrive)
  loop(rays, { opacity: [0, 1] }, 49 / 24, -1 / 24, arrive)
  loop(rays, { transform: ['rotate(0deg)', 'rotate(-8deg)'], opacity: [1, .84] },
    6.5, -102 / 24, { direction: 'alternate', easing: 'ease-in-out' })

  function follow(event) {
    if (!cover.classList.contains('animated')) return
    const bounds = stage.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width
    const y = (event.clientY - bounds.top) / bounds.height
    rays.style.translate = (x - .5) * 28 + '% ' + (y - .5) * 14 + '%'
    rays.style.rotate = (x - .5) * 48 + (y - .5) * 12 + 'deg'
    title.reflect(x)
  }
  function reset() {
    rays.style.translate = ''
    rays.style.rotate = ''
    title.reflect(0)
  }
  cover.addEventListener('pointermove', follow, { passive: true })
  cover.addEventListener('pointerdown', follow, { passive: true })
  cover.addEventListener('pointerleave', reset)
  cover.addEventListener('pointercancel', reset)

  // The leaves share an atlas but have separate timing and silhouettes.
  const leaves = [[0, 110, 952, 1100, 0, 0], [26, 490, 1144, 696, 0, 1132], [0, 735, 1140, 572, 0, 1860]]
  for (const i of [2, 1, 0]) {
    const rect = leaves[i]
    const [x, y, w, h] = rect
    const leaf = plate('frond-' + i, 'fronds', [x - 320, ...rect.slice(1)], [1184, 2464])
    leaf.style.transformOrigin = '0 0'
    loop(leaf, cycle(fronds[i], 12, ([a, b, c, d, tx, ty]) => {
      // With the lettering behind the palm, keep the F readable at peak sway.
      // Both corrections vanish at the still frame's resting pose.
      if (i === 0) tx -= .61 * Math.max(tx, 0)
      if (i === 1) ty -= 490 * Math.min(b, 0)
      return translate(tx + a*x + c*y - x, ty + b*x + d*y - y, w, h) +
        ' matrix(' + [a, b, c, d, 0, 0].join(',') + ')'
    }), 12, 2)
  }
  cover.append(stage)
  return animations.map(([el, keys, settings]) => el.animate(keys, settings))
}

if (cover && 'IntersectionObserver' in window && Element.prototype.animate) {
  let visible = false
  let loading = false
  let players
  const title = lettering(cover)
  const viewer = document.getElementById('viewer')
  function sync() {
    const still = reduced.matches || connection?.saveData
    const play = visible && !document.hidden && !viewer?.open && !still
    title.sync(play, still)
    if (players) {
      for (const player of players) {
        if (player.playState === 'finished') continue
        play ? player.play() : player.pause()
      }
      cover.classList.toggle('animated', !still)
    } else if (play && !loading) {
      loading = true
      Promise.all(textures.map(name => {
        const image = new Image()
        image.src = texture(name)
        return image.decode()
      })).then(() => {
        players = compose(title)
        sync()
      }).catch(() => {
        // The vector lettering still plays over the static landscape.
        cover.querySelector('.florida')?.remove()
      })
    }
  }
  new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].isIntersecting
    sync()
  }).observe(cover)
  document.addEventListener('visibilitychange', sync)
  reduced.addEventListener('change', sync)
  connection?.addEventListener('change', sync)
  if (viewer) new MutationObserver(sync).observe(viewer, { attributes: true, attributeFilter: ['open'] })
}
