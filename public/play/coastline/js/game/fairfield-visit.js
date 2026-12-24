/*
  ON FOOT IN FAIRFIELD. fairfield.js works in its own metres; the walkers
  (overlook.js) in the map's. This stands between them: each place becomes a
  stop with the shape overlook.js expects, and each question a place asks
  about the party is answered in the district's metres.
  A place: { id, name, foot(x, z), within(x, z), enter(x, z), face(), seats,
  actions, yard?(x, z), route?, guide?, frame?, seated?, leave?, meal?, shift?, aloft?, lower? }.
  SEATS and ACTS may be swapped at any time (the Glasshouse has one set a floor).
*/
import { eat, piecesLeft } from "./dishes.js";

const BITE = 2.6;   // seconds between bites

export function createVisit(overlook, DX, DZ) {
  const places = [], owner = new Map(), seen = new Map();
  let dish = null, nextBite = 0, bites = 0;
  // One lasting world object for each seat and action, so the one in use stays the same one.
  const once = (s, make) => seen.get(s) || seen.set(s, make(s)).get(s);
  const action = (a) => ({ x: a.x + DX, z: a.z + DZ, r: a.r, label: a.label, run: a.run });

  function addPlace(p) {
    p.SEATS = p.seats; p.ACTS = p.actions;
    const lift = (s) => (s.kind === "wheel" ? -.03 : s.level === 1 ? .035 : -.075);   // how far this bench is from the usual .6 m
    const seat = (s) => ({
      get x() { return s.x + DX + (s.kind === "wheel" ? p.shift[0] : 0); }, get z() { return s.z + DZ + (s.kind === "wheel" ? p.shift[2] : 0); },
      yaw: s.yaw, r: s.r, kind: s.kind, motion: { x: 0, y: lift(s), z: 0 }, get label() { return s.label(); }
    });
    const stop = {
      id: p.id, name: p.name, view: p.face(), dx: Math.sin(p.face()), dz: Math.cos(p.face()),
      get seats() { return p.SEATS.map((s) => once(s, seat)); }, get actions() { return p.ACTS.map((a) => once(a, action)); },
      height: (x, z) => p.foot(x - DX, z - DZ),
      bound(out, x, z) { const [a, b] = p.within(x - DX, z - DZ); return out.set(a + DX, 0, b + DZ); },
      door(x, z) { const [a, b] = p.enter(x - DX, z - DZ); return [a + DX, b + DZ]; },
      // Past the edge of its own floor (yard) a place is open ground like any other: game.js openGround().
      get roam() { return !!p.yard && !p.busy && !p.aloft; }, far: p.far, onPath: () => true,
      yard: (x, z) => !p.yard || p.yard(x - DX, z - DZ),
      clear(out) { for (const [a, b, r] of p.off || []) { const dx = out.x - DX - a, dz = out.z - DZ - b, d = Math.hypot(dx, dz) || .001; if (d < r) { out.x += dx / d * (r - d); out.z += dz / d * (r - d); } } },
      route(x, z, tx, tz) { if (!p.route || p.yard && !(p.yard(x - DX, z - DZ) && p.yard(tx - DX, tz - DZ)) && !p.off) return [tx, tz]; const [a, b] = p.route(x - DX, z - DZ, tx - DX, tz - DZ); return [a + DX, b + DZ]; },
      guide(v, dt, still) { if (!p.guide) return false; v.x -= DX; v.z -= DZ; const on = p.guide(v, dt, still); v.x += DX; v.z += DZ; return on; },
      camera(focus, eye, aspect) { if (!p.frame) return; for (const q of [focus, eye]) { q.x -= DX; q.z -= DZ; } p.frame(eye, focus, aspect); for (const q of [focus, eye]) { q.x += DX; q.z += DZ; } },
      seated(s) { p.seated?.(s?.kind || null); if (dish) eat(dish, -1); dish = (s && p.meal?.(s.kind)) || null; nextBite = 1.4; bites = 0; },
      leave() { p.leave?.(); if (dish) eat(dish, -1); dish = null; },
      ownWalls: (x, z) => !!p.ownWalls?.(x - DX, z - DZ),   // it keeps its own walls there
      canReturn: () => !p.up?.() && !p.busy,
      get aloft() { return !!p.aloft; }, lower: () => p.lower?.(), get indoors() { return !!p.indoors; },
      ownCamera: !!p.ownCamera, leadOff: !!p.leadOff
    };
    owner.set(stop, p); places.push(stop);
    return p;
  }
  const local = (v, out) => out.set(v.x - DX, v.y, v.z - DZ);
  return {
    places, addPlace,
    get place() { return (overlook.mode && owner.get(overlook.place)) || null; },
    get id() { return this.place?.id || ""; },
    get walking() { return !!this.place && overlook.mode === "walk"; },
    get gaze() { return overlook.gaze; },
    // Where one of the party stands (1 is the player), and the passenger's or driver's hand.
    walker: (i, out) => local(overlook.feet()[i], out),
    hand: (i, out) => local(overlook.hand(i, out), out),
    perform: (i, act, seconds) => overlook.perform(i, act, seconds),
    // At a table with something on it they eat it, turn about, and it goes down piece by piece.
    step(dt) {
      if (!dish || !this.place || overlook.mode !== "bench" || (nextBite -= dt) > 0) return;
      nextBite = BITE;
      if (piecesLeft(dish) <= 0) { dish = null; return; }
      const i = bites++ % 3 === 1 ? 0 : 1;
      overlook.perform(i, bites % 4 === 0 ? "drink" : "eat", BITE); eat(dish, 1);
    }
  };
}
