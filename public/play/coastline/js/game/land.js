/*
  THE LAND: the headland the tunnel runs through, the sea and the river
  below the land, and the city's buildings. Pure geometry from route.js and
  the road curves, so tests/ can check it without a browser.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";
import { mergeGeometries } from "../vendor/three-0.186.1/addons/utils/BufferGeometryUtils.js";
import { streetLot } from "./city-streets.js";

// Is the map point inside the polygon (a list of [x, z])?
export function inPoly(poly, x, z) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// The same test, fast, for a polygon asked about many times.
function fastPoly(poly) {
  const n = poly.length, X = new Float64Array(n), Z = new Float64Array(n);
  poly.forEach(([x, z], i) => { X[i] = x; Z[i] = z; });
  return (x, z) => {
    let inside = false;
    for (let i = 0, j = n - 1; i < n; j = i++) if ((Z[i] > z) !== (Z[j] > z) && x < (X[j] - X[i]) * (z - Z[i]) / (Z[j] - Z[i]) + X[i]) inside = !inside;
    return inside;
  };
}

// Distance from a point to a polygon's outline (fast, for many questions).
function edgeDistance(poly) {
  const n = poly.length, X = new Float64Array(n), Z = new Float64Array(n);
  poly.forEach(([x, z], i) => { X[i] = x; Z[i] = z; });
  return (x, z) => {
    let best = Infinity;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ax = X[j], az = Z[j], dx = X[i] - ax, dz = Z[i] - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      const ex = x - ax - t * dx, ez = z - az - t * dz, d = ex * ex + ez * ez;
      if (d < best) best = d;
    }
    return Math.sqrt(best);
  };
}

// Seeded value noise, 0..1, and its ridged form (sharp crests, soft gullies).
function hash(i, j, seed) {
  let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function noise(x, z, seed) {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(i, j, seed), b = hash(i + 1, j, seed), c = hash(i, j + 1, seed), d = hash(i + 1, j + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const ridged = (x, z, seed) => 1 - Math.abs(2 * noise(x, z, seed) - 1);
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Map points `side` metres off a road between the samples nearest two map points. */
function alongside(road, from, to, side, step = 10) {
  const s0 = road.nearest(...from).s, s1 = road.nearest(...to).s, out = [];
  for (let s = s0; ; s += step) { const p = road.point(Math.min(s, s1), side(Math.min(s, s1))); out.push([p.x, p.z]); if (s >= s1) break; }
  return out;
}

/** The sea: the hand-drawn north and south, and the shore along the coast road. */
export function seaOutline(T_, road) {
  const sh = T_.shore, sL = road.nearest(...sh.lighthouse).s;
  const s0 = road.nearest(...sh.from).s;
  const shore = alongside(road, sh.from, sh.to, (s) => sh.offset + sh.flare * Math.exp(-(((s - s0) / 16) ** 2)));
  return { sea: [...T_.seaNorth, ...shore, ...T_.seaSouth], lighthouse: road.point(sL, sh.offshore) };
}

/**
  The water as one outline: the sea with the river running into it, so the
  ground can have one hole for both. The river's banks are followed up to
  its source and back; they stop where they reach the sea.
*/
export function waterOutline(sea, river, width) {
  const banks = [-1, 1].map((side) => {
    const out = [];
    for (let s = 0; s <= river.length; s += 8) {
      const p = river.point(s, side * width / 2);
      out.push([p.x, p.z]);
      if (inPoly(sea, p.x, p.z)) break;
    }
    return out;
  });
  // Splice the river in at the sea edge its centre line crosses.
  const [a, b] = banks, mouthA = a.at(-1), mouthB = b.at(-1);
  const cross = (p, q, r, t) => { const o = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]); return o(p, q, r) * o(p, q, t) < 0 && o(r, t, p) * o(r, t, q) < 0; };
  let at = -1;
  for (let s = 8; s <= river.length && at < 0; s += 8) {
    const p = river.sample(s - 8), q = river.sample(s);
    for (let i = 0; i < sea.length; i++) if (cross([p.x, p.z], [q.x, q.z], sea[i], sea[(i + 1) % sea.length])) { at = i; break; }
  }
  if (at < 0) return sea;
  const first = Math.hypot(sea[at][0] - mouthA[0], sea[at][1] - mouthA[1]) < Math.hypot(sea[at][0] - mouthB[0], sea[at][1] - mouthB[1]) ? a : b;
  const second = first === a ? b : a;
  return [...sea.slice(0, at + 1), ...first.slice().reverse(), ...second, ...sea.slice(at + 1)];
}

