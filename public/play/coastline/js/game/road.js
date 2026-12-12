/*
  ROADS AS SAMPLED CURVES. A Path is a smooth curve through map points,
  sampled about every metre, so the car's position is just "s metres
  along, d metres to the right of the centre line". The free car uses these
  coordinates for navigation; they do not set its position or heading.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";

export class Path {
  constructor(points, { closed = false, name = "", entry = null, exit = null } = {}) {
    const core = new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z)), closed, "centripetal");
    core.arcLengthDivisions = Math.max(200, Math.ceil(core.getLength() * 2));
    core.updateArcLengths();
    let curve = core;
    if (entry || exit) {
      curve = new T.CurvePath();
      // Cubic joins preserve both the Catmull-Rom road tangent and ring tangent.
      const join = (a, b, ta, tb) => {
        const reach = Math.min(24, a.distanceTo(b) * .45);
        return new T.CubicBezierCurve3(a, a.clone().addScaledVector(ta, reach), b.clone().addScaledVector(tb, -reach), b);
      };
      const position = p => new T.Vector3(p.x, 0, p.z);
      const tangent = p => new T.Vector3(p.tx, 0, p.tz);
      if (entry) curve.add(join(position(entry), core.getPoint(0), tangent(entry), core.getTangent(0)));
      curve.add(core);
      if (exit) curve.add(join(core.getPoint(1), position(exit), core.getTangent(1), tangent(exit)));
    }
    this.name = name;
    this.closed = closed;
    this.length = curve.getLength();
    const n = this.n = Math.max(8, Math.ceil(this.length * 2));
    this.step = this.length / n;
    const pts = curve.getSpacedPoints(n);
    this.x = new Float32Array(n + 1); this.z = new Float32Array(n + 1);
    this.tx = new Float32Array(n + 1); this.tz = new Float32Array(n + 1); this.k = new Float32Array(n + 1);
    for (let i = 0; i <= n; i++) { this.x[i] = pts[i].x; this.z[i] = pts[i].z; }
    // Exact nearest-sample search, skipping 32 m blocks outside the best radius.
    this.bounds = [];
    for (let i=0;i<=n;i+=64) {
      const x=this.x.subarray(i,i+64), z=this.z.subarray(i,i+64);
      this.bounds.push({i, end:i+x.length, left:Math.min(...x), right:Math.max(...x), top:Math.min(...z), bottom:Math.max(...z)});
    }
    const idx = (i) => closed ? (i + n) % n : Math.max(0, Math.min(n, i));
    for (let i = 0; i <= n; i++) {
      const a = idx(i - 1), b = idx(i + 1);
      let dx = this.x[b] - this.x[a], dz = this.z[b] - this.z[a];
      const l = Math.hypot(dx, dz) || 1;
      this.tx[i] = dx / l; this.tz[i] = dz / l;
    }
    // Signed curvature: positive when the road bends to the right.
    for (let i = 0; i <= n; i++) {
      const a = idx(i - 1), b = idx(i + 1);
      const dtx = this.tx[b] - this.tx[a], dtz = this.tz[b] - this.tz[a];
      this.k[i] = (dtx * -this.tz[i] + dtz * this.tx[i]) / (2 * this.step);
    }
  }

  clampS(s) { return this.closed ? ((s % this.length) + this.length) % this.length : Math.max(0, Math.min(this.length, s)); }

  /** Position, unit tangent and curvature at s, written into out. */
  sample(s, out = {}) {
    s = this.clampS(s);
    const f = s / this.step, i = Math.min(this.n - 1, Math.floor(f)), a = f - i;
    out.x = this.x[i] + (this.x[i + 1] - this.x[i]) * a;
    out.z = this.z[i] + (this.z[i + 1] - this.z[i]) * a;
    const tx = this.tx[i] + (this.tx[i + 1] - this.tx[i]) * a, tz = this.tz[i] + (this.tz[i + 1] - this.tz[i]) * a;
    const l = Math.hypot(tx, tz) || 1;
    out.tx = tx / l; out.tz = tz / l;
    out.k = this.k[i] + (this.k[i + 1] - this.k[i]) * a;
    return out;
  }

  /** A point d metres to the right of the centre line at s. */
  point(s, d, out = {}) {
    this.sample(s, out);
    out.x += -out.tz * d; out.z += out.tx * d;
    return out;
  }

  /** The s nearest to a map point (block bounds skip distant samples). */
  nearest(x, z) {
    let best = 0, bd = Infinity;
    for (const b of this.bounds) {
      const dx=Math.max(b.left-x,0,x-b.right), dz=Math.max(b.top-z,0,z-b.bottom);
      if (dx*dx+dz*dz >= bd) continue;
      for (let i=b.i; i<b.end; i++) {
        const d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
    }
    return { s: best * this.step, dist: Math.sqrt(bd) };
  }

  /** The largest bend in [s, s + ahead]: for the autopilot's speed. */
  maxBend(s, ahead) {
    let m = 0;
    for (let q = s; q < s + ahead; q += 4) m = Math.max(m, Math.abs(this.sample(q).k));
    return m;
  }
}

