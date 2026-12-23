<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { projects, categories } from '../content/projects.js'
import { showProject, motionOn, prefersReduced, openProject } from '../state.js'
import { litProject, lightOn, lightOff, focusLight, blurLight, FIBRES, TAU, heroExit, ease } from '../tree.js'
import { glow, dust, taperedTube, renderer as makeRenderer, windowCamera, COLORS } from '../glow3d.js'
import ProjectNode from './ProjectNode.vue'

/*
 * Projects on large screens: the tree's crown, seen from above. One branch per group radiates round the
 * trunk (the full 360°), newest first. Choosing a branch's name (or dragging the crown round) turns it
 * to the front, and its projects stand below it as one row of cards. The page scrolls past it normally:
 * the crown never holds the scroll.
 *
 * WebGL draws the trunk (continuing the page trunk's fibres, which give way to it: TreeTrunk's gap) and
 * the crown in the same light as the rest of the tree; the cards and branch names are DOM. Phones and
 * short windows keep the growing tree (ProjectTree).
 */
const span = (ys) => {
  const lo = Math.min(...ys)
  const hi = Math.max(...ys)
  return lo === hi ? `${hi}` : `${lo}–${String(hi).slice(2)}`
}
const groups = categories
  .filter((c) => !c.section)
  .map((c) => {
    const items = projects.filter((p) => p.category === c.name)
    return { name: c.name, items, years: items.length ? span(items.map((p) => p.year)) : '' }
  })
  .filter((g) => g.items.length)
const n = groups.length
const LEAD = 1.35 // the flagship's card is this much wider than the others
const groupOf = (id) => groups.findIndex((g) => g.items.some((p) => p.id === id))

const TILT = Math.asin(0.42) // the crown's ring seen from above: its depth shrinks to 42% on screen
const REST = 0.42 // the front branch rests turned a little to the right: pointing straight at the viewer it would hide behind the trunk

// Each group's branch, grown once (seeded, so it is the same tree every visit), in crown units (R = 1):
// a limb climbs out of the trunk and forks into boughs, a side bough leaves it halfway, and every bough
// splits into twigs. Twig ends carry the leaves (motes) and the project buds.
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
const heading = (h, e) => new THREE.Vector3(Math.sin(h) * Math.cos(e), Math.sin(e), Math.cos(h) * Math.cos(e))
const shapes = groups.map((g, i) => {
  const rnd = rng(101 + i * 7919)
  const parts = [[], [], []] // per depth (limb, boughs, twigs): the four points of each curve
  const ends = []
  const grow = (p0, h, e, len, depth) => {
    const p3 = p0.clone().addScaledVector(heading(h, e), len)
    const pts = [
      p0,
      p0.clone().addScaledVector(heading(h, e + 0.45), len * 0.38), // leaves its parent steeper
      p3.clone().addScaledVector(heading(h + (rnd() - 0.5) * 0.6, e - 0.3), -len * 0.36), // then bends out and settles
      p3,
    ]
    parts[depth].push(pts)
    if (depth === 2) return ends.push(p3)
    const curve = new THREE.CubicBezierCurve3(...pts)
    const kids = depth === 0 ? 3 : 2 + (rnd() < 0.55 ? 1 : 0)
    const spread = depth === 0 ? 0.95 : 0.8
    for (let c = 0; c < kids; c++) {
      const s = c / (kids - 1) - 0.5
      grow(p3, h + s * spread + (rnd() - 0.5) * 0.2, e * 0.55 + (rnd() - 0.3) * 0.25, len * (0.55 + 0.15 * rnd()), depth + 1)
    }
    // a side bough from the limb's middle, to the side the forks leave most open
    if (depth === 0) grow(curve.getPoint(0.55), h + (i % 2 ? 0.75 : -0.75), e * 0.7, len * 0.5, 1)
  }
  const a = (i / n) * TAU
  grow(heading(a, 0).multiplyScalar(0.03).setY(0.05 - i * 0.025), a, 0.5 + (i % 2) * 0.12, 0.5, 0)
  // the name sits past the twig end reaching furthest out along the branch
  const out = heading(a, 0)
  const tip = ends.reduce((b, p) => (p.dot(out) > b.dot(out) ? p : b))
  // the buds: one per project, on twig ends spread across the branch
  const buds = g.items.map((_, j) => ends[Math.floor(((j + 0.5) * ends.length) / g.items.length)])
  return { parts, ends, tip, buds }
})

