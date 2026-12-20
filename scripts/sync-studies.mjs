import { readFileSync, writeFileSync } from 'node:fs'

// Keep the SVG editable as a file and its individual strokes accessible in the DOM.
const artwork = new URL('../assets/studies/linework.svg', import.meta.url)
const page = new URL('../index.html', import.meta.url)
const svg = readFileSync(artwork, 'utf8').trim()
const html = readFileSync(page, 'utf8')
const start = '    <!-- study-lines:start -->\n'
const end = '    <!-- study-lines:end -->'
const before = html.indexOf(start)
const after = html.indexOf(end)
if (before < 0 || after <= before) throw new Error('Missing study illustration markers')

const inline = svg.replace('<svg ', '<svg aria-hidden="true" ').replace(/^/gm, '    ')
const updated = html.slice(0, before + start.length) + inline + '\n' + html.slice(after)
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
