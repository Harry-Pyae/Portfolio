<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import * as THREE from 'three'
import { branches } from '../content/projects.js'
import { motionOn, prefersReduced } from '../state.js'
import { FIBRES, ease } from '../tree.js'
import { glow, taperedTube, renderer as makeRenderer, windowCamera, COLORS } from '../glow3d.js'
import { hangLayout, BUD } from '../hang.js'

// The project view's explorer: the portfolio's tree in miniature, drawn in the same light as the page's
// tree (WebGL; an SVG outline without it). One limb per branch, each project a bud hanging from its limb.
// Only the shown project's branch names its projects; elsewhere a bud names itself on hover, focus or a held touch.
// Geometry in hang.js; this scales it to its column (two-sided when there is room) or, on phones
// (`scroll`), fits the width and scrolls.
// `grow`: the tree grows in (the entrance): the trunk rises, limbs reach out as it passes them, and each
// project drops onto its thread and swings to rest. Picking a project gives it a small swing.
const props = defineProps({
  current: { type: String, default: null },
  branch: { type: String, default: null },
  grow: { type: Boolean, default: false },
  delay: { type: Number, default: 0 }, // seconds after `grow` before the tree starts growing
  scroll: { type: Boolean, default: false },
})
const emit = defineEmits(['pick', 'branch'])

const both = { 2: hangLayout(branches, 2), 1: hangLayout(branches, 1) }
const box = ref(null)
const canvas = ref(null)
const sides = ref(2)
const k = ref(1)
const at = ref([0, 0])
const glOk = ref(true)
const L = computed(() => both[sides.value])

function fit() {
  const el = box.value
  if (!el?.clientWidth) return // hidden (compact layout, map closed)
  const w = el.clientWidth
  const h = el.clientHeight
  const kOf = (n) => Math.min(1.25, w / both[n].W, h / both[n].H)
  // a narrow column takes the one-sided tree only when it is clearly larger that way
  const was = sides.value
  sides.value = props.scroll || kOf(1) > kOf(2) * 1.15 ? 1 : 2
  const l = both[sides.value]
  const kw = props.scroll ? Math.min(1, w / l.W) : kOf(sides.value)
  const sized = kw !== k.value || was !== sides.value
  k.value = kw
  at.value = [(w - l.W * k.value) / 2, props.scroll ? 0 : Math.max(0, (h - l.H * k.value) / 2)]
  if (sized || !scene) build()
}
defineExpose({ fit })

// growth timings (seconds): each limb starts as the trunk passes its junction, its projects drop in
// after it. PACE plays the whole growth at that fraction of the times written here.
const PACE = 0.5
const s = (t) => `${(t * PACE).toFixed(2)}s`
const limbAt = (l) => 0.35 + 0.55 * (1 - l.y0 / L.value.H)
const hangAt = (l, o) => (o.p.id === props.current ? Math.min(0.75, limbAt(l) + 0.3) : limbAt(l) + 0.3 + o.j * 0.06)

// ---------- the wood, in 3D light ----------
let gl = null
let scene = null
let disposables = []
let allU = []
let growU = [] // [uniforms, delay, duration]
let limbU = {} // branch name → uniforms (lit when it is the shown project's branch)
let raf = 0
let last = 0
let lastDraw = 0
let time = 0
let grewAt = -1
let visible = false
const view = windowCamera(30)

