<script setup>
import { ref, shallowRef, reactive, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import * as THREE from 'three'
import { motionOn, prefersReduced, openProject } from '../state.js'
import { FIBRES, TAU, narrow } from '../tree.js'
import { glow, dust, taperedTube, renderer as makeRenderer, COLORS } from '../glow3d.js'

/*
 * A section as a 3D tree (used by Projects and About). One glowing trunk; each branch is a stop at its own
 * angle round it, a little lower than the one before (a spiral staircase). Dragging / swiping (with
 * momentum), sideways wheel, the arrow keys and the branch tabs orbit the camera from stop to stop;
 * vertical scrolling stays native, and the camera descends the tree as the section passes the viewport.
 *
 * Two layers share one three.js camera: WebGL draws the trunk, branches and dust; cards stay real DOM
 * (slot content), placed in the same space with CSS 3D transforms (the CSS3DRenderer recipe applied to
 * Vue-owned elements). World units are CSS px, and the camera sits so a facing card renders at 1:1.
 *
 * Flexible layout, per viewport: a branch's cards stand side by side when they fit the width (wide
 * screens) or stack when they fit the height (small screens); otherwise each card gets its own stop.
 */
const props = defineProps({
  groups: { type: Array, required: true }, // [{ name, cls?, items: [{ id, w, label? }] }]
  lit: { type: Array, default: () => [] }, // ids whose branches glow (hover, focus, a project opening)
  noun: { type: String, default: 'branch' }, // for the controls' accessible names
})

const FOV = 40
const STEP = (80 * Math.PI) / 180 // between neighbouring stops round the trunk
const GAP = 56 // between side-by-side cards
const RT = 42 // trunk radius (renders ≈24px at the axis' depth, the page trunk's radius)
const RC = 430 // card distance from the trunk axis
const SPINE = 28 // small screens: the trunk's x, as a side spine with the cards to its right
const SPRING = { k: 90, c: 17 } // stiffness, damping: settles in ~0.5s with a hint of overshoot

const scene = ref(null)
const canvas = ref(null)
const view = ref(null)
const cam = ref(null)
const tabsEl = ref(null)
const cardEls = {} // id → positioned wrapper
const labelEls = []
const stops = shallowRef([]) // [{ gi, label, items }] for the template's stop labels
const ports = reactive({}) // id → 'left' | 'right': the side each card's connection point faces
const current = ref(0) // the stop facing the viewer
const curGroup = computed(() => stops.value[current.value]?.gi ?? 0)
const touched = ref(false) // the hint fades once the visitor has turned the tree

// ---- per-frame state: plain JS, never reactive ----
let s = 0 // camera position along the stops (fractional while turning)
let vel = 0 // stops per second
let target = 0
let W = 1
let H = 1
let cx = 0 // the trunk's x on screen
let lay = null
const band = { top: 0, bot: 0 }
let gl = null
const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 9000)
let raf = 0
let last = 0
let time = 0
let visible = false
let lastKey = ''
let litDirty = false
const tilt = { x: 0, y: 0, tx: 0, ty: 0 } // pointer parallax: spring-smoothed toward the pointer

const radial = (a) => new THREE.Vector3(Math.sin(a), 0, Math.cos(a))
const right = (a) => new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)) // the viewer's right when facing a
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const smooth = (e) => e * e * (3 - 2 * e)
const sstep = (a, b, v) => smooth(clamp((v - a) / (b - a), 0, 1))
const n6 = (v) => (Math.abs(v) < 1e-10 ? 0 : +v.toFixed(6))
const S = () => Math.max(1, stops.value.length)

