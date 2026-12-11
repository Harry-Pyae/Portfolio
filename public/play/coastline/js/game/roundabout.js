import {Vector2, CubicBezierCurve, BufferGeometry, Float32BufferAttribute} from "../vendor/three-0.186.1/three.module.js";
import {flat, merge, ribbon} from "./road.js";

const xy = p => new Vector2(p.x, p.z);
const pair = v => [v.x, v.y];

// The tarmac, shoulder and paint all use the same two boundaries. Outside
// the flare they follow the full width swept by both of the autopilot's lane paths.
export function roundaboutMouth(path, end, opposite, ring, centre, radius) {
  const origin = new Vector2(...centre);
  const station = distance => end ? path.length - distance : distance;
  const rows = [];
  const seam = 50;
  for (let distance = seam; distance >= 0; distance -= .5) {
    const s = station(distance), q = path.sample(s), normal = new Vector2(-q.tz, q.tx);
    let lo = -3.9, hi = 3.9;
    if (opposite && distance < 48) {
      const n = opposite.nearest(q.x,q.z);
      const other = xy(opposite.sample(n.s)).sub(xy(q)).dot(normal);
      lo = Math.min(lo, other - 2.1);
      hi = Math.max(hi, other + 2.1);
    }
    rows.push({centre:xy(q), normal, lo, hi, s});
    if (xy(q).distanceTo(origin) < radius + 14) break;
  }
  const rowPoint = (row, side, margin) => row.centre.clone().addScaledVector(row.normal,
    side < 0 ? row.lo - margin : row.hi + margin);
  const last = rows.at(-1), angle = v => Math.atan2(origin.y-v.y,v.x-origin.x);
  const mid = angle(last.centre);
  const angleSide = side => Math.sign(Math.sin(angle(rowPoint(last,side,0))-mid));
  const polar = (a,r) => new Vector2(origin.x+Math.cos(a)*r,origin.y-Math.sin(a)*r);
  // The flare reaches 24 deg round the ring each way, or further where a road meets the ring
  // further round, so its lanes never run off onto the verge.
  const turn = v => { const d = angle(v)-mid; return Math.atan2(Math.sin(d),Math.cos(d)); };
  const tips = [path, opposite].filter(Boolean).map(p => {
    const near = p === path ? station(0) : (end ? 0 : p.length);
    return turn(xy(p.sample(near)));
  });
  const spreadAt = sign => Math.max(24*Math.PI/180, ...tips.filter(t => Math.sign(t) === sign).map(t => Math.abs(t)+6*Math.PI/180));
  const endAngle = side => mid + angleSide(side)*spreadAt(angleSide(side));

  function edge(side, margin) {
    const trunk = rows.map(row => rowPoint(row,side,margin));
    const a = trunk.at(-1), direction = a.clone().sub(trunk.at(-2)).normalize();
    const theta = endAngle(side), b = polar(theta,radius+4.2+margin);
    const tangent = new Vector2(-Math.sin(theta),-Math.cos(theta)).multiplyScalar(angleSide(side));
    const reach = a.distanceTo(b)*.52;
    const curve = new CubicBezierCurve(a,a.clone().addScaledVector(direction,reach),
      b.clone().addScaledVector(tangent,-reach),b);
    return [...trunk,...curve.getPoints(20).slice(1)];
  }
  function outline(margin) {
    const a = edge(-1,margin), b = edge(1,margin), arc = [];
    // A short overlap underneath the circulating lane closes its polygonal rim.
    for (let i = 0; i <= 32; i++) {
      const angle = endAngle(-1) + (endAngle(1)-endAngle(-1))*i/32;
      arc.push(polar(angle,radius+4.15+margin));
    }
    return [...a,...arc,...b.reverse()].map(pair);
  }
  function paintStrip(a,b) {
    const positions=[],indices=[];
    a.forEach((p,i)=>{
      positions.push(p.x,.10,p.y,b[i].x,.10,b[i].y);
      if (i) {
        const j=i*2, up=(b[i-1].y-a[i-1].y)*(p.x-a[i-1].x)-(b[i-1].x-a[i-1].x)*(p.y-a[i-1].y)>0;
        indices.push(...(up?[j-2,j-1,j,j-1,j+1,j]:[j-2,j,j-1,j-1,j,j+1]));
      }
    });
    const g=new BufferGeometry();g.setAttribute("position",new Float32BufferAttribute(positions,3));g.setIndex(indices);return g;
  }
  const edges=[-1,1].map(side=>paintStrip(edge(side,-.20),edge(side,-.35)));
  // Carry the same dash cadence across the seam. Stop at the flare so the
  // circulating lane stays clear. Its actual incoming lane gets the yield bars.
  let active=[];
  const flush=()=>{
    if(active.length>1) edges.push(paintStrip(...[-.08,.08].map(d=>active.map(row=>
      row.centre.clone().addScaledVector(row.normal,(row.lo+row.hi)/2+d)))));
    active=[];
  };
  for(const row of rows) {
    if(row.s%9 <= 3) active.push(row); else flush();
  }
  flush();
  const inbound = !end && opposite ? opposite : path;
  const lane = inbound===opposite ? 0 : end ? 1.8 : -1.8;
  const nearEnd = inbound===opposite || end;
  const ringRadius = radius+4.2;
  let giveStation = nearEnd ? inbound.length : 0;
  for(let d=0;d<seam;d+=.15){
    const s=nearEnd?inbound.length-d:d, q=inbound.point(s,lane);
    if(xy(q).distanceTo(origin)>=ringRadius+1.7){giveStation=s;break;}
  }
  for(const offset of [0,.65]) for(let x=-1.55;x<1.45;x+=.87) {
    const s=giveStation+offset*(nearEnd?-1:1);
    edges.push(ribbon(inbound,s,s+.26,lane+x,lane+x+.54,.1,.26));
  }
  const midStation = (mid+Math.PI*2)%(Math.PI*2)/(Math.PI*2)*ring.length;
  const pavement = outline(0);
  return {pavement,road:flat(pavement,.08),verge:flat(outline(1.7),.06),paint:merge(edges),station:station(seam),
    giveStation, from:midStation-ring.length*spreadAt(-1)/(2*Math.PI),to:midStation+ring.length*spreadAt(1)/(2*Math.PI)};
}
