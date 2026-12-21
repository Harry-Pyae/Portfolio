// Harbor Town's side streets belong to the free drive. The bridge road still
// carries the through traffic. Map x runs east, so x0 < x1 on every street.
import * as T from "../vendor/three-0.186.1/three.module.js";
import { ROUTE } from "./route.js";
import { inPoly, touchesFootprint } from "./land.js";

const streets = [];
function street(name, x0, z0, x1, z1, width) {
  const r = width / 2;
  streets.push({ name, horizontal: z0 === z1, x0, z0, x1, z1, r,
    left: x0 - r, right: x1 + r, top: z0 - r, bottom: z1 + r });
}
street("Sail Loft", -526, 1194, -355, 1194, 6.4);
street("Lantern Lane", -526, 1194, -526, 1237, 6);
street("East Steps", -355, 1194, -355, 1237, 6);
street("Quay Street", -526, 1237, -346, 1237, 7);
street("Ferry Street", -516, 1315, -346, 1315, 7);
street("Net Lane", -346, 1237, -346, 1315, 5.6);
street("Ferry Lane", -516, 1237, -516, 1315, 5.6);
street("Bridge Street", -806, 1495, -348, 1495, 7);
street("Salt Yard", -806,1495,-806,1571,6);
street("Tower Street", -806, 1571, -348, 1571, 7.4);
street("Orchard Street", -708, 1623, -348, 1623, 7);
street("Harbour Mews", -348, 1495, -348, 1623, 5.6);
street("Station Lane", -564, 1495, -564, 1623, 6);
street("West Lane", -708, 1495, -708, 1623, 5.6);
streets.find(s=>s.name==="Orchard Street").east=true;
// A street that ends at a lane stops flush with the lane's far kerb (it stood .7-.9 m proud, a nub
// with no line), and where both end (an L) the outside of the bend is rounded too: OUTER_R keeps
// the curve inside the two roads.
const STEPS = 24, OUTER_R = 11.5, cuts = [];
for (const h of streets.filter((s) => s.horizontal)) for (const v of streets.filter((s) => !s.horizontal)) {
  if (h.z0 < v.z0 - .01 || h.z0 > v.z1 + .01) continue;
  for (const sx of [1, -1]) {   // sx: the way the street runs on from the lane
    if (Math.abs((sx > 0 ? h.x0 : h.x1) - v.x0) > .01 || (sx<0 && h.east)) continue;
    if (sx > 0) h.left = v.x0 - v.r; else h.right = v.x0 + v.r;
    const sz = Math.abs(v.z0 - h.z0) < .01 ? 1 : Math.abs(v.z1 - h.z0) < .01 ? -1 : 0;   // the way the lane runs on, if it ends here too
    if (!sz) continue;
    const px = v.x0 - sx * v.r, pz = h.z0 - sz * h.r;
    cuts.push({ px, pz, ix: px + sx * 2 * v.r, iz: pz + sz * 2 * h.r, ox: px + sx * OUTER_R, oz: pz + sz * OUTER_R, sx, sz });
  }
}
// The paving outside an outer curve: in the corner's square, farther than OUTER_R from its centre.
const inCut = (x, z) => cuts.some((c) => (x - c.px) * c.sx >= 0 && (x - c.ox) * c.sx <= 0 && (z - c.pz) * c.sz >= 0 && (z - c.oz) * c.sz <= 0 &&
  Math.hypot(x - c.ox, z - c.oz) > OUTER_R);
// A rectangle [x0, z0, x1, z1] less the corner squares, as rectangles.
function minus(rect, holes) {
  let out = [rect];
  for (const [a0, b0, a1, b1] of holes) out = out.flatMap(([x0, z0, x1, z1]) => {
    if (a1 <= x0 || a0 >= x1 || b1 <= z0 || b0 >= z1) return [[x0, z0, x1, z1]];
    const r = [], cx0 = Math.max(x0, a0), cx1 = Math.min(x1, a1);
    if (a0 > x0) r.push([x0, z0, a0, z1]);
    if (a1 < x1) r.push([a1, z0, x1, z1]);
    if (b0 > z0) r.push([cx0, z0, cx1, b0]);
    if (b1 < z1) r.push([cx0, b1, cx1, z1]);
    return r;
  });
  return out;
}
const square = (c) => [Math.min(c.px, c.ox), Math.min(c.pz, c.oz), Math.max(c.px, c.ox), Math.max(c.pz, c.oz)];