const stage = ref(null)
const canvas = ref(null)
const labelEls = []
const active = ref(0)
const bloomed = ref(false) // cards wait for the crown to grow in, the first time it is seen
const touched = ref(false) // once the visitor has turned the crown, the drag hint goes
let peeked = false // the crown shows once that it turns, if nobody has turned it yet
const still = computed(() => prefersReduced.value)

// ---------- per-frame state (plain JS) ----------
let W = 1
let H = 1
let cx = 0
let cy = 0
let R = 400
let k = 0 // the crown's turn, in branches (fractional while turning; not wrapped, so it turns the short way)
let kTo = 0
let gl = null
let scene = null
let trunkSpin = null
let crownSpin = null
let tips = [] // per branch: its tip in the crown's own space
let branchU = [] // per branch: the uniforms of its meshes
let litNow = []
let allU = []
let growU = [] // [uniforms, delay, duration]
let dustU = null
let leavesU = null
let disposables = []
let raf = 0
let last = 0
let lastDraw = 0
let time = 0
let visible = false
let grewAt = -1
let dirty = true
const view = windowCamera(34)
const v3 = new THREE.Vector3()

function build() {
  for (const d of disposables) d.dispose()
  disposables = []
  allU = []
  growU = []
  branchU = groups.map(() => [])
  scene = new THREE.Scene()
  const add = (geo, opts, parent) => {
    const { material, u } = glow({ range: 700, min: 0.22, ...opts })
    disposables.push(geo, material)
    allU.push(u)
    parent.add(new THREE.Mesh(geo, material))
    return u
  }
  // the trunk: the page trunk's fibres, top to bottom of the stage, turning with the crown
  trunkSpin = new THREE.Group()
  trunkSpin.position.set(cx, 0, 0)
  scene.add(trunkSpin)
  const hx = heroExit.value
  const rate = hx?.rate ?? 0.004
  const rho = 24
  FIBRES.slice(0, hx?.n ?? 5).forEach((f, i) => {
    const pts = []
    for (let y = -40; y <= H + 40; y += 12) {
      const th = f[2] + rate * f[1] * y
      pts.push(new THREE.Vector3(Math.sin(th) * rho * f[0], -y, Math.cos(th) * rho * f[0]))
    }
    const curve = new THREE.CatmullRomCurve3(pts)
    const len = curve.getLength()
    const segs = pts.length * 2
    const fibre = (r, o) => {
      const u = add(new THREE.TubeGeometry(curve, segs, r, 5), o, trunkSpin)
      // fades in at the stage's top and out at its bottom, where the page trunk takes over (TreeTrunk's gap)
      u.uGap.value.set(-1e6, -1e6 + 1, 0, 60)
      u.uGap2.value.set(H - 60, H, 1e6, 1e6 + 1)
      return u
    }
    fibre(f[3] * 0.6, { color: COLORS.trunk, alpha: Math.min(1, f[4] * 1.15), len, flow: i < 3 ? 1 : 0 })
    if (i < 2) fibre(5.5, { color: COLORS.trunk, alpha: 0.06 })
  })

  // the crown: a tilted ring of branches round the trunk, each rising a little as it reaches out
  const tilt = new THREE.Group()
  tilt.position.set(cx, -cy, 0)
  tilt.rotation.x = TILT
  scene.add(tilt)
  crownSpin = new THREE.Group()
  tilt.add(crownSpin)
  tips = []
  // per depth: tube detail, radius at the base and at the end (px), brightness, flow (-1: out from the trunk), and when it grows
  const DEPTHS = [
    { segs: 32, radial: 6, w: [3.8, 2.2], alpha: 0.85, flow: -1, at: 0, dur: 0.7 },
    { segs: 20, radial: 5, w: [2.3, 1.1], alpha: 0.7, flow: -1, at: 0.55, dur: 0.5 },
    { segs: 10, radial: 4, w: [1.2, 0.45], alpha: 0.5, flow: 0, at: 0.95, dur: 0.4 },
  ]
  const leaves = []
  shapes.forEach((s, i) => {
    const us = []
    const t0 = 0.15 + i * 0.09
    // each depth of a branch is one mesh: its tubes merged, each keeping its own 0 … 1 along it (growth, flow)
    s.parts.forEach((list, d) => {
      const D = DEPTHS[d]
      const curves = list.map((pts) => new THREE.CubicBezierCurve3(...pts.map((p) => p.clone().multiplyScalar(R))))
      const len = curves.reduce((sum, c) => sum + c.getLength(), 0) / curves.length
      const merged = (wf) => {
        const geos = curves.map((c) => taperedTube(c, D.segs, D.radial, wf))
        const geo = mergeGeometries(geos)
        for (const g of geos) g.dispose()
        return geo
      }
      const u = add(merged((t) => D.w[0] + (D.w[1] - D.w[0]) * t), { color: COLORS.branch, alpha: D.alpha, len, flow: D.flow }, crownSpin)
      if (d === 2) {
        u.uSway.value = 2.5 // the twigs stir; the limb and boughs hold still
        u.uSeed.value = i * 3.1
      }
      const grown = [u]
      if (d === 0) grown.push(add(merged((t) => 9 - 5 * t), { color: COLORS.branch, alpha: 0.045 }, crownSpin)) // the limb's halo
      us.push(...grown)
      growU.push([grown, t0 + D.at, D.dur])
    })
    // a bud of light per project, at the end of a twig, opening once the twigs are out
    const bud = mergeGeometries(s.buds.map((p) => new THREE.SphereGeometry(3.4, 12, 8).translate(p.x * R, p.y * R + 2, p.z * R)))
    const bu = add(bud, { color: COLORS.gold, alpha: 0.6 }, crownSpin)
    us.push(bu)
    growU.push([[bu], t0 + 1.25, 0.3])
    branchU[i] = us
    tips.push(s.tip.clone().multiplyScalar(R))
    leaves.push(...s.ends)
  })
  // the canopy: a small cloud of leaves (motes) round every twig end, twinkling
  const per = 14
  let li = 0
  const lv = dust({
    count: leaves.length * per,
    place: (rnd) => {
      const p = leaves[Math.floor(li++ / per)]
      const r = R * 0.075 * Math.cbrt(rnd())
      const v = heading(rnd() * TAU, Math.asin(rnd() * 2 - 1)).multiplyScalar(r)
      return [p.x * R + v.x, p.y * R + v.y * 0.7 + R * 0.02, p.z * R + v.z]
    },
    size: [1.6, 4.4],
    alpha: 0.7,
    seed: 23,
  })
  disposables.push({ dispose: lv.dispose })
  leavesU = lv.u
  crownSpin.add(lv.points)
  // motes drifting up through the crown
  const d = dust({
    count: 70,
    place: (rnd) => {
      const a = rnd() * TAU
      const r = Math.sqrt(rnd()) * R
      return [Math.sin(a) * r, -30 + rnd() * 160, Math.cos(a) * r]
    },
    rise: 6,
    minY: -30,
    rangeY: 160,
    alpha: 0.55,
  })
  disposables.push({ dispose: d.dispose })
  dustU = d.u
  crownSpin.add(d.points)
  litNow = groups.map(() => 0)
  setGrow()
  dirty = true
}

