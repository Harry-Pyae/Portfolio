import * as T from "../vendor/three-0.186.1/three.module.js";

// Animate axle pivots, never the individual meshes beneath a glTF wheel.
export function wheelRig(root) {
  const wheels = [];
  root.traverse(w => {
    if (!/^(Van)?Wheel(FL|FR|RL|RR)\d*$/.test(w.name)) return;
    const size = new T.Box3().setFromObject(w).getSize(new T.Vector3());
    w.rotation.order = "YXZ";
    wheels.push({ node: w, radius: Math.max(size.y, size.z) / 2, front: /WheelF/.test(w.name) });
  });
  const front = wheels.filter(w => w.front), rear = wheels.filter(w => !w.front);
  return {
    wheelbase: front.length && rear.length ? Math.abs(front[0].node.position.z - rear[0].node.position.z) : 2.84,
    spin(distance) { for (const w of wheels) if (w.radius > 0) w.node.rotation.x += distance / w.radius; },
    steer(angle) { for (const w of front) w.node.rotation.y = angle; }
  };
}
