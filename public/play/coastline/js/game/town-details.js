import * as T from "../vendor/three-0.186.1/three.module.js";
import { strand, bulbMesh, twinkle } from "./bulbs.js";

const posts = [-36, -18, 0, 18, 36];
function riverMirror(bridge, lights, river, y, time) {
  const target = new T.WebGLRenderTarget(256, 256, { depthBuffer: false });
  const mirror = new T.PerspectiveCamera(), stars = new T.Scene();
  stars.background = new T.Color(0);
  const glow = new T.InstancedMesh(lights.geometry, lights.material, lights.count);
  glow.instanceColor = lights.instanceColor;
  const matrix = new T.Matrix4(), stretch = new T.Matrix4().makeScale(2, 11, 2);
  for (let i = 0; i < lights.count; i++) {
    lights.getMatrixAt(i, matrix);
    glow.setMatrixAt(i, matrix.multiply(stretch));
  }
  glow.position.copy(bridge.position);
  glow.quaternion.copy(bridge.quaternion);
  stars.add(glow);
  const projection = new T.Matrix4(), strength = { value: 0 };
  const base = river.onBeforeCompile, key = river.customProgramCacheKey();
  river.customProgramCacheKey = () => key + "/railLights";
  river.onBeforeCompile = function (shader, renderer) {
    base.call(this, shader, renderer);
    Object.assign(shader.uniforms, { bulbMap: { value: target.texture }, bulbView: { value: projection }, bulbTime: time, bulbLight: strength });
    shader.vertexShader = "uniform mat4 bulbView; varying vec4 bulbUV;\n" + shader.vertexShader.replace("#include <project_vertex>", `
      #include <project_vertex>
      bulbUV = bulbView * modelMatrix * vec4(transformed, 1.);`);
    shader.fragmentShader = "uniform sampler2D bulbMap; uniform float bulbTime, bulbLight; varying vec4 bulbUV;\n" +
      shader.fragmentShader.replace("#include <opaque_fragment>", `
        if (bulbLight > 0. && bulbUV.w > 0.) {
          vec2 uv = .5 + .5 * bulbUV.xy / bulbUV.w;
          float wave = sin(uv.y*823. + bulbTime*2.4 + sin(uv.x*75.)) + .6*sin(uv.y*347. - bulbTime*1.7);
          uv += vec2(.004, .012)*wave;
          if (all(lessThan(abs(uv-.5), vec2(.498))))
            outgoingLight += texture2D(bulbMap,uv).rgb * bulbLight * (.38 + .19*wave);
        }
        #include <opaque_fragment>`);
  };
  const ahead = new T.Vector3(), frustum = new T.Frustum();
  const surface = new T.Box3().setFromCenterAndSize(new T.Vector3(bridge.position.x, y, bridge.position.z), new T.Vector3(128, .3, 72));
  return (renderer, camera, light) => {
    strength.value = 0;
    if (light <= 0 || camera.position.y <= y) return;
    camera.updateMatrixWorld();
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (!frustum.setFromProjectionMatrix(projection).intersectsBox(surface)) return;
    camera.getWorldDirection(ahead).add(camera.position);
    mirror.position.copy(camera.position);
    mirror.position.y = 2*y - camera.position.y;
    mirror.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    mirror.up.y *= -1;
    mirror.lookAt(ahead.x, 2*y - ahead.y, ahead.z);
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    mirror.updateMatrixWorld();
    projection.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
    glow.count = lights.count;
    const old = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(stars, mirror);
    renderer.setRenderTarget(old);
    strength.value = light;
  };
}