/** A big flat ground with a hole for the water. */
export function groundWithHole(outline, [x0, z0, x1, z1], y) {
  const shape = new T.Shape([new T.Vector2(x0, -z0), new T.Vector2(x1, -z0), new T.Vector2(x1, -z1), new T.Vector2(x0, -z1)]);
  shape.holes.push(new T.Path(outline.map(([x, z]) => new T.Vector2(x, -z))));
  const g = new T.ShapeGeometry(shape, 1);
  g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
  return g;
}

/** The banks: a wall from the land down to the water, all round the outline. */
export function waterWalls(outline, depth) {
  const pos = [];
  for (let i = 0; i < outline.length; i++) {
    const [ax, az] = outline[i], [bx, bz] = outline[(i + 1) % outline.length];
    pos.push(ax, 0, az, bx, -depth - .2, bz, bx, 0, bz, ax, 0, az, ax, -depth - .2, az, bx, -depth - .2, bz);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/**
  THE HEADLAND: a faceted heightfield over an outline, rising from its edge
  (steeply at first, like a cliff) with a ridge running north-east to
  south-west and two octaves of ridged noise. The tunnel's mouths are where
  the road first and last runs under full height; outside them a cutting
  is carved down to the road between the portal's wing walls, and along
  the coast road the cliff stands back from the road's edge.
*/
export function makeHeadland(spec, road, sea, depth, shape = (x, z, h) => h) {
  const arm = alongside(road, spec.arm.from, spec.arm.to, () => spec.arm.side);
  const outline = [...spec.outline, ...arm];
  const [[rx0, rz0], [rx1, rz1]] = spec.ridge, rl = Math.hypot(rx1 - rx0, rz1 - rz0), rdx = (rx1 - rx0) / rl, rdz = (rz1 - rz0) / rl;
  const inOutline = fastPoly(outline), inSea = fastPoly(sea), toEdge = edgeDistance(outline);
  const raw = (x, z) => {
    if (!inOutline(x, z)) return 0;
    const e = Math.min(1, toEdge(x, z) / spec.fall), f = 1 - (1 - e) ** 1.6;
    const t = Math.max(0, Math.min(rl, (x - rx0) * rdx + (z - rz0) * rdz));
    const r = Math.exp(-((Math.hypot(x - rx0 - rdx * t, z - rz0 - rdz * t) / 120) ** 2));
    const n = .6 * ridged(x / 85, z / 85, 1) + .4 * ridged(x / 34, z / 34, 2);
    return spec.peak * f * (.16 + .5 * r + .45 * n);
  };
  // The mouths: the longest run of road under full height.
  let run = null, best = null;
  for (let s = 0; s <= road.length; s += 1) {
    const p = road.sample(s);
    if (raw(p.x, p.z) >= spec.full) { if (!run) run = [s, s]; run[1] = s; if (!best || run[1] - run[0] > best[1] - best[0]) best = run; } else run = null;
  }
  const [sT0, sT1] = best;
  // Road coordinates near the hill: s along, l to the right, u past the nearest mouth (negative inside).
  const lo = Math.max(0, sT0 - 120), hi = Math.min(road.length, sT1 + 520), coarse = [];
  for (let s = lo; s <= hi; s += 4) { const p = road.sample(s); coarse.push(s, p.x, p.z); }
  const near = (x, z) => {
    let bs = 0, bd = Infinity;
    for (let i = 0; i < coarse.length; i += 3) { const d = (coarse[i + 1] - x) ** 2 + (coarse[i + 2] - z) ** 2; if (d < bd) { bd = d; bs = coarse[i]; } }
    if (bd > 100 * 100) return { s: bs, l: Infinity, u: Infinity, dist: Math.sqrt(bd) };
    for (let s = Math.max(lo, bs - 4); s <= Math.min(hi, bs + 4); s += .25) { const p = road.sample(s), d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; bs = s; } }
    const q = road.sample(bs), l = (x - q.x) * -q.tz + (z - q.z) * q.tx;
    const u = bs < sT0 ? sT0 - bs : bs > sT1 ? bs - sT1 : -Math.min(bs - sT0, sT1 - bs);
    return { s: bs, l, u, dist: Math.sqrt(bd) };
  };
  const BACK = .9;                    // the portal's headwall is this thick
  const W = (u) => u < 6.5 ? 15.5 + .7 * Math.max(0, u) : Math.max(9, 20.1 - (u - 6.5) * .4);
  const carve = (n, h) => {
    const a = Math.abs(n.l);
    if (n.dist > 80) return h;
    // Over the tunnel: at least 11 m of rock above the tube, rising inward
    // so the hill climbs away behind each portal instead of dipping.
    // (1.3 m per metre: any gentler and the crest dips and sky shows over the block.)
    if (n.u < -BACK - 6) return Math.max(h, Math.min(54, 17 + 1.3 * (-n.u - BACK - 6)) * smooth(70, 24, a));
    if (h <= 0) return h;
    // The road's own clearance everywhere, and the cutting at each mouth,
    // which lets go of the hill between 30 and 50 m out.
    const kerb = Math.max(0, a - 11.5) * 2.4;     // > one grid cell clear of the verge
    const e = a - W(Math.max(0, n.u));
    const cut = e <= 0 ? 0 : Math.min(e * 2.2, 13 * Math.max(0, 1 - n.u / 45) + e * .7);
    return Math.min(h, kerb, cut + smooth(30, 50, n.u) * 999);
  };
  // The grid.
  const G = spec.grid;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of outline) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
  x0 = Math.floor(x0 / G) * G - G; z0 = Math.floor(z0 / G) * G - G;
  const nx = Math.ceil((x1 - x0) / G) + 2, nz = Math.ceil((z1 - z0) / G) + 2;
  // R0: the land is raised here. BEHIND: just behind a headwall, in the
  // cutting that runs on under the rock block (its triangles are left out).
  const H = new Float32Array(nx * nz), R0 = new Uint8Array(nx * nz), BEHIND = new Uint8Array(nx * nz), INSIDE = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * G, z = z0 + j * G, n = near(x, z), h = shape(x, z, carve(n, raw(x, z)));
    R0[j * nx + i] = h > 0 ? 1 : 0;
    BEHIND[j * nx + i] = n.u < -BACK && n.u >= -BACK - 6 && Math.abs(n.l) < 12 ? 1 : 0;
    INSIDE[j * nx + i] = n.u < -BACK ? 1 : 0;
    // Land over the sea drops to the water: a cliff at the shore.
    H[j * nx + i] = h - (inSea(x, z) ? depth : 0);
  }
  // Height anywhere: the same triangles as the mesh (diagonal from a to d).
  const height = (x, z) => {
    const fx = (x - x0) / G, fz = (z - z0) / G, i = Math.floor(fx), j = Math.floor(fz);
    if (i < 0 || j < 0 || i >= nx - 1 || j >= nz - 1) return 0;
    const u = fx - i, v = fz - j, a = H[j * nx + i], b = H[j * nx + i + 1], c = H[(j + 1) * nx + i], d = H[(j + 1) * nx + i + 1];
    return u >= v ? a + (b - a) * u + (d - b) * v : a + (d - c) * u + (c - a) * v;
  };
  // The mesh: flat-shaded triangles, coloured by slope (grass under about
  // 30 degrees, rock above) and darker in the gullies. The cutting runs on
  // 6 m behind each headwall, so no slope rises in front of a portal; the
  // triangles there are left out and a block of rock fills the space.
  const mouths = [road.sample(sT0), road.sample(sT1)];
  const pos = [], rock = [], shade = [];
  const v = (i, j) => [x0 + i * G, H[j * nx + i], z0 + j * G];
  const tri = (A, B, C, ks) => {
    if (ks.every((k) => !R0[k]) || (ks.every((k) => INSIDE[k]) && ks.some((k) => BEHIND[k]))) return;
    const cx = (A[0] + B[0] + C[0]) / 3, cz = (A[2] + B[2] + C[2]) / 3;
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], wx = C[0] - A[0], wy = C[1] - A[1], wz = C[2] - A[2];
    const ny = uz * wx - ux * wz, nl = Math.hypot(uy * wz - uz * wy, ny, ux * wy - uy * wx) || 1;
    const steep = 1 - Math.abs(ny) / nl;                 // 0 flat, 1 vertical
    const r = smooth(.11, .16, steep);                     // about 27-33 degrees
    const gully = Math.max(.72, Math.min(1.08, .9 + .25 * (ridged(cx / 34, cz / 34, 2) - .5)));
    for (const P of (ny > 0 ? [A, B, C] : [A, C, B])) { pos.push(...P); rock.push(r); shade.push(gully); }
  };
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1);
    const ka = j * nx + i, kb = ka + 1, kc = ka + nx, kd = kc + 1;
    tri(a, b, d, [ka, kb, kd]); tri(a, d, c, [ka, kd, kc]);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geometry.setAttribute("aRock", new T.Uint8BufferAttribute(Uint8Array.from(rock, r => Math.round(255 * r)), 1, true));
  geometry.setAttribute("aShade", new T.Float16BufferAttribute(Uint16Array.from(shade, T.DataUtils.toHalfFloat), 1));
  geometry.computeVertexNormals();
  geometry.setAttribute("normal", new T.Int8BufferAttribute(Int8Array.from(geometry.attributes.normal.array, n => Math.round(127 * n)), 3, true));
  // The rock block behind each headwall: over the tube from 5.4 m up, and
  // down to the ground either side of it, 16 m deep (past every triangle
  // left out), its top sloping up from just over the headwall into the hill.
  const lids = mouths.flatMap((m, k) => [[0, 18, 5.95], [-13.75, 9.5, 0], [13.75, 9.5, 0]].map(([x, w, y0]) => {
    // 16 m deep and rising 1.2 m per metre, with the hill behind it: any
    // shallower and the hole left for the cutting shows sky above it.
    const g = new T.BoxGeometry(w, 14.4 - y0, 16.1), p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0 && p.getZ(i) > 0) p.setY(i, p.getY(i) + 19.3);
    g.translate(x, (14.4 + y0) / 2, BACK + 8.05);
    if (k === 1) g.rotateY(Math.PI);
    g.rotateY(Math.atan2(m.tx, m.tz)); g.translate(m.x, 0, m.z);
    return g;
  }));
  return { outline, raw, height, sT0, sT1, geometry, lids, near };
}

