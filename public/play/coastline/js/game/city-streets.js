// Harbor Town's side streets belong to the free drive. The bridge road still
// carries the through traffic. Map x runs east, so x0 < x1 on every street.
import * as T from "../vendor/three-0.186.1/three.module.js";
import { ROUTE } from "./route.js";

const streets = [];
function street(name, x0, z0, x1, z1, width) {
  const r = width / 2;
  streets.push({ name, horizontal: z0 === z1, x0, z0, x1, z1, r,
    left: x0 - r, right: x1 + r, top: z0 - r, bottom: z1 + r });
}
street("Sail Loft", -526, 1194, -355, 1194, 6.4);
street("Lantern Lane", -526, 1194, -526, 1237, 6);
street("East Steps", -355, 1194, -355, 1237, 6);
street("Quay Street", -526, 1237, -346, 1237, 7);
street("Ferry Street", -516, 1315, -346, 1315, 7);
street("Net Lane", -346, 1237, -346, 1315, 5.6);
street("Ferry Lane", -516, 1237, -516, 1315, 5.6);
street("Bridge Street", -806, 1495, -348, 1495, 7);
street("Salt Yard", -806,1495,-806,1571,6);
street("Tower Street", -806, 1571, -348, 1571, 7.4);
street("Orchard Street", -708, 1623, -348, 1623, 7);
street("Harbour Mews", -348, 1495, -348, 1623, 5.6);
street("Station Lane", -564, 1495, -564, 1623, 6);
street("West Lane", -708, 1495, -708, 1623, 5.6);

export const CITY_STREETS = streets;
// Rounded inside corners where two streets meet: a quarter of asphalt, CORNER_R round, over the
// pavement's corner. It reaches .41 R in from the corner (2.1 m at 5 m), inside the 2.1 m
// pavement, so the buildings keep their lots.
const CORNER_R = 5;
export const CITY_CORNERS = [];
for (const h of streets.filter((s) => s.horizontal)) for (const v of streets.filter((s) => !s.horizontal)) {
  if (v.x0 < h.x0 - .01 || v.x0 > h.x1 + .01 || h.z0 < v.z0 - .01 || h.z0 > v.z1 + .01) continue;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    if (sx > 0 ? v.x0 >= h.x1 - .01 : v.x0 <= h.x0 + .01) continue;   // the cross street goes on that way
    if (sz > 0 ? h.z0 >= v.z1 - .01 : h.z0 <= v.z0 + .01) continue;   // and so does the lane
    const cx = v.x0 + sx * v.r, cz = h.z0 + sz * h.r;
    CITY_CORNERS.push({ cx, cz, sx, sz, ox: cx + sx * CORNER_R, oz: cz + sz * CORNER_R });
  }
}
const inCorner = (x, z) => CITY_CORNERS.some((c) => {
  const u = (x - c.cx) * c.sx, w = (z - c.cz) * c.sz;
  return u >= 0 && w >= 0 && u <= CORNER_R && w <= CORNER_R && Math.hypot(x - c.ox, z - c.oz) >= CORNER_R;
});
const crossStreets = streets.filter(s => s.horizontal);
const streetBounds = {
  left: Math.min(...streets.map(s => s.left)), right: Math.max(...streets.map(s => s.right)),
  top: Math.min(...streets.map(s => s.top)), bottom: Math.max(...streets.map(s => s.bottom))
};

function gap(s, x, z) {
  return Math.max(s.left - x, x - s.right, s.top - z, z - s.bottom);
}
export function onCityStreet(x, z, margin = 0) {
  if (gap(streetBounds, x, z) > margin) return false;
  return streets.some(s => gap(s, x, z) <= margin) || inCorner(x, z);
}

export const parking = { stall: 6, inner: 3.85, outer: 6.45, walk: 1.1 };
export function onParkingBay(bays, s, d) {
  const offset = Math.abs(d);
  if (offset < parking.inner || offset > parking.outer) return false;
  const side = Math.sign(d);
  return bays.some(bay => side === bay.side && s >= bay.start && s <= bay.end);
}

