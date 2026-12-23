<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { profile } from '../content/profile.js'
import { projects, story } from '../content/projects.js'
import { showProject, prefersReduced, motionOn } from '../state.js'
import { narrow } from '../tree.js'
import SkillsConstellation from './SkillsConstellation.vue'
import InterestsSection from './InterestsSection.vue'

/*
 * About's details as a deck of 3D slides: the active slide faces the viewer; its neighbours fold away to
 * either side in perspective, like pages turning, and fade with distance. Unlike the Projects tree there
 * is no orbit and no trunk: the deck moves along one axis, slide by slide.
 *
 * Motion: one position value (pos, in slides) drives every slide's transform. A spring with real
 * velocity carries it, so a flick keeps its momentum and a new target retargets mid-flight; dragging
 * moves it directly, with resistance past the first and last slide. Settled, nothing runs.
 */
const byId = (id) => projects.find((p) => p.id === id)
const msOthers = profile.milestones.filter((m) => !m.projects)
const msEvents = profile.milestones.filter((m) => m.projects)
// Each slide is a chapter: a rail (number, title, a one-line caption) beside its content.
const slides = [
  { id: 'certs', title: 'Certificates & offers', tab: 'Certificates', caption: 'Formal training, and where it led.' },
  { id: 'events', title: 'Hackathons', tab: 'Hackathons', caption: msEvents[0]?.text ?? '' },
  ...(story.published ? [{ id: 'story', title: `A story from ${story.year}`, tab: 'A story', caption: story.label ?? '' }] : []),
  { id: 'skills', title: 'Skills', tab: 'Skills', caption: 'My primary stack, and the tools around it.' },
  { id: 'exploring', title: 'Currently exploring', tab: 'Exploring', caption: 'What I’m deepening now, and where it shows up.' },
  { id: 'interests', title: 'Beyond the Code', tab: 'Beyond code', caption: 'A few things I enjoy.' },
]
const pad2 = (n) => String(n).padStart(2, '0')
// "Space Apps Challenge 2026" → name + "2026"; "…Hackathon, December 2023" → name + "Dec 2023": the date
// becomes its own tag, so a long name wraps cleanly instead of breaking off a lone year
function dated(name) {
  const m = name.match(/^(.*?)(?:,\s*|\s+)(?:(January|February|March|April|May|June|July|August|September|October|November|December)\s+)?(\d{4})$/)
  return m ? { name: m[1], when: m[2] ? `${m[2].slice(0, 3)} ${m[3]}` : m[3] } : { name, when: '' }
}
const N = slides.length
const SPRING = { k: 120, c: 21 } // settles in ~0.45s with the faintest overshoot

const deck = ref(null)
const tabsEl = ref(null)
const els = []
const current = ref(0)
const height = ref(0)

let pos = 0 // fractional while moving
let vel = 0
let target = 0
let w = 1 // slide width
let raf = 0
let last = 0

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const still = () => prefersReduced.value || !motionOn.value

// Each slide's place for a given offset from the front (d = index − pos).
function render() {
  const small = narrow.value
  // at rest, the front slide is plain page content (no transform, no layer of its own): its text is drawn
  // directly at the screen's pixels instead of being resampled from a texture, so it stays crisp
  const settled = pos === target && !drag?.moved
  els.forEach((el, k) => {
    if (!el) return
    const d = k - pos
    const ad = Math.abs(d)
    const sg = Math.sign(d)
    let t
    let o
    if (prefersReduced.value) {
      t = 'none' // a plain crossfade: no movement
      o = ad < 0.5 ? 1 : 0
    } else {
      // neighbours sit just past the front slide's edge, turned toward it; further ones tuck in behind
      const x = sg * (Math.min(ad, 1) * (small ? 0.94 : 0.66) + Math.max(0, ad - 1) * 0.1) * w
      const rot = -clamp(d, -1, 1) * (small ? 30 : 56)
      const z = -Math.min(ad, 2.5) * (small ? 180 : 420)
      t = `translate3d(${x.toFixed(1)}px,0,${z.toFixed(1)}px) rotateY(${rot.toFixed(2)}deg)`
      // a quiet peek, not a second slide to read
      o = ad <= 1 ? 1 - ad * 0.66 : Math.max(0, 0.34 - (ad - 1) * 0.5)
    }
    const flat = settled && ad === 0
    el.style.transform = flat ? 'none' : t
    el.style.willChange = flat ? 'auto' : 'transform, opacity'
    el.style.backfaceVisibility = flat ? 'visible' : ''
    el.style.opacity = o.toFixed(3)
    el.style.visibility = o < 0.01 ? 'hidden' : ''
    el.style.zIndex = String(100 - Math.round(ad * 10))
  })
}

