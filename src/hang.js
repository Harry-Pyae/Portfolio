// The project view's tree: a trunk, one limb per branch (newest at the top), and each project hanging
// from its limb on a thread. Pure geometry in design pixels; InspectTree.vue scales it to its column and
// scripts/check-tree.mjs checks that nothing collides.
//
// Two-sided (desktop): limbs alternate right and left of a central trunk, like the page's own Projects
// tree. One-sided (phones): the trunk runs down the left and every limb reaches right.
// On a limb the inner projects hang lowest and each name sits on the outer side of its bud, so no thread
// ever crosses a name.

export const ROW = 30 // vertical pitch between a limb's buds
export const STEP = 22 // horizontal pitch between their threads
export const BUD = 24 // bud diameter
export const LABEL_W = 132 // a project's name beside its bud, at most (ellipsis past it)
const IN = 34 // the first thread's distance from the trunk
const GAP = 14 // between limbs on the same side
const CROSS = 50 // between successive limbs' junctions on the trunk

export function hangLayout(branches, sides) {
  const W = sides === 2 ? 540 : 340
  const tx = sides === 2 ? W / 2 : 26
  const cursor = { [-1]: 16, [1]: 16 }
  let prev = -Infinity
  const limbs = branches.map((b, i) => {
    const s = sides === 2 && i % 2 ? -1 : 1
    const n = b.items.length
    const y = Math.max(cursor[s], prev + CROSS) // top of the limb's name
    prev = y
    const L = IN + (n - 1) * STEP + 22 // reaches a little past its last thread
    const y0 = y + 46 // junction on the trunk
    const y1 = y + 24 // the tip, higher: limbs rise outward
    // the limb is a quadratic with its control point above the midpoint, so x is linear in t
    const yAt = (dx) => {
      const u = 1 - dx / L
      return u * u * y0 + (1 - u * u) * y1
    }
    const items = b.items.map((p, j) => {
      const dx = IN + j * STEP
      const ay = yAt(dx)
      return { p, j, x: tx + s * dx, ay, oy: y + 44 + BUD / 2 + 6 + (n - 1 - j) * ROW }
    })
    const bottom = Math.max(...items.map((o) => o.oy)) + BUD / 2
    cursor[s] = bottom + GAP
    const q = [[tx, y0], [tx + (s * L) / 2, y1], [tx + s * L, y1]] // the limb, as a quadratic
    const d = `M${q[0]}Q${q[1]} ${q[2]}`.replace(/,/g, ' ')
    return { name: b.name, n, s, y, y0, q, d, label: { x: tx + s * 28, y }, items }
  })
  const H = Math.max(cursor[-1], cursor[1]) + 30 // room for the roots
  const top = limbs[0].y0 - 34
  const tc = [[tx, H - 22], [tx + 3, (H + top) / 2], [tx - 3, top + 60], [tx, top]] // the trunk, bottom up
  const trunk = `M${tc[0]}C${tc[1]} ${tc[2]} ${tc[3]}`.replace(/,/g, ' ')
  const r = sides === 2 ? 42 : 18
  const rq = [-1, 1, -0.4, 0.4].map((k) => [[tx, H - 26], [tx + k * r * 0.4, H - 16], [tx + k * r, H - 8 + Math.abs(k) * 2]]) // roots
  const roots = rq.map((q) => `M${q[0]}Q${q[1]} ${q[2]}`.replace(/,/g, ' ')).join('')
  return { W, H, tx, sides, limbs, tc, trunk, rq, roots }
}
