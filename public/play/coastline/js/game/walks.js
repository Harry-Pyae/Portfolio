import { paperBoats } from "./paper-boats.js";
import { picnicShelter } from "./picnic-shelter.js";
import * as T from "../vendor/three-0.186.1/three.module.js";
import { parking } from "./city-streets.js";
import { makeGreen } from "./green.js";

const clamp = T.MathUtils.clamp;

// A walking footprint, including room for the shoulders. All coordinates are map metres.
export function avoidBox(p, x, z, width, depth, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const u = (p.x-x)*c - (p.z-z)*s, v = (p.x-x)*s + (p.z-z)*c;
  if (Math.abs(u) >= width || Math.abs(v) >= depth) return;
  if (width-Math.abs(u) < depth-Math.abs(v)) {
    const shift = Math.sign(u || 1)*width-u;
    p.x += c*shift; p.z -= s*shift;
  } else {
    const shift = Math.sign(v || 1)*depth-v;
    p.x += s*shift; p.z += c*shift;
  }
}

export function avoidPost(p,x,z,r) {
  const dx = p.x-x, dz = p.z-z, distance = Math.hypot(dx,dz);
  if (distance < r) {
    p.x = x + (distance ? dx/distance : 1)*r;
    p.z = z + (distance ? dz/distance : 0)*r;
  }
}

// Project onto the closest segment of a walk. The path and its ends share one footprint.
function closest(line,x,z,out) {
  let best = Infinity;
  for (let i=1; i<line.length; i++) {
    const a = line[i-1], b = line[i], dx = b.x-a.x, dz = b.z-a.z;
    const t = clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz || 1),0,1);
    const px = a.x+dx*t, pz = a.z+dz*t, d = (x-px)**2+(z-pz)**2;
    if (d < best) {
      out.x = px; out.z = pz; out.y = a.y + (b.y-a.y)*t; best = d;
    }
  }
  return Math.sqrt(best);
}

