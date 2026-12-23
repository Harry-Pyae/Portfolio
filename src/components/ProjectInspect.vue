<script setup>
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { openProject, showProject, closeProject, motionOn, prefersReduced } from '../state.js'
import { litProject, pulseIn } from '../tree.js'
import { suites, appsOf, story, caseStudyOf, kindOf, highlightsOf, inspectable, branches, branchOf } from '../content/projects.js'
import { soundTo, hushSound } from '../audio.js'
import ProjectArt from './ProjectArt.vue'
import MusicPill from './MusicPill.vue'
import { later } from '../later.js'
import { warp as makeWarp } from '../warp.js'
import RetainSim from './RetainSim.vue'

const InspectTree = later(() => import('./InspectTree.vue'))

/*
 * Project inspection: a scene over the portfolio, which stays mounted (and keeps its scroll, carousel
 * phase and tree) underneath. A native modal <dialog> gives the focus trap and Escape. Around the
 * readable case study, the explorer: the portfolio's tree in miniature (InspectTree), every project
 * hanging from its branch. Below 1000×520 there is no room beside the case study: a row of branches and a
 * row of that branch's projects sit above it, the whole scene scrolls as one page, and the tree opens on
 * demand as a full-screen map.
 * Each project is a history entry (/project/<id>), so Back/Forward and direct links work.
 */
// Travelling to a project is a jump through space (warp.js), and any click or key skips it. On the way
// in, the portfolio falls away and the chosen card shrinks into the distance, stars stream past and
// slow at the destination, then the tree grows and the case study unfolds there (.is-enter in CSS).
// Switching project is a shorter jump, of one of two kinds so it never wears thin: to a project on the
// same branch, a glide sideways along the branch past the projects between; to another branch, a climb
// up or down the trunk to that branch's limb. Returning to the portfolio pulls back out of the tree to the card it started from.
const ENTER = 3900 // ms, until the tree has finished growing (the case study is readable from ~2s)
const JUMP_IN = 1.9 // s, the entrance's jump; it arrives at ARRIVE of it (~1.4s: --sheet-at in CSS)
const JUMP = 1.5 // s, to another branch (a climb)
const GLIDE = 1.2 // s, along the same branch
const BACK = 1.2 // s, back out to the portfolio
const LEAVE = 420 // ms; the scene recedes quickly, then the portfolio finishes settling on its own

// Everything inspectable, in page order (the suite sits before its apps). Same objects as the page.
const all = inspectable
const byId = (id) => all.find((x) => x.id === id)

// Compact layout (tablets, phones, short windows): the project selector replaces the tree beside the
// case study. (any desktop window shows the tree, scaled to fit its column)
const compactMq = matchMedia('(max-width: 999px), (max-height: 519px)')
const compact = ref(compactMq.matches)
compactMq.addEventListener('change', (e) => (compact.value = e.matches))
const map = ref('off') // compact only: the explorer opened as a full-screen map, 'on' | 'out' (closing) | 'off'

const dlg = ref(null)
const sheet = ref(null)
const stage = ref(null)
const shown = ref(null) // stays set while the scene recedes
const phase = ref('closed') // 'enter' | 'open' | 'leave' | 'closed'
const simple = ref(false) // reduced motion or paused motion: plain fades, no travel
const media = ref(null)
const vid = ref(null)
const autoplay = ref(false)
const picker = ref(null)
const tree = ref(null)
const warpCv = ref(null)
const jump = ref(null) // switching project: 'go' (leaving, then in flight) | 'arrive' | null
const jumpKind = ref('climb') // 'climb' (another branch) | 'glide' (same branch)
const glideDir = ref(1)
const pulling = ref(false) // leaving by pulling back out of the tree
let leaveTimers = []
let wp = null
let arriveTimer = 0
const titled = ref(false) // the large title has scrolled under the header: show the compact one
let opener = null
let ghost = null
let timer = 0

// ---------- case study content (unchanged from the former details dialog) ----------
const canPreview = () => motionOn.value && !prefersReduced.value && matchMedia('(hover: hover) and (pointer: fine)').matches
const apps = computed(() => (shown.value?.apps ? appsOf(shown.value) : null))
const parentSuite = computed(() => suites.find((x) => x.id === shown.value?.suite))
const storyHere = computed(() => story.published && story.project && story.project === shown.value?.id)
const highlights = computed(() => (shown.value ? highlightsOf(shown.value) : []))
const mediaTitle = computed(() => (!shown.value?.video ? 'Screenshots' : shown.value.gallery?.length ? 'Video and screenshots' : 'Video'))
const shotIndex = computed(() => shown.value?.gallery?.indexOf(media.value) ?? -1)
function load(p) {
  if (viewer.value?.open) viewer.value.close()
  shown.value = p
  media.value = p.video ? 'video' : (p.gallery?.[0] ?? null)
  autoplay.value = canPreview()
  titled.value = false
}

// ---------- screenshot viewer: a nested modal dialog (Escape closes it, focus returns to the trigger) ----------
const viewer = ref(null)
const zoomBtn = ref(null)
const openViewer = () => viewer.value?.showModal()
function stepShot(dir) {
  const g = shown.value?.gallery
  if (!g?.length) return
  media.value = g[(shotIndex.value + dir + g.length) % g.length]
}
function onViewerKey(e) {
  e.stopPropagation() // the scene's own arrow keys switch projects; here they switch screenshots
  if (e.key === 'ArrowRight') stepShot(1)
  else if (e.key === 'ArrowLeft') stepShot(-1)
  else return
  e.preventDefault()
}
const onViewerClose = () => zoomBtn.value?.focus({ preventScroll: true })

// ---------- scrolling rows (compact project rows, media thumbnails) ----------
// The active item is brought into view within its row (sideways only, never scrolling the page), and a
// row fades at whichever edge has more items beyond it, so it reads as scrollable.
function intoRow(el) {
  const row = el?.closest('ul, .thumbs')
  if (!row) return
  const left = el.offsetLeft - (row.clientWidth - el.offsetWidth) / 2
  row.scrollTo({ left: Math.max(0, left), behavior: simple.value ? 'auto' : 'smooth' })
  setTimeout(() => edgeCue(row), 450) // once the smooth scroll has settled
}
function edgeCue(e) {
  const row = e.target ?? e
  row.classList.toggle('cue-l', row.scrollLeft > 2)
  row.classList.toggle('cue-r', row.scrollLeft + row.clientWidth < row.scrollWidth - 2)
}
const cueRows = () => nextTick(() => dlg.value?.querySelectorAll('.picker ul, .thumbs').forEach(edgeCue))
watch(media, () => nextTick(() => intoRow(dlg.value?.querySelector('.thumbs [aria-pressed="true"]'))))
watch([shown, compact], cueRows)
addEventListener('resize', cueRows)
// the rows grow a little once the web font has loaded: measure again then
document.fonts?.ready.then(() => {
  dlg.value?.querySelectorAll('.picker [aria-current="true"]').forEach(intoRow)
  cueRows()
})

// ---------- the compact title in the sticky header ----------
const bar = ref(null)
function onScroll() {
  const h = dlg.value?.querySelector('#modal-title')
  titled.value = !!h && !!bar.value && h.getBoundingClientRect().bottom < bar.value.getBoundingClientRect().bottom
}
// Changing project starts its case study from the top (switching gallery media never does).
function toTop() {
  if (sheet.value) sheet.value.scrollTop = 0
  if (dlg.value) dlg.value.scrollTop = 0
  titled.value = false
}

// ---------- history: one entry per inspected project ----------
// Each project has its own address, /project/<id>, built as a page of its own (scripts/pages.mjs) for link
// previews and search. The older #/project/<id> links (the CV, GitHub) keep working.
const ROUTE = /^#?\/project\/([\w-]+)(\/play)?\/?$/
const route = () => location.hash.match(ROUTE) ?? location.pathname.match(ROUTE)
const home = () => '/' + location.search
const TITLE = 'Pyae Sone Htut · IT Student and Junior Full-Stack Developer'
let fromHistory = false
let goingBack = false // a history step back is under way (ignore repeated Escape)
const depth = () => (history.state?.inspect ? (history.state.depth ?? 0) : 0)
function fromLocation() {
  goingBack = false
  const m = route()
  const p = m ? byId(m[1]) : null
  setPlaying(!!m?.[2] && !!gameOf(p))
  if ((p?.id ?? null) === (openProject.value?.id ?? null)) return
  fromHistory = true
  openProject.value = p
}
// Close: step back to the page entry the visitor came from (keeps Back/Forward truthful).
function requestClose() {
  const d = depth()
  if (goingBack) return
  if (d > 0) {
    goingBack = true
    history.go(-d)
  }
  else {
    history.replaceState(null, '', home())
    closeProject()
  }
}
const step = (dir) => {
  const i = all.findIndex((x) => x.id === shown.value?.id)
  showProject(all[(i + dir + all.length) % all.length])
}

