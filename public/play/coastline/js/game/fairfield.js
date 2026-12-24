/*
  FAIRFIELD, on the open ground west of town.
    the Glasshouse  glasshouse.js: three floors of shops and the square before it
    the market      56 stalls in four rows under strings of lights, tables between
    the fair        a big wheel that carries the party round, a merry-go-round,
                    a stage, a sweet stall, an open-air screen (fair-cinema.js)
  Each is a stop to walk about in (fairfield-visit.js). What stands still is one
  mesh a plot; what moves is instanced and rests when the player is far away.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";
import { strand, bulbMesh } from "./bulbs.js";
import { kit } from "./vertex-kit.js";
import { createGlasshouse } from "./glasshouse.js";
import { pieces } from "./figures.js";
import { createWinterMarket, WINTER_HUTS } from "./winter-market.js";
import { createCinema } from "./fair-cinema.js";

// The district is drawn in its own metres and set down here on the map.
export const DX = -1921, DZ = -70;
const wares = [], PI = Math.PI, clamp = T.MathUtils.clamp, C = new T.Color();
// No ordinary building stands on these: [x0, x1, z0, z1].
export const PLOTS = { glasshouse: [806, 1036, 1274, 1393], market: [797, 913, 1407, 1488], fair: [927, 1045, 1407, 1488] };
export const offPlots = (b) => !Object.values(PLOTS).some(([x0, x1, z0, z1]) => b.x + b.half > x0 && b.x - b.half < x1 && b.z + b.half > z0 && b.z - b.half < z1);

// Where feet may go: any of these rectangles, less some circles. Rectangles that overlap join up.
function floor(rects, off = []) {
  return Object.assign(walk(rects, off), { off });
}
function walk(rects, off) {
  const near = (x, z) => { let best = null, bd = 1e9; for (const r of rects) { const a = clamp(x, r[0], r[1]), b = clamp(z, r[2], r[3]), d = Math.hypot(a - x, b - z); if (d < bd) { bd = d; best = [a, b]; } } return best; };
  return (x, z) => {
    [x, z] = near(x, z);
    for (const [a, b, r] of off) { const dx = x - a, dz = z - b, d = Math.hypot(dx, dz) || .001; if (d < r) [x, z] = near(a + dx / d * r, b + dz / d * r); }
    return [x, z];
  };
}
function board(text, w, h, { bg = "#1d2430", ink = "#fff2d6", font = "Georgia", px = 128 } = {}) {
  const c = document.createElement("canvas"); c.height = px; c.width = Math.min(1024, Math.round(px * w / h));
  const g = c.getContext("2d"); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); }
  let size = px * .66; do { g.font = `bold ${size}px ${font}, serif`; size -= 3; } while (g.measureText(text).width > c.width * .9 && size > 10);
  g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, c.width / 2, c.height * .54);
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, transparent: !bg, alphaTest: bg ? 0 : .2 })); m.name = "Fairfield sign"; return m;
}

export function createFairfield({ world, visit, obstacle, wall, words, low, choose, chime, looking }) {
  const group = new T.Group(); group.name = "Fairfield"; group.position.set(DX, 0, DZ); world.add(group);
  const glow = { value: 0 }, lights = [], signs = [], ticks = [], M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(1, 1, 1);
  // Lambert that is also lit from within after dark: stalls and shop fronts under their own lamps.
  const lamplit = (k) => { const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); m.customProgramCacheKey = () => "fairfield" + k; m.onBeforeCompile = (sh) => { sh.uniforms.lampGlow = glow; sh.fragmentShader = "uniform float lampGlow;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.8,.56)*lampGlow*${k.toFixed(2)};`); }; return m; };
  const plain = new T.MeshLambertMaterial({ vertexColors: true }), warm = lamplit(.62), inner = lamplit(.26);
  const shine = new T.MeshBasicMaterial({ vertexColors: true });   // window glass and lamps: lit at night, pale by day
  const sign = (m, x, y, z, yaw = 0) => { m.position.set(x, y, z); m.rotation.y = yaw; group.add(m); signs.push(m.material); return m; };
  const bulbs = (paths, o) => { const b = bulbMesh(T, paths.flatMap((p) => strand(p, o).bulbs), { radius: o.radius || .06, palette: o.palette, name: "Fairfield bulbs" }); b.computeBoundingSphere(); group.add(b); lights.push(b.material); return b; };
  const blocks = [], solid = (x, z, w, d) => { const b = { x, z, w, d, h: 9, yaw: 0, half: Math.hypot(w, d) / 2 }; wall(b); blocks.push(b); };
  const inst = (geo, mat, n, name, shadow = true) => { const m = new T.InstancedMesh(geo, mat, n); m.name = name; m.castShadow = shadow; m.frustumCulled = false; group.add(m); return m; };
  const set = (m, i, x, y, z, rx = 0, ry = 0, rz = 0) => m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, "YXZ")), S));
  const place = (p) => visit.addPlace(p);
  const distant = [], pools = [];   // light on the ground: [x, z, radius]
  const tree = (k, x, z, h = 4.4, leaf = "#5e8a58") => { k.post(x, h * .3, z, .13, h * .6, "#6d5240", .09); for (const [a, b, r, y] of [[0, 0, .3, .78], [.2, .1, .22, .62], [-.17, .15, .22, .66], [.02, -.2, .21, .6]]) k.ball(x + a * h, h * y, z + b * h, r * h, leaf, .82); };

  /* ---- the Glasshouse (glasshouse.js) ---- */
  const MX = 921;
  const glasshouse = createGlasshouse({ group, kit, board, sign, bulbs, inst, set, solid, obstacle, place, ticks, pools, shine, tree, floor, words, low, glow, visit, chime, looking, choose });

  /* ---- the night market ------------------------------------------------ */
  const market = (() => {
    const HUES = ["#d9703f", "#2c5f8a", "#e0b23c", "#c24f5e", "#5a4f9a", "#3f8f7a"], OY = .1;
    const kinds = ["skewers", "tea", "lanterns", "fruit", "toys", "cloth"].map((kind, v) => {
      let k = kit(); const a = HUES[v], pale = "#fff0d8", wood = "#8a5f42";
      k.box(0, .52, 1, 3.7, .94, .8, wood); for (let i = 0; i < 9; i++) k.box(-1.64 + i * .41, .52, 1.42, .36, .84, .05, i % 2 ? a : pale); k.box(0, 1.03, 1, 3.9, .1, 1, "#d8b07c");
      for (const x of [-1.8, 1.8]) for (const z of [-1.1, 1.3]) k.box(x, 1.35, z, .09, 2.7, .09, "#33403f");
      for (let i = 0; i < 10; i++) { k.add(new T.BoxGeometry(.42, .05, 3.2).rotateX(.17).translate(-1.89 + i * .42, 2.84, .15), i % 2 ? a : pale); k.box(-1.89 + i * .42, 2.42, 1.72, .42, .32, .04, i % 2 ? a : pale); }
      k.box(0, 1.5, -1.1, 3.6, 2.4, .06, "#6b4a3a"); k.box(0, 1.55, -.86, 3.3, .06, .45, wood); k.box(0, 2.1, -.9, 3.3, .06, .4, wood);
      k.ball(0, 1.5, -.2, .13, "#c98f68"); k.add(new T.CylinderGeometry(.13, .22, .7, 9).translate(0, 1.02, -.2), a); k.add(new T.SphereGeometry(.14, 9, 5, 0, 7, 0, 1.6).translate(0, 1.54, -.21), "#2c2422"); k.box(0, .98, .02, .34, .5, .04, pale);   // who runs it
      const frame = k.mesh("stall", new T.Group()).geometry; k = kit();   // what lies on the counter is only drawn from close by
      for (let i = 0; i < 12; i++) { const u = -1.6 + i * .29, c = HUES[(i * 5 + v) % 6];
        if (kind === "skewers") { k.add(new T.CylinderGeometry(.008, .008, .5, 4).rotateX(1.3).translate(u, 1.2, 1), "#e6cf9c"); for (let j = 0; j < 3; j++) k.ball(u, 1.2 + .02 * j, .88 + j * .12, .06, ["#9c5a34", "#c8823f", "#7f9b52"][(i + j) % 3]); if (i < 4) k.post(u, 1.68, -.86, .1, .2, "#b9443c"); }
        if (kind === "tea") { k.add(new T.CylinderGeometry(.07, .055, .2, 9).translate(u, 1.18, .95 + (i % 2) * .22), ["#d9a877", "#e8b5bd", "#b7cf9a"][i % 3]); k.add(new T.CylinderGeometry(.01, .01, .16, 4).translate(u + .02, 1.34, .95 + (i % 2) * .22), c); k.post(u, 1.72, -.86, .08, .28, c); }
        if (kind === "lanterns") { k.ball(u, 2.24 - (i % 3) * .19, .5 + (i % 2) * .4, .15, c, 1.2); k.ball(u, 1.2, 1, .11, c, .8); k.ball(u, 1.75, -.86, .13, HUES[i % 6]); }
        if (kind === "fruit") for (let j = 0; j < 4; j++) { k.ball(u, 1.14 + (j % 2) * .07, .78 + j * .14, .08, ["#d9483b", "#f0a83a", "#8fb04c", "#7d4f8c"][Math.floor(i / 3)]); }
        if (kind === "toys") { k.ball(u, 1.2, 1, .1, c); k.ball(u, 1.36, 1, .07, c); for (const s of [-.05, .05]) k.ball(u + s, 1.42, 1, .028, c); k.ball(u, 1.72, -.85, .12, c); k.ball(u, 2.26, -.85, .12, HUES[(i + 3) % 6]); }
        if (kind === "cloth") { k.box(u, 1.13, 1, .26, .1 + .05 * (i % 3), .55, c); k.box(u, 2.05, .6, .24, .8, .03, HUES[(i + v) % 6]); } }
      return [frame, k.mesh("stall", new T.Group()).geometry];
    });
    const rows = [[1418, 0], [1436, PI], [1456, 0], [1474, PI]], stalls = [];
    rows.forEach(([z, yaw], r) => { for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) stalls.push([855 + s * (11.5 + i * 6.1), z, yaw, (r * 2 + i * (s > 0 ? 1 : 5) + (s > 0 ? 3 : 0)) % 6]); solid(855 + s * 29.8, z, 41, 3); } });
    for (let i = 0; i < 12; i++) stalls.push([968 + i * 6.1, 1482.5, PI, (i * 5 + 2) % 6]); solid(1001.5, 1482.5, 71, 3);   // and a row at the fair
    kinds.forEach((pair, v) => pair.forEach((geo, goods) => { const mine = stalls.filter((q) => q[3] === v), m = inst(geo, warm, mine.length, goods ? "Stall goods" : "Market stalls", !goods); if (goods) wares.push(m); mine.forEach(([x, z, yaw], i) => set(m, i, x, OY, z, 0, yaw)); m.frustumCulled = true; m.computeBoundingSphere(); }));
    const lamps = inst(new T.IcosahedronGeometry(.1, 1), new T.MeshBasicMaterial({ color: "#ffd08a", toneMapped: false }), stalls.length * 2, "Stall lights", false); lights.push(lamps.material);
    stalls.forEach(([x, z, yaw], i) => { for (const s of [0, 1]) set(lamps, i * 2 + s, x + (s ? 1.1 : -1.1), 2.42, z + (yaw ? -.7 : .7)); if (i % 2 === 0) pools.push([x, z + (yaw ? -3.4 : 3.4), 4.4]); });
    // The ground, the two gates, tables down the middle, poles for the strings.
    const k = kit(); k.box(855, .04, 1447.5, 116, .1, 81, "#9fa69a"); for (const z of [1427, 1465]) k.box(855, .1, z, 114, .01, 9.6, "#b4bbad"); k.box(855, .102, 1447.5, 12, .01, 80, "#b4bbad");
    for (const z of [1409.5, 1485.5]) { for (const s of [-1, 1]) { k.box(855 + s * 6.4, 2.9, z, .6, 5.8, .6, "#1f6f6a"); k.ball(855 + s * 6.4, 6.2, z, .42, "#e8c65a"); obstacle(855 + s * 6.4, z, .5); } k.box(855, 5.5, z, 14.6, .4, .8, "#1f6f6a"); k.box(855, 6.05, z, 16, .24, 1.2, "#3f4a45"); }
    const tables = []; for (const s of [-1, 1]) for (let i = 0; i < 6; i++) tables.push([855 + s * (11 + i * 7.6), 1446.5]);
    tables.forEach(([x, z], i) => { k.box(x, .8, z, 1.5, .07, .8, "#c79a68"); k.box(x, .45, z, .12, .7, .5, "#33403f"); for (const s of [-1, 1]) { k.box(x, .5, z + s * .95, 1.6, .07, .36, HUES[i % 6]); k.box(x, .28, z + s * .95, 1.2, .4, .08, "#33403f"); } k.post(x - .3, .92, z, .07, .16, HUES[(i + 2) % 6]); k.post(x + .35, .86, z + .1, .16, .03, "#f3ead8"); obstacle(x, z, 1.1); });
    const poles = []; for (const x of [800, 827.5, 855, 882.5, 910]) for (const z of [1411, 1447, 1484]) { if (x === 855) continue; k.post(x, 3.2, z, .08, 6.4, "#33403f"); poles.push([x, z]); obstacle(x, z, .2); }
    k.mesh("Night market", group, plain).castShadow = true;
    for (const z of [1410.05, 1486.05]) for (const yaw of [0, PI]) sign(board(words.marketSign, 9.5, 1.15, { bg: "#1f6f6a", ink: "#ffe9b4" }), 855, 4.65, z - .55 + (yaw ? -.08 : .08), yaw);
    const paths = []; for (const x of [800, 827.5, 882.5, 910]) paths.push([[x, 6.3, 1411], [x, 6.3, 1447], [x, 6.3, 1484]]); for (const z of [1411, 1447, 1484]) paths.push([[800, 6.3, z], [827.5, 6.3, z], [855, 6.3, z], [882.5, 6.3, z], [910, 6.3, z]]); paths.push([[800, 6.3, 1411], [827.5, 6.3, 1447], [855, 6.3, 1411], [882.5, 6.3, 1447], [910, 6.3, 1411]], [[800, 6.3, 1484], [827.5, 6.3, 1447], [855, 6.3, 1484], [882.5, 6.3, 1447], [910, 6.3, 1484]]);
    bulbs(paths, { spacing: low ? 2.2 : 1.1, sag: .05, radius: .09, palette: ["#ffd9a0", "#ffc870", "#ffd9a0", "#ff9a78", "#ffe2a8"] });
    // Paper lanterns over the way in, and steam from the grills.
    const hung = inst(new T.SphereGeometry(.34, 12, 9), new T.MeshBasicMaterial({ toneMapped: false }), 36, "Paper lanterns", false); lights.push(hung.material); for (let i = 0; i < 36; i++) { set(hung, i, 850.5 + (i % 4) * 3, 4.6 + .5 * ((i * 5) % 3), 1413 + Math.floor(i / 4) * 8.6); hung.setColorAt(i, C.set(["#ff8a62", "#ffc45e", "#ff9db0", "#ffdf9a"][(i * 3) % 4])); }
    const grills = stalls.filter((q) => q[3] === 0), steam = inst(new T.IcosahedronGeometry(.3, 1), new T.MeshBasicMaterial({ color: "#f3e7da", transparent: true, opacity: .1, depthWrite: false }), grills.length * 5, "Grill steam", false);
    ticks.push((t, still, here) => { steam.visible = !still && here === "market"; if (steam.visible) { grills.forEach(([x, z, yaw], i) => { for (let j = 0; j < 5; j++) { const f = (t * .22 + j / 5 + i * .13) % 1; S.setScalar(.4 + 1.6 * f); set(steam, i * 5 + j, x + .5 * Math.sin(t + j + i) * f, 1.35 + 2.6 * f, z + (yaw ? -1.6 : 1.6)); } }); S.set(1, 1, 1); steam.instanceMatrix.needsUpdate = true; } });
    // The paper lantern: each visit to its stall hangs another colour from the passenger's hand, then none.
    const TINTS = ["#ffc55e", "#8fe0d0", "#fff3df", "#9fb8ff", "#ff9a77"], mine = new T.Group(), shell = new T.Mesh(new T.SphereGeometry(.15, 14, 10).scale(1, 1.2, 1), new T.MeshBasicMaterial({ toneMapped: false })); let tint = null, picked = -1;
    { const c = kit(); c.post(0, .29, 0, .008, .2, "#33403f"); c.post(0, .19, 0, .06, .03, "#33403f"); c.post(0, -.19, 0, .06, .03, "#33403f"); mine.add(shell); c.mesh("Lantern frame", mine); } mine.name = "Carried lantern"; mine.visible = false; group.add(mine);
    const nextLantern = () => { picked = picked === TINTS.length - 1 ? -1 : picked + 1; tint = picked < 0 ? null : new T.Color(TINTS[picked]); if (tint) shell.material.color.copy(tint); return picked < 0 ? words.lanternBack : words.lanternGot; };
    // A plate to share at the table.
    const pk = kit(); pk.add(new T.CylinderGeometry(.2, .15, .03, 14), "#f3ead8"); for (let i = 0; i < 5; i++) { pk.add(new T.CylinderGeometry(.006, .006, .34, 4).rotateX(PI / 2).translate(-.1 + i * .05, .04, 0), "#e6cf9c"); for (let j = 0; j < 3; j++) pk.ball(-.1 + i * .05, .05, -.08 + j * .08, .032, ["#9c5a34", "#c8823f", "#7f9b52"][(i + j) % 3]); }
    const plate = pk.mesh("Skewers", group); plate.position.set(866, .86, 1446.5);
    const seat = { x: 866, z: 1447.45, yaw: PI, kind: "bench", label: () => words.marketSeat, where: () => words.market }, meal = plate.geometry;
    let sip = 0, scarf = 0; const toy = () => { const won = Math.random() < .55; visit.perform(0, "point", 1.1); setTimeout(() => { if (won) { chime(990); visit.perform(1, "excited", 3); } }, 900); return won ? words.ringWon : words.ringLost; };
    const at = (x, z, label, run, r = 2.4) => ({ x, z, r, label: () => label, run });
    const lanes = floor([[799, 911, 1421.8, 1432.2], [799, 911, 1459.8, 1470.2], [849.8, 860.2, 1408, 1487], [801, 909, 1439.4, 1452.6]], tables.map(([x, z]) => [x, z, 1.3]));
    place({ id: "market", x: 855, z: 1447, h: .1, name: words.market, yard: (x, z) => x >= 799 && x <= 911 && z >= 1408 && z <= 1487, foot: () => .1, bench: seat, seats: [seat], enter: () => [855, 1412.5], face: () => 0,
      within: lanes,
      route(x, z, tx, tz) { const lane = (q) => (q < 1433 ? 0 : q < 1453.5 ? 1 : 2), mid = (q) => Math.abs(q - 855) < 5; if (lane(z) === lane(tz) && !(mid(x) && mid(tx))) return [tx, tz]; if (mid(x) && mid(tx)) return [tx, tz]; return mid(x) ? [clamp(x, 851, 859), tz] : [855 + Math.sign(x - 855) * 4, lane(z) === 0 ? clamp(z, 1422.5, 1431.5) : lane(z) === 1 ? clamp(z, 1440, 1452) : clamp(z, 1460.5, 1469.5)]; },
      meal: (kind) => (kind === "bench" ? meal : null),
      actions: [at(866.5, 1423.2, words.skewers, () => { visit.perform(1, "excited", 3); return words.skewersGot; }), at(843.5, 1423.2, words.tea, () => { chime(660); return words.teas[sip++ % words.teas.length]; }),
        at(843.5, 1431, words.ring, toy), at(866.5, 1431, words.lantern, nextLantern), at(866.5, 1461, words.fruit, () => words.fruitGot), at(843.5, 1469, words.scarves, () => words.scarfGot[scarf++ % words.scarfGot.length])] });
    const V = new T.Vector3();
    return { stalls, step() { mine.visible = !!tint && visit.walking && ["market", "fair"].includes(visit.id); if (!mine.visible) return; visit.hand(0, V); mine.position.set(V.x, V.y - .37, V.z); }, paint(m) { if (tint) shell.material.color.copy(tint).multiplyScalar(.75 + .5 * m); } };
  })();

  /* ---- the fair -------------------------------------------------------- */
  const fair = (() => {
    const k = kit(), X = 1006, Z = 1448, R = 20, CY = 23.1, CAB = 10, out = new T.Vector3(-.9, 0, -.436).normalize(), side = [-out.z, out.x], CX = X + out.x * 4.3, CZ = Z + out.z * 4.3, yaw = Math.atan2(out.x, out.z), RED = "#d9703f", CREAM = "#fff0d8", TEAL = "#2c5f8a", GOLD = "#e6bf55";
    k.box(986, .04, 1447.5, 118, .1, 81, "#a4a77c"); k.box(986, .1, 1412, 116, .01, 7, "#c9b893"); k.add(new T.CylinderGeometry(12, 12, .02, 36).translate(952, .1, 1438), "#c9b893"); k.box(974, .1, 1447, 50, .012, 9, "#c9b893");
    // The wheel's legs and its landing.
    const ax = (d, h, u = 0) => [X + out.x * d + side[0] * u, h, Z + out.z * d + side[1] * u], bar = (kk, a, b, r, hex) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), l = A.distanceTo(B); kk.add(new T.CylinderGeometry(r, r, l, 8).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), hex); };
    for (const [d, foot] of [[-2.6, -4.6], [-4.6, -11.5]]) { for (const u of [-9.5, 9.5]) { bar(k, ax(foot, 0, u), ax(d, CY), .42, CREAM); k.box(...ax(foot, .4, u), 2, .8, 2, "#8c8377", yaw); const [ox, , oz] = ax(foot, 0, u); obstacle(ox, oz, 1.2); } bar(k, ax((d + foot) / 2, CY * .5, -4.8), ax((d + foot) / 2, CY * .5, 4.8), .2, CREAM); } bar(k, ax(-5, CY), ax(2.4, CY), .6, GOLD);
    k.box(...ax(4.3, .17), 7, .16, 6, "#9a7350", yaw);
    // What turns: two rims, spokes, bulbs along them. Built flat (u, y), stood up by the group.
    const wheel = new T.Group(); wheel.position.set(X, CY, Z); wheel.rotation.y = yaw; group.add(wheel); const spin = new T.Group(); wheel.add(spin);
    const w = kit(); for (const d of [-1.7, 1.7]) { w.add(new T.TorusGeometry(R, .2, 6, 72).translate(0, 0, d), CREAM); w.add(new T.TorusGeometry(R * .82, .12, 5, 60).translate(0, 0, d), RED); for (let i = 0; i < 24; i++) { const a = i * PI / 12; bar(w, [0, 0, d * .8], [R * Math.sin(a), R * Math.cos(a), d], i % 2 ? .07 : .12, i % 2 ? GOLD : CREAM); } }
    for (let i = 0; i < CAB; i++) { const a = i * 2 * PI / CAB; bar(w, [R * Math.sin(a), R * Math.cos(a), -1.75], [R * Math.sin(a), R * Math.cos(a), 4.4], .13, GOLD); } w.add(new T.CylinderGeometry(1.7, 1.7, 4, 20).rotateX(PI / 2), RED); w.mesh("Big wheel", spin, plain);
    const spots = []; for (const d of [-1.95, 1.95]) { for (let i = 0; i < 96; i++) { const a = i * PI / 48; spots.push([R * Math.sin(a), R * Math.cos(a), d]); } for (let i = 0; i < 12; i++) for (let j = 2; j < 10; j++) { const a = i * PI / 6; spots.push([R * .1 * j * Math.sin(a), R * .1 * j * Math.cos(a), d * .95]); } }
    const rim = bulbMesh(T, spots, { radius: .15, palette: ["#ffc870", "#ff7f6a", "#ffe2a8", "#6fc9c4"], name: "Wheel bulbs" }); rim.material.fog = false; spin.add(rim);
    // From far off a bulb is less than a pixel: points that stay two pixels wide, in the haze or not.
    const far = (list, hex, parent) => { const p = new T.Points(new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(list.flat(), 3)), new T.PointsMaterial({ color: hex, size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false, blending: T.AdditiveBlending })); p.name = "Fairfield far lights"; parent.add(p); distant.push(p); };
    far(spots.filter((_, i) => i < 288 && i % 2 === 0), "#ffc27a", spin); far(Array.from({ length: 90 }, (_, i) => [801 + (i * 13.7) % 108, 6 + (i % 3), 1412 + Math.floor(i / 10) * 8]), "#ffb066", group); far(Array.from({ length: 60 }, (_, i) => [828 + i * 3.2, i % 3 ? 9 : 14, 1353]), "#ffe0ae", group); lights.push(rim.material);
    // The cabins: a tub, a bench at the back, four posts and a striped roof. Origin on the axle they hang from.
    const cabin = (() => { const c = kit(), F = -2.75; c.box(0, F - .05, 0, 2.7, .1, 2.7, "#8a6a4f"); for (const [x, z, a, b] of [[0, 1.32, 2.7, .06], [1.32, 0, .06, 2.7], [-1.32, 0, .06, 2.7], [0, -1.32, 2.7, .06]]) { c.box(x, F + .24, z, a, .5, b, "#ffffff"); c.box(x, F + .82, z, a, .06, b + .02, GOLD); }
      for (const x of [-1.3, 1.3]) for (const z of [-1.3, 1.3]) c.box(x, F + 1.2, z, .05, 2.4, .05, GOLD); c.box(0, F + .3, -.1, 1.7, .42, .5, "#8a6a4f"); c.box(0, F + .54, -.1, 1.75, .06, .56, "#d9703f"); for (let i = 0; i < 8; i++) { const g = new T.CylinderGeometry(.12, 2, .62, 8, 1, false, i * PI / 4, PI / 4).translate(0, F + 2.68, 0); c.add(g, i % 2 ? "#ffffff" : CREAM); } c.post(0, -.02, 0, .06, .3, GOLD); return c.mesh("cabin", new T.Group()).geometry; })();
    const cabins = inst(cabin, warm, CAB, "Wheel cabins"); for (let i = 0; i < CAB; i++) cabins.setColorAt(i, C.set([RED, TEAL, GOLD, "#6f7fb8"][i % 4]).lerp(new T.Color("#ffffff"), .12));
    // The merry-go-round.
    const mx = 952, mz = 1438, round = new T.Group(); round.position.set(mx, .12, mz); group.add(round); obstacle(mx, mz, 6.2);
    { const c = kit(); c.add(new T.CylinderGeometry(6, 6.1, .35, 32).translate(0, .18, 0), "#3f5f96"); c.post(0, 2.6, 0, 1.1, 4.6, CREAM); for (let i = 0; i < 8; i++) c.box(1.12 * Math.sin(i * PI / 4), 2.6, 1.12 * Math.cos(i * PI / 4), .5, 3.4, .06, i % 2 ? GOLD : TEAL, i * PI / 4); for (let i = 0; i < 16; i++) { c.add(new T.CylinderGeometry(.2, 6.4, 2, 1, 1, true, i * PI / 8, PI / 8).translate(0, 5.8, 0), i % 2 ? RED : CREAM); const a = (i + .5) * PI / 8; c.box(6.2 * Math.sin(a), 4.6, 6.2 * Math.cos(a), 2.45, .55, .08, i % 2 ? CREAM : GOLD, a); } c.ball(0, 7, 0, .35, GOLD); c.mesh("Merry-go-round", round, warm); }
    const pony = (() => { const c = kit(); c.add(new T.CapsuleGeometry(.26, .7, 4, 10).rotateX(PI / 2), "#ffffff"); c.add(new T.CapsuleGeometry(.14, .45, 3, 8).rotateX(.6).translate(0, .42, .55), "#ffffff"); c.add(new T.CapsuleGeometry(.11, .26, 3, 8).rotateX(1.9).translate(0, .72, .84), "#ffffff"); for (const s of [-1, 1]) { c.add(new T.ConeGeometry(.04, .13, 5).translate(s * .06, .92, .72), "#ffffff"); for (const [z, r] of [[.38, .7], [-.38, -.6]]) c.add(new T.CapsuleGeometry(.065, .5, 3, 6).translate(0, -.3, 0).rotateX(-r).translate(s * .14, -.12, z), "#ffffff"); } c.add(new T.BoxGeometry(.07, .5, .14).rotateX(.6).translate(0, .55, .42), "#6b4a3a"); c.add(new T.CapsuleGeometry(.05, .4, 3, 6).rotateX(-.7).translate(0, -.02, -.72), "#6b4a3a"); c.add(new T.SphereGeometry(.24, 10, 6, 0, 7, 0, 1.5).translate(0, .1, -.02), RED); c.post(0, .7, 0, .03, 3.6, GOLD); return c.mesh("pony", new T.Group()).geometry; })();
    const ponies = new T.InstancedMesh(pony, warm, 14); ponies.name = "Ponies"; ponies.frustumCulled = false; round.add(ponies); for (let i = 0; i < 14; i++) ponies.setColorAt(i, C.set(["#fff6ea", "#d9b48c", "#b9c4cf", "#e8bcc0"][i % 4]));
    const ringB = bulbMesh(T, Array.from({ length: 48 }, (_, i) => [6.35 * Math.sin(i * PI / 24), 4.95, 6.35 * Math.cos(i * PI / 24)]), { radius: .07, name: "Merry-go-round bulbs" }); round.add(ringB); lights.push(ringB.material);
    // The stage, benches before it, the sweet stall, the ticket hut, flags.
    k.box(952, .6, 1479, 16, 1.1, 7, "#7a5740"); k.box(952, 3.6, 1482.3, 16, 5, .2, "#2b3a68"); for (let i = 0; i < 16; i++) k.box(944.5 + i, 3.6, 1482.1, .5, 5, .2, i % 2 ? "#3a4f8a" : "#33457a"); for (const s of [-1, 1]) { k.box(952 + s * 7.8, 3.6, 1475.8, .35, 6.2, .35, GOLD); k.box(952 + s * 6.2, 1.75, 1477.4, 1, 1.3, .8, "#2b2b30"); } k.box(952, 6.8, 1478.8, 17, .3, 7.6, TEAL); k.box(952, 1.9, 1479, .06, 1.5, .06, "#22242a"); k.ball(952, 2.7, 1479, .07, "#22242a"); solid(952, 1479, 16, 7);
    for (const z of [1466, 1469.5]) for (const x of [945.5, 952, 958.5]) { k.box(x, .5, z, 4, .1, .5, "#b08a5c"); for (const s of [-1.6, 1.6]) k.box(x + s, .28, z, .1, .4, .4, "#33403f"); }
    const sx = 976, sz = 1433; k.box(sx, .65, sz, 3, 1.2, 2.2, "#f0b9c4"); k.box(sx, 1.3, sz, 3.3, .1, 2.5, CREAM); for (const x of [-1.5, 1.5]) for (const z of [-1, 1]) k.box(sx + x, 2, sz + z, .08, 1.5, .08, "#fff"); for (let i = 0; i < 8; i++) k.box(sx - 1.58 + i * .45, 2.8, sz, .45, .16, 2.9, i % 2 ? "#e58a9c" : CREAM); for (let i = 0; i < 8; i++) { k.ball(sx - 1.3 + i * .37, 1.75, sz + .9, .2, ["#f7b6c8", "#bfe0ee", "#fff3df"][i % 3], 1.15); k.post(sx - 1.3 + i * .37, 1.45, sz + .9, .015, .3, "#fff"); } obstacle(sx, sz, 2);
    k.box(991, 1.3, 1431, 2, 2.5, 2, TEAL); k.add(new T.ConeGeometry(1.9, 1, 4).rotateY(PI / 4).translate(991, 3.05, 1431), GOLD); obstacle(991, 1431, 1.5);
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = .45 * Math.sqrt(i / 16); k.add(new T.SphereGeometry(.23, 9, 7).scale(1, 1.2, 1).translate(981.5 + r * Math.cos(a), 3 + .5 * ((i * 7) % 5) / 4, 1430 + r * Math.sin(a)), ["#d8474c", "#f0b84a", "#5aa7c9", "#f39ab2", "#79b36b"][i % 5]); } k.post(981.5, 1.5, 1430, .02, 2.8, "#ddd");
    for (const x of [931, 962, 986]) for (const z of [1411, 1460]) { k.post(x, 2.8, z, .07, 5.6, CREAM); obstacle(x, z, .2); } for (const s of [-1, 1]) { k.box(985 + s * 5, 2.4, 1409.6, .5, 4.8, .5, RED); obstacle(985 + s * 5, 1409.6, .45); } k.box(985, 5.1, 1409.6, 11.5, .9, .5, RED);
    for (let i = 0; i < 34; i++) k.add(new T.ConeGeometry(.17, .4, 3).rotateX(PI).scale(1, 1, .2).translate(931 + i * 1.62, 5.35 - .55 * Math.sin(PI * ((i * 1.62) % 27.5) / 27.5), 1411), [RED, GOLD, TEAL, CREAM][i % 4]);
    for (const [x, z, h] of [[931, 1420, 5], [932, 1456, 5.6], [933, 1470, 4.6], [938, 1484, 5.4], [1040, 1414, 5.6], [1041, 1432, 4.8], [1040, 1452, 5.4], [1039, 1470, 5], [1012, 1413, 4.6], [966, 1452, 4.4]]) { tree(k, x, z, h, ["#5e8a58", "#6f9a55", "#7fa05a"][Math.round(x + z) % 3]); obstacle(x, z, .4); }
    for (let i = 0; i < 40; i++) { const x = 931 + (i * 37) % 112, z = i % 2 ? 1416 + (i % 5) * .5 : 1476 - (i % 4) * .5; if (x > 940 && x < 964 && z > 1440) continue; k.ball(x, .22, z, .16 + .05 * (i % 3), ["#e58a9c", "#f0c25a", "#fff3df", "#b79be0"][i % 4], .8); k.ball(x + .25, .14, z + .1, .2, "#6f9a55", .6); }
    // Striped tents: a fortune teller, a shooting range, a ghost house.
    for (const [x, z, r, a, b] of [[1026, 1420, 4, TEAL, CREAM], [1029, 1470, 3.6, "#6f7fb8", CREAM]]) { for (let i = 0; i < 16; i++) { k.add(new T.CylinderGeometry(r, r, 2.6, 1, 1, true, i * PI / 8, PI / 8).translate(x, 1.4, z), i % 2 ? a : b); k.add(new T.CylinderGeometry(.1, r * 1.12, 2.4, 1, 1, true, i * PI / 8, PI / 8).translate(x, 3.9, z), i % 2 ? b : a); } k.ball(x, 5.2, z, .22, GOLD); k.box(x - r * .97, 1.2, z, .3, 2.1, 1.3, "#33262c"); obstacle(x, z, r); }
    const winter = createWinterMarket({ group, words, material: warm, board, low });
    const cinema = createCinema({ k, group, obstacle, bulbs, pools, words, choose, visit, chime, low });
    k.mesh("The fair", group, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); sign(board(words.fairSign, 9, .8, { bg: null, ink: "#fff0c9" }), 985, 5.1, 1409.32, PI); sign(board(words.fairSign, 9, .8, { bg: null, ink: "#fff0c9" }), 985, 5.1, 1409.88);
    bulbs([[[931, 5.5, 1411], [962, 5.5, 1411], [986, 5.5, 1411]], [[931, 5.5, 1460], [962, 5.5, 1460], [986, 5.5, 1460]], [[931, 5.5, 1411], [931, 5.5, 1460]], [[962, 5.5, 1411], [962, 5.5, 1460]], [[986, 5.5, 1411], [986, 5.5, 1460]], [[944.2, 6.6, 1475.4], [952, 6.6, 1475.4], [959.8, 6.6, 1475.4]]], { spacing: low ? 1.6 : .8, sag: .05, radius: .08 });
    pools.push([985, 1409, 4], [mx, mz, 10], [sx, sz + 2, 4], [CX, CZ, 7], [952, 1472, 8]);

    // THE RIDE. angle: how far the wheel has turned; the party rides in the cabin that was at the bottom.
    let angle = 0, rode = 0, riding = false, wait = 0, home = false; const STEP = 2 * PI / CAB, LAP = 74, base = { x: 985, z: 1447, h: .1 };
    const seat = { x: CX - out.x * .1, z: CZ - out.z * .1, yaw, r: 2.6, kind: "wheel", label: () => words.ride, where: () => words.wheel }, watch = { x: 952, z: 1466, yaw: 0, kind: "bench", label: () => words.fairSeat, where: () => words.fair };
    const shift = [0, 0, 0], floorAt = (x, z) => (Math.abs((x - CX) * side[0] + (z - CZ) * side[1]) < 1.6 && Math.abs((x - CX) * out.x + (z - CZ) * out.z) < 1.6 ? .35 : Math.hypot(x - CX, z - CZ) < 3.6 ? .25 : .1);
    const ground = floor([[929, 1043, 1409, 1474.4]], [[mx, mz, 6.9], [sx, sz, 2.4], [991, 1431, 1.8], [1026, 1420, 4.6], [1029, 1470, 4.2], ...[-4, -2.4, -.8, .8, 2.4, 4].map((e) => [1036.4, 1445 + e, 1.1]), ...cinema.off]), inWinter = floor([[929, 1043, 1409, 1474.4]], winter.round);
    const pl = place({ id: "fair", ...base, name: words.fair, bench: seat, seats: [seat, watch, cinema.seat], enter: () => [985, 1414], face: () => PI / 5, pitch: .12,
      yard: (x, z) => x >= 929 && x <= 1043 && z >= 1409 && z <= 1474.4, get busy() { return riding || rode > .002; },
      foot: (x, z) => floorAt(x - shift[0], z - shift[2]) + shift[1],
      within(x, z) { x -= shift[0]; z -= shift[2]; if (rode > .002) { const u = clamp((x - CX) * side[0] + (z - CZ) * side[1], -1.02, 1.02), v = clamp((x - CX) * out.x + (z - CZ) * out.z, -1.02, 1.02); x = CX + side[0] * u + out.x * v; z = CZ + side[1] * u + out.z * v; } else { [x, z] = ground(x, z); if (winter.open) { [x, z] = inWinter(x, z); [x, z] = ground(x, z); } } return [x + shift[0], z + shift[2]]; },
      seated(kind) { cinema.seated(kind); riding = kind === "wheel"; if (riding) { wait = 1.6; home = false; } else if (rode > .002) home = true; }, leave() { cinema.seated(null); riding = false; rode = 0; home = false; move(); }, shift, get aloft() { return riding && rode > .002; }, lower() { home = true; },
      frame(eye, focus, aspect) { if (cinema.watching) return cinema.frame(eye, focus, aspect); if (rode <= .002 && !riding) return; const g = visit.gaze, a = g.orbit + PI, up = clamp(g.pitch, -.3, .7), px = CX + shift[0], pz = CZ + shift[2], y = .35 + shift[1], d = aspect < .8 ? 2.6 : 2.15; eye.set(px - Math.sin(a) * d, y + 1.62 + .7 * up, pz - Math.cos(a) * d); focus.set(px + Math.sin(a) * 5, y + 1.3 - 4 * up, pz + Math.cos(a) * 5); },
      actions: [cinema.action, ...WINTER_HUTS.slice(0, 5).map(([x, z], i) => ({ x, z: z - 2.6, r: 2.1, label: () => winter.open ? words.hutBuy[i] : "", run: () => { chime(620 + 60 * i); visit.perform(1, "excited", 2.6); return words.hutGot[i]; } })), { x: sx, z: sz + 3.1, r: 2, label: () => words.sweets, run: () => { visit.perform(1, "excited", 3); return words.sweetsGot; } }, { x: mx + 7.2, z: mz + 1.5, r: 2.4, label: () => words.ponies, run: () => { fast = 14; chime(740); visit.perform(1, "excited", 3); return words.poniesOn; } }, { x: 952, z: 1473.4, r: 3, label: () => words.sing, run: () => { visit.perform(0, "excited", 4); visit.perform(1, "laugh", 4); [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => chime(f), i * 260)); return words.sang; } }] });
    function move() { const u = R * Math.sin(rode), y = R * (1 - Math.cos(rode)); shift[0] = side[0] * u; shift[1] = y; shift[2] = side[1] * u; pl.x = base.x + shift[0]; pl.z = base.z + shift[2]; pl.h = base.h + y; }
    let fast = 0, turn = 0;
    return { cinema, winter, get rode() { return rode; }, get riding() { return riding; }, pl,
      step(dt, still, t) {
        cinema.step(dt, still, visit.id); winter.step(t, still, visit.id === "fair" || visit.id === "market");
        const on = visit.place === pl;
        if (on && (riding || rode > .002)) {
          if (home) { rode = rode > PI ? Math.min(2 * PI, rode + dt * Math.max(.4, (2 * PI - rode) * 2.2)) : Math.max(0, rode - dt * Math.max(.4, rode * 2.2)); if (rode < .003 || rode > 2 * PI - .003) { rode = 0; home = false; wait = Infinity; } }
          else if ((wait -= dt) <= 0) { rode += dt * 2 * PI / LAP * Math.min(1, .25 + Math.min(rode, 2 * PI - rode) * 4); if (rode >= 2 * PI - .004) { rode = 0; wait = 6; says?.(words.lapDone); } }
          angle = Math.round(angle / STEP) * STEP; move();
        } else if (on) { const to = Math.round(angle / STEP) * STEP; angle += (to - angle) * (1 - Math.exp(-dt * 2)); }   // it waits with a cabin at the landing
        else if (!still) angle += dt * 2 * PI / 90;
        // Seen from the front the wheel turns the way the ridden cabin goes: up along +side.
        const a = angle + rode; spin.rotation.z = -a * hand;
        for (let i = 0; i < CAB; i++) { const q = a + i * STEP, u = R * Math.sin(q); set(cabins, i, CX + side[0] * u, CY - R * Math.cos(q), CZ + side[1] * u, 0, yaw); } cabins.instanceMatrix.needsUpdate = true;
        fast = Math.max(0, fast - dt); if (!still) turn += dt * (fast > 0 ? .75 : .32); round.rotation.y = turn;
        for (let i = 0; i < 14; i++) { const b = i * PI / 7, r = i % 2 ? 4.9 : 3.5; set(ponies, i, r * Math.sin(b), 1.45 + .28 * Math.sin(turn * 5 + i * 1.7), r * Math.cos(b), 0, b + PI / 2); } ponies.instanceMatrix.needsUpdate = true;
      } };
  })();
  // side in the wheel group's own axes: +1 if its local x runs the way the cabins go.
  function handOf() { const o = new T.Vector3(-.9, 0, -.436).normalize(), y = Math.atan2(o.x, o.z); return Math.sign(Math.cos(y) * -o.z + -Math.sin(y) * o.x) || 1; }
  const hand = handOf(); let says = null;

  /* ---- people out for the evening --------------------------------------- */
  // Two crews, those inside the Glasshouse and everyone else: whichever is out of sight is not drawn at all.
  const crew = (within) => {
    const LOOPS = [[[803, 1424], [851, 1424], [851, 1430.5], [803, 1430.5]], [[859, 1424], [907, 1424], [907, 1430.5], [859, 1430.5]], [[803, 1462], [851, 1462], [851, 1468.5], [803, 1468.5]], [[859, 1462], [907, 1462], [907, 1468.5], [859, 1468.5]], [[852, 1412], [858, 1412], [858, 1484], [852, 1484]], [[935, 1414], [982, 1414], [982, 1426], [963, 1452], [940, 1452], [935, 1444]]].map((pts) => ({ n: 8, where: "out", pts: pts.map(([x, z]) => [x, z, .1]) })).concat(glasshouse.loops).filter((l) => (l.where === "in") === within).sort((a, b) => (a.where === "out") - (b.where === "out"));   // those outside last: from deep in the building they are not counted
    const ROLL = LOOPS.flatMap((l) => Array(low ? Math.ceil(l.n * .4) : l.n).fill(l)), N = ROLL.length, WITHIN = ROLL.filter((l) => l.where !== "out").length, skin = ["#8d5a3c", "#c08a64", "#e0b08a", "#a86f4a"], coat = ["#b0524c", "#b5662f", "#d9b35a", "#3f6f8a", "#e6dccb", "#7a5a80", "#2f3440", "#cf8d95"], trouser = ["#2f3440", "#55606e", "#7a6652", "#3b4a40"], hair = ["#1d1715", "#3a2620", "#6b4630", "#0f0d0d"];
    const mat = lamplit(.2), B = pieces(), mk = (g, n, name, cast = false) => inst(g, mat, n, "Fairfield people " + name, cast), third = Math.ceil(N / 3);
    const torso = mk(B.torso, N, "bodies", true), head = mk(B.head, N, "heads"), caps = B.hair.map((g, j) => mk(g, third, "head hair " + j)), thigh = mk(B.thigh, N * 2, "limbs thighs"), shin = mk(B.shin, N * 2, "limbs shins"), upper = mk(B.upper, N * 2, "limbs arms"), fore = mk(B.fore, N * 2, "limbs forearms"), hand = mk(B.hand, N * 2, "limbs hands"), all = [torso, head, ...caps, thigh, shin, upper, fore, hand];
    const rnd = (i, n) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); }, who = [];
    for (let i = 0; i < N; i++) { const L = ROLL[i].pts, ramps = L.some((p) => p[2] !== L[0][2]), legs = L.map((p, j) => { const q = L[(j + 1) % L.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0], p[1], (q[0] - p[0]) / l, (q[1] - p[1]) / l, l, p[2], (q[2] - p[2]) / l]; }), total = legs.reduce((a, q) => a + q[4], 0), h = .9 + .17 * rnd(i, 4);
      who.push({ legs, total, s: rnd(i, 2) * total, v: (.75 + .5 * rnd(i, 3)) * (ramps || rnd(i, 9) < .5 ? 1 : -1), h, off: (-1.1 + 2.2 * rnd(i, 5)) * (ROLL[i].thin ? .25 : ramps ? .4 : 1), stop: 4 + 20 * rnd(i, 6), rest: 0, ph: rnd(i, 7) * 6, yaw: 0, dx: 0, dz: 0 });
      const top = coat[Math.floor(rnd(i, 10) * 8)], skinOf = skin[Math.floor(rnd(i, 11) * 4)], leg = trouser[Math.floor(rnd(i, 13) * 4)];
      torso.setColorAt(i, C.set(top)); head.setColorAt(i, C.set(skinOf)); caps[i % 3].setColorAt(Math.floor(i / 3), C.set(hair[Math.floor(rnd(i, 12) * 4)]));
      for (const s of [0, 1]) { const j = i * 2 + s; thigh.setColorAt(j, C.set(leg)); shin.setColorAt(j, C); upper.setColorAt(j, C.set(top)); fore.setColorAt(j, C); hand.setColorAt(j, C.set(skinOf)); } }
    for (let i = N; i < third * 3; i++) caps[i % 3].setMatrixAt(Math.floor(i / 3), M.makeScale(0, 0, 0));
    const feet = [new T.Vector3(), new T.Vector3()];
    return { step(dt, still, t, near) {
      near &&= !within || glasshouse.inside(); for (const m of all) m.visible = near; if (!near) return;
      const party = visit.place ? [0, 1].map((i) => visit.walker(i, feet[i])) : [];
      const few = !within && glasshouse.deep() ? WITHIN : N;
      torso.count = head.count = few; caps.forEach((m) => { m.count = Math.ceil(few / 3); }); for (const m of [thigh, shin, upper, fore, hand]) m.count = few * 2;
      who.forEach((p, i) => {
        if (i >= few) return;
        if ((p.stop -= dt) < 0) { p.rest = 2 + 4 * rnd(i, Math.floor(t)); p.stop = p.rest + 8 + 20 * rnd(i, Math.floor(t) + 1); } p.rest = Math.max(0, p.rest - dt); let ride = p.on; const go = !still && p.rest <= 0 && !ride; if (ride && !still) p.s = (p.s + 1.35 * dt) % p.total;
        if (go) { p.s = (p.s + p.v * dt + p.total) % p.total; p.ph += Math.abs(p.v) * dt * 5.4; }
        let s = p.s, leg = p.legs[0]; for (const l of p.legs) { leg = l; if (s < l[4]) break; s -= l[4]; } p.on = leg[6] !== 0; const y = leg[5] + leg[6] * s;
        let x = leg[0] + leg[2] * s - leg[3] * p.off * .6, z = leg[1] + leg[3] * s + leg[2] * p.off * .6, dx = 0, dz = 0;
        for (const q of party) { const a = x - q.x, b = z - q.z, d = Math.hypot(a, b) || .01; if (!ride && d < 1.1 && Math.abs(q.y - y) < 2) { dx += a / d * (1.1 - d); dz += b / d * (1.1 - d); } }
        const e = 1 - Math.exp(-dt * 6); p.dx += (dx - p.dx) * e; p.dz += (dz - p.dz) * e; x += p.dx; z += p.dz;
        const want = Math.atan2(leg[2] * Math.sign(p.v), leg[3] * Math.sign(p.v)) + (go || ride ? 0 : 1.4 * (i % 2 ? 1 : -1)); p.yaw += Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw)) * (1 - Math.exp(-dt * 5));
        // Hips, knees and elbows: the leg behind bends to come through, the arms swing against the legs.
        const h = p.h, c = Math.cos(p.yaw), n = Math.sin(p.yaw), sway = go ? Math.sin(p.ph) : 0, bob = go ? .016 * (1 - Math.cos(p.ph * 2)) - .012 : 0; S.setScalar(h);
        const at = (m, j, side, up, fwd, rx, rz = 0) => set(m, j, x + (c * side + n * fwd) * h, y + up * h, z + (-n * side + c * fwd) * h, rx, p.yaw, rz);
        at(torso, i, 0, .855 + bob, 0, .02); at(head, i, 0, 1.305 + bob, -.02, 0); set(caps[i % 3], Math.floor(i / 3), x - n * .02 * h, y + (1.305 + bob) * h, z - c * .02 * h, 0, p.yaw);
        for (const k of [0, 1]) {
          const j = i * 2 + k, o = k ? .088 : -.088, w = k ? sway : -sway, hip = -.42 * w - (go ? .06 : 0), knee = go ? .12 + .62 * Math.max(0, -Math.cos(p.ph) * (k ? -1 : 1)) : 0;
          at(thigh, j, o, .855 + bob, 0, hip); at(shin, j, o, .855 + bob - .4 * Math.cos(hip), -.4 * Math.sin(hip), hip + knee);
          const q = k ? .182 : -.182, sh = .36 * w + .03, el = -(.2 + (go ? .28 : .05) + .12 * Math.max(0, -w)), ex = -.305 * Math.sin(sh), ey = 1.227 + bob - .305 * Math.cos(sh), ox = q + (k ? .025 : -.025);
          at(upper, j, q, 1.227 + bob, -.022, sh, k ? .08 : -.08); at(fore, j, ox, ey, -.022 + ex, sh + el, k ? .03 : -.03); at(hand, j, ox, ey, -.022 + ex, sh + el, k ? .03 : -.03);
        }
      }); S.set(1, 1, 1); for (const m of all) m.instanceMatrix.needsUpdate = true;
    } };
  };
  const crews = [crew(true), crew(false)];

  // Light on the ground, one mesh.
  const spill = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,200,120,.75)"); r.addColorStop(.5, "rgba(255,180,95,.26)"); r.addColorStop(1, "rgba(255,170,85,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    const m = new T.InstancedMesh(new T.PlaneGeometry(2, 2).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2 }), pools.length); pools.forEach(([x, z, q], i) => m.setMatrixAt(i, M.makeScale(q, 1, q).setPosition(x, .16, z))); m.name = "Fairfield light pools"; m.renderOrder = 2; group.add(m); return m; })();

  // What never moves is left out when it is behind the camera.
  group.traverse((o) => { if (o.isInstancedMesh && /^(Market stalls|Stall goods|Stall lights|Fairfield bulbs|Fairfield light pools)/.test(o.name)) { o.computeBoundingSphere(); o.frustumCulled = true; } });

  return {
    blocks, glasshouse, market, fair, tree,
    // Deep in the building only its own roof and the party throw a shadow.
    shade(off) { group.traverse((o) => { if (!o.isMesh || o.name === "The Glasshouse") return; if (off) { o.userData.cast = o.castShadow; o.castShadow = false; } else if (o.userData.cast !== undefined) o.castShadow = o.userData.cast; }); }, set says(f) { says = f; },
    paint(m) { fair.cinema.paint(m); fair.winter.paint(m); glow.value = m; shine.color.setRGB(.5 + .62 * m, .56 + .46 * m, .62 + .24 * m); for (const l of lights) l.color.setScalar(.62 + 1.1 * m); for (const s of signs) s.color.setScalar(.85 + .1 * m); spill.visible = m > .02; spill.material.opacity = .42 * m; for (const p of distant) p.material.opacity = m * .85; glasshouse.paint(m); glasshouse.shops.paint(m); market.paint(m); },
    step(dt, still, t, x, z) {
      const d = Math.hypot(x - 921, z - 1430), here = visit.id; for (const p of distant) p.visible = d > 260 && glow.value > .02; group.visible = d < 1500; if (!group.visible) return;
      if (d < 900) fair.step(dt, still, t); for (const c of crews) c.step(dt, still, t, d < 210); market.step(); const close = here !== "glasshouse" && (Math.hypot(x - 855, z - 1447) < 95 || Math.hypot(x - 1001, z - 1482) < 70); for (const m of wares) m.visible = close; for (const f of ticks) f(t, still, here, dt, Math.hypot(x - MX, z - 1360));
    }
  };
}
