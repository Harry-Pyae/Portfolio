<script setup>
import { watch, ref, onMounted, onBeforeUnmount } from 'vue'
import * as THREE from 'three'
import { motionOn, prefersReduced, openProject } from '../state.js'
import { glow, dust, taperedTube, renderer as makeRenderer, windowCamera, COLORS } from '../glow3d.js'

/*
 * The hero's tree in 3D: the same fibres SpiralShowcase lays out (stage px; z = depth toward the viewer),
 * drawn as tubes of light. Above the waist the canopy turns slowly about the trunk and its forks sway;
 * below it the turn eases to zero, so at the stage's bottom edge the fibres sit exactly where the page
 * trunk picks them up. Back strands are dimmer than front ones, motes drift up round the trunk, and the
 * eye shifts a little with the pointer (parallax: only what is in front of or behind z = 0 moves).
 */
const props = defineProps({
  data: { type: Object, default: null }, // { W, H, axisX, fibres: [{ pts: [[x,y,z]], w, k }], forks: [{ pts, w, k }], R }
  active: { type: Boolean, default: true }, // the hero is on screen
})
const emit = defineEmits(['fail'])

const canvas = ref(null)
let r = null
const view = windowCamera(30)
let scene = null
let uniforms = []
let dustU = null
let dustGroup = null
let disposables = []
let P = 1
let raf = 0
let last = 0
let time = 0
const tilt = { x: 0, y: 0, tx: 0, ty: 0 }

function build() {
  const d = props.data
  if (!r || !d) return
  for (const x of disposables) x.dispose()
  disposables = []
  uniforms = []
  scene = new THREE.Scene()
  const add = (geo, opts, twist = true) => {
    const { material, u } = glow(opts)
    if (twist) {
      u.uAxisX.value = d.axisX
      u.uSpan.value = d.H
    }
    disposables.push(geo, material)
    uniforms.push([u, twist])
    scene.add(new THREE.Mesh(geo, material))
    return u
  }
  // depth dimming about z = 0: front strands full strength, back ones as dim as the page trunk's (0.3)
  const back = { range: 40, min: 0.3 }
  d.fibres.forEach((f, i) => {
    const curve = new THREE.CatmullRomCurve3(f.pts.map(([x, y, z]) => new THREE.Vector3(x, -y, z)))
    const len = curve.getLength()
    // a touch wider and brighter than the 2D strokes: thin tubes lose a little to anti-aliasing
    add(new THREE.TubeGeometry(curve, 240, f.w * 0.6, 5), { color: COLORS.trunk, alpha: Math.min(1, f.k * 1.15), len, flow: i < 3 ? 1 : 0, ...back })
    if (i < 2) {
      add(new THREE.TubeGeometry(curve, 240, 5.5, 6), { color: COLORS.trunk, alpha: 0.06, ...back })
      add(new THREE.TubeGeometry(curve, 240, 2.5, 6), { color: COLORS.trunk, alpha: 0.12, ...back })
      add(new THREE.TubeGeometry(curve, 240, 0.4, 4), { color: COLORS.pale, alpha: 0.9, range: 24, min: 0 }) // the glint: front only
    }
  })
  d.forks.forEach((f, i) => {
    const curve = new THREE.CatmullRomCurve3(f.pts.map(([x, y, z]) => new THREE.Vector3(x, -y, z)))
    const u = add(taperedTube(curve, 32, 5, (t) => (f.w / 2) * (1 - 0.75 * t)), { color: COLORS.branch, alpha: f.k, len: curve.getLength(), flow: -1, ...back })
    u.uSway.value = 3 + (i % 3)
    u.uSeed.value = i * 1.7
  })
  // motes drifting up round the trunk, turning slowly with it
  const md = dust({
    count: 150,
    size: [2, 4.5],
    alpha: 0.6,
    rise: 7,
    minY: -d.H,
    rangeY: d.H * 0.9,
    place: (rnd) => {
      const th = rnd() * Math.PI * 2
      const rad = 30 + rnd() ** 0.8 * d.R
      return [Math.sin(th) * rad, -d.H * (0.1 + rnd() * 0.9), Math.cos(th) * rad * 0.8]
    },
  })
  disposables.push({ dispose: md.dispose })
  dustU = md.u
  dustGroup = new THREE.Group()
  dustGroup.position.x = d.axisX
  dustGroup.add(md.points)
  scene.add(dustGroup)

  r.setPixelRatio(Math.min(devicePixelRatio, 1.5))
  r.setSize(d.W, d.H, false)
  draw()
}

const live = () => motionOn.value && !prefersReduced.value
function draw() {
  if (!scene) return
  const d = props.data
  // time and tilt only advance while motion runs, so a pause holds the canopy exactly where it is
  P = view.set(d.W, d.H, tilt.x * 14, tilt.y * -8)
  for (const [u, twist] of uniforms) {
    u.uTime.value = time
    u.uFocus.value = P
    if (twist) u.uTwist.value = time * 0.14
  }
  dustU.uTime.value = time
  dustU.uScale.value = P * r.getPixelRatio()
  dustGroup.rotation.y = time * 0.03
  r.render(scene, view.cam)
}

function frame(now) {
  raf = 0
  const dt = last ? Math.min(now - last, 50) / 1000 : 0
  last = now
  time += dt
  const k = 1 - Math.exp(-dt * 2.5) // the eye follows the pointer softly
  tilt.x += (tilt.tx - tilt.x) * k
  tilt.y += (tilt.ty - tilt.y) * k
  draw()
  run()
}
function run() {
  if (raf || !props.active || !live() || document.hidden || openProject.value) return // a project open: the page is hidden behind it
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
// decorative parallax, fine pointers only
function onPointer(e) {
  if (e.pointerType !== 'mouse') return
  tilt.tx = (e.clientX / innerWidth) * 2 - 1
  tilt.ty = (e.clientY / innerHeight) * 2 - 1
}
const onVisibility = () => (document.hidden ? stop() : run())

onMounted(() => {
  r = makeRenderer(canvas.value)
  if (!r) return emit('fail')
  build()
  run()
  addEventListener('pointermove', onPointer, { passive: true })
  document.addEventListener('visibilitychange', onVisibility)
})
onBeforeUnmount(() => {
  stop()
  removeEventListener('pointermove', onPointer)
  document.removeEventListener('visibilitychange', onVisibility)
  for (const x of disposables) x.dispose()
  r?.dispose()
})
watch(() => props.data, build)
watch(
  () => [props.active, motionOn.value, prefersReduced.value, openProject.value],
  () => {
    stop()
    draw() // paused: hold the current frame (the canopy rests where it is)
    run()
  },
)
</script>

<template>
  <canvas ref="canvas" class="hero-gl" aria-hidden="true"></canvas>
</template>

<style scoped>
.hero-gl {
  position: absolute;
  inset: 0;
  z-index: 5; /* between the far and near halves of the card orbit, like the 2D trunk it replaces */
  width: 100%;
  height: 100%;
  pointer-events: none;
  /* fades in at the top; at the bottom it fades out over the 48px where the page's 3D trunk fades in along
     the same lines (TreeTrunk OV), so the hand-over has no edge */
  -webkit-mask-image: linear-gradient(transparent, #000 16%, #000 calc(100% - 48px), transparent);
  mask-image: linear-gradient(transparent, #000 16%, #000 calc(100% - 48px), transparent);
}
</style>
