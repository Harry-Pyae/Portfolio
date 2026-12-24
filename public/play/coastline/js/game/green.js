import * as T from "../vendor/three-0.186.1/three.module.js";
import { mergeGeometries } from "../vendor/three-0.186.1/addons/utils/BufferGeometryUtils.js";

// Bandstand Green: a lawn off the meadow road with a bandstand, two food trucks
// and a playground (slide, swing, seesaw). Built in the green's own frame:
// +z runs away from the road, x along it.

const lambert = (color) => new T.MeshLambertMaterial({ color });
const box = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z);
const post = (r, h, x, y, z, n = 8) => new T.CylinderGeometry(r, r, h, n).translate(x, y + h / 2, z);
function solid(parent, parts, color) {
  const m = new T.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), lambert(color));
  m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}

function bandstand(g) {
  const at = new T.Group(); g.add(at);
  solid(at, [new T.CylinderGeometry(3.2, 3.35, .55, 8).translate(0, .275, 0), box(1.6, .18, .7, 0, .09, -3.55)], "#e9dfc8");
  const posts = [];
  for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4; posts.push(post(.07, 2.7, 3 * Math.sin(a), .55, 3 * Math.cos(a))); }
  solid(at, posts, "#f4efe2");
  const roof = solid(at, [new T.ConeGeometry(3.75, 1.5, 8).rotateY(Math.PI / 8).translate(0, 4, 0)], "#1d6c6e");
  solid(at, [new T.CylinderGeometry(3.6, 3.6, .2, 8).rotateY(Math.PI / 8).translate(0, 3.25, 0), post(.05, .5, 0, 4.7, 0)], "#f1c25a");
  roof.castShadow = true;
  // A rail round the stage, open at the steps.
  const rail = [];
  for (let i = 0; i < 8; i++) {
    if (i === 3 || i === 4) continue;
    const a = i * Math.PI / 4, b = (i + 1) * Math.PI / 4;
    const x = 2.95 * (Math.sin(a) + Math.sin(b)) / 2, z = 2.95 * (Math.cos(a) + Math.cos(b)) / 2;
    rail.push(new T.BoxGeometry(2.26, .07, .07).rotateY(Math.atan2(Math.cos(b) - Math.cos(a), -(Math.sin(b) - Math.sin(a))) + Math.PI / 2).translate(x, 1.45, z));
  }
  solid(at, rail, "#f4efe2");
  // The player: a fisherman's jumper, a guitar, and the strumming arm.
  const player = new T.Group(); player.position.set(0, .55, .6); player.rotation.y = Math.PI; at.add(player);
  solid(player, [post(.12, .5, 0, 0, 0), post(.17, .62, 0, .5, 0), new T.SphereGeometry(.14, 10, 8).translate(0, 1.27, 0)], "#2f4a63");
  solid(player, [new T.SphereGeometry(.12, 10, 8).translate(0, 1.29, .02)], "#d9a77c");
  solid(player, [new T.SphereGeometry(.13, 10, 8, 0, Math.PI * 2, 0, 1.4).translate(0, 1.33, 0)], "#c24d2c");
  solid(player, [new T.CylinderGeometry(.2, .2, .08, 14).rotateX(Math.PI / 2).translate(.05, .78, .22), box(.06, .05, .55, -.2, .9, .2).rotateZ(-.5)], "#b6793c");
  const arm = new T.Group(); arm.position.set(.16, 1.0, .05); player.add(arm);
  solid(arm, [post(.045, .38, 0, -.38, 0)], "#2f4a63");
  // Bulbs along the eaves, lit at dusk.
  const bulbs = new T.InstancedMesh(new T.SphereGeometry(.07, 6, 4), new T.MeshBasicMaterial({ color: "#ffd98a" }), 16);
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; bulbs.setMatrixAt(i, new T.Matrix4().makeTranslation(3.5 * Math.sin(a), 3.1, 3.5 * Math.cos(a))); }
  bulbs.visible = false; at.add(bulbs);
  return { at, arm, bulbs };
}

