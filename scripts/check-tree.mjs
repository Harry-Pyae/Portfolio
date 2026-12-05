// Checks the project view's tree without a browser: run `npm run check`.
// For both layouts (two-sided on desktop, one-sided on phones) it asserts that no name, bud or branch label
// overlaps another, that no thread or limb runs through a name, and that everything stays inside the tree.
import assert from 'node:assert/strict'
import { hangLayout, BUD, LABEL_W } from '../src/hang.js'
import { branches } from '../src/content/projects.js'

// text widths, generously estimated (Inter 13px semibold ≈ 7.4px a character)
const textW = (s) => s.length * 7.4
const hit = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b
const name = (o) => o.p.short ?? o.p.title

for (const sides of [2, 1]) {
  const L = hangLayout(branches, sides)
  const boxes = []
  const lines = [] // vertical threads: [x, top, bottom, owner]
  for (const limb of L.limbs) {
    const w = textW(limb.name) + 26 // the name and its count
    const lx = limb.label.x
    boxes.push({ what: `label ${limb.name}`, l: limb.s > 0 ? lx : lx - w, r: limb.s > 0 ? lx + w : lx, t: limb.y, b: limb.y + 18 })
    for (const o of limb.items) {
      const w = Math.min(LABEL_W, textW(name(o))) + 6
      const near = o.x + (limb.s * BUD) / 2
      boxes.push({ what: name(o), own: o.p.id, l: Math.min(o.x - BUD / 2, near + (limb.s > 0 ? 0 : -w)), r: Math.max(o.x + BUD / 2, near + (limb.s > 0 ? w : 0)), t: o.oy - BUD / 2, b: o.oy + BUD / 2 })
      lines.push([o.x, o.ay, o.oy - BUD / 2, o.p.id])
    }
  }
  for (const [i, a] of boxes.entries()) {
    assert.ok(a.l >= 0 && a.r <= L.W && a.t >= 0 && a.b <= L.H, `${sides}-sided: ${a.what} leaves the tree`)
    for (const b of boxes.slice(i + 1)) assert.ok(!hit(a, b), `${sides}-sided: ${a.what} overlaps ${b.what}`)
    for (const [x, t, b, own] of lines) if (own !== a.own) assert.ok(!hit(a, { l: x, r: x, t, b }), `${sides}-sided: a thread runs through ${a.what}`)
    // the trunk runs clear of every name and bud
    assert.ok(!hit(a, { l: L.tx - 2, r: L.tx + 2, t: 0, b: L.H }), `${sides}-sided: the trunk runs through ${a.what}`)
  }
  console.log(`${sides}-sided tree: ${L.W}×${Math.round(L.H)}, ${boxes.length} boxes clear`)
}
console.log('tree checks passed')
