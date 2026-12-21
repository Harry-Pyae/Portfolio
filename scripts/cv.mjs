// Builds the downloadable CV (`npm run cv`): public/Pyae-Sone-Htut-CV.pdf, one A4 page, printed by an
// installed Edge or Chrome (set BROWSER to use another). The CV's own wording is in this file; names,
// one-line descriptions, stacks, links and certificates come from src/content. Run it again after editing
// either. `npm run cv -- tmp/cv.pdf` writes a draft there instead.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { profile } from '../src/content/profile.js'
import { projects, kindOf } from '../src/content/projects.js'

const SITE = 'https://harry-portfolio-tau.vercel.app/'
const PLACE = 'Yangon, Myanmar · open to internships and remote work'
const PROFILE =
  'I am a full-stack developer working across Vue/Laravel and React/TypeScript, with project experience in Spring Boot and Python. I build from scratch to understand the stack, and when I use AI tooling I review and verify every change.'
const SKILLS = [
  ['Languages', 'JavaScript, TypeScript, PHP, Java, Python'],
  ['Frontend', 'Vue.js, React, Tailwind CSS, Vuetify, Bootstrap, HTML5, CSS3'],
  ['Backend', 'Laravel, Spring Boot, REST APIs, serverless functions'],
  ['Databases', 'MySQL, PostgreSQL, MariaDB, Supabase'],
  ['DevOps & tools', 'Git, GitHub, Docker, Vercel, Flyway'],
]
// told in full, strongest first: the tag after the name, then bullets or "My part"
const FULL = [
  {
    id: 'ignis',
    tag: 'Team Lead · NASA Space Apps Challenge 2026',
    bullets: [
      'Led a *6-person* team; built the matching engine and Zod-validated API and data contracts against *31 verified experiments* from *8 NASA campaigns*.',
      'Enforced evidence integrity: deterministic claim validation (no LLM), named-reviewer publication, and checks that fail if any published value drifts from its NASA source (*280 automated tests*).',
      'Owned deployment and merges; used an AI coding assistant with every change reviewed.',
    ],
  },
  {
    id: 'bloodcare',
    tag: 'Solo project · 2026',
    bullets: [
      'Own project idea; product design and full-stack build across the Vue front end and the Laravel API.',
      'QR code on every card and unit label that opens its live record; Docker for local setup.',
    ],
  },
  {
    id: 'internshipjp',
    tag: 'Team project · 2026',
    more: '*Four-person* team project for CST-6108 at the University of Information Technology.',
    part: 'Project foundation, database, integration, shared components and the bilingual layer.',
  },
  {
    id: 'summarease',
    tag: 'Solo · release candidate · 2026',
    part: 'My own project, built around one rule I set for it: every line of a summary must lead back to where it came from.',
  },
  { id: 'chatledger', tag: 'Solo hackathon build · 2026', part: 'Built solo in about *three hours*.' },
]
const SHORT = ['retainiq', 'clickwise', 'coastline'] // one line each; the rest are on the site
const SPOKEN = ['Burmese (native)', 'English (professional working proficiency)']

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const get = (id) => {
  const p = projects.find((x) => x.id === id)
  if (!p) throw new Error(`No project "${id}" in projects.js`)
  return p
}
const link = (href, text) => `<a href="${href}">${esc(text)}</a>`
const page = (p) => `${SITE}#/project/${p.id}`

// *stars* mark the few numbers worth catching in a skim
const text = (s) => esc(s).replace(/\*(.+?)\*/g, '<b>$1</b>')
const list = (items) => `<ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul>`

// the same pattern for every project: name, role and links on one line; what it is; what I did; the stack
const full = ({ id, tag, more, bullets, part }) => {
  const p = get(id)
  const head = [esc(tag), p.links.demo && link(p.links.demo, 'Live demo'), p.links.github && link(p.links.github, 'Repository')]
  return `
  <article>
    <h3>${link(page(p), p.title)} <span>· ${head.filter(Boolean).join(' · ')}</span></h3>
    <p>${esc(p.tagline)}${more ? ` ${text(more)}` : ''}</p>
    ${bullets ? list(bullets.map(text)) : `<p><b>My part:</b> ${text(part)}</p>`}
    <p class="stack">${esc(p.stack.join(', '))}</p>
  </article>`
}
const short = (p) => `${link(page(p), p.title)} (${esc(kindOf(p))}, ${p.year}): ${esc(p.tagline)}`

