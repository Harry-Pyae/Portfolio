/*
  THE GLASSHOUSE. Three floors round a tall glass-roofed hall between two wings.
    ground  six shops on the hall, two arcades running into the wings (four shops
            each, a tree court at the end), a supermarket at the back, eight small
            stalls, a fountain where the arcades cross
    first   galleries, a bridge, six shops, a lounge and a games room
    second  the food court at the back, eight shops, a balcony over the square
  Rooms are glasshouse-shops.js, the square outside is glasshouse-square.js.
  One stop holds all of it: level is the player's floor, and foot, within, the
  seats and the actions are that floor's. An escalator carries the whole party
  (guide): walk on to it, or press the button beside it.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";
import { createShops, DUSK } from "./glasshouse-shops.js";
import { createSquare } from "./glasshouse-square.js";
import { createBusyPeople } from "./busy-people.js";
import { DISHES, COURT, HOT, createBoard, piecesLeft } from "./dishes.js";

const PI = Math.PI, clamp = T.MathUtils.clamp, MX = 921, Z0 = 1290, Z1 = 1352, FZ = 1314.6, Y = [.12, 6.45, 12.45], BASE = 17.6, RISE = .84, IN = 14.4, PACE = 1.35;
const IVORY = "#e6ebe2", STONE = "#a9bab0", DARK = "#24443f", BRASS = "#5f8f7e", TILE = "#e6dccb", CREAM = "#f3ece0";
const SKIN = ["#c08a64", "#e0b08a", "#a86f4a", "#8d5a3c", "#d9a27c"], COAT = ["#b0524c", "#b5662f", "#d9b35a", "#3f6f8a", "#e6dccb", "#7a5a80", "#cf8d95", "#2f3440"];
// x off the middle, the floors it joins, where along z it starts and ends.
const RIDES = [{ x: -6, a: 0, b: 1, za: 1342, zb: 1331 }, { x: 6, a: 1, b: 0, za: 1331, zb: 1342 }, { x: -2.6, a: 1, b: 2, za: 1331, zb: 1342 }, { x: 2.6, a: 2, b: 1, za: 1342, zb: 1331 }];

export function createGlasshouse(ctx) {
  const { group, kit, board, sign, bulbs, inst, set, solid, obstacle, place, ticks, pools, shine, tree, floor, words, low, glow, visit, chime, choose } = ctx, W = words;
  const k = kit(), g = kit(), n = kit(), up = kit(), north = kit(), food = kit(), yard = kit(), fine = new T.Vector3();

  // Lit by its own lamps all day; what faces down (ceilings, the undersides of decks) gets the light off the floor.
  const room3 = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); room3.customProgramCacheKey = () => "glasshouse-hall";
  room3.onBeforeCompile = (sh) => { sh.uniforms.lampGlow = glow; sh.vertexShader = "varying float vDown;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvDown = max(0., -normal.y);"); sh.fragmentShader = "uniform float lampGlow; varying float vDown;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (mix(vec3(.12, .115, .105), vec3(.31, .245, .17), lampGlow) + vDown * mix(vec3(.46, .44, .4), vec3(.2, .165, .12), lampGlow));").replace("#include <aomap_fragment>", DUSK(.16, .42)); };
  const stone = new T.MeshLambertMaterial({ vertexColors: true }); stone.customProgramCacheKey = () => "glasshouse-stone"; stone.onBeforeCompile = (sh) => { sh.uniforms.lampGlow = glow; sh.fragmentShader = "uniform float lampGlow;\n" + sh.fragmentShader.replace("#include <aomap_fragment>", DUSK(.42, .62)); };
  // Everyone who is busy: indoors under the lamps, and out on the square.
  const people = createBusyPeople({ group, light: (sh) => { sh.uniforms.lampGlow = glow; sh.fragmentShader = "uniform float lampGlow;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * mix(vec3(.3, .285, .26), vec3(.34, .28, .21), lampGlow);").replace("#include <aomap_fragment>", DUSK(.16, .42)); } });
  const outdoors = createBusyPeople({ group, light: (sh) => { sh.uniforms.lampGlow = glow; sh.fragmentShader = "uniform float lampGlow;\n" + sh.fragmentShader.replace("#include <aomap_fragment>", DUSK(.42, .62)); } });
  /* every name in the building on one sheet */
  const sheet = document.createElement("canvas"); sheet.width = 1024; sheet.height = 2048; const pen = sheet.getContext("2d"), tags = [], known = new Map(); let cells = 0;
  function label(text, w, h, x, y, z, yaw, { bg = "", ink = "#fff2d6" } = {}) {
    const old = known.get(text), i = old?.i ?? cells++, cx = (i % 2) * 512, cy = (i >> 1) * 64, pw = old?.pw ?? Math.min(512, Math.round(64 * w / h)); if (i > 63) return;
    if (!old) { known.set(text, { i, pw });
    if (bg) { pen.fillStyle = bg; pen.fillRect(cx, cy, pw, 64); } let size = 46; do { pen.font = `bold ${size}px Georgia, serif`; size -= 2; } while (pen.measureText(text).width > pw * .92 && size > 12);
    pen.fillStyle = ink; pen.textAlign = "center"; pen.textBaseline = "middle"; pen.fillText(text, cx + pw / 2, cy + 34); }
    const p = new T.PlaneGeometry(w, h), a = p.attributes.uv; for (let j = 0; j < 4; j++) a.setXY(j, (cx + 1 + a.getX(j) * (pw - 2)) / 1024, 1 - (cy + 1 + (1 - a.getY(j)) * 62) / 2048); tags.push(p.rotateY(yaw).translate(x, y, z));
  }
  const join = (list) => { const pos = [], uv = [], idx = []; for (const p of list) { const b = pos.length / 3; pos.push(...p.attributes.position.array); uv.push(...p.attributes.uv.array); for (const i of p.index.array) idx.push(i + b); } const o = new T.BufferGeometry(); o.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); o.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); o.setIndex(idx); return o; };
  const ACT = { desk: "serve", front: "greet", reach: "browse", rest: "phone" };
  const person = (kk, look, x, y, z, yaw) => (kk === yard ? outdoors : people).add({ act: look.sit ? ["talk", "drink", "phone"][Math.round(Math.abs(x * 3 + z)) % 3] : ACT[look.pose], room: kk === n ? "hall" : kk === north ? "mart" : kk === food ? "court" : "square", ...look, x, y, z, yaw });
  const someone = (i, extra) => ({ slim: i % 2 === 0, skin: SKIN[i % 5], hair: ["#1d1715", "#3a2620", "#0f0d0d", "#6b4630"][i % 4], style: i % 2 ? "short" : ["bun", "long", "scarf", "bob"][(i >> 1) % 4], top: COAT[(i * 3) % 8], bottomHex: ["#2f3440", "#55606e", "#7a6652"][i % 3], ...extra });

  /* ---- the outside ---------------------------------------------------- */
  k.box(MX, .06, 1373, 214, .1, 39, "#cfc4b0"); for (let i = 0; i < 26; i++) k.box(818 + i * 8.2, .115, 1373, .1, .01, 39, "#b7ab96");
  for (const s of [-1, 1]) {   // a wing: a shell round the rooms
    const x0 = s < 0 ? 826 : 937, x1 = x0 + 79, cx = (x0 + x1) / 2, w = 79, h = 18.6, outer = s < 0 ? x0 : x1;
    k.box(cx, h / 2, Z1 - .5, w, h, 1, IVORY); k.box(cx, h / 2, Z0 + .5, w, h, 1, IVORY); k.box(outer - s * .5, h / 2, (Z0 + Z1) / 2, 1, h, Z1 - Z0, IVORY); k.box(cx, h - .25, (Z0 + Z1) / 2, w, .5, Z1 - Z0, IVORY);
    k.box(cx, h + .35, (Z0 + Z1) / 2, w + .8, .7, Z1 - Z0 + .8, STONE); for (const y of [5.6, 11, 16.6]) k.box(cx, y, Z1 + .3, w + .6, .55, .9, STONE);
    const bays = 10, step = w / bays;
    for (let i = 0; i < bays; i++) {
      const x = x0 + step * (i + .5), hue = ["#8f4f4a", "#456a68", "#8f5a6a", "#4b5a80", "#7a5a73"][i % 5];
      g.box(x, 2.45, Z1 + .06, step - 1.1, 3.9, .12, "#ffe2ae"); k.box(x, 4.95, Z1 + .8, step - .7, .16, 1.7, hue); k.box(x, 4.72, Z1 + 1.6, step - .7, .5, .08, hue);
      for (const e of [-1, 1]) { k.box(x + e * (step / 2 - .28), 2.7, Z1 + .2, .5, 5.4, .5, STONE); k.box(x + e * step * .14, 2.45, Z1 + .15, .09, 3.9, .1, DARK); }
      for (let j = 0; j < 3; j++) { const u = x + (j - 1) * step * .27, top = ["#d8d2c4", "#2f6a5e", "#b5662f", "#d99a5b", "#3f6f8a"][(i + j) % 5]; if ((i + j) % 4 === 3) { k.box(u, 1, Z1 + .16, .9, .1, .1, "#fff"); k.box(u, 1.2, Z1 + .17, .4, .3, .1, top); } else { k.ball(u, 2.35, Z1 + .17, .13, "#e8dcc8"); k.add(new T.CylinderGeometry(.13, .33 - .1 * (j % 2), 1.35, 8).scale(1, 1, .3).translate(u, 1.5, Z1 + .17), top); } }
      for (const y of [8.3, 13.7]) { g.box(x, y, Z1 + .05, step - 1.8, 3.5, .1, (i * 7 + y) % 3 < 1.2 ? "#ffd99a" : "#7f8f9a"); k.box(x, y - 1.95, Z1 + .25, step - 1.4, .22, .5, STONE); for (const e of [-.5, 0, .5]) k.box(x + e * (step - 1.8), y, Z1 + .12, .12, 3.5, .1, DARK); }
    }
    for (let j = 0; j < 7; j++) for (const y of [3.2, 8.3, 13.7]) { const x = outer + s * .05; g.box(x, y, Z0 + 5 + j * 8.6, .1, 3, 5.8, (j * 5 + y) % 3 < 1.1 ? "#ffd99a" : "#7f8f9a"); k.box(x, y - 1.7, Z0 + 5 + j * 8.6, .4, .2, 6.4, STONE); }
    for (let i = 0; i < 5; i++) { const x = x0 + 8 + i * (w - 16) / 4; k.box(x, h + 1.5, Z0 + 12, 4.2, 1.7, 3, "#aeb4b3"); k.post(x, h + 2.4, Z0 + 12, 1, .2, "#7e8685"); k.box(x, h + .95, Z1 - 9, 5, .6, 1.6, "#7a6652"); for (const e of [-1.6, 0, 1.6]) k.ball(x + e, h + 1.7, Z1 - 9, .85, "#6f9a62"); }
    solid(cx, (Z0 + Z1) / 2, w, Z1 - Z0); k.box(s < 0 ? 865.5 : 976.5, 9, 1284, 79, 18, 12, "#d8cfbe");
  }
  k.box(MX, 9, 1278.3, 32, 18, .6, "#d8cfbe"); k.box(MX, 17.8, 1284, 32, .4, 12, "#d8cfbe"); solid(MX, 1284, 190, 12);
  // The glass roof on its brass ribs, tall enough for three floors, and the open front.
  const R = 16, arc = (t) => [MX + R * Math.cos(t), BASE + R * RISE * Math.sin(t)];
  for (let i = 0; i <= 10; i++) for (let a = 0; a < 12; a++) { const [xa, ya] = arc(a * PI / 12), [xb, yb] = arc((a + 1) * PI / 12), l = Math.hypot(xb - xa, yb - ya); k.add(new T.BoxGeometry(l + .1, .26, .22).rotateZ(Math.atan2(yb - ya, xb - xa)).translate((xa + xb) / 2, (ya + yb) / 2, Z0 + i * 6.2), i % 10 ? "#4f7f6e" : BRASS); }
  for (let a = 1; a < 12; a++) { const [x, y] = arc(a * PI / 12), l = Math.hypot(x - MX, y - BASE); k.box(x, y, (Z0 + Z1) / 2, .12, .12, Z1 - Z0, "#4f7f6e"); k.add(new T.BoxGeometry(.14, l, .14).translate(0, l / 2, 0).rotateZ(Math.atan2(MX - x, y - BASE)).translate(MX, BASE, Z1), BRASS); }
  const vault = new T.Mesh(new T.CylinderGeometry(R, R, Z1 - Z0, 24, 1, true, -PI / 2, PI).rotateX(-PI / 2).scale(1, RISE, 1).translate(MX, BASE, (Z0 + Z1) / 2), new T.MeshLambertMaterial({ color: "#bfe3d6", transparent: true, opacity: .3, side: T.DoubleSide, depthWrite: false, emissive: "#ffd18a", emissiveIntensity: 0 })); vault.name = "Glasshouse glass"; group.add(vault);
  { const e = new T.Shape(); e.absellipse(0, 0, R, R * RISE, 0, PI, false, 0); n.add(new T.ShapeGeometry(e, 20).translate(MX, BASE, Z0 + .2), "#e3d3b8"); }
  k.box(MX, BASE, Z1, 32.4, .6, .8, BRASS); k.box(MX, 6.3, Z1, 32, .7, .8, BRASS); k.box(MX, 12.3, Z1, 32, .4, .5, BRASS); for (let i = -3; i <= 3; i++) k.box(MX + i * 4.4, 12, Z1, .14, 11, .2, BRASS);
  for (const s of [-1, 1]) { for (const u of [6, 15.6]) k.box(MX + s * u, 3, Z1, .7, 6, .7, BRASS); k.box(MX + s * 15.7, 12, Z1, .6, 11.4, .7, BRASS); g.box(MX + s * 10.8, 3, Z1, 8.8, 5.6, .1, "#a9c3cf"); solid(MX + s * 10.8, Z1, 9.6, .8); }
  for (let i = -2.5; i <= 2.5; i++) { k.post(MX + i * 2, .5, Z1 + 3.4, .14, .9, DARK); obstacle(MX + i * 2, Z1 + 3.4, .22); }
  sign(board(words.glasshouseSign, 22, 2.5, { bg: "#17413c" }), MX, 7.95, Z1 + .75); sign(board(words.glasshouseSign, 24, 3.4, { bg: "#17413c" }), 846, 22, Z1 - 8, -.5); k.box(846, 19.8, Z1 - 8.3, .3, 2, .3, DARK);

  /* ---- the hall and the arcades --------------------------------------- */
  const mosaic = (kk, x0, x1, z0, z1, y) => { for (let i = 0; x0 + i * .8 < x1; i++) for (let j = 0; z0 + j * .79 < z1; j++) { const q = Math.sin(i * 12.99 + j * 78.23 + x0) * 43758.5, r = q - Math.floor(q), band = .3 + .24 * Math.sin(i * .33 + Math.sin(j * .11) * 2.4) + .1 * Math.sin(j * .4); if (r < band) kk.add(new T.PlaneGeometry(.68, .3).rotateX(-PI / 2).translate(x0 + i * .8 + (j % 2) * .4, y, z0 + j * .79), r < band * .3 ? "#8b5a62" : r < band * .65 ? "#b48a84" : "#cdb3a6"); } };
  n.box(MX, .07, (Z0 + Z1) / 2, 32, .1, Z1 - Z0, TILE); mosaic(n, MX - 14, MX + 13.8, Z0 + .6, Z1, .124);
  const panes = [], glassAt = (w, h, x, y, z, yaw) => panes.push(new T.PlaneGeometry(w, h).rotateY(yaw).translate(x, y, z));
  // A railing from one spot to another: brass top, glass under it, a post every 1.6 m.
  const rail = (y, x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, m = Math.max(1, Math.round(l / 1.6)); up.add(new T.BoxGeometry(.08, .07, l).rotateY(a).translate(MX + mx, y + 1.05, mz), BRASS); for (let i = 0; i <= m; i++) up.box(MX + x0 + (x1 - x0) * i / m, y + .52, z0 + (z1 - z0) * i / m, .05, 1.04, .05, BRASS); glassAt(l, .86, MX + mx, y + .54, mz, a + PI / 2); };
  const deck = (l, x0, x1, z0, z1, hex = "#efe6d6") => { up.box(MX + (x0 + x1) / 2, Y[l] - .15, (z0 + z1) / 2, x1 - x0, .3, z1 - z0, hex); for (let x = x0 + 1; x < x1 - .5; x += 2) for (let z = z0 + 1 + (Math.round(x - x0) % 4 > 1 ? 1 : 0); z < z1 - .5; z += 2) up.add(new T.PlaneGeometry(.94, .94).rotateX(-PI / 2).translate(MX + x, Y[l] + .008, z), l === 1 ? "#d9c3a6" : "#c9d3cb"); };
  const HUES = ["#2f6a5e", "#6b5648", "#a3694a", "#4d6b5e", "#2f4f8c", "#486b3f"];
  for (const s of [-1, 1]) {
    const side = (a, b) => [Math.min(s * a, s * b), Math.max(s * a, s * b)];
    for (const l of [1, 2]) { deck(l, ...side(10.2, 16), l === 1 ? Z0 : 1300, Z1 - .6); up.box(MX + s * 10.18, Y[l] - .2, (Z0 + Z1) / 2 + (l === 2 ? 5 : 0), .2, .5, l === 2 ? 52 : 62, HUES[l + (s > 0 ? 2 : 0)]); }
    rail(Y[1], s * 10.3, 1297.6, s * 10.3, 1326); rail(Y[1], s * 10.3, 1331, s * 10.3, Z1 - .8); rail(Y[1], s * 10.3, Z1 - .8, s * 14, Z1 - .8); rail(Y[2], s * 10.3, 1300, s * 10.3, 1342);
    // The wing's wall toward the hall, wherever there is no room.
    for (const [a, b] of [[Z0, 1294.2], [1348.6, Z1 - .9]]) n.box(MX + s * 21.2, 9.1, (a + b) / 2, 13.6, 18.1, b - a, "#e9efe4"); n.box(MX + s * 14.5, 5.86, 1321, .3, .62, 60, "#e9efe4"); up.box(MX + s * 14.5, 12.02, 1321, .3, .3, 60, "#e9efe4");
    // Along the rails upstairs: planters with something to smell, and seats between them.
    for (const l of [1, 2]) for (let j = 0; j < 5; j++) { const z = (l === 1 ? 1300.5 : 1304) + j * (l === 1 ? 5.4 : 8.6), x = MX + s * 10.78, y = Y[l]; if (z > 1325 && z < 1332 && l === 1) continue; up.box(x, y + .24, z, .56, .48, 2.1, l === 1 ? "#7a5f4a" : "#5d6a66"); up.box(x, y + .485, z, .6, .03, 2.14, BRASS); for (let q = 0; q < 7; q++) up.ball(x + .08 * (q % 2 ? 1 : -1), y + .66 + .12 * ((q * 3 + j) % 3), z - .84 + q * .28, .23, ["#5e8a58", "#7fa05f", "#6c9a62"][(q + j) % 3], 1.15); for (let q = 0; q < 6; q++) up.ball(x + .14 * (q % 2 ? 1 : -1), y + .95 + .1 * (q % 3), z - .75 + q * .3, .06, [["#e2a3a9", "#fff3df"], ["#f0c25a", "#fff3df"], ["#b79be0", "#e2a3a9"]][(j + l) % 3][q % 2]); for (let q = 0; q < 4; q++) up.ball(x - s * .42, y - .1 - .2 * (q % 3), z - .8 + q * .5, .17, ["#6c9a62", "#7fa05f"][q % 2], 1.5); }
    // The arcade: floor, lit ceiling, the walls past its shops, a tree in a round seat at the end.
    const ax = (d) => MX + s * d; n.box(ax(38.2), .07, FZ, 47.6, .1, 13.6, TILE); mosaic(n, ...(s < 0 ? [MX - 61, MX - 14.6] : [MX + 14.6, MX + 61]), 1308.4, 1321, .124); n.box(ax(38.2), 5.72, FZ, 47.6, .2, 13.8, "#fbf7ee"); for (let i = 0; i < 9; i++) for (const e of [-3.2, 3.2]) g.box(ax(17 + i * 5.2), 5.6, FZ + e, 2.6, .04, .7, "#fff1d2"); for (let i = 0; i < 9; i++) n.box(ax(14.5 + i * 5.9), 5.5, FZ, .4, .3, 13.6, BRASS);
    for (const e of [-1, 1]) n.box(ax(58.8), 2.8, FZ + e * 6.9, 6.6, 5.6, .24, "#e9efe4"); n.box(ax(62), 2.8, FZ, .3, 5.6, 13.8, "#dfe8dc"); g.box(ax(61.8), 2.9, FZ, .06, 4, 10, "#bfe0ee"); for (let q = -2; q <= 2; q++) n.box(ax(61.7), 2.9, FZ + q * 2.5, .1, 4.1, .12, BRASS); for (let q = 0; q < 12; q++) n.ball(ax(61.4), .9 + .35 * (q % 3), FZ - 5 + q * .9, .5, ["#6c9a62", "#5e8a58", "#7fa05f", "#e2a3a9"][q % 4]);
    n.add(new T.CylinderGeometry(1.3, 1.4, .42, 20).translate(ax(57), .33, FZ), "#b08a5c"); n.add(new T.CylinderGeometry(.85, .85, .5, 18).translate(ax(57), .4, FZ), "#7a5f4a"); tree(n, ax(57), FZ, 4.6, "#6c9a62");
    label(W.arcades[s < 0 ? 0 : 1], 5.6, .7, MX + s * 14.2, 5.86, FZ, -s * PI / 2, { ink: "#7a4a2e" });
  }
  // First floor: the deck at the back, the bridge. Second: the food court, the balcony.
  deck(1, -10.2, 10.2, Z0, 1297.6); deck(1, -10.2, 10.2, 1326, 1331); deck(2, -16, 16, 1278.8, 1300, "#e9dfcd"); deck(2, -10.2, 10.2, 1342, Z1 - .6);
  up.box(MX, Y[1] - .2, 1297.6, 20.4, .5, .2, "#5f7a72"); up.box(MX, Y[1] - .2, 1325.95, 20.4, .5, .2, "#5f7a72"); up.box(MX, Y[1] - .2, 1331.05, 20.4, .5, .2, "#5f7a72"); up.box(MX, Y[2] - .2, 1300.05, 20.4, .5, .2, "#8f5a6a"); up.box(MX, Y[2] - .2, 1341.95, 20.4, .5, .2, "#8f5a6a");
  rail(Y[1], -10.3, 1297.5, 10.3, 1297.5); rail(Y[1], -10.3, 1326.1, 10.3, 1326.1); for (const [a, b] of [[-10.3, -7.1], [-4.9, -3.7], [-1.5, 1.5], [3.7, 4.9], [7.1, 10.3]]) rail(Y[1], a, 1330.9, b, 1330.9); rail(Y[2], -10.3, 1299.9, 10.3, 1299.9); for (const [a, b] of [[-10.3, -3.7], [-1.5, 1.5], [3.7, 10.3]]) rail(Y[2], a, 1342.1, b, 1342.1); rail(Y[2], -15.2, Z1 - .7, 15.2, Z1 - .7);
  label(W.food, 7.4, .92, MX, Y[2] - .72, 1300.2, 0, { bg: "#17413c" }); up.box(MX, Y[2] - .72, 1300.1, 7.7, 1.1, .12, BRASS);
  // First floor, the deck at the back: the town in a glass case, two seats with trees beside them, a rug under it all.
  { const y = Y[1], z = 1294; up.add(new T.CylinderGeometry(2.5, 2.5, .012, 32).translate(MX, y + .012, z), "#8b5a62"); up.add(new T.CylinderGeometry(2.25, 2.25, .012, 32).translate(MX, y + .018, z), "#d9c3a6"); up.box(MX, y + .42, z, 2.6, .8, 1.5, "#17413c"); up.box(MX, y + .84, z, 2.7, .05, 1.6, BRASS); up.box(MX, y + .88, z, 2.5, .03, 1.4, "#8fb07a"); up.box(MX, y + .9, z + .1, 2.5, .02, .22, "#6fa9c4"); up.box(MX - .3, y + .95, z + .1, .12, .03, .5, "#d9cdb8");
    for (let i = 0; i < 26; i++) { const q = Math.sin(i * 91.7) * 4e4, r = q - Math.floor(q), a = -1.15 + (i % 13) * .19, b = i < 13 ? -.42 + .2 * r : .32 + .24 * r, h = .1 + .34 * r * r; up.box(MX + a, y + .9 + h / 2, z + b, .1, h, .1, ["#e6ebe2", "#c98a6a", "#d8b98c", "#9fb3bd"][i % 4]); if (i % 3 === 0) up.ball(MX + a + .09, y + .95, z + b + .08, .045, "#5e8a58"); } up.add(new T.TorusGeometry(.17, .012, 5, 18).translate(MX + 1.02, y + 1.1, z - .1), "#d9703f");
    for (const [w, x1, z1, a] of [[2.5, 0, .7, 0], [2.5, 0, -.7, 0], [1.4, 1.25, 0, PI / 2], [1.4, -1.25, 0, PI / 2]]) glassAt(w, .62, MX + x1, y + 1.2, z + z1, a); for (const a of [-1.25, 1.25]) for (const b of [-.7, .7]) up.box(MX + a, y + 1.2, z + b, .03, .64, .03, BRASS); up.box(MX, y + 1.52, z, 2.54, .025, .03, BRASS); label(W.model, 1.9, .26, MX, y + .5, z + .76, 0);
    for (const s of [-1, 1]) { const x = MX + s * 6.6; up.box(x, y + .5, z, 2.6, .1, .62, "#b08a5c"); for (const e of [-1.05, 1.05]) up.box(x + e, y + .25, z, .12, .44, .5, DARK); for (const e of [-1.95, 1.95]) { up.add(new T.CylinderGeometry(.42, .34, .6, 14).translate(x + e, y + .3, z), "#d9cdb8"); up.post(x + e, y + .95, z, .045, .9, "#6d5240"); for (let q = 0; q < 5; q++) up.ball(x + e + .24 * Math.cos(q * 1.26), y + 1.5 + .2 * (q % 2), z + .24 * Math.sin(q * 1.26), .34, ["#6c9a62", "#5e8a58", "#7fa05f"][q % 3]); } }
    // On the bridge: a seat facing the fountain. On the second floor: a photo booth and two machines by the balcony.
    up.box(MX, y + .5, 1327.1, 2.6, .1, .62, "#b08a5c"); for (const e of [-1.05, 1.05]) up.box(MX + e, y + .25, 1327.1, .12, .44, .5, DARK); const t = Y[2], zb = 1343.4;
    for (const [i, x] of [MX - 7.4, MX - 6.1].entries()) { up.box(x, t + .95, zb, 1.1, 1.9, .8, ["#d9703f", "#2f6f9e"][i]); g.box(x - .12, t + 1.15, zb + .41, .7, 1.2, .02, "#dff1f7"); for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) up.post(x - .36 + q * .16, t + .7 + r * .29, zb + .44, .05, .2, ["#d8474c", "#f0b84a", "#5aa7c9", "#7cc3a2", "#6f7fb8"][(q + r * 2 + i) % 5]); up.box(x + .38, t + 1.2, zb + .42, .18, .5, .03, DARK); up.box(x - .12, t + .3, zb + .42, .7, .22, .03, DARK); }
    up.box(MX + 6.7, t + 1.05, zb, 2, 2.1, 1, "#7a5a80"); g.box(MX + 6.7, t + 1.92, zb + .52, 1.7, .26, .03, "#ffe48a"); for (let q = 0; q < 8; q++) up.box(MX + 6.05 + q * .11, t + .95, zb + .52 + .03 * (q % 2), .11, 1.5, .05, q % 2 ? "#e2a3a9" : "#c98a94"); for (let q = 0; q < 4; q++) up.box(MX + 7.35, t + 1.5 - q * .26, zb + .52, .26, .22, .03, ["#e3b08a", "#9cc3dc", "#e2a3a9", "#8fb39a"][q]); }
  // The station clock, hung over the crossing from the food court's edge.
  up.box(MX, 9.9, 1300.6, .12, 1.6, .12, BRASS); up.add(new T.CylinderGeometry(1.35, 1.35, .34, 32).rotateX(PI / 2).translate(MX, 8.6, 1300.6), BRASS); for (const e of [-1, 1]) { up.add(new T.CylinderGeometry(1.2, 1.2, .06, 32).rotateX(PI / 2).translate(MX, 8.6, 1300.6 + e * .17), "#fbf5e8"); for (let i = 0; i < 12; i++) up.add(new T.BoxGeometry(i % 3 ? .05 : .09, .22, .03).translate(0, 1, 0).rotateZ(i * PI / 6).translate(MX, 8.6, 1300.6 + e * .21), "#3a2f2c"); for (const [a, l, w] of [[-.9, .6, .1], [.55, .9, .07]]) up.add(new T.BoxGeometry(w, l, .03).translate(0, l / 2, 0).rotateZ(a * e).translate(MX, 8.6, 1300.6 + e * .23), "#3a2f2c"); }
  // Globes on long cords, at every height.
  for (let i = 0; i < 15; i++) { const x = MX + [-7.6, -3.4, 0, 3.9, 7.9][i % 5], z = 1304 + i * 1.45 + (i % 3), y = 11 + ((i * 7) % 6) * 1.05; k.box(x, (y + 28) / 2, z, .03, 28 - y, .03, "#8a7a62"); g.ball(x, y, z, .34 + .1 * (i % 3), ["#fff1d2", "#ffe2ae", "#ffd9c2"][i % 3]); }
  // The fountain where the arcades meet, and benches.
  n.add(new T.CylinderGeometry(3, 3.1, .55, 28).translate(MX, .36, FZ), "#d9cdb8"); n.add(new T.CylinderGeometry(2.7, 2.7, .03, 28).translate(MX, .65, FZ), "#7fb9c9"); n.post(MX, 1.1, FZ, .3, 1.2, "#d9cdb8"); n.add(new T.CylinderGeometry(1.2, .35, .35, 20).translate(MX, 1.75, FZ), "#d9cdb8"); n.add(new T.CylinderGeometry(1.08, 1.08, .03, 20).translate(MX, 1.92, FZ), "#9fd0dc");
  const bench = (kk, x, z, y = 0, turn = 0) => { const c = Math.cos(turn), s = Math.sin(turn); kk.box(x, y + .5, z, 2.6, .1, .62, "#b08a5c", turn); for (const e of [-1.05, 1.05]) kk.box(x + e * c, y + .28, z - e * s, .12, .4, .5, DARK, turn); };
  bench(n, MX, FZ + 5.6); bench(n, MX, FZ - 5.6); for (const s of [-1, 1]) for (const z of [1297, 1324]) { n.box(MX + s * 9, .45, z, 1.3, .75, 1.3, "#7a5f4a"); tree(n, MX + s * 9, z, 3.9, "#6c9a62"); }
  // Someone to ask: a round desk just inside, and a board of what is where.
  n.add(new T.CylinderGeometry(1.35, 1.35, 1, 24, 1, true).translate(MX, .62, 1337.5), "#17413c"); n.add(new T.RingGeometry(.85, 1.5, 24).rotateX(-PI / 2).translate(MX, 1.14, 1337.5), CREAM); person(n, someone(4, { top: "#f4efe6", apron: "#17413c", badge: true, pose: "desk" }), MX, .12, 1337.5, 0); for (const s of [-1, 1]) n.post(MX + s * 1.3, 1.6, 1337.3, .035, 3, BRASS); n.box(MX, 3.1, 1337.3, 3, .56, .1, "#17413c"); label(W.desk, 2.8, .42, MX, 3.1, 1337.37, 0);

  /* ---- escalators ------------------------------------------------------ */
  const lift = (e, z) => Y[e.a] + (Y[e.b] - Y[e.a]) * clamp((z - e.za) / (e.zb - e.za), 0, 1);
  for (const e of RIDES) { const x = MX + e.x, dy = Y[e.b] - Y[e.a], dz = e.zb - e.za, l = Math.hypot(dy, dz), tilt = -Math.atan(dy / dz), my = (Y[e.a] + Y[e.b]) / 2, mz = (e.za + e.zb) / 2, slab = (w, h, len, u, y, hex) => up.add(new T.BoxGeometry(w, h, len).rotateX(tilt).translate(x + u, my + y, mz), hex);
    slab(2.3, .34, l + .5, 0, -.42, "#8f979d"); for (const s of [-1, 1]) { slab(.12, .5, l + .3, s * 1.06, .02, "#d5d9db"); slab(.14, .09, l + 1, s * 1.06, 1.02, "#23262b"); for (const z of [e.za, e.zb]) { const o = z === e.za ? -Math.sign(dz) : Math.sign(dz), y = z === e.za ? Y[e.a] : Y[e.b]; up.box(x + s * 1.06, y + .5, z + o * .3, .12, .98, .8, "#d5d9db"); up.box(x + s * 1.06, y + 1.02, z + o * .35, .14, .09, .9, "#23262b"); }
      const q = new T.PlaneGeometry(l, .8).rotateY(PI / 2); q.rotateX(tilt); panes.push(q.translate(x + s * 1.06, my + .6, mz)); }
    for (const [z, y] of [[e.za - Math.sign(dz) * .5, Y[e.a]], [e.zb + Math.sign(dz) * .5, Y[e.b]]]) up.box(x, y + .005, z, 2, .02, 1, "#9aa1a6"); }
  const STEPS = 24, steps = inst(new T.BoxGeometry(1.94, .26, .46), new T.MeshLambertMaterial({ color: "#6d757c" }), RIDES.length * STEPS, "Glasshouse escalator steps", false);
  ticks.push((t, still, here) => { steps.visible = here === "glasshouse"; if (!steps.visible) return; RIDES.forEach((e, r) => { for (let i = 0; i < STEPS; i++) { const f = (i / STEPS + (still ? 0 : t * PACE / 11)) % 1, z = e.za + (e.zb - e.za) * f; set(steps, r * STEPS + i, MX + e.x, lift(e, z) - .14, z); } }); steps.instanceMatrix.needsUpdate = true; });

  /* ---- small stalls ----------------------------------------------------- */
  const KIOSKS = [[-7.7, 1303.5], [7.7, 1303.5], [-8.6, 1346.6], [8.6, 1346.6], [-24.4, FZ], [-41.8, FZ], [24.4, FZ], [41.8, FZ]], goods = [
    (x, y, z, i) => n.add(new T.TorusGeometry(.075, .025, 5, 10).rotateX(i % 2 ? 0 : PI / 2).translate(x, y + (i % 2 ? .1 : .03), z), "#a8683a"),
    (x, y, z, i) => { n.post(x, y + .1, z, .045, .2, ["#f2b84b", "#e0566b", "#7cc3a2", "#b99ad0"][i % 4], .06); n.box(x + .02, y + .25, z, .012, .14, .012, "#fff"); },
    (x, y, z, i) => { n.post(x, y + .07 + .03 * (i % 3), z, .045, .14 + .06 * (i % 3), ["#f4efe6", "#e9b9a0", "#c4707c", "#9cc3dc"][i % 4]); g.ball(x, y + .2 + .06 * (i % 3), z, .022, "#ffd99a"); },
    (x, y, z, i) => n.box(x, y + .09, z, .085, .17, .02, COAT[i % 8]), (x, y, z, i) => n.post(x, y + .08, z, .06, .16, ["#3f6f8a", "#2f6a5e", "#d99a5b", "#b5662f"][i % 4]), (x, y, z, i) => { n.box(x, y + .05, z, .09, .09, .18, COAT[(i * 3) % 8]); n.box(x, y + .11, z, .09, .04, .06, CREAM); },
    (x, y, z, i) => { for (const e of [-.04, .04]) n.add(new T.CylinderGeometry(.034, .034, .012, 9).rotateX(PI / 2).translate(x + e, y + .1, z), ["#2c2a2b", "#7a4a2e", "#b5662f"][i % 3]); n.box(x, y + .03, z, .03, .06, .03, BRASS); }, (x, y, z, i) => { for (let q = 0; q < 3; q++) n.ball(x + .035 * (q - 1), y + .19 + .03 * (q % 2), z, .04, ["#e2a3a9", "#fff3df", "#f0c25a", "#b79be0"][(i + q) % 4]); n.post(x, y + .07, z, .035, .14, "#5e7f8c", .05); }];
  const acts = [], stops = [], queue = [];
  KIOSKS.forEach(([dx, z], i) => {
    const x = MX + dx, hue = ["#8f5a6a", "#c4704a", "#7a5a80", "#b5662f", "#3f6f8a", "#2f6a5e", "#24443f", "#c4707c"][i], q = W.stalls[i];
    for (const [a, b, w, d] of [[0, 1, 2.5, .55], [0, -1, 2.5, .55], [1, 0, .55, 1.5], [-1, 0, .55, 1.5]]) { n.box(x + a, .58, z + b, w, .92, d, hue); n.box(x + a, 1.07, z + b, w + .08, .06, d + .08, CREAM); }
    for (const a of [-1.15, 1.15]) for (const b of [-1.15, 1.15]) n.box(x + a, 1.7, z + b, .07, 1.3, .07, BRASS); n.box(x, 2.4, z, 2.9, .12, 2.9, CREAM); n.box(x, 2.62, z, 2.6, .34, 2.6, hue); for (const [a, b, yaw] of [[0, 1.32, 0], [0, -1.32, PI], [1.32, 0, PI / 2], [-1.32, 0, -PI / 2]]) if (Math.abs(a) < .1 || i > 3) label(q.name, 2.4, .3, x + a, 2.62, z + b, yaw);
    for (let j = 0; j < 9; j++) { goods[i](x - 1.05 + j * .26, 1.1, z + 1.05, j); goods[i](x - 1.05 + j * .26, 1.1, z - 1.05, j + 2); if (j < 6) { goods[i](x + 1.02, 1.1, z - .65 + j * .26, j + 1); goods[i](x - 1.02, 1.1, z - .65 + j * .26, j + 3); } }
    person(n, someone(i + 2, { top: CREAM, apron: hue, badge: true, pose: "desk" }), x, .12, z + .1, i % 2 ? 0 : PI * (z > 1340 ? 0 : 1)); stops.push([x, z, 1.75]);
    let turn = 0; acts.push({ x, z, r: 2.7, level: 0, label: () => q.label, run: () => { chime(760); visit.perform(1, "excited", 3); return q.lines[turn++ % q.lines.length]; } });
  });

  /* ---- the supermarket, at the back of the ground floor ------------------ */
  let M = north; const BOX = ["#d8474c", "#f0b84a", "#5aa7c9", "#7cc3a2", "#f4efe6", "#6f7fb8", "#e07b39", "#3f6f8a", "#e2a3a9"];
  M.box(MX, .09, 1284.4, 31, .08, 11.4, "#eef0ee"); for (let i = 0; i < 15; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2) M.box(MX - 14 + i * 2, .135, 1279.7 + j * 1.9, 1.96, .006, 1.86, "#dbe4de"); M.box(MX, 5.6, 1284.4, 31, .16, 11.4, "#fbfbf7"); M.box(MX, 9, 1284.2, 31.6, 6.3, 11, IVORY); for (const s of [-1, 1]) M.box(MX + s * 15.5, 2.8, 1284.4, .2, 5.6, 11.4, "#eef2ea"); M.box(MX, 2.8, 1278.8, 31, 5.6, .2, "#eef2ea");
  for (let i = 0; i < 6; i++) for (const z of [1281.5, 1285, 1288.4]) g.box(MX - 12.5 + i * 5, 5.5, z, 3.4, .04, .3, "#ffffff");
  for (let i = 0; i < 14; i++) { const x = MX - 13.65 + i * 2.1; M.box(x, 1.3, 1279.2, 2.04, 2.4, .6, "#c4cbd1"); g.box(x, 1.4, 1279.52, 1.84, 2, .03, "#cfe9f4"); for (let r = 0; r < 4; r++) for (let q = 0; q < 7; q++) M.box(x - .78 + q * .26, .62 + r * .5, 1279.58, .18, .3, .05, BOX[(i * 2 + r * 3 + (q >> 1)) % 9]); M.box(x + 1.02, 1.4, 1279.62, .05, 2.1, .08, "#8f979d"); } M.box(MX, 2.9, 1279.3, 29.6, .7, .5, "#2b5f78"); label(W.fresh, 8, .56, MX, 2.9, 1279.57, 0);
  const shelf = (x, z0, z1, sides) => { const l = z1 - z0, m = (z0 + z1) / 2; M.box(x, .95, m, .1, 1.7, l, "#d5d9db"); for (let r = 0; r < 4; r++) for (const s of sides) { const y = .3 + r * .42; M.box(x + s * .27, y, m, .46, .04, l, "#eef0ee"); for (let q = 0; q * .3 < l - .2; q++) { const h = .2 + .1 * ((q * 7 + r) % 3) / 2; if ((q * 5 + r * 3) % 11) M.box(x + s * .3, y + .02 + h / 2, z0 + .16 + q * .3, .3, h, .24, BOX[((q >> 1) * 4 + r * 5 + Math.round(Math.abs(x))) % 9]); } M.box(x + s * .505, y, m, .01, .06, l, "#d8474c"); } };
  for (const x of [-9.6, -6.4, -3.2, 3.2, 6.4, 9.6]) { shelf(MX + x, 1281.4, 1286.3, [-1, 1]); M.box(MX + x, 2.2, 1286.35, .8, .4, .05, "#2b5f78"); } shelf(MX - 15.3, 1280.6, 1289, [1]); shelf(MX + 15.3, 1280.6, 1289, [-1]);
  for (let i = 0; i < 5; i++) { const x = MX - 12.8 + i * 1.95; M.box(x, .5, 1288.6, 1.7, .74, 1.2, "#b08a5c"); M.add(new T.BoxGeometry(1.6, .08, 1.15).rotateX(.24).translate(x, .92, 1288.6), "#7a5f4a"); for (let q = 0; q < 15; q++) M.add(new T.IcosahedronGeometry(.115, 0).translate(x - .62 + (q % 5) * .31, 1.12 - .1 * Math.floor(q / 5) + .02 * (q % 2), 1288.2 + .36 * Math.floor(q / 5)), ["#d8474c", "#e07b39", "#7da24e", "#f0c25a", "#8f5f86"][i]); }
  for (const [x, i] of [[5.2, 0], [8.4, 1], [11.6, 2]]) { M.box(MX + x, .55, 1288.4, .8, .86, 2.2, "#2b5f78"); M.box(MX + x, 1, 1288.4, .84, .05, 2.24, "#2c2a2b"); M.box(MX + x - .2, 1.28, 1287.6, .1, .3, .36, "#2c2a2b"); for (let q = 0; q < 4; q++) M.box(MX + x, 1.12, 1288 + q * .36, .2, .2, .2, BOX[(q * 2 + i) % 9]); person(M, someone(i + 5, { top: CREAM, apron: "#2b5f78", badge: true, pose: "desk" }), MX + x + .85, .12, 1288.2, -PI / 2); M.post(MX + x, 1.9, 1289.4, .03, 1.8, "#8f979d"); g.box(MX + x, 2.7, 1289.4, .5, .4, .1, "#bff0c8"); }
  person(M, someone(3, { pose: "reach" }), MX - 4.6, .12, 1283, PI / 2); person(M, someone(6, { pose: "front" }), MX + 8.6, .12, 1284.4, PI / 2); person(M, someone(9, { pose: "reach" }), MX - 11.6, .12, 1287.5, 0);
  for (const s of [-1, 1]) { M.box(MX + s * 14.4, 3.1, Z0 + .1, 3.4, 6.1, .4, "#e3d3b8"); M.box(MX + s * 7.6, .32, Z0 + .1, 10.2, .4, .2, DARK); for (const u of [2.5, 5.05, 7.6, 10.15, 12.7]) M.box(MX + s * u, 2.3, Z0 + .1, .09, 4.3, .14, BRASS); glassAt(10.2, 3.9, MX + s * 7.6, 2.5, Z0 + .1, 0); } M.box(MX, 5.3, Z0 + .1, 32, 1.75, .4, "#2b5f78"); label(W.mart, 8.4, 1.05, MX, 5.3, Z0 + .34, 0);
  { let turn = 0; acts.push({ x: MX, z: 1284.5, r: 3.4, level: 0, label: () => W.basket, run: () => { chime(660); visit.perform(1, "excited", 3); return W.basketGot[turn++ % W.basketGot.length]; } }); }
  // First floor: the wall behind the deck is a small picture gallery.
  M.box(MX, 9.3, Z0 + .1, 32, 6, .4, "#e3d3b8"); for (let i = 0; i < 5; i++) { const x = MX - 9.6 + i * 4.8; M.box(x, 8.9, Z0 + .36, 3, 2.3, .1, BRASS); M.box(x, 8.9, Z0 + .42, 2.7, 2, .06, ["#e3a76f", "#7fa3bd", "#394a7a", "#c4707c", "#8fb39a"][i]); M.box(x, 8.35, Z0 + .46, 2.7, .9, .03, ["#8c5a4a", "#b5662f", "#1f2a4a", "#7a3f4f", "#4d6b5e"][i]); M.add(new T.CircleGeometry(.26, 18).translate(x + .5, 9.3, Z0 + .47), ["#fff3df", "#fff3df", "#f0e6c4", "#ffe0c2", "#fff3df"][i]); for (let q = 0; q < 4; q++) M.box(x - 1 + q * .5, 8.55 + .12 * (q % 2), Z0 + .485, .3, .3 + .2 * ((q + i) % 3), .02, "#2a2f45"); g.box(x, 10.35, Z0 + .6, 1.4, .06, .14, "#ffe2ae"); }

  /* ---- the food court ----------------------------------------------------- */
  const fy = Y[2]; M = food; M.box(MX, 15, 1279, 31.6, 5.4, .3, "#e9dcc4"); for (const s of [-1, 1]) M.box(MX + s * 15.8, 15, 1284.5, .3, 5.4, 12, "#e9dcc4"); M.box(MX, 17.5, 1284.2, 31.6, .2, 11.4, "#fbf7ee");
  const HUE = ["#2f6a5e", "#c2532f", "#8f5a6a", "#7a3f2c", "#cf6f7d"], dishes = [], pans = [], menu = createBoard(HUE), cards = [], strips = [];
  const list = document.createElement("canvas"); list.width = 1024; list.height = 640; const ink = list.getContext("2d");
  const dish = (id, x, y, z, turn = 0, size = 1) => dishes.push([id, x, y, z, turn, size]);
  W.counters.forEach((q, i) => {
    const x = MX - 12.2 + i * 6.1, hue = HUE[i]; M.box(x, fy + .5, 1282.4, 5.4, 1, .8, hue); M.box(x, fy + 1.03, 1282.4, 5.6, .07, .95, CREAM); for (let j = 0; j < 9; j++) M.box(x - 2.4 + j * .6, fy + .5, 1282.82, .5, .74, .03, "#" + new T.Color(hue).lerp(new T.Color("#fff"), j % 2 ? .12 : .2).getHexString()); M.box(x, fy + 3.5, 1282.1, 5.6, .9, .5, hue); label(q.name, 5, .66, x, fy + 3.5, 1282.37, 0);
    // Above the cooks: a photograph of each dish, its name and what it costs.
    M.box(x, fy + 2.45, 1279.52, 5.3, 1.5, .08, "#1d1715"); COURT[i].forEach((id, j) => {
      const [name, cost] = q.dishes[id], u = x - 1.95 + j * 1.3, p = new T.PlaneGeometry(1.25, 1), a = p.attributes.uv; for (let v = 0; v < 4; v++) a.setXY(v, ...menu.uv(i, j, a.getX(v), a.getY(v))); cards.push(p.translate(u, fy + 2.68, 1279.58));
      const cx = j * 256, cy = i * 128; ink.fillStyle = "#1d1715"; ink.fillRect(cx, cy, 256, 128); ink.textAlign = "center"; ink.fillStyle = "#fff2d6"; let px = 42; do { ink.font = `bold ${px}px Georgia, serif`; px -= 2; } while (ink.measureText(name).width > 240 && px > 16); ink.fillText(name, cx + 128, cy + 50); ink.fillStyle = "#f0c25a"; ink.font = "bold 40px Georgia, serif"; ink.fillText(cost, cx + 128, cy + 104);
      const s = new T.PlaneGeometry(1.25, .5), b = s.attributes.uv; for (let v = 0; v < 4; v++) b.setXY(v, (j + b.getX(v)) / 4, 1 - (i + 1 - b.getY(v)) / 5); strips.push(s.translate(u, fy + 1.94, 1279.58));
      // The dish itself under the glass, twice.
      for (const d of [-.3, .3]) dish(id, u + d, fy + 1.07, 1282.38, d * 2 + j, .92); M.box(u, fy + 1.1, 1282.76, .5, .1, .02, "#fff6dc");
    });
    glassAt(5.3, .42, x, fy + 1.3, 1282.84, 0); M.box(x, fy + 1.52, 1282.7, 5.3, .025, .3, "#dfeef2"); for (const e of [-2.6, 0, 2.6]) M.box(x + e, fy + 1.29, 1282.8, .03, .46, .03, BRASS);
    M.box(x, fy + .8, 1279.6, 5.2, 1.6, .7, "#c4cbd1"); for (const e of [-1, 1]) M.box(x + e * 2.95, fy + 2, 1280.8, .2, 4, 3.4, "#f3ece0"); for (let j = 0; j < 5; j++) g.ball(x - 2 + j, fy + 2.95, 1282.5, .09, "#fff1d2");
    // What they cook on: pots and pans, an oven, tubs of ice cream; jars, bowls and boards beside them.
    const top = fy + 1.62; if (i === 1) { for (const e of [-.9, .9]) { M.box(x + e, top + .02, 1279.86, 1.3, .3, .5, "#8f979d"); g.box(x + e, top + .02, 1280.12, .9, .16, .02, "#ff9a4a"); } } else if (i === 4) for (let j = 0; j < 6; j++) { M.add(new T.CylinderGeometry(.17, .15, .16, 14).translate(x - 1.7 + j * .62, top + .08, 1279.7), "#e6ecee"); M.ball(x - 1.7 + j * .62, top + .16, 1279.7, .14, ["#f7ecd2", "#f2a7b8", "#8a5a3c", "#9dbb62", "#b79be0", "#f0c25a"][j], .6); } else if (i === 3) { M.box(x, top + .03, 1279.75, 2.4, .05, .45, "#c9a878"); for (let j = 0; j < 7; j++) M.box(x - .9 + j * .3, top + .08, 1279.75, .16, .06, .24, ["#f08a55", "#d8474c", "#fbf8ef"][j % 3]); M.add(new T.CylinderGeometry(.24, .2, .3, 16).translate(x + 1.8, top + .15, 1279.7), "#8a5a3c"); } else for (let j = 0; j < 4; j++) { const u = x - 1.5 + j * 1, tall = i === 0 ? .2 : .12; M.add(new T.CylinderGeometry(.25, .23, tall, 16).translate(u, top + tall / 2, 1279.75), "#7e8685"); M.add(new T.CylinderGeometry(.225, .225, .02, 16).translate(u, top + tall, 1279.75), i === 0 ? "#d9a24e" : ["#c9691f", "#93ad4e", "#e2a52e", "#eec25a"][j]); pans.push([u, top + tall, 1279.75]); }
    for (let j = 0; j < 5; j++) M.add(new T.CylinderGeometry(.1, .07, .05, 11).translate(x + 2.3, fy + 1.1 + j * .045, 1282.2), CREAM);
    const team = (j, act, u, z, yaw, more = {}) => person(M, someone(j, { top: CREAM, apron: hue, badge: true, act, ...more }), u, fy, z, yaw);
    team(i + 1, "serve", x - 1, 1281.55, 0); team(i + 4, "till", x + 1.9, 1281.55, 0); M.box(x + 1.9, fy + 1.2, 1282.12, .34, .26, .06, DARK); team(i + 6, "cook", x + .6, 1280.42, PI); if (!low) team(i + 9, "cook", x - 1.4, 1280.42, PI);
    // Two waiting to be served, one thinking about it.
    person(M, someone(i * 2 + 11, { act: "phone" }), x + 1.9, fy, 1283.75, PI); if (i % 2 === 0) person(M, someone(i + 14, { act: "greet" }), x + 2, fy, 1284.6, PI); queue.push([x + 1.9, 1283.75, .5], ...(i % 2 === 0 ? [[x + 2, 1284.6, .5]] : []));
    const pick = () => choose({ title: q.name, options: COURT[i].map((id, j) => ({ id, name: q.dishes[id][0], price: q.dishes[id][1], picture: () => menu.picture(i, j) })), done: (id) => { serve(id); chime(700); visit.perform(1, "excited", 3); return W.ordered.replace("{x}", q.dishes[id][0]); } });
    acts.push({ x: x - .6, z: 1284.6, r: 2.3, level: 2, label: () => q.label, run: () => { pick(); } });
  });
  const tables = []; for (const z of [1287.9, 1291.6, 1295.3]) for (let i = 0; i < 6; i++) { const x = MX - 11.3 + i * 4.4 + (z === 1291.6 ? .6 : 0), j = tables.length; tables.push([x, z, 1.22]); M.add(new T.CylinderGeometry(.6, .6, .05, 22).translate(x, fy + .74, z), j % 2 ? "#f3ece0" : "#d8b07c"); M.add(new T.CylinderGeometry(.605, .605, .02, 22).translate(x, fy + .72, z), BRASS); M.post(x, fy + .37, z, .05, .72, DARK); M.add(new T.CylinderGeometry(.3, .32, .04, 16).translate(x, fy + .02, z), DARK); M.box(x, fy + .82, z, .07, .11, .1, ["#2f6a5e", "#b5662f"][j % 2]); M.post(x + .09, fy + .83, z + .04, .02, .13, "#c4362a");
    for (let q = 0; q < 4; q++) { const a = q * PI / 2 + PI / 4, sx = x + .86 * Math.sin(a), sz = z + .86 * Math.cos(a), at = (r, b = 0) => [x + r * Math.sin(a + b), z + r * Math.cos(a + b)]; M.post(sx, fy + .2, sz, .04, .38, DARK); M.add(new T.CylinderGeometry(.19, .19, .06, 14).translate(sx, fy + .39, sz), ["#2f6a5e", "#b5662f", "#3f6f8a"][j % 3]); if ((j * 5 + q * 3) % 7 < 3 && !(low && j % 2)) { const w = j * 3 + q, act = ["eat", "talk", "eat", "eat", "drink", "eat", "phone"][(j * 2 + q * 3) % 7], food = COURT[(j + q * 2) % 5][(j * 3 + q) % 4], [dx, dz] = at(.36), [cx, cz] = at(.44, .62);
      person(M, someone(w, { sit: true, act }), sx, fy, sz, a + PI); dish(food, dx, fy + .755, dz, w, .68); if (act !== "drink") M.post(cx, fy + .83, cz, .032, .12, ["#f2b84b", "#e0566b", "#cfe2ea"][w % 3], .038); } } }
  // The reserved table for two by the rail, over the hall. Whatever is ordered is waiting on it.
  const RESERVED = [MX, 1297.55], mine = new T.Mesh(DISHES.ramen(), room3); mine.name = "Ordered dish"; mine.visible = false; mine.position.set(MX, fy + .755, 1298.55); group.add(mine); let ordered = "";
  M.box(MX, fy + .74, 1298.6, 2.1, .05, .66, "#d8b07c"); M.box(MX, fy + .715, 1298.6, 2.12, .02, .68, BRASS); for (const e of [-.9, .9]) M.box(MX + e, fy + .37, 1298.6, .06, .72, .5, DARK); M.box(MX, fy + .766, 1298.6, .5, .004, .5, "#2f6a5e"); for (const e of [-.72, .72]) { M.post(MX + e, fy + .83, 1298.7, .034, .13, e < 0 ? "#f2b84b" : "#e0566b", .04); M.box(MX + e, fy + .93, 1298.7, .008, .12, .008, "#fff"); } g.ball(MX + .98, fy + .84, 1298.8, .055, "#ffd99a");
  const serve = (id) => { ordered = id; mine.geometry.dispose(); mine.geometry = DISHES[id](); mine.visible = true; };
  bench(M, ...RESERVED, fy - .1); bench(M, MX, 1349.4, fy - .1); for (const s of [-1, 1]) { bench(M, MX + s * 7, 1349.4, fy - .1); M.box(MX + s * 3.4, fy + .35, 1349.5, 1, .7, .8, "#7a5f4a"); for (let q = 0; q < 5; q++) M.ball(MX + s * 3.4 + .3 * Math.cos(q * 1.3), fy + .95 + .16 * (q % 2), 1349.5 + .25 * Math.sin(q * 1.3), .32, ["#6c9a62", "#e2a3a9", "#7fa05f"][q % 3]); }

  /* ---- the rooms ------------------------------------------------------------ */
  const plots = [], room = (kind, x, z, yaw, level, zone) => plots.push({ kind, name: W.shops[kind], x, z, yaw, y: Y[level] - .12, level, zone });
  const slot = (i) => Z0 + 11 + i * 13.6;
  [[0, "clothes", "perfume"], [2, "shoes", "sweets"], [3, "hats", "coats"]].forEach(([i, a, b]) => { room(a, MX - IN, slot(i), PI, 0, "hall"); room(b, MX + IN, slot(i), 0, 0, "hall"); });
  [["books", -35, 1], ["paper", -48.6, 1], ["records", -35, -1], ["art", -48.6, -1], ["tech", 35, 1], ["home", 48.6, 1], ["toys", 35, -1], ["pets", 48.6, -1]].forEach(([a, x, s]) => room(a, MX + x, FZ - s * 6.8, s * PI / 2, 0, x < 0 ? "west" : "east"));
  [[0, "knit", "evening"], [1, "lounge", "arcade"], [2, "jewels", "sport"], [3, "trainers", "plants"]].forEach(([i, a, b]) => { room(a, MX - IN, slot(i), PI, 1, "hall"); room(b, MX + IN, slot(i), 0, 1, "hall"); });
  [[0, "bakery", "cats"], [1, "music", "salon"], [2, "travel", "photo"], [3, "camping", "pottery"]].forEach(([i, a, b]) => { room(a, MX - IN, slot(i), PI, 2, "hall"); room(b, MX + IN, slot(i), 0, 2, "hall"); });
  // Posters: along the arcades' first walls and between the pictures upstairs.
  const bills = []; [[-1, 0], [1, 4]].forEach(([s, o]) => { for (const [j, d] of [[0, 18.4], [1, 24.4]]) { bills.push([o + j, 3.6, 3.6, MX + s * d, 2.7, 1307.86, 0], [o + j + 2, 3.6, 3.6, MX + s * d, 2.7, 1321.34, PI]); } bills.push([o + 1, 5, 5, MX + s * 7.6, 15.2, 1279.2, 0]); }); bills.length -= 1; bills.splice(4, 1);
  const shops = createShops({ kit, group, label, posters: bills, plots, words: W, glow, visit, chime, living: people });
  acts.push(...shops.acts);

  /* ---- the square ------------------------------------------------------------ */
  const square = createSquare({ k: yard, g, person, someone, tree, bench: (x, z, turn) => bench(yard, x, z, 0, turn), label, obstacle, inst, set, ticks, pools, bulbs, words: W.square, visit, chime, low, MX });
  acts.push(...square.acts.map((a) => ({ ...a, level: 0 })));

  /* ---- made ------------------------------------------------------------------- */
  const out = k.mesh("The Glasshouse", group, stone), lit = g.mesh("Glasshouse windows", group, shine), hall = n.mesh("Glasshouse hall", group, room3), floors = up.mesh("Glasshouse floors", group, room3), back = north.mesh("Glasshouse back", group, room3), court = food.mesh("Glasshouse food court", group, room3); yard.mesh("Glasshouse square", group, stone); for (const m of [lit, hall, floors, back, court]) m.castShadow = false;
  // Every dish in the building is one draw: twenty models, set down wherever they are wanted.
  const models = Object.entries(DISHES).map(([id, f]) => [id, f()]), served = new T.BatchedMesh(dishes.length, models.reduce((a, [, q]) => a + q.attributes.position.count, 0), models.reduce((a, [, q]) => a + q.index.count, 0), room3); served.name = "Glasshouse dishes"; served.perObjectFrustumCulled = served.sortObjects = served.frustumCulled = false; group.add(served);
  { const of = Object.fromEntries(models.map(([id, q]) => [id, served.addGeometry(q)])), m = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(0, 1, 0); for (const [id, x, y, z, turn, size] of dishes) served.setMatrixAt(served.addInstance(of[id]), m.compose(fine.set(x, y - .02 * size, z), q.setFromAxisAngle(v, turn), new T.Vector3(size, size, size))); for (const [, q2] of models) q2.dispose(); }
  const photos = new T.Mesh(join(cards), new T.MeshBasicMaterial({ map: menu.texture })); photos.name = "Glasshouse menu photographs"; photos.onBeforeRender = (renderer) => { menu.take(renderer); photos.onBeforeRender = () => {}; }; group.add(photos);
  const written = new T.CanvasTexture(list); written.colorSpace = T.SRGBColorSpace; written.anisotropy = 4; const prices = new T.Mesh(join(strips), new T.MeshBasicMaterial({ map: written })); prices.name = "Glasshouse menu names"; group.add(prices);
  // Steam off the pots, and off the ordered plate while it is hot.
  const PUFF = 4, steam = inst(new T.IcosahedronGeometry(.09, 1), new T.MeshBasicMaterial({ color: "#fff6ea", transparent: true, opacity: .13, depthWrite: false }), (pans.length + 1) * PUFF, "Glasshouse steam", false), puff = new T.Object3D();
  ticks.push((t, still, here) => { steam.visible = !still && here === "glasshouse" && court.visible && level === 2; if (!steam.visible) return; for (let i = 0; i <= pans.length; i++) { const own = i === pans.length, [x, y, z] = own ? [mine.position.x, mine.position.y + .14, mine.position.z] : pans[i], on = !own || (mine.visible && HOT.has(ordered) && piecesLeft(mine.geometry) > 0); for (let j = 0; j < PUFF; j++) { const f = (t * .3 + j / PUFF + i * .17) % 1; puff.position.set(x + .06 * Math.sin(t * 1.3 + j * 2 + i), y + .75 * f, z + .05 * Math.cos(t + j)); puff.scale.setScalar(on ? Math.sin(f * PI) * (own ? .7 : 1.3) * (.6 + f) : 0); puff.updateMatrix(); steam.setMatrixAt(i * PUFF + j, puff.matrix); } } steam.instanceMatrix.needsUpdate = true; });
  const map = new T.CanvasTexture(sheet); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4; const names = new T.Mesh(join(tags), new T.MeshBasicMaterial({ map, transparent: true, alphaTest: .15 })); names.name = "Glasshouse signs"; group.add(names);
  const rails = new T.Mesh(join(panes), new T.MeshBasicMaterial({ color: "#d6eef4", transparent: true, opacity: .16, depthWrite: false, side: T.DoubleSide })); rails.name = "Glasshouse rail glass"; rails.renderOrder = 2; group.add(rails);
  bulbs([-1, 1].map((s) => [[MX + s * 13, 17, Z0 + 2], [MX, 21.5, Z0 + 16], [MX + s * 13, 17, Z0 + 31], [MX, 21.5, Z0 + 46], [MX + s * 13, 17, Z1 - 2]]), { spacing: low ? 1.6 : .8, sag: .05, radius: .08 });
  const drops = inst(new T.IcosahedronGeometry(.05, 0), new T.MeshBasicMaterial({ color: "#e6f6fb" }), low ? 40 : 90, "Fountain drops", false);
  ticks.push((t, still, here) => { drops.visible = here === "glasshouse" && level < 2; if (!drops.visible) return; for (let i = 0; i < drops.count; i++) { const f = ((still ? 0 : t * .9) + i * .618) % 1, a = i * 2.4, r = .2 + 1.9 * f; set(drops, i, MX + r * Math.cos(a), 2 + 1.7 * f - 3.1 * f * f, FZ + r * Math.sin(a)); } drops.instanceMatrix.needsUpdate = true; });
  pools.push([MX, 1360, 13], [846, 1360, 9], [872, 1360, 9], [896, 1360, 9], [946, 1360, 9], [970, 1360, 9], [996, 1360, 9]);

  /* ---- feet, floor by floor ------------------------------------------------- */
  const X = (a, b, c, d) => [MX + a, MX + b, c, d], both = (a, b, c, d) => [X(a, b, c, d), X(-b, -a, c, d)];
  const walks = [
    floor([...shops.level(0).flatMap((r) => r.rects), X(-12.9, 12.9, 1292, 1331), X(-4.6, 4.6, 1330, 1343), ...both(7.4, 12.9, 1330, 1343), X(-12.9, 12.9, 1342.15, 1350.4), ...both(12, 60.4, 1308.8, 1320.4), X(-2.1, 2.1, 1286.6, 1293), X(-14, 14, 1286.75, 1287.5), X(-14, 14, 1280.2, 1281), X(-1.95, 1.95, 1280.2, 1290), ...both(4.3, 5.3, 1280.2, 1287.4), ...both(7.5, 8.5, 1280.2, 1287.4), ...both(10.7, 14, 1280.2, 1287.4), X(-4.6, 4.6, 1349, 1358), ...square.rects],
      [...shops.level(0).flatMap((r) => r.off), ...stops, [MX, FZ, 3.6], [MX, 1337.5, 1.85], [MX - 4.6, 1283, .5], [MX + 8.6, 1284.4, .5], [MX - 11.6, 1287.5, .5], ...[-9, 9].flatMap((x) => [1297, 1324].map((z) => [MX + x, z, 1.1])), [MX - 57, FZ, 1.75], [MX + 57, FZ, 1.75], ...square.off]),
    floor([...shops.level(1).flatMap((r) => r.rects), ...both(11.3, 13.7, 1291, 1350.6), X(-13.7, 13.7, 1291, 1296.9), X(-13.7, 13.7, 1326.7, 1330.4)], [...shops.level(1).flatMap((r) => r.off), [MX, 1294, 1.75], ...[-6.6, 6.6].flatMap((x) => [-1.95, 0, 1.95].map((e) => [MX + x + e, 1294, .72])), ...[-.8, 0, .8].map((e) => [MX + e, 1327.1, .6])]),
    floor([...shops.level(2).flatMap((r) => r.rects), ...both(11.3, 13.7, 1284, 1350.6), X(-14.6, 14.6, 1283.4, 1290), X(-13.7, 13.7, 1284, 1299.3), X(-13.7, 13.7, 1342.7, 1350.6)], [...shops.level(2).flatMap((r) => r.off), ...tables, ...queue, ...[-.95, 0, .95].map((e) => [MX + e, 1298.2, .95]), ...[-7.4, -6.1, 6.2, 7.2].map((x) => [MX + x, 1343.4, .85]), ...[-1, 1].map((s) => [MX + s * 3.4, 1349.5, .85])])
  ];
  let level = 0, ride = null, tail = null, pl = null, tick = 0, near1 = 1, nearV = 0, goX = 0, goZ = 0;
  const onRide = (e, x, z) => [clamp(x, MX + e.x - .74, MX + e.x + .74), clamp(z, Math.min(e.za, e.zb) - 1.9, Math.max(e.za, e.zb) + 1.9)];
  function go(n) { level = n; pl.ACTS = pl.all.acts.filter((a) => a.level === n); pl.SEATS = pl.all.seats.filter((a) => a.level === n); }
  const seat = (l, x, z, yaw, label, r) => ({ x, z, yaw, kind: "bench", level: l, label: () => label, where: () => words.glasshouse, r });
  const sofa = shops.rooms.find((r) => r.P.kind === "lounge"), [sx, sz] = [sofa.P.x - 10.4, sofa.P.z];
  const all = [seat(0, MX, FZ + 5.6, 0, words.fountainSeat), seat(0, MX, FZ - 5.6, PI, words.fountainSeat), ...square.seats.map((q) => seat(0, ...q)), seat(1, sx, sz, PI / 2, W.sofa, 2.2), ...[-6.6, 6.6].map((x) => seat(1, MX + x, 1294, 0, W.restSeat)), seat(1, MX, 1327.1, PI, W.railSeat), { ...seat(2, ...RESERVED, 0), label: () => (ordered ? W.eatSeat : W.railSeat), kind: "reserved" }, seat(2, MX, 1349.4, 0, W.balcony), ...[-7, 7].map((x) => seat(2, MX + x, 1349.4, 0, W.balcony))];
  acts.push({ x: MX, z: FZ - 3.7, r: 1.5, level: 0, label: () => words.coin, run: () => { chime(880); visit.perform(1, "excited", 3); return words.coined; } }, ...RIDES.map((e) => ({ x: MX + e.x, z: e.za - Math.sign(e.zb - e.za) * .9, r: 1.7, level: e.a, label: () => (e.b > e.a ? W.up : W.down), run: () => { board1(e); } })));
  function board1(e) { ride = { e, z: null }; tail = null; }
  pl = place({
    id: "glasshouse", x: MX, z: 1340, h: .12, name: words.glasshouse, bench: all[0], seats: all, actions: acts, face: () => PI, pitch: .36, ownWalls: (x, z) => z < Z1 + .6,
    // Beside the car: on the pavement by the row, in the lane of a car park.
    enter: (x, z) => { ride = tail = null; near1 = 1; nearV = 0; go(0); return z > 1388 ? [x, 1391] : z > 1365 ? [x, z < 1375.4 ? z + 3.5 : z - 3.5] : [MX, 1364]; }, leave: () => { ride = tail = null; go(0); }, up: () => level, meal: (kind) => (kind === "reserved" && mine.visible ? mine.geometry : null), get busy() { return !!ride; }, get indoors() { const h = guest(); return !!h && h.z < Z1; },
    // On the steps or just off either end it is the escalator's height: the floor only changes hands once the party is standing on it.
    foot: (x, z) => { const e = ride?.e || tail?.e; if (e && Math.abs(x - MX - e.x) < 1.1 && z > Math.min(e.za, e.zb) - 2.6 && z < Math.max(e.za, e.zb) + 2.6) return lift(e, z) - .02; if (ride) return Math.min(Y[e.a], Y[e.b]); return level ? Y[level] : z > Z1 ? square.foot(x, z) : Y[0]; },
    // Indoors and upstairs the walls are its own; out on the square they may wander off.
    yard: (x, z) => level > 0 || !!ride || !!tail || z < Z1 + 1, off: walks[0].off, far: 170,
    within: (x, z) => { if (ride?.z != null) return onRide(ride.e, x, z); const p = walks[level](x, z); if (tail) { const q = onRide(tail.e, x, z); if (Math.hypot(q[0] - x, q[1] - z) < Math.hypot(p[0] - x, p[1] - z)) return q; } return p; },
    route: (x, z, tx, tz) => { if (ride || tail) return [tx, tz]; const o = level === 0, front = o && (z > Z1) !== (tz > Z1); if (front && shops.roomAt(x, z, 0) < 0 && shops.roomAt(tx, tz, 0) < 0) return Math.abs(x - MX) > 3.8 ? [MX + Math.sign(x - MX) * 3, z > Z1 ? Z1 + 5 : Z1 - 3] : [clamp(tx, MX - 3.6, MX + 3.6), z > Z1 ? Z1 - 3 : Z1 + 5]; return shops.route(x, z, tx, tz, level) || [tx, tz]; },
    // Walk on and it carries the party up: the player keeps to one side, so two fit abreast.
    guide(v, dt, still) {
      tick = dt; goX = v.vx; goZ = v.vz;
      if (tail && (tail.t -= dt) < 0) tail = null;
      if (!ride) { if (v.resting || !dt) return false; for (const e of RIDES) { const d = Math.sign(e.zb - e.za), a = (v.z - e.za) * d; if (level === e.a && tail?.e !== e && Math.abs(v.x - MX - e.x) < .95 && a > -.75 && a < .4 && v.vz * d > .35) { board1(e); break; } } if (!ride) return false; }
      const { e } = ride, d = Math.sign(e.zb - e.za), end = e.zb + d * 1.5; if (ride.z == null) ride.z = v.z; if (still) ride.z = end;
      ride.z += d * dt * PACE; v.z = ride.z; v.x += (MX + e.x - .34 - v.x) * (still ? 1 : 1 - Math.exp(-dt * 4)); const w = d > 0 ? 0 : PI; v.yaw += Math.atan2(Math.sin(w - v.yaw), Math.cos(w - v.yaw)) * (1 - Math.exp(-dt * 5));
      if ((ride.z - end) * d >= 0) { ride = null; tail = { e, t: 2.6 }; go(e.b); } return true;
    },
    // Indoors the camera keeps the way the player is looking and only comes nearer: it follows in through the door, and
    // stops short of a room's walls. Never moved sideways: at a door that would throw it over the player's head and spin it round.
    frame(eye, focus) {
      const dx = eye.x - focus.x, dz = eye.z - focus.z, l = Math.hypot(dx, dz) || 1, n = ride || focus.z > Z1 ? -1 : shops.roomAt(focus.x, focus.z, level); let wall = l, want = l;
      if (ride && dx) want = Math.min(l, 1.8 * l / Math.abs(dx));   // on the steps: nearer than the next escalator
      // Off the escalator on the second floor the player stands between the machines and the photo booth: nearer than either.
      if (level === 2 && dx && Math.abs(focus.x - MX) < 4.6) { const m = (4.9 - Math.sign(dx) * (focus.x - MX)) / Math.abs(dx / l), z = focus.z + dz / l * m; if (z > 1342.4 && z < 1344.4) want = Math.min(want, Math.max(1.8, m)); }
      if (n >= 0) [wall, want] = shops.behind(n, focus.x, focus.z, dx / l, dz / l, l, goX, goZ);
      else if (!ride && focus.z < Z0 + [0, 7, 9][level]) { const z0 = [1280, 1290.9, 1283.4][level]; if (dx) wall = Math.min(wall, Math.max(.3, (14.2 - Math.sign(dx) * (focus.x - MX)) / Math.abs(dx / l))); if (dz < 0) wall = Math.min(wall, Math.max(.3, (z0 - focus.z) / (dz / l))); }
      // Along the line of sight, so the tilt holds; a damped spring, so it starts and stops softly.
      if (tick) { const w = 6.5, s = Math.min(tick, .05), x = near1 - want / l, q = (nearV + w * x) * s, e = Math.exp(-w * s); nearV = (nearV - w * q) * e; near1 = want / l + (x + q) * e; } else { near1 = want / l; nearV = 0; } const h = Math.min(wall, near1 * l); if (h > l - .01) return;
      eye.x = focus.x + dx / l * h; eye.z = focus.z + dz / l * h; eye.y = Math.min(focus.y + (eye.y - focus.y) * h / l + .5 * Math.max(0, 1.1 - h), Y[ride ? Math.max(ride.e.a, ride.e.b) : level] + 4.7);
    }
  });
  pl.all = { acts: pl.ACTS, seats: pl.SEATS }; go(0);

  /* ---- what can be seen from the player ------------------------------------ */
  const guest = () => (visit.place === pl ? visit.walker(1, fine) : null);
  // The player's own floor in full, both floors on an escalator; elsewhere only the shop fronts.
  const see = (p) => front(p) && (!guest() || Math.abs(guest().z - p.z) < 26 || p.zone !== "hall") && (!guest() || p.level === level || (!!ride && p.level === ride.e.b));
  function front(p) {
    const h = guest(); if (!h || h.z > Z1) return p.zone === "hall" && p.level === 0 && (!h || Math.abs(h.x - MX) < 24);
    const dx = h.x - MX, d = Math.abs(dx); if (p.level !== level) return !ride && !tail ? Math.abs(p.level - level) < 2 && d < IN && p.zone === "hall" : p.zone === "hall";
    if (p.zone === "hall") return d < 30; return level === 0 && ((d > IN && (dx > 0) === (p.zone === "east")) || (h.z > 1298 && h.z < 1331));
  }
  ticks.push((t, still, here, dt, d) => { const near = here === "glasshouse" || d < 70; shops.step(near, see, front); for (const m of [hall, floors, back, rails, names]) m.visible = near || d < 260; const h = near && guest(), outside = h && h.z > Z1; back.visible = near && (level < 2 || (!!h && h.z > 1316)) && !(outside && Math.abs(h.x - MX) > 14); court.visible = near && !!h && !outside && (level > 0 || h.z > 1318); for (const m of [served, photos, prices]) m.visible = court.visible && level === 2; served.visible &&= h.z < 1322;
    const here2 = here === "glasshouse" && near; people.step(t, still, h, (r) => (r === "hall" ? level === 0 || !!ride : r === "mart" ? level === 0 && back.visible : r === "court" ? court.visible && level > 0 : shops.shown(+r.slice(1))), here2 && !outside || near && !h); outdoors.step(t, still, h, () => true, near && (!h || outside || h.z > 1330)); });
  const y0 = Y[0] - .02, y1 = Y[1] - .02, y2 = Y[2] - .02, thin = (l) => ({ ...l, thin: true }), L = (n0, where, ...p) => ({ n: n0, where, pts: p.map(([x, z, y = y0]) => [MX + x, z, y]) });
  return {
    out, shops, get level() { return level; }, get riding() { return !!ride; }, plots,
    inside: () => { const h = guest(); return !!h && h.z < Z1; }, // Can none of the city be seen? Well in, or by the doors with the camera (looking: its direction's z) turned away from them.
    deep: () => { const h = guest(); return !!h && (h.z < 1337 || (h.z < Z1 - .5 && (Math.abs(h.x - MX) > IN || ctx.looking() < -.76))); },
    // [x, z, y] rounds for the crowd (fairfield.js): on a sloping leg they stand still and are carried.
    loops: [...square.loops, L(9, "hall", [-11.4, 1294], [11.4, 1294], [11.4, 1349], [-11.4, 1349]), L(3, "hall", [-3, 1322.5], [3, 1322.5], [3, 1333], [-3, 1333]), L(6, "in", [-17, 1310.6], [-54, 1310.6], [-54, 1318.6], [-17, 1318.6]), L(6, "in", [17, 1310.6], [54, 1310.6], [54, 1318.6], [17, 1318.6]),
      thin(L(5, "in", [-13, 1291.4, y1], [13, 1291.4, y1], [13, 1296.6, y1], [-13, 1296.6, y1])), thin(L(4, "in", [-13, 1299, y1], [-11.9, 1299, y1], [-11.9, 1349, y1], [-13, 1349, y1])), thin(L(4, "in", [13, 1299, y1], [11.9, 1299, y1], [11.9, 1349, y1], [13, 1349, y1])), thin(L(7, "in", [-13.4, 1286, y2], [13.4, 1286, y2], [13.3, 1300, y2], [12.2, 1306, y2], [12.2, 1346.4, y2], [-12.2, 1346.4, y2], [-12.2, 1306, y2], [-13.3, 1300, y2])),
      L(5, "in", [-6, 1346], [-6, 1342], [-6, 1331, y1], [-6, 1328.4, y1], [6, 1328.4, y1], [6, 1331, y1], [6, 1342], [6, 1346]), L(5, "in", [-2.6, 1328.8, y1], [-2.6, 1331, y1], [-2.6, 1342, y2], [-2.6, 1345, y2], [2.6, 1345, y2], [2.6, 1342, y2], [2.6, 1331, y1], [2.6, 1328.8, y1])],
    paint(m) { vault.material.emissiveIntensity = .34 * m; names.material.color.setScalar(.95 - .06 * m); }
  };
}