/** A post-and-rail sea wall `d` metres right of a road, from s0 to s1. */
export function parapet(road, s0, s1, d) {
  const geos = [], posts = [];
  for (let s = s0; s < s1; s += 2.6) {
    const p = road.point(s, d), q = road.point(Math.min(s1, s + 2.6), d), yaw = Math.atan2(q.x - p.x, q.z - p.z), len = Math.hypot(q.x - p.x, q.z - p.z);
    const post = new T.BoxGeometry(.34, .95, .34); post.rotateY(yaw); post.translate(p.x, .475, p.z); geos.push(post);
    const rail = new T.BoxGeometry(.3, .24, len + .1); rail.translate(0, .86, len / 2); rail.rotateY(yaw); rail.translate(p.x, 0, p.z); geos.push(rail);
    posts.push([p.x, p.z]);
  }
  // The last rail ends on a post of its own, not in mid-air.
  const e = road.point(s1, d), b = road.point(s1 - .5, d), end = new T.BoxGeometry(.34, .95, .34);
  end.rotateY(Math.atan2(e.x - b.x, e.z - b.z)); end.translate(e.x, .475, e.z); geos.push(end); posts.push([e.x, e.z]);
  return { geos, posts };
}

/** A car's contact circle against a rotated, rectangular building footprint. */
export function touchesFootprint(x, z, radius, box) {
  const dx = x - box.x, dz = z - box.z, c = Math.cos(box.yaw), s = Math.sin(box.yaw);
  const outsideX = Math.max(0, Math.abs(dx * c - dz * s) - box.w / 2);
  const outsideZ = Math.max(0, Math.abs(dx * s + dz * c) - box.d / 2);
  return outsideX * outsideX + outsideZ * outsideZ < radius * radius;
}