watch(openProject, (p, prev) => {
  if (p && !fromHistory) history.pushState({ inspect: p.id, depth: depth() + 1 }, '', `/project/${p.id}`)
  fromHistory = false
  document.title = p ? `${p.title} · Pyae Sone Htut` : TITLE
  soundTo(p?.id ?? null)
  if (p && (phase.value === 'closed' || phase.value === 'leave')) enter(p)
  else if (p) swap(p)
  else if (prev) leave()
})

// ---------- transitions ----------
const visible = (el) => {
  if (!el?.isConnected || el.checkVisibility?.({ checkVisibilityCSS: true, visibilityProperty: true }) === false) return null
  const r = el.getBoundingClientRect()
  return r.width && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth ? r : null
}
// The card the visitor chose: the focused one, else any visible card for that project.
function cardFor(id) {
  const a = document.activeElement?.closest?.('.node')
  if (a && a.getAttribute('aria-describedby')?.endsWith(`-${id}-desc`)) return a
  return [...document.querySelectorAll(`.page .node[aria-describedby$="-${id}-desc"]`)].find(visible) ?? null
}

async function enter(p) {
  clearTimeout(timer)
  ghost?.cancel()
  const wasLeaving = phase.value === 'leave'
  leaveTimers.forEach(clearTimeout)
  pulling.value = false
  load(p)
  // focus returns here on close: what had focus, else the project's card (Safari never focuses a clicked button)
  if (!wasLeaving) opener = (document.activeElement !== document.body ? document.activeElement : null) ?? cardFor(p.id) ?? [...document.querySelectorAll(`.page .node[aria-describedby$="-${p.id}-desc"]`)].find((el) => el.checkVisibility?.({ visibilityProperty: true }) ?? true)
  simple.value = prefersReduced.value || !motionOn.value
  phase.value = 'enter'
  const from = simple.value ? null : visible(cardFor(p.id)) && cardFor(p.id)
  litProject.value = p.id
  pulseIn.value = p.id // light runs from the card back to the trunk
  const html = document.documentElement
  html.classList.toggle('inspect-simple', simple.value)
  if (from) {
    // the portfolio pushes toward the chosen card as it fades away
    const r = from.getBoundingClientRect()
    const pg = document.querySelector('.page').getBoundingClientRect()
    html.style.setProperty('--push-origin', `${r.left + r.width / 2 - pg.left}px ${r.top + r.height / 2 - pg.top}px`)
  }
  html.classList.add('inspecting')
  await nextTick()
  if (!dlg.value.open) dlg.value.showModal()
  // initial focus on the title (not a control), so no focus ring shows until the visitor uses the keyboard
  dlg.value.querySelector('#modal-title')?.focus({ preventScroll: true })
  toTop()
  tree.value?.fit()
  if (from && !wasLeaving) flyGhost(from, false)
  if (!simple.value && wp) {
    const r = from?.getBoundingClientRect()
    wp.play({ duration: JUMP_IN, at: r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null })
  }
  timer = setTimeout(settle, simple.value ? 250 : ENTER)
}
// End of the entrance, or the visitor skipped it (click, key).
function settle() {
  if (phase.value !== 'enter') return
  clearTimeout(timer)
  ghost?.finish()
  wp?.finish()
  phase.value = 'open'
  pulseIn.value = null
}
function swap(p) {
  settle()
  // a button inside the outgoing case study is about to disappear: continue from Return
  if (document.activeElement?.closest?.('.inner')) dlg.value.querySelector('.back')?.focus()
  litProject.value = p.id
  const arrive = () => {
    load(p)
    if (compact.value) nextTick(() => picker.value?.querySelectorAll('[aria-current="true"]').forEach(intoRow))
    nextTick(toTop)
  }
  if (prefersReduced.value || !motionOn.value || !wp) return arrive()
  // the jump: the case study and tree rush past (or slide away), the next project loads unseen, then
  // approaches. Along the same branch it glides, as many buds along as the projects are apart.
  // Between branches it climbs the trunk: down to older branches, up to newer ones.
  const here = shown.value
  const kin = here && branchOf(here) === branchOf(p) ? membersOf(branchOf(p)).map((x) => x.id) : null
  const d = kin ? kin.indexOf(p.id) - kin.indexOf(here.id) : 0
  const glide = !!d && kin.indexOf(here.id) >= 0
  const rank = (x) => branches.findIndex((b) => b.name === branchOf(x))
  const db = here ? rank(p) - rank(here) : 0
  clearTimeout(arriveTimer)
  jumpKind.value = glide ? 'glide' : 'climb'
  glideDir.value = Math.sign(glide ? d : db) || 1
  jump.value = 'go'
  wp.play({
    duration: glide ? GLIDE : JUMP,
    mode: glide ? 'glide' : 'climb',
    dir: glideDir.value,
    hops: Math.max(1, Math.min(3, Math.abs(glide ? d : db))),
    onLoad: arrive,
    onArrive: () => {
      jump.value = 'arrive'
      arriveTimer = setTimeout(() => jump.value === 'arrive' && (jump.value = null), 700)
    },
  })
}
// skipping a jump (click, key): the next project is simply there
function land() {
  wp?.finish()
  clearTimeout(arriveTimer)
  jump.value = null
}
function leave() {
  settle()
  land()
  clearTimeout(timer)
  phase.value = 'leave'
  vid.value?.pause()
  const id = shown.value?.id
  pulseIn.value = id ?? null // light travels back toward the trunk
  litProject.value = id ?? null
  const html = document.documentElement
  const card = visible(cardFor(id)) && cardFor(id)
  if (!prefersReduced.value && motionOn.value && wp) {
    // pulling back out of the tree: the case study dwindles into the distance, the stars and the wood fall
    // away behind, the portfolio comes back round the view, and the card flies home
    pulling.value = true
    const r = card?.getBoundingClientRect()
    wp.play({ duration: BACK, mode: 'back', at: r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null })
    leaveTimers = [setTimeout(() => html.classList.remove('inspecting'), 380), card && setTimeout(() => flyGhost(card, true, 560), 620)]
    timer = setTimeout(done, BACK * 1000)
    return
  }
  html.classList.remove('inspecting')
  if (!simple.value && card) flyGhost(card, true)
  timer = setTimeout(done, simple.value ? 200 : LEAVE)
}
function done() {
  clearTimeout(timer)
  leaveTimers.forEach(clearTimeout)
  wp?.stop()
  pulling.value = false
  document.documentElement.classList.remove('inspecting')
  ghost?.finish()
  phase.value = 'closed'
  if (dlg.value?.open) dlg.value.close()
  shown.value = null
  setTimeout(() => {
    pulseIn.value = null
    if (!openProject.value) litProject.value = null
  }, 600)
  opener?.focus?.({ preventScroll: true })
  opener = null
}

// A copy of the chosen card shrinks away into the centre of the screen, where the jump is headed; on
// return it flies back from the viewer to the card.
function flyGhost(el, back, ms = LEAVE) {
  const r = el.getBoundingClientRect()
  const g = el.cloneNode(true)
  g.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'))
  g.removeAttribute('aria-describedby')
  g.setAttribute('aria-hidden', 'true')
  g.inert = true
  g.classList.add('ghost')
  Object.assign(g.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, margin: '0', zIndex: '90' })
  dlg.value.append(g)
  const tx = innerWidth / 2 - (r.left + r.width / 2)
  const ty = innerHeight / 2 - (r.top + r.height / 2)
  let kf
  if (back) {
    // on return it comes from the viewer and fades as it lands, so it never doubles the real card
    kf = [
      { transform: `translate(${tx}px, ${ty}px) scale(1.8)`, opacity: 0 },
      { transform: `translate(${tx * 0.6}px, ${ty * 0.6}px) scale(1.35)`, opacity: 0.9, offset: 0.45 },
      { transform: 'none', opacity: 0 },
    ]
  } else {
    // on the way in it shrinks into the distance, where the jump is headed
    kf = [
      { transform: 'none', opacity: 1 },
      { transform: `translate(${tx}px, ${ty}px) scale(0.04)`, opacity: 0 },
    ]
  }
  ghost?.cancel()
  // on-screen travel: a strong ease-in-out
  ghost = g.animate(kf, { duration: back ? ms : 650, easing: back ? 'cubic-bezier(0.45, 0, 0.2, 1)' : 'cubic-bezier(0.77, 0, 0.175, 1)', fill: 'both' })
  const a = ghost
  a.finished.catch(() => {}).finally(() => g.remove())
}

