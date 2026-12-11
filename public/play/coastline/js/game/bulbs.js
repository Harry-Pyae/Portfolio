/*
  BULBS: strings of lights hung between fixings, sagging in each span, and
  things that come on one by one.
    strand(points, opts)   bulb positions along a polyline of fixings
    bulbMesh(T, list, o)   one InstancedMesh of glass bulbs (one draw call)
    twinkle(i, t)          a bulb's brightness now, 0.75..1, its own phase
    oneByOne(n, from, to)  when each of n lights comes on, shuffled
  Each span sags as sin(pi f) of its length.
*/

/**
 * Fixings [[x, y, z], ...]; bulbs every `spacing` m; each span sags by
 * `sag` x its length at the middle. Returns { bulbs: [[x, y, z]...],
 * wire: [[x, y, z]...] } (the wire sampled every half spacing, for a line).
 */
export function strand(points, { spacing = .5, sag = .06 } = {}) {
  const bulbs = [], wire = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const at = (f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - sag * len * Math.sin(Math.PI * f), a[2] + (b[2] - a[2]) * f];
    const n = Math.max(1, Math.round(len / spacing)), w = n * 2;
    for (let k = i === 1 ? 0 : 1; k <= w; k++) wire.push(at(k / w));
    // Bulbs between the fixings, not on them.
    for (let k = 0; k < n; k++) bulbs.push(at((k + .5) / n));
  }
  return { bulbs, wire };
}

// Warm white, and the old five-colour set.
export const PALETTES = { warm: ["#ffd9a0"], gold: ["#ffc870", "#ffe2a8"], party: ["#ff5a5a", "#ffc23d", "#4fd17c", "#4aa8ff", "#ff7ad9"] };

/** Bulbs as small glass spheres, coloured from a palette in turn. */
export function bulbMesh(T, list, { radius = .045, palette = PALETTES.warm, name = "Bulbs" } = {}) {
  const m = new T.InstancedMesh(new T.IcosahedronGeometry(radius, radius <= .1 ? 0 : 1), new T.MeshBasicMaterial({ toneMapped: false }), list.length);
  const M = new T.Matrix4(), c = new T.Color();
  list.forEach(([x, y, z], i) => { m.setMatrixAt(i, M.makeTranslation(x, y, z)); m.setColorAt(i, c.set(palette[i % palette.length])); });
  m.name = name; m.userData.base = list.map((_, i) => palette[i % palette.length]);
  return m;
}

/** Brightness of bulb i at time t (s): slow, out of step with its neighbours. */
export const twinkle = (i, t, rate = .6) => .875 + .125 * Math.sin(t * rate * (1 + (i * 7 % 5) * .13) + i * 2.399);

/** n lights coming on between `from` and `to` (s, or any clock), in a
 *  shuffled order; seed keeps it the same every night. Returns the times. */
export function oneByOne(n, from, to, seed = 7) {
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const times = new Array(n);
  // Evenly spread, each nudged a little so it never looks like a metronome.
  order.forEach((light, k) => { times[light] = from + (to - from) * Math.min(1, (k + .5 + (rnd() - .5) * .8) / n); });
  return times;
}