/**
  City blocks: boxes on a jittered grid inside each polygon, wherever `ok`
  says a footprint of that half-diagonal may stand. UVs are in metres / 4 m
  bays and 3.4 m floors, so the window texture tiles at a real size.
*/
// keep(lot): a last say on each finished lot, after every random draw, so
// the lots it keeps are exactly the ones there would have been.
export function cityBlocks(polys, ok, tall, keep = () => true, fitted = null) {
  let seed = 61; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const boxes = [];
  for (const poly of polys) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of poly) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    for (let z = z0 + 12; z < z1; z += 26) for (let x = x0 + 12; x < x1; x += 24) {
      const cx = x + (rnd() - .5) * 8, cz = z + (rnd() - .5) * 8, w = 12 + rnd() * 9, d = 11 + rnd() * 9;
      const yaw = (rnd() - .5) * .3, half = Math.hypot(w, d) / 2;
      if (!inPoly(poly, cx, cz) || !ok(cx, cz, half)) continue;
      const h = 6.8 + rnd() * 9 + tall(cx, cz) ** 2 * (6 + rnd() * 22);
      const lot = streetLot({ x: cx, z: cz, w, d, h, yaw, half, style: styleAt(cx, cz) });
      if (lot) {
        if (lot.front != null && cz < 1400) lot.h = 3.4 * (2 + lot.style % 3);
        if (keep(lot)) boxes.push(lot);
      }
    }
  }
  // One geometry per facade style (CITY_STYLES), and the trims: a band at
  // street level in the style's accent, a parapet, and on some roofs a
  // water tank or a little machine room (vertex colours, one material).
  const box = ({ x, z, w, d, h, yaw, style }) => {
    const g = new T.BoxGeometry(w, h, d), uv = g.getAttribute("uv");
    // Faces: +x, -x, +y, -y, +z, -z (four vertices each).
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
      const i = f * 4 + k, across = f < 2 ? d : w;
      if (f === 2 || f === 3) uv.setXY(i, .02, .02);          // roofs: plain wall colour
      else uv.setXY(i, uv.getX(i)*Math.max(1,Math.round(across/(style===3?1.5:4)))/8, uv.getY(i) * h / 3.4 / 8);
    }
    const home=new T.Float32BufferAttribute(new Float32Array(uv.count*2),2);
    for(let j=0;j<uv.count;j++)home.setXY(j,h,Math.abs(Math.sin(x*5.86-z*.72)*402.7)%1);
    g.setAttribute("house",home);
    g.rotateY(yaw); g.translate(x, h / 2, z);
    return g;
  };
  const piece = (b, w, h, d, ox, y, oz, colour) => {
    const matrix = new T.Matrix4().makeRotationY(b.yaw);
    const centre = new T.Vector3(ox, y, oz).applyMatrix4(matrix);
    centre.x += b.x; centre.z += b.z;
    matrix.scale(new T.Vector3(w, h, d)).setPosition(centre);
    return { matrix, colour };
  };
  const merge = (list) => (list.length ? mergeGeometries(list) : null);
  const styles = CITY_STYLES.map((_, i) => merge(boxes.filter((b) => b.style === i).map(box)));
  // Keep world positions in metres. The facade normals need only a unit
  // direction; half-float UVs retain fractional and repeated window tiles.
  for (const g of styles) {
    if (!g) continue;
    const normals = Int8Array.from(g.attributes.normal.array, v => Math.round(v * 127));
    const tiles = Uint16Array.from(g.attributes.uv.array, T.DataUtils.toHalfFloat);
    g.setAttribute("normal", new T.Int8BufferAttribute(normals, 3, true));
    g.setAttribute("uv", new T.Float16BufferAttribute(tiles, 2));
  }
  const trims = [];
  for (const b of boxes) {
    const st = CITY_STYLES[b.style], hash = Math.abs(Math.sin(b.x * 12.9898 + b.z * 78.233) * 43758.5453) % 1;
    // Masonry shop bases on both banks. The plaster stands 2 cm proud of
    // the wall, behind door frames and anything written on the surface.
    trims.push(piece(b, b.w + .04, 2.78, b.d + .04, 0, 1.39, 0, st.plaster));
    trims.push(piece(b, b.w + .18, .32, b.d + .18, 0, .16, 0, st.parapet));
    trims.push(piece(b, b.w + .16, .14, b.d + .16, 0, 2.78, 0, st.parapet));
    trims.push(piece(b, b.w + .5, .55, b.d + .5, 0, 3.6, 0, st.accent));                 // the street-level band
    trims.push(piece(b, b.w + .3, .6, b.d + .3, 0, b.h + .3, 0, st.parapet));            // the parapet
    if (hash < .55) trims.push(piece(b, 2.6, 1.8, 2.6, (hash - .27) * b.w, b.h + .9, b.d * .18, "#8f9aa3"));   // a machine room
    if (hash > .4) trims.push(piece(b, 1.8, 2.4, 1.8, -b.w * .22, b.h + 1.2, -b.d * .2, "#6f5a48"));            // a water tank
    {
      for(let y=6.8;y<b.h-.4;y+=3.4)
        trims.push(piece(b,b.w+.21,.125,b.d+.21,0,y,0,st.parapet));
      trims.push(piece(b,b.w+.52,.28,b.d+.52,0,b.h-.18,0,st.accent));
      if(!fitted)trims.push(piece(b,b.w+.51,.16,b.d+.51,0,b.h+.62,0,st.plaster));
      const back={x:b.x,z:b.z,yaw:b.yaw+((b.front||0)+2)*Math.PI/2};
      const d=(b.front%2?b.w:b.d)/2,w=(b.front%2?b.d:b.w)/2;
      trims.push(piece(back,.14,b.h,.15,.57-w,b.h*.5,d+.09,"#665e56"));
      if(hash<.26 && b.h>7){
        trims.push(piece(back,1.12,.64,.52,w-.98,6.28,d+.24,"#c4c5bd"));
        for(let k=0;k<3;k++)trims.push(piece(back,.75,.068,.03,w-.98,6.13+k*.14,d+.51,"#626c71"));
      }
      if(hash>.74){
        trims.push(piece(b,.075,3.9,.075,2,b.h+1.94,2,"#555363"));
        trims.push(piece(b,1.5,.08,.09,2,b.h+3.28,2,"#555363"));
      }
    }
    if(fitted){
      trims.push(piece(b,b.w+.58,.18,b.d+.58,0,b.h+.61,0,st.accent));
      if(b.front!=null){
        const depth=b.front%2?b.w:b.d, width=b.front%2?b.d:b.w;
        const face={x:b.x,z:b.z,yaw:b.yaw+b.front*Math.PI/2};
        const strip=(x,y,z,w,h,d,c)=>trims.push(piece(face,w,h,d,x,y,depth/2+z,c));

        if(b.h>=10 && b.style===2){
          strip(0,7.2,.47,3.85,.16,.99,st.plaster);
          for(const side of [-1,1])strip(side*1.86,7.69,.48,.12,.92,.97,st.accent);
          strip(0,7.71,.93,3.62,.87,.09,st.accent);
        }
      }
    }
    if (b.front == null) continue;
    const end = b.front % 2 === 0, width = end ? b.w : b.d, depth = end ? b.d : b.w;
    const front = { x: b.x, z: b.z, yaw: b.yaw + b.front * Math.PI / 2 };
    const detail = (w,h,d,x,y,z,col) => trims.push(piece(front,w,h,d,x,y,depth/2+z,col));
    if (width > 9 && hash < .32 && b.h > 7) {
      const centre = 2 - width / 2;
      detail(3.06,.13,.78,centre,4.08,.38,"#f6cb92");
      detail(3.04,.066,.075,centre,4.94,.73,"#264952");
      for (const j of [-1,0,1]) detail(.065,.87,.065,centre+j*1.46,4.5,.73,"#264952");
    }
    if (hash > .73 && width > 10) {
      for (const side of [-1,1]) detail(.075,.71,.08,2.8+side*.46,.36,.52,"#247d80");
      detail(1,.085,.08,2.8,.71,.52,"#247d80");
      detail(.54,.72,.46,-3.1,.36,.35,"#376a65");
      detail(.57,.10,.5,-3.1,.76,.35,"#eda34c");
    }
    if (fitted && width>=11 && fitted(front,depth)) { b.arcade=true; continue; }
    if (b.z < 1400 || (b.style === 1 && hash < .6)) {
      // Recessed-looking frames, glazed shopfront and projecting canvas valance.
      const span = width * .80;
      detail(span,2.7,.12,0,1.42,.04,"#534a3c");
      detail(span*.54,1.65,.12,-span*.18,1.48,.12,"#68847f");
      detail(span*.20,2.30,.12,span*.27,1.27,.12,"#485c5a");
      detail(span+.35,.16,1.28,0,3.10,.57,st.accent);
      for (let bay=0;bay<5;bay++) detail((span+.35)/5,.27,.13,(bay-2)*(span+.35)/5,2.98,1.15,bay%2 ? "#ece0c4" : st.accent);
    } else {
      // Apartment entry and a sheltered landing. Taller blocks have a stepped crown.
      b.entry = true;   // its shop window goes beside the door (city-streets.js)
      detail(2.45,2.8,.16,0,1.40,.04,"#495758");
      detail(3.55,.28,1.28,0,2.92,.56,st.accent);
      detail(3.25,.18,1.12,0,.12,.47,st.parapet);
      if (hash < .4) trims.push(piece(b,b.w*.76,2.8,b.d*.72,0,b.h+1.4,0,st.parapet));
    }
  }
  return { boxes, styles, trims };
}

