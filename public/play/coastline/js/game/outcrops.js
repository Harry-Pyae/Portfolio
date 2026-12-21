import * as T from "../vendor/three-0.186.1/three.module.js";

export function outcrops(model) {
  const material = new T.MeshLambertMaterial({color:0xddeafa, vertexColors:true, flatShading:true, side:T.DoubleSide});
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_maps>", `
      #include <normal_fragment_maps>
      float up = inverseTransformDirection(normal, viewMatrix).y;
      float lichen = smoothstep(.48,.96,up) * (.14 + .32 * smoothstep(.0,.04,diffuseColor.g-diffuseColor.r));
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.51,.91,.73), lichen);
    `);
  };
  const shapes = ["Bevel","Strata","Slab","Spire","Outcrop"].map(name =>
    new T.Mesh(model.scene.getObjectByName(name).geometry,material));
  return {shapes, material, split(list) {
    const batches = shapes.map(()=>[]);
    for(const m of list) {
      const e=m.elements;
      const hash=Math.sin(e[12]*17.381+e[14]*62.988)*43758.5453;
      const seed=hash-Math.floor(hash), i=Math.floor(seed*shapes.length);
      const placed=m.clone().multiply(new T.Matrix4().makeRotationY(seed*31.416));
      if(i===2) placed.scale(new T.Vector3(1,.52,1));
      batches[i].push(placed);
    }
    return batches;
  }};
}