function build() {
  if (!gl) return
  const l = L.value
  for (const d of disposables) d.dispose()
  disposables = []
  allU = []
  growU = []
  limbU = {}
  scene = new THREE.Scene()
  const V = (x, y, z = 0) => new THREE.Vector3(x, -y, z)
  const add = (geo, o, delay, dur) => {
    const { material, u } = glow({ range: 120, min: 0.45, ...o })
    disposables.push(geo, material)
    allU.push(u)
    scene.add(new THREE.Mesh(geo, material))
    if (delay != null) growU.push([u, delay, dur])
    return u
  }
  // the trunk: a few fibres wound round its line, wider at the foot, with a soft halo
  const [a, b, c, d] = l.tc.map(([x, y]) => V(x, y))
  const line = new THREE.CubicBezierCurve3(a, b, c, d)
  FIBRES.slice(0, 4).forEach((f, i) => {
    const pts = []
    for (let j = 0; j <= 80; j++) {
      const t = j / 80
      const p = line.getPointAt(t)
      const r = (13 - 9 * t) * f[0]
      const th = f[2] + f[1] * t * 9
      pts.push(new THREE.Vector3(p.x + Math.sin(th) * r, p.y, Math.cos(th) * r))
    }
    const curve = new THREE.CatmullRomCurve3(pts)
    add(new THREE.TubeGeometry(curve, 120, f[3] * 0.5, 5), { color: COLORS.trunk, alpha: Math.min(1, f[4] * 1.1), len: curve.getLength(), flow: i < 2 ? 1 : 0 }, 0.15, 1)
  })
  add(taperedTube(line, 60, 6, (t) => 15 - 10 * t), { color: COLORS.trunk, alpha: 0.05 }, 0.15, 1)
  // roots
  for (const q of l.rq) {
    const curve = new THREE.QuadraticBezierCurve3(...q.map(([x, y]) => V(x, y)))
    add(taperedTube(curve, 16, 5, (t) => 2.4 - 2 * t), { color: COLORS.trunk, alpha: 0.6 }, 0.2, 0.8)
  }
  // limbs, thick where they leave the trunk, and two twigs at each tip
  for (const lb of l.limbs) {
    const delay = limbAt(lb)
    const [p0, p1, p2] = lb.q.map(([x, y]) => V(x, y))
    const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2)
    const us = [
      add(taperedTube(curve, 32, 5, (t) => 3.2 - 2.4 * t), { color: COLORS.branch, alpha: 0.8, len: curve.getLength(), flow: -1 }, delay, 0.6),
      add(taperedTube(curve, 32, 5, (t) => 7 - 4 * t), { color: COLORS.branch, alpha: 0.05 }, delay, 0.6),
    ]
    for (const [tAt, up, out] of [[0.82, -16, 14], [0.96, -8, 22]]) {
      const p = curve.getPointAt(tAt)
      const tw = new THREE.QuadraticBezierCurve3(p, p.clone().add(V(lb.s * out * 0.5, up * 0.3)), p.clone().add(V(lb.s * out, up)))
      const u = add(taperedTube(tw, 8, 4, (t) => 1.2 - 0.9 * t), { color: COLORS.branch, alpha: 0.55 }, delay + 0.45, 0.4)
      u.uSway.value = 1.5
      u.uSeed.value = p.y * 0.1 + tAt
      us.push(u)
    }
    limbU[lb.name] = us
  }
  setLit()
  setGrow()
  draw()
}
function setGrow() {
  const t = props.grow && grewAt >= 0 ? (time - grewAt) / PACE : 99
  for (const [u, delay, dur] of growU) u.uGrow.value = ease(Math.min(1, Math.max(0, (t - delay) / dur)))
}
function setLit() {
  for (const [name, us] of Object.entries(limbU)) for (const u of us) u.uLit.value = name === props.branch ? 0.6 : 0
}
function draw() {
  if (!gl || !scene) return
  const l = L.value
  const px = Math.min(2, devicePixelRatio * k.value)
  if (gl.getPixelRatio() !== px) gl.setPixelRatio(px)
  const sz = gl.getSize(new THREE.Vector2())
  if (sz.x !== l.W || sz.y !== l.H) {
    gl.setSize(l.W, l.H, false)
    view.set(l.W, l.H)
  }
  for (const u of allU) u.uTime.value = time
  gl.render(scene, view.cam)
}
function kick() {
  if (!raf && visible) {
    last = 0
    raf = requestAnimationFrame(frame)
  }
}
function frame(t) {
  raf = 0
  const dt = last ? Math.min(t - last, 50) / 1000 : 0
  last = t
  const moving = motionOn.value && !prefersReduced.value
  if (moving || props.grow) time += dt
  const growing = props.grow && grewAt >= 0 && time - grewAt < 2.5 * PACE // (negative while it waits)
  if (growing) setGrow()
  // 30 fps at most: the light runs along the wood while motion is on
  if (t - lastDraw >= 1000 / 30 - 2) {
    draw()
    lastDraw = t
  }
  if (moving || growing) raf = requestAnimationFrame(frame)
}
watch(
  () => props.grow,
  (g) => {
    grewAt = g ? time + props.delay : -1
    setGrow()
    draw()
    kick()
  },
)
watch(() => props.branch, () => (setLit(), draw()))
watch([motionOn, prefersReduced], kick)

