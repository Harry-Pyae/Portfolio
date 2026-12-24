/*
  GOATS ON THE HEADLAND. Three of them, one a kid, on the ledges over the Coast
  Road. They pick their way along, hop where it is steep, graze, stop to look at
  the car while it is near, and one answers the horn.
    createGoats({ world, height(x, z), ledges: [[x, z]...], shadows, voice })
  models/goats.glb is one goat in five parts, each part one instanced mesh.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";
import { GLTFLoader } from "../vendor/three-0.186.1/addons/loaders/GLTFLoader.js";

const LOOK = 32, AWAKE = 170, GRAV = 6, LIFT = .3, WALK = .42, STEP = 1.5;

let loading = null;
const model = () => (loading ??= new GLTFLoader().loadAsync(new URL("./models/goats.glb", import.meta.url).href));

export function createGoats({ world, height, ledges, shadows, voice }) {
  const group = new T.Group(); group.name = "Goats"; group.visible = false; world.add(group);
  const ledge = ledges.map(([x, z]) => new T.Vector3(x, height(x, z), z));
  const mid = ledge.reduce((a, p) => a.add(p), new T.Vector3()).divideScalar(ledge.length);
  let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // at: the ledge it is on; to: the next; t: how far (0-1) along the leg.
  const herd = [{ at: 1, size: .95 }, { at: 5, size: 1.05 }, { at: 2, size: .62, kid: true }].map((g, n) => ({
    ...g, n, to: g.at + 1, t: 0, dir: 1, mode: "graze", wait: 1 + 3 * rnd(), hop: null, p: ledge[g.at].clone(), yaw: 0, look: 0,
    head: { yaw: 0, pitch: 0 }, ear: 0, earV: 0, tail: 0, bleat: 0, bob: 0,
  }));
  const mother = herd[0];
  let parts = null, bleats = 0;
  model().then((gltf) => {
    const get = (name) => gltf.scene.getObjectByName(name);
    const mesh = (name, count) => {
      const src = get(name), m = new T.InstancedMesh(src.geometry, src.material, count);
      m.name = name; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); group.add(m); return m;
    };
    const pos = (name) => get(name).position.clone();
    parts = { body: mesh("GoatBody", 3), head: mesh("GoatHead", 3), ear: mesh("GoatEarL", 6), tail: mesh("GoatTail", 3), gloss: mesh("GoatGloss", 3),
      headAt: pos("GoatHead"), earAt: pos("GoatEarL"), tailAt: pos("GoatTail") };
    parts.body.castShadow = parts.head.castShadow = !!shadows;
  }).catch((e) => console.warn("Coastline: the goats stayed home", e));

  const M = new T.Matrix4(), R = new T.Matrix4(), H = new T.Matrix4(), E = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), one = new T.Vector3(1, 1, 1), v = new T.Vector3(), s3 = new T.Vector3();
  const ease = (x, k, dt) => x + (k - x) * (1 - Math.exp(-dt * 6));

  function begin(g) {
    // The next leg: walk it, or hop it in steps of 1.5 m where it is steep.
    const a = ledge[g.at], b = ledge[g.to], run = Math.hypot(b.x - a.x, b.z - a.z);
    g.hops = Math.abs(b.y - a.y) / Math.max(run, .1) > .45 ? Math.max(1, Math.ceil(run / STEP)) : 0;
    g.run = run; g.t = 0; g.mode = "walk"; g.yaw = Math.atan2(-(b.z - a.z), b.x - a.x);
  }
  function where(g, t, out) {
    const a = ledge[g.at], b = ledge[g.to];
    out.set(a.x + (b.x - a.x) * t, 0, a.z + (b.z - a.z) * t); out.y = height(out.x, out.z); return out;
  }
  function next(g) {
    // The kid goes where its mother is; the others turn back at either end.
    g.at = g.to;
    if (g.kid) g.dir = Math.sign(mother.at - g.at) || g.dir;
    else if (g.at + g.dir < 0 || g.at + g.dir >= ledge.length) g.dir = -g.dir;
    g.to = Math.max(0, Math.min(ledge.length - 1, g.at + g.dir));
    if (g.to === g.at) { g.mode = "graze"; g.wait = 2; return; }
    g.mode = rnd() < (g.kid ? .3 : .55) ? "graze" : "pause"; g.wait = g.mode === "graze" ? 3 + 5 * rnd() : .4 + .8 * rnd();
  }

  function step(dt, car, cam, still) {
    const near = cam.distanceTo(mid) < AWAKE;
    group.visible = near && !!parts;
    if (!group.visible) return;
    for (const g of herd) {
      const toCar = Math.hypot(car.x - g.p.x, car.z - g.p.z);
      g.look = toCar < LOOK ? 1 : toCar > LOOK + 6 ? 0 : g.look;
      if (!still) {
        if (g.mode === "hop") {
          const h = g.hop; h.t += dt;
          const k = Math.min(1, h.t / h.T);
          g.p.set(h.from.x + (h.to.x - h.from.x) * k, h.from.y + h.vy * h.t - GRAV * h.t * h.t / 2, h.from.z + (h.to.z - h.from.z) * k);
          if (k >= 1) { g.p.copy(h.to); g.t = h.end; g.mode = g.t >= 1 ? "arrive" : "rest"; g.wait = .4 + .8 * rnd(); }
        } else if (g.look && g.mode !== "hop") {
          // Stop and look; carry on once the car has gone by.
        } else if (g.mode === "walk") {
          if (g.hops) { g.mode = "rest"; g.wait = 0; }
          else {
            g.t = Math.min(1, g.t + dt * WALK * (g.kid ? 1.3 : 1) / Math.max(g.run, .1));
            where(g, g.t, g.p); g.bob += dt * 9;
            if (g.t >= 1) g.mode = "arrive";
          }
        } else if (g.mode === "rest") {
          if ((g.wait -= dt) <= 0) {
            const end = Math.min(1, g.t + 1 / g.hops), from = g.p.clone(), to = where(g, end, new T.Vector3()), dh = to.y - from.y, top = Math.max(0, dh) + LIFT;
            const vy = Math.sqrt(2 * GRAV * top);
            g.hop = { from, to, vy, T: vy / GRAV + Math.sqrt(2 * (top - dh) / GRAV), t: 0 }; g.hop.end = end; g.mode = "hop";
          }
        } else if (g.mode === "arrive") next(g);
        else if ((g.wait -= dt) <= 0) begin(g);       // grazing or a pause, over
      }
      // The head: down to graze, round to the car when it is near (as far as
      // a neck goes), up to bleat. The ears and tail follow a little later.
      const graze = g.mode === "graze" && !g.look;
      let hy = 0, hp = graze ? -.75 + .06 * Math.sin(performance.now() / 260 + g.n) : 0;
      if (g.look) {
        const dx = car.x - g.p.x, dz = car.z - g.p.z, cy = Math.cos(g.yaw), sy = Math.sin(g.yaw);
        hy = Math.max(-1.1, Math.min(1.1, Math.atan2(-(dx * sy + dz * cy), dx * cy - dz * sy)));
        hp = Math.max(-.2, Math.min(.5, Math.atan2((car.y ?? 0) + 1 - g.p.y - .7, toCar)));
      }
      if (g.bleat > 0) { g.bleat -= dt; hp = .35; }
      if (still) { g.head.yaw = hy; g.head.pitch = hp; }
      else { g.head.yaw = ease(g.head.yaw, hy, dt); g.head.pitch = ease(g.head.pitch, hp, dt); }
      const jolt = g.mode === "hop" ? 1 : g.mode === "walk" ? .3 : 0;
      g.earV += ((jolt * .25 + .08) - g.ear) * dt * 30 - g.earV * dt * 6; g.ear += g.earV * dt;
      g.tail = still ? 0 : Math.sin(performance.now() / (g.kid ? 90 : 140) + g.n) * (g.mode === "graze" ? .25 : .1);
    }
    if (!parts) return;
    for (const g of herd) {
      const bob = g.mode === "walk" ? Math.abs(Math.sin(g.bob)) * .03 : 0;
      e.set(0, g.yaw, g.mode === "hop" ? Math.max(-.25, Math.min(.25, g.hop.vy - GRAV * g.hop.t) * .06) : 0, "YZX");
      M.compose(v.set(g.p.x, g.p.y + bob, g.p.z), q.setFromEuler(e), s3.setScalar(g.size));
      parts.body.setMatrixAt(g.n, M);
      e.set(0, g.head.yaw, g.head.pitch, "YZX");
      H.compose(parts.headAt, q.setFromEuler(e), g.kid ? s3.setScalar(1.25) : one).premultiply(M);
      parts.head.setMatrixAt(g.n, H); parts.gloss.setMatrixAt(g.n, H);
      for (const side of [0, 1]) {
        // The right ear is the left one turned round.
        e.set(g.ear, side ? Math.PI : 0, 0, "YZX");
        E.compose(v.set(parts.earAt.x, parts.earAt.y, side ? -parts.earAt.z : parts.earAt.z), q.setFromEuler(e), one).premultiply(H);
        parts.ear.setMatrixAt(g.n * 2 + side, E);
      }
      e.set(g.tail, 0, 0, "YZX");
      R.compose(parts.tailAt, q.setFromEuler(e), one).premultiply(M);
      parts.tail.setMatrixAt(g.n, R);
    }
    for (const k of ["body", "head", "ear", "tail", "gloss"]) parts[k].instanceMatrix.needsUpdate = true;
  }

  // The horn: the nearest grown goat within 70 m lifts its head and bleats.
  function honk(car) {
    let best = null, bd = 70;
    for (const g of herd) { const d = Math.hypot(car.x - g.p.x, car.z - g.p.z); if (!g.kid && d < bd) { bd = d; best = g; } }
    if (!best || best.bleat > 0) return false;
    best.bleat = .9; bleats++;
    voice("goat", best.p.x, best.p.z, best, best.size > 1 ? .92 : 1.05);
    return true;
  }

  return { step, honk, state: () => ({ visible: group.visible, ready: !!parts, bleats, goats: herd.map((g) => ({ x: +g.p.x.toFixed(2), y: +g.p.y.toFixed(2), z: +g.p.z.toFixed(2), mode: g.mode, look: g.look, at: g.at, kid: !!g.kid })) }) };
}