export const CITY_STREETS = streets;
// Rounded kerb corners wherever two roads meet, the through road's crossings too. Each is a fan
// of asphalt between the two kerbs, CORNER_R round where the corner's open paving allows,
// smaller where a building, a parking bay or its kerb would be cut.
const CORNER_R = 9, MAIN = 3.9;
const fans = [];
// Within margin of a fan: inside it, or that close to one of its edges (measured to the
// arc's points alone, 1.4 m apart, a post could stand on the curve between them).
const segGap = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - t * dx, z - az - t * dz); };
const inFan = (x, z, margin) => fans.some((f) => x > f.x0 - margin && x < f.x1 + margin && z > f.z0 - margin && z < f.z1 + margin &&
  (inPoly(f.poly, x, z) || (margin > 0 && f.poly.some((p, i) => segGap(x, z, p, f.poly[(i + 1) % f.poly.length]) < margin))));
// The corner (cx, cz) and a unit ray along each kerb, away from the junction.
function fillet(cx, cz, ax, az, bx, bz, blocked) {
  const half = Math.acos(Math.max(-1, Math.min(1, ax * bx + az * bz))) / 2;
  const ml = Math.hypot(ax + bx, az + bz), mx = (ax + bx) / ml, mz = (az + bz) / ml;
  for (let R = CORNER_R; R >= 3; R -= .5) {
    const t = R / Math.tan(half), ox = cx + mx * R / Math.sin(half), oz = cz + mz * R / Math.sin(half);
    const a0 = Math.atan2(cz + az * t - oz, cx + ax * t - ox), a1 = Math.atan2(cz + bz * t - oz, cx + bx * t - ox);
    let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    const arc = Array.from({ length: STEPS + 1 }, (_, i) => [ox + R * Math.cos(a0 + da * i / STEPS), oz + R * Math.sin(a0 + da * i / STEPS)]);
    if (arc.some(([x, z]) => blocked(x, z) || blocked((x + cx) / 2, (z + cz) / 2))) continue;
    return shaped([[cx - mx * .3, cz - mz * .3], ...arc], R, ox, oz, a0, da);
  }
  return null;
}
// A fan's outline, bounds and triangles (its outline need not be convex).
function shaped(poly, R, ox, oz, a0, da) {
  const xs = poly.map((q) => q[0]), zs = poly.map((q) => q[1]);
  const tris = T.ShapeUtils.triangulateShape(poly.map(([x, z]) => new T.Vector2(x, z)), []);
  return { poly, tris, R, ox, oz, a0, da, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
}
// A street's kerb (z = kz, the street on the -sz side) meets the through road's edge on side sd.
// The road bends, so the circle is fitted to its real edge (fitted to a straight
// line, the curve met the edge a metre off on the long acute corners and left a step in the line).
function roadFillet(path, gate, h, sd, sz, blocked) {
  const kz = h.z0 + sz * h.r;
  const inset = (z) => cityStation(path, z, sd * (MAIN - .3), gate);
  for (let R = CORNER_R; R >= 3; R -= .5) {
    const so = cityStation(path, kz + sz * R, sd * (MAIN + R), gate), o = path.point(so, sd * (MAIN + R)), t1 = path.point(so, sd * MAIN);
    if (o.x < h.x0 || o.x > h.x1) return null;                      // the street doesn't go on this side
    const a0 = Math.atan2(t1.z - o.z, t1.x - o.x), a1 = Math.atan2(-sz * R, 0);
    let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    const arc = Array.from({ length: STEPS + 1 }, (_, i) => [o.x + R * Math.cos(a0 + da * i / STEPS), o.z + R * Math.sin(a0 + da * i / STEPS)]);
    const sc = cityStation(path, kz, sd * MAIN, gate), c = path.point(sc, sd * MAIN);
    if (c.x < h.x0 - 1 || c.x > h.x1 + 1) return null;               // the road doesn't cross it here
    if (arc.some(([x, z]) => blocked(x, z) || blocked((x + c.x) / 2, (z + c.z) / 2))) continue;
    // Along the road edge (just inside it) from the kerb to the curve, round the curve, back along the kerb.
    const s0 = inset(kz - sz * .3), n = Math.max(1, Math.ceil(Math.abs(so - s0)));
    const edge = Array.from({ length: n + 1 }, (_, i) => { const p = path.point(s0 + (so - s0) * i / n, sd * (MAIN - .3)); return [p.x, p.z]; });
    return shaped([...edge, ...arc, [o.x, kz - sz * .3]], R, o.x, o.z, a0, da);
  }
  return null;
}
// Call once the buildings and the fixed bays are known, before the kerbside bays are chosen
// (they keep 2.3 m from any street, so they now keep off the corners too).
export function roundCorners(path, buildings, bays) {
  fans.length = 0;
  const lot = (x, z) => buildings.some((b) => touchesFootprint(x, z, .6, b));
  const bay = (x, z) => { const m = path.nearest(x, z), q = path.sample(m.s), d = (x - q.x) * -q.tz + (z - q.z) * q.tx;
    return bays.some((b) => Math.sign(d) === b.side && m.s > b.start - 1 && m.s < b.end + 1 && Math.abs(d) > parking.inner - .2); };
  const blocked = (x, z) => lot(x, z) || bay(x, z);
  const add = (...a) => { const f = fillet(...a); if (f) fans.push(f); };
  for(const side of [-1,1])add(-637+side*3.15,1626.5,side,0,0,1,lot);
  // The outside of each L: the asphalt inside OUTER_R of the corner's centre (the road is inside this curve).
  for (const c of cuts) {
    const a0 = Math.atan2(0, -c.sx); let da = Math.atan2(-c.sz, 0) - a0;
    while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    const arc = Array.from({ length: STEPS + 1 }, (_, i) => [c.ox + OUTER_R * Math.cos(a0 + da * i / STEPS), c.oz + OUTER_R * Math.sin(a0 + da * i / STEPS)]);
    fans.push({ ...shaped([[c.ix, c.iz], [c.ix, c.oz], ...arc, [c.ox, c.iz]], OUTER_R, c.ox, c.oz, a0, da), outer: true });
  }
  // Street meets street: the kerbs run along x and z.
  for (const h of streets.filter((s) => s.horizontal)) for (const v of streets.filter((s) => !s.horizontal)) {
    if (v.x0 < h.x0 - .01 || v.x0 > h.x1 + .01 || h.z0 < v.z0 - .01 || h.z0 > v.z1 + .01) continue;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      if (sx > 0 ? !h.east && v.x0 >= h.x1 - .01 : v.x0 <= h.x0 + .01) continue;   // the cross street goes on that way
      if (sz > 0 ? h.z0 >= v.z1 - .01 : h.z0 <= v.z0 + .01) continue;   // and so does the lane
      add(v.x0 + sx * v.r, h.z0 + sz * h.r, sx, 0, 0, sz, lot);
    }
  }
  // A street crosses the through road at a slant: its kerb and the road's edge.
  const gate = path.nearest(...ROUTE.terrain.cityGate).s;
  for (const h of crossStreets) for (const sd of [-1, 1]) for (const sz of [-1, 1]) {
    const f = roadFillet(path, gate, h, sd, sz, blocked);
    if (f) fans.push(f);
  }
}
export const cityCorners = () => fans.map((f) => ({ R: f.R, x: +f.poly[0][0].toFixed(1), z: +f.poly[0][1].toFixed(1) }));
const crossStreets = streets.filter(s => s.horizontal);
const streetBounds = {
  left: Math.min(...streets.map(s => s.left)), right: Math.max(...streets.map(s => s.right)),
  top: Math.min(...streets.map(s => s.top)), bottom: Math.max(...streets.map(s => s.bottom))
};

