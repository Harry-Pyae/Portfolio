import * as T from "../vendor/three-0.186.1/three.module.js";

// Both tiles use the ground polygons' existing world-metre UVs and mipmaps.
// The lawn is shared by the open ground and the hay meadow.
export function groundTile(paving) {
  const size = 64, pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const a = x * Math.PI / 32, b = y * Math.PI / 32;
    const grain = ((x * 31 + y * 67 + x * y * 13) % 11) / 10;
    let r, g, blue;
    if (paving) {
      const course = Math.floor(y / 8), offset = x + (course % 2) * 8;
      const joint = y % 8 === 0 || offset % 16 === 0;
      const stone = joint ? 193 : 216 + ((Math.floor(offset / 16) * 3 + course * 7) % 17);
      r = stone + grain * 5; g = stone + 2; blue = stone + 4;
    } else {
      const slope = Math.sin(a + Math.cos(b)) * 9 + Math.sin(2 * b - a) * 7 + Math.cos(3 * a + 2 * b) * 4;
      r = 228 + slope + grain * 6; g = 236 + slope * .64 + grain * 5; blue = 209 + slope + grain * 8;
    }
    pixels.set([r, g, blue, 255], (y * size + x) * 4);
  }
  const t = new T.DataTexture(pixels, size, size);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.setScalar(1 / (paving ? 3.6 : 35));
  t.generateMipmaps = true;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}

// Compact opaque vertex colours let petals, leaves and stems share one draw.
function colouredMesh() {
  const positions = [], colours = [], indices = [];
  const colour = new T.Color();
  function vertex(x, y, z, hex) {
    positions.push(x, y, z);
    colour.set(hex);
    colours.push(Math.round(colour.r * 255), Math.round(colour.g * 255), Math.round(colour.b * 255));
    return positions.length / 3 - 1;
  }
  function finish() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    g.setAttribute("color", new T.Uint8BufferAttribute(colours, 3, true));
    g.setIndex(indices);
    g.computeVertexNormals();
    g.setAttribute("normal", new T.Int8BufferAttribute(Int8Array.from(g.attributes.normal.array, n => Math.round(127 * n)), 3, true));
    return g;
  }
  return { vertex, indices, finish };
}

// Each crown and stone has a closed core so it also silhouettes properly at night.
export function roadsideProp(bush) {
  const { vertex, indices, finish } = colouredMesh();
  const mound = (x, z, rx, rz, height, seed) => {
    const sides = bush ? 7 : 5, rings = [];
    for (const [level, radius, y] of [[0, .88, -.08], [1, 1, height * .38], [2, bush ? .43 : .71, height]]) {
      rings.push(Array.from({ length: sides }, (_, i) => {
        const a = i * 2 * Math.PI / sides + seed, k = radius * (1 + .14 * Math.sin(i * 4 + seed));
        const shades = bush ? ["#354d38", "#597a46", "#869958"] : ["#595652", "#8b837b", "#b9ad98"];
        return vertex(x + Math.cos(a) * rx * k + .09 * level, y + .08 * Math.sin(a * 2), z + Math.sin(a) * rz * k, shades[level]);
      }));
    }
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      for (let r = 0; r < 2; r++) indices.push(rings[r][i], rings[r+1][i], rings[r+1][j], rings[r][i], rings[r+1][j], rings[r][j]);
      if (i > 0 && i < sides - 1) indices.push(rings[2][0], rings[2][j], rings[2][i]);
    }
  };
  if (bush) {
    mound(-.62, .12, .83, .69, .95, .6);
    mound(.05, -.24, .84, .72, 1.32, 1.8);
    mound(.67, .22, .68, .65, .81, 2.4);
    for (let i = 0; i < 24; i++) {
      const a = i * 2.4, x = Math.cos(a), z = Math.sin(a), h = .6 + .35 * Math.sin(i * 1.5);
      const base = vertex(x * .78, h, z * .62, "#496341"), tip = vertex(x * 1.42, h + .47, z * 1.01, "#9ba861");
      const left = vertex(x * 1.1 - z * .16, h + .29, z * .8 + x * .16, "#789852");
      const right = vertex(x * 1.1 + z * .16, h + .12, z * .8 - x * .16, "#59804d");
      indices.push(base, left, tip, base, tip, right);
    }
  } else {
    mound(-.19, 0, 1.31, .83, .92, .22);
    mound(.9, .29, .67, .47, .39, 1.1);
  }
  return finish();
}

export function beaconSkerry(rim, depth) {
  const { vertex, indices, finish } = colouredMesh();
  const rings = [[1.45, -depth - .2, "#484d49"], [1.32, -depth + .4, "#646863"], [1.13, -.9, "#958976"], [1, 0, "#82905f"]]
    .map(([scale, y, colour]) => rim.map(([x, z]) => vertex(x * scale, y, z * scale, colour)));
  for (let i = 0; i < rim.length; i++) {
    const j = (i + 1) % rim.length;
    for (let r = 0; r < 3; r++) indices.push(rings[r][i], rings[r+1][i], rings[r+1][j], rings[r][i], rings[r+1][j], rings[r][j]);
    if (i > 0 && i < rim.length - 1) indices.push(rings[3][0], rings[3][j], rings[3][i]);
  }
  return finish();
}