function setGrow() {
  const t = grewAt < 0 ? -1 : time - grewAt
  for (const [us, delay, dur] of growU) {
    const g = still.value || !gl ? 1 : t < 0 ? 0 : ease(Math.min(1, Math.max(0, (t - delay) / dur)))
    for (const u of us) u.uGrow.value = g
  }
  // the leaves come out last
  if (leavesU) leavesU.uAlpha.value = 0.7 * (still.value || !gl ? 1 : t < 0 ? 0 : ease(Math.min(1, Math.max(0, (t - 1.35) / 0.6))))
}
const growing = () => grewAt >= 0 && time - grewAt < 2.1

// ---------- size and scroll ----------
function measure() {
  if (!stage.value) return
  W = stage.value.clientWidth
  cx = W / 2
  // the cards: one row along the bottom, every card the same width but the flagship's (sized for the largest branch)
  const most = Math.max(...groups.map((g) => g.items.length))
  const share = Math.max(...groups.map((g) => g.items.length + (g.items.some((p) => p.flagship) ? LEAD - 1 : 0)))
  const cw = Math.max(160, Math.min(272, (W - 64 - 14 * (most - 1)) / share))
  stage.value.style.setProperty('--card-w', `${Math.floor(cw)}px`)
  const setH = Math.max(...[...stage.value.querySelectorAll('.set-in')].map((el) => el.offsetHeight))
  // the crown above them, compact: its far branches' tips near the top, the front one's just over the cards
  const crownH = Math.round(Math.min(340, Math.max(230, innerHeight * 0.45)))
  // the turn control sits between the crown and the cards
  const TURN = 50
  H = crownH + TURN + setH + 24
  stage.value.style.height = `${H}px`
  stage.value.style.setProperty('--turn-top', `${crownH + 2}px`)
  stage.value.style.setProperty('--band-top', `${crownH + TURN}px`)
  stage.value.style.setProperty('--band-h', `${setH}px`)
  view.set(W, H)
  // as wide as fits, then sized and placed (in perspective) so the turning crown fills its band
  // (perspective makes one step overshoot, so it settles over a few, growing back as well as shrinking)
  const Rmax = Math.min(W * 0.3, 460)
  R = Rmax
  cy = crownH / 2
  for (let it = 0; it < 5; it++) {
    let [lo, hi] = extent()
    R = Math.min(Rmax, R * ((crownH - 44) / (hi - lo)))
    ;[lo, hi] = extent()
    cy += 28 - lo
  }
  cy = Math.round(cy)
  gl?.setSize(W, H, false)
  build()
  dirty = true
  kick()
}
// the crown's top and bottom on screen, at any turn: every twig end (with its leaves) all the way round
const tiltM = new THREE.Matrix4()
const reach = shapes.flatMap((s) => s.ends.map((p) => [Math.hypot(p.x, p.z) + 0.08, p.y + 0.08]))
function extent() {
  tiltM.compose(v3.set(cx, -cy, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(TILT, 0, 0)), new THREE.Vector3(1, 1, 1))
  let lo = Infinity
  let hi = -Infinity
  const p = new THREE.Vector3()
  for (let j = 0; j < 24; j++) {
    const a = (j / 24) * TAU
    for (const [r, y] of reach) {
      p.set(Math.sin(a) * r * R, y * R, Math.cos(a) * r * R).applyMatrix4(tiltM).project(view.cam)
      const sy = (-p.y * 0.5 + 0.5) * H
      lo = Math.min(lo, sy)
      hi = Math.max(hi, sy)
    }
  }
  return [lo, hi]
}
const wrap = (i) => ((i % n) + n) % n
function turnTo(to) {
  kTo = to
  if (still.value) k = kTo
  active.value = wrap(Math.round(kTo))
  kick()
}
// to branch i, the short way round
function goTo(i) {
  const at = Math.round(kTo)
  let d = wrap(i - wrap(at))
  if (d > n / 2) d -= n
  turnTo(at + d)
}
// the visitor's own turns (names, turn buttons, dots, arrow keys, a drag): the hint has done its job
function pick(i) {
  touched.value = true
  goTo(i)
}
const step = (d) => pick(wrap(active.value + d))
// A one-time peek: once the crown has grown, it turns a third of a branch and settles back, so it is
// seen to turn. Not under reduced or paused motion, and not once the visitor has turned it.
function peek() {
  peeked = true
  const at = Math.round(kTo)
  kTo = at + 0.35
  setTimeout(() => {
    if (!touched.value && !drag) kTo = at
    kick()
  }, 700)
}
// the names' arrow keys step round the crown
function onNamesKey(e) {
  const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (!d) return
  e.preventDefault()
  step(d)
  nextTick(() => labelEls[active.value]?.focus())
}

