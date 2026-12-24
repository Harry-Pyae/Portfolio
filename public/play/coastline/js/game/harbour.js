/*
  THE HARBOUR, AND THE SHORE BELOW THE LIGHTHOUSE.

  The town's south-west corner, where the last street meets the sea, is a
  paved quay: a dressed-stone quay wall with a wet bottom course, coping, an
  iron ladder, bollards and lamps, a stone breakwater round a small basin
  with a green light on its end, three moored fishing boats bobbing on
  sagging ropes, crates, lobster pots and a net on its rack, a grill with a
  striped awning and tables under strings of bulbs, and a chips kiosk.

  The basin mirrors the harbour: a second camera under the water plane
  (Lengyel's oblique near plane clips what is below it) renders only the
  things on layer 6 (the walls, boats, lamps, bulbs) into a 512 px target,
  which an overlay samples with a little ripple and a fresnel term. It runs
  only when the basin is in view and near, and not at the lowest tier.

  The plan is drawn in the original coordinates and mirrored by
  `mirror` (-1: this map's sea lies to the east of its town): the group
  is scaled, obstacles and the queries below flip x for it.

  The shore: three seals on the skerry (a honk within 200 m and they lift
  their heads; one slides in, surfaces 6 m out and climbs back after 20 s),
  six crabs in a shingle cove at the foot of the sea wall (they hide under
  the rocks while a car is stopped near and come out once it has gone), and
  a keeper's window high on the tower, lit at night, a shape crossing it.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";
import { mergeGeometries } from "../vendor/three-0.186.1/addons/utils/BufferGeometryUtils.js";
import { strand, bulbMesh, twinkle } from "./bulbs.js";
import { fishing } from "./fishing.js";
import { createRipples, ringMesh } from "./ripples.js";
import { avoidBox, avoidPost } from "./walks.js";

// The sea's edge here (plan coordinates; mirrored onto the map).
export const shoreX = (z) => z <= 1700 ? 284 + 16 * (z - 1560) / 140 : 300 + .2 * (z - 1700);
// The quay: a strip from the end of the last street down to the breakwater,
// wider at the south end where the grill stands. Plan coordinates.
export const ROW = { z0: 1618, z1: 1742 };
const LAND = [[shoreX(ROW.z1), ROW.z1], [350, ROW.z1], [350, 1696], [323, 1696], [323, 1625.5], [348, 1625.5], [348, ROW.z0], [shoreX(ROW.z0), ROW.z0]];
const inside = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
export const onRow = (x, z, m = 0) => x > shoreX(z) + .4 - m && (inside(LAND, x, z) || (m > 0 && [[m, 0], [-m, 0], [0, m], [0, -m]].some(([a, b]) => inside(LAND, x + a, z + b))));
/** cityBlocks' keep (plan coordinates): no building reaches onto the quay.
    The street's south pavement runs on to the corner (to z 1628.6), so a lot
    there steps back from it, 2.4 m clear as on the street proper. */
const LX = 316.5, LZ = 1623, R = 12;
const BACK = LZ + 3.5 + 2.4;
export const clearOfRow = (b) => {
  const dx = Math.max(0, LX + R - (b.x - b.w/2));
  const back = Math.max(BACK, LZ + R - Math.sqrt(Math.max(0, (R-5)**2-dx*dx)));
  if (b.z > 1623 && b.z - b.d / 2 < back && b.x + b.w / 2 > 323 && b.x - b.w / 2 < 348) {
    const south = b.z + b.d / 2;
    if (south - back < 6) return false;
    Object.assign(b, { z: (south + back) / 2, d: south - back, yaw: 0 }); b.half = Math.hypot(b.w, b.d) / 2;
  }
  const r = b.half * .7; return ![[0, 0], [-r, 0], [r, 0], [0, -r], [0, r]].some(([a, c]) => b.x + a > shoreX(b.z + c) && inside(LAND, b.x + a, b.z + c));
};

const REFLECT = 6;                 // the layer the basin's camera sees
const FACE = .32;                  // the quay's stone face stands this far out from the old bank
const COPE = .22;                  // the coping's top
// The setts: 4.5 cm over the town's ground (.015), which showed through a few mm at a distance; under the sidewalks (.068).
const PAVE = .06, LANE = .079, WALK = .1;     // the lane in: the street's asphalt (.078) carried on, over its end kerb
const C = new T.Color();
const tangent = (z) => { const m = z <= 1700 ? 16 / 140 : .2, l = Math.hypot(m, 1); return [m / l, 1 / l]; };
// A point on the quay: `out` metres seaward of the shore line at z (negative: inland).
const quay = (z, out) => { const [tx, tz] = tangent(z); return [shoreX(z) - tz * out, z + tx * out]; };

function paint(g, colour) {
  g = g.index ? g.toNonIndexed() : g;
  if (g.attributes.uv) g.deleteAttribute("uv");
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { C.set(typeof colour === "function" ? colour(g.attributes.position, i) : colour); a.set([C.r, C.g, C.b], i * 3); }
  g.setAttribute("color", new T.BufferAttribute(a, 3));
  return g;
}
const jitter = (hex, rnd, k = .06) => C.set(hex).offsetHSL(0, 0, (rnd() - .5) * k).getHex();

