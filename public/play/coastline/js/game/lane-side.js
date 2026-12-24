/*
  ALONG ORCHARD ROAD. A brook that runs under the road by a small stone bridge
  and on to the river, dry-stone walls with a gate in each, an honesty stall
  and a mailbox by the farm, and broad oaks standing on their own.
  Everything is solid from the first moment; `taken` keeps the scatter off it.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";
import { mergeGeometries } from "../vendor/three-0.186.1/addons/utils/BufferGeometryUtils.js";
import { Path, ribbon } from "./road.js";

const C = new T.Color(), BROOK = 304, HALF = 6;
const WALLS = [[318, 364, 9.4, 340], [566, 604, -9.4, 584]];   // from, to, offset, its gate
const OAKS = [[228, -19, 1], [296, -24, 1.15], [352, 26, 1.1], [448, -20, .95], [574, -22, 1.2], [664, 24, 1.05], [722, -17, .9]];

function kit() {
  const parts = [];
  const add = (g, hex, shade) => {
    g = g.index ? g.toNonIndexed() : g; g.deleteAttribute("uv"); g.computeVertexNormals();
    const p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { C.set(hex); if (shade) C.multiplyScalar(shade(p.getY(i), g.attributes.normal.getY(i), i)); C.toArray(c, i * 3); }
    g.setAttribute("color", new T.BufferAttribute(c, 3)); parts.push(g);
  };
  return { add, box: (x, y, z, w, h, d, hex, rz = 0) => add(new T.BoxGeometry(w, h, d).rotateZ(rz).translate(x, y, z), hex), done: () => mergeGeometries(parts) };
}

// A flared trunk, three boughs that thin toward their ends, and three crowns with knots of leaves at the edges.
function oak() {
  const k = kit(), v = new T.Vector3(), centre = new T.Vector3(), bark = (y) => .55 + y * .06, leaf = (y, up, i) => .42 + y * .062 + up * .2 + .07 * Math.sin(i / 3 | 0);
  k.add(new T.LatheGeometry([[.45, 0], [.29, .6], [.24, 2.4], [.18, 4.1]].map(([x, y]) => new T.Vector2(x, y)), 9), "#6b4c36", bark);
  for (const [x, y, z] of [[-2.1, 4.3, -.5], [2.3, 4.1, .6], [.3, 5, -1]]) {
    const path = new T.CatmullRomCurve3([new T.Vector3(0, 2, 0), new T.Vector3(x * .4, 3.1, z * .4), new T.Vector3(x, y, z)]), g = new T.TubeGeometry(path, 5, .17, 6, false), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 7) / 5; path.getPointAt(t, centre); v.fromBufferAttribute(p, i).lerp(centre, .55 * t); p.setXYZ(i, v.x, v.y, v.z); }
    k.add(g, "#6b4c36", bark);
  }
  for (const [x, y, z, w, h, d] of [[0, 5.9, -.3, 6.4, 4.4, 5.6], [-2.7, 4.6, .4, 4.8, 3.2, 4.2], [2.7, 4.7, -.3, 4.9, 3.5, 4.3]]) {
    const g = new T.IcosahedronGeometry(.5, 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + .1 * Math.sin(v.x * 23 + v.z * 13) * Math.cos(v.y * 25)); p.setXYZ(i, x + w * v.x, y + h * v.y, z + d * v.z); }
    k.add(g, "#8d9a44", leaf);
    for (let j = 0; j < 5; j++) { const a = j * 2.4 + x; k.add(new T.IcosahedronGeometry(1.35, 0).scale(1, .8, 1).translate(x + Math.sin(a) * w * .36, y + .6 * Math.cos(a * 2), z + Math.cos(a) * d * .36), "#8d9a44", leaf); }
  }
  return k.done();
}

export function laneSide({ world, road, river, water, clear, taken, obstacle, at, farm }) {
  const group = new T.Group(); group.name = "Along Orchard Road"; world.add(group);
  const paint = new T.MeshLambertMaterial({ vertexColors: true }), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3();
  let seed = 23; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const mesh = (g, m, name, cast = true) => { const o = new T.Mesh(g, m); o.name = name; o.castShadow = cast; o.receiveShadow = true; group.add(o); return o; };

  /* the brook: down from the north, under the road, out into the river */
  const line = [[-3, -84], [5, -58], [-4, -34], [0, -14], [0, 0], [0, 14]].map(([s, d]) => road.point(BROOK + s, d)).map((p) => [p.x, p.z]);
  { const q = river.nearest(...line.at(-1)), end = river.sample(q.s), [x, z] = line.at(-1); for (const [t, off] of [[.3, 5], [.62, -5], [.97, 0]]) { const k = Math.max(0, 1 - 34 / q.dist) * t; line.push([x + (end.x - x) * k + end.tx * off, z + (end.z - z) * k + end.tz * off]); } }
  const brook = new Path(line);
  mesh(ribbon(brook, 0, brook.length, -2.1, 2.1, .02, 1.5), new T.MeshLambertMaterial({ color: "#a39a83" }), "Brook bed", false);
  mesh(ribbon(brook, 0, brook.length, -1.3, 1.3, .034, 1.5), water, "Brook", false);
  for (let s = 0; s < brook.length; s += 4) { const p = brook.sample(s); taken.push([p.x, p.z, 3]); }

  /* dry stone: three courses and a row of copes, each stone its own size and lean */
  const stones = [], gates = [];
  const course = (s0, s1, d, solid = true) => {
    for (let row = 0; row < 4; row++) for (let s = s0 + (row % 2) * .24; s < s1;) {
      const cope = row === 3, w = cope ? .26 + rnd() * .1 : .4 + rnd() * .3, p = road.point(s + w / 2, d + (rnd() - .5) * .07);
      stones.push([p.x, .14 + row * .25 + (cope ? .05 : 0), p.z, Math.atan2(-p.tz, p.tx), w * .62, cope ? .22 : .17, cope ? .24 : .27 - row * .02, (rnd() - .5) * .16]);
      s += w;
    }
    for (let s = s0; s <= s1; s += 1.1) { const p = road.point(s, d); if (solid) obstacle(p.x, p.z, .32); taken.push([p.x, p.z, 1.6]); }
  };
  for (const [s0, s1, d, g] of WALLS) { course(s0, g - 1.8, d); course(g + 1.8, s1, d); gates.push([g, d]); }
  for (const d of [-5.75, 5.75]) course(BROOK - HALF, BROOK + HALF, d);
  const wall = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), new T.MeshLambertMaterial({ color: "#ffffff", flatShading: true }), stones.length); wall.name = "Dry stone";
  stones.forEach(([x, y, z, yaw, w, h, dd, lean], i) => { wall.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, yaw, lean, "YXZ")), S.set(w, h, dd))); wall.setColorAt(i, C.set(["#a9a294", "#968f82", "#b6ab97", "#8d8a80"][i % 4]).multiplyScalar(.88 + rnd() * .2)); });
  wall.castShadow = wall.receiveShadow = true; wall.computeBoundingSphere(); group.add(wall);

  /* a five-barred gate in each wall */
  { const k = kit(), oakwood = "#8a6a48"; for (const x of [-1.62, 1.62]) k.box(x, .68, 0, .16, 1.36, .16, "#6f5439"); for (let i = 0; i < 5; i++) k.box(0, .24 + i * .22, 0, 3.05, .085, .05, oakwood); for (const x of [-1.46, 0, 1.46]) k.box(x, .68, .05, .09, 1.06, .04, oakwood); k.box(-.73, .68, .06, 1.72, .08, .03, oakwood, .56); k.box(1.4, .98, .1, .2, .06, .06, "#3c4448");
    const m = new T.InstancedMesh(k.done(), paint, gates.length); m.name = "Field gates"; m.castShadow = m.receiveShadow = true;
    gates.forEach(([s, d], i) => { const p = road.point(s, d); m.setMatrixAt(i, at(p.x, p.z, Math.atan2(-p.tz, p.tx))); for (const o of [-1.5, -.5, .5, 1.5]) { const q = road.point(s + o, d); obstacle(q.x, q.z, .3); taken.push([q.x, q.z, 2]); } }); m.computeBoundingSphere(); group.add(m); }

  /* the honesty stall, beside the farm's path, and the mailbox at the road */
  const s0 = road.point(268, 13.6), face = Math.atan2(s0.tz, -s0.tx);   // it faces the path
  { const k = kit(), timber = "#7b5a3c"; for (const x of [-1.05, 1.05]) for (const z of [-.42, .42]) k.box(x, z < 0 ? 1.12 : 1.02, z, .09, z < 0 ? 2.24 : 2.04, .09, timber);
    k.box(0, .82, .1, 2.2, .07, .92, "#a9835a"); k.box(0, .42, -.12, 2.1, .05, .5, "#a9835a"); k.box(0, 1.28, -.4, 2.16, .05, .3, "#a9835a");
    for (let i = 0; i < 8; i++) k.add(new T.BoxGeometry(.31, .06, 1.5).rotateX(.14).translate(-1.085 + i * .31, 2.2, 0), i % 2 ? "#f3dfb9" : "#316c68");
    [["#a93f3a", -.8], ["#7a4a73", -.27], ["#e0a53b", .26]].forEach(([hex, x]) => { k.box(x, .92, .14, .46, .13, .56, "#c9a572"); for (let i = 0; i < 9; i++) k.add(new T.IcosahedronGeometry(.075, 1).translate(x - .13 + (i % 3) * .13, 1.02, -.03 + Math.floor(i / 3) * .16), hex); });
    for (let i = 0; i < 4; i++) k.add(new T.CylinderGeometry(.07, .07, .17, 9).translate(-.75 + i * .3, 1.39, -.4), ["#b5762c", "#a93f3a", "#d9a441", "#7a4a73"][i]);
    k.box(.8, .95, .2, .26, .2, .2, "#316c68"); k.box(.8, 1.055, .2, .12, .012, .025, "#12282a");
    const m = mesh(k.done(), paint, "Honesty stall"); m.position.set(s0.x, 0, s0.z); m.rotation.y = face; obstacle(s0.x, s0.z, 1.2); taken.push([s0.x, s0.z, 4]);
    if (farm) (farm.avoid ??= []).push({ x: s0.x, z: s0.z, w: 1.45, d: .85, yaw: face }); }
  { const p = road.point(252, 6.9), k = kit(); k.box(0, .55, 0, .1, 1.1, .1, "#7b5a3c"); k.box(0, 1.14, 0, .26, .16, .46, "#a63c2c"); k.add(new T.CylinderGeometry(.13, .13, .46, 12, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).translate(0, 1.22, 0), "#a63c2c"); k.box(.15, 1.31, -.08, .02, .2, .04, "#f3dfb9");
    const m = mesh(k.done(), paint, "Mailbox"); m.position.set(p.x, 0, p.z); m.rotation.y = Math.atan2(-p.tx, -p.tz) + Math.PI / 2; obstacle(p.x, p.z, .16); taken.push([p.x, p.z, 2]); }

  /* the oaks */
  const spots = OAKS.map(([s, d, k]) => ({ ...road.point(s, d), k })).filter((p) => clear(p.x, p.z, 8)), leaves = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const trees = new T.InstancedMesh(oak(), leaves, spots.length); trees.name = "Oaks"; trees.castShadow = trees.receiveShadow = true;
  spots.forEach((p, i) => { trees.setMatrixAt(i, at(p.x, p.z, i * 2.1, p.k)); obstacle(p.x, p.z, .5); taken.push([p.x, p.z, 6]); }); trees.computeBoundingSphere(); group.add(trees);
  return {
    stall: { ...road.point(268, 16.4) }, oaks: spots.length, stones: stones.length,
    season(n) { leaves.color.set(["#dfffc4", "#ffffff", "#ffbf78", "#c9cfca"][n] || "#ffffff"); }
  };
}
