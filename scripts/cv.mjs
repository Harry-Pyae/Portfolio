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

const full = (p) => `
  <article>
    <h3>${link(page(p), p.title)} <span>${esc([kindOf(p), p.status, p.year].filter(Boolean).join(' · '))}</span></h3>
    <p>${esc(p.tagline)}${p.id === 'internshipjp' ? ` ${esc(p.context)}` : ''}</p>
    ${p.contribution ? `<p><b>My part:</b> ${esc(p.contribution)}</p>` : ''}
    <p class="small">${esc(p.stack.join(', '))}${[
      p.links.demo && link(p.links.demo, 'Live demo'),
      p.links.github && link(p.links.github, 'Repository'),
    ].filter(Boolean).map((l) => ` · ${l}`).join('')}</p>
  </article>`
const short = (p) => `<li>${link(page(p), p.title)} (${esc(kindOf(p))}, ${p.year}): ${esc(p.tagline)}</li>`
const row = (k, v) => `<tr><th>${esc(k)}</th><td>${v}</td></tr>`
const { core, general, exploring } = profile.skills

const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>${profile.name}, CV</title>
<style>
  @page { size: A4; margin: 9mm 14mm; }
  * { box-sizing: border-box; }
  body { margin: 0; color: #1b2430; font: 8.9pt/1.36 'Segoe UI', Arial, sans-serif; }
  h1 { margin: 0; font-size: 21pt; line-height: 1.1; letter-spacing: -0.02em; }
  .role { margin: 3pt 0 5pt; font-size: 11.5pt; color: #0f5f70; }
  h2 { margin: 6.5pt 0 3pt; padding-bottom: 2pt; border-bottom: 0.8pt solid #b9c5d0; font-size: 11pt; color: #0f5f70; break-after: avoid; }
  h3 { margin: 0; font-size: 10pt; }
  h3 span { font-weight: 400; color: #55636f; font-size: 9pt; }
  p { margin: 1pt 0; }
  article { margin-bottom: 4pt; break-inside: avoid; }
  a { color: #0f5f70; text-decoration: none; }
  .small { color: #55636f; font-size: 8.3pt; }
  .small a, .contact a { text-decoration: underline; text-underline-offset: 1.5pt; }
  ul { margin: 0; padding-left: 12pt; } li { margin: 1.5pt 0; break-inside: avoid; }
  table { border-collapse: collapse; } th { padding: 1pt 12pt 1pt 0; text-align: left; vertical-align: top; white-space: nowrap; } td { padding: 1pt 0; }
</style>
<header>
  <h1>${esc(profile.name)}</h1>
  <p class="role">${esc(profile.title)}</p>
  <p class="contact">${[...profile.contact.filter((c) => c.href), { href: SITE, text: SITE.replace(/^https:\/\/|\/$/g, '') }].map((c) => link(c.href, c.text)).join(' · ')}</p>
</header>
<h2>Profile</h2>
<p>${esc(profile.intro)} ${esc(profile.about[1])}</p>
<h2>Education</h2>
<p><b>${esc(profile.education.school)}:</b> ${esc(profile.education.detail)}</p>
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
  // the check: it stays one page as the projects grow (Chrome writes one /Type /Page object per page)
  const pages = readFileSync(out, 'latin1').match(/\/Type\s*\/Page\b/g)?.length
  if (pages !== 1) throw new Error(`The CV runs to ${pages} pages: shorten FULL or SHORT`)
  console.log(`${out}: ${Math.round(statSync(out).size / 1024)} KB`)
} finally {
  rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
}