const badges = (title) => profile.milestones.find((m) => m.title === title).badges.map((b) => esc(`${b.by} ${b.name}`))
const hackathons = badges('Hackathons')
const completed = hackathons.filter((x) => x.startsWith('JICA')) // its certificate is for completion, the others for taking part
const took = hackathons.filter((x) => !completed.includes(x))

// Two fonts (Segoe UI for headings, Calibri for text) and one accent, on section headers, project names and
// links only. Vertical space: 0 inside an entry, 5pt between entries, 8pt between sections.
// Ligatures are off, and the page is laid out at 4x then scaled back: at print sizes the browser rounds each
// letter to a whole pixel, and copied text and résumé parsers then read "Rea ct" for React.
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>${profile.name}, CV</title>
<style>
  @page { size: A4; margin: 8mm 13mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  .sheet { contain: size; overflow: hidden; }
  main { width: 184mm; color: #1a1a1a; font: 9.5pt/11.3pt Calibri, Carlito, Arial, sans-serif; font-variant-ligatures: none; zoom: 4; transform: scale(0.25); transform-origin: 0 0; }
  h1, h2, h3 { font-family: 'Segoe UI', Arial, sans-serif; font-weight: 600; }
  h1 { font-size: 22pt; line-height: 25pt; letter-spacing: -0.01em; }
  .role { margin-bottom: 3pt; font-size: 12pt; line-height: 15pt; }
  h2 { margin: 8pt 0 1pt; padding-bottom: 1.2pt; border-bottom: 0.75pt solid #b5b5b5; color: #1f3a5f; font-size: 12pt; line-height: 14pt; }
  h3 { font-size: 10.5pt; line-height: 13pt; }
  h3 span { color: #4d4d4d; font: 9.5pt/13pt Calibri, Carlito, Arial, sans-serif; }
  a { color: #1f3a5f; text-decoration: none; }
  .contact a, h3 span a { text-decoration: underline; text-decoration-thickness: 0.5pt; text-underline-offset: 1.5pt; }
  article + article { margin-top: 5pt; }
  .stack { color: #4d4d4d; font-size: 8.5pt; }
  ul { padding-left: 10pt; }
  li a { font-weight: 700; }
  table { border-collapse: collapse; }
  th { width: 69pt; text-align: left; vertical-align: top; } /* wider, and PDF readers copy all the labels first, then all the lists */
</style>
<div class="sheet"><main><header>
  <h1>${esc(profile.name)}</h1>
  <p class="role">${esc(profile.title)}</p>
  <p class="contact">${[...profile.contact.filter((c) => c.href), { href: SITE, text: SITE.replace(/^https:\/\/|\/$/g, '') }].map((c) => link(c.href, c.text)).join(' · ')}</p>
  <p>${esc(PLACE)}</p>
</header>
<h2>Profile</h2>
<p>${esc(PROFILE)}</p>
<h2>Education</h2>
<p><b>${esc(profile.education.degree)}</b>, ${esc(profile.education.school)}: ${esc(profile.education.detail)}</p>
<h2>Skills</h2>
<table>${SKILLS.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>
<h2>Selected projects</h2>
${FULL.map(full).join('')}
<h2>More projects</h2>
${list(SHORT.map(get).map(short))}
<h2>Certifications</h2>
${list([badges('Certified full-stack web developer').join('; '), badges('IT Passport').join('; ')])}
<h2>Hackathons &amp; recognition</h2>
${list([`<b>Took part:</b> ${took.join('; ')}`, `<b>Completed:</b> ${completed.join('; ')}`])}
<h2>Languages</h2>
${SPOKEN.map((x) => `<p>${esc(x)}</p>`).join('')}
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

const out = resolve(process.argv[2] ?? join('public', profile.cv))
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
if (pages !== 1) throw new Error(`The CV runs to ${pages} pages: shorten its text`)
console.log(`${out}: ${Math.round(statSync(out).size / 1024)} KB`)
