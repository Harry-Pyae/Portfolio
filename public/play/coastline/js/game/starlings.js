/*
  STARLINGS AT DUSK. On a dry evening a cloud of them rolls over the river by
  Tower Bridge for a while before the sun goes, then drops in under the bridge
  to roost. One instanced mesh of four triangles a bird; the wings beat in the
  vertex shader. No bird looks at another: each chases one of three moving
  points with a swirl round it, a speed band and a limit to how fast it turns.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";

const OUT = .405, HOME = .47, IN = .505;   // the day's clock: sunset is .5
const SPEED = 14, SWIRL = .8, SWEEP = 46, HIGH = 50, LOBE = 9;

export function createStarlings({ world, over, home, count }) {
  const g = new T.BufferGeometry(), p = [], f = [], ix = [], time = { value: 0 };
  for (const s of [1, -1]) { const o = p.length / 3; p.push(.06, 0, 0, -.05, 0, 0, .02, 0, .1 * s, -.05, 0, .22 * s); f.push(0, 0, .5, 1); ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("reach", new T.Float32BufferAttribute(f, 1)); g.setIndex(ix);
  const mat = new T.MeshBasicMaterial({ color: "#27303a", side: T.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.beat = time;
    sh.vertexShader = "attribute float reach; uniform float beat;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      float own = float(gl_InstanceID);
      // Beats in bursts with glides between.
      transformed.y += reach * reach * .2 * sin(beat * 15. + own * 2.399) * (.55 + .45 * step(0., sin(beat * 1.3 + own))) + reach * .03;`);
  };
  const birds = new T.InstancedMesh(g, mat, count); birds.name = "Starlings"; birds.frustumCulled = false; birds.visible = false; world.add(birds);
  let seed = 31; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const vec = () => new T.Vector3(), flock = Array.from({ length: count }, () => ({ p: vec(), v: vec(), own: vec(), down: false })), lobes = [vec(), vec(), vec()];
  const to = vec(), side = vec(), want = vec(), X = new T.Vector3(1, 0, 0), M = new T.Matrix4(), Q = new T.Quaternion(), S = vec();
  let flying = false, t = 0, landed = 0;
  function launch() {
    flying = true; t = landed = 0;
    for (const b of flock) { b.down = false; b.own.set(rnd(), rnd() * .6, rnd()).multiplyScalar(5); b.p.set(over[0] + SWEEP * rnd(), HIGH + 8 * rnd(), over[1] + SWEEP * .5 * rnd()); b.v.set(rnd(), 0, rnd()).normalize().multiplyScalar(SPEED); }
  }
  return {
    step(dt, clock, dry, still) {
      if (!(clock > OUT && clock < IN && dry && !still)) { if (flying) flying = birds.visible = false; return; }
      if (!flying) { if (clock > HOME) return; launch(); }
      t += dt; time.value += dt;
      const going = clock > HOME, back = clamp01((clock - HOME) / .012), turn = Math.min(1, 3 * (going ? 2 : 1) * dt);
      // One centre sweeps along the river and three lobes roll round it: the cloud stretches, folds and bunches.
      for (let k = 0; k < 3; k++) {
        const a = t * .5 + k * 2.09;
        lobes[k].set(over[0] + SWEEP * Math.sin(t * .21) + LOBE * Math.cos(a), HIGH + 8 * Math.sin(t * .33) + LOBE * .4 * Math.sin(t * .7 + k), over[1] + SWEEP * .5 * Math.cos(t * .17) + LOBE * Math.sin(a));
        if (going) lobes[k].lerp(home, back);
      }
      flock.forEach((b, i) => {
        if (b.down) { birds.setMatrixAt(i, M.makeScale(0, 0, 0)); return; }
        to.subVectors(lobes[i % 3], b.p); if (!going) to.add(b.own);
        const d = to.length(); side.set(-to.z, 0, to.x).normalize().multiplyScalar(going ? 0 : SWIRL); want.copy(to).normalize().add(side).normalize();
        let v = b.v.length(); b.v.normalize().lerp(want, turn).normalize(); v = Math.min(SPEED * 1.2, Math.max(SPEED * .7, v + (SPEED - v) * dt)); if (going && d < 20) v = Math.max(3, v * d / 20);
        b.v.multiplyScalar(v); b.p.addScaledVector(b.v, dt); if (going && b.p.distanceTo(home) < 4) { b.down = true; landed++; }
        birds.setMatrixAt(i, M.compose(b.p, Q.setFromUnitVectors(X, want.copy(b.v).normalize()), S.setScalar(3)));
      });
      birds.instanceMatrix.needsUpdate = true; birds.visible = landed < count;
    },
    state: () => ({ flying, landed, count })
  };
}
const clamp01 = (x) => Math.min(1, Math.max(0, x));