// ---------- the explorer: branches → projects ----------
// The branch of the shown project is the active one. Each branch remembers the last project seen in it
// during this visit; opening a branch for the first time shows its first project in page order.
const activeBranch = computed(() => (shown.value ? branchOf(shown.value) : null))
const membersOf = (name) => branches.find((b) => b.name === name)?.items ?? []
const lastIn = {}
watch(shown, (p) => p && (lastIn[branchOf(p)] = p.id))
function openBranch(name) {
  if (name === activeBranch.value) return
  showProject(byId(lastIn[name]) ?? membersOf(name)[0])
}
// ---------- input ----------
function onCancel(e) {
  e.preventDefault() // Escape: animate out (or finish an exit already under way)
  if (playing.value) return closeGame() // ...but first it leaves the game
  if (map.value === 'on') return closeMap() // ...but first it closes the map
  phase.value === 'leave' ? done() : requestClose()
}
function onKey(e) {
  if (phase.value === 'enter') settle()
  // an arrow key during a jump changes where it is headed; any other key lands
  if (jump.value && e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') land()
  if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('video, input, textarea, select')) return
  if (e.key === 'ArrowRight') step(1)
  else if (e.key === 'ArrowLeft') step(-1)
  else return
  e.preventDefault()
}
const onPointer = () => (phase.value === 'enter' && settle(), jump.value && land(), phase.value === 'leave' && done())
// Side by side, only the case study scrolls: a wheel or a vertical swipe anywhere else (over the
// explorer, the margins) scrolls it too, so the page scrolls from wherever the pointer is.
// (Compact layouts scroll the whole dialog natively.)
const outside = (e) => !compact.value && sheet.value && !sheet.value.contains(e.target)
function onWheel(e) {
  if (!outside(e) || e.ctrlKey) return // ctrl+wheel is the browser's zoom
  const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? sheet.value.clientHeight : 1
  sheet.value.scrollBy({ top: e.deltaY * k, left: 0 })
}
let touchY = null
const onTouchStart = (e) => (touchY = e.touches.length === 1 && outside(e) ? e.touches[0].clientY : null)
function onTouchMove(e) {
  if (touchY === null) return
  const y = e.touches[0].clientY
  sheet.value.scrollTop += touchY - y
  touchY = y
}
// A button that started a switch is replaced with the content: focus continues from Return.
const keepFocus = () => dlg.value?.open && !dlg.value.contains(document.activeElement) && dlg.value.querySelector('.back')?.focus()
// The dialog closed by other means (e.g. the browser): keep state in step.
const onClose = () => phase.value !== 'closed' && phase.value !== 'leave' && openProject.value && requestClose()

onMounted(() => {
  wp = makeWarp(warpCv.value)
  addEventListener('popstate', fromLocation)
  // Direct link to a project: a portfolio entry underneath, so closing (or Back) lands on the page.
  const m0 = route()
  if (m0 && byId(m0[1])) {
    history.replaceState(null, '', home())
    showProject(byId(m0[1]))
    if (m0[2]) nextTick(openGame)
  }
})
onBeforeUnmount(() => {
  removeEventListener('popstate', fromLocation)
  removeEventListener('resize', cueRows)
  removeEventListener('message', onGameMessage)
  wp?.stop()
})

// ---------- a game played in place (Coastline) ----------
// A demo link to the site's own /play/ folder opens the game over the case study, in this tab: a history
// entry (/project/<id>/play), so Back leaves the game too. The game's own X (added to the portfolio's
// copy, scripts/sync-coastline.mjs) posts 'coastline:exit' to come back here. The page's music hushes
// while the game plays its own.
const gameOf = (p) => (p?.links?.demo?.startsWith('/play/') ? p.links.demo : null)
const playing = ref(false)
const gameFrame = ref(null)
function setPlaying(on) {
  if (playing.value === on) return
  playing.value = on
  hushSound(on)
  if (on) nextTick(() => gameFrame.value?.focus())
  else nextTick(() => dlg.value?.querySelector('[data-play]')?.focus({ preventScroll: true }))
}
function openGame(e) {
  if (e && (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1)) return // a new tab, if asked for
  e?.preventDefault()
  if (!gameOf(shown.value) || playing.value) return
  history.pushState({ inspect: shown.value.id, depth: depth() + 1, play: true }, '', `/project/${shown.value.id}/play`)
  setPlaying(true)
}
const closeGame = () => (history.state?.play ? history.back() : setPlaying(false))
function onGameMessage(e) {
  if (e.origin === location.origin && e.data?.type === 'coastline:exit') closeGame()
}
addEventListener('message', onGameMessage)
watch(phase, (ph) => ph === 'closed' && setPlaying(false))

// ---------- compact: the explorer as a full-screen map ----------
// Phones have no room beside the case study for the tree, so it opens over it on demand: the case study
// sinks back like a sheet underneath, the tree comes forward, and picking a project clears it away for the jump before
// the case study rises with it.
const mapBtn = ref(null)
let mapTimer = 0
function openMap() {
  if (phase.value === 'closed' || phase.value === 'leave') return
  clearTimeout(mapTimer)
  map.value = 'on'
  nextTick(() => {
    tree.value?.fit()
    const cur = stage.value?.querySelector('.pick[aria-current]')
    cur?.focus({ preventScroll: true })
    cur?.scrollIntoView({ block: 'center' })
  })
}
function closeMap(ms = 0, toTop = false) {
  if (map.value !== 'on') return
  clearTimeout(mapTimer)
  mapTimer = setTimeout(() => {
    if (toTop) dlg.value?.scrollTo({ top: 0 }) // a new project starts at its top
    map.value = simple.value ? 'off' : 'out'
    mapTimer = setTimeout(async () => {
      map.value = 'off'
      await nextTick() // the case study is no longer inert: focus can return to the map button
      mapBtn.value?.focus({ preventScroll: true })
    }, simple.value ? 0 : 260)
  }, ms)
}
function pick(p) {
  const same = shown.value?.id === p.id
  showProject(p)
  // the jump starts now, behind the map: the map steps aside at once so the travel is seen, not hidden under it
  if (map.value === 'on') closeMap(0, !same)
}
watch(compact, (c) => !c && ((map.value = 'off'), clearTimeout(mapTimer)))
watch(phase, (ph) => ph === 'closed' && ((map.value = 'off'), clearTimeout(mapTimer)))
</script>

