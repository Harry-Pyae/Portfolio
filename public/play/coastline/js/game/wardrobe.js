/*
  THE DRIVER AND THE PASSENGER, ON FOOT. overlook.js builds each from joints
  (hips, spine, knees, ankles, shoulders, elbows, head) and poses those. This
  keeps every joint and replaces what hangs on it: the sculpted faces of
  crew.glb, a body with a waist and shoulders, hands with fingers, and clothes
  cut to it. The driver wears an open cardigan, trousers and sneakers; the
  passenger a buttoned shirt, trousers and laced boots.
  Tops and trousers share their colour with the seated pair in the car, so a
  change of coat shows in both.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";
import { mergeGeometries } from "../vendor/three-0.186.1/addons/utils/BufferGeometryUtils.js";
import { loft, paint, BODY } from "./figures.js";

const PI = Math.PI, SOLE = -.0725;   // the floor, under the ankle
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const ball = (x, y, z, r, hex, sx = 1, sy = 1, sz = 1) => paint(new T.SphereGeometry(r, 14, 10).scale(sx, sy, sz).translate(x, y, z), hex);
const box = (x, y, z, w, h, d, hex, rx = 0, ry = 0, rz = 0) => paint(new T.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), hex);
const ring = (y, rx, rz, r, hex, cz = 0) => paint(new T.TorusGeometry(1, r, 6, 26).rotateX(PI / 2).scale(rx, 1, rz).translate(0, y, cz), hex);
// Creases that gather at a joint; ribs of a knit.
const folds = (at, k = .09) => (a, y) => 1 - k * Math.exp(-(((y - at) / .07) ** 2)) * (.5 + .5 * Math.sin(y * 150 + Math.sin(a) * 2.6)) - .035 * (.5 + .5 * Math.sin(a * 5 + y * 21));
const knit = (a, y) => .93 + .07 * Math.sin(a * 34) * (.6 + .4 * Math.sin(y * 230));

// p: a figure from overlook.js. face: its sculpted head, at the head joint's origin.
export function dress(p, face, driver) {
  p.root.traverse((o) => { if (o.isMesh) o.visible = false; });
  for (const o of [...p.head.children]) o.removeFromParent();
  p.head.position.set(.38, driver ? 1.066 : 1.047, -.38);
  face.position.set(0, 0, 0); face.rotation.set(0, 0, 0); p.head.add(face);
  let skin = "#c08a64";
  face.traverse((o) => { if (o.isMesh) { o.castShadow = true; if (/^Skin/.test(o.material.name)) skin = o.material.color; } });
  p.arms.forEach((a, i) => { a.shoulder.position.set(.38 + (i ? -1 : 1) * (driver ? .150 : .180), .972, -.372); a.elbow.position.set(0, -.305, 0); });

  const cloth = (name, color) => { const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, shadowSide: T.BackSide }); m.name = name; if (color?.isColor) m.color = color; else if (color) m.color.set(color); return m; };
  const mats = { top: cloth("Top", p.cloth[driver ? "TopPlayer" : "ShirtBuddy"].color), bottom: cloth("Trousers", p.cloth[driver ? "SkirtPlayer" : "JeansBuddy"].color), skin: cloth("Skin", skin), trim: cloth("Trim"), shoe: cloth("Shoes", driver ? "#f1ebdf" : "#6b4a33") };
  const add = (joint, mat, geos) => { const m = new T.Mesh(mergeGeometries(geos), mats[mat]); m.name = "Clothes " + mat; m.castShadow = mat !== "trim" && mat !== "skin"; m.receiveShadow = true; joint.add(m); };

  // The torso is drawn round the pelvis and hung on the model's own origin.
  const k = driver ? .86 : 1, thick = driver ? .013 : .007, weave = driver ? knit : folds(.06, .07), body = driver ? BODY.slim : BODY.broad;
  const wide = (d) => body.slice(0, -1).map(([y, a, b, z]) => [y, a + d, b + d, z || 0]), shell = wide(thick);
  const at = new T.Matrix4().makeTranslation(.38, .6, -.35), up = (list) => list.map((g) => g.applyMatrix4(at));
  const span = (y) => { let i = 0; while (i < shell.length - 2 && shell[i + 1][0] < y) i++; const a = shell[i], b = shell[i + 1], t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0]))); return a.map((v, n) => v + (b[n] - v) * t); };
  const front = (y) => { const s = span(y); return s[2] + s[3]; };
  const top = [], trim = [];
  const neck = loft([[.36, .1, .07, 0], [.42, .088, .066, -.006], [.452, driver ? .053 : .066, driver ? .05 : .06, -.004], [.478, driver ? .045 : .056, driver ? .046 : .056, -.001], [.56, driver ? .043 : .053, driver ? .044 : .054, .004]], { square: 2 });
  if (driver) {
    // Open over a cream tee: buttons down one edge, two pockets, a rolled collar.
    const open = (y) => .16 + .55 * smooth(.1, .46, y) + .12 * smooth(.05, -.08, y);
    const edge = (y, sx) => { const a = (open(y) + .04) * sx, [, rx, rz, cz] = span(y); return [Math.sin(a) * rx * 1.02, y, cz + Math.cos(a) * rz * 1.03]; };
    top.push(loft(shell, { shade: weave, seg: 72, open: true, gap: open }));
    trim.push(loft(wide(.004), { hex: "#f1ece2", shade: folds(.06, .07) }), ring(.446, .073, .066, .009, "#e2dccf", -.004));
    for (let i = 0; i < 4; i++) trim.push(ball(...edge(i * .075, 1.25), .0085, "#7a5a41", 1, 1, .6));
    for (const s of [-1, 1]) top.push(box(...edge(.05, 3.4 * s), .075, .07, .01, "#e4e4e4", 0, .62 * s));
    top.push(paint(new T.TorusGeometry(.078, .011, 6, 22, PI * 1.36).rotateZ(-PI * .18).rotateX(-PI / 2 + .3).scale(1.15, 1, 1.05).translate(0, .43, -.012), "#e0e0e0"));
  } else {
    // A placket down the front, six buttons, a collar and a chest pocket.
    top.push(loft(shell, { shade: weave }));
    for (let i = 0; i < 8; i++) { const a = .39 - .45 * i / 8, b = .39 - .45 * (i + 1) / 8, za = front(a) + .003, zb = front(b) + .003; top.push(box(0, (a + b) / 2, (za + zb) / 2, .03, Math.hypot(b - a, zb - za) + .004, .006, "#f0f0f0", Math.atan2(zb - za, b - a))); }
    for (let i = 0; i < 6; i++) trim.push(ball(0, .36 - i * .075, front(.36 - i * .075) + .009, .006, "#efe7d6", 1, 1, .5));
    for (const s of [-1, 1]) top.push(box(s * .036, .437, .052, .06, .036, .012, "#ffffff", -.5, s * .5, s * .5));
    top.push(ring(.452, .064, .062, .013, "#f4f4f4", -.004), box(-.075, .27, front(.27) - .001, .07, .075, .01, "#f3f3f3"));
  }
  top.push(ring(-.066, .154 + thick, .112 + thick, .008, "#f2f2f2"));
  const spine = p.head.parent; add(spine, "top", up(top)); add(spine, "skin", up([neck])); add(spine, "trim", up(trim));

  // Arms and hands. The arm hangs down -y; the palm faces the thigh.
  p.arms.forEach((a, i) => {
    const s = i ? -1 : 1, puff = thick + .004, sleeve = (at) => driver ? knit : folds(at, .13);
    const U = [[.034, .018, .022], [.022, .038, .042], [-.012, .052, .054], [-.06, .053, .054], [-.18, .046, .046], [-.29, .042, .042], [-.335, .03, .03]].map(([y, x, z]) => [y, x * k + puff, z * k + puff]);
    const F = [[.03, .034, .034], [0, .042, .042], [-.07, .041, .042], [-.17, .034, .034], [-.255, .025, .028], [-.285, .022, .027]].map(([y, x, z]) => [y, x * k, z * k]);
    add(a.shoulder, "top", [loft(U, { shade: sleeve(-.28) })]);
    add(a.elbow, "top", [loft([...F.slice(0, 5).map(([y, x, z]) => [y, x + puff, z + puff]), [-.262, .031 * k + thick, .033 * k + thick], [-.268, .026 * k, .028 * k]], { shade: sleeve(-.02) }),
      paint(new T.TorusGeometry(.031 * k + thick * .8, .006, 6, 16).rotateX(PI / 2).translate(0, -.252, 0), "#e8e8e8")]);
    const reach = -.343 * (driver ? .985 : 1), hand = [loft(F, { square: 2 }), ball(0, -.318, .002, .034 * k, "#ffffff", .52, 1.15, 1.02)];
    for (let f = 0; f < 4; f++) {
      const z = (-.024 + f * .0165) * k, l = [.034, .042, .045, .038][f] * k, r = .0082 * k;
      hand.push(paint(new T.CapsuleGeometry(r, l, 3, 8).translate(0, -l / 2, 0).rotateZ(-s * .16).translate(0, reach, z)),
        paint(new T.CapsuleGeometry(r * .92, l * .7, 3, 8).translate(0, -l * .4, 0).rotateZ(-s * .55).translate(-s * l * .17, reach - l * 1.02, z), "#fbf3f0"));
    }
    hand.push(paint(new T.CapsuleGeometry(.0098 * k, .034 * k, 3, 8).translate(0, -.018 * k, 0).rotateX(-.62).translate(-s * .006, -.298, .03 * k)),
      paint(new T.CapsuleGeometry(.0088 * k, .02 * k, 3, 8).translate(0, -.012, 0).rotateX(-.25).translate(-s * .008, -.327, .051 * k), "#fbf3f0"));
    add(a.elbow, "skin", hand);
  });

  // Hips, a belt, legs and shoes.
  const q = driver ? .93 : 1, cut = driver ? .92 : 1.06, wideHip = driver ? 1.008 : .985;
  add(p.hips, "bottom", [loft([[.09, .132, .092], [.03, .142, .099], [-.03, .150, .106], [-.075, .150, .108], [-.105, .09, .07]].map(([y, a, b]) => [y, a * wideHip, b * wideHip]), { shade: folds(-.05, .08) })]);
  add(p.hips, "trim", [ring(.02, .1565, .113, .009, "#4a3427"), box(0, .02, .118, .034, .026, .01, "#c9a24e")]);
  const leg = (R, d) => R.map(([y, a, b, c]) => [y, (a * q + d) * cut, (b * q + d) * cut, c || 0]);
  for (const { hip, knee, ankle } of p.legs) {
    add(hip, "bottom", [loft(leg([[.05, .062, .07], [-.02, .078, .086], [-.14, .074, .08], [-.3, .059, .064], [-.4, .052, .056], [-.44, .042, .046]], .005), { shade: folds(-.38, .13) })]);
    add(knee, "bottom", [loft([...leg([[.03, .046, .05], [0, .051, .056], [-.09, .05, .058, -.006], [-.2, .043, .047, -.004]], .008), [-.31, .048 * cut, .053 * cut], [-.368, .05 * cut, .056 * cut, .004], [-.374, .044, .05, .004]], { shade: folds(-.34, .15) })]);
    const w = driver ? .88 : 1, long = driver ? .92 : 1;
    const foot = (d, hex) => loft([[-.066, .018, .012, .038], [-.056, .036 + d, .028 + d, .036], [-.02, .041 + d, .044 + d, .022], [.03, .044 + d, .040 + d, .027], [.085, .047 + d, .025 + d, .040], [.13, .042 + d, .019 + d, .046], [.155, .026 + d, .013, .050], [.164, .006, .006, .052]], { hex, square: 2.5 }).rotateX(PI / 2).scale(w, 1, long);
    const sole = (h, hex) => { const g = foot(.008, hex), v = g.attributes.position; for (let j = 0; j < v.count; j++) v.setY(j, v.getY(j) < -.045 ? SOLE : SOLE + h); g.computeVertexNormals(); return g; };
    const cuff = driver ? .008 : .11, laces = [];
    for (let j = 0; j < (driver ? 4 : 6); j++) { const high = !driver && j > 2; laces.push(box(0, high ? .01 + (j - 3) * .032 : -.018 - .007 * j + (driver ? .004 : .004 * j + .004), high ? .052 : .045 + j * .016, .042 * w, .005, .006, driver ? "#ffffff" : "#d9b066", .3)); }
    if (driver) laces.push(ball(0, -.046, .132, .036, "#f5f1e8", 1.2 * w, .62, .85));
    add(ankle, "shoe", [foot(.004), loft([[-.03, .044, .05, .002], [cuff, .045, .05], [cuff + .004, .038, .042]], { square: 2.1 })]);
    add(ankle, "trim", [sole(driver ? .024 : .022, driver ? "#c8553d" : "#33261f"), ...laces]);
  }
}