let ro
let io
onMounted(() => {
  gl = makeRenderer(canvas.value)
  if (!gl) glOk.value = false
  ro = new ResizeObserver(fit)
  ro.observe(box.value)
  io = new IntersectionObserver(([e]) => ((visible = e.isIntersecting), visible ? kick() : (cancelAnimationFrame(raf), (raf = 0))))
  io.observe(box.value)
})
onBeforeUnmount(() => {
  ro.disconnect()
  io.disconnect()
  cancelAnimationFrame(raf)
  for (const d of disposables) d.dispose()
  gl?.dispose()
})
watch(() => props.scroll, fit, { flush: 'post' })

// a selection swings its project briefly (not during the entrance, not with motion paused or reduced)
const nudged = ref(null)
let nudgeTimer = 0
watch(
  () => props.current,
  (id, old) => {
    if (!old || props.grow || !motionOn.value || prefersReduced.value) return
    nudged.value = id
    clearTimeout(nudgeTimer)
    nudgeTimer = setTimeout(() => (nudged.value = null), 1000)
  },
)

// Touch has no hover: holding a bud shows its name (the tap that would open it is let go of without opening),
// and the name stays a moment after the finger lifts so it can be read.
const held = ref(null)
let holdTimer = 0
let hideTimer = 0
let swallow = false
function press(e, id) {
  if (e.pointerType === 'mouse') return
  clearTimeout(holdTimer)
  swallow = false
  holdTimer = setTimeout(() => {
    clearTimeout(hideTimer)
    held.value = id
    swallow = true
  }, 380)
}
function release() {
  clearTimeout(holdTimer)
  if (held.value) hideTimer = setTimeout(() => (held.value = null), 1400)
}
function choose(e, p) {
  if (swallow) {
    swallow = false
    return e.preventDefault()
  }
  emit('pick', p)
}
onBeforeUnmount(() => (clearTimeout(holdTimer), clearTimeout(hideTimer)))
</script>

<template>
  <div ref="box" class="tree-box" :class="{ grow, scroll }" :style="{ '--grow-at': `${delay}s` }">
    <div class="sizer" :style="{ height: scroll ? `${L.H * k}px` : '100%' }">
      <div class="world" :style="{ width: `${L.W}px`, height: `${L.H}px`, transform: `translate(${at[0]}px, ${at[1]}px) scale(${k})` }">
        <canvas ref="canvas" class="gl" :style="{ width: `${L.W}px`, height: `${L.H}px` }" aria-hidden="true"></canvas>
        <svg v-if="!glOk" class="wood" :width="L.W" :height="L.H" aria-hidden="true">
          <path class="roots" :d="L.roots" pathLength="1" />
          <path class="trunk" :d="L.trunk" pathLength="1" />
          <path v-for="l in L.limbs" :key="l.name" class="limb" :class="{ on: l.name === branch }" :d="l.d" pathLength="1" :style="{ '--d': s(limbAt(l)) }" />
        </svg>
        <ul class="limbs" aria-label="Branches">
          <li v-for="l in L.limbs" :key="l.name" :class="[l.s < 0 ? 'left' : 'right', { here: l.name === branch }]">
            <button
              type="button"
              class="limb-name"
              :class="{ on: l.name === branch }"
              :style="{ top: `${l.y}px`, [l.s < 0 ? 'right' : 'left']: `${l.s < 0 ? L.W - l.label.x : l.label.x}px`, '--d': s(limbAt(l) + 0.15) }"
              :aria-current="l.name === branch ? 'true' : null"
              @click="emit('branch', l.name)"
            >
              {{ l.name }}<span class="n" aria-hidden="true">{{ l.n }}</span><span class="sr-only">, {{ l.n }} {{ l.n === 1 ? 'project' : 'projects' }}</span>
            </button>
            <ul class="fruit" :aria-label="`${l.name} projects`">
              <li
                v-for="o in l.items"
                :key="o.p.id"
                class="hang"
                :class="{ current: o.p.id === current, nudge: nudged === o.p.id, held: held === o.p.id }"
                :style="{ left: `${o.x}px`, top: `${o.ay}px`, '--len': `${o.oy - BUD / 2 - o.ay}px`, '--d': s(hangAt(l, o)) }"
              >
                <div class="sway">
                  <span class="thread" aria-hidden="true"></span>
                  <button
                    type="button"
                    class="pick"
                    :aria-current="o.p.id === current ? 'true' : null"
                    :aria-label="`Inspect ${o.p.title}`"
                    @click="choose($event, o.p)"
                    @pointerdown="press($event, o.p.id)"
                    @pointerup="release"
                    @pointercancel="release"
                    @contextmenu.prevent
                  >
                    <span class="bud" aria-hidden="true"></span>
                    <span class="name">{{ o.p.short ?? o.p.title }}</span>
                  </button>
                </div>
              </li>
            </ul>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tree-box {
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
  position: absolute;
  inset: 0;
  overflow: hidden;
}
.tree-box.scroll {
  overflow-y: auto;
  overscroll-behavior: contain;
}
.sizer {
  position: relative;
}
.world {
  position: absolute;
  top: 0;
  left: 0;
  transform-origin: 0 0;
}
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
.gl,
.wood {
  position: absolute;
  inset: 0;
}

