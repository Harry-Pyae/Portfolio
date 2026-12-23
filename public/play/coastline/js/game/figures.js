/*
  PEOPLE, BUILT FROM RINGS. loft() skins a stack of ellipses on a smooth curve;
  BODY holds the two torsos. figure(look) makes one standing or seated person,
  or a window dummy, at the origin facing +z:
    { body, head, neck }  two geometries; the head turns on neck [x, y, z].
  look: slim, skin, hair, style (short, bob, long, bun, scarf), top, sleeve
  (long, short, none), bottom (trousers, skirt, dress), bottomHex, shoe, apron,
  badge, dummy, pose (rest, front, desk, reach), tall, sit.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";
import { mergeGeometries } from "../vendor/three-0.186.1/addons/utils/BufferGeometryUtils.js";

const PI = Math.PI, HIP = .855;
export function loft(rings, { sub = 3, seg = 22, hex = "#ffffff", shade = null, open = false, square = 2.3, gap = 0 } = {}) {
  const pos = [], col = [], idx = [], c = new T.Color(hex), fine = [];
  // Rings between the rings, on a smooth curve, so a shoulder is round and not a cone.
  for (let i = 0; i < rings.length - 1; i++) { const a = rings[Math.max(0, i - 1)], b = rings[i], d = rings[i + 1], e = rings[Math.min(rings.length - 1, i + 2)]; for (let k = 0; k < sub; k++) { const t = k / sub; fine.push([0, 1, 2, 3, 4].map((n) => { const [p, q, r, s] = [a, b, d, e].map((v) => v[n] || 0); return n ? .5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t) : q + (r - q) * t; })); } }
  fine.push([0, 1, 2, 3, 4].map((n) => rings.at(-1)[n] || 0));
  for (const [y, rx, rz, cz, cx] of fine) for (let j = 0; j <= seg; j++) { const h = gap ? gap(y) : 0, a = h + j / seg * (PI * 2 - 2 * h), s = Math.sin(a), q = Math.cos(a), k = (Math.abs(s) ** square + Math.abs(q) ** square) ** (-1 / square), v = shade ? shade(a, y) : 1; pos.push(cx + s * k * rx, y, cz + q * k * rz); col.push(c.r * v, c.g * v, c.b * v); }
  const w = seg + 1, up = fine.at(-1)[0] > fine[0][0]; for (let i = 0; i < fine.length - 1; i++) for (let j = 0; j < seg; j++) { const a = i * w + j, b = a + 1, d = a + w, e = d + 1; idx.push(...(up ? [a, b, d, b, e, d] : [a, d, b, b, d, e])); }
  if (!open) for (const [r, flip] of [[0, up], [fine.length - 1, !up]]) { const n = pos.length / 3, [y, , , cz, cx] = fine[r]; pos.push(cx, y, cz); col.push(c.r, c.g, c.b); for (let j = 0; j < seg; j++) idx.push(n, r * w + (flip ? j + 1 : j), r * w + (flip ? j : j + 1)); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  // The seam at the back shares its two normals.
  const nn = g.attributes.normal; if (!gap) for (let i = 0; i < fine.length; i++) { const a = i * w, b = a + seg, x = nn.getX(a) + nn.getX(b), y = nn.getY(a) + nn.getY(b), z = nn.getZ(a) + nn.getZ(b), l = Math.hypot(x, y, z) || 1; nn.setXYZ(a, x / l, y / l, z / l); nn.setXYZ(b, x / l, y / l, z / l); }
  return g;
}
export function paint(g, hex = "#ffffff") { g = g.index ? g : g; g.deleteAttribute("uv"); const c = new T.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute("color", new T.BufferAttribute(a, 3)); if (!g.index) g.setIndex([...Array(n).keys()]); return g; }
export const BODY = {
  broad: [[-.075, .150, .108], [0, .158, .114], [.1, .150, .108], [.2, .157, .111], [.3, .178, .117], [.355, .192, .108, -.006], [.395, .172, .088, -.01], [.424, .118, .072, -.01], [.446, .074, .064, -.008], [.47, .058, .058, -.004]],
  slim: [[-.075, .152, .113], [-.01, .160, .116], [.09, .132, .098], [.16, .121, .092], [.24, .136, .110, .008], [.3, .150, .121, .012], [.355, .160, .098, 0], [.394, .140, .078, -.008], [.422, .096, .064, -.008], [.445, .06, .056, -.006], [.47, .049, .05, -.003]]
};
const ball = (x, y, z, r, hex, sx = 1, sy = 1, sz = 1) => paint(new T.IcosahedronGeometry(r, r < .03 ? 0 : 1).scale(sx, sy, sz).translate(x, y, z), hex);
const box = (x, y, z, w, h, d, hex) => paint(new T.BoxGeometry(w, h, d).translate(x, y, z), hex);
const flat = (list) => mergeGeometries(list.map((g) => { const o = g.index ? g.toNonIndexed() : g; o.deleteAttribute("uv"); return o; }));
// shoulder out, shoulder forward, elbow bend: left arm then right
const POSE = { rest: [[.09, .04, -.18], [.09, -.03, -.14]], front: [[-.02, -.38, -1.05], [-.02, -.38, -1.05]], desk: [[.1, -.42, -.95], [.12, -.3, -1.2]], reach: [[.1, -1.15, -.55], [.12, .05, -.2]] };

export function head({ skin = "#c08a64", hair = "#1d1715", style = "short", dummy = false, only = "" } = {}) {
  const H = [loft([[-.06, .046, .046, .005], [.0, .046, .05, .004], [.014, .036, .05, .034], [.036, .056, .068, .026], [.075, .073, .088, .012], [.125, .083, .102, .004], [.175, .086, .106, 0], [.225, .074, .092, -.004], [.255, .045, .056, -.006], [.264, .008, .01, -.006]], { sub: 1, seg: 14, hex: skin, square: 2.15 })];
  if (dummy) return flat(H);
  const dark = "#2a1c18", lip = "#" + new T.Color(skin).lerp(new T.Color("#a3483f"), .5).getHexString();
  H.push(ball(0, .098, .108, .013, skin, .8, 1.25, 1), box(0, .058, .093, .022, .007, .012, lip), ...[-1, 1].map((s) => paint(new T.BoxGeometry(.017, .006, .012).rotateZ(s * .5).translate(s * .0165, .0615, .09), lip)));
  for (const s of [-1, 1]) H.push(ball(s * .031, .128, .094, .0095, dark, 1, 1.1, .7), paint(new T.BoxGeometry(.028, .005, .01).rotateZ(-s * .12).translate(s * .032, .152, .096), dark), ball(s * .085, .115, -.002, .017, skin, .5, 1.2, .9));
  if (style === "none") return flat(H); if (only) H.length = 0;
  const cap = (low, gap, r = 1) => loft([[low, .088 * r, .1 * r, -.02], [.13, .096, .114, -.01], [.19, .097, .117, -.006], [.24, .083, .1, -.008], [.272, .048, .058, -.01], [.281, .008, .01, -.01]], { sub: 2, seg: 18, hex: hair, open: true, gap, square: 2.1 });
  const face = (top, wide) => (y) => (y < top ? wide : Math.max(0, wide * (1 - (y - top) / .05)));
  if (style === "scarf") H.push(loft([[-.1, .13, .1, 0], [-.05, .1, .084, .004], [.02, .086, .1, 0], [.13, .1, .118, -.006], [.2, .1, .122, -.004], [.25, .08, .1, -.006], [.284, .01, .012, -.006]], { sub: 2, seg: 18, hex: hair, open: true, square: 2.1, gap: (y) => (y < .025 ? 0 : y < .16 ? .72 * Math.min(1, (y - .025) / .03) : Math.max(0, .72 * (1 - (y - .16) / .045))) }));
  else if (style === "long") H.push(cap(-.2, face(.17, .95), 1.02));
  else if (style === "bob") H.push(cap(-.01, face(.17, .95), 1.1));
  else { H.push(cap(style === "bun" ? .05 : .085, face(.175, 1.35), .96)); if (style === "bun") H.push(ball(0, .262, -.07, .045, hair)); }
  return flat(H);
}

// The same person in pieces for a walking crowd, white to take an instance's colour; each hangs from its own joint.
export function pieces() {
  const o = { sub: 1, seg: 12 }, W = "#ffffff";
  return {
    torso: flat([loft(BODY.broad.slice(0, -1).map(([y, a, b, c]) => [y, a * .97 + .008, b + .012, c || 0]), { ...o, seg: 14, hex: W }), loft([[-.13, .09, .07], [-.08, .15, .11], [-.04, .155, .115]], { ...o, hex: W })]),
    head: head({ skin: W, style: "none" }), hair: [head({ hair: W, style: "short", only: "hair" }), head({ hair: W, style: "long", only: "hair" }), head({ hair: W, style: "bun", only: "hair" })],
    thigh: loft([[.05, .06, .07], [-.02, .082, .09], [-.16, .078, .084], [-.4, .057, .062], [-.43, .04, .045]], { ...o, seg: 10, hex: W }),
    shin: flat([loft([[.03, .05, .055], [-.1, .055, .062, -.004], [-.36, .05, .056]], { ...o, seg: 10, hex: W }), loft([[-.07, .02, .015], [-.05, .042, .036], [.02, .048, .044], [.1, .048, .03, -.006], [.16, .02, .012, -.014]], { ...o, seg: 10, hex: "#55504c" }).rotateX(PI / 2).translate(0, -.4, 0)]),
    upper: loft([[.036, .02, .024], [.015, .05, .054], [-.05, .058, .06], [-.3, .05, .051]], { ...o, seg: 10, hex: W }),
    fore: loft([[.03, .042, .044], [-.1, .044, .045], [-.255, .034, .037]], { ...o, seg: 10, hex: W }),
    hand: flat([ball(0, -.3, .004, .04, W, .55, 1.35, .95), box(0, -.292, .04, .018, .046, .02, W)])
  };
}

export function figure(look = {}) {
  const { slim = false, skin = "#c08a64", top = "#e6dccb", sleeve = "long", bottom = "trousers", bottomHex = "#2f3440", shoe = "#2b2522", apron = "", badge = false, dummy = false, pose = "rest", tall = 1, sit = false, lite = false } = look;
  const G = [], k = slim ? .86 : 1, body = BODY[slim ? "slim" : "broad"], o = { sub: 1, seg: lite ? 9 : 14 }, S = lite ? 7 : 10, up = (g, y = HIP) => { G.push(g.translate(0, y, 0)); };
  const pad = (d, a = 0, b = 99) => body.slice(a, b).map(([y, x, z, c]) => [y, x + d, z + d, c || 0]);
  up(loft(pad(.006, 0, -1), { ...o, hex: top })); up(loft([[.42, .08, .06, -.006], [.45, .05, .05, -.004], [.5, .045, .046, 0]], { ...o, hex: skin }));
  const long = bottom === "dress" || bottom === "skirt", hem = bottom === "dress" ? -.42 : -.36;
  if (long) { up(loft([[.09, .145, .105], [0, .168, .125], [-.1, .19, .15], [hem, .25, .235], [hem - .01, .24, .225]], { ...o, seg: 20, hex: bottom === "dress" ? top : bottomHex, open: true, square: 2, shade: (a) => .9 + .1 * Math.sin(a * 9) })); }
  else up(loft([[.05, .14, .1], [-.02, .152, .108], [-.08, .148, .106], [-.115, .08, .06]], { ...o, hex: bottomHex }));
  for (const s of [-1, 1]) {
    const x = s * .088, leg = long ? [[-.2, .07, .075], [-.4, .05, .054], [-.5, .048, .055, -.006], [-.74, .031, .035]] : [[-.02, .082, .088], [-.16, .078, .084], [-.4, .058, .064], [-.55, .054, .062, -.004], [-.77, .05, .056]];
    const shoeAt = sit ? [x, HIP - .415, .4] : [x, .04, 0], hexL = long ? skin : bottomHex;
    if (sit) G.push(loft([[.02, .07, .075], ...leg.slice(0, 3)], { ...o, seg: S, hex: hexL }).rotateX(-PI / 2).translate(x, HIP, 0), loft([[.04, .05, .055], [-.02, .058, .062], [-.17, .054, .062, -.004], [-.37, .05, .056]], { ...o, seg: S, hex: hexL }).translate(x, HIP, .4));
    else G.push(loft(leg, { ...o, seg: S, hex: hexL }).translate(x, HIP, 0));
    G.push(loft([[-.07, .02, .015], [-.055, .04, .034], [.02, .047, .042], [.1, .048, .03, -.006], [.155, .03, .018, -.014], [.165, .006, .006, -.014]].map(([z, a, b, c]) => [z, a * k, b, c || 0]), { ...o, seg: S, hex: shoe }).rotateX(PI / 2).translate(...shoeAt));
  }
  POSE[pose].forEach(([out, fore, bend], i) => {
    const s = i ? 1 : -1, bare = sleeve === "none", half = sleeve === "short", at = (g, low) => { if (low) g.rotateX(bend).translate(0, -.305, 0); G.push(g.rotateX(fore).rotateZ(s * out).translate(s * (slim ? .15 : .18), HIP + .372, -.022)); };
    at(loft([[.036, .02 * k, .024 * k], [.02, .046 * k, .05 * k], [-.05, .057 * k, .059 * k], [half ? -.16 : -.305, .05 * k, .051 * k]], { ...o, seg: S, hex: bare ? skin : top }));
    if (half) at(loft([[-.12, .044 * k, .045 * k], [-.31, .041 * k, .042 * k]], { ...o, seg: S, hex: skin }));
    at(loft([[.03, .042 * k, .044 * k], [-.1, .043 * k, .044 * k], [-.25, .031 * k, .034 * k]], { ...o, seg: S, hex: sleeve === "long" ? top : skin }), true);
    at(ball(0, -.3, .004, .04 * k, skin, .55, 1.35, .95), true); at(ball(-s * .008, -.292, .036 * k, .014, skin, .8, 1.7, .8), true);
  });
  if (apron) { up(loft([[-.36, .19, .165, 0], [-.05, .185, .15, 0], [.1, .172, .138, 0], [.13, .172, .138, 0]], { ...o, seg: lite ? 9 : 14, hex: apron, open: true, gap: () => 1.75 }).rotateY(PI)); G.push(box(0, HIP + .22, slim ? .142 : .137, .19, .2, .012, apron)); for (const s of [-1, 1]) G.push(paint(new T.BoxGeometry(.02, .17, .012).rotateX(-.42).translate(s * .08, HIP + .385, slim ? .1 : .098), apron)); }
  if (badge) G.push(box(.06, HIP + .28, .15, .05, .024, .008, "#fff6dc"));
  if (dummy) { G.push(paint(new T.CylinderGeometry(.2, .22, .03, 18).translate(0, .015, 0), "#d8d0c2")); }
  const b = flat(G).scale(tall, tall, tall), h = head(look).scale(k * .5 + .5, 1, 1).scale(tall, tall, tall);
  const drop = sit ? (HIP - .455) * tall : 0; if (sit) b.translate(0, -drop, 0);
  return { body: b, head: h, neck: [0, (HIP + .45) * tall - drop, -.02 * tall] };
}
