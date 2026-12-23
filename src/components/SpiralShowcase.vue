<script setup>
import { ref, shallowRef, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { featuredProjects as projects, kindOf } from '../content/projects.js'
import { motion as cfg } from '../content/motion.js'
import { motionOn, prefersReduced, openProject, heroVisible, showProject } from '../state.js'
import { FIBRES, EXIT_ENV, TAU, heroExit, flowDuration, polyLength } from '../tree.js'
import { useWisps } from '../wisps.js'
import ProjectNode from './ProjectNode.vue'
import { later } from '../later.js'

const HeroTree3D = later(() => import('./HeroTree3D.vue'))

/*
 * Model: cards ride a looping track measured in "slots". Slots [0, V) are the visible column
 * (top → bottom); the rest of the track is an off-screen queue, so a card only wraps back to
 * the top while it is invisible. Offset advances with elapsed *running* time only, so pauses,
 * hidden tabs and off-screen periods never make cards jump.
 */
const count = projects.length
const V = cfg.visibleSlots
const P = Math.max(count, V + cfg.hiddenSlots)
const spacing = P / count // spreads small project counts evenly instead of duplicating cards
const mod = (a, n) => ((a % n) + n) % n
const angle = (u) => (u - 0.5) * cfg.turnsPerDescent * TAU // u = 0.5 (mid-height) faces the viewer
const ease = (e) => e * e * (3 - 2 * e)
const rand = (n) => {
  const x = Math.sin(n * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

// Upper tree: a canopy splaying above a narrow glowing waist. Below the waist the fibres settle to
// the trunk radius (zero slope at the stage bottom), where the page-level trunk continues them.
const envelope = (u) => (u < 0.5 ? 0.28 + 0.72 * (1 - 2 * u) ** 1.7 : 0.28 + (EXIT_ENV - 0.28) * ease((u - 0.5) * 2))

// A few floating particles near the trunk (CSS-animated, compositor only).
const sparks = Array.from({ length: 8 }, (_, i) => ({
  left: `${36 + rand(i + 1) * 28}%`,
  top: `${10 + rand(i + 31) * 80}%`,
  '--s': `${1.2 + rand(i + 61) * 1.2}px`,
  '--d': `${10 + rand(i + 91) * 9}s`,
  '--delay': `${-rand(i + 121) * 18}s`,
  '--dx': `${(rand(i + 151) - 0.5) * 40}px`,
}))
const wisps = useWisps(['cyan', 'blue', 'green'])

const stage = ref(null)
const arrows = ref([])
const cards = []
const dims = [] // per-card depth-dimming overlay; cards stay opaque so light never shows through text
const sizes = projects.map(() => ({ w: 0, h: 0, portY: 0 }))
const pos = projects.map(() => ({ x: 0, y: 0, s: 1 })) // card centre + scale from the last render
const box = ref({ W: 1, H: 1 })
const trunk = ref({ fibres: [], forks: [], fade: { y: 0, h: 0 }, core: null })
const tendril = ref(null)
const trunk3d = shallowRef(null) // the canopy's fibres in 3D, drawn by HeroTree3D
const gl3d = ref(true) // false without WebGL: the 2D strands below stay
const hoverId = ref(null)
const focusId = ref(null)
const dragging = ref(false)
const gliding = ref(false) // cards still travelling after a scroll, a flick or an arrow
// No card is held while the cards travel: it would be carried off with its zoom and its branch.
const activeId = computed(() => (dragging.value || gliding.value ? null : (hoverId.value ?? focusId.value)))

// Per-frame state is plain JS, never reactive.
let offset = V / 2 // first project starts front and centre
let speed = 0
let nudge = 0
let raf = 0
let last = 0
let geo = null
const boost = projects.map(() => 0) // 0 → 1 while a card is hovered/focused (lifts opacity + z)
const written = projects.map(() => ({}))
const writtenDim = projects.map(() => ({}))

const running = () => motionOn.value && activeId.value == null && !openProject.value && !dragging.value

function frame(now) {
  raf = 0
  const dt = last ? Math.min(now - last, 50) / 1000 : 0
  last = now
  let busy = false

  if (running()) {
    speed = Math.min(1, speed + dt / cfg.resumeRampSeconds)
    offset += (dt * speed * V) / cfg.traversalSeconds
    busy = true
  } else speed = 0 // freeze exactly where we are

  if (nudge) {
    const step = Math.abs(nudge) < 0.002 ? nudge : nudge * (1 - Math.exp(-dt * 6))
    offset += step
    nudge -= step
    busy = true
  }
  if (!nudge) gliding.value = false
  offset = mod(offset, P)

  const k = 1 - Math.exp(-dt / 0.09) // ≈300 ms settle, no overshoot
  for (let i = 0; i < count; i++) {
    const target = projects[i].id === activeId.value ? 1 : 0
    if (boost[i] === target) continue
    boost[i] += (target - boost[i]) * k
    if (Math.abs(target - boost[i]) < 0.004) boost[i] = target
    busy = true
  }

  render()
  if (busy) schedule()
}

function schedule() {
  if (!raf && heroVisible.value && !document.hidden) raf = requestAnimationFrame(frame)
}
function glide(by) {
  nudge += by
  gliding.value = true
  kick()
}
function kick() {
  if (!raf) last = 0 // first frame after any idle period gets dt = 0: no time jump
  schedule()
}
function stop() {
  cancelAnimationFrame(raf)
  raf = 0
}

function render() {
  if (!geo) return
  const { cx, top, span, R } = geo
  const { minScale, maxScale, minOpacity } = cfg.depth
  // At rest (paused, held, reduced motion) cards sit on whole pixels, so their text isn't resampled;
  // while moving they keep sub-pixel positions for smooth motion.
  const px = !speed && !nudge ? (v) => Math.round(v).toFixed(2) : (v) => v.toFixed(2)
  for (let i = 0; i < count; i++) {
    const el = cards[i]
    if (!el) continue
    const { w, h } = sizes[i]
    const u = mod(offset - i * spacing, P) / V // 0 top → 1 bottom; > 1 = waiting off-screen
    const t = Math.min(u, 1)
    const edge = u >= 1 ? 0 : Math.min(1, u / cfg.fadeEdge, (1 - u) / cfg.fadeEdge)
    const a = angle(t)
    const depth = Math.cos(a) // 1 = nearest the viewer, -1 = behind the trunk
    const near = (depth + 1) / 2
    const b = boost[i]
    const fade = ease(edge)
    // Translucent only while fading in/out at the ends. A held card is lifted out of that fade, but never
    // at the very ends: a card waiting off-screen stays hidden.
    const opacity = fade + (1 - fade) * b * Math.min(1, edge * 4)
    const dim = (1 - near) * (1 - minOpacity) * (1 - b) // rear cards darken, but stay solid
    const scale = minScale + (maxScale - minScale) * near
    const x = cx + Math.sin(a) * R
    const y = top + t * span
    pos[i].x = x
    pos[i].y = y
    pos[i].s = scale
    // Cards turn with the orbit: the edge nearer the trunk comes forward as a card swings out to a
    // side (a gentle yaw, never edge-on); a hovered / focused card squares up to the viewer.
    const yaw = Math.sin(a) * cfg.cardYaw * (1 - b)
    apply(el, written[i], {
      transform: `translate3d(${px(x - w / 2)}px,${px(y - h / 2)}px,0) scale(${scale.toFixed(4)}) perspective(900px) rotateY(${yaw.toFixed(2)}deg)`,
      opacity: opacity.toFixed(3),
      visibility: opacity > 0.01 ? 'visible' : 'hidden',
      // Cards spiral around the trunk (z 5): the far half of the orbit passes behind its light, the near
      // half in front; nearer cards stack above farther ones, and a hovered/focused card comes to the front.
      zIndex: b > 0.01 ? 40 : depth < -0.2 ? 1 + Math.round(near * 3) : 6 + Math.round(near * 20),
    })
    if (dims[i]) apply(dims[i], writtenDim[i], { opacity: dim.toFixed(3) })
  }
}
function apply(el, prev, next) {
  for (const key in next) if (prev[key] !== next[key]) el.style[key] = prev[key] = next[key]
}

// Measurements are cached here and only refreshed by the ResizeObserver (stage + every card).
const sideArrows = matchMedia('(min-width: 861px)')

function measure() {
  const el = stage.value
  const W = el.clientWidth
  const H = el.clientHeight
  cards.forEach((c, i) => {
    if (!c) return
    const port = c.querySelector('.port')
    sizes[i] = { w: c.offsetWidth, h: c.offsetHeight, portY: port?.offsetTop ?? 24 }
    dims[i] = c.querySelector('.oc-dim')
  })
  const w = Math.max(...sizes.map((s) => s.w))
  const h = Math.max(...sizes.map((s) => s.h))
  const grow = cfg.depth.maxScale * cfg.hoverScale // leave room so a zoomed card is never clipped
  // ...and keep the whole moving/zoomed envelope clear of the side arrows
  // On small screens the arrows sit below the stage, so the whole width is free for the swing.
  const side = sideArrows.matches ? Math.max(0, ...arrows.value.map((a) => a?.offsetWidth ?? 0)) + 8 : 0
  const R = Math.max(0, Math.min(cfg.orbitWidth / 2, (W - w * grow) / 2 - 8 - side))
  const top = (h * grow) / 2 + 10
  geo = { cx: W / 2, top, span: Math.max(0, H - 2 * top), R }
  box.value = { W, H }
  buildTrunk(W, H, R)
  render()
}

// The light trunk: static fibres (front and back halves drawn at different strengths), a few
// canopy/root forks, and a soft core glow. Rebuilt only on resize.
function buildTrunk(W, H, R) {
  const r = W < 560 ? W * 0.36 : R * cfg.trunk.radius // tiny orbit on phones: size by the stage
  const y0 = 8
  const ySpan = H - y0 // fibres end exactly on the stage's bottom edge, where the page trunk begins
  const n = W < 560 ? Math.min(4, cfg.trunk.strands) : cfg.trunk.strands
  const rate = (cfg.trunk.turns * TAU) / ySpan // twist per px, continued below the hero
  const pt = (f, u) => {
    const a = (u - 0.5) * cfg.trunk.turns * f[1] * TAU + f[2]
    const rad = r * f[0] * envelope(u)
    return [W / 2 + Math.sin(a) * rad, y0 + u * ySpan, Math.cos(a), Math.cos(a) * rad] // x, y, side, depth (px)
  }
  const flowLen = []
  const fibres = FIBRES.slice(0, n).map((f, k) => {
    let front = ''
    let back = ''
    let flow = '' // light dashes from the waist area down to the exit (no masks or filters)
    const flowPts = []
    let prevSide = null
    for (let j = 0; j <= 120; j++) {
      const [x, y, depth] = pt(f, j / 120)
      const side = depth >= 0 ? 'f' : 'b'
      const xy = `${x.toFixed(1)} ${y.toFixed(1)}`
      if (j >= 18) {
        flow += `${j > 18 ? 'L' : 'M'}${xy}`
        flowPts.push([x, y])
      }
      // each half starts a new subpath where the fibre crosses to its side
      if (side === 'f') front += `${prevSide === 'f' ? 'L' : 'M'}${xy}`
      else back += `${prevSide === 'b' ? 'L' : 'M'}${xy}`
      prevSide = side
    }
    flowLen[k] = polyLength(flowPts)
    return { front, back, flow, w: f[3], k: f[4] }
  })
  heroExit.value = {
    x: W / 2,
    y: H,
    rho: r * EXIT_ENV,
    rate,
    n,
    thetas: FIBRES.slice(0, n).map((f) => 0.5 * cfg.trunk.turns * f[1] * TAU + f[2]),
    flowLen,
  }
  // the same fibres with their depth, for the 3D canopy (HeroTree3D)
  const fibres3d = FIBRES.slice(0, n).map((f) => ({
    pts: Array.from({ length: 121 }, (_, j) => {
      const [x, y, , z] = pt(f, j / 120)
      // depth eases to the page plane before the stage's last 48px: there the 3D trunk below (another
      // canvas, another perspective centre) crossfades in along the same lines, and only points on the
      // plane land on the same pixel in both
      const u = j / 120
      const u1 = 1 - 48 / ySpan
      const u0 = u1 - 90 / ySpan
      const flat = u <= u0 ? 1 : u >= u1 ? 0 : 1 - ease((u - u0) / (u1 - u0))
      return [x, y, z * flat]
    }),
    w: f[3],
    k: f[4],
  }))
  const forks3d = []
  const forks = [] // canopy only: the bottom continues as the trunk
  FIBRES.slice(0, Math.min(4, n)).forEach((f, k) => {
    for (const [u, up] of [[0.17, -1]]) {
      const [x, y] = pt(f, u)
      const s = k % 2 ? -1 : 1
      const reach = r * (0.32 + k * 0.08)
      forks.push({
        d: `M${x.toFixed(1)} ${y.toFixed(1)} Q${(x + s * reach * 0.3).toFixed(1)} ${(y + up * ySpan * 0.07).toFixed(1)} ${(x + s * reach).toFixed(1)} ${(y + up * ySpan * 0.13).toFixed(1)}`,
        w: f[3] * 0.6,
        k: f[4] * 0.7,
      })
      // in 3D the fork also reaches toward or away from the viewer, alternating
      const z0 = pt(f, u)[3]
      const zs = k % 2 ? -1 : 1
      const q = (t) => {
        const m = 1 - t
        const cxq = x + s * reach * 0.3
        const cyq = y + up * ySpan * 0.07
        const ex = x + s * reach
        const ey = y + up * ySpan * 0.13
        return [m * m * x + 2 * m * t * cxq + t * t * ex, m * m * y + 2 * m * t * cyq + t * t * ey, z0 + zs * reach * 0.6 * t]
      }
      forks3d.push({ pts: Array.from({ length: 13 }, (_, j) => q(j / 12)), w: f[3] * 1.4, k: f[4] * 0.8 })
    }
  })
  trunk3d.value = { W, H, axisX: W / 2, R: Math.max(R, r) * 1.1, fibres: fibres3d, forks: forks3d }
  trunk.value = {
    fibres,
    forks,
    fade: { y: H * 0.1, h: H }, // fades in at the top only; the bottom flows on into the page
    core: { cx: W / 2, cy: H / 2, rx: Math.max(10, r * 0.4), ry: H * 0.26 },
  }
}

// Hover / keyboard focus: grow one light branch from the trunk to the card's connection point.
watch(activeId, (id) => {
  const i = projects.findIndex((p) => p.id === id)
  if (i < 0 || !geo) return (tendril.value = null)
  const { x, y, s } = pos[i]
  const { w, h, portY } = sizes[i]
  const side = x >= geo.cx ? 'left' : 'right'
  // the card zooms from its port, so only the orbit scale moves the port
  const px = x + ((side === 'left' ? 0 : w) - w / 2) * s
  const py = y + (portY - h / 2) * s
  const out = side === 'left' ? -1 : 1 // outward normal of the port's edge
  const tx = geo.cx
  // A front card covers the trunk, so its branch leaves the trunk just above the card instead.
  const covers = Math.abs(x - tx) < (w / 2) * s * cfg.hoverScale
  const ty = covers ? y - (h / 2) * s * cfg.hoverScale - 40 : py + 54
  tendril.value = {
    id,
    port: side,
    d: `M${tx.toFixed(1)} ${ty.toFixed(1)} C${(tx + out * 22).toFixed(1)} ${(ty + (py - ty) * 0.2).toFixed(1)} ${(px + out * 42).toFixed(1)} ${(py + 4).toFixed(1)} ${px.toFixed(1)} ${py.toFixed(1)}`,
  }
})

function step(dir) {
  if (prefersReduced.value) {
    offset = mod(offset + nudge + dir * spacing, P)
    nudge = 0
    render()
  } else {
    glide(dir * spacing)
  }
}

// Hover only for real mice; touch taps open the project instead of leaving a sticky hover.
const onEnter = (e, id) => e.pointerType === 'mouse' && (hoverId.value = id)
const onLeave = (id) => hoverId.value === id && (hoverId.value = null)
// Mouse clicks focus the button too; only keyboard-style focus should hold the zoom.
const onFocusIn = (e, id) => e.target.matches(':focus-visible') && (focusId.value = id)
const onFocusOut = () => (focusId.value = null)

// Scrolling sideways moves the cards along the spiral: drag (mouse or finger) follows the pointer and a
// flick carries on; a trackpad's sideways scroll (or Shift + wheel) glides there. Vertical scrolling stays
// the page's (touch-action: pan-y), and a drag never opens the card it started on.
const DRAG_PX = 140 // px of sideways drag per card
const WHEEL_PX = 160 // px of sideways scroll per card
let drag = null
let swiped = false
function onDown(e) {
  if (e.button > 0) return
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, lt: e.timeStamp, v: 0, on: false }
  swiped = false
}
function onMove(e) {
  if (!drag || e.pointerId !== drag.id) return
  const dx = e.clientX - drag.x
  if (!drag.on) {
    if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - drag.y) * 1.2) return
    drag.on = true
    dragging.value = true
    hoverId.value = null // the card under the pointer lets go of its zoom while the cards move
    stage.value.setPointerCapture(e.pointerId)
    nudge = 0
  }
  const d = e.clientX - drag.lx
  const dt = Math.max(1, e.timeStamp - drag.lt)
  drag.v = drag.v * 0.6 + (d / dt) * 0.4 // px per ms, smoothed
  drag.lx = e.clientX
  drag.lt = e.timeStamp
  offset = mod(offset + (d / DRAG_PX) * spacing, P) // the cards go the way the hand goes
  render()
}
function onUp(e) {
  if (!drag || e.pointerId !== drag.id) return
  const d = drag
  drag = null
  if (!d.on) return
  swiped = true
  dragging.value = false
  // a flick carries on (a quick one about a card further); released at rest, it stays where it was put
  if (!prefersReduced.value && e.timeStamp - d.lt < 80) {
    glide((Math.max(-3, Math.min(3, d.v)) * 180 / DRAG_PX) * spacing)
  }
}
function onClickCapture(e) {
  if (!swiped) return
  swiped = false
  e.preventDefault()
  e.stopPropagation()
}
function onWheel(e) {
  const dx = e.deltaX || (e.shiftKey ? e.deltaY : 0)
  if (!dx || (!e.shiftKey && Math.abs(e.deltaX) <= Math.abs(e.deltaY))) return // vertical: the page scrolls
  e.preventDefault() // sideways: no browser back/forward swipe
  const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? WHEEL_PX : 1
  if (prefersReduced.value) {
    hoverId.value = null // the card moves out from under the pointer: let it go
    offset = mod(offset - ((dx * k) / WHEEL_PX) * spacing, P)
    render()
  } else {
    glide(-((dx * k) / WHEEL_PX) * spacing)
  }
}