/** A directed itinerary. Ring spans may wrap past path.length. */
export class Route {
  constructor(pieces) {
    let offset = 0;
    this.pieces = pieces.map(({ path, s0 = 0, s1 = path.length }) => {
      const length = Math.abs(s1 - s0);
      const piece = { path, s0, s1, offset, length, dir: s1 < s0 ? -1 : 1 };
      offset += length;
      return piece;
    });
    this.length = offset;
  }

  point(distance, lane = 0) {
    distance = Math.max(0, Math.min(this.length, distance));
    const p = this.pieces.find(p => distance < p.offset + p.length) || this.pieces.at(-1);
    const s = p.path.clampS(p.s0 + p.dir * (distance - p.offset));
    const q = p.path.point(s, lane * p.dir);
    return { ...q, path: p.path, s, dir: p.dir };
  }

  nearest(x, z, from = 0, to = this.length) {
    from = Math.max(0, from); to = Math.min(this.length, to);
    let best = { s: from, dist: Infinity };
    for (let s = from; s < to; s += 2) {
      const end = Math.min(to, s + 2), a = this.point(s), b = this.point(end);
      const dx = b.x - a.x, dz = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      const dist = Math.hypot(x - a.x - t * dx, z - a.z - t * dz);
      if (dist < best.dist) best = { s: s + t * (end - s), dist };
    }
    return best;
  }

  maxBend(s, ahead) {
    let bend = 0;
    for (let d = 0; d <= ahead; d += 2) bend = Math.max(bend, Math.abs(this.point(s + d).k));
    return bend;
  }

  /**
    The fastest to be going at each 2 m: every bend at grip m/s² sideways,
    and slowing for the next one at brake m/s², no earlier. A bend is the
    turn over 12 m, so the seams between road pieces don't count.
  */
  pace(top, grip, brake) {
    const n = Math.ceil(this.length / 2) + 1, yaw = [], v = [];
    for (let i = 0; i < n; i++) { const q = this.point(i * 2); yaw.push(Math.atan2(q.tx * q.dir, q.tz * q.dir)); }
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 3), b = Math.min(n - 1, i + 3), turn = yaw[b] - yaw[a];
      v.push(Math.min(top, Math.sqrt(grip * (b - a) * 2 / Math.max(1e-6, Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)))))));
    }
    for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 4 * brake));
    return (s) => { const f = Math.max(0, Math.min(n - 1.001, s / 2)), i = Math.floor(f); return v[i] + (v[i + 1] - v[i]) * (f - i); };
  }
}