<template>
  <dialog
    ref="dlg"
    class="inspect"
    :class="[`is-${phase}`, jump && `jump-${jump} kind-${jumpKind}`, { 'going-back': pulling, simple, mapping: map === 'on', 'map-out': map === 'out' }]"
    aria-labelledby="modal-title"
    :style="{ '--dir': glideDir }"
    @cancel="onCancel"
    @close="onClose"
    @keydown="onKey"
    @pointerdown="onPointer"
    @wheel.passive="onWheel"
    @touchstart.passive="onTouchStart"
    @touchmove.passive="onTouchMove"
  >
    <!-- the jump through space between places (warp.js); shown only while travelling -->
    <canvas ref="warpCv" class="warp" aria-hidden="true"></canvas>
    <!-- The explorer: the portfolio's tree in miniature, every project hanging from its branch (InspectTree). -->
    <section ref="stage" class="stage" aria-labelledby="tree-title">
      <h2 id="tree-title" class="sr-only">Explore projects by branch</h2>
      <InspectTree ref="tree" :current="shown?.id" :branch="activeBranch" :grow="phase === 'enter' && !simple" :delay="1.2" :scroll="compact" @pick="pick" @branch="openBranch" />
    </section>

    <!-- The case study: the visual focus, solid and readable, never under the tree. -->
    <!-- compact: the map's own header, over the explorer -->
    <div v-if="compact && map !== 'off'" class="map-bar">
      <p class="map-title">
        <span class="map-eyebrow">Project map</span>
        <span>Tap a project to open it</span>
      </p>
      <button type="button" class="step" aria-label="Close the map" @click="closeMap()">
        <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
      </button>
    </div>

    <article ref="sheet" class="sheet" :inert="map !== 'off' || null" @scroll.passive="onScroll">
      <header ref="bar" class="bar">
        <button class="close back" type="button" @click="requestClose">
          <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
            <path d="M12.5 4.5L7 10l5.5 5.5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" />
          </svg>
          Return to portfolio
        </button>
        <!-- the project's name, once its large title has scrolled under the header -->
        <span class="bar-title" :class="{ on: titled }" aria-hidden="true">{{ shown?.title }}</span>
        <div class="nav-btns">
          <button type="button" class="step" aria-label="Previous project" @click="step(-1)">
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M12.5 4.5L7 10l5.5 5.5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" /></svg>
          </button>
          <button type="button" class="step" aria-label="Next project" @click="step(1)">
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M7.5 4.5L13 10l-5.5 5.5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" /></svg>
          </button>
          <!-- a modal dialog makes the page inert, so the scene carries its own music button, here in
               the header, where it can never cover the media or the text -->
          <MusicPill inline />
        </div>
      </header>

      <!-- Compact layout: the same two levels as rows above the case study, the branches, then the
           active branch's projects. -->
      <nav v-if="compact" ref="picker" class="picker" aria-label="Projects">
        <div class="pk-row">
        <!-- the whole explorer, opened over the case study -->
        <button ref="mapBtn" type="button" class="pk-map" aria-label="Open the project map" :aria-expanded="map === 'on'" @click="openMap">
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
            <path d="M10 10.2c.9 0 1.4-.7 1.2-1.5-.3-1.2-1.8-1.6-2.9-1-1.6.8-1.8 3-.7 4.3 1.5 1.8 4.4 1.7 5.9-.1 1.9-2.3 1.2-5.8-1.3-7.2C9.4 3.2 5.6 4.3 4.2 7.2c-1.7 3.5.2 7.8 3.9 8.9" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
            <circle cx="10" cy="10" r="1.3" fill="currentColor" />
            <circle cx="8.3" cy="16.1" r="1.4" fill="currentColor" />
          </svg>
          Map
        </button>
        <ul class="pk-branches" aria-label="Branches" @scroll.passive="edgeCue" @scrollend="edgeCue">
          <li v-for="b in branches" :key="b.name">
            <button type="button" :aria-current="b.name === activeBranch ? 'true' : null" @click="openBranch(b.name)">
              {{ b.name }}<span class="br-n" aria-hidden="true">{{ b.items.length }}</span><span class="sr-only">, {{ b.items.length }} {{ b.items.length === 1 ? 'project' : 'projects' }}</span>
            </button>
          </li>
        </ul>
        </div>
        <ul class="pk-projects" :aria-label="`${activeBranch} projects`" @scroll.passive="edgeCue" @scrollend="edgeCue">
          <li v-for="p in membersOf(activeBranch)" :key="p.id">
            <button type="button" :aria-current="shown?.id === p.id ? 'true' : null" @click="showProject(p)">
              <ProjectArt :project="p" glyph class="p-sym" />
              {{ p.short ?? p.title }}
            </button>
          </li>
        </ul>
      </nav>

      <Transition name="swap" mode="out-in" @after-enter="keepFocus(), cueRows()">
        <div v-if="shown" :key="shown.id" class="inner">
          <!-- Every part of a case study is a section with its own heading and a line above it: what it is,
               the media, what I did, the problem and its solution, then the details and the links. Boxes
               and borders are kept for what can be pressed; everything that only informs is plain text. -->
          <div class="intro">
            <p class="meta">
              <img v-if="shown.icon" class="logo" :src="shown.icon" alt="" />
              <span>{{ kindOf(shown) }}<template v-if="shown.year"> · {{ shown.year }}</template></span>
              <span v-if="shown.flagship" class="status">Flagship project</span>
              <span v-if="shown.status" class="status">{{ shown.status }}</span>
            </p>
            <h2 id="modal-title" tabindex="-1">{{ shown.title }}</h2>
            <p class="lead">{{ shown.tagline }}</p>
            <p v-if="shown.context" class="context">{{ shown.context }}</p>
            <!-- the one main thing to open, in reach without scrolling: the game or demo, else the full case
                 study; a demo's known limitation sits with it. All the links are in the last section. -->
            <div v-if="shown.links?.demo || caseStudyOf(shown)" class="links main-link">
              <a v-if="gameOf(shown)" class="btn btn--primary" data-play :href="`/project/${shown.id}/play`" @click="openGame">
                {{ shown.links.demoLabel ?? 'Play' }}<svg class="ext" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M5.5 3.5l7 4.5-7 4.5z" fill="currentColor" /></svg>
              </a>
              <a v-else class="btn btn--primary" :href="shown.links?.demo || caseStudyOf(shown)" target="_blank" rel="noopener noreferrer">
                {{ shown.links?.demo ? (shown.links.demoLabel ?? 'Live demo') : 'Full case study' }}<svg class="ext" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M5 11L11 5M6 5h5v5" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" /></svg><span class="sr-only"> (opens in a new tab)</span>
              </a>
            </div>
            <p v-if="shown.limitation" class="limit">
              <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
                <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.3" />
                <path d="M8 7.2v4M8 4.9v.1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
              </svg>
              <span>{{ shown.limitation }}</span>
            </p>
            <button v-if="parentSuite" type="button" class="suite-link" @click="showProject(parentSuite)">
              Part of the {{ parentSuite.title }} suite
              <svg class="go" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" /></svg>
            </button>
          </div>

          <section v-if="media" class="part" aria-labelledby="media-title">
            <h3 id="media-title" class="part-title">{{ mediaTitle }}</h3>
            <div class="media">
              <video
                v-if="media === 'video'"
                ref="vid"
                :key="shown.id"
                :src="shown.video"
                :poster="shown.image"
                :autoplay="autoplay"
                muted
                playsinline
                controls
                preload="none"
                :aria-label="`${shown.title} walkthrough video`"
              ></video>
              <!-- a screenshot opens larger in the viewer -->
              <button v-else ref="zoomBtn" type="button" class="zoom" :aria-label="`Enlarge screenshot ${shotIndex + 1} of ${shown.gallery.length}`" @click="openViewer">
                <img :src="media" :alt="`${shown.title} screenshot ${shotIndex + 1}`" />
                <span class="zoom-hint" aria-hidden="true">
                  <svg viewBox="0 0 16 16" width="14" height="14"><path d="M9.5 2.5h4v4M6.5 13.5h-4v-4M13.5 2.5 9 7M2.5 13.5 7 9" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" /></svg>
                </span>
              </button>
            </div>
            <p class="caption">
              {{ media === 'video' ? 'Walkthrough video' : `Screenshot ${shotIndex + 1} of ${shown.gallery.length}` }}<template
                v-if="shown.videoNote"
              > · <span class="media-note">{{ shown.videoNote }}</span></template>
            </p>
            <div v-if="(shown.gallery?.length ?? 0) + (shown.video ? 1 : 0) > 1" class="thumbs" role="group" aria-label="Project media" @scroll.passive="edgeCue" @scrollend="edgeCue">
              <button v-if="shown.video" type="button" class="is-video" :aria-pressed="media === 'video'" @click="media = 'video'">
                <img :src="shown.image" alt="" />
                <span class="play" aria-hidden="true">
                  <svg viewBox="0 0 16 16" width="12" height="12"><path d="M5 3.5l8 4.5-8 4.5z" fill="currentColor" /></svg>
                  Video
                </span>
                <span class="sr-only">Walkthrough video</span>
              </button>
              <button v-for="(g, i) in shown.gallery" :key="g" type="button" :aria-pressed="media === g" @click="media = g">
                <img :src="g" alt="" loading="lazy" />
                <span class="sr-only">Screenshot {{ i + 1 }}</span>
              </button>
            </div>
          </section>
          <ProjectArt v-else :project="shown" :alt="`${shown.title} preview`" class="banner" />

          <section v-if="shown.contribution" class="part" aria-labelledby="contribution-title">
            <h3 id="contribution-title" class="part-title">My contribution</h3>
            <p class="say">{{ shown.contribution }}</p>
          </section>

          <section v-if="apps" class="part" aria-labelledby="apps-title">
            <h3 id="apps-title" class="part-title">Applications</h3>
            <ul class="apps">
              <li v-for="a in apps" :key="a.id">
                <button type="button" class="app" @click="showProject(a)">
                  <span class="app-title">{{ a.title }}</span>
                  <span class="app-line">{{ a.tagline }}</span>
                  <span class="app-status">{{ a.status }}</span>
                  <svg class="go" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" /></svg>
                </button>
              </li>
            </ul>
          </section>
          <section v-if="shown.integration" class="part" aria-labelledby="integration-title">
            <h3 id="integration-title" class="part-title">{{ shown.integration.label }}</h3>
            <p class="say">{{ shown.integration.text }}</p>
          </section>

          <section v-if="shown.problem || shown.solution" class="part" aria-labelledby="problem-title">
            <h3 id="problem-title" class="part-title">Problem and solution</h3>
            <dl class="details">
              <div v-if="shown.problem">
                <dt>Problem</dt>
                <dd>{{ shown.problem }}</dd>
              </div>
              <div v-if="shown.solution">
                <dt>Solution</dt>
                <dd>{{ shown.solution }}</dd>
              </div>
            </dl>
          </section>

          <!-- A project's one featured moment (IGNIS: a claim the record contradicts, withheld). Plain steps;
               the technical account is one click further. -->
          <RetainSim v-if="shown.sim" />
          <section v-if="shown.demo" class="demo" aria-labelledby="demo-title">
            <p class="demo-eyebrow">Featured demonstration</p>
            <h3 id="demo-title" class="demo-title">{{ shown.demo.title }}</h3>
            <ol class="demo-steps">
              <li v-for="[head, text] in shown.demo.steps" :key="head"><strong>{{ head }}</strong> {{ text }}</li>
            </ol>
            <img class="demo-shot" :src="shown.demo.image" :alt="shown.demo.alt" loading="lazy" />
            <details class="demo-more">
              <summary>How the check works</summary>
              <p>{{ shown.demo.technical }}</p>
            </details>
            <a v-if="shown.demo.href" class="demo-try" :href="shown.demo.href" target="_blank" rel="noopener noreferrer">
              {{ shown.demo.cta }}<svg class="ext" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M5 11L11 5M6 5h5v5" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" /></svg><span class="sr-only"> (opens in a new tab)</span>
            </a>
          </section>

          <!-- a closer look: how the parts connect, one hard decision and one measured result -->
          <section v-if="shown.deep" class="part" aria-labelledby="deep-title">
            <h3 id="deep-title" class="part-title">How it is built</h3>
            <ol class="flow">
              <li v-for="[head, text] in shown.deep.flow" :key="head"><strong>{{ head }}</strong><span>{{ text }}</span></li>
            </ol>
            <dl class="details">
              <div>
                <dt>One hard decision</dt>
                <dd><strong>{{ shown.deep.decision[0] }}.</strong> {{ shown.deep.decision[1] }}</dd>
              </div>
              <div>
                <dt>One measured result</dt>
                <dd><strong>{{ shown.deep.result[0] }}.</strong> {{ shown.deep.result[1] }}</dd>
              </div>
            </dl>
          </section>

          <section v-if="highlights.length" class="part" aria-labelledby="highlights-title">
            <h3 id="highlights-title" class="part-title">Highlights</h3>
            <ul class="highlights">
              <li v-for="h in highlights" :key="h.text">
                <strong v-if="h.lead">{{ h.lead }}:</strong> {{ h.text }}
              </li>
            </ul>
          </section>

          <!-- an honest self-assessment: what the project shows, and the gaps the author knows about -->
          <template v-if="shown.ledger">
            <section class="part" aria-labelledby="skills-title">
              <h3 id="skills-title" class="part-title">Skills it shows</h3>
              <ul class="tags">
                <li v-for="t in shown.ledger.skills" :key="t">{{ t }}</li>
              </ul>
            </section>
            <section class="part" aria-labelledby="gaps-title">
              <h3 id="gaps-title" class="part-title">Known gaps</h3>
              <ul class="gaps">
                <li v-for="g in shown.ledger.gaps" :key="g">{{ g }}</li>
              </ul>
            </section>
          </template>

          <section v-if="storyHere" class="part story" aria-labelledby="story-title">
            <h3 id="story-title" class="part-title">{{ story.title }}</h3>
            <template v-for="[head, text] in story.parts" :key="head">
              <h4>{{ head }}</h4>
              <p>{{ text }}</p>
            </template>
          </section>

          <section v-if="shown.stack?.length" class="part" aria-labelledby="stack-title">
            <h3 id="stack-title" class="part-title">Technologies</h3>
            <ul class="tags">
              <li v-for="t in shown.stack" :key="t">{{ t }}</li>
            </ul>
          </section>

          <section v-if="shown.links?.demo || shown.links?.github || caseStudyOf(shown)" class="part" aria-labelledby="links-title">
            <h3 id="links-title" class="part-title">{{ gameOf(shown) ? 'Play it' : 'Links' }}</h3>
            <div class="links">
              <a v-if="caseStudyOf(shown)" class="btn btn--primary" :href="caseStudyOf(shown)" target="_blank" rel="noopener noreferrer">
                Full case study<svg class="ext" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M5 11L11 5M6 5h5v5" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" /></svg><span class="sr-only"> on the project showcase (opens in a new tab)</span>
              </a>
              <a v-if="gameOf(shown)" class="btn" data-play :class="{ 'btn--primary': !caseStudyOf(shown) && shown.links.demoLabel }" :href="`/project/${shown.id}/play`" @click="openGame">
                {{ shown.links.demoLabel ?? 'Play' }}<svg class="ext" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M5.5 3.5l7 4.5-7 4.5z" fill="currentColor" /></svg>
              </a>
              <a v-else-if="shown.links.demo" class="btn" :class="{ 'btn--primary': !caseStudyOf(shown) && shown.links.demoLabel }" :href="shown.links.demo" target="_blank" rel="noopener noreferrer">
                {{ shown.links.demoLabel ?? 'Live demo' }}<svg class="ext" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M5 11L11 5M6 5h5v5" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" /></svg><span class="sr-only"> (opens in a new tab)</span>
              </a>
              <a v-if="shown.links.github" class="btn" :href="shown.links.github" target="_blank" rel="noopener noreferrer">
                Repository<svg class="ext" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M5 11L11 5M6 5h5v5" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" /></svg><span class="sr-only"> on GitHub (opens in a new tab)</span>
              </a>
            </div>
          </section>
        </div>
      </Transition>
    </article>

    <!-- The game, played over the case study (its own X brings you back) -->
    <div v-if="playing && gameOf(shown)" class="player">
      <iframe ref="gameFrame" :src="gameOf(shown)" :title="`${shown.title}, playing`" allow="autoplay; fullscreen; gamepad"></iframe>
    </div>

    <!-- Screenshot viewer: Escape or Close returns focus to the screenshot; arrows step through the gallery. -->
    <dialog ref="viewer" class="viewer" aria-labelledby="viewer-caption" @keydown="onViewerKey" @close="onViewerClose">
      <figure v-if="shown && media && media !== 'video'">
        <img :src="media" :alt="`${shown.title} screenshot ${shotIndex + 1}`" />
        <figcaption id="viewer-caption">{{ shown.title }} · Screenshot {{ shotIndex + 1 }} of {{ shown.gallery.length }}</figcaption>
      </figure>
      <div class="v-controls">
        <template v-if="(shown?.gallery?.length ?? 0) > 1">
          <button type="button" class="step" aria-label="Previous screenshot" @click="stepShot(-1)">
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M12.5 4.5L7 10l5.5 5.5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" /></svg>
          </button>
          <button type="button" class="step" aria-label="Next screenshot" @click="stepShot(1)">
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M7.5 4.5L13 10l-5.5 5.5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" /></svg>
          </button>
        </template>
        <button type="button" class="back" autofocus @click="viewer.close()">Close</button>
      </div>
    </dialog>
  </dialog>