function frame(now) {
  raf = 0
  const dt = last ? Math.min(now - last, 50) / 1000 : 0
  last = now
  if (!drag?.moved) {
    vel += (SPRING.k * (target - pos) - SPRING.c * vel) * dt
    pos += vel * dt
    if (Math.abs(target - pos) < 0.0008 && Math.abs(vel) < 0.002) {
      pos = target
      vel = 0
    }
  }
  render()
  if (pos !== target || drag?.moved) raf = requestAnimationFrame(frame)
}
function kick() {
  if (still()) {
    pos = target
    vel = 0
    return render()
  }
  if (!raf) {
    last = 0
    raf = requestAnimationFrame(frame)
  }
}

function go(k, moveFocus = false) {
  target = clamp(Math.round(k), 0, N - 1)
  current.value = target
  if (moveFocus) els[target]?.querySelector('button, a, [tabindex]')?.focus({ preventScroll: true })
  kick()
}

// ---- drag / swipe (horizontal only; vertical gestures scroll the page) ----
let drag = null
const dragging = ref(false)
let swallow = false
const rubber = (v) => {
  const over = v < 0 ? v : v > N - 1 ? v - (N - 1) : 0
  return over ? v - over + Math.sign(over) * (1 - 1 / (Math.abs(over) * 2 + 1)) * 0.4 : v
}
function onDown(e) {
  if (e.button > 0 || drag) return // the first pointer owns the gesture
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, p0: pos, moved: false, t: performance.now(), lx: e.clientX }
}
function onMove(e) {
  if (!drag || e.pointerId !== drag.id) return
  const dx = e.clientX - drag.x
  if (!drag.moved) {
    if (Math.abs(dx) < 8) return
    if (Math.abs(e.clientY - drag.y) > Math.abs(dx)) return (drag = null)
    drag.moved = true
    dragging.value = true
    getSelection()?.removeAllRanges() // a swipe turns the slides, it never selects their text
    try {
      deck.value.setPointerCapture(e.pointerId)
    } catch {
      /* already released */
    }
    kick()
  }
  const per = w * (narrow.value ? 0.9 : 0.6) // px of drag per slide
  const now = performance.now()
  vel = vel * 0.6 + (-(e.clientX - drag.lx) / per / (Math.max(1, now - drag.t) / 1000)) * 0.4
  drag.t = now
  drag.lx = e.clientX
  pos = rubber(drag.p0 - dx / per)
  target = pos
  if (still()) render()
}
function onUp(e) {
  if (!drag || e.pointerId !== drag.id) return
  dragging.value = false
  if (drag.moved) {
    if (performance.now() - drag.t > 80) vel = 0 // held still before letting go: no fling
    let k = Math.round(pos + vel * 0.2)
    if (k === Math.round(drag.p0) && Math.abs(pos - drag.p0) > 0.12) k += Math.sign(pos - drag.p0)
    drag = null
    go(k)
    swallow = true
    return
  }
  drag = null
}
function onClickCapture(e) {
  if (swallow) {
    swallow = false
    e.preventDefault()
    e.stopPropagation()
    return
  }
  // a click on a folded-away slide brings it to the front (its content stays inert until then)
  const k = els.findIndex((el) => el?.contains(e.target))
  if (k >= 0 && k !== current.value) {
    e.preventDefault()
    e.stopPropagation()
    go(k)
  }
}
function onKey(e) {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
  e.preventDefault()
  go(current.value + (e.key === 'ArrowRight' ? 1 : -1), true)
}

// ---- tabs: one pill slides to the active tab ----
const indicator = ref({ x: 0, w: 0 })
function placeIndicator() {
  const tab = tabsEl.value?.querySelectorAll('.tab')[current.value]
  if (tab) indicator.value = { x: tab.offsetLeft, w: tab.offsetWidth }
}
watch(current, placeIndicator)