export function streetKit(scene,world,lamp,nearby) {
  const enamel=new T.MeshLambertMaterial({vertexColors:true});
  const piece=name=>scene.getObjectByName(name).geometry;
  const cloth=piece("Arcade").attributes.color;
  if(cloth)for(let i=0;i<cloth.count;i++){
    if(cloth.getX(i)>cloth.getY(i)*2)cloth.setXYZ(i,.035,.31,.32);
  }
  const lantern=new T.Group();
  lantern.name="LampPost";
  lantern.add(new T.Mesh(piece("Lantern"),enamel),new T.Mesh(piece("Pane"),lamp));
  function batch(name,list,reach){
    if(!list.length)return;
    const mesh=new T.InstancedMesh(piece(name),enamel,list.length);
    list.forEach((m,i)=>mesh.setMatrixAt(i,m));
    mesh.name=name;mesh.receiveShadow=true;world.add(mesh);
    nearby?.(mesh,reach);
  }
  return {
    lamp:()=>lantern.clone(),
    farms(){
      for(const type of ["House","Barn"]){
        const models=[];
        world.updateMatrixWorld(true);
        world.traverse(o=>{if(o.name===type && !o.isInstancedMesh)models.push(o.matrixWorld.clone())});
        batch(type+"Edge",models,160);
      }
    },
    city(blocks,clear){
      const shop=[],seats=[];
      for(const b of blocks){
        if(!b.arcade)continue;
        const a=b.yaw+b.front*Math.PI/2, w=b.front%2?b.d:b.w, d=(b.front%2?b.w:b.d)/2;
        const base=new T.Matrix4().makeRotationY(a).setPosition(b.x,0,b.z);
        const at=(x,z)=>base.clone().multiply(new T.Matrix4().makeTranslation(x,0,d+z));
        const fits=(x,z)=>{
          const p=at(x,z).elements;
          return clear(p[12],p[14]);
        };
        shop.push(at(0,.04));
        if(w>=14 && seats.length<10 && [-2,0,2].every(o=>fits(-4.6+o,2.6)))
          seats.push(at(-4.6,1.25));
      }
      batch("Arcade",shop,125);batch("Pocket",seats,90);
    }
  };
}