/* ---------- the SVG outline (no WebGL) ---------- */
.wood {
  overflow: visible;
}
.wood path {
  fill: none;
  stroke-linecap: round;
}
.trunk {
  stroke: var(--glow-trunk);
  stroke-width: 2.6px;
  opacity: 0.85;
}
.roots {
  stroke: var(--glow-trunk);
  stroke-width: 1.4px;
  opacity: 0.45;
}
.limb {
  stroke: var(--glow-branch);
  stroke-width: 1.6px;
  opacity: 0.55;
}
.limb.on {
  stroke: var(--glow-pale);
  opacity: 0.9;
}

/* ---------- a branch's name, above its limb ---------- */
.limb-name {
  position: absolute;
  display: inline-flex;
  align-items: baseline;
  gap: 7px;
  height: 20px;
  padding: 0 2px;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--ink-3);
  font: 500 12px/20px var(--font-mono);
  letter-spacing: 0.03em;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.2s ease;
}
.limb-name .n {
  color: var(--ink-3);
  font-size: 11px;
  opacity: 0.8;
}
.limb-name.on {
  color: var(--ink);
}
.limb-name.on .n {
  color: var(--accent);
  opacity: 1;
}
@media (hover: hover) and (pointer: fine) {
  .limb-name:hover {
    color: var(--ink);
  }
}

/* ---------- a project: a bud on its thread ----------
   .hang sits at the thread's top on the limb; .sway turns about that point. */