export function createHarbour({ inshore, world, scene, kitPart, obstacle, water, sky, lights = [], name = "Harbor Grill", skerry, lighthouse, lighthouseAt, roadPoint, sLighthouse, mirror = -1, road, junction }) {
  let seed = 29; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), pick = (a) => a[Math.floor(rnd() * a.length)];
  const group = new T.Group(); group.name = "Harbour"; group.scale.x = mirror; world.add(group);
  const ob = (x, z, r) => obstacle(mirror * x, z, r);   // plan -> map
  const vc = new T.MeshLambertMaterial({ vertexColors: true });
  const flat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const both = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide });   // open shapes: cloth, hulls, the cove
  const lists = { stone: [], wood: [], iron: [], house: [], cloth: [] };
  const box = (list, w, h, d, x, y, z, colour, yaw = 0, rx = 0) => {
    const g = new T.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (yaw) g.rotateY(yaw); g.translate(x, y, z); list.push(paint(g, colour)); return g;
  };
  const cyl = (list, r0, r1, h, x, y, z, colour, seg = 8) => { const g = new T.CylinderGeometry(r0, r1, h, seg); g.translate(x, y, z); list.push(paint(g, colour)); };
  const merged = (list, material, name, cast = true) => {
    const m = new T.Mesh(mergeGeometries(list), material); m.name = name; m.castShadow = cast; m.receiveShadow = true; group.add(m); return m;
  };
  const yawAt = (z) => { const [tx, tz] = tangent(z); return Math.atan2(tx, tz); };

  // ---- the paving: granite setts on one canvas, repeated every 2 m ----
  {
    const cv = document.createElement("canvas"); cv.width = cv.height = 256; const g = cv.getContext("2d");
    g.fillStyle = "#6f6a62"; g.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 16; row++) for (let i = -1; i < 11; i++) {
      const x = i * 25.6 + (row % 2) * 12.8, y = row * 16;
      g.fillStyle = `hsl(${30 + rnd() * 14}, ${6 + rnd() * 8}%, ${50 + rnd() * 12}%)`; g.fillRect(x + 1.2, y + 1.2, 23.2, 13.6);
    }
    const tex = new T.CanvasTexture(cv); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    // One ring: down the quay edge (z0 -> z1), then back up the landward side.
    const pts = [];
    for (let z = ROW.z0; z < ROW.z1; z += 6) pts.push(quay(z, -.2));
    pts.push(quay(ROW.z1, -.2), ...LAND.slice(1, -1));
    const shape = new T.Shape(pts.map(([x, z]) => new T.Vector2(x, -z)));
    const geo = new T.ShapeGeometry(shape); geo.rotateX(-Math.PI / 2); geo.translate(0, PAVE, 0);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, geo.attributes.position.getX(i) / 2, geo.attributes.position.getZ(i) / 2);
    const paving = new T.Mesh(geo, new T.MeshLambertMaterial({ map: tex }));
    paving.name = "Harbour setts"; paving.receiveShadow = true; group.add(paving);
  }

  // ---- the quay wall: dressed stone courses, a coping to sit on, a ladder ----
  const STONE = "#a79d8a", COPING = "#c3baa6";
  for (let k = 0; k < 7; k++) {
    const h = (water + .1) / 7, y = -water - .1 + h * (k + .5);
    for (let s = ROW.z0 - 2 + (k % 2) * .6; s < ROW.z1 + 1;) {
      const len = 1.05 + rnd() * .5, z = s + len / 2, [x, zz] = quay(z, FACE / 2 + rnd() * .025);
      // The lowest course is wet and dark: the line where the water meets the quay.
      box(lists.stone, FACE, h - .045, len - .05, x, y, zz, jitter(k ? STONE : "#5f584c", rnd, .09), yawAt(z));
      s += len;
    }
  }
  for (let s = ROW.z0 - 2; s < ROW.z1 + 1;) {
    const len = 1.4 + rnd() * .5, z = s + len / 2, [x, zz] = quay(z, FACE - .27);
    box(lists.stone, .66, COPE, len - .03, x, COPE / 2, zz, jitter(COPING, rnd, .05), yawAt(z));
    s += len;
  }
  { // An iron ladder down to the water, by the middle boat.
    const z = 1688, [x0, z0] = quay(z, FACE + .1), yaw = yawAt(z);
    for (const side of [-.22, .22]) { const g = new T.CylinderGeometry(.025, .025, water + .9, 6); g.translate(0, -water / 2 + .45, side); g.rotateY(yaw); g.translate(x0, 0, z0); lists.iron.push(paint(g, "#3b4245")); }
    for (let y = -water + .3; y < .2; y += .32) { const g = new T.CylinderGeometry(.018, .018, .44, 5); g.rotateX(Math.PI / 2); g.translate(0, y, 0); g.rotateY(yaw); g.translate(x0, 0, z0); lists.iron.push(paint(g, "#3b4245")); }
  }

  // ---- the breakwater: big blocks on a rubble bank, a green light on its end ----
  const ARM = [quay(ROW.z1, -1.5), [262, ROW.z1], [262, 1694]];
  for (let i = 1; i < ARM.length; i++) {
    const [ax, az] = ARM[i - 1], [bx, bz] = ARM[i], len = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az);
    const cx = (ax + bx) / 2, cz = (az + bz) / 2, ux = (bx - ax) / len, uz = (bz - az) / len;
    box(lists.stone, 4.6, water + .9, len + 4.6 * (i > 1 ? 1 : 0), cx + (i > 1 ? 0 : 0), -water / 2 + .0, cz, "#9a8f7c", yaw);
    for (let s = -len / 2; s < len / 2; s += 1.55) {
      box(lists.stone, 4.5, .14, 1.5, cx + ux * (s + .78), .5, cz + uz * (s + .78), jitter("#bdb4a1", rnd, .07), yaw);
      for (const side of [-1, 1]) {
        const g = new T.DodecahedronGeometry(.75 + rnd() * .45, 0); g.scale(1.2, .7, 1);
        g.rotateY(rnd() * 6); g.translate(cx + ux * s - uz * side * (2.6 + rnd() * .6), -water + .2 + rnd() * .9, cz + uz * s + ux * side * (2.6 + rnd() * .6));
        lists.stone.push(paint(g, jitter("#8f8674", rnd, .12)));
      }
    }
  }
  const lightAt = ARM.at(-1);
  cyl(lists.house, .5, .62, 3.2, lightAt[0], 2.1, lightAt[1], (p, i) => (Math.floor((p.getY(i) + 1.6) / .8) % 2 ? "#f3f1ea" : "#3f8f5a"), 12);
  cyl(lists.iron, .7, .7, .1, lightAt[0], 3.75, lightAt[1], "#2f3437", 12);

  // ---- bollards, lamps, the boats' ropes ----
  const bollards = [];
  for (let z = ROW.z0 + 5; z < ROW.z1 - 2; z += 9.5) bollards.push(quay(z, FACE - .95));
  {
    const g = mergeGeometries([paint(new T.CylinderGeometry(.15, .17, .55, 10).translate(0, .3, 0), "#2c3133"), paint(new T.CylinderGeometry(.21, .15, .1, 10).translate(0, .6, 0), "#2c3133")]);
    const m = new T.InstancedMesh(g, flat, bollards.length), M = new T.Matrix4();
    bollards.forEach(([x, z], i) => { m.setMatrixAt(i, M.makeTranslation(x, .02, z)); ob(x, z, .35); });
    m.castShadow = m.receiveShadow = true; m.name = "Bollards"; group.add(m);
  }
  const lamps = [];
  for (let z = ROW.z0 + 9; z < ROW.z1 - 3; z += 19) {
    const [x, zz] = quay(z, FACE - 1.8); lamps.push([x, zz]); ob(x, zz, .3);
    cyl(lists.iron, .16, .2, .5, x, .27, zz, "#24372f"); cyl(lists.iron, .06, .07, 3.6, x, 2.2, zz, "#24372f");
    box(lists.iron, .08, .08, .7, x - .3, 3.95, zz, "#24372f", Math.PI / 2);
    cyl(lists.iron, .05, .2, .22, x - .62, 4.18, zz, "#24372f", 6);
  }

  // ---- the grill: limewash, slate, a striped awning, its sign ----
  const QK = { x0: 334, x1: 348, z0: 1711, z1: 1731, eave: 3.6, ridge: 6.1 };
  const door = { x: QK.x0 - .6, z: 1721 }, WIN = [QK.z0 + 2.6, QK.z0 + 6.3, QK.z1 - 6.3, QK.z1 - 2.6];
  {
    const { x0, x1, z0, z1, eave, ridge } = QK, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    box(lists.house, w, eave, d, cx, eave / 2, cz, "#f1e4c4");
    box(lists.house, w + .1, .55, d + .1, cx, .275, cz, "#9b9384");                 // the stone plinth
    // The roof: two slopes along z, a ridge, eaves .45 out; gables filled.
    const run = w / 2 + .45, rise = ridge - eave, slope = Math.hypot(run, rise), pitch = Math.atan2(rise, run);
    for (const side of [-1, 1]) {
      const g = new T.BoxGeometry(slope, .16, d + .9); g.rotateZ(side * pitch); g.translate(cx - side * run / 2, eave + rise / 2 + .05, cz);
      lists.house.push(paint(g, (p, i) => (p.getY(i) > eave + rise / 2 + .12 ? "#56606b" : "#4b545e")));
    }
    for (const gz of [z0, z1]) {
      const sh = new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(0, ridge - eave)]);
      const g = new T.ShapeGeometry(sh); if (gz === z0) g.rotateY(Math.PI); g.translate(cx, eave, gz + (gz === z0 ? -.01 : .01));
      lists.house.push(paint(g, "#ebe4d6"));
    }
    box(lists.house, .9, 1.6, .9, x1 - 3, ridge - .2, z0 + 4, "#a2846a");              // chimney
    box(lists.house, 1, .12, 1, x1 - 3, ridge + .65, z0 + 4, "#7e6a58");
    // The front (west): door, four windows with white frames and sills.
    box(lists.house, .12, 2.35, 1.3, x0 - .03, 1.17, door.z, "#ffffff");
    box(lists.house, .1, 2.2, 1.1, x0 - .06, 1.1, door.z, "#5b3b2a");
    for (const z of WIN) {
      box(lists.house, .1, 1.6, 1.55, x0 - .03, 1.85, z, "#ffffff");
      box(lists.house, .26, .08, 1.7, x0 - .1, 1.02, z, "#d9d2c2");
    }
    // The awning: navy and cream stripes, sloping out 2.2 m over the tables' side.
    for (let z = z0 + .3, k = 0; z < z1 - .3; z += .55, k++) {
      const g = new T.BoxGeometry(2.3, .04, .55); g.rotateZ(.32); g.translate(x0 - 1.1, 2.95, z + .275); lists.cloth.push(paint(g, k % 2 ? "#f4ead2" : "#a8452f"));
    }
    ob(cx, cz - 5, 7.4); ob(cx, cz + 5, 7.4);
  }
  const glass = [];
  for (const z of WIN) { const g = new T.PlaneGeometry(1.35, 1.4); g.rotateY(-Math.PI / 2); g.translate(QK.x0 - .09, 1.85, z); glass.push(g); }
  const windows = new T.Mesh(mergeGeometries(glass), new T.MeshLambertMaterial({ color: "#2c3b45", emissive: "#ffc98a", emissiveIntensity: 0 }));
  windows.name = "Grill windows"; group.add(windows);
  // Its sign, on the wall between the awning and the eaves.
  {
    const cv = document.createElement("canvas"); cv.width = 512; cv.height = 64; const g = cv.getContext("2d");
    g.fillStyle = "#a8452f"; g.fillRect(0, 0, 512, 64); g.strokeStyle = "#e8d9b0"; g.lineWidth = 3; g.strokeRect(5, 5, 502, 54);
    g.fillStyle = "#f3e7c6"; g.font = "600 34px Georgia, 'Times New Roman', serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(name, 256, 34, 480);
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
    // On the roof over the door (the awning and the eaves hid it on the wall), and on the north gable, facing the way in.
    const flipU = (g) => { if (mirror < 0) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); } return g; };   // reads the right way round
    const front = flipU(new T.PlaneGeometry(6.4, .8)); front.rotateY(-Math.PI / 2); front.translate(QK.x0 + .3, 4.5, door.z);
    const gable = flipU(new T.PlaneGeometry(5.6, .7)); gable.rotateY(Math.PI); gable.translate((QK.x0 + QK.x1) / 2, 4.45, QK.z0 - .03);
    const sign = new T.Mesh(mergeGeometries([front, gable]), new T.MeshLambertMaterial({ map: tex })); sign.name = "Grill sign"; group.add(sign);
    for (const dz of [-2.4, 2.4]) box(lists.iron, .06, .75, .06, QK.x0 + .36, 3.95, door.z + dz, "#2f3437");   // its two stays
  }

  // ---- three tables on the terrace, a bench each side and a parasol ----
  const TABLES = [door.z - 7.5, door.z, door.z + 7.5].map((z) => ({ x: QK.x0 - 11.5, z })), SEAT = .72;   // a bench's middle from the table's
  for (const t of TABLES) {
    box(lists.wood, .8, .05, 1.8, t.x, .74, t.z, "#a27a52");
    for (const dz of [-.75, .75]) box(lists.wood, .06, .72, .06, t.x, .37, t.z + dz, "#8c6845");
    // A bench each side, close in to the table; on the sea side's they face the grill.
    for (const bx of [-SEAT, SEAT]) {
      box(lists.wood, .32, .05, 1.8, t.x + bx, .45, t.z, "#a27a52");
      for (const dz of [-.75, .75]) box(lists.wood, .05, .44, .05, t.x + bx, .22, t.z + dz, "#8c6845");
    }
    cyl(lists.wood, .03, .03, 2.4, t.x, 1.2, t.z, "#e9e2d2", 6);
    const cloth = new T.ConeGeometry(1.45, .55, 8, 1, true); cloth.translate(t.x, 2.45, t.z);
    lists.cloth.push(paint(cloth, (p, i) => (Math.floor(((Math.atan2(p.getZ(i) - t.z, p.getX(i) - t.x) + Math.PI) / (Math.PI / 4)) + .5) % 2 ? "#f4ead2" : "#a8452f")));
    ob(t.x - .3, t.z, .9);
  }
  // String lights over the terrace: zigzag from the eaves to three posts.
  // Posts between the tables.
  const PX = QK.x0 - 14, POSTS = [[PX, door.z - 11], [PX, door.z - 3.75], [PX, door.z + 3.75], [PX, door.z + 11]];
  for (const [x, z] of POSTS) { cyl(lists.wood, .07, .08, 3.4, x, 1.7, z, "#7c5d40", 6); ob(x, z, .25); }
  const eave = (z) => [QK.x0 - .1, 3.32, z], post = (i) => [POSTS[i][0], 3.3, POSTS[i][1]];
  const hooks = [eave(QK.z0 + .4), post(0), eave(door.z - 3), post(1), eave(door.z + 3), post(2), eave(QK.z1 - .4), post(3)];
  const lit = strand(hooks, { spacing: .62, sag: .05 });
  const bulbs = bulbMesh(T, lit.bulbs, { radius: .05, name: "Terrace bulbs" }); group.add(bulbs);
  const wires = new T.LineSegments(new T.BufferGeometry().setFromPoints(lit.wire.flatMap((p, i) => i ? [new T.Vector3(...lit.wire[i - 1]), new T.Vector3(...p)] : [])), new T.LineBasicMaterial({ color: "#3a3430" }));
  wires.name = "Terrace wires"; group.add(wires);

  // ---- the chips kiosk at the head of the row ----
  const KIOSK = { x: 311, z: 1630.5 }, hatch = { x: 311, z: 1633.6 };
  // Painted boards: a navy dado, cream above (two boxes: a box's corner colours would blend into a gradient).
  box(lists.house, 5.4, .9, 4.2, KIOSK.x, .45, KIOSK.z, "#a8452f");
  // The hatch opens on a kitchen 1.6 m deep: the store behind its back wall, side walls, piers either
  // side of the hatch and a lintel over it.
  const K = KIOSK, kx = (dx) => K.x + dx, kz = (dz) => K.z + dz;
  box(lists.house, 5.36, 1.7, 2.53, K.x, 1.75, kz(-.815), "#f4ead2");
  for (const s of [-1, 1]) {
    box(lists.house, .1, 1.7, 1.63, kx(s * 2.63), 1.75, kz(1.265), "#f4ead2");
    box(lists.house, 1.38, 1.7, .08, kx(s * 1.99), 1.75, kz(2.04), "#f4ead2");
  }
  box(lists.house, 2.6, .55, .08, K.x, 2.325, kz(2.04), "#f4ead2"); box(lists.house, 2.6, .1, .08, K.x, .95, kz(2.04), "#f4ead2");
  for (let k = -2; k <= 2; k++) box(lists.house, .04, 1.7, .04, kx(k * 1.1), 1.75, kz(-2.09), "#d9cfbd");
  box(lists.house, 6.2, .18, 5, K.x, 2.7, kz(.3), "#a8452f");
  box(lists.wood, 2.9, .07, .45, K.x, 1.02, kz(2.3), "#b08a5c");
  // Inside: white tiles, a steel back counter; the fryer under its hood on the left, the chips under a
  // heat lamp, paper cones, the bottles on a shelf, the menu on the wall; vinegar and a till on the hatch.
  box(lists.house, 5.16, 1.65, .02, K.x, 1.73, kz(.46), "#ece7dd"); box(lists.wood, 5.16, .02, 1.6, K.x, .91, kz(1.27), "#9b8f7e");
  box(lists.iron, 4.9, .16, .55, K.x, .98, kz(.75), "#8f969b");
  box(lists.iron, .8, .3, .5, kx(-1), 1.21, kz(.76), "#b9c0c4"); box(lists.iron, .7, .02, .4, kx(-1), 1.37, kz(.76), "#c99a3a");
  for (const dx of [-.25, -.1]) box(lists.iron, .05, .05, .02, kx(-1 + dx), 1.18, kz(1.02), "#2a2d30");
  box(lists.iron, .26, .1, .2, kx(-1.2), 1.36, kz(.74), "#5d6266");   // the second basket, resting
  box(lists.iron, 1, .28, .6, kx(-1), 2.32, kz(.78), "#aab1b5", 0, -.12); box(lists.iron, .22, .3, .22, kx(-1), 2.55, kz(.6), "#9aa1a5");
  box(lists.iron, .7, .1, .45, kx(.6), 1.11, kz(.76), "#b9c0c4");
  for (let n = 0; n < 16; n++) box(lists.wood, .028, .028, .12, kx(.36 + (n % 8) * .065), 1.175, kz(.66 + Math.floor(n / 8) * .16 + (n % 3) * .02), "#e8bd5c", n * .7);
  box(lists.iron, .7, .06, .26, kx(.6), 1.72, kz(.62), "#3a3f44");
  for (let n = 0; n < 3; n++) cyl(lists.cloth, .055, .012, .17, kx(1.25 + n * .14), 1.145, kz(.74), "#f1e3c2", 8);
  box(lists.wood, 1.2, .04, .18, kx(1.6), 1.6, kz(.56), "#b08a5c");
  [["#5a3a22", .2], ["#b3261e", .18], ["#f2ead2", .17], ["#5a3a22", .2], ["#d9a33a", .16]].forEach(([c, h], n) => cyl(lists.cloth, .035, .035, h, kx(1.1 + n * .24), 1.62 + h / 2, kz(.56), c, 8));
  box(lists.house, 1.6, .55, .03, kx(.9), 2.15, kz(.48), "#2b2f2a");
  [.95, .7, 1.1, .6, .85].forEach((w, n) => box(lists.house, w, .028, .006, kx(.2 + w / 2), 2.36 - n * .085, kz(.497), "#efe8d6"));
  for (const s of [-1, 1]) {   // a menu board on each pier, outside
    box(lists.house, .9, 1, .03, kx(s * 1.99), 1.65, kz(2.095), "#2b2f2a");
    [.62, .5, .7, .44, .58, .5].forEach((w, n) => box(lists.house, w, .03, .006, kx(s * 1.99 - .32 + w / 2), 2.02 - n * .13, kz(2.112), n ? "#efe8d6" : "#e8bd5c"));
  }
  box(lists.house, .3, .18, .25, kx(1.05), 1.145, kz(2.25), "#2f3a4a"); box(lists.house, .2, .04, .16, kx(1.05), 1.25, kz(2.27), "#1f2328", 0, -.4);
  for (const [dx, c] of [[-1.05, "#5a3a22"], [-.93, "#b3261e"]]) cyl(lists.cloth, .03, .03, .17, kx(dx), 1.14, kz(2.3), c, 8);
  for (let k = 0; k < 8; k++) box(lists.cloth, .68, .04, .9, KIOSK.x - 2.38 + k * .68, 2.35, KIOSK.z + 2.45, k % 2 ? "#f4ead2" : "#c8463f", 0, .35);
  ob(KIOSK.x, KIOSK.z, 3);

  // ---- what a working quay has lying about: crates, lobster pots, a net on its rack ----
  for (const [z, n] of [[1668, 5], [1684, 4], [1736, 3]]) {
    const [x0, z0] = quay(z, FACE - 3.2), yaw = yawAt(z);
    for (let i = 0; i < n; i++) {
      const lvl = i < 3 ? 0 : 1, a = (i % 3 - 1) * .62 + lvl * .3, [x, zz] = [x0 + Math.cos(yaw) * a, z0 - Math.sin(yaw) * a];
      box(lists.wood, .6, .42, .48, x, .23 + lvl * .43, zz, jitter(i % 2 ? "#8a6a4a" : "#9b7a55", rnd, .08), yaw + (rnd() - .5) * .2);
    }
    for (let i = 0; i < 3; i++) {
      const g = new T.CylinderGeometry(.34, .34, .6, 8, 1, false, 0, Math.PI); g.rotateZ(Math.PI / 2); g.rotateY(yaw + (rnd() - .5) * .3);
      const [x, zz] = quay(z + 2.2 + i * .78, FACE - 3); g.translate(x, .02, zz); lists.iron.push(paint(g, i % 2 ? "#3f5a4e" : "#4a4038"));
    }
  }
  { const z = 1694, [x, zz] = quay(z, FACE - 4.2), yaw = yawAt(z);
    for (const s of [-1.3, 1.3]) cyl(lists.wood, .05, .06, 2.2, x + Math.cos(yaw) * 0, 1.1, zz + s, "#6f553c", 6);
    box(lists.wood, .06, .06, 2.7, x, 2.18, zz, "#6f553c");
    for (let i = 0; i < 9; i++) { const g = new T.PlaneGeometry(.3, 1.9 - Math.sin(i / 8 * Math.PI) * .5); g.translate(0, -.95 + Math.sin(i / 8 * Math.PI) * .25, 0); g.rotateY(Math.PI / 2 + (i % 2 ? .12 : -.12)); g.translate(x, 2.15, zz - 1.2 + i * .3); lists.cloth.push(paint(g, i % 3 ? "#5f7c86" : "#6d8a74")); }
    ob(x, zz, 1.4); }

  // ---- two benches on the quay ----
  // Square to the wall, facing the water.
  const BENCHES = [1712, 1724].map((z) => { const [x, zz] = quay(z, FACE - 2.6); return [x, zz, yawAt(z) - Math.PI / 2]; });
  for (const [x, z, yaw] of BENCHES) { const b = kitPart("Bench"); if (b) { b.position.set(x, PAVE, z); b.rotation.y = yaw; group.add(b); ob(x, z, .9); } }

  // ---- the lane in, its bays, the signs ----
  // The last street (centre z 1623, 7 m) carries on west, round the corner past the kiosk and down the row.
  // [x, z, half width, pavement]: the street's 7 m and its 2.1 m pavements go on to the corner and ease to the
  // row's 5.5 m and 1.6 m round it (not narrowing at once).
  const ease = k => k*k*(3-2*k);
  const MEWS = 345.2 - 6.5;
  const centre = [[344.5,LZ,3.5,2.1,0,-1],[MEWS,LZ,3.5,2.1,0,-1]];
  for (let i=0;i<=32;i++) {
    const f=i/32, a=f*Math.PI/2, k=ease(f), dx=-Math.sin(a), dz=-Math.cos(a);
    centre.push([LX+R+R*dx,LZ+R+R*dz,3.5-.75*k,2.1-.5*k,dx,dz]);
  }
  for (let z=LZ+R+1;z<=ROW.z1-6;z++) centre.push([LX,z,2.75,1.6,-1,0]);
  // Parallel bays on the sea side of the lane, one stretch for each place: the kiosk, the harbour wall, the grill.
  // out: the side they get out on (toward the place).
  const BAYS = [{ z0: 1638, z1: 1650, out: -1 }, { z0: 1686, z1: 1698, out: -1 }, { z0: 1704, z1: 1716, out: 1 }].map((b) => ({ ...b, x0: LX - 2.75 - 2.6, x1: LX - 2.75 }));
  const bayAt = (x,z,yaw) => Math.abs(Math.cos(yaw)) > .94 && BAYS.find(b =>
    Math.abs(mirror*x-(b.x0+b.x1)/2)<.55 && z>b.z0+2.1 && z<b.z1-2.1);
  {
    const pos = [], quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    const edge = (i, sg, out, y) => {
      const [x,z,h,,rx,rz]=centre[i], o=sg*(h+out);
      return [x+rx*o,y,z+rz*o];
    };
    for (let i = 1; i < centre.length; i++) quad(edge(i - 1, -1, 0, LANE), edge(i - 1, 1, 0, LANE), edge(i, 1, 0, LANE), edge(i, -1, 0, LANE));
    // The pavements, a step up from the road: the inland side all the way, the outside to the corner (the row's sea side is the quay).
    const walk = [], wq = (a, b, c, d) => walk.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 1; i < centre.length; i++) for (const sg of [-1, 1]) {
      if (sg > 0 && centre[i-1][1] >= 1629) continue;
      if (sg > 0 && centre[i-1][0] > MEWS) continue;
      const width = j => centre[j][3]*(sg<0 ? 1 : 1-ease(T.MathUtils.clamp((centre[j][1]-1624)/5,0,1)));
      const w0 = width(i-1), w1 = width(i), [a, b, c, d] = [edge(i - 1, sg, 0, WALK), edge(i - 1, sg, w0, WALK), edge(i, sg, w1, WALK), edge(i, sg, 0, WALK)];
      if (sg > 0) wq(a, b, c, d); else wq(a, d, c, b);
    }
    { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(walk, 3)); g.computeVertexNormals(); lists.stone.push(paint(g, "#c3b5a3")); }
    for (const b of BAYS) {
      quad([b.x0,LANE,b.z0],[b.x0,LANE,b.z1],[b.x1,LANE,b.z1],[b.x1,LANE,b.z0]);
      for (const sg of [-1,1]) {
        const start=sg<0?b.z0:b.z1;
        const lip=k=>[b.x0+2.6*ease(k),LANE,start+sg*k*1.65];
        for(let j=0;j<10;j++){
          const p=lip(j/10), q=lip((j+1)/10);
          const a=[b.x1,LANE,p[2]], d=[b.x1,LANE,q[2]];
          if(sg>0)quad(p,q,d,a);else quad(q,p,a,d);
        }
      }
    }
    const end=ROW.z1-6;
    const cap=a=>[LX+2.75*Math.cos(a),LANE,end+2.75*Math.sin(a)];
    for(let j=0;j<32;j++) pos.push(LX,LANE,end,...cap((j+1)*Math.PI/32),...cap(j*Math.PI/32));
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const lane = new T.Mesh(g, road || new T.MeshLambertMaterial({ color: "#5d5a56" })); lane.name = "Harbour lane"; lane.receiveShadow = true; group.add(lane);
    const stripes=[], y=LANE+.013;
    function stripe(a,b,c,d){stripes.push(...a,...b,...c,...a,...c,...d);}
    let run=0;
    for(let i=1;i<centre.length;i++){
      const [ax,az]=centre[i-1], [bx,bz]=centre[i], len=Math.hypot(bx-ax,bz-az);
      for(const side of [-1,1]){
        if(side>0 && ax>MEWS)continue;
        const inner=side>0?-.35:-.2, outer=side>0?-.2:-.35;
        stripe(edge(i-1,side,inner,y),edge(i-1,side,outer,y),edge(i,side,outer,y),edge(i,side,inner,y));
      }
      const point=(s,w)=>[ax+((bx-ax)*(s-run)-(bz-az)*w)/len,y,az+((bz-az)*(s-run)+(bx-ax)*w)/len];
      for(let mark=6+12*Math.floor((run-6)/12);mark<run+len;mark+=12){
        const lo=Math.max(run,mark), hi=Math.min(run+len,mark+3);
        if(hi>lo)stripe(point(lo,-.065),point(lo,.065),point(hi,.065),point(hi,-.065));
      }
      run+=len;
    }
    const tip=(i,r)=>[LX+r*Math.cos(i*Math.PI/32),y,end+r*Math.sin(i*Math.PI/32)];
    for(let i=0;i<32;i++)stripe(tip(i,2.4),tip(i+1,2.4),tip(i+1,2.55),tip(i,2.55));
    const markings=new T.BufferGeometry();
    markings.setAttribute("position",new T.Float32BufferAttribute(stripes,3)); markings.computeVertexNormals();
    lists.stone.push(paint(markings,"#e8e4d8"));
    for (const b of BAYS) {
      box(lists.stone, .11, .012, b.z1 - b.z0, b.x0 + .12, LANE + .007, (b.z0 + b.z1) / 2, "#e8e4d8");
      for (let z = b.z0; z <= b.z1 + .01; z += 6) box(lists.stone, b.x1 - b.x0 - .25, .012, .11, (b.x0 + b.x1) / 2 - .05, LANE + .007, z, "#e8e4d8");
    }
  }
  // The signs share one sheet: the fingerposts (both ways) and the P plates.
  {
    const cv = document.createElement("canvas"); cv.width = 512; cv.height = 512; const g = cv.getContext("2d");
    const plate = (y, h, bg) => { g.fillStyle = bg; g.fillRect(0, y, 512, h); g.strokeStyle = "#f4f1e8"; g.lineWidth = 5; g.strokeRect(8, y + 8, 496, h - 16); };
    const text = (s, x, y, px, align = "center") => { g.fillStyle = "#f4f1e8"; g.font = `700 ${px}px system-ui, sans-serif`; g.textAlign = align; g.textBaseline = "middle"; g.fillText(s, x, y, 470); };
    const row = "The Harbor", qk = name;
    // The map is mirrored: the harbour lies the other way, so the arrows do too.
    plate(0, 128, "#1f5a46"); text(row, 256, 44, 46); text(qk + "  \u2192", 256, 94, 30);
    plate(128, 128, "#1f5a46"); text(row + "  \u2192", 256, 192, 50);
    plate(256, 128, "#1f5a46"); text("\u2190  " + row, 256, 320, 50);
    g.fillStyle = "#1f5a46"; g.fillRect(128, 384, 384, 128); g.strokeStyle = "#f4f1e8"; g.lineWidth = 5; g.strokeRect(136, 392, 368, 112); text(row, 320, 448, 46);   // the back of the street-end board
    g.fillStyle = "#1d4f91"; g.fillRect(0, 384, 128, 128); g.strokeStyle = "#f4f1e8"; g.lineWidth = 5; g.strokeRect(7, 391, 114, 114); text("P", 64, 450, 92);
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    const parts = [], region = (v0, v1, u1 = 1) => [0, 1 - v1 / 512, u1, 1 - v0 / 512];
    const board = (w, h, x, y, z, yaw, [u0, v0, u1, v1]) => {
      const p = new T.PlaneGeometry(w, h), uv = p.attributes.uv; if (mirror < 0) [u0, u1] = [u1, u0];   // the group's mirror would turn the words round
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0);
      p.rotateY(yaw); p.translate(x, y, z); parts.push(p);
    };
    const post = (x, z, h) => { cyl(lists.iron, .05, .06, h, x, h / 2, z, "#2f3437", 6); ob(x, z, .2); };
    // At the end of the street, facing the way in.
    post(343.4, 1617.9, 2.9); board(2.6, .65, 343.47, 2.5, 1618.6, Math.PI / 2, region(0, 128)); board(2.6, .65, 343.33, 2.5, 1618.6, -Math.PI / 2, [.25, 0, 1, .25]);
    // Where the street leaves the main road: a finger pointing west, read both ways.
    if (junction) { const x = junction.x - 10, z = 1618.4; post(x, z, 3); board(2.6, .6, x - 1.25, 2.6, z + .03, 0, region(128, 256)); board(2.6, .6, x - 1.25, 2.6, z - .03, Math.PI, region(256, 384)); box(lists.iron, 2.7, .05, .05, x - 1.25, 2.93, z, "#2f3437"); }
    // A P at the head of each stretch of bays, facing the traffic coming down.
    for (const b of BAYS) { const x = b.x0 - .45, z = b.z0 - .3; post(x, z, 2.3); board(.62, .62, x, 2.05, z - .07, Math.PI, region(384, 512, .25)); board(.62, .62, x, 2.05, z + .07, 0, region(384, 512, .25)); }
    const m = new T.Mesh(mergeGeometries(parts), new T.MeshLambertMaterial({ map: tex })); m.name = "Harbour signs"; group.add(m);
  }

  // ---- regulars: a pair at each of the other tables, the vendor, one on a bench; and people about ----
  // Every limb that moves is a box of one instanced mesh
  // (one draw call for them all), hung from a pivot on its owner ({x, y, z, yaw}) along a direction in
  // the owner's space. The diners eat, sip and talk; the vendor serves; four people come for chips,
  // queue, and stroll down the quay with them.
  const SKIN = ["#efcfae", "#d3a37a", "#8f5f40", "#e2b48c", "#6e4a33"], HAIR = ["#2b2220", "#5a3b26", "#cdb68a", "#1d1a19", "#8d8781", "#6b3a22"];
  const TOPS = ["#7b2f3a", "#355c7d", "#e7dfcf", "#4f6b4a", "#c98a3d", "#2f3e4f", "#9a6fa0"], LEGS = ["#2f3a4a", "#3b3430", "#5a5f66", "#1f2328", "#6b5a45"];
  const heads = [], figures = [], limbs = [], HANG = new T.Vector3(0, -1, 0);
  const limb = (owner, pivot, size, colour, at = 0, dir = HANG) => { const l = { owner, pivot: new T.Vector3(...pivot), dir: dir.clone().normalize(), size, at, colour, show: 1 }; limbs.push(l); return l; };
  // A figure in its own space (facing +z), turned and placed. sit: on a seat .47 high. arms: side, none,
  // dine (upper arms only: the forearms are limbs). Returns its owner record for limbs.
  function figure({ x, z, y = PAVE, yaw, sit = false, arms = "side", upper = false, i = figures.length }) {
    const parts = [], top = TOPS[i % TOPS.length], legs = LEGS[(i * 3) % LEGS.length], skin = SKIN[(i * 2) % SKIN.length];
    const B = (w, h, d, px, py, pz, c, rx = 0) => { const g = new T.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); g.translate(px, py, pz); parts.push(paint(g, c)); };
    const hip = sit ? .52 : .9, sh = hip + .5;
    if (!upper) {
      B(.36, .16, .26, 0, hip, sit ? .04 : 0, legs);
      for (const s of [-1, 1]) {
        if (sit) { B(.15, .14, .44, s * .09, hip, .2, legs); B(.12, .46, .13, s * .09, .26, .42, legs); B(.12, .08, .24, s * .09, .04, .48, "#2a2624"); }
        else { B(.14, .8, .15, s * .09, .44, 0, legs); B(.12, .08, .24, s * .09, .04, .04, "#2a2624"); }
      }
    }
    B(.38, .52, .22, 0, hip + .32, 0, top);
    for (const s of [-1, 1]) {
      if (arms === "dine") B(.09, .3, .1, s * .235, sh - .12, .07, top, -.6);
      else if (arms === "side") { B(.09, .56, .1, s * .235, sh - .26, 0, top); B(.07, .08, .08, s * .235, sh - .58, 0, skin); }
    }
    const g = mergeGeometries(parts); g.rotateY(yaw); g.translate(x, y, z); figures.push(g);
    const head = { x, y: y + sh + .19, z, yaw, skin, hair: HAIR[(i * 5 + 1) % HAIR.length], phase: rnd() * 6, look: i % 2 ? .5 : -.5 };
    heads.push(head);
    return { x, y, z, yaw, top, skin, sh, head };
  }
  const crowd = [];   // where they stand, for the outing's walk (the walkers' entries move with them)
  // The diners: forearms from the elbow, resting on the table, up to the mouth, out as they talk.
  const diners = [], REST = new T.Vector3(0, -.05, 1).normalize();
  for (const t of [TABLES[0], TABLES[2]]) for (const dz of [-.45, .45]) {
    const f = figure({ x: t.x - SEAT, z: t.z + dz, yaw: Math.PI / 2, sit: true, arms: "dine" });
    const arms = [-1, 1].map((s) => [limb(f, [s * .2, .79, .15], [.08, .08, .3], f.top, 0, REST), limb(f, [s * .2, .79, .15], [.07, .07, .09], f.skin, .3, REST)]);
    diners.push({ f, arms, act: "rest", t: 0, dur: 1 + rnd() * 4, hand: 1 });
    cyl(lists.house, .15, .13, .025, t.x - .12, .78, t.z + dz, "#f4f1ea", 12); cyl(lists.house, .04, .035, .1, t.x + .14, .82, t.z + dz * .6, "#e9e2d2", 8);
  }
  // The vendor in the kiosk: body, apron, arms and head all limbs, so he can turn to the fryer, the
  // chips and the hatch. Below the counter, nothing.
  const vendor = { x: KIOSK.x - 1.185, y: PAVE, z: KIOSK.z + 1.55, yaw: Math.PI, t: 0 };
  vendor.body = [limb(vendor, [0, .98, 0], [.36, .26, .16], "#3b3430"), limb(vendor, [0, 1.48, 0], [.38, .22, .52], "#355c7d"), limb(vendor, [0, 1.36, .12], [.34, .02, .48], "#f4f2ec")];
  vendor.arms = [-1, 1].map((s) => [limb(vendor, [s * .235, 1.43, 0], [.09, .1, .52], "#355c7d"), limb(vendor, [s * .235, 1.43, 0], [.07, .08, .09], "#e2b48c", .52)]);
  vendor.cone = limb(vendor, [.235, 1.43, 0], [.17, .1, .22], "#c9a46a", .55); vendor.cone.show = 0;
  vendor.head = { x: vendor.x, y: PAVE + 1.59, z: vendor.z, yaw: vendor.yaw, skin: "#e2b48c", hair: "#5a3b26", phase: 1, look: .12 }; heads.push(vendor.head);
  const basket = new T.Mesh(mergeGeometries([paint(new T.BoxGeometry(.26, .1, .2), "#5d6266"), paint(new T.BoxGeometry(.2, .02, .14).translate(0, .045, 0), "#e8bd5c"), paint(new T.BoxGeometry(.03, .03, .3).translate(0, .05, .24), "#2a2d30")]), flat);
  basket.name = "Fryer basket"; group.add(basket);
  { const [x, z, yaw] = BENCHES[1], [tx, tz] = tangent(1724); figure({ x: x + tx * .35, z: z + tz * .35, y: PAVE - .02, yaw, sit: true }); }
  // People about: round a loop (queue, the hatch, down the quay with their chips, a while by the water,
  // back up). Each stops for whoever is just ahead (the queue makes itself).
  const QH = [hatch.x + .32, hatch.z + .05];   // at the counter, his cone hand opposite theirs
  const LOOP = [
    { to: [hatch.x - 2.9, hatch.z + 1.6] }, { to: [hatch.x - 1.9, hatch.z + 1.5] }, { to: [hatch.x - .9, hatch.z + 1.4] },
    { to: QH, stay: 9, face: Math.PI, serve: true },
    { to: [hatch.x + 1, hatch.z + 3.2] }, { to: quay(1656, FACE - 5) }, { to: quay(1702, FACE - 3.2), stay: 7, face: yawAt(1702) - Math.PI / 2, sea: true },
    { to: quay(1690, FACE - 6.2) }, { to: quay(1648, FACE - 7.6) }
  ];
  const walkers = [0, 1, 2, 3].map((n) => {
    const i = 7 + n * 3, o = { x: 0, y: PAVE, z: 0, yaw: 0, k: 0, wait: 0, phase: rnd() * 6, blocked: 0, carry: false, sh: 1.4 };
    const top = TOPS[(i + 2) % TOPS.length], legs = LEGS[(i * 2 + 1) % LEGS.length], skin = SKIN[(i * 3 + 1) % SKIN.length];
    o.body = [limb(o, [0, .98, 0], [.36, .26, .16], legs), limb(o, [0, 1.48, 0], [.38, .22, .52], top)];
    o.legs = [-1, 1].map((s) => [limb(o, [s * .09, .9, 0], [.14, .15, .8], legs), limb(o, [s * .09, .9, 0], [.12, .24, .08], "#2a2624", .8)]);
    o.arms = [-1, 1].map((s) => [limb(o, [s * .235, 1.43, 0], [.09, .1, .52], top), limb(o, [s * .235, 1.43, 0], [.07, .08, .09], skin, .52)]);
    o.cone = limb(o, [.235, 1.43, 0], [.17, .1, .22], "#c9a46a", .55); o.cone.show = 0;
    o.head = { x: 0, y: 0, z: 0, yaw: 0, skin, hair: HAIR[(i * 5 + 3) % HAIR.length], phase: rnd() * 6, look: .35 }; heads.push(o.head);
    o.c = [0, 0, .45]; crowd.push(o.c);
    // Spread round the loop: one at the hatch, one queuing, two down the quay.
    o.k = [3, 1, 6, 8][n]; const p = LOOP[o.k].to, q = LOOP[(o.k + LOOP.length - 1) % LOOP.length].to, f = [0, 0, .5, .4][n];
    o.x = p[0] + (q[0] - p[0]) * f; o.z = p[1] + (q[1] - p[1]) * f; o.carry = n > 1; o.yaw = Math.atan2(p[0] - q[0], p[1] - q[1]);
    return o;
  });
  const regulars = new T.Mesh(mergeGeometries(figures), flat); regulars.name = "Harbour regulars"; regulars.castShadow = true; group.add(regulars);
  const limbMesh = new T.InstancedMesh(paint(new T.BoxGeometry(1, 1, 1), "#ffffff"), flat, limbs.length);
  limbs.forEach((l, i) => limbMesh.setColorAt(i, C.set(l.colour)));
  limbMesh.name = "People's limbs"; limbMesh.castShadow = true; limbMesh.frustumCulled = false; group.add(limbMesh);
  const headGeo = mergeGeometries([new T.SphereGeometry(.11, 10, 8).scale(.95, 1.08, 1), new T.BoxGeometry(.04, .05, .05).translate(0, -.01, .11)].map((g) => paint(g, "#ffffff")));
  const hairGeo = paint(new T.SphereGeometry(.12, 10, 6, 0, Math.PI * 2, 0, Math.PI * .55).translate(0, .02, -.012), "#ffffff");
  const headMesh = new T.InstancedMesh(headGeo, flat, heads.length), hairMesh = new T.InstancedMesh(hairGeo, flat, heads.length);
  heads.forEach((h, i) => { headMesh.setColorAt(i, C.set(h.skin)); hairMesh.setColorAt(i, C.set(h.hair)); });
  headMesh.name = "Regulars' heads"; hairMesh.name = "Regulars' hair"; headMesh.castShadow = true; group.add(headMesh, hairMesh);
  headMesh.frustumCulled = hairMesh.frustumCulled = false;   // their spheres would be taken before the heads are placed
  const EH = new T.Euler(0, 0, 0, "YXZ");

  // ---- the waiter: white shirt, a long apron; looks after the tables ----
  const waiter = new T.Group(); waiter.name = "Waiter"; group.add(waiter);
  {
    const parts = [], B = (w, h, d, px, py, pz, c, rx = 0) => { const g = new T.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); g.translate(px, py, pz); parts.push(paint(g, c)); };
    B(.36, .16, .26, 0, .9, 0, "#1f2328"); B(.38, .52, .22, 0, 1.22, 0, "#f4f2ec"); B(.36, .62, .02, 0, .86, .125, "#1f2a33");
    B(.09, .56, .1, -.235, 1.16, 0, "#f4f2ec"); B(.07, .08, .08, -.235, .84, 0, "#d3a37a");
    B(.09, .3, .1, .235, 1.28, .07, "#f4f2ec", -.6); B(.08, .08, .3, .21, 1.13, .3, "#f4f2ec"); B(.07, .07, .08, .21, 1.13, .48, "#d3a37a");
    parts.push(paint(new T.SphereGeometry(.11, 10, 8).scale(.95, 1.08, 1).translate(0, 1.6, 0), "#d3a37a"), paint(new T.SphereGeometry(.12, 10, 6, 0, Math.PI * 2, 0, Math.PI * .55).translate(0, 1.62, -.012), "#1d1a19"));
    const body = new T.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), flat); body.castShadow = true; waiter.add(body);
    const leg = mergeGeometries([paint(new T.BoxGeometry(.14, .8, .15).translate(0, -.4, 0), "#1f2328"), paint(new T.BoxGeometry(.12, .08, .24).translate(0, -.8, .04), "#111111")]);
    waiter.legs = new T.InstancedMesh(leg, flat, 2); waiter.legs.castShadow = true; waiter.legs.frustumCulled = false; waiter.add(waiter.legs);
  }
  const HOME = [QK.x0 - 1.1, door.z + 1.5], beside = (t) => [t.x + .1, t.z + 1.3], END = Math.PI;   // at the table's end, facing along it
  const serving = { x: HOME[0], z: HOME[1], yaw: -Math.PI / 2, jobs: [], job: null, wait: 0, phase: 0, idle: 14 };
  const trip = (...steps) => serving.jobs.push(...steps);

  const stone = merged(lists.stone, vc, "Harbour stone");
  merged(lists.iron, flat, "Harbour iron"); merged(lists.wood, flat, "Harbour wood"); merged(lists.house, vc, "Grill"); merged(lists.cloth, both, "Harbour cloth");
  // Lamp glass and the harbour light: lit at night (one material, colour by night).
  const glowGeo = [...lamps.map(([x, z]) => paint(new T.BoxGeometry(.26, .3, .26).translate(x - .62, 3.92, z), "#ffd79a")),
    paint(new T.SphereGeometry(.28, 10, 8).translate(lightAt[0], 4.05, lightAt[1]), "#5dff8a"),
    ...[-1.2, 1.2].map((dz) => paint(new T.BoxGeometry(.18, .3, .18).translate(QK.x0 - .15, 2.35, door.z + dz), "#ffd79a")),
    // the kiosk's strip light and the heat lamp's glow over the chips
    paint(new T.BoxGeometry(1.6, .03, .12).translate(KIOSK.x, 2.58, KIOSK.z + 1.4), "#ffe2ad"), paint(new T.BoxGeometry(.6, .01, .2).translate(KIOSK.x + .6, 1.685, KIOSK.z + .62), "#ffb35c")];
  const glowMat = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const glows = new T.Mesh(mergeGeometries(glowGeo), glowMat); glows.name = "Harbour lamps"; group.add(glows);

  // ---- three fishing boats along the quay ----
  function boat(hull, stripe, cabin) {
    const L = 7.2, st = [[0, .95, 1.05, -.5], [.12, 1.12, 1, -.65], [.35, 1.2, .98, -.72], [.6, 1.12, 1.04, -.66], [.82, .78, 1.16, -.5], [1, .04, 1.36, -.15]];
    const pos = [], col = [], tone = (y) => (y < .12 ? "#8e2d27" : y > .62 && y < .78 ? stripe : hull);
    const sec = (u, b, sh, keel) => [[-b, sh], [-b * .93, .12], [0, keel], [b * .93, .12], [b, sh]].map(([x, y]) => [x, y, (u - .5) * L]);
    const put = (...ps) => { for (const p of ps) { pos.push(...p); C.set(tone(p[1])); col.push(C.r, C.g, C.b); } };
    for (let i = 1; i < st.length; i++) {
      const a = sec(...st[i - 1]), b = sec(...st[i]);
      for (let k = 0; k < 4; k++) { put(a[k], b[k], b[k + 1]); put(a[k], b[k + 1], a[k + 1]); }
    }
    const s0 = sec(...st[0]); put(s0[0], s0[2], s0[1]); put(s0[0], s0[4], s0[2]); put(s0[2], s0[4], s0[3]);
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const parts = [g];
    const deck = new T.BoxGeometry(1.8, .06, L * .7); deck.translate(0, .88, -.4); parts.push(paint(deck, "#b39a76"));
    const house = new T.BoxGeometry(1.5, 1.25, 1.7); house.translate(0, 1.5, -.3); parts.push(paint(house, (p, i) => (p.getY(i) > 1.7 && p.getY(i) < 2 ? "#2b3a44" : cabin)));
    const roof = new T.BoxGeometry(1.7, .1, 1.95); roof.translate(0, 2.17, -.3); parts.push(paint(roof, "#e9e4d8"));
    const mast = new T.CylinderGeometry(.05, .06, 4.4, 6); mast.translate(0, 3.1, 1.2); parts.push(paint(mast, "#d8d2c4"));
    const boom = new T.CylinderGeometry(.035, .035, 2.2, 5); boom.rotateX(Math.PI / 2); boom.translate(0, 2.3, 2.1); parts.push(paint(boom, "#d8d2c4"));
    for (const z of [-2.4, 2.2]) { const t = new T.TorusGeometry(.22, .07, 5, 10); t.rotateY(Math.PI / 2); t.translate(-1.13, .6, z); parts.push(paint(t, "#e8e2d4")); }
    const m = new T.Mesh(mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)).map((p) => { if (p.attributes.uv) p.deleteAttribute("uv"); return p; })), both);
    m.castShadow = true; m.receiveShadow = true; return m;
  }
  const cutter = inshore && fishing(inshore, quay(1677, FACE + 1.78), bollards, water, mirror);
  if (cutter) {
    cutter.mesh.name = "Fishing boat 2";
    cutter.mesh.visible = false;
    group.add(cutter.mesh);
  }
  const BOATS = [[1648, "#2f4a6e", "#f2ede2", "#f2ede2"], [1677, "#f2ede2", "#2f8a86", "#e7c05a"], [1720, "#2e5a43", "#e3b23c", "#f2ede2"]].filter((_, i) => !cutter || i !== 1).map(([z, hull, stripe, cabin], i) => {
    const m = boat(hull, stripe, cabin), [x, zz] = quay(z, FACE + 1.78);
    m.position.set(x, -water, zz); m.rotation.y = yawAt(z) + Math.PI; m.name = "Fishing boat " + (z === 1720 ? 3 : i + 1); group.add(m);
    return { m, y0: -water, phase: i * 2.1 };
  });
  // Ropes: bow and stern to the nearest bollards, sagging.
  {
    const ends = [];
    for (const b of BOATS) {
      b.m.updateMatrixWorld(true);
      for (const lz of [-3, 2.9]) {
        const p = new T.Vector3(-1.05, .95, lz).applyMatrix4(b.m.matrixWorld);
        const near = bollards.reduce((a, q) => (Math.hypot(q[0] - p.x, q[1] - p.z) < Math.hypot(a[0] - p.x, a[1] - p.z) ? q : a));
        const { wire } = strand([[p.x, p.y, p.z], [near[0], .62, near[1]]], { spacing: .35, sag: .08 });
        for (let i = 1; i < wire.length; i++) ends.push(new T.Vector3(...wire[i - 1]), new T.Vector3(...wire[i]));
      }
    }
    const ropes = new T.LineSegments(new T.BufferGeometry().setFromPoints(ends), new T.LineBasicMaterial({ color: "#d9cfb6" }));
    ropes.name = "Mooring ropes"; group.add(ropes);
  }

  // ---- the basin's reflections ----
  const rt = new T.WebGLRenderTarget(512, 512, { colorSpace: T.SRGBColorSpace, internalFormat: "RGBA8" });
  rt.isXRRenderTarget = true;                 // screen colours, like game.js's offscreen frame
  const under = new T.PerspectiveCamera(); under.layers.set(REFLECT);
  const tm = new T.Matrix4(), BIAS = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
  const basinPts = [[238, ROW.z0 - 8], quay(ROW.z0 - 8, FACE - .05), quay(1700, FACE - .05), quay(ROW.z1 + 6, FACE - .05), [238, ROW.z1 + 6]];
  const basinGeo = new T.ShapeGeometry(new T.Shape(basinPts.map(([x, z]) => new T.Vector2(x, -z)))); basinGeo.rotateX(-Math.PI / 2); basinGeo.translate(0, -water + .03, 0);
  const basinMat = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { map: { value: rt.texture }, tm: { value: tm }, time: { value: 0 }, k: { value: 0 } },
    vertexShader: "uniform mat4 tm; varying vec4 vUv; varying vec3 vW; varying vec3 vP; void main() { vP = position; vW = (modelMatrix * vec4(position, 1.0)).xyz; vUv = tm * vec4(vW, 1.0); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }",
    fragmentShader: `uniform sampler2D map; uniform float time; uniform float k; varying vec4 vUv; varying vec3 vW; varying vec3 vP;
      void main() {
        vec2 d = vec2(sin(vW.x * .9 + time * 1.3) + sin(vW.z * 1.7 - time * 1.1), cos(vW.z * 1.1 + time) + sin(vW.x * 1.4 - time * .8)) * .006;
        vec4 r = texture2DProj(map, vec4(vUv.xy + d * vUv.w, vUv.zw));
        vec3 v = normalize(cameraPosition - vW);
        float fres = .3 + .55 * pow(1.0 - clamp(v.y, 0.0, 1.0), 3.0);
        float edge = smoothstep(0.0, 18.0, vP.x - 238.0) * smoothstep(0.0, 6.0, vP.z - ${(ROW.z0 - 8).toFixed(1)}) * smoothstep(0.0, 6.0, ${(ROW.z1 + 6).toFixed(1)} - vP.z);
        gl_FragColor = vec4(r.rgb, fres * k * edge);
      }`
  });
  const basin = new T.Mesh(basinGeo, basinMat); basin.name = "Harbour basin"; basin.renderOrder = 2; group.add(basin);
  const near = new T.Vector3(310 * mirror, 0, 1690);
  let reflecting = false; const frustum = new T.Frustum(), view = new T.Matrix4();
  // on: false at the lowest tier (the basin is then the plain sea).
  function reflect(renderer, camera, on = true) {
    basin.visible = on;
    camera.updateMatrixWorld();
    reflecting = on && camera.position.distanceTo(near) < 320 &&
      frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsObject(basin);
    if (!reflecting) return;
    const y = -water + .03, cp = camera.position;
    under.position.set(cp.x, 2 * y - cp.y, cp.z);
    const ahead = new T.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).add(cp);
    const up = new T.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    under.up.set(up.x, -up.y, up.z); under.lookAt(ahead.x, 2 * y - ahead.y, ahead.z);
    under.projectionMatrix.copy(camera.projectionMatrix); under.updateMatrixWorld();
    under.matrixWorldInverse.copy(under.matrixWorld).invert();
    // Clip what lies under the water (Lengyel's oblique near plane).
    const plane = new T.Plane(new T.Vector3(0, 1, 0), -y).applyMatrix4(under.matrixWorldInverse);
    const cl = new T.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant), e = under.projectionMatrix.elements;
    const q = new T.Vector4((Math.sign(cl.x) + e[8]) / e[0], (Math.sign(cl.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    cl.multiplyScalar(2 / cl.dot(q)); e[2] = cl.x; e[6] = cl.y; e[10] = cl.z + 1 - .003; e[14] = cl.w;
    under.projectionMatrixInverse.copy(under.projectionMatrix).invert();
    tm.copy(BIAS).multiply(under.projectionMatrix).multiply(under.matrixWorldInverse);
    const was = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false; basin.visible = false;
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, under);
    renderer.setRenderTarget(was); renderer.shadowMap.autoUpdate = auto; basin.visible = true;
  }

  // ---- the shore below the lighthouse: seals, the cove, crabs, the keeper's window ----
  const ripples = createRipples(10), rings = ringMesh(T, 10); rings.name = "Shore ripples"; world.add(rings);
  const ray = new T.Raycaster(), DOWN = new T.Vector3(0, -1, 0);
  const groundOn = (obj, x, z) => { if (!obj) return null; obj.updateWorldMatrix(true, true); ray.set(new T.Vector3(x, 40, z), DOWN); const h = ray.intersectObject(obj, true)[0]; return h ? h.point.y : null; };
  const L = lighthouseAt, seals = [];
  {
    const body = mergeGeometries([
      paint(new T.SphereGeometry(.5, 12, 8).scale(.55, .42, 1.55), (p, i) => (p.getY(i) < -.08 ? "#b6ada1" : "#6d6b68")),
      paint(new T.ConeGeometry(.2, .55, 6).rotateX(-Math.PI / 2).scale(1.4, .35, 1).translate(0, -.08, -.95), "#5c5a57"),
      ...[-1, 1].map((s) => paint(new T.BoxGeometry(.32, .05, .16).translate(s * .3, -.17, .35), "#5c5a57"))].map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { if (g.attributes.uv) g.deleteAttribute("uv"); return g; }));
    const head = mergeGeometries([paint(new T.SphereGeometry(.17, 10, 7).scale(1, .9, 1.15), "#6d6b68"), paint(new T.SphereGeometry(.08, 8, 6).scale(1, .8, 1.2).translate(0, -.03, .17), "#4a4846"),
      ...[-1, 1].map((s) => paint(new T.SphereGeometry(.022, 5, 4).translate(s * .07, .04, .14), "#141414"))].map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { if (g.attributes.uv) g.deleteAttribute("uv"); return g; }));
    const bodies = new T.InstancedMesh(body, flat, 3), heads = new T.InstancedMesh(head, flat, 3);
    bodies.name = "Seals"; heads.name = "Seal heads"; bodies.castShadow = heads.castShadow = true; bodies.frustumCulled = heads.frustumCulled = false; world.add(bodies, heads);
    for (const [lx, lz] of [[10.5, 4.2], [12.6, -.6], [10, -5.4]]) {
      const x = L.x + lx, z = L.z + lz, y = groundOn(skerry, x, z) ?? -1.2, out = Math.atan2(lx, lz);
      const sea = [L.x + lx * 1.75, L.z + lz * 1.75];
      seals.push({ x, y, z, yaw: out + Math.PI * .5 + (rnd() - .5) * .6, out, rest: { x, y, z }, sea, lift: 0, swim: -1 });
    }
    seals.bodies = bodies; seals.heads = heads;
  }
  // The cove: a shingle apron at the foot of the sea wall, a few rocks, the crabs on it.
  const crabs = [];
  {
    const parts = [], s0 = sLighthouse - 14, s1 = sLighthouse + 14, rows = 4, cols = 14;
    const P = (u, v) => { const p = roadPoint(s0 + (s1 - s0) * u, 8.6 + 4.6 * v); return [p.x, -water + .32 - .62 * v + Math.sin(u * 17) * .04, p.z]; };
    const pos = [], col = [];
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const q = [P(i / cols, j / rows), P((i + 1) / cols, j / rows), P((i + 1) / cols, (j + 1) / rows), P(i / cols, (j + 1) / rows)];
      for (const t of [[0, 2, 1], [0, 3, 2]]) for (const k of t) { pos.push(...q[k]); C.set(q[k][1] < -water + .02 ? "#8c7f69" : jitter("#c7b796", rnd, .08)); col.push(C.r, C.g, C.b); }
    }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); parts.push(g);
    const rocks = [];
    for (let i = 0; i < 5; i++) {
      const p = roadPoint(s0 + 3 + i * 5.4 + rnd() * 2, 9.6 + rnd() * 2.2), r = .45 + rnd() * .35;
      const rk = new T.DodecahedronGeometry(r, 0); rk.scale(1.3, .6, 1); rk.rotateY(rnd() * 6); rk.translate(p.x, -water + .25, p.z);
      parts.push(paint(rk, jitter("#8a8273", rnd, .1))); rocks.push({ x: p.x, z: p.z, r });
    }
    const cove = new T.Mesh(mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)).map((p) => { if (p.attributes.uv) p.deleteAttribute("uv"); return p; })), flat);
    cove.material = both; cove.name = "Lighthouse cove"; cove.receiveShadow = true; world.add(cove);
    const crabGeo = mergeGeometries([paint(new T.SphereGeometry(.09, 8, 5).scale(1.4, .5, 1), "#c4452f"),
      ...[-1, 1].map((s) => paint(new T.SphereGeometry(.035, 5, 4).scale(1.2, .7, 1).translate(s * .13, .01, .07), "#d65a3e")),
      ...[-1, 1].flatMap((s) => [-.04, 0, .04].map((z) => paint(new T.BoxGeometry(.09, .012, .012).translate(s * .14, -.02, z), "#a83a28")))].map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { if (g.attributes.uv) g.deleteAttribute("uv"); return g; }));
    const im = new T.InstancedMesh(crabGeo, flat, 6); im.name = "Crabs"; world.add(im);
    for (let i = 0; i < 6; i++) {
      const rock = rocks[i % rocks.length], dd = 9.1 + rnd(), p = roadPoint(s0 + 4 + i * 4.3, dd);
      crabs.push({ y0: -water + .32 - .62 * (dd - 8.6) / 4.6 + .05, x: p.x, z: p.z, home: { x: p.x, z: p.z }, hide: { x: rock.x - .25, z: rock.z }, yaw: rnd() * 6, hidden: 0, t: rnd() * 5 });
    }
    crabs.mesh = im; crabs.calm = 99; im.frustumCulled = false;   // its sphere would be taken before they are placed
  }
  // The keeper's window: found on the tower's road side by a ray.
  let keeper = null;
  if (lighthouse) {
    lighthouse.updateMatrixWorld(true);
    ray.set(new T.Vector3(L.x + 30, 10.4, L.z), new T.Vector3(-1, 0, 0));
    const hit = ray.intersectObject(lighthouse, true)[0];
    if (hit) {
      const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld).setY(0).normalize() : new T.Vector3(1, 0, 0);
      const win = new T.Mesh(new T.PlaneGeometry(.42, .62), new T.MeshBasicMaterial({ color: "#2a2f36", toneMapped: false }));
      win.position.copy(hit.point).addScaledVector(n, .03); win.lookAt(win.position.clone().add(n));
      const shade = new T.Mesh(new T.PlaneGeometry(.16, .46), new T.MeshBasicMaterial({ color: "#3a2a1c", toneMapped: false }));
      shade.position.z = .004; shade.visible = false; win.add(shade); win.name = "Keeper's window"; world.add(win);
      keeper = { win, shade, t: 0, next: 20 + rnd() * 30 };
    }
  }

  // In the basin only what stands up out of it or shines: the wall and breakwater, the boats,
  // the grill, the lamps and bulbs (half the cost of reflecting everything; the rest is out of sight).
  group.traverse((o) => { if (/^(Harbour stone|Harbour lamps|Grill$|Fishing boat|Terrace bulbs)/.test(o.name)) o.layers.enable(REFLECT); });
  for (const o of [sky, ...lights]) o?.layers.enable(REFLECT);

  // ---- the frame ----
  const night = { k: -1 }, warm = new T.Color(), cool = new T.Color("#5f5a52"), bulbOn = new T.Color("#ffd9a0"), I = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), S = new T.Vector3(1, 1, 1), V = new T.Vector3();
  let time = 0;
  let feet = null;
  function frame(dt, { clock = .3, tier = 1, mix = 0, car: carNow, still = false, lightsOn = mix, party = null } = {}) {
    feet = party?.map(p => ({x:mirror*p.x,z:p.z}));
    time += still ? 0 : dt;
    cutter?.frame(dt, time, clock, carNow, still, tier, ripples, mix);
    if (Math.abs(lightsOn - night.k) > .01) {
      night.k = lightsOn;
      windows.material.emissiveIntensity = .95 * lightsOn;
      glowMat.color.copy(warm.copy(cool).lerp(new T.Color("#ffffff"), lightsOn));
      bulbs.material.color.copy(cool).lerp(bulbOn, lightsOn);
      if (keeper) keeper.win.material.color.set(lightsOn > .5 ? "#ffc777" : "#2a2f36");
    }
    if (lightsOn > .5 && !still) { /* bulbs breathe a little */ bulbs.material.color.copy(bulbOn).multiplyScalar(.92 + .08 * twinkle(1, time, .4)); }
    basinMat.uniforms.time.value = time; basinMat.uniforms.k.value = .55 + .3 * mix;
    for (const b of BOATS) {
      b.m.position.y = b.y0 + (still ? 0 : .035 * Math.sin(time * 1.1 + b.phase));
      b.m.rotation.z = still ? 0 : .025 * Math.sin(time * .8 + b.phase * 1.7);
    }
    // Seals: heads up for a while after a honk; one goes for a swim.
    for (const [i, s] of seals.entries()) {
      s.lift = Math.max(0, s.lift - dt / 6);
      let bx = s.x, by = s.y, bz = s.z, show = true, head = 0;
      if (s.swim >= 0) {
        s.swim += dt;
        const t = s.swim, [sx, sz] = s.sea;
        if (t < 1.8) { const k = t / 1.8; bx = s.rest.x + (sx - s.rest.x) * k; bz = s.rest.z + (sz - s.rest.z) * k; by = s.rest.y + (-water - .2 - s.rest.y) * k; if (t + dt >= 1.8) ripples.add(sx, -water, sz, { size: 1.4 }); }
        else if (t < 24) {
          show = false; const out = Math.min(1, Math.max(0, (t - 3.5) / 2)) * (t < 19 ? 1 : Math.max(0, 1 - (t - 19) / 3));
          bx = sx + Math.sin(s.out) * 6 * out; bz = sz + Math.cos(s.out) * 6 * out; by = -water - .05 + .03 * Math.sin(t * 2);
          if (t - dt < 3.6 && t >= 3.6) ripples.add(bx, -water, bz, { size: 1 });
        } else if (t < 26.5) { const k = (t - 24) / 2.5; bx = sx + (s.rest.x - sx) * k; bz = sz + (s.rest.z - sz) * k; by = -water - .2 + (s.rest.y + .2 + water) * k; }
        else s.swim = -1;
      }
      head = Math.min(1, s.lift * 3);
      Q.setFromEuler(E.set(0, s.yaw, 0)); V.set(bx, by + .18, bz);
      seals.bodies.setMatrixAt(i, show ? I.compose(V, Q, S) : I.makeScale(0, 0, 0));
      const hx = Math.sin(s.yaw) * .78, hz = Math.cos(s.yaw) * .78;
      Q.setFromEuler(E.set(-.25 - .75 * head, s.yaw, 0));
      seals.heads.setMatrixAt(i, I.compose(V.set(bx + hx * (show ? 1 : 0), by + (show ? .28 + .3 * head : .1), bz + hz * (show ? 1 : 0)), Q, S));
    }
    seals.bodies.instanceMatrix.needsUpdate = seals.heads.instanceMatrix.needsUpdate = true;
    // Crabs: out and about, or under the rocks while a car is stopped near.
    if (carNow) {
      const c = crabs[0].home, nearCar = Math.hypot(carNow.x - c.x, carNow.z - c.z) < 30 && Math.abs(carNow.v ?? 0) < 3;
      crabs.calm = nearCar ? 0 : crabs.calm + dt;
    }
    crabs.forEach((c, i) => {
      c.t += dt;
      const hiding = crabs.calm < 10, to = hiding ? c.hide : { x: c.home.x + Math.sin(c.t * .3 + i) * .5, z: c.home.z + Math.cos(c.t * .23 + i * 2) * .4 };
      const dx = to.x - c.x, dz = to.z - c.z, d = Math.hypot(dx, dz), v = still ? d : Math.min(d, (hiding ? 1.4 : .25) * dt);
      if (d > .01) { c.x += dx / d * v; c.z += dz / d * v; c.yaw = Math.atan2(dx, dz) + Math.PI / 2; }
      c.hidden = Math.max(0, Math.min(1, c.hidden + (hiding && d < .1 ? dt : -dt) * 2));
      Q.setFromEuler(E.set(0, c.yaw, 0));
      crabs.mesh.setMatrixAt(i, I.compose(V.set(c.x, c.y0 - .14 * c.hidden + (still ? 0 : .006 * Math.sin(c.t * 30) * Math.min(1, v * 40)), c.z), Q, S));
    });
    crabs.mesh.instanceMatrix.needsUpdate = true;
    if (keeper && lightsOn > .5 && !still) {
      keeper.t += dt;
      if (keeper.t > keeper.next) { const k = (keeper.t - keeper.next) / 2.6; keeper.shade.visible = k < 1; keeper.shade.position.x = -.3 + .6 * k; keeper.shade.scale.x = Math.max(.01, 1 - Math.max(0, Math.abs(-.3 + .6 * k) - .13) / .08); if (k >= 1) { keeper.t = 0; keeper.next = 25 + rnd() * 35; } }
    } else if (keeper) keeper.shade.visible = false;
    ripples.step(dt); rings.place(ripples);
    folk(dt, still);
  }
  // The regulars look about and back to their company; the waiter goes about.
  function folk(dt, still) {
    stepPeople(dt, still);
    heads.forEach((h, i) => {
      const turn = still ? 0 : h.look * Math.max(0, Math.sin(time * .21 + h.phase)) + .12 * Math.sin(time * .5 + h.phase * 2);
      Q.setFromEuler(EH.set(still ? 0 : .06 * Math.sin(time * .7 + h.phase) + (h.nod || 0), h.yaw + turn, 0)); V.set(h.x, h.y, h.z);
      I.compose(V, Q, S); headMesh.setMatrixAt(i, I); hairMesh.setMatrixAt(i, I);
    });
    headMesh.instanceMatrix.needsUpdate = hairMesh.instanceMatrix.needsUpdate = true;
    stepWaiter(dt, still);
  }
  // The waiter's day: walk to a spot, face the table, stay a moment, do the thing, next.
  function stepWaiter(dt, still) {
    const w = serving;
    if (!w.job && !w.jobs.length && !still && (w.idle -= dt) < 0) { w.idle = 18 + rnd() * 14; const t = TABLES[rnd() < .5 ? 0 : 2]; trip({ to: beside(t), face: END, stay: 3 }, { to: HOME, face: -Math.PI / 2, stay: 0 }); }
    for (let guard = 0; guard < 8; guard++) {
      if (!w.job) { w.job = w.jobs.shift() || null; w.wait = 0; if (!w.job) break; }
      const [tx, tz] = w.job.to, dx = tx - w.x, dz = tz - w.z, d = Math.hypot(dx, dz), step = still ? d : 1.25 * dt;
      if (d > .02) {
        w.x += dx / d * Math.min(d, step); w.z += dz / d * Math.min(d, step); w.phase += Math.min(d, step) * 5.4;
        const want = Math.atan2(dx, dz); w.yaw += Math.atan2(Math.sin(want - w.yaw), Math.cos(want - w.yaw)) * (still ? 1 : 1 - Math.exp(-dt * 10));
        if (!still) break;
      }
      w.yaw = still ? w.job.face : w.yaw + Math.atan2(Math.sin(w.job.face - w.yaw), Math.cos(w.job.face - w.yaw)) * (1 - Math.exp(-dt * 6));
      if (!still && (w.wait += dt) < w.job.stay) break;
      w.job.done?.(); w.job = null;
      if (!still) break;
    }
    const walking = !!w.job && Math.hypot(w.job.to[0] - w.x, w.job.to[1] - w.z) > .02 && !still, swing = walking ? .42 * Math.sin(w.phase) : 0;
    waiter.position.set(w.x, PAVE + (walking ? .015 * Math.abs(Math.cos(w.phase)) : 0), w.z);
    // Standing: his weight from foot to foot and a look about, not a statue.
    const idle = !walking && !still, look = idle ? .14 * Math.sin(time * .37) + .06 * Math.sin(time * 1.1) : 0;
    waiter.rotation.set(0, w.yaw + look, idle ? .018 * Math.sin(time * .9) : 0);
    for (const [i, s] of [[0, 1], [1, -1]]) waiter.legs.setMatrixAt(i, I.compose(V.set(s * .09, .86, 0), Q.setFromEuler(E.set(s * swing, 0, 0)), S));
    waiter.legs.instanceMatrix.needsUpdate = true;
  }

  // Where an arm points: toward a direction (in its owner's space), eased.
  const W1 = new T.Vector3(), W2 = new T.Vector3(), MOUTH = new T.Vector3(), UPY = new T.Vector3(0, 1, 0);
  const aim = (pair, v, k) => { for (const l of pair) l.dir.lerp(v, k).normalize(); };
  // A takeaway bag hangs straight down from the hand, not out along the arm.
  const hang = (item, arm) => { item.pivot.copy(arm.pivot).addScaledVector(arm.dir, .6); item.dir.copy(HANG); item.at = 0; };
  const swing = (a, fwd = 0) => W1.set(0, -Math.cos(a), Math.sin(a) + fwd).normalize();
  function stepPeople(dt, still) {
    const k = still ? 1 : 1 - Math.exp(-dt * 7);
    // Diners: rest, a bite, a sip (the other hand), a word with a hand out.
    for (const dn of diners) {
      if ((dn.t += dt) > dn.dur && !still) { dn.t = 0; dn.act = pick(["rest", "bite", "bite", "sip", "talk", "rest"]); dn.dur = { rest: 1.5 + rnd() * 3, bite: 2.2, sip: 2.6, talk: 2.5 + rnd() * 2 }[dn.act]; dn.hand = dn.act === "sip" ? 0 : 1; }
      const e = still ? 0 : Math.min(1, dn.t / .55, (dn.dur - dn.t) / .55), up = e * e * (3 - 2 * e);
      dn.arms.forEach((pair, h) => {
        const s = h ? 1 : -1;
        if (dn.act === "bite" || dn.act === "sip") { if (h === dn.hand) MOUTH.set(-s * .2, .34, -.05).normalize(); else MOUTH.copy(REST); }
        else if (dn.act === "talk" && h === dn.hand) MOUTH.set(s * .12 + .1 * Math.sin(dn.t * 4.6), .45, .86).normalize();
        else MOUTH.copy(REST);
        aim(pair, W2.copy(REST).lerp(MOUTH, up).normalize(), 1);
      });
      dn.f.head.nod = dn.act === "bite" ? .1 * up : dn.act === "talk" ? .05 * Math.sin(dn.t * 6) : 0;
    }
    stepVendor(dt, still, k);
    // People about.
    for (const o of walkers) {
      const wp = LOOP[o.k], [tx, tz] = wp.to, dx = tx - o.x, dz = tz - o.z, d = Math.hypot(dx, dz);
      let moving = false;
      if (d > .04 && !still) {
        const fx = dx / d, fz = dz / d;
        // Someone just ahead (a walker, or one of them): wait; after a while step round them.
        let ahead = false;
        const check = (px, pz) => { const vx = px - o.x, vz = pz - o.z, a = vx * fx + vz * fz; if (a > 0 && a < .95 && Math.abs(vx * fz - vz * fx) < .45) ahead = true; };
        for (const q of walkers) if (q !== o) check(q.x, q.z);
        if (feet) for (const p of feet) check(p.x, p.z);
        o.blocked = ahead ? o.blocked + dt : 0;
        if (!ahead || o.blocked > 2.5) {
          const side = ahead ? .9 : 0, cx = fx * Math.cos(side) + fz * Math.sin(side), cz = fz * Math.cos(side) - fx * Math.sin(side), step = Math.min(d, 1.15 * dt);
          o.x += cx * step; o.z += cz * step; o.phase += step * 5.4; moving = true;
          const want = Math.atan2(cx, cz); o.yaw += Math.atan2(Math.sin(want - o.yaw), Math.cos(want - o.yaw)) * (1 - Math.exp(-dt * 8));
        }
      } else if (still) { /* reduced motion: they stand where they are */ }
      else {
        if (wp.face !== undefined) o.yaw += Math.atan2(Math.sin(wp.face - o.yaw), Math.cos(wp.face - o.yaw)) * (1 - Math.exp(-dt * 5));
        if ((o.wait += dt) >= (wp.stay || 0)) {
          if (wp.serve) o.carry = true;
          if (wp.sea) o.carry = false;   // eaten, by the water
          o.wait = 0; o.k = (o.k + 1) % LOOP.length;
        }
      }
      const a = moving ? .42 * Math.sin(o.phase) : 0;
      o.legs.forEach((pair, h) => aim(pair, swing(h ? a : -a), 1));
      const taking = wp.serve && !moving && o.wait > 7.9;   // a hand out for the cone
      o.arms.forEach((pair, h) => aim(pair, h && o.carry ? W1.set(0, -.95, .3).normalize() : h && taking ? W1.set(0, -.15, 1).normalize() : swing(h ? -a * .7 : a * .7), h && (o.carry || taking) ? k : 1));
      hang(o.cone, o.arms[1][0]); o.cone.show = o.carry ? 1 : 0;
      o.y = PAVE + (moving ? .018 * Math.abs(Math.cos(o.phase)) : 0);
      o.head.x = o.x; o.head.z = o.z; o.head.y = o.y + 1.59; o.head.yaw = o.yaw; o.head.look = wp.sea && !moving ? .2 : .35;
      o.c[0] = o.x; o.c[1] = o.z;
    }
    // Everyone's limbs, placed.
    if (vendor.basketHeld) basket.position.copy(handAt(vendor, vendor.arms[0], HAND)).add(V.set(0, -.05, -.3)); else basket.position.copy(BASKET);
    limbs.forEach((l, i) => {
      const o = l.owner;
      OM.compose(V.set(o.x, o.y, o.z), Q.setFromAxisAngle(UPY, o.yaw), S);
      LM.compose(W2.copy(l.dir).multiplyScalar(l.at + l.size[2] / 2).add(l.pivot), QL.setFromUnitVectors(Z1, l.dir), SL.set(l.size[0], l.size[1], l.size[2]).multiplyScalar(l.show));
      limbMesh.setMatrixAt(i, OM.multiply(LM));
    });
    limbMesh.instanceMatrix.needsUpdate = true;
  }
  const OM = new T.Matrix4(), LM = new T.Matrix4(), QL = new T.Quaternion(), SL = new T.Vector3(), Z1 = new T.Vector3(0, 0, 1);
  // The vendor's round: between customers he minds the fryer, now and then lifting the basket to shake
  // it. For each customer (their seconds at the hatch): the order taken with a nod, the basket up and
  // shaken, chips scooped into a cone at the tray, the cone out over the counter as they reach for it.
  const SPOT = { fry: [KIOSK.x - 1.185, KIOSK.z + 1.55, Math.PI], tray: [KIOSK.x + .365, KIOSK.z + 1.45, Math.PI], hatch: [KIOSK.x - .15, KIOSK.z + 1.85, 0] };
  const PLAN = [[1.6, "hatch", "order"], [2.3, "fry", "go"], [4.9, "fry", "lift"], [5.5, "tray", "go"], [7, "tray", "scoop"], [7.6, "hatch", "go"], [8.9, "hatch", "hand"]];
  const BASKET = new T.Vector3(KIOSK.x - .95, 1.41, KIOSK.z + .74), HAND = new T.Vector3(), HV = new T.Vector3();
  const atHatch = () => walkers.find((o) => LOOP[o.k].serve && Math.hypot(o.x - QH[0], o.z - QH[1]) < .06);
  // Where the hand at the end of an arm is, in the world; and an arm turned toward a world point.
  const handAt = (o, pair, out) => { const c = Math.cos(o.yaw), s = Math.sin(o.yaw); HV.copy(pair[0].dir).multiplyScalar(.6).add(pair[0].pivot); return out.set(o.x + HV.x * c + HV.z * s, o.y + HV.y, o.z - HV.x * s + HV.z * c); };
  const toward = (o, pair, wx, wy, wz, k) => { const dx = wx - o.x, dz = wz - o.z, c = Math.cos(o.yaw), s = Math.sin(o.yaw); aim(pair, HV.set(dx * c - dz * s, wy - o.y, dx * s + dz * c).sub(pair[0].pivot).normalize(), k); };
  const clamp = T.MathUtils.clamp;
  function stepVendor(dt, still, k) {
    const v = vendor, at = atHatch();
    v.t += dt;
    const t = !still && at ? at.wait : 99, i = PLAN.findIndex((p) => t < p[0]), [end, spot, act] = i < 0 ? [0, "fry", "idle"] : PLAN[i];
    const t0 = i > 0 ? PLAN[i - 1][0] : 0, f = i < 0 ? 0 : clamp((t - t0) / (end - t0), 0, 1), [sx, sz, syaw] = SPOT[spot];
    const dx = sx - v.x, dz = sz - v.z, d = Math.hypot(dx, dz), mv = still ? d : Math.min(d, 1.4 * dt);
    if (d > 1e-4) { v.x += dx / d * mv; v.z += dz / d * mv; }
    v.yaw += Math.atan2(Math.sin(syaw - v.yaw), Math.cos(syaw - v.yaw)) * (still ? 1 : 1 - Math.exp(-dt * 7));
    const [R, L] = v.arms, rest = (pair, y = -.75, z = .66) => aim(pair, W1.set(0, y, z).normalize(), k);
    v.basketHeld = act === "idle" || act === "lift"; v.head.nod = 0;
    if (v.basketHeld) {
      // Held in the oil; a lift and a shake every few seconds, a long one for an order (out of the oil, not over his head).
      const up = still ? 0 : act === "lift" ? .16 * Math.sin(f * Math.PI) : .1 * Math.max(0, Math.sin(v.t * 1.1)) ** 8;
      toward(v, R, BASKET.x, BASKET.y + .05 + up + (up > .04 ? .025 * Math.sin(v.t * 28) : 0), BASKET.z + .3, k); rest(L, -.8, .6);
    } else if (act === "order") { rest(R); rest(L); v.head.nod = .1 * Math.max(0, Math.sin(f * Math.PI * 3)); }
    else if (act === "scoop") { toward(v, R, SPOT.tray[0] + .3, 1.22 + .07 * Math.abs(Math.sin(v.t * 6)), KIOSK.z + .82, k); toward(v, L, SPOT.tray[0] + .05, 1.3, KIOSK.z + .98, k); }
    else if (act === "hand") { rest(R); aim(L, W1.set(0, -.1, 1).normalize(), k); }
    else { rest(R, -.95, .3); if (t > 5.5) rest(L, -.5, .8); else rest(L, -.95, .3); }
    hang(v.cone, L[0]); v.cone.show = !still && t >= 5.5 && t < 8.9 ? 1 : 0;
    Object.assign(v.head, { x: v.x, z: v.z, yaw: v.yaw });
  }
  folk(0, true);   // placed from the start (a paused first frame too)

  // The middle table and the north bench are free. Their neighbours already have guests.
  const [bx,bz,byaw] = BENCHES[0], table = TABLES[1];
  const bench = {x:mirror*bx,z:bz,yaw:mirror*byaw,label:"Watch the boats"};
  const dining = {x:mirror*(table.x-SEAT),z:table.z,yaw:mirror*Math.PI/2,label:"Sit for fish and chips",r:2.1,angle:1.08,pitch:.34};
  const meal = new T.Group(); meal.visible=false; group.add(meal);
  const dishes=[];
  for (const dz of [-.42,.42]) {
    const place = table.z+dz;
    cyl(dishes,.2,.17,.032,table.x,.795,place,"#fff0ce",12);
    box(dishes,.11,.046,.25,table.x-.05,.835,place,"#b9612c");
    for(let i=0;i<4;i++) box(dishes,.021,.034,.13,table.x+.035+i*.027,.83,place,"#f6bd55",i*.16);
  }
  meal.add(new T.Mesh(mergeGeometries(dishes),vc));
  const cone = new T.Group(); cone.visible=false; group.add(cone);
  const snacks=[];
  cyl(snacks,.115,.04,.22,hatch.x,1.25,hatch.z-.2,"#fff0cf",7);
  for(let i=-2;i<=2;i++) box(snacks,.025,.16,.035,hatch.x+i*.032,1.38,hatch.z-.2,"#eeb241");
  cone.add(new T.Mesh(mergeGeometries(snacks),vc));
  const net=quay(1694,FACE-4.2);
  const crates=[1668,1684,1736].map(z=>quay(z,FACE-3.2));
  let order=0;
  function seated(seat) {
    const ticket=++order;
    meal.visible=false;
    if (seat !== dining) return;
    serving.jobs.length=0; serving.job=null;
    trip({to:beside(table),face:END,stay:.45,done:()=>{if (ticket===order) meal.visible=true;}},
      {to:HOME,face:-Math.PI/2,stay:0});
  }
  const walk={
    id:"harbour",name:"Harbor Row",view:Math.PI/2,seats:[bench,dining],
    height:()=>PAVE, seated,
    leave(){seated(null);cone.visible=false;},
    actions:[{x:mirror*hatch.x,z:hatch.z+.65,r:2.2,view:Math.PI,label:()=>cone.visible?"Pick up chips":"Order chips",
      run(){cone.visible=!cone.visible;return cone.visible?"Fresh chips at the hatch.":"Enjoy your chips!";}}],
    // On past the ends of the row; the quay's own edge and the grill's walls still hold.
    roam:true, onPath:(x,z)=>onRow(mirror*x,z),
    bound(out,x,z) { walk.keep(out,x,T.MathUtils.clamp(z,ROW.z0+1.6,ROW.z1-1.2)); },
    clear(out) { if(onRow(mirror*out.x,out.z)) walk.keep(out,out.x,out.z,60); },
    keep(out,x,z,past=0) {
      out.set(mirror*x,0,z);
      avoidBox(out,341,1721,7.5,10.5);
      avoidBox(out,KIOSK.x,KIOSK.z,3.1,2.5);
      for(const [px,pz,yaw] of BENCHES) avoidBox(out,px,pz,1.2,.65,yaw);
      for(const t of TABLES) avoidBox(out,t.x,t.z,SEAT+.5,1.2);
      for(const points of [lamps,bollards,POSTS,crowd]) for(const [px,pz] of points) avoidPost(out,px,pz,.52);
      for(const [px,pz] of crates) {
        avoidBox(out,px,pz,1.35,.64);
        avoidBox(out,px+.45,pz+2.95,.8,1.42);
      }
      avoidBox(out,net[0],net[1],.4,1.65);
      avoidBox(out,mirror*walk.carX,walk.carZ,1.35,2.65,mirror*walk.carYaw);
      out.x=mirror*T.MathUtils.clamp(out.x,shoreX(out.z)+.7,(out.z<1696.5?322:349)+past);
    },
    camera(focus,eye) {
      if(Math.abs(focus.x-mirror*table.x)<2 && Math.abs(focus.z-table.z)<2) eye.y=Math.min(eye.y,2.08);
      for(let i=1;i<=20;i++) {
        const x=mirror*T.MathUtils.lerp(focus.x,eye.x,i/20),z=T.MathUtils.lerp(focus.z,eye.z,i/20);
        if ((x>333.5 && x<348.5 && z>1710.5 && z<1731.5) ||
            (Math.abs(x-KIOSK.x)<2.85 && Math.abs(z-KIOSK.z)<2.2)) {
          eye.lerp(focus,1-(i-1)/20); break;
        }
      }
    }
  };
  return {
    group, reflect, frame, bayAt,
    quayLights:lamps.map(([x,z])=>[mirror*x,z]), fryer:{x:hatch.x*mirror,z:hatch.z},
    bays:BAYS.map(b=>({x:mirror*(b.x0+b.x1)/2,z:(b.z0+b.z1)/2})),
    enter(x,z,yaw) {
      const bay=bayAt(x,z,yaw);
      return bay && Object.assign(walk,{carX:x,carZ:z,carYaw:yaw,dx:mirror*bay.out,dz:0});
    },
    get reflecting() { return reflecting; },
    honk(c) {
      if (Math.hypot(c.x - L.x, c.z - L.z) > 200) return false;
      for (const s of seals) s.lift = 1;
      const s = seals[1]; if (s.swim < 0) s.swim = 0;
      return true;
    },
    stats: () => ({ hatch: ((o) => (o ? +o.wait.toFixed(2) : null))(atHatch()), waiter: { x: +serving.x.toFixed(2), z: +serving.z.toFixed(2), job: serving.job ? serving.jobs.length + 1 : 0 }, seals: seals.map((s) => ({ lift: +s.lift.toFixed(2), swim: +s.swim.toFixed(1) })), crabsHidden: crabs.filter((c) => c.hidden > .9).length, keeper: !!keeper })
  };
}
