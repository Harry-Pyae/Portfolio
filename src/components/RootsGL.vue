<script setup>
import { ref, watch, computed, onMounted, onBeforeUnmount } from 'vue'
import * as THREE from 'three'
import { motionOn, prefersReduced } from '../state.js'
import { glow, dust, taperedTube, renderer as makeRenderer, windowCamera, COLORS } from '../glow3d.js'

/*
 * The roots in 3D. TreeTrunk lays out the same curves it draws in 2D, plus a depth profile for each: free
 * roots spread forward or back as they go down, the two roots that reach the earliest projects arch into
 * depth and come back to their cards, rootlets carry on from their parent and reach a little further.
 * The camera is a window onto the page plane (z = 0), so where a root meets the trunk or a card nothing
 * moves; everything in front of or behind the plane shifts with scrolling and the pointer (parallax).
 * Light runs down every root, the free tips sway, and motes drift up out of the dark.
 */
const props = defineProps({
  data: { type: Object, default: null }, // { main: [{ id, k, halo, ctl, wf, zf }], lets: [...], W, y0, y1 }
  lit: { type: Array, default: () => [] }, // project ids whose roots glow (hover, focus, opening)
})
const emit = defineEmits(['fail'])

const canvas = ref(null)
const box = computed(() => (props.data ? { top: props.data.y0, W: props.data.W, H: props.data.y1 - props.data.y0 } : null))
let r = null
const view = windowCamera(30)
let scene = null
let uniforms = []
let litU = new Map()
let dustU = null
let disposables = []
let raf = 0
let last = 0
let time = 0
let visible = false
const eye = { x: 0, y: 0, tx: 0, ty: 0 }

function build() {
  const d = props.data
  if (!r || !d || !d.main.length) return
  for (const x of disposables) x.dispose()
  disposables = []
  uniforms = []
  litU = new Map()
  scene = new THREE.Scene()
  const { W, H } = box.value
  const P3 = (x, y, z) => new THREE.Vector3(x, -(y - d.y0), z) // page px → world (y up, from the band's top)
  const add = (geo, opts) => {
    const { material, u } = glow(opts)
    disposables.push(geo, material)
    uniforms.push(u)
    scene.add(new THREE.Mesh(geo, material))
    return u
  }
  // depth dimming about the page plane: roots reaching back fade, those reaching forward stay bright
  const depth = { range: 260, min: 0.45 }
  for (const rt of d.main) {
    const [a, c1, c2, e] = rt.ctl
    const curve = new THREE.CubicBezierCurve3(P3(...a, rt.zf(0)), P3(...c1, rt.zf(1 / 3)), P3(...c2, rt.zf(2 / 3)), P3(...e, rt.zf(1)))
    const len = curve.getLength()
    const us = [add(taperedTube(curve, 64, 6, (t) => rt.wf(t) / 2), { color: COLORS.trunk, alpha: Math.min(1, rt.k * 1.2), len, flow: -1, ...depth })]
    if (!rt.id) {
      us[0].uSway.value = 4 // free tips drift; a root that reaches a card stays on its port
      us[0].uSeed.value = a[0] * 0.01
    }
    if (rt.halo) us.push(add(taperedTube(curve, 64, 6, (t) => 5.5 * (1 - t) ** 2), { color: COLORS.trunk, alpha: 0.06, ...depth }))
    if (rt.id) litU.set(rt.id, us)
  }
  for (const l of d.lets) {
    const [a, k1, k2, e] = l.ctl
    const z = (t) => l.z0 + (l.z1 - l.z0) * t
    const curve = new THREE.CubicBezierCurve3(P3(...a, z(0)), P3(...k1, z(1 / 3)), P3(...k2, z(2 / 3)), P3(...e, z(1)))
    const u = add(taperedTube(curve, 20, 4, (t) => (l.w0 + (l.w1 - l.w0) * t) / 2), { color: COLORS.branch, alpha: 0.5, len: curve.getLength(), flow: -0.6, ...depth })
    u.uSway.value = 3
    u.uSeed.value = l.seed
  }
  // motes drifting up out of the dark under the roots
  const md = dust({
    count: 140,
    size: [2, 4.5],
    alpha: 0.55,
    rise: 5,
    minY: -H,
    rangeY: H * 0.85,
    seed: 11,
    place: (rnd) => [rnd() * W, -H * (0.25 + rnd() * 0.75), (rnd() - 0.5) * 420],
  })
  disposables.push({ dispose: md.dispose })
  dustU = md.u
  scene.add(md.points)
  setLit()
  r.setPixelRatio(Math.min(devicePixelRatio, 2))
  r.setSize(W, H, false)
  draw()
}

function setLit() {
  for (const [id, us] of litU) for (const u of us) u.uLit.value = props.lit.includes(id) ? 1 : 0
  if (!raf) draw()
}
watch(() => props.lit, setLit)

const live = () => motionOn.value && !prefersReduced.value
function draw() {
  if (!scene) return
  const { W, H } = box.value
  const P = view.set(W, H, eye.x, eye.y)
  for (const u of uniforms) {
    u.uTime.value = time
    u.uFocus.value = P
  }
  dustU.uTime.value = time
  dustU.uScale.value = P * r.getPixelRatio()
  r.render(scene, view.cam)
}

function frame(now) {
  raf = 0
  const dt = last ? Math.min(now - last, 50) / 1000 : 0
  last = now
  time += dt
  // the eye: a little toward the pointer, and lower or higher as the roots pass through the viewport
  const rc = canvas.value.getBoundingClientRect()
  const scroll = Math.max(-1, Math.min(1, (rc.top + rc.height / 2 - innerHeight / 2) / innerHeight))
  const k = 1 - Math.exp(-dt * 3)
  eye.x += (eye.tx * 18 - eye.x) * k
  eye.y += (eye.ty * -10 + scroll * 60 - eye.y) * k
  draw()
  run()
}
function run() {
  if (raf || !visible || !live() || document.hidden) return
  raf = requestAnimationFrame((t) => {
    if (!last) last = t
    frame(t)
  })
}
function stop() {
  cancelAnimationFrame(raf)
  raf = 0
  last = 0
}
function onPointer(e) {
  if (e.pointerType !== 'mouse') return
  eye.tx = (e.clientX / innerWidth) * 2 - 1
  eye.ty = (e.clientY / innerHeight) * 2 - 1
}
const onVisibility = () => (document.hidden ? stop() : run())

let io
onMounted(() => {
  r = makeRenderer(canvas.value)
  if (!r) return emit('fail')
  build()
  io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting
    visible ? run() : stop()
  })
  io.observe(canvas.value)
  addEventListener('pointermove', onPointer, { passive: true })
  document.addEventListener('visibilitychange', onVisibility)
})
onBeforeUnmount(() => {
  stop()
  io?.disconnect()
  removeEventListener('pointermove', onPointer)
  document.removeEventListener('visibilitychange', onVisibility)
  for (const x of disposables) x.dispose()
  r?.dispose()
})
watch(() => props.data, build)
watch([motionOn, prefersReduced], () => {
  stop()
  draw()
  run()
})
</script>

<template>
  <canvas
    v-if="box"
    ref="canvas"
    class="roots-gl"
    aria-hidden="true"
    :style="{ top: `${box.top}px`, width: `${box.W}px`, height: `${box.H}px` }"
  ></canvas>
</template>

<style scoped>
.roots-gl {
  position: absolute;
  left: 0;
  pointer-events: none;
}
</style>