/** A flat strip along a path, from s0 to s1, lo..hi metres right of centre. */
export function ribbon(path, s0, s1, lo, hi, y, step = 1) {
  const pos = [], idx = [];
  const p = {};
  let row = 0;
  for (let s = s0; ; s += step) {
    const q = Math.min(s, s1);
    path.sample(q, p);
    const rx = -p.tz, rz = p.tx;
    const h = y + (path.elevation?.(q) ?? 0);
    pos.push(p.x + rx * lo, h, p.z + rz * lo, p.x + rx * hi, h, p.z + rz * hi);
    if (row > 0) { const a = (row - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    row++;
    if (q >= s1) break;
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  if (path.elevation) { g.computeVertexNormals(); return g; }
  // Flat routes share a compressed vertical normal.
  const normals = new Int8Array(pos.length);
  for (let i=1; i<normals.length; i+=3) normals[i]=127;
  g.setAttribute("normal",new T.BufferAttribute(normals,3,true));
  return g;
}

/** Dashes down the centre: dash metres on, gap metres off. */
export function dashes(path, s0, s1, y, dash = 3, gap = 6, width = .16) {
  const geos = [];
  for (let s = Math.ceil(s0 / (dash + gap)) * (dash + gap); s <= s1 - dash; s += dash + gap)
    geos.push(ribbon(path, s, s + dash, -width / 2, width / 2, y, .5));
  return merge(geos);
}

/** Trim approach paint at the circular carriageway, preserving narrow strips. */
export function outsideCircle(geometry, [cx, cz], radius) {
  const positions = geometry.getAttribute("position"), indices = geometry.getIndex();
  const output = [];
  const distance = p => Math.hypot(p.x - cx, p.z - cz) - radius;
  for (let i = 0; i < indices.count; i += 3) {
    const triangle = [0, 1, 2].map(k => new T.Vector3().fromBufferAttribute(positions, indices.getX(i + k)));
    const polygon = [];
    for (let j = 0; j < 3; j++) {
      const a = triangle[j], b = triangle[(j + 1) % 3], da = distance(a), db = distance(b);
      if (da >= 0) polygon.push(a);
      if ((da >= 0) !== (db >= 0)) polygon.push(a.clone().lerp(b, da / (da - db)));
    }
    for (let j = 1; j + 1 < polygon.length; j++)
      for (const p of [polygon[0], polygon[j], polygon[j + 1]]) output.push(p.x, p.y, p.z);
  }
  geometry.dispose();
  const result = new T.BufferGeometry();
  result.setAttribute("position", new T.Float32BufferAttribute(output, 3));
  result.computeVertexNormals();
  return result;
}

/** Merge plain position/index geometries into one. */
export function merge(geos) {
  const pos = [], idx = [];
  let base = 0;
  for (const g of geos) {
    const p = g.getAttribute("position").array, ix = g.getIndex().array;
    for (let i = 0; i < p.length; i++) pos.push(p[i]);
    for (let i = 0; i < ix.length; i++) idx.push(ix[i] + base);
    base += p.length / 3;
    g.dispose();
  }
  const out = new T.BufferGeometry();
  out.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  out.setIndex(idx);
  out.computeVertexNormals();
  return out;
}

export function spatialTiles(geometry, size) {
  const position = geometry.getAttribute("position");
  const index = geometry.index;
  const count = index ? index.count : position.count;
  const tiles = new Map(), vertex = new T.Vector3();
  for (let i = 0; i < count; i += 3) {
    const a = index ? index.getX(i) : i;
    const b = index ? index.getX(i + 1) : i + 1;
    const c = index ? index.getX(i + 2) : i + 2;
    const key = Math.floor(position.getX(a) / size) + "," + Math.floor(position.getZ(a) / size);
    let tile = tiles.get(key);
    if (!tile) {
      tile = { indices: [], bounds: new T.Box3() };
      tiles.set(key, tile);
    }
    tile.indices.push(a, b, c);
    tile.bounds.expandByPoint(vertex.fromBufferAttribute(position, a));
    tile.bounds.expandByPoint(vertex.fromBufferAttribute(position, b));
    tile.bounds.expandByPoint(vertex.fromBufferAttribute(position, c));
  }
  const result = [];
  for (const {indices, bounds} of tiles.values()) {
    const tile = new T.BufferGeometry();
    for (const [name, attribute] of Object.entries(geometry.attributes)) tile.setAttribute(name, attribute);
    tile.setIndex(indices);
    tile.boundingBox = bounds;
    tile.boundingSphere = bounds.getBoundingSphere(new T.Sphere());
    result.push(tile);
  }
  return result;
}

/** A flat polygon on the ground from map points. */
// Cut a flat sheet until no edge is longer than `most`. Triangles kilometres
// long get wrong depths near the horizon on some GPUs with antialiasing on, and
// the ground then shows through hills as a pale flickering line.
export function finely(g, most = 400) {
  const src = g.index ? g.toNonIndexed().attributes.position : g.attributes.position, pos = [], todo = [];
  for (let i = 0; i < src.count; i += 3) todo.push([0, 1, 2].map((k) => [src.getX(i + k), src.getY(i + k), src.getZ(i + k)]));
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  while (todo.length) {
    const t = todo.pop(), l = [0, 1, 2].map((k) => Math.hypot(t[k][0] - t[(k + 1) % 3][0], t[k][2] - t[(k + 1) % 3][2])), k = l.indexOf(Math.max(...l));
    if (l[k] <= most) { pos.push(...t[0], ...t[1], ...t[2]); continue; }
    const a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3], m = mid(a, b);
    todo.push([a, m, c], [m, b, c]);
  }
  // Map coordinates as ShapeGeometry gives them, or a ground texture is one flat colour.
  const uv = []; for (let i = 0; i < pos.length; i += 3) uv.push(pos[i], -pos[i + 2]);
  const out = new T.BufferGeometry(); out.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); out.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); out.computeVertexNormals(); return out;
}

export function flat(points, y) {
  const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)));
  const g = new T.ShapeGeometry(shape, 24);
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  return g;
}

/** Points around a circle, counter-clockwise on the map, starting east. */
export function circle([cx, cz], r, count = 64) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    out.push([cx + Math.cos(a) * r, cz - Math.sin(a) * r]);
  }
  return out;
}

export const ringPoint = ([cx, cz], r, deg) => [cx + Math.cos(deg * Math.PI / 180) * r, cz - Math.sin(deg * Math.PI / 180) * r];