.hang {
  position: absolute;
  width: 0;
  height: 0;
}
.sway {
  position: absolute;
  top: 0;
  left: 0;
  transform-origin: 0 0;
}
.thread {
  position: absolute;
  top: 0;
  left: -0.5px;
  width: 1px;
  height: calc(var(--len) + 6px);
  background: linear-gradient(color-mix(in srgb, var(--glow-branch) 55%, transparent), color-mix(in srgb, var(--glow-branch) 20%, transparent));
}
/* the button is the bud and its name; a 28px target round a small bud */
.pick {
  position: absolute;
  top: calc(var(--len) - 2px);
  left: -14px;
  display: flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 6px 0 0;
  border: 0;
  border-radius: 14px;
  background: none;
  color: var(--ink-2);
  font: 500 13px/1 var(--font-head);
  white-space: nowrap;
  cursor: pointer;
  -webkit-touch-callout: none; /* a held bud shows its name, not the browser's menu */
  user-select: none;
  transition: transform 0.16s var(--ease-out);
}
.left .pick {
  left: auto;
  right: -14px;
  flex-direction: row-reverse;
  padding: 0 0 0 6px;
}
.pick:active {
  transform: scale(0.97);
}
.bud {
  position: relative;
  flex: none;
  width: 28px;
  height: 28px;
}
.bud::before {
  content: '';
  position: absolute;
  inset: 0;
  margin: auto;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--glow-pale) 70%, var(--glow-trunk));
  box-shadow: 0 0 8px color-mix(in srgb, var(--glow-trunk) 70%, transparent);
  transition:
    width 0.25s var(--ease-out),
    height 0.25s var(--ease-out),
    background-color 0.25s ease,
    box-shadow 0.25s ease;
}
/* names: only on the shown project's branch; elsewhere on hover or keyboard focus */
.name {
  max-width: 132px; /* LABEL_W in hang.js */
  overflow: hidden;
  text-overflow: ellipsis;
  opacity: 0;
  transform: translateX(-4px);
  transition:
    opacity 0.18s ease,
    transform 0.18s var(--ease-out),
    color 0.2s ease;
}
.left .name {
  transform: translateX(4px);
}
.here .name,
.pick:focus-visible .name {
  opacity: 1;
  transform: none;
}
@media (hover: hover) and (pointer: fine) {
  .pick:hover .name {
    opacity: 1;
    transform: none;
    color: var(--ink);
  }
  .pick:hover .bud::before {
    width: 10px;
    height: 10px;
  }
  .hang:hover {
    z-index: 2;
  }
}
/* a name called up off the shown branch (hover, a held bud, keyboard focus) reads as a small label of its
   own, above the wood and its neighbours */
li:not(.here) > .fruit .pick:is(:hover, :focus-visible) .name,
.held .name {
  padding: 4px 9px;
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  background: color-mix(in srgb, var(--surface) 92%, transparent);
  box-shadow: 0 6px 18px -6px rgba(0, 0, 0, 0.7);
  color: var(--ink);
}
.held {
  z-index: 2;
}
.held .name {
  opacity: 1;
  transform: none;
}
.held .bud::before {
  width: 10px;
  height: 10px;
}
.here .bud::before {
  width: 10px;
  height: 10px;
}
.current .thread {
  background: linear-gradient(var(--accent), color-mix(in srgb, var(--accent) 40%, transparent));
}
.current .pick {
  color: var(--ink);
  font-weight: 600;
  cursor: default;
}
.current .bud::before {
  width: 12px;
  height: 12px;
  background: var(--accent);
  box-shadow:
    0 0 0 4px color-mix(in srgb, var(--accent) 18%, transparent),
    0 0 16px color-mix(in srgb, var(--accent) 70%, transparent);
}

/* ---------- growing in (the entrance; skipping it removes .grow and everything is simply there) ---------- */
.grow .trunk,
.grow .roots {
  stroke-dasharray: 1;
  animation: draw 0.5s var(--ease) calc(var(--grow-at) + 0.08s) both;
}
.grow .limb {
  stroke-dasharray: 1;
  animation: draw 0.3s var(--ease) calc(var(--grow-at) + var(--d)) both;
}
@keyframes draw {
  from {
    stroke-dashoffset: 1;
  }
}
.grow .limb-name {
  animation: name-in 0.3s var(--ease-out) calc(var(--grow-at) + var(--d)) both;
}
@keyframes name-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
}
/* dropped onto its thread, it swings to rest like a pendulum (fastest through the middle) */
.grow .sway {
  animation: hang-in 0.7s var(--ease-in-out) calc(var(--grow-at) + var(--d)) both;
}
@keyframes hang-in {
  0% {
    opacity: 0;
    transform: rotate(16deg);
  }
  30% {
    opacity: 1;
    transform: rotate(-7deg);
  }
  55% {
    transform: rotate(3deg);
  }
  78% {
    transform: rotate(-1deg);
  }
}
.nudge .sway {
  animation: nudge 0.9s var(--ease-in-out);
}
@keyframes nudge {
  25% {
    transform: rotate(6deg);
  }
  55% {
    transform: rotate(-2.5deg);
  }
  80% {
    transform: rotate(0.8deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .grow .trunk,
  .grow .roots,
  .grow .limb,
  .grow .limb-name,
  .grow .sway,
  .nudge .sway {
    animation: fade 0.3s ease both;
  }
}
@keyframes fade {
  from {
    opacity: 0;
  }
}
</style>
