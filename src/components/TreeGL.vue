<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import * as THREE from 'three'
import { motionOn, prefersReduced, openProject } from '../state.js'
import { glow, dust, taperedTube, renderer as makeRenderer, windowCamera, COLORS } from '../glow3d.js'
import { TAU, ease } from '../tree.js'

/*
 * The tree below the hero in 3D: the strands twisting round the trunk in depth (continuing the hero's
 * fibres), the Projects growth rings and the branches that grow out to each project, the limbs to About
 * and Contact, the ClariFile apps, twigs, the roots and rootlets, and motes, all in the same light as the hero. TreeTrunk lays the geometry out in page px.
 *
 * Cost: the page is thousands of px tall, so the canvas is a band about two screens high that scrolls with
 * the page (compositor scrolling: what sits on the page plane never lags) and is moved only when the
 * screen nears its edge. The eye stays at the screen's centre, so moving the band changes nothing on
 * screen. It renders while light is flowing and the tree is on screen, at most at 1.5× pixel density, and
 * not at all while a project is open, the tab is hidden, or motion is paused (then only on change).
 */
const props = defineProps({
  data: { type: Object, default: null }, // TreeTrunk's tree3d
  lit: { type: Array, default: () => [] }, // project ids whose branch or root glows
  grown: { type: Array, default: () => [] }, // Projects limbs that have grown in (their branches grow out once)
})
const emit = defineEmits(['fail'])

const canvas = ref(null)
let r = null
const view = windowCamera(30)
let scene = null
let group = null
let uniforms = []
let litU = [] // [ids, uniforms]
let dustU = []
let grows = [] // { limb, k, us, twig }: branches that grow in with their limb
const since = new Map() // limb → seconds since it started growing
let disposables = []
let raf = 0
let last = 0
let time = 0
let dirty = true // the light moved on, or the page scrolled: drawn on the next 30 fps step
let urgent = true // something changed (geometry, hover, motion setting, tab back): drawn at once
const band = { top: 0, h: 0, w: 0 }
let layerTop = 0 // the tree layer's document y: read on build and resize (the page's own resizes rebuild)
const readLayer = () => (layerTop = canvas.value.parentElement.getBoundingClientRect().top + scrollY)
const eye = { x: 0, tx: 0 }
// soft glowing lines lose nothing visible below 1.25× density, and the GPU does a third less work than at 1.5×
const DPR = () => Math.min(devicePixelRatio, 1.25)
// The light flows ~12 px/s and the motes rise ~6 px/s: at 30 fps a step is under half a pixel, the same to
// the eye as 60 fps for half the GPU work. Moving the band or a change (hover, scroll) draws at once.
// Phones (touch): 20 fps, still under a pixel per step, for their smaller GPUs and batteries.
const STEP = matchMedia('(pointer: coarse)').matches ? 1000 / 20 : 1000 / 30
let lastDraw = 0

