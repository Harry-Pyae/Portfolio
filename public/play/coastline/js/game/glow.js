/*
  THE NIGHT GLOW. What is bright after dark (bulbs, windows, lamps, the
  moon) spreads a little light into the air round it. The finished picture is
  boiled down to its bright parts at quarter size, blurred twice at an eighth
  (a close halo) and twice at a sixteenth (a wide one), and laid over the frame
  as it is copied to the screen. By day, and at the lowest tier, none of it runs.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";

const VERT = "varying vec2 at; void main() { at = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const BRIGHT = `uniform sampler2D map; uniform vec2 px; varying vec2 at;
  void main() {
    vec3 c = vec3(0.);
    for (int i = 0; i < 4; i++) {
      vec3 t = texture2D(map, at + px * vec2(i < 2 ? -1. : 1., (i == 0 || i == 2) ? -1. : 1.)).rgb;
      float top = max(t.r, max(t.g, t.b));
      c += t * t * smoothstep(.6, .95, top);
    }
    gl_FragColor = vec4(c * .25, 1.);
  }`;
const BLUR = `uniform sampler2D map; uniform vec2 px; varying vec2 at;
  void main() {
    vec3 c = texture2D(map, at).rgb * .227;
    c += (texture2D(map, at + px * 1.385).rgb + texture2D(map, at - px * 1.385).rgb) * .3162;
    c += (texture2D(map, at + px * 3.231).rgb + texture2D(map, at - px * 3.231).rgb) * .0703;
    gl_FragColor = vec4(c, 1.);
  }`;

export function createGlow(renderer, source) {
  const make = () => new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const bright = make(), near = [make(), make()], wide = [make(), make()];
  const pass = (fragmentShader) => new T.ShaderMaterial({ uniforms: { map: { value: null }, px: { value: new T.Vector2() } }, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false });
  const sift = pass(BRIGHT), blur = pass(BLUR), cam = new T.Camera();
  const sheet = new T.Mesh(new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), sift);
  sheet.frustumCulled = false;
  function run(mat, from, to, x, y) {
    sheet.material = mat; mat.uniforms.map.value = from; mat.uniforms.px.value.set(x, y);
    renderer.setRenderTarget(to); renderer.render(sheet, cam);
  }
  function size(w, h) {
    const fit = (t, k) => { const a = Math.max(1, Math.round(w / k)), b = Math.max(1, Math.round(h / k)); if (t.width !== a || t.height !== b) t.setSize(a, b); };
    fit(bright, 4); near.forEach((t) => fit(t, 8)); wide.forEach((t) => fit(t, 16));
  }
  return {
    near: near[1].texture, wide: wide[1].texture, size,
    draw(w, h) {
      size(w, h);
      run(sift, source, bright, 1 / w, 1 / h);
      run(blur, bright.texture, near[0], 1 / near[0].width, 0); run(blur, near[0].texture, near[1], 0, 1 / near[0].height);
      run(blur, near[1].texture, wide[0], 1 / wide[0].width, 0); run(blur, wide[0].texture, wide[1], 0, 1 / wide[0].height);
    }
  };
}