function gap(s, x, z) {
  return Math.max(s.left - x, x - s.right, s.top - z, z - s.bottom);
}
export function onCityStreet(x, z, margin = 0) {
  if(Math.abs(x+637)<=3.15+margin && z>=1623-margin && z<=1646+margin)return true;
  if(inFan(x,z,margin))return true;
  if (gap(streetBounds, x, z) > margin) return false;
  return streets.some(s => gap(s, x, z) <= margin) && (margin > 0 || !inCut(x, z));
}

export const parking = { stall: 6, inner: 3.85, outer: 6.45, walk: 1.1 };
export function onParkingBay(bays, s, d) {
  const offset = Math.abs(d);
  if (offset < parking.inner || offset > parking.outer) return false;
  const side = Math.sign(d);
  return bays.some(bay => side === bay.side && s >= bay.start && s <= bay.end);
}

// Give adjoining lots a street frontage. Keep the plot centre; narrow a
// footprint where the pavement needs it.
export function streetLot(b) {
  let nearest = null, best = Infinity;
  let w = b.w, d = b.d;
  for (const s of streets) {
    const distance = gap(s, b.x, b.z);
    if (distance > 16) continue;
    const across = s.horizontal ? b.x : b.z;
    const lo = s.horizontal ? s.left : s.top, hi = s.horizontal ? s.right : s.bottom;
    const along = Math.max(lo - across, across - hi, 0);
    if (along > (s.horizontal ? w : d) / 2 + 2.4) continue;
    const offset = s.horizontal ? b.z - s.z0 : b.x - s.x0;
    const room = 2 * (Math.abs(offset) - s.r - 2.4);
    if (s.horizontal) d = Math.min(d, room); else w = Math.min(w, room);
    if (distance < best) { best = distance; nearest = s; }
  }
  if (!nearest) return b;
  if (w < 6 || d < 6) return null;
  // Keep original walls where their rotated footprint already clears the walk.
  const c = Math.abs(Math.cos(b.yaw)), s = Math.abs(Math.sin(b.yaw));
  const reachX = (b.w * c + b.d * s) / 2 + 2.4, reachZ = (b.w * s + b.d * c) / 2 + 2.4;
  const fits = streets.every(st => b.x + reachX < st.left || b.x - reachX > st.right ||
    b.z + reachZ < st.top || b.z - reachZ > st.bottom);
  if (!fits) Object.assign(b, { w, d, yaw: 0, half: Math.hypot(w,d)/2 });
  b.front = nearest.horizontal ? (b.z < nearest.z0 ? 0 : 2) : (b.x < nearest.x0 ? 1 : 3);
  return b;
}

