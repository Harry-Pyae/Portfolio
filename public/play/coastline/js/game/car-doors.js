/*
  THE FRONT DOORS. The coachwork is one mesh, so while a door is open the
  panel behind it is not drawn (a box test in the fragment shader) and a door
  leaf on a hinge stands in for it. Shut, both leaves and the test are off.
  Nobody is in or out until the doors are open: they open, the change happens
  (then), they shut, and each one's thud falls on the frame it meets the car.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";
import { mergeGeometries } from "../vendor/three-0.186.1/addons/utils/BufferGeometryUtils.js";

const HINGE = .58, BACK = -.38, LONG = HINGE - BACK, SIDE = .852;   // metres in the car's own frame
const WIDE = 1.02, OPEN = .4, SHUT = .34, LAG = .15;
const clamp = T.MathUtils.clamp;

export function carDoors(root) {
  const coach = root.getObjectByName("Coachwork"), glass = root.getObjectByName("FrontGlass");
  if (!coach || !glass) return null;
  const open = { value: false }, paint = new T.Color("#7d9aa0"), leaves = [], toCar = new Map();
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  coach.traverse((o) => {
    if (!o.isMesh || !/Paint|Seal|Chrome|Bright/.test(o.material.name)) return;
    const m = o.material = o.material.clone();
    if (m.name === "Paint") paint.copy(m.color);
    toCar.set(o, { value: inverse.clone().multiply(o.matrixWorld) });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.doorOpen = open; sh.uniforms.toCar = toCar.get(o);
      sh.vertexShader = "uniform mat4 toCar; varying vec3 onCar;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nonCar = (toCar * vec4(transformed, 1.)).xyz;");
      sh.fragmentShader = "uniform bool doorOpen; varying vec3 onCar;\n" + sh.fragmentShader.replace("#include <color_fragment>",
        `#include <color_fragment>\nif (doorOpen && abs(onCar.x) > .72 && onCar.z > ${BACK.toFixed(3)} && onCar.z < ${HINGE.toFixed(3)} && onCar.y > .42 && onCar.y < 1.43) discard;`);
    };
    m.customProgramCacheKey = () => "car-door";
  });
  for (const side of [-1, 1]) {
    const leaf = new T.Group(); leaf.name = "Car door"; leaf.visible = false; leaf.position.set(side * SIDE, 0, HINGE); root.add(leaf);
    const parts = [], add = (x, y, z, w, h, d, color) => {
      const g = new T.BoxGeometry(w, h, d).translate(side * x, y, z), c = new T.Color(color), a = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
      g.setAttribute("color", new T.BufferAttribute(a, 3)); parts.push(g);
    }, mid = -LONG / 2;
    add(0, .695, mid, .11, .54, LONG - .01, paint);                       // the panel
    add(-.06, .69, mid, .02, .48, LONG - .06, "#24434a");                 // its card, a pocket and an armrest
    add(-.082, .54, mid, .04, .12, .52, "#1b3339");
    add(-.09, .78, mid, .06, .045, .4, "#b98a5e");
    add(.064, .84, -LONG + .13, .03, .036, .17, "#dfe6e4");               // the handle
    for (const z of [-.02, -LONG + .02]) add(-.024, 1.2, z, .034, .46, .034, "#22292d");
    add(-.024, 1.425, mid, .034, .034, LONG, "#22292d");
    leaf.add(new T.Mesh(mergeGeometries(parts), new T.MeshLambertMaterial({ vertexColors: true })),
      new T.Mesh(new T.BoxGeometry(.01, .43, LONG - .05).translate(-side * .024, 1.2, mid), new T.MeshBasicMaterial({ color: "#83a4af", transparent: true, opacity: .28, depthWrite: false })));
    leaf.children[0].castShadow = true; leaves.push(leaf);
  }
  let t = -1, hold = 0, through = null, onShut = null, thuds = 0;
  const show = (on) => { open.value = on; glass.visible = !on; for (const leaf of leaves) leaf.visible = on; };
  return {
    get busy() { return !!through; },
    swing(wait, then, shut) { t = 0; hold = wait; through = then; onShut = shut; thuds = 0; },
    // Anything that ends a walk another way: shut at once.
    drop() { t = -1; through = onShut = null; show(false); },
    frame(dt, still) {
      if (t < 0) return;
      t = still ? 99 : t + dt;
      if (through && t >= OPEN) { const go = through; through = null; go(); if (t < 0) return; t = still ? 99 : OPEN; }
      let moving = false;
      leaves.forEach((leaf, i) => {
        const lag = i * LAG, up = clamp((t - lag * .5) / (OPEN - LAG * .5), 0, 1), down = clamp((t - OPEN - hold - lag) / SHUT, 0, 1);
        leaf.rotation.y = -Math.sign(leaf.position.x) * WIDE * (1 - (1 - up) ** 3) * (1 - down ** 1.8);   // pulled open and slowing, pushed shut and gathering
        if (down < 1) moving = true; else if (thuds === i) { thuds++; if (!still) onShut?.(); }
      });
      if (moving) show(true); else { t = -1; show(false); }
    }
  };
}