const onVisibility = () => (document.hidden ? stop() : kick())
let ro
onMounted(() => {
  ro = new ResizeObserver(measure)
  ro.observe(stage.value)
  stage.value.addEventListener('wheel', onWheel, { passive: false })
  cards.forEach((c) => c && ro.observe(c)) // card heights change when fonts load or text wraps
  document.addEventListener('visibilitychange', onVisibility)
  kick()
})
onBeforeUnmount(() => {
  stop()
  ro.disconnect()
  stage.value?.removeEventListener('wheel', onWheel)
  document.removeEventListener('visibilitychange', onVisibility)
})
watch(heroVisible, (v) => (v ? kick() : stop()))
watch([activeId, motionOn, openProject, dragging], kick)
</script>

<template>
  <section class="showcase" aria-labelledby="showcase-title">
    <h2 id="showcase-title" class="sr-only">Featured projects</h2>
    <div
      ref="stage"
      class="stage"
      :style="{ '--glow': cfg.glowIntensity, '--node-zoom': cfg.hoverScale }"
      :class="{ dragging }"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
      @dragstart.prevent
      @click.capture="onClickCapture"
    >
      <!-- Atmosphere: textured wisps and floating particles. Decorative, never interactive. -->
      <div class="atmos" aria-hidden="true">
        <div v-for="(u, i) in wisps" :key="i" class="wisp anim" :class="`hw${i}`" :style="{ backgroundImage: `url(${u})` }"></div>
        <span v-for="(s, i) in sparks" :key="i" class="float anim" :style="s"></span>
      </div>

      <!-- The tree in 3D (WebGL), between the far and near halves of the orbit. -->
      <HeroTree3D v-if="gl3d" :data="trunk3d" :active="heroVisible" @fail="gl3d = false" />
      <!-- Core glow, the 2D strands (only without WebGL) and the branch to the active card. -->
      <svg class="trunk" :viewBox="`0 0 ${box.W} ${box.H}`" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <filter id="trunk-halo" x="-20%" y="-5%" width="140%" height="110%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
          <filter id="soft-36" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="36" />
          </filter>
          <filter id="core-glow" x="-100%" y="-50%" width="300%" height="200%">
            <feGaussianBlur stdDeviation="22" />
          </filter>
          <mask id="trunk-fade" maskUnits="userSpaceOnUse" x="0" y="0" :width="box.W" :height="box.H">
            <rect x="0" :y="trunk.fade.y" :width="box.W" :height="trunk.fade.h" fill="#fff" filter="url(#soft-36)" />
          </mask>
        </defs>
        <ellipse v-if="trunk.core" class="core" v-bind="trunk.core" filter="url(#core-glow)" />
        <g v-if="!gl3d" mask="url(#trunk-fade)">
          <!-- Same stroke layers as the page trunk (style.css), so the join is invisible. -->
          <g class="fx-back">
            <path v-for="(f, i) in trunk.fibres" :key="i" :d="f.back" :style="{ strokeWidth: f.w, opacity: f.k }" />
          </g>
          <g class="fx-halo">
            <template v-for="(f, i) in trunk.fibres.slice(0, 2)" :key="i">
              <path class="wide" :d="f.front" />
              <path class="near" :d="f.front" />
            </template>
          </g>
          <g class="fx-beam">
            <path v-for="(f, i) in trunk.fibres" :key="i" :d="f.front" :style="{ strokeWidth: f.w, opacity: f.k }" />
            <path v-for="(f, i) in trunk.forks" :key="`f${i}`" class="fork" :d="f.d" :style="{ strokeWidth: f.w, opacity: f.k }" />
          </g>
          <g class="fx-glint">
            <path v-for="(f, i) in trunk.fibres.slice(0, 2)" :key="i" :d="f.front" />
          </g>
        </g>
        <Transition name="tendril">
          <g v-if="tendril" :key="tendril.id" class="tendril">
            <path class="t-halo" :d="tendril.d" filter="url(#trunk-halo)" />
            <path class="t-beam" :d="tendril.d" pathLength="1" />
            <path class="t-pulse" :d="tendril.d" pathLength="1" />
          </g>
        </Transition>
      </svg>
      <!-- Light slowly rising along the main fibres: its own layer with no filters or masks, so the
           per-frame repaint of the moving dashes never re-runs the blurs above. The page trunk
           continues the same dash pattern and timing below the hero. -->
      <svg v-if="!gl3d" class="trunk" :viewBox="`0 0 ${box.W} ${box.H}`" preserveAspectRatio="none" aria-hidden="true">
        <path
          v-for="(f, i) in trunk.fibres.slice(0, 3)"
          :key="i"
          class="flow"
          :d="f.flow"
          :style="{ '--o0': '0px', animationDuration: flowDuration(i) }"
        />
      </svg>

      <ul class="orbit">
        <li
          v-for="(p, i) in projects"
          :key="p.id"
          :ref="(el) => (cards[i] = el)"
          class="orbit-card"
          @pointerenter="onEnter($event, p.id)"
          @pointerleave="onLeave(p.id)"
          @focusin="onFocusIn($event, p.id)"
          @focusout="onFocusOut"
        >
          <ProjectNode
            :project="p"
            id-prefix="hero"
            :lit="activeId === p.id"
            :label="kindOf(p)"
            :port="tendril?.id === p.id ? tendril.port : 'none'"
            @open="showProject(p)"
          >
            <span class="oc-dim" aria-hidden="true"></span>
          </ProjectNode>
        </li>
      </ul>
    </div>

    <!-- Previous / next on either side, outside the moving and zoomed card envelope. -->
    <button :ref="(el) => (arrows[0] = el)" class="side-arrow prev glass" type="button" aria-label="Previous project" @click="step(-1)">
      <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
        <path d="M12.5 4.5L7 10l5.5 5.5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" />
      </svg>
    </button>
    <button :ref="(el) => (arrows[1] = el)" class="side-arrow next glass" type="button" aria-label="Next project" @click="step(1)">
      <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
        <path d="M7.5 4.5L13 10l-5.5 5.5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" />
      </svg>
    </button>
  </section>