/*
  THE TOWN'S FACADE STYLES: terracotta, slate, sand and blue-grey glass. Each building takes one from its position (so
  the layout never moves): a window pattern (facadeTextures draws it, in
  greys, tinted by the material), a wall tint by day, the colour of its
  street-level band and of its parapet. Add a style: a new entry here and
  a pattern in facadeTextures (same index). The night colour is the
  palette's "city" for all of them (game.js paintTheme).
*/
export const CITY_STYLES = [
  { name: "grid", tint: "#eb987b", accent: "#2f6f6a", parapet: "#c98f6e", plaster: "#d9b49a" },
  { name: "tall", tint: "#a2d0bc", accent: "#c8553d", parapet: "#8d98a3", plaster: "#a7afb6" },
  { name: "balcony", tint: "#f1cc78", accent: "#3d4a57", parapet: "#c6a77a", plaster: "#d8c3a0" },
  { name: "glass", tint: "#a3c4d1", accent: "#d9a441", parapet: "#7f93a4", plaster: "#a3b0b8" }
];
const styleAt = (x, z) => Math.floor(Math.abs(Math.sin(x * .0131 + z * .0217) * 1000)) % CITY_STYLES.length;

// Painted shutters and blue-grey glazing along the waterfront.
export function facadeTextures(){
  const c=document.createElement("canvas");c.width=c.height=512;
  const ctx=c.getContext("2d");
  const rect=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
  const sizes=[[39,32],[30,41],[42,44],[61,48]];
  for(let style=0;style<4;style++){
    const [w,h]=sizes[style], glass=style===3;
    for(let row=0;row<4;row++)for(let col=0;col<4;col++){
      ctx.save();ctx.translate(style%2*256+col*64,style<2?256:0);ctx.translate(0,(3-row)*64);
      const id=4*row+col, hash=(id*13+style*3)%17;
      const kind=(col*3+row*2+style)%7;
      const top=Math.floor((64-h)/2),left=Math.floor((64-w)/2);
      const plaster=ctx.createLinearGradient(0,0,0,64);
      plaster.addColorStop(0,glass?"#657989":"#c4b8a9");
      plaster.addColorStop(.12,glass?"#7c95a9":"#f7f3ed");
      plaster.addColorStop(1,glass?"#56697a":"#e5dbcd");
      rect(0,0,64,64,plaster);
      if(!glass){
        for(let j=0;j<6;j++)rect(left+j*(w/6),top+h,w/7,4+((j*7+hash)%10),"#634d3c15");
        rect(left-4,top-4,w+8,h+9,"#b4a79a");
        rect(left-3,top-3,w+6,h+6,"#fff6dd");
        rect(left-5,top+h+3,w+10,3,"#fffbef");rect(left-5,top+h+6,w+10,2,"#948572");
        rect(left-4,top-5,w+8,2,"#fffdf2");rect(left-4,top-3,w+8,1,"#ada497");
      }
      rect(left-1,top-1,w+2,h+2,"#384650");
      const lit=id===4||kind!==5&&hash<10, alpha=lit?.14+hash%4*.103:1;
      const pane=ctx.createLinearGradient(0,top,0,top+h);
      pane.addColorStop(0,kind===5?"#384554":"#48808b");pane.addColorStop(1,glass?"#8baabc":"#294f61");
      ctx.clearRect(left,top,w,h);ctx.globalAlpha=alpha;rect(left,top,w,h,pane);ctx.globalAlpha=1;
      if(kind<3)rect(left,top,w,5+kind*7,"#eda47ac8");
      if(kind===3||kind===0){
        rect(left+1,top,6,h,"#f7cf74b8");rect(left+5,top,2,h,"#fff0dc7d");
      }
      if(kind===4){
        rect(36,top+h-6,8,6,"#ca5a39");
        for(let i=0;i<4;i++)rect(34+i*3,top+h-9-i%2*4,3,5+i%2*4,"#527959");
      }
      if(kind===6){rect(39,top+h-12,2,12,"#44392d");rect(35,top+h-14,10,6,"#ffc36d8c");}
      if(!glass){
        const frame=style===2?"#334658":"#efe8d5";
        rect(31,top,2,h,frame);
        rect(left,top+(style?10:16),w,2,frame);
        if(style===2){
          for(let j=0;j<11;j++)rect(7+j*5,39,1,18,"#343e47");
          rect(6,38,52,2,"#242e38");rect(5,56,54,3,"#fff6dc");
        }
      }else{
        rect(0,0,2,64,"#384d62");rect(2,0,1,64,"#b5cbd0");
        rect(0,59,64,2,"#a3b9c9");
      }
      ctx.restore();
    }
  }
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.name="Harbor windows";
  const pulse={value:new T.Vector4(0,0,0,0)},sky={value:new T.Color()},horizon={value:new T.Color()};
  const clockPhase={value:0};
  return {light(m,phase){clockPhase.value=phase;},map,glow:null,styles:sizes.map(()=>({map,glow:null})),pulse,sky,horizon,
    fit(material,i){
      const [w,h]=sizes[i], width=i===3?1.5:4;
      material.customProgramCacheKey=()=>"upper"+i;
      material.onBeforeCompile=sh=>{
        Object.assign(sh.uniforms,{clockPhase,pulse,roofSky:sky,roofHaze:horizon});
        sh.vertexShader="attribute vec2 house; varying vec2 lot; varying vec3 facadePoint, facadeNormal;\n"+sh.vertexShader.replace("#include <begin_vertex>",
          "#include <begin_vertex>\nlot=house; facadePoint=position; facadeNormal=normal;");
        sh.fragmentShader="varying vec2 lot; uniform float clockPhase; uniform vec4 pulse; uniform vec3 roofSky,roofHaze; varying vec3 facadePoint,facadeNormal;\n"+sh.fragmentShader.replace("#include <map_fragment>",`
          vec2 cell=vMapUv*8.;
          vec2 uv=fract(cell);
          vec2 extent=vec2(${w}.,${h}.)/128.;
          vec2 border=extent-abs(uv-.5);
          vec3 ray=cameraPosition-facadePoint;
          vec3 side=vec3(facadeNormal.z,0.,-facadeNormal.x);
          float fadeNear=1.-smoothstep(36.,116.,length(ray));
          vec2 shift=vec2(dot(ray,side),ray.y)*.1/(vec2(${width.toFixed(1)},3.4)*max(.42,dot(ray,facadeNormal)))*fadeNear;
          vec2 st=vec2(${i%2*.5},${i>1?.5:0})+fract(cell*.25)*.5;
          vec2 dx=dFdx(cell)*.125,dy=dFdy(cell)*.125;
          vec4 wall=textureGrad(map,st,dx,dy);
          bool vertical=abs(facadeNormal.y)<.1;
          bool glazed=vertical && min(border.x,border.y)>0.;
          float room=1.-wall.a;
          float level=facadePoint.y/max(1.,lot.x);
          float sunFace=.5+.5*dot(facadeNormal,vec3(.8,0.,-.6));
          wall.rgb*=mix(vec3(.92,.99,1.12),vec3(1.12,1.03,.92),sunFace);
          wall.rgb*=(.93+.3*level)*(.74+.26*smoothstep(.03,.61,lot.x-facadePoint.y));
          float seed=fract(sin(dot(floor(cell),vec2(7.252,45.831))+lot.y*14.)*3237.);
          if(glazed){
            vec2 view=(uv-.5)/extent;
            vec2 rear=view-shift/extent;
            float shade=step(.6,fract(seed*15.))*smoothstep(.27,.35,view.x);
            float lamp=1.-smoothstep(.02,.42,length((rear-vec2(-.1,.52))*vec2(1.,2.5)));
            wall.rgb=mix(wall.rgb,mix(roofHaze,roofSky,.5+.5*view.y),.29);
            if(mod(clockPhase+floor(seed*854.),193.)<9.)room=.92-room;
            room*= (.57+.25*seed+.69*lamp)*(.99-.5*shade);
            vec2 inset=extent-abs(uv-.5-shift);
            vec4 inside=textureGrad(map,st-shift*.125,dx,dy);
            float shadow=smoothstep(.0,.036,min(inset.x,inset.y));
            float edge=1.-smoothstep(.0,.052,min(border.x,border.y));
            wall.rgb=mix(wall.rgb,inside.rgb,.32*fadeNear);
            wall.rgb*=mix(.33,1.,shadow)*(1.-edge*(uv.x<.5?.34:.17)*fadeNear);
            room*=shadow;
            ${i===3?`float reflected=smoothstep(-.5,.62,-normalize(ray).y);
            wall.rgb=mix(wall.rgb,mix(roofHaze,roofSky,reflected),.48);`:""}
          }else if(!vertical){wall.rgb=vec3(.58);room=0.;}
          wall.rgb*=.8+.2*smoothstep(2.8,6.,facadePoint.y);
          diffuseColor.rgb*=wall.rgb;
          vec3 centre=facadePoint-side*((uv.x-.5)*${width.toFixed(1)})-vec3(0.,(uv.y-.5)*3.4,0.);
          room*=1.-pulse.w*(1.-step(.62,distance(centre,pulse.xyz)));
        `).replace("#include <emissivemap_fragment>", "totalEmissiveRadiance*=mix(vec3(1.,.62,.29),vec3(.5,.8,.94),step(.743,seed))*max(0.,room)+vec3(.022,.045,.073)*level*emissive.r;");
      };
    }};
}
