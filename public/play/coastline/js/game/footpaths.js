/*
  THE WAY TO EVERY DOOR. Between Harbor Town's streets lie small lawns, and over
  them paved footpaths that begin at a pavement, join up like branches and end
  at the front door of each building.
    footpaths(o)  after the streets, their corners and the bays are known.
                  Returns { paths, paint(m), doors, lost } (lost: buildings no
                  path could reach).
  The routes are found, not drawn: cost spreads from every pavement over a 2 m
  grid that knows the walls, and each door walks downhill to it. A path that is
  already there is cheap to follow, so neighbours share one.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";
import { mergeGeometries } from "../vendor/three-0.186.1/addons/utils/BufferGeometryUtils.js";
import { inPoly, touchesFootprint } from "./land.js";
import { pictured } from "./roadside.js";

const G = 2, PI = Math.PI;
const segGap = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - t * dx, z - az - t * dz); };
const rectGap = (x, z, [x0, x1, z0, z1]) => { const a = Math.max(x0 - x, x - x1), b = Math.max(z0 - z, z - z1); return a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b); };

export function footpaths({ world, polys, buildings, streets, streetGap, road, edgeGap, wet, taken, keepOut, circles, lanes, paved, grass, instances, at, obstacle, poolTexture }) {
  const span = (i, f, m) => f(...polys.flatMap((p) => p.map((q) => q[i]))) + m;
  const X0 = span(0, Math.min, -8), Z0 = span(1, Math.min, -8), X1 = span(0, Math.max, 8), Z1 = span(1, Math.max, 8);
  const NX = Math.ceil((X1 - X0) / G), NZ = Math.ceil((Z1 - Z0) / G), N = NX * NZ;
  const px = (i) => X0 + (i % NX + .5) * G, pz = (i) => Z0 + ((i / NX | 0) + .5) * G, idx = (x, z) => { const a = Math.floor((x - X0) / G), b = Math.floor((z - Z0) / G); return a < 0 || b < 0 || a >= NX || b >= NZ ? -1 : b * NX + a; };
  // How far from the edge of any country road that runs through town.
  // Far from it a rough answer does (from the nearest 8 m mark, on the near side of the truth).
  const marks = new Map(), roadGap = (x, z) => { const a = Math.round(x / 8), b = Math.round(z / 8), k = a * 4096 + b; let v = marks.get(k); if (v === undefined) marks.set(k, v = edgeGap(a * 8, b * 8)); return v > 24 ? v - 6 : edgeGap(x, z); };
  const laneGap = (x, z) => Math.min(...lanes.map(([ax, az, bx, bz, r]) => segGap(x, z, ax, az, bx, bz) - r));
  const edge = (p, x, z) => { let d = 1e9; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; d = Math.min(d, segGap(x, z, a[0], a[1], b[0], b[1])); } return inPoly(p, x, z) ? d : -d; };
  const wide = 1.1, dist = new Float32Array(N).fill(1e9), cost = new Float32Array(N), from = new Int32Array(N).fill(-1);
  // Asked every 8 m, and closely only where the answer changes: the water's outline is long, and
  // asking it for every square would add seconds to the load.
  const coarse = (ask) => { const m = new Map(), at = (a, b) => { const k = a * 4096 + b; let v = m.get(k); if (v === undefined) m.set(k, v = ask(a * 8, b * 8)); return v; }; return (x, z) => { const a = Math.floor(x / 8), b = Math.floor(z / 8), v = at(a, b); return at(a + 1, b) === v && at(a, b + 1) === v && at(a + 1, b + 1) === v ? v : ask(x, z); }; };
  const city = coarse((x, z) => polys.some((p) => edge(p, x, z) > -9)), dry = coarse((x, z) => !wet(x, z));
  for (let i = 0; i < N; i++) { const x = px(i), z = pz(i); cost[i] = city(x, z) && dry(x, z) && !paved(x, z, .6) && !keepOut.some((r) => rectGap(x, z, r) < .6) ? 1 : -1; }
  for (const [x, z, r] of circles) for (let b = z - r - 2; b <= z + r + 2; b += G) for (let a = x - r - 2; a <= x + r + 2; a += G) { const i = idx(a, b); if (i >= 0 && Math.hypot(px(i) - x, pz(i) - z) < r + .9) cost[i] = -1; }
  for (const b of buildings) for (let z = b.z - b.half - 5; z <= b.z + b.half + 5; z += G) for (let x = b.x - b.half - 5; x <= b.x + b.half + 5; x += G) {
    const i = idx(x, z); if (i < 0 || cost[i] < 0) continue;
    if (touchesFootprint(px(i), pz(i), .35, b)) cost[i] = -1; else if (touchesFootprint(px(i), pz(i), 1.25, b)) cost[i] = 5; else if (touchesFootprint(px(i), pz(i), 3.2, b)) cost[i] = Math.max(cost[i], 1.7);   // walk down the middle, not along a wall
  }
  // A small heap, enough for this.
  const heap = [], push = (i, d) => { let k = heap.length; heap.push([d, i]); while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[k][0] <= heap[c][0]) break; [heap[c], heap[k]] = [heap[k], heap[c]]; k = c; } } return top; };
  const STEP = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.415], [1, -1, 1.415], [-1, 1, 1.415], [-1, -1, 1.415]];
  const spread = () => { while (heap.length) { const [d, i] = pop(); if (d > dist[i]) continue; const a = i % NX, b = i / NX | 0; for (const [u, v, l] of STEP) { const c = a + u, e = b + v; if (c < 0 || e < 0 || c >= NX || e >= NZ) continue; const j = e * NX + c; if (cost[j] < 0) continue; const n = d + l * G * cost[j]; if (n < dist[j] - .001) { dist[j] = n; from[j] = i; push(j, n); } } } };
  for (let i = 0; i < N; i++) { if (cost[i] < 0) continue; const x = px(i), z = pz(i); if (streetGap(x, z) < 1.4 || laneGap(x, z) < 1 || roadGap(x, z) < 1.4) { dist[i] = 0; push(i, 0); } }
  spread();
  const clear = (ax, az, bx, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az)); for (let k = 1; k < n; k++) { const i = idx(ax + (bx - ax) * k / n, az + (bz - az) * k / n); if (i < 0 || cost[i] < 0 || cost[i] > 1.5) return false; } return true; };

  const paths = [], doors = [], lost = [], face = (b, k) => { const yaw = b.yaw + k * PI / 2, deep = (k % 2 ? b.w : b.d) / 2, s = Math.sin(yaw), c = Math.cos(yaw); return { yaw, x: b.x + s * deep, z: b.z + c * deep, s, c, wide: k % 2 ? b.d : b.w }; };
  const wants = [];
  for (const b of buildings) {
    let best = null;
    for (let k = 0; k < 4; k++) {
      if (b.front != null && k !== b.front) continue;
      const f = face(b, k), side = (road[0] - b.x) * f.s > 0 ? 3 : 0;   // sides with a loading shutter are second best
      for (const out of [2.6, 3.6, 1.7, 1.1]) { const i = idx(f.x + f.s * out, f.z + f.c * out); if (i < 0 || dist[i] > 1e8) continue; const v = dist[i] + (k % 2 && b.front == null ? 5 + side : 0); if (!best || v < best.v) best = { ...f, v, i, out }; break; }
    }
    if (best) wants.push([b, best]); else if (b.front == null) lost.push([+b.x.toFixed(), +b.z.toFixed()]);
  }
  wants.sort((p, q) => p[1].v - q[1].v);
  for (const [b, f] of wants) {
    const cells = [f.i]; while (from[cells.at(-1)] >= 0 && dist[cells.at(-1)] > 0 && cells.length < 900) cells.push(from[cells.at(-1)]);
    // Straight where nothing is in the way, then rounded: a garden path, not a staircase.
    let pts = cells.map((i) => [px(i), pz(i)]); const pulled = [pts[0]];
    for (let i = 0; i < pts.length - 1;) { let j = Math.min(pts.length - 1, i + 14); while (j > i + 1 && !clear(...pts[i], ...pts[j])) j--; pulled.push(pts[j]); i = j; }
    pts = [[f.x + f.s * .3, f.z + f.c * .3], [f.x + f.s * 2.2, f.z + f.c * 2.2], ...pulled.slice(1)];
    if (pts.length === 2) pts = [pts[0], [f.x + f.s * 3.6, f.z + f.c * 3.6]];
    for (let n = 0; n < 3; n++) pts = pts.flatMap(([x, z], i) => { const q = pts[i + 1]; if (!q) return [[x, z]]; const a = [x * .75 + q[0] * .25, z * .75 + q[1] * .25], c = [x * .25 + q[0] * .75, z * .25 + q[1] * .75]; return i ? [a, c] : [[x, z], c]; });
    while (pts.length > 1 && (streetGap(...pts.at(-1)) < 1.25 || laneGap(...pts.at(-1)) < 1.25 || roadGap(...pts.at(-1)) < 1.25)) pts.pop();   // it ends on the pavement, not on the road
    if (pts.length > 3) paths.push(pts);   // a shop whose doorstep is the pavement needs none
    if (b.front == null) doors.push(f);
    for (const i of cells.slice(1)) { cost[i] = Math.min(cost[i], .45); if (dist[i] > 0) { dist[i] *= .55; push(i, dist[i]); } }
    spread();
  }

  // ---- the lawns: everywhere that is not a street, a shop's forecourt or a square, with soft corners
  const S = 3, MX = Math.ceil((X1 - X0) / S) + 1, MZ = Math.ceil((Z1 - Z0) / S) + 1, field = new Float32Array(MX * MZ), forecourt = [];
  for (const b of buildings) if (b.front != null) { const f = face(b, b.front); forecourt.push([f.x, f.z, f.s, f.c, f.wide / 2 + 1]); }
  for (let j = 0; j < MZ; j++) for (let i = 0; i < MX; i++) {
    const x = X0 + i * S, z = Z0 + j * S; let d = Math.max(...polys.map((p) => edge(p, x, z))) - 1;
    if (d > 0) d = Math.min(d, streetGap(x, z) - 2.2, laneGap(x, z) - 1.8);
    if (d > 0) d = Math.min(d, roadGap(x, z) - 3.9);
    if (d > 0) { for (const r of keepOut) d = Math.min(d, rectGap(x, z, r) - .8); for (const [a, b, r, plain] of circles) if (!plain) d = Math.min(d, Math.hypot(a - x, b - z) - r - 5); }
    field[j * MX + i] = d > 0 && (!dry(x, z) || paved(x, z, 2)) ? -1 : Math.max(-4, Math.min(4, d));
  }
  for (const [x, z, s, c, half] of forecourt) for (let j = Math.floor((z - 20 - Z0) / S); j < (z + 20 - Z0) / S; j++) for (let i = Math.floor((x - 20 - X0) / S); i < (x + 20 - X0) / S; i++) {
    if (i < 0 || j < 0 || i >= MX || j >= MZ) continue; const dx = X0 + i * S - x, dz = Z0 + j * S - z, out = dx * s + dz * c, along = Math.abs(dx * c - dz * s), k = j * MX + i;
    if (streetGap(x + s * 9, z + c * 9) > 0 && streetGap(x + s * 5, z + c * 5) > 0) continue;
    field[k] = Math.min(field[k], Math.max(along - half, -out - 1, out - 8));
  }
  const lawn = [], tri = (...p) => lawn.push(...p.flatMap(([x, z]) => [x, .04, z]));
  for (let j = 0; j < MZ - 1; j++) for (let i = 0; i < MX - 1; i++) {
    const c = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(([a, b]) => [X0 + a * S, Z0 + b * S, field[b * MX + a]]);
    if (c.every((q) => q[2] > 0)) { let e = i + 1; while (e < MX - 1 && field[j * MX + e + 1] > 0 && field[(j + 1) * MX + e + 1] > 0) e++; const x1 = X0 + e * S; tri(c[0], c[1], [x1, c[1][1]]); tri(c[0], [x1, c[1][1]], [x1, c[0][1]]); i = e - 1; continue; }
    if (c.every((q) => q[2] <= 0)) continue;
    const poly = []; for (let k = 0; k < 4; k++) { const a = c[k], b = c[(k + 1) % 4]; if (a[2] > 0) poly.push(a); if (a[2] > 0 !== b[2] > 0) { const t = a[2] / (a[2] - b[2]); poly.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
    for (let k = 1; k < poly.length - 1; k++) tri(poly[0], poly[k], poly[k + 1]);
  }
  const flat = (pos, mat, name, uv = false) => { const g = new T.BufferGeometry(), n = new Float32Array(pos.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.BufferAttribute(n, 3)); if (uv) { const u = []; for (let i = 0; i < pos.length; i += 3) u.push(pos[i], pos[i + 2]); g.setAttribute("uv", new T.Float32BufferAttribute(u, 2)); } const m = new T.Mesh(g, mat); m.name = name; m.receiveShadow = true; world.add(m); return m; };
  flat(lawn, grass, "Town lawns");
  const onLawn = (x, z) => { const i = Math.round((x - X0) / S), j = Math.round((z - Z0) / S); return i >= 0 && j >= 0 && i < MX && j < MZ && field[j * MX + i] > 1; };

  // ---- the paths: a paved ribbon with a stone edge
  const ribbon = (half, y) => { const out = []; for (const p of paths) { const side = p.map(([x, z], i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * half, nz = (b[0] - a[0]) / l * half; return [[x + nx, y, z + nz], [x - nx, y, z - nz]]; }); for (let i = 0; i < side.length - 1; i++) { const [a, b] = side[i], [c, d] = side[i + 1]; out.push(...a, ...c, ...b, ...b, ...c, ...d); }
    const [x, z] = p.at(-1); for (let k = 0; k < 8; k++) { const u = k * PI / 4, v = u + PI / 4; out.push(x, y, z, x + Math.sin(u) * half, y, z + Math.cos(u) * half, x + Math.sin(v) * half, y, z + Math.cos(v) * half); } } return out; };
  const under = (o, k) => Object.assign(new T.MeshLambertMaterial({ side: T.DoubleSide }), { polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -k, ...o });
  const rim = under({}, 1), slab = pictured(under({}, 2), new URL("./ground/setts.webp", import.meta.url).href, 2.2);
  flat(ribbon(wide + .16, .054), rim, "Footpath edges"); flat(ribbon(wide, .064), slab, "Footpaths", true);

  // ---- a front door: frame, glass, step and a sheltered landing, with a lamp over it
  const parts = [], glow = [], C = new T.Color(), TONE = ["#2f6a66", "#a9502f", "#2b3f57", "#c0912f"];
  const piece = (f, w, h, d, x, y, z, hex, list = parts) => { const g = new T.BoxGeometry(w, h, d).translate(x, y, z).rotateY(f.yaw).translate(f.x, 0, f.z); g.deleteAttribute("uv"); C.set(hex); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) C.toArray(a, i * 3); g.setAttribute("color", new T.BufferAttribute(a, 3)); list.push(g); };
  doors.forEach((f, i) => {
    const c = TONE[i % 4]; piece(f, 2.7, 2.9, .2, 0, 1.45, .08, "#efe6d2");
    for (const s of [-1, 1]) { piece(f, 1.02, 2.4, .1, s * .53, 1.28, .2, c); piece(f, .62, 1.35, .04, s * .53, 1.6, .27, "#7f9aa3", glow); piece(f, .05, .34, .06, s * .1, 1.2, .29, "#d9b066"); piece(f, .1, 2.75, .1, s * 1.55, 1.4, 1.35, "#3d4a57"); }
    piece(f, 3.5, .16, 1.7, 0, 2.86, .8, c); piece(f, 3.2, .12, 1.5, 0, .1, .72, "#b9b4ab"); piece(f, .5, .1, .3, 0, 2.74, .9, "#fff0cf", glow);
  });
  const doorMat = new T.MeshLambertMaterial({ vertexColors: true }), glowMat = new T.MeshLambertMaterial({ vertexColors: true, emissive: "#ffc88c", emissiveIntensity: 0 });
  for (const [list, mat, name] of [[parts, doorMat, "Front doors"], [glow, glowMat, "Front door glass"]]) if (list.length) { const m = new T.Mesh(mergeGeometries(list), mat); m.name = name; m.receiveShadow = true; world.add(m); }

  // ---- hedges, flowers, trees and low lamps beside the paths
  const near = new Map(), key = (x, z) => `${Math.floor(x / 4)},${Math.floor(z / 4)}`; for (const p of paths) for (const q of p) { const k = key(...q); if (!near.has(k)) near.set(k, []); near.get(k).push(q); }
  const pathGap = (x, z) => { let d = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const q of near.get(key(x + a * 4, z + b * 4)) || []) d = Math.min(d, Math.hypot(q[0] - x, q[1] - z)); return d; };
  const free = (x, z, r) => onLawn(x, z) && !taken(x, z, r) && !buildings.some((b) => Math.abs(b.x - x) < 24 && Math.abs(b.z - z) < 24 && touchesFootprint(x, z, r, b)) && !doors.some((f) => Math.hypot(f.x + f.s * 2 - x, f.z + f.c * 2 - z) < 2.6);
  let seed = 41; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const hedge = [], flowers = [], trees = { TreeRound: [], TreeRoundB: [], TreeBlossom: [] }, lamps = [], put = [];
  const apart = (x, z, r) => !put.some(([a, b, c]) => Math.hypot(a - x, b - z) < r + c);
  for (const p of paths) { let run = 0, since = 6; for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], l = Math.hypot(bx - ax, bz - az); if (!l) continue; run += l; since += l;
    if (run > 1.15) { run = 0; const group = Math.sin(bx * .11 + bz * .17); for (const s of [-1, 1]) { const x = bx - (bz - az) / l * s * 2, z = bz + (bx - ax) / l * s * 2; if (group * s > .25 && pathGap(x, z) > 1.7 && free(x, z, .7)) (group * s > .62 ? flowers : hedge).push([x, z]); } }
    if (since > 15) { const s = rnd() < .5 ? -1 : 1, x = bx - (bz - az) / l * s * 1.65, z = bz + (bx - ax) / l * s * 1.65; if (pathGap(x, z) > 1.4 && free(x, z, .4) && apart(x, z, 5)) { lamps.push([x, z]); put.push([x, z, 1]); since = 0; } } } }
  // Along the homes' streets: a trimmed hedge behind the pavement, open at every path, and a row of trees.
  const rows = [];
  for (const s of streets.filter((q) => q.kind === "home")) for (const side of [-1, 1]) { const len = s.horizontal ? s.x1 - s.x0 : s.z1 - s.z0; for (let d = 1.5, n = 0; d < len; d += 3, n++) {
    const on = (off) => s.horizontal ? [s.x0 + d, s.z0 + side * (s.r + off)] : [s.x0 + side * (s.r + off), s.z0 + d], [x, z] = on(3.6), [a, b] = on(5.6);
    if (pathGap(x, z) > 2.9 && free(x, z, .5)) rows.push([x, z, s.horizontal]);
    if (n % 4 === 2 && pathGap(a, b) > 1.9 && free(a, b, 1.6) && apart(a, b, 4)) { put.push([a, b, 1]); trees[Math.sin(s.x0 + s.z0) > 0 ? "TreeBlossom" : "TreeRoundB"].push(at(a, b, rnd() * 6.28, .56 + rnd() * .14)); } } }
  for (let n = 0, made = 0; n < 5200 && made < 190; n++) { const x = X0 + rnd() * (X1 - X0), z = Z0 + rnd() * (Z1 - Z0); if (pathGap(x, z) < 2.6 || !free(x, z, 3.1) || !apart(x, z, 5.5)) continue; put.push([x, z, 1]); made++; const r = rnd(); trees[r < .45 ? "TreeRound" : r < .8 ? "TreeRoundB" : "TreeBlossom"].push(at(x, z, rnd() * 6.28, .62 + rnd() * .3)); }
  for (const [name, list] of Object.entries(trees)) if (list.length) instances(name, list, true, (s) => .45 * s);
  if (flowers.length) instances("Flowers", flowers.map(([x, z]) => at(x, z, rnd() * 6.28, .8 + rnd() * .3, .04)));
  const inst = (geo, mat, list, name, y, size) => { const m = new T.InstancedMesh(geo, mat, list.length), M = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0); list.forEach(([x, z], i) => { const k = size ? .85 + rnd() * .35 : 1; m.setMatrixAt(i, M.compose(new T.Vector3(x, y, z), q.setFromAxisAngle(up, rnd() * 6.28), new T.Vector3(k, k * (size ? .9 : 1), k))); }); m.name = name; m.receiveShadow = true; m.computeBoundingSphere(); world.add(m); return m; };
  const leaf = new T.MeshLambertMaterial({ color: "#5f7f4a", flatShading: true }), post = new T.MeshLambertMaterial({ color: "#3d4a57" }), head = new T.MeshLambertMaterial({ color: "#e8dcc0", emissive: "#ffd9a0", emissiveIntensity: 0 });
  if (rows.length) { const m = new T.InstancedMesh(new T.BoxGeometry(3.02, .82, .72).translate(0, .41, 0), leaf, rows.length); rows.forEach(([x, z, h], i) => m.setMatrixAt(i, new T.Matrix4().makeRotationY(h ? 0 : PI / 2).setPosition(x, 0, z))); m.name = "Garden hedges"; m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); world.add(m); }
  if (hedge.length) inst(new T.IcosahedronGeometry(.82, 1).scale(1, .72, 1).translate(0, .42, 0), leaf, hedge, "Path hedges", 0, true).castShadow = true;
  let pools = null;
  if (lamps.length) {
    inst(new T.CylinderGeometry(.055, .075, 1.5, 7).translate(0, .75, 0), post, lamps, "Path lamps", 0); inst(new T.CylinderGeometry(.14, .11, .26, 8).translate(0, 1.6, 0), head, lamps, "Path lamp heads", 0);
    pools = inst(new T.CircleGeometry(3.6, 18).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: poolTexture, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0, color: "#ffd9a0" }), lamps, "Path lamp pools", .1); pools.receiveShadow = false; pools.visible = false;
    for (const [x, z] of lamps) obstacle(x, z, .1);
  }
  const night = new T.Color("#414e65"), stone = new T.Color("#5d6880"), dusk = new T.Color("#22394a");
  return { paths, doors, lost, count: { paths: paths.length, doors: doors.length, hedge: hedge.length, rows: rows.length, lamps: lamps.length, lawn: lawn.length / 9 },
    paint(m) { const k = T.MathUtils.smoothstep(m, .1, .8); slab.color.set("#d9c39c").lerp(night, m); rim.color.set("#8f8a80").lerp(stone, m); leaf.color.set("#5f7f4a").lerp(dusk, m * .8); doorMat.color.setScalar(1 - .45 * m); glowMat.emissiveIntensity = .55 * k; head.emissiveIntensity = 1.1 * k; if (pools) { pools.visible = k > .01; pools.material.opacity = .4 * k; } } };
}