function build() {
  const d = props.data
  if (!r || !d) return
  for (const x of disposables) x.dispose()
  disposables = []
  uniforms = []
  litU = []
  dustU = []
  grows = []
  scene = new THREE.Scene()
  group = new THREE.Group() // page px: x right, y = −page y; moved so the band's top sits at y = 0
  scene.add(group)
  const V = (x, y, z = 0) => new THREE.Vector3(x, -y, z)
  const add = (geo, opts, fade = false) => {
    const { material, u } = glow(opts)
    // strands fade in over the stretch they share with the hero's canvas (which fades out over it)
    if (fade) u.uGap.value.set(-1e6, -1e6 + 1, d.fadeIn[0], d.fadeIn[1])
    // the Projects crown's stretch, where its own trunk takes over (ProjectCrown)
    if (fade && d.gap) u.uGap2.value.set(...d.gap)
    if (fade && d.deckGap) u.uGap3.value.set(...d.deckGap) // nothing behind the About slides
    disposables.push(geo, material)
    uniforms.push(u)
    group.add(new THREE.Mesh(geo, material))
    return u
  }
  const bezier = ([a, c1, c2, e], z) => new THREE.CubicBezierCurve3(V(...a, z[0]), V(...c1, z[1]), V(...c2, z[2]), V(...e, z[3]))

  // strands: the hero's fibres continued (same width, strength, halo, glint and back-strand dimming), so
  // the join under the hero is seamless; they run straight through the Projects scene (its branches meet them)
  const back = { range: 40, min: 0.3 }
  d.strands.forEach((s, i) => {
    const pts = s.pts.filter((_, j) => j % 2 === 0 || j === s.pts.length - 1).map(([x, y, z]) => V(x, y, z))
    if (pts.length < 2) return
    const curve = new THREE.CatmullRomCurve3(pts)
    curve.arcLengthDivisions = pts.length * 2
    const segs = pts.length
    const len = curve.getLength()
    add(new THREE.TubeGeometry(curve, segs, s.w * 0.6, 5), { color: COLORS.trunk, alpha: Math.min(1, s.k * 1.15), len, flow: i < 3 ? 1 : 0, ...back }, true)
    if (i < 2) {
      add(new THREE.TubeGeometry(curve, segs, 5.5, 6), { color: COLORS.trunk, alpha: 0.06, ...back }, true)
      add(new THREE.TubeGeometry(curve, segs, 2.5, 6), { color: COLORS.trunk, alpha: 0.12, ...back }, true)
      add(new THREE.TubeGeometry(curve, segs, 0.4, 4), { color: COLORS.pale, alpha: 0.9, range: 24, min: 0 }, true)
    }
  })

  // limbs and the ClariFile apps: tapering from the trunk to their ports, light running out to the content
  const limb = { range: 160, min: 0.4 }
  for (const b of d.branches) {
    const curve = bezier(b.ctl, b.z)
    const len = curve.getLength()
    const us = [add(taperedTube(curve, 40, 5, (t) => (b.w0 + (1 - b.w0) * t) * 0.55), { color: COLORS.branch, alpha: b.kind === 'k' ? 0.62 : 0.55, len, flow: -1, ...limb })]
    if (b.kind === 'k') {
      us.push(add(new THREE.TubeGeometry(curve, 40, 4, 6), { color: COLORS.branch, alpha: 0.035, ...limb }))
      litU.push([[b.id, b.limb == null ? 'clarifile' : b.id], us])
    }
    let twig = null
    if (b.twig) {
      const z = b.z[0] * 0.6
      const tc = bezier(b.twig.ctl, [z, z, z + 8, z + 14])
      twig = add(taperedTube(tc, 10, 4, (t) => (1.5 - 1.3 * t) * 0.55), { color: COLORS.branch, alpha: 0.45, ...limb })
      twig.uSway.value = 2.5
      twig.uSeed.value = b.twig.seed
    }
    if (b.limb != null) grows.push({ limb: b.limb, k: b.k, us, twig })
  }

  // Projects' growth rings: a gold ring of light round the trunk where each limb starts. They lie flat
  // round the trunk, so scrolling past tilts them (seen from above, then below); light runs round them.
  for (const g of d.rings ?? []) {
    const ring = (tube, opts) => {
      const geo = new THREE.TorusGeometry(g.r, tube, 6, 96)
      geo.rotateX(Math.PI / 2)
      geo.translate(g.x, -g.y, 0)
      return add(geo, opts)
    }
    ring(1.1, { color: COLORS.gold, alpha: 0.7, len: TAU * g.r, flow: 0.6, range: 200, min: 0.35 })
    ring(5, { color: COLORS.gold, alpha: 0.05, range: 200, min: 0.35 })
  }
  setGrow(0)

  // roots: free roots spread forward or back, the two that reach the earliest projects arch into depth
  const depth = { range: 260, min: 0.45 }
  for (const rt of d.roots) {
    const curve = bezier(rt.ctl, [rt.zf(0), rt.zf(1 / 3), rt.zf(2 / 3), rt.zf(1)])
    const len = curve.getLength()
    const us = [add(taperedTube(curve, 64, 6, (t) => rt.wf(t) / 2), { color: COLORS.trunk, alpha: Math.min(1, rt.k * 1.2), len, flow: -1, ...depth })]
    if (!rt.id) {
      us[0].uSway.value = 4 // free tips drift; a root that reaches a card stays on its port
      us[0].uSeed.value = rt.ctl[0][0] * 0.01
    }
    if (rt.halo) us.push(add(taperedTube(curve, 64, 6, (t) => 5.5 * (1 - t) ** 2), { color: COLORS.trunk, alpha: 0.06, ...depth }))
    if (rt.id) litU.push([[rt.id], us])
  }
  for (const l of d.lets) {
    const z = (t) => l.z0 + (l.z1 - l.z0) * t
    const curve = bezier(l.ctl, [z(0), z(1 / 3), z(2 / 3), z(1)])
    const u = add(taperedTube(curve, 20, 4, (t) => (l.w0 + (l.w1 - l.w0) * t) / 2), { color: COLORS.branch, alpha: 0.5, len: curve.getLength(), flow: -0.6, ...depth })
    u.uSway.value = 3
    u.uSeed.value = l.seed
  }

  // motes: drifting up out of the dark under the roots, and a sparse few round the trunk
  const [ry0, ry1] = d.rootBand
  const rh = ry1 - ry0
  const motes = (opts) => {
    const md = dust(opts)
    disposables.push({ dispose: md.dispose })
    dustU.push(md.u)
    group.add(md.points)
  }
  motes({ count: 140, size: [2, 4.5], alpha: 0.55, rise: 5, minY: -ry1, rangeY: rh * 0.85, seed: 11, place: (rnd) => [rnd() * d.W, -(ry0 + rh * (0.25 + rnd() * 0.75)), (rnd() - 0.5) * 420] })
  const main = d.strands[0]?.pts.filter(([, y]) => y > d.fadeIn[1]) ?? []
  if (main.length) {
    const top = main[0][1]
    const span = main[main.length - 1][1] - top
    motes({
      count: Math.round(Math.min(220, span / 28)),
      size: [1.8, 4],
      alpha: 0.45,
      rise: 6,
      minY: -(top + span),
      rangeY: span,
      seed: 23,
      place: (rnd) => {
        const [x, y] = main[Math.floor(rnd() * main.length)]
        const a = rnd() * Math.PI * 2
        const rad = 20 + rnd() ** 0.8 * 160
        return [x + Math.sin(a) * rad, -y, Math.cos(a) * rad * 0.8]
      },
    })
  }
  readLayer()
  setLit()
  urgent = true
  kick()
}

