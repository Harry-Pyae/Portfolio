/*
  RIPPLES: rings spreading on water (a stone's hop, a fish, an animal
  slipping in). One small pool; the rings grow fast then slow, and fade.
  Two ways to draw them:
    - `pack(out)` fills a Float32Array of [x, z, radius, strength] x n for a
      water shader;
    - `ringMesh(T, max)` + `place(mesh)`: one InstancedMesh of thin rings,
      additive, so a fading ring is just a darker instance colour.
*/
export function createRipples(max = 16) {
  let rings = [];
  return {
    /** A ring at (x, y, z): size = its final radius (m), life = seconds. */
    add(x, y, z, { size = 1, life = 1.6 } = {}) {
      if (rings.length >= max) rings.shift();
      rings.push({ x, y, z, size, life, t: 0 });
    },
    step(dt) { for (const r of rings) r.t += dt; rings = rings.filter((r) => r.t < r.life); },
    /** Each live ring: where, how wide, how strong (1 new, 0 gone). */
    list: () => rings.map((r) => { const k = r.t / r.life; return { x: r.x, y: r.y, z: r.z, radius: r.size * (.12 + .88 * (1 - (1 - k) ** 2)), strength: (1 - k) ** 1.5 }; }),
    pack(out) { out.fill(0); this.list().slice(0, out.length / 4).forEach((r, i) => out.set([r.x, r.z, r.radius, r.strength], i * 4)); return out; },
    get count() { return rings.length; }
  };
}

/** Thin flat rings, one draw call. Instance scale = radius, colour = strength. */
export function ringMesh(T, max = 16, color = "#dfeef2") {
  const g = new T.RingGeometry(.92, 1, 40, 1); g.rotateX(-Math.PI / 2);
  const m = new T.InstancedMesh(g, new T.MeshBasicMaterial({ color, transparent: true, blending: T.AdditiveBlending, depthWrite: false }), max);
  m.count = 0; m.frustumCulled = false; m.name = "Ripples";
  const M = new T.Matrix4(), c = new T.Color();
  m.place = (ripples) => {
    const list = ripples.list().slice(0, max);
    list.forEach((r, i) => { m.setMatrixAt(i, M.makeScale(r.radius, 1, r.radius).setPosition(r.x, r.y + .01, r.z)); m.setColorAt(i, c.setScalar(r.strength)); });
    m.count = list.length; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  };
  return m;
}