// ---------- dragging the crown round (it settles on the nearest branch, carried on by a flick) ----------
let drag = null
function onDown(e) {
  if (e.button !== 0 || e.target.closest('button, a, .set')) return
  drag = { x: e.clientX, k0: k, moved: false, vx: 0, lx: e.clientX, lt: e.timeStamp, id: e.pointerId }
}
function onMove(e) {
  if (!drag || e.pointerId !== drag.id) return
  const dx = e.clientX - drag.x
  if (!drag.moved && Math.abs(dx) < 5) return
  if (!drag.moved) stage.value.setPointerCapture(e.pointerId)
  drag.moved = true
  touched.value = true
  const dt = Math.max(1, e.timeStamp - drag.lt)
  drag.vx = 0.8 * ((e.clientX - drag.lx) / dt) + 0.2 * drag.vx
  drag.lx = e.clientX
  drag.lt = e.timeStamp
  // dragging right carries the front branch right: one branch per arc between neighbouring tips
  k = drag.k0 - dx / perBranch()
  kTo = k
  active.value = wrap(Math.round(k))
  dirty = true
  kick()
}
function onUp() {
  if (!drag) return
  const d = drag
  drag = null
  if (d.moved) turnTo(Math.round(k - (d.vx * 180) / perBranch()))
}
const perBranch = () => Math.max(80, (R * TAU) / n) * 0.7

