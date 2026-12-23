/*
  TOWN LIFE: street lamps on the side streets, three sets of traffic lights
  on Station Lane, and little cars going round three loops of the grid.
  Everything is instanced, so the whole lot is eight draw calls and a few
  kilobytes of matrices; nothing moves or is drawn while the player is far
  from town.
  - Cars keep right, keep 9 m apart, stop at red, wait at the bridge road
    until nothing is near the crossing, and stop for the player's car.
    Driven into anyway, hit() in game.js does the usual soft bump.
  - Lamps and car lights follow state.mix (the day-night clock).
*/
import * as T from "../vendor/three-0.186.1/three.module.js";
import { CITY_STREETS, onCityStreet } from "./city-streets.js";
import { ROUTE } from "./route.js";
import { merge } from "./road.js";

const street = (name) => CITY_STREETS.find(s => s.name === name);
const CENTRE = {x: -520, z: 1440}, AWAKE = 520;     // wake when the player is this close
const LIGHT_CYCLE = 24;                              // E-W green 9, amber 2, red 1; N-S the same
const LIGHTS = [[-564, 1571], [-564, 1623], [-564, 1495]];
// Corners of each loop, in driving order (street axes).
const LOOPS = [
  {cars: 4, corners: [[-346, 1237], [-516, 1237], [-516, 1315], [-346, 1315]]},      // the north bank
  {cars: 3, corners: [[-564, 1571], [-708, 1571], [-708, 1623], [-564, 1623]]},      // west of Station Lane
  {cars: 4, corners: [[-564, 1571], [-348, 1571], [-348, 1495], [-564, 1495]]}       // east of Station Lane
];
const PAINTS = ["#c8553d", "#efe8da", "#2f6a66", "#e0b13a", "#5b2a3a", "#9aa3ab", "#28323c", "#7a8f5a", "#d8c9ae", "#4f7fa0", "#a8502a"];
const LANE = 1.6, FILLET = 10, GAP = 9, SPEED = 8.5;

// A loop as points every metre: street axes, rounded corners, then moved
// LANE metres to the right of travel.
function lanePoints(corners) {
  const centre = [];
  const n = corners.length;
  for (let i = 0; i < n; i++) {
    const [ax, az] = corners[i], [bx, bz] = corners[(i + 1) % n], [cx, cz] = corners[(i + 2) % n];
    const l1 = Math.hypot(bx - ax, bz - az), l2 = Math.hypot(cx - bx, cz - bz);
    const ux = (bx - ax) / l1, uz = (bz - az) / l1, vx = (cx - bx) / l2, vz = (cz - bz) / l2;
    // Straight from the end of the last fillet to the start of this one.
    for (let d = FILLET; d < l1 - FILLET; d += 1) centre.push([ax + ux * d, az + uz * d]);
    const steps = Math.round((FILLET + (uz*vx-ux*vz)*LANE) * Math.PI/2);
    for (let j = 0; j < steps; j++) {
      const angle = j*Math.PI/(2*steps), a = FILLET*(1-Math.sin(angle)), b = FILLET*(1-Math.cos(angle));
      centre.push([bx - ux*a + vx*b, bz - uz*a + vz*b]);
    }
  }
  return centre.map((p, i) => {
    const [nx, nz] = centre[(i + 1) % centre.length], [px, pz] = centre[(i - 1 + centre.length) % centre.length];
    const tx = nx - px, tz = nz - pz, l = Math.hypot(tx, tz) || 1;
    // Right of travel, seen from above with +z towards the viewer: (-tz, tx).
    return [p[0] - tz / l * LANE, p[1] + tx / l * LANE];
  });
}

