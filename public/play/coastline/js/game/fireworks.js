/*
  FIREWORKS OVER THE FAIR. Once a night, for about forty seconds, from a barge
  off the shore: round bursts, slow gold willows, stars and flowers. A burst is
  one set of points whose sparks fly in the vertex shader (drag, then gravity),
  so a frame costs a few numbers however many are up. Five are used in turn;
  each lights the sea under it, and its boom comes after its flash by distance.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";

const POOL = 5, TRAIL = 5, START = .625, LONG = 42, G = 9.81;
const PAIRS = [["#ffd27a", "#fff1d0"], ["#ff8a6b", "#ffd27a"], ["#5fe0d0", "#fff4e6"], ["#8fd0ff", "#c9a6ff"], ["#ffe27a", "#ff7a5e"]];
const turns = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n * Math.PI * 2));
const SHAPES = {
  star: turns(10, (a) => { const r = Math.round(a / Math.PI * 5) % 2 ? .42 : 1; return [r * Math.sin(a), r * Math.cos(a)]; }),
  flower: turns(150, (a) => { const r = .62 + .38 * Math.cos(5 * a); return [r * Math.cos(a), r * Math.sin(a)]; })
};
function along(line, n) {   // n points spread evenly along a line
  const legs = line.slice(1).map((q, i) => [line[i], q, Math.hypot(q[0] - line[i][0], q[1] - line[i][1])]), total = legs.reduce((s, l) => s + l[2], 0);
  return Array.from({ length: n }, (_, k) => { let d = (k + .5) / n * total; for (const [a, b, l] of legs) { if (d <= l) return [a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l]; d -= l; } return line.at(-1); });
}

export function createFireworks({ world, barge, from, dot, low, bang }) {
  let seed = 412; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const N = low ? 90 : 180, COUNT = N * TRAIL, away = new T.Vector2();
  const lag = Float32Array.from({ length: COUNT }, (_, i) => i % TRAIL), own = Float32Array.from({ length: COUNT }, (_, i) => (Math.floor(i / TRAIL) * .618034) % 1);
  const vertexShader = `attribute vec3 v; attribute float lag, own; uniform float t, drag, life, px; uniform vec3 one, two; varying vec3 c; varying float a;
    void main() {
      float s = max(0., t - lag * (life > 3. ? .11 : .045)), e = (1. - exp(-drag * s)) / drag;
      vec3 q = v * e; q.y += ${G} / drag * e - ${G} * s / drag;
      float f = s >= life ? 0. : s < .08 ? s / .08 : pow(1. - s / life, 1.6);
      f *= own > .5 ? 1. : mix(1., .45 + .55 * step(.5, fract(s * 9. + own * 31.)), smoothstep(.55, .8, s / life));   // half of them crackle as they go
      a = f * (1. - lag / ${TRAIL}.) * step(0., t - .001);
      c = mix(one, two, step(.55, fract(own * 7.))) + vec3(.55) * exp(-s * 5.);
      vec4 eye = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * eye;
      gl_PointSize = px * (1. - .55 * lag / ${TRAIL}.) * clamp(330. / -eye.z, .5, 2.4);
    }`, fragmentShader = `uniform sampler2D mark; varying vec3 c; varying float a; void main() { gl_FragColor = vec4(c, texture2D(mark, gl_PointCoord).a * a); if (gl_FragColor.a < .004) discard; }`;
  const pool = Array.from({ length: POOL }, () => {
    const g = new T.BufferGeometry(); for (const [k, a] of [["position", new Float32Array(COUNT * 3)], ["v", new Float32Array(COUNT * 3)]]) g.setAttribute(k, new T.BufferAttribute(a, 3)); g.setAttribute("lag", new T.BufferAttribute(lag, 1)); g.setAttribute("own", new T.BufferAttribute(own, 1));
    const sparks = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader, fragmentShader,
      uniforms: { t: { value: 0 }, drag: { value: 1 }, life: { value: 1 }, px: { value: low ? 9 : 12 }, one: { value: new T.Color() }, two: { value: new T.Color() }, mark: { value: dot } } }));
    const pool_ = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: dot, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0, fog: false }));
    sparks.name = "Firework"; pool_.name = "Firework on the sea"; for (const m of [sparks, pool_]) { m.frustumCulled = m.visible = false; m.renderOrder = 4; world.add(m); }
    return { sparks, sea: pool_, on: false, t: 0 };
  });
  function fire(kind, camera) {
    const b = pool.find((q) => !q.on) || pool.reduce((a, q) => (q.t > a.t ? q : a)), big = .85 + rnd() * .4, willow = kind === "willow", speed = 74 * big * (willow ? .75 : 1), V = b.sparks.geometry.attributes.v, u = b.sparks.material.uniforms;
    // A flat shape is turned to whoever is looking.
    away.set(barge[0] - camera.position.x, barge[1] - camera.position.z).normalize(); const side = [-away.y, away.x], line = SHAPES[kind] && along(SHAPES[kind], N);
    for (let i = 0; i < N; i++) {
      const j = speed * (.95 + rnd() * .1); let q;
      if (line) q = [side[0] * line[i][0] * j, line[i][1] * j, side[1] * line[i][0] * j];
      else { const y = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996 + rnd() * .2; q = [Math.cos(a) * r * j, y * j, Math.sin(a) * r * j]; }
      for (let k = 0; k < TRAIL; k++) V.setXYZ(i * TRAIL + k, ...q);
    }
    V.needsUpdate = true;
    const over = (rnd() - .5) * 190; b.sparks.position.set(barge[0] + side[0] * over, 66 + rnd() * 52, barge[1] + side[1] * over); b.sea.position.set(b.sparks.position.x, -3.1, b.sparks.position.z); b.sea.scale.set(150 * big, 1, 110 * big);
    const pair = PAIRS[Math.floor(rnd() * PAIRS.length)]; u.one.value.set(willow ? "#ffd27a" : pair[0]); u.two.value.set(willow ? "#ffb85a" : pair[1]); b.sea.material.color.copy(u.one.value); u.drag.value = willow ? 1.9 : 1.2; u.life.value = willow ? 3.6 : 2.4;
    b.on = b.sparks.visible = b.sea.visible = true; b.t = 0; bang(Math.min(2.5, camera.position.distanceTo(b.sparks.position) / 343), .3 + rnd() * .3);
  }
  let clock = -1, next = 0, last = 0;
  const kinds = ["round", "round", "willow", "star", "round", "flower"], stop = () => { clock = -1; for (const b of pool) b.on = b.sparks.visible = b.sea.visible = false; };
  return {
    // day: the island's clock. It begins as the clock passes START with somebody near enough to see it.
    step(dt, day, camera, dry, still) {
      const near = Math.hypot(camera.position.x - from[0], camera.position.z - from[1]) < 1500, due = last < START && day >= START && day - last < .1; last = day;
      if (due && near && dry && !still) { clock = next = 0; } if (still && clock >= 0) stop();
      if (clock >= 0) { clock += dt; while (clock >= next && next < LONG) { fire(kinds[Math.floor(rnd() * kinds.length)], camera); next += (next > LONG - 9 ? .45 : 1) * (1.1 + rnd() * 1.5); } if (clock > LONG + 5) stop(); }
      for (const b of pool) if (b.on) { b.t += dt; const u = b.sparks.material.uniforms; u.t.value = b.t; b.sea.material.opacity = .26 * (b.t < .1 ? b.t / .1 : Math.exp(-(b.t - .1) * 1.7)); if (b.t > u.life.value + TRAIL * .11) b.on = b.sparks.visible = b.sea.visible = false; }
    },
    state: () => ({ on: clock >= 0, up: pool.filter((b) => b.on).length })
  };
}