// ---- sizing ----
// Every slide is the same box, as tall as the tallest chapter needs, so the front slide and its folded
// neighbours line up and a swipe never changes the deck's size; short chapters sit centred in it (the
// story fills its room with a fading first page). On phones the rails are header rows, made one height
// too, so every chapter's content starts at the same line. Only the content wrappers are observed (their
// height never depends on the box), so setting the boxes can't loop back into another measure.
const inners = []
function measure() {
  w = els[0]?.offsetWidth || 1
  const rails = els.map((el) => el?.querySelector('.rail'))
  rails.forEach((r) => r && (r.style.minHeight = ''))
  if (narrow.value) {
    const rh = Math.max(...rails.map((r) => r?.offsetHeight ?? 0))
    rails.forEach((r) => r && (r.style.minHeight = `${rh}px`))
  }
  els.forEach((el) => el && (el.style.height = ''))
  const h = Math.max(...els.map((el) => el?.offsetHeight ?? 0))
  els.forEach((el) => el && (el.style.height = `${h}px`))
  height.value = h
  placeIndicator()
  render()
}
let ro
let queued = 0
onMounted(() => {
  ro = new ResizeObserver(() => (queued ||= requestAnimationFrame(() => ((queued = 0), measure()))))
  ro.observe(deck.value)
  inners.forEach((el) => el && ro.observe(el))
  measure()
})
onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  ro.disconnect()
})
watch([narrow, prefersReduced], measure)

// ---- the certificate and story overlays ----
const storyDlg = ref(null)
const certDlg = ref(null)
const cert = ref(null)
const openCert = (b) => {
  cert.value = b
  certDlg.value.showModal()
}
</script>