export function createWalks(world, meadow, river, kitPart, obstacle, coast, water, loop) {
  const stops = [], bays = [], signMaterial = new T.MeshLambertMaterial({color:"#645844"});
  const pathMaterials = new Map(), sample = new T.Vector3();
  const toPoint = (s,d,y=.054) => ({...meadow.point(s,d), y});
  function sign(stop) {
    const p = stop.road.point(stop.s+8,stop.side*7.2);
    const canvas = document.createElement("canvas"); canvas.width=512; canvas.height=128;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle="#16484a"; ctx.fillRect(0,0,512,128);
    ctx.strokeStyle="#ead9b2"; ctx.lineWidth=5; ctx.strokeRect(6,6,500,116);
    ctx.fillStyle="#fff6de"; ctx.textAlign="center"; ctx.font="bold 74px sans-serif"; ctx.fillText("P",54,90);
    ctx.font="bold 43px sans-serif"; ctx.fillText(stop.name,296,80,382);
    const map = new T.CanvasTexture(canvas); map.colorSpace=T.SRGBColorSpace;
    const post = new T.Mesh(new T.BoxGeometry(.11,2.4,.11),signMaterial);
    post.position.set(p.x,1.2,p.z); world.add(post); obstacle(p.x,p.z,.14);
    const panel = new T.Mesh(new T.BoxGeometry(3.4,.85,.08),new T.MeshBasicMaterial({map}));
    panel.rotation.y=Math.atan2(p.tx,p.tz); panel.position.set(p.x,2.25,p.z); world.add(panel);
    stop.post = p;
  }
  function drawPath(line,width,tint) {
    const pos = [], indices = [];
    for (let i=0;i<line.length;i++) {
      const a=line[Math.max(0,i-1)], b=line[Math.min(i+1,line.length-1)], p=line[i];
      const dx=b.x-a.x, dz=b.z-a.z, k=width/Math.hypot(dx,dz);
      for (const side of [-1,1]) pos.push(p.x+side*k*dz,p.y,p.z-side*k*dx);
      const j=2*i;
      if (i) indices.push(j-2,j,j-1,j-1,j,j+1);
    }
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(pos,3)); g.setIndex(indices); g.computeVertexNormals();
    // Keep positions precise on the long coastal footpaths.
    const normals=g.getAttribute("normal");
    g.setAttribute("normal",new T.BufferAttribute(Int8Array.from(normals.array,
      v=>Math.round(clamp(v,-1,1)*127)),3,true));
    if (!pathMaterials.has(tint)) pathMaterials.set(tint,new T.MeshLambertMaterial({color:tint,side:T.DoubleSide}));
    const path=new T.Mesh(g,pathMaterials.get(tint)); path.receiveShadow=true; world.add(path);
  }
  function trail(id,name,s,side,points,view,width=2.3,road=meadow) {
    const line=[{...road.point(s,side*7),y:.135},...points];
    const p=road.sample(s);
    const stop={id,name,s,side,road,line,view,seats:[],actions:[],dx:-p.tz*side,dz:p.tx*side,
      height(x,z) { closest(line,x,z,sample); return sample.y; },
      bound(out,x,z) {
        const distance=closest(line,x,z,sample);
        const scale=Math.min(1,width/(distance || 1));
        out.set(sample.x+(x-sample.x)*scale,0,sample.z+(z-sample.z)*scale);
        const along=(out.x-p.x)*stop.dx+(out.z-p.z)*stop.dz;
        if (along<6.82) {out.x+=(6.82-along)*stop.dx;out.z+=(6.82-along)*stop.dz;}
        stop.clear(out);
      },
      // Off the path too, but for the beach under its sea wall.
      roam:id!=="cove", onPath:(x,z)=>closest(line,x,z,sample)<=(id==="green" ? 1.2 : 1.15),
      // Round the furniture, wherever they stand.
      clear(out) {
        for (const seat of stop.seats) avoidBox(out,seat.x,seat.z,1.19,.62,seat.yaw);
        if (stop.shelter) for (const post of stop.shelter.postFeet) avoidPost(out,post.x,post.z,.32);
        for (const b of stop.avoid || []) avoidBox(out,b.x,b.z,b.w,b.d,b.yaw);
        avoidPost(out,stop.post.x,stop.post.z,.43);
      }
    };
    stops.push(stop);
    if (road===meadow) bays.push({start:s-6,end:s+6,side,stop});
    sign(stop);
    drawPath(line,id==="cove" ? .94 : 1.15,id==="cove" ? "#a89073" : "#b49c76");
    return stop;
  }
  function seatAt(stop,p,label,existing=false) {
    const yaw=stop.view;
    if (!existing) {
      const model=kitPart("Bench");
      model.position.set(p.x,p.y,p.z); model.rotation.y=yaw; world.add(model); obstacle(p.x,p.z,.95);
    }
    stop.seats.push({x:p.x,z:p.z,yaw,label});
  }
  // The boardwalk looks across the wind farm on the optional circuit.
  const marshStation=332, verge=loop.point(marshStation,5.58);
  const boardwalk=[10,17,24].map(d=>({...loop.point(marshStation,d),y:.13}));
  const quay=trail("mast","Salt Marsh mast",marshStation,1,boardwalk,
    Math.atan2(-verge.tz,verge.tx),1.5,loop);
  const mastBay={...verge,yaw:Math.atan2(verge.tx,verge.tz),name:quay.name,stop:quay};
  const mast=makeForecastMast(world,boardwalk.at(-1),quay,obstacle);
  const orchard=trail("orchard","Apple Walk",196,1,[toPoint(196,13),toPoint(205,13),toPoint(222,15)],Math.atan2(meadow.sample(205).tz,-meadow.sample(205).tx),3.1);
  seatAt(orchard,toPoint(205,10.5),"Sit by the orchard",true);
  orchard.lawn={...toPoint(222,15),r:2.6,yaw:.5};
  const farm=trail("farm","Orchard Farm",260,1,[toPoint(260,14),toPoint(260,20),toPoint(272,20),toPoint(272,40),toPoint(265,40)],1.5,3.4);
  seatAt(farm,toPoint(269.6,32),"Sit by the barn");
  farm.flock=makeHens(world,toPoint(260,19));
  farm.actions.push(farm.flock.action);
  const swing = makeSwing(world,toPoint(265,40),Math.atan2(farm.dx,farm.dz)+Math.PI);
  farm.seats.push(swing.seat);
  farm.seated=seat=>{swing.riding=seat===swing.seat;};
  farm.leave=()=>{swing.riding=false;};
  const mill=trail("mill","Windmill Trail",388,-1,[toPoint(388,-16),toPoint(394,-42),toPoint(390,-62),toPoint(385,-70)],Math.atan2(meadow.sample(380).tz,-meadow.sample(380).tx),1.8);
  seatAt(mill,toPoint(385,-70),"Watch the sails");
  const millSeat=mill.seats[0];
  millSeat.pitch=.06;
  const turn=meadow.sample(504);
  const bank=river.sample(river.nearest(turn.x,turn.z).s);
  const end={x:bank.x+bank.tz*39,z:bank.z-bank.tx*39,y:.054};
  const riverside=trail("river","Willow Bank",504,1,[toPoint(504,15),toPoint(510,40),end],Math.atan2(-bank.tz,bank.tx),2.7);
  seatAt(riverside,end,"Sit by the water");
  const stones=skippingStones(world,end,riverside.view,water);
  const boats=paperBoats(world,end,riverside.view,water);
  riverside.actions.push(stones.action,boats.action);
  riverside.lawn={...toPoint(510,40),r:2.6,yaw:0};
  for (const stop of [orchard,riverside]) {
    stop.shelter = picnicShelter(world,stop.lawn,stop.height,obstacle,
      stop.name + " shelter",stop===orchard ? "#ac684f" : "#4c7e91");
  }
  const pasture=trail("pasture","Pasture View",641,-1,[toPoint(641,-13),toPoint(645,-13),toPoint(656,-16)],Math.atan2(-meadow.sample(645).tz,meadow.sample(645).tx),3);
  seatAt(pasture,toPoint(645,-10.5),"Take a break",true);
  const grove=trail("forest","Pine Grove",750,-1,[toPoint(750,-14),toPoint(739,-23),toPoint(737,-32),toPoint(751,-36)],-1.35,2.2);
  seatAt(grove,toPoint(751,-36),"Sit under the pines");
  const pines=kitPart("TreePine");
  pines.updateMatrixWorld(true);
  const trees=[];
  for(let i=0;i<36;i++) {
    const p=toPoint(723+(i%6)*6.4+Math.sin(i)*2,-13-Math.floor(i/6)*6.6+Math.cos(i)*2);
    if(closest(grove.line,p.x,p.z,sample)<4) continue;
    const scale=.76+.36*Math.abs(Math.sin(i*4));
    trees.push(new T.Matrix4().makeRotationY(i).scale(new T.Vector3(scale,scale,scale)).setPosition(p.x,0,p.z));
    obstacle(p.x,p.z,.4*scale);
  }
  pines.traverse(node=>{
    if(!node.isMesh)return;
    const batch=new T.InstancedMesh(node.geometry,node.material,trees.length);
    const transform=new T.Matrix4();
    trees.forEach((m,i)=>batch.setMatrixAt(i,transform.multiplyMatrices(m,node.matrixWorld)));
    batch.castShadow=true;world.add(batch);
  });
  const cove=trail("cove","Lighthouse Cove",coast-13,-1,[toPoint(coast-13,-9,.09),toPoint(coast-3,-9.35,.35-water),toPoint(coast+5,-9.35,.35-water),toPoint(coast+10,-9.35,.35-water)],Math.PI/2,.86);
  const castle=makeCastle(world,toPoint(coast+5,-10.65,.39-water));
  // The shingle sits below a vertical seawall. Slide the boom along the wall
  // when orbiting inland so the view stays on the seaward side.
  const beach=meadow.sample(coast);
  cove.camera=(focus,eye)=>{
    const drop=clamp((.7-focus.y)/2.4,0,1);
    if (!drop) return;
    const nx=beach.tz,nz=-beach.tx;
    const inward=(eye.x-focus.x)*nx+(eye.z-focus.z)*nz;
    if(inward>=-.28) return;
    const slide=(-.28-inward)*drop;
    eye.x+=slide*(nx-beach.tx*.94); eye.z+=slide*(nz-beach.tz*.94);
    eye.y=Math.max(eye.y,focus.y+1.5*drop);
  };
  cove.actions.push({...toPoint(coast+5,-9.35),r:2,label:()=>castle.visible?"Rebuild the castle":"Build a sandcastle",
    run(){castle.visible=true; castle.rotation.y+=.35; return "A castle by the sea.";}});
  // Bandstand Green, across the road from Willow Bank: trucks, a band, a playground.
  const gp=meadow.sample(510), theta=Math.atan2(gp.tz,-gp.tx), gs=Math.sin(theta), gc=Math.cos(theta);
  const frame={group:new T.Group(),yaw:theta,toWorld:(lx,lz)=>({x:gp.x+lx*gc+lz*gs,z:gp.z-lx*gs+lz*gc})};
  frame.group.position.set(gp.x,0,gp.z); frame.group.rotation.y=theta; frame.group.name="Bandstand Green";
  const green=trail("green","Bandstand Green",518,-1,[toPoint(517,-13),toPoint(510,-24),toPoint(510,-33)],theta,10);
  green.clearance=15;
  const park=makeGreen(world,frame,obstacle,makeSwing);
  green.avoid=park.avoid; green.actions.push(...park.actions);
  seatAt(green,{...frame.toWorld(-3.2,29.5),y:.054},"Listen from the bench");
  seatAt(green,{...frame.toWorld(3.2,29.5),y:.054},"Listen from the bench");
  green.seats.push(park.swing.seat,park.seat,park.slide);
  green.seated=seat=>{park.swing.riding=seat===park.swing.seat;park.riding=seat===park.seat;park.sliding(seat===park.slide);};
  green.leave=()=>{park.swing.riding=park.riding=false;};
  return {boats,chickens:farm.flock,stops,bays,mastBay,
    reserved(x,z) { return stops.some(stop=>closest(stop.line,x,z,sample)<(stop.clearance ?? 4.4)); },
    step(dt,car,still) {
      mast.step(dt,car.wind,still);
      orchard.shelter.eaveLights.visible = riverside.shelter.eaveLights.visible = car.mix > .35;
      farm.flock.step(dt,car,still); swing.step(dt,still); stones.step(dt,still); boats.step(dt,car.mix,still); park.step(dt,car,still);
    }
  };
}