</template>

<style scoped>
.showcase {
  position: relative;
  min-width: 0;
}
.stage {
  --card-w: 264px;
  position: relative;
  height: clamp(540px, calc(100svh - 100px), 800px);
  isolation: isolate;
  touch-action: pan-y;
}
.stage.dragging {
  cursor: grabbing;
  user-select: none;
}

/* ---------- atmosphere + light trunk (decorative, never intercepts pointers) ---------- */
.atmos,
.trunk {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
}
.trunk {
  z-index: 5; /* between the far and near halves of the orbit, so cards wind around it */
  width: 100%;
  height: 100%;
  overflow: visible;
}
.hw0 {
  left: 24%;
  top: 20%;
  width: 52%;
  height: 60%;
  opacity: 0.34;
}
.hw1 {
  left: 26%;
  top: 0;
  width: 48%;
  height: 40%;
  opacity: 0.24;
  --dx: -5%;
  --dur: 52s;
}
.hw2 {
  left: 28%;
  top: 60%;
  width: 46%;
  height: 40%;
  opacity: 0.2;
  --dx: 6%;
  --dur: 60s;
}
.core {
  fill: var(--glow-trunk);
  opacity: calc(0.12 * var(--glow));
}
.trunk path {
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.t-halo {
  stroke: var(--glow-branch);
  stroke-width: 7px;
  opacity: 0.35;
}
.t-beam {
  stroke: var(--glow-branch);
  stroke-width: 1.8px;
  stroke-dasharray: 1;
  animation: grow 0.35s var(--ease) both;
}
.t-pulse {
  stroke: var(--glow-spark);
  stroke-width: 3px;
  stroke-dasharray: 0.1 1.2;
  animation: pulse 0.9s 0.25s ease-in-out both;
}
@keyframes grow {
  from {
    stroke-dashoffset: 1;
  }
  to {
    stroke-dashoffset: 0;
  }
}
@keyframes pulse {
  from {
    stroke-dashoffset: 0.1;
  }
  to {
    stroke-dashoffset: -1.1;
  }
}
.tendril-leave-active {
  transition: opacity 0.25s var(--ease);
}
.tendril-leave-to {
  opacity: 0;
}

/* ---------- cards: outer <li> = orbit transform (JS), inner .node = hover zoom (CSS) ---------- */
.orbit {
  position: absolute;
  inset: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}
.orbit-card {
  position: absolute;
  top: 0;
  left: 0;
  width: var(--card-w);
  visibility: hidden;
  will-change: transform, opacity;
}
/* On standard-density screens the hint above makes the browser scale each card's text as a bitmap, so
   cards shown smaller or larger than 1:1 look soft. Without it the cards stay on their own layers (3D
   translate) and are re-rasterised at their true scale. High-density screens keep the hint: the bitmap
   scaling is invisible there and phones need the cheaper path. */
@media (max-resolution: 1.49dppx) {
  .orbit-card {
    will-change: auto;
  }
}
.oc-dim {
  position: absolute;
  inset: -1px;
  border-radius: inherit;
  background: var(--bg);
  opacity: 0;
  pointer-events: none;
  will-change: opacity;
}

.side-arrow {
  position: absolute;
  top: 50%;
  z-index: 50;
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
    border-color 0.3s var(--ease),
    box-shadow 0.3s var(--ease),
    color 0.3s var(--ease),
    scale 0.14s var(--ease-out);
}
.prev {
  left: 0;
}
.next {
  right: 0;
}
@media (hover: hover) and (pointer: fine) {
  .side-arrow:hover {
    border-color: color-mix(in srgb, var(--accent) 60%, transparent);
    color: var(--accent);
  }
}
.side-arrow:focus-visible {
  border-color: color-mix(in srgb, var(--accent) 60%, transparent);
  color: var(--accent);
}
/* scale, not transform: the arrows' own translate (centring) stays untouched */
.side-arrow:active {
  scale: 0.96;
}
.side-arrow:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
}

@media (max-width: 860px) {
  .showcase {
    padding-bottom: 64px; /* room for the arrows below the stage */
  }
  .stage {
    --card-w: 184px;
    height: 600px;
  }
  /* Previous / next move under the stage, freeing the full width for the cards' left-right swing. */
  .side-arrow {
    top: auto;
    bottom: 4px;
    transform: none;
  }
  .prev {
    left: calc(50% - 56px);
  }
  .next {
    right: calc(50% - 56px);
  }
  .float:nth-of-type(n + 6),
  .hw2 {
    display: none;
  }
}
</style>