// Give adjoining lots a street frontage. Keep the plot centre; narrow a
// footprint where the pavement needs it.
export function streetLot(b) {
  let nearest = null, best = Infinity;
  let w = b.w, d = b.d;
  for (const s of streets) {
    const distance = gap(s, b.x, b.z);
    if (distance > 16) continue;
    const across = s.horizontal ? b.x : b.z;
    const lo = s.horizontal ? s.left : s.top, hi = s.horizontal ? s.right : s.bottom;
    const along = Math.max(lo - across, across - hi, 0);
    if (along > (s.horizontal ? w : d) / 2 + 2.4) continue;
    const offset = s.horizontal ? b.z - s.z0 : b.x - s.x0;
    const room = 2 * (Math.abs(offset) - s.r - 2.4);
    if (s.horizontal) d = Math.min(d, room); else w = Math.min(w, room);
    if (distance < best) { best = distance; nearest = s; }
  }
  if (!nearest) return b;
  if (w < 6 || d < 6) return null;
  // Keep original walls where their rotated footprint already clears the walk.
  const c = Math.abs(Math.cos(b.yaw)), s = Math.abs(Math.sin(b.yaw));
  const reachX = (b.w * c + b.d * s) / 2 + 2.4, reachZ = (b.w * s + b.d * c) / 2 + 2.4;
  const fits = streets.every(st => b.x + reachX < st.left || b.x - reachX > st.right ||
    b.z + reachZ < st.top || b.z - reachZ > st.bottom);
  if (!fits) Object.assign(b, { w, d, yaw: 0, half: Math.hypot(w,d)/2 });
  b.front = nearest.horizontal ? (b.z < nearest.z0 ? 0 : 2) : (b.x < nearest.x0 ? 1 : 3);
  return b;
}

// The city part of the bridge road runs south (increasing map z).
export function cityStation(path, z, lateral = 0, start = path.nearest(...ROUTE.terrain.cityGate).s) {
  let lo = start, hi = path.length;
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (path.point(mid, lateral).z < z) lo = mid; else hi = mid;
  }
  return hi;
}

// Break the through road's white edge at each mouth, including the skew of the junction.
export function cityEdgeRanges(path, side, start, end) {
  const ranges = [];
  let cursor = start;
  for (const s of crossStreets) {
    ranges.push([cursor, cityStation(path, s.top, side * 3.625)]);
    cursor = cityStation(path, s.bottom, side * 3.625);
  }
  ranges.push([cursor,end]);
  return ranges;
}