function makeForecastMast(world,end,stop,obstacle) {
  // The spar stands beyond the end of the path, in reach of the halyard.
  const base=new T.Group();
  base.position.set(end.x+stop.dx*2,end.y,end.z+stop.dz*2);
  world.add(base); obstacle(base.position.x,base.position.z,.18);
  const spar=new T.Mesh(new T.CylinderGeometry(.074,.12,4.6,8),
    new T.MeshLambertMaterial({color:"#dfcfa9"}));
  spar.position.y=2.3; base.add(spar);
  const sock=new T.Group();
  const paints=["#db6740","#fff0c9"].map(color=>new T.MeshLambertMaterial({color,side:T.DoubleSide}));
  for(let i=0;i<5;i++) {
    const segment=new T.Mesh(new T.CylinderGeometry(.27-i*.037,.27-(i+1)*.037,.31,12,1,true),paints[i%2]);
    segment.position.y=-(i+.5)*.31; sock.add(segment);
  }
  sock.position.y=1.75; base.add(sock);
  let raised=false;
  stop.actions.push({...end,r:1.9,label:()=>raised?"Lower the windsock":"Hoist the windsock",
    run(){raised=!raised;}});
  stop.leave=()=>{raised=false;};
  return {step(dt,wind,still) {
    const target=raised ? 4.45 : 1.75;
    sock.position.y=still ? target : T.MathUtils.damp(sock.position.y,target,3.5,dt);
    sock.rotation.z=.18+wind*1.3;
  }};
}