// ---------------- layout ----------------
function plan() {
  const small = narrow.value
  const maxW = small ? W - SPINE - 30 - 16 : W - 96
  // widths first, then heights (text wraps to the width)
  for (const g of props.groups) for (const it of g.items) cardEls[it.id].style.width = `${Math.min(it.w, maxW)}px`
  // the free band between the heading and the controls: a stop's content is fitted to it and centred in it
  const head = scene.value.querySelector('.hud-head')
  const nav = scene.value.querySelector('.hud-nav')
  band.top = head ? head.offsetTop + head.offsetHeight + 18 : 160
  band.bot = nav ? nav.offsetTop - 18 : H - 120
  const room = band.bot - band.top - (small ? 54 : 0) // less the stop label above the stack
  const out = []
  props.groups.forEach((g, gi) => {
    const items = g.items.map((it) => ({ ...it, w: Math.min(it.w, maxW), h: cardEls[it.id].offsetHeight }))
    const fits = small
      ? items.reduce((t, it) => t + it.h, 0) + 16 * (items.length - 1) <= room
      : items.reduce((t, it) => t + it.w, 0) + GAP * (items.length - 1) <= maxW
    if (fits || items.length === 1) out.push({ gi, items, label: g.name })
    else items.forEach((it) => out.push({ gi, items: [it], label: it.label ? `${g.name} · ${it.label}` : g.name }))
  })
  return { out, small }
}

function layout(plan) {
  const { out, small } = plan
  let yJ = 0
  const L = { stops: [], cards: [], small }
  out.forEach((st, j) => {
    const phi = j * STEP
    let bottom = yJ
    if (small) {
      // stacked down the right of the side spine
      let top = yJ - 14
      st.items.forEach((it) => {
        const pos = radial(phi).multiplyScalar(RC).add(right(phi).multiplyScalar(30 + it.w / 2)).setY(top - it.h / 2)
        L.cards.push({ ...it, j, a: phi, pos, side: 'left', top })
        top -= it.h + 16
      })
      bottom = top + 16
    } else {
      // side by side along an arc round the trunk, each card turned partway toward the stop's viewer
      // (fully radial reads as 3D but skews the text; this keeps the turn and the text easy to read)
      const total = st.items.reduce((t, it) => t + it.w, 0) + GAP * (st.items.length - 1)
      let x = -total / 2
      st.items.forEach((it) => {
        const xc = x + it.w / 2
        x += it.w + GAP
        const ang = xc / RC
        const pos = radial(phi + ang).multiplyScalar(RC).setY(yJ - 44 - it.h / 2)
        L.cards.push({ ...it, j, a: phi + ang * 0.45, pos, side: xc < -1 ? 'right' : 'left', top: yJ - 44 })
        bottom = Math.min(bottom, yJ - 44 - it.h)
      })
    }
    L.stops.push({
      phi,
      yJ,
      // the label-to-last-card span, centred in the free band (+9: the camera looks slightly down)
      cy: (yJ + (small ? 40 : 60) + bottom) / 2 + (band.top + band.bot) / 2 - H / 2 - 9,
      label: radial(phi)
        .multiplyScalar(RC)
        .add(right(phi).multiplyScalar(small ? 30 + 180 : 28 + 180))
        .setY(yJ + 24),
    })
    yJ = bottom - (small ? 120 : 150)
  })
  for (const c of L.cards) {
    c.port = c.pos
      .clone()
      .add(right(c.a).multiplyScalar(((c.side === 'left' ? -1 : 1) * c.w) / 2))
      .setY(c.top - 26) // the card's port sits 26px below its top edge
    ports[c.id] = c.side
  }
  L.top = 200
  L.bottom = yJ
  return L
}

// CSS matrices, as three's CSS3DRenderer writes them.
function objectCSS(pos, a) {
  const m = new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a), new THREE.Vector3(1, 1, 1))
  const e = m.elements
  return `translate(-50%,-50%) matrix3d(${[e[0], e[1], e[2], e[3], -e[4], -e[5], -e[6], -e[7], e[8], e[9], e[10], e[11], e[12], e[13], e[14], e[15]].map(n6).join(',')})`
}
function cameraCSS() {
  const e = camera.matrixWorldInverse.elements
  const f = camera.projectionMatrix.elements[5] * (H / 2)
  return {
    f,
    t: `translateZ(${n6(f)}px) matrix3d(${[e[0], -e[1], e[2], e[3], e[4], -e[5], e[6], e[7], e[8], -e[9], e[10], e[11], e[12], -e[13], e[14], e[15]].map(n6).join(',')}) translate(${n6(cx)}px,${n6(H / 2)}px)`,
  }
}