// ---------- the frame loop ----------
function kick() {
  if (!raf && visible && !openProject.value && !document.hidden) {
    last = 0
    raf = requestAnimationFrame(frame)
  }
}
function frame(t) {
  raf = 0
  const dt = last ? Math.min(t - last, 50) / 1000 : 0
  last = t
  const moving = motionOn.value && !still.value
  if (moving) time += dt
  let busy = moving
  // the crown follows the scroll on a soft spring, so a wheel's steps become one smooth turn
  if (k !== kTo && !drag) {
    k += (kTo - k) * Math.min(1, dt * 7)
    if (Math.abs(kTo - k) < 0.0005) k = kTo
    busy = dirty = true
  }
  if (grewAt < 0 && !still.value && gl) grewAt = time
  if (!peeked && !touched.value && moving && grewAt >= 0 && time - grewAt > 2.6) peek()
  if (growing()) {
    setGrow()
    busy = dirty = true
    if (!bloomed.value && time - grewAt > 0.7) bloomed.value = true
  } else if (!bloomed.value) {
    setGrow()
    bloomed.value = true
  }
  // the branch in front is lit; hovering a project lights its branch fully
  const hover = groupOf(litProject.value)
  groups.forEach((_, i) => {
    const to = i === hover ? 1 : i === active.value ? 0.45 : 0
    if (Math.abs(litNow[i] - to) > 0.01) {
      litNow[i] += (to - litNow[i]) * Math.min(1, dt * 8)
      for (const u of branchU[i]) u.uLit.value = litNow[i]
      busy = dirty = true
    }
  })
  const spin = REST - (k / n) * TAU
  if (crownSpin) {
    crownSpin.rotation.y = spin
    trunkSpin.rotation.y = spin
  }
  placeLabels()
  // drawn at 30 fps at most; while still, only when something changed
  if (gl && (dirty || moving) && t - lastDraw >= 1000 / 30 - 2) {
    for (const u of allU) u.uTime.value = time
    for (const du of [dustU, leavesU]) {
      if (!du) continue
      du.uTime.value = time
      du.uScale.value = (gl.getPixelRatio() * H) / 2 / Math.tan((view.cam.fov * Math.PI) / 360)
    }
    gl.render(scene, view.cam)
    lastDraw = t
    dirty = false
  } else if (dirty) busy = true
  if (busy) raf = requestAnimationFrame(frame)
}
// Each branch's name sits just beyond its tip; the far side of the crown dims.
function placeLabels() {
  if (!crownSpin) return
  crownSpin.updateMatrixWorld(true)
  tips.forEach((tip, i) => {
    const el = labelEls[i]
    if (!el) return
    v3.copy(tip).multiplyScalar(1.06).applyMatrix4(crownSpin.matrixWorld)
    const depth = v3.z // toward the viewer: front > 0
    v3.project(view.cam)
    const x = (v3.x * 0.5 + 0.5) * W
    const y = (-v3.y * 0.5 + 0.5) * H
    const front = Math.max(0, Math.min(1, (depth / R + 1) / 2)) // 0 behind … 1 in front
    // beside the tip, away from the trunk, and always inside the stage
    const w = (el.__w ??= el.offsetWidth)
    const left = Math.min(W - w - 12, Math.max(12, x < cx - 4 ? x - w : x > cx + 4 ? x : x - w / 2))
    const tf = `translate3d(${left.toFixed(1)}px, ${(y - 13).toFixed(1)}px, 0)`
    if (el.__t !== tf) el.style.transform = el.__t = tf
    // the far side dims, and a name right behind the trunk and cards gives way
    const o = front < 0.2 || i === active.value ? '0' : (0.4 + 0.6 * front).toFixed(2)
    if (el.__o !== o) {
      el.style.opacity = el.__o = o
      el.style.visibility = o === '0' ? 'hidden' : ''
    }
  })
}

