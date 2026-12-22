// Centre lines in pen order. Each glyph has its own advance, with the baseline at y=0.
// The original SVG text stays in place if a new label needs an unsupported letter.
const script = {
  a: [10, 'M7 -6C3 -12 -3 1 2 0Q5 -1 7 -8Q6 1 9 -1'],
  b: [10, 'M0 -1Q2 -17 4 -14Q5 -12 1 -5C10 -15 10 -1 2 0L1 -2'],
  c: [9, 'M7 -6C8 -11 0 -7 1 -2Q2 2 8 -2'],
  d: [10, 'M7 -6C3 -11 -2 1 2 0C6 -1 9 -14 8 -15Q6 -8 7 0L9 -1'],
  e: [9, 'M0 -3C8 -4 8 -10 4 -8C-1 -5 0 4 8 -2'],
  f: [7, 'M7 -13C3 -19 2 -6 2 4Q1 8 -1 4M0 -7L6 -8'],
  g: [10, 'M7 -7C4 -11 -2 0 2 0Q5 -1 7 -8C8 8 0 8 0 5Q0 3 10 -2'],
  h: [10, 'M2 -15L0 0Q7 -14 7 -4Q6 1 9 -1'],
  i: [5, 'M2 -7Q0 1 4 -1M2 -12L2 -11'],
  k: [9, 'M2 -15L1 0M8 -9L1 -4Q3 -6 8 0'],
  l: [5, 'M0 -4Q5 -15 3 -15C1 -15 -1 3 4 -1'],
  m: [15, 'M1 -8L0 0Q7 -15 6 -1C14 -15 10 2 14 -1'],
  n: [10, 'M1 -8L0 0Q8 -14 7 -4Q6 1 9 -1'],
  o: [10, 'M6 -8C1 -10 -2 2 4 0C10 -3 7 -10 4 -7Q4 -4 9 -5'],
  p: [10, 'M1 -8L0 6M1 -4C8 -15 12 -1 2 -1'],
  r: [8, 'M1 -8L1 0Q2 -8 7 -8'],
  s: [8, 'M6 -8Q-1 -8 4 -5C12 -1 0 2 0 -1'],
  t: [7, 'M4 -13C1 -5 -1 3 6 -2M0 -7L7 -8'],
  u: [10, 'M1 -8C-1 2 2 3 7 -8Q6 1 9 -1'],
  v: [9, 'M0 -8Q2 6 6 -4L8 -9'],
  w: [14, 'M1 -8C0 3 3 0 6 -7C5 3 11 1 12 -9'],
  y: [10, 'M1 -8C-1 2 4 1 7 -8C7 9 0 7 0 4Q1 2 9 -1'],
  S: [11, 'M9 -13C3 -16 -2 -10 5 -8C16 -4 4 2 1 -1'],
  T: [11, 'M0 -13L10 -14M6 -13L4 0'],
  U: [12, 'M1 -14Q-2 2 5 0Q10 -1 10 -14'],
  D: [12, 'M1 0L2 -14C15 -13 10 -1 1 0'],
  I: [6, 'M3 -14L2 0'],
  E: [11, 'M10 -14L2 -13L1 0L9 -1M2 -6L8 -7'],
  0: [11, 'M7 -14C1 -15 -2 1 5 0C11 -1 11 -14 6 -14'],
  1: [8, 'M0 -10L5 -14L4 0'],
  2: [11, 'M1 -10C3 -17 13 -15 7 -7L1 0L10 -1'],
  6: [11, 'M8 -14C1 -13 -1 0 5 0C11 -1 10 -11 2 -6'],
  7: [11, 'M1 -13L10 -14Q5 -7 3 0M3 -6L8 -7'],
  8: [11, 'M6 -8C-3 -11 5 -17 8 -13C12 -8 0 -7 1 -2C3 3 15 -2 6 -8'],
  '+': [11, 'M0 -5L9 -6M5 -10L4 -1'],
  '/': [8, 'M7 -14L0 2'],
  '—': [15, 'M0 -6L14 -7'],
  ' ': [6, '']
}

export function traceLabel(text, svgElement) {
  const letters = [...text.textContent].map(char => script[char])
  if (letters.some(letter => !letter)) return
  const date = !!text.closest('#era-dates')
  const bold = date || text.closest('#header-marks')
  const width = Number(text.getAttribute('textLength'))
  const advance = letters.reduce((sum, [step]) => sum + step, 0)
  const height = date ? 1.48 : Number(text.getAttribute('font-size') || 30) / 20
  const x = Number(text.getAttribute('x')) - width / 2
  const y = Number(text.getAttribute('y'))
  const label = svgElement('g', {
    'data-pen': text.dataset.pen,
    'stroke-width': date ? 2.7 : bold ? 2.15 : 1.38,
    opacity: date ? .97 : .8,
    transform: (text.getAttribute('transform') || '') +
      ` translate(${x} ${y}) scale(${width / advance} ${height}) skewX(${date ? -4 : -12})`
  })
  const title = svgElement('title', {})
  title.textContent = text.textContent
  label.append(title)
  let left = 0
  letters.forEach(([step, d], i) => {
    const lift = date ? 0 : .46 * Math.sin(i * 2.13)
    if (d) label.append(svgElement('path', { transform: `translate(${left} ${lift})`, d }))
    left += step
  })
  text.replaceWith(label)
}