// ---------------- WebGL: trunk, branches, dust (materials shared with the hero and roots) ----------------
function buildGL() {
  const renderer = makeRenderer(canvas.value)
  return renderer && { renderer, scene3: null, uniforms: [], fades: [], lit: new Map(), disposables: [] }
}

function buildScene() {
  if (!gl) return
  for (const d of gl.disposables) d.dispose()
  Object.assign(gl, { disposables: [], uniforms: [], fades: [], lit: new Map() })
  const scene3 = new THREE.Scene()
  gl.scene3 = scene3
  const add = (geo, opts) => {
    const { material, u } = glow(opts)
    gl.disposables.push(geo, material)
    gl.uniforms.push(u)
    scene3.add(new THREE.Mesh(geo, material))
    return u
  }

  // Trunk: the hero's fibres, twisting round a vertical axis and swelling a little at each stop. Drawn at
  // the page trunk's on-screen width and strength (the axis sits D away, where 1px renders as P/D px),
  // with the back strands dimmed like the page trunk's, so the crossfade at the scene's edges reads as
  // one trunk.
  const P = H / 2 / Math.tan((FOV * Math.PI) / 360)
  const k = (RC + P) / P
  const y0 = lay.top + 2200
  const y1 = lay.bottom - 2200
  const rate = TAU / 700
  const env = (y) => 1 + lay.stops.reduce((t, st) => t + 0.45 * Math.exp(-(((y - st.yJ) / 110) ** 2)), 0)
  FIBRES.slice(0, 5).forEach((f, i) => {
    const pts = []
    for (let y = y0; y >= y1; y -= 16) {
      const th = y * rate * f[1] + f[2]
      const r = RT * f[0] * env(y)
      pts.push(new THREE.Vector3(Math.sin(th) * r, y, Math.cos(th) * r))
    }
    const curve = new THREE.CatmullRomCurve3(pts)
    const len = curve.getLength()
    const segs = pts.length * 2
    const back = { range: RT * 1.6, min: 0.3 } // relative to the axis: front strands full, back ones dim
    add(new THREE.TubeGeometry(curve, segs, (f[3] / 2) * k, 5), { color: COLORS.trunk, alpha: f[4], len, flow: i < 3 ? 1 : 0, ...back })
    if (i < 2) {
      add(new THREE.TubeGeometry(curve, segs, 5.5 * k, 6), { color: COLORS.trunk, alpha: 0.045, ...back })
      add(new THREE.TubeGeometry(curve, segs, 2.5 * k, 6), { color: COLORS.trunk, alpha: 0.09, ...back })
    }
  })

  // Branches: from the trunk to each card's connection point; a gold knot where each stop joins.
  const knot = new THREE.SphereGeometry(5, 12, 8)
  const gold = new THREE.MeshBasicMaterial({ color: COLORS.gold })
  gl.disposables.push(knot, gold)
  lay.stops.forEach((st) => {
    const m = new THREE.Mesh(knot, gold)
    m.position.copy(radial(st.phi).multiplyScalar(RT * 1.2)).setY(st.yJ)
    scene3.add(m)
  })
  lay.cards.forEach((c) => {
    const st = lay.stops[c.j]
    const d = c.a - st.phi
    const J = lay.small ? radial(st.phi).multiplyScalar(RT * 0.9).setY(c.port.y + 40) : radial(st.phi + d * 0.35).multiplyScalar(RT * 0.9).setY(st.yJ - 6)
    const out = right(c.a).multiplyScalar(c.side === 'left' ? -1 : 1) // away from the card's edge
    // leave the trunk outward and a little down, arrive level with the port from the trunk's side
    const c1 = J.clone().lerp(c.port, 0.35).setY(J.y - 4)
    const c2 = c.port.clone().add(out.multiplyScalar(lay.small ? 30 : 80))
    const curve = new THREE.CubicBezierCurve3(J, c1, c2, c.port)
    const len = curve.getLength()
    // tapering from the trunk to the card, like the page's branches
    const u1 = add(taperedTube(curve, 48, 6, (t) => 2.6 - 1.6 * t), { color: COLORS.branch, alpha: 0.75, len, flow: -1 })
    const u2 = add(new THREE.TubeGeometry(curve, 48, 5, 6), { color: COLORS.branch, alpha: 0.06, len })
    gl.lit.set(c.id, [u1, u2])
    gl.fades.push([u1, c.j], [u2, c.j]) // dims with its card's stop
  })
  setLit()

  // Dust: a slow cloud of motes round the tree, a few of them warm.
  const d = dust({
    count: 700,
    place: (rnd) => {
      const th = rnd() * TAU
      const rad = 120 + rnd() ** 0.7 * 1500
      return [Math.sin(th) * rad, lay.bottom - 900 + rnd() * (lay.top - lay.bottom + 1800), Math.cos(th) * rad]
    },
  })
  gl.disposables.push({ dispose: d.dispose })
  gl.dust = d.points
  gl.dustU = d.u
  scene3.add(gl.dust)
}