// Street furniture, shopfronts and ironwork share one mipmapped sheet.
function streetAtlas() {
  const canvas = document.createElement("canvas");
  canvas.width = 256; canvas.height = 384;
  const ctx = canvas.getContext("2d");
  function tile(x, y, w, h, draw) {
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
    draw(w, h); ctx.restore();
    return [(x+.5)/canvas.width, 1-(y+h-.5)/canvas.height, (x+w-.5)/canvas.width, 1-(y+.5)/canvas.height];
  }
  const rect = (x,y,w,h,color) => { ctx.fillStyle = color; ctx.fillRect(x,y,w,h); };
  function label(text, x, y, font, color) {
    ctx.textBaseline = "middle"; ctx.textAlign = "center";
    ctx.font = `bold ${font}px sans-serif`; ctx.fillStyle = color; ctx.fillText(text,x,y);
  }
  const blades = crossStreets.map((s,i) => tile(0, i*44, 256, 42, (w,h) => {
    rect(0,0,w,h,"#2b3f57");
    ctx.strokeStyle = "#e7dcc4"; ctx.lineWidth = 2; ctx.strokeRect(4,3,w-8,h-6);
    ctx.translate(w/2,0);
    const aspect = (w/h) / (3/.70); // match the physical blade's proportions
    ctx.scale(aspect,1);
    ctx.font = "bold 25px sans-serif";
    const size = 25 * Math.min(1, (w-46)/(aspect*ctx.measureText(s.name).width));
    label(s.name,0,h/2+1,size,"#fff7df");
  }));
  const yieldFace = tile(2,224,66,48, () => {
    ctx.beginPath(); ctx.moveTo(4,4); ctx.lineTo(62,4); ctx.lineTo(33,44); ctx.closePath();
    ctx.fillStyle="#fff5dd"; ctx.fill(); ctx.strokeStyle="#ab4134";
    ctx.lineWidth=5; ctx.lineJoin="round"; ctx.stroke();
  });
  const drain = tile(76,227,40,28, (w,h) => {
    rect(0,0,w,h,"#514e46"); rect(2,2,w-4,h-4,"#89867a");
    for (let x=5; x<w-3; x+=6) rect(x,4,3,h-8,"#343935");
    rect(3,13,w-6,2,"#8e9081");
  });
  const shopSigns = ["CAFE","BIKES","BOOKS"].map((name,i) => tile(122,221+i*18,132,17,(w,h) => {
    rect(0,0,w,h,["#9a4a2e","#2f6a66","#3d4a57"][i]);
    rect(3,2,2,h-4,"#d7ba87"); rect(w-5,2,2,h-4,"#d7ba87");
    label(name,w/2,h/2+1,14,"#fff1cf");
  }));
  const shutter = tile(2,280,92,100, (w,h) => {
    rect(0,0,w,h,"#424848"); rect(4,5,w-8,h-9,"#909892");
    for (let y=12; y<h-5; y+=7) {
      rect(6,y,w-12,2,"#646d6b"); rect(6,y+2,w-12,1,"#bec2b6");
    }
    rect(5,2,w-10,7,"#697571"); rect(5,h-7,w-10,4,"#58615e");
    rect(w/2-5,h-17,10,3,"#404845");
  });
  const gate = tile(99,280,92,100, (w,h) => {
    rect(0,0,w,h,"#323e3c"); rect(4,5,w-8,h-9,"#53615a");
    ctx.lineWidth=2; ctx.strokeStyle="#99a297"; ctx.beginPath();
    for (let x=-w; x<2*w; x+=14) {
      ctx.moveTo(x,5); ctx.lineTo(x+56,h-6);
      ctx.moveTo(x,h-6); ctx.lineTo(x+56,5);
    }
    ctx.stroke();
    for (const x of [0,w/2-2,w-4]) rect(x,0,4,h,"#47534e");
    rect(0,0,w,5,"#78857c"); rect(0,h-6,w,6,"#424c47");
    rect(w/2+4,52,3,9,"#c9c3a8");
  });
  const shopWindow = tile(196,280,58,100,(w,h) => {
    rect(0,0,w,h,"#414f49"); rect(2,3,w-4,h-6,"#78918a");
    ctx.fillStyle="#9aaea0"; ctx.beginPath(); ctx.moveTo(2,6);
    ctx.lineTo(34,6); ctx.lineTo(2,58); ctx.fill();
    rect(2,71,54,23,"#596b5f");
    for (const [x,y,bw,bh,col] of [[5,63,7,8,"#caa879"],[14,58,8,13,"#b58d69"],[25,65,6,6,"#c6bc91"],[39,59,10,12,"#b6a687"]])
      rect(x,y,bw,bh,col);
    rect(2,72,54,3,"#d1bea0"); rect(2,18,54,3,"#465c54");
    rect(18,3,2,94,"#465c54"); rect(38,3,2,94,"#465c54");
  });
  const atlas = new T.CanvasTexture(canvas); atlas.colorSpace = T.SRGBColorSpace; atlas.anisotropy = 4;
  return { atlas, blades, yieldFace, drain, shopSigns, shutter, gate, shopWindow };
}

