// Build step (vite.config.js): what visitors and robots get besides the app.
// - every page carries its text as plain HTML, for search engines, link previews and browsers without scripts;
// - each project gets a page of its own, dist/project/<id>.html, served at /project/<id> (vercel.json), with its
//   own title, description and share image;
// - sitemap.xml;
// - Coastline's code is minified into one folder named by its contents, so browsers can keep it for good.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { transformWithEsbuild } from 'vite'
import { profile } from '../src/content/profile.js'
import { inspectable, highlightsOf } from '../src/content/projects.js'

export const SITE = 'https://harry-portfolio-tau.vercel.app'
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const p = (s) => (s ? `<p>${esc(s)}</p>` : '')
const ld = (o) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...o }).replace(/</g, '\\u003c')}</script>`
const links = profile.contact.filter((c) => c.href)
const person = { '@type': 'Person', name: profile.name, url: `${SITE}/`, image: SITE + profile.portrait, jobTitle: profile.title, sameAs: links.filter((c) => c.href.startsWith('http')).map((c) => c.href) }
const contact = `<h2>Contact</h2>${p(profile.availability)}<ul>${links.map((c) => `<li>${esc(c.label)}: <a href="${esc(c.href)}">${esc(c.text)}</a></li>`).join('')}</ul>`

const homeText = () => `<div class="plain"><h1>${esc(profile.name)}</h1>${p(profile.title)}${p(profile.intro)}
<p><a href="${profile.cv}">Download CV (PDF)</a></p>
<h2>Projects</h2><ul>${inspectable.map((x) => `<li><a href="/project/${x.id}">${esc(x.title)}</a>: ${esc(x.tagline)}</li>`).join('')}</ul>
<h2>About</h2>${profile.about.map(p).join('')}
${contact}</div>`

function projectText(x) {
  const list = highlightsOf(x).map((h) => `<li>${h.lead ? `<strong>${esc(h.lead)}:</strong> ` : ''}${esc(h.text)}</li>`).join('')
  const out = [['Live demo', x.links?.demo], ['Repository', x.links?.github]].filter(([, u]) => u)
  return `<div class="plain"><p><a href="/">${esc(profile.name)}, portfolio</a></p><h1>${esc(x.title)}</h1>${p(x.tagline)}${p(x.context)}
${x.image ? `<img src="${x.image}" alt="${esc(x.title)} screenshot" width="640" loading="lazy">` : ''}
${x.problem ? `<h2>Problem</h2>${p(x.problem)}` : ''}${x.solution ? `<h2>Solution</h2>${p(x.solution)}` : ''}
${x.contribution ? `<h2>My contribution</h2>${p(x.contribution)}` : ''}
${x.deep ? `<h2>How it is built</h2><ol>${x.deep.flow.map(([a, b]) => `<li><strong>${esc(a)}</strong>: ${esc(b)}</li>`).join('')}</ol><p><strong>${esc(x.deep.decision[0])}.</strong> ${esc(x.deep.decision[1])}</p><p><strong>${esc(x.deep.result[0])}.</strong> ${esc(x.deep.result[1])}</p>` : ''}
${list ? `<h2>Highlights</h2><ul>${list}</ul>` : ''}${x.stack?.length ? `<h2>Technologies</h2>${p(x.stack.join(', '))}` : ''}
${out.length ? `<ul>${out.map(([l, u]) => `<li><a href="${esc(u)}">${l}</a></li>`).join('')}</ul>` : ''}
${contact}</div>`
}

const APP = '<div id="app"></div>'
function swap(html, pattern, to) {
  if (!pattern.test(html)) throw new Error(`index.html no longer has ${pattern}`)
  return html.replace(pattern, () => to)
}
function projectPage(shell, x) {
  const title = esc(`${x.title} · ${profile.name}`)
  const text = esc(x.tagline)
  const url = `${SITE}/project/${x.id}`
  let h = swap(shell, /<title>[^<]*<\/title>/, `<title>${title}</title>`)
  h = swap(h, /<meta\s+name="description"[^>]*>/, `<meta name="description" content="${text}" />`)
  h = swap(h, /<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}" />`)
  h = swap(h, /<meta property="og:type"[^>]*>/, '<meta property="og:type" content="article" />')
  h = swap(h, /<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${url}" />`)
  h = swap(h, /<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${title}" />`)
  h = swap(h, /<meta\s+property="og:description"[^>]*>/, `<meta property="og:description" content="${text}" />`)
  if (x.image) {
    h = swap(h, /<meta property="og:image"[^>]*>/, `<meta property="og:image" content="${SITE}${x.image}" />`)
    h = swap(h, /<meta property="og:image:width"[^>]*>\s*<meta property="og:image:height"[^>]*>/, '')
    h = swap(h, /<meta property="og:image:alt"[^>]*>/, `<meta property="og:image:alt" content="${title}" />`)
  }
  const work = { '@type': 'CreativeWork', name: x.title, description: x.tagline, url, author: person, ...(x.image && { image: SITE + x.image }), ...(x.year && { dateCreated: String(x.year) }) }
  return h.replace('</head>', () => `${ld(work)}\n  </head>`).replace(APP, () => APP + projectText(x))
}

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]))
async function packGame(dir) {
  if (!existsSync(dir)) return
  const hash = createHash('sha256')
  for (const f of ['js', 'css'].flatMap((d) => walk(join(dir, d))).sort()) {
    if (/\.(js|css)$/.test(f)) {
      const { code } = await transformWithEsbuild(readFileSync(f, 'utf8'), f, { minify: true, sourcemap: false, target: 'es2022' })
      writeFileSync(f, code)
    }
    hash.update(f.slice(dir.length).replaceAll('\\', '/')).update(readFileSync(f))
  }
  const v = `v/${hash.digest('hex').slice(0, 12)}`
  mkdirSync(join(dir, v), { recursive: true })
  for (const d of ['js', 'css']) renameSync(join(dir, d), join(dir, v, d))
  const page = join(dir, 'index.html')
  writeFileSync(page, readFileSync(page, 'utf8').replace(/((?:src|href)=")\.\/(js|css)\//g, `$1./${v}/$2/`))
}

export function pages() {
  let out
  return {
    name: 'portfolio-pages',
    apply: 'build',
    configResolved: (c) => void (out = c.build.outDir),
    async closeBundle() {
      const file = join(out, 'index.html')
      const shell = readFileSync(file, 'utf8')
      if (!shell.includes(APP)) throw new Error('index.html no longer has the app’s root')
      mkdirSync(join(out, 'project'), { recursive: true })
      for (const x of inspectable) writeFileSync(join(out, 'project', `${x.id}.html`), projectPage(shell, x))
      writeFileSync(file, shell.replace('</head>', () => `${ld(person)}\n  </head>`).replace(APP, () => APP + homeText()))
      const urls = ['/', ...inspectable.map((x) => `/project/${x.id}`)].map((u) => `  <url><loc>${SITE}${u}</loc></url>`)
      writeFileSync(join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`)
      await packGame(join(out, 'play/coastline'))
    },
  }
}