// ---------------- sizing ----------------
let sizing = false
let again = false
async function resize() {
  if (sizing) return (again = true) // one at a time; a resize that lands meanwhile runs right after
  sizing = true
  again = false
  const el = scene.value
  W = el.clientWidth
  H = el.clientHeight
  cx = narrow.value ? SPINE : W / 2
  const p = plan()
  const sig = p.out.map((st) => st.items.map((it) => it.id).join('+')).join('|')
  if (sig !== stops.value.map((st) => st.items.map((it) => it.id).join('+')).join('|')) {
    // the stops changed (a breakpoint): keep the visitor on the stop holding the same first card
    const keep = stops.value[current.value]?.items[0]?.id
    stops.value = p.out
    await nextTick()
    const j = Math.max(0, p.out.findIndex((st) => st.items.some((it) => it.id === keep)))
    s = target = j
    vel = 0
  }
  lay = layout(p)
  // the trunk stands at cx: an off-centre projection (the CSS side uses the same origin)
  const full = 2 * Math.max(cx, W - cx)
  camera.aspect = full / H
  camera.setViewOffset(full, H, full / 2 - cx, 0, W, H)
  camera.updateProjectionMatrix()
  view.value.style.perspectiveOrigin = `${cx}px 50%`
  cam.value.style.transformOrigin = `${cx}px 50%` // the camera turns about the trunk, not the screen centre
  for (const c of lay.cards) cardEls[c.id].style.transform = objectCSS(c.pos, c.a)
  lay.stops.forEach((st, j) => labelEls[j] && (labelEls[j].style.transform = objectCSS(st.label, st.phi)))
  if (gl) {
    gl.renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    gl.renderer.setSize(W, H, false)
    buildScene()
  }
  lastKey = ''
  placeIndicator()
  sizing = false
  if (again) return resize()
  kick()
}

// ---------------- frame ----------------
function frame(now) {
  raf = 0
  if (!visible || openProject.value || !lay) return
  const dt = last ? Math.min(now - last, 50) / 1000 : 0
  last = now
  if (motionOn.value) time += dt
  if (!drag?.moved && !wheeling) {
    if (prefersReduced.value) {
      s = target
      vel = 0
    } else {
      // a spring with real velocity: a flick carries on, and a new target retargets mid-flight
      vel += (SPRING.k * (target - s) - SPRING.c * vel) * dt
      s += vel * dt
      if (Math.abs(target - s) < 0.0005 && Math.abs(vel) < 0.002) {
        s = target
        vel = 0
      }
    }
  }
  const k = 1 - Math.exp(-dt * 3) // pointer tilt follows softly
  tilt.x += (tilt.tx - tilt.x) * k
  tilt.y += (tilt.ty - tilt.y) * k
  const c = clamp(Math.round(s), 0, S() - 1)
  if (c !== current.value) current.value = c
  draw()
  raf = requestAnimationFrame(frame)
}

