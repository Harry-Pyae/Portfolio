// A jump through space, for travelling to a project: stars stream past from a vanishing point, speed up
// into streaks, then slow to a stop at the destination, which glows as it comes into view.
// And the way there is the tree itself (the cosmic tree the portfolio grows on): the jump dives into its
// trunk and flies along it, its fibres twisting round the way ahead, past branches forking away with
// other projects' buds at their tips; then the trunk narrows to one branch, which leads to the
// destination. Canvas 2D: a few hundred streaks in eight batches, the wood in depth bands.
//
// Four ways to travel (`mode`):
// - 'dive'  into the tree, opening a project: into the trunk and along it, as above.
// - 'climb' to another branch: up or down the trunk (`dir` 1: down, to older branches), its limbs
//           reaching out to either side with their projects hanging from them, until the destination's
//           limb (`hops` along) comes level and lights up.
// - 'glide' along the same branch: sideways past its other projects' buds, hanging from it, until the
//           destination's bud (`hops` along, in direction `dir`) comes to rest in the middle.
// - 'back'  out of the tree to the portfolio: the dive in reverse, the stars and the wood falling away
//           behind as the view pulls back to the card it came from (`at`).
//
// One jump runs `duration` seconds. At LOAD of it the screen is covered (the next place can be swapped
// in unseen); at ARRIVE the destination comes into view. Calling play() mid-jump keeps travelling: before
// arrival it loads again under cover, after arrival it speeds up again.
export const LOAD = 0.3
export const ARRIVE = 0.72

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const COLORS = ['#a8ecff', '#f5c451'] // the tree's pale cyan, and a few gold
const N = 360
// the wood (glow3d's trunk, branch and gold)
const TRUNK = [79, 179, 196]
const BRANCH = [95, 174, 156]
const GOLD = [245, 196, 81]
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')
const FIBRES = 9
const NEAR = 0.08 // depth range the wood is drawn over
const FAR = 1.7
const FORK = 0.55 // depth between forks
const depths = (near) => Array.from({ length: 37 }, (_, k) => near * (FAR / near) ** (k / 36)) // denser near the eye
const BANDS = [[0, 0.28, 3.2, 0.5], [0.28, 0.75, 1.9, 0.75], [0.75, 9, 1, 0.45]] // [from, to) depth: width, alpha
// how each kind of travel unfolds over the jump (u: 0 → 1)
const PROFILES = {
  dive: (u) => ({
    cover: 0.94 * smooth(0, 0.22, u) * (1 - smooth(0.66, 0.96, u)), // the places behind, hidden
    speed: 0.12 + 2.8 * smooth(0.04, 0.38, u) * (1 - smooth(0.5, 0.86, u)), // depth per second
    seen: smooth(0, 0.08, u) * (1 - smooth(0.82, 1, u)),
    glow: smooth(0.52, 0.74, u) * (1 - smooth(0.74, 1, u)),
    haze: smooth(0.1, 0.4, u) * (1 - smooth(0.5, 0.8, u)),
    wood: smooth(0.06, 0.28, u) * (1 - smooth(0.74, 0.92, u)),
    narrow: smooth(0.42, 0.72, u), // the trunk gives way to the one branch that leads there
    toward: 1 - smooth(0, 0.35, u), // the vanishing point: from the chosen card (1) to the centre (0)
  }),
  back: (u) => ({
    cover: 0.94 * smooth(0, 0.2, u) * (1 - smooth(0.42, 0.8, u)),
    speed: -(0.12 + 2.6 * smooth(0, 0.22, u) * (1 - smooth(0.4, 0.75, u))),
    seen: smooth(0, 0.06, u) * (1 - smooth(0.6, 0.95, u)),
    glow: 1 - smooth(0, 0.4, u), // the project left behind, dwindling
    haze: smooth(0.05, 0.25, u) * (1 - smooth(0.4, 0.7, u)),
    wood: smooth(0, 0.12, u) * (1 - smooth(0.45, 0.72, u)),
    narrow: 1 - smooth(0.08, 0.42, u), // out along the branch, into the trunk, and out of the tree
    toward: smooth(0.35, 0.95, u), // ...toward the card the visitor came from
  }),
  climb: (u) => ({
    cover: 0.9 * smooth(0, 0.2, u) * (1 - smooth(0.62, 0.92, u)),
    seen: smooth(0, 0.1, u) * (1 - smooth(0.8, 1, u)),
    glow: smooth(0.6, 0.8, u) * (1 - smooth(0.8, 1, u)),
    wood: smooth(0, 0.15, u) * (1 - smooth(0.75, 0.95, u)),
  }),
  glide: (u) => ({
    cover: 0.9 * smooth(0, 0.2, u) * (1 - smooth(0.62, 0.92, u)),
    seen: smooth(0, 0.1, u) * (1 - smooth(0.8, 1, u)),
    glow: smooth(0.6, 0.8, u) * (1 - smooth(0.8, 1, u)),
    wood: smooth(0, 0.15, u) * (1 - smooth(0.75, 0.95, u)),
  }),
}
const along = (u) => smooth(0.05, 0.82, u) // a glide's progress: gathers speed, then settles
const STRANDS = 5 // fibres of the branch glided along

