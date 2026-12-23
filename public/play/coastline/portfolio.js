// The portfolio's additions to its copy of Coastline. It lives outside js/ so a sync leaves it alone, and
// scripts/sync-coastline.mjs links it into index.html each time:
// - an X, top right, back to the project's case study (the portfolio plays the game in a frame; opened
//   on its own, the X goes to the case study's page);
// - the music: one track per stretch of road, crossfaded as you drive. The three share tempo and key, so
//   any one fades into any other. No volume control of its own: the device's volume is the control.

const framed = window.parent !== window
const game = document.getElementById('driveDialog')

// ---- the X ----
const x = document.createElement('button')
x.type = 'button'
x.className = 'drive-icon drive-exit'
x.setAttribute('aria-label', 'Back to the project')
x.title = 'Back to the project'
x.innerHTML =
  '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none" /></svg>'
x.addEventListener('click', () =>
  framed ? parent.postMessage({ type: 'coastline:exit' }, location.origin) : location.assign('/#/project/coastline'),
)
game.append(x)
const css = document.createElement('style')
css.textContent = `
.drive-exit { position: fixed; z-index: 60; top: max(12px, env(safe-area-inset-top)); right: max(12px, env(safe-area-inset-right)); }
.drive-top { right: calc(max(12px, env(safe-area-inset-right)) + 52px); }
/* on phones the title's centred kicker runs under the X: keep it clear */
@media (max-width: 640px) { .drive-cover .drive-kicker { padding-inline: 44px; letter-spacing: .04em; font-size: .6875rem; white-space: nowrap; } }`
document.head.append(css)

// ---- the music ----
const TRACKS = { morning: 'music/morning.mp3', coast: 'music/coast.mp3', harbor: 'music/harbor.mp3' }
const LEVEL = 0.7 // under the engine and the horn
const FADE = 4 // s, about a bar and a half at the tracks' 90 BPM
const zoneOf = (place) => {
  if (/harbo[u]?r|pier|bridge|quay|tower|café|observation deck|fairfield|glasshouse|lantern market|skerry wheel/i.test(place)) return 'harbor'
  if (/sound|tunnel|coast|cove|cliff|sunset|starlit|picnic lawn/i.test(place)) return 'coast'
  return 'morning'
}

let ctx = null
let music = null // every track goes through here
let now = null
const voices = {}
function voice(k) {
  if (voices[k]) return voices[k]
  const el = new Audio(TRACKS[k])
  el.loop = true
  const g = ctx.createGain()
  g.gain.value = 0
  ctx.createMediaElementSource(el).connect(g).connect(music)
  return (voices[k] = { el, g, stop: 0 })
}
function ramp(g, to) {
  const t = ctx.currentTime
  g.gain.cancelScheduledValues(t)
  g.gain.setValueAtTime(g.gain.value, t)
  g.gain.linearRampToValueAtTime(to, t + FADE)
}
function play(k) {
  if (!ctx || k === now) return
  now = k
  for (const [key, v] of Object.entries(voices)) {
    if (key === k) continue
    ramp(v.g, 0)
    clearTimeout(v.stop)
    v.stop = setTimeout(() => now !== key && v.el.pause(), FADE * 1000 + 100) // resumes where it left off
  }
  const v = voice(k)
  clearTimeout(v.stop)
  v.el.play().catch(() => {}) // refused until the first tap or key: wake() retries
  ramp(v.g, LEVEL)
}
// The car's own radio (Cabin audio: Harbor FM, on the pause card) plays instead of this music, never over it.
const radio = document.getElementById('coastAudio')
function tune() {
  const off = radio?.value === 'lofi'
  music.gain.cancelScheduledValues(ctx.currentTime)
  music.gain.setTargetAtTime(off ? 0 : 1, ctx.currentTime, 0.3)
}
const placeEl = document.getElementById('drivePlace')
const here = () => zoneOf(placeEl?.textContent.trim())

const AC = window.AudioContext || window.webkitAudioContext
if (AC) {
  ctx = new AC()
  music = ctx.createGain()
  music.connect(ctx.destination)
  radio?.addEventListener('change', tune)
  play(here())
  // the browser may hold sound until the visitor first does something
  const wake = () => {
    if (document.hidden) return
    ctx.resume()
    voices[now]?.el.play().catch(() => {})
  }
  addEventListener('pointerdown', wake, true)
  addEventListener('keydown', wake, true)
  if (placeEl) new MutationObserver(() => play(here())).observe(placeEl, { childList: true, characterData: true, subtree: true })
  // silent while the tab is hidden, back where it was on return
  document.addEventListener('visibilitychange', () => (document.hidden ? ctx.suspend() : wake()))
}
