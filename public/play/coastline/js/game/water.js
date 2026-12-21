/*
  THE WATER. The sea and the river keep their flat meshes and the palette's
  colours; their material gets moving normals, so the sun's glints by day are
  the scene's own light on real ripples. What the water mirrors is worked out
  along the reflected ray from the eye, so it moves with the viewer: the sky
  (fresnel, toward the haze by day and a deep blue at night), the moon's path
  (from the moon's own direction, broken up by the ripples) and, on the river,
  the lamps after dusk. One thin strip along the shore carries the paler
  shallows and the foam. The low tier (step's detail 0) keeps the sky mirror
  and the moon but skips the lamp loop.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";

const NOISE = `
  float wHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float wNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(wHash(i), wHash(i + vec2(1, 0)), f.x), mix(wHash(i + vec2(0, 1)), wHash(i + vec2(1)), f.x), f.y); }`;

/** lamps: [x, y, z] over the river; piers: [x, z] in it; shore: closed outlines of where water meets land. */
const LAMPS = 24;

export function createWater({ add, sea, river, width, level, lamps, piers, shores, keep }) {
  const time = { value: 0 }, night = { value: 0 }, sky = { value: new T.Color("#dfe6ea") }, zenith = { value: new T.Color("#8fb6cc") }, moon = { value: new T.Vector3(0, .4, -1).normalize() }, moonK = { value: 0 }, detail = { value: 1 };
  const list = (points, n, size) => Array.from({ length: n }, (_, i) => points[i]?.length === 3 ? new T.Vector3(...points[i]) : points[i] ? new T.Vector2(...points[i]) : size === 3 ? new T.Vector3(1e6, 0, 1e6) : new T.Vector2(1e6, 1e6));
  const alive = (mat, key, pars, height, colour) => {
    mat.customProgramCacheKey = () => "water-" + key;
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { wTime: time, wNight: night, wSky: sky, wZenith: zenith, wMoon: moon, wMoonK: moonK, wDetail: detail, wLamps: { value: list(lamps, LAMPS, 3) }, wPiers: { value: list(piers, 4, 2) } });
      sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 wAt; ${key === "river" ? "attribute vec4 flow; varying vec2 wFlow, wAcross;" : ""}`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>\nwAt = (modelMatrix * vec4(position, 1.)).xyz; ${key === "river" ? "wFlow = flow.xy; wAcross = flow.zw;" : ""}`);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\nuniform float wTime, wNight, wMoonK, wDetail; uniform vec3 wSky, wZenith, wMoon; uniform vec3 wLamps[${LAMPS}]; uniform vec2 wPiers[4]; varying vec3 wAt; ${NOISE} ${pars} float wHeight(vec2 p) { ${height} }`)
        .replace("#include <color_fragment>", `#include <color_fragment>\nfloat wFar = length(wAt - cameraPosition); ${colour}`)
        .replace("#include <normal_fragment_maps>", `{ vec2 p = ${key === "river" ? "wFlow" : "wAt.xz"}; float e = .12 + wFar * .004, h = wHeight(p);
          vec2 g = vec2(wHeight(p + vec2(e, 0.)) - h, wHeight(p + vec2(0., e)) - h) / e / (1. + wFar * .006);
          ${key === "river" ? "vec2 r = normalize(wAcross); g = g.x * vec2(r.y, -r.x) + g.y * r;" : ""}
          wN = normalize(vec3(-g.x, 1., -g.y)); normal = normalize((viewMatrix * vec4(wN, 0.)).xyz); }`)
        .replace("#include <opaque_fragment>", `outgoingLight *= 1. + (wN.x * .9 + wN.z * .6) * (1. - .4 * wNight);   // the slopes of the waves
          vec3 wV = normalize(wAt - cameraPosition), ray = reflect(wV, wN);
          float fres = .03 + .97 * pow(1. - clamp(-dot(wV, wN), 0., 1.), 5.);
          // The sky it mirrors: haze near the horizon, the zenith colour higher up.
          vec3 wMirror = mix(wSky, wZenith, smoothstep(0., .45, ray.y));
          ${key === "river" ? `
          float shine = 0.;
          if (wNight > .02 && wDetail > .5) for (int i = 0; i < ${LAMPS}; i++) { vec3 to = wLamps[i] - wAt; float far = length(to); to /= far;
            // The reflection stretches toward her, as it does on moving water.
            vec2 a = normalize(ray.xz + 1e-5), b = normalize(to.xz + 1e-5); shine += pow(max(0., dot(a, b)), 700.) * exp(-abs(ray.y - to.y) * 9.) * smoothstep(170., 60., far); }
          outgoingLight += vec3(1., .66, .34) * shine * wNight * .8;` : ""}
          outgoingLight = mix(outgoingLight, wMirror, clamp(fres * .6, 0., .6));
          // The moon's path: tight across, loose up and down, so it runs toward the eye and breaks on the ripples.
          if (wMoonK > .01) { vec2 ma = normalize(ray.xz + 1e-5), mb = normalize(wMoon.xz + 1e-5);
            float path = pow(max(0., dot(ma, mb)), 360.) * exp(-abs(ray.y - wMoon.y) * 5.) * (.35 + .65 * smoothstep(.45, .8, wNoise(wAt.xz * .9 + vec2(wTime * .5, -wTime * .3))));
            outgoingLight += vec3(.85, .88, .95) * path * wMoonK * 1.3; }
          #include <opaque_fragment>`);
      sh.fragmentShader = sh.fragmentShader.replace("void main() {", "vec3 wN = vec3(0., 1., 0.);\nvoid main() {");
    };
    mat.needsUpdate = true;
  };
  // A long swell that runs in, a shorter chop across it.
  alive(sea, "sea", "", "return .72 * wNoise(p * .055 + vec2(-wTime * .08, wTime * .06)) * 2.4 + .36 * wNoise(p * .27 - vec2(wTime * .21, -wTime * .16)) + .12 * wNoise(p * 1.15 + wTime * .5);",
    `float wSwell = wNoise(wAt.xz * .035 + vec2(wTime * .05, wTime * .03)) - .5; diffuseColor.rgb *= 1. + wSwell * .14 / (1. + wFar * .002);`);
  // Downstream, quickest and darkest in the middle; rings round what stands in it.
  const half = (width / 2).toFixed(2);
  alive(river, "river", "varying vec2 wFlow, wAcross;", `float mid = 1. - .55 * abs(p.y) / ${half}; return .3 * wNoise(vec2(p.x * .16 - wTime * .34 * mid, p.y * .42)) + .13 * wNoise(vec2(p.x * .6 - wTime * .95 * mid, p.y * 1.3 + 4.));`,
    `float wEdge = smoothstep(.35, 1., abs(wFlow.y) / ${half}); diffuseColor.rgb *= mix(.775, 1.18, wEdge) * (1. + .1 * (wNoise(vec2(wFlow.x * .09 - wTime * .2, wFlow.y * .5)) - .5));
     for (int i = 0; i < 4; i++) { float r = length(wAt.xz - wPiers[i]); diffuseColor.rgb += .06 * smoothstep(9., 1.5, r) * sin(r * 3.2 - wTime * 2.4) * (1. - .6 * wNight); }`);

  // Where the water meets the land: paler shallows, and foam that washes in and out.
  const pos = [], uv = [], idx = [], REACH = 30;
  for (const shore of shores) {
    const area = shore.reduce((s, [x, z], i) => { const [u, v] = shore[(i + 1) % shore.length]; return s + x * v - u * z; }, 0);
    const turn = Math.sign(area) * (shore.island ? -1 : 1);       // which side the water is
    let run = 0;
    shore.forEach((a, i) => {
      const b = shore[(i + 1) % shore.length], z = shore.at(i - 1), c = shore[(i + 2) % shore.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < .01 || !shore.island && !keep((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) return;
      const out = (p, q, r) => { const n = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [-(v[1] - u[1]) / l * turn, (v[0] - u[0]) / l * turn]; }; const m = n(p, q), k = n(q, r), x = m[0] + k[0], y = m[1] + k[1], l = Math.hypot(x, y) || 1; return [q[0] + x / l * REACH, q[1] + y / l * REACH]; };
      const A = out(z, a, b), B = out(a, b, c), n = pos.length / 3;
      for (const [p, u, v] of [[a, run, 0], [A, run, 1], [b, run + L, 0], [B, run + L, 1]]) { pos.push(p[0], level + .05, p[1]); uv.push(u, v); }
      idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); run += L;
    });
  }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const strip = add(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: true,
    uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { wTime: time, wNight: night }]),
    vertexShader: "#include <fog_pars_vertex>\nvarying vec2 at; void main() { at = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}",
    fragmentShader: `#include <fog_pars_fragment>\nuniform float wTime, wNight; varying vec2 at; ${NOISE}
      void main() { float d = at.y * ${REACH}., n = wNoise(vec2(at.x * .22, wTime * .12)), wash = 1.1 + 1.5 * (.5 + .5 * sin(wTime * .5 + n * 5. + at.x * .03));
        float lace = wNoise(vec2(at.x * .9, d * 1.5 - wTime * .3)), foam = smoothstep(wash, wash * .35, d + lace * 1.5);
        // Two low breakers on their way in, broken along their length.
        for (int i = 0; i < 2; i++) { float k = fract(wTime * .045 + float(i) * .5 + n * .12), line = mix(21., 2., k), thick = mix(.35, 1.1, k);
          foam += smoothstep(thick, thick * .3, abs(d - line - 2.2 * wNoise(vec2(at.x * .12, float(i) * 9.)) - lace * .7)) * smoothstep(.42, .62, wNoise(vec2(at.x * .07 + float(i) * 31., wTime * .05))) * smoothstep(0., .3, k) * smoothstep(1., .85, k) * (.45 + .55 * lace); }
        float pale = .42 * pow(1. - at.y, 1.6); foam = min(1., foam);
        vec3 c = mix(vec3(.5, .84, .7), vec3(1., .98, .93), foam) * mix(1., .34, wNight); gl_FragColor = vec4(c, max(pale * (1. - .6 * wNight), foam * .82));
        #include <colorspace_fragment>
        #include <fog_fragment>
      }` }));
  strip.material.uniforms.wTime = time; strip.material.uniforms.wNight = night; strip.name = "Shore foam"; strip.receiveShadow = false;
  return {
    // look: { sky (the haze Color), zenith (Color), moon (Vector3 toward it), moonK (its brightness), detail (0 on the low tier) }
    step(dt, mix, look = {}) {
      time.value += dt; night.value = mix;
      if (look.sky) sky.value.copy(look.sky);
      if (look.zenith) zenith.value.copy(look.zenith);
      if (look.moon) moon.value.copy(look.moon).normalize();
      if (look.moonK != null) moonK.value = look.moonK;
      if (look.detail != null) detail.value = look.detail;
    }
  };
}

/** The river ribbon's own coordinates: metres along it and across, and which way across is. */
export function flowOf(g, length, half) {
  const p = g.attributes.position, flow = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const a = i - i % 2, x = p.getX(a + 1) - p.getX(a), z = p.getZ(a + 1) - p.getZ(a), l = Math.hypot(x, z) || 1;
    flow.set([Math.min(length, (i >> 1) * 6), i % 2 ? half : -half, x / l, z / l], i * 4);
  }
  g.setAttribute("flow", new T.BufferAttribute(flow, 4)); return g;
}
