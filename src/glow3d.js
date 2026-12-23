import * as THREE from 'three'

// The tree's light in 3D, shared by the hero canopy, the Projects tree and the roots, so every part of the
// one tree is drawn the same way: additive tubes of light (dashes running along them), dimmer the further
// back they sit, and a slow cloud of motes.

export const COLORS = { trunk: 0x4fb3c4, branch: 0x5fae9c, gold: 0xf5c451, pale: 0xd3e4ec }

const VERT = /* glsl */ `
uniform float uTime, uTwist, uAxisX, uY0, uSpan, uSway, uSeed;
varying vec2 vUv;
varying float vDepth;
varying float vY;
void main() {
  vUv = uv;
  vec3 p = position;
  vY = p.y;
  // twist: everything above the waist turns about the trunk's axis; below it the turn eases to zero
  if (uTwist != 0.0) {
    float u = clamp((uY0 - p.y) / uSpan, 0.0, 1.0);
    float a = uTwist * (1.0 - smoothstep(0.42, 0.88, u)); // still by 0.88: the last stretch hands over to the trunk below
    float c = cos(a);
    float s = sin(a);
    float x = p.x - uAxisX;
    p.x = uAxisX + x * c + p.z * s;
    p.z = -x * s + p.z * c;
  }
  // sway: a free end drifts slowly; the attached end (uv.x = 0) never moves
  if (uSway != 0.0) {
    float k = uv.x * uv.x;
    p.x += sin(uTime * 0.55 + uSeed) * uSway * k;
    p.z += cos(uTime * 0.4 + uSeed * 1.7) * uSway * 0.7 * k;
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`
// Light runs along each tube (uv.x = distance along it): dashes 40px apart, like the page trunk's flow.
const FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uAlpha, uTime, uLen, uFlow, uLit, uFocus, uFade, uRange, uMin, uClip, uGrow;
uniform vec4 uGap, uGap2, uGap3;
varying vec2 vUv;
varying float vDepth;
varying float vY;
void main() {
  // uClip: draw only the half behind (1) or in front of (-1) the focus plane, so one scene can sit on
  // both sides of something drawn in between (a glow, a ring of cards)
  if (uClip * (vDepth - uFocus) < 0.0) discard;
  // uGrow: drawn only up to that share of its length (uv.x), with a bright tip while it grows
  if (vUv.x > uGrow) discard;
  vec3 c = uColor;
  float a = uAlpha * (1.0 + uLit * 1.4) * uFade;
  float tip = smoothstep(uGrow - 0.1, uGrow, vUv.x) * step(uGrow, 0.999);
  c = mix(c, vec3(0.96, 0.77, 0.32), tip);
  a += tip * 0.9 * uFade;
  if (uFlow != 0.0) {
    float ph = fract(vUv.x * uLen / 40.0 + uTime * uFlow * (1.0 + uLit) / 3.2);
    float spark = smoothstep(0.86, 0.97, ph) * (1.0 - smoothstep(0.97, 1.0, ph));
    c = mix(c, mix(vec3(0.83, 0.89, 0.93), vec3(0.96, 0.77, 0.32), uLit), spark);
    a += spark * 0.85 * uFade;
  }
  a *= clamp(1.0 - (vDepth - uFocus) / uRange, uMin, 1.0); // behind the focus plane: dimmer with depth
  // uGap (page y, down): fades out over [x, y], stays out to z, back in by w, where another scene draws its own trunk
  // uGap2: a second such gap (the hero hand-over uses uGap, the Projects crown uGap2,
  // the About slides uGap3: they turn translucent as they fold, and no line may show through them)
  float Y = -vY;
  if (uGap.w > uGap.x) a *= 1.0 - smoothstep(uGap.x, uGap.y, Y) * (1.0 - smoothstep(uGap.z, uGap.w, Y));
  if (uGap2.w > uGap2.x) a *= 1.0 - smoothstep(uGap2.x, uGap2.y, Y) * (1.0 - smoothstep(uGap2.z, uGap2.w, Y));
  if (uGap3.w > uGap3.x) a *= 1.0 - smoothstep(uGap3.x, uGap3.y, Y) * (1.0 - smoothstep(uGap3.z, uGap3.w, Y));
  gl_FragColor = vec4(c, a);
}`

/**
 * A glowing material. `range`/`min`: how quickly depth behind `uFocus` dims it, and the floor.
 * Returns { material, u } (u: the uniforms, for time, lit, fade, twist and sway).
 */
export function glow({ color, alpha, len = 1, flow = 0, range = 1100, min = 0.16 }) {
  const u = {
    uColor: { value: new THREE.Color(color) },
    uAlpha: { value: alpha },
    uTime: { value: 0 },
    uLen: { value: len },
    uFlow: { value: flow },
    uLit: { value: 0 },
    uFocus: { value: 0 },
    uFade: { value: 1 },
    uRange: { value: range },
    uMin: { value: min },
    uClip: { value: 0 },
    uGrow: { value: 1 },
    uTwist: { value: 0 },
    uAxisX: { value: 0 },
    uY0: { value: 0 },
    uSpan: { value: 1 },
    uSway: { value: 0 },
    uSeed: { value: 0 },
    uGap: { value: new THREE.Vector4() },
    uGap2: { value: new THREE.Vector4() },
    uGap3: { value: new THREE.Vector4() },
  }
  const material = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  return { material, u }
}

// A tube whose radius follows rf(t) along the curve (t = 0 … 1): tapering roots and branches.
export function taperedTube(curve, segs, radial, rf) {
  const g = new THREE.TubeGeometry(curve, segs, 1, radial)
  const pos = g.attributes.position
  const c = new THREE.Vector3()
  const v = new THREE.Vector3()
  for (let i = 0; i <= segs; i++) {
    curve.getPointAt(i / segs, c) // TubeGeometry builds ring i round exactly this point
    const k = rf(i / segs)
    for (let j = 0; j <= radial; j++) {
      const idx = i * (radial + 1) + j
      v.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(k).add(c)
      pos.setXYZ(idx, v.x, v.y, v.z)
    }
  }
  return g
}

const DUST_VERT = /* glsl */ `
attribute float aSize;
attribute float aSeed;
uniform float uTime, uScale, uRise, uMinY, uRangeY;
varying float vTw;
varying float vGold;
void main() {
  vec3 p = position;
  if (uRise != 0.0) p.y = uMinY + mod(p.y - uMinY + uTime * uRise * (0.6 + fract(aSeed * 3.3)), uRangeY); // drifting upward
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vTw = 0.55 + 0.45 * sin(uTime * (0.6 + fract(aSeed * 7.1)) + aSeed * 40.0);
  vGold = step(0.95, fract(aSeed * 13.7));
  gl_PointSize = aSize * uScale / -mv.z;
  gl_Position = projectionMatrix * mv;
}`
const DUST_FRAG = /* glsl */ `
uniform float uAlpha;
varying float vTw;
varying float vGold;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d) * vTw * uAlpha;
  gl_FragColor = vec4(mix(vec3(0.83, 0.89, 0.93), vec3(0.96, 0.77, 0.32), vGold), a);
}`

/**
 * Motes: `place(rnd)` returns [x, y, z] for each. `rise` (px/s) drifts them upward within [minY, minY + rangeY].
 * Returns { points, u, dispose }; set u.uScale to the focal length in device px.
 */
export function dust({ count, place, size = [2, 5.5], alpha = 0.75, rise = 0, minY = 0, rangeY = 1, seed = 7 }) {
  const pos = new Float32Array(count * 3)
  const sz = new Float32Array(count)
  const sd = new Float32Array(count)
  let r = seed
  const rnd = () => ((r = (r * 16807) % 2147483647) - 1) / 2147483646
  for (let i = 0; i < count; i++) {
    pos.set(place(rnd), i * 3)
    sz[i] = size[0] + rnd() * (size[1] - size[0])
    sd[i] = rnd()
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1))
  g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1))
  const u = { uTime: { value: 0 }, uScale: { value: 1 }, uAlpha: { value: alpha }, uRise: { value: rise }, uMinY: { value: minY }, uRangeY: { value: rangeY } }
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: DUST_VERT, fragmentShader: DUST_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  return { points: new THREE.Points(g, m), u, dispose: () => (g.dispose(), m.dispose()) }
}

// A transparent renderer on an existing canvas, or null without WebGL (the 2D tree stays).
export function renderer(canvas) {
  try {
    const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
    r.setClearColor(0x000000, 0)
    return r
  } catch {
    return null
  }
}

/**
 * A camera looking through a W × H window onto the plane z = 0, in page px (x right, y up = −page y,
 * origin at the window's top-left): that plane renders 1:1 and never moves. The eye can shift by
 * (dx, dy) px for parallax: only what sits in front of or behind the plane moves, so anything attached
 * at z = 0 (a join with the 2D trunk, a card's connection point) stays exactly in place.
 */
export function windowCamera(fov = 30) {
  const cam = new THREE.PerspectiveCamera(fov, 1, 1, 8000)
  return {
    cam,
    // P: the eye's distance (default: the one that gives `fov` over H). A canvas taller than the screen
    // passes the screen's, so its depth reads as it would through a screen-sized window.
    set(W, H, dx = 0, dy = 0, P = H / 2 / Math.tan((fov * Math.PI) / 360)) {
      cam.fov = (2 * Math.atan(H / 2 / P) * 180) / Math.PI
      cam.aspect = W / H
      cam.near = Math.max(1, P - 4000) // clip planes follow the eye: a narrow view sits far back
      cam.far = P + 4000
      cam.position.set(W / 2 + dx, -H / 2 + dy, P)
      cam.lookAt(W / 2 + dx, -H / 2 + dy, 0)
      cam.setViewOffset(W, H, -dx, dy, W, H)
      cam.updateProjectionMatrix()
      cam.updateMatrixWorld()
      return P
    },
  }
}