function makeSwing(world,p,yaw) {
  const frame=new T.Group(); frame.position.set(p.x,p.y,p.z); frame.rotation.y=yaw; world.add(frame);
  const timber=new T.MeshLambertMaterial({color:"#845236"});
  const boards=new T.InstancedMesh(new T.BoxGeometry(),timber,3), matrix=new T.Matrix4();
  boards.setMatrixAt(0,matrix.makeScale(3.45,.18,.2).setPosition(0,3,0));
  for (const side of [-1,1]) boards.setMatrixAt(side===1?1:2,matrix.makeScale(.18,3,.18).setPosition(side*1.5,1.5,0));
  boards.castShadow=true;frame.add(boards);
  const pivot=new T.Group(); pivot.position.y=3; frame.add(pivot);
  const plank=new T.Mesh(new T.BoxGeometry(2,.095,.48),timber);
  plank.position.y=-2.58; plank.castShadow=true; pivot.add(plank);
  const ropes=new T.InstancedMesh(new T.CylinderGeometry(.022,.022,2.6,7),new T.MeshLambertMaterial({color:"#d7b87d"}),2);
  for(const side of [-1,1]) ropes.setMatrixAt(side>0?1:0,matrix.makeTranslation(side*.92,-1.29,0));
  pivot.add(ropes);
  const seat={x:p.x,z:p.z,label:"Ride the swing",yaw,angle:1.03,
    // Rigid with the board, about the top bar: legs out going forward and tucked coming back, the
    // outer hand round its rope.
    ride(i) {
      const side=i?.43:-.43, reach=3.05, along=reach*Math.sin(angle);
      return {x:p.x+Math.cos(yaw)*side+Math.sin(yaw)*along,z:p.z-Math.sin(yaw)*side+Math.cos(yaw)*along,y:p.y+3-reach*Math.cos(angle),
        yaw,tilt:-angle,legs:[-1.5,T.MathUtils.clamp(1-3.8*angle,.25,1.75)],hands:i?[[.49,1.33,0],null]:[null,[-.49,1.33,0]]};
    }};
  let time=0,amplitude=0,angle=0;
  return {seat,riding:false,step(dt,still) {
    if(!this.riding && !amplitude) return;
    time+=dt;
    amplitude=still ? 0 : T.MathUtils.damp(amplitude,this.riding ? .34 : 0,2.2,dt);
    if (!this.riding && amplitude<.001) amplitude=0;
    angle=amplitude*Math.sin(time*Math.sqrt(9.81/2.58));
    pivot.rotation.x=-angle;
  }};
}