// Each branch of a grown limb grows from the trunk out to its card over GROW s, one after another (STAGGER);
// its twig follows once the branch is most of the way out. Without motion they are simply there.
const GROW = 0.8
const STAGGER = 0.11
function setGrow(dt) {
  let busy = false
  for (const l of props.grown) since.set(l, live() ? (since.get(l) ?? 0) + dt : 99)
  for (const g of grows) {
    const t = since.has(g.limb) ? Math.min(1, Math.max(0, (since.get(g.limb) - g.k * STAGGER) / GROW)) : 0
    if (since.has(g.limb) && t < 1) busy = true
    for (const u of g.us) u.uGrow.value = ease(t)
    if (g.twig) g.twig.uGrow.value = Math.min(1, Math.max(0, (t - 0.6) / 0.4))
  }
  return busy
}
let growing = false

function setLit() {
  for (const [ids, us] of litU) {
    const on = ids.some((id) => props.lit.includes(id)) ? 1 : 0
    for (const u of us) u.uLit.value = on
  }
  urgent = true
  kick()
}
watch(() => props.lit, setLit)
watch(
  () => props.grown.length,
  () => {
    urgent = true
    kick()
  },
)

// The band: about two screens tall, re-placed (and so re-rendered) only as the screen nears its edge.
function placeBand() {
  const d = props.data
  const vh = innerHeight
  const top = scrollY - layerTop // no layout read per frame: other scenes write styles in the same frame
  const h = Math.min(d.H, Math.ceil(vh * 2))
  let moved = false
  if (h !== band.h || d.W !== band.w || r.getPixelRatio() !== DPR()) {
    Object.assign(band, { h, w: d.W })
    r.setPixelRatio(DPR())
    r.setSize(d.W, h, false)
    canvas.value.style.width = `${d.W}px`
    canvas.value.style.height = `${h}px`
    band.top = -1e9 // force a placement
  }
  if (top < band.top + vh * 0.1 || top + vh > band.top + h - vh * 0.1) {
    band.top = Math.round(Math.min(Math.max(0, top + vh / 2 - h / 2), d.H - h))
    canvas.value.style.transform = `translate3d(0, ${band.top}px, 0)`
    moved = true
  }
  return { top, vh, moved }
}