</template>

<style scoped>
/* Full-viewport, transparent: the sky (stars) shows through; the portfolio itself fades away beneath. */
.inspect {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100dvh;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--ink);
  overflow: hidden;
  display: grid;
  /* the case study never takes more than 56% of the width, so the tree keeps its column */
  grid-template-columns: minmax(0, 1fr) minmax(0, min(780px, 56%));
  gap: clamp(8px, 2vw, 32px);
  padding: 16px clamp(12px, 2vw, 32px);
}
.inspect:not([open]) {
  display: none;
}
.inspect::backdrop {
  background: transparent;
}

/* ---------- the tree (InspectTree) ---------- */
.stage {
  position: relative;
  grid-column: 1;
  grid-row: 1;
  min-height: 0;
  overflow: clip;
}
.is-leave .stage {
  opacity: 0;
  transition: opacity 0.3s ease;
}

/* ---------- case study ---------- */
.sheet {
  grid-column: 2;
  grid-row: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  border: 1px solid var(--line-strong);
  border-radius: var(--r-card);
  background: var(--surface);
  box-shadow: 0 40px 120px -30px rgba(0, 0, 0, 0.9);
}
.bar {
  position: sticky;
  top: 0;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px clamp(14px, 3vw, 24px);
  border-bottom: 1px solid var(--line);
  background: color-mix(in srgb, var(--surface) 96%, transparent);
}
.nav-btns {
  display: flex;
  flex: none;
  gap: 6px;
}
/* the project's name in the header, once its large title has scrolled away */
.bar-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--ink);
  font: 600 15px/1.2 var(--font-head);
  text-overflow: ellipsis;
  white-space: nowrap;
  opacity: 0;
  transform: translateY(4px);
  transition:
    opacity 0.18s ease,
    transform 0.18s var(--ease);
}
.bar-title.on {
  opacity: 1;
  transform: none;
}
.back {
  flex: none;
}
.back,
.step {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 44px;
  height: 40px;
  padding: 0 14px;
  border: 1px solid var(--line-strong);
  border-radius: var(--r-ctl);
  background: color-mix(in srgb, var(--bg) 55%, var(--surface));
  color: var(--ink-2);
  font: 600 14px/1 var(--font-body);
  cursor: pointer;
  transition: border-color 0.25s var(--ease);
}
.step {
  padding: 0;
}
@media (hover: hover) and (pointer: fine) {
  .back:hover,
  .step:hover {
    border-color: color-mix(in srgb, var(--accent) 60%, transparent);
    color: var(--ink);
  }
}
.back:active,
.step:active {
  transform: scale(0.97);
}
/* the title takes initial focus so the scene is announced; it is not a control, so no ring */
h2:focus {
  outline: none;
}

