/*
  PAPER BOATS from the bank: each is folded from an old chart, goes out with the
  push it is given and then rides the current away. All of them are one draw call.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";

const MAX = 10, TINTS = ["#f3efe0", "#9fd0cb", "#f0c987", "#e8a78f"], LIFE = 150;

export function paperBoats(world, bank, yaw, water) {
  const hull = new T.BufferGeometry(), a = .47, w = .17, h = .13;
  const v = [[-a, h, 0], [a, h, 0], [0, 0, -w * .4], [0, 0, w * .4], [0, h, -w], [0, h, w], [0, h * 1.9, 0]], f = [[0, 4, 2], [4, 1, 2], [0, 3, 5], [5, 3, 1], [0, 2, 3], [1, 3, 2], [0, 5, 6], [5, 1, 6], [0, 6, 4], [4, 6, 1]];
  hull.setAttribute("position", new T.Float32BufferAttribute(f.flat().flatMap((i) => v[i]), 3)); hull.computeVertexNormals();
  const paper = new T.MeshLambertMaterial({ side: T.DoubleSide, emissive: "#ffb25e", emissiveIntensity: 0 });
  const fleet = new T.InstancedMesh(hull, paper, MAX); fleet.name = "Paper boats"; fleet.count = 0; fleet.frustumCulled = false; world.add(fleet);
  for (let i = 0; i < MAX; i++) fleet.setColorAt(i, new T.Color(TINTS[0]));
  const boats = [], M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(2.1, 2.1, 2.1), C = new T.Color();
  const sn = Math.sin(yaw), cs = Math.cos(yaw), at = { x: bank.x - cs * 2.35, z: bank.z + sn * 2.35 };
  let made = 0, clock = 0;
  const lines = ["Off she goes, chart and all.", "A bit of a list to port. She'll do.", "That one's making for the sea."];
  return {
    action: { ...at, r: 1.3, view: yaw, label: () => "Float a paper boat", run() { if (boats.length === MAX) boats.shift(); boats.push({ t: 0, own: made * 2.4, hex: TINTS[made % TINTS.length] }); return lines[made++ % lines.length]; } },
    get count() { return boats.length; },
    step(dt, dark, still) {
      if (!boats.length) { fleet.count = 0; return; }
      clock += dt; paper.emissiveIntensity = .45 * dark;
      while (boats.length && boats[0].t > LIFE) boats.shift();
      boats.forEach((b, i) => {
        b.t += dt;
        const out = 6.6 + 14 * (1 - Math.exp(-b.t / 13)), along = .36 * b.t * Math.min(1, b.t / 6) + .3 * Math.sin(b.t * .4 + b.own), sink = Math.max(0, b.t - LIFE + 6) * .06;
        P.set(at.x + sn * out - cs * along, .37 - water - sink + (still ? 0 : .025 * Math.sin(clock * 1.7 + b.own)), at.z + cs * out + sn * along);
        Q.setFromEuler(E.set(still ? 0 : .06 * Math.sin(clock * 1.3 + b.own), yaw + 1.3 + .5 * Math.sin(b.t * .16 + b.own), still ? 0 : .08 * Math.cos(clock * 1.1 + b.own)));
        fleet.setMatrixAt(i, M.compose(P, Q, S)); fleet.setColorAt(i, C.set(b.hex));
      });
      fleet.count = boats.length; fleet.instanceMatrix.needsUpdate = fleet.instanceColor.needsUpdate = true;
    }
  };
}