export function townLights(bridge, river, surface, cloth) {
  const bulbs = [], wire = [], time = { value: 0 };
  for (const x of [-6.35, 6.35]) {
    const run = strand(posts.map(z => [x, 2.29, z]), { spacing: 1.8, sag: .034 });
    bulbs.push(...run.bulbs);
    for (let j = 1; j < run.wire.length; j++) wire.push(...run.wire[j-1], ...run.wire[j]);
  }

  const ordered = bulbs.filter((_,i) => !(i%2)).concat(bulbs.filter((_,i) => i%2));
  const lights = bulbMesh(T, ordered, { radius: .092, palette: ["#ffce88", "#94dacf", "#fff2c4"], name: "Bridge lights" });
  const cable = new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(wire, 3));
  bridge.add(lights, new T.LineSegments(cable, new T.LineBasicMaterial({ color: "#59483e" })));
  let flags, mixer, night = 0, tick = -1;
  const flag = cloth?.scene.getObjectByName("Pennant");
  if (flag && cloth.animations.length) {

    flags = new T.InstancedMesh(flag.geometry, new T.MeshLambertMaterial({ color: "#619caa", side: T.DoubleSide }), 10);
    flags.name = "Bridge pennants";
    const m = new T.Matrix4();
    for (let i = 0; i < 10; i++) {
      const side = i%2 ? 1 : -1;
      flags.setMatrixAt(i, m.makeRotationY(-side*1.32).setPosition(side*6.35, 2.72, posts[i%5]));
    }
    bridge.add(flags);
    mixer = new T.AnimationMixer(flag);
    mixer.clipAction(cloth.animations[0]).play();

    flags.morphTargetInfluences = flag.morphTargetInfluences;
  }
  const reflect = riverMirror(bridge, lights, river, surface, time);
  const color = new T.Color(), base = lights.userData.base.map(hex => new T.Color(hex));
  return {
    paint(m) {
      night = m;
      lights.material.color.setScalar(.38 + 1.18*m);
      if (flags) flags.visible = m < .55;
    },
    draw(renderer, camera, tier, busy, clock) {
      const near = camera.position.distanceToSquared(bridge.position) < 150*150;
      lights.count = tier ? bulbs.length : bulbs.length/2;
      if (flags) flags.count = tier ? 10 : 5;
      if (near) {
        time.value = clock;
        if (flags?.visible) mixer.setTime(clock);
        const step = Math.floor(clock*8);
        if (night > .3 && step !== tick) {
          tick = step;
          for (let i = 0; i < bulbs.length; i++) lights.setColorAt(i, color.copy(base[i]).multiplyScalar(twinkle(i, clock)));
          lights.instanceColor.needsUpdate = true;
        }
      }
      reflect(renderer, camera, near && tier && !busy ? (night-.35)*1.4 : 0);
    }
  };
}

export function islandGarden(asset, time) {
  const material = new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide,color:"#dafff4"});
  material.onBeforeCompile = shader => {
    shader.uniforms.breeze = time;
    shader.vertexShader = "uniform float breeze;\n" + shader.vertexShader.replace("#include <begin_vertex>", [
      "#include <begin_vertex>",
      "vec4 anchor = vec4(0.,0.,0.,1.);",
      "#ifdef USE_INSTANCING",
      "anchor = instanceMatrix * anchor;",
      "#endif",
      "vec3 foot = (modelMatrix * anchor).xyz;",
      "float gust = breeze*1.71 + dot(foot.xz,vec2(.31,.45));",
      "float k = .056*max(0.,position.y)*(1.-smoothstep(70.,150.,distance(cameraPosition,foot)));",
      "transformed.xz += k*vec2(sin(gust),.45*sin(gust*1.48));"
    ].join("\n"));
  };
  const shapes = {};
  for (const name of ["Round","Spread","Spire","Bloom","Verge","Slope","Bed","Island"]) {
    const geom = asset.scene.getObjectByName(name).geometry;
    geom.scale(1.05,.91,1);
    shapes[name] = new T.Mesh(geom,material);
  }
  const shrubs = [shapes.Spread, shapes.Round, shapes.Bloom, shapes.Spire];
  return { shapes,material,coastal:shapes.Bloom,
    pick(name,list) {
      if (name === "Flowers") return shapes.Island;
      if (name !== "Bush" || !list.length) return null;
      const pos = list[0].elements;
      return shrubs[Math.floor(Math.abs(pos[12]+.43*pos[14])) % 4];
    }
  };
}
