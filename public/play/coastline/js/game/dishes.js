/*
  TWENTY DISHES, four a counter, each a small model. The same model stands on
  the counter, on every table and in front of the party, and is photographed
  once for the boards above the counters and the ordering card: what is
  pictured is what comes.
    DISHES[id]()      the model; eat(it) takes one piece away
    createBoard(hues) the photographs: { texture, take(renderer), picture(r, c) }
*/
import * as T from "../vendor/three-0.186.1/three.module.js";
import { mergeGeometries } from "../vendor/three-0.186.1/addons/utils/BufferGeometryUtils.js";

const PI = Math.PI;
const SHAPES = {
  box: () => new T.BoxGeometry(),
  disc: () => new T.CylinderGeometry(.5, .5, 1, 14),
  prism: () => new T.CylinderGeometry(.5, .5, 1, 3),
  ball: () => new T.SphereGeometry(.5, 8, 6),
  cone: () => new T.ConeGeometry(.5, 1, 10)
};
export function part(kind, hex, [x, y, z], [sx, sy, sz], { rx = 0, ry = 0, rz = 0 } = {}) {
  const g = SHAPES[kind]();
  g.scale(sx, sy, sz);
  if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  const c = new T.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute("color", new T.BufferAttribute(a, 3));
  return g;
}
// userData.food: each food piece's vertices ([first, count]), the plate (or bowl, cone) left out.
export function build(parts, keep = 1) {
  let at = 0; const spans = parts.map((p) => { const s = [at, p.attributes.position.count]; at += s[1]; return s; });
  const m = mergeGeometries(parts); for (const p of parts) p.dispose();
  m.userData.food = spans.slice(keep); m.userData.eaten = 0; return m;
}
// A dish goes down a piece a bite, the last piece first. A piece eaten folds to a point (no new geometry). eat(g, -1) fills it again.
export function eat(g, n = 1) {
  const food = g?.userData.food; if (!food?.length) return;
  const pos = g.attributes.position, whole = (g.userData.whole ||= pos.array.slice()), a = pos.array;
  const k = g.userData.eaten = n < 0 ? 0 : Math.min(food.length, g.userData.eaten + n);
  a.set(whole);
  for (const [first, count] of food.slice(food.length - k)) for (let v = first; v < first + count; v++) a.set(whole.subarray(first * 3, first * 3 + 3), v * 3);
  pos.needsUpdate = true;
}
export const piecesLeft = (g) => (g?.userData.food ? g.userData.food.length - g.userData.eaten : Infinity);
export const plate = () => part("disc", "#f4efe6", [0, .055, 0], [.42, .02, .42]);
export const ring = (n, r, f) => Array.from({ length: n }, (_, i) => f(Math.cos(i / n * 6.283) * r, Math.sin(i / n * 6.283) * r, i));