function draw() {
  const P = H / 2 / Math.tan((FOV * Math.PI) / 360) // focal length in px: depth P renders at 1:1
  const D = RC + P
  const n = lay.stops.length
  const g0 = clamp(Math.floor(s), 0, n - 1)
  const g1 = Math.min(n - 1, g0 + 1)
  const ty = lay.stops[g0].cy + (lay.stops[g1].cy - lay.stops[g0].cy) * smooth(clamp(s - g0, 0, 1))
  // the section's place in the viewport moves the camera down the tree as the page scrolls
  const r = scene.value.getBoundingClientRect()
  const live = motionOn.value && !prefersReduced.value
  // (gentler on phones, where the stack fills the band and a full drift would reach the heading)
  const p = live ? clamp((r.top + r.height / 2 - innerHeight / 2) / innerHeight, -1.2, 1.2) * (lay.small ? 0.35 : 1) : 0
  const phi = s * STEP + (live ? tilt.x * 0.05 : 0)
  const lift = live ? tilt.y * 36 : 0
  const key = `${s.toFixed(4)}|${p.toFixed(4)}|${phi.toFixed(4)}|${lift.toFixed(2)}|${W}|${H}`
  const moved = key !== lastKey
  if (!moved && !motionOn.value && !litDirty) return
  lastKey = key
  litDirty = false

  if (moved) {
    camera.position.set(Math.sin(phi) * D, ty + 70 + p * H * 0.55 - lift, Math.cos(phi) * D)
    camera.lookAt(0, ty + p * H * 0.18, 0)
    camera.updateMatrixWorld()
    const { f, t } = cameraCSS()
    view.value.style.perspective = `${n6(f)}px`
    cam.value.style.transform = t
    // cards face out from the trunk: they fade as they turn away, and other stops stay quieter
    const eye = camera.position
    for (const c of lay.cards) {
      const dot = radial(c.a).dot(eye.clone().sub(c.pos).normalize())
      setFade(cardEls[c.id], sstep(0.2, 0.75, dot) * (1 - 0.6 * Math.min(1, Math.abs(c.j - s))))
    }
    lay.stops.forEach((st, j) => {
      const dot = radial(st.phi).dot(eye.clone().sub(st.label).normalize())
      if (labelEls[j]) setFade(labelEls[j], sstep(0.35, 0.8, dot) * (1 - 0.75 * Math.min(1, Math.abs(j - s))))
    })
  }
  if (gl?.scene3) {
    for (const u of gl.uniforms) {
      u.uTime.value = time
      u.uFocus.value = D
    }
    for (const [u, j] of gl.fades) u.uFade.value = 1 - 0.75 * Math.min(1, Math.abs(j - s))
    gl.dustU.uTime.value = time
    gl.dustU.uScale.value = P * gl.renderer.getPixelRatio()
    gl.dust.rotation.y = time * 0.012
    gl.renderer.render(gl.scene3, camera)
  }
}
const fades = new WeakMap()
function setFade(el, o) {
  const v = o.toFixed(2)
  if (fades.get(el) === v) return
  fades.set(el, v)
  el.style.opacity = v // never visibility: a faded card must stay focusable (focus turns the tree to it)
  el.style.pointerEvents = o < 0.35 ? 'none' : ''
}

function setLit() {
  if (!gl) return
  for (const [id, us] of gl.lit) for (const u of us) u.uLit.value = props.lit.includes(id) ? 1 : 0
  litDirty = true
  kick()
}
watch(() => props.lit, setLit)

function kick() {
  if (!raf && visible) {
    last = 0
    raf = requestAnimationFrame(frame)
  }
}

// ---------------- input: drag / swipe, sideways wheel, keys, tabs, pointer tilt ----------------
function go(j, moveFocus = false) {
  target = clamp(Math.round(j), 0, S() - 1)
  touched.value = true
  if (moveFocus && cam.value.contains(document.activeElement)) {
    const id = stops.value[target]?.items[0]?.id
    cardEls[id]?.querySelector('button, a, [tabindex]')?.focus({ preventScroll: true })
  }
  kick()
}
const goGroup = (gi) => go(stops.value.findIndex((st) => st.gi === gi))
const step = (dir) => go((dir > 0 ? Math.floor(target + 0.01) : Math.ceil(target - 0.01)) + dir)

