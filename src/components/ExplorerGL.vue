<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import * as THREE from 'three'
import { glow, dust, renderer as makeRenderer, windowCamera, COLORS } from '../glow3d.js'

/*
 * The project view's explorer in 3D, drawn with the same light as the page's tree. The ring the cards ride
 * on is a tilted circle (its tilt matches the cards' ellipse, ry/rx), with three fibres wound round it that
 * turn with the cards; the outer spiral of branches is a strand with depth (its far side dimmer). Motes
 * drift inside the ring.
 *
 * Two canvases share one scene: the far half sits under the core's light and the cards behind it, the
 * near half over them, so the cards still wind round the light. The camera is all but orthographic, so
 * the 3D shapes land exactly where the 2D layout (orbit.js) puts the cards and labels.
 */
const props = defineProps({
  geo: { type: Object, default: null }, // { W, H, cx, cy, rx, ry, line: [[x, y, angle]] }
})
const emit = defineEmits(['fail'])

const rear = ref(null)
const front = ref(null)
let rR = null
let rF = null
const view = windowCamera(4)
let scene = null
let spin = null
let motes = null
let uniforms = []
let dustU = null
let disposables = []
let time = 0
let lastT = 0
let P = 1

function build() {
  const g = props.geo
  if (!rR || !g) return
  for (const d of disposables) d.dispose()
  disposables = []
  uniforms = []
  scene = new THREE.Scene()
  const add = (geo, opts, parent) => {
    const { material, u } = glow(opts)
    disposables.push(geo, material)
    uniforms.push(u)
    parent.add(new THREE.Mesh(geo, material))
    return u
  }
  const sinA = Math.min(0.999, g.ry / g.rx)
  const cosA = Math.sqrt(1 - sinA * sinA)
  const R = g.rx * 0.8 // the bough runs just inside the cards
  const depth = { range: R * cosA, min: 0.4 } // far half dim, near half full

  // the ring: a circle in a tilted plane, spinning about its own axis
  const tilt = new THREE.Group()
  tilt.position.set(g.cx, -g.cy, 0)
  tilt.rotation.x = Math.asin(sinA)
  spin = new THREE.Group()
  tilt.add(spin)
  scene.add(tilt)
  const circle = (fn) => new THREE.CatmullRomCurve3(Array.from({ length: 180 }, (_, j) => fn((j / 180) * Math.PI * 2)), true)
  const core = circle((t) => new THREE.Vector3(R * Math.cos(t), 0, R * Math.sin(t)))
  const len = core.getLength()
  add(new THREE.TubeGeometry(core, 240, 1.3, 5, true), { color: COLORS.trunk, alpha: 0.85, len, flow: 1, ...depth }, spin)
  add(new THREE.TubeGeometry(core, 240, 6, 6, true), { color: COLORS.trunk, alpha: 0.05, ...depth }, spin)
  // three fibres wound round it, like the trunk's strands
  ;[0, 2.1, 4.2].forEach((p, i) => {
    const f = circle((t) => {
      const w = 11 * t + p
      const rf = 6 + i
      return new THREE.Vector3((R + Math.cos(w) * rf) * Math.cos(t), Math.sin(w) * rf, (R + Math.cos(w) * rf) * Math.sin(t))
    })
    add(new THREE.TubeGeometry(f, 360, 0.7 - i * 0.12, 4, true), { color: i ? COLORS.branch : COLORS.trunk, alpha: 0.7 - i * 0.12, len: f.getLength(), flow: i === 0 ? -1 : 0, ...depth }, spin)
  })

  // the outer spiral: depth from its angle round the centre (bottom near, top far), a fine twin beside it
  const zOf = (a) => Math.sin(a) * R * cosA * 1.2
  const sp = new THREE.CatmullRomCurve3(g.line.map(([x, y, a]) => new THREE.Vector3(x, -y, zOf(a))))
  const spLen = sp.getLength()
  add(new THREE.TubeGeometry(sp, 400, 1.1, 5), { color: COLORS.trunk, alpha: 0.6, len: spLen, flow: -1, ...depth }, scene)
  const twin = new THREE.CatmullRomCurve3(g.line.map(([x, y, a]) => new THREE.Vector3(x + 3, -y - 5, zOf(a) - 8)))
  add(new THREE.TubeGeometry(twin, 400, 0.55, 4), { color: COLORS.branch, alpha: 0.35, ...depth }, scene)

  // motes drifting inside the ring
  const md = dust({
    count: 90,
    size: [2, 4],
    alpha: 0.55,
    seed: 23,
    place: (rnd) => {
      const t = rnd() * Math.PI * 2
      const r = R * (0.2 + rnd() * 1.1)
      return [r * Math.cos(t), (rnd() - 0.5) * 120, r * Math.sin(t)]
    },
  })
  disposables.push({ dispose: md.dispose })
  dustU = md.u
  motes = md.points
  tilt.add(motes)

  for (const r of [rR, rF]) {
    r.setPixelRatio(Math.min(devicePixelRatio, 2))
    r.setSize(g.W, g.H, false)
  }
  P = view.set(g.W, g.H)
}

// Called by the explorer every frame it renders: the ring's rotation (in turns) and the scene's fade-in.
function draw(phi, fade) {
  if (!scene) return
  const now = performance.now()
  time += lastT ? Math.min(now - lastT, 50) / 1000 : 0
  lastT = now
  spin.rotation.y = -phi * Math.PI * 2 // turns with the cards (growing phi is clockwise on screen)
  motes.rotation.y = -phi * Math.PI * 2 * 0.4
  for (const u of uniforms) {
    u.uTime.value = time
    u.uFocus.value = P
    u.uFade.value = fade
  }
  dustU.uTime.value = time
  dustU.uScale.value = P * rR.getPixelRatio()
  dustU.uAlpha.value = 0.55 * fade
  for (const [r, clip] of [
    [rR, 1],
    [rF, -1],
  ]) {
    for (const u of uniforms) u.uClip.value = clip
    r.render(scene, view.cam)
  }
}
// a pause in between frames shouldn't jump the light forward
const rest = () => (lastT = 0)
defineExpose({ draw, rest })

onMounted(() => {
  rR = makeRenderer(rear.value)
  rF = rR && makeRenderer(front.value)
  if (!rR || !rF) return emit('fail')
  build()
})
onBeforeUnmount(() => {
  for (const d of disposables) d.dispose()
  rR?.dispose()
  rF?.dispose()
})
watch(() => props.geo, build)
</script>

<template>
  <canvas ref="rear" class="ex-gl rear" aria-hidden="true"></canvas>
  <canvas ref="front" class="ex-gl front" aria-hidden="true"></canvas>
</template>

<style scoped>
.ex-gl {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.rear {
  z-index: 8; /* under the core's light (20) and the cards behind it */
}
.front {
  z-index: 28; /* over the light, under the cards in front of it (30+) */
}
</style>
