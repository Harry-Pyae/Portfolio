/*
  FAIRFIELD'S PARKING. Two car parks at the Glasshouse, two rows each across an
  aisle, and a kerbside row at the market and at the fair. Some spaces hold
  other cars; any free one will do to get out at. In the district's own metres.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";
import { kit } from "./vertex-kit.js";

const LOTS = [{ x0: 813, x1: 879, gate: 864 }, { x0: 963, x1: 1029, gate: 978 }];
const Z0 = 1366.2, Z1 = 1384.6, ROAD = 1396.4, KERBSIDE = 1405.05, PI = Math.PI;
const TAR = "#5f6664", LINE = "#eef0e4", KERB = "#b9c4ba", GRASS = "#8c9f58";
const ROWS = [{ id: "market", x: 864, n: 5, free: [0, 2, 3] }, { id: "fair", x: 992.5, n: 5, free: [0, 2] }];

export function createParking({ group, tree, trafficCar, obstacle, batchParked, DX, DZ }) {
  const k = kit(), spaces = [], cars = [];
  let seed = 29; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const park = (x, z, yaw) => {
    const car = trafficCar(null); car.position.set(x + DX, .1, z + DZ); car.rotation.y = yaw; group.parent.add(car); cars.push(car);
    for (const q of [-1.15, 1.15]) obstacle(x + Math.sin(yaw) * q, z + Math.cos(yaw) * q, 1, { obj: car });
  };
  for (const L of LOTS) {
    const cx = (L.x0 + L.x1) / 2, w = L.x1 - L.x0, STEP = 2.75, n = Math.floor((w - .6) / STEP);
    k.box(cx, .13, (Z0 + Z1) / 2, w, .06, Z1 - Z0, TAR); k.box(L.gate, .13, (Z1 + ROAD) / 2, 7, .06, ROAD - Z1, TAR);
    for (const [x, z, a, d] of [[cx, Z0 - .15, w + .6, .3], [L.x0 - .15, (Z0 + Z1) / 2, .3, Z1 - Z0], [L.x1 + .15, (Z0 + Z1) / 2, .3, Z1 - Z0], [(L.x0 + L.gate - 3.5) / 2, Z1 + .15, L.gate - 3.5 - L.x0, .3], [(L.gate + 3.5 + L.x1) / 2, Z1 + .15, L.x1 - L.gate - 3.5, .3]]) k.box(x, .19, z, a, .2, d, KERB);
    // A hedge and trees between the near row and the street.
    for (const [a, b] of [[L.x0, L.gate - 4], [L.gate + 4, L.x1]]) {
      const m = (a + b) / 2, d = b - a;
      k.box(m, .2, Z1 + 1.5, d, .2, 2.2, GRASS); k.box(m, .72, Z1 + 1.9, d - .8, .95, .8, "#4c7a55"); k.box(m, 1.2, Z1 + 1.9, d - .9, .08, .7, "#5f9163");
      for (let x = a + 4; x < b - 2; x += 9.5) { tree(k, x, Z1 + 1, 4.4 + rnd(), "#8fa04a"); obstacle(x, Z1 + 1, .35); }
    }
    for (const [row, near] of [[Z0 + 2.75, 0], [Z1 - 2.75, 1]]) for (let i = 0; i < n; i++) {
      const x = L.x0 + .3 + STEP * (i + .5), gate = near && Math.abs(x - L.gate) < 3.5 + STEP / 2;
      if (!(gate && Math.abs(x - STEP / 2 - L.gate) < 3.4)) k.box(x - STEP / 2, .168, row, .1, .02, 5.2, LINE);
      if (gate) continue;
      if (i === n - 1) k.box(x + STEP / 2, .168, row, .1, .02, 5.2, LINE);
      if (i % 7 === 3) { k.box(x, .21, row, 2.3, .2, 5, KERB); k.box(x, .28, row, 1.9, .14, 4.6, GRASS); tree(k, x, row, 4.6 + rnd(), "#7d9450"); obstacle(x, row, .35); continue; }
      k.box(x, .24, row + (near ? 2.2 : -2.2), 1.7, .16, .22, "#cbd3c8");   // the wheel stop
      if (rnd() < .52) park(x + (rnd() - .5) * .16, row, (rnd() < .7 ? PI : 0) + (near ? PI : 0));
      else spaces.push({ id: "glasshouse", x, z: row, yaw: 0, l: .9, w: .75 });
    }
    for (const x of [L.x0 + w * .3, L.x0 + w * .7]) for (const d of [-1, 1]) {
      const g = new T.Shape([[-1.3, -.09], [.3, -.09], [.3, -.35], [1.1, 0], [.3, .35], [.3, .09], [-1.3, .09]].map(([a, b]) => new T.Vector2(a * d, b)));
      k.add(new T.ShapeGeometry(g).rotateX(-PI / 2).translate(x, .172, (Z0 + Z1) / 2 + d * 1.7), LINE);
    }
  }
  // Kerbside, nose to tail: 6.4 m a space.
  for (const R of ROWS) {
    const w = R.n * 6.4; k.box(R.x + w / 2, .13, KERBSIDE - .2, w, .06, 2.9, TAR); k.box(R.x + w / 2, .19, KERBSIDE + 1.35, w + .4, .2, .24, KERB);
    for (let i = 0; i <= R.n; i++) k.box(R.x + i * 6.4, .168, KERBSIDE - .1, .1, .02, 2.5, LINE);
    for (let i = 0; i < R.n; i++) { const x = R.x + (i + .5) * 6.4; if (R.free.includes(i)) spaces.push({ id: R.id, x, z: KERBSIDE - .1, yaw: PI / 2, l: 1, w: .8 }); else park(x + (rnd() - .5) * .4, KERBSIDE - .1, PI / 2); }
  }
  k.mesh("Fairfield parking", group);
  batchParked(cars.slice(0, cars.length >> 1)); batchParked(cars.slice(cars.length >> 1));
  return {
    // A space to start from for each place (the Glasshouse's is the one nearest its doors), on the map.
    bay(id) { const near = spaces.filter((p) => p.id === id).sort((a, b) => Math.abs(a.x - 921) - Math.abs(b.x - 921))[0]; return { x: near.x + DX, z: near.z + DZ, yaw: near.yaw }; },
    // The place a free space belongs to, if the car stands squarely in one.
    at(x, z, yaw) {
      for (const p of spaces) {
        const dx = x - DX - p.x, dz = z - DZ - p.z, s = Math.sin(p.yaw), c = Math.cos(p.yaw);
        if (Math.abs(dx * s + dz * c) < p.l && Math.abs(dx * c - dz * s) < p.w && Math.abs(Math.cos(yaw - p.yaw)) > .94) return p.id;
      }
      return "";
    },
    tarmac(x, z) {
      x -= DX; z -= DZ;
      return LOTS.some((L) => (x > L.x0 && x < L.x1 && z > Z0 && z < Z1) || (Math.abs(x - L.gate) < 3.5 && z >= Z1 && z < ROAD)) ||
        ROWS.some((R) => x > R.x && x < R.x + R.n * 6.4 && Math.abs(z - KERBSIDE + .2) < 1.5);
    }
  };
}