// Each layer shares one indexed mesh. The sidewalk also fills the corners
// where streets meet; the higher asphalt cuts through it in both directions.
export function buildCityStreets(add, mats, path, obstacle, buildings, parkingBays, spot) {
  const quadBatch = () => ({ pos: [], ix: [], uv: [] });
  const surface = quadBatch(), walk = quadBatch(), paint = quadBatch(), boards = quadBatch(), posts = quadBatch();
  function quad(batch, a, b, c, d) {
    const base = batch.pos.length / 3;
    batch.pos.push(...a, ...b, ...c, ...d);
    batch.ix.push(base, base+1, base+2, base, base+2, base+3);
  }
  function paving(batch, x0, z0, x1, z1, y) {
    quad(batch,[x0,y,z0],[x0,y,z1],[x1,y,z1],[x1,y,z0]);
  }
  function finish(batch, mat, name) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(batch.pos, 3));
    if (batch.uv.length) g.setAttribute("uv",new T.Float32BufferAttribute(batch.uv, 2));
    g.setIndex(batch.ix); g.computeVertexNormals();
    g.setAttribute("normal", new T.Int8BufferAttribute(Int8Array.from(g.attributes.normal.array, n => Math.round(n*127)), 3, true));
    add(g, mat).name = name;
  }
  for (const s of streets) {
    paving(walk, s.left-2.1, s.top-2.1, s.right+2.1, s.bottom+2.1, .068);
    paving(surface, s.left, s.top, s.right, s.bottom, .078);
  }
  // The rounded corners: a fan from the corner to the arc, facing up.
  for (const c of CITY_CORNERS) {
    const arc = [];
    for (let i = 0; i <= 8; i++) {
      const a = i / 16 * Math.PI;   // from the cross street's edge round to the lane's
      arc.push([c.ox - c.sx * CORNER_R * Math.sin(a), .078, c.oz - c.sz * CORNER_R * Math.cos(a)]);
    }
    for (let i = 0; i < 8; i++) {
      const base = surface.pos.length / 3, a = arc[i], b = arc[i + 1];
      surface.pos.push(c.cx, .078, c.cz, ...a, ...b);
      const up = (a[0] - c.cx) * (b[2] - c.cz) - (a[2] - c.cz) * (b[0] - c.cx) < 0;   // counter-clockwise seen from above
      surface.ix.push(base, up ? base + 1 : base + 2, up ? base + 2 : base + 1);
    }
  }

  const art = streetAtlas();
  function uv([u0,v0,u1,v1]) { boards.uv.push(u0,v0,u1,v0,u1,v1,u0,v1); }
  function plaque(x,z,angle,w,h,y,tile) {
    const dx=Math.cos(angle)*w/2, dz=-Math.sin(angle)*w/2;
    quad(boards,[x-dx,y-h/2,z-dz],[x+dx,y-h/2,z+dz],[x+dx,y+h/2,z+dz],[x-dx,y+h/2,z-dz]);
    uv(tile);
  }
  const cityStart = path.nearest(...ROUTE.terrain.cityGate).s;
  for (const b of buildings) {
    // Loading doors use the side nearest the bridge road, or the rear if
    // that side already has shop glazing.
    const road = path.sample(cityStation(path,b.z,0,cityStart));
    const side = b.front === 1 ? -1 : b.front === 3 ? 1 : Math.sign(road.x-b.x) || 1;
    const angle = b.yaw + side*Math.PI/2, dx = Math.sin(angle), dz = Math.cos(angle);
    const x = b.x + (b.w/2+.12)*dx, z = b.z + (b.w/2+.12)*dz;
    const iron = b.style % 2 === 1, doorWidth = iron ? 3.2 : 4.2;
    const offset = Math.min(b.d*.19, (b.d-doorWidth)/2-.2);
    plaque(x+offset*dz, z-offset*dx, angle, doorWidth, 2.62, 1.35, iron ? art.gate : art.shutter);
    if (b.d > 12 && b.style < 2) {
      plaque(x-offset*dz, z+offset*dx, angle, 2.1, 1.27, 1.72, art.shopWindow);
    }
    if (b.front == null || b.z >= 1400) continue;
    const yaw = b.yaw + b.front*Math.PI/2, sn = Math.sin(yaw), cs = Math.cos(yaw);
    const end = b.front % 2 === 0, span = .80 * (end ? b.w : b.d), depth = (end ? b.d : b.w)/2;
    const glazing = depth + .19;
    plaque(b.x + sn*glazing - cs*span*.18, b.z + cs*glazing + sn*span*.18,
      yaw, span*.54, 1.65, 1.48, art.shopWindow);
    if (b.style !== 3) plaque(b.x+sn*(depth+.27), b.z+cs*(depth+.27), yaw,
      Math.min(4.6,span), .51, 3.6, art.shopSigns[b.style]);
  }
  // Parallel bays open onto the bridge road. Use the same station and side as
  // the parked car so curved sections keep the markings aligned with its tyres.
  for (const {start,end,side} of parkingBays) {
    function strip(batch, a, b, inner, outer, y) {
      const left = Math.min(side*inner,side*outer), right = Math.max(side*inner,side*outer);
      const corner = (along,d) => { const p = path.point(along,d); return [p.x,y,p.z]; };
      quad(batch,corner(a,right),corner(b,right),corner(b,left),corner(a,left));
    }
    const stalls = Math.round((end-start)/parking.stall);
    for (let i=0; i<stalls; i++) {
      const a = start + i*parking.stall;
      const b = Math.min(a+parking.stall,end);
      strip(surface,a,b,parking.inner,parking.outer,.077);
      strip(walk,a,b,parking.outer,parking.outer+parking.walk,.13);
      strip(paint,a,a+.11,parking.inner+.25,parking.outer-.13,.101);
    }
    strip(paint,end-.11,end,parking.inner+.25,parking.outer-.13,.101);
  }
  for (const [i,s] of crossStreets.entries()) {
    // Place one post on each side of the main street at each junction.
    for (const side of [-1,1]) {
      const p = path.sample(cityStation(path, s.z0 - side*(s.r+1.25)));
      const {x, z} = spot(p.x + side*7.5, s.z0 - side*(s.r+1.25));   // off any road it would stand on
      obstacle(x,z,.12);
      const r=.09;
      for (const [ax,az,bx,bz] of [[-r,-r,r,-r],[r,-r,r,r],[r,r,-r,r],[-r,r,-r,-r]])
        quad(posts,[x+ax,0,z+az],[x+ax,3.3,z+az],[x+bx,3.3,z+bz],[x+bx,0,z+bz]);
      for (const angle of [0,Math.PI]) {
        plaque(x,z+Math.cos(angle)*.10,angle,3.0,.70,3.0,art.blades[i]);
      }
      plaque(x+side*.11,z,side*Math.PI/2,.96,.87,2.14,art.yieldFace);
      // The yield line is on the approaching half of the side street.
      const lineX = p.x + side*9.5;
      for (let n=0;n<3;n++) {
        const lineZ=s.z0-side*(.55+n*.95);
        paving(paint,lineX-.14,lineZ-.31,lineX+.14,lineZ+.31,.105);
      }
      // A zebra crossing behind the yield line links the two sidewalks.
      if (i===0 || i===3) for(let n=-3;n<=3;n++) {
        const cx=p.x+side*14, cz=s.z0+n*.91;
        paving(paint,cx-1.25,cz-.24,cx+1.25,cz+.24,.105);
      }
    }
    const mainX = path.sample(cityStation(path,s.z0)).x;
    for (let x=s.x0+11, n=0; x<s.x1-8; x+=12,n++) {
      if (Math.abs(x-mainX)<19 || streets.some(st => !st.horizontal && gap(st,x,s.z0)<5)) continue;
      paving(paint,x-1.5,s.z0-.065,x+1.5,s.z0+.065,.104);
      if (n % 3 === 0) {
        const z = s.z0 + (n % 2 ? 1 : -1)*(s.r-.38);
        paving(boards,x-.57,z-.25,x+.57,z+.25,.102); uv(art.drain);
      }
    }
  }
  finish(surface,mats.road,"City side streets");
  finish(walk,new T.MeshLambertMaterial({color:"#c9b8a6"}),"City sidewalks");
  finish(paint,mats.mark,"City crossings");
  finish(posts,new T.MeshLambertMaterial({color:"#3d4a57"}),"Street sign posts");
  finish(boards,new T.MeshLambertMaterial({map:art.atlas,alphaTest:.45}),"Street signs and details");
}