function skippingStones(world,bank,yaw,water) {
  const stone=new T.Mesh(new T.IcosahedronGeometry(.095,0),new T.MeshLambertMaterial({color:"#685b4e"}));
  const ripple=new T.Mesh(new T.RingGeometry(.9,1,30).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:"#f1fff5",transparent:true,depthWrite:false,side:T.DoubleSide}));
  stone.visible=ripple.visible=false; world.add(stone,ripple);
  const dx=Math.sin(yaw),dz=Math.cos(yaw);
  const point={x:bank.x+dz*2.42,z:bank.z-dx*2.42};
  let elapsed=Infinity;
  return {action:{...point,r:1.32,view:yaw,label:()=>"Skip a stone",run(){elapsed=0;}},
    step(dt,still) {
      if(elapsed>2.8)return;
      elapsed+=dt;
      stone.visible=!still && elapsed<2.2; ripple.visible=elapsed>=1 && elapsed<2.8;
      const bounce=Math.min(2,Math.floor((elapsed-1)/.6));
      const phase=elapsed-1-.6*bounce;
      const h=elapsed<1 ? (water+1)*(1-elapsed*elapsed) : Math.sin(phase*Math.PI/.6)*.66/(1+bounce);
      stone.position.set(point.x+dx*elapsed*8,.31-water+h,point.z+dz*elapsed*8);
      if(ripple.visible) {
        const distance=8*(1+bounce*.6);
        ripple.position.set(point.x+dx*distance,.38-water,point.z+dz*distance);
        ripple.scale.setScalar(still ? .72 : .15+phase*2.4);ripple.material.opacity=.85*(1-phase/.6);
      }
    }};
}

function makeCastle(world,p) {
  const castle = new T.Group(), sand = new T.MeshLambertMaterial({color:"#eac691"});
  castle.position.set(p.x,p.y,p.z); castle.visible=false; world.add(castle);
  const mound=new T.Mesh(new T.CylinderGeometry(.73,1.18,.48,10),new T.MeshLambertMaterial({color:"#c9a67a"}));
  mound.position.y=-.24;castle.add(mound);
  // A turquoise tide line around the fort, just below the top of the sandbar.
  const pool=new T.Mesh(new T.RingGeometry(.76,1.08,24).rotateX(-Math.PI/2),
    new T.MeshLambertMaterial({color:"#68bcb4",side:T.DoubleSide}));
  pool.position.y=-.014; castle.add(pool);
  const core=new T.Mesh(new T.BoxGeometry(.9,.38,.66),sand);
  core.position.y=.18; castle.add(core);
  const towers=new T.InstancedMesh(new T.CylinderGeometry(.13,.18,.55,10),sand,4);
  const matrix=new T.Matrix4();
  let i=0;
  for(const u of [-.42,.42]) for(const v of [-.3,.3]) towers.setMatrixAt(i++,matrix.makeTranslation(u,.27,v));
  const pennant=new T.Mesh(new T.ConeGeometry(.12,.36,3),new T.MeshLambertMaterial({color:"#bd5037"}));
  pennant.position.set(.42,.72,.3);castle.add(towers,pennant);
  return castle;
}

