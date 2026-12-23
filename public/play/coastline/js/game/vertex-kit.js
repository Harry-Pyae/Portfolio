/*
  Boxes, posts and balls with their colour in the vertices, merged into one mesh:
    const k = kit(); k.box(x, y, z, w, h, d, "#hex"); k.mesh("Name", parent);
*/
import * as T from "../vendor/three-0.186.1/three.module.js";
import { mergeGeometries } from "../vendor/three-0.186.1/addons/utils/BufferGeometryUtils.js";

const C = new T.Color();
export function kit() {
  const parts = [];
  const add = (g, hex) => {
    g = g.index ? g.toNonIndexed() : g; g.deleteAttribute("uv");
    const n = g.attributes.position.count, c = new Float32Array(n * 3); C.set(hex); for (let i = 0; i < n; i++) c.set([C.r, C.g, C.b], i * 3);
    g.setAttribute("color", new T.BufferAttribute(c, 3)); parts.push(g); return g;
  };
  return {
    add, parts,
    box: (x, y, z, w, h, d, hex, yaw = 0) => add(new T.BoxGeometry(w, h, d).rotateY(yaw).translate(x, y, z), hex),
    post: (x, y, z, r, h, hex, r2 = r) => add(new T.CylinderGeometry(r2, r, h, 9).translate(x, y, z), hex),
    ball: (x, y, z, r, hex, sy = 1) => add(new T.IcosahedronGeometry(r, 1).scale(1, sy, 1).translate(x, y, z), hex),
    mesh(name, parent, material = new T.MeshLambertMaterial({ vertexColors: true })) { const m = new T.Mesh(mergeGeometries(parts), material); parts.length = 0; m.name = name; m.castShadow = m.receiveShadow = true; parent.add(m); return m; }
  };
}
