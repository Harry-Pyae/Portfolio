import { Float32BufferAttribute } from "../vendor/three-0.186.1/three.module.js";

// The new coachwork shares the original axles, wheel rigs and paint slots.
// Leave the complete old model in place if the optional download failed.
export function fitPanels(kit, file) {
  if (!kit || !file) return;
  for (const name of ["Hatch", "Van", "Tractor"]) {
    const vehicle = kit.getObjectByName(name);
    const panels = file.scene.getObjectByName(name + "Shell");
    const roof = name === "Hatch" && file.scene.getObjectByName("UpperHatch");
    if (!vehicle || !panels || (name === "Hatch" && !roof)) continue;
    for (const part of [...vehicle.children]) if (!part.name.includes("Wheel")) part.removeFromParent();
    // The parked tractor is also baked into the static scenery mesh.
    // Convert positions before its world translation can overflow packed shorts.
    if (name === "Tractor") panels.traverse(o => {
      if (!o.isMesh) return;
      const p = o.geometry.attributes.position;
      const a = new Float32BufferAttribute(new Float32Array(p.count * 3), 3);
      for (let i=0;i<p.count;i++) a.setXYZ(i,p.getX(i),p.getY(i),p.getZ(i));
      o.geometry.setAttribute("position",a);
    });
    vehicle.add(panels);
    if (roof) vehicle.add(roof);
  }
}