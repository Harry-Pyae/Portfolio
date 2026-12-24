import { picnicShelter } from "./picnic-shelter.js";
import { makePip, trailDog } from "./pip.js";
import * as T from "../vendor/three-0.186.1/three.module.js";
import {createBench} from "./bench.js";
import { parking } from "./city-streets.js";
import { dress } from "./wardrobe.js";

/*
  THE CLIFF LOOKOUT. A terrace cut into the headland's south shoulder, 15 m
  above the coast road, reached by a footpath from two parking stalls on the
  road's land side (its right). From the bench: the sea and the setting sun
  to the south-east, Harbor Town, its bridge and the Tower to the south.
  World coordinates; the root is not rotated, so local = world - TOP.
  On foot, the two travellers (the driver and the passenger) and Biscuit
  the dog walk, sit, picnic and play; everything is procedural posing of
  the same kit figures that ride in the car.
*/
export const overlookStation = 1875;
export const overlookBay = {start: overlookStation - parking.stall, end: overlookStation + parking.stall, side: 1};
// Where the sun sets (world heading, atan2(x, z)): over the water, just
// left of the town. game.js arcs the sun and moon around it.
export const SUNSET_YAW = .85;
const TOP = {x: -388, z: 1080, h: 15, r: 12.5, blend: 9};
// The footpath up from the stalls (x, z, height), climbing round the west side.
const TRAIL = [[-347, 1098.5, 0], [-355, 1103, 0], [-362, 1107, 1.6], [-377, 1105, 6], [-398, 1103, 10.5], [-401, 1090, 14], [-394, 1084, 15]];
const BENCH = {x: 3, z: 7.4, yaw: .3};
const LAWN = {x: -4.6, z: 2.8, r: 3.4, yaw: -.12};
const RAIL_R = 11.7, RAIL_GAP = [-1.12, -.62]; // the path comes in from the south-west
const CITY_YAW = -.45;                         // the Tower, seen from the terrace
const clamp = T.MathUtils.clamp;
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const dogLabels = {sniff: "Sniffing", paw: "Giving paw", sit: "Sitting", bow: "Play bow", lie: "Lying down", woof: "Woof!", fetch:"Fetching"};
// Two figures from the kit: "Player" (the driver) and "Buddy" (the passenger).
const COATS = ["#d9a441", "#2f6f73", "#7a4a63", "#e8e0cf", "#3a4f7a"]; let coat = 0;
const DRIVER = "Player", PASSENGER = "Buddy";

function nearTrail(x, z, ox = 0, oz = 0) {
  let best = {d: Infinity, h: 0, x: 0, z: 0, t: 0};
  for (let i = 0; i < TRAIL.length - 1; i++) {
    const [ax, az, ah] = TRAIL[i], [bx, bz, bh] = TRAIL[i + 1];
    const dx = bx - ax, dz = bz - az, t = clamp(((x + ox - ax) * dx + (z + oz - az) * dz) / (dx * dx + dz * dz), 0, 1);
    const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x + ox - px, z + oz - pz);
    if (d < best.d) best = {d, h: ah + (bh - ah) * t, x: px - ox, z: pz - oz, t: i + t};
  }
  return best;
}
// The headland's shape here: the path's cutting, then the terrace. land.js
// calls this for every grid point, so the walkers stand on the drawn mesh.
export function overlookGround(x, z, h) {
  const tr = nearTrail(x, z);
  if (tr.d < 7) h += (tr.h - h) * smooth(6.5, 1.8, tr.d);
  const d = Math.hypot(x - TOP.x, z - TOP.z);
  if (d < TOP.r + TOP.blend) h += (TOP.h - h) * smooth(TOP.r + TOP.blend, TOP.r, d);
  return h;
}
// Keep pines, rocks and shrubs off the terrace and the path.
export function overlookClear(x, z, margin = 3) {
  return Math.hypot(x - TOP.x, z - TOP.z) < TOP.r + margin || nearTrail(x, z).d < 2 + margin;
}

// Reuse the kit's heads, hair, torsos, articulated arms and wardrobe. The
// car's trousers include baked seated legs; outside, hip and knee joints
// let the same people stand, sit on the bench or sit on the ground. A spine
// joint at the pelvis lets the upper body lean, laugh and bend to the dog.
function companion(name, kitPart, joint, mesh, box, limb) {
  const model = kitPart(name + "Drive"), root = new T.Group(), hips = joint(root, 0, 0, 0), spine = joint(hips, 0, 0, 0);
  const cloth = name === PASSENGER ? "JeansBuddy" : "SkirtPlayer", materials = {};
  model.traverse(o => {
    if (!o.isMesh) return;
    materials[o.material.name] = o.material;
    if (o.material.name === cloth || o.material.name === "Shoe") o.visible = false;
  });
  model.position.set(-.38, -.6, .34); spine.add(model);
  mesh(hips, limb, materials[cloth], 0, 0, 0, .35, .17, .24);
  const part = n => model.getObjectByName(name + "Drive" + n);
  const head = part("Head"), legs = [], arms = [];
  const headBase = head ? head.rotation.clone() : null;
  for (const [i, side] of ["L", "R"].entries()) {
    const hip = joint(hips, i ? -.095 : .095, 0, 0), knee = joint(hip, 0, -.40, 0);
    mesh(hip, limb, materials[cloth], 0, -.20, 0, .16, .4, .17);
    mesh(knee, limb, materials[cloth], 0, -.19, 0, .13, .38, .14);
    const ankle = joint(knee, 0, -.38, 0);
    mesh(ankle, box, materials.Shoe, 0, -.036, .042, .122, .073, .21);
    legs.push({hip, knee, ankle});
    const shoulder = part("Shoulder" + side), elbow = part("Elbow" + side);
    arms.push({shoulder, elbow, z0: shoulder.rotation.z, sx: 0, sz: 0, ex: 0});
  }
  const look = {x: 0, y: 0, z: 0}, lean = {x: 0, z: 0};
  // Legs: stand (stride phase), or seat the pelvis at seat metres (world)
  // with each sole at foot metres, reach metres ahead. k is the figure's
  // scale, so a shorter person sits on the same bench.
  function legsPose(mode, phase, k, bounce, reach) {
    const walking = mode === "walk", bench = mode === "bench";
    const seat = bench ? .60 : .21, foot = bench ? .084 : .127;
    hips.position.y = walking ? .855 + (1 - Math.cos(phase * 2)) * .012 + bounce : seat / k;
    for (let i = 0; i < 2; i++) {
      const stride = Math.sin(phase + i * Math.PI), {hip, knee, ankle} = legs[i];
      hip.rotation.z = ankle.rotation.z = 0;
      if (walking && (phase || !bounce)) {
        // The passenger takes long, loose steps; the driver's are shorter and quicker.
        const own = name === PASSENGER ? [.43, .42] : [.33, .56];
        hip.rotation.x = -own[0] * stride; knee.rotation.x = own[1] * Math.max(0, -stride);
      } else if (walking) {
        // Standing with a bob: both knees bend together, the hips sink, the soles stay where they are
        // (one leg forward and one back read as feet rubbing on the ground).
        hips.position.y = .855 - bounce;
        knee.rotation.x = Math.acos(clamp(((.78 - bounce) ** 2 - .40 ** 2 - .38 ** 2) / (2 * .40 * .38), -1, 1));
        hip.rotation.x = -Math.atan2(.38 * Math.sin(knee.rotation.x), .40 + .38 * Math.cos(knee.rotation.x));
      } else {
        // Plant each sole on its surface with two-bone IK.
        const drop = (seat - foot) / k, r = Math.min(reach[i] / k, Math.sqrt(Math.max(0, .775 ** 2 - drop * drop)));
        knee.rotation.x = Math.acos(clamp((drop * drop + r * r - .40 ** 2 - .38 ** 2) / (2 * .40 * .38), -1, 1));
        hip.rotation.x = -Math.atan2(r, drop) - Math.atan2(.38 * Math.sin(knee.rotation.x), .40 + .38 * Math.cos(knee.rotation.x));
      }
      ankle.rotation.x = -(hip.rotation.x + knee.rotation.x);
    }
  }
  // Arms, head and spine ease to their targets (b = blend this frame).
  function upper(target, b) {
    for (const [i, a] of arms.entries()) {
      a.sx += (target.arms[i][0] - a.sx) * b; a.sz += (target.arms[i][1] - a.sz) * b; a.ex += (target.arms[i][2] - a.ex) * b;
      a.shoulder.rotation.x = a.sx; a.shoulder.rotation.z = a.z0 + (i ? -a.sz : a.sz); a.elbow.rotation.x = a.ex;
    }
    for (const k of ["x", "y", "z"]) look[k] += (target.head[k] - look[k]) * b;
    lean.x += (target.lean.x - lean.x) * b; lean.z += (target.lean.z - lean.z) * b;
    spine.rotation.set(lean.x, 0, lean.z);
    if (head) head.rotation.set(headBase.x + look.x, headBase.y + look.y, headBase.z + look.z);
  }
  // A hand that holds on to something: the arm is found by small steps from the last answer, down the
  // rig's own joints, near the pose it had. at is in the figure's own space, feet at the origin.
  const PALM = new T.Vector3(0, -.33, .02), LOW = [-2.2, -.5, -2.6], HIGH = [.5, 1.5, 0], want = new T.Vector3(), got = new T.Vector3();
  function grip(i, at, arm) {
    const a = arms[i], X = a.held || (a.held = [-.6, .1, -1]);
    root.updateMatrixWorld(true); root.localToWorld(want.set(...at));
    const miss = () => {
      a.shoulder.rotation.x = X[0]; a.shoulder.rotation.z = a.z0 + (i ? -X[1] : X[1]); a.elbow.rotation.x = X[2];
      a.shoulder.updateMatrixWorld(true);
      return a.elbow.localToWorld(got.copy(PALM)).distanceToSquared(want) + .004 * (X[1] * X[1] + (X[2] + .7) ** 2);
    };
    let best = miss();
    for (const step of [.3, .1, .03]) for (let pass = 0; pass < 3; pass++) for (let q = 0; q < 3; q++) for (const s of [step, -step]) {
      const was = X[q]; X[q] = clamp(was + s, LOW[q], HIGH[q]);
      const e = miss(); if (e < best) best = e; else X[q] = was;
    }
    arm[0] = X[0]; arm[1] = X[1]; arm[2] = X[2];
    miss(); a.off = got.distanceTo(want);   // how far short the hand is, for the tests
  }
  return {root, hips, legsPose, grip, upper, legs, arms, cloth: materials, head, hand: arms[1].elbow, name, act: "idle", actT: 0, actDur: 2, gaze: 0, yaw: 0};
}