const live = () => motionOn.value && !prefersReduced.value
const active = () => scene && !document.hidden && !openProject.value
let lastTop = NaN
function frame(now) {
  raf = 0
  if (!active()) return
  const dt = last ? Math.min(now - last, 50) / 1000 : 0
  last = now
  const { top, vh, moved } = placeBand()
  const now1 = moved || urgent // must draw on this frame
  if (top !== lastTop) dirty = true
  lastTop = top
  if (live()) {
    time += dt
    dirty = true
  }
  if (growing || props.grown.some((l) => !since.has(l))) {
    growing = setGrow(dt)
    dirty = urgent = true // growth reads best at full frame rate
  }
  const k = 1 - Math.exp(-dt * 3) // the eye drifts a little toward the pointer
  if (Math.abs(eye.tx * 16 - eye.x) > 0.05) {
    eye.x += (eye.tx * 16 - eye.x) * k
    dirty = true
  }
  // nothing to draw while the screen is still above where the trunk starts (the hero's canvas draws it there)
  const hidden = top + vh < props.data.fadeIn[0] - 8
  if (!hidden && (now1 || (dirty && now - lastDraw >= STEP))) {
    draw(top + vh / 2, vh)
    lastDraw = now
    dirty = urgent = false
  }
  if (live() || dirty || growing || Math.abs(eye.tx * 16 - eye.x) > 0.05) raf = requestAnimationFrame(frame)
  else last = 0
}
function draw(centre, vh) {
  group.position.y = band.top
  // the eye at the screen's centre (relative to the band), at the distance a screen-high window would use
  const P = view.set(band.w, band.h, eye.x, -(centre - (band.top + band.h / 2)), vh / 2 / Math.tan((15 * Math.PI) / 180))
  for (const u of uniforms) {
    u.uTime.value = time
    u.uFocus.value = P
  }
  for (const u of dustU) {
    u.uTime.value = time
    u.uScale.value = P * r.getPixelRatio()
  }
  r.render(scene, view.cam)
}
function kick() {
  if (!raf && active()) raf = requestAnimationFrame(frame)
}
function stop() {
  cancelAnimationFrame(raf)
  raf = 0
  last = 0
}
function onPointer(e) {
  if (e.pointerType !== 'mouse') return
  eye.tx = (e.clientX / innerWidth) * 2 - 1
  if (!live()) kick() // paused: the eye still eases over, then the loop stops
}
const onScroll = () => kick()
const onResize = () => (readLayer(), kick())
const onVisibility = () => (document.hidden ? stop() : ((urgent = true), kick()))

onMounted(() => {
  r = makeRenderer(canvas.value)
  if (!r) return emit('fail')
  build()
  addEventListener('scroll', onScroll, { passive: true })
  addEventListener('resize', onResize, { passive: true })
  addEventListener('pointermove', onPointer, { passive: true })
  document.addEventListener('visibilitychange', onVisibility)
})
onBeforeUnmount(() => {
  stop()
  removeEventListener('scroll', onScroll)
  removeEventListener('resize', onResize)
  removeEventListener('pointermove', onPointer)
  document.removeEventListener('visibilitychange', onVisibility)
  for (const x of disposables) x.dispose()
  r?.dispose()
})
watch(() => props.data, build)
watch([motionOn, prefersReduced, openProject], () => {
  stop()
  urgent = true
  kick()
})
</script>

<template>
  <canvas ref="canvas" class="tree-gl" aria-hidden="true"></canvas>
</template>

<style scoped>
.tree-gl {
  position: absolute;
  top: 0;
  left: 0;
  pointer-events: none;
  will-change: transform;
}
</style>
