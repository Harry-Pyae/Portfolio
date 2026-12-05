/*
  THE LOOKOUT BENCH: three seat slats and three back slats on two cast-iron
  frames, with faded paint. Two draw calls (wood, iron) and one 512 x 256
  canvas texture holding a strip per plank. The seat and back match the kit's
  Bench, so the seated poses fit either.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";
import { mergeGeometries } from "../vendor/three-0.186.1/addons/utils/BufferGeometryUtils.js";

const W = 512, H = 256, L = 1.8, FRAME = .66;      // FRAME: the frames' x, either side
const TILT = .151;                                  // the back leans this far
const BACK = { y: .587, z: -.19 };                  // its front face, at the bottom

// Seeded, so the wear is the same on every load.
function random(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }

function paintWood() {
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d"), r = random(137), h = H / 6;
  const tones = ["#7fa096", "#76978e", "#86a89c", "#708f87", "#7c9c92", "#6c8a83"];
  for (let i = 0; i < 6; i++) {
    const y0 = i * h;
    g.save(); g.beginPath(); g.rect(0, y0, W, h); g.clip();
    g.fillStyle = tones[i]; g.fillRect(0, y0, W, h);
    // Faded paint, worn through to bare wood along the grain.
    for (let k = 0; k < 22; k++) { g.fillStyle = `rgba(${150 + r() * 30 | 0},${118 + r() * 24 | 0},84,${.25 + r() * .4})`; g.fillRect(r() * W, y0 + r() * h, 14 + r() * 70, .8 + r() * 2.4); }
    // A plank that was replaced or joined: a tone change partway along.
    const cut = W * (.3 + r() * .4);
    g.fillStyle = r() < .5 ? "rgba(60,36,18,.16)" : "rgba(225,180,120,.12)"; g.fillRect(cut, y0, W, h);
    if (i % 2) { g.fillStyle = "rgba(35,22,12,.55)"; g.fillRect(cut, y0, 1.5, h); }
    // Grain: long, slightly wandering lines.
    for (let k = 0; k < 26; k++) {
      let y = y0 + r() * h; g.strokeStyle = r() < .65 ? `rgba(62,38,20,${.1 + r() * .22})` : `rgba(226,184,128,${.06 + r() * .14})`;
      g.lineWidth = .6 + r(); g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= W; x += 32) g.lineTo(x, y += (r() - .5) * 2.2);
      g.stroke();
    }
    for (let k = 0; k < 2; k++) {                   // knots
      const x = 30 + r() * (W - 60), y = y0 + h * (.25 + r() * .5);
      for (const [s, a] of [[7, .18], [4.5, .3], [2, .6]]) { g.fillStyle = `rgba(52,30,15,${a})`; g.beginPath(); g.ellipse(x, y, s * 1.7, s, 0, 0, 7); g.fill(); }
    }
    for (let k = 0; k < 24; k++) {                  // rain-grey patches, mostly at the ends
      const x = r() < .6 ? (r() < .5 ? r() * 90 : W - r() * 90) : r() * W, y = y0 + r() * h, s = 10 + r() * 26;
      const p = g.createRadialGradient(0, 0, 0, 0, 0, s); p.addColorStop(0, `rgba(142,137,127,${.3 + r() * .35})`); p.addColorStop(1, "rgba(138,132,120,0)");
      g.save(); g.translate(x, y); g.scale(1.9, .5); g.fillStyle = p; g.fillRect(-s, -s, s * 2, s * 2); g.restore();
    }
    for (let k = 0; k < 5; k++) {                   // cracks
      let x = r() * W, y = y0 + r() * h; g.strokeStyle = `rgba(28,17,9,${.45 + r() * .35})`; g.lineWidth = .8 + r() * .7;
      g.beginPath(); g.moveTo(x, y); for (let n = 0; n < 5; n++) g.lineTo(x += 5 + r() * 12, y += (r() - .5) * 3.4); g.stroke();
    }
    // Smooth, paler wood where people sit.
    for (const u of [-.43, .43]) {
      const x = (u / L + .5) * W, s = 62, p = g.createRadialGradient(0, 0, 0, 0, 0, s);
      p.addColorStop(0, `rgba(222,180,128,${i < 3 ? .4 : .2})`); p.addColorStop(1, "rgba(222,180,128,0)");
      g.save(); g.translate(x, y0 + h / 2); g.scale(1, .8); g.fillStyle = p; g.fillRect(-s, -s, s * 2, s * 2); g.restore();
    }
    // Bolts over the frames, with a rust run; dirt along the long edges.
    for (const u of [-FRAME, FRAME]) {
      const x = (u / L + .5) * W;
      g.fillStyle = "rgba(110,54,24,.35)"; g.fillRect(x - 2.5, y0 + h * .5, 5, h * .4);
      g.fillStyle = "#37332f"; g.beginPath(); g.arc(x, y0 + h / 2, 3.2, 0, 7); g.fill();
    }
    const e = g.createLinearGradient(0, y0, 0, y0 + h);
    e.addColorStop(0, "rgba(30,20,12,.6)"); e.addColorStop(.12, "rgba(30,20,12,0)"); e.addColorStop(.88, "rgba(30,20,12,0)"); e.addColorStop(1, "rgba(30,20,12,.6)");
    g.fillStyle = e; g.fillRect(0, y0, W, h);
    g.restore();
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// One slat: its four long faces on its own strip, its ends on the strip's first few pixels.
function slat(i, height, depth, length) {
  const b = new T.BoxGeometry(length, height, depth), uv = b.attributes.uv;
  for (let k = 0; k < uv.count; k++) {
    const end = k < 8;                              // the +x and -x faces
    uv.setXY(k, end ? .006 + uv.getX(k) * .03 : uv.getX(k), 1 - (i + .04 + (1 - uv.getY(k)) * .92) / 6);
  }
  return b;
}

export function createBench() {
  const bench = new T.Group(), r = random(53), wood = [];
  bench.name = "Bench";
  for (let k = 0; k < 3; k++) {                     // the seat: 45 cm deep, top at 51.5 cm
    const s = slat(k, .05, .138, L - r() * .014);
    s.rotateZ((r() - .5) * .006); s.rotateY((r() - .5) * .008);
    wood.push(s.translate((r() - .5) * .016, .49 - r() * .004, .153 - k * .153));
  }
  for (let k = 0; k < 3; k++) {                     // the back, leaning
    const s = slat(3 + k, .122, .042, L - r() * .014), t = .061 + k * .139;
    s.rotateZ((r() - .5) * .007); s.rotateX(-TILT);
    wood.push(s.translate((r() - .5) * .016, BACK.y + t * Math.cos(TILT) - .021 * Math.sin(TILT), BACK.z - t * Math.sin(TILT) - .021 * Math.cos(TILT)));
  }
  // The frame, side on (z, y): splayed legs with flared feet, an arch between
  // them, the seat rail, and the arm the back slats are bolted to.
  const side = [[.27, 0], [.275, .035], [.245, .1], [.2, .33], [.215, .42], [.225, .465], [-.2, .465], [-.232, .56], [-.315, .97], [-.355, .965],
    [-.285, .54], [-.25, .42], [-.235, .33], [-.285, .1], [-.315, .035], [-.31, 0], [-.21, 0], [-.205, .03], [-.17, .3], [-.12, .375], [-.04, .41], [.04, .41], [.1, .375], [.14, .3], [.165, .03], [.17, 0]];
  const shape = new T.Shape(side.map(([z, y]) => new T.Vector2(z, y))), iron = [];
  for (const x of [-FRAME, FRAME]) {
    const f = new T.ExtrudeGeometry(shape, { depth: .05, bevelEnabled: true, bevelThickness: .006, bevelSize: .006, bevelSegments: 1, curveSegments: 1 });
    iron.push(f.rotateY(-Math.PI / 2).translate(x + .025, 0, 0));
  }
  const ironGeo = mergeGeometries(iron), p = ironGeo.attributes.position, colour = new Float32Array(p.count * 3), c = new T.Color(), dark = new T.Color("#30363a"), dust = new T.Color("#6b6a66");
  for (let k = 0; k < p.count; k++) {               // black paint, scuffed and dusty towards the ground
    c.copy(dark).lerp(dust, T.MathUtils.clamp((.2 - p.getY(k)) / .2, 0, 1) * .75).toArray(colour, k * 3);
  }
  ironGeo.setAttribute("color", new T.BufferAttribute(colour, 3));
  const woodGeo = mergeGeometries(wood);
  for (const g of [...wood, ...iron]) g.dispose();
  for (const [name, geo, mat] of [["Bench wood", woodGeo, new T.MeshLambertMaterial({ map: paintWood(), color: new T.Color(1.1, 1.1, 1.1) })], ["Bench iron", ironGeo, new T.MeshLambertMaterial({ vertexColors: true })]]) {
    const m = new T.Mesh(geo, mat); m.name = name; m.castShadow = m.receiveShadow = true; bench.add(m);
  }
  return bench;
}