// A gesture is a target for both arms ([forward, outward, elbow] each, the
// left arm first), the head (x down, y turn, z tilt) and the spine (x
// forward, z sideways). rest is the mode's arms; s the gesture's clock.
function gesture(p, act, mode, s, toPartner, toDog, dogSide, still) {
  const w = still ? 0 : 1, sin = (f, o = 0) => Math.sin(s * f + o) * w;
  const rest = mode === "bench" ? [-.19, 0, -1.10] : mode === "picnic" ? [-.42, 0, -1.20] : [.05, .04, -.18];
  const g = {arms: [[...rest], [...rest]], head: {x: .02, y: 0, z: 0}, lean: {x: 0, z: 0}, bounce: 0, jiggle: 0};
  const turn = (yaw, k = 1) => { g.head.y = clamp(yaw, -1.05, 1.05) * k; };
  const side = Math.sign(toPartner) || 1;
  switch (act) {
    case "talk": {
      const hand = toPartner > 0 ? 0 : 1;   // the hand nearer the partner talks
      g.arms[hand] = [rest[0] - .38 + .16 * sin(3.1), .16 + .08 * sin(2.3), -1.25 + .28 * sin(4.3, 1)];
      turn(toPartner); g.head.x = .04 + .05 * sin(5.2); g.head.z = .05 * sin(1.7);
      break;
    }
    case "listen":
      turn(toPartner); g.head.x = .06 + .04 * Math.max(0, sin(2.6)); g.head.z = -side * .1;
      break;
    case "point": {
      const hand = CITY_YAW - p.yaw > 0 ? 0 : 1;
      g.arms[hand] = [-1.38, .22, -.1];
      turn(Math.atan2(Math.sin(CITY_YAW - p.yaw), Math.cos(CITY_YAW - p.yaw)), .8); g.head.x = -.05;
      g.lean.x = -.04;
      break;
    }
    case "shy":
      g.arms = [[-.32, -.22, -1.38], [-.32, -.22, -1.38]];
      turn(toPartner, .35 + .15 * sin(.9)); g.head.x = .2; g.head.z = side * .2;
      g.lean.x = .06; g.jiggle = .03 * w; g.lean.z += .025 * sin(1.3);   // a slow sway from foot to foot
      break;
    case "laugh":
      g.arms[1] = [-.95, -.18, -2.0];
      turn(toPartner, .6); g.head.x = -.12 + .04 * sin(15); g.lean.x = -.07 + .03 * sin(15);
      break;
    case "lean":
      turn(toPartner, .55); g.head.z = -side * .3; g.head.x = .08;
      g.lean.z = -side * (mode === "walk" ? .05 : .15);
      g.arms[side > 0 ? 0 : 1] = [rest[0] - .1, -.12, rest[2]];
      break;
    case "excited":
      turn(toPartner, .8); g.head.x = -.04 + .04 * sin(7); g.jiggle = .045 * w;
      g.bounce = .02 * Math.abs(sin(4)); g.arms = [[rest[0] - .2 + .12 * sin(8), .12, rest[2] - .3], [rest[0] - .2 + .12 * sin(8, 1), .12, rest[2] - .3]];
      break;
    case "pet": {
      const hand = dogSide > 0 ? 0 : 1;
      g.arms[hand] = [mode === "walk" ? -.62 + .12 * sin(5) : -.92 + .14 * sin(5), .28, -.32];
      g.lean.x = mode === "walk" ? .42 : .26; g.lean.z = -Math.sign(dogSide) * .1;
      turn(toDog); g.head.x = .45;
      break;
    }
    // A hand from the table to the mouth and back; a drink takes the other hand and tips the head.
    case "eat": case "drink": {
      const sip = act === "drink", k = w * (.5 - .5 * Math.cos(p.actT * 2.42)), hand = sip ? 0 : 1, a = g.arms[hand];
      a[0] += (-.98 - a[0]) * k; a[1] += (-.2 - a[1]) * k; a[2] += (-1.98 - a[2]) * k;
      turn(toPartner, .25); g.head.x = sip ? .04 - .16 * k : .16 - .08 * k; g.lean.x = .05;
      break;
    }
    default: // idle: breathe, glance about, sometimes at each other
      turn(p.gaze ? toPartner : p.glance, .6); g.head.x = .03 + .015 * sin(1.6); g.head.z = .04 * sin(.5, p.yaw);
      g.lean.x = .01 * sin(1.6);
  }
  return g;
}

