// Prints cv/index.html to the site's CV download, public/Pyae-Sone-Htut-CV.pdf, with an installed Edge or Chrome: npm run cv
// (set BROWSER to use another; a path as the first argument writes there instead).
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const browser = [
  process.env.BROWSER,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((b) => b && existsSync(b))
if (!browser) throw new Error('No Chrome or Edge found: set BROWSER to its path')

const out = resolve(process.argv[2] ?? join(import.meta.dirname, '../public/Pyae-Sone-Htut-CV.pdf'))
const dir = mkdtempSync(join(tmpdir(), 'cv-'))
try {
  rmSync(out, { force: true }) // so a failed print can't pass off the old file as new
  execFileSync(browser, ['--headless', '--disable-gpu', `--user-data-dir=${dir}`, '--no-pdf-header-footer', `--print-to-pdf=${out}`, new URL('index.html', import.meta.url).href], { stdio: 'ignore', timeout: 60000 })
} finally {
  rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
}
const pages = readFileSync(out, 'latin1').match(/\/Type\s*\/Page\b/g)?.length
if (pages !== 1) throw new Error(`The CV runs to ${pages} pages: shorten its text`)
console.log(out)