// The city part of the bridge road runs south (increasing map z).
export function cityStation(path, z, lateral = 0, start = path.nearest(...ROUTE.terrain.cityGate).s) {
  let lo = start, hi = path.length;
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (path.point(mid, lateral).z < z) lo = mid; else hi = mid;
  }
  return hi;
}

// Break the through road's white edge at each mouth, including the skew of the junction.
// Call after roundCorners: the line also opens across each rounded corner's mouth on its side.
export function cityEdgeRanges(path, side, start, end) {
  const gaps = crossStreets.map((s) => [cityStation(path, s.top, side * 3.625), cityStation(path, s.bottom, side * 3.625)]);
  for (const f of fans) {
    const near = f.poly.map(([x, z]) => { const m = path.nearest(x, z), q = path.sample(m.s); return { s: m.s, d: (x - q.x) * -q.tz + (z - q.z) * q.tx }; })
      .filter((q) => Math.sign(q.d) === side && Math.abs(q.d) < 6);
    if (near.length > 1) gaps.push([Math.min(...near.map((q) => q.s)), Math.max(...near.map((q) => q.s))]);   // the corner's own line takes over
  }
  const ranges = [];
  let cursor = start;
  for (const [a, b] of gaps.sort((p, q) => p[0] - q[0])) { if (a > cursor) ranges.push([cursor, a]); cursor = Math.max(cursor, b); }
  if (end > cursor) ranges.push([cursor, end]);
  return ranges;
}