export function createOverlook(world, path, kitPart, obstacle, ground = () => 0, rocks = null) {
  const root = new T.Group();
  root.position.set(TOP.x, TOP.h, TOP.z); world.add(root);
  let place = null, seat = BENCH, lawn = LAWN;
  const localGround = (x, z) => place ? place.roam && floor && !place.onPath(x, z) ? floor(x, z) : place.height(x,z) : ground(x + TOP.x, z + TOP.z) - TOP.h;
  const party = new T.Group(), box = new T.BoxGeometry(), limb = new T.CylinderGeometry(.46, .52, 1, 8);
  root.add(party); party.visible = false;
  const colours = new Map();
  function mat(hex) {
    if (!colours.has(hex)) colours.set(hex, new T.MeshLambertMaterial({color: hex}));
    return colours.get(hex);
  }
  function joint(parent, x, y, z) {
    const o = new T.Group(); o.position.set(x, y, z); parent.add(o); return o;
  }
  function mesh(parent, geometry, material, x, y, z, w, h, d) {
    const o = new T.Mesh(geometry, material); o.position.set(x, y, z); o.scale.set(w, h, d);
    o.castShadow = o.receiveShadow = true; parent.add(o); return o;
  }
  const at = new T.Vector3();
  function solid(x, z, r) { at.set(x, 0, z); root.localToWorld(at); obstacle(at.x, at.z, r); }

  // The bench at the terrace's south-east rim, turned to the sunset with the town on the right.
  const bench = createBench(); bench.position.set(BENCH.x, 0, BENCH.z); bench.rotation.y = BENCH.yaw; root.add(bench);
  solid(BENCH.x, BENCH.z, .95);
  const lamp = kitPart("LampPost"); lamp.position.set(7.4, 0, 2.6); root.add(lamp); solid(7.4, 2.6, .2);
  // A low timber rail round the rim, open where the path arrives.
  {
    const posts = [], rails = [], m = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
    let prev = null;
    for (let a = -2.35; a <= 2.36; a += .26) {
      if (a > RAIL_GAP[0] && a < RAIL_GAP[1]) { prev = null; continue; }
      const x = Math.sin(a) * RAIL_R, z = Math.cos(a) * RAIL_R, y = localGround(x, z);
      posts.push(m.clone().compose(at.set(x, y + .42, z), q.identity(), new T.Vector3(.11, .84, .11)));
      if (prev) {
        const mx = (x + prev[0]) / 2, mz = (z + prev[1]) / 2, len = Math.hypot(x - prev[0], z - prev[1]);
        q.setFromAxisAngle(up, Math.atan2(x - prev[0], z - prev[1]));
        rails.push(m.clone().compose(at.set(mx, (y + prev[2]) / 2 + .78, mz), q, new T.Vector3(.07, .07, len + .06)));
      }
      prev = [x, z, y];
    }
    for (const [list, hex] of [[posts, "#6a5644"], [rails, "#7b6550"]]) {
      const im = new T.InstancedMesh(box, mat(hex), list.length);
      list.forEach((matrix, i) => im.setMatrixAt(i, matrix)); im.castShadow = true; root.add(im);
    }
  }
  // The footpath: a worn strip that follows the cut in the hill.
  {
    const pos = [], ix = [], P = [];
    for (let i = 0; i < TRAIL.length - 1; i++) {
      const [ax, az] = TRAIL[i], [bx, bz] = TRAIL[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / .4);
      for (let j = 0; j < n; j++) P.push([ax + (bx - ax) * j / n, az + (bz - az) * j / n]);
    }
    P.push(TRAIL.at(-1));
    P.forEach(([x, z], i) => {
      const [nx, nz] = P[Math.min(i + 1, P.length - 1)], [px, pz] = P[Math.max(i - 1, 0)];
      const tx = nx - px, tz = nz - pz, l = Math.hypot(tx, tz) || 1, w = i > P.length - 12 ? .8 : 1.05;
      // Six points across, so it lies on every fold of the hill instead of bridging them.
      for (let k = 0; k < 6; k++) {
        const s = k / 2.5 - 1, vx = x + s * tz / l * w, vz = z - s * tx / l * w;
        pos.push(vx - TOP.x, ground(vx, vz) - TOP.h + .05, vz - TOP.z);
        if (i && k) { const q = 6 * i + k, p = q - 6; ix.push(p - 1, p, q - 1, p, q, q - 1); }
      }
    });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
    const strip = new T.Mesh(g, new T.MeshLambertMaterial({color: "#a39570", side: T.DoubleSide})); strip.receiveShadow = true; strip.name = "Lookout path"; root.add(strip);
    // Follow the trail grade with low slate treads and a broken line of
    // sea grass. Keep the lawn opening clear beside the shelter.
    if (rocks) {
      const treads=[], edging=[], grass=[];
      function place(list,x,z,angle,width,height,depth,base) {
        const up = new T.Vector3(ground(x-.3,z)-ground(x+.3,z),.6,ground(x,z-.3)-ground(x,z+.3)).normalize();
        const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),up);
        q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),angle));
        list.push(new T.Matrix4().compose(new T.Vector3(x-TOP.x,ground(x,z)-TOP.h+base,z-TOP.z),q,
          new T.Vector3(width,height,depth)));
      }
      for (let i=3;i<P.length/2-3;i++) {
        const [x,z]=P[2*i], [nx,nz]=P[2*i+1], a=Math.atan2(nx-x,nz-z);
        const side=i%2 ? -1 : 1;
        place(treads,x+.17*side*Math.cos(a),z-.17*side*Math.sin(a),a+Math.sin(i)*.19,.52,.123,.39,.022);
        if (i%3) continue;
        const ex=x+side*Math.cos(a), ez=z-side*Math.sin(a);
        place(edging,ex,ez,i,.31,.24,.24,0);
        place(grass,ex+.13,ez+.14,i,.16,.28,.15,.09);
      }
      for (let i=2;i<26;i++) {
        const angle=i*Math.PI/14;
        const x=TOP.x+LAWN.x+(LAWN.r+.13)*Math.cos(angle);
        const z=TOP.z+LAWN.z+(LAWN.r*.8+.15)*Math.sin(angle);
        place(edging,x,z,angle,.24,.19,.19,.01);
        if(i%2) place(grass,x+.19,z-.14,i,.11,.2,.1,.08);
      }
      function batch(list,geometry,material) {
        const im=new T.InstancedMesh(geometry,material,list.length);
        list.forEach((m,i)=>im.setMatrixAt(i,m));
        im.receiveShadow=true; root.add(im);
      }
      batch(treads,rocks.shapes[2].geometry,rocks.material);
      batch(edging,rocks.shapes[1].geometry,rocks.material);
      batch(grass,new T.ConeGeometry(.52,1,5),mat("#799969"));
    }
  }
  // Signs on the coast road, 25 m either side of the stalls.
  const signCanvas = document.createElement("canvas"); signCanvas.width = 128; signCanvas.height = 48;
  const c = signCanvas.getContext("2d"); c.fillStyle = "#6b3a2a"; c.fillRect(0, 0, 128, 48);
  c.strokeStyle = "#efdcc0"; c.strokeRect(3, 3, 122, 42); c.textAlign = "center"; c.fillStyle = "#fff4e2";
  c.font = "bold 14px sans-serif"; c.fillText("Cliff lookout", 64, 20); c.font = "bold 15px sans-serif"; c.fillText("P  ·  25 m", 64, 39);
  const map = new T.CanvasTexture(signCanvas); map.colorSpace = T.SRGBColorSpace;
  for (const dir of [-1, 1]) {
    const station = overlookStation + dir * 25, q = path.point(station, 8.6);
    const board = new T.Mesh(new T.PlaneGeometry(3.2, 1.2), new T.MeshBasicMaterial({map}));
    board.position.set(q.x, 2.15, q.z); board.rotation.y = Math.atan2(q.tx, q.tz) + (dir < 0 ? Math.PI : 0); world.add(board);
    mesh(world, box, mat("#655b4c"), q.x, .82, q.z, .10, 1.65, .10); obstacle(q.x, q.z, .14);
  }
  // Short grass where a blanket can be spread, and the basket waiting on it.
  const grass = mesh(root, new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2), mat("#a1a768"), LAWN.x, .03, LAWN.z, LAWN.r, 1, LAWN.r * .8);
  grass.castShadow = false; grass.rotation.y = LAWN.yaw;
  const shelter = picnicShelter(root, LAWN, localGround, solid, "Lookout shelter", "#508782");
  const {postFeet, eaveLights} = shelter;
  // The spread: a 3.2 x 2.6 m blanket. The two travellers sit on the back half;
  // the food is laid out on the front half, beyond their feet.
  const picnic = joint(party, 0, 0, 0); picnic.visible = false;
  const cloth = mat("#3f6f8a"), stripe = mat("#f0e2c4");
  mesh(picnic, box, cloth, 0, .025, 0, 3.2, .035, 2.6);
  for (const x of [-1.42, -1.32, 1.32, 1.42]) mesh(picnic, box, stripe, x, .047, 0, .04, .012, 2.6);
  for (const z of [-1.1, 1.1]) mesh(picnic, box, stripe, 0, .052, z, 3.2, .012, .06);
  const disc = new T.CylinderGeometry(.5, .5, 1, 16), ball = new T.SphereGeometry(.5, 8, 6);
  mesh(picnic, disc, mat("#f4efe6"), -.25, .06, .78, .42, .02, .42);                      // plate
  for (const [x, z] of [[-.33, .72], [-.2, .84], [-.16, .7]]) mesh(picnic, box, mat("#e8c98a"), x, .09, z, .12, .05, .09);
  mesh(picnic, disc, mat("#e9e1cf"), .32, .07, .86, .26, .08, .26);                      // fruit bowl
  for (const [x, z] of [[.28, .84], [.36, .9], [.33, .8], [.39, .84]]) mesh(picnic, ball, mat("#c8323a"), x, .12, z, .06, .06, .06);
  mesh(picnic, limb, mat("#527769"), .78, .2, .62, .12, .32, .12);                        // bottle
  for (const x of [.62, .95]) mesh(picnic, limb, stripe, x, .09, .86, .1, .1, .1);         // cups
  const basket = joint(picnic, -1.05, 0, .82);
  mesh(basket, box, mat("#bc904f"), 0, .17, 0, .43, .27, .32);
  for (const x of [-.14, .14]) mesh(basket, box, mat("#715036"), x, .36, 0, .035, .19, .04);
  mesh(basket, box, mat("#715036"), 0, .45, 0, .31, .034, .04);
  const waitingBasket = basket.clone(); waitingBasket.position.set(LAWN.x - 2.2, 0, LAWN.z + 1.6); root.add(waitingBasket);
  // "Woof!" over the dog's head when it barks.
  const woofCanvas = document.createElement("canvas"); woofCanvas.width = 128; woofCanvas.height = 64;
  const w2 = woofCanvas.getContext("2d"); w2.fillStyle = "#fff8ea"; w2.beginPath(); w2.roundRect(6, 8, 116, 44, 20); w2.fill();
  w2.fillStyle = "#5b3a26"; w2.font = "bold 28px sans-serif"; w2.textAlign = "center"; w2.fillText("Woof!", 64, 41);
  const woofMap = new T.CanvasTexture(woofCanvas); woofMap.colorSpace = T.SRGBColorSpace;
  const woof = new T.Sprite(new T.SpriteMaterial({map: woofMap, transparent: true, depthWrite: false}));
  woof.scale.set(.6, .3, 1); woof.visible = false; woof.raycast = () => {}; party.add(woof);

  const LEAD = 2.3, ears = [];
  const stick = mesh(party,limb,mat("#8c502d"),0,0,0,.045,.46,.045);
  stick.visible=false; stick.rotation.z=Math.PI/2;
  let pip;
  let people, lead = DRIVER, dog, dogNeck, tail, leash, mode = "", visit, night = 0;
  const paws = [];
  const carDoor = new T.Vector3(), destination = new T.Vector3();
  const focus = new T.Vector3(), eye = new T.Vector3(), hand = new T.Vector3(), collar = new T.Vector3();
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  function ensureParty() {
    if (people) return;
    people = [PASSENGER, DRIVER].map(n => companion(n, kitPart, joint, mesh, box, limb));
    // The driver is drawn a little shorter than the passenger (61:68):
    // measure both standing, then scale the driver to match.
    const size = new T.Vector3(), bb = new T.Box3();
    const tall = people.map(p => { p.legsPose("walk", 0, 1, 0, [0, 0]); p.root.updateMatrixWorld(true); return bb.setFromObject(p.root).getSize(size).y; });
    people[0].k = 1; people[1].k = (61 / 68) * tall[0] / tall[1];
    people[1].root.scale.setScalar(people[1].k);
    // Their real faces, bodies and clothes (wardrobe.js); without them the plain pair still walks.
    for (const [i, p] of people.entries()) { const face = p.head && faceOf?.(p.name); if (face) dress(p, face, i === 1); }
    // From here on the second of the two is whoever the player walks as.
    if (lead !== DRIVER) people.reverse();
    dog = kitPart("Dog"); dog.scale.setScalar(1.05); dog.rotation.order = "YXZ";
    // The lap model has two baked front paws. Give the outdoor dog a level
    // back and four grounded legs; keep its own face, ears and fur materials.
    const lap = dog.getObjectByName("DogBody"), fur = {};
    lap.traverse(o => { if (o.isMesh) fur[o.material.name] = o.material; });
    lap.visible = false;
    const oval = new T.SphereGeometry(.5, 9, 6);
    mesh(dog, oval, fur.Fur, 0, .22, -.035, .235, .225, .42);
    tail = mesh(dog, oval, fur.FurDark, 0, .28, -.24, .065, .075, .16); tail.rotation.x = .42;
    for (const z of [.09, -.17]) for (const x of [-.07, .07]) {
      const leg = joint(dog, x, .19, z);
      const shin = mesh(leg, limb, fur.Fur, 0, -.079, 0, .059, .16, .059);
      const foot = mesh(leg, oval, fur.FurLight, 0, -.165, .016, .069, .055, .091);
      paws.push({leg, shin, foot});
    }
    dogNeck = dog.getObjectByName("DogNeck"); dogNeck.position.set(0, .225, .10);
    for (const n of ["EarL", "EarR"]) { const e = dog.getObjectByName(n); if (e) ears.push({e, x0: e.rotation.x, z0: e.rotation.z, side: n === "EarL" ? 1 : -1}); }
    pip=makePip();
    party.add(...people.map(o => o.root), dog,pip.root);
    const line = new T.BufferGeometry();
    line.setAttribute("position", new T.BufferAttribute(new Float32Array(9), 3));
    leash = new T.Line(line, new T.LineBasicMaterial({color: "#964e32"})); leash.frustumCulled = false; party.add(leash);
  }
  function enter(x, z, stop = null) {
    ensureParty();
    // The cliff uses a local origin. Other walks share the map's world coordinates.
    place = stop; seat = place ? null : BENCH; lawn = place ? place.lawn : LAWN;
    (place ? world : root).add(party);
    carDoor.set(x, 0, z);
    if (!place) root.worldToLocal(carDoor);
    const tx = place ? place.dx : TRAIL[0][0] - TOP.x - carDoor.x;
    const tz = place ? place.dz : TRAIL[0][1] - TOP.z - carDoor.z;
    const l = Math.hypot(tx,tz) || 1;
    carDoor.x += tx / l * 1.85; carDoor.z += tz / l * 1.85;
    // A place may say where its walk begins (the pavement beside a parked row).
    within(destination, ...(place?.door?.(x, z) ?? [carDoor.x, carDoor.z]));
    carDoor.copy(destination);
    mode = "walk"; party.visible = true; leash.visible = true; picnic.visible = false; waitingBasket.visible = true;
    visit = {x: destination.x, z: destination.z, yaw: Math.atan2(tx, tz), orbit: Math.atan2(tx, tz) + Math.PI, pitch: .3,
      stride: 0, resting: false, dogAction: "", dogTime: 0, t: 0, idle: 0, speedUp: 0,
      dog: {x: destination.x - .8, z: destination.z, yaw: Math.atan2(tx, tz), act: "heel", t: 0, dur: 0, tx: destination.x - .8, tz: destination.z, who: 0,
        way: Math.atan2(tx, tz), stroll: "ahead", left: 0, side: -.5, front: 1.2, spd: 0, turn: 0, phase: 0, late: 0, stuck: 0}};
    visit.pip={x:visit.x,z:visit.z,yaw:visit.yaw,ask:"",timer:0,stride:0};
    visit.vx = visit.vz = 0;
    if (place) {
      within(destination, visit.x - .65*Math.cos(visit.yaw), visit.z + .65*Math.sin(visit.yaw));
      visit.dog.x = visit.dog.tx = destination.x; visit.dog.z = visit.dog.tz = destination.z;
    }
    within(destination, visit.x + .72 * Math.cos(visit.yaw), visit.z - .72 * Math.sin(visit.yaw));
    visit.buddy = {x: destination.x, z: destination.z, yaw: visit.yaw, side: 1, stride: 0,
      moving: false, exploring: false, nextStop: 4};
    for (const p of people) { p.act = "idle"; p.actT = 0; p.actDur = 1; p.glance = 0; }
  }
  function leave() {
    stick.visible=false;
    place?.leave?.(); place = null;
    mode = ""; visit = null; party.visible = false; picnic.visible = false; waitingBasket.visible = true;
  }
  // Where feet may go: the terrace inside its rail, or the path.
  // Solid things (game.js: the car, posts, trees, walls) push a body out, except at the seats and activities themselves.
  // Out in the open (place.roam) that is everywhere a person could walk: free(x, z, from) of game.js
  // says where a step ends, and floor(x, z) how high the paving is there.
  let pushOut = null, free = null, floor = null, drawn = null, faceOf = null;
  // What feet and paws stand on: the surface as it is drawn, kerbs, treads and all. A place's own floor
  // (its yard: stairs that move, a wheel) knows better.
  function footY(x, z) {
    const y = localGround(x, z);
    if (!drawn || place?.yard?.(x, z)) return y;
    const o = root.position, top = place ? drawn(x, y, z) : drawn(x + o.x, y + o.y, z + o.z);
    return top == null ? y : place ? top : top - o.y;
  }
  function within(out, x, z, from = null) {
    if (place?.roam && free && !visit?.throwing) {
      const p = free(x, z, from, place);
      if (p) { out.set(p[0], 0, p[1]); out.y = localGround(out.x, out.z); return out; }
    }
    if (place) {
      place.bound(out,x,z);
      const clear = pushOut && !visit?.throwing ? pushOut(out.x,out.z,place) : null;
      if (clear) place.bound(out,clear[0],clear[1]);
      out.y = localGround(out.x,out.z);
      return out;
    }
    let cx = x, cz = z;
    const d = Math.hypot(x, z), inner = RAIL_R - .7;
    if (d > inner) { cx = x / d * inner; cz = z / d * inner; }
    const tr = nearTrail(x, z, TOP.x, TOP.z), width = 1.5;
    let px = x, pz = z;
    if (tr.d > width) { px = tr.x + (x - tr.x) * width / tr.d; pz = tr.z + (z - tr.z) * width / tr.d; }
    const useTrail = Math.hypot(px - x, pz - z) < Math.hypot(cx - x, cz - z);
    x = useTrail ? px : cx; z = useTrail ? pz : cz;
    // Round the bench, with a body's room.
    const along = Math.cos(BENCH.yaw), across = Math.sin(BENCH.yaw);
    const u = (x - BENCH.x) * along - (z - BENCH.z) * across, v = (x - BENCH.x) * across + (z - BENCH.z) * along;
    if (Math.abs(u) < 1.2 && Math.abs(v) < .62) {
      if (1.2 - Math.abs(u) < .62 - Math.abs(v)) {
        const shift = (Math.sign(u) || 1) * 1.2 - u; x += along * shift; z -= across * shift;
      } else {
        const shift = (Math.sign(v) || 1) * .62 - v; x += across * shift; z += along * shift;
      }
    }
    for (const post of postFeet) {
      const dx = x - post.x, dz = z - post.z, distance = Math.hypot(dx, dz);
      if (distance < .36) {
        x = post.x + (distance ? dx/distance : 1) * .36;
        z = post.z + (distance ? dz/distance : 0) * .36;
      }
    }
    return out.set(x, localGround(x, z), z);
  }
  function nearby(items) {
    return items?.find(p => Math.hypot(visit.x-p.x,visit.z-p.z) <= (p.r ?? 1.85));
  }
  function context() {
    if (visit.resting) return mode;
    if (nearby(place?.actions)) return "action";
    if (place) seat = nearby(place.seats);
    if (seat && Math.hypot(visit.x - seat.x, visit.z - seat.z) <= (seat.r ?? 1.85)) return "bench";
    if (lawn && Math.hypot(visit.x - lawn.x, visit.z - lawn.z) <= lawn.r) return "picnic";
    return "";
  }
  function canReturn() {
    return !!visit && !visit.resting && (place?.canReturn?.() ?? true) && Math.hypot(visit.x - carDoor.x, visit.z - carDoor.z) < 2.25;
  }
  function actionLabel() {
    const spot = context();
    if (spot === "action") return nearby(place.actions).label();
    if (spot === "bench" && place) return visit.resting ? (place.aloft ? place.landing : "Stand up") : seat.label;
    if (spot === "bench") return visit.resting ? "Stand up" : night > .5 ? "Sit and watch the stars" : "Sit and watch the sunset";
    if (spot === "picnic") return visit.resting ? "Pack the blanket" : "Spread the blanket";
    return "";
  }
  function act() {
    const spot = context();
    if (!spot) return;
    if (spot === "action") {
      const action = nearby(place.actions);
      if (action.view != null) { visit.orbit = action.view + Math.PI; visit.pitch = .42; }
      return action.run(visit);
    }
    // High on the wheel nobody stands up: it brings them down first.
    if (visit.resting && place?.aloft) { place.lower(); return; }
    visit.resting = !visit.resting;
    if (!visit.resting) {
      // Up again: each steps clear of the seat, to whichever side of it is open ground.
      const [b, d] = people.map((p) => {
        const {x, z} = p.root.position; let best = null;
        for (const k of [.6, -.6]) {
          const tx = x + Math.sin(p.yaw) * k, tz = z + Math.cos(p.yaw) * k; within(destination, tx, tz);
          const m = Math.hypot(destination.x - tx, destination.z - tz);
          if (!best || m < best.m) best = {m, x: destination.x, z: destination.z, yaw: p.yaw};
        }
        return best;
      });
      Object.assign(visit.buddy, {x: b.x, z: b.z, yaw: b.yaw}); Object.assign(visit, {x: d.x, z: d.z, yaw: d.yaw, was: null});
    }
    visit.buddy.exploring = false; visit.buddy.nextStop = 4; visit.idle = 0;
    mode = visit.resting ? spot : "walk";
    if (mode === "bench") { visit.orbit = seat.yaw + Math.PI + (seat.angle ?? 0); visit.pitch = seat.pitch ?? .18; }
    place?.seated?.(mode === "bench" ? seat : null);
    if (mode === "picnic") { visit.x = lawn.x; visit.z = lawn.z; visit.orbit = lawn.yaw + Math.PI + .5; visit.pitch = .3; }
    visit.dogAction = ""; visit.dog.act = ""; visit.dog.dur = 0; leash.visible = !visit.resting;
    picnic.visible = mode === "picnic"; waitingBasket.visible = !!place || !picnic.visible;
    for (const p of people) { p.act = "idle"; p.actDur = 0; }
  }
  function canFetch() {
    return mode==="walk" && (place ? ["river","orchard","forest","pasture"].includes(place.id) : Math.hypot(visit.x,visit.z)<8);
  }
  function askDog(action,who="Biscuit") {
    if(who==="Pip" && visit && Object.hasOwn(dogLabels,action) && action!=="fetch"){
      visit.pip.ask=action;visit.pip.timer=action==="lie"?7:3.4;
      return;
    }
    if (!visit || !Object.hasOwn(dogLabels, action)) return;
    if(action==="fetch" && !canFetch()) return;
    visit.throwing=null; stick.visible=false;
    if(action==="fetch") {
      const v=visit;
      let best=0;
      for(const offset of [0,.8,-.8,1.6,-1.6,Math.PI]) {
        const a=v.yaw+offset;
        within(destination,v.x+Math.sin(a)*5,v.z+Math.cos(a)*5);
        const reach=Math.hypot(destination.x-v.x,destination.z-v.z);
        if(reach>best) {
          best=reach;
          v.throwing={x:destination.x,z:destination.z,back:false};
        }
        if(best>4.5) break;
      }
      if(!v.throwing)return;
      v.dog.via=null;
    }
    visit.dogAction = action; visit.dogTime = 0;
    const d = visit.dog; d.act = action; d.t = 0; d.dur = action === "lie" ? 7 : 3.4;
  }
  function look(yaw, pitch) {
    visit.orbit -= yaw;
    // Below level the camera stays low and the gaze tips up to the sky (game.js), unless a place has its own.
    visit.pitch = clamp(visit.pitch + pitch, place?.camera ? .05 : -1, .83);
  }

  // While they walk Biscuit strolls on a loose lead: ahead and weaving,
  // beside them, dropping back, stopping at a smell until the lead runs out,
  // looking back. The places hang off the smoothed direction of travel, not
  // off the driver's body, so a sharp turn doesn't swing the dog round.
  function stroll(v, seats, dt) {
    const d = v.dog, turn = wrapA(v.yaw - d.way);
    d.way += turn * (1 - Math.exp(-1.6 * dt));
    const sn = Math.sin(d.way), cs = Math.cos(d.way), off = Math.hypot(d.x - v.x, d.z - v.z);
    const ahead = (d.x - v.x) * sn + (d.z - v.z) * cs;
    d.left -= dt;
    if (d.stroll === "sniff" && ahead < 0 && off > LEAD - .6) d.left = 0;   // the lead is running out
    if (d.left <= 0) {
      // The lead is in the driver's right hand: beside or behind only on
      // that side, and only while the passenger isn't there.
      const free = (seats[0].x - v.x) * cs - (seats[0].z - v.z) * sn > 0;
      const was = d.stroll, list = ["ahead", "ahead", "look", ...(ahead > .5 ? ["sniff", "sniff"] : []), ...(free ? ["beside", "behind"] : [])].filter((s) => s !== was);
      d.stroll = was === "sniff" ? "ahead" : pick(list);
      d.left = {ahead: 2.2, look: 1.4, beside: 2.4, behind: 1.5, sniff: 2.8}[d.stroll] + rnd() * 1.8;
      [d.side, d.front] = {ahead: [(rnd() - .5) * 1.4, 1.2 + rnd() * .55], look: [(rnd() - .5) * .8, 1.45], beside: [-.8, .1 + rnd() * .4], behind: [-.65, -.75], sniff: [0, 0]}[d.stroll];
      if (d.stroll === "sniff") {
        const s = rnd() < .5 ? .5 : -.5;
        within(destination, d.x + sn * .45 + cs * s, d.z + cs * .45 - sn * s); d.tx = destination.x; d.tz = destination.z;
      }
    }
    if (d.stroll === "sniff") return;
    const side = d.side + (d.stroll === "ahead" ? .3 * Math.sin(v.t * 1.1) : 0);
    within(destination, v.x + cs * side + sn * d.front + v.vx * .35, v.z - sn * side + cs * d.front + v.vz * .35);
    d.tx = destination.x; d.tz = destination.z;
  }

  // Biscuit on its own: a stroll while the two walk; otherwise sniff about,
  // come and lean on someone for a pat, bark at nothing, sit, lie down.
  function dogPlan(v, seats, moving, dt) {
    const d = v.dog;
    if (moving && !v.resting) {
      // It notices a moment after they set off.
      if (d.act !== "heel") { d.late += dt; if (d.late < .4 && Math.hypot(d.x - v.x, d.z - v.z) < 1.7) return; d.way = v.yaw; d.left = 0; }
      d.late = 0; d.act = "heel"; d.dur = .8; d.t = 0;
      stroll(v, seats, dt);
      return;
    }
    if (d.t < d.dur) return;
    if (v.dogAction && d.act === v.dogAction) v.dogAction = "";
    const choices = v.resting ? ["lie", "lie", "lie", "nuzzle", "nuzzle", "sniff", "woof", "sit"] :
      ["sniff", "sniff", "nuzzle", "nuzzle", "sit", "woof", "lie", "wag", "shake"];
    d.act = pick(choices); d.t = 0;
    d.dur = {lie: 9 + rnd() * 6, nuzzle: 5, sniff: 4 + rnd() * 3, woof: 1.8, sit: 4, wag: 3, shake: 1.2}[d.act];
    const cx = (seats[0].x + seats[1].x) / 2, cz = (seats[0].z + seats[1].z) / 2;
    if (d.act === "shake") { d.tx = d.x; d.tz = d.z; }
    else if (d.act === "nuzzle") {
      d.who = rnd() < .5 ? 0 : 1;
      const s = seats[d.who], side = d.who ? 1 : -1;
      d.tx = s.x + Math.cos(s.yaw) * .62 * side + Math.sin(s.yaw) * (v.resting ? .15 : .35);
      d.tz = s.z - Math.sin(s.yaw) * .62 * side + Math.cos(s.yaw) * (v.resting ? .15 : .35);
    } else {
      // Somewhere near them; on the blanket, round the back, clear of the food.
      const a = rnd() * Math.PI * 2, r = v.resting ? 1.7 + rnd() * .5 : 1.1 + rnd() * 1.2;
      d.tx = cx + Math.sin(a) * r; d.tz = cz + Math.cos(a) * r;
      if (mode === "picnic") {
        const fx = Math.sin(lawn.yaw), fz = Math.cos(lawn.yaw), ahead = (d.tx - cx) * fx + (d.tz - cz) * fz;
        if (ahead > -.2) { d.tx -= fx * (ahead + 1.6); d.tz -= fz * (ahead + 1.6); }
      }
    }
    if (!v.resting) {
      // On the lead: no further than 2.2 m from the driver.
      const hx = seats[1].x, hz = seats[1].z, r = Math.hypot(d.tx - hx, d.tz - hz);
      if (r > 2.2) { d.tx = hx + (d.tx - hx) * 2.2 / r; d.tz = hz + (d.tz - hz) * 2.2 / r; }
    }
    within(destination, d.tx, d.tz); d.tx = destination.x; d.tz = destination.z;
  }

  function arrange(dt, still, aspect, input) {
    if (!mode) return;
    const v = visit, picnicMode = mode === "picnic", benchSeat = v.resting && mode === "bench";
    const motionDt = still ? 0 : dt;
    v.t += motionDt;
    if (input) look((input.lookL - input.lookR) * 1.65 * dt, 0);
    // Something may be carrying them (an escalator): then the feet stand still.
    const carried = place?.guide?.(v, dt, still) || false;
    if (carried) input = null;
    const right = input ? input.right - input.left + input.wheel : 0;
    const forward = input ? input.up - input.down + input.stickY : 0;
    const magnitude = Math.max(1, Math.hypot(right, forward));
    const dx = (right * Math.cos(v.orbit) - forward * Math.sin(v.orbit)) * 2.65 * dt / magnitude;
    const dz = (-right * Math.sin(v.orbit) - forward * Math.cos(v.orbit)) * 2.65 * dt / magnitude;
    let moving = false;
    if (!v.resting && (dx || dz)) {
      within(destination, v.x + dx, v.z + dz, v);
      const moved = Math.hypot(destination.x - v.x, destination.z - v.z);
      if (moved > .0001) {
        const heading = Math.atan2(destination.x - v.x, destination.z - v.z);
        const turn = Math.atan2(Math.sin(heading - v.yaw), Math.cos(heading - v.yaw));
        v.yaw += turn * (1 - Math.exp(-14 * dt));
        v.stride += moved * 4.2; v.dogAction = ""; moving = true;
        v.x = destination.x; v.z = destination.z;
      }
    }
    if (dt > 0) {
      const ease = 1 - Math.exp(-10 * dt), was = v.was || (v.was = {x: v.x, z: v.z});
      v.vx += ((moving ? (v.x - was.x) / dt : 0) - v.vx) * ease; v.vz += ((moving ? (v.z - was.z) / dt : 0) - v.vz) * ease;
      was.x = v.x; was.z = v.z;
    }
    v.idle = moving || carried ? 0 : v.idle + dt;
    const x = benchSeat ? seat.x : v.x, z = benchSeat ? seat.z : v.z;
    const yaw = benchSeat ? seat.yaw : picnicMode ? lawn.yaw : v.yaw, sn = Math.sin(yaw), cs = Math.cos(yaw);
    const driver = people[1], blend = still || dt === 0 ? 1 : 1 - Math.exp(-dt * 6);
    // The passenger keeps the nearer shoulder through a U-turn. Walk the actual
    // distance to it so the feet, head and leash all see the same position.
    const buddy = v.buddy;
    buddy.moving = false;
    if (!v.resting) {
      const lateral = (buddy.x - x) * cs - (buddy.z - z) * sn;
      if (Math.abs(lateral) > .24) buddy.side = Math.sign(lateral);
      const side = buddy.side * .78, back = v.idle > 1.2 ? -.14 : -.38;
      // On the wider terrace there is room to wander over for a look at the sea.
      // Rejoin as soon as the driver walks. On the narrow path, stay together.
      if (moving || still || (!place && Math.hypot(x,z) > RAIL_R-2)) {
        buddy.exploring = false; buddy.nextStop = v.idle + 4;
      } else if (v.idle >= buddy.nextStop) {
        buddy.exploring = !buddy.exploring;
        buddy.nextStop = v.idle + (buddy.exploring ? 6 : 7);
        if (buddy.exploring) {
          const look = (place?.view ?? SUNSET_YAW) + buddy.side * .38;
          within(destination,x + Math.sin(look)*2.35,z + Math.cos(look)*2.35);
          buddy.stopX = destination.x; buddy.stopZ = destination.z;
        }
      }
      if (buddy.exploring) destination.set(buddy.stopX,0,buddy.stopZ);
      else within(destination, x + cs*side + sn*back, z - sn*side + cs*back);
      if (Math.hypot(destination.x - buddy.x, destination.z - buddy.z) > 9) { buddy.x = destination.x; buddy.z = destination.z; }
      const dx0 = destination.x, dz0 = destination.z, [doorX, doorZ] = place?.route?.(buddy.x, buddy.z, dx0, dz0) ?? [dx0, dz0];   // through the doorway, not the wall
      const dx = doorX - buddy.x, dz = doorZ - buddy.z, gap = Math.hypot(dx, dz);
      if (gap > .04 && dt > 0) {
        const step = Math.min(gap, dt * Math.min(3.65, .55 + 2.7*gap));
        within(destination, buddy.x + dx/gap*step, buddy.z + dz/gap*step, buddy);
        // Round the driver, never through.
        const ax = destination.x - x, az = destination.z - z, apart = Math.hypot(ax, az);
        if (apart < .5 && apart > .001) within(destination, x + ax/apart*.5, z + az/apart*.5, buddy);
        const walked = Math.hypot(destination.x - buddy.x, destination.z - buddy.z);
        buddy.stride += walked * 4.35; buddy.moving = walked > dt * .16;
        buddy.x = destination.x; buddy.z = destination.z;
      }
      const facing = buddy.moving && gap > .35 ? Math.atan2(dx, dz) :
        buddy.exploring ? (place?.view ?? SUNSET_YAW) : v.idle > 1.2 ? Math.atan2(x - buddy.x, z - buddy.z) : yaw;
      buddy.yaw += wrapA(facing - buddy.yaw) * (1 - Math.exp(-7 * dt));
    }
    const seats = people.map((person, i) => {
      if (benchSeat && seat.ride) return seat.ride(i, still);
      if (v.resting) {
        const offset = (i ? 1 : -1) * (benchSeat ? seat.spread ?? .43 : .62), front = benchSeat ? .025 : -.5;
        // A seat with turn (the seesaw): the two face each other along it.
        return {x: x + cs * offset + sn * front, z: z - sn * offset + cs * front, yaw: yaw + (benchSeat ? (seat.turn ? (i ? -1 : 1) * seat.turn : 0) : (i ? -.22 : .26))};
      }
      if (!i) return buddy;
      const turned = v.idle > 1.2 && !still ? .45 * wrapA(Math.atan2(buddy.x-x, buddy.z-z) - yaw) : 0;
      return {x, z, yaw: yaw + turned};
    });
    if (v.resting) Object.assign(buddy, {x: seats[0].x, z: seats[0].z, yaw: seats[0].yaw});
    if (benchSeat && seat.over?.()) act();   // a ride that ends by itself
    // The dog's plan and its way there.
    const d = v.dog;
    d.t += dt;
    if(v.throwing && (moving || still || v.resting || d.t>8)) {
      v.throwing=null; v.dogAction=""; d.dur=0; stick.visible=false;
    }
    if (v.throwing) {
      const flight=v.throwing, progress=Math.min(1,d.t/.67);
      stick.visible=true;
      if(!flight.back) {
        d.tx=flight.x; d.tz=flight.z;
        stick.position.set(T.MathUtils.lerp(x,flight.x,progress),localGround(flight.x,flight.z)+.04+(1-progress)*(1+4*progress),T.MathUtils.lerp(z,flight.z,progress));
        stick.rotation.y=progress*5;
        if(progress===1 && Math.hypot(d.x-flight.x,d.z-flight.z)<.38) flight.back=true;
      } else {
        d.tx=x; d.tz=z;
        stick.position.set(d.x+.32*Math.sin(d.yaw),localGround(d.x,d.z)+.26,d.z+.32*Math.cos(d.yaw));
        stick.rotation.y=d.yaw;
        if(Math.hypot(d.x-x,d.z-z)<.82) {
          v.throwing=null; stick.visible=false; v.dogAction=""; d.act="wag"; d.t=0; d.dur=1.6;
          d.tx=d.x; d.tz=d.z;
        }
      }
    }
    else if (still) { d.act = v.dogAction || (v.resting ? "lie" : "heel"); }
    else dogPlan(v, seats, moving, dt);
    if (still && d.act === "heel") {
      // Reduced motion: no strolling, simply beside the driver.
      const side = mode === "walk" ? -.73 : -.83, front = mode === "walk" ? .82 : .45;
      within(destination,x + cs * side + sn * front,z - sn * side + cs * front);
      d.x = d.tx = destination.x; d.z = d.tz = destination.z; d.yaw = yaw;
    }
    if (!v.throwing && v.dogAction && d.act === v.dogAction && d.t < .05) {
      // Asked: it comes to the driver's side first.
      d.tx = seats[1].x + Math.sin(seats[1].yaw) * .9; d.tz = seats[1].z + Math.cos(seats[1].yaw) * .9;
      within(destination, d.tx, d.tz); d.tx = destination.x; d.tz = destination.z;
    }
    // Where it heads now: its target, or first the step round something in the way.
    if (d.via && (still || (d.viaT += dt) > 2.5 || Math.hypot(d.via[0] - d.x, d.via[1] - d.z) < .25)) d.via = null;
    if (Math.hypot(d.x - x, d.z - z) > 6 && !v.throwing) { within(destination, x - sn * .9, z - cs * .9); d.x = d.tx = destination.x; d.z = d.tz = destination.z; }
    const [aimX, aimZ] = d.via || place?.route?.(d.x, d.z, d.tx, d.tz) || [d.tx, d.tz], ddx = aimX - d.x, ddz = aimZ - d.z, gap = Math.hypot(ddx, ddz);
    // Its own legs: it gains and loses speed, turns at a dog's rate and goes
    // the way it faces, so it curves instead of sliding.
    const top = d.act === "heel" || v.throwing ? 3.9 : d.act === "sniff" ? 1.1 : 1.9;
    const go = gap > (d.spd > .15 ? .07 : d.act === "heel" ? .28 : .12) && !still, yawWas = d.yaw;
    if (still) d.spd = 0;
    const down = d.low > .012;   // lying or sitting: it gets up first, and nobody drags it
    if (dt > 0 && !still) {
      let want = 0;
      if (go && !down) {
        const err = wrapA(Math.atan2(ddx, ddz) - d.yaw);
        d.yaw += clamp(err * (1 - Math.exp(-8 * dt)), -6 * dt, 6 * dt);
        want = Math.min(top, .2 + gap * 2.6) * Math.max(.12, Math.cos(err));
      }
      d.spd += (want - d.spd) * (1 - Math.exp(-(want > d.spd ? 7 : 11) * dt));
      const stepLen = Math.min(Math.max(gap, .02), d.spd * dt), fromX = d.x, fromZ = d.z;
      let nx = d.x + Math.sin(d.yaw) * stepLen, nz = d.z + Math.cos(d.yaw) * stepLen;
      if (!v.resting && !down) {
        // Round their legs, stepping aside early; never past the lead.
        for (const s of seats) {
          const ax = nx - s.x, az = nz - s.z, r = Math.hypot(ax, az);
          if (d.act === "heel" && r < .85 && r > .001) { const k = (.85 - r) * 5 * dt / r; nx += ax * k; nz += az * k; }
          if (r < .44 && r > .001) { nx = s.x + ax / r * .44; nz = s.z + az / r * .44; }
        }
        const r = Math.hypot(nx - x, nz - z);
        if (!v.throwing && r > LEAD) { nx = x + (nx - x) * LEAD / r; nz = z + (nz - z) * LEAD / r; }
        const jx = nx - d.x, jz = nz - d.z, j = Math.hypot(jx, jz), most = 4.6 * dt;
        if (j > most) { nx = d.x + jx * most / j; nz = d.z + jz * most / j; }
      }
      if (nx !== d.x || nz !== d.z) { within(destination, nx, nz, d); d.x = destination.x; d.z = destination.z; }
      const moved = Math.hypot(d.x - fromX, d.z - fromZ);
      d.phase += moved * (14 - 4.5 * clamp(d.spd - 1, 0, 1));
      d.stuck = go && !down && moved < d.spd * dt * .3 ? d.stuck + dt : 0;
      // On the way to one of them: round what is in the way (a step to whichever side is open), then on.
      if (d.stuck > .4 && d.act === "nuzzle") {
        const a = Math.atan2(d.tx - d.x, d.tz - d.z); let best = null;
        for (const sd of [1, -1]) {
          const px = d.x + Math.sin(a + sd * 1.3) * 1.1, pz = d.z + Math.cos(a + sd * 1.3) * 1.1; within(destination, px, pz);
          const m = Math.hypot(destination.x - px, destination.z - pz); if (!best || m < best.m) best = {m, x: destination.x, z: destination.z};
        }
        d.via = [best.x, best.z]; d.viaT = 0; d.stuck = 0;
      } else if (d.stuck > .5 && d.act !== "heel") { d.tx = d.x; d.tz = d.z; d.stuck = 0; }
    }
    const trotting = d.spd > .12;
    if (!go && !still) {
      // Arrived: face whoever it came to, or the view, or the people.
      const face = d.act === "nuzzle" ? Math.atan2(seats[d.who].x - d.x, seats[d.who].z - d.z) :
        d.act === "lie" || d.act === "sniff" ? d.yaw : Math.atan2(x - d.x, z - d.z);
      d.yaw += Math.atan2(Math.sin(face - d.yaw), Math.cos(face - d.yaw)) * (1 - Math.exp(-5 * dt));
      if (d.act === "sniff" && d.t > 1.4 && rnd() < dt * .6) { d.tx += (rnd() - .5) * 1.6; d.tz += (rnd() - .5) * 1.6; within(destination, d.tx, d.tz); d.tx = destination.x; d.tz = destination.z; }
    }
    if (dt > 0) d.turn += (clamp(wrapA(d.yaw - yawWas) / dt, -6, 6) - d.turn) * (1 - Math.exp(-8 * dt));
    const arrived = gap < .25 && !d.via;
    // Their gestures. Each picks a new one every few seconds; a dog leaning
    // on someone gets a pat; one talks while the other listens.
    for (const [i, p] of people.entries()) {
      const s = seats[i], other = seats[1 - i];
      p.actT += motionDt;
      const asked = d.act === "nuzzle" && d.who === i && arrived && !moving;
      if (asked && p.act !== "pet") { p.act = "pet"; p.actT = 0; p.actDur = 3.5; }
      if (p.actT >= p.actDur && !still) {
        const partner = people[1 - i];
        const list = moving ? ["idle", "talk", "listen", "idle"] :
          p.name === DRIVER ? (v.resting ? ["idle", "shy", "lean", "talk", "laugh", "listen"] : ["idle", "shy", "talk", "laugh", "listen", "shy"]) :
            (v.resting ? ["idle", "talk", "point", "excited", "listen"] : ["idle", "talk", "point", "excited", "talk"]);
        p.act = partner.act === "talk" && rnd() < .7 ? "listen" : pick(list);
        p.actT = 0; p.actDur = 2.4 + rnd() * 3.4; p.gaze = rnd() < .55; p.glance = (rnd() - .5) * 1.4;
      }
      p.yaw += Math.atan2(Math.sin(s.yaw - p.yaw), Math.cos(s.yaw - p.yaw)) * (still || dt === 0 ? 1 : 1 - Math.exp(-dt * 8));
      const toLocal = (px, pz) => { const ax = px - s.x, az = pz - s.z; return Math.atan2(ax * Math.cos(p.yaw) - az * Math.sin(p.yaw), ax * Math.sin(p.yaw) + az * Math.cos(p.yaw)); };
      const toPartner = toLocal(other.x, other.z), toDog = toLocal(d.x, d.z);
      const g = gesture(p, still ? "idle" : p.act, moving ? "walk" : v.resting ? mode : "walk", v.t + i * 1.7, toPartner, toDog, Math.sin(toDog), still);
      const k = p.k, ride = benchSeat && seat.ride ? s : null;
      const base = benchSeat ? (i ? [.42, .40] : [.46, .48]) : picnicMode ? (i ? [.30, .34] : [.70, .40]) : [0, 0];
      const jig = g.jiggle ? g.jiggle * Math.sin(v.t * 11) : 0;
      if (ride?.up) p.legsPose("walk", 0, k, g.bounce, base);
      else if (v.resting) p.legsPose(mode, 0, k, 0, [base[0] + jig, base[1] - jig]);
      // A seat may bend the legs its own way: [hip, knee, how far the knees open].
      if (ride?.legs) for (const [j, l] of p.legs.entries()) {
        const [hip, knee, open = 0] = ride.legs, out = open * (j ? -1 : 1);
        l.hip.rotation.x = hip; l.hip.rotation.z = out; l.knee.rotation.x = knee; l.ankle.rotation.x = -(hip + knee); l.ankle.rotation.z = -out;
      }
      const walking = i ? moving : buddy.moving, stride = i ? v.stride : buddy.stride;
      if (!v.resting) p.legsPose("walk", walking && !still ? stride : 0, k, walking ? 0 : g.bounce, base);
      if (walking && !still) {
        const swing = Math.sin(stride);
        g.arms[0][0] = .27 * swing; g.arms[1][0] = -.27 * swing; g.arms[0][2] = g.arms[1][2] = -.23;
      }
      p.root.rotation.set(ride?.tilt || 0, p.yaw, 0, "YXZ");
      if (ride?.hands) {
        p.root.position.set(s.x, s.y, s.z);
        ride.hands.forEach((hold, h) => { if (hold) p.grip(h, hold, g.arms[h]); });
      }
      p.upper(g, blend);
      // Up a kerb or down it in a stride, not in a jump.
      const ground = v.resting ? localGround(s.x, s.z) : footY(s.x, s.z), rise = ground - (p.floor ?? ground);
      p.floor = still || dt === 0 || Math.abs(rise) > .5 ? ground : p.floor + rise * (1 - Math.exp(-dt * 12));
      p.root.position.set(s.x, p.floor, s.z);
      if (ride) p.root.position.y = s.y;
      else if (benchSeat && seat.motion) p.root.position.add(seat.motion);
    }
    if (picnicMode) { picnic.position.set(x, localGround(x, z), z); picnic.rotation.y = yaw; }
    // The dog's body: trot, sit, bow, lie, or bark.
    const noseX = Math.sin(d.yaw), noseZ = Math.cos(d.yaw), under = footY(d.x, d.z);
    // On a slope it lies and walks along it, nose up the hill.
    const incline = Math.atan2(footY(d.x + noseX * .3, d.z + noseZ * .3) - footY(d.x - noseX * .3, d.z - noseZ * .3), .6);
    dog.position.set(d.x, under, d.z);
    // Walk (four beats), trot (diagonal pairs), and a bound when catching up.
    const cue = d.act !== "heel" ? d.act : d.stroll === "sniff" && gap < .35 && d.spd < .6 ? "sniff" : trotting ? "trot" : "heel", t = v.t, posed = still || !go && d.spd < .04;
    const gait = still ? 0 : clamp(d.spd / .6, 0, 1), quick = clamp(d.spd - 1, 0, 1), bound = clamp((d.spd - 3) / .5, 0, 1);
    const BEAT = [0, .5 - .42 * bound, .75 - .25 * quick, .25 - .25 * quick + .58 * bound], stride = gait * (.34 + .24 * quick + .14 * bound);
    const trot = gait * quick * Math.sin(d.phase), shaking = cue === "shake" && posed && !still ? Math.sin(clamp(d.t / 1.1, 0, 1) * Math.PI) : 0;
    const bow = cue === "bow" && posed, sitting = (cue === "sit" || cue === "paw") && posed, lying = cue === "lie" && posed;
    const woofing = cue === "woof" && arrived, barks = woofing ? Math.max(0, Math.sin(t * 9)) : 0;
    dog.position.y += Math.abs(trot) * (.014 + .03 * bound) + barks * .025;
    const dogBlend = still || dt === 0 ? 1 : 1 - Math.exp(-dt * 9);
    dog.rotation.x += ((bow ? .32 : sitting ? -.39 : .22 * bound * Math.sin(d.phase)) - incline - dog.rotation.x) * dogBlend;
    dog.rotation.z = still ? 0 : -clamp(d.turn * d.spd * .03, -.13, .13) + gait * .03 * Math.sin(d.phase) + shaking * .2 * Math.sin(d.t * 34);
    const tilt = dog.rotation.x;
    d.low = (d.low || 0) + ((lying ? .1 : bow ? .042 : sitting ? .065 : 0) - (d.low || 0)) * dogBlend;
    dog.position.y -= d.low;
    paws.forEach(({leg, shin, foot}, i) => {
      const fore = i < 2, givePaw = cue === "paw" && i === 0 && arrived;
      if (lying) {
        leg.rotation.x += ((fore ? -1.48 : 1.3) - leg.rotation.x) * dogBlend;
        const length = fore ? .15 : .11;
        shin.position.y = -length / 2; shin.scale.y = length; foot.position.y = -length;
        return;
      }
      const beat = d.phase + BEAT[i] * Math.PI * 2;
      const swing = givePaw ? -1.42 : bow && fore ? -.90 : sitting && !fore ? -.3 : stride * Math.sin(beat);
      leg.rotation.x += (swing - tilt - leg.rotation.x) * (gait > .2 ? 1 - Math.exp(-dt * 40) : dogBlend);
      const footAngle = leg.rotation.x + tilt;
      const paw = leg.position.z * 1.05;
      const jointHeight = (dog.position.y - footY(d.x + noseX * paw, d.z + noseZ * paw)) / 1.05 + .19 * Math.cos(tilt) - leg.position.z * Math.sin(tilt);
      const length = givePaw ? .155 : clamp((jointHeight - .038 - .016 * Math.sin(footAngle)) / Math.cos(footAngle), .035, .24) - stride * .07 * Math.max(0, -Math.cos(beat));   // the paw lifts on its way forward
      shin.position.y = -length / 2; shin.scale.y = length; foot.position.y = -length;
    });
    dog.rotation.y = d.yaw;
    const sniffing = cue === "sniff";
    const neckX = sniffing ? .96 : bow ? -.28 : sitting ? -.15 : lying ? (Math.sin(t * .3) > .4 ? .45 : -.05) :
      cue === "nuzzle" && arrived ? -.32 : woofing ? -.3 - barks * .3 : cue === "trot" ? .04 + .05 * Math.sin(d.phase * 2) : .12;
    dogNeck.rotation.x += (neckX - dogNeck.rotation.x) * dogBlend;
    // Eyes into the turn, about, or back over the shoulder at the driver.
    const back = wrapA(Math.atan2(x - d.x, z - d.z) - d.yaw);
    const neckY = sniffing ? .23 * Math.sin(t * 4) : lying ? .2 * Math.sin(t * .4) : cue === "nuzzle" && arrived ? .15 * Math.sin(t * 6) :
      d.act === "heel" ? (d.stroll === "look" ? clamp(back, -1.05, 1.05) * (Math.sin(t * 1.7) > -.5 ? 1 : 0) : clamp(d.turn * .16, -.5, .5) + .28 * Math.sin(t * .8) * Math.sin(t * .37 + 1)) :
      sitting ? clamp(back, -.7, .7) : 0;
    dogNeck.rotation.y = still ? 0 : dogNeck.rotation.y + (neckY - dogNeck.rotation.y) * (1 - Math.exp(-dt * 8));
    dogNeck.rotation.z = shaking * .3 * Math.sin(d.t * 34 + .9);
    for (const {e, x0, z0, side} of ears) {
      e.rotation.x = x0 - (still ? 0 : .07 * Math.min(d.spd, 3.5));
      e.rotation.z = z0 + (still ? 0 : side * gait * (.07 + .16 * quick) * (1 + Math.sin(d.phase * 2 - .9)) * .5 + shaking * .55 * Math.sin(d.t * 34 + 1.6));
    }
    const wag = still ? 0 : cue === "nuzzle" || cue === "wag" || woofing ? 13 : lying ? 3 : trotting ? 8 : 5;
    tail.rotation.y = still ? 0 : (cue === "nuzzle" || cue === "wag" ? .65 : lying ? .2 : .4) * Math.sin(t * wag);
    tail.rotation.x += ((cue === "trot" ? .75 : sniffing ? .55 : lying ? .2 : .42) - tail.rotation.x) * dogBlend;
    woof.visible = woofing && !still && Math.sin(t * 9) > -.2;
    if (woof.visible) woof.position.set(d.x, dog.position.y + .78, d.z);
    leash.visible = mode === "walk" && !v.throwing && dog.visible && !place?.leadOff;
    if (leash.visible) {
      hand.set(0, -.3, 0); driver.hand.localToWorld(hand); party.worldToLocal(hand);
      collar.copy(dog.position); collar.y += .22 * 1.05 - d.low;
      const a = leash.geometry.attributes.position;
      a.setXYZ(0, hand.x, hand.y, hand.z); a.setXYZ(1, (hand.x + collar.x) / 2, Math.max((hand.y + collar.y) / 2 - .04 - .3 * clamp(1 - hand.distanceTo(collar) / LEAD, 0, 1), Math.min(dog.position.y, driver.root.position.y) + .04), (hand.z + collar.z) / 2);
      a.setXYZ(2, collar.x, collar.y, collar.z); a.needsUpdate = true;
    }
    if (Math.hypot(v.pip.x - x, v.pip.z - z) > 9) { v.pip.x = d.x; v.pip.z = d.z; }
    trailDog(pip,v,within,footY,dt,still,destination);
    const gy = v.resting ? localGround(x, z) : driver.floor;
    if (benchSeat && seat.follow) focus.set(seats[1].x, seats[1].y + .8, seats[1].z);
    else focus.set(x, gy + (v.resting ? .72 : .95), z);
    const elev = Math.max(v.pitch, .05), distance = (aspect < .8 ? 5.5 : 3.95) * (picnicMode ? 1.15 : 1), horizontal = distance * Math.cos(elev);
    eye.set(focus.x + horizontal * Math.sin(v.orbit), focus.y + distance * Math.sin(elev), focus.z + horizontal * Math.cos(v.orbit));
    eye.y = Math.max(eye.y, localGround(eye.x, eye.z) + .5);
    // Keep the picnic and nearby walkers in view from beneath the eaves.
    if (lawn) {
      const cover = smooth(4.8, 2.8, Math.hypot(x - lawn.x, z - lawn.z));
      eye.y -= cover * Math.max(0, eye.y - localGround(lawn.x,lawn.z) - 2.44);
    }
    if (!place) { root.localToWorld(focus); root.localToWorld(eye); }
    else place.camera?.(focus,eye,aspect);
  }
  const footprint=new T.Vector3();
  let dogs;
  // Who came along: a dog left at home is not drawn (and has no lead).
  function along(biscuit, withPip) { if (dog) dog.visible = biscuit; if (pip) pip.root.visible = withPip; }
  return {set solids(f) { pushOut = f; }, set faces(f) { faceOf = f; }, set open(o) { ({ free, floor, drawn = drawn } = o); }, get door() { return place && mode ? carDoor : null; }, along, enter, leave, arrange, look, act, askDog, actionLabel, canReturn, canFetch, focus, eye, root,
    anchorSkipper(obj){
      const a=visit.orbit;
      within(obj.position,visit.x-1.35*Math.sin(a),visit.z-1.35*Math.cos(a));
      party.localToWorld(obj.position);obj.rotation.y=a;obj.position.y+=.025;
    },
    winterStep(dt,fog,mist,coat){
      if(coat.cover.value>.55)for(let i=0;i<2;i++){
        people[i].root.getWorldPosition(footprint);coat.mark(footprint.x,footprint.z,people[i].yaw,i);
      }
      if(!mist)return;
      dogs??=[{neck:dogNeck},[{rig:{neck:pip.root.children.find(p=>p.isGroup)||pip.root}}]];
      mist(dt,fog,people,dogs[0],dogs[1]);
    },
    set night(m) { night = m; eaveLights.visible = m > .35; },
    // Sitting on the bench by day, time runs on to the sunset.
    get watching() { return !place && mode === "bench" && !!visit?.resting; },
    get shelter() { return mode ? (place ? place.shelter : shelter) : null; },
    get place() { return place; },
    get gaze() { return visit || { orbit: 0, pitch: 0 }; },   // for a place with its own camera
    // Ask one of the party (0 the passenger, 1 the player) for a gesture, and find a hand on the map.
    // Walk as the other one. Out on foot nobody moves: the player takes over where that one stands.
    playAs(other) {
      lead = other ? PASSENGER : DRIVER;
      if (!people || people[1].name === lead) return;
      people.reverse();
      if (mode) for (const k of ["x", "z", "yaw", "stride"]) [visit[k], visit.buddy[k]] = [visit.buddy[k], visit[k]];
    },
    perform(i, act, seconds) { if (mode) Object.assign(people[i], { act, actT: 0, actDur: seconds, glance: 0 }); },
    hand: (i, out) => people[i].hand.localToWorld(out.set(0, -.3, 0)),
    under: footY, party, get people() { return people || []; },
    // Another coat from the wardrobe. The car draws the same person with the same cloth.
    recoat() { people?.find(p => p.name === DRIVER).cloth.TopPlayer?.color.set(COATS[coat++ % COATS.length]); },
    feet: () => mode && place ? people.map(p => p.root.position) : null,
    get mode() { return mode; }, get seated() { return !!visit?.resting; },
    get pipLabel(){return visit?.pip.timer>0 ? dogLabels[visit.pip.ask] : "Pip";},
    get dogLabel() { return dogLabels[visit?.dogAction] || "Biscuit"; },
    get dogDur() { return visit?.dog?.dur || 0; },
    heights: () => people && people.map(p => +new T.Box3().setFromObject(p.root).getSize(new T.Vector3()).y.toFixed(3)),
    snapshot: () => mode && {mode, who: people[1].name, off: people.flatMap(p => p.arms.map(a => a.off ?? 0)), place: place?.id ?? "lookout", ...visit, pip:{...visit.pip}, buddy: {...visit.buddy}, dog: {...visit.dog}}};
}