let drag = null
let swallowClick = false
// past the first and last stop the tree gives, with more resistance the further it's pulled
const rubber = (v) => {
  const max = S() - 1
  const over = v < 0 ? v : v > max ? v - max : 0
  return over ? v - over + Math.sign(over) * (1 - 1 / (Math.abs(over) * 1.8 + 1)) * 0.5 : v
}
function onDown(e) {
  if (e.button > 0 || drag) return // the first pointer owns the gesture (no jumps when a second finger lands)
  drag = { x: e.clientX, y: e.clientY, s0: s, raw0: s, moved: false, id: e.pointerId, t: performance.now(), lx: e.clientX }
}
function onMove(e) {
  if (e.pointerType === 'mouse' && !drag) {
    // decorative parallax for fine pointers: the tree turns a touch toward the pointer
    const r = scene.value.getBoundingClientRect()
    tilt.tx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1)
    tilt.ty = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1)
    kick()
  }
  if (!drag || e.pointerId !== drag.id) return
  const dx = e.clientX - drag.x
  if (!drag.moved) {
    if (Math.abs(dx) < 8) return
    if (Math.abs(e.clientY - drag.y) > Math.abs(dx)) return (drag = null) // a vertical gesture: the page scrolls
    drag.moved = true
    touched.value = true
    try {
      scene.value.setPointerCapture(e.pointerId) // keeps the drag when the pointer leaves the scene
    } catch {
      /* the pointer was already released: nothing to hold */
    }
  }
  const per = W * (narrow.value ? 0.7 : 0.45) // px of drag per stop
  const now = performance.now()
  const dts = Math.max(1, now - drag.t) / 1000
  vel = vel * 0.6 + (-(e.clientX - drag.lx) / per / dts) * 0.4 // smoothed, in stops per second
  drag.t = now
  drag.lx = e.clientX
  s = rubber(drag.s0 - dx / per)
  target = s
  kick()
}
function onUp(e) {
  if (!drag || e.pointerId !== drag.id) return
  if (drag.moved) {
    if (performance.now() - drag.t > 80) vel = 0 // held still before letting go: no fling
    // momentum: aim where the flick would carry the tree, and always move at least one stop on a clear flick
    let j = Math.round(s + vel * 0.22)
    if (j === Math.round(drag.s0) && Math.abs(s - drag.s0) > 0.12) j += Math.sign(s - drag.s0)
    go(j)
    swallowClick = true
  }
  drag = null
}
function onClickCapture(e) {
  if (!swallowClick) return
  swallowClick = false
  e.preventDefault()
  e.stopPropagation()
}
let wheelT = 0
let wheeling = false
function onWheel(e) {
  if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return // vertical: the page scrolls on
  e.preventDefault()
  // trackpads move the tree directly; it settles on the nearest stop once the fingers lift
  wheeling = true
  touched.value = true
  s = rubber(clamp(s + e.deltaX / 500, -0.3, S() - 0.7))
  target = s
  vel = 0
  clearTimeout(wheelT)
  wheelT = setTimeout(() => {
    wheeling = false
    go(Math.round(s))
  }, 140)
  kick()
}
function onKey(e) {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
  e.preventDefault()
  go(Math.round(target) + (e.key === 'ArrowRight' ? 1 : -1), true) // focus moves with the tree
}
// Tabbing onto a card turns its stop to face the viewer (and the clipped view never scrolls itself).
function onFocusIn(id) {
  view.value.scrollLeft = view.value.scrollTop = 0
  const j = stops.value.findIndex((st) => st.items.some((it) => it.id === id))
  if (j >= 0 && j !== target) go(j)
}
const onLeave = () => {
  tilt.tx = tilt.ty = 0
  kick()
}

// ---------------- the tabs' sliding indicator ----------------
const indicator = ref({ x: 0, w: 0 })
function placeIndicator() {
  const tab = tabsEl.value?.querySelectorAll('.tab')[curGroup.value]
  if (tab) indicator.value = { x: tab.offsetLeft, w: tab.offsetWidth }
}
watch(curGroup, placeIndicator)