// Street furniture, shopfronts and ironwork share one mipmapped sheet.
function streetAtlas() {
  const canvas = document.createElement("canvas");
  canvas.width = 256; canvas.height = 384;
  const ctx = canvas.getContext("2d");
  function tile(x, y, w, h, draw) {
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
    draw(w, h); ctx.restore();
    return [(x+.5)/canvas.width, 1-(y+h-.5)/canvas.height, (x+w-.5)/canvas.width, 1-(y+.5)/canvas.height];
  }
  const rect = (x,y,w,h,color) => { ctx.fillStyle = color; ctx.fillRect(x,y,w,h); };
  function label(text, x, y, font, color) {
    ctx.textBaseline = "middle"; ctx.textAlign = "center";
    ctx.font = `bold ${font}px sans-serif`; ctx.fillStyle = color; ctx.fillText(text,x,y);
  }
  const blades = crossStreets.map((s,i) => tile(0, i*44, 256, 42, (w,h) => {
    rect(0,0,w,h,"#2b3f57");
    ctx.strokeStyle = "#e7dcc4"; ctx.lineWidth = 2; ctx.strokeRect(4,3,w-8,h-6);
    ctx.translate(w/2,0);
    const aspect = (w/h) / (3/.70); // match the physical blade's proportions
    ctx.scale(aspect,1);
    ctx.font = "bold 25px sans-serif";
    const size = 25 * Math.min(1, (w-46)/(aspect*ctx.measureText(s.name).width));
    label(s.name,0,h/2+1,size,"#fff7df");
  }));
  const yieldFace = tile(2,224,66,48, () => {
    ctx.beginPath(); ctx.moveTo(4,4); ctx.lineTo(62,4); ctx.lineTo(33,44); ctx.closePath();
    ctx.fillStyle="#fff5dd"; ctx.fill(); ctx.strokeStyle="#ab4134";
    ctx.lineWidth=5; ctx.lineJoin="round"; ctx.stroke();
  });
  const drain = tile(76,227,40,28, (w,h) => {
    rect(0,0,w,h,"#514e46"); rect(2,2,w-4,h-4,"#89867a");
    for (let x=5; x<w-3; x+=6) rect(x,4,3,h-8,"#343935");
    rect(3,13,w-6,2,"#8e9081");
  });
  const shopSigns = ["CAFE","BIKES","BOOKS"].map((name,i) => tile(122,221+i*18,132,17,(w,h) => {
    rect(0,0,w,h,["#9a4a2e","#2f6a66","#3d4a57"][i]);
    rect(3,2,2,h-4,"#d7ba87"); rect(w-5,2,2,h-4,"#d7ba87");
    label(name,w/2,h/2+1,14,"#fff1cf");
  }));
  const shutter = tile(2,280,92,100, (w,h) => {
    rect(0,0,w,h,"#424848"); rect(4,5,w-8,h-9,"#909892");
    for (let y=12; y<h-5; y+=7) {
      rect(6,y,w-12,2,"#646d6b"); rect(6,y+2,w-12,1,"#bec2b6");
    }
    rect(5,2,w-10,7,"#697571"); rect(5,h-7,w-10,4,"#58615e");
    rect(w/2-5,h-17,10,3,"#404845");
  });
  const gate = tile(99,280,92,100, (w,h) => {
    rect(0,0,w,h,"#323e3c"); rect(4,5,w-8,h-9,"#53615a");
    ctx.lineWidth=2; ctx.strokeStyle="#99a297"; ctx.beginPath();
    for (let x=-w; x<2*w; x+=14) {
      ctx.moveTo(x,5); ctx.lineTo(x+56,h-6);
      ctx.moveTo(x,h-6); ctx.lineTo(x+56,5);
    }
    ctx.stroke();
    for (const x of [0,w/2-2,w-4]) rect(x,0,4,h,"#47534e");
    rect(0,0,w,5,"#78857c"); rect(0,h-6,w,6,"#424c47");
    rect(w/2+4,52,3,9,"#c9c3a8");
  });
  const shopWindow = tile(196,280,58,100,(w,h) => {
    rect(0,0,w,h,"#414f49"); rect(2,3,w-4,h-6,"#78918a");
    ctx.fillStyle="#9aaea0"; ctx.beginPath(); ctx.moveTo(2,6);
    ctx.lineTo(34,6); ctx.lineTo(2,58); ctx.fill();
    rect(2,71,54,23,"#596b5f");
    for (const [x,y,bw,bh,col] of [[5,63,7,8,"#caa879"],[14,58,8,13,"#b58d69"],[25,65,6,6,"#c6bc91"],[39,59,10,12,"#b6a687"]])
      rect(x,y,bw,bh,col);
    rect(2,72,54,3,"#d1bea0"); rect(2,18,54,3,"#465c54");
    rect(18,3,2,94,"#465c54"); rect(38,3,2,94,"#465c54");
  });
  const atlas = new T.CanvasTexture(canvas); atlas.colorSpace = T.SRGBColorSpace; atlas.anisotropy = 4;
  return { atlas, blades, yieldFace, drain, shopSigns, shutter, gate, shopWindow };
}

