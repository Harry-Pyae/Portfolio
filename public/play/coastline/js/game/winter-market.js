/*
  THE WINTER MARKET. When the season turns, six timber huts with snow on their
  roofs open along the front of the fair, with a tall fir in lights beside them:
  hot chocolate, glass baubles, gingerbread, knitwear, roast nuts and candles.
  In the district's own metres; hidden, and out of everyone's way, the rest of
  the year.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";
import { kit as makeKit } from "./vertex-kit.js";
import { bulbMesh, strand } from "./bulbs.js";

const PI = Math.PI, TRIM = ["#b0483c", "#2c5f8a", "#3f8f7a", "#7a5a80", "#a9602f", "#35506e"], CREAM = "#fff0d8", WOOD = "#84533a", GOLD = "#e6b04b", Z = 1421.4, FIR = [977.4, 1421.6];
export const WINTER_HUTS = TRIM.map((_, i) => [935.4 + i * 6.2, Z]);

export function createWinterMarket({ group, words, material, board, low }) {
  const market = new T.Group(); market.name = "Winter market"; market.visible = false; group.add(market);
  const k = makeKit(), lamps = [], steam = [], signs = [];
  WINTER_HUTS.forEach(([X, Zz], i) => {
    // The hut's own front is +z and it is turned to face the path, which runs along -z.
    const trim = TRIM[i], turn = (g, hex) => k.add(g.rotateY(PI).translate(X, 0, Zz), hex);
    const box = (x, y, z, w, h, d, hex, r = 0) => turn(new T.BoxGeometry(w, h, d).rotateZ(r).translate(x, y, z), hex), ball = (x, y, z, r, hex, sy = 1) => turn(new T.IcosahedronGeometry(r, 1).scale(1, sy, 1).translate(x, y, z), hex), pot = (x, y, z, r, h, hex, r2 = r) => turn(new T.CylinderGeometry(r2, r, h, 9).translate(x, y, z), hex);
    const lamp = (x, y, z) => lamps.push([X - x, y, Zz - z]);
    box(0, .14, .2, 3.6, .08, 2.6, "#a07050");
    for (let j = -6; j <= 6; j++) { const u = j * .268, hue = ["#a5653f", "#b57046", "#9b5d3a"][(j + 6) % 3], rise = (6 - Math.abs(j)) * .1; box(u, 1.34, -.95, .26, 2.4, .08, hue); box(u, .66, .84, .26, .96, .08, hue); box(u, 2.5 + rise / 2, .98, .26, .14 + rise, .07, hue); }
    for (const s of [-1, 1]) {
      for (const z of [-.92, .95]) box(1.66 * s, 1.36, z, .13, 2.44, .13, WOOD); for (let j = 0; j < 6; j++) box(1.66 * s, .27 + j * .2, 0, .08, .19, 1.8, "#a5653f");
      box(.96 * s, 2.86, .04, 2.12, .1, 2.6, trim, -s * .38); box(.96 * s, 2.96, .04, 2.16, .12, 2.66, "#eef4f6", -s * .38); box(.96 * s, 2.86, 1.36, 2.14, .13, .05, CREAM, -s * .38);
      ball(1.52 * s, 2.16, 1.12, .1, "#fff2cf", 1.3); lamp(1.52 * s, 2.16, 1.12);
    }
    box(0, 1.18, .88, 3.6, .08, .72, "#d8a468"); box(0, 1.5, -.76, 3, .06, .3, WOOD); for (let j = 0; j < 9; j++) pot(j * .34 - 1.36, 1.68, -.76, .1, .3, j % 2 ? trim : CREAM);
    // Whoever keeps it, in a hat and a scarf.
    const skin = ["#c98f68", "#8d5a3c", "#e0b08a"][i % 3]; pot(0, 1.12, -.12, .24, .74, trim, .15); ball(0, 1.68, -.12, .15, skin, 1.12); pot(0, 1.83, -.12, .155, .13, CREAM, .12); ball(0, 1.93, -.12, .06, trim); turn(new T.TorusGeometry(.13, .05, 6, 14).rotateX(PI / 2).translate(0, 1.51, -.12), CREAM);
    for (const s of [-1, 1]) { turn(new T.CapsuleGeometry(.055, .34, 3, 7).rotateX(-1.05).translate(s * .23, 1.28, .06), trim); ball(s * .23, 1.23, .27, .055, skin); ball(s * .052, 1.7, .02, .016, "#2b2220"); }
    if (i === 0) { for (let j = -3; j <= 3; j++) { const x = j * .42; pot(x, 1.31, .92, .07, .18, j % 2 ? "#b0483c" : CREAM, .088); pot(x, 1.4, .92, .08, .015, "#5c3828"); ball(x, 1.42, .92, .035, "#fff8ee"); } pot(-1.2, 1.45, -.2, .2, .5, "#c9a15a"); steam.push([X, 1.45, Zz - .92], [X + 1.2, 1.75, Zz + .2]); }
    if (i === 1) for (let j = -4; j <= 4; j++) { const y = 2.02 + .16 * Math.cos(j * 2), hue = [GOLD, "#b0483c", "#6fb9c0", "#c9d6de"][(j + 4) % 4]; box(j * .36, (2.42 + y) / 2, 1.02, .01, 2.42 - y, .01, GOLD); ball(j * .36, y, 1.02, .1, hue); ball(j * .36, 1.29, .9 + (j % 2) * .12, .075, hue); }
    if (i === 2) for (let j = -4; j <= 4; j++) { const x = j * .36, hue = "#b0713c"; box(x, 1.34, .95, .11, .17, .04, hue); ball(x, 1.49, .95, .075, hue); for (const s of [-1, 1]) { box(x + s * .08, 1.38, .95, .11, .045, .04, hue, s * .4); box(x + s * .04, 1.24, .95, .05, .1, .04, hue); ball(x + s * .028, 1.5, 1.018, .011, CREAM); } for (const y of [1.3, 1.37]) ball(x, y, .975, .012, CREAM); }
    if (i === 3) for (let j = 0; j < 9; j++) { const x = (j % 5 - 2 + (j > 4 ? .5 : 0)) * .55, y = 1.29 + (j > 4 ? .16 : 0), hue = [CREAM, "#b0483c", "#3f8f7a", "#35506e"][j % 4]; box(x, y, .88, .46, .14, .4, hue); box(x, y, 1.09, .47, .04, .01, GOLD); }
    if (i === 3) for (let j = -3; j <= 3; j++) box(j * .42, 2.1, 1.0, .2, .6, .05, ["#b0483c", CREAM, "#35506e"][(j + 3) % 3]);
    if (i === 4) { pot(.5, 1.32, .88, .4, .16, "#33363c", .46); for (let j = 0; j < 26; j++) ball(.5 + Math.sin(j * 2.4) * Math.sqrt(j) * .078, 1.42, .88 + Math.cos(j * 2.4) * Math.sqrt(j) * .078, .055, j % 2 ? "#7c4527" : "#a4622f", .8); for (let j = 0; j < 4; j++) turn(new T.ConeGeometry(.09, .24, 8).rotateX(PI).translate(-1.2 + j * .3, 1.36, .9), CREAM); steam.push([X - .5, 1.5, Zz - .88]); }
    if (i === 5) for (let j = -4; j <= 4; j++) { const h = .16 + .07 * ((j + 4) % 3); pot(j * .36, 1.22 + h / 2, .92, .062, h, j % 2 ? CREAM : "#e3a65c"); ball(j * .36, 1.27 + h, .92, .025, "#ffe2a0", 1.8); lamp(j * .36, 1.27 + h, .92); }
    const name = board(words.huts[i], 2.5, .4, { bg: trim, ink: CREAM, px: 64 }); name.position.set(X, 2.62, Zz - 1.05); name.rotation.y = PI; market.add(name); signs.push(name.material);
    lamps.push(...strand([[X - 1.95, 2.52, Zz - 1.42], [X, 3.28, Zz - 1.42], [X + 1.95, 2.52, Zz - 1.42]], { spacing: .3, sag: .03 }).bulbs);
  });
  // The fir: seven skirts of boughs, snow on their edges, a star; and its lights, winding up.
  const [FX, FZ] = FIR, tall = 11; k.add(new T.CylinderGeometry(.24, .34, 1.8, 8).translate(FX, .9, FZ), "#6d5240"); k.add(new T.CylinderGeometry(1.1, .95, .5, 12).translate(FX, .3, FZ), WOOD);
  for (let i = 0; i < 7; i++) { const y = 1.3 + i * 1.32, r = 2.9 * (1 - i / 7.6); k.add(new T.ConeGeometry(r, 2.4, 11).rotateY(i).translate(FX, y + 1.2, FZ), i % 2 ? "#2f6a54" : "#28604d"); for (let j = 0; j < 11; j++) { const a = j * PI * 2 / 11 + i; k.add(new T.IcosahedronGeometry(.2 * (1 - i / 11), 0).scale(1.4, .5, 1.4).translate(FX + r * .93 * Math.sin(a), y + .1, FZ + r * .93 * Math.cos(a)), "#eef4f6"); } }
  for (let i = 0; i < 2; i++) k.add(new T.OctahedronGeometry(.42).scale(1, 1.3, .35).rotateZ(i * PI / 2).translate(FX, tall + .4, FZ), "#ffd97a");
  const tree = Array.from({ length: low ? 70 : 150 }, (_, i, f = i / (low ? 70 : 150)) => { const a = f * PI * 2 * 9, r = 2.75 * (1 - f * .93) + .12; return [FX + r * Math.sin(a), 1.5 + f * 9.3, FZ + r * Math.cos(a)]; });
  const mesh = k.mesh("Winter huts", market, material); mesh.castShadow = true;
  const warm = bulbMesh(T, lamps, { radius: .05, palette: ["#ffdf92", "#fff1c4"], name: "Hut lamps" }), lit = bulbMesh(T, tree, { radius: .085, palette: ["#ffd98f", "#ff8a6b", "#8fd8d2", "#ffe9b8"], name: "Fir lights" }); for (const b of [warm, lit]) { b.computeBoundingSphere(); market.add(b); }
  // Steam off the pans.
  const PUFFS = 6, haze = new T.InstancedMesh(new T.IcosahedronGeometry(.1, 1), new T.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: .16, depthWrite: false }), steam.length * PUFFS); haze.name = "Hut steam"; haze.frustumCulled = false; market.add(haze);
  const M = new T.Matrix4(), C = new T.Color();
  return {
    get open() { return market.visible; }, set open(on) { market.visible = on; },
    // Round these nobody walks while it is open: [x, z, radius].
    round: [...WINTER_HUTS.flatMap(([x, z]) => [[x - .9, z, 2], [x + .9, z, 2]]), [...FIR, 1.6]],
    pools: [...WINTER_HUTS.map(([x, z]) => [x, z - 2.4, 3.2]), [...FIR, 5]],
    step(t, still, near) {
      if (!market.visible) return; haze.visible = near && !still;
      if (haze.visible) { steam.forEach(([x, y, z], i) => { for (let j = 0; j < PUFFS; j++) { const f = (t * .3 + j / PUFFS + i * .2) % 1, s = (.35 + 1.5 * f) * Math.sin(PI * f); haze.setMatrixAt(i * PUFFS + j, M.makeScale(s, s, s).setPosition(x + .12 * Math.sin(t + j * 2 + i), y + f * .9, z)); } }); haze.instanceMatrix.needsUpdate = true; }
      if (near && !still) { tree.forEach((_, i) => { C.set(lit.userData.base[i]).multiplyScalar(.8 + .3 * Math.sin(t * 1.3 * (1 + (i * 7 % 5) * .13) + i * 2.4)); lit.setColorAt(i, C); }); lit.instanceColor.needsUpdate = true; }
    },
    paint(m) { warm.material.color.setScalar(.66 + 1.2 * m); lit.material.color.setScalar(.55 + 1.35 * m); for (const s of signs) s.color.setScalar(.85 + .1 * m); }
  };
}