// ---------------- lifecycle ----------------
let ro
let io
const onVisibility = () => !document.hidden && kick()
onMounted(() => {
  gl = buildGL()
  ro = new ResizeObserver(resize)
  ro.observe(scene.value)
  document.fonts?.ready.then(resize) // card heights settle once the font loads
  io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting
    kick()
  })
  io.observe(scene.value)
  scene.value.addEventListener('wheel', onWheel, { passive: false })
  document.addEventListener('visibilitychange', onVisibility)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  clearTimeout(wheelT)
  ro.disconnect()
  io.disconnect()
  document.removeEventListener('visibilitychange', onVisibility)
  if (gl) {
    for (const d of gl.disposables) d.dispose()
    gl.renderer.dispose()
  }
})
watch(narrow, resize)
watch([motionOn, openProject], kick)
</script>

<template>
  <div
    ref="scene"
    class="scene tree-scene"
    @pointerdown="onDown"
    @pointermove="onMove"
    @pointerup="onUp"
    @pointercancel="drag = null"
    @pointerleave="onLeave"
    @click.capture="onClickCapture"
    @keydown="onKey"
  >
    <canvas ref="canvas" class="gl" aria-hidden="true"></canvas>
    <span class="trunk-anchor" aria-hidden="true"></span>

    <!-- the 3D world: CSS perspective + camera matrix, cards placed by JS -->
    <div ref="view" class="view">
      <div ref="cam" class="cam">
        <div v-for="(st, j) in stops" :key="st.label + j" :ref="(el) => (labelEls[j] = el)" class="obj stop-label" aria-hidden="true">
          {{ st.label }}
        </div>
        <div v-for="g in groups" :key="g.name" class="branch" :class="g.cls" role="group" :aria-label="g.name">
          <div v-for="it in g.items" :key="it.id" :ref="(el) => (cardEls[it.id] = el)" class="obj card" @focusin="onFocusIn(it.id)">
            <div class="lift">
              <slot name="card" :item="it" :group="g" :port="ports[it.id] ?? 'left'" />
            </div>
          </div>
        </div>
      </div>
    </div>

    <slot name="head" />

    <div class="hud-nav">
      <button class="arrow-btn glass" type="button" :aria-label="`Previous ${noun}`" :disabled="current === 0" @click="step(-1)">
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M12.5 4.5L7 10l5.5 5.5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" /></svg>
      </button>
      <div ref="tabsEl" class="tabs glass">
        <span class="indicator" aria-hidden="true" :style="{ transform: `translateX(${indicator.x}px)`, width: `${indicator.w}px` }"></span>
        <button
          v-for="(g, gi) in groups"
          :key="g.name"
          type="button"
          class="tab"
          :aria-current="curGroup === gi ? 'true' : null"
          :aria-label="g.name"
          @click="goGroup(gi)"
        >
          <span class="tab-text">{{ g.short ?? g.name }}</span>
        </button>
      </div>
      <button class="arrow-btn glass" type="button" :aria-label="`Next ${noun}`" :disabled="current === stops.length - 1" @click="step(1)">
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M7.5 4.5L13 10l-5.5 5.5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" /></svg>
      </button>
    </div>
    <p class="hint" :class="{ gone: touched }" aria-hidden="true">{{ narrow ? 'Swipe to look around' : 'Drag or use ← → to look around the tree' }}</p>
  </div>
</template>

