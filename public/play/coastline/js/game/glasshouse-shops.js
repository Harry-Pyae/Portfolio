/*
  THE SHOPS. createShops builds one room a plot: { kind, name, x, z, yaw, y,
  level, zone }, x and z the middle of its doorway, yaw 0 when going in is +x.
  A room is in its own metres: u along the front, v from the glass inward.
    0 to 1.9   the dressed windows either side of the door
    2.4 to 3.8 the way in; aisles to 9.6 with a gap across at 6.85; the desk at 11
  A room is its goods in one mesh; its shell, front and windows go with the
  others of that floor (fronts), which is all that is drawn of other floors.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";
import { figure } from "./figures.js";
import { MORE, BUILD } from "./glasshouse-rooms.js";

const PI = Math.PI, clamp = T.MathUtils.clamp;
export const DEEP = 13.6;
// After dark the moon is mostly kept out and the room's own lamps do the lighting: how much of the moon, of the sky, is left.
export const DUSK = (moon, sky) => `#include <aomap_fragment>\nreflectedLight.directDiffuse *= mix(1., ${moon.toFixed(2)}, lampGlow); reflectedLight.indirectDiffuse *= mix(1., ${sky.toFixed(2)}, lampGlow);`;
const KINDS = {
  ...MORE,
  clothes: { hue: "#2f6a5e", floor: ["#c9a27a", "#bd9268"], wall: "#f4e6d8" }, knit: { like: "clothes", hue: "#a3694a", floor: ["#d8c2a4", "#ccb494"], wall: "#f6ecdf" }, evening: { like: "clothes", hue: "#4a3150", floor: ["#6d5560", "#624b56"], wall: "#ead9e0" }, coats: { like: "clothes", his: true, hue: "#2f3f55", floor: ["#8d6b4c", "#805f42"], wall: "#e9e2d6" },
  shoes: { hue: "#b5662f", floor: ["#d9d4c8", "#c8c2b4"], wall: "#e6ecee" }, trainers: { like: "shoes", hue: "#c2532f", floor: ["#c9ccce", "#bcc0c3"], wall: "#f1efe9" },
  hats: { hue: "#3f6f8a", floor: ["#b98d62", "#ad8055"], wall: "#eaf0e2" },
  perfume: { hue: "#7a5a80", floor: ["#efe6ec", "#dccfdb"], wall: "#f6eef4" },
  sweets: { hue: "#cf6f7d", floor: ["#fbeff0", "#f1c9ce"], wall: "#fff3ec" },
  toys: { hue: "#c98a35", floor: ["#f3dfb0", "#a9cbd0"], wall: "#fbf3dd" },
  books: { hue: "#4d6b5e", floor: ["#9a7350", "#8d6745"], wall: "#efe6d2" },
  paper: { hue: "#3f7f8c", floor: ["#e6dcc6", "#d9ceb6"], wall: "#f3f1e6" },
  records: { hue: "#b5603f", floor: ["#5b4a42", "#52423b"], wall: "#e8d8c2" },
  art: { hue: "#3d4f80", floor: ["#cfc9bd", "#c4beb1"], wall: "#f5f3ee" },
  tech: { hue: "#24443f", floor: ["#dfe3e6", "#d3d8dc"], wall: "#eef2f5" },
  home: { hue: "#8f5a6a", floor: ["#b08a62", "#a47e57"], wall: "#f1e7d6" },
  pets: { hue: "#3f8f7a", floor: ["#e3d6b8", "#c5d3b2"], wall: "#f3f1e0" },
  jewels: { hue: "#7a3f2c", floor: ["#d9cfc4", "#cdc2b6"], wall: "#e4ebe6" },
  sport: { hue: "#2f6f9e", floor: ["#c79a63", "#bd9059"], wall: "#edf1f3" },
  plants: { hue: "#486b3f", floor: ["#c9b99a", "#bdac8c"], wall: "#eaf1e2" },
  lounge: { open: true, hue: "#6b5648", floor: ["#b99a78", "#ae8f6d"], wall: "#efe5d6" }, arcade: { open: true, hue: "#2f4f8c", floor: ["#3a3552", "#443e60"], wall: "#574b80" }
};
const CLOTH = ["#d8d2c4", "#2f6a5e", "#b5662f", "#d99a5b", "#3f6f8a", "#e2a3a9", "#2f3440", "#9cc3dc", "#b5603f", "#f4efe6"];
const SKIN = ["#c08a64", "#e0b08a", "#a86f4a", "#8d5a3c", "#d9a27c"], HAIR = ["#1d1715", "#3a2620", "#0f0d0d", "#6b4630"];

export function createShops({ kit, group, label, posters: bills0, plots, words, glow, visit, chime, living }) {
  // Lit by its own ceiling, day and night: some light of its own, the rest from the world.
  const lit = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); lit.customProgramCacheKey = () => "glasshouse-shop";
  lit.onBeforeCompile = (sh) => { sh.uniforms.lampGlow = glow; sh.fragmentShader = "uniform float lampGlow;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * mix(vec3(.5, .47, .42), vec3(.36, .31, .24), lampGlow);").replace("#include <aomap_fragment>", DUSK(.16, .42)); };
  const lampMat = new T.MeshBasicMaterial({ color: "#fff1d2", vertexColors: true }), panes = [], shops = [], rooms = [], fronts = new Map();

  plots.forEach((P, n) => {
    const K = { id: KINDS[P.kind].like || P.kind, ...KINDS[P.kind] }, s = 1, k = kit(), lamps = kit(), X = (v) => v, Z = (u) => u, G = new T.Group(), cy = Math.cos(P.yaw), sy = Math.sin(P.yaw);
    G.name = "Glasshouse room " + P.kind; G.position.set(P.x, P.y, P.z); G.rotation.y = P.yaw; group.add(G); G.updateMatrix(); const out = (u, v) => [P.x + v * cy + u * sy, P.z - v * sy + u * cy];
    const sign = (w, h, u, y, v) => label(P.name, w, h, ...((q) => [q[0], P.y + y, q[1]])(out(u, v)), P.yaw - PI / 2), pane = (g) => panes.push(g.applyMatrix4(G.matrix));
    let seed = n * 7 + 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, any = (a) => a[Math.floor(rnd() * a.length)];
    const box = (u, y, v, w, h, d, hex) => k.box(X(v), y, Z(u), d, h, w, hex), post = (u, y, v, r, h, hex, r2) => k.post(X(v), y, Z(u), r, h, hex, r2), ball = (u, y, v, r, hex, sy = 1) => k.add(new T.IcosahedronGeometry(r, r < .1 ? 0 : 1).scale(1, sy, 1).translate(X(v), y, Z(u)), hex);
    const turned = (g, u, y, v, du, dv) => g.rotateY(Math.atan2(s * dv, du)).translate(X(v), y, Z(u));   // a thing that faces (du, dv)
    const raw = (g) => { k.parts.push(g); };
    const ACT = { desk: "till", front: "greet", reach: "browse", rest: "phone" };
    const person = (look, u, v, du, dv) => { const yaw = Math.atan2(s * dv, du); if (look.dummy) return raw(((f) => { raw(turned(f.body, u, .12, v, du, dv)); return turned(f.head.translate(...f.neck), u, .12, v, du, dv); })(figure(look))); const [x, z] = out(u, v); living.add({ act: look.sit ? "talk" : ACT[look.pose], ...look, x, y: P.y + .12, z, yaw: yaw + P.yaw, room: "s" + n }); };
    const cast = (i, extra) => { const slim = i % 2 === 0; return { slim, skin: SKIN[(n * 3 + i) % 5], hair: HAIR[(n + i * 3) % 4], style: slim ? ["bun", "long", "scarf", "bob"][(n + i) % 4] : "short", tall: slim ? .94 + .02 * (n % 3) : 1.0, ...extra }; };

    const BR = "#a9814b", DK = "#2c2a2b";
    /* the room */
    box(0, .1, DEEP / 2, 13.2, .06, DEEP, K.floor[0]);
    for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) if ((i + j) % 2) box(-5.86 + i * 1.465, .133, .75 + j * 1.5, 1.44, .008, 1.48, K.floor[1]);
    for (const e of [-1, 1]) box(e * 6.7, 2.8, DEEP / 2, .24, 5.5, DEEP, K.wall); box(0, 2.8, DEEP, 13.6, 5.5, .2, K.wall); box(0, 5.5, DEEP / 2, 13.6, .12, DEEP, "#fbf7ee");
    box(0, 2.9, DEEP - .13, 5.4, 4.2, .1, K.hue); sign(4.6, .6, 0, 3.9, DEEP - .2);
    for (const u of [-4.6, 0, 4.6]) for (const v of [3.2, 6.6, 10]) lamps.box(X(v), 5.42, Z(u), 1.9, .05, .5, "#ffffff");
    for (const u of [-5.2, -4, -2.8, 2.8, 4, 5.2]) { box(u, 5.2, 1, .05, .4, .05, "#33302e"); lamps.post(X(1), 4.98, Z(u), .1, .12, "#ffffff"); }
    if (K.open) { box(0, 4.9, -.06, 13.4, 1, .22, K.hue); box(0, 4.42, -.1, 13.4, .06, .3, "#a9814b"); for (const e of [-1, 1]) box(e * 6.75, 2.8, -.1, .5, 5.5, .5, "#f3ece0"); sign(6.4, .8, 0, 4.92, -.2); } else {
    /* its front: a low plinth, brass uprights, the fascia with the name, a doorway with its leaves slid open */
    for (const e of [-1, 1]) { box(e * 4.05, .3, 0, 5.1, .42, .16, DK); for (const u of [1.45, 3.15, 4.85, 6.55]) box(e * u, 2.4, 0, .07, 4, .1, BR); box(e * 4, 4.36, 0, 5.2, .1, .12, BR); }
    box(0, 4.36, 0, 3, .1, .12, BR); box(0, 4.9, -.06, 13.4, 1, .22, K.hue); box(0, 4.42, -.1, 13.4, .06, .3, BR); box(0, 5.42, -.1, 13.4, .06, .3, BR); box(0, .14, -.5, 2.4, .02, .9, "#4a4543");
    for (const e of [-1, 1]) box(e * 6.75, 2.8, -.1, .5, 5.5, .5, "#f3ece0"); sign(6.4, .8, 0, 4.92, -.2);
    for (const e of [-1, 1]) { pane(new T.PlaneGeometry(5.1, 3.85).rotateY(-PI / 2).translate(0, 2.42, e * 4)); pane(new T.PlaneGeometry(1.3, 3.85).rotateY(-PI / 2).translate(.09, 2.42, e * 2.15)); } }
    const shell = k.parts.length, shine = lamps.parts.length;
    /* furniture */
    const folded = (u, y, v, i) => { for (let q = 0; q < 3; q++) box(u, y + .045 + q * .075, v, .36, .068, .3, CLOTH[(i * 3 + q * 2 + n) % 10]); };
    const garment = (u, y, v, along, hex, size = 1) => { const g = new T.CylinderGeometry(.17 * size, .25 * size, .82 * size, 4, 1).rotateY(PI / 4).scale(1.1, 1, .2); k.add(g.rotateY(along ? PI / 2 : 0).translate(X(v), y - .5 * size, Z(u)), hex); };
    const rack = (u, v0, v1, y = 1.55) => { for (const v of [v0, v1]) { post(u, y / 2 + .1, v, .025, y, "#4b4845"); box(u, .14, v, .5, .04, .06, "#4b4845"); } box(u, y + .1, (v0 + v1) / 2, .035, .035, v1 - v0, "#6a6560"); const m = Math.floor((v1 - v0) / .16); for (let i = 1; i < m; i++) if (rnd() < .93) garment(u, y + .06, v0 + i * (v1 - v0) / m, true, CLOTH[(Math.floor(i / 4) * 3 + n) % 10], .92 + .12 * rnd()); };
    const shelves = (e, v0, v1, rows, fill, gap = .62, y0 = .55, hex = "#a77d56") => { const u = e * 6.36, m = (v0 + v1) / 2; box(e * 6.53, 1.9, m, .06, 3.5, v1 - v0, hex); for (const v of [v0, (v0 + v1) / 2, v1]) box(u, 1.9, v, .44, 3.5, .06, hex); for (let r = 0; r < rows; r++) { const y = y0 + r * gap; box(u, y, m, .46, .05, v1 - v0, hex); fill(u, y + .025, v0 + .3, v1 - .3, r, e); } };
    const island = (u, v0, v1, fill, hex = "#b88d63", h = .92) => { const m = (v0 + v1) / 2; box(u, h / 2 + .1, m, 1.0, h, v1 - v0, hex); box(u, h + .12, m, 1.12, .05, v1 - v0 + .12, "#f3ece0"); fill(u, h + .145, v0 + .3, v1 - .3); };
    const shoe = (u, y, v, hex, dir = -1) => { for (const d of [-.07, .07]) { box(u + dir * .03, y + .03, v + d, .25, .05, .09, "#f2ede2"); box(u + dir * -.05, y + .085, v + d, .13, .08, .085, hex); box(u + dir * .07, y + .07, v + d, .12, .045, .085, hex); } };
    const hat = (u, y, v, hex, i) => { const cyl = (a, b, h, dy) => k.add(new T.CylinderGeometry(a, b, h, 12).translate(X(v), y + dy, Z(u)), hex); if (i % 3 === 0) { cyl(.23, .23, .02, .02); cyl(.11, .13, .13, .09); k.add(new T.CylinderGeometry(.134, .134, .03, 12).translate(X(v), y + .045, Z(u)), "#3a2c25"); } else if (i % 3 === 1) { ball(u, y + .06, v, .13, hex, .95); ball(u, y + .2, v, .035, "#f4efe6"); } else { ball(u, y + .05, v, .13, hex, .8); k.add(new T.CylinderGeometry(.1, .1, .015, 10).translate(X(v) - s * .11, y + .04, Z(u)), hex); } };
    const bottle = (u, y, v, hex, i) => { if (i % 2) box(u, y + .08, v, .1, .16, .06, hex); else k.add(new T.CylinderGeometry(.045, .055, .15, 8).translate(X(v), y + .075, Z(u)), hex); box(u, y + .19, v, .035, .05, .035, i % 3 ? "#e3c27a" : "#2c2a2b"); };
    const bear = (u, y, v, r, hex, dv = -1) => { ball(u, y + r, v, r, hex, 1.05); ball(u, y + r * 2.35, v, r * .78, hex); for (const e of [-1, 1]) { ball(u + e * r * .55, y + r * 3, v, r * .28, hex); ball(u + e * r * .95, y + r * 1.25, v + dv * r * .3, r * .36, hex); ball(u + e * r * .6, y + r * .3, v + dv * r * .8, r * .42, hex); ball(u + e * r * .26, y + r * 2.5, v + dv * r * .72, r * .09, "#1d1715"); } ball(u, y + r * 2.2, v + dv * r * .62, r * .3, "#f3e3c6"); };
    const jar = (u, y, v, hex, h = .3) => { k.add(new T.CylinderGeometry(.11, .11, h, 10).translate(X(v), y + h / 2, Z(u)), hex); k.add(new T.CylinderGeometry(.115, .115, .05, 10).translate(X(v), y + h + .02, Z(u)), "#c9a24e"); };
    const spines = (u, y, v0, v1, e) => { for (let v = v0 - .2; v < v1 + .2;) { const w = .045 + .04 * rnd(), h = .3 + .14 * rnd(); box(u - e * .02, y + h / 2, v, .28, h, w, any(CLOTH)); v += w + .006 + (rnd() < .06 ? .2 : 0); } };
    const across = (n0, a, b, put) => { for (let i = 0; i < n0; i++) put(a + (b - a) * (i + .5) / n0, i); };
    const wins = (put) => { for (const e of [-1, 1]) { box(e * 4, .27, 1, 5, .3, 1.7, "#efe4d0"); box(e * 4, 1.1, 1.95, 5, 1.5, .08, K.hue); put(e); } };
    const plinth = (u, v, h, hex = "#fbf5ea") => box(u, .42 + h / 2, v, .6, h, .6, hex);

    if (K.id === "clothes") {
      const his = !!K.his; wins((e) => { [[2.6, .9, 0], [4, 1.15, 1], [5.4, .85, 2]].forEach(([u, v, i]) => person({ dummy: true, slim: his ? i === 1 : true, skin: "#ece4d8", top: CLOTH[(i * 3 + (e > 0 ? 1 : 5)) % 10], bottomHex: CLOTH[(i + 6) % 10], bottom: his ? "trousers" : ["dress", "trousers", "skirt"][(i + (e > 0 ? 1 : 0)) % 3], sleeve: his ? "long" : ["none", "short", "long"][i], pose: ["rest", "front", "rest"][i], shoe: "#4a3427" }, e * u, v, 0, -1)); box(e * 3.3, .5, .5, .34, .2, .24, CLOTH[(n + 3) % 10]); });
      for (const e of [-1, 1]) { rack(e * 2.75, 4.2, 6.2); rack(e * 2.75, 7.5, 9.5); shelves(e, 3.4, 6.4, 5, (u, y, a, b, r) => across(6, a, b, (v, i) => folded(u, y, v, i + r * 2))); box(e * 6.36, 1.95, 8.1, .04, .04, 2.9, "#6a6560"); for (let i = 0; i < 17; i++) garment(e * 6.3, 1.93, 6.75 + i * .165, true, CLOTH[(Math.floor(i / 3) * 3 + 2 * n + (e > 0 ? 4 : 0)) % 10], 1.05);
        for (const u of [3.9, 5.6]) { box(e * u, 2.4, 12.5, 1.5, .05, .05, BR); for (let q = 0; q < 8; q++) box(e * u - .66 + q * .19, 1.3, 12.5 + .05 * (q % 2), .19, 2.15, .05, q % 2 ? K.hue : "#" + new T.Color(K.hue).multiplyScalar(.82).getHexString()); box(e * (u + .82), 1.4, 12.95, .08, 2.6, 1.1, "#e6d9c5"); } }
      box(-4.7, 1.35, 10.9, .9, 2.1, .06, "#a77d56"); box(-4.7, 1.35, 10.86, .76, 1.96, .02, "#cfe2ea");
    } else if (K.id === "shoes") {
      wins((e) => [[2.3, .5], [3.2, .9], [4.1, .3], [5, .75], [5.9, .45]].forEach(([u, h], i) => { plinth(e * u, .9, h); shoe(e * u, .43 + h, .9, CLOTH[(i * 3 + (e > 0 ? 2 : 0)) % 10]); }));
      for (const e of [-1, 1]) { shelves(e, 3.4, 10, 5, (u, y, a, b, r) => across(13, a, b, (v, i) => shoe(u - e * .02, y, v, CLOTH[(i * 7 + r * 3 + n) % 10], -e)), .6, .5, "#cfd6d8"); island(e * 2.7, 4.3, 6.2, (u, y, a, b) => across(4, a, b, (v, i) => { shoe(u - .22, y, v, CLOTH[(i * 3 + 1) % 10]); shoe(u + .25, y, v, CLOTH[(i * 3 + 4) % 10], 1); }), "#8fa3ad"); box(e * 2.7, .42, 8.2, .8, .16, 2.2, "#b5603f"); for (const v of [7.4, 9]) box(e * 2.7, .22, v, .6, .26, .08, "#4b4845"); box(e * 2.2, .24, 9.4, .36, .22, .3, "#d9d4c8"); }
    } else if (K.id === "hats") {
      wins((e) => [[2.3, .7], [3.2, 1.2], [4.1, .5], [5, 1], [5.9, .75]].forEach(([u, h], i) => { post(e * u, .42 + h / 2, .95, .03, h, BR); ball(e * u, .5 + h, .95, .105, "#e6d9c5", 1.3); hat(e * u, .56 + h, .95, CLOTH[(i * 3 + (e > 0 ? 3 : 0)) % 10], i); }));
      for (const e of [-1, 1]) { shelves(e, 3.4, 10, 5, (u, y, a, b, r) => across(11, a, b, (v, i) => hat(u, y, v, CLOTH[(i * 3 + r * 4 + n) % 10], i + r)), .6, .5); for (const v of [5.4, 8.3]) { post(e * 2.7, 1, v, .04, 1.8, "#6b4c33"); box(e * 2.7, .14, v, .6, .05, .6, "#6b4c33"); for (let q = 0; q < 6; q++) { const a = q * PI / 3, r = .3; hat(e * 2.7 + Math.cos(a) * r, 1.05 + (q % 3) * .34, v + Math.sin(a) * r, CLOTH[(q * 3 + v) % 10], q); } } }
    } else if (K.id === "perfume") {
      wins((e) => { for (const [u, h] of [[2.7, .7], [4, 1.1], [5.3, .8]]) { plinth(e * u, 1, h, "#f3e3ee"); k.add(new T.CylinderGeometry(.16, .2, .5, 12).translate(X(1), .68 + h, Z(e * u)), u === 4 ? "#d98fa5" : "#b99ad0"); post(e * u, 1 + h, 1, .06, .16, "#e3c27a"); } });
      for (const e of [-1, 1]) { shelves(e, 3.4, 10, 6, (u, y, a, b, r) => across(20, a, b, (v, i) => bottle(u, y, v, ["#d98fa5", "#b99ad0", "#f0d9a4", "#a9cbd0", "#e9b9a0"][(Math.floor(i / 4) + r) % 5], i)), .5, .55, "#e8dbe6"); island(e * 2.75, 4.3, 6.4, (u, y, a, b) => { across(7, a, b, (v, i) => { bottle(u - .25, y, v, "#d98fa5", i); bottle(u + .25, y, v, "#b99ad0", i + 1); }); box(u, y + .3, (a + b) / 2, .04, .55, .9, "#cfe2ea"); }, "#efe6ec"); island(e * 2.75, 7.3, 9.4, (u, y, a, b) => across(8, a, b, (v, i) => { for (const d of [-.3, 0, .3]) box(u + d, y + .03, v, .16, .04, .12, ["#a3483f", "#cf6f7d", "#e9b9a0", "#7a3f4f"][(i + (d > 0 ? 1 : 0)) % 4]); }), "#efe6ec"); }
    } else if (K.id === "sweets") {
      const S = ["#e0566b", "#f2b84b", "#7cc3a2", "#f4efe6", "#8a5a3c", "#b99ad0", "#7fb9d9"];
      wins((e) => { for (const [u, h] of [[2.5, .3], [4, .6], [5.5, .3]]) { plinth(e * u, 1, h, "#fff6ee"); for (let r = 0; r < 4; r++) k.add(new T.CylinderGeometry(.42 - r * .1, .42 - r * .1, .22, 16).translate(X(1), .55 + h + r * .23, Z(e * u)), r % 2 ? "#fff3ec" : S[(r + Math.round(u)) % 7]); ball(e * u, 1.52 + h, 1, .07, "#c9303f"); } for (const u of [3.25, 4.75]) { post(e * u, 1.1, 1.2, .025, 1.4, "#fff"); k.add(new T.CylinderGeometry(.3, .3, .07, 18).rotateZ(PI / 2).translate(X(1.2), 1.95, Z(e * u)), S[u > 4 ? 0 : 6]); k.add(new T.CylinderGeometry(.16, .16, .08, 16).rotateZ(PI / 2).translate(X(1.2), 1.95, Z(e * u)), "#fff6ee"); } });
      for (const e of [-1, 1]) { shelves(e, 3.4, 10, 5, (u, y, a, b, r) => across(20, a, b, (v, i) => jar(u, y, v, S[(i * 3 + r * 2) % 7])), .62, .5, "#f7dfe0"); for (const v of [5.2, 8.2]) island(e * 2.75, v - .9, v + .9, (u, y, a, b) => { across(4, a - .1, b + .1, (q, i) => { for (const d of [-.26, .26]) { box(u + d, y + .05, q, .44, .12, .32, "#fff6ee"); for (let j = 0; j < 7; j++) ball(u + d - .15 + (j % 4) * .1, y + .13, q - .08 + Math.floor(j / 4) * .14, .055, S[(i + (d > 0 ? 3 : 0)) % 7]); } }); }, "#e9a3ab"); }
    } else if (K.id === "toys") {
      const F = ["#a9744a", "#d9b98c", "#f1e6d4", "#7d5a43", "#e2a3a9"];
      wins((e) => { bear(e * 4, .42, 1.1, .46, e > 0 ? F[1] : F[0]); bear(e * 2.5, .42, .9, .22, F[2]); bear(e * 5.6, .42, .95, .26, F[4]); for (let q = 0; q < 4; q++) box(e * 3.05 + (q % 2) * .02, .53 + q * .22, .7, .2, .2, .2, CLOTH[(q * 3 + 1) % 10]); });
      for (const e of [-1, 1]) { shelves(e, 3.4, 10, 4, (u, y, a, b, r) => across(11, a, b, (v, i) => ((i + r) % 3 ? bear(u, y, v, .12, F[(i + r * 2) % 5], 0) : box(u, y + .16, v, .3, .32, .38, CLOTH[(i * 3 + r) % 10]))), .78, .5, "#e8c65a"); island(e * 2.75, 4.3, 6.3, (u, y, a, b) => across(5, a, b, (v, i) => { for (let q = 0; q < 2; q++) { box(u - .25 + q * .5, y + .09, v, .16, .12, .3, CLOTH[(i * 3 + q + 1) % 10]); box(u - .25 + q * .5, y + .19, v, .13, .09, .15, "#cfe2ea"); } }), "#7fb9c9", .7); island(e * 2.75, 7.3, 9.4, (u, y, a, b) => across(4, a, b, (v, i) => bear(u, y, v, .17, F[i % 5], e * .01 || -1)), "#e58d6f", .5); }
    } else if (K.id === "paper") {
      wins((e) => [[2.5, .3], [3.9, .7], [5.4, .4]].forEach(([u, h], i) => { plinth(e * u, 1, h); for (let q = 0; q < 4; q++) box(e * u, .45 + h + q * .05, 1, .34, .045, .26, CLOTH[(q * 3 + i + (e > 0 ? 2 : 0)) % 10]); k.add(new T.CylinderGeometry(.07, .06, .2, 10).translate(1, .74 + h, e * u), "#fff"); for (let q = 0; q < 5; q++) post(e * u - .04 + q * .02, .9 + h, 1 + .02 * (q % 2), .008, .3, CLOTH[(q * 2 + 1) % 10]); }));
      for (const e of [-1, 1]) { shelves(e, 3.4, 10, 5, (u, y, a, b, r) => across(16, a, b, (v, i) => ((i + r) % 4 ? [0, 1, 2].forEach((q) => box(u, y + .03 + q * .05, v, .3, .045, .24, CLOTH[(i * 3 + r + q * 2) % 10])) : box(u, y + .17, v, .06, .3, .24, CLOTH[(i + r * 3) % 10]))), .62, .5, "#d8c7a4"); island(e * 2.75, 4.3, 6.2, (u, y, a, b) => across(5, a, b, (v, i) => { for (const d of [-.28, .28]) { k.add(new T.CylinderGeometry(.08, .07, .16, 9).translate(v, y + .08, u + d), CLOTH[(i * 3 + (d > 0 ? 4 : 0)) % 10]); for (let q = 0; q < 5; q++) post(u + d - .04 + q * .02, y + .22, v + .025 * (q % 3 - 1), .008, .2, CLOTH[(q * 3 + i) % 10]); } }), "#8fb4bb"); island(e * 2.75, 7.5, 9.4, (u, y, a, b) => across(9, a - .2, b + .2, (v, i) => { for (let q = 0; q < 2; q++) k.add(new T.CylinderGeometry(.05, .05, .8, 8).rotateX(PI / 2).translate(v, y + .06 + q * .1, u), CLOTH[(i * 2 + q * 5 + 1) % 10]); }), "#8fb4bb", .7); }
    } else if (K.id === "records") {
      const disc = (u, y, v, r, hex) => { k.add(new T.CylinderGeometry(r, r, .02, 22).rotateZ(PI / 2).translate(v, y, u), "#17151a"); k.add(new T.CylinderGeometry(r * .36, r * .36, .026, 14).rotateZ(PI / 2).translate(v, y, u), hex); };
      wins((e) => { for (const [u, h] of [[2.5, .4], [4, .8], [5.5, .4]]) { plinth(e * u, 1, h, "#6b4c33"); box(e * u, .74 + h, 1, .56, .56, .03, CLOTH[(Math.round(u * 2) + (e > 0 ? 3 : 0)) % 10]); disc(e * u + .2, .74 + h, 1.03, .26, "#d99a5b"); } });
      for (const e of [-1, 1]) { shelves(e, 3.4, 10, 4, (u, y, a, b, r) => { for (let v = a - .2; v < b + .2; v += .035 + .02 * rnd()) box(u, y + .17, v, .34, .34, .022, any(CLOTH)); }, .72, .45, "#6b4c33"); for (const [a, b] of [[4.2, 6.2], [7.5, 9.5]]) island(e * 2.75, a, b, (u, y, c, d) => { for (const q of [-.26, .26]) for (let v = c - .1; v < d + .1; v += .07) box(u + q, y + .14, v, .4, .3, .025, any(CLOTH)); }, "#7d573a", .72); }
      for (let i = 0; i < 6; i++) disc(-5 + i * 2, 4.75, DEEP - .2, .34, CLOTH[(i * 3 + 1) % 10]);
    } else if (K.id === "art") {
      const frame = (e, y, v, w, h, i) => { box(e * 6.52, y, v, .06, h + .14, w + .14, i % 2 ? "#2c2a2b" : "#a9814b"); box(e * 6.48, y, v, .03, h, w, ["#7fa3bd", "#e3c27a", "#c4707c", "#4d6b5e", "#e9b9a0", "#39577a"][i % 6]); box(e * 6.46, y - h * .22, v, .03, h * .42, w, ["#b5662f", "#b5603f", "#7a3f4f", "#2f4a40", "#a3483f", "#22304a"][i % 6]); ball(e * 6.47, y + h * .16, v + w * .12, Math.min(w, h) * .11, ["#fff3df", "#fff3df", "#f0d9a4"][i % 3]); };
      wins((e) => { for (const u of [2.7, 4.2, 5.6]) { for (const q of [-.3, .3]) post(e * u + q, 1.15, 1.05, .025, 1.5, "#8d6745"); const i = Math.round(u * 3) + (e > 0 ? 1 : 0); box(e * u, 1.55, .95, .85, 1.1, .05, "#fff"); box(e * u, 1.55, .92, .72, .95, .03, ["#7fa3bd", "#e3c27a", "#c4707c", "#4d6b5e"][i % 4]); box(e * u, 1.32, .9, .72, .45, .03, ["#b5662f", "#b5603f", "#7a3f4f", "#2f4a40"][i % 4]); ball(e * u + .15, 1.75, .9, .09, "#fff3df"); } });
      for (const e of [-1, 1]) { [[4.3, 1.5, 1.9], [6.3, 1.2, 1.3], [8.1, 1.5, 1.1], [9.8, 1, 1.5]].forEach(([v, w, h], i) => frame(e, 2.1, v, w, h, i + (e > 0 ? 3 : 0))); frame(e, 3.9, 5.2, 2.2, .9, 4); frame(e, 3.9, 8.6, 2.2, .9, 1 + e); for (const [a, b] of [[4.3, 6.2], [7.5, 9.4]]) island(e * 2.75, a, b, (u, y, c, d) => { for (let v = c - .1; v < d + .1; v += .1) box(u, y + .2, v, .7, .44, .02, any(CLOTH)); }, "#cfc9bd", .6); }
    } else if (K.id === "tech") {
      const glass = (u, y, v, w, h, i) => lamps.box(v, y, u, .02, h, w, ["#a9d4ee", "#f3d5a2", "#c9b8f0", "#a6e0c4"][i % 4]);
      wins((e) => [[2.6, .4, .7], [4.1, .7, 1], [5.5, .35, .6]].forEach(([u, h, w], i) => { plinth(e * u, 1, h, "#f7f8f9"); box(e * u, .5 + h + w * .32, 1, w + .06, w * .62 + .06, .05, DK); glass(e * u, .5 + h + w * .32, .965, w, w * .62, i + (e > 0 ? 2 : 0)); }));
      for (const e of [-1, 1]) { for (const [v, w] of [[4.6, 2.2], [7.2, 2.2], [9.4, 1.5]]) { box(e * 6.5, 2.7, v, .1, w * .58 + .1, w + .1, DK); lamps.box(v, 2.7, e * 6.42, w, w * .58, .02, ["#a9d4ee", "#c9b8f0", "#f3d5a2"][Math.round(v + (e > 0 ? 1 : 0)) % 3]); } box(e * 6.3, .75, 6.8, .55, .06, 6.4, "#fff"); box(e * 6.4, .42, 6.8, .3, .6, 6.2, "#c4cbd1"); across(9, 3.8, 9.8, (v, i) => { box(e * 6.3, .86, v, .16, .15, .16, i % 2 ? "#2c2a2b" : "#f4efe6"); }); for (const [a, b] of [[4.3, 6.2], [7.5, 9.4]]) island(e * 2.75, a, b, (u, y, c, d) => across(4, c, d, (v, i) => { box(u - .25, y + .012, v, .32, .02, .22, "#b9c0c6"); box(u - .25, y + .12, v + .12, .32, .2, .015, DK); lamps.box(v + .108, y + .12, u - .25, .01, .17, .28, "#a9d4ee"); box(u + .27, y + .02, v, .09, .018, .17, DK); lamps.box(v, y + .031, u + .27, .15, .004, .075, ["#f3d5a2", "#a6e0c4"][i % 2]); }), "#e8ecef"); }
    } else if (K.id === "home") {
      const lamp = (u, y, v, h, hex) => { post(u, y + h / 2, v, .02, h, BR); post(u, y + .015, v, .1, .03, BR); lamps.post(v, y + h + .08, u, .15, .2, hex, .09); };
      wins((e) => { box(e * 4, .72, 1.1, 1.9, .34, .8, "#8a9a86"); box(e * 4, 1.05, 1.45, 1.9, .5, .2, "#8a9a86"); for (const q of [-.5, .5]) box(e * 4 + q, 1.0, 1.25, .4, .34, .14, CLOTH[(q > 0 ? 3 : 1)]); lamp(e * 2.4, .42, 1, 1.3, "#ffe2ae"); lamp(e * 5.7, .42, .9, .9, "#ffd1a8"); });
      for (const e of [-1, 1]) { shelves(e, 3.4, 10, 5, (u, y, a, b, r) => across(11, a, b, (v, i) => { const q = (i + r) % 4; if (q === 0) k.add(new T.SphereGeometry(.13, 9, 6).scale(1, 1.2, 1).translate(v, y + .15, u), CLOTH[(i + r * 3) % 10]); else if (q === 1) box(u, y + .15, v, .16, .3, .34, CLOTH[(i * 3 + r) % 10]); else if (q === 2) folded(u, y, v, i + r); else for (let c = 0; c < 3; c++) k.add(new T.CylinderGeometry(.13, .1, .05, 10).translate(v, y + .03 + c * .06, u), "#f4efe6"); }), .62, .5); island(e * 2.75, 4.3, 6.2, (u, y, a, b) => across(3, a, b, (v, i) => lamp(u + (i % 2 ? .2 : -.2), y, v, .3 + .1 * i, ["#ffe2ae", "#ffd1a8", "#fff1d2"][i]))); box(e * 2.75, .42, 8.45, 1.5, .5, 1.9, "#efe6d6"); box(e * 2.75, .72, 8.3, 1.52, .12, 1.7, CLOTH[e > 0 ? 7 : 5]); box(e * 2.75, .8, 9.2, 1.2, .16, .34, "#fff"); box(e * 2.75, .8, 9.5, 1.6, 1.3, .08, "#8d6745"); }
    } else if (K.id === "pets") {
      const pup = (u, y, v, hex, dv = -1) => { box(u, y + .17, v, .16, .16, .34, hex); ball(u, y + .33, v + dv * .19, .11, hex); box(u, y + .3, v + dv * .3, .07, .06, .08, "#2a211c"); for (const q of [-1, 1]) { box(u + q * .1, y + .32, v + dv * .17, .03, .13, .07, "#4a3526"); for (const w of [-.12, .12]) box(u + q * .06, y + .05, v + w, .05, .12, .05, hex); } };
      wins((e) => { for (const [u, c] of [[2.8, 0], [5.2, 4]]) { k.add(new T.CylinderGeometry(.5, .56, .22, 18).translate(1, .53, e * u), CLOTH[(c + (e > 0 ? 3 : 1)) % 10]); k.add(new T.CylinderGeometry(.36, .36, .04, 18).translate(1, .65, e * u), "#f4efe6"); pup(e * u, .64, 1, c ? "#d9b98c" : "#7d5a43"); } ball(e * 4, .56, .8, .13, "#d8474c"); ball(e * 4.35, .52, 1.1, .1, "#e2c94a"); });
      for (const e of [-1, 1]) { shelves(e, 3.4, 10, 4, (u, y, a, b, r) => across(13, a, b, (v, i) => { if (r < 2) box(u, y + .22, v, .28, .42, .32, CLOTH[(Math.floor(i / 3) * 3 + r + 1) % 10]); else if (i % 2) k.add(new T.CylinderGeometry(.13, .15, .09, 12).translate(v, y + .05, u), CLOTH[(i + r) % 10]); else ball(u, y + .1, v, .1, CLOTH[(i * 3 + r) % 10]); }), .78, .45); island(e * 2.75, 4.3, 6.2, (u, y, a, b) => across(6, a, b, (v, i) => { box(u - .25, y + .03, v, .3, .05, .08, "#f3e3c6"); for (const q of [-1, 1]) ball(u - .25 + q * .15, y + .04, v, .05, "#f3e3c6"); k.add(new T.TorusGeometry(.09, .018, 6, 14).rotateX(PI / 2).translate(v, y + .02, u + .25), CLOTH[(i * 3 + 1) % 10]); }), "#a9c48f"); for (const v of [7.9, 9]) { k.add(new T.CylinderGeometry(.46, .52, .2, 16).translate(v, .22, e * 2.75), CLOTH[(Math.round(v) + (e > 0 ? 2 : 0)) % 10]); k.add(new T.CylinderGeometry(.33, .33, .04, 16).translate(v, .33, e * 2.75), "#f4efe6"); } pup(e * 2.75, .33, 9, e > 0 ? "#2a211c" : "#c79a6a"); }
    } else if (K.id === "jewels") {
      const gem = (u, y, v, i) => { k.add(new T.TorusGeometry(.03, .007, 5, 12).translate(v, y + .035, u), i % 3 ? "#e3c27a" : "#dfe3e6"); k.add(new T.OctahedronGeometry(.018).translate(v, y + .075, u), ["#bfe4f2", "#e0566b", "#7cc3a2", "#ffffff"][i % 4]); };
      wins((e) => { for (const [u, h] of [[2.6, .7], [4, 1], [5.4, .7]]) { plinth(e * u, 1, h, "#f2ede4"); k.add(new T.CylinderGeometry(.06, .13, .34, 12).translate(1, .6 + h, e * u), "#7a3f2c"); k.add(new T.TorusGeometry(.1, .012, 6, 18).rotateX(1.2).translate(.93, .62 + h, e * u), "#e3c27a"); ball(e * u, .53 + h, .86, .022, "#e0566b"); } });
      const vit = (u, v0, v1) => { const m = (v0 + v1) / 2, l = v1 - v0; box(u, .5, m, .8, .8, l, "#7a3f2c"); box(u, .93, m, .84, .05, l + .04, BR); box(u, .97, m, .74, .03, l - .06, "#f4e9e2"); across(Math.round(l / .2), v0 + .05, v1 - .05, (v, i) => { gem(u - .2, .985, v, i); gem(u + .2, .985, v, i + 2); }); for (const q of [-.4, .4]) { box(u + q, 1.22, v0, .03, .5, .03, BR); box(u + q, 1.22, v1, .03, .5, .03, BR); } for (const q of [-.4, .4]) pane(new T.PlaneGeometry(l, .5).translate(m, 1.22, u + q)); pane(new T.PlaneGeometry(l, .8).rotateX(-PI / 2).translate(m, 1.47, u)); };
      for (const e of [-1, 1]) { vit(e * 2.75, 4.2, 6.2); vit(e * 2.75, 7.5, 9.5); vit(e * 6.15, 3.4, 9.8); for (const v of [4.6, 6.7, 8.8]) { box(e * 6.52, 2.6, v, .05, 1.4, 1.5, BR); box(e * 6.49, 2.6, v, .04, 1.3, 1.4, "#cfe2ea"); } }
    } else if (K.id === "sport") {
      const bike = (u, y, v, hex) => { for (const q of [-.5, .5]) k.add(new T.TorusGeometry(.32, .025, 6, 20).translate(v + q, y, u), "#2c2a2b"); for (const [a, b, c, d] of [[-.5, 0, -.12, .42], [-.12, .42, .38, .4], [.38, .4, 0, 0], [0, 0, -.12, .42], [-.5, 0, 0, 0], [.5, 0, .38, .5]]) { const l = Math.hypot(c - a, d - b); k.add(new T.BoxGeometry(l, .035, .035).rotateZ(Math.atan2(d - b, c - a)).translate(v + (a + c) / 2, y + (b + d) / 2, u), hex); } k.add(new T.BoxGeometry(.2, .05, .1).translate(v - .14, y + .5, u), "#2c2a2b"); k.add(new T.BoxGeometry(.05, .04, .42).translate(v + .37, y + .56, u), "#2c2a2b"); };
      wins((e) => { bike(e * 3.2 - .2, .78, 1, "#d8474c"); ball(e * 5.2, .56, .8, .14, "#e07b39"); ball(e * 5.65, .56, 1.1, .13, "#f4efe6"); person({ dummy: true, slim: e > 0, skin: "#e8e0d2", top: e > 0 ? "#e2a3a9" : "#2f6f9e", sleeve: "none", bottomHex: "#2c2a30", pose: "front" }, e * 4.6, 1.1, 0, -1); });
      for (const e of [-1, 1]) { shelves(e, 3.4, 6.6, 5, (u, y, a, b, r) => across(7, a, b, (v, i) => (r % 2 ? shoe(u, y, v, CLOTH[(i * 3 + r) % 10], -e) : ball(u, y + .14, v, .14, ["#e07b39", "#f4efe6", "#d6d94e", "#2f6a5e"][(i + r) % 4]))), .62, .5, "#cfd6d8"); bike(e * 6.3, 1.2, 8.5, e > 0 ? "#2f6f9e" : "#3f6f8a"); bike(e * 6.3, 2.8, 8.5, e > 0 ? "#e8c65a" : "#7a5a80"); rack(e * 2.75, 4.2, 6.2, 1.45); island(e * 2.75, 7.5, 9.4, (u, y, a, b) => across(5, a, b, (v, i) => { box(u - .25, y + .05, v, .34, .08, .08, "#2c2a2b"); for (const q of [-1, 1]) box(u - .25 + q * .16, y + .07, v, .06, .14, .14, CLOTH[(i * 3 + 1) % 10]); k.add(new T.CylinderGeometry(.05, .05, .24, 9).translate(v, y + .12, u + .25), CLOTH[(i * 2 + 4) % 10]); }), "#8fb3cc"); }
    } else if (K.id === "plants") {
      const G2 = ["#4f7f46", "#6a9658", "#86ad5c", "#3f6b4a"], pot = (u, y, v, r, i) => { k.add(new T.CylinderGeometry(r, r * .75, r * 1.7, 10).translate(v, y + r * .85, u), ["#c4704a", "#f4efe6", "#5e7f8c", "#d99a5b"][i % 4]); if (i % 3 === 0) for (let q = 0; q < 6; q++) k.add(new T.ConeGeometry(r * .28, r * 4, 4).translate(0, r * 2, 0).rotateZ(.55).rotateY(q * PI / 3).translate(v, y + r * 1.6, u), G2[(i + q) % 4]); else { for (let q = 0; q < 4; q++) ball(u + r * .55 * Math.cos(q * 1.7), y + r * (2.3 + .5 * (q % 2)), v + r * .55 * Math.sin(q * 1.7), r * .85, G2[(i + q) % 4]); if (i % 3 === 1) for (let q = 0; q < 3; q++) ball(u + r * .8 * Math.cos(q * 2.1), y + r * 3.2, v + r * .8 * Math.sin(q * 2.1), r * .3, ["#e2a3a9", "#f0c25a", "#fff3df"][q]); } };
      wins((e) => { pot(e * 2.4, .42, 1, .24, 0); pot(e * 3.6, .42, .8, .16, 1); pot(e * 4.5, .42, 1.2, .28, 3); pot(e * 5.7, .42, .9, .2, 4); for (const u of [3, 5]) { post(e * u, 3.6, 1, .008, 1.4, "#6b4c33"); pot(e * u, 2.6, 1, .14, 2); } });
      for (const e of [-1, 1]) { shelves(e, 3.4, 10, 4, (u, y, a, b, r) => across(12, a, b, (v, i) => pot(u, y, v, .08 + .03 * ((i + r) % 3), i * 2 + r)), .8, .45); for (const [a, b] of [[4.3, 6.2], [7.5, 9.4]]) island(e * 2.75, a, b, (u, y, c, d) => across(4, c, d, (v, i) => pot(u + (i % 2 ? .2 : -.2), y, v, .13, i + Math.round(a))), "#8d6745", .5); }
      for (const [u, v] of [[-4.6, 12.6], [4.6, 12.6], [2.9, 12.9]]) pot(u, .12, v, .34, 0);
    } else if (BUILD[K.id]) {
      BUILD[K.id]({ box, post, ball, k, lamps, wins, plinth, across, shelves, island, bottle, folded, person, cast, pane, CLOTH, n });
    } else if (K.id === "lounge") {
      const sofa = (u, v, dv, hex) => { box(u, .37, v, 2.6, .36, .9, hex); box(u, .68, v - dv * .4, 2.6, .7, .2, hex); for (const q of [-1.3, 1.3]) box(u + q, .42, v, .2, .55, .95, hex); };
      sofa(0, 10.4, -1, "#8a9a86"); for (const e of [-1, 1]) { box(e * 3.6, .24, 7.2, .95, .28, 2.4, "#b5603f"); box(e * 4, .6, 7.2, .2, .7, 2.4, "#b5603f"); k.add(new T.CylinderGeometry(.55, .55, .05, 20).translate(7.2, .5, e * 2), "#8d6745"); post(e * 2, .3, 7.2, .05, .4, DK); box(e * 2, .56, 7.1, .24, .03, .3, CLOTH[e > 0 ? 3 : 7]); post(e * 5.6, 1, 11.8, .025, 1.8, BR); lamps.post(11.8, 1.95, e * 5.6, .26, .34, "#ffe2ae", .16); box(e * 5.6, .4, 3, .8, .6, .8, "#7a5f4a"); for (let q = 0; q < 6; q++) ball(e * 5.6 + .3 * Math.cos(q), 1.1 + .22 * (q % 3), 3 + .3 * Math.sin(q), .34, ["#4f7f46", "#6a9658"][q % 2]); }
      k.add(new T.CylinderGeometry(3.4, 3.4, .02, 36).translate(7.6, .15, 0), "#e6d3b6"); k.add(new T.CylinderGeometry(3, 3, .02, 36).translate(7.6, .155, 0), "#c98f7a");
      box(0, 2.6, DEEP - .16, 8.4, 2.4, .06, BR); lamps.box(DEEP - .21, 2.6, 0, .02, 2.2, 8.2, "#9fc6d8"); box(0, 1.9, DEEP - .24, 8.2, .8, .03, "#5e7f8c"); ball(2, 3.2, DEEP - .24, .3, "#fff3df");
      person(cast(3, { sit: true, top: "#d9b35a", bottomHex: "#3b4a40", pose: "front" }), 3.55, 6.6, -1, 0); person(cast(4, { sit: true, top: "#b5662f", bottomHex: "#2f3440", pose: "rest" }), 3.55, 7.7, -1, .2); person(cast(5, { sit: true, top: "#cf8d95", bottomHex: "#55606e", pose: "front" }), -3.55, 7.2, 1, 0);
    } else if (K.id === "arcade") {
      const box3 = (u, v, e, i) => { const c = ["#d8474c", "#3aa0a8", "#e8c65a", "#8f5fc0"][i % 4]; box(u, 1.0, v, .85, 1.75, .8, c); box(u - e * .36, 1.02, v, .2, .1, .72, DK); lamps.box(v, 1.55, u - e * .44, .56, .46, .02, ["#a9e4f2", "#f7b6d0", "#c5f2a9"][i % 3]); lamps.box(v, 2, u - e * .44, .7, .2, .02, ["#fff0a8", "#ffd0e4", "#bff0ff"][(i + 1) % 3]); ball(u - e * .42, 1.13, v - .15, .04, "#f4efe6"); };
      for (const e of [-1, 1]) for (let i = 0; i < 6; i++) box3(e * 6.1, 2.6 + i * 1.35, e, i + (e > 0 ? 2 : 0));
      for (const [u, i] of [[-1.7, 0], [1.7, 1]]) { box(u, .55, 7, 1.3, .9, 1.3, i ? "#3aa0a8" : "#d8474c"); box(u, 2.35, 7, 1.34, .3, 1.34, i ? "#3aa0a8" : "#d8474c"); lamps.box(7, 2.18, u, 1.2, .03, 1.2, "#fff6d8"); for (const a of [-.62, .62]) for (const b of [-.62, .62]) box(u + a, 1.6, 7 + b, .05, 1.2, .05, "#f4efe6"); for (let q = 0; q < 12; q++) ball(u - .4 + (q % 4) * .27, 1.1 + .1 * (q % 2), 6.6 + Math.floor(q / 4) * .35, .13, ["#e2a3a9", "#d9b98c", "#f4efe6", "#9cc3dc"][(q + i) % 4]); post(u, 1.95, 7, .02, .5, "#c4cbd1"); for (const q of [0, 2.1, 4.2]) box(u + .07 * Math.cos(q), 1.68, 7 + .07 * Math.sin(q), .03, .14, .03, "#c4cbd1"); }
      box(0, .5, 11.4, 5, .8, 1, K.hue); box(0, .93, 11.4, 5.2, .06, 1.1, "#f4efe6"); for (let i = 0; i < 9; i++) bear(-2.2 + i * .55, .96, 11.5, .13, ["#a9744a", "#e2a3a9", "#f1e6d4", "#9cc3dc"][i % 4]);
      for (let i = 0; i < 7; i++) lamps.box(DEEP - .2, 2.2 + .9 * (i % 2), -5 + i * 1.66, .03, .5, .5, ["#ff9fc4", "#9fe6ff", "#ffe48a"][i % 3]);
      person(cast(3, { top: "#d9b35a", bottomHex: "#3b4a40", pose: "front" }), 5.2, 5.3, 1, 0); person(cast(2, { top: "#e6dccb", bottomHex: "#2f3440", pose: "front" }), -5.2, 7.95, -1, 0); person(cast(4, { top: "#b0524c", bottomHex: "#55606e", pose: "front" }), 0, 12.3, 0, -1, true);
    } else {
      wins((e) => { for (const [u, h] of [[2.5, .3], [4, .7], [5.5, .3]]) { plinth(e * u, 1, h, "#8d6745"); for (let q = 0; q < 5; q++) box(e * u, .46 + h + q * .065, 1, .36 - .01 * q, .058, .28, CLOTH[(q * 3 + Math.round(u)) % 10]); box(e * u, .98 + h, 1, .3, .42, .05, CLOTH[(Math.round(u) * 2 + (e > 0 ? 1 : 4)) % 10]); } });
      for (const e of [-1, 1]) { shelves(e, 3.4, 10, 6, (u, y, a, b, r, q) => spines(u, y, a, b, q), .56, .4, "#7a5a3f"); const m = 5.6; for (const [a, b] of [[4.2, 6.2], [7.5, 9.5]]) { box(e * 2.7, 1, (a + b) / 2, .08, 1.7, b - a, "#7a5a3f"); for (const y of [.3, .82, 1.34]) { box(e * 2.7, y, (a + b) / 2, .66, .05, b - a, "#7a5a3f"); for (const q of [-1, 1]) spines(e * 2.7 + q * .18, y + .02, a + .3, b - .3, -q); } } }
      box(4.6, .45, 11.6, 1, .5, .9, "#3f6f8a"); box(4.6, .85, 12.05, 1, .8, .2, "#3f6f8a"); post(5.7, .9, 12, .03, 1.6, "#4b4845"); lamps.post(X(12), 1.75, Z(5.7), .22, .3, "#ffffff", .12);
    }
    const free = !BUILD[K.id] || ["bakery", "camping"].includes(K.id), shelfie = free || K.id === "pottery" || K.id === "music", guest = free && n % 3 !== 1, guest2 = free && n % 2;
    if (!K.open) {
    /* the desk, its till and bags, and the people */
    box(0, .62, 11, 3.4, 1.0, .7, K.hue); box(0, 1.15, 11, 3.6, .07, .86, "#f3ece0"); box(0, .62, 10.63, 3.1, .7, .03, "#e3c27a"); box(0, .62, 10.61, 2.96, .6, .03, K.hue); box(-.95, 1.36, 11.05, .42, .3, .06, "#2c2a2b"); box(-.95, 1.2, 11.1, .2, .05, .2, "#2c2a2b"); for (const [u, hex] of [[.95, "#f4efe6"], [1.25, K.hue]]) { box(u, 1.36, 11.05, .24, .34, .12, hex); box(u, 1.57, 11.05, .1, .08, .02, "#6b4c33"); } post(.5, 1.25, 10.9, .05, .14, "#cfe2ea"); ball(.5, 1.38, 10.9, .09, "#e2a3a9");
    const uniform = { top: "#f4efe6", bottomHex: "#2c2a30", apron: K.hue, badge: true };
    person(cast(0, { ...uniform, pose: "desk", bottom: "trousers" }), 0, 11.85, 0, -1, true);
    person(cast(1, { ...uniform, sleeve: "short", pose: "front" }), 1.75, 3.25, -.75, -1, true);
    if (shelfie) person(cast(2, { ...uniform, pose: "reach" }), -5.55, 5.2 + n % 3, -1, .05, true);
    if (guest) person(cast(3, { top: CLOTH[(n * 3 + 1) % 10], bottomHex: CLOTH[(n + 6) % 10], pose: "reach" }), 5.5, 7.4, 1, .1);
    if (guest2) person(cast(4, { top: CLOTH[(n * 3 + 7) % 10], bottomHex: "#3b4a40", bottom: "skirt", pose: "front" }), 5.45, 5.0, 1, -.35);
    }

    // What shows from other floors goes with that floor's fronts: the shell, the front, whatever stands in the windows.
    const key = P.level + P.zone, F = fronts.get(key) || fronts.set(key, { P, k: kit(), lamps: kit() }).get(key);
    for (const [from, to, mark] of [[k, F.k, shell], [lamps, F.lamps, shine]]) { const keep = []; from.parts.forEach((q, i) => { q.computeBoundingBox(); if (i < mark || q.boundingBox.max.x < 2.3) to.parts.push(q.applyMatrix4(G.matrix)); else keep.push(q); }); from.parts.length = 0; from.parts.push(...keep); }
    for (const [q, name, m] of [[k, "Glasshouse shop", lit], [lamps, "Glasshouse shop lamps", lampMat]]) if (q.parts.length) q.mesh(name, G, m).castShadow = false;
    shops.push(Object.assign(P, { room: G }));
    // Where feet go: through the door, the front, three aisles, across between them, round the desk.
    const R = (u0, u1, v0, v1) => { const [a, b] = out(u0, v0), [c, d] = out(u1, v1); return [Math.min(a, c), Math.max(a, c), Math.min(b, d), Math.max(b, d)]; }, off = (u, v, q) => [...out(u, v), q];
    rooms.push({ P, cy, sy, level: P.level, open: K.open, act: K.id === "lounge" ? null : K.open ? [0, 9] : [0, 6.6],
      rects: K.open ? [R(-6, 6, -2.4, 11.5)] : [R(-1.15, 1.15, -2.4, 3), R(-5.5, 5.5, 2.5, 3.75), R(-1.85, 1.85, 2.5, 10.2), R(3.55, 5.6, 2.5, 10.2), R(-5.6, -3.55, 2.5, 10.2), R(-5.5, 5.5, 6.7, 7), R(-5.5, 5.5, 9.95, 10.2), R(2.35, 5.5, 9.95, 11.7), R(-5.5, -2.35, 9.95, 11.7)],
      off: K.id === "lounge" ? [off(0, 10.6, 1.5), off(-3.7, 7.2, 1.3), off(3.7, 7.2, 1.3), off(2, 7.2, .75), off(-2, 7.2, .75), off(5.6, 3, .8), off(-5.6, 3, .8)] : K.open ? [off(-1.7, 7, 1.15), off(1.7, 7, 1.15), off(0, 11.4, 1.1), off(1.8, 11.4, 1.1), off(-1.8, 11.4, 1.1), ...[2.6, 4, 5.3, 6.6, 8, 9.4].flatMap((v) => [off(6.1, v, .85), off(-6.1, v, .85)]), off(5.2, 5.3, .5), off(-5.2, 7.95, .5)]
        : [off(1.75, 3.25, .5), ...(shelfie ? [off(-5.55, 5.2 + n % 3, .5)] : []), ...(guest ? [off(5.5, 7.4, .5)] : []), ...(guest2 ? [off(5.45, 5, .5)] : []), ...(K.id === "clothes" ? [off(-4.7, 10.9, .6)] : K.id === "books" ? [off(4.6, 11.7, .9)] : [])] });
  });

  for (const F of fronts.values()) F.meshes = [F.k.mesh("Glasshouse shop fronts " + F.P.level, group, lit), F.lamps.mesh("Glasshouse shop front lamps", group, lampMat)].map((m) => { m.castShadow = false; return m; });
  // The glass: nearly clear, with soft slanting shine.
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); g.fillStyle = "rgba(214,236,243,.10)"; g.fillRect(0, 0, 128, 128);
  for (const [a, w, o] of [[18, 16, .2], [40, 5, .16], [88, 22, .13]]) { g.fillStyle = `rgba(255,255,255,${o})`; g.beginPath(); g.moveTo(a, 128); g.lineTo(a + w, 128); g.lineTo(a + w + 34, 0); g.lineTo(a + 34, 0); g.fill(); }
  // One pane is one quad, so many panes are still one draw.
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
  const glass = new T.Mesh(merge(panes), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: T.DoubleSide })); glass.name = "Glasshouse shop glass"; glass.renderOrder = 3; group.add(glass);
  function merge(list) { const pos = [], uv = [], idx = []; for (const p of list) { const b = pos.length / 3; pos.push(...p.attributes.position.array); uv.push(...p.attributes.uv.array); for (const i of p.index.array) idx.push(i + b); } const o = new T.BufferGeometry(); o.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); o.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); o.setIndex(idx); return o; }

  // Upstairs and the far wall: posters and lit windows, drawn once on one sheet.
  const P = document.createElement("canvas"); P.width = 1024; P.height = 512; const q = P.getContext("2d");
  const nameOf = (kind) => plots.find((p) => p.kind === kind)?.name || "";
  const ad = (i, bg, ink, name, draw) => { const x = (i % 4) * 256, y = Math.floor(i / 4) * 256; q.save(); q.beginPath(); q.rect(x, y, 256, 256); q.clip(); q.translate(x, y); const b = q.createLinearGradient(0, 0, 0, 256); b.addColorStop(0, bg[0]); b.addColorStop(1, bg[1]); q.fillStyle = b; q.fillRect(0, 0, 256, 256); draw(q); q.fillStyle = ink; q.textAlign = "center"; q.font = "bold 27px Georgia, serif"; q.fillText(name, 128, 238); q.restore(); };
  const blob = (hex, ...e) => { q.fillStyle = hex; for (const [x, y, a, b, r = 0] of e) { q.beginPath(); q.ellipse(x, y, a, b, r, 0, 7); q.fill(); } }, poly = (hex, ...p) => { q.fillStyle = hex; q.beginPath(); p.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.fill(); };
  const bust = (x, skin, hair, coat, long) => { if (long) blob(hair, [x, 105, 40, 62]); blob(coat, [x, 232, 66, 80]); blob(skin, [x, 140, 14, 26], [x, 98, 27, 34]); blob(hair, [x, 74, 32, 22], ...(long ? [[x - 27, 105, 9, 40], [x + 27, 105, 9, 40]] : [])); };
  ad(0, ["#e9c7bb", "#c98a78"], "#fff8ec", nameOf("clothes"), () => { bust(92, "#e0b08a", "#2a1a18", "#2f6a5e", true); bust(172, "#a86f4a", "#17110f", "#f0e4cf"); });
  ad(1, ["#bcd3dc", "#5e8197"], "#ffffff", nameOf("shoes"), () => { for (const [x, y, c] of [[80, 118, "#f4efe6"], [150, 160, "#d99a5b"]]) { poly(c, [x - 50, y - 34], [x - 18, y - 38], [x + 4, y - 8], [x + 52, y + 6], [x + 60, y + 26], [x - 52, y + 26]); poly("#ffffff", [x - 54, y + 26], [x + 62, y + 26], [x + 60, y + 36], [x - 52, y + 36]); } });
  ad(2, ["#dfe8cf", "#87a377"], "#ffffff", nameOf("hats"), () => { bust(128, "#c08a64", "#3a2620", "#3f6f8a", true); blob("#e7c98d", [128, 70, 74, 13], [128, 56, 34, 25]); poly("#2f6a5e", [94, 58], [162, 58], [162, 67], [94, 67]); });
  ad(3, ["#efdcec", "#a27fae"], "#ffffff", nameOf("perfume"), () => { poly("#f7ecf5", [88, 92], [168, 92], [180, 196], [76, 196]); poly("#d98fa5", [84, 130], [172, 130], [180, 196], [76, 196]); poly("#e3c27a", [110, 54], [146, 54], [146, 90], [110, 90]); });
  ad(4, ["#ffe9ea", "#ee9aa6"], "#ffffff", nameOf("sweets"), () => { for (const [x, y, c] of [[84, 88, "#e0566b"], [168, 78, "#7fb9d9"], [128, 142, "#f2b84b"]]) { poly("#ffffff", [x - 3, y], [x + 3, y], [x + 3, 205], [x - 3, 205]); for (let r = 36, i = 0; r > 4; r -= 8, i++) blob(i % 2 ? "#fff6ee" : c, [x, y, r, r]); } });
  ad(5, ["#8e9aa8", "#2f3f55"], "#ffffff", nameOf("coats"), () => { bust(128, "#d9a27c", "#1a1413", "#22304a"); poly("#f0e4cf", [112, 158], [144, 158], [128, 206]); });
  ad(6, ["#fff0c4", "#e2a94a"], "#6b3f16", nameOf("toys"), () => { blob("#a9744a", [92, 62, 18, 18], [164, 62, 18, 18], [128, 96, 52, 48], [128, 190, 62, 54]); blob("#f3e3c6", [128, 112, 22, 17], [128, 190, 34, 34]); blob("#1d1715", [108, 90, 5, 6], [148, 90, 5, 6], [128, 105, 8, 6]); });
  ad(7, ["#cfe0d5", "#4d6b5e"], "#ffffff", nameOf("books"), () => { ["#2f6a5e", "#d99a5b", "#b5662f", "#f4efe6", "#b5603f"].forEach((c, i) => { poly(c, [70 + (i % 2) * 8, 178 - i * 23], [180 + (i % 2) * 8, 178 - i * 23], [180 + (i % 2) * 8, 197 - i * 23], [70 + (i % 2) * 8, 197 - i * 23]); }); });
  const sheet = new T.CanvasTexture(P); sheet.colorSpace = T.SRGBColorSpace; sheet.anisotropy = 4;
  const bills = [], bill = (i, w, h, x, y, z, yaw) => { const g = new T.PlaneGeometry(w, h), a = g.attributes.uv; for (let j = 0; j < 4; j++) a.setXY(j, ((i % 4) + a.getX(j)) / 4, 1 - (Math.floor(i / 4) + 1 - a.getY(j)) / 2); bills.push(g.rotateY(yaw).translate(x, y, z)); };
  for (const b of bills0) bill(...b);
  const posters = new T.Mesh(merge(bills), new T.MeshBasicMaterial({ map: sheet })); posters.name = "Glasshouse posters"; group.add(posters);

  // Which room a spot is in (-1: the hall and arcades), and the next step toward another spot.
  const local = (r, x, z) => { const a = x - r.P.x, b = z - r.P.z; return [a * r.sy + b * r.cy, a * r.cy - b * r.sy]; }, at = (r, u, v) => [r.P.x + v * r.cy + u * r.sy, r.P.z - v * r.sy + u * r.cy];
  const roomAt = (x, z, level) => rooms.findIndex((r) => { if (r.level !== level) return false; const [u, v] = local(r, x, z); return Math.abs(u) < 6.8 && v > .3 && v < DEEP; }), lane = (u) => (Math.abs(u) < 2.4 ? 0 : Math.sign(u));
  function route(x, z, tx, tz, level) {
    const a = roomAt(x, z, level), b = roomAt(tx, tz, level);
    if (a >= 0) {
      const r = rooms[a], [u, v] = local(r, x, z), out = a !== b, [gu, gv] = out ? [0, 3.1] : local(r, tx, tz); if (r.open) return out ? at(r, clamp(u, -5, 5), -1) : [tx, tz];
      if (out && Math.abs(u) < .9 && v < 3.75) return at(r, 0, -2.2);
      if (lane(u) !== lane(gu) && v > 3.75) { const via = [3.1, 6.85, 10.08].reduce((m, q) => (Math.abs(q - v) + Math.abs(q - gv) < Math.abs(m - v) + Math.abs(m - gv) ? q : m)); if (Math.abs(v - via) > .22) return at(r, clamp(u, -5.4, 5.4), via); }
      return out ? at(r, 0, 3.1) : [tx, tz];
    }
    if (b >= 0) { const r = rooms[b], [u, v] = local(r, x, z); if (r.open) return [tx, tz]; return Math.abs(u) > .8 && v < -1 && Math.abs(v + 2.2) > .5 ? at(r, clamp(0, u - 6, u + 6), -2.2) : Math.abs(u) > .7 ? at(r, 0, -2.2) : at(r, 0, 3.1); }
    return null;
  }
  // How far the camera may stand from a spot in a room, along one direction: [short of its walls, and what it would like].
  // Through the doorway it may stay outside; past the front's glass it comes in, but never right up to the player.
  function behind(n, x, z, dx, dz, l, vx, vz) {
    const r = rooms[n], [u, v] = local(r, x, z), du = dx * r.sy + dz * r.cy, dv = dx * r.cy - dz * r.sy, cap = Math.min(l, 3.9);
    const front = dv < 0 ? (.3 - v) / dv : Infinity, side = du ? Math.max(.3, (5.7 - Math.sign(du) * u) / Math.abs(du)) : Infinity, end = dv > 0 ? Math.max(.3, (12.9 - v) / dv) : Infinity;
    // On the way out with the view turned sideways the front would cut across it: near enough for the doorway, in good time.
    const leaving = !r.open && v < 4 && Math.abs(u) < 1.5 && vx * r.cy - vz * r.sy < -.3, slim = leaving && Math.abs(du) > .5 ? Math.max(1.15, (1.25 - Math.sign(du) * u) / Math.abs(du)) : l;
    const door = r.open || Math.abs(u + du * front) < 1.05;
    return [Math.min(l, side < front ? side : Infinity, end), Math.min(slim, front > cap || door ? cap : Math.max(1.8, Math.min(cap, (.5 - v) / dv)))];
  }
  const acts = [];
  rooms.forEach((r) => { if (!r.act) return; const kind = r.P.kind, id = KINDS[kind].like || kind, part = { clothes: "clothes", shoes: "shoes", hats: "hats" }[id], [x, z] = at(r, ...r.act); let turn = 0;
    acts.push({ x, z, r: 4.9, level: r.level, label: () => words.buy[part || id], run: () => { visit.perform(1, "excited", 3); if (id === "arcade") chime(turn % 3 ? 520 : 990); const l = words.got[part || id]; return l[turn++ % l.length]; } }); });
  return {
    level: (n) => rooms.filter((r) => r.level === n), route, acts, roomAt, behind, at: (n, u, v) => at(rooms[n], u, v), rooms,
    paint(m) { posters.material.color.setScalar(.92 - .3 * m); lampMat.color.set("#fff1d2").multiplyScalar(1 - .22 * m); },
    // see(plot): is this room, or only its front, in sight of the player? (glasshouse.js knows the walls)
    step(near, see, front) {
      posters.visible = glass.visible = near; for (const q of shops) q.room.visible = near && see(q); for (const F of fronts.values()) for (const m of F.meshes) m.visible = near && front(F.P);
    },
    shown: (n) => shops[n].room.visible
  };
}
