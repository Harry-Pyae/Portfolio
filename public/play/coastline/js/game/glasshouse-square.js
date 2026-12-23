/*
  THE SQUARE BEFORE THE GLASSHOUSE, between its two car parks:
    west    a garden: four lawns, a round seat under a tree, flowers
    middle  the walk to the doors, with jets of water out of the paving
    east    a coffee kiosk with tables on a deck, and four stalls
  It is built into the Glasshouse's own mesh; glasshouse.js holds the stop.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";

const PI = Math.PI, WOOD = "#b08a5c", DARK = "#24443f", CREAM = "#f3ece0", BRASS = "#5f8f7e";

export function createSquare({ k, g, person, someone, tree, bench, label, obstacle, inst, set, ticks, pools, bulbs, words, visit, chime, low, MX }) {
  const off = [], seats = [], acts = [], stop = (x, z, r) => { off.push([x, z, r]); obstacle(x, z, r * .8); };
  const petals = ["#e58a9c", "#f0c25a", "#fff3df", "#b79be0", "#d8474c"], leaf = ["#6c9a62", "#5e8a58", "#7fa05f"];
  const bed = (x, z, w, d) => { k.box(x, .24, z, w, .26, d, "#cfc4b0"); k.box(x, .3, z, w - .2, .2, d - .2, "#6b5a45"); const m = Math.round(w * d * 2.4); for (let i = 0; i < m; i++) { const a = x + ((i * .618) % 1 - .5) * (w - .5), b = z + ((i * .387) % 1 - .5) * (d - .4); k.add(new T.IcosahedronGeometry(.16 + .05 * (i % 3), 0).translate(a, .47, b), i % 3 ? leaf[i % 3] : petals[(i * 7) % 5]); if (i % 3 === 1) k.add(new T.IcosahedronGeometry(.09, 0).translate(a, .68, b), petals[(i * 3) % 5]); } };
  const lamp = (x, z) => { k.post(x, 1.7, z, .05, 3.3, DARK); k.box(x, 3.4, z, .5, .06, .5, DARK); g.ball(x, 3.18, z, .19, "#ffe2ae"); obstacle(x, z, .15); pools.push([x, z, 4.5]); };

  /* the garden */
  const GX = MX - 23.5, GZ = 1374.5;
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = GX + a * 7.6, z = GZ + b * 8.4; k.box(x, .13, z, 11.8, .1, 13.2, "#cfc4b0"); k.box(x, .15, z, 11.4, .1, 12.8, "#7d9a55"); for (let i = 0; i < 26; i++) k.add(new T.CircleGeometry(.5 + .3 * (i % 3), 9).rotateX(-PI / 2).translate(x + ((i * .618) % 1 - .5) * 9.6, .204 + i * .0004, z + ((i * .387) % 1 - .5) * 11), i % 2 ? "#87a45c" : "#738f4e");
    for (const [u, v, h] of [[3.6, 3.8, 5.2], [-2.6, 4.6, 4.3]]) { tree(k, x + a * u, z + b * v, h, leaf[(a + b + 3) % 3]); stop(x + a * u, z + b * v, .7); }
    bed(x + a * 1, z - b * 5.6, 5.6, 1.1); stop(x + a * 1, z - b * 5.6, .9); for (const u of [-1.8, 1.8]) stop(x + a + u, z - b * 5.6, .9);
    for (let i = 0; i < 5; i++) k.ball(x + a * 5.2, .5, z - 5 + i * 2.5, .62, leaf[i % 3], .8);
  }
  k.add(new T.CylinderGeometry(4.1, 4.1, .06, 32).translate(GX, .16, GZ), "#d9cdb8"); k.add(new T.CylinderGeometry(1.9, 1.95, .46, 28, 1, true).translate(GX, .36, GZ), WOOD); k.add(new T.RingGeometry(1.15, 2.05, 28).rotateX(-PI / 2).translate(GX, .6, GZ), WOOD); k.add(new T.CylinderGeometry(1.15, 1.15, .5, 24).translate(GX, .42, GZ), "#6b5a45"); tree(k, GX, GZ, 7.2, "#7fa05f"); stop(GX, GZ, 2.2);
  for (let i = 0; i < 12; i++) { const a = i * PI / 6; k.add(new T.IcosahedronGeometry(.16, 0).translate(GX + .95 * Math.cos(a), .75, GZ + .95 * Math.sin(a)), petals[i % 5]); }
  // Benches on its paths, each with its back to a flower bed.
  for (const [x, z, yaw] of [[GX - 7, GZ - 1.05, 0], [GX + 7, GZ + 1.05, PI], [GX + 1.05, GZ - 9, -PI / 2], [GX - 1.05, GZ + 9, PI / 2]]) { bench(x, z, yaw); seats.push([x, z, yaw, words.gardenSeat]); }
  person(k, someone(4, { sit: true, pose: "front" }), GX - 1.5, .19, GZ + .75, -PI * .36); person(k, someone(7, { sit: true, pose: "rest" }), GX + 1.65, .19, GZ + .5, PI * .4); person(k, someone(9, { pose: "front" }), GX + 6.4, .2, GZ - 6.6, 2.2); person(k, someone(12, { pose: "rest" }), GX + 7.3, .2, GZ - 7.2, -.9); off.push([GX + 6.9, GZ - 6.9, 1]);

  /* water out of the paving, in the middle of the walk */
  k.add(new T.CylinderGeometry(3.7, 3.7, .03, 40).translate(MX, .13, 1374), "#b7ab96"); k.add(new T.CylinderGeometry(3.3, 3.3, .03, 40).translate(MX, .14, 1374), "#8fb3bf"); k.add(new T.CylinderGeometry(.9, .9, .03, 24).translate(MX, .15, 1374), "#d9cdb8"); off.push([MX, 1374, 4]);
  const JETS = 9, DROP = low ? 8 : 18, jets = inst(new T.IcosahedronGeometry(.055, 0), new T.MeshBasicMaterial({ color: "#e6f6fb" }), JETS * DROP, "Square water drops", false);
  ticks.push((t, still, here, dt, d) => {
    jets.visible = d < 120; if (!jets.visible) return;
    for (let j = 0; j < JETS; j++) { const a = j * PI / 4, r = j === 8 ? 0 : 2.5, x = MX + r * Math.cos(a), z = 1374 + r * Math.sin(a), top = j === 8 ? 2.6 : 1.1 + .7 * Math.sin((still ? 0 : t * .8) + j * PI / 2);
      for (let i = 0; i < DROP; i++) { const f = ((still ? 0 : t * .85) + i / DROP + j * .13) % 1, w = .16 * f, b = i * 2.4; set(jets, j * DROP + i, x + w * Math.cos(b), .15 + 4 * top * f * (1 - f), z + w * Math.sin(b)); } }
    jets.instanceMatrix.needsUpdate = true;
  });
  for (const s of [-1, 1]) for (const z of [1361.5, 1369, 1379, 1387]) { k.box(MX + s * 5.6, .42, z, 1.3, .62, 1.3, "#a2937c"); tree(k, MX + s * 5.6, z, 4.2, s > 0 ? "#6c9a62" : "#5e8a58"); stop(MX + s * 5.6, z, 1.05); }

  /* the coffee deck */
  const CX = MX + 15, CZ = 1368; k.box(CX, .1, CZ, 15, .14, 15.4, WOOD); for (let i = 0; i < 25; i++) k.box(CX - 7.2 + i * .6, .174, CZ, .03, .006, 15.4, "#8d6745");
  const KZ = CZ - 5.4; k.box(CX, .72, KZ + 1.2, 5, 1.06, .5, "#7a3f2c"); k.box(CX, 1.28, KZ + 1.2, 5.2, .07, .7, CREAM); k.box(CX, 1.7, KZ - 1.2, 5, 3.1, .2, "#7a3f2c"); for (const s of [-1, 1]) { k.box(CX + s * 2.45, .72, KZ, .14, 1.06, 2.4, "#7a3f2c"); for (const z of [-1.15, 1.3]) k.box(CX + s * 2.45, 1.7, KZ + z, .12, 3.1, .12, BRASS); }
  k.box(CX, 3.36, KZ + .2, 5.9, .2, 3.7, CREAM); for (let i = 0; i < 12; i++) k.add(new T.BoxGeometry(.48, .05, 1.2).rotateX(.42).translate(CX - 2.64 + i * .48, 3.05, KZ + 2.4), i % 2 ? CREAM : "#7a3f2c"); k.box(CX, 3.84, KZ + 1.8, 4.4, .74, .14, "#7a3f2c"); label(words.cafe, 4, .56, CX, 3.84, KZ + 1.89, 0);
  k.box(CX - 1.5, 1.56, KZ + 1.05, .8, .5, .42, "#c4cbd1"); k.box(CX - 1.5, 1.42, KZ + 1.27, .5, .06, .1, DARK); for (let i = 0; i < 5; i++) k.post(CX - 1.76 + i * .13, 1.87, KZ + 1.05, .045, .1, "#f4efe6", .055); for (let i = 0; i < 6; i++) k.ball(CX + .2 + i * .3, 1.4, KZ + 1.2, .1, ["#a8683a", "#d9a24e", "#e2a3a9"][i % 3], .7); for (const y of [2, 2.5]) { k.box(CX, y, KZ - 1, 4.6, .05, .3, WOOD); for (let i = 0; i < 12; i++) k.post(CX - 2.1 + i * .38, y + .13, KZ - 1, .07, .2, ["#2f6a5e", "#f4efe6", "#d99a5b", "#b5662f"][(i + y * 2) % 4]); } g.box(CX, 3.2, KZ + .4, 4.4, .05, .4, "#ffe9c2");
  person(k, someone(2, { top: CREAM, apron: "#7a3f2c", badge: true, pose: "desk" }), CX + .9, .17, KZ + .5, 0); person(k, someone(3, { top: CREAM, apron: "#7a3f2c", pose: "desk" }), CX - 1.5, .17, KZ + .35, 0); for (const u of [-2, 0, 2]) stop(CX + u, KZ + .2, 1.75);
  [[-5, .4], [0, 1.6], [5, .4], [-5, 5.2], [0, 6], [5, 5.2]].forEach(([u, v], i) => {
    const x = CX + u, z = CZ + v, c = ["#d9703f", "#f3ece0", "#5e7f8c"][i % 3]; k.add(new T.CylinderGeometry(.48, .48, .05, 18).translate(x, .92, z), CREAM); k.post(x, 1.35, z, .035, 2.4, DARK); k.add(new T.CylinderGeometry(.3, .3, .05, 14).translate(x, .2, z), DARK); for (let q = 0; q < 8; q++) k.add(new T.ConeGeometry(1.45, .55, 1, 1, true, q * PI / 4, PI / 4).translate(x, 2.72, z), q % 2 ? c : "#fbf5e8");
    for (let q = 0; q < 3; q++) { const a = q * PI * 2 / 3 + i, sx = x + .88 * Math.sin(a), sz = z + .88 * Math.cos(a); k.box(sx, .55, sz, .4, .06, .4, WOOD, a); k.box(sx + .19 * Math.sin(a), .85, sz + .19 * Math.cos(a), .4, .55, .05, WOOD, a); for (const [p, r] of [[-.16, -.16], [.16, -.16], [-.16, .16], [.16, .16]]) k.box(sx + p, .35, sz + r, .04, .36, .04, DARK); if ((i * 2 + q) % 4 < 2) { person(k, someone(i * 3 + q + 1, { sit: true, pose: q % 2 ? "front" : "desk" }), sx, .19, sz, a + PI); k.post(x + .28 * Math.sin(a), 1, z + .28 * Math.cos(a), .04, .1, "#fff", .05); } }
    stop(x, z, 1.35);
  });
  for (const u of [-7.3, 7.3]) for (let i = 0; i < 4; i++) { k.box(CX + u, .45, CZ - 3 + i * 3, .6, .55, 1.8, "#7a5f4a"); for (let q = 0; q < 4; q++) k.ball(CX + u, .85, CZ - 3.6 + i * 3 + q * .4, .3, q === i % 4 ? petals[i] : leaf[q % 3]); off.push([CX + u, CZ - 3 + i * 3, .85]); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { k.post(CX + a * 7.3, 2.1, CZ + b * 7.4, .05, 4, DARK); obstacle(CX + a * 7.3, CZ + b * 7.4, .15); }
  bulbs([[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]], [[-1, -1], [1, 1]]].map((l) => l.map(([a, b]) => [CX + a * 7.3, 4.1, CZ + b * 7.4])), { spacing: low ? 1.2 : .6, sag: .08, radius: .06 });
  const cosy = [CX, CZ - 1.3]; k.box(cosy[0], .57, cosy[1], 2.6, .1, .62, WOOD); for (const s of [-1.05, 1.05]) k.box(cosy[0] + s, .36, cosy[1], .12, .38, .5, DARK); seats.push([...cosy, 0, words.cafeSeat]);

  /* four stalls down the east side */
  const SX = MX + 30.5; [1361.5, 1369.6, 1377.7, 1385.8].forEach((z, i) => {
    const hue = ["#3f6f8a", "#d9703f", "#5aa7c9", "#e0b23c"][i], q = words.stalls[i]; k.box(SX, .72, z, 1.2, .95, 2.7, hue); for (let j = 0; j < 7; j++) k.box(SX - .61, .72, z - 1.17 + j * .39, .03, .8, .19, CREAM); k.box(SX, 1.22, z, 1.4, .06, 2.9, CREAM);
    for (const a of [-.62, .62]) for (const b of [-1.35, 1.35]) k.box(SX + a, 1.75, z + b, .06, 1.2, .06, CREAM); for (let j = 0; j < 8; j++) k.add(new T.BoxGeometry(1.9, .05, .38).rotateZ(.16).translate(SX - .1, 2.44, z - 1.33 + j * .38), j % 2 ? hue : CREAM); for (const b of [-1, 1]) k.add(new T.CylinderGeometry(.38, .38, .07, 16).rotateX(PI / 2).translate(SX, .4, z + b * 1.42), "#6b4c33");
    label(q.name, 2.5, .34, SX - .73, 2.08, z, -PI / 2, { ink: "#7a3a2e" }); k.box(SX - .7, 2.08, z, .04, .42, 2.7, CREAM); g.ball(SX, 2.2, z, .1, "#ffe2ae");
    for (let j = 0; j < 8; j++) { const v = z - 1.15 + j * .33, x = SX - .25 + .35 * (j % 2); if (i === 0) { k.post(x, 1.36, v, .07, .22, "#c4cbd1", .1); for (let c = 0; c < 4; c++) k.add(new T.IcosahedronGeometry(.075, 0).translate(x + .07 * Math.cos(c * 1.6), 1.56 + .04 * (c % 2), v + .07 * Math.sin(c * 1.6)), petals[(j + (c > 2 ? 1 : 0)) % 5]); } else if (i === 1) { k.add(new T.CylinderGeometry(.16, .16, .015, 14).translate(x, 1.27, v), "#e6b566"); k.ball(x, 1.3, v, .05, ["#d8474c", "#8a5a3c"][j % 2]); } else if (i === 2) { k.add(new T.ConeGeometry(.055, .18, 8).rotateX(PI).translate(x, 1.35, v), "#d99a4e"); k.ball(x, 1.48, v, .075, ["#f4efe6", "#e2a3a9", "#8a5a3c", "#a6e0c4"][j % 4]); } else k.box(x, 1.32, v, .14, .14, .14, petals[j % 5]); }
    if (i === 3) for (let j = 0; j < 14; j++) { const a = j * 2.4, r = .5 * Math.sqrt(j / 14); k.add(new T.SphereGeometry(.2, 9, 7).scale(1, 1.18, 1).translate(SX + .1 + r * Math.cos(a), 3.3 + .4 * ((j * 5) % 7) / 6, z + r * Math.sin(a) * 1.5), petals[j % 5]); k.box(SX + .1 + .4 * r * Math.cos(a), 2.85, z + .6 * r * Math.sin(a), .008, .7, .008, "#fff"); }
    person(k, someone(i * 2 + 3, { top: CREAM, apron: hue, badge: true, pose: "desk" }), SX + 1, .12, z, -PI / 2); for (const b of [-.8, .8]) stop(SX + .1, z + b, 1.3); pools.push([SX - 1, z, 3.4]);
    let turn = 0; acts.push({ x: SX - 1.3, z, r: 2.1, label: () => q.label, run: () => { chime(720); visit.perform(1, "excited", 3); return q.lines[turn++ % q.lines.length]; } });
  });
  { let turn = 0; acts.push({ x: CX, z: KZ + 2.2, r: 2, label: () => words.coffee, run: () => { chime(640); visit.perform(1, "excited", 3); return words.coffees[turn++ % words.coffees.length]; } }); }
  // A small playground: a slide with a roof, two springy animals, stepping stumps.
  const PX = MX + 15, PZ = 1382.6; k.add(new T.CylinderGeometry(5.6, 5.6, .05, 36).scale(1.25, 1, .92).translate(PX, .135, PZ), "#c98a6a"); k.add(new T.CylinderGeometry(3.2, 3.2, .05, 30).scale(1.25, 1, .92).translate(PX + 1, .142, PZ), "#7fa9b8");
  for (const a of [-.6, .6]) for (const b of [-.6, .6]) k.post(PX - 3 + a, 1.5, PZ + b, .055, 2.8, "#d8474c"); k.box(PX - 3, 1.35, PZ, 1.36, .1, 1.36, "#e8c65a"); k.add(new T.ConeGeometry(1.15, .8, 4).rotateY(PI / 4).translate(PX - 3, 3.3, PZ), "#b5662f"); for (let i = 0; i < 5; i++) k.box(PX - 3.85 - i * .2, 1.2 - i * .24, PZ, .24, .06, .8, "#e8c65a");
  k.add(new T.BoxGeometry(2.9, .06, .7).rotateZ(-.44).translate(PX - 1.05, .8, PZ), "#f0c25a"); for (const b of [-.36, .36]) k.add(new T.BoxGeometry(2.9, .22, .05).rotateZ(-.44).translate(PX - 1.05, .92, PZ + b), "#d8474c");
  for (const [u, v, c] of [[2.2, -2, "#5aa7c9"], [3.6, .6, "#e2a3a9"]]) { k.add(new T.CylinderGeometry(.13, .16, .4, 9).translate(PX + u, .35, PZ + v), "#4b4845"); k.box(PX + u, .75, PZ + v, .3, .36, .95, c); k.ball(PX + u, 1.08, PZ + v + .5, .22, c); k.box(PX + u, 1.1, PZ + v + .24, .5, .05, .05, DARK); stop(PX + u, PZ + v, .8); }
  for (let i = 0; i < 6; i++) k.post(PX + 3.8 - i * .8, .16 + .07 * (i % 3), PZ + 3 + .3 * Math.sin(i), .24, .3 + .14 * (i % 3), WOOD); for (const u of [-4.2, -3, -1.6, -.3]) stop(PX + u, PZ, .95);
  person(k, { ...someone(3, { pose: "front" }), tall: .68 }, PX - 3, 1.4, PZ, PI / 2); person(k, { ...someone(8, { pose: "front", bottom: "trousers" }), tall: .62 }, PX + 1.2, .16, PZ + .9, .6); person(k, someone(6, { pose: "rest" }), PX + .6, .13, PZ - 3.6, .3); off.push([PX + .6, PZ - 3.6, .6], [PX + 1.2, PZ + .9, .6]);
  // Bicycles left by the street.
  for (let i = 0; i < 6; i++) { const x = MX + 17 + i * 1.1, z = 1390.6; k.add(new T.TorusGeometry(.32, .025, 5, 12, PI).translate(x + .3, .5, z), "#8f979d"); if (i % 3 === 2) continue; const c = ["#d8474c", "#b5662f", "#e8c65a", "#3f6f8a"][i % 4]; for (const q of [-.5, .5]) k.add(new T.TorusGeometry(.32, .025, 5, 18).rotateY(PI / 2).translate(x, .45, z + q), "#2c2a2b"); for (const [a, b, d, e] of [[-.5, .45, -.12, .87], [-.12, .87, .38, .85], [.38, .85, 0, .45], [0, .45, -.12, .87], [.5, .45, .38, .95]]) { const l = Math.hypot(d - a, e - b); k.add(new T.BoxGeometry(.035, .035, l).rotateX(-Math.atan2(e - b, d - a)).translate(x, (b + e) / 2, z + (a + d) / 2), c); } k.box(x, .95, z - .14, .1, .05, .2, "#2c2a2b"); k.box(x, 1.0, z + .37, .42, .04, .05, "#2c2a2b"); } off.push([MX + 18, 1390.6, 1.2], [MX + 20, 1390.6, 1.2], [MX + 22, 1390.6, 1.2]);
  for (const s of [-1, 1]) for (const z of [1358.6, 1391]) lamp(MX + s * 8, z); for (const [x, z] of [[GX - 13.6, 1360], [GX - 13.6, 1389], [MX + 24.5, 1358.6], [MX + 26, 1390]]) lamp(x, z);

  const [q0, q1, q2] = [1357.6, 1391.4, MX - 8.2];
  return {
    off, seats, acts,
    foot: (x, z) => (Math.abs(x - CX) < 7.6 && Math.abs(z - CZ) < 7.8 ? .175 : x < GX + 13.4 && x > GX - 13.4 && z > 1359 && z < 1390 ? .19 : .12),
    // The whole square, both car parks and the pavement between them and the street.
    rects: [[MX - 40, MX + 40, 1355.3, 1392.8], [MX - 108, MX + 108, 1355.3, 1364.9], [MX - 108, MX + 108, 1388.4, 1392.8], [813.4, 878.6, 1364, 1390], [963.4, 1028.6, 1364, 1390]],
    loops: [
      { n: 7, where: "out", pts: [[MX - 3, 1357.5], [MX + 3, 1357.5], [MX + 4.2, 1391], [MX - 4.2, 1391]].map(([x, z]) => [x, z, .1]) },
      { n: 5, where: "out", pts: [[MX - 38.5, q0], [q2, q0], [q2, q1], [MX - 38.5, q1]].map(([x, z]) => [x, z, .1]) },
      { n: 6, where: "out", pts: [[MX + 24.2, q0], [MX + 27.4, q0], [MX + 27.4, q1], [MX + 24.2, q1]].map(([x, z]) => [x, z, .1]) },
      { n: 4, where: "out", pts: [[MX - 100, 1358.5], [MX + 100, 1358.5], [MX + 100, 1361], [MX - 100, 1361]].map(([x, z]) => [x, z, .1]) }]
  };
}