<style scoped>
.scene {
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  position: relative;
  height: 100svh;
  min-height: 520px;
  overflow: hidden;
  touch-action: pan-y; /* vertical swipes scroll the page; horizontal ones turn the tree */
  user-select: none;
  cursor: grab;
}
.scene:active {
  cursor: grabbing;
}
/* The scene's trunk fades in and out at the edges, crossfading with the page trunk (TreeTrunk masks the same band). */
.gl,
.view {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.gl {
  pointer-events: none;
  -webkit-mask-image: linear-gradient(transparent, #000 18%, #000 82%, transparent);
  mask-image: linear-gradient(transparent, #000 18%, #000 82%, transparent);
}
.trunk-anchor {
  position: absolute;
  top: 0;
  left: 50%;
}
.view {
  overflow: hidden;
  pointer-events: none;
}
.cam,
.branch {
  position: absolute;
  inset: 0;
  transform-style: preserve-3d;
  pointer-events: none;
}
.obj {
  position: absolute;
  top: 0;
  left: 0;
  transform-style: preserve-3d;
  backface-visibility: hidden;
  pointer-events: auto;
  transition: opacity 0.2s linear;
}
/* Hover and focus lift a card toward the viewer; a press settles it back a little (feedback that the
   card heard the click). Transitions, so a quick in-and-out retargets instead of restarting. */
.lift {
  backface-visibility: hidden;
  transition: transform 0.24s var(--ease-out);
}
@media (hover: hover) and (pointer: fine) {
  .card:hover .lift {
    transform: translateZ(26px);
  }
}
.card:focus-within .lift {
  transform: translateZ(26px);
}
.card:active .lift {
  transform: translateZ(8px) scale(0.985);
  transition-duration: 0.12s;
}
.stop-label {
  width: 360px;
  color: var(--ink);
  font: 600 15px/1.3 var(--font-head);
  letter-spacing: -0.005em;
  pointer-events: none;
}

/* ---------- overlay: heading (slot), stop controls, hint ---------- */
.scene :slotted(.hud-head) {
  position: absolute;
  top: clamp(88px, 14svh, 120px);
  left: max(var(--gutter), calc((100% - var(--maxw)) / 2 + var(--gutter)));
  margin: 0;
  pointer-events: none;
}
.hud-nav {
  position: absolute;
  left: 50%;
  bottom: clamp(36px, 7svh, 64px);
  display: flex;
  align-items: center;
  gap: 10px;
  transform: translateX(-50%);
}
.tabs {
  position: relative;
  display: flex;
  gap: 4px;
  padding: 4px;
  border-radius: var(--r-ctl);
}
/* one pill that slides to the active tab, rather than one fading out while another fades in */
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
  padding: 9px 12px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--ink-3);
  font: 500 13px/1.2 var(--font-body);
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
.tab[aria-current] {
  color: var(--accent);
}
.tab:active,
.arrow-btn:active:not(:disabled) {
  transform: scale(0.96);
}
.arrow-btn {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border-radius: var(--r-ctl);
  color: var(--ink-2);
  cursor: pointer;
  transition:
    border-color 0.2s ease,
    color 0.2s ease,
    opacity 0.2s ease,
    transform 0.12s var(--ease-out);
}
@media (hover: hover) and (pointer: fine) {
  .arrow-btn:hover:not(:disabled) {
    border-color: color-mix(in srgb, var(--accent) 60%, transparent);
    color: var(--accent);
  }
}
.arrow-btn:disabled {
  opacity: 0.35;
  cursor: default;
}
.hint {
  position: absolute;
  left: 50%;
  bottom: clamp(12px, 2.5svh, 28px);
  margin: 0;
  color: var(--ink-3);
  font: 500 12px/1.2 var(--font-mono);
  white-space: nowrap;
  transform: translateX(-50%);
  transition: opacity 0.6s ease;
  pointer-events: none;
}
/* learned once, then out of the way */
.hint.gone {
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .indicator,
  .lift {
    transition: none;
  }
}

/* short viewports (e.g. a laptop at 150% scaling): a smaller heading leaves the stage to the tree */
@media (max-height: 700px) {
  .scene :slotted(.hud-head) {
    top: 80px;
  }
  .scene :slotted(.hud-head h2) {
    font-size: 30px;
  }
  .scene :slotted(.hud-head .eyebrow) {
    margin-bottom: 8px;
  }
}

@media (max-width: 860px) {
  .trunk-anchor {
    left: 28px; /* SPINE */
  }
  .scene :slotted(.hud-head) {
    left: var(--spine-inset);
    top: 84px;
  }
  /* small screens: dots for the branches */
  .indicator {
    display: none;
  }
  .tab {
    width: 10px;
    height: 10px;
    padding: 0;
    border-radius: 50%;
    background: var(--line-strong);
    transition: background-color 0.2s ease;
  }
  .tab[aria-current] {
    background: var(--accent);
  }
  .tab-text {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
  }
  .tabs {
    gap: 10px;
    padding: 16px 14px;
  }
  .hint {
    font-size: 11px;
  }
}
</style>
