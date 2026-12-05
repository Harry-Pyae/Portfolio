import { Path } from "./road.js";

// One-way lane centres. The ferry turnaround opens into the empty ground
// beyond the boulevard. Both roundabout joins follow its circulating tangent.
export function returnRoads(meadow, ridge, atRing, angles) {
  const end = meadow.sample(meadow.length);
  const local = (forward, right) => [
    end.x + forward * end.tx - right * end.tz,
    end.z + forward * end.tz + right * end.tx
  ];
  const turn = new Path([[0,1.8],[8,2],[17,7],[25,5],[29,-3],[26,-11],
    [18,-14],[10,-10],[4,-4],[0,-1.8],[-8,-1.8]].map(([f,d]) => local(f,d)), { name: "far-bank-turn" });
  const entryAngle = angles.meadow + 18, exitAngle = angles.ridge - 18;
  const fromMeadow = 48, toRidge = ridge.length - 48;
  const towardStart = q => ({ ...q, tx: -q.tx, tz: -q.tz });
  function connector(a, b) {
    const reach = Math.hypot(b.x - a.x, b.z - a.z) * .45;
    const points = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16, u = 1 - t;
      points.push(["x","z"].map(k => u*u*u*a[k] + 3*u*u*t*(a[k] + reach*a["t"+k])
        + 3*u*t*t*(b[k] - reach*b["t"+k]) + t*t*t*b[k]));
    }
    return points;
  }
  // Stay in the right-hand lane of the shared approach until its flare.
  // Joining directly from 48 m away sends the two directions across each other.
  const flare = 19;
  const lane = (path, first, last) => Array.from({length:first-last+1}, (_,i) => {
    const q = path.point(first-i,-1.8);
    return [q.x,q.z];
  });
  const entry = new Path([...lane(meadow,fromMeadow,flare+1),
    ...connector(towardStart(meadow.point(flare,-1.8)),atRing(entryAngle))], {name:"meadow-entry"});
  const exit = new Path([...connector(atRing(exitAngle),towardStart(ridge.point(ridge.length-flare,-1.8))),
    ...lane(ridge,ridge.length-flare-1,toRidge)], {name:"ridge-exit"});
  return { turn, entry, exit, entryAngle, exitAngle, fromMeadow, toRidge };
}