/* ---------- the game, played in place: full screen over everything, coming forward as it opens ---------- */
.player {
  position: fixed;
  inset: 0;
  z-index: 100;
  background: #10262c; /* the game's own loading colour, so its cover follows on without a flash */
  animation: player-in 0.35s var(--ease-out) both;
}
.player iframe {
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
}
@keyframes player-in {
  from {
    opacity: 0;
    transform: scale(0.98);
  }
}
@media (prefers-reduced-motion: reduce) {
  .player {
    animation: fade 0.2s ease both;
  }
}

/* ---------- entering / leaving ---------- */
/* The entrance: the jump through space (0–1.9s, JUMP_IN) arrives at ~1.4s, as the tree starts to grow
   (InspectTree, at 1.2s) and the case study unfolds, then its sections rise one after another. Skipping
   it (any click or key) ends .is-enter: the delays below fall to zero and everything finishes at once. */
.warp {
  position: fixed;
  inset: 0;
  z-index: 0; /* behind the tree and case study: they arrive in front of the destination */
  display: none;
  width: 100vw;
  height: 100dvh;
  pointer-events: none;
}
.is-enter {
  --sheet-at: 1.35s;
  --at: 1.5s; /* the sections' first rise */
}
/* switching project to another branch: the view climbs the trunk, so the case study is carried off
   (a strong ease-in-out, on-screen travel) and the next one rises or sinks into place as the climb
   slows (ease-out) */
.stage,
.sheet {
  z-index: 1;
}
.sheet {
  position: relative;
}
.jump-go .stage,
.jump-go .sheet {
  animation: climb-off 0.45s cubic-bezier(0.77, 0, 0.175, 1) both;
}
.jump-arrive .stage,
.jump-arrive .sheet {
  animation: climb-on 0.65s var(--ease-out) both;
}
/* along the same branch: the case study slides away the way the view travels, and the next comes in
   from the side it is headed */
.kind-glide.jump-go .stage,
.kind-glide.jump-go .sheet {
  animation-name: slide-off;
  animation-duration: 0.4s;
}
.kind-glide.jump-arrive .stage,
.kind-glide.jump-arrive .sheet {
  animation-name: slide-on;
  animation-duration: 0.6s;
}
@keyframes slide-off {
  to {
    opacity: 0;
    transform: translateX(calc(var(--dir) * -7%));
    filter: blur(5px);
  }
}
@keyframes slide-on {
  from {
    opacity: 0;
    transform: translateX(calc(var(--dir) * 7%));
    filter: blur(5px);
  }
}
/* (the climb's keyframes: to another branch, the view travels the trunk, so the case study is carried
   off upward (going down the tree) or downward, and the next rises (or sinks) into place) */
@keyframes climb-off {
  to {
    opacity: 0;
    transform: translateY(calc(var(--dir) * -9%)) scale(0.97);
    filter: blur(5px);
  }
}
@keyframes climb-on {
  from {
    opacity: 0;
    transform: translateY(calc(var(--dir) * 9%)) scale(0.97);
    filter: blur(5px);
  }
}
/* back to the portfolio: the scene dwindles into the distance as the view pulls out */
.is-leave.going-back .stage,
.is-leave.going-back .sheet {
  animation: recede 0.5s cubic-bezier(0.77, 0, 0.175, 1) both;
}
@keyframes recede {
  to {
    opacity: 0;
    transform: scale(0.55);
    filter: blur(4px);
  }
}
.is-enter .sheet {
  animation: unfold 0.8s var(--ease-out) var(--sheet-at) both;
}
.is-leave .sheet {
  animation: fold 0.22s ease-in both;
}
.simple.is-enter .sheet {
  animation: fade 0.25s both;
}
@keyframes unfold {
  from {
    opacity: 0;
    transform: translateY(28px) scale(0.97);
  }
}
@keyframes fold {
  to {
    opacity: 0;
    transform: translateY(10px) scale(0.985);
  }
}
@keyframes fade {
  from {
    opacity: 0;
  }
}
.swap-enter-active,
.swap-leave-active {
  transition: opacity 0.18s var(--ease);
}
.swap-enter-from,
.swap-leave-to {
  opacity: 0;
}
/* a newly shown project's sections rise in, a beat apart (decorative: never holds up a click); on the
   entrance they wait for the case study to unfold (--at) */
.inner > * {
  animation: rise 0.5s var(--ease-out) var(--at, 0s) both;
}
.inner > :nth-child(2) { animation-delay: calc(var(--at, 0s) + 50ms); }
.inner > :nth-child(3) { animation-delay: calc(var(--at, 0s) + 100ms); }
.inner > :nth-child(4) { animation-delay: calc(var(--at, 0s) + 150ms); }
.inner > :nth-child(n + 5) { animation-delay: calc(var(--at, 0s) + 200ms); }
@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
}
.simple .inner > * {
  animation: none;
}
@media (prefers-reduced-motion: reduce) {
  .inner > * {
    animation: none;
  }
}
.ghost {
  pointer-events: none;
  will-change: transform, opacity;
}

/* ---------- compact layout: tablets, phones and short windows (no room for the ring) ----------
   The tree gives way to a row of project buttons above the case study, and the scene scrolls as one
   page instead of a nested panel. Must match `compact` in the script. */
