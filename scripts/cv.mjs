// Builds the downloadable CV (`npm run cv`): public/Pyae-Sone-Htut-CV.pdf, one A4 page, printed by an
// installed Edge or Chrome (set BROWSER to use another). Every line comes from src/content, so it
// is edited in one place. Run it again after editing profile.js or projects.js.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { profile } from '../src/content/profile.js'
import { projects, kindOf } from '../src/content/projects.js'

const SITE = 'https://harry-portfolio-tau.vercel.app/'
const FULL = ['ignis', 'bloodcare', 'internshipjp', 'summarease', 'chatledger'] // told in full, strongest first
const SHORT = ['retainiq', 'coastline', 'clickwise', 'astrocare', 'flavourwave'] // one line each

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const get = (id) => {
  const p = projects.find((x) => x.id === id)
  if (!p) throw new Error(`No project "${id}" in projects.js`)
  return p
}
const link = (href, text) => `<a href="${href}">${esc(text)}</a>`
const page = (p) => `${SITE}#/project/${p.id}`

// the few numbers worth catching in a skim; nothing else in a sentence is bold
const text = (s) => esc(s).replace(/Four-person|2028/g, '<b>$&</b>')

// the same four parts for every project: name, kind and links on one line; what it is; my part; the stack
const full = (p) => `
  <article>
    <h3>${link(page(p), p.title)} <span>${[...[kindOf(p), p.status, p.year].filter(Boolean).map((x) => esc(`${x}`)), p.links.demo && link(p.links.demo, 'Live demo'), p.links.github && link(p.links.github, 'Repository')].filter(Boolean).join(' · ')}</span></h3>
    <p>${text(p.tagline)}${p.id === 'internshipjp' ? ` ${text(p.context)}` : ''}</p>
    ${p.contribution ? `<p><b>My part:</b> ${text(p.contribution)}</p>` : ''}
    <p class="stack">${esc(p.stack.join(', '))}</p>
  </article>`
const short = (p) => `<li>${link(page(p), p.title)} (${esc(kindOf(p))}, ${p.year}): ${text(p.tagline)}</li>`
const row = (k, v) => `<tr><th>${esc(k)}</th><td>${v}</td></tr>`
const { core, general, exploring } = profile.skills

// Two fonts (Segoe UI for headings, Calibri for text) and no colour: section headers, project names and
// links are black, the tags and stacks gray. Vertical space is in 3pt steps: 0 inside an entry, 6 between entries, 12 between sections.
// Ligatures are off, and the page is laid out at 4x then scaled back: at print sizes the browser rounds each
// letter to a whole pixel, and copied text and résumé parsers then read "Rea ct" for React.
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>${profile.name}, CV</title>
<style>
  @page { size: A4; margin: 12mm 15mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  .sheet { contain: size; overflow: hidden; }
  main { width: 180mm; color: #1a1a1a; font: 9.5pt/12pt Calibri, Carlito, Arial, sans-serif; font-variant-ligatures: none; zoom: 4; transform: scale(0.25); transform-origin: 0 0; }
  h1, h2, h3 { font-family: 'Segoe UI', Arial, sans-serif; font-weight: 600; }
  h1 { font-size: 22pt; line-height: 27pt; letter-spacing: -0.01em; }
  .role { margin-bottom: 3pt; font-size: 12pt; line-height: 15pt; }
  h2 { margin: 12pt 0 3pt; padding-bottom: 1pt; border-bottom: 0.75pt solid #b5b5b5; color: #000; font-size: 12pt; line-height: 15pt; }
  h3 { font-size: 9.5pt; line-height: 13pt; }
  h3 span { color: #4d4d4d; font: 9.5pt/13pt Calibri, Carlito, Arial, sans-serif; }
  a { color: #000; text-decoration: none; }
  .contact a, h3 span a { text-decoration: underline; text-decoration-thickness: 0.5pt; text-underline-offset: 1.5pt; }
  article + article { margin-top: 6pt; }
  .stack { color: #4d4d4d; font-size: 8.5pt; }
  ul { padding-left: 10pt; }
  li a { font-weight: 700; }
  table { border-collapse: collapse; }
  th { width: 102pt; text-align: left; vertical-align: top; } /* wider, and PDF readers copy all the labels first, then all the lists */
</style>
<div class="sheet"><main><header>
  <h1>${esc(profile.name)}</h1>
  <p class="role">${esc(profile.title)}</p>
  <p class="contact">${[...profile.contact.filter((c) => c.href), { href: SITE, text: SITE.replace(/^https:\/\/|\/$/g, '') }].map((c) => link(c.href, c.text)).join(' · ')}</p>
</header>
<h2>Profile</h2>
<p>${esc(profile.intro)} ${esc(profile.about[1])}</p>
<h2>Education</h2>
<p><b>${esc(profile.education.degree)}</b>, ${esc(profile.education.school)}: ${text(profile.education.detail)}</p>
<h2>Skills</h2>
<table>
  ${core.map((g) => row(g.group, esc(g.items.join(', ')))).join('')}
  ${row('Also used', esc(general.join(', ')))}
  ${row('Currently exploring', esc(exploring.map((x) => x.name).join(', ')))}
</table>
<h2>Selected projects</h2>
${FULL.map(get).map(full).join('')}
<h2>More projects</h2>
<ul>${SHORT.map(get).map(short).join('')}</ul>
<h2>Certificates and hackathons</h2>
<ul>${profile.milestones.filter((m) => m.badges).map((m) => `<li><b>${esc(m.title)}:</b> ${m.badges.map((b) => esc(`${b.by} ${b.name}`)).join('; ')}</li>`).join('')}</ul>
</main></div>
<script>document.querySelector('.sheet').style.height = document.querySelector('main').getBoundingClientRect().height + 'px'</script>
</html>`

const browser = [
  process.env.BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((b) => b && existsSync(b))
if (!browser) throw new Error('No Edge or Chrome found: set BROWSER to its path')

const out = resolve('public', profile.cv)
const dir = mkdtempSync(join(tmpdir(), 'cv-'))
try {
  const src = join(dir, 'cv.html')
  writeFileSync(src, html)
  rmSync(out, { force: true }) // so a failed print can't pass off the old file as new
  execFileSync(browser, ['--headless', '--disable-gpu', `--user-data-dir=${join(dir, 'profile')}`, '--no-pdf-header-footer', `--print-to-pdf=${out}`, pathToFileURL(src).href], { stdio: 'ignore', timeout: 60000 })
} finally {
  rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
}
// the check: it stays one page as the projects grow (Chrome writes one /Type /Page object per page)
const pages = readFileSync(out, 'latin1').match(/\/Type\s*\/Page\b/g)?.length
if (pages !== 1) throw new Error(`The CV runs to ${pages} pages: shorten FULL or SHORT`)
console.log(`${out}: ${Math.round(statSync(out).size / 1024)} KB`)