const bowl = (hex, inside) => [part("disc", hex, [0, .035, 0], [.16, .03, .16]), part("cone", hex, [0, .05, 0], [.36, .16, .36], { rx: PI }), part("disc", hex, [0, .1, 0], [.35, .05, .35]), part("disc", inside, [0, .125, 0], [.315, .012, .315])];
const board = (hex = "#b98a5c") => [part("box", hex, [0, .045, 0], [.42, .025, .28]), part("box", hex, [-.12, .02, 0], [.03, .03, .24]), part("box", hex, [.12, .02, 0], [.03, .03, .24])];
const strands = (hex, n = 9, r = .08, y = .138) => Array.from({ length: n }, (_, i) => part("box", i % 2 ? hex : "#" + new T.Color(hex).multiplyScalar(.9).getHexString(), [Math.cos(i * 2.4) * r * (i / n), y + .004 * (i % 3), Math.sin(i * 2.4) * r * (i / n)], [.19, .012, .014], { ry: i * 1.13 }));
const egg = (x, z, y = .148) => [part("ball", "#fffaf0", [x, y, z], [.075, .03, .06]), part("ball", "#f2a32c", [x + .004, y + .012, z], [.04, .022, .036])];
const greens = (x, z, n = 4, y = .145) => Array.from({ length: n }, (_, i) => part("ball", ["#5f9a4a", "#7fb45e", "#4c8540"][i % 3], [x + .025 * Math.cos(i * 2), y, z + .025 * Math.sin(i * 2)], [.045, .018, .025], { ry: i }));
const slice = (sauce, tops) => { const s = new T.Shape(); s.moveTo(0, .17); s.lineTo(-.125, -.13); s.quadraticCurveTo(0, -.18, .125, -.13); s.closePath(); return build([plate(), wedge(s, "#d99a4e", .07, 1.0, .024), wedge(s, sauce, .096, .88, .008), part("ball", "#c98540", [0, .09, .135], [.26, .05, .055]), ...tops], 1); };
function wedge(shape, hex, y, k, h) { const g = new T.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 4 }).rotateX(PI / 2).scale(k, 1, k).translate(0, y + h, 0), n = g.attributes.position.count, c = new T.Color(hex), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute("color", new T.BufferAttribute(a, 3)); const idx = new Uint32Array(n); for (let i = 0; i < n; i++) idx[i] = i; g.setIndex(new T.BufferAttribute(idx, 1)); g.clearGroups(); return g; }
const rice = (x, z, s = 1) => [part("ball", "#fbf8ef", [x, .09, z], [.17 * s, .1 * s, .15 * s]), part("ball", "#f3eedf", [x + .03, .105, z - .02], [.09 * s, .06 * s, .08 * s])];
const curry = (sauce, bits, oil) => build([plate(), part("disc", "#ffffff", [.04, .07, 0], [.36, .016, .36]), ...rice(-.075, 0), part("ball", sauce, [.075, .08, 0], [.19, .04, .27]), ...bits, part("ball", oil, [.1, .103, -.05], [.05, .008, .03])], 2);
const maki = (x, z, fill, y = .085) => [part("disc", "#1f2a22", [x, y, z], [.066, .055, .066]), part("disc", "#fbf8ef", [x, y + .026, z], [.056, .008, .056]), part("disc", fill, [x, y + .031, z], [.026, .008, .026])];
const nigiri = (x, z, hex, stripe) => [part("ball", "#fbf8ef", [x, .08, z], [.052, .05, .11]), part("ball", hex, [x, .104, z], [.058, .026, .125]), ...(stripe ? [-.03, 0, .03].map((d) => part("box", stripe, [x, .117, z + d], [.045, .004, .006], { ry: .4 })) : [])];
const glass = (tint) => [part("disc", "#dfeef2", [0, .03, 0], [.15, .015, .15]), part("disc", "#dfeef2", [0, .06, 0], [.03, .06, .03]), part("cone", tint, [0, .12, 0], [.2, .12, .2], { rx: PI }), part("disc", tint, [0, .175, 0], [.2, .02, .2])];
const scoop = (x, y, z, hex, s = 1) => part("ball", hex, [x, y, z], [.105 * s, .095 * s, .105 * s]);