// Cupped poppies in the fields, ivory daisies on the wooded ridge. A clump
// shares one centre vertex per flower and is bounded to fit the narrow verge.
export function vergeFlowers(poppies) {
  const { vertex, indices, finish } = colouredMesh();
  const petals = poppies ? ["#e07a3f", "#f2b84b", "#c8553d"] : ["#fff1ca", "#d1b6e3", "#f7e0ab"];
  for (let stem = 0; stem < 9; stem++) {
    const angle = stem * 2.4, radius = .25 * Math.sqrt(stem);
    const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius * .69;
    const h = .33 + .21 * (1 + Math.sin(stem * 1.82)), dx = .08 * Math.sin(angle), dz = .08 * Math.cos(angle);
    const root = vertex(x - .023, 0, z, "#637952"), heel = vertex(x + .023, 0, z, "#758951");
    const bud = vertex(x + dx, h, z + dz, "#b98b42");
    indices.push(root, heel, bud);
    for (const side of [-1, 1]) {
      const tip = vertex(x + side * .23, h * .64, z + dz * 2, "#98a55f");
      const fold = vertex(x + side * .07, h * .38, z + .075, "#72844f");
      indices.push(root, fold, tip);
    }
    const n = poppies ? 4 : 6, r = poppies ? .18 : .155;
    for (let petal = 0; petal < n; petal++) {
      const a = angle + petal * Math.PI * 2 / n, colour = petals[stem % 3];
      const rim = (turn, len, lift) => vertex(x + dx + len * Math.cos(a + turn), h + lift, z + dz + len * Math.sin(a + turn), colour);
      const left = rim(-.42, r * .86, .036), end = rim(0, r, poppies ? .095 : .04), right = rim(.42, r * .86, .045);
      indices.push(bud, right, end, bud, end, left);
    }
  }
  return finish();
}

// A broken reef, visible from the coast road. Each rock has a dark wet foot,
// a weathered upper face, and a few short arcs of foam on the seaward side.
// side: which side of the road the sea is on (-1 left, 1 right).
export function shoreReef(road, start, end, depth, wet, side = -1) {
  const { vertex, indices, finish } = colouredMesh();
  for (let i = 0, s = start + 33; s < end - 10; s += 39, i++) {
    const centre = road.point(s, side * (31 + 11 * Math.sin(i * 2.3)));
    for (let k = 0; k < 4; k++) {
      const x = centre.x + side * Math.sin(k * 2.2 + i) * k * 2.8, z = centre.z + k * 2.5;
      const r = (k ? 1.4 : 3.1) * (1 + .24 * Math.sin(i)), height = r * (.55 + .18 * Math.cos(i + k));
      const point = (j, scale) => {
        const a = j * Math.PI / 4 + .28 * Math.sin(i + k), radius = r * scale * (1 + .14 * Math.sin(3 * a + i));
        return [x + Math.cos(a) * radius * 1.4, z + Math.sin(a) * radius];
      };
      if (!wet(x, z) || !Array.from({ length: 8 }, (_, j) => point(j, 1.55)).every(([px, pz]) => wet(px, pz))) continue;
      const ring = (scale, y, colour) => Array.from({ length: 8 }, (_, j) => {
        const [px, pz] = point(j, scale);
        return vertex(px, y + (y > -depth + .2 ? Math.sin(j * 1.8 + k) * height * .12 : 0), pz, colour);
      });
      const base = ring(1, -depth - .1, "#485757"), seam = ring(.87, -depth + height * .48, "#827c68");
      const cap = ring(.52, -depth + height, "#a9a38e");
      for (let j = 0; j < 8; j++) {
        const next = (j + 1) % 8;
        for (const [lo, hi] of [[base, seam], [seam, cap]]) indices.push(lo[j], hi[j], hi[next], lo[j], hi[next], lo[next]);
        if (j > 0 && j < 7) indices.push(cap[0], cap[next], cap[j]);
      }
      // Taper both ends of the wash into the water, leaving a break between crests.
      for (const from of [1.8, 4.1]) {
        let previous;
        for (let step = 0; step <= 5; step++) {
          const j = from + step * .33, swell = .09 * Math.sin(Math.PI * step / 5);
          const pair = [-1, 1].map(edge => {
            const [px, pz] = point(j, 1.13 + .025 * Math.cos(j * 2) + edge * swell);
            return vertex(px, -depth + .045, pz, edge < 0 ? "#a6d9d0" : "#d8ece6");
          });
          if (previous) indices.push(previous[0], pair[1], previous[1], previous[0], pair[0], pair[1]);
          previous = pair;
        }
      }
    }
  }
  return finish();
}

// Only under the autumn avenue: fallen leaves. A single opaque mesh sits on the narrow
// gravel shoulders, above the verge and outside the painted lane.
export function fallenBlossom(road, trees) {
  const { vertex, indices, finish } = colouredMesh();
  let seed = 837;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (const { s, side } of trees) for (let i = 0; i < 46; i++) {
    const q = road.point(s + (rnd() - rnd()) * 9, side * (4.02 + rnd() * 1.45));
    const a = rnd() * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a), r = .035 + rnd() * .045;
    const color = rnd() < .62 ? "#c8642e" : "#e0a03a";
    const base = vertex(q.x - r * dx, .065, q.z - r * dz, color);
    for (const [along, across] of [[.15, .55], [1, .13], [.32, -.61]]) {
      vertex(q.x + r * (along * dx - across * dz), .069, q.z + r * (along * dz + across * dx), color);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return finish();
}