let io
let ro
const onVisibility = () => (document.hidden ? cancelAnimationFrame(raf) || (raf = 0) : kick())
onMounted(async () => {
  await nextTick()
  gl = makeRenderer(canvas.value)
  gl?.setPixelRatio(Math.min(devicePixelRatio, 1.5))
  measure()
  io = new IntersectionObserver(([e]) => ((visible = e.isIntersecting), kick()))
  io.observe(stage.value)
  ro = new ResizeObserver(() => measure())
  ro.observe(stage.value.parentElement)
  document.addEventListener('visibilitychange', onVisibility)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  io?.disconnect()
  ro?.disconnect()
  document.removeEventListener('visibilitychange', onVisibility)
  for (const d of disposables) d.dispose()
  gl?.dispose()
})
watch([litProject, active], () => kick())
watch([motionOn, prefersReduced], () => ((dirty = true), turnTo(Math.round(kTo))))
watch(openProject, (p) => !p && kick())
</script>

<template>
  <section class="section crown" aria-labelledby="projects-title">
    <span class="trunk-anchor" aria-hidden="true"></span>
    <div class="section-head">
      <p class="eyebrow">Work</p>
      <h2 id="projects-title">Projects</h2>
      <p class="section-lede">Each branch holds one body of work, newest first. Turn the tree to reach the others: drag it, choose a branch by name, or use the turn buttons below it.</p>
    </div>

    <div ref="stage" class="stage" data-crown @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="onUp">
        <canvas ref="canvas" class="gl" aria-hidden="true"></canvas>

        <!-- every branch's name at its tip: choosing one turns the crown to it -->
        <nav class="names" aria-label="Project branches" @keydown="onNamesKey">
          <button
            v-for="(g, i) in groups"
            :key="g.name"
            :ref="(el) => (labelEls[i] = el)"
            type="button"
            class="name"
            :class="{ on: i === active }"
            :aria-current="i === active ? 'true' : null"
            @click="pick(i)"
          >
            {{ g.name }}
          </button>
        </nav>

        <!-- turning the tree: a step either way, or straight to a branch by its dot -->
        <div class="turn glass" :class="{ touched }" role="group" aria-label="Turn the tree">
          <button type="button" class="turn-btn" aria-label="Turn to the previous branch" @click="step(-1)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5" /><path d="M3.5 3.5v5h5" /></svg>
          </button>
          <span class="dots">
            <button
              v-for="(g, i) in groups"
              :key="g.name"
              type="button"
              class="dot"
              :class="{ on: i === active }"
              :aria-label="g.name"
              :aria-current="i === active ? 'true' : null"
              @click="pick(i)"
            ></button>
          </span>
          <button type="button" class="turn-btn" aria-label="Turn to the next branch" @click="step(1)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 12a8.5 8.5 0 1 1-2.6-6.1l2.6 2.6" /><path d="M20.5 3.5v5h-5" /></svg>
          </button>
          <span class="hint" aria-hidden="true">or drag the tree to turn it</span>
        </div>

        <!-- the front branch's projects (each set fades in as its branch comes round) -->
        <div class="sets" :class="{ bloomed }">
          <div v-for="(g, i) in groups" :key="g.name" class="set" :class="{ on: i === active }">
            <div class="set-in">
              <p :id="`crown-${i}`" class="cap">
                <span class="years">{{ g.years }}</span>
                <span class="cap-name">{{ g.name }}</span>
                <span class="of" aria-hidden="true">{{ i + 1 }} / {{ groups.length }}</span>
              </p>
              <ol :aria-labelledby="`crown-${i}`" :style="{ gridTemplateColumns: g.items.map((p) => (p.flagship ? `calc(var(--card-w) * ${LEAD})` : 'var(--card-w)')).join(' ') }">
                <li
                  v-for="(p, j) in g.items"
                  :key="p.id"
                  :style="{ '--j': j }"
                  @pointerenter="lightOn($event, p.id)"
                  @pointerleave="lightOff(p.id)"
                  @focusin="focusLight($event, p.id)"
                  @focusout="blurLight"
                >
                  <ProjectNode cover :project="p" id-prefix="crown" :label="p.status ?? ''" :lit="litProject === p.id" @open="showProject(p)" />
                </li>
              </ol>
            </div>
          </div>
        </div>
    </div>
  </section>