<template>
  <div class="slides">
    <div class="slides-head">
      <div ref="tabsEl" class="tabs glass" role="tablist" aria-label="More about me">
        <span class="tree-port" data-port="about-slides" aria-hidden="true"></span>
        <span class="indicator" aria-hidden="true" :style="{ transform: `translateX(${indicator.x}px)`, width: `${indicator.w}px` }"></span>
        <button
          v-for="(s, k) in slides"
          :key="s.id"
          type="button"
          role="tab"
          class="tab"
          :aria-selected="current === k ? 'true' : 'false'"
          :aria-controls="`slide-${s.id}`"
          :tabindex="current === k ? 0 : -1"
          @click="go(k)"
          @keydown="onKey"
        >
          <span class="tab-text">{{ s.tab }}</span>
        </button>
      </div>
    </div>

    <div
      ref="deck"
      class="deck"
      :class="{ dragging }"
      :style="{ height: `${height}px` }"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
      @click.capture="onClickCapture"
      @keydown="onKey"
    >
      <article
        v-for="(s, k) in slides"
        :id="`slide-${s.id}`"
        :key="s.id"
        :ref="(el) => (els[k] = el)"
        class="slide"
        :class="[`s-${s.id}`, { active: current === k }]"
        role="tabpanel"
        :aria-label="`${k + 1} of ${N}: ${s.title}`"
        :aria-hidden="current === k ? null : 'true'"
      >
        <div class="slide-body" :inert="current !== k">
          <header class="rail">
            <span class="big-num" aria-hidden="true">{{ pad2(k + 1) }}</span>
            <h3 class="rail-title">{{ s.title }}</h3>
            <p v-if="s.caption" class="rail-caption">{{ s.caption }}</p>
            <span class="rail-progress" aria-hidden="true">
              <span class="segs"><i v-for="(x, j) in slides" :key="x.id" :class="{ on: j === k }"></i></span>
              {{ pad2(k + 1) }} / {{ pad2(N) }}
            </span>
          </header>

          <div class="content">
            <div :ref="(el) => (inners[k] = el)" class="content-in">
              <!-- Milestones: certificates are facts, not controls; a badge with its certificate on file opens
                   it, marked only by an underline. -->
              <ul v-if="s.id === 'certs' || s.id === 'events'" class="ms-list">
                <li v-for="m in s.id === 'certs' ? msOthers : msEvents" :key="m.title">
                  <h4 v-if="m.title !== s.title" class="ms-name">{{ m.title }}</h4>
                  <span v-if="m.text && m.text !== s.caption" class="ms-text">{{ m.text }}</span>
                  <span v-if="m.badges" class="ms-badges">
                    <component
                      :is="b.file ? 'button' : 'span'"
                      v-for="b in m.badges"
                      :key="b.by + b.name"
                      :type="b.file ? 'button' : undefined"
                      class="ms-badge"
                      :class="{ 'has-cert': b.file }"
                      @click="b.file && openCert(b)"
                    >
                      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                        <circle cx="8" cy="6" r="4" fill="none" stroke="currentColor" stroke-width="1.3" />
                        <path d="M5.6 9.3L4.8 14l3.2-1.6 3.2 1.6-.8-4.7" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" />
                      </svg>
                      <span class="mb-text"><strong>{{ b.by }}<span v-if="dated(b.name).when" class="mb-when-in" aria-hidden="true"> · {{ dated(b.name).when }}</span></strong> {{ dated(b.name).name }}<span v-if="dated(b.name).when" class="sr-only">, {{ dated(b.name).when }}</span><span v-if="b.file" class="sr-only">, view the certificate</span></span>
                      <span v-if="dated(b.name).when" class="mb-when" aria-hidden="true">{{ dated(b.name).when }}</span>
                    </component>
                  </span>
                  <span v-if="m.projects" class="ms-links">
                    <button v-for="id in m.projects" :key="id" type="button" class="ms-link" @click="showProject(byId(id))">
                      {{ byId(id).title }}
                    </button>
                  </span>
                </li>
              </ul>

              <!-- An engineering story from the early days: a short brief; the full account opens in an overlay. -->
              <div v-else-if="s.id === 'story'" class="story-brief">
                <h4 class="sc-title">{{ story.title }}</h4>
                <p class="sc-teaser">{{ story.teaser }}</p>
              </div>

              <div v-else-if="s.id === 'skills'" class="skills-stack">
                <SkillsConstellation part="core" />
                <SkillsConstellation part="general" />
              </div>
              <SkillsConstellation v-else-if="s.id === 'exploring'" part="exploring" />
              <InterestsSection v-else-if="s.id === 'interests'" />
            </div>
            <!-- The story's first page, filling whatever room the box has left and fading out into the
                 button: outside the observed wrapper and without height of its own, so it never sizes the box. -->
            <template v-if="s.id === 'story'">
              <div class="sc-peek" aria-hidden="true">
                <div class="sc-peek-in">
                  <template v-for="[head, text] in story.parts" :key="head">
                    <h5>{{ head }}</h5>
                    <p>{{ text }}</p>
                  </template>
                </div>
              </div>
              <button type="button" class="sc-more" @click="storyDlg.showModal()">
                Read the story
                <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M6.5 4l4 4-4 4" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round" /></svg>
              </button>
            </template>
          </div>
        </div>
      </article>

      <button class="side-arrow prev glass" type="button" aria-label="Previous slide" :disabled="current === 0" @click.stop="go(current - 1)">
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M12.5 4.5L7 10l5.5 5.5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" /></svg>
      </button>
      <button class="side-arrow next glass" type="button" aria-label="Next slide" :disabled="current === N - 1" @click.stop="go(current + 1)">
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M7.5 4.5L13 10l-5.5 5.5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" /></svg>
      </button>
    </div>

    <dialog v-if="story.published" ref="storyDlg" class="story-dlg" aria-labelledby="story-dlg-title" @click="(e) => e.target === storyDlg && storyDlg.close()">
      <div class="sd-inner">
        <button type="button" class="sd-close" autofocus @click="storyDlg.close()">
          <span class="sr-only">Close the story</span>
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
            <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          </svg>
        </button>
        <span class="sc-year">{{ story.year }}<template v-if="story.label"> · {{ story.label }}</template></span>
        <h3 id="story-dlg-title" class="sd-title">{{ story.title }}</h3>
        <template v-for="[head, text] in story.parts" :key="head">
          <h4>{{ head }}</h4>
          <p>{{ text }}</p>
        </template>
        <figure v-if="story.code" class="sc-code">
          <figcaption>Illustrative example, not the original code</figcaption>
          <pre><code>{{ story.code }}</code></pre>
        </figure>
        <button v-if="byId(story.project)" type="button" class="sc-more sd-project" @click="storyDlg.close(), showProject(byId(story.project))">
          View {{ byId(story.project).title }}
        </button>
      </div>
    </dialog>
    <dialog ref="certDlg" class="story-dlg cert-dlg" aria-labelledby="cert-dlg-title" @click="(e) => e.target === certDlg && certDlg.close()">
      <div v-if="cert" class="sd-inner">
        <button type="button" class="sd-close" autofocus @click="certDlg.close()">
          <span class="sr-only">Close the certificate</span>
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
            <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          </svg>
        </button>
        <span class="sc-year">Certificate</span>
        <h3 id="cert-dlg-title" class="cd-title">{{ cert.by }} · {{ cert.name }}</h3>
        <img class="cd-img" :src="cert.file" :alt="`${cert.by} ${cert.name} certificate, awarded to ${profile.name}`" />
        <p v-if="cert.photo" class="cd-note">A copy cleaned up with AI from a photo of the paper certificate.</p>
        <span class="cd-links">
          <a class="sc-more" :href="cert.file" target="_blank" rel="noopener">Open full size</a>
          <a v-if="cert.photo" class="sc-more" :href="cert.photo" target="_blank" rel="noopener">View the original photo</a>
        </span>
      </div>
    </dialog>
  </div>