// Each layer shares one indexed mesh. The sidewalk also fills the corners
// where streets meet; the higher asphalt cuts through it in both directions.
export function buildCityStreets(add, mats, path, obstacle, buildings, parkingBays, spot) {
  const quadBatch = () => ({ pos: [], ix: [], uv: [] });
  const surface = quadBatch(), walk = quadBatch(), paint = quadBatch(), boards = quadBatch(), posts = quadBatch();
  function quad(batch, a, b, c, d) {
    const base = batch.pos.length / 3;
    batch.pos.push(...a, ...b, ...c, ...d);
    batch.ix.push(base, base+1, base+2, base, base+2, base+3);
  }
  function paving(batch, x0, z0, x1, z1, y) {
    quad(batch,[x0,y,z0],[x0,y,z1],[x1,y,z1],[x1,y,z0]);
  }
  function finish(batch, mat, name) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(batch.pos, 3));
    if (batch.uv.length) g.setAttribute("uv",new T.Float32BufferAttribute(batch.uv, 2));
    g.setIndex(batch.ix); g.computeVertexNormals();
    g.setAttribute("normal", new T.Int8BufferAttribute(Int8Array.from(g.attributes.normal.array, n => Math.round(n*127)), 3, true));
    add(g, mat).name = name;
  }
  for (const s of streets) {
    paving(walk, s.left-2.1, s.top-2.1, s.right+2.1, s.bottom+2.1, .068);
    for (const [x0, z0, x1, z1] of minus([s.left, s.top, s.right, s.bottom], cuts.map(square))) paving(surface, x0, z0, x1, z1, .078);
  }
  // The rounded corners: a fan from the corner to the arc, facing up.
  for (const { poly, tris } of fans) for (const [i, j, k] of tris) {
    const base = surface.pos.length / 3, [c, a, b] = [poly[i], poly[j], poly[k]];
    surface.pos.push(c[0], .078, c[1], a[0], .078, a[1], b[0], .078, b[1]);
    const up = (a[0] - c[0]) * (b[1] - c[1]) - (a[1] - c[1]) * (b[0] - c[0]) < 0;   // counter-clockwise seen from above
    surface.ix.push(base, up ? base + 1 : base + 2, up ? base + 2 : base + 1);
  }

  // An edge line along each kerb, round each
  // rounded corner, and meeting the through road's own line where a corner's curve meets it.
  const gate = path.nearest(...ROUTE.terrain.cityGate).s;
  const tarmac = (x, z) => { if (onCityStreet(x, z)) return true; const q = path.sample(cityStation(path, z, 0, gate));
    return Math.abs((x - q.x) * -q.tz + (z - q.z) * q.tx) < MAIN; };
  for (const s of streets) for (const side of [-1, 1]) {
    const len = s.horizontal ? s.x1 - s.x0 : s.z1 - s.z0;
    const at = (t, d) => s.horizontal ? [s.x0 + t, s.z0 + side * d] : [s.x0 + side * d, s.z0 + t];
    // From end to end of its asphalt (it stopped at the centre of the lane it ends at).
    const t0 = s.horizontal ? s.left - s.x0 : s.top - s.z0, t1 = len + (s.horizontal ? s.right - s.x1 : s.bottom - s.z1);
    const ends = [];
    for (const f of fans) for (const angle of [f.a0, f.a0 + f.da]) {
      const x = f.ox + f.R * Math.cos(angle) - s.x0, z = f.oz + f.R * Math.sin(angle) - s.z0;
      if (Math.abs((s.horizontal ? z : x) - side * s.r) < .001) ends.push(s.horizontal ? x : z);
    }
    const snap = t => ends.find(e => Math.abs(t-e)<.6) ?? t;
    const bare = (t) => !tarmac(...at(t, s.r - .0001));   // no kerb here: round an outer curve, or past the end
    const open = (t) => bare(t) || tarmac(...at(t, s.r + .0001));   // or the kerb opens: a junction or a corner
    let from = open(t0 + .01) ? null : t0 + .2;
    for (let t = t0 + .5; t <= t1 + 1e-6; t += .5) {
      const tt = Math.min(t, t1);
      if ((from === null) === open(tt)) continue;
      let lo = tt - .5, hi = tt;   // the edge, to a centimetre
      for (let k = 0; k < 6; k++) { const mid = (lo + hi) / 2; if (open(mid) === open(lo)) lo = mid; else hi = mid; }
      if (from === null) from = hi + (bare(lo) ? .2 : 0); else { line(from, lo - (bare(hi) ? .2 : 0)); from = null; }
    }
    if (from !== null) line(from, t1 - (s.east?0:.2));
    function line(a, b) {
      a = snap(a); b = snap(b);
      if (b - a < .3) return;
      const [x0, z0] = at(a, s.r - .35), [x1, z1] = at(b, s.r - .2);
      paving(paint, Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), .101);
    }
  }
  for (const { R, ox, oz, a0, da, outer } of fans) for (let i = 0; i < STEPS; i++) {
    const p = (r, k) => { const a = a0 + da * k / STEPS; return [ox + r * Math.cos(a), .101, oz + r * Math.sin(a)]; };
    const [r0, r1] = outer ? [R - .35, R - .2] : [R + .2, R + .35];   // on the road's side of the curve
    const quadUp = [p(r0, i), p(r1, i), p(r1, i + 1), p(r0, i + 1)];
    quad(paint, ...(da > 0 ? quadUp.reverse() : quadUp));
  }

  const art = streetAtlas();
  function uv([u0,v0,u1,v1]) { boards.uv.push(u0,v0,u1,v0,u1,v1,u0,v1); }
  function plaque(x,z,angle,w,h,y,tile) {
    const dx=Math.cos(angle)*w/2, dz=-Math.sin(angle)*w/2;
    quad(boards,[x-dx,y-h/2,z-dz],[x+dx,y-h/2,z+dz],[x+dx,y+h/2,z+dz],[x-dx,y+h/2,z-dz]);
    uv(tile);
  }
  const cityStart = path.nearest(...ROUTE.terrain.cityGate).s;
  for (const b of buildings) {
    // Loading doors use the side nearest the bridge road, or the rear if
    // that side already has shop glazing.
    const road = path.sample(cityStation(path,b.z,0,cityStart));
    const side = b.front === 1 ? -1 : b.front === 3 ? 1 : Math.sign(road.x-b.x) || 1;
    const angle = b.yaw + side*Math.PI/2, dx = Math.sin(angle), dz = Math.cos(angle);
    const x = b.x + (b.w/2+.12)*dx, z = b.z + (b.w/2+.12)*dz;
    const iron = b.style % 2 === 1, doorWidth = iron ? 3.2 : 4.2;
    const offset = Math.min(b.d*.19, (b.d-doorWidth)/2-.2);
    plaque(x+offset*dz, z-offset*dx, angle, doorWidth, 2.62, 1.35, iron ? art.gate : art.shutter);
    if (b.d > 12 && b.style < 2) {
      plaque(x-offset*dz, z+offset*dx, angle, 2.1, 1.27, 1.72, art.shopWindow);
    }
    if (b.front == null || b.z >= 1400) continue;
    const yaw = b.yaw + b.front*Math.PI/2, sn = Math.sin(yaw), cs = Math.cos(yaw);
    const end = b.front % 2 === 0, span = .80 * (end ? b.w : b.d), depth = (end ? b.d : b.w)/2;
    const glazing = depth + .19;
    plaque(b.x + sn*glazing - cs*span*.18, b.z + cs*glazing + sn*span*.18,
      yaw, span*.54, 1.65, 1.48, art.shopWindow);
    if (b.style !== 3) plaque(b.x+sn*(depth+.27), b.z+cs*(depth+.27), yaw,
      Math.min(4.6,span), .51, 3.6, art.shopSigns[b.style]);
  }
  // Parallel bays open onto the bridge road. Use the same station and side as
  // the parked car so curved sections keep the markings aligned with its tyres.
  for (const {start,end,side} of parkingBays) {
    function strip(batch, a, b, inner, outer, y) {
      const left = Math.min(side*inner,side*outer), right = Math.max(side*inner,side*outer);
      const corner = (along,d) => { const p = path.point(along,d); return [p.x,y,p.z]; };
      quad(batch,corner(a,right),corner(b,right),corner(b,left),corner(a,left));
    }
    const stalls = Math.round((end-start)/parking.stall);
    for (let i=0; i<stalls; i++) {
      const a = start + i*parking.stall;
      const b = Math.min(a+parking.stall,end);
      strip(surface,a,b,parking.inner,parking.outer,.077);
      strip(walk,a,b,parking.outer,parking.outer+parking.walk,.13);
      strip(paint,a,a+.11,parking.inner+.25,parking.outer-.13,.101);
    }
    strip(paint,end-.11,end,parking.inner+.25,parking.outer-.13,.101);
    strip(paint,start,end,parking.outer-.35,parking.outer-.2,.101);   // and along its kerb, like any edge
  }
  for (const [i,s] of crossStreets.entries()) {
    // Place one post on each side of the main street at each junction.
    for (const side of [-1,1]) {
      const p = path.sample(cityStation(path, s.z0 - side*(s.r+1.25)));
      const {x, z} = spot(p.x + side*7.5, s.z0 - side*(s.r+1.25));   // off any road it would stand on
      obstacle(x,z,.12);
      const r=.09;
      for (const [ax,az,bx,bz] of [[-r,-r,r,-r],[r,-r,r,r],[r,r,-r,r],[-r,r,-r,-r]])
        quad(posts,[x+ax,0,z+az],[x+ax,3.3,z+az],[x+bx,3.3,z+bz],[x+bx,0,z+bz]);
      for (const angle of [0,Math.PI]) {
        plaque(x,z+Math.cos(angle)*.10,angle,3.0,.70,3.0,art.blades[i]);
      }
      plaque(x+side*.11,z,side*Math.PI/2,.96,.87,2.14,art.yieldFace);
      // The yield line is on the approaching half of the side street.
      const lineX = p.x + side*9.5;
      for (let n=0;n<3;n++) {
        const lineZ=s.z0-side*(.55+n*.95);
        paving(paint,lineX-.14,lineZ-.31,lineX+.14,lineZ+.31,.105);
      }
      // A zebra crossing behind the yield line links the two sidewalks.
      if (i===0 || i===3) for(let n=-3;n<=3;n++) {
        const cx=p.x+side*14, cz=s.z0+n*.91;
        paving(paint,cx-1.25,cz-.24,cx+1.25,cz+.24,.105);
      }
    }
    const mainX = path.sample(cityStation(path,s.z0)).x;
    for (let x=s.x0+11, n=0; x<s.x1-8; x+=12,n++) {
      if (Math.abs(x-mainX)<19 || streets.some(st => !st.horizontal && gap(st,x,s.z0)<5)) continue;
      paving(paint,x-1.5,s.z0-.065,x+1.5,s.z0+.065,.104);
      if (n % 3 === 0) {
        const z = s.z0 + (n % 2 ? 1 : -1)*(s.r-.38);
        paving(boards,x-.57,z-.25,x+.57,z+.25,.102); uv(art.drain);
      }
    }
  }
  paving(surface,-640.15,1626.5,-633.85,1645.5,.078);
  for(const side of [-1,1]){
    const cx=-637+side*3.15;
    const corner=fans.find(f=>Math.abs(f.ox-cx-side*f.R)<.01 && Math.abs(f.oz-1626.5-f.R)<.01);
    const x=cx-side*.275;
    paving(paint,x-.075,1626.5+(corner?.R??0),x+.075,1645.5,.101);
  }
  finish(surface,mats.road,"City side streets");
  finish(walk,new T.MeshLambertMaterial({color:"#c9b8a6"}),"City sidewalks");
  finish(paint,mats.mark,"City crossings");
  finish(posts,new T.MeshLambertMaterial({color:"#3d4a57"}),"Street sign posts");
  finish(boards,new T.MeshLambertMaterial({map:art.atlas,alphaTest:.45}),"Street signs and details");
}
