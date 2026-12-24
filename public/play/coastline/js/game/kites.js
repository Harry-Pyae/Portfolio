/*
  KITES ON THE SHORE. Two of them, tied to posts on the grass between the fair
  and the sea, up whenever a dry day has wind enough: a gull and a fish. Each
  rides its line in a slow figure of eight, leans into the turn, and drags a
  tail of cloth that hangs, whips and settles by itself.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";

const SAILS = [
  { body: "#f6f1e2", trim: "#2f7f86", line: 40, pts: [[0, .65], [-.26, .25], [-1.3, .72], [-.82, -.23], [-.31, -.2], [0, -.84], [.31, -.2], [.82, -.23], [1.3, .72], [.26, .25]] },
  { body: "#e8713f", trim: "#f5cf63", line: 46, pts: [[0, 1.1], [-.44, .77], [-.66, .08], [-.34, .13], [-.15, -.6], [-.52, -1.1], [0, -.94], [.52, -1.1], [.15, -.6], [.34, .13], [.66, .08], [.44, .77]] }
];
const SPAN = 2.5, TAIL = 9;

export function createKites({ world, posts, obstacle }) {
  const ends = posts.map(([x, z]) => {
    const post = new T.Mesh(new T.CylinderGeometry(.06, .09, 1.2, 7), new T.MeshLambertMaterial({ color: "#7d5a40" })), reel = new T.Mesh(new T.CylinderGeometry(.13, .13, .22, 10).rotateZ(Math.PI / 2), new T.MeshLambertMaterial({ color: "#d9703f" }));
    post.position.set(x, .6, z); reel.position.set(x, 1.12, z); post.castShadow = true; world.add(post, reel); obstacle(x, z, .2); return [x, 1.12, z];
  });
  const buffer = (n) => new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage);
  const g = new T.BufferGeometry(), pos = buffer(300), col = buffer(300), lines = new T.BufferGeometry(), cord = buffer(4);
  g.setAttribute("position", pos); g.setAttribute("color", col); lines.setAttribute("position", cord);
  const cloth = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })), strings = new T.LineSegments(lines, new T.LineBasicMaterial({ color: "#5a5148", transparent: true, opacity: .4, depthWrite: false }));
  for (const m of [cloth, strings]) { m.name = "Kites"; m.frustumCulled = false; m.visible = false; world.add(m); }
  const tails = SAILS.map(() => ({ now: Array.from({ length: TAIL }, () => [0, 0, 0]), old: Array.from({ length: TAIL }, () => [0, 0, 0]), ready: false })), dye = SAILS.map((s) => [new T.Color(s.body), new T.Color(s.trim)]);
  let n = 0, strength = 0, time = 0;
  const put = (x, y, z, c) => { pos.setXYZ(n, x, y, z); col.setXYZ(n++, c.r, c.g, c.b); };
  // A hanging tail: each point keeps its speed, then every link is pulled back to its length.
  function drag(tail, tip, dt, wind) {
    const { now, old } = tail, SEG = .62;
    if (!tail.ready || Math.hypot(now[0][0] - tip[0], now[0][1] - tip[1], now[0][2] - tip[2]) > 4) { now.forEach((p, i) => { p[0] = old[i][0] = tip[0]; p[1] = old[i][1] = tip[1] - i * SEG; p[2] = old[i][2] = tip[2]; }); tail.ready = true; return; }
    for (let i = 1; i < TAIL; i++) for (let k = 0; k < 3; k++) { const v = (now[i][k] - old[i][k]) * .985; old[i][k] = now[i][k]; now[i][k] += v + (k === 1 ? -9.8 : wind[k]) * dt * dt; }
    for (let it = 0; it < 8; it++) { now[0].splice(0, 3, ...tip); for (let i = 1; i < TAIL; i++) { const a = now[i - 1], b = now[i], d = [0, 1, 2].map((k) => b[k] - a[k]), l = Math.hypot(...d) || 1e-6, q = (l - SEG) / l, w = i === 1 ? 0 : .5; for (let k = 0; k < 3; k++) { a[k] += d[k] * q * w; b[k] -= d[k] * q * (1 - w); } } }
  }
  return {
    step(dt, { clock, rain, wind, x, z, still }) {
      const up = clock > .02 && clock < .49 && rain < .08 && wind > .4 ? wind : 0;
      strength = still ? up : strength + (up - strength) * (1 - Math.exp(-dt * .6));
      cloth.visible = strings.visible = strength > .16 && Math.hypot(x - posts[0][0], z - posts[0][1]) < 650; if (!cloth.visible) { for (const q of tails) q.ready = false; return; }
      time += still ? 0 : dt; n = 0;
      SAILS.forEach((sail, id) => {
        const [ax, ay, az] = ends[id], t = time + id * 5.7, lift = Math.min(1, (strength - .15) / .5), w = .45 + .25 * lift, ease = .4 + .6 * lift;
        const swing = .42 * Math.sin(t * w) * ease, e = Math.max(.04, .12 + .9 * lift + .1 * Math.sin(2 * t * w)), roll = -.5 * Math.cos(t * w) * ease;
        const X = ax + sail.line * Math.cos(e) * Math.sin(swing), Y = ay + sail.line * Math.sin(e), Z = az + sail.line * Math.cos(e) * Math.cos(swing), c = Math.cos(roll) * SPAN, s = Math.sin(roll) * SPAN;
        const point = (a, b, h, paint) => put(X + a * c - b * s, Y + a * s + b * c, Z + (h - b * .45) * SPAN, paint);
        const belly = .17 + .05 * Math.sin(t * 4), low = Math.min(...sail.pts.map((q) => q[1]));
        sail.pts.forEach(([a, b], i) => { const [u, v] = sail.pts[(i + 1) % sail.pts.length], paint = dye[id][i % 2]; point(0, 0, belly, paint); point(a, b, 0, paint); point(u, v, 0, paint); });
        cord.setXYZ(id * 2, ax, ay, az); cord.setXYZ(id * 2 + 1, X, Y, Z);
        const tail = tails[id]; if (!still || !tail.ready) drag(tail, [X - low * s, Y + low * c, Z - low * .45 * SPAN], Math.min(dt, 1 / 30), [strength * 5 * Math.sin(t * 3), 0, strength * 12]);
        for (let i = 1; i < TAIL; i++) { const a = tail.now[i - 1], b = tail.now[i], paint = dye[id][i % 2], r = .1; put(a[0] - r, a[1], a[2], paint); put(a[0] + r, a[1], a[2], paint); put(b[0] - r, b[1], b[2], paint); put(b[0] - r, b[1], b[2], paint); put(a[0] + r, a[1], a[2], paint); put(b[0] + r, b[1], b[2], paint); }
      });
      pos.needsUpdate = col.needsUpdate = cord.needsUpdate = true; g.setDrawRange(0, n);
    },
    paint(m) { cloth.material.color.setScalar(1 - .6 * m); },
    state: () => ({ up: cloth.visible, strength: +strength.toFixed(2) })
  };
}