</template>

<style scoped>
.crown {
  --card-w: 272px;
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  position: relative;
  padding-bottom: 0;
}
.trunk-anchor {
  position: absolute;
  top: 0;
  left: 50%;
}
.section-head {
  max-width: calc(50% - 60px); /* clear of the trunk */
}
/* full-bleed: the crown reaches past the content column. Its height is set to fit (measure) */
.stage {
  position: relative;
  width: 100vw;
  height: 460px;
  margin: clamp(8px, 2vw, 24px) 0 0 calc(50% - 50vw);
  overflow: hidden;
  cursor: grab;
  touch-action: pan-y; /* a sideways drag turns the crown; scrolling still scrolls */
  user-select: none;
}
.stage:active {
  cursor: grabbing;
}
.gl {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

/* ---------- branch names, each at its tip (placed per frame) ---------- */
.names {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.name {
  position: absolute;
  top: 0;
  left: 0;
  padding: 6px 9px;
  border: 1px solid color-mix(in srgb, var(--ink) 12%, transparent); /* reads as a button */
  border-radius: var(--r-ctl);
  background: color-mix(in srgb, var(--surface) 45%, transparent);
  color: var(--ink-2);
  font: 500 12.5px/1 var(--font-mono);
  letter-spacing: 0.04em;
  white-space: nowrap;
  cursor: pointer;
  pointer-events: auto;
  transition:
    color 0.2s ease,
    border-color 0.2s ease;
}
.name.on {
  color: var(--accent);
}
@media (hover: hover) and (pointer: fine) {
  .name:hover {
    color: var(--ink);
    border-color: color-mix(in srgb, var(--accent) 45%, transparent);
  }
}

/* ---------- the turn control ---------- */
.turn {
  position: absolute;
  top: var(--turn-top);
  left: 50%;
  z-index: 3;
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: 999px;
  transform: translateX(-50%);
}
.turn-btn {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: none;
  color: var(--ink-2);
  cursor: pointer;
  transition:
    color 0.2s ease,
    background-color 0.2s ease,
    transform 0.16s var(--ease-out);
}
.turn-btn svg {
  width: 17px;
  height: 17px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.turn-btn:active {
  transform: scale(0.92);
}
.dots {
  display: flex;
  padding: 0 4px;
}
/* each dot a 22px target round an 8px mark */
.dot {
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}
.dot::before {
  content: '';
  display: block;
  width: 8px;
  height: 8px;
  margin: auto;
  border-radius: 50%;
  background: color-mix(in srgb, var(--ink) 28%, transparent);
  transition:
    background-color 0.2s ease,
    transform 0.25s var(--ease-out);
}
.dot.on::before {
  background: var(--accent);
  transform: scale(1.25);
}
@media (hover: hover) and (pointer: fine) {
  .turn-btn:hover {
    color: var(--ink);
    background: color-mix(in srgb, var(--ink) 8%, transparent);
  }
  .dot:not(.on):hover::before {
    background: color-mix(in srgb, var(--ink) 60%, transparent);
  }
}
.turn-btn:focus-visible,
.dot:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
  border-radius: 50%;
}
/* the drag hint, beside the control until the visitor has turned the tree once */
.hint {
  position: absolute;
  top: 50%;
  left: calc(100% + 12px);
  color: var(--ink-3);
  font: 500 12px/1 var(--font-mono);
  letter-spacing: 0.03em;
  white-space: nowrap;
  transform: translateY(-50%);
  pointer-events: none;
  transition: opacity 0.4s ease;
}
.touched .hint {
  opacity: 0;
}

/* ---------- the front branch's projects ---------- */
.sets {
  position: absolute;
  top: var(--band-top);
  left: 0;
  right: 0;
  height: var(--band-h);
  display: grid;
  z-index: 2;
  pointer-events: none;
}
.set {
  grid-area: 1 / 1;
  align-self: end;
  justify-self: center;
  visibility: hidden;
}
.cap {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin: 0 0 12px;
  font: 600 18px/1.25 var(--font-head);
  letter-spacing: -0.01em;
}
.years {
  color: var(--accent);
  font: 500 12.5px/1 var(--font-mono);
  letter-spacing: 0.04em;
}
.of {
  margin-left: auto;
  color: var(--ink-3);
  font: 500 12px/1 var(--font-mono);
}
.set ol {
  display: grid;
  grid-auto-rows: 1fr; /* every card in a set the same size */
  gap: 14px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.set :deep(.node) {
  --cover-h: calc(var(--card-w) * 0.52);
  height: 100%;
}
/* narrow windows: the cards are slim, so the symbol gives its place to the title */
@media (max-width: 1180px) {
  .set :deep(.covered) {
    grid-template-columns: 0 minmax(0, 1fr);
    column-gap: 0;
  }
  .set :deep(.sym) {
    display: none;
  }
}
@media (max-height: 720px) {
  .set :deep(.node) {
    --cover-h: calc(var(--card-w) * 0.4);
  }
  .set :deep(.desc) {
    -webkit-line-clamp: 2 !important;
  }
}
.set :deep(.desc) {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}
/* a set comes forward as its branch arrives, each card a beat after the last; the one leaving fades
   out quicker, softened by a little blur so the two never read as a hard swap */
.set .cap,
.set li {
  opacity: 0;
  transform: translateY(10px);
  filter: blur(3px);
  transition:
    opacity 0.2s ease,
    transform 0.25s var(--ease-out),
    filter 0.2s ease;
}
.set {
  transition: visibility 0s 0.25s;
}
.bloomed .set.on {
  visibility: visible;
  pointer-events: auto;
  transition-delay: 0s;
}
.bloomed .set.on .cap,
.bloomed .set.on li {
  opacity: 1;
  transform: none;
  filter: none;
  transition:
    opacity 0.4s var(--ease-out),
    transform 0.5s var(--ease-out),
    filter 0.4s var(--ease-out);
  transition-delay: calc(0.06s + var(--j, -1) * 50ms + 50ms);
}
@media (prefers-reduced-motion: reduce) {
  .set .cap,
  .set li,
  .bloomed .set.on .cap,
  .bloomed .set.on li {
    transform: none;
    filter: none;
    transition: opacity 0.2s ease;
  }
}
</style>