</template>

<style scoped>
.slides {
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  margin-top: clamp(64px, 7vw, 104px);
}

/* ---------- tabs ---------- */
.slides-head {
  position: relative;
  display: flex;
  justify-content: center;
  margin-bottom: 28px;
}
/* the page trunk's branch arrives at the tab bar's left edge */
.tabs > .tree-port {
  top: 50%;
  left: 0;
}
.tabs {
  position: relative;
  display: flex;
  gap: 4px;
  padding: 4px;
  border-radius: var(--r-ctl);
}
/* one pill slides to the active tab, rather than one fading out while another fades in */
.indicator {
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: 0;
  border-radius: 6px;
  background: color-mix(in srgb, var(--accent) 15%, transparent);
  transition:
    transform 0.32s var(--ease-out),
    width 0.32s var(--ease-out);
}
.tab {
  position: relative;
  padding: 8px 14px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--ink-3);
  font: 500 13.5px/1.2 var(--font-body);
  white-space: nowrap;
  cursor: pointer;
  transition:
    color 0.2s ease,
    transform 0.12s var(--ease-out);
}
@media (hover: hover) and (pointer: fine) {
  .tab:hover {
    color: var(--ink);
  }
}
.tab[aria-selected='true'] {
  color: var(--accent);
}
.tab:active {
  transform: scale(0.96);
}

/* ---------- the deck: every slide one chapter card, all the same size ---------- */
.deck {
  --slide-w: min(880px, 100% - 132px);
  position: relative;
  perspective: 1600px;
  perspective-origin: 50% 40%;
  touch-action: pan-y; /* vertical swipes scroll the page; horizontal ones turn the slides */
  transition: height 0.3s var(--ease-out);
}
.slide {
  position: absolute;
  top: 0;
  left: calc(50% - var(--slide-w) / 2);
  width: var(--slide-w);
  overflow: hidden;
  border: 1px solid var(--line-strong);
  border-radius: 14px;
  /* a faint light from the rail's corner, and a hairline of the tree's teal along the top edge */
  background:
    linear-gradient(90deg, transparent, color-mix(in srgb, var(--glow-trunk) 35%, transparent), transparent) top / 100% 1px no-repeat,
    radial-gradient(90% 120% at 0% 0%, color-mix(in srgb, var(--glow-trunk) 7%, transparent), transparent 60%),
    var(--surface);
  box-shadow:
    0 1px 0 0 color-mix(in srgb, #fff 4%, transparent) inset,
    0 30px 60px -32px rgba(0, 0, 0, 0.95);
  backface-visibility: hidden;
  transform-origin: 50% 50%;
  user-select: none;
  will-change: transform, opacity;
}
.slide:not(.active) {
  cursor: pointer;
}
.slide.active {
  border-color: color-mix(in srgb, var(--accent) 22%, var(--line-strong));
  user-select: text;
}
.deck.dragging .slide {
  user-select: none;
}
@media (prefers-reduced-motion: reduce) {
  .slide {
    transition: opacity 0.2s ease;
  }
  .indicator {
    transition: none;
  }
}
.slide-body {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  height: 100%;
}

/* the rail: which chapter this is, at a glance */
.rail {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 26px 24px 24px;
  border-right: 1px solid var(--line);
  background: color-mix(in srgb, var(--bg) 35%, transparent);
}
.big-num {
  margin-bottom: 6px;
  color: color-mix(in srgb, var(--accent) 6%, transparent);
  font: 600 64px/0.9 var(--font-head);
  letter-spacing: -0.04em;
  -webkit-text-stroke: 1.2px color-mix(in srgb, var(--accent) 60%, transparent);
}
.rail-title {
  margin: 0;
  color: var(--ink);
  font: 600 20px/1.25 var(--font-head);
  letter-spacing: -0.015em;
}
.rail-title,
.rail-caption {
  text-wrap: pretty;
}
.rail-caption {
  margin: 0;
  color: var(--ink-2);
  font-size: 14px;
  line-height: 1.55;
}
.rail-progress {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: auto;
  padding-top: 18px;
  color: var(--ink-3);
  font: 500 11.5px/1 var(--font-mono);
}
.segs {
  display: flex;
  gap: 4px;
}
.segs i {
  width: 14px;
  height: 2px;
  border-radius: 1px;
  background: var(--line-strong);
}
.segs i.on {
  width: 22px;
  background: var(--accent);
}

/* the content sits centred in the box, so a short chapter never leaves a gap at the bottom */
.content {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  padding: 26px 30px;
}
/* the rows arrive in a short cascade when their slide comes to the front */
.slide.active .story-brief > *,
.slide.active .ms-list > li,
.slide.active :deep(.explore-list > li),
.slide.active :deep(.list > li),
.slide.active :deep(.sky-group) {
  animation: rise 0.42s var(--ease-out) both;
}
.slide.active .story-brief > :nth-child(2) {
  animation-delay: 50ms;
}
.slide.active .story-brief > :nth-child(3) {
  animation-delay: 100ms;
}
.slide.active .ms-list > li:nth-child(2),
.slide.active :deep(.explore-list > li:nth-child(2)),
.slide.active :deep(.list > li:nth-child(2)),
.slide.active :deep(.skills > .sky-group + *) {
  animation-delay: 50ms;
}
.slide.active .ms-list > li:nth-child(3),
.slide.active :deep(.explore-list > li:nth-child(3)),
.slide.active :deep(.list > li:nth-child(3)) {
  animation-delay: 100ms;
}
.slide.active :deep(.explore-list > li:nth-child(4)) {
  animation-delay: 150ms;
}
@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .slide.active .story-brief > *,
  .slide.active .ms-list > li,
  .slide.active :deep(.explore-list > li),
  .slide.active :deep(.list > li),
  .slide.active :deep(.sky-group) {
    animation: none;
  }
}