function makeHens(world,centre) {
  const birds=new T.Group(); birds.position.set(centre.x,centre.y,centre.z); birds.visible=false; world.add(birds);
  const flock=Array.from({length:7},(_,i)=>({phase:i*2.4,angle:i*Math.PI*2/7}));
  const parts=new T.InstancedMesh(new T.SphereGeometry(1,8,5),new T.MeshLambertMaterial(),flock.length*6);
  parts.frustumCulled=false; parts.castShadow=true; birds.add(parts);
  const grain=new T.InstancedMesh(new T.BoxGeometry(.043,.028,.044),new T.MeshBasicMaterial({color:"#f4c14e"}),32);
  const matrix=new T.Matrix4(), base=new T.Matrix4(), position=new T.Vector3(), up=new T.Vector3(0,1,0);
  for(let i=0;i<grain.count;i++) grain.setMatrixAt(i,matrix.makeTranslation(.6*Math.sin(i*2.35),.03,.58*Math.cos(i*3.2)));
  birds.add(grain); grain.visible=false;
  for(let i=0;i<flock.length;i++) {
    const feathers=i%2?"#b05e32":"#fff2d9";
    [feathers,feathers,"#ce3929","#edaf48","#ab6928","#ab6928"].forEach((c,j)=>parts.setColorAt(i*6+j,new T.Color(c)));
  }
  let t=0, remaining=0, gather=0;
  return {birds:flock,get eating(){return remaining>0;},action:{...centre,r:4,label:()=>remaining>0?"Scatter more grain":"Scatter grain",
    run(v){remaining=9; v.orbit=Math.atan2(v.x-centre.x,v.z-centre.z); v.pitch=.55; return "The hens come running.";} },
    step(dt,car,still) {
      birds.visible=Math.hypot(car.x-centre.x,car.z-centre.z)<110;
      if(!birds.visible) return;
      t+=still?0:dt; remaining=Math.max(0,remaining-dt);
      gather=T.MathUtils.lerp(gather,remaining>0?1:0,still?1:1-Math.exp(-dt*1.8));
      grain.visible=remaining>0; grain.count=Math.ceil(32*remaining/9);
      let index=0;
      const part=(x,y,z,w,h,d)=>{
        matrix.makeScale(w,h,d).setPosition(x,y,z).premultiply(base); parts.setMatrixAt(index++,matrix);
      };
      for(const hen of flock) {
        const phase=t+hen.phase, angle=hen.angle+.34*Math.sin(phase*.7)*(1-gather);
        const radius=T.MathUtils.lerp(2.5+.55*Math.sin(phase),.93,gather);
        position.set(radius*Math.sin(angle),0,radius*Math.cos(angle));
        hen.x=position.x+centre.x;hen.z=position.z+centre.z;
        base.makeRotationAxis(up,angle+Math.PI+.4*Math.cos(phase)*(1-gather)).setPosition(position);
        const peck=still?0:Math.max(0,Math.sin(phase*5))**4, step=still?0:.044*Math.sin(phase*8);
        part(0,.235,0,.135,.15,.21); part(0,.375-.24*peck,.16+.09*peck,.083,.094,.087);
        part(0,.47-.24*peck,.16+.09*peck,.036,.05,.057); part(0,.35-.28*peck,.25+.09*peck,.04,.025,.052);
        part(-.058,.09,step,.015,.095,.016); part(.058,.09,-step,.015,.095,.016);
      }
      parts.instanceMatrix.needsUpdate=true;
    }};
}

export function townWalk(path,bay,bridge,buildings) {
  const side=bay.side, s=bay.start+(bay.free+.5)*parking.stall;
  const centre=path.sample(s), half=(bay.end-bay.start)/2;
  const p=path.point((bay.start+bay.end)/2,side*7.05);
  const walls=buildings.filter(b=>Math.hypot(b.x-p.x,b.z-p.z)<b.half+24);
  const outward=(x,z)=>side*((z-p.z)*p.tx-(x-p.x)*p.tz);
  return {id:"town",name:s<bridge?"North Bank":"South Bank",roam:true,clear(){},onPath:(x,z)=>Math.abs(outward(x,z))<=.56 && Math.abs((x-p.x)*p.tx+(z-p.z)*p.tz)<half,dx:-side*centre.tz,dz:side*centre.tx,
    height:(x,z)=>outward(x,z)>.56 ? .03 : .135, view:Math.atan2(centre.tx,centre.tz),
    bound(out,x,z) {
      const along=clamp((x-p.x)*p.tx+(z-p.z)*p.tz,-half+.35,half-.35);
      const across=side*clamp(outward(x,z),-.31,7.5);
      out.set(p.x+along*p.tx-across*p.tz,.135,p.z+along*p.tz+across*p.tx);
      for(const b of walls) avoidBox(out,b.x,b.z,b.w/2+.32,b.d/2+.32,b.yaw);
      const correction=Math.max(0,-.31-outward(out.x,out.z));
      out.x-=side*p.tz*correction;out.z+=side*p.tx*correction;
    }};
}
