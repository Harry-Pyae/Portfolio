/*
  WEATHER YOU CAN SEE. coastal-weather.js decides what the sky does; this draws it:
    puddles    dark ellipses at fixed stations on the road ahead, so they never
               swim: they grow as it stays wet, ring where drops land, and hold
               the sky by day and the lamps by night
    leaves     a few blown across the road in a strong wind
    rainbow    round the point opposite the sun, for a while after the rain
    flash      how bright the sky is this frame (-1..1); thunder follows
  With reduced motion: no leaves, no rings, and the flash is a slow dimming.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";

const clamp = T.MathUtils.clamp, hash = (n) => { const x = Math.sin(n * 91.7 + 47.3) * 24634.6345; return x - Math.floor(x); };
const WIND = [-.83, .56], STEP = 7;

export function createStorm({ scene, low, thunder }) {
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3();
  const keep = (m, name) => { m.name = name; m.frustumCulled = false; m.count = 0; scene.add(m); return m; };

  /* ---- leaves: folded along the vein, two triangles each ---- */
  const LEAVES = low ? 6 : 14, leaf = new T.BufferGeometry();
  leaf.setAttribute("position", new T.Float32BufferAttribute([0, 0, -.07, .04, .012, 0, 0, 0, .07, -.04, .012, 0], 3)); leaf.setIndex([0, 1, 2, 0, 2, 3]); leaf.computeVertexNormals();
  const leafMat = new T.MeshLambertMaterial({ side: T.DoubleSide }), leaves = keep(new T.InstancedMesh(leaf, leafMat, LEAVES), "Blown leaves");
  for (let i = 0; i < LEAVES; i++) leaves.setColorAt(i, new T.Color(["#c98a2c", "#8f9a3c", "#b5562e", "#d0a848"][i % 4]));
  const blown = Array.from({ length: LEAVES }, (_, i) => ({ x: 0, y: 0, z: 0, life: -1, spin: 2 + hash(i) * 5, turn: hash(i + 9) * 6, speed: 3 + hash(i + 3) * 2.5 }));

  /* ---- puddles ---- */
  const COUNT = low ? 10 : 18, rings = { value: 0 }, falling = { value: 0 };
  const water = new T.MeshPhongMaterial({ color: "#8196a8", specular: "#cfdbe8", shininess: 90, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  water.customProgramCacheKey = () => "road puddle";
  water.onBeforeCompile = (sh) => {
    sh.uniforms.rings = rings; sh.uniforms.falling = falling;
    sh.vertexShader = "varying vec2 vPuddle;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvPuddle = uv - .5;");
    sh.fragmentShader = "uniform float rings, falling; varying vec2 vPuddle;\n" + sh.fragmentShader
      .replace("#include <alphamap_fragment>", `#include <alphamap_fragment>
        float edge = atan(vPuddle.y, vPuddle.x);
        diffuseColor.a *= .86 * smoothstep(.5, .36, length(vPuddle) * (1.08 + .09 * sin(edge * 3. + 1.) + .05 * sin(edge * 5.)));`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {
          vec2 q = vPuddle * 9., cell = floor(q), f = fract(q) - .5;
          float age = fract(rings * .9 + fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453)), r = length(f), far = r - age * .55;
          normal = normalize(normal + vec3(f, 0.) / max(r, .02) * sin(far * 40.) * smoothstep(.55, 0., abs(far) * 6.) * (1. - age) * .35 * falling);
        }`);
  };
  const puddles = keep(new T.InstancedMesh(new T.CircleGeometry(.5, 24).rotateX(-Math.PI / 2), water, COUNT), "Puddles"); puddles.renderOrder = 1;
  let laid = [], path = null, from = 0;
  // Two stations in five hold water, chosen by the station itself: the same puddle is always in the same place.
  function lay(road, s) {
    path = road; from = s; laid = [];
    const salt = road.name.length * 31 + Math.round(road.length);
    for (let k = Math.floor((s - 30) / STEP), end = k + 60; k < end && laid.length < COUNT; k++) {
      if (hash(k + salt) > .42) continue;
      const u = road.clampS(k * STEP + hash(k * 3 + salt) * 6), side = hash(k * 7 + salt) < .5 ? -1 : 1, d = side * (1.2 + hash(k * 5 + salt) * 1.6);
      if (!road.closed && (u <= 1 || u >= road.length - 1)) continue;
      const p = road.point(u, d), up = road.elevation;
      laid.push({ x: p.x, z: p.z, y: (up ? up(u) : 0) + .115, tilt: up ? Math.atan((up(u + 1) - up(u - 1)) / 2) : 0, yaw: Math.atan2(p.tx, p.tz), wide: .8 + hash(k * 11 + salt) * 1.1, long: 1.4 + hash(k * 13) * 2, late: hash(k * 17 + salt), s: u });
    }
  }

  /* ---- the rainbow: violet inside, red outside, soft at every edge ---- */
  const arc = new T.RingGeometry(.955, 1, 72, 8, 0, Math.PI);
  {
    const pos = arc.attributes.position, col = [], c = new T.Color(), bands = ["#7a3fd0", "#3d5ee0", "#36b35a", "#f2df3a", "#f39a2b", "#e2382d"].map((h) => new T.Color(h));
    for (let i = 0; i < pos.count; i++) {
      const f = clamp((Math.hypot(pos.getX(i), pos.getY(i)) - .955) / .045, 0, 1), b = f * 5, j = Math.min(4, Math.floor(b)), a = Math.atan2(pos.getY(i), pos.getX(i));
      c.copy(bands[j]).lerp(bands[j + 1], b - j); col.push(c.r, c.g, c.b, Math.sin(f * Math.PI) * clamp(Math.min(a, Math.PI - a) / .3, 0, 1));
    }
    arc.setAttribute("color", new T.Float32BufferAttribute(col, 4));
  }
  const bow = new T.Mesh(arc, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide }));
  bow.name = "Rainbow"; bow.visible = false; bow.frustumCulled = false; scene.add(bow);

  let shown = 0, flash = 0, heard = true, t = 0;
  const dark = new T.Color("#10161d"), day = new T.Color("#2a3338"), glow = new T.Color();
  return {
    get flash() { return flash; },
    paint(m, sky, lamp) {
      leafMat.color.setScalar(1 - .55 * m); water.color.copy(day).lerp(dark, m); water.specular.set(m > .5 ? "#c9b08a" : "#9aa6b6");
      water.emissive.copy(sky).multiplyScalar(.2 * (1 - m)).add(glow.copy(lamp).multiplyScalar(.12 * m));
    },
    // w: the weather. c: { still, path, s, x, z, yaw, camera, sun, night, driving, dry(path, s): is this road under a roof? }
    step(dt, w, c) {
      t += dt;
      const gust = clamp((w.wind - .6) / .3, 0, 1); let n = 0;
      if (!c.still && gust > 0 && c.driving && !c.roofed(c.path, c.s)) for (let i = 0; i < Math.ceil(LEAVES * gust); i++) {
        const L = blown[i], fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
        if (L.life < 0 || L.life > 5) { const ahead = 9 + hash(i + t) * 18, side = (hash(i * 5 + t) - .5) * 7; L.x = c.x + fx * ahead - fz * side - WIND[0] * 7; L.z = c.z + fz * ahead + fx * side - WIND[1] * 7; L.y = (c.y || 0) + .15; L.life = 0; }
        L.life += dt; const v = L.speed * (.6 + .6 * w.wind) * dt; L.x += WIND[0] * v; L.z += WIND[1] * v;
        P.set(L.x, L.y + Math.abs(Math.sin(L.life * 2.4 + L.turn)) * .7 * gust, L.z); Q.setFromEuler(E.set(L.life * L.spin + L.turn, L.life * L.spin * .6, L.life * 1.7, "XYZ"));
        leaves.setMatrixAt(n++, M.compose(P, Q, S.setScalar(1)));
      }
      leaves.count = n; if (n) leaves.instanceMatrix.needsUpdate = true;

      let k = 0;
      if (w.wet > .01 && c.driving && c.path) {
        if (c.path !== path || Math.abs(c.s - from) > 6) lay(c.path, c.s);
        for (const p of laid) {
          const g = clamp((w.wet - p.late * .55) / .45, 0, 1); if (g <= 0 || c.roofed(c.path, p.s)) continue;
          P.set(p.x, p.y, p.z); Q.setFromEuler(E.set(-p.tilt, p.yaw, 0, "YXZ")); puddles.setMatrixAt(k++, M.compose(P, Q, S.set(p.wide * g, 1, p.long * g)));
        }
      }
      puddles.count = k; if (k) puddles.instanceMatrix.needsUpdate = true;
      falling.value = c.still ? 0 : clamp(w.rain * 1.4 - .2, 0, 1); if (!c.still) rings.value += dt;

      // A rainbow stands 42 degrees round the point opposite the sun, so there is none while the sun is higher than that.
      const due = w.dry > 1 && w.dry < 45 && c.night < .25 && c.sun.y > .05 && c.sun.y < .64 && w.rain < .35;
      shown += ((due ? 1 : 0) - shown) * (1 - Math.exp(-dt * .5)); bow.visible = shown > .01; bow.material.opacity = .34 * shown;
      if (bow.visible) { const D = c.camera.far * .7; bow.position.copy(c.camera.position).addScaledVector(c.sun, -D); bow.scale.setScalar(D * Math.tan(42 * Math.PI / 180)); bow.up.set(0, 1, 0); bow.lookAt(c.camera.position); }

      // Two flashes, the second weaker, and the thunder after them by its distance.
      const b = w.bolt; flash = b < 0 ? 0 : c.still ? (b < .8 ? -.25 * Math.sin(Math.PI * b / .8) : 0) : b < .09 ? 1 : b > .24 && b < .33 ? .5 : 0;
      if (b < 0) heard = false; else if (b >= w.thunder && !heard) { heard = true; thunder(1 - (w.thunder - 1) / 4); }
    },
    state: () => ({ puddles: puddles.count, at: laid.slice(0, 5).map((p) => [p.x, p.y, p.z, p.wide, p.long, p.late].map((v) => +v.toFixed(2))), leaves: leaves.count, rainbow: +shown.toFixed(2), flash })
  };
}
