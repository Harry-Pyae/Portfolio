import * as T from "../vendor/three-0.186.1/three.module.js";

export function picnicShelter(parent, lawn, ground, solid, name, stripeColour) {
  // A striped sailcloth canopy. Keep its open ends facing the trail and the water.
  const postFeet = [], canopy = new T.Group();
  canopy.name = name;
  canopy.rotation.y = lawn.yaw;
  const elevation = ground(lawn.x,lawn.z);
  canopy.position.set(lawn.x,elevation,lawn.z);
  parent.add(canopy);
  const box = new T.BoxGeometry();
  const boards = new T.InstancedMesh(box, new T.MeshLambertMaterial({color:"#86694f"}), 6);
  const frame = new T.Matrix4(), cs = Math.cos(lawn.yaw), sn = Math.sin(lawn.yaw);
  let board = 0;
  for (const u of [-2.15, 2.15]) {
    for (const v of [-1.72, 1.72]) {
      const x = lawn.x + cs*u + sn*v, z = lawn.z - sn*u + cs*v;
      const base = ground(x, z) - elevation, height = 2.65 - base;
      boards.setMatrixAt(board++, frame.makeScale(.14, height, .14).setPosition(u, base + height/2, v));
      postFeet.push({x, z}); solid(x, z, .12);
    }
    boards.setMatrixAt(board++, frame.makeScale(.12, .14, 3.93).setPosition(u, 2.61, 0));
  }
  boards.castShadow = boards.receiveShadow = true; canopy.add(boards);
  const lampGlass = new T.MeshBasicMaterial({color:"#ffd591"});
  const eaveLights = new T.InstancedMesh(new T.SphereGeometry(.071, 8, 6), lampGlass, 8);
  let bulb = 0;
  for (const u of [-2.15,2.15]) for (const v of [-1.45,-.5,.5,1.45]) {
    eaveLights.setMatrixAt(bulb++, frame.makeTranslation(u,2.5,v));
  }
  eaveLights.visible = false; canopy.add(eaveLights);
  const positions = [], colors = [], indices = [];
  const bands = [new T.Color("#eedfbd"), new T.Color(stripeColour)];
  for (let stripe = 0; stripe < 9; stripe++) {
    const z = -2 + stripe * 4/9, color = bands[stripe % 2];
    for (const v of [z, z + 4/9]) for (const [u, y] of [[-2.38, 2.62], [0, 3.18], [2.38, 2.62]]) {
      positions.push(u, y, v); colors.push(color.r, color.g, color.b);
    }
    const i = stripe * 6;
    indices.push(i, i+3, i+1, i+1, i+3, i+4, i+1, i+4, i+2, i+2, i+4, i+5);
  }
  const fabric = new T.BufferGeometry();
  fabric.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  fabric.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  fabric.setIndex(indices); fabric.computeVertexNormals();
  const sail = new T.Mesh(fabric, new T.MeshLambertMaterial({vertexColors: true, side: T.DoubleSide}));
  sail.castShadow = sail.receiveShadow = true; canopy.add(sail);
  const centre = canopy.getWorldPosition(new T.Vector3());
  return { postFeet, eaveLights, centre, cs, sn };
}