export const DISHES = {
  // noodles
  shan: () => build([...bowl("#f3ead8", "#d9812f"), ...strands("#f4e3ae", 11), ...[0, 1, 2, 3, 4].map((i) => part("ball", "#a85a32", [.05 * Math.cos(i * 1.3), .16, .05 * Math.sin(i * 1.3)], [.045, .026, .035], { ry: i })), ...greens(-.09, .05), ...ring(6, .07, (x, z, i) => part("ball", "#c99a55", [x, .165, z], [.015, .012, .02], { ry: i }))], 4),
  ramen: () => build([...bowl("#2f3a4a", "#c99a5c"), ...strands("#f1d58c", 11), ...egg(-.075, -.04), ...egg(-.06, .06), part("disc", "#d98f7c", [.07, .15, -.03], [.11, .014, .11], { rx: .2 }), part("disc", "#c9735f", [.085, .158, .045], [.1, .014, .1], { rz: .2 }), part("box", "#22301f", [.03, .19, -.125], [.1, .11, .006], { rx: -.25 }), ...greens(0, .1, 5)], 4),
  mala: () => build([...bowl("#a3342c", "#b8301c"), ...ring(7, .095, (x, z, i) => part(i % 2 ? "ball" : "box", ["#f3e3c2", "#d8c08a", "#7fb45e", "#c9735f"][i % 4], [x, .145, z], [.055, .035, .05], { ry: i })), ...ring(6, .045, (x, z, i) => part("box", "#e0402c", [x, .162, z], [.05, .01, .012], { ry: i * 1.9 })), part("ball", "#fff", [0, .158, 0], [.04, .03, .04])], 4),
  dumplings: () => build([part("disc", "#c79a5e", [0, .05, 0], [.38, .07, .38]), part("disc", "#a87a44", [0, .087, 0], [.35, .006, .35]), ...ring(6, .105, (x, z, i) => [part("ball", "#fbf2df", [x, .11, z], [.095, .065, .075], { ry: -i * 1.047 }), part("box", "#efe0c2", [x, .14, z], [.075, .02, .012], { ry: -i * 1.047 })]).flat(), part("ball", "#fbf2df", [0, .11, 0], [.09, .065, .08]), ...greens(0, 0, 2, .145)], 2),
  // pizza
  margherita: () => slice("#f3dfa0", [...[[0, -.07], [-.05, .02], [.055, .05]].map(([x, z]) => part("ball", "#fff7e6", [x, .106, z], [.065, .012, .055])), ...[[.03, -.02], [-.03, .08], [-.01, -.1]].map(([x, z], i) => part("ball", "#3f7d3a", [x, .112, z], [.05, .008, .025], { ry: i * 2 })), part("ball", "#d3412e", [.04, .108, .01], [.035, .012, .03])]),
  pepperoni: () => slice("#f0c05e", [...[[0, -.08], [-.045, .01], [.05, .025], [-.005, .085], [.07, .095], [-.075, .09]].map(([x, z]) => part("disc", "#b8301f", [x, .108, z], [.058, .008, .058])), ...[[0, -.08], [.05, .025], [-.005, .085]].map(([x, z]) => part("disc", "#d9604a", [x, .113, z], [.03, .003, .03]))]),
  mushroom: () => slice("#fbf0d2", [...[[0, -.06], [-.05, .04], [.045, .05], [0, .1]].map(([x, z], i) => [part("ball", "#c9ab84", [x, .11, z], [.06, .02, .035], { ry: i }), part("box", "#eadcc2", [x, .11, z + .02], [.016, .014, .035], { ry: i })]).flat(), ...greens(.02, .01, 3, .112)]),
  calzone: () => build([plate(), part("ball", "#d99a4e", [0, .1, 0], [.34, .09, .19]), ...[-.12, -.08, -.04, 0, .04, .08, .12].map((x) => part("ball", "#c07f38", [x, .085, .082 - x * x * 1.5], [.045, .035, .035])), ...[-.06, 0, .06].map((x) => part("box", "#a3662c", [x, .143, -.01], [.012, .006, .07], { ry: .5 })), part("ball", "#c9301f", [.15, .08, -.1], [.09, .035, .08])]),
  // curry
  chicken: () => curry("#c9691f", ring(5, .055, (x, z, i) => part("ball", "#dca35c", [.08 + x, .105, z * 1.6], [.055, .04, .05], { ry: i })).concat(greens(.08, .02, 3, .125)), "#e8902e"),
  greencurry: () => curry("#93ad4e", ring(5, .055, (x, z, i) => part(i % 2 ? "ball" : "disc", ["#f3ead2", "#5d8f3f"][i % 2], [.08 + x, .105, z * 1.6], [.05, .03, .045])).concat([part("box", "#d8392c", [.09, .115, .03], [.05, .008, .01], { ry: .8 })]), "#c3d482"),
  dal: () => build([...bowl("#b5763a", "#e2a52e"), part("ball", "#f6e6b4", [0, .13, 0], [.09, .014, .06]), ...ring(5, .08, (x, z, i) => part("ball", ["#c4362a", "#5f9a4a"][i % 2], [x, .136, z], [.03, .01, .015], { ry: i })), part("ball", "#eed3a0", [.17, .1, .1], [.19, .02, .15], { rz: .5 })], 4),
  biryani: () => build([plate(), part("disc", "#a5713c", [0, .075, 0], [.34, .03, .34]), part("ball", "#eec25a", [0, .11, 0], [.27, .11, .27]), ...ring(8, .09, (x, z, i) => part("ball", ["#f7e3a0", "#d98a2f", "#fbf4dc"][i % 3], [x, .145, z], [.05, .02, .016], { ry: i * 1.4 })), part("ball", "#a8552c", [.03, .17, .02], [.11, .06, .075]), part("box", "#f3e6cc", [.1, .175, .02], [.06, .015, .015]), ...greens(-.06, -.05, 4, .16)], 2),
  // sushi
  salmon: () => build([...board(), ...[-.12, -.06, 0, .06].map((x) => nigiri(x, 0, "#f08a55", "#fbd3b4")).flat(), part("ball", "#8fbf5a", [.15, .075, .07], [.045, .035, .045]), ...[0, 1, 2].map((i) => part("ball", "#f7b8b0", [.15, .072 + i * .008, -.05], [.06, .012, .045], { ry: i }))], 3),
  makiset: () => build([...board("#3a2f2c"), ...[0, 1, 2, 3].flatMap((i) => [maki(-.13 + i * .078, -.055, ["#e8693f", "#7fb45e"][i % 2]), maki(-.13 + i * .078, .035, ["#f0c23e", "#e8693f"][i % 2])]).flat(), part("ball", "#8fbf5a", [.17, .075, -.05], [.04, .035, .04])], 3),
  ebi: () => build([...board(), ...[-.13, -.05, .03, .11].map((x, i) => [part("disc", "#fbf8ef", [x, .085, 0], [.075, .06, .075]), part("disc", "#e8963a", [x, .118, 0], [.074, .01, .074]), part("ball", "#f3b45c", [x, .13, -.015], [.035, .05, .035]), part("cone", "#d8472c", [x, .165, -.03], [.03, .035, .012], { rx: -.6 })]).flat()], 3),
  temaki: () => build([...board("#3a2f2c"), ...[-.1, .06].map((x, i) => [part("cone", "#1f2a22", [x, .11, .02], [.11, .22, .11], { rx: PI * .62, ry: .3 * (i ? 1 : -1) }), part("ball", "#fbf8ef", [x, .15, -.075], [.095, .07, .06]), part("ball", i ? "#e8693f" : "#d8474c", [x + .015, .175, -.085], [.06, .035, .05]), part("box", "#7fb45e", [x - .03, .18, -.095], [.014, .08, .014], { rx: -.5 })]).flat()], 3),
  // ice cream
  sundae: () => build([...glass("#f3c6cf"), scoop(-.035, .205, .015, "#f7ecd2"), scoop(.04, .205, .01, "#f2a7b8"), scoop(0, .27, 0, "#f7ecd2", .95), part("ball", "#5b3423", [0, .305, 0], [.09, .03, .09]), part("ball", "#d02d38", [0, .335, 0], [.032, .032, .032]), part("disc", "#d9a55e", [.075, .27, -.03], [.018, .15, .018], { rz: -.5 })], 4),
  matcha: () => build([...bowl("#2f3a36", "#8fae5a"), scoop(0, .175, 0, "#9dbb62", 1.3), ...ring(5, .105, (x, z, i) => part("ball", ["#fdfaf2", "#6b2f2a"][i % 2], [x, .145, z], [.05, .04, .05])), part("prism", "#e6c07a", [.07, .22, -.05], [.1, .01, .13], { rx: 1.2 })], 4),
  split: () => build([part("ball", "#e6f1f4", [0, .055, 0], [.46, .06, .2]), ...[-1, 1].map((s) => part("ball", "#f5dc7a", [0, .09, s * .062], [.38, .05, .05], { ry: s * .06 })), scoop(-.1, .13, 0, "#f7ecd2"), scoop(0, .135, 0, "#8a5a3c"), scoop(.1, .13, 0, "#f2a7b8"), ...[-.1, 0, .1].map((x) => part("ball", "#ffffff", [x, .185, 0], [.05, .03, .05])), ...[-.1, .1].map((x) => part("ball", "#d02d38", [x, .205, 0], [.026, .026, .026]))]),
  taro: () => build([...glass("#cdb9ea"), scoop(0, .21, 0, "#b79be0", 1.2), scoop(.01, .285, 0, "#c9b2ee", .95), ...ring(7, .05, (x, z, i) => part("box", ["#fff3df", "#f2a7b8", "#8ed0c0"][i % 3], [x, .325 - .006 * i, z], [.022, .006, .006], { ry: i * 2 })), part("disc", "#8d6a4a", [-.07, .3, -.02], [.014, .15, .014], { rz: .5 })], 4)
};
export const COURT = [["shan", "ramen", "mala", "dumplings"], ["margherita", "pepperoni", "mushroom", "calzone"], ["chicken", "greencurry", "dal", "biryani"], ["salmon", "makiset", "ebi", "temaki"], ["sundae", "matcha", "split", "taro"]];
export const HOT = new Set(["shan", "ramen", "mala", "dumplings", "margherita", "pepperoni", "mushroom", "calzone", "chicken", "greencurry", "dal", "biryani"]);
// All twenty on their counters' coloured cloths, taken in one go the first time a board is looked at.
export function createBoard(hues) {
  const COLS = 4, ROWS = 5, CW = .5, CH = CW * .8, tilt = .9, D = CH / Math.sin(tilt), size = 1024; let shot = null, done = false;
  const target = new T.WebGLRenderTarget(size, size, { samples: 4, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); target.texture.colorSpace = T.SRGBColorSpace; target.texture.anisotropy = 4;
  function take(renderer) {
    if (done) return; done = true; shot = renderer;
    const scene = new T.Scene(), mat = new T.MeshLambertMaterial({ vertexColors: true }), sun = new T.DirectionalLight("#fff3df", 2.6); sun.position.set(-.6, 1.6, .7); scene.add(sun, new T.HemisphereLight("#fffaf0", "#b99a7a", 1.7)); scene.background = new T.Color("#241a17"); const junk = [mat];
    COURT.forEach((row, r) => row.forEach((id, c) => { const x = (c - 1.5) * CW, z = (r - 2) * D, g = DISHES[id](), m = new T.Mesh(g, mat); m.position.set(x, 0, z + .045); m.rotation.y = .25; m.scale.setScalar(["sundae", "taro"].includes(id) ? .86 : 1.0);
      const cloth = new T.MeshBasicMaterial({ color: new T.Color(hues[r]).multiplyScalar(c % 2 ? .8 : .95) }), q = new T.Mesh(new T.PlaneGeometry(CW * .985, D * .98).rotateX(-PI / 2), cloth); q.position.set(x, -.001, z); const under = new T.Mesh(new T.CircleGeometry(.215, 24).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: "#000", transparent: true, opacity: .22 })); under.position.set(x + .03, .002, z + .03); scene.add(m, q, under); junk.push(g, cloth, q.geometry, under.geometry, under.material); }));
    const cam = new T.OrthographicCamera(-CW * 2, CW * 2, CH * 2.5, -CH * 2.5, .1, 20); cam.position.set(0, 5 * Math.sin(tilt), 5 * Math.cos(tilt)); cam.lookAt(0, 0, 0);
    const was = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, tone = renderer.toneMapping; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = T.NoToneMapping;
    renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(was); renderer.shadowMap.autoUpdate = auto; renderer.toneMapping = tone; for (const j of junk) j.dispose();
  }
  return {
    texture: target.texture, take, ready: () => done,
    uv: (r, c, u, v) => [(c + .02 + u * .96) / COLS, 1 - (r + .02 + (1 - v) * .96) / ROWS],
    // One photograph as a small picture for the ordering card.
    picture(r, c, w = 144) {
      const cw = size / COLS, ch = size / ROWS, x0 = Math.round(c * cw + 3), y0 = Math.round(size - (r + 1) * ch + 3), iw = Math.floor(cw - 6), ih = Math.floor(ch - 6), px = new Uint8Array(iw * ih * 4); if (!shot) return null;
      shot.readRenderTargetPixels(target, x0, y0, iw, ih, px);
      const a = document.createElement("canvas"), b = document.createElement("canvas"); a.width = iw; a.height = ih; const im = new ImageData(iw, ih); for (let y = 0; y < ih; y++) im.data.set(px.subarray((ih - 1 - y) * iw * 4, (ih - y) * iw * 4), y * iw * 4); a.getContext("2d").putImageData(im, 0, 0);
      b.width = w; b.height = Math.round(w * .8); b.getContext("2d").drawImage(a, 0, 0, b.width, b.height); return b;
    }
  };
}
