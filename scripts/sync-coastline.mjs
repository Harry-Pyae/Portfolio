// Copies the game from ../drive-portfolio into public/play/coastline (`npm run sync:coastline`), then strips
// tool metadata from its models: exporters leave `extras` and their own name in a .glb's JSON (e.g. which
// add-ons were running), which would otherwise be served to anyone who opens the file. The start screen's text names
// the platform rather than the 3D library.
import { cpSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const from = '../drive-portfolio'
const to = 'public/play/coastline'
for (const d of ['index.html', 'coastline.svg', 'css', 'js']) cpSync(join(from, d), join(to, d), { recursive: true })

// the start screen and page title name the 3D library: the portfolio copy names the platform instead
const page = join(to, 'index.html')
// ...and links the portfolio's own additions (portfolio.js: the X back to the case study, and the music in
// music/). They sit beside the copied folders, so a sync never touches them.
writeFileSync(
  page,
  readFileSync(page, 'utf8')
    .replace(/three\.js r\d+/g, 'WebGL')
    .replace(/three\.js /gi, '')
    .replace('</body>', '  <script type="module" src="./portfolio.js"></script>\n</body>'),
)

// the code's comments name the modelling tool: the copy doesn't
const code = join(to, 'js/game/game.js')
writeFileSync(code, readFileSync(code, 'utf8').replace(/, made in \w+,/, ',').replace(/The \w+ wagon \(facing/, 'The wagon (facing'))

// Remove every `extras` object anywhere in the glTF JSON; returns how many were removed.
function scrub(node) {
  let n = 0
  if (Array.isArray(node)) for (const v of node) n += scrub(v)
  else if (node && typeof node === 'object') {
    if ('extras' in node) (delete node.extras, n++)
    for (const v of Object.values(node)) n += scrub(v)
  }
  return n
}
// GLB: 12-byte header, then chunks of [length, type, data]; the first is JSON (padded with spaces to 4 bytes).
function cleanGlb(file) {
  const buf = readFileSync(file)
  const jsonLen = buf.readUInt32LE(12)
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'))
  const removed = scrub(json) + (json.asset.generator ? 1 : 0)
  delete json.asset.generator
  if (!removed) return 0
  let text = Buffer.from(JSON.stringify(json), 'utf8')
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)])
  const rest = buf.subarray(20 + jsonLen) // the binary chunk, unchanged
  const head = Buffer.alloc(20)
  head.writeUInt32LE(0x46546c67, 0) // 'glTF'
  head.writeUInt32LE(2, 4)
  head.writeUInt32LE(20 + text.length + rest.length, 8)
  head.writeUInt32LE(text.length, 12)
  head.writeUInt32LE(0x4e4f534a, 16) // 'JSON'
  writeFileSync(file, Buffer.concat([head, text, rest]))
  return removed
}
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]))
for (const f of walk(to).filter((f) => f.endsWith('.glb'))) {
  const n = cleanGlb(f)
  if (n) console.log(`${f}: removed ${n} metadata entries`)
  // the check: nothing tool-related is left in any model
  if (/mcp|claude|anthropic|"generator"/i.test(readFileSync(f).toString('latin1'))) throw new Error(`${f} still names a tool`)
}
console.log('Coastline synced')
