import { readFileSync, writeFileSync } from 'node:fs'

// Keep the artwork editable as files and its strokes accessible in the DOM.
const page = new URL('../index.html', import.meta.url)
const html = readFileSync(page, 'utf8')
let updated = html
const drawings = [
  ['florida-title', '../florida/title'],
  ['overview-title', 'overview'],
  ['study-title', 'title'], ['study-lines', 'linework'],
  ['era-studies', 'eras'], ['margin-notes', 'margins'],
  ['board-title', '../storyboard/heading'], ['process-title', '../process/heading'],
  ['behind-title', '../behind/heading'], ['illustrations-title', '../illustrations/heading']
]
for (const [id, file] of drawings) {
  const svg = readFileSync(new URL('../assets/studies/' + file + '.svg', import.meta.url), 'utf8').trim()
  const start = '    <!-- ' + id + ':start -->\n'
  const end = '    <!-- ' + id + ':end -->'
  const before = updated.indexOf(start)
  const after = updated.indexOf(end)
  if (before < 0 || after <= before) throw new Error('Missing ' + id + ' illustration markers')

  const inline = svg.replace('<svg ', '<svg aria-hidden="true" ').replace(/^/gm, '    ')
  updated = updated.slice(0, before + start.length) + inline + '\n' + updated.slice(after)
}
const ids = new Set()
for (const [, id] of updated.matchAll(/\sid="([^"]+)"/g)) {
  if (ids.has(id)) throw new Error('Duplicate id ' + id)
  ids.add(id)
}
if (process.argv.includes('--check')) {
  if (updated !== html) throw new Error('Run node scripts/sync-studies.mjs to update index.html')
} else if (updated !== html) {
  writeFileSync(page, updated)
}
