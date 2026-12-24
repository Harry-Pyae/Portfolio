/*
  LAMPLIGHT LOFT. The top floor of a brick warehouse on Bridge Street, over the
  river: living room, bedroom, kitchen, hall, bathroom and laundry.
  The rooms work in their own metres: u east (0..W), y up, v away from the long
  window (0..D). createLoft, at the end, sets them on the building.
  THE LIGHT is worked out once, a few milliseconds a frame while the car is
  near (bake): for every vertex, what each lamp and window gives it past the
  walls and the furniture. Three sums are kept (ceiling lamps, small lamps,
  daylight) and the shader mixes them, so dimming costs nothing. The sun
  through the glass and the television's light are added live.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";
import { mergeGeometries } from "../vendor/three-0.186.1/addons/utils/BufferGeometryUtils.js";
import { strand, bulbMesh, twinkle } from "./bulbs.js";
import { createTelly } from "./loft-tv.js";
import { createVisit } from "./fairfield-visit.js";

const clamp = T.MathUtils.clamp, C = new T.Color();
const W = 12.6, D = 12.8, H = 3;
const ROOMS = { living: [0, 7.6, 0, 6.4], bedroom: [7.6, W, 0, 6.4], kitchen: [0, 4.6, 6.4, D], hall: [4.6, 6.6, 6.4, D], bath: [6.6, W, 6.4, 9.8], laundry: [6.6, W, 9.8, D] };
// Inner walls: along u or v at `at`, from a to b, with gaps [from, to, height].
const WALLS = [
  { u: 7.6, a: 0, b: 6.4, gaps: [[4.6, 5.7, 2.15]] },
  { v: 6.4, a: 0, b: W, gaps: [[.8, 4, 2.45], [4.8, 6.4, 2.45], [8.15, 9.25, 2.15]] },
  { u: 4.6, a: 6.4, b: D, gaps: [[7.6, 9, 2.15]] },
  { u: 6.6, a: 6.4, b: D, gaps: [[7.85, 8.95, 2.15], [10.55, 11.65, 2.15]] },
  { v: 9.8, a: 6.6, b: W, gaps: [] }
];
const DOORS = [["living", "bedroom", 7.6, 5.15], ["living", "kitchen", 2.4, 6.4], ["living", "hall", 5.6, 6.4], ["bedroom", "bath", 8.7, 6.4], ["kitchen", "hall", 4.6, 8.3], ["hall", "bath", 6.6, 8.4], ["hall", "laundry", 6.6, 11.1]];
// Where feet may go: each room, and through each door.
const FREE = [[.35, 7.22, .55, 6.05], [7.98, 12.25, .55, 6.05], [.35, 4.25, 6.75, 12.4], [4.95, 6.25, 6.75, 12.35], [6.95, 12.25, 6.75, 9.45], [6.95, 12.25, 10.15, 12.4],
  [7.1, 8.1, 4.9, 5.4], [1.15, 3.65, 5.9, 6.9], [5.1, 6.1, 5.9, 6.9], [8.45, 8.95, 5.9, 6.9], [4.1, 5.1, 7.95, 8.65], [6.1, 7.1, 8.15, 8.65], [6.1, 7.1, 10.85, 11.35]];
// Windows: the long one, one over the sink, one by the bath.
const GLASS = [{ side: "n", a: .1, b: W - .1, y0: .3, y1: 2.74 }, { side: "w", a: 8.3, b: 10.5, y0: 1.12, y1: 2.35 }, { side: "e", a: 7.7, b: 9.3, y0: 1.2, y1: 2.35 }];
const MULLIONS = [.1, 1.42, 7.6, 10.1, W - .1];
const PLAIN = 0, PLANKS = 1, FLOORTILE = 2, WALLTILE = 3, CLOTH = 4, METAL = 5, GRAIN = 6, GLOW = 7;
const roomAt = (u, v) => Object.keys(ROOMS).find((k) => { const [a, b, c, d] = ROOMS[k]; return u >= a && u <= b && v >= c && v <= d; }) || "living";

function builder() {
  const parts = [], blocks = [];
  const add = (g, hex, kind = PLAIN) => {
    g.deleteAttribute("uv"); const n = g.attributes.position.count, c = new Float32Array(n * 3), k = new Float32Array(n).fill(kind); C.set(hex);
    for (let i = 0; i < n; i++) c.set([C.r, C.g, C.b], i * 3);
    g.setAttribute("color", new T.BufferAttribute(c, 3)); g.setAttribute("kind", new T.BufferAttribute(k, 1)); parts.push(g); return g;
  };
  const seg = (m) => clamp(Math.ceil(m / .4), 1, 30);
  const block = (u, y, v, w, h, d) => { if (Math.max(w, d) > .24 && h > .03) blocks.push([u - w / 2, y - h / 2, v - d / 2, u + w / 2, y + h / 2, v + d / 2]); };
  return {
    parts, blocks, add, block,
    box(u, y, v, w, h, d, hex, kind, shade = true) { if (shade) block(u, y, v, w, h, d); return add(new T.BoxGeometry(w, h, d, seg(w), seg(h), seg(d)).translate(u, y, v), hex, kind); },
    // A box with round edges: cushions, a sofa, a fridge.
    soft(u, y, v, w, h, d, r, hex, kind = CLOTH, turn = 0) {
      const g = new T.BoxGeometry(w, h, d, 6, 5, 6), p = g.attributes.position, n = g.attributes.normal, q = new T.Vector3(), i3 = new T.Vector3(), half = [w / 2 - r, h / 2 - r, d / 2 - r];
      // The outer rows of the grid bend round the edge; the inner ones stay flat.
      const spread = (x, e, s) => { const f = Math.abs(x) / e, k = s === 5 ? .2 : 1 / 3; return Math.sign(x) * (f > .99 ? e : f < k + .01 ? f / k * (e - r) * .5 : e - r); };
      for (let i = 0; i < p.count; i++) {
        q.set(spread(p.getX(i), w / 2, 6), spread(p.getY(i), h / 2, 5), spread(p.getZ(i), d / 2, 6));
        i3.set(clamp(q.x, -half[0], half[0]), clamp(q.y, -half[1], half[1]), clamp(q.z, -half[2], half[2])); q.sub(i3);
        if (q.lengthSq() < 1e-8) q.fromBufferAttribute(n, i); q.normalize(); n.setXYZ(i, q.x, q.y, q.z); q.multiplyScalar(r).add(i3); p.setXYZ(i, q.x, q.y, q.z);
      }
      block(u, y, v, w * .94, h * .9, d * .94); return add(g.rotateY(turn).translate(u, y, v), hex, kind);
    },
    post: (u, y, v, r, h, hex, r2 = r, kind = PLAIN, s = 14) => add(new T.CylinderGeometry(r2, r, h, s, Math.ceil(h / .5)).translate(u, y, v), hex, kind),
    ball: (u, y, v, r, hex, sy = 1, kind = PLAIN) => add(new T.SphereGeometry(r, 16, 11).scale(1, sy, 1).translate(u, y, v), hex, kind),
    disc: (u, y, v, r, hex, kind = PLAIN, inner = 0) => add((inner ? new T.RingGeometry(inner, r, 36, 2) : new T.CircleGeometry(r, 36)).rotateX(-Math.PI / 2).translate(u, y, v), hex, kind),
    take() { const g = mergeGeometries(parts); parts.length = 0; return g; }
  };
}

function createRooms({ world, origin, words, visit, overlook, low, sun, recoat }) {
  const [OX, Y, OZ] = origin, room = new T.Group(); room.name = "Loft rooms"; room.position.set(OX, Y, OZ); room.visible = false; world.add(room);
  const k = builder(), solid = [];   // solid: [u0, u1, v0, v1] feet go round; tall ones stop the camera too
  const stand = (u, v, w, d, tall = 0) => solid.push([u - w / 2, u + w / 2, v - d / 2, v + d / 2, tall]);
  const wood = "#5f4632", dark = "#1f3038", oak = "#c08f5c", cream = "#f4ecd9";

  /* ---- floors, ceilings, walls ---------------------------------------- */
  const floor = { living: ["#a8774c", PLANKS], bedroom: ["#a8774c", PLANKS], hall: ["#a8774c", PLANKS], kitchen: ["#cfc4b0", FLOORTILE], bath: ["#b9c4c2", FLOORTILE], laundry: ["#c9c5bb", FLOORTILE] };
  const paint = { living: "#b06a52", bedroom: "#b9cdd0", kitchen: "#e8e0cf", hall: "#dfe3dc", bath: "#cfe0e2", laundry: "#e6e4da" };
  const quad = (w, h, turn, u, y, v, hex, kind) => { const g = new T.PlaneGeometry(w, h, Math.ceil(w / .28), Math.ceil(h / .28)); turn(g); k.add(g.translate(u, y, v), hex, kind); };
  for (const [id, [a, b, c, d]] of Object.entries(ROOMS)) {
    quad(b - a, d - c, (g) => g.rotateX(-Math.PI / 2), (a + b) / 2, 0, (c + d) / 2, ...floor[id]);
    quad(b - a, d - c, (g) => g.rotateX(Math.PI / 2), (a + b) / 2, H, (c + d) / 2, cream);
  }
  // A wall's face, cut round its holes: strips between the edges of each hole.
  const face = (at, along, a, b, side, holes, hexAt) => {
    const cuts = [...new Set([a, b, ...holes.flatMap((h) => [h[0], h[1]])])].filter((s) => s >= a && s <= b).sort((p, q) => p - q);
    for (let i = 1; i < cuts.length; i++) {
      const p = cuts[i - 1], q = cuts[i], m = (p + q) / 2, hole = holes.find((h) => m > h[0] && m < h[1]), [hex, kind] = hexAt(m);
      for (const [y0, y1] of hole ? [[0, hole[2]], [hole[3], H]] : [[0, H]]) if (y1 - y0 > .01)
        quad(q - p, y1 - y0, (g) => g.rotateY(along === "v" ? side * Math.PI / 2 : side > 0 ? 0 : Math.PI), along === "v" ? at : m, (y0 + y1) / 2, along === "v" ? m : at, hex, kind);
    }
  };
  const look = (id) => [paint[id], id === "bath" || id === "living" ? WALLTILE : PLAIN];
  const T2 = .06;
  for (const w of WALLS) {
    const along = w.u != null ? "v" : "u", at = w.u ?? w.v, holes = w.gaps.map(([a, b, h]) => [a, b, 0, h]);
    for (const s of [1, -1]) {
      const spots = along === "v" ? (m) => roomAt(at + s * .1, m) : (m) => roomAt(m, at + s * .1);
      const breaks = [w.a, ...(along === "u" && s > 0 ? [4.6, 6.6] : along === "u" ? [7.6] : along === "v" && at === 6.6 && s > 0 ? [9.8] : []), w.b].filter((x) => x >= w.a && x <= w.b);
      for (let i = 1; i < breaks.length; i++) face(at + s * T2, along, breaks[i - 1], breaks[i], s, holes, (m) => look(spots(m)));
    }
    // The openings' reveals and their casing.
    for (const [a, b, h] of w.gaps) {
      const put = (m, y, len, hh, t = T2 * 2 + .05) => along === "v" ? k.box(at, y, m, t, hh, len, "#f3ecdf", PLAIN, false) : k.box(m, y, at, len, hh, t, "#f3ecdf", PLAIN, false);
      put(a - .02, h / 2, .07, h); put(b + .02, h / 2, .07, h); put((a + b) / 2, h + .03, b - a + .11, .07);
    }
    // For the light: the wall's solid pieces.
    let from = w.a; const slab = (a, b, y0, y1) => k.blocks.push(along === "v" ? [at - .05, y0, a, at + .05, y1, b] : [a, y0, at - .05, b, y1, at + .05]);
    for (const [a, b, h] of w.gaps) { slab(from, a, 0, H); slab(a, b, h, H); from = b; } slab(from, w.b, 0, H);
  }
  const hole = (g) => [g.a, g.b, g.y0, g.y1];
  for (const [c, d] of [[0, 6.4], [6.4, D]]) face(0, "v", c, d, 1, [hole(GLASS[1])], (m) => look(roomAt(.1, m)));
  for (const [c, d] of [[0, 6.4], [6.4, 9.8], [9.8, D]]) face(W, "v", c, d, -1, [hole(GLASS[2])], (m) => look(roomAt(W - .1, m)));
  for (const [a, b] of [[0, 4.6], [4.6, 6.6], [6.6, W]]) face(D, "u", a, b, -1, [], (m) => look(roomAt(m, D - .1)));
  // Skirting along every room.
  for (const [a, b, c, d] of Object.values(ROOMS)) { const cut = (along, at, from, to) => { const w = WALLS.find((q) => (along === "v" ? q.u : q.v) === at); let s = from; const out = [];
    for (const g of (w?.gaps || []).filter((g) => g[1] > from && g[0] < to)) { out.push([s, g[0] - .05]); s = g[1] + .05; } out.push([s, to]); return out.filter(([p, q]) => q - p > .1); };
    for (const [at, s] of [[a, 1], [b, -1]]) for (const [p, q] of cut("v", at, c, d)) k.box(at + s * (at === 0 || at === W ? .012 : T2 + .012), .05, (p + q) / 2, .024, .1, q - p, "#f3ecdf", PLAIN, false);
    for (const [at, s] of [[c, 1], [d, -1]]) if (at) for (const [p, q] of cut("u", at, a, b)) k.box((p + q) / 2, .05, at + s * (at === D ? .012 : T2 + .012), q - p, .1, .024, "#f3ecdf", PLAIN, false); }

  /* ---- the window: deep sill, dark posts ----------- */
  k.box(W / 2, .13, .16, W, .26, .34, "#2b4650", GRAIN); k.box(W / 2, .275, .16, W, .03, .42, "#c08f5c", GRAIN); k.box(W / 2, H - .13, .1, W, .26, .22, dark, GRAIN);
  for (const u of MULLIONS) k.box(u, H / 2, .1, .15, H, .2, dark, GRAIN);
  for (const [u, s] of [[.3, 1], [7.36, -1], [7.84, 1], [W - .3, -1]]) for (let i = 0; i < 6; i++) k.post(u + s * i * .11, H / 2 - .06, .44 + (i % 2) * .05, .075, H - .24, u < 7.6 ? (i % 2 ? "#d9b36a" : "#e6c585") : (i % 2 ? "#3f6b6a" : "#508280"), .06, CLOTH, 8);
  for (const [g, s, at] of [[GLASS[1], 1, 0], [GLASS[2], -1, W]]) { const m = (g.a + g.b) / 2, y = (g.y0 + g.y1) / 2, l = g.b - g.a, h = g.y1 - g.y0;
    for (const e of [-1, 1]) { k.box(at + s * .03, y, m + e * l / 2, .1, h + .1, .06, "#f3ecdf", PLAIN, false); k.box(at + s * .03, y + e * h / 2, m, .1, .06, l + .1, "#f3ecdf", PLAIN, false); } k.box(at + s * .02, y, m, .05, h, .04, "#f3ecdf", PLAIN, false); k.box(at + s * .09, g.y0 - .03, m, .22, .04, l + .2, oak, GRAIN, false); }

  /* ---- the living room ------------------------------------------------- */
  const SOFA = { u: 4.55, v: 3.75 }, SEAT = { u: 2.95, v: 1.12 };
  { // The sofa faces the television on the west wall.
    const { u, v } = SOFA, hue = "#2f5f73", light = "#3b7186";
    k.soft(u, .27, v, 1, .34, 2.6, .07, hue); k.soft(u + .42, .62, v, .26, .74, 2.6, .1, hue);
    for (const s of [-1, 1]) { k.soft(u, .42, v + s * 1.24, .98, .54, .24, .09, hue); k.soft(u - .07, .5, v + s * .56, .8, .16, 1.08, .06, light); k.soft(u + .24, .78, v + s * .56, .2, .5, 1.04, .09, light); }
    k.soft(u + .1, .76, v - .98, .16, .36, .38, .07, "#e2a13f", CLOTH, .2); k.soft(u + .1, .76, v + .98, .16, .36, .38, .07, "#c65a3c", CLOTH, -.25);
    k.soft(u + .43, 1.0, v + .5, .3, .05, .8, .02, "#e9dcc6");   // a throw over the back
    for (const a of [-.4, .4]) for (const b of [-1.15, 1.15]) k.post(u + a, .05, v + b, .025, .1, dark);
    stand(u + .05, v, 1.05, 2.7);
    k.box(2.75, .4, v, .66, .045, 1.25, oak, GRAIN); k.box(2.75, .16, v, .52, .03, 1.05, oak, GRAIN); for (const a of [-.27, .27]) for (const b of [-.55, .55]) k.post(2.75 + a, .2, v + b, .02, .4, dark);
    k.box(2.7, .435, v - .3, .24, .03, .33, "#1f4a5a"); k.box(2.72, .462, v - .28, .2, .025, .28, "#d9b26a"); k.post(2.85, .47, v + .12, .04, .09, "#f3e9da", .045); k.post(2.62, .47, v + .3, .04, .09, "#e8b04a", .045); k.soft(2.88, .435, v + .42, .05, .025, .17, .01, "#22242a", PLAIN);
    stand(2.75, v, .7, 1.3);
    k.box(.28, .27, v, .44, .36, 2.5, wood, GRAIN); for (const s of [-.84, 0, .84]) k.box(.505, .27, v + s, .012, .3, .78, oak, GRAIN, false); stand(.28, v, .5, 2.5);
    k.box(.07, 1.28, v, .05, .98, 1.7, "#15171b", METAL); k.box(.32, .5, v, .3, .03, .5, "#22242a");
    k.box(.32, .52, v + 1, .2, .12, .32, "#2c2f36"); k.post(.3, .55, v - 1.02, .07, .2, "#c98f6b", .05); for (let i = 0; i < 5; i++) k.post(.3 + .05 * Math.sin(i * 2), .8, v - 1.02 + .05 * Math.cos(i * 2), .006, .36, "#8fa06a", .02);
    k.disc(3.1, .012, v, 1.95, "#e7dcc3", CLOTH); k.disc(3.1, .016, v, 1.78, "#2f5f73", CLOTH, 1.66);
  }
  { // The window seat, its cushions; the plant; the floor lamp.
    const { u, v } = SEAT; k.box(u, .22, v, 2.5, .4, .7, wood, GRAIN); k.soft(u, .5, v, 2.5, .14, .72, .05, "#e8b04a");
    k.soft(u - 1.05, .74, v + .14, .4, .38, .18, .08, "#7fb4b8", CLOTH, -.3); k.soft(u + 1.05, .74, v + .14, .4, .38, .18, .08, "#e6c07a", CLOTH, .3); stand(u, v, 2.5, .72);
    for (const [pu, pv, s] of [[.78, 1.15, 1.25]]) { k.post(pu, .2 * s, pv, .15 * s, .4 * s, "#b06d4f", .2 * s); k.disc(pu, .39 * s, pv, .18 * s, "#4a3728");
      for (let i = 0; i < 13; i++) { const g = new T.SphereGeometry(.5, 7, 6).scale(.16, .06, .72).translate(0, 0, .4).rotateX(-.55 - (i % 4) * .24).rotateY(i * 2.4).scale(s, s, s).translate(pu, (.55 + (i % 5) * .13) * s, pv); k.add(g, i % 3 ? "#4f7d55" : "#6b9a68"); } stand(pu, pv, .5 * s, .5 * s); }
    k.post(5.3, .02, 5.35, .17, .04, dark); k.post(5.3, .85, 5.35, .014, 1.7, "#b18a4e", .014, METAL); stand(5.3, 5.35, .3, .3);
  }
  // Beams under the roof, and a brass telescope at the bedroom window.
  for (const u of [1.3, 5.1]) k.box(u, H - .1, 3.3, .17, .2, 6.1, dark, GRAIN, false);
  { const u = 8.45, v = 1.15, brass = "#d0a04a"; for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5; k.add(new T.CylinderGeometry(.018, .022, 1.24, 8).translate(0, -.62, 0).rotateX(.3).rotateY(a).translate(u, 1.2, v), oak, GRAIN); }
    k.ball(u, 1.23, v, .05, dark); k.add(new T.CylinderGeometry(.052, .06, .74, 16).rotateX(-Math.PI / 2 + .12).translate(u, 1.32, v - .08), brass, METAL); k.add(new T.CylinderGeometry(.032, .032, .3, 12).rotateX(-Math.PI / 2 + .12).translate(u, 1.27, v + .42), dark, METAL); stand(u, v, .8, .8); }
  { // The bookcase on the bedroom wall, with the record player.
    const u = 7.35, v = 2.75; k.box(u + .16, 1.05, v, .03, 2.1, 2.1, wood, GRAIN); for (const s of [-1.05, 0, 1.05]) k.box(u, 1.05, v + s, .34, 2.1, .04, wood, GRAIN);
    const hues = ["#d9b36a", "#1f4a5a", "#d9b26a", "#2f5f73", "#f4ecd9", "#5f4632", "#c65a3c", "#39465c"];
    for (let r = 0; r < 6; r++) { k.box(u, .06 + r * .405, v, .34, .035, 2.1, wood, GRAIN); if (r > 4) break;
      for (const [c0, c1] of [[-1.0, -.03], [.05, 1.0]]) { let b = c0, i = r * 5 + (c0 > 0 ? 3 : 0); const stop = r === 2 && c0 > 0 ? c0 - 1 : c1 - .22 * ((r + (c0 > 0)) % 3); while (b < stop) { const w = .028 + ((i * 7) % 5) * .008, h = .22 + ((i * 3) % 4) * .032; k.box(u - .02, .08 + r * .405 + h / 2, v + b + w / 2, .2, h, w - .003, hues[(i * 5) % 8], PLAIN, false); b += w; i++; } } }
    k.box(u - .02, .95, v + .5, .3, .09, .42, oak, GRAIN); k.disc(u - .02, 1.0, v + .46, .13, "#15171b", METAL); k.disc(u - .02, 1.003, v + .46, .045, "#c65a3c"); stand(u, v, .4, 2.15, 1);
    for (const [pv, hex, py] of [[4.3, "#9cc1d6", 1.65]]) { k.box(7.52, py, pv, .03, .5, .4, dark); k.box(7.5, py, pv, .02, .42, .32, hex); }
    for (const [pu, hex] of [[.45, "#8a6b55"], [.45, "#7f8f7a"]].map(([a, h], i) => [a + i * .02, h, i])) k.add(new T.TorusGeometry(.26, .1, 10, 22).rotateX(Math.PI / 2).translate(pu, .1, 5.1 + (hex === "#8a6b55" ? 0 : .72)), hex, CLOTH);
  }

  /* ---- the bedroom ------------------------------------------------------ */
  const BED = { u: 10.9, v: 4.9 };
  {
    const { u, v } = BED; k.box(u, .17, v, 2.05, .26, 2.35, "#4a3a2c", GRAIN); k.soft(u, .42, v, 1.95, .26, 2.22, .07, "#f3e9da"); k.soft(u, .78, v + 1.24, 2.15, 1.15, .14, .06, "#b55a3f");
    for (let i = -2; i <= 2; i++) k.ball(u + i * .4, .98, v + 1.16, .018, "#8c402b");
    for (const s of [-.48, .48]) { k.soft(u + s, .59, v + .92, .74, .14, .5, .065, "#fffaf0"); }
    for (const s of [-1.33, 1.33]) { k.box(u + s, .25, v + 1.08, .42, .44, .38, "#4a3a2c", GRAIN); k.box(u + s, .3, v + .885, .36, .14, .012, oak, GRAIN, false); k.ball(u + s, .3, v + .87, .014, "#d8b766"); }
    k.box(u - 1.33, .485, v + 1.0, .16, .03, .22, "#1f4a5a"); stand(u, v, 2.1, 2.5); stand(u - 1.33, v + 1.08, .44, .4); stand(u + 1.33, v + 1.08, .44, .4);
    k.soft(10.4, .012, 3.4, 3, .02, 1.7, .008, "#a9c4c6"); k.soft(u, .3, v - 1.5, 1.5, .1, .42, .04, "#c65a3c"); for (const s of [-.65, .65]) k.box(u + s, .13, v - 1.5, .06, .26, .36, wood, GRAIN); stand(u, v - 1.5, 1.5, .44);
    for (const [s, hex] of [[-.5, "#e8b04a"], [.05, "#9cc1d6"], [.6, "#e6c07a"]]) { k.box(u + s, 1.95 + .06 * Math.sin(s * 9), 6.32, .42, .52, .03, dark); k.box(u + s, 1.95 + .06 * Math.sin(s * 9), 6.3, .34, .44, .02, hex); }
    // The dresser and its round mirror, on the living room wall.
    k.box(7.88, .4, 2.6, .42, .72, 1.3, oak, GRAIN); for (const y of [.2, .43, .66]) { k.box(8.1, y, 2.6, .012, .2, 1.22, "#b98c64", GRAIN, false); for (const s of [-.35, .35]) k.ball(8.115, y, 2.6 + s, .016, "#d8b766", 1, METAL); }
    k.add(new T.CylinderGeometry(.36, .36, .03, 36).rotateZ(Math.PI / 2).translate(7.69, 1.45, 2.6), "#d8b766", METAL); k.add(new T.CylinderGeometry(.33, .33, .035, 36).rotateZ(Math.PI / 2).translate(7.695, 1.45, 2.6), "#a9bcc6", METAL);
    k.post(7.85, .83, 2.2, .03, .14, "#e8b04a", .02); k.post(7.92, .8, 2.32, .022, .08, "#e6c07a"); k.box(7.88, .775, 3.0, .2, .03, .26, "#2f5f73"); stand(7.88, 2.6, .5, 1.35);
  }
  // The wardrobe on the east wall: its two doors open on the clothes.
  const ROBE = { u: 12.28, v: 2.15, w: 1.7 }, rail = [];
  { const { u, v, w } = ROBE; k.box(u + .28, 1.1, v, .04, 2.2, w, wood, GRAIN); for (const s of [-1, 1]) k.box(u, 1.1, v + s * w / 2, .6, 2.2, .04, wood, GRAIN); for (const y of [.05, 1.88, 2.2]) k.box(u, y, v, .6, .04, w, wood, GRAIN); k.box(u, 1.1, v, .56, 2.16, .03, wood, GRAIN);
    k.add(new T.CylinderGeometry(.014, .014, w - .06, 8).rotateX(Math.PI / 2).translate(u, 1.74, v), "#b9b3a6", METAL);
    ["#f4ecd9", "#e8b04a", "#39465c", "#cf5a3a", "#7fb4b8", "#22242a", "#e6c07a", "#7f8fb0", "#f3e9da", "#8c402b", "#c65a3c"].forEach((hex, i) => { const long = i % 3 === 1 ? 1.15 : .74, b = v - .72 + i * .143; k.soft(u, 1.68 - long / 2, b, .42, long, .055, .025, hex); k.post(u, 1.71, b, .005, .07, "#b9b3a6"); });
    for (const [i, hex] of ["#f3e9da", "#22242a", "#d9b36a", "#d9b26a"].entries()) { k.soft(u - .05, .13, v - .6 + i * .4, .27, .09, .1, .03, hex, PLAIN); k.soft(u - .05, .13, v - .48 + i * .4, .27, .09, .1, .03, hex, PLAIN); }
    for (const s of [-.45, .1, .5]) k.soft(u, 2.0, v + s, .4, .18, .36, .05, s < 0 ? "#d9b26a" : s < .3 ? "#508280" : "#a9c4c6"); stand(u, v, .64, w + .05, 1); }

  /* ---- the kitchen ------------------------------------------------------ */
  const SINK = 9.4, HOB = 11.1, FRIDGE = { u: .4, v: 7.15 };
  {
    const g = "#24505e", top = "#e9e2d5";
    k.box(.33, .46, 9.95, .62, .84, 4.6, g, GRAIN); k.box(.35, .9, 9.95, .68, .045, 4.7, top, METAL); k.box(.3, .04, 9.95, .52, .08, 4.6, dark); stand(.35, 9.95, .7, 4.7);
    for (let i = 0; i < 7; i++) { const v = 7.98 + i * .657; if (Math.abs(v - HOB) < .34) continue; k.box(.648, .46, v, .014, .72, .62, "#2f6273", GRAIN, false); k.box(.665, .74, v, .02, .016, .2, "#d8b766", METAL, false); }
    // Tiles behind it, cupboards either side of the window, a lit shelf.
    for (const [c, d, y1] of [[7.62, 12.3, 1.12]]) k.box(.012, (.92 + y1) / 2, (c + d) / 2, .02, y1 - .92, d - c, "#f0ece2", WALLTILE, false); k.box(.012, 1.5, 11.45, .02, .8, 1.7, "#f0ece2", WALLTILE, false);
    k.box(.2, 1.96, 7.95, .36, .74, .6, g, GRAIN); k.box(.39, 1.96, 7.95, .012, .68, .54, "#2f6273", GRAIN, false); k.box(.2, 2.2, 11.5, .36, .5, 1.6, g, GRAIN); for (const s of [-.4, .4]) k.box(.39, 2.2, 11.5 + s, .012, .44, .74, "#2f6273", GRAIN, false);
    k.box(.16, 1.62, 11.5, .26, .03, 1.6, oak, GRAIN); for (let i = 0; i < 7; i++) k.post(.17, 1.69, 10.85 + i * .2, .035, .1, ["#e6c07a", "#7fb4b8", "#e8b04a", "#f3e9da"][i % 4], .042);
    // The sink and its tap; the hob, the oven, a pan; the kettle.
    k.box(.36, .915, SINK, .42, .02, .62, "#aab2b4", METAL, false); k.box(.36, .928, SINK, .34, .004, .54, "#6f7a7e", METAL, false); k.post(.12, 1.07, SINK, .014, .3, "#c9ced0", .014, METAL); k.box(.21, 1.21, SINK, .2, .022, .022, "#c9ced0", METAL, false);
    k.box(.35, .928, HOB, .52, .012, .6, "#17191d", METAL, false); for (const [a, b] of [[-.12, -.15], [-.12, .15], [.13, -.15], [.13, .15]]) k.disc(.35 + a, .936, HOB + b, .085, "#3a3d44", METAL, .07);
    k.box(.655, .46, HOB, .02, .66, .6, "#22252b", METAL, false); k.box(.668, .43, HOB, .01, .36, .46, "#0f1013", METAL, false); k.box(.69, .7, HOB, .03, .02, .46, "#c9ced0", METAL, false);
    k.post(.48, .975, HOB + .15, .11, .07, "#a5473f", .12); k.box(.72, .985, HOB + .15, .26, .018, .024, dark, PLAIN, false);
    k.post(.34, 1.0, 10.45, .1, .15, "#cf5a3a", .075); k.ball(.34, 1.09, 10.45, .02, dark); k.box(.46, 1.02, 10.45, .1, .022, .022, "#cf5a3a", PLAIN, false);
    k.box(.25, 1.07, 8.35, .03, .3, .22, oak, GRAIN, false); k.post(.3, .99, 8.62, .05, .13, "#c98f6b", .055); for (let i = 0; i < 4; i++) k.post(.3 + .02 * Math.cos(i * 2), 1.12, 8.62 + .02 * Math.sin(i * 2), .006, .2, oak);
    k.ball(.42, .97, 12.0, .05, "#d9853b"); k.ball(.33, .97, 11.93, .05, "#cf5a3a"); k.ball(.32, .97, 12.06, .048, "#e0b13f"); k.disc(.36, .925, 12.0, .16, "#f3e9da");
    // The round table for two, set.
    k.add(new T.CylinderGeometry(.62, .6, .04, 40, 1).translate(2.75, .74, 10.2), oak, GRAIN); k.blocks.push([2.32, .72, 9.77, 3.18, .76, 10.63]); k.post(2.75, .37, 10.2, .05, .72, dark); k.post(2.75, .02, 10.2, .3, .04, dark, .24); stand(2.75, 10.2, 1.1, 1.1);
    for (const s of [-1, 1]) { const v = 10.2 + s * .86; k.soft(2.75, .46, v, .44, .07, .42, .03, "#c9a27c"); k.soft(2.75, .76, v + s * .2, .42, .42, .05, .02, oak, GRAIN); for (const a of [-.17, .17]) for (const b of [-.16, .16]) k.post(2.75 + a, .22, v + b, .016, .44, dark); stand(2.75, v, .42, .42); k.disc(2.75, .764, 10.2 + s * .36, .13, "#f3e9da"); k.disc(2.75, .767, 10.2 + s * .36, .09, "#cfe0e2"); }
    k.post(2.75, .84, 10.2, .035, .15, "#7fb4b8", .045); for (let i = 0; i < 5; i++) k.ball(2.75 + .05 * Math.sin(i * 1.26), 1.0 + (i % 2) * .04, 10.2 + .05 * Math.cos(i * 1.26), .035, ["#e8b04a", "#f6e2bf", "#c65a3c"][i % 3]);
  }
  { // The fridge's body: open at the front, its shelves full.
    const { u, v } = FRIDGE, s = "#d9dee0"; k.box(u - .32, .98, v, .04, 1.92, .72, s, METAL); for (const e of [-1, 1]) k.box(u, .98, v + e * .345, .64, 1.92, .04, s, METAL); for (const y of [.04, 1.93]) k.box(u, y, v, .64, .05, .72, s, METAL);
    k.box(u - .29, .98, v, .01, 1.84, .64, "#f7fbff", GLOW, false); for (const y of [.45, .82, 1.18, 1.53]) k.box(u, y, v, .54, .014, .64, "#cfe0e6", GLOW, false);
    const food = [["#d9853b", .06], ["#8fb35a", .07], ["#f3e9da", .1], ["#cf5a3a", .06], ["#e6c07a", .08], ["#7a4a63", .07]]; for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) { const [hex, h] = food[(r * 3 + i * 5) % 6]; (i + r) % 2 ? k.post(u + .05, [.457, .827, 1.187, 1.537][r] + h, v - .23 + i * .155, .045, h * 2, hex, .04, GLOW) : k.soft(u + .04, [.457, .827, 1.187, 1.537][r] + h * .7, v - .23 + i * .155, .2, h * 1.4, .11, .02, hex, GLOW); }
    k.box(u, .22, v, .5, .22, .6, "#bcd8d2", GLOW, false); stand(u, v, .74, .78, 1); }

  /* ---- the hall --------------------------------------------------------- */
  k.box(5.6, 1.05, D - .03, 1.05, 2.1, .06, "#a63c2c", GRAIN); for (const y of [.55, 1.5]) for (const s of [-.24, .24]) k.box(5.6 + s, y, D - .065, .34, .66, .015, "#ba4e3c", GRAIN, false); k.ball(5.99, 1.02, D - .1, .035, "#d8b766", 1, METAL);
  for (const s of [-1, 1]) k.box(5.6 + s * .57, 1.08, D - .03, .08, 2.16, .1, "#f3ecdf", PLAIN, false); k.box(5.6, 2.15, D - .03, 1.22, .08, .1, "#f3ecdf", PLAIN, false);
  k.soft(5.6, .01, 9.8, .95, .018, 4.2, .006, "#2f5f73"); k.soft(5.6, .014, 9.8, .75, .018, 4, .006, "#d8c39b"); k.soft(5.6, .012, 12.4, .8, .02, .45, .006, "#6d5a45");
  k.box(4.84, .78, 10.9, .3, .04, 1.1, oak, GRAIN); for (const s of [-.5, .5]) k.box(4.84, .39, 10.9 + s, .26, .76, .04, oak, GRAIN); k.post(4.84, .83, 10.6, .1, .05, "#7fb4b8", .13); k.box(4.84, .815, 11.15, .18, .03, .24, "#f3e9da"); stand(4.8, 10.9, .34, 1.15);
  k.add(new T.CylinderGeometry(.33, .33, .03, 36).rotateZ(Math.PI / 2).translate(4.675, 1.55, 10.9), "#d8b766", METAL); k.add(new T.CylinderGeometry(.3, .3, .035, 36).rotateZ(Math.PI / 2).translate(4.68, 1.55, 10.9), "#a9bcc6", METAL);
  k.box(6.51, 1.72, 9.75, .03, .09, 1, oak, GRAIN); for (const [i, hex] of ["#39465c", "#e6c585", "#d9b26a"].entries()) { k.soft(6.43, 1.3 - (i % 2) * .06, 9.45 + i * .3, .1, .82, .27, .04, hex); k.ball(6.46, 1.73, 9.45 + i * .3, .02, "#d8b766"); }
  for (const [i, hex] of ["#f3e9da", "#22242a"].entries()) for (const s of [0, .13]) k.soft(6.38, .06, 9.35 + i * .4 + s, .27, .1, .1, .03, hex, PLAIN);

  /* ---- the bathroom ----------------------------------------------------- */
  const TUB = { u: 11.65, v: 8.6 };
  {
    const { u, v } = TUB, white = "#f7f7f3", ring = (r, y) => [r, y];
    // A round-ended tub: the outside, the rim, the hollow.
    const shell = new T.LatheGeometry([ring(.5, .06), ring(.62, .2), ring(.68, .5), ring(.7, .6), ring(.66, .61), ring(.62, .55), ring(.54, .22), ring(.01, .19)].map(([r, y]) => new T.Vector2(r, y)), 36).scale(.62, 1, 1.22); k.add(shell.translate(u, 0, v), white, METAL); k.blocks.push([u - .36, 0, v - .7, u + .36, .55, v + .7]); stand(u, v, .95, 1.75);
    for (const s of [-.5, .5]) k.post(u, .03, v + s, .05, .06, "#d8b766", .05, METAL); k.post(12.35, .55, v, .016, 1.1, "#d8b766", .016, METAL); k.box(12.2, 1.09, v, .3, .025, .025, "#d8b766", METAL, false); k.box(u, .625, v - .3, .95, .02, .16, oak, GRAIN, false); k.post(u + .2, .66, v - .3, .03, .06, "#f6e2bf"); k.post(u - .15, .665, v - .3, .035, .07, "#e8b04a", .04);
    // Two basins under two round mirrors.
    k.box(8.35, .55, 9.45, 1.9, .5, .52, oak, GRAIN); k.box(8.35, .815, 9.45, 1.94, .035, .56, "#ece9e1", METAL); stand(8.35, 9.45, 1.95, .6);
    for (const s of [-.48, .48]) { k.add(new T.LatheGeometry([[.05, 0], [.17, .02], [.2, .11], [.185, .11], [.15, .04], [.01, .03]].map(([r, y]) => new T.Vector2(r, y)), 28).translate(8.35 + s, .83, 9.45), white, METAL); k.post(8.35 + s, .95, 9.67, .011, .24, "#d8b766", .011, METAL); k.box(8.35 + s, 1.06, 9.6, .02, .02, .15, "#d8b766", METAL, false);
      k.add(new T.CylinderGeometry(.33, .33, .03, 36).rotateX(Math.PI / 2).translate(8.35 + s, 1.55, 9.72), "#d8b766", METAL); k.add(new T.CylinderGeometry(.305, .305, .035, 36).rotateX(Math.PI / 2).translate(8.35 + s, 1.55, 9.715), "#b4c6cc", METAL); }
    k.post(8.35, .9, 9.5, .03, .13, "#7fb4b8", .025); for (const [i, hex] of ["#1f4a5a", "#c65a3c"].entries()) k.box(8.33 + i * .03, 1.0, 9.5, .008, .16, .008, hex, PLAIN, false);
    // The loo, with its paper; towels on the rail; a mat.
    k.soft(9.95, .62, 9.6, .42, .42, .2, .04, white, METAL); k.add(new T.CylinderGeometry(.2, .15, .36, 24, 2).scale(1, 1, 1.25).translate(9.95, .2, 9.3), white, METAL); k.add(new T.CylinderGeometry(.215, .215, .04, 28).scale(1, 1, 1.25).translate(9.95, .41, 9.28), "#fffdf8", METAL); stand(9.95, 9.4, .5, .7); k.add(new T.CylinderGeometry(.05, .05, .1, 14).rotateZ(Math.PI / 2).translate(10.4, .75, 9.7), "#fffdf8");
    k.box(6.71, 1.25, 7.25, .03, .03, .8, "#d8b766", METAL, false); k.soft(6.75, 1.0, 7.08, .05, .52, .32, .02, "#e8b04a"); k.soft(6.75, 1.03, 7.45, .05, .46, .32, .02, "#7fb4b8"); k.soft(10.75, .015, 8.6, .55, .025, .95, .01, "#f3e9da");
    // The shower in the corner behind glass.
    k.box(11.9, .03, 7.0, 1.3, .06, 1.08, "#e8ebe8", METAL); k.post(12.4, 1.1, 6.75, .012, 2, "#d8b766", .012, METAL); k.add(new T.CylinderGeometry(.13, .13, .02, 24).translate(12.1, 2.08, 6.75), "#d8b766", METAL); k.box(12.25, 2.1, 6.75, .3, .02, .02, "#d8b766", METAL, false); stand(11.9, 7.0, 1.3, 1.1);
    k.post(7.05, .16, 6.8, .13, .32, "#c98f6b", .16); for (let i = 0; i < 9; i++) k.add(new T.SphereGeometry(.5, 6, 5).scale(.1, .05, .5).translate(0, 0, .28).rotateX(-.7 - (i % 3) * .25).rotateY(i * 2.4).translate(7.05, .38 + (i % 4) * .08, 6.8), "#5d8a5f");
  }

  /* ---- the laundry ------------------------------------------------------ */
  const WASH = { u: 8.0, v: 12.42 };
  {
    for (const [i, u] of [8.0, 8.68].entries()) { k.soft(u, .44, 12.45, .62, .86, .62, .025, "#f4f5f3", METAL); k.box(u, .8, 12.135, .58, .1, .01, "#dfe3e4", METAL, false); k.ball(u + .2, .8, 12.13, .026, "#8a949a", 1, METAL); k.add(new T.TorusGeometry(.2, .028, 10, 32).translate(u, .44, 12.135), "#aab2b4", METAL); if (i) k.add(new T.CircleGeometry(.19, 28).rotateY(Math.PI).translate(u, .44, 12.132), "#2b3138", METAL); }
    k.box(8.34, .9, 12.45, 1.36, .04, .66, oak, GRAIN); stand(8.34, 12.45, 1.4, .7);
    k.box(9.7, .45, 12.48, .95, .88, .58, "#508280", GRAIN); k.box(9.7, .91, 12.48, 1, .04, .62, "#e9e2d5", METAL); k.box(9.7, .925, 12.48, .55, .02, .4, "#8f999c", METAL, false); k.post(9.7, 1.08, 12.7, .014, .3, "#c9ced0", .014, METAL); k.box(9.7, 1.22, 12.6, .022, .022, .2, "#c9ced0", METAL, false); stand(9.7, 12.48, 1, .64);
    for (const y of [1.5, 1.95]) k.box(8.9, y, 12.66, 2.6, .035, .26, oak, GRAIN); for (const [i, hex] of ["#1f4a5a", "#f3e9da", "#c65a3c", "#7fb4b8", "#d9b26a"].entries()) { k.post(7.8 + i * .24, 1.61, 12.66, .06, .19, hex, .05); k.soft(8.0 + i * .5, 2.04, 12.66, .4, .14, .22, .04, ["#f3e9da", "#e8b04a", "#a9bccb", "#f3e9da", "#7fb4b8"][i]); }
    // The drying rack with washing on it; the basket; the ironing board.
    for (const s of [-.55, .55]) for (const a of [-1, 1]) k.add(new T.CylinderGeometry(.012, .012, 1.12, 6).rotateX(a * .42).translate(11.3 + s, .5, 11.1), "#dfe3e4", METAL); for (let i = -2; i <= 2; i++) k.add(new T.CylinderGeometry(.008, .008, 1.1, 6).rotateZ(Math.PI / 2).translate(11.3, 1.0, 11.1 + i * .16), "#dfe3e4", METAL);
    for (const [u, i, hex, h] of [[-.3, -2, "#22242a", .5], [.25, -2, "#e8b04a", .44], [-.1, 0, "#f3e9da", .6], [.38, 1, "#2f5f73", .4], [-.35, 2, "#7f8fb0", .55]]) k.soft(11.3 + u, 1.0 - h / 2, 11.1 + i * .16, .4, h, .03, .012, hex); stand(11.3, 11.1, 1.25, 1);
    k.add(new T.CylinderGeometry(.24, .19, .42, 22, 2, true).translate(10.55, .21, 12.45), "#c9a27c", CLOTH); k.ball(10.55, .4, 12.45, .2, "#a9bccb", .5, CLOTH); k.ball(10.62, .46, 12.38, .13, "#e8b04a", .6, CLOTH); stand(10.55, 12.45, .5, .5);
    k.soft(11.7, .86, 12.55, 1.1, .04, .32, .015, "#d9b26a"); for (const s of [-.3, .3]) k.add(new T.CylinderGeometry(.013, .013, .95, 6).rotateZ(s * 1.4).translate(11.7, .43, 12.55), "#8a949a", METAL); stand(11.7, 12.55, 1.1, .36);
  }

  /* ---- the lamps: [u, y, v, strength, colour, 0 ceiling | 1 small, shade radius] ---- */
  const LAMPS = [[3.2, 2.45, 5, 5.2, "#ffcf94", 0, .24], [10.1, 2.5, 3.1, 3.6, "#ffcf94", 0, .2], [2.75, 1.86, 10.2, 3.2, "#ffc888", 0, .2], [5.6, 2.72, 8.2, 2.1, "#ffd3a0", 0, .12], [5.6, 2.72, 11.2, 2.1, "#ffd3a0", 0, .12], [9.6, 2.72, 8.1, 3.2, "#fff0dc", 0, .13], [9.4, 2.72, 11.1, 3.2, "#fff0dc", 0, .13],
    [5.3, 1.74, 5.35, 1.9, "#ffb469", 1, .19], [BED.u - 1.33, .72, 5.98, .85, "#ffb06a", 1, .11], [BED.u + 1.33, .72, 5.98, .85, "#ffb06a", 1, .11], [.5, 1.55, 11.5, .7, "#ffc07a", 1, 0], [.5, 1.52, 7.95, .4, "#ffc07a", 1, 0], [.3, .66, 2.5, .35, "#ffb469", 1, 0], [8.35, 2.05, 9.6, .9, "#ffd8ae", 1, 0], [4.84, 1.02, 11.25, .45, "#ffb469", 1, .09], [6.0, 2.7, .5, .5, "#ffc88a", 1, 0], [10.1, 2.7, .5, .5, "#ffc88a", 1, 0]];
  for (const [u, y, v, , , small, r] of LAMPS) if (!small && r > .15) k.post(u, (y + .12 + H) / 2, v, .008, H - y - .12, dark, .008, PLAIN, 6);
  k.post(4.84, .87, 11.25, .05, .1, "#7fb4b8", .03);

  const still = k.take();
  // What moves is built where it stands closed, in the same metres, and lit with the rest.
  const door = (build) => { build(); return k.take(); };
  const fridgeDoor = door(() => { const { u, v } = FRIDGE; k.soft(u + .345, 1.32, v, .05, 1.2, .71, .02, "#e3e7e8", METAL); k.soft(u + .345, .36, v, .05, .64, .71, .02, "#e3e7e8", METAL); for (const [y, h] of [[1.05, .5], [.5, .26]]) k.box(u + .4, y, v - .28, .025, h, .025, "#aab2b4", METAL, false); for (const [y, hex, dv] of [[1.5, "#e8b04a", .1], [1.62, "#e6c07a", -.04], [1.38, "#9cc1d6", .16]]) k.box(u + .374, y, v + dv, .006, .1, .09, hex, PLAIN, false); });
  const robeDoor = (s) => door(() => { const { u, v, w } = ROBE; k.box(u - .31, 1.1, v + s * w / 4, .035, 2.12, w / 2 - .01, "#3e6a70", GRAIN, false); k.box(u - .332, 1.1, v + s * w / 4, .012, 1.8, w / 2 - .16, "#4b7c82", GRAIN, false); k.box(u - .35, 1.1, v + s * .06, .02, .26, .02, "#d8b766", METAL, false); });
  const shut = [still, fridgeDoor, robeDoor(-1), robeDoor(1)];

  /* ---- the light -------------------------------------------------------- */
  // Is anything between two points? The walls first, then furniture.
  const blocks = k.blocks, hit = (ax, ay, az, bx, by, bz) => {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    for (const b of blocks) {
      let t0 = 0, t1 = 1;
      for (let i = 0; i < 3; i++) { const o = i ? i > 1 ? az : ay : ax, d = i ? i > 1 ? dz : dy : dx;
        if (Math.abs(d) < 1e-7) { if (o < b[i] || o > b[i + 3]) { t0 = 2; break; } } else { let p = (b[i] - o) / d, q = (b[i + 3] - o) / d; if (p > q) [p, q] = [q, p]; if (p > t0) t0 = p; if (q < t1) t1 = q; if (t0 > t1) break; } }
      if (t0 < t1 - 1e-4 && t1 > .001) return true;
    }
    return false;
  };
  const lampRoom = LAMPS.map((l) => roomAt(l[0], l[2])), joined = (a, b) => a === b || DOORS.some(([p, q]) => (p === a && q === b) || (p === b && q === a));
  const lampRGB = LAMPS.map((l) => { C.set(l[4]); return [C.r, C.g, C.b]; });
  const panes = GLASS.flatMap((g) => { const n = g.side === "n" ? 6 : 1, out = []; for (let i = 0; i < n; i++) for (const y of g.side === "n" ? [.9, 2.1] : [1.7]) { const s = g.a + (g.b - g.a) * (i + .5) / n, area = (g.b - g.a) * (g.y1 - g.y0) / n / (g.side === "n" ? 2 : 1); out.push(g.side === "n" ? [s, y, .3, 0, 1, area] : g.side === "w" ? [.12, y, s, 1, 0, area] : [W - .12, y, s, -1, 0, area]); } return out; });
  const paneRoom = panes.map((q) => roomAt(clamp(q[0], .2, W - .2), q[2] + .1));
  const near6 = [[.6, .5, 0], [-.6, .5, 0], [0, .5, .6], [0, .5, -.6], [0, 1, 0]].map(([a, b, c]) => { const l = Math.hypot(a, b, c); return [a / l * .55, b / l * .55, c / l * .55]; });
  const lit = shut.map((g) => { const n = g.attributes.position.count; for (const id of ["lit0", "lit1", "litDay"]) g.setAttribute(id, new T.BufferAttribute(new Float32Array(n * 3).fill(id === "litDay" ? .5 : .3), 3)); return { g, n }; });
  let doneG = 0, doneV = 0;
  function bakeOne(g, i) {
    const P = g.attributes.position, N = g.attributes.normal, nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), x = clamp(P.getX(i) + nx * .035, .02, W - .02), y = clamp(P.getY(i) + ny * .035, .015, H - .015), z = clamp(P.getZ(i) + nz * .035, .05, D - .02);
    // Corners and the undersides of things: how much of the near space is taken.
    let open = 0; for (const [a, b, c] of near6) { const s = a * nx + b * ny + c * nz < 0 ? -1 : 1; const p = x + a * s + nx * .1, q = y + b * s + ny * .1, r = z + c * s + nz * .1; if (q > 0 && q < H && p > 0 && p < W && r > 0 && r < D && !hit(x, y, z, p, q, r)) open++; }
    const ao = .45 + .55 * open / near6.length, sums = [[0, 0, 0], [0, 0, 0]], here = roomAt(x, z);
    LAMPS.forEach((l, j) => {
      if (!joined(here, lampRoom[j])) return;
      const dx = l[0] - x, dy = l[1] - y, dz = l[2] - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 64) return;
      const d = Math.sqrt(d2) || .01, c = (dx * nx + dy * ny + dz * nz) / d, wrap = Math.max(0, c * .8 + .2); if (l[3] * wrap / (1 + 1.5 * d2) < .006) return;
      // Two rays, a hand apart, so an edge's shadow is soft.
      let see = 0; for (const [a, b] of [[.12, .1], [-.12, -.1]]) if (!hit(x, y, z, l[0] + a, l[1] - .05, l[2] + b)) see += .5; if (!see) return;
      const f = l[3] * wrap * see / (1 + 1.5 * d2); for (let q = 0; q < 3; q++) sums[l[5]][q] += f * lampRGB[j][q];
    });
    let day = 0; for (let j = 0; j < panes.length; j++) { if (!joined(here, paneRoom[j])) continue; const [a, b, c, u, v, area] = panes[j], dx = a - x, dy = b - y, dz = c - z, d2 = dx * dx + dy * dy + dz * dz + .25, d = Math.sqrt(d2), cs = (dx * nx + dy * ny + dz * nz) / d * .8 + .2, cl = -(dx * u + dz * v) / d; if (cs > 0 && cl > 0 && !hit(x, y, z, a, b, c)) day += area * cs * cl / d2; }
    const L0 = g.attributes.lit0, L1 = g.attributes.lit1, LD = g.attributes.litDay;
    L0.setXYZ(i, sums[0][0] + .17 * ao, sums[0][1] + .125 * ao, sums[0][2] + .09 * ao); L1.setXYZ(i, sums[1][0] + .045 * ao, sums[1][1] + .034 * ao, sums[1][2] + .032 * ao);
    const base = .3 * ao; LD.setXYZ(i, base * 1.04 + day * .62, base + day * .66, base * .95 + day * .72);
  }
  function bake(ms) {
    if (doneG >= lit.length) return false; const end = performance.now() + ms;
    while (doneG < lit.length) { const { g, n } = lit[doneG]; while (doneV < n) { bakeOne(g, doneV++); if (!(doneV & 15) && performance.now() > end) return true; } for (const id of ["lit0", "lit1", "litDay"]) g.attributes[id].needsUpdate = true; doneG++; doneV = 0; }
    return false;
  }
  const U = { ceiling: { value: 0 }, small: { value: 0 }, day: { value: 1 }, sunAt: { value: new T.Vector3(0, 1, 0) }, sunHue: { value: new T.Color("#000") }, telly: { value: new T.Color("#000") }, ajar: { value: 0 } };
  const skin = new T.MeshBasicMaterial({ vertexColors: true, fog: false });
  const f2 = (n) => n.toFixed(3);
  skin.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = "attribute vec3 lit0, lit1, litDay; attribute float kind; uniform float ceiling, small, day; varying vec3 vAt, vN, vLit; varying float vKind;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = position; vN = normal; vKind = kind; vLit = lit0 * ceiling + lit1 * small + litDay * day;");
    s.fragmentShader = `varying vec3 vAt, vN, vLit; varying float vKind; uniform vec3 sunAt, sunHue, telly; uniform float ajar;
      float fh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float fn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(fh(i), fh(i + vec2(1, 0)), f.x), mix(fh(i + vec2(0, 1)), fh(i + 1.), f.x), f.y); }
      float seam(float x, float w) { float d = abs(fract(x + .5) - .5), a = fwidth(x); return 1. - smoothstep(w, w + max(a, .0005), d) * (1. - smoothstep(.25, .8, a)) - smoothstep(.25, .8, a) * .92; }
      float band(float a, float b, float x) { return smoothstep(a - .03, a + .03, x) * (1. - smoothstep(b - .03, b + .03, x)); }\n` + s.fragmentShader.replace("#include <opaque_fragment>", `
      vec3 n = normalize(vN), base = diffuseColor.rgb, eye = normalize(cameraPosition - vec3(${f2(OX)}, ${f2(Y)}, ${f2(OZ)}) - vAt), light = vLit; int kind = int(vKind + .5);
      vec2 flatAt = abs(n.x) > .5 ? vAt.zy : abs(n.z) > .5 ? vAt.xy : vAt.xz; float shine = 0.;
      if (kind == 1) { float row = floor(vAt.x / .17), along = vAt.z / 1.9 + fh(vec2(row, 3.)) * 7., id = fh(vec2(row, floor(along)));
        base *= (.8 + .36 * id) * (.92 + .16 * fn(vec2(vAt.x * 60. + id * 40., vAt.z * 2.4))) * (1. - .5 * seam(vAt.x / .17, .018)) * (1. - .45 * seam(along, .0016)); shine = .16; }
      else if (kind == 2) { vec2 q = vAt.xz / .45; base *= (.94 + .1 * fh(floor(q + .5))) * (1. - .26 * max(seam(q.x + .5, .012), seam(q.y + .5, .012))); shine = .2; }
      else if (kind == 3) { vec2 q = flatAt / vec2(.3, .1); q.x += .5 * mod(floor(q.y + .5), 2.); base *= (.96 + .07 * fh(floor(q + .5))) * (1. - .17 * max(seam(q.x + .5, .012), seam(q.y + .5, .035))); shine = .18; }
      else if (kind == 4) { base *= .93 + .1 * fn(flatAt * 90.) + .06 * fn(flatAt * 9.); }
      else if (kind == 5) { shine = .5; }
      else if (kind == 6) { bool up = abs(n.x) > .5 || abs(n.z) > .5; base *= .88 + .22 * fn(up ? vec2(flatAt.x * 34., flatAt.y * 2.2) : vec2(flatAt.x * 34., flatAt.y * 2.2)); shine = .1; }
      // The sun (or the moon) through the glass, past the posts.
      float beam = 0.; vec3 S = sunAt; float face = max(0., dot(n, S));
      if (face > 0. && S.y > .01) {
        if (S.z < -.02 && vAt.z < 6.35) { vec3 q = vAt - S * (vAt.z / S.z); bool same = (q.x < 7.6) == (vAt.x < 7.6); if (same) { beam = band(.3, 2.74, q.y) * band(.18, ${f2(W - .18)}, q.x);${MULLIONS.slice(1, -1).map((u) => ` beam *= 1. - band(${f2(u - .08)}, ${f2(u + .08)}, q.x);`).join("")} } }
        if (S.x < -.02 && vAt.x < 4.55 && vAt.z > 6.45) { vec3 q = vAt - S * (vAt.x / S.x); beam = max(beam, band(1.12, 2.35, q.y) * band(8.3, 10.5, q.z) * (1. - band(9.37, 9.43, q.z))); }
        if (S.x > .02 && vAt.x > 6.65 && vAt.z > 6.45 && vAt.z < 9.75) { vec3 q = vAt + S * ((${f2(W)} - vAt.x) / S.x); beam = max(beam, band(1.2, 2.35, q.y) * band(7.7, 9.3, q.z)); }
      }
      light += sunHue * beam * face;
      if (vAt.x < 7.55 && vAt.z < 6.35) { vec3 to = vec3(.12, 1.28, ${f2(SOFA.v)}) - vAt; float far = dot(to, to); light += telly * max(0., dot(n, to) / sqrt(far) * .85 + .15) / (1. + .55 * far); }
      vec3 h = reflect(-eye, n); float fres = pow(1. - clamp(dot(eye, n), 0., 1.), 4.);
      outgoingLight = base * light + light * shine * (.12 + fres) * (.5 + .5 * smoothstep(-.2, .7, h.y));
      if (kind == 7) outgoingLight = base * (light * (1. - ajar) + ajar * 1.05);
      #include <opaque_fragment>`);
  };
  const mesh = (g, name) => { const m = new T.Mesh(g, skin); m.name = name; g.computeBoundingSphere(); room.add(m); return m; };
  // Drawn before the city, and depth first: each pixel of a room is shaded once, and nothing behind a wall is.
  mesh(still, "Rooms").renderOrder = -5;
  const depth = new T.Mesh(still, new T.MeshBasicMaterial({ colorWrite: false })); depth.name = "Rooms depth"; depth.renderOrder = -6; room.add(depth);
  const hinge = (g, name, u, v) => { const p = new T.Group(); p.position.set(u, 0, v); const m = mesh(g, name); m.position.set(-u, 0, -v); p.add(m); room.add(p); return p; };
  const doors = { fridge: hinge(fridgeDoor, "Fridge door", FRIDGE.u + .32, FRIDGE.v + .355), a: hinge(shut[2], "Wardrobe door", ROBE.u - .31, ROBE.v - ROBE.w / 2), b: hinge(shut[3], "Wardrobe door", ROBE.u - .31, ROBE.v + ROBE.w / 2) };

  /* ---- what shines, what is clear, what moves --------------------------- */
  const bulbC = new T.MeshBasicMaterial({ color: "#ffe2b4", side: T.DoubleSide, fog: false }), bulbS = bulbC.clone(), shade = (l) => { const [u, y, v, , , small, r] = l; return small ? new T.CylinderGeometry(r * .62, r, r * 1.25, 20, 1, true).translate(u, y, v) : r > .15 ? new T.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 1.9).translate(u, y - .02, v) : new T.CylinderGeometry(r, r, .05, 24).translate(u, H - .03, v); };
  room.add(new T.Mesh(mergeGeometries(LAMPS.filter((l) => !l[5]).map(shade)), bulbC), new T.Mesh(mergeGeometries(LAMPS.filter((l) => l[5] && l[6]).map(shade)), bulbS));
  const fairy = bulbMesh(T, strand([[.4, H - .3, .36], [3.6, H - .32, .36], [7.4, H - .32, .36], [10.1, H - .32, .36], [W - .4, H - .3, .36]], { spacing: low ? .5 : .24, sag: .045 }).bulbs, { radius: .016, name: "Window lights" }); room.add(fairy);
  // The room in the glass: a few warm smudges.
  const gc = document.createElement("canvas"); gc.width = 256; gc.height = 64; const q2 = gc.getContext("2d");
  for (const [x, yy, w, a] of [[52, 12, 22, .45], [66, 18, 10, .3], [196, 9, 30, .36], [214, 24, 16, .2]]) { const r = q2.createRadialGradient(x, yy, 0, x, yy, w); r.addColorStop(0, `rgba(255,176,96,${a})`); r.addColorStop(1, "rgba(255,160,80,0)"); q2.fillStyle = r; q2.fillRect(0, 0, 256, 64); }
  const glint = new T.Mesh(new T.PlaneGeometry(W, H).translate(W / 2, H / 2, .05), new T.MeshBasicMaterial({ map: new T.CanvasTexture(gc), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0, fog: false })); room.add(glint);
  const clear = new T.MeshBasicMaterial({ color: "#dff2f2", transparent: true, opacity: .13, depthWrite: false, side: T.DoubleSide, fog: false }), frost = new T.MeshBasicMaterial({ color: "#dfeaf0", transparent: true, opacity: .72, fog: false });
  room.add(new T.Mesh(new T.BoxGeometry(1.3, 1.95, .015).translate(11.9, 1.04, 7.54), clear), new T.Mesh(new T.PlaneGeometry(1.6, 1.15).rotateY(-Math.PI / 2).translate(W + .01, 1.775, 8.5), frost));
  const telly = createTelly(words.telly), screen = new T.Mesh(new T.PlaneGeometry(1.62, .911).rotateY(Math.PI / 2).translate(.1, 1.28, SOFA.v), new T.MeshBasicMaterial({ map: telly.texture, fog: false })); room.add(screen);
  const bathWater = new T.Mesh(new T.CircleGeometry(1, 36).rotateX(-Math.PI / 2).scale(.37, 1, .73), new T.MeshBasicMaterial({ color: "#9fd0d6", transparent: true, opacity: .8, fog: false })); bathWater.position.set(TUB.u, .24, TUB.v); bathWater.visible = false; room.add(bathWater);
  const foam = new T.InstancedMesh(new T.SphereGeometry(.06, 9, 7), new T.MeshBasicMaterial({ color: "#f6fbfc", fog: false }), 26), M4 = new T.Matrix4(); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt((i % 13 + .5) / 13); foam.setMatrixAt(i, M4.makeScale(1 + (i % 3) * .4, .5, 1 + (i % 4) * .3).setPosition(Math.sin(a) * r * .29, 0, .22 + Math.cos(a) * r * .38)); } bathWater.add(foam);
  const drum = new T.Group(); { const g = new T.CircleGeometry(.19, 28); const hues = ["#1f4a5a", "#e8b04a", "#f3e9da", "#cf5a3a", "#7fb4b8"]; drum.add(new T.Mesh(g, new T.MeshBasicMaterial({ color: "#20262c", fog: false }))); hues.forEach((h, i) => { const m = new T.Mesh(new T.CircleGeometry(.075, 12), new T.MeshBasicMaterial({ color: h, fog: false })); m.position.set(Math.cos(i * 1.257) * .1, Math.sin(i * 1.257) * .1, .002 + i * .0004); m.scale.y = .7; drum.add(m); }); drum.rotation.y = Math.PI; drum.position.set(WASH.u, .44, 12.132); room.add(drum); }
  const cover = new T.Mesh(new T.BoxGeometry(2.04, .3, 1.62, 14, 2, 10), new T.MeshLambertMaterial({ color: "#e0a24a", emissive: "#3a2a1c", emissiveIntensity: .55 }));
  { const p = cover.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > .05) { const x = p.getX(i), z = p.getZ(i); p.setY(i, p.getY(i) + .085 * Math.exp(-((Math.abs(x) - .48) ** 2) * 14) + .012 * Math.sin(x * 9 + z * 6)); } cover.geometry.computeVertexNormals(); } cover.position.set(BED.u, .7, BED.v - .36); room.add(cover);
  const steam = new T.Points(new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(new Float32Array(54), 3)), new T.PointsMaterial({ color: "#ffffff", size: .06, transparent: true, opacity: 0, depthWrite: false, fog: false })); steam.frustumCulled = false; room.add(steam);

  /* ---- walking ---------------------------------------------------------- */
  const BODY = .27;
  function within(x, z) {
    let u = x, v = z;
    for (let pass = 0; pass < 3; pass++) {
      for (const [a, b, c, d] of solid) if (u > a - BODY && u < b + BODY && v > c - BODY && v < d + BODY) { const l = u - a + BODY, r = b + BODY - u, t = v - c + BODY, m = d + BODY - v, k0 = Math.min(l, r, t, m); if (k0 === l) u = a - BODY; else if (k0 === r) u = b + BODY; else if (k0 === t) v = c - BODY; else v = d + BODY; }
      let best = 1e9, bu = u, bv = v; for (const [a, b, c, d] of FREE) { const p = clamp(u, a, b), q = clamp(v, c, d), e = (p - u) ** 2 + (q - v) ** 2; if (e < best) { best = e; bu = p; bv = q; } if (!e) break; } u = bu; v = bv;
    }
    return [u, v];
  }
  // The way from one spot to another round the furniture and through the doors (the passenger and the dogs
  // follow it): a grid of the floor, flooded outward from where they are going, kept until that moves.
  const GR = .15, GW = Math.ceil(W / GR), GD = Math.ceil(D / GR), open = new Uint8Array(GW * GD), floods = new Map();
  for (let j = 0; j < GD; j++) for (let i = 0; i < GW; i++) { const x = (i + .5) * GR, z = (j + .5) * GR, q = within(x, z); open[j * GW + i] = +(Math.hypot(q[0] - x, q[1] - z) < .02); }
  const cell = (u, v) => { const i = clamp(Math.floor(u / GR), 0, GW - 1), j = clamp(Math.floor(v / GR), 0, GD - 1); let best = -1, far = 1e9;
    if (open[j * GW + i]) return j * GW + i; for (let r = 1; r < 9 && best < 0; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const p = i + a, q = j + b, e = a * a + b * b; if (p >= 0 && q >= 0 && p < GW && q < GD && open[q * GW + p] && e < far) { far = e; best = q * GW + p; } } return best; };
  const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  function flood(goal) {
    let f = floods.get(goal); if (f) return f; if (floods.size > 11) floods.delete(floods.keys().next().value);
    f = new Int16Array(GW * GD).fill(-1); f[goal] = 0; const q = [goal];
    for (let h = 0; h < q.length; h++) { const c = q[h], i = c % GW, j = (c - i) / GW; for (const [a, b] of AROUND) { const p = i + a, r = j + b, n = r * GW + p; if (p < 0 || r < 0 || p >= GW || r >= GD || !open[n] || f[n] >= 0 || (a && b && (!open[j * GW + p] || !open[r * GW + i]))) continue; f[n] = f[c] + 1; q.push(n); } }
    floods.set(goal, f); return f;
  }
  const straight = (u, v, p, q) => { const n = Math.ceil(Math.hypot(p - u, q - v) / .08); for (let i = 1; i <= n; i++) if (!open[clamp(Math.floor((v + (q - v) * i / n) / GR), 0, GD - 1) * GW + clamp(Math.floor((u + (p - u) * i / n) / GR), 0, GW - 1)]) return false; return true; };
  function route(x, z, tx, tz) {
    const u = x, v = z, tu = tx, tv = tz;
    if (straight(u, v, tu, tv)) return [tu, tv];
    const goal = cell(tu, tv), from = cell(u, v); if (goal < 0 || from < 0 || goal === from) return [tu, tv];
    const f = flood(goal); let c = from, to = from; if (f[c] < 0) return [tu, tv];
    for (let k = 0; k < 14 && f[c] > 0; k++) { const i = c % GW, j = (c - i) / GW; let n = c; for (const [a, b] of AROUND) { const p = i + a, r = j + b, m = r * GW + p; if (p >= 0 && r >= 0 && p < GW && r < GD && f[m] >= 0 && f[m] < f[n] && (!a || !b || (open[j * GW + p] && open[r * GW + i]))) n = m; } if (n === c) break; c = n; if (k < 1 || straight(u, v, (c % GW + .5) * GR, (Math.floor(c / GW) + .5) * GR)) to = c; else break; }
    return [(to % GW + .5) * GR, (Math.floor(to / GW) + .5) * GR];
  }

  /* ---- things to do ----------------------------------------------------- */
  const go = { fridge: 0, robe: 0, wash: 0, bath: 0 }, at = { fridge: 0, robe: 0, wash: 0, bath: 0, spin: 0 };
  let robeT = 0, coat = 0, sat = null, lying = 0, kettle = 0, pan = 0, mood = 0, snack = 0, m = 0, dt = 0, reach = 4, slide = 0, shot = null;
  const MOODS = [[.42, 1.15], [1.05, 1], [0, .62]], light = [.42, 1.15];
  const act = (u, v, r, label, run) => ({ x: u, z: v, r, label, run });
  const actions = [
    act(1.1, SOFA.v, .75, () => telly.on ? words.channel : words.tellyOn, () => { telly.next(); return telly.on ? telly.name() : words.tellyOff; }),
    act(1.05, 10.45, .9, () => words.tea, () => { kettle = 7; return words.teaReady; }),
    act(1.25, 7.15, .95, () => go.fridge ? words.fridgeShut : words.fridge, () => { go.fridge = +!go.fridge; if (go.fridge) return words.snacks[snack++ % words.snacks.length]; return ""; }),
    act(1.05, 11.2, .55, () => words.cook, () => { pan = 9; return words.cooked; }),
    act(11.45, 2.15, 1.1, () => words.wardrobe, () => { go.robe = 1; robeT = 2.6; recoat(); return words.coats[coat++ % words.coats.length]; }),
    act(7.95, 11.75, .9, () => go.wash ? words.washStop : words.wash, () => { go.wash = +!go.wash; return go.wash ? words.washing : ""; }),
    act(10.75, 8.5, .95, () => go.bath ? words.bathOut : words.bath, () => { go.bath = +!go.bath; return go.bath ? words.bathReady : ""; }),
    act(6.6, 6.0, .7, () => words.lights[mood], () => { mood = (mood + 1) % 3; return words.lightsNow[mood]; }),
    act(5.6, 7.1, .55, () => words.lights[mood], () => { mood = (mood + 1) % 3; return words.lightsNow[mood]; })
  ];
  const windowSeat = { x: SEAT.u, z: SEAT.v, yaw: Math.PI, kind: "bench", r: 1.5, label: () => words.window };
  const sofa = { x: SOFA.u - .1, z: SOFA.v, yaw: -Math.PI / 2, kind: "sofa", r: 1.85, label: () => words.sofa };
  const bed = { x: BED.u - 1.45, z: BED.v - .3, yaw: Math.PI, kind: "bed", r: 1.25, label: () => words.lie };

  // The camera on foot: along the line from the player to where it would stand, stopping short of walls and tall things.
  const lens = new T.Vector3(), aim = new T.Vector3(), tall = solid.filter((s) => s[4]);
  function clearTo(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; let t = 1;
    const wall = (n, dn, atN, m0, dm, gaps, lo, hi) => { if (Math.abs(dn) < 1e-6) return; const s = (atN - n) / dn; if (s <= 0 || s >= t) return; const c = m0 + dm * s, y = a.y + dy * s; if (c < lo || c > hi) return; if (gaps.some(([p, q, h]) => c > p + .1 && c < q - .1 && y < h - .1)) return; t = s; };
    for (const w of WALLS) w.u != null ? wall(a.x, dx, w.u, a.z, dz, w.gaps, w.a, w.b) : wall(a.z, dz, w.v, a.x, dx, w.gaps, w.a, w.b);
    for (const e of [0, W]) wall(a.x, dx, e, a.z, dz, [], -1, 99); for (const e of [.25, D]) wall(a.z, dz, e, a.x, dx, [], -1, 99);
    for (const [p, q, r, s] of tall) { let t0 = 0, t1 = 1; for (const [o, d, lo, hi] of [[a.x, dx, p, q], [a.z, dz, r, s]]) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) t0 = 2; continue; } let i = (lo - o) / d, j = (hi - o) / d; if (i > j) [i, j] = [j, i]; t0 = Math.max(t0, i); t1 = Math.min(t1, j); } if (t0 < t1 && t0 > 0) t = Math.min(t, t0); }
    return t;
  }
  // Seated: a set view a drag can turn. By the window the first drag goes up to the
  // glass, from where the whole river can be seen, the street below, or the two of them.
  function seatedShot(eye, focus, aspect) {
    const g = overlook.gaze, kind = sat, base = kind === "sofa" ? Math.PI / 2 : Math.PI * 2, narrow = aspect < .8;
    const dy = Math.atan2(Math.sin(g.orbit - base), Math.cos(g.orbit - base)), dp = g.pitch - .18, moved = Math.abs(dy) + Math.abs(dp) > .03;
    if (shot !== kind) { shot = kind; slide = 0; }
    let turn = Math.PI - .27, tip = -.2;
    if (kind === "sofa") { lens.set(narrow ? 6.5 : 5.62, 1.58, SOFA.v + (narrow ? .1 : .3)); turn = -Math.PI / 2 - .05; tip = -.09; }
    else {
      slide += ((moved ? 1 : 0) - slide) * (1 - Math.exp(-dt / .22)); const s = slide * slide * (3 - 2 * slide);
      // Turned right round, it looks in from just outside the glass, at their faces.
      const round = T.MathUtils.smoothstep(Math.abs(dy), 1.5, 2.5) * s; turn = Math.PI - (narrow ? .06 : .2);
      lens.set(SEAT.u + (narrow ? .12 : .62 - .32 * s), 2.02 - .52 * s, (narrow ? 4.65 - 4.05 * s : 3.8 - 3.25 * s) - 2.1 * round); tip = -.2 - .02 * s;
    }
    const a = turn + dy, p = clamp(tip - dp, -1.1, .95);
    eye.set(lens.x, Y + lens.y, lens.z); focus.set(eye.x + Math.sin(a) * Math.cos(p) * 6, eye.y + Math.sin(p) * 6, eye.z + Math.cos(a) * Math.cos(p) * 6);
  }
  const upright = () => { for (const one of overlook.people) if (one.root.rotation.x) one.root.rotation.set(0, one.yaw, 0, "XYZ"); };
  visit.addPlace({
    id: "loft", name: words.name, indoors: true, ownCamera: true, leadOff: true, ownWalls: () => true, foot: () => Y, seats: [windowSeat, sofa, bed], route,
    enter: () => [5.6, 10.2], face: () => Math.PI, within, actions,
    seated(kind) { sat = kind; lying = kind === "bed" ? 1 : 0; shot = null; if (kind === "sofa" && !telly.on) telly.next(); },
    leave() { upright(); sat = null; lying = 0; go.fridge = go.robe = 0; shot = null; },
    frame(eye, focus, aspect) {
      if (lying) {
        for (const [i, one] of overlook.people.entries()) {
          one.root.rotation.set(-Math.PI / 2, Math.PI, 0, "YXZ"); one.root.position.set(OX + BED.u + (i ? .48 : -.48), Y + .64, OZ + BED.v + 1.2 - (i ? 1.5 : 1.62));
          for (const l of one.legs) { l.hip.rotation.set(0, 0, 0); l.knee.rotation.x = 0; l.ankle.rotation.x = .5; }
          for (const a of one.arms) { a.shoulder.rotation.x = .04; a.elbow.rotation.x = 0; a.shoulder.rotation.z = a.z0; }
        }
        // From beside the bed: the two of them, and the window past their feet.
        const g = overlook.gaze, dy = Math.atan2(Math.sin(g.orbit), Math.cos(g.orbit)), turn = Math.PI / 2 + (aspect < .8 ? .3 : .6) + dy, tip = clamp(-.36 - (g.pitch - .18), -1.1, .9);
        eye.set(8.3, Y + 2.05, 6.0); focus.set(eye.x + Math.sin(turn) * Math.cos(tip) * 5, eye.y + Math.sin(tip) * 5, eye.z + Math.cos(turn) * Math.cos(tip) * 5); return;
      }
      upright();
      if (overlook.seated) return seatedShot(eye, focus, aspect);
      shot = null; aim.set(focus.x, 1.35, focus.z); lens.set(eye.x, clamp(eye.y - Y, .5, H - .25), eye.z);
      const full = lens.distanceTo(aim), free = Math.max(.45, clearTo(aim, lens) * full - .22), want = Math.min(full, free);
      reach = want < reach ? want : reach + (want - reach) * (1 - Math.exp(-dt / .28)); reach = Math.min(reach, full);
      lens.sub(aim).multiplyScalar(reach / full).add(aim); lens.y = clamp(lens.y + Math.max(0, 1.5 - reach) * .28, .5, H - .2);   // close in: over their shoulders
      eye.set(lens.x, Y + lens.y, lens.z);
    }
  });

  const ease = (id, sec) => { const d = go[id] - at[id]; at[id] += Math.sign(d) * Math.min(Math.abs(d), dt / sec); const s = at[id]; return s * s * (3 - 2 * s); };
  const inRoom = () => !!visit.place;
  return {
    room, telly, inRoom, cosy: () => .5 + .5 * Math.min(1, light[0] * 2.4), bed: () => lying, bake,
    checks: { within, route, solid, FREE, ROOMS, W, D, light, get baked() { return doneG >= lit.length; }, verts: lit.reduce((s, l) => s + l.n, 0), blocks: blocks.length },
    paint(night) { m = night; glint.material.opacity = .42 * m; fairy.material.color.setScalar(.45 + .75 * m); },
    step(d, still2, t) {
      dt = d; if (robeT > 0 && (robeT -= d) <= 0) go.robe = 0; bake(room.visible ? 9 : 3);
      const here = !!inRoom(); room.visible = here; if (!here) return;
      while (doneG < lit.length && room.visible) if (!bake(60)) break;   // arrived before it was ready: finish now
      const quick = still2 ? 1 : 1 - Math.exp(-dt / .35); for (let i = 0; i < 2; i++) light[i] += (MOODS[mood][i] - light[i]) * quick;
      // By day only a few lamps are on; the windows do the work.
      U.ceiling.value = light[0] * (.12 + .88 * m) * 1.05; U.small.value = light[1] * (.22 + .78 * m); U.day.value = (1 - m) * 1.12 + .035 * m;
      bulbC.color.set("#ffe2b4").multiplyScalar(.22 + Math.min(1, light[0]) * (.35 + .75 * m)); bulbS.color.set("#ffcf92").multiplyScalar(.25 + Math.min(1.1, light[1]) * (.35 + .7 * m));
      const s = sun?.(); if (s) { U.sunAt.value.copy(s); U.sunHue.value.set(m > .5 ? "#9db7e6" : "#ffdcae").multiplyScalar(m > .5 ? .16 : 1.9 * T.MathUtils.smoothstep(s.y, .02, .3)); }
      frost.color.set("#dfeaf0").lerp(C.set("#2a3a58"), m);
      telly.step(still2 ? 0 : dt, t); if (telly.on) U.telly.value.copy(telly.glow).multiplyScalar(.35 + .9 * m * (1.15 - light[0] * .5)); else U.telly.value.setScalar(0);
      const f = ease("fridge", .45), r = ease("robe", .55); doors.fridge.rotation.y = f * 1.75; U.ajar.value = f; doors.a.rotation.y = r * 1.7; doors.b.rotation.y = -r * 1.7;
      ease("wash", .8); at.spin += still2 ? 0 : dt * at.wash * (4 + 3 * Math.sin(t * .5)); drum.rotation.z = at.spin;
      const b = ease("bath", 7); bathWater.visible = b > .02; bathWater.position.y = .24 + .27 * b; bathWater.scale.setScalar(.84 + .16 * b); foam.visible = b > .3; bathWater.material.color.set("#9fd0d6").multiplyScalar(.35 + .65 * Math.min(1, light[0] * m + 1 - m + .3));
      kettle = Math.max(0, kettle - dt); pan = Math.max(0, pan - dt); const from = kettle ? [.34, 1.12, 10.45] : pan ? [.48, 1.02, HOB + .15] : b > .5 ? [TUB.u, .6, TUB.v] : null;
      steam.visible = !!from && !still2; if (from) { const a = steam.geometry.attributes.position, wide = from[0] === TUB.u ? 5 : 1; steam.material.opacity = .32 * (kettle ? Math.min(1, kettle / 2) : pan ? Math.min(1, pan / 2) : .7); for (let i = 0; i < 18; i++) { const h = (t * .4 + i / 18) % 1; a.setXYZ(i, from[0] + .05 * wide * Math.sin(i * 3 + h * 5), from[1] + h * .55, from[2] + .05 * wide * Math.cos(i * 2 + h * 4)); } a.needsUpdate = true; }
      if (!still2) { for (let i = 0; i < fairy.count; i += 2) fairy.setColorAt(i, C.set("#ffd9a0").multiplyScalar(twinkle(i, t))); fairy.instanceColor.needsUpdate = true; }
      cover.material.emissiveIntensity = .25 + .3 * m;
    }
  };
}