export function createCityLife({world, path, poolTexture, onMainRoad, spot, obstacle, blocks = []}) {
  const group = new T.Group(); group.name = "City life"; world.add(group);
  const m4 = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), one = new T.Vector3(1, 1, 1), up = new T.Vector3(0, 1, 0);
  const box = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z);
  const placed = (x, y, z, yaw, s = one) => m4.compose(v.set(x, y, z), q.setFromAxisAngle(up, yaw), s).clone();
  function instanced(geometry, material, matrices, name, shadow = false) {
    const im = new T.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((m, i) => im.setMatrixAt(i, m));
    im.name = name; im.castShadow = shadow; group.add(im);
    return im;
  }

  // Short out-and-back walks along the shop side of Quay and Orchard streets.
  const commuters = Array.from({length: 12}, (_, i) => {
    const quay = i % 2 === 0, road = street(quay ? "Quay Street" : "Orchard Street");
    const start = road.x0 + 12, length = quay ? 36 : 62;
    return { start, length, z: road.z0 + road.r + (i % 3 === 0 ? .75 : 1.62),
      distance: (i * 13.7) % (length * 2), speed: 1.03 + .08 * (i % 4) };
  });
  const coatShape = merge([new T.CylinderGeometry(.18,.22,.65,7).translate(0,1.02,0),
    box(.16,.33,.25,.2,.85,-.03)]);
  const slots = commuters.map(() => new T.Matrix4());
  const coats = instanced(coatShape, new T.MeshLambertMaterial(), slots, "Town coats");
  const faces = instanced(new T.SphereGeometry(.16,7,5), new T.MeshLambertMaterial(), slots, "Town faces");
  const boots = instanced(box(.12,.66,.17,0,-.31,.025), new T.MeshLambertMaterial({color: "#39434a"}),
    [...slots,...slots], "Town boots");
  const outfit = ["#a9604f","#466879","#c29a67","#67745c"];
  commuters.forEach((p,i) => {
    coats.setColorAt(i,new T.Color(outfit[i % 4]));
    faces.setColorAt(i,new T.Color(["#ba8162","#d2a27a","#9d6f56"][i % 3]));
  });
  // These instance transforms travel well beyond their initial identity matrices.
  for (const mesh of [coats, faces, boots]) mesh.frustumCulled = false;
  const walkerPose = new T.Object3D();
  function updateCommuters(dt, mix, still) {
    const visible = Math.round(commuters.length * (1 - .75 * mix));
    coats.count = faces.count = visible;
    boots.count = visible * 2;
    for (let i = 0; i < visible; i++) {
      const p = commuters[i];
      const browsing = i === 4 || i === 7;
      if (!browsing) p.distance = (p.distance + dt * p.speed) % (2 * p.length);
      const outward = p.distance < p.length, x = p.start + (outward ? p.distance : 2 * p.length - p.distance);
      const yaw = browsing ? 0 : outward ? Math.PI / 2 : -Math.PI / 2;
      const stride = still || browsing ? 0 : Math.sin(4.4 * p.distance);
      walkerPose.rotation.set(0,yaw,0,"YXZ");
      walkerPose.position.set(x,.08 + .025 * Math.abs(stride),p.z);
      walkerPose.updateMatrix(); coats.setMatrixAt(i,walkerPose.matrix);
      walkerPose.position.y += 1.49; walkerPose.updateMatrix(); faces.setMatrixAt(i,walkerPose.matrix);
      for (let leg = 0; leg < 2; leg++) {
        const side = leg ? 1 : -1;
        walkerPose.position.set(x,.77,p.z + side * .092);
        walkerPose.rotation.x = side * stride * .41;
        walkerPose.updateMatrix(); boots.setMatrixAt(i * 2 + leg,walkerPose.matrix);
      }
    }
    for (const mesh of [coats, faces, boots]) mesh.instanceMatrix.needsUpdate = true;
  }

  /* ---- lamps along the side streets ---- */
  const lamps = [];
  for (const s of CITY_STREETS) {
    const len = s.horizontal ? s.x1 - s.x0 : s.z1 - s.z0;
    for (let d = 9, n = 0; d < len - 6; d += 21, n++) {
      for (const side of [-1, 1]) {
        if ((n + (side > 0 ? 1 : 0)) % 2) continue;           // staggered, one side then the other
        // The way to Fairfield has bays along its south kerb and car park gates on the north.
        if (s.quiet && (side > 0 || s.gates.some((g) => Math.abs(s.x0 + d - g) < 5))) continue;
        const off = s.r + 1.35;
        const x = s.horizontal ? s.x0 + d : s.x0 + side * off, z = s.horizontal ? s.z0 + side * off : s.z0 + d;
        // Nor on a rounded corner's kerb: a metre clear of its curve.
        if (onMainRoad(x, z, 9) || onCityStreet(x, z, 1) && Math.abs(s.horizontal ? z - s.z0 : x - s.x0) > s.r + .5 || CITY_STREETS.some(o => o !== s && Math.abs((o.horizontal ? o.z0 : o.x0) - (s.horizontal ? x : z)) < o.r + 4 &&
          (o.horizontal ? x >= o.left - 3 && x <= o.right + 3 : z >= o.top - 3 && z <= o.bottom + 3))) continue;
        // The arm reaches over the street.
        const yaw = s.horizontal ? (side > 0 ? Math.PI : 0) : (side > 0 ? -Math.PI / 2 : Math.PI / 2);
        lamps.push({x, z, yaw});
      }
    }
  }
  const postGeo = merge([box(.14, 5.2, .14, 0, 2.6, 0), box(.1, .1, 1.5, 0, 5.1, .7), box(.34, .14, .5, 0, 5.02, 1.35), new T.CylinderGeometry(.1,.235,.16,6).translate(0,5.16,1.35)]);
  instanced(postGeo, new T.MeshLambertMaterial({color: "#3f4a46"}), lamps.map(l => placed(l.x, 0, l.z, l.yaw)), "City lamp posts", true);
  const headMat = new T.MeshBasicMaterial({color: "#6d6a62"});
  const sheen = { value: .043 };
  headMat.onBeforeCompile = s => {
    s.uniforms.sheen = sheen;
    s.vertexShader = "varying float rim;\n" + s.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n rim = position.z;");
    s.fragmentShader = "varying float rim; uniform float sheen;\n" + s.fragmentShader.replace("#include <opaque_fragment>", "outgoingLight += vec3(.5,1.,.94)*sheen*smoothstep(1.47,1.56,rim);\n#include <opaque_fragment>");
  };
  const panes = [];
  for (const b of blocks) {
    if (b.front == null || b.style === 3 || b.h < 7) continue;
    const turn = b.yaw + b.front * Math.PI / 2;
    const depth = (b.front % 2 ? b.w : b.d) * .5 + .04;
    const width = b.front % 2 ? b.d : b.w;
    const a = Math.abs(Math.sin(b.z * 21.3 + b.x * .47));
    const side = 2 + 4 * Math.floor(a * Math.max(1,Math.floor(width/4))) - width / 2;
    const floor = 1 + Math.floor((1-a) * Math.max(1,Math.floor(b.h/3.4)-1));
    const pose = placed(b.x + Math.cos(turn)*side + Math.sin(turn)*depth,
      floor*3.4 + [1.68,1.7,2.02][b.style], b.z - Math.sin(turn)*side + Math.cos(turn)*depth, turn,
      new T.Vector3([1.82,1.09,2.36][b.style],[1.53,2.35,1.39][b.style],1));
    panes.push({a,pose});
  }
  const rooms = instanced(new T.PlaneGeometry(), new T.MeshBasicMaterial(),
    panes.sort((a,b)=>a.a-b.a).slice(0,48).map(p=>p.pose), "Harbor lights");
  for (let i=0; i<rooms.count; i++) rooms.setColorAt(i, new T.Color(["#ffdc8d","#ffbd77","#fff0b4"][i%3]));
  rooms.computeBoundingSphere();
  instanced(new T.BoxGeometry(.28, .05, .42).translate(0, 4.94, 1.35), headMat, lamps.map(l => placed(l.x, 0, l.z, l.yaw)), "City lamp heads");
  const pools = instanced(new T.CircleGeometry(4.7, 20).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({
    map: poolTexture, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0
  }), lamps.map(l => placed(l.x + Math.sin(l.yaw) * 1.35, .12, l.z + Math.cos(l.yaw) * 1.35, 0)), "City lamp pools (side streets)");

  /* ---- traffic lights on Station Lane ---- */
  // One head per approach, on the near-right corner, facing the traffic.
  const heads = [], LIGHTS_STOP = 6.2, kerb = (which) => CITY_STREETS.find(which).r + .95;
  for (const [jx, jz] of LIGHTS) {
    for (const [dx, dz, axis] of [[1, 0, "ew"], [-1, 0, "ew"], [0, 1, "ns"], [0, -1, "ns"]]) {
      // Approach from (jx - dx*L, jz - dz*L) heading (dx, dz).
      const fromX = jx - dx * 12, fromZ = jz - dz * 12;
      if (!CITY_STREETS.some(s => s.horizontal ? Math.abs(s.z0 - fromZ) < 1 && fromX >= s.x0 && fromX <= s.x1 :
        Math.abs(s.x0 - fromX) < 1 && fromZ >= s.z0 && fromZ <= s.z1)) continue;
      const rx = -dz, rz = dx;   // right of travel
      // At the kerb of its own lane, just past where the cars stop.
      const along = LIGHTS_STOP, off = kerb(dx ? s => s.horizontal && s.z0 === jz : s => !s.horizontal && s.x0 === jx);
      const x = jx - dx * along + rx * off, z = jz - dz * along + rz * off;
      heads.push({x, z, yaw: Math.atan2(-dx, -dz), state: (t) => lightFor(axis, t)});
    }
  }
  // THE BRIDGE ROAD'S JUNCTIONS: a signal where each cross street meets the
  // through road. The through road has 14 s of green, the cross street 9 s,
  // with 2.5 s all-red between so the junction empties, and each junction
  // 4 s after the last (a green wave). Cars on the through road (game.js
  // stopAhead), the autopilot and the side-street cars all obey them.
  const gate = path.nearest(...ROUTE.terrain.cityGate).s;
  const stationAt = (z) => { let lo = gate, hi = path.length; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (path.point(m, 0).z < z) lo = m; else hi = m; } return hi; };
  const junctions = CITY_STREETS.filter(st => st.horizontal && !st.quiet).map((st, i) => {
    const sJ = stationAt(st.z0), p = path.point(sJ, 0);
    return {s: sJ, x: p.x, z: st.z0, r: st.r, offset: i * 4};
  }).filter(j => j.s > gate + 5 && j.s < path.length - 4);
  const SIGNAL = 32;
  const mainLight = (j, t) => { const p = (t + SIGNAL - j.offset) % SIGNAL; return p < 14 ? "green" : p < 17 ? "amber" : "red"; };
  const sideLight = (j, t) => { const p = (t + SIGNAL - j.offset) % SIGNAL; return p >= 19.5 && p < 28.5 ? "green" : p >= 28.5 && p < 30.5 ? "amber" : "red"; };
  for (const j of junctions) {
    for (const dir of [1, -1]) {
      const q = path.point(j.s - dir * 8.3, dir * 4.9);      // a metre off the tarmac, beside the stop line
      heads.push({x: q.x, z: q.z, yaw: Math.atan2(-q.tx * dir, -q.tz * dir), state: (t) => mainLight(j, t)});
    }
    // The side street's, beside its own painted line (city-streets.js, 9.5 m from the bridge road).
    for (const side of [-1, 1]) {
      const z = j.z - side * (j.r + .95);
      heads.push({x: path.point(stationAt(z), 0).x + side * 9, z, yaw: side * Math.PI / 2, state: (t) => sideLight(j, t)});
    }
  }
  // The roads meet at a slant: move any post that would stand on one to the nearest kerb.
  for (const h of heads) { Object.assign(h, spot(h.x, h.z)); obstacle(h.x, h.z, .12); }
  // How far ahead a through-road car must stop (Infinity: carry on). Red
  // always stops it; amber only if it can still stop at decel m/s² (its own
  // brakes): one that can't goes through, and the all-red covers it.
  function mainStop(s, dir, v, len = 4.6, decel = 4.5) {
    let best = Infinity;
    for (const j of junctions) {
      const ahead = (j.s - dir * 9 - s) * dir - len / 2;
      if (ahead < -.5 || ahead > 90) continue;
      const st = mainLight(j, clock);
      if (st === "red" ? ahead > 0 : st === "amber" && ahead > v * v / (2 * decel)) best = Math.min(best, ahead);
    }
    return best;
  }
  const lightGeo = merge([box(.13, 3.1, .13, 0, 1.55, 0), box(.36, 1.0, .3, 0, 3.55, 0)]);
  instanced(lightGeo, new T.MeshLambertMaterial({color: "#2b3230"}), heads.map(h => placed(h.x, 0, h.z, h.yaw)), "City traffic lights", true);
  const bulbs = instanced(new T.BoxGeometry(.2, .2, .06), new T.MeshBasicMaterial(),
    heads.flatMap(h => [3.85, 3.55, 3.25].map(y => placed(h.x + Math.sin(h.yaw) * .16, y, h.z + Math.cos(h.yaw) * .16, h.yaw))), "City traffic light bulbs");
  const BULB = {red: [new T.Color("#ff3b30"), new T.Color("#4a1612")], amber: [new T.Color("#ffb52e"), new T.Color("#4a3410")], green: [new T.Color("#3dff8a"), new T.Color("#123a22")]};
  function lightFor(axis, t) {
    const p = (t + (axis === "ns" ? LIGHT_CYCLE / 2 : 0)) % LIGHT_CYCLE;
    return p < 9 ? "green" : p < 11 ? "amber" : "red";
  }
  function paintBulbs(t) {
    let changed = false;
    heads.forEach((h, i) => {
      const on = h.state(t);
      if (on === h.shown) return;
      h.shown = on; changed = true;
      ["red", "amber", "green"].forEach((c, j) => bulbs.setColorAt(i * 3 + j, BULB[c][on === c ? 0 : 1]));
    });
    if (changed) bulbs.instanceColor.needsUpdate = true;
  }

  /* ---- the cars ---- */
  const cars = [];
  let paintIndex = 0;
  const loops = LOOPS.map((spec, li) => {
    const pts = lanePoints(spec.corners), length = pts.length;
    // Gates: a stop line before each light, and before each crossing of the bridge road.
    const gates = [];
    pts.forEach(([x, z], i) => {
      const [nx, nz] = pts[(i + 1) % length];
      for (const [jx, jz] of LIGHTS) {
        const d = Math.hypot(x - jx, z - jz), dn = Math.hypot(nx - jx, nz - jz);
        if (d > 8.5 && dn <= 8.5) gates.push({i, kind: "light", axis: Math.abs(nx - x) > Math.abs(nz - z) ? "ew" : "ns"});
      }
      if (!onMainRoad(x, z, 7) && onMainRoad(nx, nz, 7)) {
        const j = junctions.reduce((a, b) => Math.hypot(b.x - nx, b.z - nz) < Math.hypot(a.x - nx, a.z - nz) ? b : a);
        gates.push({i, kind: "cross", x: nx, z: nz, j});
      }
    });
    for (let k = 0; k < spec.cars; k++) {
      cars.push({loop: li, s: (k + .5) * length / spec.cars, v: SPEED * (.8 + .1 * k), paint: PAINTS[paintIndex++ % PAINTS.length], wait: 0, x: 0, z: 0, yaw: 0});
    }
    return {pts, length, gates};
  });
  const carGeo = merge([box(1.8, .62, 4.1, 0, .55, 0), box(1.62, .3, .5, 0, .72, 1.75)]);
  const cabinGeo = box(1.56, .58, 2.0, 0, 1.15, -.25);
  const body = instanced(carGeo, new T.MeshLambertMaterial(), cars.map(() => new T.Matrix4()), "City cars", true);
  cars.forEach((c, i) => body.setColorAt(i, new T.Color(c.paint)));
  const cabin = instanced(cabinGeo, new T.MeshLambertMaterial({color: "#2c3640"}), cars.map(() => new T.Matrix4()), "City car cabins", true);
  const wheelGeo = merge([[-.82, 1.35], [.82, 1.35], [-.82, -1.35], [.82, -1.35]].map(([x, z]) => new T.CylinderGeometry(.33, .33, .24, 10).rotateZ(Math.PI / 2).translate(x, .33, z)));
  const wheels = instanced(wheelGeo, new T.MeshLambertMaterial({color: "#1d1f22"}), cars.map(() => new T.Matrix4()), "City car wheels");
  const lampsGeo = merge([box(.34, .14, .06, -.6, .66, 2.06), box(.34, .14, .06, .6, .66, 2.06)]);
  const tailGeo = merge([box(.34, .14, .06, -.6, .7, -2.06), box(.34, .14, .06, .6, .7, -2.06)]);
  const headLamps = instanced(lampsGeo, new T.MeshBasicMaterial({color: "#d8d2c0"}), cars.map(() => new T.Matrix4()), "City car headlamps");
  const tailLamps = instanced(tailGeo, new T.MeshBasicMaterial({color: "#6e1a12"}), cars.map(() => new T.Matrix4()), "City car tail lamps");
  const carMeshes = [body, cabin, wheels, headLamps, tailLamps];
  for (const mesh of carMeshes) mesh.frustumCulled = false;   // they move: never cull on a stale bounding sphere

  function at(loop, s) {
    const {pts, length} = loops[loop], i = Math.floor(((s % length) + length) % length), f = s - Math.floor(s);
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % length];
    const [px,pz] = pts[(i+length-1)%length], [nx,nz] = pts[(i+2)%length];
    return [ax + (bx - ax) * f, az + (bz - az) * f,
      Math.atan2((bx-px)*(1-f)+(nx-ax)*f, (bz-pz)*(1-f)+(nz-az)*f)];
  }
  function blocked(c, others) {
    const loop = loops[c.loop];
    // The car ahead on the same loop.
    for (const o of cars) {
      if (o === c || o.loop !== c.loop) continue;
      const ahead = ((o.s - c.s) % loop.length + loop.length) % loop.length;
      if (ahead < GAP) return true;
    }
    // Any car (the player's included) just in front, on any loop or the bridge
    // road. Once out on the bridge road it clears the junction; it stops there
    // only for something right at its bumper.
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), crossing = onMainRoad(c.x, c.z, 7.5);
    for (const b of others) {
      const dx = b.x - c.x, dz = b.z - c.z, along = dx * fx + dz * fz;
      if (along > 0 && along < (crossing ? 3.5 : 8) && Math.abs(dx * fz - dz * fx) < 2.4) return true;
    }
    for (const o of cars) {
      if (o === c || o.loop === c.loop) continue;
      const dx = o.x - c.x, dz = o.z - c.z, along = dx * fx + dz * fz;
      if (along > 0 && along < 7 && Math.abs(dx * fz - dz * fx) < 2.2) return true;
    }
    // Stop lines: within 10 m of a gate that says no.
    const here = Math.floor(c.s) % loop.length;
    for (const g of loop.gates) {
      const to = (g.i - here + loop.length) % loop.length;
      if (to > 10 || to < 1) continue;
      if (g.kind === "light" && lightFor(g.axis, clock) !== "green" && to > 2) return true;
      if (g.kind === "cross") {
        // The cross street's own signal, and never into a car still in the junction.
        if (sideLight(g.j, clock) !== "green" && to > 2) return true;
        if (others.some(b => Math.hypot(b.x - g.x, b.z - g.z) < 8)) return true;
      }
    }
    return false;
  }
  let clock = 0, awake = false;
  const lampOff = new T.Color("#6d6a62"), lampOn = new T.Color("#ffe2a8");
  // Called by game.js whenever the light changes (m: 0 day .. 1 night).
  function paint(m) {
    headMat.color.lerpColors(lampOff, lampOn, m);
    sheen.value = .043 * (1-m);
    rooms.count = Math.round(rooms.instanceMatrix.count * m);
    rooms.visible = rooms.count > 0;
    pools.material.opacity = m * .43; pools.visible = m > .02;
    headLamps.material.color.set(m > .5 ? "#fff6dc" : "#d8d2c0");
    tailLamps.material.color.set(m > .5 ? "#ff3b30" : "#6e1a12");
  }
  function step(dt, state, still, bodies = () => []) {
    const near = Math.hypot(state.x - CENTRE.x, state.z - CENTRE.z) < AWAKE;
    if (near !== awake) { awake = near; group.visible = near; }
    if (!awake) return;
    clock += dt;
    paintBulbs(clock);
    updateCommuters(dt, state.mix, still);
    const others = bodies();
    for (const c of cars) {
      c.wait = Math.max(0, c.wait - dt);
      const stop = c.wait > 0 || blocked(c, others);
      const target = stop ? 0 : SPEED * (c.loop === 0 ? .85 : 1);
      c.v += Math.max(-6 * dt, Math.min(2 * dt, target - c.v));
      c.s = (c.s + c.v * dt) % loops[c.loop].length;
      [c.x, c.z, c.yaw] = at(c.loop, c.s);
    }
    cars.forEach((c, i) => {
      const mtx = placed(c.x, 0, c.z, c.yaw);
      for (const mesh of carMeshes) mesh.setMatrixAt(i, mtx);
    });
    for (const mesh of carMeshes) mesh.instanceMatrix.needsUpdate = true;
  }
  // The player's car (a rectangle) against the town cars: the one it touched, or null.
  function hitTest(me) {
    if (!awake) return null;
    for (const c of cars) {
      const dx = c.x - me.x, dz = c.z - me.z;
      if (dx * dx + dz * dz > 36) continue;
      // Two rectangles: the player's four corners in the car's frame, and its centre line.
      const sn = Math.sin(c.yaw), cs = Math.cos(c.yaw), msn = Math.sin(me.yaw), mcs = Math.cos(me.yaw);
      for (const [a, b] of [[me.hl, me.hw], [me.hl, -me.hw], [-me.hl, me.hw], [-me.hl, -me.hw], [me.hl, 0]]) {
        const px = me.x + msn * a + mcs * b - c.x, pz = me.z + mcs * a - msn * b - c.z;
        if (Math.abs(px * sn + pz * cs) < 2.05 && Math.abs(px * cs - pz * sn) < .9) { c.wait = 2.5; c.v = 0; return c; }
      }
    }
    return null;
  }
  return {step, hitTest, paint, mainStop, junctions: () => junctions.map(j => ({s: +j.s.toFixed(1), main: mainLight(j, clock), side: sideLight(j, clock)})), cars: () => cars.map(c => ({loop: c.loop, x: +c.x.toFixed(1), z: +c.z.toFixed(1), v: +c.v.toFixed(2)})),
    lights: (t = clock) => ({ew: lightFor("ew", t), ns: lightFor("ns", t)}), counts: () => ({lamps: lamps.length, heads: heads.length, cars: cars.length})};
}