.picker {
  border-bottom: 1px solid var(--line);
}
.picker ul {
  display: flex;
  gap: 6px;
  margin: 0;
  padding: 10px clamp(14px, 3vw, 24px);
  overflow-x: auto;
  list-style: none;
  scrollbar-width: thin;
}
/* the branches: plain text tabs with their counts, the active one underlined in gold */
.pk-branches {
  padding-bottom: 0 !important;
}
.picker .pk-branches button {
  position: relative;
  height: 40px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--r-ctl);
  background: none;
  gap: 6px;
}
.picker .pk-branches button[aria-current='true']::after {
  content: '';
  position: absolute;
  left: 10px;
  right: 10px;
  bottom: 4px;
  height: 2px;
  border-radius: 1px;
  background: var(--accent);
}
.picker .pk-branches button[aria-current='true'] {
  border: 0;
}
.picker button {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 12px 0 6px;
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  background: color-mix(in srgb, var(--bg) 55%, var(--surface));
  color: var(--ink-2);
  font: 500 13.5px/1 var(--font-body);
  white-space: nowrap;
  cursor: pointer;
  transition:
    color 0.2s ease,
    border-color 0.2s ease;
}
@media (hover: hover) and (pointer: fine) {
  .picker button:hover {
    color: var(--ink);
  }
}
.picker button[aria-current='true'] {
  border-color: var(--accent);
  color: var(--ink);
}
.p-sym {
  width: 28px;
  height: 28px;
}
@media (max-width: 999px), (max-height: 519px) {
  .inspect {
    display: block;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 12px;
  }
  .stage {
    display: none;
  }
  /* the map: the explorer over the whole screen, under its own header */
  .inspect.mapping,
  .inspect.map-out {
    overflow: hidden;
  }
  .mapping .stage,
  .map-out .stage {
    display: block;
    position: fixed;
    inset: 64px 10px 0;
    z-index: 20;
    animation: map-in 0.42s var(--ease-out) both;
  }
  .map-bar {
    position: fixed;
    inset: 0 0 auto;
    z-index: 21;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    height: 64px;
    padding: 0 clamp(14px, 3vw, 24px);
    animation: map-bar-in 0.3s var(--ease-out) both;
  }
  /* everything behind the map dims to deep space, so the tree reads on its own */
  .mapping::before,
  .map-out::before {
    content: '';
    position: fixed;
    inset: 0;
    z-index: 19;
    background: radial-gradient(120% 70% at 50% 45%, color-mix(in srgb, var(--atmos) 30%, transparent), transparent 70%), color-mix(in srgb, var(--bg) 86%, transparent);
    -webkit-backdrop-filter: blur(6px);
    backdrop-filter: blur(6px);
    animation: map-fade 0.3s ease both;
  }
  .map-out .stage {
    animation: map-out 0.24s var(--ease-out) both;
  }
  .map-out .map-bar,
  .map-out::before {
    animation: map-fade-out 0.24s ease both;
  }
  /* the case study sinks back like a sheet under the map, and rises again with the chosen project */
  .sheet {
    transition:
      transform 0.42s var(--ease-out),
      opacity 0.3s ease;
  }
  .mapping .sheet {
    transform: translateY(28px) scale(0.94);
    opacity: 0.4;
  }
  .simple .stage,
  .simple .map-bar,
  .simple::before,
  .simple .sheet {
    animation: none;
    transition: none;
  }
}
@keyframes map-in {
  from {
    opacity: 0;
    transform: scale(1.06);
  }
}
@keyframes map-out {
  to {
    opacity: 0;
    transform: scale(1.04);
  }
}
@keyframes map-bar-in {
  from {
    opacity: 0;
    transform: translateY(-8px);
  }
}
@keyframes map-fade {
  from {
    opacity: 0;
  }
}
@keyframes map-fade-out {
  to {
    opacity: 0;
  }
}
.map-title {
  display: grid;
  gap: 2px;
  margin: 0;
  color: var(--ink-2);
  font-size: 13px;
}
.map-eyebrow {
  color: var(--accent);
  font: 600 15px/1.2 var(--font-head);
}
/* the picker's first row: the map button stays put while the branches scroll beside it */
.pk-row {
  display: flex;
  align-items: center;
  padding-left: clamp(14px, 3vw, 24px);
}
.pk-row .pk-branches {
  flex: 1;
  min-width: 0;
  padding-left: 8px;
}
.picker .pk-map {
  flex: none;
  gap: 7px;
  height: 36px;
  padding: 0 14px 0 10px;
  border-color: color-mix(in srgb, var(--glow-trunk) 45%, var(--line-strong));
  background:
    radial-gradient(120% 120% at 20% 50%, color-mix(in srgb, var(--glow-trunk) 16%, transparent), transparent 70%),
    color-mix(in srgb, var(--bg) 55%, var(--surface));
  color: var(--ink);
  transition: transform 0.14s var(--ease-out);
}
.pk-map svg {
  color: var(--glow-trunk);
}
.picker .pk-map:active {
  transform: scale(0.96);
}
@media (max-width: 999px), (max-height: 519px) {
  .sheet {
    width: min(100%, 820px);
    margin: 0 auto;
    overflow: visible;
  }
  .bar {
    border-radius: var(--r-card) var(--r-card) 0 0;
  }
}
@media (max-width: 600px) {
  .inspect {
    padding: 0;
  }
  .sheet {
    border-width: 0;
    border-radius: 0;
  }
  .back {
    padding: 0 10px;
  }
}

