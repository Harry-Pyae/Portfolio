// Harbor Town's side streets belong to the free drive. The bridge road still
// carries the through traffic. Map x runs east, so x0 < x1 on every street.
import * as T from "../vendor/three-0.186.1/three.module.js";
import { ROUTE } from "./route.js";
import { pictured } from "./roadside.js";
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
street("Salt Yard", -806,1330,-806,1571,6);
// Out to Fairfield, on the open ground west of town. It never meets the bridge road, so no signals or blades.
street("Fairfield Way", -1121, 1330, -806, 1330, 7);
streets.at(-1).quiet = true; streets.at(-1).gates = [-1057, -943];
street("Tower Street", -806, 1571, -348, 1571, 7.4);
street("Orchard Street", -708, 1623, -348, 1623, 7);
street("Harbour Mews", -348, 1495, -348, 1623, 5.6);
street("Station Lane", -564, 1495, -564, 1623, 6);
street("West Lane", -708, 1495, -708, 1623, 5.6);
streets.find(s=>s.name==="Orchard Street").east=true;
// What a street is for decides how it is built:
//   main  asphalt, white lines, tall lamps over the lanes;
//   home  setts from kerb to kerb, no lines, low lanterns, hedges and trees;
//   old   the cobbled lanes behind the quay.
for (const s of streets) s.kind = /^(Net|Ferry) Lane$/.test(s.name) ? "old" : /^(Sail Loft|Lantern Lane|East Steps|Harbour Mews|West Lane)$/.test(s.name) ? "home" : "main";
const asphalt = (s) => s.kind === "main";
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
    cuts.push({ kind: h.kind === v.kind ? h.kind : "main", px, pz, ix: px + sx * 2 * v.r, iz: pz + sz * 2 * h.r, ox: px + sx * OUTER_R, oz: pz + sz * OUTER_R, sx, sz });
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
  const add = (kind, ...a) => { const f = fillet(...a); if (f) fans.push(Object.assign(f, { kind })); };
  for(const side of [-1,1])add("main",-637+side*3.15,1626.5,side,0,0,1,lot);
  // The outside of each L: the asphalt inside OUTER_R of the corner's centre (the road is inside this curve).
  for (const c of cuts) {
    const a0 = Math.atan2(0, -c.sx); let da = Math.atan2(-c.sz, 0) - a0;
    while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    const arc = Array.from({ length: STEPS + 1 }, (_, i) => [c.ox + OUTER_R * Math.cos(a0 + da * i / STEPS), c.oz + OUTER_R * Math.sin(a0 + da * i / STEPS)]);
    fans.push({ ...shaped([[c.ix, c.iz], [c.ix, c.oz], ...arc, [c.ox, c.iz]], OUTER_R, c.ox, c.oz, a0, da), outer: true, kind: c.kind });
  }
  // Street meets street: the kerbs run along x and z.
  for (const h of streets.filter((s) => s.horizontal)) for (const v of streets.filter((s) => !s.horizontal)) {
    if (v.x0 < h.x0 - .01 || v.x0 > h.x1 + .01 || h.z0 < v.z0 - .01 || h.z0 > v.z1 + .01) continue;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      if (sx > 0 ? !h.east && v.x0 >= h.x1 - .01 : v.x0 <= h.x0 + .01) continue;   // the cross street goes on that way
      if (sz > 0 ? h.z0 >= v.z1 - .01 : h.z0 <= v.z0 + .01) continue;   // and so does the lane
      add(h.kind === v.kind ? h.kind : "main", v.x0 + sx * v.r, h.z0 + sz * h.r, sx, 0, 0, sz, lot);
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
const crossStreets = streets.filter(s => s.horizontal && !s.quiet);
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

// How far (x, z) is from the nearest street's kerb; inside is negative.
export const streetGap = (x, z) => { let d = 1e9; for (const s of streets) { const a = Math.max(s.left - x, x - s.right), b = Math.max(s.top - z, z - s.bottom); d = Math.min(d, a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b)); } return d; };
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
  const W = 256, H = 576, SHARP = 3;   // drawn in small units, three pixels to each
  canvas.width = W*SHARP; canvas.height = H*SHARP;
  const ctx = canvas.getContext("2d"); ctx.scale(SHARP,SHARP);
  function tile(x, y, w, h, draw) {
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
    draw(w, h); ctx.restore();
    return [(x+.5)/W, 1-(y+h-.5)/H, (x+w-.5)/W, 1-(y+.5)/H];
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
  const shopSigns = ["CAFE","BIKES","RECORDS","BAKERY","GROCERY","TAILOR"].map((name,i) => tile(i<3?122:2,i<3?221+i*18:514+(i-3)*18,132,17,(w,h) => {
    rect(0,0,w,h,["#9a4a2e","#2f6a66","#3d4a57","#8a5a2c","#4d6b3f","#5b4668"][i]);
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
  // One pane of each shop. 84 x 63 is 2.2 m x 1.65.
  const round = (x,y,r,color,sy=1) => { ctx.fillStyle=color; ctx.beginPath(); ctx.ellipse(x,y,r,r*sy,0,0,Math.PI*2); ctx.fill(); };
  const shelf = (y,color="#8a6547") => { rect(5,y,74,2.4,color); rect(5,y+2.4,74,1.4,"rgba(30,20,14,.35)"); };
  const wares = [
    () => { shelf(27); shelf(46);                                             // bread
      for(let i=0;i<5;i++){ round(13+i*14.5,23.5,6,i%2?"#c98a4b":"#dba765",.62); for(const d of [-2.5,0,2.5]) rect(12.5+i*14.5+d,20.5,.9,4.5,"#f0cf96"); }
      for(let i=0;i<7;i++) round(11+i*10.4,42.6,4,["#b9743c","#e3b878","#a9602f"][i%3],.8);
      rect(52,8,3,11,"#d9a35a"); rect(57,6,3,13,"#c98a4b"); rect(62,9,3,10,"#d9a35a"); },
    () => { for(let r=0;r<2;r++) for(let c=0;c<3;c++){                         // fruit and greens in crates
        const x=6+c*24.5,y=27+r*16; for(let i=0;i<8;i++) round(x+3.4+(i%4)*5,y-1-(i>3?3.6:0),2.9,["#c8493f","#e39a3b","#7f9d4a","#e8c553","#8b4a6a","#5f8a4c"][r*3+c]);
        rect(x,y,22,9,"#a97d50"); rect(x,y+3.8,22,1,"#7c5936"); }
      shelf(16); for(let i=0;i<9;i++) rect(8+i*8,8,4.4,8,["#d9c49a","#a4553f","#6e8f7c"][i%3]); },
    () => { shelf(48); ctx.strokeStyle="#2b2f33"; ctx.lineWidth=1.7;           // a bicycle and clocks
      for(const x of [24,50]){ ctx.beginPath(); ctx.arc(x,38,9,0,7); ctx.stroke(); }
      ctx.strokeStyle="#b5483d"; ctx.lineWidth=2.2; ctx.beginPath(); ctx.moveTo(24,38); ctx.lineTo(31,25); ctx.lineTo(45,25); ctx.lineTo(36,38); ctx.closePath(); ctx.moveTo(45,25); ctx.lineTo(50,38); ctx.moveTo(31,25); ctx.lineTo(29.5,21); ctx.moveTo(45,25); ctx.lineTo(44,19); ctx.lineTo(48,18); ctx.stroke();
      for(const [x,y] of [[68,17],[70,34]]){ round(x,y,6,"#7a5636"); round(x,y,4.6,"#f3e9d2"); rect(x-.4,y-3.4,.9,3.6,"#2b2f33"); rect(x,y-.4,2.8,.9,"#2b2f33"); } },
    () => { shelf(24); for(let i=0;i<6;i++){ round(12+i*12,19.5,4,["#e9e2d0","#7fa39a","#c97f6b"][i%3],.95); rect(8.5+i*12,15,7,1.2,"#6b5a48"); round(17+i*12,19.5,1.7,"#e9e2d0"); }   // teapots and a table
      rect(18,42,48,2.4,"#a5774c"); rect(40.5,44,3,12,"#6b4a30"); round(30,39,3.6,"#f3ecdb",.8); round(54,39,3.6,"#f3ecdb",.8); round(42,36.5,5,"#7fa39a",.95); rect(8,46,8,10,"#7c5936"); rect(68,46,8,10,"#7c5936"); },
    () => { for(let r=0;r<2;r++) for(let c=0;c<5;c++){ const x=6+c*14.8,y=8+r*17; rect(x,y,13,13,["#c1503f","#e2a94a","#3f6f78","#7b4d73","#dfd2b2"][(c+r*2)%5]); round(x+6.5,y+6.5,4.3,"#20201f"); round(x+6.5,y+6.5,1.4,"#e9c87d"); }
      rect(5,44,74,12,"#8a6547"); for(let i=0;i<18;i++) rect(7+i*4,41,2.6,9,["#c1503f","#dfd2b2","#3f6f78","#e2a94a"][i%4]); },
    () => { rect(6,9,72,1.6,"#c9a867");                                        // coats on a rail and a form
      for(let i=0;i<5;i++){ const x=9+i*9.6; ctx.fillStyle=["#7d3f3b","#3d5a6e","#c9a36a","#50634a","#59425f"][i]; ctx.beginPath(); ctx.moveTo(x,14); ctx.lineTo(x+3,11.5); ctx.lineTo(x+5,11.5); ctx.lineTo(x+8,14); ctx.lineTo(x+8.6,41); ctx.lineTo(x-.6,41); ctx.closePath(); ctx.fill(); }
      round(68,22,5.6,"#e5d3b3",1.25); rect(63.6,26,8.8,12,"#e5d3b3"); rect(67,38,2,16,"#6b4a30"); rect(62,53,12,2,"#6b4a30"); shelf(53); },
  ];
  const panes = [3,2,4,0,1,5].map(k => wares[k]).map((goods,i) => tile(i%3*85,384+(i>2?64:0),84,63,(w,h) => {
    const back=ctx.createLinearGradient(0,0,0,h); back.addColorStop(0,"#d8bd8e"); back.addColorStop(1,"#8f7355"); ctx.fillStyle=back; ctx.fillRect(0,0,w,h);
    goods();
    ctx.fillStyle="rgba(214,232,236,.2)"; ctx.beginPath(); ctx.moveTo(12,0); ctx.lineTo(34,0); ctx.lineTo(10,h); ctx.lineTo(-12,h); ctx.fill();
    const wood=["#5b352c","#2c483b","#2f4354","#49395a","#62481f","#284a54"][i];
    rect(0,0,w,3.4,wood); rect(0,h-6,w,6,wood); rect(0,0,2.6,h,wood); rect(w-2.6,0,2.6,h,wood); rect(2.6,h-6,w-5.2,1,"rgba(255,240,210,.35)");
  }));
  const atlas = new T.CanvasTexture(canvas); atlas.colorSpace = T.SRGBColorSpace; atlas.anisotropy = 4;
  return { atlas, blades, yieldFace, drain, shopSigns, shutter, gate, panes };
}

// Each layer shares one indexed mesh. The sidewalk also fills the corners
// where streets meet; the higher asphalt cuts through it in both directions.
export function buildCityStreets(add, mats, path, obstacle, buildings, parkingBays, spot) {
  const quadBatch = () => ({ pos: [], ix: [], uv: [] });
  const setts = { home: quadBatch(), old: quadBatch() }, brick = quadBatch(), tar = (k) => setts[k] || surface;
  const surface = quadBatch(), walk = quadBatch(), paint = quadBatch(), kerb = quadBatch(), boards = quadBatch(), posts = quadBatch();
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
  // A raised granite kerb along every edge line: the pavement used to begin at a change of colour.
  const KERB = .14;
  function kerbstone(x0, z0, x1, z1) {
    const y = KERB;
    paving(kerb, x0, z0, x1, z1, y);
    quad(kerb, [x0,0,z1],[x1,0,z1],[x1,y,z1],[x0,y,z1]); quad(kerb, [x1,0,z0],[x0,0,z0],[x0,y,z0],[x1,y,z0]);
    quad(kerb, [x1,0,z1],[x1,0,z0],[x1,y,z0],[x1,y,z1]); quad(kerb, [x0,0,z0],[x0,0,z1],[x0,y,z1],[x0,y,z0]);
  }
  for (const s of streets) {
    paving(walk, s.left-2.1, s.top-2.1, s.right+2.1, s.bottom+2.1, .068);
    for (const [x0, z0, x1, z1] of minus([s.left, s.top, s.right, s.bottom], cuts.map(square).concat(asphalt(s) ? [] : streets.filter(asphalt).map((m) => [m.left, m.top, m.right, m.bottom])))) paving(tar(s.kind), x0, z0, x1, z1, asphalt(s) ? .078 : .0745);
    // A brick band across the mouth of a homes' street: slow down, people live here.
    if (!asphalt(s)) for (const m of streets.filter((q) => asphalt(q) && q.horizontal !== s.horizontal)) for (const way of [-1, 1]) {
      if (s.horizontal) { const x = way < 0 ? m.left - 9.6 : m.right + 9.6; if (x > s.x0 + 4 && x < s.x1 - 4 && s.z0 > m.top && s.z0 < m.bottom) paving(brick, x - 1.3, s.top + .02, x + 1.3, s.bottom - .02, .09); }
      else { const z = way < 0 ? m.top - 9.6 : m.bottom + 9.6; if (z > s.z0 + 4 && z < s.z1 - 4 && s.x0 > m.left && s.x0 < m.right) paving(brick, s.left + .02, z - 1.3, s.right - .02, z + 1.3, .09); }
    }
  }
  // The rounded corners: a fan from the corner to the arc, facing up.
  for (const { poly, tris, kind } of fans) for (const [i, j, k] of tris) {
    const surface = tar(kind);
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
      if (asphalt(s)) paving(paint, Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), .101);
      const [k0, l0] = at(a, s.r), [k1, l1] = at(b, s.r + .2);
      kerbstone(Math.min(k0, k1), Math.min(l0, l1), Math.max(k0, k1), Math.max(l0, l1));
    }
  }
  for (const { R, ox, oz, a0, da, outer, kind } of fans) for (let i = 0; i < STEPS; i++) {
    const p = (r, k) => { const a = a0 + da * k / STEPS; return [ox + r * Math.cos(a), .101, oz + r * Math.sin(a)]; };
    const [r0, r1] = outer ? [R - .35, R - .2] : [R + .2, R + .35];   // on the road's side of the curve
    const quadUp = [p(r0, i), p(r1, i), p(r1, i + 1), p(r0, i + 1)];
    if (!setts[kind]) quad(paint, ...(da > 0 ? quadUp.reverse() : quadUp));
    const up = (q, y) => [q[0], y, q[2]], k0 = outer ? R : R - .2, k1 = outer ? R + .2 : R;
    const top = [p(k0, i), p(k1, i), p(k1, i + 1), p(k0, i + 1)].map((q) => up(q, KERB));
    quad(kerb, ...(da > 0 ? top.reverse() : top));
    const face = [up(p(R, i), 0), up(p(R, i + 1), 0), up(p(R, i + 1), KERB), up(p(R, i), KERB)];
    quad(kerb, ...((da > 0) === outer ? face : face.reverse()));
  }

  const art = streetAtlas();
  function uv([u0,v0,u1,v1]) { boards.uv.push(u0,v0,u1,v0,u1,v1,u0,v1); }
  function plaque(x,z,angle,w,h,y,tile) {
    const dx=Math.cos(angle)*w/2, dz=-Math.sin(angle)*w/2;
    quad(boards,[x-dx,y-h/2,z-dz],[x+dx,y-h/2,z+dz],[x+dx,y+h/2,z+dz],[x-dx,y+h/2,z-dz]);
    uv(tile);
  }
  const cityStart = path.nearest(...ROUTE.terrain.cityGate).s, spill = [];
  for (const [n,b] of buildings.entries()) {
    const shop = n % 6;   // neighbours in the list are neighbours in the street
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
      plaque(x-offset*dz, z+offset*dx, angle, 2.1, 1.27, 1.72, art.panes[shop]);
    }
    if (b.front == null) continue;
    const yaw = b.yaw + b.front*Math.PI/2, sn = Math.sin(yaw), cs = Math.cos(yaw);
    const end = b.front % 2 === 0, span = .80 * (end ? b.w : b.d), depth = (end ? b.d : b.w)/2;
    const glazing = depth + .19;
    // Left of the middle; clear of the door where the middle is an entrance.
    const width = b.entry ? span*.47-1.6 : span*.54, middle = b.entry ? -1.6-width/2 : -span*.18;
    spill.push([b.x+sn*(depth+.2)+cs*middle, b.z+cs*(depth+.2)-sn*middle, sn, cs, width/2]);
    const count = Math.max(1,Math.round(width/2.2)), pane = art.panes[shop];
    for (let i=0;i<count;i++) {
      const along = middle + width*((i+.5)/count-.5);
      plaque(b.x+sn*glazing+cs*along, b.z+cs*glazing-sn*along, yaw, width/count, 1.65, 1.48, i%2 ? [pane[2],pane[1],pane[0],pane[3]] : pane);
    }
    const over = b.entry ? middle : 0;
    if (b.style !== 3 || b.entry) plaque(b.x+sn*(depth+.27)+cs*over, b.z+cs*(depth+.27)-sn*over, yaw,
      Math.min(4.6,b.entry ? width : span), b.entry ? .42 : .51, b.entry ? 2.62 : 3.6, art.shopSigns[shop]);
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
      if (asphalt(s)) paving(paint,x-1.5,s.z0-.065,x+1.5,s.z0+.065,.104);
      if (n % 3 === 0) {
        const z = s.z0 + (n % 2 ? 1 : -1)*(s.r-.38);
        paving(boards,x-.57,z-.25,x+.57,z+.25,.102); uv(art.drain);
      }
    }
  }
  for (const s of streets.filter(q => q.quiet)) for (let x=s.x0+6; x<s.x1-9; x+=8) paving(paint,x-1.5,s.z0-.065,x+1.5,s.z0+.065,.104);
  paving(surface,-640.15,1626.5,-633.85,1645.5,.078);
  for(const side of [-1,1]){
    const cx=-637+side*3.15;
    const corner=fans.find(f=>Math.abs(f.ox-cx-side*f.R)<.01 && Math.abs(f.oz-1626.5-f.R)<.01);
    const x=cx-side*.275;
    paving(paint,x-.075,1626.5+(corner?.R??0),x+.075,1645.5,.101);
  }
  finish(surface,mats.road,"City side streets");
  for (let i=0;i<walk.pos.length;i+=3) walk.uv.push(walk.pos[i],walk.pos[i+2]);
  const slabs = pictured(new T.MeshLambertMaterial(),new URL("./ground/city-slabs.webp",import.meta.url).href,2.4), granite = new T.MeshLambertMaterial();
  finish(walk,slabs,"City sidewalks");
  const metres = (b) => { for (let i=0;i<b.pos.length;i+=3) b.uv.push(b.pos[i],b.pos[i+2]); return b; };
  const ground = (name, size) => pictured(new T.MeshLambertMaterial(),new URL(`./ground/${name}.webp`,import.meta.url).href,size);
  const homes = ground("setts",2.6), cobble = ground("cobbles",2.8), bricks = ground("setts",1.3);
  finish(metres(setts.home),homes,"Homes' streets"); finish(metres(setts.old),cobble,"Cobbled lanes"); finish(metres(brick),bricks,"Brick bands");
  finish(kerb,granite,"City kerbs");
  // The windows' light on the pavement: a soft warm patch before each shop, only after dark.
  const pool = {pos:[],col:[],ix:[]};
  for (const [x,z,sn,cs,half] of spill) {
    const base = pool.pos.length/3;
    for (const [out,k] of [[0,1],[1.1,.42],[3,0]]) for (const [u,e] of [[-half-1.2,0],[-half*.8,1],[half*.8,1],[half+1.2,0]]) {
      pool.pos.push(x+sn*out+cs*u,.15,z+cs*out-sn*u); pool.col.push(.42*k*e,.27*k*e,.11*k*e);
    }
    for (let r=0;r<2;r++) for (let c=0;c<3;c++) { const a=base+r*4+c; pool.ix.push(a,a+4,a+5,a,a+5,a+1); }
  }
  const glowing = new T.BufferGeometry();
  glowing.setAttribute("position",new T.Float32BufferAttribute(pool.pos,3)); glowing.setAttribute("color",new T.Float32BufferAttribute(pool.col,3)); glowing.setIndex(pool.ix);
  glowing.computeVertexNormals();
  const pools = add(glowing,new T.MeshBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false}));
  pools.name = "Shop light"; pools.receiveShadow = false;
  finish(paint,mats.mark,"City crossings");
  finish(posts,new T.MeshLambertMaterial({color:"#3d4a57"}),"Street sign posts");
  // After dark the shop windows are lit from inside: only the panes' part of the sheet glows.
  const lit = {value:0}, signs = new T.MeshLambertMaterial({map:art.atlas,alphaTest:.45});
  signs.onBeforeCompile = (sh) => {
    sh.uniforms.lit = lit;
    sh.fragmentShader = "uniform float lit;\n"+sh.fragmentShader.replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb*vec3(1.,.8,.52)*lit*step(${(1-511.5/576).toFixed(4)},vMapUv.y)*step(vMapUv.y,${(1-384/576).toFixed(4)});`);
  };
  finish(boards,signs,"Street signs and details");
  const night = new T.Color("#414e65"), stone = new T.Color("#5d6880"), dim = new T.Color("#2b3a48");
  return { paint(m) {
    lit.value = T.MathUtils.smoothstep(m,.1,.8); pools.visible = lit.value > .01; pools.material.opacity = lit.value;
    slabs.color.set("#dccbb8").lerp(night,m); homes.color.set("#b9a88f").lerp(dim,m); cobble.color.set("#8f9a9c").lerp(dim,m); bricks.color.set("#b5654a").lerp(dim,m*.8); granite.color.set("#b9b4ab").lerp(stone,m);
  } };
}