export function warp(canvas) {
  const ctx = canvas.getContext('2d')
  const stars = []
  const vp = { x: 0, y: 0 }
  let from = null
  let W = 0
  let H = 0
  let px = 1
  let raf = 0
  let last = 0
  let u = 0
  let D = 1
  let job = null
  let travel = 0 // how far along the tree, in depth units
  let mode = 'dive'
  // a glide, in buds along the branch: where the shown project is, where it is headed, and the view's
  // position (px) and where it set out from (so a change of course mid-glide never jumps)
  let gap = 300
  let base = 0
  let target = 0
  let pos = 0
  let pos0 = 0
  let gdir = 1
  const bg = (() => {
    const h = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim().replace('#', '')
    return h.length === 6 ? [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(',') : '3,7,18'
  })()

  function spawn(s, far) {
    const a = Math.random() * Math.PI * 2
    const r = 0.04 + Math.random()
    s.x = Math.cos(a) * r
    s.y = Math.sin(a) * r
    s.z = far ? 1 : 0.05 + Math.random() * 0.95
    s.c = Math.random() < 0.12 ? 1 : 0
    return s
  }
  function size() {
    W = innerWidth
    H = innerHeight
    px = Math.min(devicePixelRatio || 1, 1.5)
    canvas.width = Math.round(W * px)
    canvas.height = Math.round(H * px)
  }

  function play({ duration, mode: m = 'dive', dir = 1, hops = 1, at = null, onLoad, onArrive, onEnd }) {
    const fresh = !job || m !== mode
    if (fresh) {
      if (!job) {
        size()
        if (!stars.length) for (let i = 0; i < N; i++) stars.push(spawn({}, false))
        travel = Math.random() * 10
        canvas.style.display = 'block'
      }
      // a change of kind mid-flight carries on, under cover, as the new kind
      u = job ? Math.min(u, LOAD - 0.06) : 0
      from = at
      base = pos = pos0 = 0
      gap = m === 'climb' ? Math.max(220, Math.min(360, H * 0.55)) : Math.max(220, Math.min(380, W * 0.3))
    } else {
      if (job.loaded) base = target // the project headed for is the shown one now
      u = job.arrived ? 0.12 : Math.min(u, LOAD - 0.06) // already travelling: stay in it
    }
    mode = m
    gdir = dir
    target = base + dir * hops
    // set out from wherever the view is now
    const p = along(u)
    pos0 = p < 1 ? (pos - target * gap * p) / (1 - p) : pos
    D = duration
    job = { onLoad, onArrive, onEnd, loaded: false, arrived: false }
    if (!raf) {
      last = 0
      raf = requestAnimationFrame(frame)
    }
  }
  const running = () => !!job
  const arrived = () => !!job?.arrived
  function stop() {
    cancelAnimationFrame(raf)
    raf = 0
    job = null
    canvas.style.display = 'none'
  }
  // skip to the end (a click or key): whatever has not happened yet happens now
  function finish() {
    const j = job
    if (!j) return
    stop()
    if (!j.loaded) j.onLoad?.()
    if (!j.arrived) j.onArrive?.()
    j.onEnd?.()
  }

  function frame(t) {
    raf = 0
    const dt = last ? Math.min(t - last, 50) / 1000 : 0
    last = t
    u += dt / D
    const j = job
    if (!j.loaded && u >= LOAD) (j.loaded = true), j.onLoad?.()
    if (job === j && !j.arrived && u >= ARRIVE) (j.arrived = true), j.onArrive?.()
    if (job !== j) return // a callback started another jump, or finished this one
    if (u >= 1) {
      stop()
      j.onEnd?.()
      return
    }
    draw(dt)
    raf = requestAnimationFrame(frame)
  }

  function draw(dt) {
    const P = PROFILES[mode](u)
    const { cover, speed, seen, glow, haze } = P
    ctx.setTransform(px, 0, 0, px, 0, 0)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = `rgba(${bg},${cover})`
    ctx.fillRect(0, 0, W, H)
    ctx.globalCompositeOperation = 'lighter'
    if (mode === 'glide') return drawGlide(dt, P)
    if (mode === 'climb') return drawClimb(dt, P)
    // the vanishing point: between the chosen card and the centre of the screen
    const k = P.toward
    vp.x = (from ? from.x : W / 2) * k + (W / 2) * (1 - k)
    vp.y = (from ? from.y : H / 2) * k + (H / 2) * (1 - k)
    const f = Math.hypot(W, H) * 0.32
    if (haze > 0.01) {
      const g = ctx.createRadialGradient(vp.x, vp.y, 0, vp.x, vp.y, f)
      g.addColorStop(0, `rgba(120,220,255,${0.12 * haze})`)
      g.addColorStop(1, 'rgba(120,220,255,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, W, H)
    }
    const paths = Array.from({ length: 8 }, () => new Path2D())
    for (const s of stars) {
      s.z -= speed * dt
      if (s.z < 0.03) spawn(s, true)
      else if (s.z > 1.25) spawn(s, false).z = 0.05 + Math.random() * 0.2 // falling behind: new ones from beside the eye
      // the streak's tail: further back when going in, nearer the eye when pulling out
      const z2 = speed >= 0 ? Math.min(1.2, s.z + 0.006 + speed * 0.05) : Math.max(0.02, s.z - 0.006 + speed * 0.05)
      const b = Math.max(0, Math.min(3, ((1 - s.z) * 5) | 0)) // (pulling out, stars fall back past the far end)
      const p = paths[s.c * 4 + b]
      p.moveTo(vp.x + (s.x / z2) * f, vp.y + (s.y / z2) * f)
      p.lineTo(vp.x + (s.x / s.z) * f, vp.y + (s.y / s.z) * f)
    }
    ctx.lineCap = 'round'
    paths.forEach((p, i) => {
      const b = i % 4
      ctx.strokeStyle = COLORS[i >> 2]
      ctx.globalAlpha = seen * (0.25 + b * 0.25)
      ctx.lineWidth = 0.7 + b * 0.55
      ctx.stroke(p)
    })
    drawTree(speed * dt, f, P)
    // the destination, ahead
    if (glow > 0.01) {
      const r = 30 + 170 * glow
      const g = ctx.createRadialGradient(vp.x, vp.y, 0, vp.x, vp.y, r)
      g.addColorStop(0, `rgba(255,240,205,${0.9 * glow})`)
      g.addColorStop(0.18, `rgba(245,196,81,${0.4 * glow})`)
      g.addColorStop(1, 'rgba(245,196,81,0)')
      ctx.globalAlpha = 1
      ctx.fillStyle = g
      ctx.fillRect(vp.x - r, vp.y - r, r * 2, r * 2)
    }
  }

  // the tree, flown through: fibres wound round the way ahead, branches forking off past the eye
  function drawTree(step, f, { wood: shown, narrow }) {
    travel += step
    if (shown < 0.01) return
    const R = 0.34 * (1 - 0.88 * narrow)
    const at = (r, th, z) => [vp.x + ((Math.cos(th) * r) / z) * f, vp.y + ((Math.sin(th) * r) / z) * f]
    const fade = (z) => smooth(FAR, FAR * 0.55, z)
    const edge = Math.hypot(W, H) / f // a strand drawn from this near reaches past the screen's edge
    const bands = BANDS.map(() => new Path2D())
    const forks = BANDS.map(() => new Path2D())
    const line = (pts, into) => {
      // each stretch of a curve goes into the band for its depth (thicker and nearer, fainter far off)
      for (let k = 1; k < pts.length; k++) {
        const [x0, y0, z0] = pts[k - 1]
        const [x1, y1] = pts[k]
        const b = BANDS.findIndex(([lo, hi]) => z0 >= lo && z0 < hi)
        if (b < 0 || fade(z0) < 0.05) continue
        into[b].moveTo(x0, y0)
        into[b].lineTo(x1, y1)
      }
    }
    // the trunk's fibres, twisting as they pass
    for (let i = 0; i < FIBRES; i++) {
      const r = R * (0.7 + 0.5 * (((i * 37) % 10) / 10))
      const phase = (i / FIBRES) * Math.PI * 2 + (i % 3) * 0.2
      // a gentle twist, the strands crossing a little (alternate ones wind the other way, slower)
      line(depths(Math.min(NEAR, r / edge)).map((z) => [...at(r, phase + 0.75 * (z + travel) * (i % 2 ? 1 : -0.6), z), z]), bands)
    }
    stroke(bands, mix(TRUNK, GOLD, narrow * 0.6), shown)
    // forks: a branch leaves the trunk, curves outward and rushes past, a project's bud at its tip
    if (narrow > 0.98) return
    const buds = []
    for (let j = Math.ceil((travel + NEAR) / FORK); j * FORK < travel + FAR + 0.5; j++) {
      const w = j * FORK
      const a = j * 2.39996 // the golden angle: forks never line up
      const pts = []
      for (let k = 0; k <= 14; k++) {
        const s = k / 14
        const z = w - s * 0.55 - travel
        if (z < NEAR) break
        pts.push([...at(R * (1 + 1.8 * s ** 1.6), a + 0.5 * s, z), z])
      }
      line(pts, forks)
      const tip = pts.length === 15 && pts[14]
      if (tip) buds.push(tip)
    }
    stroke(forks, mix(BRANCH, GOLD, narrow * 0.6), Math.min(1, shown * (1 - narrow) * 1.4))
    ctx.fillStyle = `rgb(${GOLD.join(',')})`
    for (const [x, y, z] of buds) {
      const a = shown * (1 - narrow) * fade(z)
      const r = Math.min(10, 3 / z)
      ctx.globalAlpha = a * 0.18 // its glow
      ctx.beginPath()
      ctx.arc(x, y, r * 3, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalAlpha = a * 0.95
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  // gliding along a branch: it runs across the screen, its fibres wound round it, the branch's projects
  // hanging below on threads; another branch further off drifts by slower, and the stars streak sideways
  function drawGlide(dt, { seen, glow, wood }) {
    const was = pos
    pos = pos0 + (target * gap - pos0) * along(u)
    const vel = dt ? (pos - was) / dt : 0 // px per second
    const dir = gdir
    // stars: parallax by depth, streaked along the way of travel
    const paths = Array.from({ length: 8 }, () => new Path2D())
    const span = W * 1.2
    for (const s of stars) {
      const depth = s.z
      const x = ((((s.x * 0.5 + 0.5) * span - pos * depth * 0.8) % span) + span) % span - W * 0.1
      const y = (s.y * 0.5 + 0.5) * H
      const len = 1 + Math.abs(vel) * depth * 0.06
      const b = Math.min(3, (depth * 4) | 0)
      const p = paths[s.c * 4 + b]
      p.moveTo(x + dir * len, y)
      p.lineTo(x, y)
    }
    ctx.lineCap = 'round'
    paths.forEach((p, i) => {
      const b = i % 4
      ctx.strokeStyle = COLORS[i >> 2]
      ctx.globalAlpha = seen * (0.2 + b * 0.22)
      ctx.lineWidth = 0.6 + b * 0.5
      ctx.stroke(p)
    })
    if (wood < 0.01) return
    // a branch: fibres twisting round a gently bowed line; `k` its parallax (1: the one travelled along)
    const branch = (y0, k, amp, width, alpha) => {
      const yAt = (wx) => y0 + 22 * k * Math.sin(wx * 0.0023 + 1.3)
      const core = new Path2D()
      for (let i = 0; i < STRANDS; i++) {
        const ph = (i / STRANDS) * Math.PI * 2
        for (let x = -20; x <= W + 20; x += 12) {
          const wx = x + pos * k
          const y = yAt(wx) + amp * (0.6 + 0.4 * ((i * 3) % 5) / 4) * Math.sin(wx * 0.011 * (i % 2 ? 1 : -0.8) + ph)
          x === -20 ? core.moveTo(x, y) : core.lineTo(x, y)
        }
      }
      ctx.strokeStyle = `rgb(${BRANCH.join(',')})`
      ctx.globalAlpha = wood * alpha * 0.12
      ctx.lineWidth = width * 6
      ctx.stroke(core)
      ctx.globalAlpha = wood * alpha
      ctx.lineWidth = width
      ctx.stroke(core)
      return yAt
    }
    branch(H * 0.74, 0.45, 5, 1, 0.3) // further off
    const yAt = branch(H * 0.36, 1, 9, 1.6, 0.85)
    // the branch's projects, one every `gap`: where it set out from, those passed, where it is headed
    const threads = new Path2D()
    const buds = []
    for (let j = Math.floor((pos - W) / gap); j * gap <= pos + W; j++) {
      const x = W / 2 + j * gap - pos
      if (x < -40 || x > W + 40) continue
      const top = yAt(x + pos)
      const y = top + 52 + ((((j * 53) % 3) + 3) % 3) * 16
      threads.moveTo(x, top)
      threads.lineTo(x, y)
      buds.push([x, y, j === target ? 1 : j === base ? 0.75 : 0.5])
    }
    ctx.strokeStyle = `rgb(${BRANCH.join(',')})`
    ctx.globalAlpha = wood * 0.55
    ctx.lineWidth = 1
    ctx.stroke(threads)
    ctx.fillStyle = `rgb(${GOLD.join(',')})`
    for (const [x, y, a] of buds) {
      ctx.globalAlpha = wood * a * 0.2
      ctx.beginPath()
      ctx.arc(x, y, 16, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalAlpha = wood * a
      ctx.beginPath()
      ctx.arc(x, y, 5.5, 0, Math.PI * 2)
      ctx.fill()
    }
    // the destination's bud, coming to rest in the middle, lights up
    if (glow > 0.01) {
      const x = W / 2 + target * gap - pos
      const y = yAt(x + pos) + 52 + ((((target * 53) % 3) + 3) % 3) * 16
      const r = 24 + 120 * glow
      const g = ctx.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, `rgba(255,240,205,${0.85 * glow})`)
      g.addColorStop(0.2, `rgba(245,196,81,${0.35 * glow})`)
      g.addColorStop(1, 'rgba(245,196,81,0)')
      ctx.globalAlpha = 1
      ctx.fillStyle = g
      ctx.fillRect(x - r, y - r, r * 2, r * 2)
    }
  }
  // climbing the trunk: it runs up the middle of the screen, a limb leaving it every `gap` to one side
  // or the other with its projects hanging from it; stars streak the way of travel
  function drawClimb(dt, { seen, glow, wood }) {
    const was = pos
    pos = pos0 + (target * gap - pos0) * along(u)
    const vel = dt ? (pos - was) / dt : 0
    const dir = gdir
    const paths = Array.from({ length: 8 }, () => new Path2D())
    const span = H * 1.2
    for (const s of stars) {
      const depth = s.z
      const x = (s.x * 0.5 + 0.5) * W
      const y = ((((s.y * 0.5 + 0.5) * span - pos * depth * 0.8) % span) + span) % span - H * 0.1
      const len = 1 + Math.abs(vel) * depth * 0.06
      const b = Math.min(3, (depth * 4) | 0)
      const p = paths[s.c * 4 + b]
      p.moveTo(x, y + dir * len)
      p.lineTo(x, y)
    }
    ctx.lineCap = 'round'
    paths.forEach((p, i) => {
      const b = i % 4
      ctx.strokeStyle = COLORS[i >> 2]
      ctx.globalAlpha = seen * (0.2 + b * 0.22)
      ctx.lineWidth = 0.6 + b * 0.5
      ctx.stroke(p)
    })
    if (wood < 0.01) return
    const cx = W / 2
    const xAt = (wy) => cx + 16 * Math.sin(wy * 0.0019 + 0.7) // the trunk's gentle sway
    const glowStroke = (path, rgb, alpha, width) => {
      ctx.strokeStyle = `rgb(${rgb})`
      ctx.globalAlpha = wood * alpha * 0.12
      ctx.lineWidth = width * 6
      ctx.stroke(path)
      ctx.globalAlpha = wood * alpha
      ctx.lineWidth = width
      ctx.stroke(path)
    }
    // the trunk: fibres wound round its line
    const trunk = new Path2D()
    for (let i = 0; i < 7; i++) {
      const ph = (i / 7) * Math.PI * 2
      const amp = 9 + 7 * (((i * 3) % 5) / 4)
      for (let y = -20; y <= H + 20; y += 12) {
        const wy = y + pos
        const x = xAt(wy) + amp * Math.sin(wy * 0.012 * (i % 2 ? 1 : -0.8) + ph)
        y === -20 ? trunk.moveTo(x, y) : trunk.lineTo(x, y)
      }
    }
    glowStroke(trunk, TRUNK.join(','), 0.8, 1.6)
    // the limbs, alternating sides, rising as they reach out; each project a bud on a thread
    const L = Math.min(W * 0.34, 440)
    const lit = smooth(0.45, 0.8, u)
    const threads = new Path2D()
    const buds = []
    let goal = null
    for (let j = Math.floor((pos - H) / gap); j * gap <= pos + H * 1.5; j++) {
      const y0 = H / 2 + j * gap - pos
      if (y0 < -120 || y0 > H + 120) continue
      const side = ((j % 2) + 2) % 2 ? -1 : 1
      const x0 = xAt(y0 + pos)
      const q = [x0, y0, x0 + side * L * 0.5, y0 + 8, x0 + side * L, y0 - 70]
      const at = (t) => [(1 - t) ** 2 * q[0] + 2 * (1 - t) * t * q[2] + t * t * q[4], (1 - t) ** 2 * q[1] + 2 * (1 - t) * t * q[3] + t * t * q[5]]
      const limb = new Path2D()
      limb.moveTo(q[0], q[1])
      limb.quadraticCurveTo(q[2], q[3], q[4], q[5])
      for (const [t, up, out] of [[0.8, -26, 0.1], [0.95, -14, 0.14]]) {
        const [tx, ty] = at(t)
        limb.moveTo(tx, ty)
        limb.quadraticCurveTo(tx + side * L * out * 0.5, ty + up * 0.2, tx + side * L * out, ty + up)
      }
      const mine = j === target
      glowStroke(limb, mix(BRANCH, GOLD, mine ? lit * 0.8 : 0), mine ? 0.75 + 0.25 * lit : 0.6, mine ? 2.2 : 1.8)
      for (let k = 0; k < 3; k++) {
        const [bx, by] = at(0.42 + k * 0.2)
        const hang = 24 + (((j * 7 + k * 5) % 3) + 3) % 3 * 10
        threads.moveTo(bx, by)
        threads.lineTo(bx, by + hang)
        buds.push([bx, by + hang, mine ? 1 : j === base ? 0.75 : 0.5])
      }
      if (mine) goal = at(0.5)
    }
    ctx.strokeStyle = `rgb(${BRANCH.join(',')})`
    ctx.globalAlpha = wood * 0.55
    ctx.lineWidth = 1
    ctx.stroke(threads)
    ctx.fillStyle = `rgb(${GOLD.join(',')})`
    for (const [x, y, a] of buds) {
      ctx.globalAlpha = wood * a * 0.2
      ctx.beginPath()
      ctx.arc(x, y, 14, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalAlpha = wood * a
      ctx.beginPath()
      ctx.arc(x, y, 4.5, 0, Math.PI * 2)
      ctx.fill()
    }
    // the branch arrived at lights up along its length
    if (goal && glow > 0.01) {
      const [x, y] = goal
      const r = 30 + 150 * glow
      const g = ctx.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, `rgba(255,240,205,${0.7 * glow})`)
      g.addColorStop(0.2, `rgba(245,196,81,${0.3 * glow})`)
      g.addColorStop(1, 'rgba(245,196,81,0)')
      ctx.globalAlpha = 1
      ctx.fillStyle = g
      ctx.fillRect(x - r, y - r, r * 2, r * 2)
    }
  }
  function stroke(bands, rgb, alpha) {
    ctx.strokeStyle = `rgb(${rgb})`
    bands.forEach((p, b) => {
      // a soft glow round each strand, then its bright core
      ctx.globalAlpha = alpha * BANDS[b][3] * 0.1
      ctx.lineWidth = BANDS[b][2] * 5
      ctx.stroke(p)
      ctx.globalAlpha = alpha * BANDS[b][3]
      ctx.lineWidth = BANDS[b][2]
      ctx.stroke(p)
    })
  }

  return { play, finish, stop, running, arrived }
}
