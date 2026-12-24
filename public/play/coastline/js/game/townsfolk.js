/*
  PEOPLE IN HARBOR TOWN. They walk the pavements between one crossing and the
  next, each with their own pace, stride and habits, stop to look about, give
  way to one another and to the party, and put umbrellas up when it rains. Some
  have a dog, which has a mind of its own at the end of its lead.
    createTownsfolk({ group, streets, clear(x, z), low })   step(dt, { mix, rain, still, party, camera })
*/
import * as T from "../vendor/three-0.186.1/three.module.js";
import { pieces } from "./figures.js";
import { kit } from "./vertex-kit.js";

const rnd = (i, n) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const COAT = ["#a9604f", "#466879", "#c29a67", "#67745c", "#e0d5c0", "#7d5f7f", "#35414c", "#c8804a"], SKIN = ["#8d5a3c", "#c08a64", "#e0b08a", "#a86f4a"], HAIR = ["#2a211d", "#5a3d29", "#8d8b88", "#a5713f"], LEGS = ["#39434a", "#5c5348", "#2e3b52", "#71685c"], CLOTH = ["#2f6f86", "#d9a441", "#b3473f", "#3f4a57", "#6f8f5a"];
const DOGS = [{ k: .8, coat: "#c98f58", pace: 1.8, beat: 15, sniff: 1.6, often: 6, wag: 11 }, { k: 1.25, coat: "#5f5148", pace: 1.2, beat: 8.5, sniff: 4, often: 13, wag: 4 }, { k: 1, coat: "#efe0c8", pace: 1.5, beat: 11.5, sniff: 2.6, often: 9, wag: 7.5 }], LEAD = 1.7;