/* ---------- case study content ---------- */
.caption {
  margin: 8px 0 0;
  color: var(--ink-2);
  font-size: 13px;
  line-height: 1.5;
}
.media-note {
  color: var(--ink-3);
}
.zoom {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  background: none;
  cursor: zoom-in;
}
.zoom-hint {
  position: absolute;
  right: 10px;
  bottom: 10px;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: var(--r-ctl);
  background: rgba(3, 7, 18, 0.72);
  color: var(--ink);
  opacity: 0.8;
  transition: opacity 0.2s ease;
}
.zoom:focus-visible .zoom-hint {
  opacity: 1;
}
@media (hover: hover) and (pointer: fine) {
  .zoom:hover .zoom-hint {
    opacity: 1;
  }
}
.zoom:focus-visible {
  outline-offset: -3px;
}
.limit {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 12px 0 0;
  color: var(--ink-2);
  font-size: 14px;
  line-height: 1.5;
}
.limit svg {
  flex: none;
  margin-top: 3px;
  color: var(--glow-spark);
}
.banner {
  height: 170px;
}
.media {
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border: 1px solid var(--line-strong);
  border-radius: 12px;
  background: var(--bg);
  box-shadow:
    0 1px 0 0 color-mix(in srgb, #fff 4%, transparent) inset,
    0 28px 56px -30px rgba(0, 0, 0, 0.95);
}
.media video,
.media img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
/* No time readout in the video's own controls: the reels are short. */
.media video::-webkit-media-controls-current-time-display,
.media video::-webkit-media-controls-time-remaining-display {
  display: none;
}
/* scrolling rows fade at the edge with more items beyond it (edgeCue) */
.cue-r {
  -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 40px), transparent);
  mask-image: linear-gradient(to right, #000 calc(100% - 40px), transparent);
}
.cue-l {
  -webkit-mask-image: linear-gradient(to right, transparent, #000 40px);
  mask-image: linear-gradient(to right, transparent, #000 40px);
}
.cue-l.cue-r {
  -webkit-mask-image: linear-gradient(to right, transparent, #000 40px, #000 calc(100% - 40px), transparent);
  mask-image: linear-gradient(to right, transparent, #000 40px, #000 calc(100% - 40px), transparent);
}
.thumbs {
  display: flex;
  gap: 8px;
  padding: 12px 0 10px; /* room under the thumbnails for a mouse's scrollbar */
  overflow-x: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--line-strong) transparent;
}
/* touch: a swipe scrolls the row and its fading edge shows there is more, so no scrollbar hugs the
   thumbnails (or the project rows) */
@media (pointer: coarse) {
  .thumbs,
  .picker ul {
    scrollbar-width: none;
  }
  .thumbs::-webkit-scrollbar,
  .picker ul::-webkit-scrollbar {
    display: none;
  }
}
.thumbs button {
  position: relative;
  flex: none;
  width: 96px;
  aspect-ratio: 16 / 10;
  padding: 0;
  border: 1px solid var(--line-strong);
  border-radius: 8px;
  overflow: hidden;
  background: var(--surface-2);
  cursor: pointer;
  opacity: 0.7;
  transition:
    opacity 0.25s var(--ease),
    border-color 0.25s var(--ease);
}
.thumbs button[aria-pressed='true'] {
  border-color: var(--accent);
  opacity: 1;
}
@media (hover: hover) and (pointer: fine) {
  .thumbs button:hover {
    border-color: var(--accent);
    opacity: 1;
  }
}
.thumbs img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
/* the video thumbnail: a play badge with its own label, unlike the screenshots */
.play {
  position: absolute;
  left: 5px;
  bottom: 5px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 6px 3px 5px;
  border-radius: 4px;
  background: rgba(3, 7, 18, 0.8);
  color: #fff;
  font: 600 11px/1 var(--font-body);
}
.intro {
  padding: 24px clamp(20px, 4vw, 40px) 26px;
}
.inner {
  padding-bottom: 24px;
}
/* One section of the case study: a line above it, its heading, its content */
.part {
  margin: 0 clamp(20px, 4vw, 40px);
  padding: 26px 0 30px;
  border-top: 1px solid var(--line-strong);
}
.banner + .part {
  border-top: 0; /* the banner's own edge is the line */
}
.part-title {
  margin: 0 0 14px;
  color: var(--ink);
  font-size: 20px;
  line-height: 1.3;
}
.say {
  max-width: 68ch;
  margin: 0;
  color: var(--ink-2);
  font-size: 15.5px;
}
/* Facts, not controls: plain words with a small gold mark each, as in the hero's stack. No box, so
   nothing invites a tap. */
.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
  margin: 0;
  padding: 0;
  list-style: none;
  color: var(--ink-2);
  font-size: 15px;
  line-height: 1.4;
}
.tags li::before {
  content: '';
  display: inline-block;
  width: 5px;
  height: 5px;
  margin-right: 8px;
  border-radius: 1px;
  background: var(--accent-muted);
  vertical-align: 2px;
}
/* A featured moment: a quiet card in the case study's own palette; the steps first, the screenshot
   after, the technical account behind a disclosure. */
.demo {
  margin: 0 clamp(20px, 4vw, 40px) 30px;
  padding: 18px 20px 20px;
  border-radius: var(--r-card);
  background: color-mix(in srgb, var(--accent) 4%, var(--surface-2));
}
.demo-eyebrow {
  margin: 0 0 4px;
  color: var(--accent);
  font: 500 12.5px/1.4 var(--font-mono);
}
.demo-title {
  margin: 0 0 12px;
  font-size: 18px;
}
/* The parts in the order the work passes through them, down one lit strand. Plain text, no boxes:
   nothing here can be pressed. */
.flow {
  margin: 0 0 26px;
  padding: 0;
  list-style: none;
}
.flow li {
  position: relative;
  display: grid;
  gap: 2px;
  padding: 0 0 18px 28px;
  color: var(--ink-2);
  font-size: 15px;
}
.flow li:last-child {
  padding-bottom: 0;
}
.flow li::before {
  content: '';
  position: absolute;
  left: 2px;
  top: 8px;
  width: 9px;
  height: 9px;
  border: 1.5px solid var(--glow-trunk);
  border-radius: 50%;
}
.flow li:last-child::before {
  border-color: var(--accent);
  background: var(--accent);
}
.flow li:not(:last-child)::after {
  content: '';
  position: absolute;
  left: 6px;
  top: 21px;
  bottom: -5px;
  width: 1px;
  background: color-mix(in srgb, var(--glow-trunk) 55%, transparent);
}
.flow strong,
.details dd strong {
  color: var(--ink);
  font-weight: 600;
}
.demo-steps {
  display: grid;
  gap: 6px;
  margin: 0 0 14px;
  padding-left: 1.3em;
  color: var(--ink-2);
  font-size: 15px;
}
.demo-steps li::marker {
  color: var(--accent-muted);
}
.demo-steps strong {
  color: var(--ink);
  font-weight: 600;
}
.demo-shot {
  display: block;
  width: 100%;
  height: auto;
  border: 1px solid var(--line-strong);
  border-radius: 8px;
}
.demo-more {
  margin-top: 12px;
  color: var(--ink-2);
  font-size: 14.5px;
}
.demo-more summary {
  width: fit-content;
  color: var(--ink);
  font-weight: 500;
  cursor: pointer;
}
.demo-more p {
  margin: 8px 0 0;
}
.demo-try {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  margin-top: 8px;
  color: var(--accent);
  font-size: 14.5px;
  text-underline-offset: 4px;
}
.ext {
  flex: none;
  opacity: 0.8;
}
/* Short desktop windows (a laptop at 150% scaling is about 1280 × 580): a lower preview, the whole
   image letterboxed rather than cropped. Taller windows keep the 16:9 preview. */
@media (min-width: 1000px) and (min-height: 520px) and (max-height: 760px) {
  .media {
    aspect-ratio: auto;
    height: clamp(200px, 40dvh, 300px);
  }
  .thumbs button {
    width: 80px;
  }
}
.meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  margin: 0 0 12px;
  color: var(--ink-3);
  font: 500 13px/1.6 var(--font-mono);
}
.logo {
  width: 24px;
  height: 24px;
  border-radius: 6px;
}
h2 {
  font-size: clamp(30px, 5vw, 40px);
}
.lead {
  margin: 10px 0 0;
  color: var(--ink);
  font-size: 18px;
  line-height: 1.5;
}
.context {
  margin: 8px 0 0;
  color: var(--ink-3);
  font-size: 14.5px;
}
.details {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
  gap: 20px 32px;
  margin: 0;
}
/* the problem in amber, the answer in the tree's teal */
.details dt {
  color: var(--accent);
}
.details div + div dt {
  color: var(--glow-trunk);
}
dt {
  margin-bottom: 6px;
  font: 600 15px/1.3 var(--font-body);
}
dd {
  margin: 0;
  color: var(--ink-2);
  font-size: 15px;
}
.highlights {
  position: relative;
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 2px 0 2px 26px;
  list-style: none;
  color: var(--ink-2);
  font-size: 15px;
}
/* the branch line the highlights hang from */
.highlights::before {
  content: '';
  position: absolute;
  left: 7px;
  top: 10px;
  bottom: 10px;
  width: 1px;
  background: linear-gradient(color-mix(in srgb, var(--glow-trunk) 55%, transparent), color-mix(in srgb, var(--glow-branch) 25%, transparent));
}
.highlights li {
  position: relative;
}
.highlights li::before {
  content: '';
  position: absolute;
  left: -23px;
  top: 0.58em;
  width: 7px;
  height: 7px;
  border: 1.5px solid var(--glow-trunk);
  border-radius: 50%;
  background: var(--surface);
  box-shadow: 0 0 6px color-mix(in srgb, var(--glow-trunk) 45%, transparent);
}
.highlights strong {
  color: var(--ink);
  font-weight: 600;
}
/* Known gaps: hung from the same kind of line as the highlights, in amber (still to grow) */
.gaps {
  position: relative;
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 2px 0 2px 26px;
  list-style: none;
  color: var(--ink-2);
  font-size: 14.5px;
}
.gaps::before {
  content: '';
  position: absolute;
  left: 7px;
  top: 10px;
  bottom: 10px;
  width: 1px;
  background: linear-gradient(color-mix(in srgb, var(--accent-muted) 60%, transparent) 50%, transparent 50%) 0 0 / 1px 6px; /* dashed: not grown yet */
}
.gaps li {
  position: relative;
}
.gaps li::before {
  content: '';
  position: absolute;
  left: -23px;
  top: 0.58em;
  width: 7px;
  height: 7px;
  border: 1.5px dashed var(--accent-muted);
  border-radius: 50%;
  background: var(--surface);
}
/* a label, not a button: no box */
.status {
  color: var(--accent);
  white-space: nowrap;
}
.suite-link,
.app {
  border: 1px solid var(--line-strong);
  background: var(--surface-2);
  color: var(--ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.25s var(--ease),
    transform 0.14s var(--ease-out);
}
.suite-link:active,
.app:active {
  transform: scale(0.98);
}
/* it opens another project: a gold arrow says so */
.go {
  flex: none;
  color: var(--accent);
}
.suite-link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  margin-top: 14px;
  padding: 7px 12px 7px 14px;
  border-radius: var(--r-ctl);
  font-size: 14px;
}
@media (hover: hover) and (pointer: fine) {
  .suite-link:hover,
  .app:hover {
    border-color: color-mix(in srgb, var(--accent) 60%, transparent);
  }
}
.apps {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.app {
  display: grid;
  gap: 4px;
  width: 100%;
  height: 100%;
  position: relative;
  padding: 14px 40px 14px 16px;
  border-radius: var(--r-card);
}
.app .go {
  position: absolute;
  right: 14px;
  top: 50%;
  margin-top: -8px;
}
.app-title {
  font: 600 17px/1.3 var(--font-head);
}
.app-line {
  color: var(--ink-2);
  font-size: 14.5px;
}
.app-status {
  margin-top: 4px;
  color: var(--ink-3);
  font-size: 13px;
}
.story p {
  margin: 0 0 10px;
  color: var(--ink-2);
  font-size: 15px;
}
.story h4 {
  margin: 14px 0 4px;
  font-size: 15px;
}
.links {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.main-link {
  margin-top: 18px;
}
/* the buttons read as buttons: bright label, gold icon, a lifted fill */
.links .btn {
  min-height: 46px;
  border-color: color-mix(in srgb, var(--accent) 38%, var(--line-strong));
  background: var(--surface-2);
  color: var(--ink);
}
.links .btn--primary {
  background: color-mix(in srgb, var(--accent) 12%, var(--surface));
  color: var(--accent);
}
.links .ext {
  color: var(--accent);
  opacity: 1;
}

/* ---------- screenshot viewer ---------- */
.viewer {
  width: min(96vw, 1400px);
  max-width: none;
  max-height: 96dvh;
  padding: 12px;
  border: 1px solid var(--line-strong);
  border-radius: var(--r-card);
  background: var(--bg);
  color: var(--ink);
}
.viewer::backdrop {
  background: rgba(3, 7, 18, 0.86);
}
.viewer figure {
  margin: 0;
}
.viewer img {
  display: block;
  width: 100%;
  max-height: calc(96dvh - 110px);
  object-fit: contain;
}
.viewer figcaption {
  margin-top: 10px;
  color: var(--ink-2);
  font-size: 13.5px;
}
.v-controls {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
  margin-top: 10px;
}
@media (prefers-reduced-motion: reduce) {
  .is-enter .sheet,
  .is-leave .sheet {
    animation: fade 0.2s both;
  }
}
</style>