function truck(g, x, z, body, trim, word) {
  const t = new T.Group(); t.position.set(x, 0, z); g.add(t);
  // Hatch on local -x, towards the path.
  solid(t, [box(2.1, 1.9, 4.4, 0, 1.35, 0), box(2.05, .9, 1.1, 0, .85, 2.7)], body);
  solid(t, [box(2.12, .26, 4.42, 0, .55, 0), box(.05, .12, 3.0, -1.08, 1.0, -.2)], trim);
  solid(t, [box(.06, .9, 2.6, -1.04, 1.8, -.2)], "#3a2c22");
  solid(t, [box(.6, .05, 2.9, -1.33, 2.5, -.2).rotateZ(.22)], trim);
  solid(t, [box(.4, .06, 2.7, -1.25, 1.22, -.2)], "#e9dfc8");
  const wheels = [];
  for (const wz of [-1.4, 1.9]) for (const wx of [-1, 1]) wheels.push(new T.CylinderGeometry(.36, .36, .22, 12).rotateZ(Math.PI / 2).translate(wx, .36, wz));
  solid(t, wheels, "#222");
  const canvas = document.createElement("canvas"); canvas.width = 256; canvas.height = 64;
  const c = canvas.getContext("2d"); c.fillStyle = trim; c.fillRect(0, 0, 256, 64);
  c.fillStyle = "#fff6de"; c.font = "bold 40px sans-serif"; c.textAlign = "center"; c.fillText(word, 128, 46);
  const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace;
  const sign = new T.Mesh(new T.PlaneGeometry(2.2, .55), new T.MeshBasicMaterial({ map, side: T.DoubleSide }));
  sign.position.set(-.2, 2.6, -.2); sign.rotation.y = -Math.PI / 2; t.add(sign);
  return t;
}

function slide(g, x, z, yaw) {
  const s = new T.Group(); s.position.set(x, 0, z); s.rotation.y = yaw; g.add(s);
  // Ladder up the back (-z) on two stringers, a deck at 1.6 m, the chute down to +z.
  const steel = [post(.05, 1.75, -.38, 0, -.5), post(.05, 1.75, .38, 0, -.5), post(.05, 1.6, -.38, 0, .25), post(.05, 1.6, .38, 0, .25)];
  for (const side of [-.33, .33]) steel.push(new T.BoxGeometry(.06, 1.9, .08).rotateX(-.42).translate(side, .82, -1.05));
  solid(s, steel, "#c9d2d4");
  const steps = []; for (let i = 0; i < 5; i++) steps.push(box(.62, .05, .2, 0, .3 + i * .3, -1.4 + i * .14));
  solid(s, steps, "#3f6f8c");
  solid(s, [box(.9, .08, .9, 0, 1.62, -.12)], "#3f6f8c");
  const chute = new T.Group(); chute.position.set(0, 1.62, .33); chute.rotation.x = .5; s.add(chute);
  solid(chute, [box(.6, .05, 3.1, 0, 0, 1.55), box(.05, .16, 3.1, -.3, .08, 1.55), box(.05, .16, 3.1, .3, .08, 1.55)], "#e2632f");
  return s;
}

function seesaw(g, x, z, yaw) {
  const s = new T.Group(); s.position.set(x, 0, z); s.rotation.y = yaw; g.add(s);
  solid(s, [box(.25, .45, .5, 0, .225, 0)], "#3f6f8c");
  const pivot = new T.Group(); pivot.position.y = .5; s.add(pivot);
  solid(pivot, [box(3.2, .07, .3, 0, 0, 0)], "#e2a93a");
  solid(pivot, [post(.025, .32, -1.2, .03, 0), post(.025, .32, 1.2, .03, 0), box(.04, .04, .32, -1.2, .35, 0), box(.04, .04, .32, 1.2, .35, 0)], "#c9d2d4");
  return { s, pivot };
}