.side-arrow {
  position: absolute;
  top: 50%;
  z-index: 200;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border-radius: var(--r-ctl);
  color: var(--ink-2);
  cursor: pointer;
  transform: translateY(-50%);
  transition:
    border-color 0.2s ease,
    color 0.2s ease,
    opacity 0.2s ease,
    transform 0.12s var(--ease-out);
}
.prev {
  left: 0;
}
.next {
  right: 0;
}
@media (hover: hover) and (pointer: fine) {
  .side-arrow:hover:not(:disabled) {
    border-color: color-mix(in srgb, var(--accent) 60%, transparent);
    color: var(--accent);
  }
}
.side-arrow:active:not(:disabled) {
  transform: translateY(-50%) scale(0.96);
}
.side-arrow:disabled {
  opacity: 0.3;
  cursor: default;
}

/* ---------- slide contents ---------- */
.ms-list {
  display: grid;
  gap: 18px;
  margin: 0;
  padding: 0 0 0 14px;
  border-left: 1px solid color-mix(in srgb, var(--glow-branch) 40%, transparent);
  list-style: none;
}
.ms-list li {
  position: relative;
  display: grid;
  gap: 2px;
  padding-left: 16px;
}
/* each milestone is a small node on the branch */
.ms-list li::before {
  content: '';
  position: absolute;
  left: -18px;
  top: 0.55em;
  width: 7px;
  height: 7px;
  border: 1.5px solid var(--accent-muted);
  border-radius: 50%;
  background: var(--surface);
}
.ms-name,
.ms-text {
  text-wrap: pretty;
}
.ms-name {
  color: var(--ink);
  font: 600 16px/1.4 var(--font-head);
}
.ms-text {
  color: var(--ink-2);
  font-size: 15px;
}
.ms-links {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.ms-link {
  min-height: 32px;
  padding: 4px 12px;
  border: 1px solid var(--line-strong);
  border-radius: 6px;
  background: var(--surface-2);
  color: var(--ink);
  font: 500 13.5px/1.2 var(--font-body);
  cursor: pointer;
  transition:
    border-color 0.2s ease,
    color 0.2s ease,
    transform 0.12s var(--ease-out);
}
@media (hover: hover) and (pointer: fine) {
  .ms-link:hover {
    border-color: color-mix(in srgb, var(--accent) 60%, transparent);
    color: var(--accent);
  }
}
.ms-link:focus-visible {
  border-color: color-mix(in srgb, var(--accent) 60%, transparent);
  color: var(--accent);
}
.ms-link:active {
  transform: scale(0.97);
}
.ms-badges {
  display: grid;
  gap: 8px;
  margin-top: 8px;
}
/* icon | issuer and name (wrapping under itself, never under the icon) | the date, right-aligned */
.ms-badge {
  display: grid;
  grid-template-columns: 14px minmax(0, 1fr) auto;
  align-items: start;
  column-gap: 8px;
  color: var(--ink-2);
  font-size: 14px;
  line-height: 1.45;
}
.ms-badge svg {
  margin-top: 0.15em;
  color: var(--glow-spark);
}
.mb-text {
  text-wrap: pretty;
}
.mb-when-in {
  display: none;
}
.mb-when {
  padding-top: 0.1em;
  color: var(--ink-3);
  font: 500 12px/1.45 var(--font-mono);
  white-space: nowrap;
}
.ms-badge strong {
  color: var(--ink);
  font-weight: 600;
}
button.ms-badge {
  padding: 2px 0;
  border: 0;
  background: none;
  font: inherit;
  font-size: 14px;
  text-align: left;
  cursor: pointer;
}
.has-cert > .mb-text {
  text-decoration: underline dotted color-mix(in srgb, var(--ink-3) 70%, transparent);
  text-underline-offset: 4px;
  transition:
    color 0.2s ease,
    text-decoration-color 0.2s ease;
}
@media (hover: hover) and (pointer: fine) {
  .has-cert:hover > .mb-text {
    color: var(--ink);
    text-decoration-color: var(--accent);
  }
}
.has-cert:focus-visible > .mb-text {
  color: var(--ink);
  text-decoration-color: var(--accent);
}

.story-brief {
  display: grid;
  gap: 6px;
  max-width: 52ch;
}
.sc-year {
  color: var(--accent);
  font: 500 12.5px/1.4 var(--font-mono);
}
.sc-title {
  margin: 0;
  color: var(--ink);
  font: 600 22px/1.3 var(--font-head);
}
.sc-teaser {
  margin: 0;
  color: var(--ink-2);
  font-size: 16px;
}
.sc-more {
  justify-self: start;
  margin-top: 6px;
  padding: 4px 0;
  border: 0;
  background: none;
  color: var(--accent);
  font: 600 14px/1.4 var(--font-body);
  cursor: pointer;
}
.sc-more:hover {
  color: var(--accent-hover);
}
.content > .sc-more {
  align-self: flex-start;
}
/* the story's first page in the spare room: a faint excerpt behind a fade, ending at the button */
.sc-peek {
  position: relative;
  flex: 1 1 0;
  min-height: 0;
  margin-top: 14px;
  border-left: 1px solid color-mix(in srgb, var(--glow-trunk) 30%, transparent);
}
.sc-peek-in {
  position: absolute;
  inset: 0;
  overflow: hidden;
  padding-left: 16px;
  max-width: 60ch;
  color: var(--ink-3);
  font-size: 14px;
  line-height: 1.6;
  -webkit-mask-image: linear-gradient(#000 35%, transparent);
  mask-image: linear-gradient(#000 35%, transparent);
  pointer-events: none;
  user-select: none;
}
.sc-peek-in h5 {
  margin: 0 0 4px;
  color: var(--ink-2);
  font: 600 13px/1.4 var(--font-head);
}
.sc-peek-in p {
  margin: 0 0 12px;
}
.skills-stack {
  display: grid;
  gap: 22px;
}
.skills-stack > :deep(*:nth-child(2) .group-title) {
  margin-bottom: 14px;
  font-size: 15px;
  color: var(--ink-2);
}

/* ---------- overlays: the full story and the certificate viewer ---------- */
.sd-project {
  margin-top: 18px;
}
.story-dlg {
  width: min(720px, calc(100% - 32px));
  max-height: calc(100dvh - 48px);
  padding: 0;
  border: 1px solid var(--line-strong);
  border-radius: var(--r-card);
  background: var(--surface);
  color: var(--ink);
}
.story-dlg::backdrop {
  background: rgba(2, 6, 14, 0.8);
}
/* Short fade and rise both ways; overlay/display transitions let the close animate in the top layer. */
.story-dlg,
.story-dlg::backdrop {
  transition:
    opacity 0.28s var(--ease),
    transform 0.28s var(--ease),
    overlay 0.28s allow-discrete,
    display 0.28s allow-discrete;
}
.story-dlg {
  opacity: 0;
  transform: translateY(12px) scale(0.98);
}
.story-dlg::backdrop {
  opacity: 0;
}
.story-dlg[open],
.story-dlg[open]::backdrop {
  opacity: 1;
}
.story-dlg[open] {
  transform: none;
}
@starting-style {
  .story-dlg[open],
  .story-dlg[open]::backdrop {
    opacity: 0;
  }
  .story-dlg[open] {
    transform: translateY(12px) scale(0.98);
  }
}
@media (prefers-reduced-motion: reduce) {
  .story-dlg,
  .story-dlg::backdrop {
    transition: none;
  }
}
.sd-inner {
  position: relative;
  padding: 28px clamp(20px, 4vw, 36px) 32px;
}
.sd-close {
  position: absolute;
  top: 14px;
  right: 14px;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: 1px solid var(--line-strong);
  border-radius: var(--r-ctl);
  background: var(--surface);
  color: var(--ink);
  cursor: pointer;
}
/* Hugs the certificate: on short screens the image is height-capped, so a fixed width would leave bare sides. */
.cert-dlg {
  width: fit-content;
  max-width: min(960px, calc(100% - 32px));
}
.cd-title {
  margin: 6px 56px 16px 0;
  font-size: clamp(18px, 2.4vw, 22px);
}
/* The whole certificate stays in view: capped by the viewport height, never cropped. */
.cd-img {
  display: block;
  max-width: 100%;
  max-height: calc(100dvh - 276px);
  margin: 0 auto 16px;
  border-radius: 6px;
}
.sd-inner .cd-note {
  margin: -6px 0 10px;
  color: var(--ink-3);
  font-size: 13px;
}
.cd-links {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 20px;
}
.sd-title {
  margin: 6px 0 4px;
  font-size: clamp(22px, 3vw, 28px);
}
.sd-inner h4 {
  margin: 18px 0 4px;
  color: var(--ink);
  font-size: 15.5px;
}
.sd-inner p {
  margin: 0;
  color: var(--ink-2);
  font-size: 15px;
}
.sc-code {
  margin: 18px 0 0;
}
.sc-code figcaption {
  margin-bottom: 6px;
  color: var(--ink-3);
  font-size: 13px;
  font-style: italic;
}
.sc-code pre {
  margin: 0;
  padding: 14px 16px;
  overflow: hidden;
  white-space: pre-wrap; /* wraps instead of scrolling sideways */
  overflow-wrap: anywhere;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--bg);
  color: var(--ink-2);
  font: 13px/1.6 var(--font-mono);
}

@media (max-width: 860px) {
  /* certificates: the issuer and date on one line, the name on the full width beneath, so a name
     never breaks around a squeezed date column */
  .ms-badge {
    grid-template-columns: 14px minmax(0, 1fr);
  }
  .mb-when {
    display: none;
  }
  .mb-text strong {
    display: block;
    font-size: 13px;
  }
  .mb-when-in {
    display: inline;
    color: var(--ink-3);
    font: 500 12px/1 var(--font-mono);
  }
  .slides {
    padding-left: var(--spine-inset);
    overflow-x: clip; /* the folded neighbours never widen the page on a phone */
  }
  .deck {
    --slide-w: calc(100% - 8px);
    margin-bottom: 64px; /* the arrows sit under the deck */
    clip-path: inset(-100px -60px -100px 0); /* folding slides stop beside the trunk, never over it */
  }
  /* the rail becomes a header row above the content */
  .slide {
    border-radius: 12px;
  }
  /* header row, then the content filling the rest of the (equal) box */
  .slide-body {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
  }
  .rail {
    display: grid;
    align-content: center;
    grid-template-columns: auto minmax(0, 1fr);
    column-gap: 14px;
    row-gap: 4px;
    align-items: center;
    padding: 18px 18px 16px;
    border-right: 0;
    border-bottom: 1px solid var(--line);
  }
  .big-num {
    grid-row: span 2;
    margin: 0;
    font-size: 44px;
  }
  .rail-title {
    font-size: 18px;
  }
  .rail-caption {
    font-size: 13.5px;
  }
  .rail-progress {
    display: none;
  }
  .content {
    padding: 20px 18px 22px;
  }
  /* the tabs become dots; the slide's own title names it */
  .indicator {
    display: none;
  }
  .tabs {
    gap: 10px;
    padding: 16px 14px;
  }
  .tab {
    width: 10px;
    height: 10px;
    padding: 0;
    border-radius: 50%;
    background: var(--line-strong);
    transition: background-color 0.2s ease;
  }
  .tab[aria-selected='true'] {
    background: var(--accent);
  }
  .tab-text {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
  }
  .side-arrow {
    top: auto;
    bottom: -60px;
    transform: none;
  }
  .side-arrow:active:not(:disabled) {
    transform: scale(0.96);
  }
  .prev {
    left: calc(50% - 52px);
  }
  .next {
    right: calc(50% - 52px);
  }
}
</style>
