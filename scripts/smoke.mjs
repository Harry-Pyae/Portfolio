// Checks the built site in a real browser and its links: npm run build && npm run smoke
// Uses an installed Chrome or Edge (set BROWSER to choose another).
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { preview } from 'vite'
import { profile } from '../src/content/profile.js'
import { inspectable, caseStudyOf } from '../src/content/projects.js'

const browser = [
  process.env.BROWSER,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((b) => b && existsSync(b))
if (!browser) throw new Error('No Chrome or Edge found: set BROWSER to its path')

// every file the content names is in the build, and every project has its page
const files = JSON.stringify([inspectable, profile]).match(/"\/[\w./-]+\.(jpg|webp|png|svg|mp4|pdf|html)"/g).map((s) => s.slice(1, -1))
for (const x of inspectable) {
  files.push(`/project/${x.id}.html`)
  if (x.image) files.push(`/projects/${x.id}/cover.webp`)
}
for (const f of [...new Set(files), '/og.jpg', '/404.html', '/robots.txt', '/sitemap.xml']) assert.ok(existsSync(join('dist', f)), `missing from the build: ${f}`)
for (const x of inspectable) assert.ok(readFileSync(`dist/project/${x.id}.html`, 'utf8').includes(`/project/${x.id}" />`), `${x.id}: its page has another address`)
console.log(`${new Set(files).size} files present`)

// links to other sites: only a page that is gone fails the check (a site may be slow, or refuse robots)
const out = [...new Set(inspectable.flatMap((x) => [x.links?.demo, x.links?.github, x.demo?.href, caseStudyOf(x)]).filter((u) => u?.startsWith('http')))]
const gone = []
await Promise.all(out.map(async (u) => {
  try {
    const { status } = await fetch(u, { signal: AbortSignal.timeout(20000) })
    if (status === 404 || status === 410) gone.push(`${status} ${u}`)
    else if (status >= 400) console.log(`note: ${status} ${u}`)
  } catch (e) {
    console.log(`note: no answer from ${u} (${e.name})`)
  }
}))
assert.deepEqual(gone, [], 'links to pages that are gone')
console.log(`${out.length} outside links checked`)

// the pages, drawn at a laptop's and a phone's size: the app is up and nothing threw
const server = await preview({ preview: { port: 4179, strictPort: true }, logLevel: 'error' })
const run = promisify(execFile)
try {
  for (const [name, size] of [['laptop', '1280,580'], ['phone', '500,844']])
    for (const [path, text] of [['/', 'hero-name'], ['/project/ignis', 'deep-title']]) {
      const dir = mkdtempSync(join(tmpdir(), 'smoke-'))
      try {
        const { stdout, stderr } = await run(browser, ['--headless=new', '--no-sandbox', '--mute-audio', '--enable-unsafe-swiftshader', `--user-data-dir=${dir}`, `--window-size=${size}`, '--enable-logging=stderr', '--virtual-time-budget=15000', '--dump-dom', `http://localhost:4179${path}`], { timeout: 60000, maxBuffer: 2e7 })
        assert.ok(stdout.includes(`id="${text}"`), `${name} ${path}: the app did not draw`)
        const threw = stderr.split('\n').filter((l) => /CONSOLE.*(Uncaught|Unhandled|Failed to (load|fetch))/.test(l))
        assert.deepEqual(threw, [], `${name} ${path}`)
        console.log(`${name} ${path}: drawn, no errors`)
      } finally {
        rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
      }
    }
} finally {
  await server.close()
}