// frame: { group, toWorld(x, z) -> {x, z}, yaw (world yaw of the green's +z) }
export function makeGreen(world, frame, obstacle, makeSwing) {
  const { group: g, toWorld, yaw } = frame;
  world.add(g);
  const band = bandstand(g); band.at.position.set(0, 0, 36);
  const trucks = [truck(g, 8.2, 18, "#f4efe2", "#1d6c6e", "Cones"), truck(g, 8.2, 26, "#e9c46a", "#b8442a", "Chowder")];
  const chute = slide(g, -8.5, 19, Math.PI);
  const saw = seesaw(g, -6, 26.5, -Math.PI / 2);
  const swingAt = toWorld(-8.5, 32.5);
  const swing = makeSwing(world, { ...swingAt, y: 0 }, yaw + Math.PI / 2);
  // What the car (and the walkers) go round.
  const avoid = [];
  const keep = (lx, lz, w, d, r) => { const p = toWorld(lx, lz); obstacle(p.x, p.z, r); avoid.push({ x: p.x, z: p.z, w, d, yaw }); };
  keep(0, 36, 3.6, 3.6, 3.4); keep(8.2, 18, 1.5, 3.6, 2.4); keep(8.2, 26, 1.5, 3.6, 2.4); keep(-8.5, 17.6, .8, 2.6, 1.2);
  const sawAt = toWorld(-6, 26.5);
  const seat = { ...sawAt, yaw: yaw - Math.PI / 2, label: "Ride the seesaw",
    // Astride the plank and rigid with it, both hands on the handle. At the low end the feet take the
    // ground and the knees fold; at the top the legs hang.
    ride(i) {
      const s = i ? 1 : -1, c = Math.cos(tip), n = Math.sin(tip), along = s * 1.35 * c + .43 * n, y = .5 + s * 1.35 * n - .43 * c;
      const hips = y + .6 * c, raise = Math.asin(T.MathUtils.clamp((.46 - hips) / .4, -.6, .85)), tilt = s * tip;
      return { x: sawAt.x + Math.cos(this.yaw) * along, z: sawAt.z - Math.sin(this.yaw) * along, y, yaw: this.yaw - s * Math.PI / 2, tilt,
        legs: [-Math.PI / 2 - raise - tilt, Math.PI / 2 + raise, .42], hands: [[.13, .8, .19], [-.13, .8, .19]] };
    } };
  let sawT = 0, rock = 0, tip = .2, run = -1;
  // The slide: the driver goes down it while the passenger stands at the foot; then both are on their feet.
  const sit = toWorld(-8.5, 21.6), chuteAt = (l) => ({ d: .33 + l * Math.cos(.5), y: 1.65 - l * Math.sin(.5) });
  const slideSeat = { ...sit, yaw: yaw + Math.PI, label: "Go down the slide", follow: true, angle: 2.1, pitch: .24, over: () => run > 3.1,
    ride(i, still) {
      const t = still ? 3 : Math.max(0, run);
      if (!i) { const p = toWorld(-9.75, 15.1); return { ...p, y: .04, yaw: yaw + .9, up: true }; }
      const l = .15 + 2.95 * T.MathUtils.smoothstep(t, .5, 2), at = chuteAt(l), flat = T.MathUtils.smoothstep(l, 2.5, 3.1), p = toWorld(-8.5, 19 - at.d);
      return { ...p, y: at.y + .1 - .6, yaw: yaw + Math.PI, legs: [-Math.PI / 2 + .5 * (1 - flat), .1], hands: t < .5 ? [[.3, .72, .1], [-.3, .72, .1]] : null };
    } };
  const actions = [
    { ...toWorld(6.4, 18), r: 2.2, label: () => "Buy two cones", run: () => "Two cones, sea salt and honey." },
    { ...toWorld(6.4, 26), r: 2.2, label: () => "Buy chowder", run: () => "Chowder in paper cups, still steaming." },
    { ...toWorld(0, 31.6), r: 2.6, label: () => "Ask for a song", run: () => { band.encore = 8; return "A slow one about the tide."; } },
  ];
  band.encore = 0;
  return {
    swing, seat, slide: slideSeat, actions, avoid,
    sliding(on) { run = on ? 0 : -1; },
    riding: false,
    step(dt, car, still) {
      swing.step(dt, still);
      band.bulbs.visible = car.mix > .35;
      if (run >= 0) run += dt;
      sawT += still ? 0 : dt;
      band.encore = Math.max(0, band.encore - dt);
      band.arm.rotation.x = still ? 0 : -.5 + Math.sin(sawT * (band.encore ? 12 : 7)) * .28;
      // At rest the seesaw sits with one end down; ridden, it rocks.
      rock = still ? 0 : T.MathUtils.damp(rock, this.riding ? 1 : 0, 2, dt);
      tip = (1 - rock) * .2 + rock * .24 * Math.sin(sawT * 1.7);
      saw.pivot.rotation.z = tip;
    },
  };
}
