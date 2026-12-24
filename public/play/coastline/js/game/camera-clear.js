/*
  THE CAMERA STAYS OUT OF THINGS.
  A model has no inside, so a camera inside one sees straight through it. This
  keeps an index of the world's solid triangles on a 4 m grid and answers one
  question a frame: how far from here toward there before something solid?

  Thin things (a post, a rail, a person) may stand between the player and the camera,
  as in life; they only count when the camera itself would be in or against
  them. Anything else in the way stops it short.

  Raycaster walked every triangle of every batch it met: 2 to 7 ms a frame.
  Only triangle numbers are kept here; positions stay in the geometry.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";

const CELL = 4, THIN = .8, GAP = .45, MOST = 700;   // MOST: cells one triangle may cover (the rest is ground)
const key = (i, j) => (i + 8192) * 16384 + j + 8192;

// low(o): the camera sees over it (a fence, a hedge), and feet still stop at it.
export function createCameraClear(root, skip, low = () => false) {
  const grid = new Map(), wide = [], solids = [], lows = new Set();
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), M = new T.Matrix4(), ball = new T.Sphere();
  const put = (i, j, e) => { const k = key(i, j), l = grid.get(k); l ? l.push(e) : grid.set(k, [e]); };
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes.position) return;
    const under = skip(o); if (under && !low(o)) return;
    const g = o.geometry, id = solids.length; if (under) lows.add(id);
    solids.push(o);
    if (o.isInstancedMesh) {
      if (!g.boundingSphere) g.computeBoundingSphere();
      for (let n = 0; n < o.count; n++) {
        o.getMatrixAt(n, M); ball.copy(g.boundingSphere).applyMatrix4(M.premultiply(o.matrixWorld));
        if (!(ball.radius > .05 && ball.radius < 60)) continue;
        const { x, z } = ball.center, r = ball.radius, e = { id, n, tris: null };
        for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
          for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) put(i, j, e);
      }
      return;
    }
    const p = g.attributes.position, at = g.index, count = (at ? at.count : p.count) / 3, mine = new Map();
    for (let t = 0; t < count; t++) {
      const v = (q) => at ? at.getX(t * 3 + q) : t * 3 + q;
      a.fromBufferAttribute(p, v(0)).applyMatrix4(o.matrixWorld); b.fromBufferAttribute(p, v(1)).applyMatrix4(o.matrixWorld); c.fromBufferAttribute(p, v(2)).applyMatrix4(o.matrixWorld);
      const i0 = Math.floor(Math.min(a.x, b.x, c.x) / CELL), i1 = Math.floor(Math.max(a.x, b.x, c.x) / CELL), j0 = Math.floor(Math.min(a.z, b.z, c.z) / CELL), j1 = Math.floor(Math.max(a.z, b.z, c.z) / CELL);
      if ((i1 - i0 + 1) * (j1 - j0 + 1) > MOST) { wide.push({ i0, i1, j0, j1, e: { id, n: -1, tris: [t] } }); continue; }
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = key(i, j), l = mine.get(k); l ? l.push(t) : mine.set(k, [t]); }
    }
    for (const [k, l] of mine) { const e = { id, n: -1, tris: Uint32Array.from(l) }, was = grid.get(k); was ? was.push(e) : grid.set(k, [e]); }
  });

  const dir = new T.Vector3(), e1 = new T.Vector3(), e2 = new T.Vector3(), pv = new T.Vector3(), tv = new T.Vector3(), qv = new T.Vector3(), under = new T.Vector3(), hits = [];
  const shown = (o) => { for (; o && o !== root; o = o.parent) if (!o.visible) return false; return true; };
  // Every face the line crosses in this cell: + going in, - coming out.
  function cross(e, from, far, i, j) {
    const o = solids[e.id], g = o.geometry, p = g.attributes.position, at = g.index;
    if (e.n >= 0) {
      if (e.n >= o.count) return;
      o.getMatrixAt(e.n, M); M.premultiply(o.matrixWorld);
      ball.copy(g.boundingSphere).applyMatrix4(M);
      const along = Math.max(0, Math.min(far, tv.subVectors(ball.center, from).dot(dir)));
      if (tv.addScaledVector(dir, -along).lengthSq() > ball.radius * ball.radius) return;
    } else M.copy(o.matrixWorld);
    const count = e.tris ? e.tris.length : (at ? at.count : p.count) / 3, flip = M.determinant() < 0 ? -1 : 1;
    for (let q = 0; q < count; q++) {
      const t = (e.tris ? e.tris[q] : q) * 3;
      a.fromBufferAttribute(p, at ? at.getX(t) : t).applyMatrix4(M); b.fromBufferAttribute(p, at ? at.getX(t + 1) : t + 1).applyMatrix4(M); c.fromBufferAttribute(p, at ? at.getX(t + 2) : t + 2).applyMatrix4(M);
      e1.subVectors(b, a); e2.subVectors(c, a); pv.crossVectors(dir, e2);
      const det = e1.dot(pv); if (Math.abs(det) < 1e-9) continue;
      tv.subVectors(from, a); const u = tv.dot(pv) / det; if (u < 0 || u > 1) continue;
      qv.crossVectors(tv, e1); const w = dir.dot(qv) / det; if (w < 0 || u + w > 1) continue;
      const s = e2.dot(qv) / det; if (s <= .02 || s >= far) continue;
      // A big triangle is in several cells: it counts in the one it is hit in.
      if (Math.floor((from.x + dir.x * s) / CELL) !== i || Math.floor((from.z + dir.z * s) / CELL) !== j) continue;
      hits.push({ s, way: det * flip > 0 ? 1 : -1, who: e.id * 100000 + e.n + 1, nx: e1.y * e2.z - e1.z * e2.y, nz: e1.x * e2.y - e1.y * e2.x,
        flat: Math.abs(e1.z * e2.x - e1.x * e2.z) / (pv.crossVectors(e1, e2).length() || 1) });
    }
  }
  /* How far the camera may stand from `from` toward `to`, and what stopped it. */
  function reach(from, to) {
    dir.subVectors(to, from); const L = dir.length(); if (L < .1) return { d: L, by: null };
    dir.divideScalar(L); hits.length = 0;
    const far = L + GAP, x1 = from.x + dir.x * far, z1 = from.z + dir.z * far;
    for (let i = Math.floor(Math.min(from.x, x1) / CELL); i <= Math.floor(Math.max(from.x, x1) / CELL); i++)
      for (let j = Math.floor(Math.min(from.z, z1) / CELL); j <= Math.floor(Math.max(from.z, z1) / CELL); j++) {
        const list = grid.get(key(i, j)); if (!list) continue;
        const off = Math.abs(((i + .5) * CELL - from.x) * dir.z - ((j + .5) * CELL - from.z) * dir.x);
        if (off > CELL * .71 * Math.hypot(dir.x, dir.z) + .01) continue;   // the line passes this cell by
        for (const e of list) if (!lows.has(e.id) && shown(solids[e.id])) cross(e, from, far, i, j);
      }
    hits.sort((m, n) => m.s - n.s);
    const open = new Map(); let d = L, by = null;
    const stop = (s, who) => { if (s - GAP < d) { d = Math.max(0, s - GAP); by = solids[Math.floor(who / 100000)]; } };
    for (const h of hits) {
      const o = open.get(h.who);
      if (h.way > 0) { if (o) o.deep++; else open.set(h.who, { s: h.s, deep: 1 }); }
      else if (o && !--o.deep) { open.delete(h.who); if (h.s - o.s > THIN || h.s > L - GAP) stop(o.s, h.who); }
    }
    for (const [who, o] of open) stop(o.s, who);   // went in and never came out
    return { d, by };
  }
  // The first thing in the way of a step from here (at knee height, so a kerb is stepped over):
  // null, or the way its face looks, back toward the walker.
  function step(from, dx, dz, far) {
    dir.set(dx, 0, dz); hits.length = 0;
    const x1 = from.x + dx * far, z1 = from.z + dz * far;
    for (let i = Math.floor(Math.min(from.x, x1) / CELL); i <= Math.floor(Math.max(from.x, x1) / CELL); i++)
      for (let j = Math.floor(Math.min(from.z, z1) / CELL); j <= Math.floor(Math.max(from.z, z1) / CELL); j++)
        for (const e of grid.get(key(i, j)) || []) if (shown(solids[e.id])) cross(e, from, far, i, j);
    let h = null; for (const q of hits) if (!h || q.s < h.s) h = q;
    if (!h) return null;
    const l = Math.hypot(h.nx, h.nz) || 1, s = h.nx * dx + h.nz * dz > 0 ? -1 : 1;
    return { d: h.s, x: h.nx / l * s, z: h.nz / l * s, by: solids[Math.floor(h.who / 100000)] };
  }
  // The top of whatever is drawn under a point, from height y down to y - far; null if nothing is.
  function below(x, y, z, far) {
    dir.set(0, -1, 0); hits.length = 0; under.set(x, y, z);
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
    for (const e of grid.get(key(i, j)) || []) if (shown(solids[e.id])) cross(e, under, far, i, j);
    for (const w of wide) if (i >= w.i0 && i <= w.i1 && j >= w.j0 && j <= w.j1 && shown(solids[w.e.id])) cross(w.e, under, far, i, j);
    let h = null; for (const q of hits) if (q.flat > .5 && (!h || q.s < h.s)) h = q;
    return h && { y: y - h.s, by: solids[Math.floor(h.who / 100000)] };
  }
  return { reach, step, below, size: () => ({ cells: grid.size, wide: wide.length, solids: solids.length }) };
}
