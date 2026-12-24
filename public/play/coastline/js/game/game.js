/*
  COASTLINE. A circuit from South Pier over the sound and Cinder Pass,
  down through the wind farm and orchard, out onto the peninsula and back
  through Harbor Town. The two long road legs meet at the pier.

  The player and the autopilot drive the same free bicycle model. The
  autopilot steers by pure pursuit along a continuous itinerary; road
  coordinates (s along, d across) describe where the car actually is,
  they never hold it. Everything that goes wrong is soft: no score, no
  timer, no game over.
*/
import { chart } from "./chart.js";
import { makePip } from "./pip.js";
import { caldera } from "./caldera.js";
import * as T from "../vendor/three-0.186.1/three.module.js";
import { mergeGeometries } from "../vendor/three-0.186.1/addons/utils/BufferGeometryUtils.js";
import { townLights, islandGarden } from "./town-details.js";
import { GLTFLoader } from "../vendor/three-0.186.1/addons/loaders/GLTFLoader.js";
import { ROUTE } from "./route.js";
import { roundaboutMouth } from "./roundabout.js";
import { createCameraClear } from "./camera-clear.js";
import { createGlow } from "./glow.js";
import { createFairfield, DX as FAIR_X, DZ as FAIR_Z } from "./fairfield.js";
import { createVisit } from "./fairfield-visit.js";
import { createLoft } from "./loft.js";
import { laneSide } from "./lane-side.js";
import { createParking } from "./fairfield-parking.js";
import { carDoors } from "./car-doors.js";
import { createOverlook, overlookBay, overlookStation, overlookGround, overlookClear, SUNSET_YAW } from "./overlook.js";
import { returnRoads } from "./return-road.js";
import { createWater, flowOf } from "./water.js";
import { createCityLife } from "./city-life.js";
import { buildCityStreets, cityEdgeRanges, cityStation, onCityStreet, onParkingBay, parking, roundCorners, CITY_STREETS, streetGap } from "./city-streets.js";
import { footpaths } from "./footpaths.js";
import { tunnelLining, refugeWidth } from "./tunnel.js";
import { tunnelEquipment } from "./tunnel-equipment.js";
import { poseDog } from "./dog-pose.js";
import { wheelRig } from "./wheels.js";
import { snowSurface, packedSnow, winterTrees, breathCloud, bladeField, vergeGap, createIcePond, beaconSkerry, fallenBlossom, groundTile, pictured, roadsideProp, shoreReef, vergeFlowers } from "./roadside.js";
import { fitPanels } from "./panels.js";
import { soundscape } from "./voices.js";
import { coastalCabin, rearGlass } from "./coastal-cabin.js";
import { fieldLife } from "./field-life.js";
import { Path, Route, ribbon, dashes, merge, spatialTiles, flat, finely, circle, ringPoint } from "./road.js";
import { streetKit, seaOutline, waterOutline, groundWithHole, waterWalls, makeHeadland, parapet, cityBlocks, facadeTextures, touchesFootprint, CITY_STYLES } from "./land.js";
import { WORDS } from "./words.js";
import { outcrops } from "./outcrops.js";
import { createHarbour, onRow, clearOfRow } from "./harbour.js";
import { createWalks, townWalk } from "./walks.js";
import { coastalWeather, weatherOptions } from "./coastal-weather.js";
import { townStops, outsidePlazas } from "./town-stops.js";
import { createStorm } from "./storm.js";
import { createStarlings } from "./starlings.js";
import { createKites } from "./kites.js";
import { createFireworks } from "./fireworks.js";
import { createGoats } from "./goats.js";
// The harbour is drawn in plan coordinates mirrored onto this map (x -> -x).
const onQuay = (x, z, m = 0) => onRow(-x, z, m);

// Every word on screen comes from words.js; an empty string means "say nothing".
const say = (k, fallback) => (typeof WORDS[k] === "string" && WORDS[k]) || fallback;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (dt, tau) => 1 - Math.exp(-dt / tau);

/* ---- colours: an autumn coast by day, a teal night ---------------- */

const PALETTES = {
  day: {
    sky: "#8fc3cf", fog: "#efdcc4", ground: "#a59a5a", meadow: "#c4a85c", river: "#7cc4bb", sea: "#3a9e9c",
    road: "#6c6762", verge: "#9c8a5e", mark: "#f6efe2", peak: "#9a8f86", tree: "#a8813a", treeDark: "#6e5430",
    trunk: "#5a4232", rock: "#8a7b66", city: "#c9b9a6", tunnel: "#5e554d", hemiSky: "#f3e6d2", hemiGround: "#7e6a4a",
    hemi: 1.55, sun: 3.35, lamp: "#59544c", cloud: "#fffaf2"
  },
  night: {
    sky: "#0b2a33", fog: "#1a3c44", ground: "#22383a", meadow: "#2c4642", river: "#1f4f55", sea: "#123c44",
    road: "#3f4a52", verge: "#2e4242", mark: "#b8c4c4", peak: "#23474f", tree: "#2c4440", treeDark: "#1c302e",
    trunk: "#2a2520", rock: "#30474c", city: "#233a42", tunnel: "#34363a", hemiSky: "#78a8b4", hemiGround: "#16262a",
    hemi: 1.15, sun: .7, lamp: "#ffc978", cloud: "#38585e"
  }
};

// Kit materials repainted at load (glTF names), so the models read as this
// project's own without re-exporting the .glb.
const RECOLOUR = {
  Paint: "#2c6e8f",                                   // the player's estate: petrol blue
  ShirtBuddy: "#b8542f", JeansBuddy: "#4a4f45",       // the passenger
  TopPlayer: "#e2bf5a", SkirtPlayer: "#2f4858", HairPlayer: "#5a3524",   // the driver
  Fur: "#e6d2ae", FurLight: "#f6ecd9", FurDark: "#9a6a3e",             // Biscuit, a cream dog
  BarnRed: "#3e5a46", Roof: "#55606a", MillCap: "#2f5d6a", Wall: "#efe3cc",
  BalloonA: "#2f6a66", BalloonB: "#e0b13a", BalloonD: "#c8553d",
  HullStripe: "#b8542f", Jib: "#e0b13a", LightRed: "#2f5d6a",
  TractorRed: "#3f7a4a", TractorRim: "#e8c547", VanPaint: "#5b7f95",
  CityTeal: "#a0573c", FountainWater: "#5fb8b0", grass: "#b0a25e"
};

/*
  DAY AND NIGHT. The light runs on its own clock, like a game's:
  three minutes of day, three of night, with a short dusk and
  dawn with a golden hour either side. clock runs 0..1 over DAY_LENGTH
  seconds of drive time (it stops while paused); the sun rises at 0 and
  sets at .5, over the sea beyond the lookout terrace (SUNSET_YAW). The
  moon button jumps to morning or evening.
*/
const DAY_LENGTH = 360, DAY_START = .1, NIGHT_START = .6;
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const nightAt = (p) => p < .25 ? 1 - sstep(-.018, .018, p) : p < .75 ? sstep(.482, .518, p) : sstep(1.018, .982, p);
// The golden hour comes on slowly and goes with the sun.
const warmthAt = (p) => Math.exp(-(((p - .488) / (p < .488 ? .055 : .026)) ** 2)) + .7 * Math.exp(-(((Math.min(p, 1 - p) - .008) / .02) ** 2));
// Where the sun is at clock p: up from the west-north-west, high in the
// south, down over the sea to the south-east. The moon is opposite.
function sunAt(p, out) {
  const a = p * Math.PI * 2, sx = Math.sin(SUNSET_YAW), sz = Math.cos(SUNSET_YAW), c = Math.cos(a), s = Math.sin(a);
  return out.set(-sx * c - sz * .5 * s, .85 * s, -sz * c + sx * .5 * s).normalize();
}

// Along the ledges of the headland, over the Coast Road (x, z).
const GOAT_LEDGES = [[-357, 1044], [-357, 1040], [-358, 1036], [-358, 1032], [-357, 1028], [-358, 1024], [-360, 1022], [-362, 1025], [-362, 1029], [-361, 1033], [-360, 1037], [-359, 1042]];
export async function mount(dialog, progress = () => {}, inspect = false) {
  const $ = (id) => dialog.querySelector("#" + id);
  const stage = $("driveStage");
  const reduced = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (_) { return false; } };

  /* ---- renderer ----------------------------------------------------- */

  // The models (models/kit.glb, about 1.2 MB, no decoder
  // needed). Both downloads can start together. Retry each independently.
  // Browsers keep .glb files for a day: bump KIT_VERSION whenever kit.glb
  // is exported again, or a stale copy meets new code.
  const KIT_VERSION = 10;
  // The loading screen's road: the download is most of the wait (15-80%).
  const loader = new GLTFLoader();
  const fittings=loader.loadAsync(new URL("./models/boardwalk.glb",import.meta.url).href).catch(()=>null);
  const fleet = loader.loadAsync(new URL("./models/traffic.glb?v=2", import.meta.url).href).catch(()=>null);
  const estateAsset = loader.loadAsync(new URL("./models/estate.glb", import.meta.url).href).catch(() => null);
  const gardenAsset = loader.loadAsync(new URL("./models/salt-garden.glb", import.meta.url).href).catch(() => null);
  const bunting = loader.loadAsync(new URL("./models/signal.glb", import.meta.url).href).catch(() => null);
  const inshoreModel = loader.loadAsync(new URL("./models/inshore.glb", import.meta.url).href).catch(() => null);
  const rockModel = loader.loadAsync(new URL("./models/outcrops.glb", import.meta.url).href).catch(() => null);
  const getKit = () => new GLTFLoader().loadAsync(new URL("./models/kit.glb?v=" + KIT_VERSION, import.meta.url).href,
    (e) => progress(.15 + .65 * Math.min(1, e.loaded / (e.lengthComputable && e.total ? e.total : 1.2e6))));

  // The two figures in the car and the wheel they hold (models/crew.glb), in
  // place of the kit's first ones: hands that close on the rim, a rider's hands
  // that hold the dog, arms that pass in front of the chest. Same rule as
  // KIT_VERSION: every export gets a new number.
  const CREW_VERSION = 2;
  let walkers = null;   // the kit's first pair: the figures on foot are made of them (overlook.js)
  const getCrew = () => new GLTFLoader().loadAsync(new URL("./models/crew.glb?v=" + CREW_VERSION, import.meta.url).href);
  const [{scene:kit},{scene:crew}] = await Promise.all([getKit().catch(getKit),getCrew().catch(getCrew)]);
  fitPanels(kit,await fleet);
  {
    const wagon = kit.getObjectByName("Wagon"), people = crew.getObjectByName("CrewPeople"), column = crew.getObjectByName("SteeringColumn"), dash = crew.getObjectByName("CrewDash");
    if (!wagon || !people || !column) throw new Error("Incomplete car or crew model");
    walkers = wagon.getObjectByName("People");
    for (const n of ["People", "SteeringColumn"]) wagon.getObjectByName(n)?.removeFromParent();
    wagon.add(people); (wagon.getObjectByName("Cockpit") || wagon).add(column, ...(dash ? [dash] : [])); wagon.userData.crew = true;
  }
  // Let the bar paint before the long synchronous build below.
  const breathe = (p) => { progress(p); return new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); };
  await breathe(.82);

  /*
    RENDER DISTANCE. Three tiers: how far the player sees (the fog closes in and
    the camera stops drawing just past it), how sharp, and whether the sun
    casts shadows. The tier is guessed from the device, then lowered once
    at a time (never raised, so it can't flicker) when frames run slower
    than ~38 fps. High is the look the drive was built at.
    window.__drive.quality(n) sets it by hand (0 low, 1 mid, 2 high).
  */
  const TIERS = [
    { dpr: 1, shadow: false, near: 80, far: 430 },
    { dpr: 1.25, shadow: true, near: 110, far: 650 },
    { dpr: 1.5, shadow: true, near: 140, far: 950 }
  ];
  let tier = (() => {
    const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8;
    let coarse = false; try { coarse = matchMedia("(pointer: coarse)").matches; } catch (_) {}
    return mem <= 2 || cores <= 2 ? 0 : (mem <= 4 || cores <= 4 || coarse) ? 1 : 2;
  })();

  const renderer = new T.WebGLRenderer({ antialias: tier > 0, powerPreference: "high-performance" });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const canvas = renderer.domElement;
  canvas.className = "drive-canvas";
  canvas.setAttribute("aria-hidden", "true");
  stage.append(canvas);

  // After dark the frame is drawn off screen, and what is bright glows a little as it is copied over.
  const night = new T.WebGLRenderTarget(1, 1, { samples: 4, colorSpace: T.SRGBColorSpace, internalFormat: "RGBA8", resolveDepthBuffer: false });
  night.isXRRenderTarget = true;   // it holds screen colours, tone mapped
  const glow = createGlow(renderer, night.texture), copyCam = new T.Camera(), size = new T.Vector2();
  const copy = new T.Mesh(new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), new T.ShaderMaterial({
    uniforms: { map: { value: night.texture }, near: { value: glow.near }, wide: { value: glow.wide }, k: { value: 0 } }, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 at; void main() { at = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `uniform sampler2D map, near, wide; uniform float k; varying vec2 at;
      void main() {
        vec3 c = texture2D(map, at).rgb;
        vec3 g = min(vec3(1.), (texture2D(near, at).rgb * .55 + texture2D(wide, at).rgb * .8) * k);
        gl_FragColor = vec4(c + (1. - c) * g, 1.0);
      }`
  }));
  copy.frustumCulled = false;
  // What cannot be seen is not drawn: deep in the Glasshouse the town and the country are left out,
  // and from its square the far stones, pines and cottages are.
  const putAway = [], afar = [], farAt = new T.Vector3(); let shutIn = false, onSquare = false;
  function houseView() {
    const deep = !!fairfield?.glasshouse.deep(), yard = !deep && visit?.id === "glasshouse" && fairfield.glasshouse.level === 0;
    if (yard !== onSquare && !shutIn) {
      onSquare = yard; for (const o of afar.splice(0)) o.visible = true;
      if (yard) for (const o of world.children) {
        if (!o.visible || !/^(Rock|TreePine|TreeAutumn|House)/.test(o.name)) continue;
        if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); farAt.copy(o.boundingSphere.center); } else farAt.copy(o.position);
        if (Math.hypot(farAt.x - FAIR_X - 921, farAt.z - FAIR_Z - 1390) > 200) { o.visible = false; afar.push(o); }
      }
    }
    if (deep === shutIn) return;
    shutIn = deep; fairfield.shade(deep);
    for (const o of putAway.splice(0)) o.visible = true;
    if (!deep) return;
    for (const o of world.children) {
      if (!o.visible || o.isLight || o === overlook.root || o === overlook.party || o.name === "Fairfield" || [mats.ground, mats.verge].includes(o.material)) continue;
      let keep = false; o.traverse((q) => { if (q.isLight || q === car.group || q === overlook.root || q === overlook.party) keep = true; });
      if (!keep) { o.visible = false; putAway.push(o); }
    }
  }
  function present() {
    houseView();
    const k = tier > 0 ? sstep(.6, 1, state.mix) : 0;
    if (!k) { renderer.render(scene, camera); return; }
    renderer.getDrawingBufferSize(size);
    if (night.width !== size.x || night.height !== size.y) night.setSize(size.x, size.y);
    renderer.setRenderTarget(night); renderer.render(scene, camera);
    glow.draw(size.x, size.y); copy.material.uniforms.k.value = k;
    renderer.setRenderTarget(null); renderer.render(copy, copyCam);
  }

  const scene = new T.Scene();
  const weather = coastalWeather(scene);
  let weatherKey = -1;
  scene.background = new T.Color();
  scene.fog = new T.Fog("#d9e2ee", 140, 950);
  const camera = new T.PerspectiveCamera(62, 1, .1, 1000);

  const hemi = new T.HemisphereLight("#e4edf6", "#7a7356", 2);
  const sun = new T.DirectionalLight("#fff3dc", 2.4);
  // The sun's shadow follows the car: a small box of shade around it. It thins
  // out at the box's rim, so no shadow ever starts or ends on a hard line.
  T.ShaderChunk.shadowmap_pars_fragment = T.ShaderChunk.shadowmap_pars_fragment.replace("return mix( 1.0, shadow, shadowIntensity );",
    "vec2 rim = min( shadowCoord.xy, 1.0 - shadowCoord.xy ); return mix( 1.0, shadow, shadowIntensity * smoothstep( 0.0, 0.14, min( rim.x, rim.y ) ) );");
  const SUN = new T.Vector3(400, 600, 300).normalize().multiplyScalar(160);
  sun.position.copy(SUN);
  sun.castShadow = true;
  const SHADE = 45, SHADE_MAP = 1536, shadeR = new T.Vector3(), shadeU = new T.Vector3(), shadeAt = new T.Vector3(), shadeDir = new T.Vector3(), shadeAnchor = new T.Vector3(1e9, 0, 0);
  sun.shadow.mapSize.set(SHADE_MAP, SHADE_MAP);
  Object.assign(sun.shadow.camera, { left: -SHADE, right: SHADE, top: SHADE, bottom: -SHADE, near: 20, far: 340 });
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; sun.shadow.radius = 2.6;
  scene.add(hemi, sun, sun.target);

  const mats = {};
  const mat = (key, extra = {}) => (mats[key] = new T.MeshLambertMaterial({ color: PALETTES.day[key], ...extra }));
  ["ground", "meadow", "river", "sea", "road", "verge", "mark", "peak", "tree", "treeDark", "trunk", "rock", "city", "tunnel"].forEach((k) => mat(k));
  mats.tunnel.side = T.DoubleSide;
  mats.peak.flatShading = true;
  for (const k of ["river", "sea"]) mats[k] = new T.MeshPhongMaterial({ color: PALETTES.day[k], specular: "#dfeaf5", shininess: 70 });
  const lampMat = new T.MeshBasicMaterial({ color: PALETTES.day.lamp });
  const cloudMat = new T.MeshLambertMaterial({ color: "#ffffff", transparent: true, opacity: .92 });

  // A kit material becomes the game's own: the palette's (so day and night
  // recolour it), or a plain Lambert/Phong/unlit of the same colour.
  const kitMats = {};
  const kitMat = (m) => {
    const n = m.name;
    if (mats[n]) return mats[n];
    if (n === "lamp") return lampMat;
    if (n === "cloud") return cloudMat;
    if (kitMats[n]) return kitMats[n];
    const color = RECOLOUR[n] ? new T.Color(RECOLOUR[n]) : m.color;
    let out;
    if (n === "Glass") out = new T.MeshPhongMaterial({ color, specular: "#9aa4b0", shininess: 90, transparent: true, opacity: .34, side: T.DoubleSide, depthWrite: false });
    else if (/Paint|Alloy|Chrome/.test(n)) out = new T.MeshPhongMaterial({ color, specular: "#383838", shininess: 36 });
    else if (/^(Headlight|Taillight|Lamp(Red|Amber|Green)|Gauge)$/.test(n)) out = new T.MeshBasicMaterial({ color });
    else out = new T.MeshLambertMaterial({ color, side: n === "grass" ? T.DoubleSide : T.FrontSide });
    out.name = n;
    return (kitMats[n] = out);
  };
  // One named piece of the kit, as a fresh copy at the origin.
  const wind = { value: 0 };
  const gardenKit = await gardenAsset;
  const garden = gardenKit && islandGarden(gardenKit, wind);
  let strings;
  const kitPart = (name, cast = true) => {
    if (boardwalk && name==="LampPost")return boardwalk.lamp();
    if (garden && name === "Bush") return garden.coastal.clone();
    const src = kit && (walkers?.getObjectByName(name) || kit.getObjectByName(name));
    if (!src) return null;
    const o = src.clone(true);
    o.position.set(0, 0, 0); o.rotation.set(0, 0, 0);
    o.traverse((c) => { if (c.isMesh) { c.material = kitMat(c.material); c.castShadow = cast; c.receiveShadow = true; } });
    return o;
  };
  // Many copies of one piece, drawn at once. `list` holds Matrix4s. With
  // `solid` (metres, or a function of the scale), each copy is something
  // the car bumps into; `shake` lets it wobble when hit.
  const placed = [];   // every instanced piece of scenery, for window.__drive.audit()
  function patches(list, size = 240, matrixOf = item => item) {
    const cells = new Map();
    for (const item of list) {
      const { elements } = matrixOf(item);
      const key = Math.floor(elements[12] / size) + "," + Math.floor(elements[14] / size);
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(item);
    }
    return cells.values();
  }
  const rockAsset = await rockModel;
  const rocks = rockAsset && outcrops(rockAsset);
  const instances = (name, list, cast = false, solid = 0, shake = true, variant = null) => {
    if (name === "Rock" && rocks && !variant) {
      return rocks.split(list).flatMap((batch,i) => batch.length
        ? instances(name,batch,cast,solid,shake,rocks.shapes[i]) || [] : []);
    }
    const src = list.length && (variant || garden?.pick(name,list) || vergeModels.get(name) || kitPart(name, cast));
    if (!src) return false;
    list.forEach((M) => placed.push({ name, M }));
    src.updateMatrixWorld(true);
    const m = new T.Matrix4(), ims = [];
    src.traverse((c) => {
      if (!c.isMesh) return;
      const im = new T.InstancedMesh(c.geometry, c.material, list.length);
      im.name = name;
      im.userData.child = c.matrixWorld.clone();
      list.forEach((M, i) => im.setMatrixAt(i, m.multiplyMatrices(M, c.matrixWorld)));
      im.castShadow = cast; im.receiveShadow = true;
      world.add(im); ims.push(im);
    });
    if (solid) list.forEach((M, i) => {
      const s = Math.hypot(M.elements[0], M.elements[1], M.elements[2]);
      obstacle(M.elements[12], M.elements[14], typeof solid === "function" ? solid(s) : solid, shake ? { ims, i, M } : null);
    });
    return ims;
  };
  const at = (x, z, rot = 0, s = 1, y = 0) =>
    new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), rot), new T.Vector3(s, s, s));

  // SOLID THINGS: circles and building footprints on a coarse grid;
  // the car is three circles along its length. A knock makes the thing
  // wobble (a post leans and rocks back), and the car stops with a thud.
  const OB = new Map(), CELL = 20, cell = (x, z) => Math.floor(x / CELL) * 100000 + Math.floor(z / CELL);
  let harbour = null, lighthouseObj = null;
  function obstacle(x, z, r, wob = null) {
    const k = cell(x, z);
    if (!OB.has(k)) OB.set(k, []);
    OB.get(k).push({ x, z, r, wob });
  }
  function buildingObstacle(box) {
    const ob = { x: box.x, z: box.z, r: box.half, box, name: "City wall" };
    // Register every covered cell: a wide facade can be far from its centre.
    for (let x = Math.floor((box.x - box.half) / CELL); x <= Math.floor((box.x + box.half) / CELL); x++)
      for (let z = Math.floor((box.z - box.half) / CELL); z <= Math.floor((box.z + box.half) / CELL); z++) {
        const k = x * 100000 + z;
        if (!OB.has(k)) OB.set(k, []);
        OB.get(k).push(ob);
      }
  }
  function obstacleAt(x, z, yaw) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    for (const o of [1.4, 0, -1.4]) {
      const cx = x + fx * o, cz = z + fz * o, gx = Math.floor(cx / CELL), gz = Math.floor(cz / CELL);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        for (const ob of OB.get((gx + a) * 100000 + gz + b) || [])
          if (ob.box ? touchesFootprint(cx, cz, .9, ob.box) : Math.hypot(cx - ob.x, cz - ob.z) < ob.r + .9) return ob;
      }
    }
    return null;
  }
  const wobbles = [];
  function wobble(ob, dx, dz, k) {
    if (!ob.wob || wobbles.some((w) => w.ob === ob)) return;
    if (ob.wob.obj && !ob.wob.q0) ob.wob.q0 = ob.wob.obj.quaternion.clone();
    wobbles.push({ ob, t: 0, axis: new T.Vector3(dz, 0, -dx).normalize(), k });
  }
  const wq = new T.Quaternion(), wm = new T.Matrix4(), wt = new T.Matrix4();
  function stepWobbles(dt) {
    for (const w of wobbles.slice()) {
      w.t += dt;
      const done = w.t > 2.6, ang = done ? 0 : w.k * .3 * Math.exp(-w.t * 2.2) * Math.sin(w.t * 13);
      const { x, z, wob } = w.ob;
      if (wob.obj) {
        wob.obj.quaternion.copy(wq.setFromAxisAngle(w.axis, ang)).multiply(wob.q0);
        wob.obj.userData.updateParked?.();
      }
      else {
        // Lean about its foot: move to the origin, tip, move back.
        wm.makeTranslation(x, 0, z).multiply(wt.makeRotationAxis(w.axis, ang)).multiply(wt.makeTranslation(-x, 0, -z)).multiply(wob.M);
        for (const im of wob.ims) { im.setMatrixAt(wob.i, wt.multiplyMatrices(wm, im.userData.child)); im.instanceMatrix.needsUpdate = true; }
      }
      if (done) wobbles.splice(wobbles.indexOf(w), 1);
    }
  }

  /* ---- the roads -------------------------------------------------- */

  const R = ROUTE, rc = R.ring.centre, rr = R.ring.radius;
  const ring = new Path(circle(rc, rr, 64), { closed: true, name: "ring" });
  const sAt = (deg) => ((((deg % 360) + 360) % 360) / 360) * ring.length;
  const junction = { ridge: R.ringAngles.ridge + 20, meadow: R.ringAngles.meadow - 20,
    loopOut: R.ringAngles.loopOut - 20, loopIn: R.ringAngles.loopIn + 20 };
  const atRing = angle => ring.sample(sAt(angle));
  const ridge = new Path([...R.ridgeTail, ringPoint(rc, rr + 40, R.ringAngles.ridge)],
    { name: "ridge", exit: atRing(junction.ridge) });
  const meadow = new Path([ringPoint(rc, rr + 40, R.ringAngles.meadow), ...R.meadow],
    { name: "meadow", entry: atRing(junction.meadow) });
  const loop = new Path([ringPoint(rc, rr + 40, R.ringAngles.loopOut), ...R.loop, ringPoint(rc, rr + 40, R.ringAngles.loopIn)],
    { name: "loop", entry: atRing(junction.loopOut), exit: atRing(junction.loopIn) });
  const home = returnRoads(meadow, ridge, atRing, R.ringAngles);
  const singleLanes = [home.entry, home.exit, home.turn];

  // THE LAND (land.js). The sea, whose shore follows the coast
  // road; the sea and the river as one outline, lying WATER metres below the
  // land; and the headland, a heightfield whose full-height part decides
  // where the tunnel's mouths are (sT0 east, sT1 by the sea). The hill is
  // solid wherever it stands more than 1.2 m high, except in the tube.
  const { sea, lighthouse: lighthouseAt } = seaOutline(R.terrain, meadow);
  const river = new Path(R.terrain.river);
  const water = waterOutline(sea, river, R.terrain.riverWidth);
  const WATER = R.terrain.waterDepth;
  const headland = makeHeadland(R.terrain.headland, meadow, sea, WATER, overlookGround);
  const hillAt = headland.height, inHill = (x, z) => hillAt(x, z) > 1.2;
  const sT0 = headland.sT0, sT1 = headland.sT1;
  // The city: where the coast road turns in, and the bridge's span (80 m).
  const sCity = meadow.nearest(...R.terrain.cityGate).s, sBridge = meadow.nearest(...R.terrain.bridge).s;
  const sBridge0 = sBridge - 40, sBridge1 = sBridge + 40;
  const sCat = 269, catOffset = -36;     // a woodland clearing left of Salt Marsh
  const catSpot = loop.point(sCat, catOffset), clearingEntry = loop.point(sCat - 12, catOffset - 2);
  const bridgeAt = meadow.sample(sBridge);
  const onBridge = (x, z) => {
    const dx = x - bridgeAt.x, dz = z - bridgeAt.z;
    return Math.abs(dx * bridgeAt.tz - dz * bridgeAt.tx) <= 7 && Math.abs(dx * bridgeAt.tx + dz * bridgeAt.tz) <= 40;
  };
  // The dry crown and the rock mesh share their outline. The water remains
  // continuous around the island and across the gap to the coast road.
  const beaconRim = [[-12,0],[-9,5],[-3,8],[6,6],[11,2],[10,-4],[5,-7],[-4,-8],[-10,-4]];
  const wet = (x, z) => inPoly(water, x, z) && !inPoly(beaconRim, x-lighthouseAt.x, z-lighthouseAt.z);
  // How far a map point is from the nearest road's tarmac edge (negative on
  // it). Everything placed by a road keeps CLEARANCE (plus its own size)
  // from every road; window.__drive.audit() checks it.
  const CLEARANCE = .8;
  const roadGap = (x, z) => Math.min(Math.abs(Math.hypot(x - rc[0], z - rc[1]) - rr) - 4.2,
    ...[ridge, meadow, loop].map((p) => p.nearest(x, z).dist - 3.9),
    ...singleLanes.map(p => p.nearest(x, z).dist - 2.65));
  const LAND = { day: { grass: "#9a8f4c", rock: "#a8987f" }, night: { grass: "#21403f", rock: "#35505a" } };
  const landTint = { grass: { value: new T.Color(LAND.day.grass) }, rock: { value: new T.Color(LAND.day.rock) } };
  const lidMat = new T.MeshLambertMaterial({ color: LAND.day.rock, flatShading: true });
  const sW0 = sT0 + 2, sW1 = sW0 + R.worksLength;      // the one-lane works
  const sStop = sT0 - 9;                                // the player's stop line
  const sDucks = meadow.nearest(...R.ducks).s;
  const sTractor0 = meadow.nearest(...R.tractor.from).s, sGate = meadow.nearest(...R.tractor.gate).s;

  const laneFor = (path, s) => path === ring ? 0 : (path === meadow && s > sW0 - 12 && s < sW1 + 6 ? -1.6 : 1.8);
  const edgeFor = (path, s, d = 0) => path === ring ? 3.6 : (path === meadow && s > sT0 && s < sT1 ? 3.3+refugeWidth(s-sT0,Math.sign(d)) : 4.8);

  const world = new T.Group(), sleet=snowSurface(true), leafy=[], winterAsh=[];
  let snowAge=0,packDepth=0,cloudPuffs=null;
  const skippers=new Map();
  const streetSource=(await fittings)?.scene;
  const boardwalk=streetSource && streetKit(streetSource,world,lampMat);
  const fields = fieldLife(world, meadow, obstacleAt);
  const foliageMat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide });
  const vergeModels = new Map(["Bush", "Rock"].map(name => [name, new T.Mesh(roadsideProp(name === "Bush"), foliageMat)]));
  const skerry = new T.Mesh(beaconSkerry(beaconRim, WATER), foliageMat);
  skerry.position.set(lighthouseAt.x, 0, lighthouseAt.z); skerry.receiveShadow = true; world.add(skerry);
  let windBlades = null, livingWater = null;
  scene.add(world);
  const add = (geo, m, cast = false) => { const mesh = new T.Mesh(geo, m); mesh.receiveShadow = true; mesh.castShadow = cast; world.add(mesh); return mesh; };

  const pass = caldera(world,ridge,loop,add,mats,obstacle);

  // Ground (with a hole for the water), the sea and the river below it
  // behind stone banks, the meadow, the city's ground.
  mats.ground.map = mats.meadow.map = groundTile(false);
  const ground = finely(groundWithHole(water, [-4100, -2100, 1900, 3900], -.05));
  for (const tile of spatialTiles(ground, 800)) add(tile, mats.ground);
  add(finely(flat(water, -WATER)), mats.sea);
  const bankMat = new T.MeshLambertMaterial({ color: PALETTES.day.rock, side: T.DoubleSide });
  add(waterWalls(water, WATER), bankMat);
  add(finely(flat(R.terrain.meadow, .01)), mats.meadow);
  const quayPaving = pictured(new T.MeshLambertMaterial({ map: groundTile(true) }), new URL("./ground/city-slabs.webp", import.meta.url).href, 2.4);
  for (const poly of R.terrain.city) add(flat(poly, .015), quayPaving);
  {
    let sMouth = river.length;
    for (let s = 0; s < river.length; s += 4) { const p = river.sample(s); if (inPoly(sea, p.x, p.z)) { sMouth = s; break; } }
    add(flowOf(ribbon(river, 0, sMouth, -R.terrain.riverWidth / 2, R.terrain.riverWidth / 2, -WATER + .25, 6), sMouth, R.terrain.riverWidth / 2), mats.river);
  }

  // Roads: verge, tarmac, centre dashes (not in the works or the ring).
  const approaches = [[ridge,true,home.exit], [meadow,false,home.entry], [loop,false], [loop,true]];
  const mouths = approaches.map(([path,end,other]) => roundaboutMouth(path,end,other,ring,rc,rr));
  const mouthOutlines = mouths.map(m => m.pavement);
  const [ridgeMouth,meadowMouth,loopOut,loopIn] = mouths;
  // Meadow traffic waits beside the give-way bars on its own path.
  const yieldPoint = home.entry.sample(meadowMouth.giveStation);
  const sGiveMeadow = meadow.nearest(yieldPoint.x,yieldPoint.z).s;
  add(merge(mouths.map(m => m.road)),mats.road);
  add(merge(mouths.map(m => m.verge)),mats.verge);
  // A turning apron doubles as the starting grid on South Pier.
  const apron=new T.CircleGeometry(17.6,56);
  apron.rotateX(-Math.PI/2);
  const centre=ridge.point(13,-2.8);
  apron.translate(centre.x,.075,centre.z);add(apron,mats.road);
  add(ribbon(home.turn,0,home.turn.length,-2.65,2.65,.081,.5),mats.road);
  for (const [p,start,end] of [[ridge,0,ridgeMouth.station], [meadow,meadowMouth.station,meadow.length],
       [loop,loopOut.station,loopIn.station]]) {
    if (p !== meadow) add(ribbon(p,start,end,-5.6,5.6,.06),mats.verge);   // the bridge road's: once its corners are rounded
    add(ribbon(p,start,end,-3.9,3.9,.08),mats.road);
    const paint = [];
    const centreRuns = p === meadow ? [[start,sW0-14],[sW1+8,end]] : [[start,end]];
    for (const [a,b] of centreRuns) paint.push(dashes(p,a,b,.1));
    for (const side of [-1,1]) {
      if (p === meadow) continue;   // painted with its verge, after roundCorners
      const runs = [[start,end]];
      for (const [a,b] of runs) paint.push(ribbon(p,a,b,side*3.625-.075,side*3.625+.075,.1,.5));
    }
    const markings = merge(paint);
    if (p === meadow || p === ridge) {
      for (const tile of spatialTiles(markings, 270)) add(tile, mats.mark);
    } else add(markings, mats.mark);
  }
  add(ribbon(ring,0,ring.length,-4.2,4.2,.085,.5),mats.road);
  add(ribbon(ring,0,ring.length,4.2,5.9,.055,.5),mats.verge);
  const ringPaint = [ribbon(ring,0,ring.length,-4,-3.85,.1,.5), ...mouths.map(m=>m.paint)];
  const ordered = mouths.slice().sort((a,b)=>a.from-b.from);
  ordered.forEach((m,i)=>{
    const next = ordered[(i+1)%ordered.length].from + (i===ordered.length-1 ? ring.length : 0);
    ringPaint.push(ribbon(ring,m.to,next,3.85,4,.1,.4));
  });
  add(merge(ringPaint),mats.mark);
  // The island: a kerb, a lawn, a flower bed and the fountain (solid).
  const kerbGeo = new T.CylinderGeometry(rr - 4.2, rr - 4.2, .3, 128); kerbGeo.translate(rc[0], .15, rc[1]);
  add(kerbGeo, new T.MeshLambertMaterial({ color: "#cfc9bd" }));
  const lawn = new T.CylinderGeometry(rr - 4.5, rr - 4.5, .32, 128); lawn.translate(rc[0], .16, rc[1]);
  add(lawn, mats.meadow);
  const bed = new T.RingGeometry(3.4, 8.2, 64); bed.rotateX(-Math.PI / 2); bed.translate(rc[0], .325, rc[1]);
  add(bed, new T.MeshLambertMaterial({ color: "#6e5139" }));
  {
    const ringOf = (n, r, phase = 0) => Array.from({ length: n }, (_, i) => { const a = (i + phase) / n * Math.PI * 2; return [rc[0] + Math.cos(a) * r, rc[1] + Math.sin(a) * r, a]; });
    instances("Flowers", [...ringOf(18, 5.2), ...ringOf(24, 7, .5)].map(([x, z, a]) => at(x, z, a * 3, 1.15, .33)));
    instances("Bush", ringOf(8, 8.9, .25).map(([x, z, a]) => at(x, z, a, 1.1, .32)));
    instances("Tuft", ringOf(30, 15.6, .3).map(([x, z, a], i) => at(x + Math.sin(i * 7) * .8, z + Math.cos(i * 5) * .8, a * 5, 1, .32)));
    const fountain = kitPart("Fountain");
    if (fountain) { fountain.position.set(rc[0], .33, rc[1]); world.add(fountain); }
  }
  // The whole raised island is solid (kerb, lawn, flowers, fountain): a car
  // that runs at it stops at the kerb. The lanes start at its edge, so
  // anyone driving round, the autopilot included, never touches it.
  {
    const k = cell(rc[0], rc[1]);
    if (!OB.has(k)) OB.set(k, []);
    OB.get(k).push({ x: rc[0], z: rc[1], r: rr - 4.2 - .3, wob: null, name: "island" });
  }

  // The headland and the tunnel through it.
  {
    const mouths = [meadow.sample(sT0), meadow.sample(sT1)];
    // Faceted, grass on the gentle slopes and rock on the steep (colours
    // in LAND, mixed in the shader so day and night recolour it), with a
    // block of rock over each tube just behind its headwall.
    const hillMat = new T.MeshLambertMaterial({ flatShading: true });
    hillMat.onBeforeCompile = (sh) => {
      sh.uniforms.uGrass = landTint.grass; sh.uniforms.uRock = landTint.rock;
      sh.vertexShader = "attribute float aRock;\nattribute float aShade;\nuniform vec3 uGrass;\nuniform vec3 uRock;\nvarying vec3 vHill;\nvarying vec2 vBedding;\n" +
        sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
          vHill = mix(uGrass, uRock, aRock) * aShade;
          float moss = smoothstep(.2, .76, sin(position.x * .092 + sin(position.z * .17)) * cos(position.z * .083));
          vHill = mix(vHill, uGrass * vec3(.65,.80,.46) * aShade, moss * smoothstep(.12,.54,aRock) * .7);
          vBedding = vec2(position.y * .34 + position.z * .042 + sin(position.x * .052), aRock);`);
      sh.fragmentShader = "varying vec3 vHill;\nvarying vec2 vBedding;\n" + sh.fragmentShader.replace("vec4 diffuseColor = vec4( diffuse, opacity );", `
        float vein = abs(fract(vBedding.x) - .5);
        float fade = 1.0 - smoothstep(.035, .17, fwidth(vBedding.x));
        float layer = (1.0 - smoothstep(.025, .115, vein)) * fade * vBedding.y;
        vec4 diffuseColor = vec4(diffuse * vHill * mix(vec3(1.0), vec3(.79,.82,.83), layer), opacity);`);
    };
    sleet.coat(hillMat,true,true);
    for (const tile of spatialTiles(headland.geometry, 240)) add(tile, hillMat, true);
    add(mergeBoxes(headland.lids), lidMat);
    // A concrete portal at each mouth (outward is the kit's +z), or the old
    // rock face with the arch cut through it.
    mouths.forEach((m, i) => {
      const portal = kitPart("Portal", false);
      if (portal) {
        // The dark collar and the portal share the same inner radius in the
        // kit. Leave a small reveal so their overlapping soffits don't flicker.
        portal.traverse(part => {
          if (part.material?.name === "ConcreteDark") {
            part.scale.x *= .994;
            part.scale.y *= .994;
          }
        });
        portal.position.set(m.x, 0, m.z);
        portal.rotation.y = i === 0 ? Math.atan2(-m.tx, -m.tz) : Math.atan2(m.tx, m.tz);
        world.add(portal);
        // Its face beside the arch and its wing walls are solid.
        portal.updateMatrixWorld(true);
        const v = new T.Vector3();
        for (const sx of [-1, 1]) {
          // Wings flare 35 degrees from the hinge at (+/-15.5, -.5).
          const angle = 35 * Math.PI / 180;
          for (let d = 0; d <= 8; d += 1) { v.set(sx * (15.5 + Math.sin(angle) * d), 0, -.5 + Math.cos(angle) * d).applyMatrix4(portal.matrixWorld); obstacle(v.x, v.z, .8); }
          for (let x = 6.6; x <= 15; x += 1.2) { v.set(sx * x, 0, 0).applyMatrix4(portal.matrixWorld); obstacle(v.x, v.z, .8); }
        }
        return;
      }
      const face = new T.Shape([new T.Vector2(-46, 0), new T.Vector2(46, 0), new T.Vector2(46, 42), new T.Vector2(-46, 42)]);
      const arch = new T.Path(); arch.moveTo(5.6, 0); arch.lineTo(5.6, 0);
      arch.absarc(0, 0, 5.6, 0, Math.PI, false); arch.lineTo(-5.6, 0);
      face.holes.push(arch);
      const mesh = new T.Mesh(new T.ShapeGeometry(face, 16), mats.rock); mesh.material.side = T.DoubleSide;
      mesh.position.set(m.x, 0, m.z); mesh.rotation.y = Math.atan2(m.tx, m.tz);
      world.add(mesh);
    });
  }
  {
    add(tunnelLining(meadow,sT0,sT1,mats.tunnel),mats.tunnel,true).name = "Tunnel lining";
    // Portal frames (only when the kit's portals are missing).
    if (!kit) for (const s of [sT0, sT1]) {
      const q = meadow.sample(s); const frame = new T.Group();
      const m = mats.rock;
      const l = new T.Mesh(new T.BoxGeometry(1.2, 7, 2), m); l.position.set(-6.2, 3.5, 0);
      const r = l.clone(); r.position.x = 6.2;
      const top = new T.Mesh(new T.BoxGeometry(13.6, 1.6, 2), m); top.position.y = 6.6;
      frame.add(l, r, top); frame.position.set(q.x, 0, q.z); frame.rotation.y = Math.atan2(q.tx, q.tz);
      world.add(frame);
    }
  }

  const setTunnelSignal = tunnelEquipment(world,meadow,sT0,sT1);
  // THE COAST ROAD: out of the tunnel the road bends gently right under the
  // cliff, with a concrete post-and-rail parapet on the left and the sea
  // just below it. Pines and stones on the headland's gentler slopes.
  {
    const sShoreEnd = meadow.nearest(...R.terrain.shore.to).s;
    const cove = meadow.nearest(lighthouseAt.x,lighthouseAt.z).s - 13;
    for (const [start,end,d] of [[sT1+2,cove-9,-5.2],[cove-9,cove-1.6,-8.05],[cove+1.6,cove+9,-8.05],[cove+9,sShoreEnd,-5.2]]) {
      const wall = parapet(meadow,start,end,d);
      add(mergeBoxes(wall.geos),mats.city,true);
      for(let s=start;s<end;s+=1.3) { const p=meadow.point(s,d); obstacle(p.x,p.z,.3); }
    }
    const reef = shoreReef(meadow, sT1, sShoreEnd, WATER, wet);
    const reefStone = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    add(reef, reefStone);
    let seed = 17; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const xs = headland.outline.map((p) => p[0]), zs = headland.outline.map((p) => p[1]);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const pines = [], stones = [], hillsideShrubs = [];
    for (let i = 0; i < 6000 && pines.length < 110; i++) {
      const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0), h = hillAt(x, z);
      // Not by the portals: the ground there is the rock block's.
      if (h < 2.5 || wet(x, z) || roadGap(x, z) < 7 || overlookClear(x, z) || [sT0, sT1].some((s) => { const m = meadow.sample(s); return Math.hypot(x - m.x, z - m.z) < 40; })) continue;
      const grade = Math.hypot(hillAt(x + 2, z) - hillAt(x - 2, z), hillAt(x, z + 2) - hillAt(x, z - 2)) / 4;
      if (grade > .45) continue;
      if (rnd() < .78) pines.push(at(x, z, rnd() * 6, .75 + rnd() * .6, h - .3));
      else {
        stones.push(at(x, z, rnd() * 6, 1.2 + rnd() * 1.4, h - .2));
        for (const [dx, dz] of [[-2,1],[2,2],[3,-1]]) {
          const y = hillAt(x+dx,z+dz);
          if (y > 2 && Math.abs(y-h) < 1.1 && roadGap(x+dx,z+dz)>7) hillsideShrubs.push(at(x+dx,z+dz,dx,.65,y-.18));
        }
      }
    }
    for (const [name,list] of [["TreePine",pines],["Rock",stones],["Bush",hillsideShrubs]]) {
      for (const patch of patches(list)) instances(name,patch);
    }
  }
  // Day and night for the land: the hill's two colours, the banks, the
  // city's windows (lit at night).
  function paintLand(m) {
    landTint.grass.value.set(LAND.day.grass).lerp(new T.Color(LAND.night.grass), m);
    landTint.rock.value.set(LAND.day.rock).lerp(new T.Color(LAND.night.rock), m);
    bankMat.color.copy(mats.rock.color);
    quayPaving.color.set("#cdbba5").lerp(nightPaving, m);
    lidMat.color.copy(landTint.rock.value).multiplyScalar(.85);
    const windowGlow = m * .85;
    litMat.emissiveIntensity = windowGlow;
    // The styled buildings: their own tint by day, the palette's city colour at night.
    const nightCity = new T.Color(PALETTES.night.city);
    styleMats.forEach((mt, i) => {
      mt.color.set(CITY_STYLES[i].tint).multiply(new T.Color(PALETTES.day.city)).lerp(nightCity, m);
      mt.emissiveIntensity = windowGlow;
    });
    lampPools.material.opacity = m * .55;
    lampPools.visible = m > .001;
    facade.sky.value.copy(sky.material.uniforms.top.value);
    facade.horizon.value.copy(sky.material.uniforms.horizon.value);
    wetLights.visible=!!tier&&m*weather.rain>.01;
    wetLights.material.opacity=m*weather.rain*.45;
    portals.visible=true;portals.material.opacity=.18+.15*m;
    if(basin){basin.visible=!!tier&&m>.01;basin.material.opacity=.41*m;}
    renderer.toneMappingExposure=1.03+.22*m;
    trimMat.color.set("#ffffff").lerp(new T.Color("#4f6a70"), m * .85);
  }
  // THE WORLD'S LAYOUT, CHECKED (window.__drive.audit(), and tests/headless.mjs):
  // nothing solid within CLEARANCE of any road's tarmac (the works' barriers
  // and cones are meant to be), no sign board over a road, no fence rail
  // across one, nothing in the water, nothing buried in the hill or floating,
  // no ground patch over the water; the sea just left of the coast road; rock
  // over the tunnel; the road itself never under the hill. One line per fault.
  function auditWorld() {
    const out = [], EXEMPT = /^(Barrier|Cone|Portal|Bridge|Hatch|Tractor|Van|Cat|Sailboat|Balloon|Cloud|island|Parked)$/;   // the island IS the ring's inner kerb
    const at2 = (x, z) => `(${x.toFixed(1)}, ${z.toFixed(1)})`;
    const ground = (x, z) => { const n = meadow.nearest(x, z); return n.dist < 5.6 && n.s > sT0 - 1 && n.s < sT1 + 1 ? 0 : Math.max(0, hillAt(x, z)); };
    for (const ob of new Set([...OB.values()].flat())) {
      const name = ob.name || ob.wob?.ims?.[0]?.name || ob.wob?.obj?.name || "solid";
      if (EXEMPT.test(name)) continue;
      const gap = roadGap(ob.x, ob.z) - ob.r;
      if (gap < CLEARANCE - 1e-6) out.push(`${name} ${at2(ob.x, ob.z)} is ${gap.toFixed(2)} m from a road's edge`);
      if (wet(ob.x, ob.z) && !onBridge(ob.x, ob.z)) out.push(`${name} ${at2(ob.x, ob.z)} stands in the water`);
      if (ob.box) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const b = ob.box, lx = sx * (b.w / 2 - .1), lz = sz * (b.d / 2 - .1);
        const x = b.x + lx * Math.cos(b.yaw) + lz * Math.sin(b.yaw), z = b.z - lx * Math.sin(b.yaw) + lz * Math.cos(b.yaw);
        if (!obstacleAt(x, z, b.yaw)) out.push(`City wall corner ${at2(x, z)} has no collision`);
      }
    }
    for (const { name, M } of placed) {
      if (EXEMPT.test(name)) continue;
      const x = M.elements[12], y = M.elements[13], z = M.elements[14];
      if (roadGap(x, z) < CLEARANCE) out.push(`${name} ${at2(x, z)} is on a road`);
      if (wet(x, z)) out.push(`${name} ${at2(x, z)} is in the water`);
      if (Math.abs(y - ground(x, z)) > .5) out.push(`${name} ${at2(x, z)} is ${y < ground(x, z) ? "buried" : "floating"} (y ${y.toFixed(2)}, ground ${ground(x, z).toFixed(2)})`);
      if (name === "Fence") for (const o of [-2, 2]) {
        const ex = x + M.elements[0] * o, ez = z + M.elements[2] * o;
        if (roadGap(ex, ez) < CLEARANCE) out.push(`Fence rail end ${at2(ex, ez)} reaches a road`);
      }
    }
    for (const c of world.children) {
      if (!/^(House|Barn|Windmill|Bench|Lighthouse|Tower|Fountain|TrafficLight)$/.test(c.name)) continue;
      const { x, y, z } = c.position;
      if (roadGap(x, z) < CLEARANCE) out.push(`${c.name} ${at2(x, z)} is on a road`);
      const floor = c.userData.deckY ?? ground(x,z);
      if (wet(x, z) || Math.abs(y - floor) > .5) out.push(`${c.name} ${at2(x, z)} is in the water, buried or floating`);
    }
    const v = new T.Vector3();
    for (const s of signs) {
      s.updateMatrixWorld(true);
      for (const o of [-1, 1]) { v.set(o * s.userData.w / 2, 0, 0).applyMatrix4(s.matrixWorld); if (roadGap(v.x, v.z) < CLEARANCE) out.push(`a sign board ${at2(v.x, v.z)} hangs over a road`); }
    }
    for (const poly of [R.terrain.meadow, ...R.terrain.city]) {
      const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
      for (let x = Math.min(...xs); x < Math.max(...xs); x += 8) for (let z = Math.min(...zs); z < Math.max(...zs); z += 8)
        if (inPoly(poly, x, z) && wet(x, z)) { out.push(`a ground patch ${at2(x, z)} covers the water`); break; }
    }
    for (let s = sT1 + 15; s < sT1 + 150; s += 5) {
      const near = meadow.point(s, -6.5), far = meadow.point(s, -20);
      if (wet(near.x, near.z) || !wet(far.x, far.z)) { out.push(`the sea is not 10-20 m left of the coast road ${Math.round(s - sT1)} m out of the tunnel`); break; }
    }
    for (let s = sT0 + 12; s < sT1 - 12; s += 4) {
      const p = meadow.sample(s);
      if (hillAt(p.x, p.z) < 5.4 + 8) { out.push(`only ${hillAt(p.x, p.z).toFixed(1)} m of hill over the tunnel at s ${Math.round(s)}`); break; }
    }
    for (let s = 0; s < meadow.length; s += 2) {
      if (s > sT0 - 2 && s < sT1 + 2) continue;
      for (const d of [-5.6, 0, 5.6]) { const p = meadow.point(s, d); if (hillAt(p.x, p.z) > .06) { out.push(`the hill covers the road at s ${Math.round(s)} (${hillAt(p.x, p.z).toFixed(2)} m)`); s = Infinity; break; } }
    }
    return out;
  }

  // Mountains, town and the tower, so the far view has a skyline.
  // Each peak is a cone pushed in and out by a few ridges, drawn faceted.
  // A peak whose foot would reach a road is made smaller (same slope), so
  // the road never runs through a mountain; one that would end up tiny goes.
  const peaks = [];
  R.terrain.peaks.forEach(([x, z, rad, h], n) => {
    const near = Math.min(...[ridge, meadow, loop].map((p) => p.nearest(x, z).dist), Math.hypot(x - rc[0], z - rc[1]) - rr);
    const fit = (near - 20) / 1.32;
    if (fit < rad * .35) return;
    if (fit < rad) { h *= fit / rad; rad = fit; }
    const cone = new T.ConeGeometry(rad, h, 22, 7, 1, true), p = cone.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i), up = (vy + h / 2) / h;
      const a = Math.atan2(vz, vx);
      const k = 1 + .16 * Math.sin(a * 3 + n * 1.7) + .09 * Math.sin(a * 7 + n * 2.3) + .05 * Math.sin(up * 11 + a * 5);
      // Shift the crest off-centre; a staggered shoulder breaks up the cone silhouette.
      const spine = rad * up * up;
      p.setXYZ(i, vx * k + spine * .26 * Math.sin(n + .7),
        vy + h * Math.sin(a * 3 + n) * (.04 + .16 * up) * (1 - up),
        vz * k + spine * .2 * Math.cos(n * 1.8));
    }
    cone.computeVertexNormals();
    cone.translate(x, h / 2 - 4, z);
    peaks.push(cone);
  });
  if (peaks.length) add(merge(peaks), mats.peak);
  // THE RIVER CITY: the two banks of the river where it meets the sea. The
  // coast road runs in through the north bank and over the bridge to the
  // far one. Buildings are boxes with windows (lit at night), off the road,
  // back from the quays; lamps and trees line both quays; the tower stands
  // on the far bank, its beacon over everything.
  let cityBoxes = [];   // the city's buildings, for what's placed later (parked cars)
  const poolSpots = [];
  const nightPaving = new T.Color("#344a4e");
  const facade = facadeTextures();
  const litMat = new T.MeshLambertMaterial({ color: PALETTES.day.city, map: facade.map, emissive: "#ffffff", emissiveMap: facade.glow, emissiveIntensity: 0 });
  const styleMats = CITY_STYLES.map((st, i) => new T.MeshLambertMaterial({ color: st.tint, map: facade.styles[i].map, emissive: "#ffffff", emissiveMap: facade.styles[i].glow, emissiveIntensity: 0 }));
  facade.fit(litMat,0);
  styleMats.forEach(facade.fit);
  const trimMat = new T.MeshLambertMaterial();
  {
    const [tx, tz] = R.terrain.tower;
    const dry = (x, z, r) => !wet(x, z) && [[r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => !wet(x + a, z + b));
    const ok = (x, z, half) => roadGap(x, z) - half > 4 && river.nearest(x, z).dist > R.terrain.riverWidth / 2 + half + 9 &&
      dry(x, z, half + 8) && hillAt(x, z) < .05 && Math.hypot(x - tx, z - tz) > 22 + half;
    const tall = (x, z) => Math.max(0, 1 - Math.hypot(x - tx, z - tz) / 260);
    // In plan coordinates (x mirrored); a lot clearOfRow steps back keeps its new footprint.
    let shops=0;
    const frontFits=(face,depth)=>{
      if(shops>=17)return false;
      const x=face.x+Math.sin(face.yaw)*(depth/2+2.2), z=face.z+Math.cos(face.yaw)*(depth/2+2.2);
      if(roadGap(x,z)<1.35 || onCityStreet(x,z,.55))return false;
      shops++;return true;
    };
    const blocks = cityBlocks(R.terrain.city, ok, tall, (b) => {
      const p={...b,x:-b.x};
      if (!clearOfRow(p) || !outsidePlazas(b.x,b.z,b.half)) return false;
      Object.assign(b,p,{x:b.x,yaw:p.yaw===0?0:b.yaw});
      return true;
    },boardwalk && frontFits);
    boardwalk?.city(blocks.boxes,(x,z)=>roadGap(x,z)>1.5 && !onCityStreet(x,z,.5) && outsidePlazas(x,z,1.4));
    cityBoxes = blocks.boxes;
    // Each facade style its own material (CITY_STYLES, land.js); the trims
    // (street bands, parapets, roof tanks) one vertex-coloured material.
    blocks.styles.forEach((g, i) => { if (g) add(g, styleMats[i], true); });
    if (blocks.trims.length) {
      const trimBox = new T.BoxGeometry();
      const colour = new T.Color();
      for (const patch of patches(blocks.trims, 150, piece => piece.matrix)) {
        const trim = new T.InstancedMesh(trimBox, trimMat, patch.length);
        patch.forEach((p, i) => { trim.setMatrixAt(i, p.matrix); trim.setColorAt(i, colour.set(p.colour)); });
        trim.castShadow = trim.receiveShadow = true;
        world.add(trim);
      }
    }
    for (const b of blocks.boxes) buildingObstacle(b);
    const tower = kitPart("Tower");
    if (tower) { tower.position.set(tx, 0, tz); tower.scale.setScalar(1.5); world.add(tower); obstacle(tx, tz, 14); }
    else { const t = new T.BoxGeometry(26, 110, 26); t.translate(tx, 55, tz); add(t, litMat); obstacle(tx, tz, 14); }
    // The bridge: its deck is the road (the road's own strip lies on it).
    const q = meadow.sample(sBridge), bridge = kitPart("Bridge");
    if (bridge) {
      bridge.position.set(q.x, 0, q.z); bridge.rotation.y = Math.atan2(q.tx, q.tz); world.add(bridge);
      // The kit's kerbs are straight, 80 m long, at local x +/-6.16.
      // Follow the visible bridge, not the slightly curved road beneath it.
      for (const side of [-1, 1]) for (let z = -40; z <= 40; z += .4)
        obstacle(q.x + q.tz * side * 6.16 + q.tx * z, q.z - q.tx * side * 6.16 + q.tz * z, .18);
    }
    // Quays: a lamp every 24 m and a tree between, on both banks.
    const lamps = [], trees = [];
    for (let s = 0; s < river.length; s += 12) {
      for (const side of [-1, 1]) {
        const p = river.point(s, side * (R.terrain.riverWidth / 2 + 2.5)), lamp = (s / 12) % 2 === 0;
        if (!R.terrain.city.some((poly) => inPoly(poly, p.x, p.z)) || wet(p.x, p.z) || roadGap(p.x, p.z) < CLEARANCE + 1.5) continue;
        if (lamp) lamps.push(at(p.x, p.z));
        else { const t = river.point(s, side * (R.terrain.riverWidth / 2 + 6)); if (!wet(t.x, t.z) && roadGap(t.x, t.z) > CLEARANCE + 2) trees.push(at(t.x, t.z, s, .62)); }
      }
    }
    if (instances("LampPost", lamps, true, .35)) poolSpots.push(...lamps);
    // The bridge's ten lamps and the quay's nearest six shine on the river.
    livingWater = createWater({ add, sea: mats.sea, river: mats.river, width: R.terrain.riverWidth, level: -WATER,
      lamps: [...[-36, -18, 0, 18, 36].flatMap((z) => [-6.35, 6.35].map((x) => [q.x + q.tz * x + q.tx * z, 3.3, q.z - q.tx * x + q.tz * z])),
        ...lamps.map((m) => [m.elements[12], 4.2, m.elements[14]]).sort((a, b) => Math.hypot(a[0] - q.x, a[2] - q.z) - Math.hypot(b[0] - q.x, b[2] - q.z)).slice(0, 6)],
      piers: [-1, 1].flatMap((a) => [-1, 1].map((b) => [q.x + q.tz * a * 5.3 + q.tx * b * 38, q.z - q.tx * a * 5.3 + q.tz * b * 38])),
      shores: [water, Object.assign(beaconRim.map(([x, z]) => [x + lighthouseAt.x, z + lighthouseAt.z]), { island: true })],
      keep: (x, z) => river.nearest(x, z).dist > R.terrain.riverWidth / 2 + 2 && meadow.nearest(x, z).dist < 260 });
    if (bridge) strings = townLights(bridge, mats.river, .25 - WATER, await bunting);
    instances("TreeBlossom", trees, true, (s) => .45 * s);   // blossom on the quays
  }

  const overlook = kit ? createOverlook(world,meadow,kitPart,obstacle,hillAt,rocks) : null;
  const plazas=kit ? townStops(world,kitPart,buildingObstacle,obstacle) : null;
  const orchardPool=meadow.point(242,17);
  const onBank=(x,z)=>(x-orchardPool.x)**2+(z-orchardPool.z)**2<6.6**2;
  const walks = kit ? createWalks(world,meadow,river,kitPart,obstacle,meadow.nearest(lighthouseAt.x,lighthouseAt.z).s,WATER,loop) : null;

  if (walks) {
    const s=walks.mastBay.stop.s;
    add(ribbon(loop,s-9,s+9,3.88,7.35,.081),mats.road);
    for (const edge of [s-4.5,s+4.5]) add(ribbon(loop,edge,edge+.14,4,7,.11),mats.mark);
    add(ribbon(loop,s-4.5,s+4.64,6.93,7.07,.11),mats.mark);
  }
  let lane = null, plums = 0;
  // Trees, farms and the verges: off the roads, out of the water, not in
  // the hill.
  {
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const spots = [], taken = [];
    const clear = (x, z, road = 9) => {
      if(ridge.nearest(x,z).dist<35 && (x < -2120 || z>1720 || z<366)) return false;
      // Not on the hill (it has its own pines), not in or at the edge of
      // the water, not in the city (it has its own trees), off every road.
      if (hillAt(x, z) > .05 || [[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]].some(([a, b]) => wet(x + a, z + b))) return false;
      if (R.terrain.city.some((poly) => inPoly(poly, x, z)) || roadGap(x, z) < CLEARANCE + 1) return false;
      for (const p of [meadow, ridge, loop]) if (p.nearest(x, z).dist < road) return false;
      if (Math.hypot(x - rc[0], z - rc[1]) < rr + 10) return false;
      if (river.nearest(x, z).dist < R.terrain.riverWidth / 2 + 6) return false;
      return !taken.some(([tx, tz, r]) => Math.hypot(x - tx, z - tz) < r);
    };
    // Things set beside Orchard Road, facing it: two farms, a windmill
    // on the far field, and two benches for looking at the view.
    const facing = (name, s, d, room, solid) => {
      const p = meadow.point(s, d), q = meadow.point(s, 0);
      if (!clear(p.x, p.z, Math.min(16, Math.abs(d) - 2))) return null;
      const part = kitPart(name);
      part.position.set(p.x, 0, p.z); part.rotation.y = Math.atan2(q.x - p.x, q.z - p.z);
      world.add(part); taken.push([p.x, p.z, room]);
      if (solid) obstacle(p.x, p.z, solid);
      return part;
    };
    if (kit) {
      for (const [s, d, name, r] of [[260, 30, "House", 5.6], [262, 48, "Barn", 6.6], [540, -34, "House", 5.6], [470, 36, "Barn", 6.6],
        // More neighbours along Orchard Road, each only where it fits.
        [120, -32, "House", 5.6], [150, 44, "Barn", 6.6], [330, -34, "House", 5.6], [610, 32, "House", 5.6], [690, -38, "Barn", 6.6], [760, 34, "House", 5.6]]) facing(name, s, d, 12, r);
      const mill = facing("Windmill", 380, -78, 10, 3.4);
      windBlades = mill && mill.getObjectByName("WindmillBlades");
      facing("House", 865, 42, 14, 5.6); facing("House", 924, 51, 14, 5.6);
      boardwalk?.farms();
      const farm = walks?.stops?.find((p) => p.id === "farm");
      lane = laneSide({ world, road: meadow, river, water: mats.river, clear, taken, obstacle, at, farm });
      farm?.actions.push({ x: lane.stall.x, z: lane.stall.z, r: 1.5, label: () => WORDS.stall.buy, run: () => WORDS.stall.got[plums++ % WORDS.stall.got.length] });
      facing("Bench", 205, 10.5, 3, 1);
      facing("Bench", 645, -10.5, 3, 1);
      taken.push([overlook.root.position.x, overlook.root.position.z, 12]);
    }
    for (let i = 0; spots.length < 340 && i < 4000; i++) {
      const x = -(340 + rnd() * 1700), z = 330 + rnd() * 520;
      if (x > -420 && z > 760) continue;
      if (clear(x, z)) spots.push([x, z, .75 + rnd() * .9]);
    }
    if (kit) {
      const kinds = { TreeRound: [], TreeRoundB: [], TreePine: [], TreeBlossom: [], TreeAutumn: [], Bush: [], Rock: [] };
      // An avenue of autumn trees along Orchard Road.
      const avenue = [];
      for (let s = 90, side = -1; s < 430; s += 15, side = -side) {
        const p = meadow.point(s, side * 11.5);
        if (clear(p.x, p.z, 9)) {
          kinds.TreeAutumn.push(at(p.x, p.z, s, 1.05 + (s % 7) * .05));
          taken.push([p.x, p.z, 3]); avenue.push({ s, side });
        }
      }
      spots.forEach(([x, z, k]) => {
        // An autumn mix: mostly turning trees and pines, few in blossom.
        const r = rnd(), name = r < .14 ? "TreeRound" : r < .3 ? "TreeRoundB" : r < .52 ? "TreePine" : r < .56 ? "TreeBlossom" : r < .86 ? "TreeAutumn" : r < .95 ? "Bush" : "Rock";
        kinds[name].push(at(x, z, k * 9, name === "Bush" || name === "Rock" ? k * 1.6 : k * (name === "TreePine" ? 1.3 : 1.15)));
      });
      // Overlapping boulders and low leaves screen the bowls at head height.
      // The upstream end opens into the woods, behind the rocks.
      for (const [ds, dd, name, scale] of [
        [-5, -4, "Rock", 2.1], [-2, -4.4, "Bush", 2.2], [1, -4.8, "Rock", 2.6],
        [4.8, -3.5, "Bush", 2], [6, -.5, "Rock", 1.9], [6, 3, "TreePine", 1.15],
        [-5.8, -6, "TreeRound", 1.1], [-3, 5.3, "TreeRoundB", 1], [2, 4.8, "Bush", 1.5]
      ]) {
        const p = loop.point(sCat + ds, catOffset - dd);
        kinds[name].push(at(p.x, p.z, ds, scale));
      }
      // Fields: a flock of sheep, cows, and hay bales in a mown field.
      const pasture = {Sheep: [], Cow: []};
      const herd = (name, n, s0, s1, d0, d1, list, sc = 1) => {
        for (let i = 0, tries = 0; i < n && tries < n * 20; tries++) {
          const s = s0 + rnd() * (s1 - s0), d = d0 + rnd() * (d1 - d0);
          const p = meadow.point(s, d);
          if (!clear(p.x, p.z, 9)) continue;
          pasture[name]?.push({s, d, s0, s1, d0: Math.min(d0,d1), d1: Math.max(d0,d1),
            radius: Math.min(8, roadGap(p.x,p.z) - 3)});
          list.push(at(p.x, p.z, rnd() * 6.3, sc * (.88 + rnd() * .24))); taken.push([p.x, p.z, 2.5]); i++;
        }
        return list;
      };
      const sheep = herd("Sheep", 14, 300, 400, 22, 58, []), cows = herd("Cow", 6, 560, 670, -20, -50, []);
      const bales = herd("HayBale", 9, 140, 230, -18, -46, []);
      // Bushes and stones along the verges, and grass and flowers nearer.
      const tufts = [], meadowBlooms = [], ridgeBlooms = [], fence = [];
      for (const p of [ridge, meadow, loop]) {
        for (let s = 4; s < p.length; s += 2.6) {
          for (const side of [-1, 1]) {
            const d = -side * (6.2 + rnd() * 22), q = p.point(s, d);
            if (!clear(q.x, q.z, 6)) continue;
            const r = rnd();
            if (r < .58) tufts.push(at(q.x, q.z, r * 40, .8 + rnd() * .9));
            else if (r < .78) (p === meadow ? meadowBlooms : ridgeBlooms).push(at(q.x, q.z, r * 40, .85 + rnd() * .65));
            else if (r < .8) kinds.Bush.push(at(q.x, q.z, r * 40, .8 + rnd() * .6));
            else if (r < .81) kinds.Rock.push(at(q.x, q.z, r * 40, .4 + rnd() * .5));
          }
        }
      }
      // Nothing growing out of the quay's setts.
      for (const list of [tufts, meadowBlooms, ridgeBlooms, kinds.Bush, kinds.Rock]) {
        const keep = list.filter((m) => !onBank(m.elements[12],m.elements[14]) && !onQuay(m.elements[12], m.elements[14], 2) && outsidePlazas(m.elements[12],m.elements[14],1) && !walks.reserved(m.elements[12],m.elements[14])); list.length = 0; list.push(...keep);
      }
      for (const name of ["TreeRound","TreeRoundB","TreePine","TreeBlossom","TreeAutumn"]) {
        kinds[name]=kinds[name].filter(m=>!onBank(m.elements[12],m.elements[14]) && !walks.reserved(m.elements[12],m.elements[14]));
      }
      // The wool a little lighter on top and darker underneath (+3% / -5%, the
      // light parts only, so the face stays as it was).
      const fleece = kitPart("Sheep", true);
      if (fleece) {
        fleece.updateMatrixWorld(true);
        const fb = new T.Box3().setFromObject(fleece), v = new T.Vector3();
        fleece.traverse((part) => {
          const c = part.material?.color;
          if (!part.isMesh || !c || c.r + c.g + c.b <= 1.8) return;
          const g = part.geometry = part.geometry.clone(), pos = g.attributes.position, k = [];
          for (let i = 0; i < pos.count; i++) {
            v.fromBufferAttribute(pos, i).applyMatrix4(part.matrixWorld);
            const t = .95 + .08 * clamp((v.y - fb.min.y) / (fb.max.y - fb.min.y || 1), 0, 1); k.push(t, t, t);
          }
          g.setAttribute("color", new T.Float32BufferAttribute(k, 3));
          part.material = Object.assign(part.material.clone(), { vertexColors: true });
        });
        vergeModels.set("Sheep", fleece);
      }
      fields.register("Sheep", sheep, instances("Sheep", sheep, true), pasture.Sheep);
      fields.register("Cow", cows, instances("Cow", cows, true), pasture.Cow);
      instances("HayBale", bales, true, 1.1, false);
      // Long drifts at the fence feet and on the ridge. An independent pattern keeps
      // the farms, traffic and the cat's clearing in their original places.
      for (const [path, list, stops] of [[meadow, meadowBlooms, [108, 183, 228, 314, 402, 531, 646]],
        [ridge, ridgeBlooms, [26, 93, 171, 236]], [loop, ridgeBlooms, [68, 143, 396]]]) {
        for (const [j, s] of stops.entries()) for (let k = 0; k < 12; k++) {
          const side = j % 2 ? 1 : -1;
          const q = path.point(s + k * 1.05, side * (6.65 + .72 * Math.sin(k * 2.4)));
          if (clear(q.x, q.z, 5.9)) list.push(at(q.x, q.z, k * 2.4, .9 + .19 * Math.sin(j + k)));
        }
      }
      const gardenBeds = garden ? [] : meadowBlooms;
      const flowerMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
      // Low flowers mark the picnic lawn and the outside bend of the walking trail.
      if (overlook) {
        const bloom=new T.Vector3();
        for (const [x,z] of [[-1.6,6.2],[-2.8,7.4],[-7.8,5.6],[-9,2.4],[-8.6,-1.2],[6.2,6.8],
          [9.2,-.6],[-1.8,-6.4],[2.4,-8.2],[-6.4,-6.4],[8.6,4.2],[-4.4,9.4]]) {
          overlook.root.localToWorld(bloom.set(x,0,z));
          gardenBeds.push(at(bloom.x,bloom.z,z,.86,bloom.y));
        }
      }
      // Small copses follow the outer verge; leave the wooded cat trail and farm walls alone.
      for (const [path, stops] of [[ridge, [38,108,180]], [meadow,[76,518,714,882, sCity-88, sCity-52]]]) {
        for (const [j,s] of stops.entries()) for (let k = 0; k < 8; k++) {
          const p = path.point(s + k*2.7, (j%2 ? 1 : -1)*(16 + 4*Math.cos(k*1.7)));
          if (!clear(p.x,p.z,9) || overlookClear(p.x,p.z,5) || walks.reserved(p.x,p.z)) continue;
          const matrix = at(p.x,p.z,s+k,.72+.24*Math.sin(k));
          if (k%4 === 0) { kinds.TreeRoundB.push(matrix); taken.push([p.x,p.z,3]); }
          else if (k%3 === 0) kinds.Bush.push(matrix);
          else (path===ridge ? ridgeBlooms : meadowBlooms).push(matrix);
        }
      }
      // Plant along the outside of the footpaths, leaving the walking surface clear.
      for (const stop of walks.stops) {
        if (stop.id==="cove") continue;
        const line=stop.line;
        for(let i=1;i<line.length;i++) {
          const a=line[i-1],b=line[i],len=Math.hypot(b.x-a.x,b.z-a.z);
          const tx=(b.x-a.x)/len,tz=(b.z-a.z)/len;
          for(let u=1;u<len;u+=1.6) {
            const side=Math.sin(u*8+i)<0?-1:1;
            const offset=side*(1.8+.45*Math.sin(u*9));
            const x=a.x+tx*u-tz*offset,z=a.z+tz*u+tx*offset;
            if (!wet(x,z) && roadGap(x,z)>3) meadowBlooms.push(at(x,z,u,.75+.22*Math.cos(u)));
            if (u<4 || Math.sin(u*8)<.4) continue;
            const px=x-tz*side*2.8,pz=z+tx*side*2.8;
            if (!clear(px,pz,9) || walks.reserved(px,pz)) continue;
            kinds.Bush.push(at(px,pz,u,.8));
          }
        }
      }
      for(const [s,d] of [[195,19],[205,20],[214,23],[224,22],[248,18],[252,27],[278,29],[279,41],[520,39],[494,57]]) {
        const p=meadow.point(s,d);
        if(!walks.reserved(p.x,p.z) && clear(p.x,p.z,9)) kinds.TreeBlossom.push(at(p.x,p.z,d,.85));
      }
      add(fallenBlossom(meadow, avenue), flowerMat);
      const blooms = [[meadowBlooms, "Slope"], [ridgeBlooms, "Verge"]];
      if (garden) blooms.push([gardenBeds, "Bed"]);
      for (const [list, variety] of blooms) {
        // A single bounds around the entire route submits every petal even
        // from the city. Each patch shares the same flower geometry.
        const geometry = garden?.shapes[variety].geometry || vergeFlowers(variety === "Slope");
        for (const patch of patches(list)) {
          const bed = new T.InstancedMesh(geometry, garden?.material || flowerMat, patch.length);
          patch.forEach((matrix, i) => { bed.setMatrixAt(i, matrix); placed.push({ name: "Wildflowers", M: matrix }); });
          bed.receiveShadow = true;
          world.add(bed);
          fields.register("Wildflowers", patch, [bed]);
        }
      }
      // Post-and-rail fences along Orchard Road, with a gap now and then
      // for a field gate (and one where the ducks cross).
      for (let s = 30; s < sT0 - 30; s += 4) {
        // Gaps: a field gate now and then, the ducks' crossing, and the
        // tractor's own gate (it turns off there, through the gap).
        if (s % 64 < 8 || Math.abs(s - sDucks) < 14 || (s > sGate - 8 && s < sGate + 16)) continue;
        for (const side of [-1, 1]) {
          const q = meadow.sample(s), p = meadow.point(s + 2, side * 8.2);
          if (walks.bays.some(b=>b.side===side && Math.abs(s+2-b.stop.s)<7)) continue;
          // Both ends of its 4 m rail stay off every road too.
          if (!clear(p.x, p.z, 6) || [-2.1, 2.1].some((o) => roadGap(p.x + q.tx * o, p.z + q.tz * o) < CLEARANCE + .3)) continue;
          fence.push(at(p.x, p.z, Math.atan2(-q.tz, q.tx)));
        }
      }
      const ash=kinds.TreeRound.filter(m=>{
        const n=meadow.nearest(m.elements[12],m.elements[14]);
        return n.s>80 && n.s<760 && n.dist<52;
      }).slice(0,4);
      if(ash.length){
        kinds.TreeRound=kinds.TreeRound.filter(m=>!ash.includes(m));
        leafy.push(...instances("TreeRound",ash,false,s=>.45*s));
        winterAsh.push(...instances("Winter ash",ash,false,0,false,winterTrees()));
        for(const m of winterAsh)m.visible=false;
      }
      for (const [name, list] of Object.entries(kinds)) {
        for (const patch of patches(list)) {
          if (name === "Bush") fields.register(name, patch, instances(name, patch));
          else if (name === "Rock") instances(name, patch, false, (s) => 1.1 * s, false);
          else instances(name, patch, false, (s) => .45 * s);
        }
      }
      for (const patch of patches(tufts)) instances("Tuft", patch);
      // A fence is a row of circles along its rails, and the whole length
      // of rail rocks when knocked.
      const rails = instances("Fence", fence);
      if (rails) fence.forEach((M, i) => {
        const x = M.elements[12], z = M.elements[14], ax = M.elements[0], az = M.elements[2];
        for (const o of [-1.5, -.5, .5, 1.5]) obstacle(x + ax * o, z + az * o, .25, { ims: rails, i, M });
      });
    } else {
    const trunk = new T.CylinderGeometry(.35, .5, 4, 6); trunk.translate(0, 2, 0);
    const crown = new T.IcosahedronGeometry(3.4, 0); crown.translate(0, 6.2, 0);
    const trunks = new T.InstancedMesh(trunk, mats.trunk, spots.length);
    const crowns = new T.InstancedMesh(crown, mats.tree, spots.length);
    const m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(), ps = new T.Vector3();
    spots.forEach(([x, z, k], i) => {
      q.setFromAxisAngle(new T.Vector3(0, 1, 0), k * 9); sc.set(k, k * (.9 + (i % 5) * .08), k); ps.set(x, 0, z);
      m4.compose(ps, q, sc); trunks.setMatrixAt(i, m4); crowns.setMatrixAt(i, m4);
    });
    world.add(trunks, crowns);
    }
  }

  // Lamp posts along Orchard Road and round the roundabout: dark by
  // day, lit at night.
  {
    const posts = [], bulbs = [], spots = [];
    // A post stands only on dry, level ground, clear of every road.
    const fits = (x, z) => roadGap(x, z) >= CLEARANCE + .4 && !wet(x, z) && hillAt(x, z) < .05;
    const put = (x, z) => {
      if (!fits(x, z)) return false;
      spots.push(at(x, z));
      const pole = new T.CylinderGeometry(.12, .15, 6, 5); pole.translate(x, 3, z); posts.push(pole);
      const bulb = new T.SphereGeometry(.45, 8, 6); bulb.translate(x, 6.2, z); bulbs.push(bulb);
      return true;
    };
    for (let s = 20; s < sT0 - 10; s += 60) { const p = meadow.point(s, -6.4); put(p.x, p.z); }
    // Past the tunnel, on the land side (the right; the sea is on the left).
    for (let s = 30; s < meadow.length; s += 60) if (s > sT1 + 10) {
      const p = meadow.point(s, 6.4);
      if (put(p.x, p.z) && s >= sCity) {
        const kerb = meadow.point(s, 3.4);
        poolSpots.push(at(kerb.x, kerb.z));
      }
    }
    // Round the ring, slid along it if a road comes in where one would stand.
    for (let a = 0; a < 360; a += 60) [0, 6, -6, 12, -12, 18, -18].some((o) => put(...ringPoint(rc, rr + 7.5, 180 - (a + 10 + o))));
    if (!instances("LampPost", spots, true, .35)) {
      add(mergeBoxes(posts), mats.trunk);
      add(mergeBoxes(bulbs), lampMat);
    }
  }

  // The quay lamps spill onto their banks, the roadside lamps onto the near lane.
  const poolCanvas = document.createElement("canvas");
  poolCanvas.width = poolCanvas.height = 64;
  const ctx = poolCanvas.getContext("2d");
  const falloff = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  falloff.addColorStop(0, "rgba(255, 205, 135, 1)");
  falloff.addColorStop(.38, "rgba(255, 195, 115, .56)");
  falloff.addColorStop(.69, "rgba(255, 188, 107, .19)");
  falloff.addColorStop(.88, "rgba(255, 183, 99, .034)");
  falloff.addColorStop(1, "rgba(255, 181, 96, 0)");
  ctx.fillStyle = falloff;
  ctx.fillRect(0, 0, 64, 64);
  const poolTexture = new T.CanvasTexture(poolCanvas);
  poolTexture.colorSpace = T.SRGBColorSpace;
  const poolDisc = new T.CircleGeometry(3.5, 24).rotateX(-Math.PI / 2);
  const lampPools = new T.InstancedMesh(poolDisc, new T.MeshBasicMaterial({
    map: poolTexture, transparent: true, blending: T.AdditiveBlending, depthWrite: false
  }), poolSpots.length);
  lampPools.name = "City lamp pools";
  lampPools.position.y = .11;
  poolSpots.forEach((matrix, i) => lampPools.setMatrixAt(i, matrix));
  world.add(lampPools);
  function spills(points,color){
    const m=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),
      new T.MeshBasicMaterial({map:poolTexture,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),points.length);
    points.forEach(([x,y,z,w,d,a],i)=>m.setMatrixAt(i,new T.Matrix4().makeRotationY(a).scale(new T.Vector3(w,1,d)).setPosition(x,y,z)));
    m.visible=false;world.add(m);return m;
  }
  const streetsWet=[],thresholds=[];
  {
    for(let s=30;s<meadow.length;s+=60)if(s>sT1+10){
      const q=meadow.point(s,3);
      streetsWet.push([q.x,.114,q.z,1.7,13,Math.atan2(q.tx,q.tz)]);
    }
    for(const s of [sT0,sT1])for(const sign of [-1,1]){
      const q=meadow.point(s+sign*1.65,sign*2.65);
      thresholds.push([q.x,.102,q.z,2.76,11,Math.atan2(q.tx,q.tz)]);
    }
  }
  const wetLights=spills(streetsWet,"#ffcf99");
  const portals=spills(thresholds,"#97cffa");

  const blink={value:new T.Vector3()},streetLights=[];
  {
    world.traverse(o=>{
      if(!o.isInstancedMesh||o.material!==lampMat)return;
      const m=new T.Matrix4();
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,m);
        streetLights.push(new T.Vector3().setFromMatrixPosition(m));
      }
    });
    lampMat.onBeforeCompile=sh=>{
      sh.uniforms.blink=blink;
      sh.vertexShader="uniform vec3 blink;varying float dim;\n"+sh.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
        dim=1.;
        #ifdef USE_INSTANCING
          dim-=blink.z*(1.-step(1.,distance(instanceMatrix[3].xz,blink.xy)));
        #endif`);
      sh.fragmentShader="varying float dim;\n"+sh.fragmentShader.replace("#include <color_fragment>","#include <color_fragment>\ndiffuseColor.rgb*=dim;");
    };
  }
  let delayLight=6,dimFor=0,windowTurn=false;
  function stutter(dt,still){
    if(still||state.mix<.52||dimFor>0){
      if(still||state.mix<.52||(dimFor-=dt)<=0){
        blink.value.z=0;facade.pulse.value.w=0;dimFor=0;
      }
      return;
    }
    if((delayLight-=dt)>0)return;
    let near=65, target=null;
    const p=camera.position;
    if(windowTurn){
      for(const b of cityBoxes){
        const d=Math.hypot(p.x-b.x,p.z-b.z);
        if(d<near&&b.h>6.8){near=d;target=b;}
      }
    }
    if(target){
      const b=target,cs=Math.cos(b.yaw),sn=Math.sin(b.yaw);
      const sign=((p.x-b.x)*sn+(p.z-b.z)*cs)>0?1:-1;
      const columns=Math.round(b.w/(b.style===3?1.5:4));
      const x=sign*b.w*(.5/columns-.5),z=sign*b.d/2;
      facade.pulse.value.set(b.x+cs*x+sn*z,5.1,b.z-sn*x+cs*z,.53);
    }else{
      for(const l of streetLights){
        const d=Math.hypot(p.x-l.x,p.z-l.z);
        if(d<near){near=d;target=l;}
      }
      if(target){
        blink.value.set(target.x,target.z,.55);
        if(mixer&&near<10)voice("fizz",target.x,target.z,target);
      }
    }
    windowTurn=!windowTurn;
    delayLight=target?21+Math.random()*7:2;dimFor=target?.32+Math.random()*.4:0;
  }

  // Clouds, and stars for the night.
  const clouds = [];
  for (let i = 0; i < 14; i++) {
    const c = kitPart("Cloud", false) || new T.Mesh(new T.SphereGeometry(1, 10, 8), cloudMat);
    if (c.isMesh) c.scale.set(60 + (i % 4) * 25, 12 + (i % 3) * 4, 30 + (i % 5) * 8);
    else c.scale.set(26 + (i % 4) * 9, 18 + (i % 3) * 5, 20 + (i % 5) * 5);
    c.position.set(-(200 + i * 160), 230 + (i % 4) * 25, 100 + ((i * 137) % 900));
    world.add(c); clouds.push(c);
  }
  const starGeo = new T.BufferGeometry(); {
    const p = []; let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 700; i++) {
      const th = rnd() * Math.PI * 2, ph = .08 + rnd() * 1.2, r = 2400;
      p.push(Math.cos(th) * Math.cos(ph) * r, Math.sin(ph) * r, Math.sin(th) * Math.cos(ph) * r);
    }
    starGeo.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  }
  // Stars and fireflies are round: a soft dot, not the default square.
  const dot = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 32;
    const x = c.getContext("2d"), g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.35, "rgba(255,255,255,.75)"); g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g; x.fillRect(0, 0, 32, 32);
    return new T.CanvasTexture(c);
  })();
  const starMat = new T.PointsMaterial({ color: "#f6e8cc", map: dot, alphaTest: .02, size: 3.4, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false });
  const stars = new T.Points(starGeo, starMat); scene.add(stars);
  const moon = new T.Mesh(new T.SphereGeometry(40, 16, 12), new T.MeshBasicMaterial({ color: "#efe9dc", fog: false, transparent: true, opacity: 0 }));
  scene.add(moon);
  // Where the moon hangs, seen from the car (it follows the camera, like the sky).
  const MOON = new T.Vector3(-1400, 900, -2000).setLength(2000);

  /* ---- the sky, the wind, and things that move ------------------------- */

  // A sky that deepens overhead and pales to the haze at the horizon, with
  // a soft glow round the sun. It follows the camera and draws behind all.
  const sky = new T.Mesh(new T.SphereGeometry(2500, 32, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new T.Color() }, horizon: { value: new T.Color() }, sun: { value: SUN.clone().normalize() }, glow: { value: 1 }, sunset: { value: 0 }, haze: { value: 0 } },
    vertexShader: "varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 sun; uniform float glow; uniform float sunset; uniform float haze; varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 c = mix(horizon, top, smoothstep(0.0, 0.6, pow(h, 0.8)));
        float s = max(dot(mix(vDir,normalize(vDir),sunset),sun),0.0);
        c += glow * (vec3(1.0, 0.93, 0.78) * pow(s, 24.0) * 0.35 + vec3(1.0, 0.98, 0.9) * pow(s, 900.0) * 1.2);
        c = mix(c,vec3(1.0,.86,.55),sunset*smoothstep(.99976,.99985,dot(normalize(vDir),sun)));
        // A faint warm haze low on the horizon, on the sun's side.
        float toSun = max(dot(normalize(vDir.xz + 1e-4), normalize(sun.xz + 1e-4)), 0.0);
        c = mix(c, c * vec3(1.06, 1.0, 0.9) + vec3(0.02, 0.012, 0.0), haze * pow(1.0 - h, 5.0) * toSun * toSun);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);
  stars.frustumCulled = false;
  // The sky, stars and moon ride with the camera, shrunk to sit just inside
  // its far plane, so they show at every render distance.
  let skyK = 1;
  function applyTier(n) {
    tier = clamp(n, 0, 2);
    const q = TIERS[tier];
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, q.dpr));
    renderer.shadowMap.enabled = q.shadow; sun.castShadow = q.shadow;
    if (!q.shadow) { sun.shadow.map?.dispose(); sun.shadow.map = null; }   // give a slow device its memory back
    scene.fog.near = q.near; scene.fog.far = q.far;
    camera.far = q.far * 1.05; camera.updateProjectionMatrix();
    skyK = q.far * .95 / 2500;
    sky.scale.setScalar(skyK); stars.scale.setScalar(skyK); moon.scale.setScalar(skyK);
  }
  applyTier(tier);
  await breathe(.9);
  const SKY = { day: ["#3f8fb0", "#efdcc4"], night: ["#04161c", "#1a3c44"] };

  // Wind: grass, flowers and treetops sway (not under reduced motion).

  const gust = { value: 1 };   // a storm bends them further, not only faster
  const sway = (m, base, amp) => {
    if (!m) return;
    m.customProgramCacheKey = () => "sway" + base + "_" + amp;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uWind = wind; sh.uniforms.uGust = gust;
      sh.vertexShader = "uniform float uWind, uGust;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        {
          vec4 wp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            wp = instanceMatrix * wp;
          #endif
          float h = max(transformed.y - ${base.toFixed(2)}, 0.0) * ${amp.toFixed(3)} * uGust;
          float ph = wp.x * 0.07 + wp.z * 0.05;
          transformed.x += sin(uWind * 1.7 + ph) * h;
          transformed.z += cos(uWind * 1.3 + ph * 1.3) * h * 0.6;
        }`);
    };
  };
  if (kit) {
    for (const n of ["tree", "treeDark"]) sway(mats[n], 3, .035);
    for (const n of ["Blossom", "BlossomDeep", "Autumn", "AutumnDeep"]) sway(kitMats[n], 3, .035);
    sway(kitMats.grass, 0, .45);
  }

  const life = { boats: [], balloons: [], birds: [], flies: [], beam: null };
  if (kit) {
    // The coast: a lighthouse past the tunnel, its beam turning at night,
    // and sailboats out on the water.
    const lh = kitPart("Lighthouse"); lighthouseObj = lh;
    if (lh) {
      // On the dry crown of the offshore skerry.
      const L = lighthouseAt;
      lh.position.set(L.x, 0, L.z); world.add(lh); obstacle(L.x, L.z, 4.2);
      const lanternY = 16.3, roadY = .115;
      const station = meadow.nearest(L.x, L.z).s, target = meadow.point(station - 42, 0);
      const reach = Math.hypot(target.x - L.x, target.z - L.z);
      const pitch = Math.atan2(lanternY - roadY, reach);
      const spread = Math.atan(8/90);
      // Even the upper edge of the shaft reaches sea level before its far end.
      const beamLength = (lanternY+WATER+1)/Math.sin(pitch-spread);
      const cone = new T.ConeGeometry(beamLength*Math.tan(spread),beamLength,24,1,true);
      cone.translate(0,-beamLength/2,0); cone.rotateZ(Math.PI/2-pitch);
      const mist = new T.MeshBasicMaterial({color:"#ffeabc",transparent:true,depthWrite:false,blending:T.AdditiveBlending});
      mist.onBeforeCompile = sh => {
        sh.vertexShader = "varying vec3 vShaftNormal, vShaftView;\n"+sh.vertexShader.replace("#include <project_vertex>",
          "#include <project_vertex>\nvShaftNormal=normalMatrix*normal; vShaftView=-mvPosition.xyz;");
        sh.fragmentShader = "varying vec3 vShaftNormal, vShaftView;\n"+sh.fragmentShader.replace("#include <opaque_fragment>",
          "float facing=abs(dot(normalize(vShaftNormal),normalize(vShaftView))); diffuseColor.a *= smoothstep(.0,.70,facing);\n#include <opaque_fragment>");
      };
      life.beam = new T.Mesh(cone,mist);
      life.beam.rotation.y = Math.atan2(L.z-target.z,target.x-L.x);
      life.beam.position.set(L.x,lanternY,L.z); world.add(life.beam);
      // Light the surfaces the beam actually crosses, including the verge
      // and water. The cone and the light turn together about the lantern.
      const light = new T.SpotLight("#ffe8b5",0,beamLength,spread,.58,2);
      light.name = "Lighthouse surface light";
      light.position.set(0,0,0);
      light.target.position.set(reach,roadY-lanternY,0);
      life.beam.add(light,light.target);
      life.beaconLight = light;
      // At this shallow angle the asphalt receives only a fraction of the
      // incident light. Scale for both the distance and the angle of incidence.
      life.beaconPower = 14 * (reach*reach + (lanternY-roadY)**2) / Math.sin(pitch);
    }
    for (let i = 0; i < 5; i++) {
      const b = kitPart("Sailboat", false); if (!b) break;
      b.position.set(-(90 + (i * 37) % 140), 0, 520 + i * 120); b.rotation.y = -(1.2 + i * .7); b.scale.setScalar(1.3);
      world.add(b); life.boats.push(b);
    }
    // Hot-air balloons drifting over the valley.
    [[-900, 90, 600], [-1320, 70, 470], [-660, 62, 860]].forEach(([x, y, z], i) => {
      const b = kitPart("Balloon", false); if (!b) return;
      b.position.set(x, y, z); b.scale.setScalar(1.4 - i * .15); world.add(b); life.balloons.push(b);
    });
  }
  if (kit) {
    // The cove lies on the road's sea side: whichever side is water here.
    const sL = meadow.nearest(lighthouseAt.x, lighthouseAt.z).s, probe = meadow.point(sL, 16), side = wet(probe.x, probe.z) ? 1 : -1;
    harbour = createHarbour({ inshore: await inshoreModel, world, scene, kitPart, obstacle, water: WATER, sky, lights: [hemi, sun], name: say("harborGrill", "Harbor Grill"), skerry, lighthouse: lighthouseObj, lighthouseAt,
      roadPoint: (s, d) => meadow.point(s, side * d), sLighthouse: sL,
      road: mats.road, junction: ((p) => ({ x: -p.x, z: p.z }))(meadow.sample(cityStation(meadow, 1623))) });   // in plan coordinates
  }
  const basin=harbour&&spills(harbour.quayLights.map(([x,z])=>[x+5.4,-WATER+.11,z,1.57,9.3,Math.PI/2]),"#ffc987");
  const span = new T.BufferGeometry();
  span.setAttribute("position",new T.Float32BufferAttribute([
    0,0,.14, .31,.04,.08, 0,0,-.12, .31,.04,.08, .68,0,-.17, 0,0,-.12,
    0,0,.23, .06,0,0, 0,0,-.21, 0,0,-.11, .105,0,-.32, 0,0,-.21
  ],3));
  const wings = new T.InstancedMesh(span,new T.MeshBasicMaterial({color:0x443d40,side:T.DoubleSide}),18);
  wings.frustumCulled=false;
  world.add(wings);
  const wingPose=new T.Object3D();
  for (const [i,offset] of [-9,-5,2,-2,8,13,-13,4,11].entries())
    life.birds.push({position:new T.Vector3(),offset,phase:i*2.4,rate:.46+.071*(i%5),size:.74+.09*(i%4)});
  {
    const wingGeo = new T.BufferGeometry();
    wingGeo.setAttribute("position", new T.Float32BufferAttribute([0, 0, .18, 0, 0, -.12, .7, 0, -.05], 3));
    wingGeo.computeVertexNormals();
    const make = (color, size) => {
      const m = new T.MeshBasicMaterial({ color, side: T.DoubleSide });
      const g = new T.Group(), l = new T.Mesh(wingGeo, m), r = new T.Mesh(wingGeo, m);
      r.scale.x = -1; g.add(l, r); g.scale.setScalar(size); world.add(g);
      return { g, l, r, m, ph: Math.random() * 6 };
    };
    for (let i = 0; i < 10; i++) life.flies.push(make(["#f7f3ea", "#f2d27a", "#e8a7b4", "#a9c7e8"][i % 4], .22));
  }
  // Fireflies along Orchard Road at night.
  const fireflies = (() => {
    const p = []; let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 420; i++) {
      const s = rnd() * (sT0 - 20), q = meadow.point(s, (rnd() < .5 ? -1 : 1) * (7 + rnd() * 30));
      p.push(q.x, .4 + rnd() * 2.4, q.z);
    }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    const pts = new T.Points(g, new T.PointsMaterial({ color: "#ffe9a0", map: dot, alphaTest: .02, size: .5, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
    world.add(pts); return pts;
  })();

  // Keep the leaves in world space as the car moves through their little patch of wind.
  const petalCount = 70;
  const petalGeo = new T.PlaneGeometry(.11, .07);
  const corners = petalGeo.attributes.position;
  corners.setXYZ(0, -.055, .006, 0);
  corners.setXYZ(1, .012, .035, 0);
  corners.setXYZ(2, -.012, -.035, 0);
  corners.setXYZ(3, .055, -.008, 0);
  const petalMat = new T.MeshBasicMaterial({
    side: T.DoubleSide, transparent: true, forceSinglePass: true, depthWrite: false, opacity: 0
  });
  const petals = new T.InstancedMesh(petalGeo, petalMat, petalCount);
  petals.name = "Falling leaves";
  petals.instanceMatrix.setUsage(T.DynamicDrawUsage);
  petals.boundingSphere = new T.Sphere(new T.Vector3(0, 3.5, 0), 36);
  petals.visible = false;
  world.add(petals);
  // Leaves from the autumn avenue, in the kit's own autumn colours.
  const blossom = kitMats.Autumn?.color ?? new T.Color("#df9f3e");
  const blossomDeep = kitMats.AutumnDeep?.color ?? new T.Color("#c36f2f");
  const petalPose = new T.Object3D(), petalRoad = {};
  const drift = Array.from({ length: petalCount }, (_, i) => {
    petals.setColorAt(i, i % 3 === 0 ? blossomDeep : blossom);
    return {
      x: 0, y: 0, z: 0, phase: Math.random() * Math.PI * 2,
      fall: .35 + Math.random() * .25, spin: .8 + Math.random() * .8,
      frequency: 2 * Math.PI / (2 + Math.random() * 1.5)
    };
  });
  let petalAge = 0;
  function stepPetals(dt, still) {
    if (still || state.path !== meadow || state.s <= 0 || state.s >= sT0) {
      petals.visible = false;
      petalAge = 0;
      return;
    }
    const entering = !petals.visible;
    const dx = state.x - petals.position.x, dz = state.z - petals.position.z;
    petals.position.set(state.x, 0, state.z);
    petals.visible = true;
    petalAge += dt;
    const edgeTime = Math.min(state.s, sT0 - state.s) / Math.max(1, Math.abs(state.v));
    petalMat.opacity = Math.min(1, petalAge / 2, edgeTime / 2);
    petalMat.color.setScalar(1 - .68 * state.mix);
    petals.count = Math.round(petalCount * (1 - .5 * state.mix));
    meadow.sample(state.s, petalRoad);
    const nx = -petalRoad.tz, nz = petalRoad.tx;
    for (let i = 0; i < petalCount; i++) {
      const p = drift[i];
      if (entering) {
        p.x = Math.random() * 50 - 25;
        p.z = Math.random() * 50 - 25;
        p.y = Math.random() * 7;
      } else {
        p.x -= dx;
        p.z -= dz;
      }
      const side = (state.x + p.x - petalRoad.x) * nx + (state.z + p.z - petalRoad.z) * nz;
      const breeze = -clamp(side / 5, -1, 1) * .7 * dt;
      p.x += nx * breeze;
      p.z += nz * breeze;
      p.y -= dt * p.fall;
      const t = wind.value, sway = .6 * Math.sin(t * p.frequency + p.phase);
      let x = p.x + nx * sway, z = p.z + nz * sway;
      if (Math.abs(x) > 25 || Math.abs(z) > 25) {
        p.x += T.MathUtils.euclideanModulo(x + 25, 50) - 25 - x;
        p.z += T.MathUtils.euclideanModulo(z + 25, 50) - 25 - z;
        x = p.x + nx * sway;
        z = p.z + nz * sway;
        p.y = 7;
      } else if (p.y < 0) p.y += 7;
      if (i >= petals.count) continue;
      petalPose.position.set(x, p.y, z);
      const turn = p.phase + t * p.spin;
      petalPose.rotation.set(turn, p.phase, turn * .5);
      petalPose.updateMatrix();
      petals.setMatrixAt(i, petalPose.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;
  }

  const flockVisible = () => wings.visible && life.birds.some(b =>
    b.position.distanceTo(camera.position) < scene.fog.far && inView(b.position));

  // The orchard balloon uses the island clock. Find a dry mooring clear of
  // hedges and traffic before the first frame, without altering the route seed.
  const airship = life.balloons[2];
  const mooring = [456,472,440,495].map(s=>meadow.point(s,-32)).find(p =>
    !wet(p.x,p.z) && roadGap(p.x,p.z)>18 && !obstacleAt(p.x,p.z,0) &&
    !placed.some(({M})=>Math.hypot(p.x-M.elements[12],p.z-M.elements[14])<5));
  let burner;
  if (airship && mooring) {
    burner = new T.Mesh(new T.ConeGeometry(.65,2.65,8),new T.MeshBasicMaterial({color:"#ffb242"}));
    burner.position.y=3.3;
    airship.add(burner);
  }
  const verge=vergeGap([
    ...[ridge,meadow,loop].map(path=>[path,3.9]),
    ...singleLanes.map(path=>[path,2.65]),[river,R.terrain.riverWidth/2+1]
  ]);
  const duneGrass=bladeField(world,(x,z,seed)=>{
    const gap=verge(x,z);
    if(gap<1.2 || Math.hypot(x-rc[0],z-rc[1])<rr+7 || onBank(x,z) ||
       hillAt(x,z)>.05 || wet(x,z) || onQuay(x,z,2) || overlookClear(x,z,3) ||
       R.terrain.city.some(poly=>inPoly(poly,x,z)) || !outsidePlazas(x,z,1) || onCityStreet(x,z,2.6) ||
       walks?.reserved(x,z))return null;
    if(gap<4.4)seed.thick=true;
    return 0;
  },placed,wind,()=>1+weather.wind);
  for(const m of [mats.ground,mats.meadow,mats.verge])sleet.coat(m,true,true);
  for(const m of [kitMats.Roof,kitMats.BarnRoof,trimMat,...styleMats])sleet.coat(m,false,true);
  for(const m of [kitMats.grass,world.getObjectByName("Dune grass")?.material])sleet.coat(m,false,true,true);
  sleet.coat(kitMats.Wood);
  for(const m of [mats.tree,mats.treeDark,kitMats.Blossom,kitMats.BlossomDeep,kitMats.Autumn,kitMats.AutumnDeep])if(m)sleet.coat(m);
  const eaves=[];
  for(const home of world.children)if(home.name==="House"){
    home.updateMatrix();
    for(const k of [-1,1])for(let i=0;i<16;i++){
      const pos=new T.Vector3(-4.39+i*.585,2.82-.09*Math.sin(i*Math.PI/15),k*3.4).applyMatrix4(home.matrix);
      eaves.push(pos);
    }
  }
  const festiveRow=new T.InstancedMesh(new T.IcosahedronGeometry(.078,0),new T.MeshBasicMaterial(),eaves.length);
  eaves.forEach((v,i)=>{
    festiveRow.setMatrixAt(i,new T.Matrix4().makeTranslation(v.x,v.y,v.z));
    festiveRow.setColorAt(i,new T.Color(i%4?"#ffd395":"#91e2ec"));
  });
  festiveRow.name="Winter eaves";festiveRow.visible=false;world.add(festiveRow);
  world.traverse(o=>{if(o.isMesh && /^(Winter ash|Fence|HouseEdge|BarnEdge|Pocket|Arcade)$/.test(o.name))sleet.coat(o.material)});
  let ice=null;
  function stepLife(dt) {
    stutter(dt,reduced());
    const m = state.mix, still = reduced(), motionDt = still ? 0 : dt;
    const winter=dialog.dataset.season==="3";
    if(winter && !ice)ice=createIcePond(world,scene,orchardPool.x,orchardPool.z,[sky,hemi,sun]);
    ice?.step(dt,state,still,winter);
    if(winter && weather.snow>.45){
      snowAge+=dt;
      if(snowAge>5)packDepth=Math.min(1,packDepth+dt/20);
    }else{
      snowAge=0;packDepth=winter?Math.max(0,packDepth-dt/(state.mix>.5?95:65)):0;
    }
    sleet.paint(state.clock,packDepth,winter);
    festiveRow.visible=winter && state.mix>.08;
    if(festiveRow.visible)festiveRow.material.color.setScalar(state.mix);
    if(packDepth>.55 && !overlook?.mode && Math.abs(state.v)>.15 && Math.abs(state.d)>3.3)
      sleet.mark(state.x,state.z,state.yaw,2);
    const mist=winter && !still && overlook?.mode && (state.mix>.6 || weather.snow>.25);
    if(mist && !cloudPuffs)cloudPuffs=breathCloud(world);
    if(overlook?.mode)overlook.winterStep(dt,mist,cloudPuffs,sleet);
    else cloudPuffs?.(dt,false);
    for(const model of skippers.values()){
      model.root.visible=winter && packDepth>.05;
      if(model.age<20){model.age=still?20:Math.min(20,model.age+dt*2);model.pose(model.age);}
    }
    fields.step(dt, state, still);
    wind.value += motionDt * (.85 + weather.wind); gust.value = 1 + weather.wind * 1.1;
    const t = wind.value;
    stepCat(t);
    const hazardsOn = state.mixTarget && m > .5 && (still || t % 1 < .5);
    for (const { lamp, unlit } of parkedHazards) lamp.color.copy(hazardsOn ? hazardAmber : unlit);
    if (windBlades && !still) windBlades.rotation.z -= dt * .7;
    stepPetals(dt, still);
    if (life.beam) {
      life.beam.material.opacity = m * .16;
      life.beam.rotation.y = (life.beam.rotation.y + motionDt * (Math.PI * 2 / 9)) % (Math.PI * 2);
      // The shaft, not the object: its lamp is a child, and a change in the
      // number of lights rebuilds every shader in the world (a freeze at dusk).
      life.beam.material.visible = m > .001;
      life.beaconLight.intensity = life.beaconPower * life.beam.material.opacity;
    }
    livingWater?.step(motionDt, m, { sky: scene.fog.color, zenith: sky.material.uniforms.top.value, moon: MOON, moonK: moon.material.opacity, detail: tier > 0 ? 1 : 0 });
    life.boats.forEach((b, i) => { b.position.y = -WATER + Math.sin(t * .9 + i) * .15; b.rotation.z = Math.sin(t * .7 + i * 2) * .05; b.position.z += motionDt * .4; });
    life.balloons.forEach((b, i) => {
      if (b===airship && burner) {
        const s=state.clock*DAY_LENGTH;
        const h=1-T.MathUtils.smoothstep(s,0,30)+T.MathUtils.smoothstep(s,65,96);
        const drift=2*Math.PI*Math.max(0,s-96)/(DAY_LENGTH-96);
        const bump=still?0:.09*Math.sin(Math.PI*clamp(s-30,0,1))**2;
        b.position.set(mooring.x-96*Math.sin(drift),.04+62*h+bump,mooring.z+58*(1-Math.cos(drift)));
        burner.visible=h<.04;
        burner.scale.y=still?1:.9+.1*Math.sin(t*7);
      } else {
        b.position.x -= motionDt * (.9 + i * .3);
        b.position.y += Math.sin(t * .3 + i) * motionDt * .6;
      }
    });
    /*
      The flock lives in the WORLD, not on the car: it flies straight on its
      own heading at 7 m/s, so when the car turns, the birds stay where they are in
      the sky and slide across the view like real ones. Only once it is out of
      the actual camera view is a new flock sent across the
      sky ahead of the car, crossing its path at an angle, so no jump is ever seen.
    */
    const fx = Math.sin(state.yaw), fz = Math.cos(state.yaw);
    const flock = life.flock || (life.flock = { x: 0, z: 0, h: 0, far: Infinity });
    const fdx = flock.x - state.x, fdz = flock.z - state.z, fd = Math.hypot(fdx, fdz) || 1;
    const behind = (fdx * fx + fdz * fz) / fd < -.3;
    if (!Number.isFinite(flock.far) || ((fd > 260 || (behind && fd > 50)) && !flockVisible())) {
      // Start in view: ahead, a little to one side, crossing toward the road.
      const side = Math.random() < .5 ? -1 : 1, ahead = 150 + Math.random() * 50, off = 15 + Math.random() * 15;
      flock.x = state.x + fx * ahead - fz * side * off;
      flock.z = state.z + fz * ahead + fx * side * off;
      // Mostly the car's way, turned 35-57 deg toward the road: it drifts across
      // its path slowly instead of cutting straight over it, so it stays in view longer.
      flock.h = state.yaw + side * (.6 + Math.random() * .4);
      flock.far = 0;
    }
    if (!still) { flock.x += Math.sin(flock.h) * 7 * dt; flock.z += Math.cos(flock.h) * 7 * dt; }
    wings.visible = m < .5;
    if (wings.visible) {
      const sx=Math.sin(flock.h), sz=Math.cos(flock.h);
      for (let i=0; i<life.birds.length; i++) {
        const b=life.birds[i], u=t*b.rate+b.phase, v=u*.67+b.phase;
        const lateral=b.offset+3.3*Math.sin(u), along=5-i*2.6+4*Math.sin(v);
        b.position.set(flock.x+sx*along+sz*lateral, 16+(i*5%9)+1.6*Math.sin(v*1.8), flock.z+sz*along-sx*lateral);
        const yaw=flock.h+Math.atan2(3.3*b.rate*Math.cos(u),7+2.68*b.rate*Math.cos(v));
        const beat=T.MathUtils.smoothstep(Math.sin(u*4.2),-.45,.35);
        const flap=still ? .14 : .11+beat*(.13+.64*Math.sin(t*(23+1.31*i)+b.phase));
        wingPose.position.copy(b.position);
        wingPose.scale.setScalar(b.size);
        for (let j=0; j<2; j++) {
          wingPose.rotation.set(-.21*Math.cos(v*1.8),yaw, .24*Math.sin(u)+(j?-flap:flap),"YXZ");
          wingPose.scale.x=j ? -b.size : b.size;
          wingPose.updateMatrix();
          wings.setMatrixAt(i*2+j,wingPose.matrix);
        }
      }
      wings.instanceMatrix.needsUpdate=true;
    }
    // Butterflies flutter on the verges either side, a little way ahead.
    life.flies.forEach((b, i) => {
      const side = i % 2 ? 1 : -1, ahead = 12 + (i * 7) % 40;
      const bx = state.x + fx * ahead - fz * side * (7 + (i % 3) * 3), bz = state.z + fz * ahead + fx * side * (7 + (i % 3) * 3);
      if (!b.home || Math.hypot(b.home[0] - state.x, b.home[1] - state.z) > 70) b.home = [bx, bz];
      b.g.position.set(b.home[0] + Math.sin(t * .8 + b.ph) * 2.2, .7 + Math.abs(Math.sin(t * 1.7 + b.ph)) * .8, b.home[1] + Math.cos(t * .6 + b.ph * 2) * 2.2);
      b.g.rotation.y = t * .8 + b.ph;
      const f = still ? .4 : Math.sin(t * 22 + b.ph) * .9;
      b.l.rotation.z = f; b.r.rotation.z = -f;
      b.g.visible = m < .5;
    });
    fireflies.material.opacity = m * (.55 + .45 * Math.sin(t * 2.3));
  }

  // Signs at the roundabout: one board on the way in, one at each exit.
  const signs = [
    sign([say("signFirst", "1st exit · Salt Marsh"), say("signSecond", "2nd exit · Coast & town"), say("signThird", "3rd exit · Cinder Pass")], 6, 3.2),
    sign([say("signCoast", "Coast & town")], 4.4, 1.2),
    sign([say("signLane", "Salt Marsh")], 4.4, 1.2),
    sign([say("signRidge", "Cinder Pass")], 4.4, 1.2)
  ];
  // The board is 6 m wide: its legs stand far enough out that it clears the road.
  { const p = ridge.point(ridge.length - 45, 3.9 + CLEARANCE + 3.2); place(signs[0], p, ridge.sample(ridge.length - 45)); }
  for (const [i, deg] of [[1, R.ringAngles.meadow], [2, R.ringAngles.loopOut], [3, R.ringAngles.ridge]]) {
    // Just past its exit, the first spot where neither its legs nor its
    // board's ends come within CLEARANCE of a road.
    const half = signs[i].userData.w / 2;
    for (const o of [14, 20, 26, 32, 38]) {
      const [x, z] = ringPoint(rc, rr + 9.5, deg + o), a = Math.atan2(x - rc[0], z - rc[1]);
      signs[i].position.set(x, 0, z); signs[i].rotation.y = a;
      if ([0, half, -half].every((e) => roadGap(x + Math.cos(a) * e, z - Math.sin(a) * e) >= CLEARANCE + .45)) break;
    }
  }
  const welcome = sign([say("welcome", "Welcome to"), say("townName", "Harbor Town")], 5.1, 2.5);
  const entrance = sCity - 26;
  place(welcome, meadow.point(entrance, 8.6), meadow.sample(entrance));
  signs.push(welcome);
  signs.forEach((s) => { world.add(s); obstacle(s.position.x, s.position.z, .45, { obj: s }); });

  /* ---- traffic lights at the tunnel works --------------------------- */

  const CYCLE = 22;            // the player's side: green 0-9, amber 9-12, red 12-22
  const nearState = (t) => t < 9 ? "green" : t < 12 ? "amber" : "red";
  const oppState = (t) => t < 13 ? "red" : t < 19 ? "green" : "amber";
  const lights = { phase: 0, approached: false, warned: false, near: makeLight(kitPart("TrafficLight")), opp: makeLight(kitPart("TrafficLight")) };
  { const p = meadow.point(sStop, 5.4), q = meadow.sample(sStop); lights.near.position.set(p.x, 0, p.z); lights.near.rotation.y = Math.atan2(-q.tx, -q.tz); }
  // The other side's light is inside the tunnel: a short works signal, so it
  // stands clear of the road and under the tube's curved wall.
  { const p = meadow.point(sW1 + 6, -5.05), q = meadow.sample(sW1 + 6); lights.opp.position.set(p.x, 0, p.z); lights.opp.rotation.y = Math.atan2(q.tx, q.tz); lights.opp.scale.setScalar(.43); }
  world.add(lights.near, lights.opp);
  for (const l of [lights.near, lights.opp]) obstacle(l.position.x, l.position.z, .35, { obj: l });
  add(ribbon(meadow, sStop - .3, sStop + .3, -.2, 3.8, .11, .3), mats.mark);    // stop line
  // The works: striped barriers along the right-hand lane, one across it, and cones
  // leading in.
  if (kit) {
    const bars = [], cones = [];
    for (let s = sW0 + 2; s < sW1; s += 2.3) { const p = meadow.point(s, 2.6), q = meadow.sample(s); bars.push(at(p.x, p.z, Math.atan2(-q.tz, q.tx))); }
    { const p = meadow.point(sW0, 2.2), q = meadow.sample(sW0); bars.push(at(p.x, p.z, Math.atan2(-q.tx, -q.tz))); }
    // The cones close the lane AFTER the stop line (a car waiting at the
    // red light can still move over in time), over about 17 m, then line
    // the works.
    const taper0 = sStop + 4, taper1 = sW0 + 10;
    for (let s = taper0; s < sW1; s += s < taper1 ? 3.5 : 7) {
      const d = s < taper1 ? 3.6 - (s - taper0) / (taper1 - taper0) * 2.9 : .7, p = meadow.point(s, d);
      cones.push(at(p.x, p.z));
    }
    instances("Barrier", bars, true, 1.05); instances("Cone", cones, true, .3);
  } else {
    const geos = [];
    for (let s = sW0; s < sW1; s += 3.2) {
      const p = meadow.point(s, 2.2), q = meadow.sample(s);
      const b = new T.BoxGeometry(.4, 1, 2.6); b.rotateY(Math.atan2(q.tx, q.tz)); b.translate(p.x, .5, p.z); geos.push(b);
    }
    add(mergeBoxes(geos), new T.MeshLambertMaterial({ color: "#e07a2e", emissive: "#5a2a08" }));
  }

  /* ---- the cars, the tractor and the ducks --------------------------- */

  const wagon = kitPart("Wagon"), estate = await estateAsset;
  if (wagon && estate) {
    // Retain the working suspension, cabin, two dogs and column from the island kit.
    const finish = {Enamel:"Paint", Bright:"Chrome", Pane:"Glass", LowBeam:"Headlight", StopLens:"Taillight"};
    for (const name of ["Body","Upper","Details"]) wagon.getObjectByName(name)?.removeFromParent();
    estate.scene.traverse(part => {
      if (!part.isMesh) return;
      const m = part.material;
      m.name = finish[m.name] || m.name;
      part.material = kitMat(m);
      part.castShadow = m.name !== "Glass";
      part.receiveShadow = true;
      if (m.name === "Glass") {
        part.material = part.material.clone();
        part.material.name = "Glass";
        part.material.opacity = .16;
        part.material.forceSinglePass = true;
      }
    });
    wagon.add(estate.scene);
  }
  const car = kitWagon(wagon) || makeWagon();
  const doors = carDoors(car.inner || car.group);
  const coastalDial=fitRadio(car.inner||car.group);
  const cabin = coastalCabin(car.inner || car.group,world,dot,(x,z,s)=>{
    if (s.path!==meadow && s.path!==loop || s.y>.1 || wet(x,z) ||
        s.path===meadow && s.s>=sCity-5 || roadGap(x,z)<.45 ||
        river.nearest(x,z).dist < R.terrain.riverWidth/2) return NaN;
    return Math.abs(s.d)<5.6 ? .073 : inPoly(R.terrain.meadow,x,z) ? .027 : -.026;
  });
  scene.add(car.group);
  const others = [];   // { path, s, d, v, dir, mesh, len, wid, kind }
  const tractor = { path: meadow, s: sTractor0, d: 1.8, v: 0, dir: 1, mesh: kitPart("Tractor") || makeTractor(), len: 4.2, wid: 2.2, kind: "tractor", state: "wait" };
  tractor.rig = wheelRig(tractor.mesh);
  // Traffic: the kit's hatchback in its own paint.
  const darkGlass = new T.MeshPhongMaterial({ color: "#26303a", specular: "#9aa4b0", shininess: 90 });
  /*
    TRAFFIC CARS: the kit's hatchback in five shapes, turn by turn (a
    saloon is longer and lower, an SUV taller with a roof box, a city car
    small, a taxi yellow with its roof sign), in eight colours. Each carries
    its own length and width for the traffic's bodies.
  */
  const CAR_PAINTS = ["#e0b13a", "#efe8da", "#5b2a3a", "#2f6a66", "#9aa3ab", "#b2462f", "#28323c", "#c7b9a0"];
  const CAR_SHAPES = [
    { name: "hatch", s: [1, 1, 1] },
    { name: "saloon", s: [1, .92, 1.18] },
    { name: "suv", s: [1.06, 1.16, 1.06], roof: [1.1, .22, 1.5, "#2a2a2e"] },
    { name: "mini", s: [.9, .96, .8], roofPaint: "#d9d4c7" },
    { name: "taxi", s: [1, .96, 1.12], paint: "#f0c419", roof: [.55, .18, .28, "#f4efe6"] }
  ];
  const roofSigns = new Map(CAR_SHAPES.filter(shape => shape.roof).map(shape => {
    const [w, h, d, color] = shape.roof;
    return [shape.name, new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshLambertMaterial({ color }))];
  }));
  let carNo = 0;
  const carPaints = new Map();
  const enamel = color => {
    if (!carPaints.has(color)) carPaints.set(color, new T.MeshPhongMaterial({ color, specular: "#383838", shininess: 36 }));
    return carPaints.get(color);
  };
  const trafficCar = (color) => {
    const g = kitPart("Hatch");
    if (!g) return makeCar(color || CAR_PAINTS[carNo++ % CAR_PAINTS.length]);
    const shape = CAR_SHAPES[carNo % CAR_SHAPES.length], paintHex = shape.paint || color || CAR_PAINTS[carNo % CAR_PAINTS.length];
    carNo++;
    g.traverse(c => {
      if (!c.isMesh) return;
      if (c.material.name === "CarPaint") {
        const roof = shape.roofPaint && c.parent.name.startsWith("Upper");
        c.material = enamel(roof ? shape.roofPaint : paintHex);
      } else if (c.material.name === "Glass") c.material = darkGlass;
    });
    if (shape.roof) {
      const box = new T.Box3().setFromObject(g), h = shape.roof[1];
      const top = roofSigns.get(shape.name).clone();
      top.position.set(0, box.max.y + h / 2, (box.max.z + box.min.z) / 2 - .1);
      g.add(top);
    }
    g.scale.set(...shape.s);
    g.userData.paint = paintHex;
    g.userData.len = 4.4 * shape.s[2]; g.userData.wid = 1.9 * shape.s[0];
    ownTail(g);
    return g;
  };
  // Parked cars beside the road in town, both banks, in little rows,
  // off the tarmac and clear of the buildings; solid.
  const parkedHazards = [], hazardAmber = new T.Color("#ffac38");
  const parkingBays = overlook ? [overlookBay,...walks.bays] : [];
  const stallCentre = (parking.inner + parking.outer) / 2;
  for (const [a, b] of [[sCity + 20, sBridge0 - 15], [sBridge1 + 15, meadow.length - 18]]) {
    const parked = [];
    let rows = 0;
    for (let start = a; start + 3*parking.stall <= b && rows < 4; start += 3) {
      const side = rows % 2 ? -1 : 1, end = start + 3*parking.stall;
      let clear = true;
      for (let s = start; clear && s <= end; s += 1.5) {
        const centre = meadow.point(s, side*stallCentre);
        const curb = meadow.point(s, side*(parking.outer+parking.walk));
        clear = R.terrain.city.some(poly => inPoly(poly,curb.x,curb.z)) &&
          !wet(curb.x,curb.z) && !onCityStreet(curb.x,curb.z,2.3) && !onCityStreet(centre.x,centre.z,2.3) &&
          !obstacleAt(centre.x,centre.z,Math.atan2(centre.tx,centre.tz)) &&
          !cityBoxes.some(box => touchesFootprint(curb.x,curb.z,.3,box));
      }
      if (!clear) continue;
      const bay={start,end,side,free:rows%3};
      bay.stop=townWalk(meadow,bay,sBridge,cityBoxes);
      parkingBays.push(bay);
      for (let i=0; i<3; i++) {
        if (i === rows % 3) continue;
        const p = meadow.point(start+(i+.5)*parking.stall, side*stallCentre);
        const car = trafficCar(null); car.name = "Parked";
        car.position.set(p.x,0,p.z); car.rotation.y = Math.atan2(p.tx,p.tz) + (side < 0 ? Math.PI : 0);
        world.add(car);
        for (const k of [-1.2,1.2]) obstacle(p.x+p.tx*k,p.z+p.tz*k,1.05,{obj:car});
        parked.push(car);
      }
      rows++;
      start = end + 4;
    }
    if (kit) batchParked(parked);
    const signalling = parked[Math.floor(parked.length / 2)];
    if (signalling) {
      let lamp = signalling.userData.tail;
      if (!lamp) {
        lamp = new T.MeshBasicMaterial({ color: "#74261c" });
        const lenses = [-.7, .7].map(x => new T.BoxGeometry(.23, .12, .06).translate(x, .79, -2.1));
        signalling.add(new T.Mesh(mergeBoxes(lenses), lamp));
      }
      parkedHazards.push({ lamp, unlit: lamp.color.clone() });
    }
  }
  // The nearest spot to (x, z) where a post stands clear of every road, bay, building and other post.
  // A free spot near (x, z) for a junction post (.12 m round): its edge CLEARANCE off any road.
  const spot = (x, z) => {
    for (let r = 0; r < 12; r += .4) for (let a = 0, n = r ? 24 : 1; a < n; a++) {
      const px = x + Math.cos(a / n * Math.PI * 2) * r, pz = z + Math.sin(a / n * Math.PI * 2) * r, m = meadow.nearest(px, pz), q = meadow.sample(m.s);
      if (roadGap(px, pz) < CLEARANCE + .12 || onCityStreet(px, pz, .7) || onParkingBay(parkingBays, m.s, (px - q.x) * -q.tz + (pz - q.z) * q.tx) || cityBoxes.some((b) => touchesFootprint(px, pz, .4, b))) continue;
      let taken = false;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of OB.get(cell(px + i * CELL, pz + j * CELL)) || []) if (!o.box && Math.hypot(o.x - px, o.z - pz) < o.r + .7) taken = true;
      if (!taken) return { x: px, z: pz };
    }
    return { x, z };
  };
  // Round every corner, then the bridge road's edge lines and verge: the line opens where a curve
  // takes over, the verge stops beside each curve and at each bay, and a piece under 15 m goes.
  roundCorners(meadow, cityBoxes, parkingBays);
  {
    const minus = (runs, cuts) => cuts.reduce((rs, [c0, c1]) => rs.flatMap(([a, b]) => c1 <= a || c0 >= b ? [[a, b]] : [[a, c0], [c1, b]].filter(([x, y]) => y > x)), runs);
    for (const [inner, outer, y, mat, least, bays] of [[3.55, 3.7, .1, mats.mark, 0, false], [3.9, 5.6, .06, mats.verge, 15, true]])
      for (const tile of spatialTiles(merge([-1, 1].flatMap((side) => minus(cityEdgeRanges(meadow, side, meadowMouth.station, meadow.length),
        bays ? parkingBays.filter((b) => b.side === side).map((b) => [b.start, b.end]) : [])
        .filter(([a, b]) => b - a >= least).map(([a, b]) => ribbon(meadow, a, b, side > 0 ? inner : -outer, side > 0 ? outer : -inner, y, .5)))), 270)) add(tile, mat);
  }
  const shopfronts = buildCityStreets(add, mats, meadow, obstacle, cityBoxes, parkingBays, spot);
  // The bridge road through the city, every 2 m, for the side streets' crossings.
  const cityRoad = [];
  for (let s = sCity - 60; s <= meadow.length; s += 2) { const p = meadow.sample(s); cityRoad.push(p.x, p.z); }
  const onMainRoad = (x, z, r) => { for (let i = 0; i < cityRoad.length; i += 2) if ((cityRoad[i] - x) ** 2 + (cityRoad[i + 1] - z) ** 2 < r * r) return true; return false; };
  const cityLife = createCityLife({world, path: meadow, poolTexture, onMainRoad, spot, obstacle, blocks: cityBoxes, low: tier === 0});
  // A stop line across each lane at the bridge road's lights, where mainStop holds the cars.
  add(merge(cityLife.junctions().flatMap((j) => [1, -1].map((dir) => ribbon(meadow, j.s - dir * 8.8 - .2, j.s - dir * 8.8 + .2, dir > 0 ? .15 : -3.45, dir > 0 ? 3.45 : -.15, .11, .2)))), mats.mark);
  /* ---- Fairfield: the Glasshouse, the market and the fair ---- */
  const fairWalls = [];   // for the map
  let fairfield = null, fairT = 0; const looked = new T.Vector3();
  const visit = kit ? createVisit(overlook, FAIR_X, FAIR_Z) : null;
  if (kit) {
    const post = (x, z, r, wob) => obstacle(x + FAIR_X, z + FAIR_Z, r, wob);
    fairfield = createFairfield({ world, visit, obstacle: post, wall: (b) => { const wall = { ...b, x: b.x + FAIR_X, z: b.z + FAIR_Z }; fairWalls.push(wall); return buildingObstacle(wall); },
      words: WORDS.fairfield, low: tier === 0, chime: (f) => chime(f), choose: (menu) => openOrder(menu), looking: () => camera.getWorldDirection(looked).z });
    fairfield.says = (line) => toast("activity", line, true);
    fairfield.parking = createParking({ group: world.getObjectByName("Fairfield"), tree: fairfield.tree, trafficCar, obstacle: post, batchParked, DX: FAIR_X, DZ: FAIR_Z });
    fairfield.step(0, true, 0, 985, 1447);   // everything in its place before the first frame
    for (const p of visit.places) { p.bay = fairfield.parking.bay(p.id); p.landing = WORDS.fairfield.land; }
  }
  // Things to look up at: over the river, the headland, the shore and the fair.
  const storm = createStorm({ scene, low: tier === 0, thunder: (near) => mixer?.rumble(near) });
  const starlings = createStarlings({ world, over: [-545, 1396], home: new T.Vector3(-469, -.5, 1398), count: tier === 0 ? 60 : 130 });
  const goats = createGoats({ world, height: hillAt, ledges: GOAT_LEDGES, shadows: tier > 0, voice: (...a) => voice(...a) });
  const shore = !!fairfield, kites = shore && createKites({ world, posts: [[-962, 1431], [-918, 1446]], obstacle });
  const fireworks = shore && createFireworks({ world, barge: [-990, 1640], from: [-936, 1377], dot, low: tier === 0, bang: (wait, v) => mixer?.boom(wait, v) });
  // The loft over the river, on Bridge Street. The sun (by night the moon) comes in at its windows.
  const loft = kit && createLoft({ world, overlook, at: { x: -583, z: 1480.5 }, bay: { x: -583, z: 1490.1, yaw: Math.PI / 2 }, solid: buildingObstacle, words: WORDS.loft, low: tier === 0,
    sun: () => (state.mix < .5 ? sunNow : moonNow), recoat: () => overlook.recoat() });
  const townPlaces = [...(plazas?.places || []), ...(visit?.places || []), ...(loft ? [loft.stop] : [])];
  // Lawns, footpaths and front doors, so that every building is on the way somewhere.
  const taken = (x, z, r) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of OB.get(cell(x + i * CELL, z + j * CELL)) || []) if (!o.box && Math.hypot(o.x - x, o.z - z) < o.r + r) return true; return false; };
  const townPosts = [...new Set([...OB.values()].flat())].filter((o) => !o.box && o.r > .1 && R.terrain.city.some((p) => inPoly(p, o.x, o.z)));
  const doorways = footpaths({ world, polys: R.terrain.city, buildings: cityBoxes, streets: CITY_STREETS, streetGap, road: cityRoad, edgeGap: roadGap, wet, grass: mats.ground, instances, at, obstacle, poolTexture, taken,
    paved: (x, z, m) => onQuay(x, z, m), lanes: [[-637, 1623, -637, 1660, 4]],
    keepOut: [[-593.2, -572.8, 1473.2, 1493], [-688, -630, 1641, 1700], [-497, -443, 1238, 1264], [-626, -598, 1555, 1569]],
    circles: [...townPosts.map((o) => [o.x, o.z, o.r, o.r < 6]), ...parkingBays.flatMap((b) => [0, .5, 1].map((k) => { const p = meadow.point(b.start + (b.end - b.start) * k, b.side * 5.2); return [p.x, p.z, 1.2]; }))] });
  // Submit repeated parts together per bank. Keep each car's own rear
  // lamps and collision pivot so its lights and bump response stay local.
  function batchParked(cars) {
    if (!cars.length) return;
    const lod = new T.LOD(), close = new T.Group(), farParts = [];
    lod.name = "Parked bank";
    const centre = new T.Vector3();
    for (const car of cars) centre.add(car.position);
    centre.divideScalar(cars.length);
    lod.position.copy(centre);
    close.position.copy(centre).negate();
    let radius = 0;
    const batches = new Map(), painted = new T.MeshPhongMaterial({ specular: "#383838", shininess: 36 });
    for (const car of cars) {
      car.updateMatrixWorld(true);
      radius = Math.max(radius, centre.distanceTo(car.position));
      // At street distance the paint, glass, tyres and profile read as one silhouette.
      const part = (geometry, colour) => {
        geometry.applyMatrix4(car.matrixWorld).translate(-centre.x, -centre.y, -centre.z);
        const rgb = new T.Color(colour), colours = new Float32Array(geometry.attributes.position.count * 3);
        for (let i = 0; i < colours.length; i += 3) rgb.toArray(colours, i);
        geometry.setAttribute("color", new T.BufferAttribute(colours, 3));
        farParts.push(geometry);
      };
      part(new T.BoxGeometry(1.82,.64,4.13).translate(0,.59,0), car.userData.paint);
      part(new T.BoxGeometry(1.53,.58,2.14).translate(0,1.17,-.15), "#313a41");
      part(new T.BoxGeometry(1.56,.10,2.16).translate(0,1.50,-.15), car.userData.paint);
      for (const x of [-.84,.84]) for (const z of [-1.31,1.31]) {
        part(new T.CylinderGeometry(.32,.32,.21,8).rotateZ(Math.PI/2).translate(x,.33,z), "#242329");
      }
      const inverse = car.matrixWorld.clone().invert(), slots = [], lamps = [];
      car.traverse(part => {
        if (!part.isMesh) return;
        if (part.material === car.userData.tail) { lamps.push(part); return; }
        const m = part.material;
        const paint = m.isMeshPhongMaterial && !m.name && m !== darkGlass;
        const material = paint ? painted : m;
        const key = part.geometry.uuid + material.uuid;
        if (!batches.has(key)) batches.set(key, { geometry: part.geometry, material, slots: [] });
        const batch = batches.get(key);
        const slot = { car, local: inverse.clone().multiply(part.matrixWorld), batch, i: batch.slots.length, colour: paint ? m.color : null };
        batch.slots.push(slot); slots.push(slot);
      });
      for (const lamp of lamps) car.attach(lamp);
      car.clear(); car.add(...lamps);
      car.userData.updateParked = () => {
        car.updateMatrixWorld(true);
        for (const { batch, i, local } of slots) {
          batch.mesh.setMatrixAt(i, wt.multiplyMatrices(car.matrixWorld, local));
          batch.mesh.instanceMatrix.needsUpdate = true;
        }
      };
    }
    for (const batch of batches.values()) {
      const mesh = new T.InstancedMesh(batch.geometry, batch.material, batch.slots.length);
      batch.mesh = mesh;
      for (const { i, car, local, colour } of batch.slots) {
        mesh.setMatrixAt(i, wt.multiplyMatrices(car.matrixWorld, local));
        if (colour) mesh.setColorAt(i, colour);
      }
      mesh.name = "Parked"; mesh.receiveShadow = true;
      close.add(mesh);
    }
    const far = new T.Mesh(mergeGeometries(farParts), new T.MeshLambertMaterial({ vertexColors: true }));
    for (const part of farParts) part.dispose();
    far.castShadow = far.receiveShadow = true;
    // Up close the outline alone throws the shadow: one draw for the row, where every tyre and lamp used to be another.
    const shade = new T.Mesh(far.geometry, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); shade.name = "Parked shade"; shade.position.copy(centre); shade.castShadow = true; close.add(shade);
    lod.addLevel(close, 0);
    // At 55 m the swap put a roof sign and glass on a flat block in plain view.
    // Out where a car is a few pixels tall, the swap can't be seen.
    lod.addLevel(far, radius + 220, .1);
    world.add(lod);
  }
  world.add(tractor.mesh);
  // The ducks cross from the river side (the right, +d) to the left (-d).
  const ducks = Array.from({ length: 5 }, (_, i) => ({ i, d: 9, mesh: makeDuck(i === 0) }));
  ducks.forEach((dk) => world.add(dk.mesh));
  let duckState = "wait", duckTime = 0;
  // THE CAT sits by its two bowls in the Salt Marsh woods on night drives:
  // drive off the road into the clearing to find it.
  const cat = makeCat();
  cat.name = "Cat";
  cat.position.set(catSpot.x, 0, catSpot.z);
  cat.rotation.y = Math.atan2(clearingEntry.x - catSpot.x, clearingEntry.z - catSpot.z);
  cat.scale.setScalar(1.5);
  cat.visible = false;
  world.add(cat);
  const catHead = cat.position.clone();
  catHead.y = .66;
  const woodland = world.children.filter(o => /^(Tree|Bush|Rock)/.test(o.name));
  const catRay = new T.Raycaster();
  let nextCatLook = 0;
  function stepCat(t) {
    const dx = catSpot.x - state.x, dz = catSpot.z - state.z, distance = Math.hypot(dx, dz);
    cat.visible = Boolean(state.offroad && distance < 18 && state.mixTarget && state.mix > .5);
    if (!cat.visible) { cat.userData.eyes.visible = false; return; }
    const ahead = dx * Math.sin(state.yaw) + dz * Math.cos(state.yaw);
    cat.userData.eyes.visible = ahead > distance * .9;
    cat.userData.tail.rotation.y = .18 * Math.sin(t * 1.5);
    if (!state.running || distance > 7 || Math.abs(state.v) > 1 ||
        !inView(catHead, .15) || toastEl.classList.contains("show")) return;
    const line = "cat";
    if (state.toasts.has(line)) return;
    const now = performance.now();
    if (now < nextCatLook) return;
    nextCatLook = now + 200;
    catRay.ray.origin.set(state.x, 1.22, state.z);
    catRay.ray.direction.subVectors(catHead, catRay.ray.origin);
    catRay.far = catRay.ray.direction.length();
    catRay.ray.direction.normalize();
    if (!catRay.intersectObjects(woodland, false).length) moment(line, say(line, ""));
  }
  /*
    THE SHOOTING STAR (on when words.js has a "wish" line): once per
    night drive, on the coast road, a thin bright streak crosses the sky in
    0.6 s, high over the sea; then the line. Reduced motion: the line alone.
  */
  const star = { t: -1, fresh: false, a: new T.Vector3(), b: new T.Vector3(), line: null };
  {
    const geo = new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]);
    star.line = new T.Line(geo, new T.LineBasicMaterial({ color: "#fffbe8", transparent: true, depthTest: false, depthWrite: false, fog: false }));
    star.line.renderOrder = 10; star.line.visible = false; star.line.frustumCulled = false; scene.add(star.line);
  }
  let ringCar = null, meadowCarTimer = 0;

  /* ---- state -------------------------------------------------------- */

  const state = {
    running: false, paused: false, ended: false, started: false,
    auto: false, cam: "chase", seat: "mine", exit: "meadow",
    path: ridge, s: 0, d: 1.8, x: 0, z: 0, yaw: 0, v: 0, vd: 0, offroad: false, gas: 0, brake: 0, steer: 0, look: 0, pitch: 0,
    route: null, routeS: 0, lane: 1.8, stuckT: 0, backT: 0,
    maxHeadingDelta: 0, maxWheelDelta: 0, maxRingSteer: 0, frames: 0, visited: [],
    mix: themeMix(), mixTarget: themeMix(), clock: themeMix() ? NIGHT_START : DAY_START, cycle: true, dim: 1, bump: 0, cooldown: 0, endTimer: 0,
    place: "", toasts: new Set(), timeScale: 1
  };
  // throttle: the lever, 0 (stop) to 1 (top speed). look/pitch: where the
  // view has been turned; it stays there until it is turned back.
  // stickX/stickY: the joystick, -1..1 (up is +). up/down: W/S or the arrows,
  // held.
  const input = { left: 0, right: 0, up: 0, down: 0, throttle: 0, brake: 0, wheel: 0, stickY: 0, lookL: 0, lookR: 0 };
  const topSpeed = () => reduced() ? 12.5 : 21;
  const selectedPace = top => (4 + input.throttle * (top - 4)) * (state.offroad && !state.auto ? .8 : 1);

  /* ---- the loop ----------------------------------------------------- */

  // FRAME LIMITS (22 Dec): a 240 Hz laptop screen asked for 240 whole worlds a second. Milliseconds a
  // frame must be apart: about 60 a second to drive, 30 behind the menu. (90 Hz screens land on 45.)
  const DRIVE_GAP = 13, MENU_GAP = 31;
  let raf = 0, last = 0;
  function frame(now) {
    raf = 0;
    if (!state.running) return;
    if (now - last < DRIVE_GAP) { raf = requestAnimationFrame(frame); return; }
    const gap = Math.max(0, now - last), raw = Math.min(.05, gap / 1000 || 0); last = now;   // never backwards after a long task
    // Slow frames for three seconds: draw less far (see RENDER DISTANCE).
    if (tier > 0 && gap > 0 && gap < 250) {
      slow.t += gap; slow.n++;
      if (slow.n >= 180) { if (slow.t / slow.n > 26) { applyTier(tier - 1); fit(); } slow.t = slow.n = 0; }
    }
    const steps = Math.max(1, Math.round(state.timeScale));
    for (let i = 0; i < steps; i++) step(raw);
    draw(raw);
    if(mixer)shoreSounds(raw);
    raf = requestAnimationFrame(frame);
  }
  const slow = { t: 0, n: 0 };
  function run() { if (!raf && state.running) { tuneCoast(); last = performance.now(); slow.t = slow.n = 0; raf = requestAnimationFrame(frame); } }

  function step(dt) {
    pass.tick(dt,reduced(),weather.wind);
    doors?.frame(dt,reduced());
    if (overlook?.mode || doors?.busy) {
      // On foot, or with the doors opening, the world carries on: traffic, lights, clouds, the clock.
      if (overlook.mode) overlook.arrange(dt,reduced(),camera.aspect,input);
      lights.phase = (lights.phase + dt) % CYCLE;
      updateLight();
      updateOthers(dt);
      living(dt);
      return;
    }
    const oldYaw = state.yaw, oldSpeed=state.v, oldSteer = state.steer;
    state.cooldown = Math.max(0, state.cooldown - dt);
    lights.phase = (lights.phase + dt) % CYCLE;
    updateLight();
    const previousTractorS = tractor.s;
    updateOthers(dt);
    const c = state.auto ? autopilot(dt) : manual(dt);
    drive(dt, c, previousTractorS);
    collide();
    cabin.step(state,dt,oldYaw,oldSpeed,reduced(),tier);
    car.spin(state.v * dt);
    stepKnock(dt);
    state.maxHeadingDelta = Math.max(state.maxHeadingDelta, Math.abs(Math.atan2(Math.sin(state.yaw - oldYaw), Math.cos(state.yaw - oldYaw))));
    state.maxWheelDelta = Math.max(state.maxWheelDelta, Math.abs(state.steer - oldSteer));
    if (state.path === ring) state.maxRingSteer = Math.max(state.maxRingSteer, Math.abs(state.steer));
    if (state.visited.at(-1) !== state.path.name) state.visited.push(state.path.name);
    state.frames++;
    living(dt);
    const inTunnel = state.path === meadow && state.s > sT0 + 4 && state.s < sT1 - 4;
    state.inTunnel = inTunnel;
    state.dim += ((inTunnel ? .35 : 1) - state.dim) * ease(dt, .5);
    state.bump = Math.max(0, state.bump - dt);
    if (input.lookL || input.lookR) turnView((input.lookL - input.lookR) * 1.6 * dt, 0);
  }
  // What carries on whether the player is driving or out walking.
  function living(dt) {
    weather.step(dt, dialog.dataset.season === "3");
    state.rain=weather.rain;
    state.wind=weather.wind;
    walks?.step(dt,state,reduced());
    plazas?.step(dt,state,reduced(),dialog.dataset.season==="3",tier);
    fairfield?.step(dt, reduced(), fairT += dt, camera.position.x - FAIR_X, camera.position.z - FAIR_Z);
    visit?.step(dt);
    loft?.step(dt, reduced(), fairT, state.x, state.z);
    if (ordering && overlook.actionLabel() !== ordering.label) closeOrder();   // they walked away from the counter
    harbour?.frame(dt, { clock: state.clock, tier, mix: state.mix, car: { x: state.x, z: state.z, v: state.v }, still: reduced(),
      party:overlook?.place?.id==="harbour" ? overlook.feet() : null });
    if (!reduced()) for (const cl of clouds) { cl.position.x -= dt * (2.4+weather.wind*4); if (cl.position.x < -2600) cl.position.x = 200; }
    // Sitting on the terrace bench by day, time runs on to the golden hour.
    // Asleep in the loft, the hours go by faster still.
    const lapse = loft?.lying ? 40 : overlook?.watching && state.clock > .02 && state.clock < .47 ? 24 : 1;
    if (state.cycle) state.clock = (state.clock + dt * lapse / DAY_LENGTH) % 1;
    state.mixTarget = nightAt(state.clock);
    state.mix += (state.mixTarget - state.mix) * ease(dt, .35);
    stepWobbles(dt);
    const onFoot = overlook?.mode ? overlook.feet() || [] : [];
    cityLife.step(dt, state, reduced(), seenByDrivers, onFoot);
    const dry = weather.rain < .1 && weather.kind !== "mist";
    starlings.step(dt, state.clock, dry && weather.wind < .7, reduced()); goats.step(dt, car.group.position, camera.position, reduced());
    kites?.step(dt, { clock: state.clock, rain: weather.rain, wind: weather.wind, x: camera.position.x, z: camera.position.z, still: reduced() });
    fireworks?.step(dt, state.clock, camera, dry, reduced());
    // The star: on the coast road, at night, once a drive.
    if (star.t < 0 && state.mix > .5 && state.placeKey === "placeCoast" && !state.toasts.has("wish") && say("wish", "")) { star.t = 0; star.fresh = true; }
    if (star.t >= 0 && star.t < 1) { star.t = Math.min(1, star.t + dt / .6); if (star.t >= 1) moment("wish", say("wish", "")); }
    stepLife(dt);
  }

  function turnView(dYaw, dPitch) {
    if (overlook?.mode) { overlook.look(dYaw,dPitch); return; }
    state.look += dYaw;
    if (state.cam === "inside") state.look = clamp(state.look, -2.6, 2.6);
    else state.look = Math.atan2(Math.sin(state.look), Math.cos(state.look));
    // Inside the view can look right down (Biscuit is on the lap of whoever
    // rides beside the driver); behind the car the camera stays above the road.
    state.pitch = clamp(state.pitch + dPitch, state.cam === "inside" ? -1 : -.22, .55);
  }

  /* ---- controls ------------------------------------------------------ */

  // Steering: the keys ramp the wheel in over .25 s and back over .18 s
  // (reversing passes through the centre); the stick has an 8% dead zone and
  // an expo of 1.6, so small corrections stay small. Measured on a slalom
  // bench: peak yaw at 14 m/s 1.36 -> 0.82 rad/s on the keys.
  // Let go of the stick and its wheel comes back over .18 s, as the keys do;
  // pushed further it follows at once. Brake held: gentle for .4 s, then firm.
  let keyWheel = 0, stickWheel = 0, brakeT = 0;
  function manual(dt = 0) {
    const want = input.right - input.left;
    const out = want !== 0 && (keyWheel === 0 || Math.sign(want) === Math.sign(keyWheel)) && Math.abs(want) > Math.abs(keyWheel);
    const r = dt / (out ? .25 : .18);
    keyWheel += clamp(want - keyWheel, -r, r);
    const a = Math.abs(input.wheel), stick = a < .08 ? 0 : Math.sign(input.wheel) * ((a - .08) / .92) ** 1.6;
    const back = Math.abs(stick) < Math.abs(stickWheel) || stick * stickWheel < 0;
    stickWheel = back ? stickWheel + clamp(stick - stickWheel, -dt / .18, dt / .18) : stick;
    return { steer: clamp(keyWheel + stickWheel, -1, 1) };
  }
  // Full lock shrinks with speed above 15 km/h, to 45% at the top.
  const lockAt = (v) => 1 - .55 * clamp((Math.abs(v) - 15 / 3.6) / (18 - 15 / 3.6), 0, 1);

  function autopilot(dt) {
    // Speed: easy on bends, slow on the ring, and stop for whatever is ahead.
    const path = state.path, s = state.s;
    const reverse = state.returning && (path === meadow || path === ridge);
    // Each bend at its own speed, reached on arrival and not before
    // (Route.pace, worked out with the route), so it doesn't crawl through
    // open road or round every seam between pieces. Read a third of a second
    // ahead, as the brakes lag.
    let target = Math.min(reduced() ? 10 : 13.5, state.pace(state.routeS + Math.abs(state.v) * .35));
    let stopAt = Infinity;
    // Give way at the roundabout.
    // (Coming back off Salt Marsh too: the circling car has right of way.)
    if ((path === ridge && !reverse || path === home.entry || path === loop) && ringCar) {
      const join = path === ridge ? junction.ridge : path === loop ? junction.loopIn : home.entryAngle;
      const gap = ((sAt(join) - ringCar.s) + ring.length) % ring.length;
      // Off the lane, wait at its own give-way bars (the path ends on the ring itself).
      const line = path === loop ? loopIn.giveStation - 1 : path.length - 4;
      if (gap < 26 && line + 4 - s < 40) stopAt = Math.min(stopAt, line - s);
    }
    if (path === meadow) {
      if (reverse && s > sW1 + 5.5 && (lights.opp.state !== "green" || worksBusy(1))) {
        const dist = s - sW1 - 9;
        if (!(lights.opp.state === "amber" && !worksBusy(1) && dist < state.v * state.v / 9)) stopAt = Math.min(stopAt, dist);
      }
      if (!reverse && s < sStop + .5 && lights.near.state !== "green") {
        const dist = sStop - 2 - s;
        // Amber it can't stop for: go. Otherwise stop at the line. Decided
        // once, at the first amber: re-deciding while slowing down flips to
        // "go" too late to move over before the cones.
        if (lights.near.state === "amber" && state.amberGo == null) state.amberGo = dist < state.v * state.v / 9;
        if (!(lights.near.state === "amber" && state.amberGo)) stopAt = Math.min(stopAt, dist);
      }
      if (reverse || lights.near.state === "green" || s > sStop + 1) state.amberGo = null;
      // The town's junction signals: it stops a metre short of the line.
      if (s > sCity - 100) stopAt = Math.min(stopAt, cityLife.mainStop(s, reverse ? -1 : 1, state.v, 4.6, 3) - 1);
      const ducksAhead = (sDucks - s) * (reverse ? -1 : 1);
      if (duckState === "cross" && ducksAhead > 0) stopAt = Math.min(stopAt, ducksAhead - 8);
    }
    // Follow whatever is ahead in the lane. Near the works everyone merges
    // into one lane, so anyone ahead going the same way counts, in either
    // lane (a van still moving over is still in the way).
    const nearWorks = path === meadow && s > sStop - 40 && s < sW1 + 6;
    let lane = null;
    for (const o of activeBodies()) {
      if (o.path !== path) continue;
      const direction = reverse ? -1 : 1;
      const ahead = (o.s - s) * direction;
      if (ahead < 0 || ahead > 60 || (Math.abs(o.d - state.d) > 2.2 && !(nearWorks && o.dir === direction))) continue;
      // Start a pass only with room to move over (25 m), or carry on one under way.
      if (!reverse && o.kind === "tractor" && (ahead > 25 || state.lane < -1) && canPass(o)) { lane = -1.8; continue; }
      if (o.dir !== direction) continue;
      // Down to its speed by the time it is behind it, not from 60 m off.
      const room = ahead - o.len / 2 - 6 - Math.max(0, o.v) * .5;
      target = Math.min(target, room > 0 ? Math.sqrt(Math.max(0, o.v) ** 2 + 4 * room) : Math.max(0, o.v + room * .6));
    }
    if (!reverse && tractor.passing) lane = (tractor.s - s > -14) ? -1.8 : null;
    // Overtaking, a car appears ahead in the other lane: if not level with the
    // tractor yet, give the pass up and tuck back in behind it; if level,
    // finish it but brake for the car rather than meet it.
    if (!reverse && path === meadow && (lane !== null || state.lane < 0)) {
      const oncoming = others.find(o => o.path === meadow && o.dir === -1 && o.s > s && o.s - s < 80);
      const alongside = tractor.mesh.visible && Math.abs(tractor.s - s) < 9;
      if (oncoming) {
        if (tractor.passing && tractor.s - s >= 9) { tractor.passing = false; lane = null; }
        if (state.lane < -.5 && !alongside) stopAt = Math.min(stopAt, oncoming.s - s - 14);
      }
    }
    // The town's side-street cars crossing the bridge road: wait for them.
    // Only one that is out on the road: the rest wait at their own lights.
    if ((path === meadow && s > sCity - 20) || path === home.turn) {
      const fx = Math.sin(state.yaw), fz = Math.cos(state.yaw);
      for (const c of cityLife.cars()) {
        const dx = c.x - state.x, dz = c.z - state.z, ahead = dx * fx + dz * fz;
        if (ahead > 0 && ahead < 26 && Math.abs(dx * fz - dz * fx) < 4.6 && onMainRoad(c.x, c.z, 6)) stopAt = Math.min(stopAt, ahead - 5.5);
      }
    }
    // Plan stops at 2.2 m/s²; the brakes give up to 3.6 (free()), so it
    // holds the curve and a red light is always met.
    if (stopAt < Infinity) target = Math.min(target, Math.sqrt(2 * 2.2 * Math.max(0, stopAt)));
    // Aim a little way ahead: too far and it cuts the corner over the line.
    let L = clamp(4 + .42 * Math.abs(state.v), 4.5, 10);
    // Leaving the roundabout or a slip, make for the own lane before reaching the road.
    const narrow = path === ring || singleLanes.includes(path), exitTo = narrow ? state.route.point(state.routeS + L).path : path;
    // The works: wait in its own lane (the oncoming queue is in the other,
    // up to the stop line); move over only at the line, on green, slowly
    // enough (5.5 m/s) to clear the cones that close the lane there, then
    // 9 m/s through; don't move back into the barriers.
    const intoWorks = path === meadow && s < sW1 + 6 && (s > sStop + 1 || (s > sStop - 6 && (lights.near.state === "green" || state.amberGo)));
    const laneTarget = singleLanes.includes(exitTo) ? 0 : reverse ? 1.8 :
      lane ?? (intoWorks ? -1.6 : path === meadow && s > sW0 - 12 && s < sW1 + 6 ? 1.8 : laneFor(exitTo, s));
    const laneRate = intoWorks && path === meadow && s < sW0 + 4 ? 4 : nearWorks ? 1.4 : exitTo !== ring && (narrow || s < 30 || reverse && (path === ridge ? s > home.toRidge - 30 : s > meadow.length - 60)) ? 2 : .8;   // at the light: aim straight for the works lane
    state.lane += clamp(laneTarget - state.lane, -laneRate * dt, laneRate * dt);
    // Slowing for the works light as it comes, not from far off.
    if (path === meadow && !reverse && s > sStop - 60 && s < sW0 + 4) target = Math.min(target, Math.sqrt(5.5 ** 2 + 4 * Math.max(0, sStop - 4 - s)));
    else if (path === meadow && s > sStop && s < sW1 + 6) target = Math.min(target, 9);
    // Brake within the bicycle model's coasting rate so the car is almost
    // parked before the card appears, ready for either driver to carry on.
    const remaining = state.route.length - state.routeS;
    target = Math.min(target, Math.sqrt(2.5 * Math.max(1, remaining)));
    let aim = state.route.point(state.routeS + L, state.lane);
    // Positive steering turns yaw down in free(); compensate its speed-dependent rack.
    const off = () => { const e = state.yaw - Math.atan2(aim.x - state.x, aim.z - state.z); return Math.atan2(Math.sin(e), Math.cos(e)); };
    let alpha = off();
    // Turning round, a point that near is inside the turning circle and it would go round it for ever.
    if (Math.abs(alpha) > .7) { L = 6 + .8 * Math.abs(state.v); aim = state.route.point(state.routeS + L, state.lane); alpha = off(); }
    // A target directly behind needs a turn, not the zero curvature of sin(PI).
    const pursuitAlpha = clamp(alpha, -Math.PI / 2, Math.PI / 2);
    const steer = clamp(Math.atan(2 * 2.84 * Math.sin(pursuitAlpha) / L) / .55 * (1 + Math.abs(state.v) / 10), -1, 1);
    if (Math.abs(alpha) > .7 || Math.hypot(aim.x - state.x, aim.z - state.z) > L + 5) target = Math.min(target, 3.5);
    const x = state.x + Math.sin(state.yaw) * 2, z = state.z + Math.cos(state.yaw) * 2;
    // Blocked: something solid just ahead, or the last step ran into something.
    const blocked = state.wall || obstacleAt(x, z, state.yaw) || solid(x, z);
    state.stuckT = Math.abs(state.v) < .2 && blocked && target > .5 ? state.stuckT + dt : 0;
    if (state.stuckT > .6) { state.backT = 1.8; state.stuckT = 0; }
    if (state.backT > 0) { state.backT = Math.max(0, state.backT - dt); return { steer: -steer, want: -2.5 }; }
    return { steer, want: target };
  }

  function canPass(t) {
    // Only on the straight before the gate, with nothing coming.
    if (state.path !== meadow || state.s < sTractor0 - 40 || t.s > sGate - 40) return false;
    if (meadow.maxBend(state.s, 90) > .012) return false;
    // Time to clear the tractor by 14 m and move back across the lane, and whoever is coming leaves that much.
    const speed = Math.min(reduced() ? 10 : 13.5, state.v), gain = speed - Math.max(t.v, t.cruise || 6);
    if (gain <= 0) return false;
    const seconds = (t.s - state.s + 14) / gain + 4.5;
    const coming = others.some((o) => o.path === meadow && o.dir === -1 && o.s > state.s &&
      o.s - state.s < (speed + Math.max(o.v, o.cruise || 11)) * seconds + 14);
    if (!coming) t.passing = true;
    return !coming;
  }

  /* ---- the car -------------------------------------------------------- */

  let tractorPassDirection = 0;
  function drive(dt, c, previousTractorS) {
    if (state.auto) state.steer += clamp((c.steer - state.steer) * ease(dt, .12), -1.5 * dt, 1.5 * dt);
    else {
      // The player's: light and quick. Full lock in about a quarter second (a
      // little calmer at the top speed), back to centre faster still,
      // eased so it never snaps. Time-based, so the same at any frame rate.
      const back = Math.abs(c.steer) < Math.abs(state.steer);
      const rate = back ? 5 : 4 - 1.5 * Math.min(1, Math.abs(state.v) / topSpeed());
      state.steer += clamp((c.steer - state.steer) * ease(dt, .06), -rate * dt, rate * dt);
    }
    const p0 = state.path, s0 = state.s;
    free(dt, c);
    // What the car passes on Orchard Road, whoever is driving.
    if (state.path === meadow && p0 === meadow) {
      // Use the tractor's current road station, including while it turns
      // into the field. Both bumpers should be clear before the farewell.
      const travel = Math.sign(state.s-s0), ahead = state.s-tractor.s, before = s0-previousTractorS;
      if (!tractor.mesh.visible || Math.abs(state.d-tractor.d) >= 32) tractorPassDirection = 0;
      else {
        if (travel && before*travel <= 0 && ahead*travel > 0) tractorPassDirection = travel;
        if (ahead*tractorPassDirection < 0) tractorPassDirection = 0;
        if (travel === tractorPassDirection && ahead*travel >= 4.8 && !state.toasts.has("tractor")) {
          const farewell = say("byeTractor","Bye, tractor.");
          if (farewell) toast("tractor",farewell);
        }
      }
      if (s0 < sStop && state.s >= sStop && lights.near.state === "red" && state.v > 1.5 && !lights.warned) {
        lights.warned = true; toast("amber", say("ranRed", "We'll pretend that was amber."), true);
      }
      if (s0 < sDucks - 20 && state.s >= sDucks - 20 && duckState === "cross") toast("ducks", say("ducks", "Ducks have right of way."));
      if (!state.returning && state.s >= meadow.length - 2 && Math.abs(state.d) < 6 && !state.roaming) finish();
    }
    if (state.returning && state.path === ridge && state.s < 2 && Math.abs(state.d) < 6 && !state.roaming) finish();
    updatePlace();
  }

  // THE PLAYER'S CAR: a car, not a rail. It goes where it points; steering turns it
  // (sharper slow, gentler fast) and letting go leaves it pointing where it
  // was. Nothing pulls it back to the lane. The stick (or W/S) drives it
  // forward or in reverse; the lever sets how fast; the brake, held, stops
  // it gently. Grass slows it; the hill and the water are solid. The road it is nearest
  // is still worked out, for the lights, the ducks and the way.
  // How steeply the road climbs ahead of the bonnet (metres per metre).
  function gradeHere() {
    if (state.path !== ridge) return 0;
    const q = ridge.sample(state.s), along = q.tx * Math.sin(state.yaw) + q.tz * Math.cos(state.yaw);
    return (ridge.elevation(Math.min(ridge.length, state.s + 2)) - ridge.elevation(Math.max(0, state.s - 2))) / 4 * along;
  }
  // Townsfolk on their feet within r of a point.
  const nearFolk = [];
  function townsfolkNear(x, z, r) {
    nearFolk.length = 0;
    for (const p of cityLife.folk?.people || []) if (p.i < cityLife.folk.out && Math.abs(p.x - x) < r && Math.abs(p.z - z) < r) nearFolk.push(p);
    return nearFolk;
  }
  function free(dt, c) {
    const top = topSpeed();
    // The stick (or W/S) drives: up forward, down in reverse, as far as
    // it is pushed. The lever only sets how fast: LO about 14 km/h, HI
    // the top; reverse is 60% of that. Let go and the car rolls to a stop.
    const fwd = Math.max(input.up, input.stickY > .12 ? input.stickY : 0);
    const rev = Math.max(input.down, input.stickY < -.12 ? -input.stickY : 0);
    const pace = selectedPace(top);
    let want = input.brake ? 0 : fwd ? fwd * pace : rev ? -rev * pace * .6 : 0;
    if (c.want != null) want = c.want * (state.offroad ? .5 : 1);
    if (state.ended) want = 0;
    const dv = want - state.v;
    // Braking, or the stick pulled the other way while moving: firm.
    // Speeding up: eases off near the top. Let go: a gentle roll to a stop.
    const against = state.v * want < 0 || (want === 0 && (input.brake || c.want != null));
    state.stopping = input.brake || against || (c.want != null && Math.abs(want) + .18 < Math.abs(state.v));
    brakeT = input.brake ? brakeT + dt : 0;
    const rate = against || state.ended ? (input.brake && !state.ended ? (brakeT < .4 ? 3 : 7) : 4.5) : Math.abs(want) > Math.abs(state.v) ? 1 + 2.6 * (1 - Math.abs(state.v) / top) : c.want != null ? 3.6 : 1.6 + .035 * Math.abs(state.v);   // the autopilot brakes as hard as a driver would
    // On a hill the brake holds; let go and it rolls, never more than a walk. The climb takes the edge
    // off the engine and the way down gives it back.
    const pull = state.ended || input.brake || c.want != null ? 0 : -9.8 * .35 * gradeHere();
    if (want === 0 && Math.abs(pull) > .05) {
      const roll = clamp(pull * 9, -2, 2);
      state.v += state.v * roll < 0 || Math.abs(state.v) > Math.abs(roll) ? clamp(roll - state.v, -rate * dt, rate * dt) : clamp(roll - state.v, -Math.abs(pull) * dt, Math.abs(pull) * dt);
    } else { const r = Math.max(.6, rate + pull * Math.sign(want)); state.v += clamp(dv, -r * dt, r * dt); }
    // Somebody on foot in front of the bumper: slow to a stop short of them.
    if (state.v) {
      const way = Math.sign(state.v), sn = Math.sin(state.yaw) * way, cs = Math.cos(state.yaw) * way;
      let gap = Infinity;
      for (const p of townsfolkNear(state.x, state.z, 9)) {
        const dx = p.x - state.x, dz = p.z - state.z, a = dx * sn + dz * cs;
        if (a > 0 && Math.abs(dx * cs - dz * sn) < 1.32) gap = Math.min(gap, Math.max(0, a - 3));
      }
      state.v = way * Math.min(Math.abs(state.v), Math.sqrt(6 * gap), dt > 0 ? gap / dt : Infinity);
    }
    // Wheel angle at full lock. The autopilot's pursuit is tuned to the first rule;
    // the player's turns tighter at low and middle speeds and the same at the top
    // (0 / 5 / 10 / 18 m/s: .58 / .51 / .36 / .20 rad, was .55 / .37 / .28 / .20).
    const delta = state.auto ? state.steer * .55 / (1 + Math.abs(state.v) / 10)
      : state.steer * .58 / (1 + (state.v / 13) ** 2) * lockAt(state.v) * (state.offroad ? .92 : 1);
    const yaw0 = state.yaw;
    state.yaw -= state.v / 2.84 * Math.tan(delta) * dt;
    state.vd = 0;
    const nx = state.x + Math.sin(state.yaw) * state.v * dt, nz = state.z + Math.cos(state.yaw) * state.v * dt;
    if (cat.visible && Math.hypot(nx - catSpot.x, nz - catSpot.z) < 3 &&
        Math.hypot(nx - catSpot.x, nz - catSpot.z) < Math.hypot(state.x - catSpot.x, state.z - catSpot.z)) {
      state.v = 0;
      return;
    }
    const ob = obstacleAt(nx, nz, state.yaw);
    state.wall = !!(ob || solid(nx, nz));
    if (state.wall) {
      state.yaw = yaw0;   // blocked, so it doesn't turn either: turning on the spot swung its nose into a post and wedged it
      // A real knock: it thuds, the view jolts and the post rocks. A gentle
      // touch just stops the car.
      if (Math.abs(state.v) > 1.5 && state.cooldown === 0) {
        const sgn = Math.sign(state.v);
        if (ob) wobble(ob, Math.sin(state.yaw) * sgn, Math.cos(state.yaw) * sgn, Math.min(1, Math.abs(state.v) / 9));
        hit(null);
        if (ob && ob.name === "island") moment("island", say("island", "Up the kerb? The flowers say no thank you."));
      }
      state.v = 0;
    } else { state.x = nx; state.z = nz; }
    locate();
  }

  // The tunnel's tube, mouth to mouth: its middle and half length, for a
  // cheap "near the tunnel?" before the exact test.
  const tubeMid = meadow.sample((sT0 + sT1) / 2), tubeReach = (sT1 - sT0) / 2 + 25;
  const solid = (x, z) => {
    const rail=pass.blocked(x,z,state.yaw);
    if(rail!==null)return rail;
    if (Math.abs(x + 1100) > 2900 || Math.abs(z - 900) > 2900) return true;   // the map edge
    // The tube has walls all the way out to its portals: just inside each
    // mouth the hill is cut away for the cutting, so without this a car
    // could turn out of the tube and into the rock beside it.
    if (Math.hypot(x - tubeMid.x, z - tubeMid.z) < tubeReach) {
      const n = meadow.nearest(x, z);
      if (n.s > sT0 - 4 && n.s < sT1 + 4) {
        const p=meadow.sample(n.s), d=(x-p.x)*-p.tz+(z-p.z)*p.tx;
        if (n.dist < 4.6+refugeWidth(n.s-sT0,Math.sign(d))) return false;
        if (n.s > sT0+.5 && n.s < sT1-.5 && n.dist < 30) return true;
      }
    }
    if (inHill(x, z)) { const n = meadow.nearest(x, z); if (!(n.dist < 4.6 && n.s > sT0 - 4 && n.s < sT1 + 4)) return true; }
    // The water is solid, except the bridge's deck over the river.
    if (river.nearest(x, z).dist < R.terrain.riverWidth / 2) return !onBridge(x, z);
    return inPoly(sea, x, z);
  };

  // Which road the car is on (the nearest), how far along and how far off it.
  const ROADS = [ridge, ring, meadow, loop, ...singleLanes];
  function locate() {
    if (state.auto && state.route) {
      const near = state.route.nearest(state.x, state.z, state.routeS - 6, state.routeS + 40);
      state.routeS = near.s;
      const q = state.route.point(state.routeS), previous = state.path;
      if (previous !== q.path) enter(q.path, q.s); else state.s = q.s;
      if (previous === loop && q.path === ring) setExit("meadow", false);
      if (previous === ring && q.path === meadow && state.returning) {
        state.returning = false;
        setExit("meadow", false);
      }
      state.d = (state.x - q.x) * -q.tz + (state.z - q.z) * q.tx;
      state.offroad = Math.abs(state.d) > edgeFor(q.path,q.s,state.d) + .6;
      return;
    }
    let best = null;
    for (const p of ROADS) {
      if (!state.returning && p === home.turn) continue;
      const n = p.nearest(state.x, state.z);
      if (p === ridge && n.dist > 60) continue;   // too far off to be on the mountain, or the car would be drawn at its height
      if (!best || n.dist < best.dist) best = { p, s: n.s, dist: n.dist };
    }
    // The nearest sample is up to half a metre off along the road: slide
    // along the tangent to the exact spot.
    let q = best.p.sample(best.s);
    const s = best.p.clampS(best.s + (state.x - q.x) * q.tx + (state.z - q.z) * q.tz);
    q = best.p.sample(s);
    state.d = (state.x - q.x) * -q.tz + (state.z - q.z) * q.tx;
    if (best.p !== state.path) enter(best.p, s); else state.s = s;
    const off = Math.abs(state.d) > edgeFor(state.path, state.s, state.d) + .6 && !onCityStreet(state.x, state.z) &&
      !(Math.hypot(state.x-rc[0],state.z-rc[1]) < rr+55 && mouthOutlines.some(poly=>inPoly(poly,state.x,state.z))) &&
      !(state.path === meadow && onParkingBay(parkingBays,s,state.d)) && !onQuay(state.x, state.z, 1) && !fairfield?.parking.tarmac(state.x, state.z);
    if (off && !state.offroad) toast("verge", say("verge", "The verge, gently."));
    state.offroad = off;
  }

  // Replan only at a deliberate exit choice or handover, never at a seam.
  function planRoute() {
    const pieces = [];
    const add = path => pieces.push({ path, s0: 0, s1: path.length });
    const round = (from, to) => {
      const s0 = ring.clampS(from), length = (sAt(to) - s0 + ring.length) % ring.length;
      if (length > .001) pieces.push({ path: ring, s0, s1: s0 + length });
    };
    const leaveRing = from => {
      if (state.exit === "loop") {
        round(from, junction.loopOut); add(loop);
        round(sAt(junction.loopIn), junction.meadow);
      } else round(from, junction.meadow);
      add(meadow);
    };
    if (state.returning) {
      if (state.path === home.turn) add(home.turn);
      if (state.path === meadow || state.path === home.turn)
        pieces.push({ path: meadow, s0: meadow.length - 8, s1: home.fromMeadow });
      if ([home.turn, meadow, home.entry].includes(state.path)) add(home.entry);
      if (state.path === loop) add(loop);
      if (state.path !== home.exit && state.path !== ridge) {
        const city = state.exit === "city";
        const from = state.path === ring ? state.s : sAt(state.path === loop ? junction.loopIn : home.entryAngle);
        round(from, city ? junction.meadow : home.exitAngle);
        if (city) add(meadow); else add(home.exit);
      }
      if (state.exit !== "city" || state.path === home.exit || state.path === ridge)
        pieces.push({ path: ridge, s0: home.toRidge, s1: 0 });
    }
    else if (state.path === meadow) add(meadow);
    else if (state.path === loop) { add(loop); round(sAt(junction.loopIn), junction.meadow); add(meadow); }
    else if (state.path === ring) leaveRing(state.s);
    else { add(ridge); leaveRing(sAt(junction.ridge)); }
    state.route = new Route(pieces);
    state.pace = state.route.pace(15, 3.2, 2);
    // The boulevard occurs twice if the town is chosen again. Anchor a handover
    // to the current leg, including when the two lanes run side by side.
    const leg = state.route.pieces.find(p => p.path === state.path);
    state.routeS = state.route.nearest(state.x, state.z, leg?.offset, leg && leg.offset + leg.length).s;
    state.lane = clamp(state.d * (leg?.dir ?? 1), -3, 3);
    state.stuckT = 0; state.backT = 0;
  }

  function enter(path, s) {
    state.path = path;
    state.s = path.clampS(s);
    if (path === meadow) { tractor.state = tractor.state === "wait" ? "go" : tractor.state; meadowCarTimer = 2; }
  }

  function finish() {
    if (state.ended) return;
    state.ended = true; state.endTimer = 1.4;
    $("driveEnd").querySelector("h2").textContent = state.returning ? say("endBack", "Back where you started.") : say("endTitle", "You reached Harbor Town.");
    $("driveReturn").hidden = !!state.returning;
    setTimeout(() => { if (state.ended) showCard("driveEnd"); }, 1400);
  }

  /* ---- everyone else -------------------------------------------------- */

  function updateLight() {
    const t = lights.phase;
    lights.near.set(nearState(t)); lights.opp.set(oppState(t));
    setTunnelSignal(nearState(t));
    // Coming up to the light: it often turns amber for the player.
    if (state.path === meadow) {
      const dist = sStop - state.s;
      if (dist > 0 && dist < 75 && !lights.approached) {
        lights.approached = true;
        if (nearState(t) === "green" && Math.random() < .75) lights.phase = 9;
      }
      if (dist < -5) lights.approached = false;
    }
  }

  function updateOthers(dt) {
    // A car already circling the roundabout as the player comes down to it.
    if (!ringCar && state.path === ridge && ridge.length - state.s < 130) {
      ringCar = spawn(ring, sAt(junction.ridge) - 35, 0, 7, 1, "#c7b9a0");
    }
    if (ringCar && (state.path === meadow && state.s > 80)) ringCar.leave = true;
    // A small stream of local vans and cars between the pier and the rim.
    // Pick the oncoming lane relative to the actual heading on either lap.
    if(state.path===ridge && !overlook?.mode){
      const q=ridge.sample(state.s);
      const dir=Math.sin(state.yaw)*q.tx+Math.cos(state.yaw)*q.tz>=0?-1:1;
      const from=state.s-dir*620;
      if(from>180 && from<ridge.length-200 && !others.some(o=>o.path===ridge && Math.abs(o.s-from)<480)){
        spawn(ridge,from,dir*1.8,10,dir,null);
      }
    }
    // Oncoming traffic on Orchard Road, now and then.
    if (state.path === meadow && state.s < sStop - 60) {
      meadowCarTimer -= dt;
      if (meadowCarTimer <= 0 && !others.some((o) => o.path === meadow && o.dir === -1)) {
        meadowCarTimer = 15;
        // Far up the road, deep in the fog (it closes at 950 m), and fading in.
        const far = Math.min(sStop - 15, state.s + 700);
        if (far - state.s > 300) spawn(meadow, far, -1.8, 11, -1, null);
      }
    }
    // Through the works on the other side's green.
    if (state.path === meadow && state.s < sStop && oppState(lights.phase) === "green" && lights.phase < 13.2 &&
        !others.some((o) => o.kind === "works") && !worksBusy(1)) {
      const o = spawn(meadow, sW1 + 12, -1.6, 9, -1, "#2f6a66"); o.kind = "works";
    }
    spawnVan();
    const seen = seenByDrivers();
    for (const o of others.slice()) {
      // How each car moves (it sees what is ahead, queues, gives way, and
      // stops at the lights): moveCar(), with the other traffic code below.
      moveCar(o, dt, seen);
      // Oncoming cars stop at the give-way line, in a queue, rather than
      // vanish at the ring; anyone leaving goes only when far and unseen.
      if (o.path === meadow && o.dir === -1 && o.s - sGiveMeadow < 40 && Math.abs(o.v) < .05 && o.mode === "drive") o.leave = true;
      if(o.path===ridge && (o.s<110 || o.s>ridge.length-140 || state.path!==ridge || Math.abs(o.s-state.s)>1140)){
        despawn(o);continue;
      }
      if (o.path === ring) o.s = ring.clampS(o.s);
      else if (o.s < 2 || o.s > o.path.length - 2) { o.s = o.path.clampS(o.s); o.v = 0; o.leave = true; }
      // At the very end of the road there's nowhere to go: fade out and
      // leave, so nobody queues behind a car parked at the end.
      if (o.path === meadow && o.s >= meadow.length - 2.5) {
        if (o.out === undefined) { o.out = 1; o.mesh.traverse((c) => { if (c.isMesh) { c.material = c.material.clone(); c.material.transparent = true; } }); }
        o.out -= dt / .8;
        o.mesh.traverse((c) => { if (c.isMesh) c.material.opacity = Math.max(0, o.out); });
        if (o.out <= 0) { despawn(o); if (o === van) van = null; continue; }
      }
      placeBody(o);
      dress(o, dt);
      fadeIn(o, dt);
      if (o.leave && Math.hypot(o.mesh.position.x - state.x, o.mesh.position.z - state.z) > 250 && !inView(o.mesh.position)) {
        despawn(o); if (o === ringCar) ringCar = null;
      }
    }
    // The tractor: slow, then it steers off through a field gate.
    moveTractor(dt, seen);
    if (tractor.passing && state.s - tractor.s > 16) tractor.passing = false;
    // The ducks: they cross when the car gets close, and take their time.
    if (duckState === "wait" && state.path === meadow && sDucks - state.s < 85 && sDucks - state.s > 0) { duckState = "cross"; duckTime = 0; duckRate = 1; }
    if (duckState === "cross") {
      duckTime += dt * duckRate;           // a honk hurries them (1.6x)
      let done = true;
      for (const dk of ducks) {
        // The last duckling starts late and hurries to catch up (never past
        // the one ahead of it while that one's still on the road).
        const last = dk.i === ducks.length - 1, t = Math.max(0, duckTime - dk.i * .5 - (last ? .9 : 0));
        dk.d = 9 - Math.min(18, t * (last ? 2.6 : 1.9));
        if (last) { const prev = ducks[dk.i - 1].d; if (prev > -9) dk.d = Math.min(9, Math.max(dk.d, prev + .6)); dk.hurry = dk.d > prev + .7; }
        if (dk.d > -9) done = false;
      }
      if (done) duckState = "done";
    }
    for (const dk of ducks) {
      const p = meadow.point(sDucks + (dk.i % 2) * .8, dk.d), q = meadow.sample(sDucks);
      dk.mesh.position.set(p.x, 0, p.z);
      // They walk toward -d (across the road, left of its direction):
      // face that way. Their beak is the model's +z.
      dk.mesh.rotation.y = Math.atan2(q.tz, -q.tx);
      dk.mesh.position.y = duckState === "cross" ? Math.abs(Math.sin((duckTime + dk.i) * (dk.hurry ? 14 : 9))) * .06 : 0;
      dk.mesh.visible = duckState !== "done";
    }
  }

  function spawn(path, s, d, v, dir, color, mesh = trafficCar(color)) {
    const o = { path, s: path.clampS(s), d, v, dir, len: mesh.userData.len || 4.4, wid: mesh.userData.wid || 1.9, kind: "car", mesh, fade: 0 };
    o.rig = wheelRig(mesh);
    // Fading in: each mesh borrows a see-through copy of its material, and
    // gets the shared one back once fully there.
    o.mesh.traverse((c) => {
      if (!c.isMesh) return;
      c.userData.shared = c.material;
      c.material = c.material.clone(); c.material.transparent = true; c.material.userData.full = c.userData.shared.opacity; c.material.opacity = 0;
    });
    world.add(o.mesh); others.push(o); placeBody(o); return o;
  }
  function fadeIn(o, dt) {
    if (o.fade >= 1) return;
    o.fade = Math.min(1, o.fade + dt / .6);
    o.mesh.traverse((c) => {
      if (!c.isMesh || !c.userData.shared) return;
      if (o.fade < 1) { c.material.opacity = c.material.userData.full * o.fade; return; }
      c.material.dispose(); c.material = c.userData.shared; delete c.userData.shared;
    });
  }
  const frustum = new T.Frustum(), viewM = new T.Matrix4(), seenAt = new T.Sphere(new T.Vector3(), 4);
  function inView(p, radius = 4) {
    viewM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(viewM);
    seenAt.center.copy(p);
    seenAt.radius = radius;
    return frustum.intersectsSphere(seenAt);
  }
  function despawn(o) { world.remove(o.mesh); const i = others.indexOf(o); if (i >= 0) others.splice(i, 1); }
  function placeBody(o) {
    if (o.free) { o.mesh.position.set(o.x, 0, o.z); o.mesh.rotation.y = o.yaw; return; }
    const p = o.path.point(o.s, o.d), q = o.path.sample(o.s);
    o.mesh.position.set(p.x, o.path.elevation?.(o.s) ?? 0, p.z);
    if(o.path===ridge){
      o.mesh.rotation.order="YXZ";
      o.mesh.rotation.x=-Math.atan(o.dir*(ridge.elevation(o.s+1)-ridge.elevation(o.s-1))*.5);
    }
    // Heading: along the road, turned by any sideways drift (a lane change
    // or a swing round the player) and a knock's nudge, so it never slides sideways.
    const fwd = Math.max(1.5, Math.abs(o.v || 0)) * o.dir, side = o.dd || 0;
    o.mesh.rotation.y = Math.atan2(q.tx * fwd - q.tz * side, q.tz * fwd + q.tx * side) + (o.yawOff || 0);
  }
  function activeBodies() {
    const list = others.slice();
    if (tractor.state !== "gone") list.push(tractor);
    return list;
  }

  /* ---- soft bumps ---------------------------------------------------- */

  // A soft bump: the car stops, a small "oops", and the drive carries on.
  // The player's car is backed off a little the way it came; the autopilot
  // drops behind. A vehicle (b) has already been pushed clear: the car just
  // stops, and the autopilot backs off about 2 m. A post or a duck: the
  // player is backed off a little.
  function hit(b) {
    const back = Math.sign(state.v) || 1, k = Math.min(1, Math.abs(state.v) / 10);
    thud(k); state.shake = .35 + k * .65;
    state.v = 0; state.gas = 0; state.cooldown = 1.6; state.bump = .35;
    toast("bump", say("bump", "Bump! No harm done."), true);
    if (b) { if (state.auto) state.backT = 1.1; }
    else if (!state.auto) {
      const nx = state.x - Math.sin(state.yaw) * 1.4 * back, nz = state.z - Math.cos(state.yaw) * 1.4 * back;
      if (!solid(nx, nz) && !obstacleAt(nx, nz, state.yaw)) { state.x = nx; state.z = nz; locate(); }
    } else state.backT = 1.8;
  }

  // The player's car after a crash: a nudge spread over a few frames, and a rock.
  function stepKnock(dt) {
    if (state.yawKick) { const k = clamp(state.yawKick, -.24 * dt, .24 * dt); state.yaw += k; state.yawKick -= k; }
    state.rollT = Math.max(0, (state.rollT || 0) - dt);
  }

  function collide() {
    separate();
    // The little cars on the city's side streets.
    if (state.cooldown === 0 && cityLife.hitTest(bodies()[0])) return hit(null);
    // Ducks keep their soft rule, in world space: a duck under the player's car.
    if (duckState === "cross" && state.cooldown === 0) {
      const me = bodies()[0];
      for (const dk of ducks) if (inRect(me, dk.mesh.position.x, dk.mesh.position.z, .15)) return hit(null);
    }
  }

  /* ---- traffic that sees: bodies, following, crashes, the honk -------- */

  // Every vehicle is a rectangle on the map (centre, heading, half length,
  // half width). Pairs that touch are pushed apart along the axis of least
  // overlap before anything is drawn; a real knock (closing faster than
  // 1.5 m/s) is a crash: both stop, both rock, and traffic waits, backs
  // off and carries on. Traffic looks along its own lane and keeps a 6 m
  // gap to whatever is there, the player included, so it queues instead of
  // crashing. Rail cars keep (s, d) on their road; the player's car and the turning
  // tractor are free (x, z, yaw).
  let van = null, vanDone = false, duckRate = 1, hornSound = null, hornAt = -1e9;
  const stats = { overlap: 0, maxOverlap: 0, crashes: 0, maxAccel: 0, maxBrake: 0, honks: 0, reactions: 0, tractorSlide: 0, tractorTurn: 0 };
  const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const roll = (t) => t > 0 && !reduced() ? .052 * Math.sin((1 - t / .4) * Math.PI * 2) * (t / .4) : 0;   // 0.4 s, +-3 deg

  const bodyOf = (o) => ({ ref: o, kind: o.kind, x: o.mesh.position.x, z: o.mesh.position.z, yaw: o.mesh.rotation.y, hl: o.len / 2, hw: o.wid / 2, m: o.mass || 1, v: o.v });
  function bodies() {
    const list = [{ ref: null, kind: "player", x: state.x, z: state.z, yaw: state.yaw, hl: 2.3, hw: .95, m: 1, v: state.v }];
    for (const o of others) list.push(bodyOf(o));
    if (tractor.mesh.visible) list.push(bodyOf(tractor));
    return list;
  }
  // What a driver sees: the vehicles, and the party when they are on the road. Nobody is pushed or knocked.
  const seenByDrivers = () => [...bodies(), ...(overlook?.place?.roam && overlook.feet() || []).map((p) => ({ ref: p, kind: "walker", x: p.x, z: p.z, yaw: 0, hl: .5, hw: .5, v: 0 }))];
  // Is a map point inside body b, widened sideways by pad?
  function inRect(b, x, z, pad) {
    const dx = x - b.x, dz = z - b.z, sn = Math.sin(b.yaw), cs = Math.cos(b.yaw);
    return Math.abs(dx * sn + dz * cs) < b.hl + .2 && Math.abs(dx * cs - dz * sn) < b.hw + pad;
  }
  // Separating axes for two rectangles: null, or the least overlap and its
  // direction (a unit vector from a towards b).
  function sat(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z;
    if (dx * dx + dz * dz > (a.hl + a.hw + b.hl + b.hw) ** 2) return null;
    const r = (q, ux, uz) => q.hl * Math.abs(Math.sin(q.yaw) * ux + Math.cos(q.yaw) * uz) + q.hw * Math.abs(Math.cos(q.yaw) * ux - Math.sin(q.yaw) * uz);
    let best = null;
    for (const yaw of [a.yaw, a.yaw + Math.PI / 2, b.yaw, b.yaw + Math.PI / 2]) {
      const ux = Math.sin(yaw), uz = Math.cos(yaw), dist = dx * ux + dz * uz, depth = r(a, ux, uz) + r(b, ux, uz) - Math.abs(dist);
      if (depth <= 0) return null;
      if (!best || depth < best.depth) { const sg = dist < 0 ? -1 : 1; best = { depth, nx: ux * sg, nz: uz * sg }; }
    }
    return best;
  }
  // Move a body on the map; a rail car slides along and across its road.
  function shove(b, dx, dz) {
    const o = b.ref;
    if (!o) { if (solid(state.x + dx, state.z + dz)) return false; state.x += dx; state.z += dz; }
    else if (o.free) { o.x += dx; o.z += dz; placeBody(o); }
    else { const q = o.path.sample(o.s); o.s = o.path.clampS(o.s + dx * q.tx + dz * q.tz); o.d += -dx * q.tz + dz * q.tx; placeBody(o); }
    b.x = o ? o.mesh.position.x : state.x; b.z = o ? o.mesh.position.z : state.z;
    return true;
  }
  function separate() {
    const list = bodies();
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j], c = sat(a, b);
        if (!c) continue;
        if (pass === 0) contact(a, b, c);
        const share = b.m / (a.m + b.m), e = c.depth + .002;
        if (!shove(a, -c.nx * e * share, -c.nz * e * share)) shove(b, c.nx * e * share, c.nz * e * share);
        if (!shove(b, c.nx * e * (1 - share), c.nz * e * (1 - share))) shove(a, -c.nx * e * (1 - share), -c.nz * e * (1 - share));
      }
    }
    let worst = 0;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const c = sat(list[i], list[j]); if (c) worst = Math.max(worst, c.depth); }
    stats.overlap = worst; stats.maxOverlap = Math.max(stats.maxOverlap, worst);
  }
  // Two bodies touch. Whoever is driving into the other stops; closing
  // faster than 1.5 m/s is a crash.
  function contact(a, b, c) {
    const vel = (q) => [Math.sin(q.yaw) * q.v, Math.cos(q.yaw) * q.v];
    const [ax, az] = vel(a), [bx, bz] = vel(b), closing = (ax - bx) * c.nx + (az - bz) * c.nz;
    if (closing > 1.5) return crash(a, b, closing, c);
    const stop = (q, sg) => { const [x, z] = vel(q); if ((x * c.nx + z * c.nz) * sg > .05) { if (q.ref) q.ref.v = 0; else state.v = 0; } };
    stop(a, 1); stop(b, -1);
  }
  function crash(a, b, closing, c) {
    stats.crashes++;
    const k = Math.min(1, closing / 10), struck = Math.abs(a.v) < Math.abs(b.v) ? a : b;
    // The struck car turns a little, away from the blow (at most 0.06 rad).
    const sg = struck === a ? -1 : 1, side = Math.sign(Math.cos(struck.yaw) * c.nx * sg - Math.sin(struck.yaw) * c.nz * sg) || 1;
    const nudge = .06 * k * side;
    for (const q of [a, b]) {
      const o = q.ref;
      if (!o) {
        if (state.cooldown === 0) hit(q === a ? b : a); else state.v = 0;
        state.rollT = .4;
        if (q === struck) state.yawKick = (state.yawKick || 0) + nudge;
        continue;
      }
      o.v = 0; o.rollT = .4;
      if (q === struck) o.yawOff = clamp((o.yawOff || 0) - nudge, -.06, .06);
      if (o.mode && !o.free) { o.mode = "crashed"; o.modeT = 0; o.wait = 1.2 + Math.random() * .6; o.swingTo = 0; }
    }
    // Two other cars: heard, not felt, and quieter the further off they are.
    if (a.ref && b.ref) { const dist = Math.hypot(a.x - state.x, a.z - state.z); if (dist < 80) thud(k * (1 - dist / 80)); }
  }

  // Look along o's own lane (or behind it), up to L m from its bumper:
  // the first body there, and the gap to it.
  function strip(o, list, L, back = false, lane = o.d, skip = null) {
    const sg = (back ? -1 : 1) * o.dir, hl = o.len / 2, pad = o.wid / 2 * .9, p = {};
    const near = list.filter((b) => b.ref !== o && b !== skip && Math.hypot(b.x - o.mesh.position.x, b.z - o.mesh.position.z) < L + hl + 6);
    if (!near.length) return null;
    for (let a = 0; a <= L; a += .5) {
      o.path.point(o.s + sg * (hl + a), lane, p);
      for (const b of near) if (inRect(b, p.x, p.z, pad)) return { gap: a, b };
    }
    return null;
  }
  // Which lane a rail car keeps to (its right; the works lane in the works;
  // the verge for a tractor letting the player by).
  function laneOf(o) {
    if (o.path === ring) return 0;
    if (o.kind === "tractor") return o.hurryT > 0 ? 3.5 : 1.8;
    if (o.dir > 0) return o.path === meadow && o.s > sStop - 1 && o.s < sW1 + 6 ? -1.6 : 1.8;
    return o.path === meadow && o.s > sW0 - 12 ? (o.lane0 ?? -1.8) : -1.8;
  }
  // Is anyone in the one-lane works going this way along Orchard Road?
  function worksBusy(dir) {
    const inWorks = (s) => s > sW0 - 12 && s < sW1 + 6;
    if (dir === (state.returning ? -1 : 1) && state.path === meadow && inWorks(state.s)) return true;
    return others.some((o) => o.path === meadow && o.dir === dir && inWorks(o.s));
  }
  // How far o's front bumper may go before a line it must stop at.
  function stopAhead(o) {
    let stop = Infinity;
    const ahead = (s) => (s - o.s) * o.dir - o.len / 2, canGo = (dist) => dist < o.v * o.v / 9;
    if (o.path !== meadow) return stop;
    if (o.dir < 0) {
      stop = ahead(sGiveMeadow + .2);                                  // give way to the ring
      const line = ahead(sW1 + 6), st = oppState(lights.phase);
      if (line > -.5 && ((st === "red" || worksBusy(1)) || (st === "amber" && !canGo(line)))) stop = Math.min(stop, line);
    } else {
      const line = ahead(sStop - .3), st = lights.near.state;
      if (line > -.5 && ((st === "red" || worksBusy(-1)) || (st === "amber" && !canGo(line)))) stop = Math.min(stop, line);
    }
    if (duckState === "cross" && (sDucks - o.s) * o.dir > 0) stop = Math.min(stop, ahead(sDucks - o.dir * 6));
    // The town's junction signals (city-life.js).
    if (o.s > sCity - 100) stop = Math.min(stop, cityLife.mainStop(o.s, o.dir, o.v, o.len));
    return stop;
  }

  function moveCar(o, dt, list) {
    if (o.mode == null) Object.assign(o, { mode: "drive", modeT: 0, cruise: o.cruise ?? o.v, lane0: o.d, hurryT: 0, swingTo: 0, waitT: 0, yawOff: 0, dd: 0, wait: 0, rollT: 0 });
    o.modeT += dt; o.hurryT = Math.max(0, o.hurryT - dt); o.rollT = Math.max(0, (o.rollT || 0) - dt);
    // A honk: a car hurries (x1.35, up to the road's top); the tractor
    // pulls onto the verge and slows to let the player by.
    let want = o.hurryT > 0 ? (o.kind === "tractor" ? 3 : Math.max(o.cruise, Math.min(o.cruise * 1.35, topSpeed()))) : o.cruise;
    let laneT = laneOf(o) + (o.swingTo || 0);
    if (o.mode === "crashed") { want = 0; if (o.modeT > o.wait) { o.mode = "backing"; o.modeT = 0; } }
    else if (o.mode === "backing") {
      // Back off until 2 m clear, or 3 s; never into what is behind.
      want = -1.2; laneT = o.d;
      if (!strip(o, list, 2) || strip(o, list, 1.5, true) || o.modeT > 3) { o.mode = "resume"; o.modeT = 0; }
    } else {
      if (o.mode === "resume" && o.v >= want - .2) { o.mode = "drive"; o.modeT = 0; }
      const stop = stopAhead(o), seen = strip(o, list, Math.max(8, o.v * o.v / 6 + 6), false, laneT);
      if (stop < Infinity) want = Math.min(want, Math.sqrt(6 * Math.max(0, stop)));
      if (seen) want = Math.min(want, Math.sqrt(6 * Math.max(0, seen.gap - 6)));
      if (o.swingTo) { const cur = strip(o, list, 8); if (cur) want = Math.min(want, Math.sqrt(6 * Math.max(0, cur.gap - 1.5))); }
      headOn(o, seen, list, dt);
      if(seen?.b.kind==="player" && o.v<.3)o.held=(o.held||0)+dt;
      else {o.held=0;o.answered=false;}
    }
    // At most 1.5 m/s^2 faster and 4 m/s^2 slower (crashes aside).
    const dv = clamp(want - o.v, -4 * dt, 1.5 * dt);
    o.v += dv;
    stats.maxAccel = Math.max(stats.maxAccel, dv / dt); stats.maxBrake = Math.max(stats.maxBrake, -dv / dt);
    o.braking = dv < -.5 * dt || (Math.abs(o.v) < .1 && want < .1);
    o.s += o.v * o.dir * dt;
    o.dd = o.v > .3 || o.swingTo ? clamp((laneT - o.d) * 1.5, -.8, .8) : 0;    // sideways at most 0.8 m/s
    o.d += o.dd * dt;
    if (o.mode !== "crashed" && o.mode !== "backing") o.yawOff = (o.yawOff || 0) * (1 - ease(dt, .8));
  }
  // Head-on, in its lane: wait while the player is there; after 5 s, swing
  // round the player's car if there is room and the other lane is clear for 40 m.
  function headOn(o, seen, list, dt) {
    const playerIn = seen && seen.b.kind === "player";
    o.waitT = playerIn ? o.waitT + dt : o.swingTo ? o.waitT : 0;
    if (playerIn && o.waitT > 5 && !o.swingTo) {
      const q = o.path.sample(o.s), dHer = (state.x - q.x) * -q.tz + (state.z - q.z) * q.tx;
      const to = dHer - o.dir * (o.wid / 2 + .95 + .5);              // its left of the player
      if (Math.abs(to) < 3 && !strip(o, list, 40, false, to, list[0])) o.swingTo = to - laneOf(o);
    }
    if (o.swingTo && !playerIn && Math.hypot(state.x - o.mesh.position.x, state.z - o.mesh.position.z) > 14 &&
        ((state.x - o.mesh.position.x) * Math.sin(o.mesh.rotation.y) + (state.z - o.mesh.position.z) * Math.cos(o.mesh.rotation.y)) < 0) { o.swingTo = 0; o.waitT = 0; }
  }
  // Lights and rocking: brake lights while slowing (not while hurrying),
  // hazards blinking at 1.5 Hz after a crash, wheels that roll.
  function dress(o, dt) {
    o.mesh.rotation.z = roll(o.rollT);
    const tail = o.mesh.userData.tail;
    if (tail) {
      const hazard = o.mode === "crashed" || o.mode === "backing";
      const on = hazard ? Math.sin(o.modeT * Math.PI * 3) > 0 : o.braking && !(o.hurryT > 0);
      const col = on ? "#ff3b30" : state.mix > .5 ? "#a8261b" : "#6e1a12";
      if (tail.userData.col !== col) { tail.userData.col = col; tail.color.set(col); }
    }
    if (o.rig) {
      const yaw = o.mesh.rotation.y, distance = o.v * dt;
      const bend = o.lastWheelYaw == null || Math.abs(distance) < .001 ? 0 : wrapA(yaw - o.lastWheelYaw) / distance;
      const target = clamp(Math.atan(o.rig.wheelbase * bend), -.5, .5);
      o.wheelSteer = (o.wheelSteer || 0) + clamp(target - (o.wheelSteer || 0), -1.5 * dt, 1.5 * dt);
      o.rig.spin(distance); o.rig.steer(o.wheelSteer); o.lastWheelYaw = yaw;
    }
  }

  // THE TRACTOR. On the road it is traffic like the rest; at its gate it
  // leaves the road steering like a car (pure pursuit), into the field, and
  // parks there.
  function moveTractor(dt, list) {
    const t = tractor;
    if (t.cruise == null) Object.assign(t, { cruise: 6, mass: 2 });
    if (t.state === "wait") { t.v = 0; t.mode = null; }
    else if (t.state === "go") {
      moveCar(t, dt, list);
      if (t.s >= sGate - 5) { t.state = "turning"; Object.assign(t, { free: true, x: t.mesh.position.x, z: t.mesh.position.z, yaw: t.mesh.rotation.y, leg: 0, yawOff: 0 }); }
    } else if (t.state === "turning") {
      const goal = t.leg === 0 ? meadow.point(sGate + 3, -8) : meadow.point(sGate + 9, -24);
      const dx = goal.x - t.x, dz = goal.z - t.z, dist = Math.hypot(dx, dz);
      const alpha = wrapA(Math.atan2(dx, dz) - t.yaw), k = clamp(2 * Math.sin(alpha) / Math.max(4, dist), -.25, .25);
      t.v += clamp((t.leg ? 2.5 : 2) - t.v, -4 * dt, 1.5 * dt);
      const yaw0 = t.yaw, x0 = t.x, z0 = t.z;
      t.yaw += k * t.v * dt;
      t.x += Math.sin(t.yaw) * t.v * dt; t.z += Math.cos(t.yaw) * t.v * dt;
      stats.tractorTurn = Math.max(stats.tractorTurn, Math.abs(wrapA(t.yaw - yaw0)) / dt);
      if (t.v > .2) stats.tractorSlide = Math.max(stats.tractorSlide, Math.abs(wrapA(Math.atan2(t.x - x0, t.z - z0) - t.yaw)));
      // Its road coordinates, for anyone reading where it is.
      const q = meadow.sample(t.s); t.s = meadow.clampS(t.s + (t.x - q.x) * q.tx + (t.z - q.z) * q.tz); t.d = (t.x - q.x) * -q.tz + (t.z - q.z) * q.tx;
      if (dist < 2.5 && ++t.leg > 1) { t.state = "gone"; t.v = 0; }
    } else t.v = 0;
    if (t.mesh.visible) placeBody(t);
    dress(t, dt);
    if (t.state !== "go") { t.rollT = Math.max(0, (t.rollT || 0) - dt); t.mesh.rotation.z = roll(t.rollT); }
  }

  // THE VAN: one slow van ahead on Orchard Road (8 m/s), something to
  // honk at. It sets off when the tractor does.
  function makeVan(s) {
    const mesh = kitPart("Van") || (() => { const g = makeCar("#efe6d2"); g.scale.set(1.15, 1.4, 1.15); return g; })();
    ownTail(mesh);
    const o = spawn(meadow, s, 1.8, 8, 1, null, mesh);
    return Object.assign(o, { kind: "van", len: 4.95, wid: 2.3, mass: 2, cruise: 8 });
  }
  function spawnVan() {
    if (van || vanDone || tractor.state === "wait" || state.path !== meadow) return;
    vanDone = true;
    const s = Math.max(sTractor0 + 45, state.s + 120);
    if (s < sStop - 150) van = makeVan(s);
  }

  // THE HONK. Pressed: the horn sounds at once and everyone ahead hears it.
  // A tap is a short double beep; held, one honk until let go (1.5 s at
  // most). 0.6 s between honks.
  const HONK = { honkHurry: "They heard you. Off they go.", honkTractor: "The tractor waves you past.", honkDucks: "The ducks pick up the pace. Politely.",
    honkBack: "Beep beep, back! Friendly road.", honkSorry: "Sorry, sorry, moving now." };
  function hornDown() {
    const now = performance.now();
    if (hornSound || now - hornAt < 600) return;
    hornAt = now; stats.honks++;
    hornSound = hornNoise(370, 466, .09, 1.5);
    honkReact();
    harbour?.honk(state);
  }
  function hornUp() {
    const h = hornSound; hornSound = null;
    if (h) h.release(performance.now() - hornAt < 180);
  }
  // Two detuned sawtooth notes through a 2.4 kHz low-pass, 12 ms attack.
  function hornNoise(f1, f2, vol, max) {
    if(!mixer)return {release(){}};
    try {
      audio = audio || new AudioContext();
      const t = audio.currentTime, g = audio.createGain(), lp = audio.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.value = 2400;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012);
      g.gain.setValueAtTime(vol, t + max); g.gain.exponentialRampToValueAtTime(.0001, t + max + .03);
      const os = [[f1, -6], [f2, 6]].map(([f, c]) => { const o = audio.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = c; o.connect(lp); o.start(t); o.stop(t + max + .05); return o; });
      lp.connect(g).connect(mixer.master);
      const end = (at) => os.forEach((o) => { try { o.stop(at); } catch (_) {} });
      return {
        release(tap) {
          const n = audio.currentTime; g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(vol, n);
          if (tap) {        // two 0.18 s notes
            const a = Math.max(n, t + .18);
            g.gain.setValueAtTime(vol, a); g.gain.exponentialRampToValueAtTime(.0001, a + .02);
            g.gain.setValueAtTime(.0001, a + .07); g.gain.exponentialRampToValueAtTime(vol, a + .082);
            g.gain.setValueAtTime(vol, a + .25); g.gain.exponentialRampToValueAtTime(.0001, a + .27);
            end(a + .3);
          } else { g.gain.exponentialRampToValueAtTime(.0001, n + .03); end(n + .05); }
        }
      };
    } catch (_) { return { release() {} }; }
  }
  // Who hears it: traffic ahead (45 m, a 25 deg cone) going the same way
  // hurries for 6 s; the tractor lets the player by; oncoming cars beep back half
  // the time; a crashed car gets going sooner; crossing ducks walk faster.
  // Honking at nothing is only the sound.
  function honkReact() {
    const fx = Math.sin(state.yaw), fz = Math.cos(state.yaw), cone = Math.cos(25 * Math.PI / 180);
    let line = "";
    for (const b of bodies().slice(1)) {
      const o = b.ref, dx = b.x - state.x, dz = b.z - state.z, dist = Math.hypot(dx, dz);
      if (dist > 45 || dist < .1) continue;
      if (o.mode === "crashed") { o.wait = Math.min(o.wait, o.modeT + .4); line = line || "honkSorry"; continue; }
      if (o.mode === "backing") { o.modeT = Math.max(o.modeT, 2.6); line = line || "honkSorry"; continue; }
      if ((dx * fx + dz * fz) / dist < cone) continue;
      const same = Math.sin(b.yaw) * fx + Math.cos(b.yaw) * fz;
      if (same > .7) { o.hurryT = 6; line = o.kind === "tractor" ? "honkTractor" : line === "honkTractor" ? line : "honkHurry"; }
      else if (same < -.7 && voice("horn",b.x,b.z,o,4.4/o.len))line ||= "honkBack";
    }
    if (duckState === "cross") {
      const p = ducks[2].mesh.position;
      if (Math.hypot(p.x - state.x, p.z - state.z) < 45) { duckRate = 1.6; line = "honkDucks"; }
    }
    goats.honk(car.group.position);
    if (cat.visible && Math.hypot(catSpot.x - state.x, catSpot.z - state.z) < 7) line = "honkCat";
    if (line) { stats.reactions++; toast(line, say(line, HONK[line]), true); }
    // At night, honking at nothing: words.js honkNight, once a drive
    // (none written: the horn just sounds, as by day).
    else if (state.mix > .5) moment("honkNight", say("honkNight", ""));
  }

  // For the checks: every body, and a few levers to set a scene.
  function trafficHooks() {
    const paths = { ridge, ring, meadow, loop };
    return {
      bodies: () => ({
        list: bodies().map((b) => ({ kind: b.kind, x: b.x, z: b.z, yaw: b.yaw, hl: b.hl, hw: b.hw, v: b.v,
          path: (b.ref ? b.ref.path : state.path).name, s: b.ref ? b.ref.s : state.s, d: b.ref ? b.ref.d : state.d,
          mode: b.ref?.mode || "", hurry: b.ref?.hurryT || 0, braking: !!b.ref?.braking, i: b.ref ? others.indexOf(b.ref) : -1 })),
        ...stats, tractor: tractor.state
      }),
      traffic: {
        marks: () => ({ sStop, sDucks, sGate, sTractor0, sT0, sT1, sW0, sW1, sBridge, give: sGiveMeadow, meadow: meadow.length }),
        clear() {
          others.slice().forEach(despawn); ringCar = null; van = null; vanDone = true;
          Object.assign(tractor, { state: "gone", free: false, v: 0 }); tractor.mesh.visible = false; duckState = "done";
        },
        putWorld(x,z,yaw,v=0) {
          setAutopilot(false,true);
          Object.assign(state,{x,z,yaw,v,steer:0,cooldown:0,backT:0});
          locate(); camReady=false;
        },
        put(path, s, d, v = 0, back = false, yawOffset = 0) {
          setAutopilot(false, true);
          lastPlace="";
          const P = paths[path], p = P.point(s, d);
          Object.assign(state, { x: p.x, z: p.z, yaw: Math.atan2(p.tx, p.tz) + (back ? Math.PI : 0) + yawOffset, v, steer: 0, cooldown: 0, backT: 0 });
          locate(); camReady = false;
        },
        spawn(kind, path, s, d, v, dir = 1) { const o = kind === "van" ? makeVan(s) : spawn(paths[path], s, d, v, dir, "#3b5a7a"); o.d = d; o.v = v; o.dir = dir; placeBody(o); return others.indexOf(o); },
        input: (o) => Object.assign(input, o),
        throttle: (v) => setThrottle(v, false),
        reset() { Object.assign(stats, { maxOverlap: 0, crashes: 0, maxAccel: 0, maxBrake: 0, reactions: 0, tractorSlide: 0, tractorTurn: 0 }); },
        // While paused: n fixed 60 Hz steps, fn(i) after each, one draw at the end.
        run(n, fn) {
          if (!state.paused || !state.started || state.running) return false;
          for (let i = 0; i < n && !state.ended; i++) { step(1 / 60); if (fn) fn(i); }
          draw(1 / 60); return true;
        },
        // Show the HUD over the still frame (for screenshots), still paused.
        view(cam = "chase", look = 0) { setCam(cam); state.look = look; showCard(null); draw(1 / 60); },
        tractorGo() { Object.assign(tractor, { state: "go", free: false, s: sTractor0, d: 1.8, v: 0, mode: null, hurryT: 0 }); tractor.mesh.visible = true; placeBody(tractor); }
      }
    };
  }

  /* ---- drawing -------------------------------------------------------- */

  const camPos = new T.Vector3(), camLook = new T.Vector3(); let gazeUp = 0;
  const cameraBoom = new T.Vector3(), roof = new T.Vector3(), wallHit = new T.Vector3();
  const localBoom = new T.Ray(), facadeBox = new T.Box3();
  // Pull the chase camera in before it passes through an opposite building.
  // Only check footprints within reach of the boom, in the existing city grid.
  // In the car and on foot the camera stops short of what is solid (camera-clear.js). Where that
  // would bring it too close it looks over from higher up first. In at once, back out gently.
  let clearView = null;
  const clear = { k: 1, lift: 0, over: 0 }, clearFrom = new T.Vector3(), clearArm = new T.Vector3(), clearTo = new T.Vector3();
  function keepClear(dt, py) {
    const foot = !!overlook?.mode;
    if (foot) clearFrom.copy(overlook.focus); else clearFrom.set(state.x, py + 1.9, state.z);
    clearArm.subVectors(camPos, clearFrom);
    const L = clearArm.length(), h = Math.hypot(clearArm.x, clearArm.z), el = Math.atan2(clearArm.y, h);
    if (L < .8 || h < .2) return;
    const at = (lift, k) => { const e = Math.min(el + lift, Math.max(el, 1.2)); return clearTo.set(clearFrom.x + clearArm.x / h * Math.cos(e) * L * k, clearFrom.y + Math.sin(e) * L * k, clearFrom.z + clearArm.z / h * Math.cos(e) * L * k); };
    const free = (lift) => clearView.reach(clearFrom, at(lift, 1)).d / L;
    // Indoors nothing may grab the camera: it eases in, and looks over only when it would be right behind the player.
    const soft = foot && !!overlook.place?.indoors;
    let lift = 0, best = free(0);
    for (const up of [.3, .6, .9]) { if (best >= (soft ? .3 : .62)) break; const k = free(up); if (k > best + .05) { best = k; lift = up; } }
    const snap = !camReady || !dt || reduced();
    clear.lift += (lift - clear.lift) * (snap ? 1 : ease(dt, .22));
    if (Math.abs(clear.lift - lift) < .004) clear.lift = lift;
    const room = clear.lift === lift ? best : free(clear.lift);
    clear.k = snap || (room < clear.k && !soft) ? room : room < clear.k ? clear.k + (room - clear.k) * ease(dt, .14) : clear.k + (room - clear.k) * ease(dt, .4);
    camPos.copy(at(clear.lift, clear.k));
    // What moves (cars, people) isn't in the index: the camera rises over it.
    let over = 0;
    for (const b of bodies()) {
      if (!b.ref) continue;
      const dx = camPos.x - b.x, dz = camPos.z - b.z, s = Math.sin(b.yaw), c = Math.cos(b.yaw);
      if (Math.abs(dx * s + dz * c) < b.hl + .5 && Math.abs(dx * c - dz * s) < b.hw + .5) over = Math.max(over, py + (b.kind === "van" ? 3 : 2.3) - camPos.y);
    }
    for (const b of townsfolkNear(camPos.x, camPos.z, 1)) if (Math.hypot(b.x - camPos.x, b.z - camPos.z) < .85) over = Math.max(over, py + 2.15 - camPos.y);
    if (!foot && clear.k * L < 3.4) over = Math.max(over, (3.4 - clear.k * L) * .5);   // not into its own roof
    clear.over += (over - clear.over) * (snap ? 1 : ease(dt, over > clear.over ? .06 : .4));
    camPos.y += clear.over;
  }
  function keepCameraInStreet(target = state) {
    roof.set(target.x, target.y ?? 2.4, target.z);
    cameraBoom.subVectors(camPos, roof);
    let reach = cameraBoom.length();
    cameraBoom.normalize();
    const gx = Math.floor(target.x / CELL), gz = Math.floor(target.z / CELL);
    for (let i = gx - 1; i <= gx + 1; i++) for (let j = gz - 1; j <= gz + 1; j++) {
      const bucket = OB.get(i * 100000 + j);
      if (!bucket) continue;
      for (const ob of bucket) {
        const b = ob.box;
        if (!b) continue;
        const dx = target.x - b.x, dz = target.z - b.z;
        if (dx * dx + dz * dz > (reach + b.half + .4) ** 2) continue;
        const c = Math.cos(b.yaw), s = Math.sin(b.yaw);
        localBoom.origin.set(dx * c - dz * s, roof.y, dx * s + dz * c);
        localBoom.direction.set(cameraBoom.x * c - cameraBoom.z * s, cameraBoom.y, cameraBoom.x * s + cameraBoom.z * c);
        facadeBox.min.set(-b.w / 2, 0, -b.d / 2);
        facadeBox.max.set(b.w / 2, b.h, b.d / 2);
        if (localBoom.intersectBox(facadeBox, wallHit))
          reach = Math.min(reach, Math.max(0, wallHit.distanceTo(localBoom.origin) - .45));
      }
    }
    camPos.copy(roof).addScaledVector(cameraBoom, reach);
  }
  const paintKeys = Object.keys(mats);
  const endpoints = Object.fromEntries(Object.entries(PALETTES.day)
    .filter(([, value]) => typeof value === "string")
    .map(([key, day]) => [key, [new T.Color(day), new T.Color(PALETTES.night[key])]]));
  const paint = new T.Color();
  let wasIndoors = false, paintedMix = -1, paintedWarm = -1, lightLow = 1, lightsOn = 1;
  const sunGoal = new T.Vector3(), sunNow = sunAt(DAY_START, new T.Vector3()), moonNow = new T.Vector3();
  const goldTop = new T.Color("#626e99"), goldHaze = new T.Color("#ffc190"), goldSun = new T.Color("#ffac5e"),
    goldSky = new T.Color("#ffe9d3"), goldGround = new T.Color("#ac997e");
  let camReady = false, camYaw = 0, tubeK = 0;
  // The chase camera looks a little into bends (at most 3 degrees), lags more
  // at speed and widens by up to 4 degrees; none of it under reduced motion.
  const BEND = 3 * Math.PI / 180, WIDEN = 4;
  let camTurn = 0, camLean = 0, camFast = 0, camYawWas = null;
  const tubeAt = new T.Vector3();
  // The body's springs (k 110, critically damped: it settles without swinging
  // back): it rolls in corners (at most 1.8 degrees, reached at 9 m/s/s across,
  // so a small correction stays small), pitches under braking and acceleration
  // (1.5), and bobs once over a kerb or a knock.
  // The body only, never the camera; nothing under reduced motion or on foot.
  const BODY = { k: 110, c: 2 * Math.sqrt(110), roll: 1.8 * Math.PI / 180, pitch: 1.5 * Math.PI / 180 };
  const body = { r: 0, rv: 0, p: 0, pv: 0, y: 0, yv: 0, v: 0, yaw: 0, off: false, knock: 0 };
  function bodyStep(dt) {
    const b = body, still = !dt || reduced() || !!overlook?.mode;
    if (still) { b.r = b.rv = b.p = b.pv = b.y = b.yv = 0; }
    else {
      const h = Math.min(dt, .05), yr = Math.atan2(Math.sin(state.yaw - b.yaw), Math.cos(state.yaw - b.yaw)) / h, acc = (state.v - b.v) / h;
      const tr = clamp(state.v * yr / 9, -1, 1) * BODY.roll, tp = clamp(-acc / 4.5, -1, 1) * BODY.pitch;
      if ((state.offroad !== b.off || state.rollT > b.knock) && Math.abs(state.v) > 2) b.yv -= .49 * Math.min(Math.abs(state.v) / 10, 1);
      for (let n = Math.ceil(h / (1 / 120)), i = 0; i < n; i++) {
        const k = h / n;
        b.rv += (BODY.k * (tr - b.r) - BODY.c * b.rv) * k; b.r += b.rv * k;
        b.pv += (BODY.k * (tp - b.p) - BODY.c * b.pv) * k; b.p += b.pv * k;
        b.yv += (-BODY.k * b.y - BODY.c * b.yv) * k; b.y += b.yv * k;
      }
    }
    b.v = state.v; b.yaw = state.yaw; b.off = state.offroad; b.knock = state.rollT || 0;
    car.body(clamp(b.r, -BODY.roll, BODY.roll), clamp(b.p, -BODY.pitch, BODY.pitch), clamp(b.y, -.05, .05));
  }
  function draw(dt = 0) {
    const p = { x: state.x, z: state.z }, yaw = state.yaw;
    const altitude=state.path===ridge ? ridge.elevation(state.s) : 0;
    const q=state.path===ridge ? ridge.sample(state.s) : null;
    const slope=q ? (ridge.elevation(state.s+1)-ridge.elevation(state.s-1))*.5 : 0;
    const plane=(x,z)=>q?altitude+slope*((x-p.x)*q.tx+(z-p.z)*q.tz):0;
    car.group.position.set(p.x, altitude, p.z);
    car.group.rotation.order="YXZ";
    car.group.rotation.x=-Math.atan(q ? slope*(q.tx*Math.sin(yaw)+q.tz*Math.cos(yaw)):0);
    car.group.rotation.y = yaw;
    car.group.rotation.z = roll(state.rollT) + Math.atan(q ? slope*(q.tx*Math.cos(yaw)-q.tz*Math.sin(yaw)):0);
    if (car.body) bodyStep(dt);
    car.steer?.(state.steer, state.auto);
    car.dog(state, dt, reduced(),weather.kind);
    const turn = state.path===ring || (state.path===meadow && (Math.abs(state.s-sStop)<27 || state.s>=sCity)) ||
      state.path===loop && Math.min(state.s,loop.length-state.s)<22;
    signalLit=cabin.frame(state,dt,reduced(),turn,!overlook?.mode);
    coastalDial.frame(state.cam==="inside"&&!overlook?.mode,dt,reduced());
    // The sun by day and the moon by night light the world; near the
    // horizon both fade, so the shadows never swing round at dusk.
    sunAt(state.clock, sunGoal); sunNow.lerp(sunGoal, camReady && dt ? ease(dt, .35) : 1).normalize();
    const lightDir = state.mix < .5 ? sunNow : moonNow.copy(sunNow).negate();
    // The light that casts turns in .2 degree steps: turned a little every frame, every shadow edge crawls.
    if (!(shadeDir.angleTo(lightDir) < .0035)) shadeDir.copy(lightDir);
    // Shade is drawn round what is being looked at: the walkers, wherever they are, or the road ahead of the car.
    if (overlook?.mode) shadeAt.copy(overlook.focus);
    else { camera.getWorldDirection(shadeAt).setY(0).normalize().multiplyScalar(22); shadeAt.x += p.x; shadeAt.y = altitude; shadeAt.z += p.z; }
    // It moves in whole texels of the shadow map, counted from an anchor near here, so edges hold still.
    shadeR.set(shadeDir.z, 0, -shadeDir.x).normalize(); shadeU.set(shadeDir.x, Math.max(12 / 160, shadeDir.y), shadeDir.z).normalize().cross(shadeR);
    if (Math.abs(shadeAt.x - shadeAnchor.x) > 64 || Math.abs(shadeAt.z - shadeAnchor.z) > 64) shadeAnchor.set(Math.round(shadeAt.x / 64) * 64, 0, Math.round(shadeAt.z / 64) * 64);
    for (const v of [shadeR, shadeU]) { const t = 2 * SHADE / SHADE_MAP, at = shadeAt.dot(v) - shadeAnchor.dot(v); shadeAt.addScaledVector(v, Math.round(at / t) * t - at); }
    sun.position.set(shadeAt.x + shadeDir.x * 160, shadeAt.y + Math.max(12, shadeDir.y * 160), shadeAt.z + shadeDir.z * 160); sun.target.position.copy(shadeAt);
    lightLow = clamp(lightDir.y * 5, 0, 1);
    // The moon rides lower than the sun did, so from the terrace it hangs over the city and the sea.
    MOON.copy(sunNow).negate(); MOON.y = Math.abs(MOON.y) * .45; MOON.setLength(2000);
    if (overlook) overlook.night = state.mix;

    if (state.cam === "inside") {
      // Whose eyes: the player's ("mine") or the passenger's, in whichever
      // seat that figure has. The driver's seat is on the left (traffic
      // keeps right), the other front seat on the right.
      const lk = yaw + state.look, fx = Math.sin(yaw), fz = Math.cos(yaw), side = camInDriverSeat() ? 1 : -1;
      // Looking down, the head tips forward and back a little, as a real one
      // does, so the lap (and Biscuit on it) comes into view.
      const down = clamp(-state.pitch, 0, 1);
      camPos.set(p.x - fx * (.2 + down * .1) + side * fz * .38, 1.22 + down * .05, p.z - fz * (.2 + down * .1) - side * fx * .38);
      camLook.set(camPos.x + Math.sin(lk) * 10, state.pitch < 0 ? camPos.y + Math.tan(state.pitch) * 10 : 1.24 + state.pitch * 6, camPos.z + Math.cos(lk) * 10);
      camYaw = yaw;
    } else {
      // Behind the car, turned by however far the view has been turned. The
      // car's own heading is followed gently; the look is not smoothed.
      let dy = yaw - camYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      const calm = !camReady || reduced() || !dt;
      camFast = calm ? 0 : clamp(Math.abs(state.v) / 18, 0, 1);
      camYaw += dy * (calm ? 1 : ease(dt, .14 + .12 * camFast));
      const turn = calm || camYawWas == null ? 0 : Math.atan2(Math.sin(yaw - camYawWas), Math.cos(yaw - camYawWas)) / dt;
      camYawWas = yaw;
      camTurn += (turn - camTurn) * (calm ? 1 : ease(dt, .35));
      camLean = calm ? 0 : clamp(camTurn * .3, -BEND, BEND) * Math.min(1, Math.abs(state.v) / 6);
      const ang = camYaw + state.look, el = clamp(.25 + state.pitch, .06, .8), r = 9.3;
      const fx = Math.sin(ang), fz = Math.cos(ang);
      camPos.set(p.x - fx * r * Math.cos(el), 1.3 + r * Math.sin(el), p.z - fz * r * Math.cos(el));
      camLook.set(p.x + Math.sin(ang + camLean) * 7, 1.3, p.z + Math.cos(ang + camLean) * 7);
      if (state.path === meadow && !clearView && state.s >= sCity) keepCameraInStreet();
      // In the tunnel: low, close behind, inside the tube (above it the hill
      // is an empty shell). Blends in from 8 m before the portal and out
      // 12 m after the far one.
      const inTube = state.path === meadow && Math.abs(state.d) < 7 ?
        clamp(Math.min(state.s - (sT0 - 12), (sT1 + 12) - state.s) / 8, 0, 1) : 0;
      tubeK += (inTube - tubeK) * (camReady && !reduced() ? ease(dt, .25) : 1);
      if (tubeK > .001) {
        const tangent = meadow.sample(state.s), yw = Math.sin(yaw), yz = Math.cos(yaw);
        const along = yw*tangent.tx + yz*tangent.tz;
        const across = -yw*tangent.tz + yz*tangent.tx;
        const q = meadow.point(state.s - 6.5*along, clamp(state.d - 6.5*across,-3.4,3.4));
        camPos.lerp(tubeAt.set(q.x, 2.5, q.z), tubeK);
        camLook.lerp(tubeAt.set(p.x + yw * 8, 1.3, p.z + yz * 8), tubeK);
      }
    }
    camPos.y+=plane(camPos.x,camPos.z);
    camLook.y+=plane(camLook.x,camLook.z);
    const cut = !camReady;
    if (overlook?.mode) {
      camPos.copy(overlook.eye);
      camLook.copy(overlook.focus);
      // Dragged below level: the gaze tips up to the sky, from the same low camera.
      gazeUp = Math.max(0, .05 - overlook.gaze.pitch);
      if (!clearView && (overlook.place?.id==="town" || overlook.place?.bay) && !overlook.place?.ownCamera) keepCameraInStreet(camLook);
    }
    if (clearView && !overlook?.place?.ownCamera && (overlook?.mode ? !fairfield?.fair.riding && !fairfield?.fair.cinema.watching : state.cam === "chase" && tubeK < .001)) keepClear(cut ? 0 : dt, plane(p.x,p.z));
    camReady = true;
    camera.position.copy(camPos);
    const fov = 62 + (state.cam === "chase" && !overlook?.mode ? Math.round(WIDEN * camFast * camFast * 4) / 4 : 0);
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    if (state.bump > 0 && !reduced()) {
      const a = (state.bump / .35) * (.04 + .14 * (state.shake || 0));
      camera.position.y += Math.sin(state.bump * 70) * a; camera.position.x += Math.sin(state.bump * 53) * a * .6;
    }
    if (gazeUp > 0 && overlook?.mode) { const flat = Math.hypot(camLook.x - camPos.x, camLook.z - camPos.z); camLook.y = camPos.y + flat * Math.tan(Math.min(1.35, Math.atan2(camLook.y - camPos.y, flat) + gazeUp)); }
    camera.lookAt(camLook);
    sky.position.copy(camera.position); stars.position.copy(camera.position);
    drawStar();
    moon.position.copy(camera.position).addScaledVector(MOON, skyK);
    car.cabin(state.cam === "inside", state.auto, camInDriverSeat(), !!overlook?.mode);
    car.signal?.(!overlook?.mode && !!state.stopping, !overlook?.mode && state.v < -.1);
    // Off when everyone has got out (the theme repaint only runs as the light changes).
    if (lightsOn !== (overlook?.mode ? 0 : 1)) { lightsOn = overlook?.mode ? 0 : 1; car.lights(state.mix, lightsOn); }

    paintTheme();
    const shelter = overlook?.shelter;
    const hideParticles = reduced() || state.inTunnel || !!overlook?.place?.indoors;
    pass.terrace.atmosphere(camera,hideParticles,weather.snow,shelter);
    weather.draw(camera,tier,hideParticles,state.mix,shelter);
    storm.step(dt, weather, { still: reduced(), path: state.path, s: state.s, x: p.x, y: altitude, z: p.z, yaw, camera, sun: sunNow, night: state.mix, driving: !overlook?.mode, roofed: (road, s) => road === meadow && s > sT0 - 2 && s < sT1 + 2 });
    duneGrass(camera.position.x,camera.position.z,tier,reduced());
    // The title's lens shift: the picture slides into the space the title leaves free, and eases back when a drive starts.
    lens.x += (lens.tx - lens.x) * (reduced() || !dt ? 1 : ease(dt, .2));
    if (!lens.tx && Math.abs(lens.x) < .5) { lens.x = 0; if (lens.on) { lens.on = false; camera.clearViewOffset(); } }
    else { lens.on = true; const W = canvas.clientWidth, H = canvas.clientHeight; camera.setViewOffset(W, H, -lens.x, 0, W, H); }
    ice?.reflect(renderer,camera,tier>0);
    harbour?.reflect(renderer, camera, tier > 0);
    strings?.draw(renderer,camera,tier,harbour?.reflecting,wind.value);
    present();
    hud();
  }
  // The streak: from up and to one side, across and a little down; its
  // head runs ahead of a fading tail.
  const sv = new T.Vector3(), sUp = new T.Vector3(0, 1, 0), sRight = new T.Vector3();
  function drawStar() {
    const on = star.t >= 0 && star.t < 1 && !reduced();
    star.line.visible = on;
    if (!on) return;
    if (star.fresh) {
      camera.getWorldDirection(sv); sv.y = 0; sv.normalize();
      sRight.crossVectors(sv, sUp).normalize();
      star.a.copy(camera.position).addScaledVector(sv, 300).addScaledVector(sUp, 150).addScaledVector(sRight, -130);
      star.b.copy(star.a).addScaledVector(sRight, 240).addScaledVector(sUp, -70);
      star.fresh = false;
    }
    const pos = star.line.geometry.getAttribute("position"), t = easeOutCubic(star.t);
    const hx = star.a.x + (star.b.x - star.a.x) * t, hy = star.a.y + (star.b.y - star.a.y) * t, hz = star.a.z + (star.b.z - star.a.z) * t;
    pos.setXYZ(0, hx, hy, hz);
    pos.setXYZ(1, hx - (star.b.x - star.a.x) * .3, hy - (star.b.y - star.a.y) * .3, hz - (star.b.z - star.a.z) * .3);
    pos.needsUpdate = true;
    star.line.material.opacity = Math.sin(star.t * Math.PI);
  }
  const easeOutCubic = (x) => 1 - (1 - x) ** 3;
  // The player's seat is the driver's unless the autopilot drives; the passenger has the other.
  function camInDriverSeat() { return (state.seat === "mine") !== state.auto; }

  function paintTheme() {
    // Quantised, so a long dusk repaints a few times a second, not every frame.
    const m = Math.round(state.mix * 200) / 200, warm = Math.round(warmthAt(state.clock) * 48) / 48, D = PALETTES.day, N = PALETTES.night;
    // The tunnel changes light intensity even on a drive that stays in one theme.
    hemi.intensity = (D.hemi + (N.hemi - D.hemi) * m) * state.dim * (1 - .28 * warm * (1 - m)) * (1 + .3 * warm * m) * (1 + .5 * (1 - weather.shade) * (1 - m));
    if (state.cam === "inside" && !overlook?.mode) hemi.intensity *= 1 + .3 * (1 - m);   // the cabin has only the sky's light
    sun.intensity = (D.sun + (N.sun - D.sun) * m) * state.dim * (.25 + .75 * lightLow);
    sky.material.uniforms.sun.value.copy(sunNow);
    sun.intensity *= weather.shade;
    scene.fog.near=TIERS[tier].near*weather.visibility;
    scene.fog.far=TIERS[tier].far*weather.visibility;
    hemi.intensity *= 1 + 1.5 * storm.flash;
    const indoors = !!loft?.inside();
    if (indoors !== wasIndoors) { wasIndoors = indoors; paintedMix = -1; }
    if (indoors) hemi.intensity = 1.9 * m * loft.rooms.cosy() + 1.75 * (1 - m);   // its lamps, not the moon
    facade.light(m,reduced()?0:Math.floor(state.clock*211));
    if (m === paintedMix && warm === paintedWarm && weatherKey===weather.paintKey + storm.flash) return;
    weatherKey=weather.paintKey + storm.flash;
    paintedMix = m; paintedWarm = warm;
    const c = (k) => paint.lerpColors(endpoints[k][0], endpoints[k][1], m);
    for (const k of paintKeys) mats[k].color.copy(c(k));
    const season=Number(dialog.dataset.season??1);
    const meadowTone=["#91b374","#b9bc6e","#d7a259","#d5e4de"][season];
    mats.meadow.color.lerp(paint.set(meadowTone),1-m);
    mats.ground.color.lerp(paint, (season===3?.89:.52)*(1-m));
    scene.background.copy(c("sky"));
    sky.material.uniforms.top.value.set(SKY.day[0]).lerp(new T.Color(SKY.night[0]), m);
    sky.material.uniforms.horizon.value.copy(c("fog"));
    sky.material.uniforms.glow.value = 1 - m;
    // By day the zenith a touch deeper, and the haze toward the sun.
    sky.material.uniforms.top.value.multiplyScalar(1 - .04 * (1 - m));
    sky.material.uniforms.haze.value = 1 - m;
    scene.fog.color.copy(c("fog"));
    hemi.color.copy(c("hemiSky")); hemi.groundColor.copy(c("hemiGround"));
    if (indoors) { hemi.color.lerp(paint.set("#ffe2bd"), m); hemi.groundColor.lerp(paint.set("#9a7457"), m); }
    sun.color.set(m > .5 ? "#9fb4dc" : "#ffe7c2");
    if (warm > 0) {
      // The golden hour: a peach horizon under a violet top, warm light.
      const u = sky.material.uniforms, k = warm * (1 - m * .6);
      u.top.value.lerp(goldTop, k * .8); u.horizon.value.lerp(goldHaze, k); u.sunset.value = warm;
      scene.fog.color.lerp(goldHaze, k * .85);
      sun.color.lerp(goldSun, k); hemi.color.lerp(goldSky, k); hemi.groundColor.lerp(goldGround, k);
    } else sky.material.uniforms.sunset.value = 0;
    weather.lighting(sky.material.uniforms,scene.fog,mats.road,storm.flash);
    storm.paint(m, scene.fog.color, lampMat.color); kites?.paint(m);
    lampMat.color.copy(c("lamp"));
    strings?.paint(m);
    cloudMat.color.copy(c("cloud"));
    litMat.color.copy(c("city"));
    cityLife.paint(m); shopfronts.paint(m); doorways.paint(m); fairfield?.paint(m); loft?.paint(m);
    paintLand(m);
    starMat.opacity = clamp((m - .35) / .65, 0, 1); moon.material.opacity = m;
    car.lights(m, lightsOn);
  }

  /* ---- the HUD -------------------------------------------------------- */

  const placeEl = $("drivePlace"), speedEl = $("driveSpeed"), gearEl = $("driveGear"), toastEl = $("driveToast"), exitsEl = $("driveExits");
  const conditionsEl = $("driveConditions");
  let lastMinute = -1, lastForecast = "";
  const lever = $("driveThrottle"), knob = $("driveWheelKnob");
  let lastPlace = "", lastSpeed = -1, lastGear = "", toastTimer = 0;
  /*
    THE PLACE NAME holds still. locate() picks the nearest road every frame,
    so near a junction it can flick between two names; a new name must hold
    for PLACE_HOLD ms before the label changes. The change itself is a short
    crossfade (out 120ms, in 200ms, opacity and a 2px blur), none under
    reduced motion.
  */
  const PLACE_HOLD = 1200;
  let pendingPlace = "", pendingSince = 0;
  function showPlace(text) {
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (calm || !placeEl.animate) { placeEl.textContent = text; return; }
    placeEl.getAnimations().forEach(a => a.cancel());
    const out = placeEl.animate([{ opacity: 1, filter: "blur(0)" }, { opacity: 0, filter: "blur(2px)" }],
      { duration: 120, easing: "cubic-bezier(.23, 1, .32, 1)", fill: "forwards" });
    out.onfinish = () => {
      placeEl.textContent = text;
      out.cancel();
      placeEl.animate([{ opacity: 0, filter: "blur(2px)" }, { opacity: 1, filter: "blur(0)" }],
        { duration: 200, easing: "cubic-bezier(.23, 1, .32, 1)" });
    };
  }

  const PLACES = { placeRidge: "Cinder Pass", placeRoundabout: "Windmill Circle", placeLane: "Salt Marsh",
    placeMeadow: "Orchard Road", placeTunnel: "Sea Tunnel", placeCoast: "Coast Road", placeCity: "Harbor Town",
    placeBridge: "Tower Bridge", placeFarBank: "Harbor Town · south bank" };
  function updatePlace() {
    let key;
    if (state.path === ridge) key = "placeRidge";
    else if (state.path === home.turn) key = "placeFarBank";
    else if (state.path === ring || state.path === home.entry || state.path === home.exit) key = "placeRoundabout";
    else if (state.path === loop) key = "placeLane";
    else if (state.s < sT0) key = "placeMeadow";
    else if (state.s < sT1) key = "placeTunnel";
    else if (state.s < sCity) key = "placeCoast";
    else if (state.s < sBridge0) key = "placeCity";
    else if (state.s < sBridge1) key = "placeBridge";
    else key = "placeFarBank";
    state.place = state.returning && key === "placeRidge" ? say("placeRidgeBack", "Back up Cinder Pass") : say(key, PLACES[key]);
    if(state.path===ridge)state.place=pass.label(state.s);
    if (fairfield && state.x < -809.5 && state.x > -1130 && state.z > 1200 && state.z < 1420) state.place = WORDS.fairfield.district;
    state.placeKey = key;
    // A line the first time the player reaches a place on a drive:
    // words.js reach<Place> (reachRoundabout, reachCoast, ...).
    // Missing or empty: nothing. Never over another toast.
    if (state.started && !state.ended) moment("reach" + key.slice(5), say("reach" + key.slice(5), ""));
  }

  const outingPanel = $("driveOuting"), activities = $("driveActivities"), parkButton = $("drivePark");
  const outingAction=$("driveOutingAction"), dogButton=$("driveDogButton"), dogActions=$("driveDogActions"), reboard=$("driveReboard");
  const skipperButton=$("driveSkipper");
  const winterStop=()=>overlook?.place?.id||"cliff";
  skipperButton.addEventListener("click",()=>{
    if(overlook?.mode!=="walk" || packDepth<=.6)return;
    const id=winterStop(), prior=skippers.get(id), outfit=prior?1-prior.outfit:0;
    const model=packedSnow(outfit ?
      {body:"chubby",hat:"bucket",arms:"forked",eyes:"happy",mouth:"o",nose:"carrot-bent",scarf:"red",extras:["broom"]} :
      {body:"three",hat:"beanie-mint",arms:"mittens",eyes:"coal",mouth:"smile",nose:"carrot-long",scarf:"mint-stripe",extras:["buttons"]});
    model.outfit=outfit;model.age=reduced()?20:0;model.pose(model.age);
    overlook.anchorSkipper(model.root);prior?.dispose();world.add(model.root);skippers.set(id,model);
    syncOuting();
  });
  const outingPlaces = {bench:"Sunset bench", picnic:"Picnic lawn", walk:"Cliff lookout"};
  const outingName = mode => overlook.place?.name || (mode==="bench" && state.mix>.5 ? "Starlit bench" : outingPlaces[mode]);
  // Each stop checks its own marked footprint and accepts either direction of travel.
  // Where a body at (x, z) stands once it is out of everything near it. null: it was clear.
  function bodyClear(x, z, place) {
    if (place.ownWalls?.(x,z) || place.aloft || Math.abs(place.height(x,z)-place.height(state.x,state.z))>3) return null;
    const body = .24, x0 = x, z0 = z, gx = Math.floor(x / CELL), gz = Math.floor(z / CELL);
    const out = (cx, cz, r) => { const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz); if (d >= r) return; x = cx + (d > .001 ? dx / d : 1) * r; z = cz + (d > .001 ? dz / d : 0) * r; };
    const kept = (cx, cz, r) => [place.seats, place.actions].some((l) => l?.some((q) => Math.hypot(q.x - cx, q.z - cz) < r + .55));
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const ob of OB.get((gx + a) * 100000 + gz + b) || []) {
      if (ob.box) {
        const q = ob.box, c = Math.cos(q.yaw), s = Math.sin(q.yaw), dx = x - q.x, dz = z - q.z, u = dx * c - dz * s, w = dx * s + dz * c, hw = q.w / 2 + body, hd = q.d / 2 + body;
        if (Math.abs(u) >= hw || Math.abs(w) >= hd || kept(x, z, 0)) continue;
        const side = hw - Math.abs(u) < hd - Math.abs(w), nu = side ? (Math.sign(u) || 1) * hw : u, nw = side ? w : (Math.sign(w) || 1) * hd; x = q.x + nu * c + nw * s; z = q.z - nu * s + nw * c;
      } else if (ob.r < 1.4 && Math.abs(ob.x - x) < 2 && Math.abs(ob.z - z) < 2 && !kept(ob.x, ob.z, ob.r)) out(ob.x, ob.z, Math.min(ob.r, .9) + body);
    }
    const fx = Math.sin(state.yaw), fz = Math.cos(state.yaw); for (const o of [-1.55, -.55, .55, 1.55]) out(state.x + fx * o, state.z + fz * o, 1.12);
    for (const p of townsfolkNear(x, z, 3)) out(p.x, p.z, .5);
    return Math.abs(x - x0) + Math.abs(z - z0) > 1e-4 ? [x, z] : null;
  }
  if (overlook) overlook.solids = bodyClear;
  if (overlook) overlook.faces = (name) => {
    const face = kit?.getObjectByName(name + "DriveHeadMesh")?.clone(true);
    face?.traverse((o) => { if (o.isMesh) o.material = kitMat(o.material); });
    return face;
  };
  // OUT IN THE OPEN. On foot they may go anywhere a person could: over kerbs, lawns, roads and fields. What
  // stops them can be seen: water, a hillside, a wall, a fence, a hedge. A probe at knee height finds it, so
  // anything lower is stepped over, and they slide along what they meet. ROAM m from the car they turn back.
  const ROAM = 90, KNEE = .45, GIRTH = .26, feetAt = new T.Vector3(), spotAt = new T.Vector3();
  const footing = (x, z) => (!wet(x, z) || onBridge(x, z)) && hillAt(x, z) < .9;
  function openGround(x, z, from, place) {
    const door = overlook.door; if (!door) return null;
    // On a place's own floor its own plan holds. Coming in from outside, only where that floor is.
    if (place.yard?.(x, z)) {
      if (!from || place.yard(from.x, from.z)) return null;
      place.bound(spotAt, x, z);
      return Math.hypot(spotAt.x - x, spotAt.z - z) < .4 ? [spotAt.x, spotAt.z] : [from.x, from.z];
    }
    if (from) {
      let dx = x - from.x, dz = z - from.z, l = Math.hypot(dx, dz);
      // Twice, for an inside corner; a third wall in the way and they stand still.
      for (let k = 0; clearView && l > 1e-5; k++) {
        const h = clearView.step(feetAt.set(from.x, floorAt(from.x, from.z) + KNEE, from.z), dx / l, dz / l, l + GIRTH);
        if (!h) break;
        if (k === 2) return [from.x, from.z];
        const into = dx * h.x + dz * h.z; dx -= into * h.x; dz -= into * h.z; l = Math.hypot(dx, dz);
      }
      x = from.x + dx; z = from.z + dz;
      const far = Math.hypot(x - door.x, z - door.z);
      if (far > (place.far || ROAM) && far > Math.hypot(from.x - door.x, from.z - door.z)) {
        if (from === overlook.gaze) toast("roam", say("roam", "That’s far enough from the car."), true);
        return [from.x, from.z];
      }
      // Along the water's edge or the foot of a hill: whichever way is still ground.
      if (!footing(x, z)) { if (footing(x, from.z)) z = from.z; else if (footing(from.x, z)) x = from.x; else return [from.x, from.z]; }
    } else if (!footing(x, z)) return null;
    const p = spotAt.set(x, 0, z); place.clear(p);
    const out = bodyClear(p.x, p.z, place) || [p.x, p.z];
    return footing(...out) ? out : from ? [from.x, from.z] : null;
  }
  // The paving underfoot, where no stop has its own.
  function floorAt(x, z) {
    if (!outsidePlazas(x, z, 0)) return .125;
    const street = streetGap(x, z), road = roadGap(x, z);
    if (street < 0 || road < 0) return .05;
    return Math.max(0, hillAt(x, z)) + (street < 2.2 ? .13 : .04);
  }
  // The paving, turf, tread or step drawn there, near the height the plan gives (null: nothing but the plan).
  let underfoot = null;
  const drawnFloor = (x, y, z) => underfoot?.below(x, y + .32, z, .75)?.y ?? null;
  if (overlook) overlook.open = { free: openGround, floor: floorAt, drawn: drawnFloor };
  function parkedBay() {
    if (!overlook || !state.started || state.ended || state.auto || Math.abs(state.v)>.15) return null;
    const bay = state.path===ridge ? pass.bay : state.path===loop ? walks?.mastBay : null;
    if (bay && Math.abs(state.s-(state.path===ridge ? pass.summit : bay.stop.s))<2 &&
        Math.abs(state.d-5.58)<.56 && Math.abs(Math.cos(state.yaw-bay.yaw))>.95) return bay;
    if (harbour?.bayAt(state.x,state.z,state.yaw)) return harbour;
    const plaza=plazas?.at(state.x,state.z,state.yaw);
    if (plaza) return plaza;
    if (loft?.at(state.x,state.z,state.yaw)) return loft.stop;
    const spaceOf=fairfield?.parking.at(state.x,state.z,state.yaw);
    if (spaceOf) return visit.places.find(p=>p.id===spaceOf);
    if (state.path!==meadow || Math.abs(Math.abs(state.d)-stallCentre)>.65) return null;
    const q = meadow.sample(state.s);
    if (Math.abs(Math.sin(state.yaw)*q.tx + Math.cos(state.yaw)*q.tz)<.94) return null;
    return parkingBays.find(b=>b.side*state.d>0 && state.s>b.start+2.1 && state.s<b.end-2.1 &&
      (b.free==null || Math.abs(state.s-b.start-(b.free+.5)*parking.stall)<.95));
  }
  const pipButton=$("drivePipButton");
  // The car's fit-out (this session only), chosen on the title over the live car.
  const fitOut={};
  dialog.querySelectorAll("[data-car-fit]").forEach(s=>s.addEventListener("change",()=>{fitOut[s.dataset.carFit]=s.value;cabin.fit(fitOut);draw();}));
  // Which of the two the player is, at the wheel and on foot (this session only).
  const whoButtons = dialog.querySelectorAll("[data-play-as]");
  whoButtons.forEach((b) => b.addEventListener("click", () => {
    const other = b.dataset.playAs === "guy";
    whoButtons.forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.playAs === b.dataset.playAs)));
    car.playAs?.(other); overlook?.playAs(other); draw();
  }));
  // The title's dog switches (this session only): who rides and who walks.
  const dogsAlong = { biscuit: true, pip: true };
  dialog.querySelectorAll("[data-dog-along]").forEach((b) => b.addEventListener("click", () => {
    const who = b.dataset.dogAlong, other = who === "biscuit" ? "pip" : "biscuit";
    dogsAlong[who] = !dogsAlong[who];
    if (!dogsAlong.biscuit && !dogsAlong.pip) dogsAlong[other] = true;   // one dog always comes
    dialog.querySelectorAll("[data-dog-along]").forEach((x) => x.setAttribute("aria-pressed", String(dogsAlong[x.dataset.dogAlong])));
    car.setAlong?.(dogsAlong.biscuit, dogsAlong.pip); overlook?.along?.(dogsAlong.biscuit, dogsAlong.pip); draw();
  }));
  let selectedDog="Biscuit";
  function dogMenu(open,who="Biscuit") {
    selectedDog=who;
    dogActions.hidden=!open;
    dogActions.setAttribute("aria-label","Ask "+who);
    dogButton.setAttribute("aria-expanded",String(open && who==="Biscuit"));
    pipButton.setAttribute("aria-expanded",String(open && who==="Pip"));
    showControl($("driveFetch"),who==="Biscuit" && overlook.canFetch() && !reduced());
  }
  function showControl(button,visible) {
    if (button.hidden!==!visible) button.hidden=!visible;
  }
  // The dog's pill while it does what was asked: its name stays, small, over what it is doing,
  // and a hairline under it runs down for as long as it keeps doing it.
  function doingPill(btn, name, label, dur) {
    const acting = !!label && label !== name, text = acting ? label : name;
    if (btn.textContent === text) return;
    btn.textContent = text;
    btn.classList.remove("is-doing");
    if (acting) { btn.dataset.who = name; btn.style.setProperty("--dur", `${Math.max(1, dur || 3).toFixed(2)}s`); void btn.offsetWidth; btn.classList.add("is-doing"); }
    else delete btn.dataset.who;
    btn.animate?.(reduced() ? [{ opacity: .6 }, { opacity: 1 }] : [{ filter: "blur(2px)", opacity: .6 }, { filter: "blur(0px)", opacity: 1 }], { duration: 200, easing: "cubic-bezier(.23, 1, .32, 1)" });
  }
  function syncOuting() {
    const mode=overlook.mode;
    showControl(skipperButton,mode==="walk" && packDepth>.6);
    const labelSnow=skippers.has(winterStop())?"Change snow skipper":"Make a snow skipper";
    if(skipperButton.textContent!==labelSnow)skipperButton.textContent=labelSnow;
    if (dialog.dataset.outing!==mode) {
      if (mode) dialog.dataset.outing=mode;
      else delete dialog.dataset.outing;
      paintedMix=-1;
      lastPlace=mode?outingName(mode):state.place;
      placeEl.getAnimations?.().forEach(animation=>animation.cancel());
      placeEl.textContent=lastPlace;
    }
    showControl(activities,!!mode);showControl(parkButton,!mode);
    dialog.toggleAttribute("data-seated",overlook.seated);
    if (!mode) return;
    const label=overlook.actionLabel();
    showControl(outingAction,!!label);
    if (outingAction.textContent!==label) outingAction.textContent=label;
    showControl(dogButton,true);
    doingPill(pipButton,"Pip",overlook.pipLabel,3.4);
    showControl($("driveFetch"),selectedDog==="Biscuit" && dogsAlong.biscuit && overlook.canFetch() && !reduced());
    doingPill(dogButton, "Biscuit", overlook.dogLabel, overlook.dogDur);
    if (!dogsAlong.biscuit) showControl(dogButton, false);
    if (!dogsAlong.pip) showControl(pipButton, false);
    showControl(reboard,overlook.canReturn());
  }
  // Open the doors, do it, shut them. Without doors: just do it.
  function throughDoors(wait,then) {
    mixer?.door(true);
    if(doors)doors.swing(wait,then,()=>mixer?.door(false)); else then();
  }
  function endOuting() {
    closeOrder();if(!doors)mixer?.door(false);overlook.leave();dogMenu(false);syncOuting();camReady=false;
    clearOutingInput();
  }
  function clearOutingInput() {
    for (const key of Object.keys(input)) if (key!=="throttle") input[key]=0;
  }
  // THE ORDERING CARD: a counter's dishes, each with its photograph. Choosing one closes it.
  const orderCard=$("driveOrder"), orderList=$("driveOrderList");
  let ordering=null;
  function openOrder({title,options,done}) {
    ordering={label:overlook.actionLabel()};
    clearOutingInput();
    $("driveOrderTitle").textContent=title;
    orderList.replaceChildren(...options.map((o)=>{
      const b=document.createElement("button"), name=document.createElement("b"), price=document.createElement("span"), picture=o.picture();
      b.type="button"; name.textContent=o.name; price.textContent=o.price;
      if(picture){picture.setAttribute("aria-hidden","true");b.append(picture);}
      b.append(name,price);
      b.addEventListener("click",()=>{closeOrder();const line=done(o.id);if(line)toast("activity",line,true);});
      return b;
    }));
    orderCard.toggleAttribute("data-instant",byKey);   // a key press shows it at once
    orderCard.hidden=false;
    orderList.firstElementChild?.focus({preventScroll:true});
  }
  function closeOrder() {
    if(!ordering)return;
    ordering=null;orderCard.hidden=true;stage.focus({preventScroll:true});
  }
  $("driveOrderClose").addEventListener("click",closeOrder);
  let byKey=false;
  dialog.addEventListener("pointerdown",()=>{byKey=false;},true);
  dialog.addEventListener("keydown",()=>{byKey=true;},true);
  function interact() {
    if (!overlook?.mode || !state.running || !overlook.actionLabel()) return;
    const message=overlook.act();
    if(message) toast("activity",message,true);
    dogMenu(false);syncOuting();
    if(!ordering)stage.focus({preventScroll:true});
  }
  parkButton.addEventListener("click",()=>{
    const bay=parkedBay();
    if (!state.running || overlook?.mode || !bay || doors?.busy) return;
    state.v=0;state.gas=0;   // parked: the handbrake goes on
    closeViewMenu();clearOutingInput();
    const stop=bay===harbour ? harbour.enter(state.x,state.z,state.yaw) : bay.bay ? bay : bay.stop;
    throughDoors(.5,()=>{
      overlook.enter(state.x,state.z,stop);overlook.arrange(0,reduced(),camera.aspect);
      syncOuting();stage.focus({preventScroll:true});
    });
  });
  outingAction.addEventListener("click",interact);
  dogButton.addEventListener("click",()=>{dogMenu(dogActions.hidden || selectedDog!=="Biscuit");});
  pipButton.addEventListener("click",()=>dogMenu(dogActions.hidden || selectedDog!=="Pip","Pip"));
  dogActions.querySelectorAll("[data-dog]").forEach(button=>button.addEventListener("click",()=>{
    if (!state.running || !overlook?.mode || dogActions.hidden) return;
    const focus=selectedDog==="Pip"?pipButton:dogButton;
    overlook.askDog(button.dataset.dog,selectedDog);dogMenu(false);syncOuting();focus.focus({preventScroll:true});
  }));
  reboard.addEventListener("click",()=>{
    if (!state.running || !overlook?.canReturn() || doors?.busy) return;
    throughDoors(.12,()=>{if(overlook.mode)endOuting();stage.focus({preventScroll:true});});
  });

  function hud() {
    const minute = (360 + Math.floor(state.clock * 1440)) % 1440;
    if (minute !== lastMinute || lastForecast !== weather.label) {
      lastMinute = minute;
      lastForecast = weather.label;
      const hours = String(Math.floor(minute / 60)).padStart(2,"0");
      conditionsEl.textContent = hours + ":" + String(minute % 60).padStart(2,"0") + " · " + lastForecast;
    }
    if(!overlook?.mode){
      updateChart(state);
      const metres=Math.round(state.path===ridge?ridge.elevation(state.s):0)+" m";
      if($("altitude").textContent!==metres)$("altitude").textContent=metres;
    }
    outingPanel.hidden=!(overlook?.mode || parkedBay());
    if (overlook?.mode) syncOuting();
    const place=overlook?.mode?outingName(overlook.mode):state.place;
    if (place !== lastPlace) {
      const now = performance.now();
      if (place !== pendingPlace) { pendingPlace = place; pendingSince = now; }
      if (!lastPlace) { lastPlace = place; placeEl.textContent = place; }
      else if (now - pendingSince >= PLACE_HOLD) { lastPlace = place; showPlace(place); }
    } else pendingPlace = "";
    const kmh = Math.round(Math.abs(state.v) * 3.6);
    if (kmh !== lastSpeed) { lastSpeed = kmh; speedEl.textContent = kmh; }
    // While the autopilot drives, the lever shows its speed, so taking the
    // wheel back never jumps.
    if (state.auto) setThrottle((state.v - 4) / (topSpeed() - 4), false);
    // The word under the speed: what the car is doing, else plainly what
    // the lever is set to ("max 50").
    const pace = String(Math.round(selectedPace(topSpeed()) * 3.6));
    const gear = state.v < -.1 ? say("gearReverse", "REVERSE") : input.brake ? say("gearBrake", "BRAKE")
      : say("gearMax", "max {n}").replace("{n}", pace);
    if (gear !== lastGear) { lastGear = gear; gearEl.textContent = gear; }
    const showExits = state.auto && (state.path === ring || (state.returning
      ? state.path === home.entry || (state.path === meadow && state.s < 160)
      : (state.path === ridge && ridge.length - state.s < 110) || (state.path === loop && loop.length - state.s < 70)));
    if (exitsEl.hidden === showExits) exitsEl.hidden = !showExits;
    // Down is +y on screen: the stick's own value, else the keys held.
    const ky = input.stickY ? -input.stickY : (input.down || input.brake ? 1 : 0) - input.up;
    const kx = overlook?.mode ? clamp(input.right-input.left+input.wheel,-1,1) : state.steer;
    knob.style.transform = `translate(${(kx * 34).toFixed(1)}px, ${(ky * 34).toFixed(1)}px)`;
  }

  function setThrottle(v, byHand = true) {
    v = clamp(v, 0, 1);
    if (byHand) takeWheel();
    input.throttle = byHand ? v : Math.round(v * 20) / 20;
    const n = String(Math.round(input.throttle * 100));
    // The fill follows every change, drags included (the input already has
    // the value then); the value is written only when it differs.
    if (lever.value !== n) lever.value = n;
    lever.style.setProperty("--v", n);
  }

  function toast(key, text, always = false, duration = 2600) {
    if (!always && state.toasts.has(key)) return;
    state.toasts.add(key);
    toastEl.textContent = text;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), duration);
  }

  // A line, once per drive, that never talks over another toast: if one is
  // showing (a bump, a honk), it waits for it to go.
  // Empty text: nothing at all. This is how new lines join the drive.
  function moment(key, text, tries = 0) {
    if (!text || state.toasts.has(key)) return;
    if (toastEl.classList.contains("show") && tries < 5) { setTimeout(() => moment(key, text, tries + 1), 1300); return; }
    toast(key, text);
    car.listen?.();                       // the dog turns to the passenger
  }

  function setExit(which, replan = true) {
    if (replan && state.returning && (state.path === home.exit || state.path === ridge)) return;
    if (state.returning) which = (which === "loop" || which === "city") ? "city" : "ridge";
    state.exit = which;
    if (replan && state.auto && state.started) planRoute();
    exitsEl.querySelectorAll("[data-exit]").forEach((b, i) => {
      // Down from the ridge the loop is the 1st exit, the coast the 2nd.
      const key = state.returning ? ["ridge", "city"][i] : ["loop", "meadow"][i];
      b.dataset.exit = key;
      b.querySelector("span").textContent = state.returning ? [say("exitRidge", "Back to Cinder Pass"), say("exitTown", "Town again")][i] : [say("signLane","Salt Marsh"), say("signCoast","Coast & town")][i];
      b.querySelector("b").textContent = state.returning ? ["1", "2"][i] : ["1st", "2nd"][i];
      b.setAttribute("aria-pressed", String(key === which));
    });
  }

  /* ---- controls wiring ------------------------------------------------ */

  const keys = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", KeyQ: "lookL", KeyE: "lookR" };
  function takeWheel() { if (state.auto) setAutopilot(false); }
  dialog.addEventListener("keydown", (e) => {
    if (!state.running || e.target.closest?.("textarea, select, input:not(#driveThrottle)")) return;
    if (ordering) { if (e.key==="Escape") { e.preventDefault(); closeOrder(); } return; }
    if (e.key==="Escape" && !menuOpen() && dogActions.hidden && !e.defaultPrevented) {
      e.preventDefault(); pause("keyboard"); return;
    }
    const onLever = e.target === lever;
    const k = keys[e.code];
    if (overlook?.mode) {
      if (k) {input[k]=1; e.preventDefault();}
      else if (e.code==="KeyF" && !e.repeat) {
        if (overlook.actionLabel()) interact();
        else if (overlook.canReturn()) reboard.click();
      }
      else if (e.key==="Escape" && !dogActions.hidden) {
        e.preventDefault();dogMenu(false);dogButton.focus({preventScroll:true});
      }
      return;
    }
    if (k) { input[k] = 1; if (!k.startsWith("look")) takeWheel(); e.preventDefault(); return; }
    if (e.code==="KeyF" && !e.repeat && parkedBay()) { parkButton.click(); return; }
    // Space and B brake; R or = raises the speed lever a tenth, V or - lowers it (held, they repeat).
    if ((e.code === "Space" && !e.target.closest("button:not(#driveBrake)")) || e.code === "KeyB") { if (!e.repeat) { input.brake = 1; takeWheel(); } e.preventDefault(); }
    else if (e.code === "KeyR" || e.code === "Equal" || e.code === "NumpadAdd") { setThrottle(input.throttle + .1); e.preventDefault(); }
    else if (e.code === "KeyV" || e.code === "Minus" || e.code === "NumpadSubtract") { setThrottle(input.throttle - .1); e.preventDefault(); }
    else if (e.code === "Home" && !onLever) { state.look = 0; state.pitch = 0; }
    else if (e.code === "KeyH") { if (!e.repeat) hornDown(); }
    else if (e.code === "KeyC") setView(VIEWS[(VIEWS.indexOf(viewName()) + 1) % VIEWS.length]);
    else if (e.code === "Digit1" || e.code === "Digit2") setExit(exitsEl.querySelectorAll("[data-exit]")[e.code === "Digit1" ? 0 : 1].dataset.exit);
  });
  // On the window, not the dialog: a click can move focus out of the dialog
  // mid-turn, and the key's release must still let go of the wheel.
  addEventListener("keyup", (e) => { const k = keys[e.code]; if (k) input[k] = 0; if (e.code === "Space" || e.code === "KeyB") input.brake = 0; if (e.code === "KeyH") hornUp(); });
  addEventListener("blur", () => { clearOutingInput(); hornUp(); });
  // The lever: slide it, or scroll anywhere in the game.
  lever.addEventListener("input", () => setThrottle(lever.value / 100));
  // Arrows on the lever: left/right steer, up/down move it a whole notch
  // (the dialog handles both; the lever alone would step 1%).
  lever.addEventListener("keydown", (e) => { if (e.key.startsWith("Arrow")) e.preventDefault(); });
  dialog.addEventListener("wheel", (e) => {
    if (!state.running || overlook?.mode || e.ctrlKey) return;
    e.preventDefault();
    const px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
    setThrottle(input.throttle - clamp(px / 1000, -.1, .1));
  }, { passive: false });
  // The brake: held, the car slows gently to a stop; let go, it picks up
  // its pace again.
  {
    const b = $("driveBrake");
    b.addEventListener("pointerdown", (e) => { b.setPointerCapture(e.pointerId); input.brake = 1; takeWheel(); b.classList.add("held"); });
    const off = () => { input.brake = 0; b.classList.remove("held"); };
    b.addEventListener("pointerup", off); b.addEventListener("pointercancel", off); b.addEventListener("lostpointercapture", off);
    b.addEventListener("contextmenu", (e) => e.preventDefault());
  }
  // The joystick: the knob goes where the thumb is, within its ring.
  // Sideways steers; up drives forward, down in reverse, as fast as the
  // lever allows. Let go and it springs back to the middle.
  {
    const w = $("driveWheel"); let id = null;
    const move = (e) => {
      const r = w.getBoundingClientRect(), R = r.width * .34;
      let x = (e.clientX - (r.left + r.width / 2)) / R, y = (e.clientY - (r.top + r.height / 2)) / R;
      const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
      input.wheel = x; input.stickY = -y;
    };
    // A second finger is ignored only while the first still holds the stick:
    // if its lift went missing, the next touch takes over instead of the
    // stick staying turned for good.
    w.addEventListener("pointerdown", (e) => { if (id !== null && w.hasPointerCapture(id)) return; id = e.pointerId; w.setPointerCapture(id); takeWheel(); move(e); });
    w.addEventListener("pointermove", (e) => { if (e.pointerId === id) move(e); });
    const off = (e) => { if (e.pointerId === id) { id = null; input.wheel = 0; input.stickY = 0; } };
    // The lift is heard on the window: a tap that opens a card can hide or
    // cover the stick, and its own pointerup never comes.
    addEventListener("pointerup", off, true); addEventListener("pointercancel", off, true); w.addEventListener("lostpointercapture",off);
    // Some phones drop a lift altogether. A touch that lands with no other
    // finger down (isPrimary) means the stick's old one is gone: let go.
    addEventListener("pointerdown", (e) => { if (id !== null && e.isPrimary && e.pointerId !== id) off({ pointerId: id }); }, true);
  }
  // Looking around: drag anywhere on the view, with a finger or the mouse.
  // Where it is turned, it stays; a double tap (or Home) faces the road.
  {
    let id = null, x0 = 0, y0 = 0, lastTap = 0;
    canvas.addEventListener("pointerdown", (e) => {
      if (id !== null || !state.started) return;
      id = e.pointerId; x0 = e.clientX; y0 = e.clientY;
      canvas.setPointerCapture(id);
      if (e.timeStamp - lastTap < 320) { state.look = 0; state.pitch = 0; }
      lastTap = e.timeStamp;
    });
    canvas.addEventListener("pointermove", (e) => {
      if (e.pointerId !== id) return;
      const k = 3 / Math.max(360, canvas.clientWidth);   // a full-width drag is about 170 degrees
      turnView((e.clientX - x0) * k, (e.clientY - y0) * k);
      x0 = e.clientX; y0 = e.clientY;
    });
    const off = (e) => { if (e.pointerId === id) id = null; };
    canvas.addEventListener("pointerup", off); canvas.addEventListener("pointercancel", off);
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  // The honk sounds on pointerdown (no waiting for a click) and lasts while held.
  {
    const h = $("driveHorn");
    h.addEventListener("pointerdown", (e) => { try { h.setPointerCapture(e.pointerId); } catch (_) {} hornDown(); });
    const off = () => hornUp();
    h.addEventListener("pointerup", off); h.addEventListener("pointercancel", off); h.addEventListener("lostpointercapture", off);
    h.addEventListener("contextmenu", (e) => e.preventDefault());
    // Enter / Space on the focused button: a tap.
    h.addEventListener("click", (e) => { if (e.detail === 0) { hornDown(); hornUp(); } });
  }
  $("driveAuto").addEventListener("click", () => setAutopilot(!state.auto));
  /*
    The view: behind the car, or inside through the player's eyes or the
    passenger's. The
    camera icon opens a little menu (#driveViewMenu) in the HUD's glass,
    placed under the icon and growing from its corner: 160ms ease-out in,
    120ms out; reduced motion fades. Arrows move between the three, Enter
    picks, Escape closes it (not the drive), a tap anywhere else closes it.
  */
  const VIEWS = ["chase", "mine", "passenger"];
  const camBtn = $("driveCam"), viewMenu = $("driveViewMenu");
  const viewItems = viewMenu ? [...viewMenu.querySelectorAll("[data-view]")] : [];
  {
    const names = { chase: say("viewChase", "Chase camera"), mine: say("viewMine", "First person"), passenger: say("viewPassenger", "Passenger's view") };
    viewItems.forEach((b) => { b.querySelector("span").textContent = names[b.dataset.view]; });
    camBtn.setAttribute("aria-label", say("viewLabel", "View"));
    viewMenu?.setAttribute("aria-label", say("viewLabel", "View"));
  }
  const menuOpen = () => !!viewMenu && !viewMenu.hidden;
  function openViewMenu() {
    if (!viewMenu || menuOpen()) return;
    const hudBox = $("driveHud").getBoundingClientRect(), b = camBtn.getBoundingClientRect();
    viewMenu.style.top = (b.bottom - hudBox.top + 8).toFixed(0) + "px";
    viewMenu.style.right = Math.max(8, hudBox.right - b.right).toFixed(0) + "px";
    viewMenu.hidden = false;
    camBtn.setAttribute("aria-expanded", "true");
    viewMenu.animate(reduced() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: "translateY(-4px) scale(.96)" }, { opacity: 1, transform: "none" }],
      { duration: reduced() ? 120 : 160, easing: "cubic-bezier(.23, 1, .32, 1)" });
    (viewItems.find((x) => x.getAttribute("aria-checked") === "true") || viewItems[0]).focus({ preventScroll: true });
  }
  function closeViewMenu(refocus = false) {
    if (!menuOpen()) return;
    camBtn.setAttribute("aria-expanded", "false");
    if (refocus) camBtn.focus({ preventScroll: true });
    const a = viewMenu.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: reduced() ? "none" : "scale(.98)" }], { duration: 120, easing: "ease-out" });
    a.onfinish = () => { if (camBtn.getAttribute("aria-expanded") === "false") viewMenu.hidden = true; };
  }
  camBtn.addEventListener("click", () => (menuOpen() ? closeViewMenu() : openViewMenu()));
  viewItems.forEach((b) => b.addEventListener("click", () => { setView(b.dataset.view); closeViewMenu(true); }));
  viewMenu?.addEventListener("keydown", (e) => {
    const i = viewItems.indexOf(document.activeElement);
    const go = (n) => viewItems[(n + viewItems.length) % viewItems.length].focus();
    if (e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowUp") go(i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(viewItems.length - 1);
    else if (e.key === "Escape" || e.key === "Tab") closeViewMenu(e.key === "Escape");
    else if (e.key !== "Enter" && e.key !== " ") return;
    if (e.key !== "Tab" && e.key !== "Enter" && e.key !== " ") e.preventDefault();
    e.stopPropagation();   // the menu's keys never steer the car
  });
  camBtn.addEventListener("keydown", (e) => { if (e.key === "Escape" && menuOpen()) { e.preventDefault(); e.stopPropagation(); closeViewMenu(true); } });
  dialog.addEventListener("pointerdown", (e) => { if (menuOpen() && !viewMenu.contains(e.target) && !camBtn.contains(e.target)) closeViewMenu(); }, true);
  const viewName = () => (state.cam === "chase" ? "chase" : state.seat);
  function setView(v) {
    if (v === "chase") setCam("chase");
    else { state.seat = v === "passenger" ? "passenger" : "mine"; setCam("inside"); faceDriver(); }
  }
  // Riding beside the driver, the view starts turned to the driver. Further
  // round on a tall phone, where the view is narrow. At the wheel it looks
  // at the road. Drag either way to look about.
  function faceDriver() {
    if (state.cam !== "inside") return;
    state.look = camInDriverSeat() ? 0 : (stage.clientWidth < stage.clientHeight ? 1.65 : 1.15);
    state.pitch = 0;
  }
  function setClock(night) { state.clock = night ? NIGHT_START : DAY_START; state.mixTarget = nightAt(state.clock); }
  $("driveTheme").addEventListener("click", () => setClock(state.mixTarget < .5));
  $("drivePause").addEventListener("click", () => pause("button"));
  exitsEl.querySelectorAll("[data-exit]").forEach((b) => b.addEventListener("click", () => setExit(b.dataset.exit)));
  dialog.querySelectorAll("[data-drive-start]").forEach((b) => b.addEventListener("click", () => start(b.dataset.driveStart === "auto")));
  let placeMap=()=>{};
  const charts=chart($("routeChart"),$("routeDial"),ridge,ring,loop,meadow,water,pass.bay,walks?.mastBay,{streets:CITY_STREETS,boxes:[...cityBoxes,...fairWalls]}), updateChart=charts.follow;
  const circuit=new Route([{path:ridge},{path:ring,s0:sAt(junction.ridge),s1:sAt(junction.meadow)},{path:meadow}]);
  $("distance").textContent=(circuit.length/1000).toFixed(1)+" km • main circuit";
  const mini=$("miniChart");
  mini.addEventListener("click",()=>{
    const expand=mini.getAttribute("aria-expanded")!=="true";
    mini.setAttribute("aria-expanded",String(expand));
    mini.setAttribute("aria-label",expand?"Shrink route chart":"Expand route chart");
    stage.focus({preventScroll:true});
  });
  const startTimes = new Map([
    ["season", ["Season default", null]], ["dawn", ["Dawn", 0]],
    ["noon", ["Noon", .25]], ["sunset", ["Sunset", .49]], ["night", ["Night", NIGHT_START]]
  ]);
  let startingWeather = "clear", startingTime = "season";
  function setupTripChoice(selector, choices, initial, remember) {
    const selects = dialog.querySelectorAll(selector);
    for (const select of selects) {
      for (const [value, label] of choices) select.add(new Option(label,value));
      select.value = initial;
      select.addEventListener("change", () => {
        remember(select.value);
        for (const other of selects) other.value = select.value;
      });
    }
  }
  setupTripChoice("[data-start-weather]", weatherOptions, startingWeather, value => { startingWeather = value; });
  setupTripChoice("[data-start-time]", Array.from(startTimes, ([key,[label]]) => [key,label]), startingTime, value => { startingTime = value; });
  const seasonControls=dialog.querySelectorAll("[data-season]");
  function setSeason(i) {
    if(!Number.isInteger(i) || i<0 || i>3)return;
    pass.terrace.choose(i,kitMats);
    pass.season(i);
    for(const b of seasonControls)b.setAttribute("aria-pressed",String(Number(b.dataset.season)===i));
    dialog.dataset.season=String(i);
    if(fairfield)fairfield.fair.winter.open=i===3;
    lane?.season(i);
    for(const mesh of leafy)mesh.visible=i!==3;
    for(const mesh of winterAsh)mesh.visible=i===3;

    $("seasonEvent").textContent=pass.terrace.info().event+" at Cloud Post";
    paintedMix=-1;
  }
  for(const b of seasonControls)b.addEventListener("click",()=>setSeason(Number(b.dataset.season)));
  setSeason(1);
  // A player can also begin a free drive already parked. Entering and leaving
  // on foot still use the same controls and the same checks as a full drive.
  if (walks) {
    const travel=$("driveTravel"); let going=null, asker=null;
    // South Pier is where every drive starts. The rim and the pass have no car park: those start on the road.
    const onRoad=(name,x,z)=>{
      const path=[ridge,ring,meadow,loop].reduce((a,b)=>b.nearest(x,z).dist<a.nearest(x,z).dist ? b : a), q=path.point(path.nearest(x,z).s,1.8);
      return {name,x:q.x,z:q.z,yaw:Math.atan2(q.tx,q.tz),road:true};
    };
    const destinations=[{name:"South Pier",...ridge.point(0,1.8),home:true},onRoad("Cinder Pass",-2560,1567),{...pass.bay},onRoad("Juniper Rim",-1780,76),{...walks.mastBay}];
    for (const b of [...parkingBays].sort((a,b)=>a.start-b.start)) {
      const name=b.stop?.name ?? "Cliff lookout";
      if (destinations.some(d=>d.name===name)) continue;
      const s=b.start+((b.free ?? 0)+.5)*parking.stall;
      const p=meadow.point(s,b.side*stallCentre);
      destinations.push({name,x:p.x,z:p.z,yaw:Math.atan2(p.tx,p.tz)+(b.side<0?Math.PI:0),area:p.x<-900 && p.z<720 ? "Orchard Road" : p.z>1150 ? "Harbor Town" : ""});
    }
    for(const place of townPlaces) destinations.push({...place.bay,name:place.name,area:visit?.places.includes(place) ? "Fairfield" : "Harbor Town"});
    harbour?.bays.forEach((p,i)=>destinations.push({...p,yaw:0,name:["Harbor kiosk","Fishing quay","Harbor Grill"][i],area:"Harbor Town"}));
    const travelMap=charts.pins($("mapPins"),$("mapBack"),destinations,(stop,pin)=>{
      going=stop; asker=pin;
      const ask=state.started && !state.ended;
      $("travelTitle").textContent=(state.started ? "Travel to " : "Start at ")+stop.name+"?";
      $("travelDetail").textContent=(ask ? "This ends the drive you’re on and starts a new one, " : "You’ll begin ")+(stop.home || stop.road ? "on the road there" : "parked there")+(ask ? "." : ", with the weather and time you chose.");
      travel.showModal();
    },reduced);
    // One map for all three cards: it moves to whichever is up, back to the whole island.
    placeMap=id=>{ const f=$("routeMap"); if(f.parentElement!==$(id)) $(id).append(f); travelMap.reset(state.started ? state : null); };
    $("travelStay").addEventListener("click",()=>travel.close());
    travel.addEventListener("close",()=>{ if(!state.running) asker.focus(); });   // back to the pin they came from
    $("travelGo").addEventListener("click",()=>{
      travel.close();
      start(false);
      if (going.home) return;
      Object.assign(state,{x:going.x,z:going.z,yaw:going.yaw});
      locate(); updatePlace(); lastPlace=""; draw();
    });
  }
  dialog.querySelectorAll("[data-drive-resume]").forEach((b) => b.addEventListener("click", resume));
  dialog.querySelectorAll("[data-drive-carry]").forEach((b) => b.addEventListener("click", carryOn));
  $("driveReturn").addEventListener("click", () => {
    if (!state.ended || state.returning) return;
    Object.assign(state, { returning: true, roaming: false, ended: false, path: home.turn, s: 0, d: 0 });
    setExit("ridge", false);
    if (state.auto) planRoute(); else setAutopilot(true, true);
    resume();
  });
  // A tap while another finger steers: iOS Safari makes no click for a
  // touch that isn't the first one down, so the view, theme, pause...
  // did nothing mid-drive. Click it ourselves on that finger's
  // lift, and swallow a native click that may follow on other browsers.
  // (The stick, pedals, lever and horn handle their own pointers.)
  let tapped = null;
  dialog.addEventListener("pointerup", (e) => {
    if (e.pointerType !== "touch" || e.isPrimary) return;
    const b = e.target.closest("button, [role='menuitem'], [role='menuitemradio']");
    if (!b || b.disabled || b.closest(".drive-controls, .drive-stick")) return;
    tapped = { b, t: performance.now() };
    b.click();
  });
  dialog.addEventListener("click", (e) => {
    if (e.isTrusted && tapped && e.target.closest("button, [role='menuitem'], [role='menuitemradio']") === tapped.b && performance.now() - tapped.t < 600) { e.stopImmediatePropagation(); e.preventDefault(); }
    tapped = null;
  }, true);

  function setAutopilot(on, quiet = false) {
    const changed = on && !state.auto;
    state.auto = on;
    if (changed && !state.returning && (state.path === home.entry || state.path === home.exit)) {
      state.returning = true;
      setExit("ridge", false);
    }
    if (changed && state.started) planRoute();
    $("driveAuto").setAttribute("aria-pressed", String(on));
    faceDriver();
    if (!quiet) toast(on ? "autoOn" : "autoOff", on ? say("autoOn", "Autopilot on. Sit back.") : say("autoOff", "You have the wheel."), true);
  }
  function setCam(which) {
    state.cam = which;
    if (which === "chase") state.pitch = clamp(state.pitch, -.22, .55);
    $("driveCam").dataset.on = String(which === "inside");
    viewItems.forEach((b) => b.setAttribute("aria-checked", String(b.dataset.view === viewName())));
    camReady = false;
  }
  let audio = null, mixer=null, audioAge=0, signalLit=false;
  const hornClock={next:0}, receiver=$("coastAudio");
  function quiet(){
    mixer?.stop();mixer=null;
    if(audio?.state==="running")audio.suspend().catch(()=>{});
  }
  function tuneCoast(){
    coastalDial.set(receiver?.selectedIndex||0);
    if(!state.running||document.hidden||!receiver?.value||receiver.value==="off"){quiet();return;}
    try{
      audio ||= new AudioContext();
      if(audio.state==="suspended")audio.resume().catch(()=>{});
      if(!mixer){mixer=soundscape(audio,camera,hornClock);mixer.start();}
    }catch{quiet();}
  }
  receiver?.addEventListener("change",tuneCoast);
  function voice(...args){return mixer?.voice(...args);}
  const skiffs=[],boatAt=new T.Vector3();
  world.traverse(o=>{if(o.name?.startsWith("Fishing boat"))skiffs.push(o);});
  function shoreSounds(dt){
    if(!mixer||(audioAge+=dt)<.1)return;
    audioAge%=.1;
    mixer.tick(state,receiver.value,.72,!!overlook?.mode,0,false,state.offroad,signalLit);
    for(const o of others){
      const p=o.mesh.position;
      if(Math.abs(o.v)>.25)voice("traffic",p.x,p.z,o,o.v);
      if(o.held>4&&!o.answered)o.answered=voice("horn",p.x,p.z,o,4.4/o.len);
    }
    if(state.mix<.52){
      if(wings.visible)for(const b of life.birds)voice("bird",b.position.x,b.position.z,b);
      for(const d of ducks)if(d.mesh.visible)voice("duck",d.mesh.position.x,d.mesh.position.z,d);
    }
    const flock=walks?.chickens;
    if(flock)for(const h of flock.birds)voice(flock.eating?"feed":"hen",h.x,h.z,h);
    if(harbour){
      for(const o of skiffs)if(Math.random()<.05){
        o.getWorldPosition(boatAt);voice("boat",boatAt.x,boatAt.z,o);
      }
      voice("grill",harbour.fryer.x,harbour.fryer.z,harbour);
      if(state.mix>.5)for(const l of harbour.quayLights)voice("buzz",l[0],l[1],l,1,.17);
    }
  }
  // A small bell: a till, a wish, a dish on its way.
  function chime(f = 700) {
    if (!mixer) return;
    const ctx = audio || (audio = new AudioContext()), t = ctx.currentTime;
    for (const [m, v] of [[1, .05], [2.01, .018]]) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * m;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + .7);
      o.connect(g).connect(mixer.master); o.start(t); o.stop(t + .75);
    }
  }
  function thud(k) {
    if(!mixer)return;
    try {
      audio = audio || new AudioContext();
      const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + .28);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.06 + .22 * k, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + .4);
      o.connect(g).connect(mixer.master); o.start(t); o.stop(t + .45);
    } catch (_) {}
  }
  // A data-theme="dark" on <html> (set by the page, or by hand) means night.
  new MutationObserver(() => setClock(themeMix() > .5)).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  // Size.
  const fit = () => {
    const w = stage.clientWidth || innerWidth, h = stage.clientHeight || innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    if (!state.running) draw();
  };
  new ResizeObserver(fit).observe(stage);

  /* ---- start, pause, resume, end -------------------------------------- */

  let card = "driveStart";
  // The title's live view: once the island is built the cover clears to it and the world
  // idles behind the title (clouds, water, sky, town) until a drive starts. Hidden, it rests.
  let idleRaf = 0, idleLast = 0;
  const lens = { x: 0, tx: 0, on: false };
  // Wide screens: the car sits to the right of the route print. Tall ones keep it centred under the veil.
  const frameTitle = () => { const W = dialog.clientWidth, H = dialog.clientHeight; lens.tx = card === "driveStart" && W > H && W >= 1100 ? W * .4 : 0; };
  addEventListener("resize", () => { if (card === "driveStart") frameTitle(); });
  function idle() {
    if (idleRaf) return;
    idleLast = performance.now();
    const tick = (now) => {
      idleRaf = 0;
      if (state.running || card !== "driveStart" || dialog.open === false || document.hidden) return;
      if (now - idleLast < MENU_GAP) { idleRaf = requestAnimationFrame(tick); return; }
      const dt = Math.min(.05, Math.max(0, now - idleLast) / 1000); idleLast = now;
      living(dt); draw(dt);
      idleRaf = requestAnimationFrame(tick);
    };
    idleRaf = requestAnimationFrame(tick);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && card === "driveStart" && "ready" in dialog.dataset) idle(); });

  function showCard(id) {
    card = id;
    if (id) placeMap(id);
    dialog.querySelectorAll(".drive-card").forEach((c) => {
      c.getAnimations?.().forEach((a) => a.cancel());
      c.style.pointerEvents = "";
      // The loading cover lifts off the scene instead of vanishing.
      if (c.id !== id && !c.hidden && c.classList.contains("drive-cover") && c.animate) {
        c.style.pointerEvents = "none";
        c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: reduced() ? 200 : 420, easing: "cubic-bezier(.23, 1, .32, 1)" })
          .onfinish = () => { c.style.pointerEvents = ""; c.hidden = card !== c.id; };
        return;
      }
      c.hidden = c.id !== id;
    });
    $("driveHud").hidden = !!id;
    if (id === "driveStart" && "ready" in dialog.dataset) { $("driveStart").dataset.live = ""; frameTitle(); idle(); }
    else lens.tx = 0;
    if (id) {
      state.running = false;quiet();
      // Leave initial scroll and keyboard focus alone while the island builds.
      if (id !== "driveStart") dialog.querySelector(id === "drivePaused" ? "[data-drive-resume]" : "[data-drive-carry]")?.focus({preventScroll:true});
    }
  }

  function start(auto) {
    weather.reset(startingWeather);
    state.clock = startTimes.get(startingTime)[1] ?? (dialog.dataset.season === "3" ? NIGHT_START : DAY_START);
    state.mix = state.mixTarget = nightAt(state.clock);
    state.cycle = true;
    state.rain=weather.rain; state.inTunnel=false; state.dim=1;
    tractorPassDirection = 0;
    doors?.drop();
    if (overlook?.mode) endOuting();
    state.returning = false;
    Object.assign(state, { path: ridge, s: 0, d: 1.8, v: 0, vd: 0, offroad: false, auto: false, route: null, routeS: 0, lane: 1.8, stuckT: 0, backT: 0, maxHeadingDelta: 0, maxWheelDelta: 0, maxRingSteer: 0, frames: 0, visited: [], gas: 0, brake: 0, steer: 0, ended: false, started: true, paused: false, roaming: false, look: 0, pitch: 0, amberGo: null, wall: false });
    setThrottle(.4, false); input.brake = 0;
    const p = ridge.point(0, state.d);
    state.x = p.x; state.z = p.z; state.yaw = Math.atan2(p.tx, p.tz);
    lastPlace=""; pendingPlace="";
    updatePlace();
    state.toasts.clear(); lights.warned = false; lights.approached = false; lights.phase = 0;
    // A new drive gets a new flock ahead of the car, not the last drive's birds.
    if (life.flock) life.flock.far = Infinity;
    others.slice().forEach(despawn); ringCar = null; van = null; vanDone = false; duckRate = 1; state.yawKick = 0; state.rollT = 0; hornUp();
    Object.assign(tractor, { free: false, mode: null, hurryT: 0, rollT: 0, yawOff: 0, dd: 0, lastWheelYaw: null, wheelSteer: 0 });
    Object.assign(tractor, { s: sTractor0, d: 1.8, v: 0, state: "wait", passing: false }); tractor.mesh.visible = true;
    star.t = -1;
    duckState = "wait"; duckTime = 0;
    setExit("meadow"); setAutopilot(!!auto, !auto); state.toasts.clear();
    camReady = false;
    showCard(null);
    state.running = true; run();
    // The stage, not the lever: a focus ring nobody asked for reads as a
    // broken box. Keys still reach the dialog from here.
    stage.focus({ preventScroll: true });
  }

  function pause(why) {
    quiet();
    if (!state.started || state.ended) { state.running = false; return; }
    state.paused = true; state.running = false; hornUp();
    for (const k of ["left", "right", "up", "down", "wheel", "stickY", "brake", "lookL", "lookR"]) input[k] = 0;   // the lever keeps its place
    showCard("drivePaused");
  }
  function resume() { state.paused = false; showCard(null); state.running = true; run(); stage.focus({ preventScroll: true }); }
  // "Keep driving" on the end card: carry on from where the drive finished,
  // the player at the wheel; the end isn't asked again this drive (a new
  // drive starts fresh), so the car can turn round and wander.
  function carryOn() { Object.assign(state, { ended: false, roaming: true, paused: false }); setAutopilot(false, true); resume(); }

  document.addEventListener("visibilitychange", () => { if (document.hidden && state.running) pause("hidden"); });

  // A draw only builds the shaders of what is in view; the rest would be
  // built as they came round the bend, 60 to 130 ms of freeze each time. So
  // once, behind the cover: build them all, then draw everything there is.
  // Whatever goes wrong here, the game still opens.
  await breathe(.96);
  // Everything that stands still and is solid. Ground and water have their own rules; grass, wires and lights don't count.
  try {
    const flat = new Set([mats.ground, mats.meadow, mats.verge, mats.road, mats.mark, mats.river, mats.sea, mats.peak, mats.tunnel]), own = new Set([car.group, overlook?.root]);
    clearView = createCameraClear(world, (o) => {
      if ([o.material].flat().some((m) => m.transparent || m.isShaderMaterial || flat.has(m))) return true;
      if (/tuft|flower|grass|turf|blade|ground|road|verge|hill|range|copse|fence|wire|rope|bulb|light|seal|sheep|cow|goat|bird|dog|duck|gull|head|limb|people|leash|sign|bunting|pool|cloud|specks|path|big wheel|cabin|merry|poni|glass(?!house)|steam|lantern|lamp heads/i.test(o.name)) return true;
      for (let q = o; q; q = q.parent) if (own.has(q)) return true;
      if (!o.isInstancedMesh) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius > 450) return true; }   // the island and its shores
      return false;
    }, (o) => /hedge|fence|glass|parapet|rail/i.test(o.name) && !/car|cab|flower/i.test(o.name));
    // What feet stand on: whatever faces up and stays put. Not plants, not light on the ground, not water, not the car.
    const soft = new Set([mats.river, mats.sea, mats.peak, mats.tunnel]);
    underfoot = createCameraClear(world, (o) => {
      if ([o.material].flat().some((m) => m.transparent || m.isShaderMaterial || soft.has(m))) return true;
      if (/shade|shadow|tuft|flower|turf|blade|bush|shrub|hedge|reed|(?<!s)tree|pine|leaf|leaves|wire|rope|bulb|light(?!house)|seal|sheep|cow|goat|bird|dog|duck|gull|head|limb|people|leash|bunting|pool|cloud|specks|big wheel|cabin|merry|poni|steam|lantern|boat|skiff|balloon|kite/i.test(o.name)) return true;
      for (let q = o; q; q = q.parent) if (q === car.group || q === overlook?.party) return true;
      return false;
    });
  } catch (e) { console.warn("camera-clear:", e); }
  updatePlace();
  {
    const hidden = [], culled = [];
    try {
      // Traffic fades in through see-through copies that are thrown away, and
      // their shaders would go with them: a freeze for every car that turns
      // up. One car is never drawn and holds on to them.
      const keeper = trafficCar("#5f6b5a"); keeper.visible = false; keeper.name = "Shader keeper";
      keeper.traverse((c) => { if (c.isMesh) { c.material = c.material.clone(); c.material.transparent = true; } });
      scene.add(keeper);
      await Promise.race([renderer.compileAsync(scene, camera), new Promise((r) => setTimeout(r, 6000))]);
      scene.traverse((o) => {
        if (!o.visible && !o.isLight) { hidden.push(o); o.visible = true; }
        if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; }
      });
      present();
    } catch (e) { console.warn("[drive] warm-up skipped", e); }
    hidden.forEach((o) => { o.visible = false; }); culled.forEach((o) => { o.frustumCulled = true; });
  }
  fit();
  // Where the title finds them: the car and the tractor at their places on the road.
  { const p = ridge.point(0, state.d); Object.assign(state, { x: p.x, z: p.z, yaw: Math.atan2(p.tx, p.tz) }); placeBody(tractor); }
  progress(1); dialog.dataset.ready = "";
  showCard("driveStart");

  // For the checks (tests/) and the console: read the state, run time faster.
  if (inspect) {
  window.__drive = {
    // The flock's own place and heading (world metres), and the car's.
    flock: () => life.flock && { x: +life.flock.x.toFixed(2), z: +life.flock.z.toFixed(2), h: +life.flock.h.toFixed(3), carX: +state.x.toFixed(2), carZ: +state.z.toFixed(2), visible: flockVisible(), time: wind.value },
    state: () => ({ path: state.path.name, s: Math.round(state.s), d: +state.d.toFixed(2), v: +state.v.toFixed(2), place: state.place,
      auto: state.auto, ended: state.ended, running: state.running, light: lights.near.state, ducks: duckState, tractor: tractor.state,
      mix: +state.mix.toFixed(2), cam: state.cam, exit: state.exit, others: others.length,
      yaw: state.yaw, steer: state.steer, maxHeadingDelta: state.maxHeadingDelta, maxWheelDelta: state.maxWheelDelta,
      maxRingSteer: state.maxRingSteer, frames: state.frames, visited: [...state.visited], routeS: state.routeS }),
    timeScale: (n) => { state.timeScale = clamp(n, 1, 8); },
    ducks: () => ducks.map((dk) => +dk.d.toFixed(2)),   // 9 one verge, -9 the other
    dogYaw: () => car.neckYaw?.() ?? null,
    island: () => ({length:ridge.length, summit:pass.summit, gorge:pass.gorge,west:pass.west,
      altitude:state.path===ridge?ridge.elevation(state.s):0, ...pass.terrace.info()}),
    outing: () => overlook?.snapshot(), walker: () => overlook?.gaze,   // the live one: set x and z to stand somewhere
    walkPath: () => overlook?.place?.line?.map(({x,z})=>({x,z})),
    stops: () => ({
      road:parkingBays.map(b=>({id:b.stop?.id ?? "lookout",s:b.free==null?(b.start+b.end)/2:b.start+(b.free+.5)*parking.stall,d:b.side*stallCentre})),
      mast:walks && {id:"mast",x:walks.mastBay.x,z:walks.mastBay.z,yaw:walks.mastBay.yaw},
      summit:{id:"summit",x:pass.bay.x,z:pass.bay.z,yaw:pass.bay.yaw},
      harbour:harbour?.bays,plazas:townPlaces.map(p=>({id:p.id,...p.bay}))
    }),
    livestock: fields.snapshot, party: () => overlook?.party, underfoot: (x, z) => overlook.under(x, z), ground: (x, z, y = 0) => { const h = underfoot?.below(x, y + .32, z, .75); return h && { y: +h.y.toFixed(3), by: h.by.name || h.by.material.name, size: underfoot.size() }; }, origin: () => overlook.party.getWorldPosition(new T.Vector3()),
    hill: (x, z) => +hillAt(x, z).toFixed(2), sights: () => ({ storm: storm.state(), starlings: starlings.state(), kites: kites?.state(), fireworks: fireworks?.state(), goats: goats.state(), folk: cityLife.folk.beats.length }),
    lane: () => lane && { oaks: lane.oaks, stones: lane.stones },
    loft: () => loft && { ...loft.rooms.checks, inside: loft.inside(), lying: loft.lying, telly: loft.rooms.telly.channel },
    footpaths: () => ({ ...doorways.count, lost: doorways.lost }),
    fairfield: () => fairfield && { level: fairfield.glasshouse.level, escalator: fairfield.glasshouse.riding, wheel: fairfield.fair.rode, plots: fairfield.glasshouse.plots.map(({ kind, name, x, z, yaw, y, level }) => ({ kind, name, x: x + FAIR_X, z: z + FAIR_Z, yaw, y, level })),
      seats: overlook.place?.seats?.map(({ x, z, label }) => ({ x, z, label })), actions: overlook.place?.actions?.map((a) => ({ x: a.x, z: a.z, label: a.label() })), ordering: !!ordering },
    weather: weather.state,
    clock: (p, run = true) => { if (p != null) { state.clock = p; state.mixTarget = state.mix = nightAt(p); paintedMix = -1; } state.cycle = run; return +state.clock.toFixed(4); },
    city: cityLife, heights: () => overlook?.heights(),
    // Is a map point solid (hill, water, map edge) or inside an obstacle? (checks only)
    solidAt: (x, z) => ({ solid: solid(x, z), obstacle: obstacleAt(x, z, state.yaw)?.name || (obstacleAt(x, z, state.yaw) ? "solid" : null) }),
    pose: () => ({ x: state.x, z: state.z, yaw: state.yaw, backT: state.backT, stuckT: state.stuckT }),
    // Solid things within r metres of the car, named (for finding what it bumped).
    solidsNear: (r = 6) => [...new Set([...OB.values()].flat())].filter((o) => Math.hypot(o.x - state.x, o.z - state.z) < r + o.r)
      .map((o) => ({ name: o.name || o.wob?.ims?.[0]?.name || o.wob?.obj?.name || "solid", dist: +Math.hypot(o.x - state.x, o.z - state.z).toFixed(2), r: +o.r.toFixed(2), d: +((o.x - state.x) * -Math.cos(state.yaw) + (o.z - state.z) * Math.sin(state.yaw)).toFixed(2) })),
    // Where the camera looks from.
    view: (v, look, pitch) => { if (v) setView(v); if (look !== undefined) state.look = look; if (pitch !== undefined) state.pitch = pitch; draw(); return { view: viewName(), driverSeat: camInDriverSeat(), look: state.look }; },
    say: (key) => say(key, ""), moment: (key) => state.toasts.has(key),
    star: () => ({ t: +star.t.toFixed(2), visible: star.line.visible }),
    cat: () => ({ visible: cat.visible, eyes: cat.userData.eyes.visible, path: loop.name, s: sCat, d: catOffset }),
    beam: () => life.beam && { opacity: +life.beam.material.opacity.toFixed(3) },
    quality: (n) => { if (n !== undefined) { applyTier(n); fit(); } return { tier, far: scene.fog.far, dpr: renderer.getPixelRatio(), shadows: sun.castShadow }; },
    // The world from anywhere, while paused: [x, y, z] to look from and to look at.
    shot: (from, to, fov = 55) => { camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(...from); camera.lookAt(...to); sky.position.copy(camera.position); stars.position.copy(camera.position); sun.position.set(...to).add(SUN); sun.target.position.set(...to); sun.target.updateMatrixWorld(); present(); return renderer.info.render.calls; },
    // A paused game can be checked at exactly 60 Hz without depending on GPU speed.
    advance: (frames) => {
      if (!state.paused || !state.started || state.running) return false;
      for (let i = 0; i < clamp(Math.floor(frames), 0, 600) && !state.ended; i++) step(1 / 60);
      draw(1 / 60);
      return true;
    }
  };

  Object.assign(window.__drive, trafficHooks());
  Object.assign(window.__drive, { audit: auditWorld });
  }

  return {
    open() { if (state.started && !state.ended) showCard("drivePaused"); else if (!state.started) showCard("driveStart"); else showCard("driveEnd"); fit(); },
    pause
  };
}

/* ---- small builders ---------------------------------------------------- */

function themeMix() { return document.documentElement.getAttribute("data-theme") === "dark" ? 1 : 0; }

// Is the map point inside the polygon (a list of [x, z])?
function inPoly(poly, x, z) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function mergeBoxes(geos) {
  // BufferGeometries that may be non-indexed: make them indexed and merge.
  return merge(geos.map((g) => {
    const ng = g.index ? g : g.toNonIndexed();
    if (!ng.index) { const n = ng.getAttribute("position").count; ng.setIndex([...Array(n).keys()]); }
    const out = new T.BufferGeometry();
    out.setAttribute("position", ng.getAttribute("position")); out.setIndex(ng.index);
    return out;
  }));
}

function makeLight(part) {
  if (part) {
    // The kit's light: each lamp gets its own material to switch.
    const ON = { red: "#ff3b30", amber: "#ffb020", green: "#34d058" }, L = {};
    part.traverse((c) => {
      const k = c.isMesh && (c.material.name.match(/^Lamp(Red|Amber|Green)$/) || [])[1];
      if (k) { c.material = c.material.clone(); L[k.toLowerCase()] = { m: c.material, on: ON[k.toLowerCase()] }; }
    });
    part.state = "green";
    part.set = (st) => { if (part.state === st && part.done) return; part.state = st; part.done = true; for (const k of Object.keys(L)) L[k].m.color.set(k === st ? L[k].on : "#2a2a2a"); };
    return part;
  }
  const g = new T.Group();
  const pole = new T.Mesh(new T.CylinderGeometry(.1, .12, 3.4, 6), new T.MeshLambertMaterial({ color: "#2b2b2b" })); pole.position.y = 1.7;
  const head = new T.Mesh(new T.BoxGeometry(.5, 1.3, .35), new T.MeshLambertMaterial({ color: "#1c1c1c" })); head.position.y = 3.6;
  g.add(pole, head);
  const lamp = (y, on) => {
    const m = new T.MeshBasicMaterial({ color: "#222" }); const s = new T.Mesh(new T.SphereGeometry(.15, 10, 8), m);
    s.position.set(0, y, .2); g.add(s); return { m, on };
  };
  const L = { red: lamp(4.0, "#ff3b30"), amber: lamp(3.6, "#ffb020"), green: lamp(3.2, "#34d058") };
  g.state = "green";
  g.set = (st) => { if (g.state === st && g.done) return; g.state = st; g.done = true; for (const k of Object.keys(L)) L[k].m.color.set(k === st ? L[k].on : "#2a2a2a"); };
  return g;
}

function sign(lines, w, h) {
  const c = document.createElement("canvas"); c.width = 512; c.height = Math.round(512 * h / w);
  const x = c.getContext("2d");
  x.fillStyle = "#2b3f57"; x.fillRect(0, 0, c.width, c.height);
  x.strokeStyle = "#e9e6cd"; x.lineWidth = 4; x.strokeRect(10, 10, c.width - 20, c.height - 20);
  const pad = 32, row = (c.height - 2 * pad) / lines.length;
  function fit(labels, size, width) {
    const font = px => `700 ${px}px system-ui, "Segoe UI", Roboto, sans-serif`;
    x.font = font(size);
    const longest = Math.max(1, ...labels.map(label => x.measureText(label).width));
    x.font = font(Math.min(size, size * width / longest));
  }
  x.textBaseline = "middle";
  const exits = lines.map(line => line.split(/\s*·\s*/));
  if (lines.length === 3 && exits.every(parts => parts.length === 2)) {
    // Two aligned columns keep destinations easy to scan on approach.
    const split = 157;
    x.textAlign = "left"; x.fillStyle = "#f4d292";
    fit(exits.map(parts => parts[0]), 32, split - pad - 16);
    exits.forEach(([exit], i) => x.fillText(exit, pad, pad + row * (i + .5)));
    x.fillStyle = "#fff8e9";
    fit(exits.map(parts => parts[1]), 48, c.width - split - pad);
    exits.forEach(([, label], i) => x.fillText(label, split, pad + row * (i + .5)));
    x.fillStyle = "#7d8ea3";
    for (let i = 1; i < exits.length; i++) x.fillRect(pad, pad + row * i, c.width - 2 * pad, 1.5);
  } else {
    x.textAlign = "center"; x.fillStyle = "#fff8e9";
    lines.forEach((line, i) => {
      const cap = lines.length === 2 && i === 0 ? 44 : 70;
      fit([line], Math.min(cap, row * .74), c.width - 2 * pad);
      x.fillText(line, c.width / 2, pad + row * (i + .5));
    });
  }
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  const g = new T.Group();
  const board = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex }));
  board.position.y = 1.6 + h / 2;
  const back = new T.Mesh(board.geometry, new T.MeshLambertMaterial({ color: "#2b3f57" }));
  back.position.copy(board.position); back.rotation.y = Math.PI; g.add(back);
  const legs = new T.Mesh(new T.BoxGeometry(.12, 1.7 + h / 2, .12), new T.MeshLambertMaterial({ color: "#555" }));
  legs.position.set(0, (1.7 + h / 2) / 2, -.09);
  g.add(legs, board);
  g.userData.w = w;
  return g;
}

function place(obj, p, q) { obj.position.set(p.x, 0, p.z); obj.rotation.y = Math.atan2(-q.tx, -q.tz); }

function makeCar(color) {
  const g = new T.Group();
  const body = new T.Mesh(new T.BoxGeometry(1.8, .8, 4.2), new T.MeshLambertMaterial({ color })); body.position.y = .7;
  const top = new T.Mesh(new T.BoxGeometry(1.6, .6, 2.2), new T.MeshLambertMaterial({ color: "#2c3440" })); top.position.set(0, 1.35, -.2);
  g.add(body, top);
  return g;
}

// A vehicle's own tail-light material, so its brake lights and hazards
// light alone (the kit shares one Taillight among every car).
function ownTail(g) {
  g.traverse((c) => {
    if (!c.isMesh || c.material.name !== "Taillight") return;
    g.userData.tail = g.userData.tail || c.material.clone();
    c.material = g.userData.tail;
  });
}

function makeTractor() {
  const g = new T.Group();
  const red = new T.MeshLambertMaterial({ color: "#b8382c" }), black = new T.MeshLambertMaterial({ color: "#1d1d1d" });
  const body = new T.Mesh(new T.BoxGeometry(1.6, 1.2, 3.2), red); body.position.y = 1.3;
  const cab = new T.Mesh(new T.BoxGeometry(1.5, 1.3, 1.4), red); cab.position.set(0, 2.5, -.8);
  const wb = new T.CylinderGeometry(.9, .9, .5, 14); wb.rotateZ(Math.PI / 2);
  const wf = new T.CylinderGeometry(.5, .5, .4, 12); wf.rotateZ(Math.PI / 2);
  for (const [x, z, geo] of [[-1, -1, wb], [1, -1, wb], [-.95, 1.1, wf], [.95, 1.1, wf]]) { const w = new T.Mesh(geo, black); w.position.set(x, geo === wb ? .9 : .5, z); g.add(w); }
  g.add(body, cab);
  return g;
}

function makeCat() {
  // Seated on its haunches, front paws together, tail curled around one side.
  const g = new T.Group();
  const oval = (x, y, z, rx, ry, rz) => new T.SphereGeometry(1, 14, 10).scale(rx, ry, rz).translate(x, y, z);
  const part = (color, shapes) => {
    const mesh = new T.Mesh(mergeBoxes(shapes), new T.MeshLambertMaterial({ color }));
    g.add(mesh);
    return mesh;
  };
  part("#c08b63", [oval(0, .21, -.035, .145, .215, .145), oval(0, .44, .045, .134, .117, .12),
    ...[-1, 1].flatMap(side => [
      oval(side * .109, .119, -.068, .084, .118, .121),
      oval(side * .061, .105, .095, .039, .102, .044),
      new T.ConeGeometry(.058, .116, 3).translate(side * .081, .548, .042)
    ])]);
  part("#f1d4ad", [oval(0, .41, .144, .073, .041, .035),
    ...[-1, 1].map(side => oval(side * .061, .039, .125, .046, .033, .06))]);
  part("#67432f", [oval(0, .427, .175, .021, .014, .012),
    ...[-1, 1].map(side => oval(side * .052, .46, .15, .021, .019, .012))]);
  part("#ad483c", [new T.TorusGeometry(.089, .012, 8, 24).rotateX(Math.PI / 2).translate(0, .349, .028)]);
  part("#efbd67", [oval(0, .32, .125, .019, .024, .008)]);
  const eyes = new T.Mesh(mergeBoxes([-1, 1].map(side => oval(side * .052, .462, .161, .011, .01, .005))),
    new T.MeshBasicMaterial({ color: "#eceba2" }));
  eyes.visible = false; g.add(eyes); g.userData.eyes = eyes;
  const curl = new T.CatmullRomCurve3([[0, .09, 0], [.12, .065, -.05], [.23, .044, .02],
    [.25, .035, .16], [.18, .044, .24]].map(([x,y,z]) => new T.Vector3(x,y,z)));
  const tail = part("#86553b", [new T.TubeGeometry(curl, 14, .026, 8, false)]);
  tail.position.z = -.16;
  g.userData.tail = tail;

  const bowl = x => new T.LatheGeometry([[.076, 0], [.117, .059], [.117, .068], [.099, .067], [.068, .022], [0, .022]]
    .map(([r,y]) => new T.Vector2(r,y)), 20).translate(x, 0, .19);
  part("#da9f72", [bowl(-.36), bowl(-.63)]);
  part("#84b8c3", [oval(-.63, .055, .19, .099, .006, .099)]);
  part("#935937", [oval(-.36, .055, .19, .094, .029, .09),
    ...[0, 1, 2, 3, 4].map(i => oval(-.36 + .056 * Math.cos(i * 1.26), .076, .19 + .056 * Math.sin(i * 1.26), .025, .021, .024))]);
  return g;
}

function makeDuck(mother) {
  const g = new T.Group(), k = mother ? 1.6 : 1;
  const m = new T.MeshLambertMaterial({ color: mother ? "#8a6a48" : "#e6c44a" });
  const b = new T.Mesh(new T.SphereGeometry(.18 * k, 8, 6), m); b.scale.set(1, .8, 1.4); b.position.y = .18 * k;
  const h = new T.Mesh(new T.SphereGeometry(.1 * k, 8, 6), m); h.position.set(0, .34 * k, .2 * k);
  const beak = new T.Mesh(new T.BoxGeometry(.06 * k, .03 * k, .1 * k), new T.MeshLambertMaterial({ color: "#e08a2a" })); beak.position.set(0, .33 * k, .32 * k);
  g.add(b, h, beak);
  return g;
}

// The glass's lift (its sheen) fades with the dark: at night it read as pale
// lit panels over a dark cabin. 1 by day, .25 at night (set in lights()).
const glassSheen = { value: 1 };
// The kit combines all panes in one primitive. Only the two upper corners
// of the front passenger glass travel down their guides to the door sill.
function wagonWindows(wagon) {
  const front = wagon.getObjectByName("FrontGlass");
  if (front?.isMesh) {
    // Only the kerb-side pane drops. Its coordinates are local to the pane pair.
    const p=front.geometry.attributes.position;
    front.geometry.computeBoundingBox();
    const {min,max}=front.geometry.boundingBox;
    const low=min.y, high=max.y, pane=front.geometry=front.geometry.clone();
    const q=pane.attributes.position;
    let last=0;
    return amount=>{
      if(last===amount)return;
      for(let i=0;i<p.count;i++) if(p.getX(i)<0 && p.getY(i)>low)
        q.setY(i, high+(low-high)*amount);
      q.needsUpdate=true;
      last=amount;
    };
  }
  const upper = wagon.getObjectByName("Upper");
  let pane;
  upper?.traverse(part => {
    if (!part.isMesh) return;
    if (part.material.name === "Paint") {
      part.material = part.material.clone();
      part.material.side = T.DoubleSide;
    } else if (part.material.name === "Glass") pane = part;
  });
  if (!pane) return () => {};
  pane.material = pane.material.clone();
  pane.material.color.set("#83a4af");
  pane.material.opacity = .24;
  pane.material.forceSinglePass = true;
  pane.castShadow = false;
  pane.material.onBeforeCompile = sh => {
    sh.uniforms.sheen = glassSheen;
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float sheen;").replace("#include <opaque_fragment>", `
      float grazing = pow(1.0-abs(dot(normal,normalize(vViewPosition))),2.0);
      outgoingLight += sheen*(vec3(.08,.13,.16) + grazing*vec3(.18,.23,.27));
      diffuseColor.a += .22*grazing;
      #include <opaque_fragment>`);
  };
  pane.geometry = pane.geometry.clone();
  const pos = pane.geometry.attributes.position, corners = [];
  for (let i=0; i<pos.count; i++) {
    if (pos.getX(i)<-.70 && pos.getZ(i)>-.40 && pos.getZ(i)<.80)
      corners.push({ i, p: new T.Vector3().fromBufferAttribute(pos,i) });
  }
  const byZ = (a,b) => a.p.z-b.p.z;
  const top = corners.filter(c=>c.p.y>1.25).sort(byZ);
  const sill = corners.filter(c=>c.p.y<1.1).sort(byZ);
  let previous = -1;
  return amount => {
    if (previous === amount || top.length !== 2 || sill.length !== 2) return;
    previous = amount;
    for (let k=0; k<2; k++) {
      const a = top[k].p, b = sill[k].p;
      pos.setXYZ(top[k].i,T.MathUtils.lerp(a.x,b.x,amount),T.MathUtils.lerp(a.y,b.y,amount),T.MathUtils.lerp(a.z,b.z,amount));
    }
    pos.needsUpdate = true;
  };
}

function fitRadio(root){
  const panel=new T.Group();panel.name="Radio";panel.position.set(0,.903,.423);root.add(panel);
  const caseGeo=new T.BoxGeometry(.227,.113,.042);
  panel.add(new T.Mesh(caseGeo,new T.MeshLambertMaterial({color:"#123d42"})));
  const ticks=[];
  for(let i=0;i<=12;i++){
    const a=(i/12-.5)*2.35;
    ticks.push(new T.BoxGeometry(.003,i%4?.009:.016,.004).rotateZ(a).translate(-Math.sin(a)*.061,Math.cos(a)*.061-.019,-.024));
  }
  const brass=new T.MeshBasicMaterial({color:"#95f1d6"});
  panel.add(new T.Mesh(mergeGeometries(ticks),brass));
  const knob=new T.Mesh(new T.CylinderGeometry(.035,.038,.03,16).rotateX(Math.PI/2),new T.MeshLambertMaterial({color:"#ad7551"}));
  knob.position.set(0,-.019,-.036);panel.add(knob);
  knob.add(new T.Mesh(new T.BoxGeometry(.005,.031,.006).translate(0,.024,-.016),brass));
  let goal=0;
  panel.visible=false;
  return {panel,set:i=>{goal=(i/2-.5)*2.35;},
    frame(inside,dt,still){
      panel.visible=inside;
      if(inside)knob.rotation.z+=(goal-knob.rotation.z)*(still?1:1-Math.exp(-dt*15));
    }};
}

function kitWagon(g) {
  // The wagon (facing +z): wheels that roll and the front pair
  // steer, Biscuit the dog with ears on their own pivots, the cockpit for
  // the inside view, and lights that come on at night.
  if (!g) return null;
  const rig = wheelRig(g);
  // Tyre sidewalls a shade lighter than the tread, rims a faint metallic
  // grey: a colour on each tyre's own vertices (the axle is x, so a
  // sidewall's normal points along x). No new geometry or draw calls.
  {
    let tyre = null, rim = null;
    g.traverse((o) => {
      let p = o; while (p && p !== g && !/^Wheel(FL|FR|RL|RR)\d*$/.test(p.name)) p = p.parent;
      if (!o.isMesh || !p || p === g) return;
      const n = o.material.name;
      if (n === "Tyre") {
        tyre ||= Object.assign(o.material.clone(), { vertexColors: true });
        const nrm = o.geometry.attributes.normal;
        if (nrm && !o.geometry.attributes.color) {
          const col = new Float32Array(nrm.count * 3);
          for (let i = 0; i < nrm.count; i++) {
            const side = clamp((Math.abs(nrm.getX(i)) - .55) / .35, 0, 1), k = .94 + .66 * side;
            col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k;
          }
          o.geometry.setAttribute("color", new T.BufferAttribute(col, 3));
        }
        o.material = tyre;
      } else if (n === "Alloy") {
        // The face between the spokes is shaded dark by how deep it sits, so the
        // five spokes read and are seen to turn (its face stands at .13 of the
        // alloy's .09 to .153, the spoke tops at .153).
        const p = o.geometry.attributes.position;
        if (p && !o.geometry.userData.spokes) {
          o.geometry.userData.spokes = true; o.geometry.computeBoundingBox(); const { min, max } = o.geometry.boundingBox, out = max.x > -min.x, col = new Float32Array(p.count * 3);
          for (let i = 0; i < p.count; i++) { const k = .3 + .7 * clamp(((out ? p.getX(i) - min.x : max.x - p.getX(i)) / (max.x - min.x) - .64) / .36, 0, 1); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k; }
          o.geometry.setAttribute("color", new T.BufferAttribute(col, 3));
        }
        rim ||= Object.assign(o.material.clone(), { shininess: 54, vertexColors: true });
        if (rim.specular) rim.specular.set("#585c62");
        o.material = rim;
      }
    });
  }
  const backSeat=makePip();
  backSeat.root.position.set(.16,.86,-1.39);backSeat.root.scale.setScalar(.82);
  g.add(backSeat.root);
  let rearTime=0, flutter=0;
  // Who came along (the title's dog switches). Without Biscuit, Pip rides on the lap in his place.
  const along = { biscuit: true, pip: true }, lapAt = new T.Vector3();
  const pane=g.getObjectByName("FrontGlass");
  const sidePane=pane?.isMesh && g.getObjectByName("Glazing") ? rearGlass(g,pane) : null;
  const lowerWindow = wagonWindows(g);
  const get = (n) => g.getObjectByName(n);
  const dog = get("Dog"), neck = get("DogNeck"), fill = get("DogNeckFill");
  const earL = get("EarL"), earR = get("EarR"), wheel = get("SteeringWheel");
  const dog0 = dog && dog.position.clone(), neck0 = neck && neck.position.clone();
  const wheelQ = wheel && wheel.quaternion.clone(), turn = new T.Quaternion(), UP = new T.Vector3(0, 1, 0);
  // The two figures: whoever drives sits at the wheel, the other rides with
  // Biscuit on their lap.
  const crew = {}; let swapped = false;   // swapped: the player is the one in the red shirt
  for (const who of ["BuddyDrive", "BuddyRide", "PlayerDrive", "PlayerRide"]) {
    const root = get(who);
    if (root) crew[who] = { root, hands: [get(who + "HandL"), get(who + "HandR")].filter(Boolean), pl: get(who + "PalmL"), pr: get(who + "PalmR"), head: get(who + "Head"), sl: get(who + "ShoulderL"), sr: get(who + "ShoulderR"), el: get(who + "ElbowL"), er: get(who + "ElbowR") };
  }
  const mats = {};
  g.traverse(c => {
    if (!c.isMesh) return;
    const name = c.material.name;
    if (name === "Headlight" || name === "Taillight") {
      mats[name] ||= new T.MeshBasicMaterial({name});
      c.material = mats[name];
    }
  });
  const low = new T.Color("#c5ccbf"), high = new T.Color("#fff1cc");
  const tail = new T.Color("#75211c"), running = new T.Color("#e44129"), stop = new T.Color();
  const clearLenses = new T.MeshBasicMaterial({color:"#849799"});
  const lamps = [-.54,.54].map(x => new T.BoxGeometry(.116,.052,.045).translate(x,.60,-2.33));
  g.add(new T.Mesh(mergeGeometries(lamps), clearLenses));
  let braking = false;
  function tailColour() {
    if (braking) mats.Taillight?.color.setRGB(2.6,.12,.055);
    else mats.Taillight?.color.copy(stop);
  }
  const beam = new T.SpotLight("#ffe7bf", 0, 90, .5, .55, 1.2); beam.position.set(0, 1, 2.2);
  beam.target.position.set(0, 0, 22); g.add(beam, beam.target);
  let outK = 0, petIn = 5, petT = -1;
  // When a line is spoken (a moment()), the dog turns its head to the
  // passenger for a couple of seconds, then goes back to looking about.
  let listenT = 0, listenK = 0;
  const speakerAt = new T.Vector3(), neckAt = new T.Vector3();
  // Two-bone reach. Arms are modelled hanging down (local -y); everything here
  // is in the car's own space, where the people's parents are unrotated. The
  // elbow bends down and outward. With the crew model the hands are part of the
  // wheel and the forearm ends at their wrists, a little above nine and three.
  const made = !!crew.BuddyDrive?.hands.length, l1 = made ? .305 : .3, l2 = made ? .29 : .3;
  const RIM_L = made ? new T.Vector3(.1771, -.056, -.0215) : new T.Vector3(.147, 0, -.085), RIM_R = RIM_L.clone().setX(-RIM_L.x);
  const DOWN = new T.Vector3(0, -1, 0), grip = new T.Vector3(), d = new T.Vector3(), pole = new T.Vector3();
  const elbowAt = new T.Vector3(), fore = new T.Vector3(), qs = new T.Quaternion(), qi = new T.Quaternion();
  function reach(sh, el, H, side, way) {
    const S = sh.position;
    d.subVectors(H, S); const L = clamp(d.length(), .05, l1 + l2 - .002); d.normalize();
    const a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    if (way) pole.copy(way); else pole.set(side * .34, -.5, -.1);
    pole.addScaledVector(d, -pole.dot(d)).normalize();
    elbowAt.copy(S).addScaledVector(d, a).addScaledVector(pole, h);
    qs.setFromUnitVectors(DOWN, fore.subVectors(elbowAt, S).normalize());
    sh.quaternion.copy(qs);
    fore.subVectors(H, elbowAt).normalize().applyQuaternion(qi.copy(qs).invert());
    el.quaternion.setFromUnitVectors(DOWN, fore);
  }
  // The rider's hands on the dog, in the dog's own space so they go where it
  // goes: the wrist, the way the fingers point, the way the palm faces. On the
  // lap a hand each side; at the window the far arm carries it from below and
  // the near hand steadies its side. Petting slides the left hand. The elbow vector is
  // the way that elbow bends: the near arm reaches across in FRONT of the
  // chest, not through it.
  const hold = (at, fingers, palm, elbow) => {
    const f = new T.Vector3(...fingers).normalize(), p = new T.Vector3(...palm), x = f.clone().negate().cross(p).normalize();
    return { at: new T.Vector3(...at), elbow: new T.Vector3(...elbow), q: new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, f.clone().negate(), x.clone().cross(f.clone().negate()))) };
  };
  const LAP_L = hold([.125, .03, -.13], [-.25, -.1, 1], [-1, 0, -.2], [.34, -.5, -.1]), LAP_R = hold([-.12, 0, -.12], [.25, -.15, 1], [1, 0, -.2], [-.34, -.5, -.1]);
  const PET_L = hold([.06, .165, -.15], [-.2, -.1, 1], [-.2, -1, 0], [.5, -.6, .5]);
  const OUT_L = hold([.128, .0, -.1], [-.2, .3, 1], [-1, .1, 0], [.5, -.75, .8]), OUT_R = hold([.035, -.062, -.09], [-.1, .12, 1], [-.1, 1, 0], [-.34, -.5, -.1]);
  const wristQ = new T.Quaternion(), elbowWay = new T.Vector3();
  // From one hold to another by k, then over to a third by k2 (the petting).
  function place(c, side, from, to, k, third = to, k2 = 0, slide = 0) {
    const [sh, el, palm] = side > 0 ? [c.sl, c.el, c.pl] : [c.sr, c.er, c.pr];
    grip.lerpVectors(from.at, to.at, k).lerp(third.at, k2); grip.z += slide;
    elbowWay.lerpVectors(from.elbow, to.elbow, k).lerp(third.elbow, k2);
    reach(sh, el, grip.applyQuaternion(dog.quaternion).add(dog.position), side, elbowWay);
    wristQ.slerpQuaternions(from.q, to.q, k).slerp(third.q, k2).premultiply(dog.quaternion);
    palm.quaternion.copy(sh.quaternion).multiply(el.quaternion).invert().multiply(wristQ);
  }
  // The body on its springs: everything but the wheels hangs from a pivot at
  // axle height, so the body can roll and pitch over wheels that stay put.
  const H = .45, shell = new T.Group(), inner = new T.Group();
  shell.name = "BodyPivot"; shell.position.y = H; inner.position.y = -H; shell.add(inner);
  const isWheel = (o) => { let hit = false; o.traverse((c) => { if (/^Wheel(FL|FR|RL|RR)\d*$/.test(c.name)) hit = true; }); return hit; };
  for (const o of [...g.children]) if (!isWheel(o)) inner.add(o);
  g.add(shell);
  return {
    group: g,
    inner,
    // Roll (z), pitch (x, + is nose down) and a bob, in radians and metres.
    body(roll, pitch, bob) { shell.rotation.set(pitch, 0, roll); shell.position.y = H + bob; },
    spin(distance) { rig.spin(distance); },
    steer(s, auto) {
      rig.steer(-s * .4);
      // The wheel's local up points away from the driver, so a positive
      // turn is clockwise as the driver sees it: right.
      if (!wheel) return;
      wheel.quaternion.copy(wheelQ).multiply(turn.setFromAxisAngle(UP, s * 1.0));
      // The driver's hands hold the rim at ten and two and turn with it:
      // each arm is bent at shoulder and elbow to reach its grip.
      const c = crew[auto !== swapped ? "BuddyDrive" : "PlayerDrive"];
      if (!c || !c.el || !c.er) return;
      g.updateMatrixWorld(true);
      reach(c.sl, c.el, inner.worldToLocal(wheel.localToWorld(grip.copy(RIM_L))), 1);
      reach(c.sr, c.er, inner.worldToLocal(wheel.localToWorld(grip.copy(RIM_R))), -1);
    },
    // Biscuit leans out of the window on the open road; whoever holds the
    // dog holds on while it does, and now and then strokes its back.
    playAs(other) { swapped = other; },
    setAlong(biscuit, pip) { along.biscuit = biscuit; along.pip = pip; },
    dog(st, dt = 0, calm = false, front) {
      if(!calm)rearTime+=dt;
      backSeat.pose(rearTime,0,0,"sit",calm);
      if (!dog || !neck) return;        // an older kit without the neck pivot
      const now = performance.now(), rider = crew[st.auto !== swapped ? "PlayerRide" : "BuddyRide"];
      if (!along.biscuit) {
        // Biscuit stayed home: the windows stay up; Pip, if along, sits where he would, facing the road.
        lowerWindow(0); sidePane?.(0); outK = 0;
        if (along.pip) {
          lapAt.copy(dog0); if (dog.parent !== g) { dog.parent.localToWorld(lapAt); g.worldToLocal(lapAt); }
          backSeat.root.position.copy(lapAt); backSeat.root.rotation.set(0, 0, 0);   // its head is at +z, the road
        }
        if (rider?.pl && rider.pr) { place(rider, 1, LAP_L, OUT_L, 0); place(rider, -1, LAP_R, OUT_R, 0); }
        return;
      }
      if (!sidePane) { backSeat.root.position.set(.16,.86,-1.39); backSeat.root.rotation.set(0, 0, 0); }
      // It leans out only when someone can hold it there.
      const speed=Math.abs(st.v);
      const out=!!(rider?.pl && rider.pr && speed>.3 && speed<12 && st.mix<.5 &&
        (front==="clear" || front==="breezy") && st.rain<.08 && !st.inTunnel && !st.ended);
      if (!calm) flutter+=dt*(6+speed*1.4);
      outK=calm ? +out : outK+clamp(+out-outK,-dt*1.65,dt*.95);
      const opening = clamp(outK/.32,0,1);
      lowerWindow(opening);
      const { lift, lean } = poseDog(dog, neck, fill, dog0, neck0, clamp((outK-.32)/.68,0,1));
      const t = now / 1000;
      // Looking about inside; leaning out he faces the view, turned away from the door mirror.
      neck.rotation.y = (1 - outK) * Math.sin(t * .37) * .3 + outK * (-.6 + Math.sin(t * .23) * .12);
      listenT = Math.max(0, listenT - dt);
      listenK += ((listenT > 0 ? 1 : 0) - listenK) * (1 - Math.exp(-dt / (listenT > 0 ? .22 : .6)));   // turns quickly, drifts back lazily
      const speaker = crew[(swapped ? "Player" : "Buddy") + (st.auto ? "Drive" : "Ride")];
      if (listenK > .001 && speaker && speaker.head && neck.parent) {
        speaker.head.getWorldPosition(speakerAt); neck.getWorldPosition(neckAt);
        neck.parent.worldToLocal(speakerAt); neck.parent.worldToLocal(neckAt);
        const toHim = clamp(Math.atan2(speakerAt.x - neckAt.x, speakerAt.z - neckAt.z), -.75, .75);
        neck.rotation.y += (toHim - neck.rotation.y) * listenK * (1 - outK * .6);
      }
      const flap = calm ? 0 : Math.sin(flutter)*Math.min(speed/11,1)*.35*outK;
      if (sidePane) {
        sidePane(opening);
        backSeat.root.position.set(.16-.82*lean,.86+.044*lift,-1.39+.47*lift);
        backSeat.root.rotation.y=-1.57*lean;
        backSeat.root.rotation.x+=.42*lean;
      }
      const blow = .05 + outK * (.5 + Math.min(Math.abs(st.v) / 14, 1) * .6);
      if (earL) earL.rotation.x = blow + flap;
      if (earR) earR.rotation.x = blow - flap;
      // The rider's hands. Petting: two slow strokes along the dog's back.
      if (!rider || !rider.pl || !rider.pr) return;
      if (petT < 0 && outK < .1 && (petIn -= dt) <= 0) petT = 0;
      let stroke = 0;
      if (petT >= 0) {
        petT += dt * (out ? 3 : 1);          // it's getting up: let it
        stroke = .5 - .5 * Math.cos(petT / 1.4 * Math.PI * 2);
        if (petT > 2.8) { petT = -1; petIn = 7 + Math.random() * 8; }
      }
      neck.rotation.x = -stroke * .12;                                  // it leans into it
      const hands = Math.max(lift, lean);                               // they take it as it rises
      const petK = petT < 0 ? 0 : clamp(Math.min(petT, 2.8 - petT) / .4, 0, 1);
      place(rider, 1, LAP_L, OUT_L, hands, PET_L, petK, petK * stroke * .12);
      place(rider, -1, LAP_R, OUT_R, hands);
    },
    listen(seconds = 2.2) { listenT = seconds; },
    neckYaw() { return neck ? +neck.rotation.y.toFixed(3) : null; },
    // Who sits where, and the head of whoever the camera is out of its way.
    cabin(inside, auto, camDriver = true, parked = false) {
      backSeat.root.visible=!parked && along.pip;
      if (dog) dog.visible = !parked && along.biscuit;
      for (const [who, c] of Object.entries(crew)) {
        c.root.visible = !parked && ((who === "BuddyDrive" || who === "PlayerRide") === (auto !== swapped));
        for (const h of c.hands) h.visible = c.root.visible;   // the drivers' hands live on the wheel
        if (c.head) c.head.visible = !(inside && (camDriver ? /Drive$/ : /Ride$/).test(who));
      }
    },
    // on: 0 when everyone has got out (engine off, lamps dark).
    lights(night, on = 1) {
      glassSheen.value = 1 - .75 * night;
      beam.intensity = night * 260 * on;
      mats.Headlight?.color.lerpColors(low, high, night * on);
      stop.lerpColors(tail, running, night * on);
      tailColour();
    },
    signal(slowing, backwards) {
      if (slowing !== braking) { braking = slowing; tailColour(); }
      clearLenses.color.set(backwards ? "#fffbd5" : "#849799");
    }
  };
}

function makeWagon() {
  // Grey-box wagon: the estate car, facing +z.
  const g = new T.Group();
  const paint = new T.MeshLambertMaterial({ color: "#2c6e8f" }), glass = new T.MeshLambertMaterial({ color: "#2f3a44" });
  const dark = new T.MeshLambertMaterial({ color: "#1d1b19" });
  const body = new T.Mesh(new T.BoxGeometry(1.84, .78, 4.6), paint); body.position.y = .72;
  const cabin = new T.Mesh(new T.BoxGeometry(1.7, .66, 3.1), glass); cabin.position.set(0, 1.42, -.35);
  const roof = new T.Mesh(new T.BoxGeometry(1.74, .1, 3.0), paint); roof.position.set(0, 1.78, -.4);
  const rails = new T.Mesh(new T.BoxGeometry(1.5, .06, 2.6), dark); rails.position.set(0, 1.86, -.4);
  g.add(body, cabin, roof, rails);
  const wheels = [];
  const wg = new T.CylinderGeometry(.36, .36, .28, 14); wg.rotateZ(Math.PI / 2);
  for (const [x, z] of [[-.88, 1.45], [.88, 1.45], [-.88, -1.45], [.88, -1.45]]) { const w = new T.Mesh(wg, dark); w.position.set(x, .36, z); g.add(w); wheels.push(w); }
  const headMat = new T.MeshBasicMaterial({ color: "#f6e8cc" }), tailMat = new T.MeshBasicMaterial({ color: "#8a1f17" });
  for (const x of [-.6, .6]) {
    const h = new T.Mesh(new T.BoxGeometry(.36, .14, .05), headMat); h.position.set(x, .82, 2.31); g.add(h);
    const t = new T.Mesh(new T.BoxGeometry(.36, .14, .05), tailMat); t.position.set(x, .9, -2.31); g.add(t);
  }
  const beam = new T.SpotLight("#ffe7bf", 0, 90, .5, .55, 1.2); beam.position.set(0, 1, 2.2);
  beam.target.position.set(0, 0, 22); g.add(beam, beam.target);

  // Biscuit: a cream head with darker ears, in the passenger window (right
  // side, which is -x for a car facing +z).
  const dog = new T.Group();
  const tan = new T.MeshLambertMaterial({ color: "#e6d2ae" }), ear = new T.MeshLambertMaterial({ color: "#9a6a3e" });
  const head = new T.Mesh(new T.SphereGeometry(.2, 12, 10), tan); head.scale.set(1, .95, 1.1);
  const muzzle = new T.Mesh(new T.SphereGeometry(.1, 10, 8), ear); muzzle.position.set(0, -.05, .18);
  const earL = new T.Mesh(new T.BoxGeometry(.06, .22, .12), ear), earR = earL.clone();
  earL.position.set(.17, .06, -.02); earR.position.set(-.17, .06, -.02);
  dog.add(head, muzzle, earL, earR);
  dog.position.set(-.55, 1.45, .35);
  g.add(dog);

  // The cockpit for the inside view: dashboard and pillars.
  const cockpit = new T.Group();
  const dash = new T.Mesh(new T.BoxGeometry(1.7, .3, .55), new T.MeshLambertMaterial({ color: "#3d4438" })); dash.position.set(0, .98, .95);
  const pl = new T.Mesh(new T.BoxGeometry(.05, .75, .05), dark); pl.position.set(.88, 1.45, .75); pl.rotation.x = -.5;
  const pr = pl.clone(); pr.position.x = -.82;
  cockpit.add(dash, pl, pr); cockpit.visible = false;
  g.add(cockpit);

  let roll = 0;
  return {
    group: g,
    spin(distance) { roll += distance / .36; wheels.forEach((w) => { w.rotation.x = roll; }); },
    dog(st) {
      const out = (st.v > 3 && st.path.name === "meadow" && !st.inTunnel && !st.ended) || st.path.name === "loop";
      dog.position.x += ((out ? -.98 : -.5) - dog.position.x) * .08;
      const flap = out ? Math.sin(performance.now() / 55) * Math.min(st.v / 14, 1) * .5 : 0;
      earL.rotation.x = -.3 - flap; earR.rotation.x = -.3 + flap;
    },
    cabin(inside) { cabin.visible = roof.visible = rails.visible = !inside; cockpit.visible = inside; },
    lights(night, on = 1) { beam.intensity = night * 260 * on; headMat.color.set(night > .5 && on > .5 ? "#fff6dc" : "#f6e8cc"); tailMat.color.set(night > .5 && on > .5 ? "#ff3b30" : "#8a1f17"); }
  };
}