export function createTownsfolk({ group, streets, clear, low }) {
  // Where a street's pavement runs on without meeting another road, for long enough to be worth walking.
  const beats = [];
  for (const s of streets) for (const side of [-1, 1]) {
    const off = side * (s.r + 1.6), len = s.horizontal ? s.x1 - s.x0 : s.z1 - s.z0, at = (d) => s.horizontal ? [s.x0 + d, s.z0 + off] : [s.x0 + off, s.z0 + d]; let from = null;
    for (let d = 0; d <= len + 1; d++) { const ok = d <= len && clear(...at(d), s); if (ok && from === null) from = d; if (!ok && from !== null) { if (d - 1 - from > 18) beats.push({ a: at(from), b: at(d - 1), len: d - 1 - from }); from = null; } }
  }
  const N = low ? 18 : 44, third = Math.ceil(N / 3), total = beats.reduce((s, b) => s + b.len, 0), B = pieces(), mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), C = new T.Color(), all = [];
  const inst = (g, n, name, cast = false) => { const m = new T.InstancedMesh(g, mat, n); m.name = "Townsfolk " + name; m.castShadow = cast; m.frustumCulled = false; group.add(m); all.push(m); return m; };
  const torso = inst(B.torso, N, "bodies", true), heads = inst(B.head, N, "heads"), caps = B.hair.map((g, j) => inst(g, third, "hair " + j)), thigh = inst(B.thigh, N * 2, "thighs"), shin = inst(B.shin, N * 2, "shins"), upper = inst(B.upper, N * 2, "arms"), fore = inst(B.fore, N * 2, "forearms"), hand = inst(B.hand, N * 2, "hands");
  const shape = (build) => { const k = kit(); build(k); return k.mesh("", new T.Group()).geometry; };
  // The grip is the origin. Eight panels, a stick, a tip and a crook.
  const canopy = inst(shape((k) => { k.add(new T.LatheGeometry([[0, 0], [.2, -.03], [.42, -.11], [.62, -.25]].map(([x, y]) => new T.Vector2(x, y)), 8).translate(0, .98, 0), "#ffffff"); k.post(0, .47, 0, .011, 1.06, "#3a332e"); k.add(new T.TorusGeometry(.035, .011, 5, 8, Math.PI).rotateZ(Math.PI).translate(.035, -.06, 0), "#3a332e"); }), N, "umbrellas", true);
  const who = Array.from({ length: N }, (_, i) => {
    let d = ((i + .5) * .618034 % 1) * total, beat = beats[0]; for (const b of beats) { beat = b; if (d < b.len) break; d -= b.len; }
    return { i, beat, s: Math.min(d, beat.len), way: rnd(i, 1) < .5 ? 1 : -1, v: .85 + .55 * rnd(i, 2), h: .93 + .13 * rnd(i, 3), side: (rnd(i, 4) - .5) * .5, stopIn: 6 + 26 * rnd(i, 5), stop: 0, habit: Math.floor(rnd(i, 6) * 3), ph: rnd(i, 7) * 6, yaw: 0, off: 0, open: 0, x: 0, z: 0, stride: 5 + rnd(i, 8), pet: null };
  });
  who.forEach((p) => {
    const i = p.i, top = COAT[Math.floor(rnd(i, 10) * 8)], skin = SKIN[Math.floor(rnd(i, 11) * 4)], legs = LEGS[Math.floor(rnd(i, 13) * 4)]; torso.setColorAt(i, C.set(top)); heads.setColorAt(i, C.set(skin)); caps[i % 3].setColorAt(Math.floor(i / 3), C.set(HAIR[Math.floor(rnd(i, 12) * 4)])); canopy.setColorAt(i, C.set(CLOTH[i % 5]));
    for (const j of [i * 2, i * 2 + 1]) { thigh.setColorAt(j, C.set(legs)); shin.setColorAt(j, C); upper.setColorAt(j, C.set(top)); fore.setColorAt(j, C); hand.setColorAt(j, C.set(skin)); }
  });
  // The dogs: a body, a head that looks about, four legs, a tail, and the lead.
  const dog = inst(shape((k) => { k.add(new T.IcosahedronGeometry(.23, 1).scale(.62, .8, 1.3).translate(0, .36, 0), "#ffffff"); k.add(new T.IcosahedronGeometry(.17, 1).scale(.8, .86, .8).translate(0, .42, .2), "#fff6ea"); }), 3, "dogs", true);
  const snout = inst(shape((k) => { k.ball(0, 0, .05, .135, "#ffffff"); k.add(new T.IcosahedronGeometry(.07, 1).scale(.9, .75, 1.25).translate(0, -.035, .17), "#fff3e2"); k.ball(0, -.012, .255, .024, "#2b2220"); for (const s of [-1, 1]) { k.ball(s * .055, .03, .165, .016, "#2b2220"); k.add(new T.ConeGeometry(.055, .15, 5).rotateZ(-s * 2.6).translate(s * .115, .03, .02), "#c9b7a2"); } }), 3, "dogs' heads");
  const paws = inst(shape((k) => { k.post(0, -.12, 0, .028, .24, "#ffffff", .036); k.box(0, -.235, .014, .06, .035, .085, "#fff3e2"); }), 12, "dogs' legs"), tails = inst(shape((k) => k.add(new T.ConeGeometry(.04, .26, 6).translate(0, .13, 0), "#ffffff")), 3, "dogs' tails"), leads = inst(shape((k) => k.add(new T.CylinderGeometry(.008, .008, 1, 4).rotateX(Math.PI / 2).translate(0, 0, .5), "#b0463c")), 3, "leads");
  DOGS.forEach((d, i) => { C.set(d.coat); for (const m of [dog, snout, tails]) m.setColorAt(i, C); for (let j = 0; j < 4; j++) paws.setColorAt(i * 4 + j, C); who[[2, 5, 9][i]].pet = { ...d, i, x: null, z: 0, yaw: 0, v: 0, ph: 0, mood: "walk", t: 2 + 2 * i, side: i % 2 ? 1 : -1, dip: 0, look: 0, tx: 0, tz: 0, taut: false }; });

  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(0, 0, 0, "YXZ"), P = new T.Vector3(), S = new T.Vector3(), FLOOR = .13;
  const set = (m, i, x, y, z, rx, ry, rz = 0, k = 1) => m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.setScalar(k)));
  let time = 0;
  // Its own pace, ahead or to the side; it stops for smells while they walk on, is waited for, and trots to catch up.
  function lead(p, dt, still, party) {
    const d = p.pet, sn = Math.sin(p.yaw), cs = Math.cos(p.yaw); if (d.x === null || Math.hypot(p.x - d.x, p.z - d.z) > 6) { d.x = p.x + cs * .7 * d.side; d.z = p.z - sn * .7 * d.side; d.yaw = p.yaw; }
    if ((d.t -= dt) < 0) { const r = rnd(d.i + time, 3); if (d.mood === "walk") { d.mood = "sniff"; d.t = d.sniff * (.6 + .8 * r); d.tx = d.x + (r - .5) * .5; d.tz = d.z + (rnd(time, d.i) - .5) * .5; } else { d.mood = "walk"; d.t = d.often * (.6 + .8 * r); } }
    const sniff = d.mood === "sniff", ahead = .6 + .35 * Math.sin(time * .43 + d.i * 2), tx = sniff ? d.tx : p.x + sn * ahead + cs * d.side * .6, tz = sniff ? d.tz : p.z + cs * ahead - sn * d.side * .6, gx = tx - d.x, gz = tz - d.z, gap = Math.hypot(gx, gz);
    d.taut = sniff && Math.hypot(p.x - d.x, p.z - d.z) > LEAD - .12; const want = still || gap < .1 ? 0 : Math.min(d.pace * (gap > 1 ? 1.7 : 1), gap * 2.4);
    if (gap > .1 && !still) d.yaw += wrap(Math.atan2(gx, gz) - d.yaw) * (1 - Math.exp(-dt * 7)); d.v += (want - d.v) * (1 - Math.exp(-dt * 7)); d.x += Math.sin(d.yaw) * d.v * dt; d.z += Math.cos(d.yaw) * d.v * dt;
    for (const o of [...who, ...party]) { const ax = d.x - o.x, az = d.z - o.z, q = Math.hypot(ax, az) || .001, r = .3 + .17 * d.k; if (q < r) { d.x = o.x + ax / q * r; d.z = o.z + az / q * r; } }
    const lx = d.x - p.x, lz = d.z - p.z, l = Math.hypot(lx, lz); if (l > LEAD) { d.x = p.x + lx / l * LEAD; d.z = p.z + lz / l * LEAD; }
    d.ph += d.v * dt * d.beat / d.k; const g = still ? 0 : Math.min(1, d.v / .5), k = d.k, a = Math.sin(d.yaw), c = Math.cos(d.yaw), y = FLOOR + .02 * k * Math.abs(Math.sin(d.ph)) * g;
    d.dip += ((sniff && d.v < .3 ? 1 : 0) - d.dip) * Math.min(1, dt * 5); d.look = still ? 0 : .4 * Math.sin(time * (sniff ? 3.1 : .7) + d.i * 2);
    set(dog, d.i, d.x, y, d.z, .12 * d.dip, d.yaw, 0, k); set(snout, d.i, d.x + a * .33 * k, y + (.55 - .3 * d.dip) * k, d.z + c * .33 * k, .15 + .75 * d.dip, d.yaw + d.look, 0, k); set(tails, d.i, d.x - a * .27 * k, y + .42 * k, d.z - c * .27 * k, -.75, d.yaw + (still ? 0 : .55 * Math.sin(time * d.wag)), 0, k);
    for (let j = 0; j < 4; j++) { const s = j % 2 ? 1 : -1, f = j < 2 ? 1 : -1; set(paws, d.i * 4 + j, d.x + (c * s * .085 + a * f * .17) * k, y + .26 * k, d.z + (-a * s * .085 + c * f * .17) * k, .62 * g * Math.sin(d.ph + (s * f > 0 ? 0 : Math.PI)), d.yaw, 0, k); }
    const hx = p.x + cs * .2 * d.side, hz = p.z - sn * .2 * d.side, hy = FLOOR + .8 * p.h, vx = d.x + a * .2 * k - hx, vz = d.z + c * .2 * k - hz, vy = y + .5 * k - hy;
    leads.setMatrixAt(d.i, M.compose(P.set(hx, hy, hz), Q.setFromEuler(E.set(-Math.atan2(vy, Math.hypot(vx, vz)), Math.atan2(vx, vz), 0)), S.set(1, 1, Math.hypot(vx, vy, vz))));
  }
  return {
    beats, people: who, get out() { return torso.count; },   // people[0 .. out) are about
    step(dt, { mix, rain, still, party = [] }) {
      if (!still) time += dt; const few = Math.round(N * (1 - .55 * mix)); torso.count = heads.count = canopy.count = few; caps.forEach((m) => { m.count = Math.ceil(few / 3); }); for (const m of [thigh, shin, upper, fore, hand]) m.count = few * 2;
      const e = 1 - Math.exp(-dt * 5);
      for (const p of who) {
        const b = p.beat, ux = (b.b[0] - b.a[0]) / b.len, uz = (b.b[1] - b.a[1]) / b.len; let goal = p.side, wait = false;
        if (p.i < few) for (const o of [...who, ...party]) { if (o === p || o.i >= few) continue; const dx = o.x - p.x, dz = o.z - p.z; if (Math.abs(dx) > 2 || Math.abs(dz) > 2) continue; const on = (dx * ux + dz * uz) * p.way, lat = -dx * uz + dz * ux; if (on > -.2 && on < 1.7 && Math.abs(lat) < .62) { goal = p.off + (lat > 0 ? -.55 : .55); if (on > 0 && on < .7) wait = Math.abs(lat) < .4; } }
        p.off += Math.max(-dt * 1.1, Math.min(dt * 1.1, Math.max(-.5, Math.min(.5, goal)) - p.off));
        if (p.stop > 0) p.stop -= dt; else if (!p.pet && (p.stopIn -= dt) < 0) { p.stop = 1.6 + 3 * rnd(p.i, Math.floor(time)); p.stopIn = 14 + 24 * rnd(p.i, Math.floor(time) + 1); }
        const go = !still && !wait && p.stop <= 0 && !p.pet?.taut; if (go) { p.s += p.way * p.v * dt; p.ph += p.v * dt * p.stride; if (p.s > b.len || p.s < 0) { p.s = Math.max(0, Math.min(b.len, p.s)); p.way *= -1; } }
        p.x = b.a[0] + ux * p.s - uz * p.off; p.z = b.a[1] + uz * p.s + ux * p.off; const rest = p.stop > 0 && !still ? Math.min(1, p.stop * 2) : 0;
        p.yaw += wrap(Math.atan2(ux * p.way, uz * p.way) + (p.habit === 0 ? .9 * rest * Math.sin(time * .9 + p.i) : 0) - p.yaw) * (still ? 1 : e); p.open += ((rain > .12 + .16 * rnd(p.i, 20) && rnd(p.i, 21) < .8 ? 1 : 0) - p.open) * Math.min(1, dt * 2.5);
        if (p.i >= few) { if (p.pet) for (const [m, n] of [[dog, 1], [snout, 1], [tails, 1], [leads, 1], [paws, 4]]) for (let j = 0; j < n; j++) m.setMatrixAt(p.pet.i * n + j, M.makeScale(0, 0, 0)); continue; }
        const h = p.h, c = Math.cos(p.yaw), n = Math.sin(p.yaw), sway = go ? Math.sin(p.ph) : 0, bob = go ? .016 * (1 - Math.cos(p.ph * 2)) - .012 : 0, i = p.i, up = p.open;
        const at = (m, j, side, y, fwd, rx, rz = 0) => set(m, j, p.x + (c * side + n * fwd) * h, FLOOR + y * h, p.z + (-n * side + c * fwd) * h, rx, p.yaw, rz, h);
        at(torso, i, 0, .855 + bob, 0, .02); at(heads, i, 0, 1.305 + bob, -.02, p.habit === 1 ? .35 * rest : 0); at(caps[i % 3], Math.floor(i / 3), 0, 1.305 + bob, -.02, p.habit === 1 ? .35 * rest : 0);
        for (const k of [0, 1]) {
          const j = i * 2 + k, o = k ? .088 : -.088, w = k ? sway : -sway, hip = -.42 * w - (go ? .06 : 0), knee = go ? .12 + .62 * Math.max(0, -Math.cos(p.ph) * (k ? -1 : 1)) : 0; at(thigh, j, o, .855 + bob, 0, hip); at(shin, j, o, .855 + bob - .4 * Math.cos(hip), -.4 * Math.sin(hip), hip + knee);
          // One arm holds the umbrella up, or the phone, while the other swings.
          const hold = k ? Math.max(up, p.habit === 1 ? rest * .8 : 0) : 0, sh = (.36 * w + .03) * (1 - hold) - .35 * hold, el = -(.2 + (go ? .28 : .05) + .12 * Math.max(0, -w)) * (1 - hold) - 1.95 * hold, q = k ? .182 : -.182, ex = -.305 * Math.sin(sh), ey = 1.227 + bob - .305 * Math.cos(sh), ox = q + (k ? .025 : -.025);
          at(upper, j, q, 1.227 + bob, -.022, sh, k ? .08 : -.08); at(fore, j, ox, ey, -.022 + ex, sh + el, k ? .03 : -.03); at(hand, j, ox, ey, -.022 + ex, sh + el, k ? .03 : -.03);
          if (k) { const a = sh + el, hy = ey - .25 * Math.cos(a), hz = -.022 + ex - .25 * Math.sin(a), r = Math.max(.001, up); canopy.setMatrixAt(i, M.compose(P.set(p.x + (c * ox + n * hz) * h, FLOOR + hy * h, p.z + (-n * ox + c * hz) * h), Q.setFromEuler(E.set(.05, p.yaw, -.06 * up)), S.set(r, up > .02 ? 1 : 0, r))); }
        }
        if (p.pet) lead(p, dt, still, party);
      }
      for (const m of all) m.instanceMatrix.needsUpdate = true;
    }
  };
}