/* ---- the building ------------------------------------------------------ */
const FLOORS = 12, RISE = 3.5;
/** at: { x, z } the building's middle; bay: where the car stands; solid(box): a wall for cars. */
export function createLoft({ world, overlook, at, bay, solid, words, low, sun, recoat }) {
  const { x, z } = at, w = W + 1, d = D + 1, top = FLOORS * RISE, Y = top + .6, k = builder(), group = new T.Group(); group.name = "Lamplight Loft"; world.add(group);
  solid({ x, z, w, d, h: Y + H + .4, half: Math.hypot(w, d) / 2, yaw: 0 });
  // Four storeys of brick and steel windows on one picture, used three times up the wall.
  const wall = document.createElement("canvas"), lit = document.createElement("canvas"); wall.width = wall.height = lit.width = lit.height = 512;
  const c = wall.getContext("2d"), l = lit.getContext("2d"); c.fillStyle = "#8f4d3b"; c.fillRect(0, 0, 512, 512); l.fillStyle = "#000"; l.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 64; j++) for (let i = 0; i < 33; i++) { c.fillStyle = `rgba(${(i * 7 + j * 13) % 5 < 2 ? "255,214,180" : "40,10,6"},${.04 + ((i * 31 + j * 17) % 7) * .014})`; c.fillRect(i * 16 - (j % 2) * 8, j * 8, 15, 7); }
  for (let j = 0; j < 4; j++) { c.fillStyle = "#d9c3a0"; c.fillRect(0, j * 128 + 120, 512, 6);
    for (let i = 0; i < 4; i++) { const u = i * 128 + 22, v = j * 128 + 22; c.fillStyle = "#1f3038"; c.fillRect(u - 4, v - 4, 92, 92); c.fillStyle = (i + j) % 3 ? "#5b7f8c" : "#6f929b"; c.fillRect(u, v, 84, 84);
      if ((i * 5 + j * 3) % 7 < 3) { l.fillStyle = (i + j) % 2 ? "#ffcf8a" : "#ffb765"; l.fillRect(u, v, 84, 84); }
      for (const g of [c, l]) { g.fillStyle = g === c ? "#1f3038" : "#000"; for (const e of [1, 2]) { g.fillRect(u + e * 28 - 2, v, 4, 84); g.fillRect(u, v + e * 28 - 2, 84, 4); } } } }
  const map = new T.CanvasTexture(wall), glow = new T.CanvasTexture(lit); for (const m of [map, glow]) { m.colorSpace = T.SRGBColorSpace; m.wrapS = m.wrapT = T.RepeatWrapping; m.anisotropy = 4; m.repeat.set(1, (FLOORS - 1) / 4); m.offset.y = 0; }
  const brick = new T.MeshLambertMaterial({ map, emissive: "#ffffff", emissiveMap: glow, emissiveIntensity: 0 });
  const body = new T.Mesh(new T.BoxGeometry(w, top - RISE, d).translate(x, (top + RISE) / 2, z), brick); body.name = "Loft building"; body.castShadow = body.receiveShadow = true; group.add(body);
  const sheet = (name, parent, material) => { const g = k.take(); const m = new T.Mesh(g, material || new T.MeshLambertMaterial({ vertexColors: true })); m.name = name; m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  // The street floor, its door under a canopy, the paving and the kerb bay.
  const front = z + d / 2, b = (u, y, v, ww, h, dd, hex) => k.box(u, y, v, ww, h, dd, hex, PLAIN, false);
  b(x, RISE / 2, z, w + .2, RISE, d + .2, "#d9c3a0"); b(x, RISE, z, w + .5, .24, d + .5, "#1f3038"); b(x, .055, front + 1.4, w + 6, .1, 2.8, "#bca892");
  b(x, 1.3, front + .14, 1.9, 2.6, .12, "#1f3038"); for (const e of [-.44, .44]) b(x + e, 1.25, front + .21, .8, 2.3, .06, "#a63c2c"); for (const e of [-.1, .1]) b(x + e, 1.2, front + .27, .04, .4, .05, "#d0a04a");
  b(x, 2.86, front + .72, 3.2, .12, 1.3, "#1f4a5a"); for (const e of [-4.3, 4.3]) { b(x + e, 1.75, front + .13, 3, 1.9, .1, "#2b4650"); b(x + e, .62, front + .3, 3.2, .3, .45, "#5f4632"); for (let i = 0; i < 9; i++) k.ball(x + e - 1.3 + i * .32, .86, front + .3, .17, i % 3 ? "#5f8a55" : "#e2a13f", .8); }
  b(bay.x, .12, bay.z, 7, .06, 2.75, "#87837c"); for (const e of [-1, 1]) b(bay.x + e * 3.41, .159, bay.z, .1, .014, 2.74, "#f3dfb9");
  sheet("Loft street floor", group);
  const cv = document.createElement("canvas"); cv.width = 512; cv.height = 72; const g = cv.getContext("2d"); g.fillStyle = "#153f46"; g.fillRect(0, 0, 512, 72); g.fillStyle = "#f3dfb9"; g.font = "bold 44px Georgia"; g.textAlign = "center"; g.fillText(words.name, 256, 51, 480);
  const name = new T.CanvasTexture(cv); name.colorSpace = T.SRGBColorSpace; const sign = new T.Mesh(new T.PlaneGeometry(4.6, .65).translate(x, 3.3, front + .3), new T.MeshBasicMaterial({ map: name })); sign.name = "Loft sign"; group.add(sign);
  // The loft from outside: a glass floor under a flat roof with a water tank.
  const x0 = x - W / 2, z0 = z - D / 2, crown = new T.Group(); group.add(crown);
  b(x, Y - .3, z, w + .2, .6, d + .2, "#1f3038"); b(x, Y + H + .17, z, w + .6, .34, d + .6, "#1f3038"); for (const u of [0, 1.42, 7.6, 10.1, W]) for (const v of [0, D]) b(x0 + u, Y + H / 2, z0 + v, .2, H, .2, "#2b4650"); for (const u of [0, W]) b(x0 + u, Y + H / 2, z, .2, H, .2, "#2b4650");
  k.post(x + 3.4, Y + H + 1.9, z + 3, 1.15, 2, "#8a5a3c", 1.15); k.post(x + 3.4, Y + H + 3.2, z + 3, 1.3, .7, "#1f3038", .05); for (const e of [-.7, .7]) for (const f of [-.7, .7]) b(x + 3.4 + e, Y + H + .62, z + 3 + f, .12, .6, .12, "#2b4650");
  sheet("Loft from outside", crown);
  const pane = new T.MeshBasicMaterial({ color: "#8ea9b5" }); crown.add(new T.Mesh(new T.BoxGeometry(W - .1, H - .05, D - .1).translate(x, Y + H / 2, z), pane));

  const visit = createVisit(overlook, x0, z0), rooms = createRooms({ world, origin: [x0, Y, z0], words, visit, overlook, low, sun, recoat }), stop = visit.places[0];
  stop.bay = bay; stop.landing = "";
  const from = new T.Color("#8ea9b5"), to = new T.Color("#ffc27d");
  return {
    stop, rooms, inside: rooms.inRoom, get lying() { return !!rooms.bed(); },
    at: (px, pz, yaw) => Math.abs(px - bay.x) < 1.28 && Math.abs(pz - bay.z) < .6 && Math.abs(Math.cos(yaw - bay.yaw)) > .94,
    paint(m) { pane.color.copy(from).lerp(to, m); brick.emissiveIntensity = .95 * m; sign.material.color.setScalar(.8 + .5 * m); rooms.paint(m); },
    step(dt, still, t, px, pz) { if (!rooms.inRoom() && Math.hypot(px - x, pz - z) > 420) { rooms.room.visible = false; crown.visible = true; return; } rooms.step(dt, still, t); crown.visible = !rooms.room.visible; }
  };
}
