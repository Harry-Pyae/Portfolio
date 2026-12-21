import * as T from "../vendor/three-0.186.1/three.module.js";
import { basaltRange } from "./basalt.js";
import { ribbon } from "./road.js";
import { seasonalStation } from "./station.js";

const fade=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);
const HEIGHT=184;

// Road station, rather than distance to a peak, determines the grade. The bay
// is level, and the gorge carries the same slope as its two approaches.
export function caldera(world,road,loop,add,mats,obstacle) {
  basaltRange(world,road,loop);
  const station=(x,z)=>road.nearest(x,z).s;
  const summit=station(-2500,1080), west=station(-2150,1700);
  const gorge=station(-2160,820), end=road.length-195;
  const elevation=s=> 9*fade(s,63,345)*(1-fade(s,west-310,west))
    + HEIGHT*fade(s,west,summit-85)*(1-fade(s,summit+85,end));
  road.elevation=elevation;
  const summitAt=road.sample(summit);
  const angle=Math.atan2(summitAt.tx,summitAt.tz);
  const terrace=seasonalStation(world,summitAt,angle,HEIGHT);
  const bay={...road.point(summit,5.58),yaw:angle,name:terrace.stop.name,stop:terrace.stop};
  const gap=s=>Math.abs(s-summit)<12;
  const span=s=>s<west || Math.abs(s-gorge)<98;
  const groups=new Map(), dummy=new T.Object3D();
  const shapes={block:new T.BoxGeometry(),fir:new T.ConeGeometry(1,1,6),rock:new T.DodecahedronGeometry(1)};
  let seed=122;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Batch by locality as well as geometry so unseen switchbacks cull together.
  function stamp(shape,color,x,y,z,w,h,l,yaw=0,pitch=0) {
    const key=shape+":"+Math.floor(x/360)+":"+Math.floor(z/360);
    if (!groups.has(key)) groups.set(key,{shape,items:[]});
    dummy.position.set(x,y,z);dummy.rotation.set(pitch,yaw,0,"YXZ");
    dummy.scale.set(w,h,l);dummy.updateMatrix();
    groups.get(key).items.push([dummy.matrix.clone(),color]);
  }
  function beam(a,b,w,tint) {
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
    stamp("block",tint,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,w,w,Math.hypot(dx,dy,dz)+.03,
      Math.atan2(dx,dz),-Math.atan2(dy,Math.hypot(dx,dz)));
  }
  function pt(s,d,h) {
    const p=road.point(s,d);
    p.y=elevation(s)+h;return p;
  }
  // Harbour race gantry. The route is driveable in both directions.
  const panel=document.createElement("canvas");panel.width=1024;panel.height=144;
  const pen=panel.getContext("2d");
  pen.fillStyle="#124553";pen.fillRect(0,0,1024,144);
  pen.fillStyle="#fff1cd";pen.textAlign="center";pen.font="bold 78px sans-serif";pen.fillText("C A L D E R A   /   01",512,99);
  for(const i of [0,1,2,3,4,5])for(const dx of [0,928]) {
    pen.fillStyle=i%2?"#ffab60":"#fff1cd";
    pen.fillRect(dx+i%2*48,Math.floor(i/2)*48,48,48);
  }
  const map=new T.CanvasTexture(panel);map.colorSpace=T.SRGBColorSpace;
  const gate=new T.Mesh(new T.BoxGeometry(11.6,1.62,.32),new T.MeshBasicMaterial({map}));
  const arch=pt(38,0,6);
  gate.rotation.y=Math.atan2(-arch.tx,-arch.tz);gate.position.set(arch.x,arch.y,arch.z);world.add(gate);
  for(const side of [-1,1]) {
    const q=pt(38,side*5.48,3.33);
    stamp("block","#235060",q.x,q.y,q.z,.36,6.9,.36); obstacle(q.x,q.z,.23);
    for(let i=0;i<4;i++) stamp("block",i%2?"#ffab60":"#fff1cd",q.x,.4+i*.44,q.z,.49,.44,.49);
    for(let s=41;s<80;s+=4) {
      const p=pt(s,side*5.16,1);
      stamp("block","#345963",p.x,p.y,p.z,.12,2.2,.12);
      stamp("block",s%8===1?"#ee7244":"#e9b533",p.x,2,p.z,.65,.9,.06,gate.rotation.y);
    }
  }
  for(let j=0;j<14;j++){
    const q=pt(34+(j%2)*.52,(j-6.5)*.52,.123);
    stamp("block","#fff1cd",q.x,q.y,q.z,.52,.018,.52,gate.rotation.y);
  }
  // Cut basalt shelves. The outer triangles fall away into the valley.
  const pos=[],colors=[],ix=[];
  function shelf(a,b) {
    for (let s=a;;s+=3) {
      const u=Math.min(b,s), y=elevation(u), row=pos.length/3;
      for(const d of [-69,-34,-14,-5.55,5.55,14,34,69]) {
        const dist=Math.abs(d), p=road.point(u,d);
        const noise=Math.sin(u*.035+d)*.5+Math.cos(u*.08)*.3+random()*.2;
        const h=dist<6 ? -.045 : dist===14 ? -1.8+noise*1.55 : dist===34 ? -23+noise*12 : -y-5;
        pos.push(p.x,y+h,p.z);
        const tint=new T.Color(dist<15?"#849968":dist===34?"#8a786e":"#49475a").multiplyScalar(.94+noise*.14);
        colors.push(tint.r,tint.g,tint.b);
        const j=pos.length/3-1;
        if (s>a && j>row) ix.push(j-9,j-8,j-1,j-8,j,j-1);
      }
      if(u===b)break;
    }
  }
  shelf(west,gorge-93);shelf(gorge+93,end);
  const terrain=new T.BufferGeometry();
  terrain.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  terrain.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  terrain.setIndex(ix);
  add(terrain,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true}));
  // Slab, piers, cable fans and paired salt-red pylons.
  for (const [a,b] of [[75,west],[gorge-100,gorge+100]]) {
    for (let s=a;s<b;s+=6) {
      const p=pt(s,0,-.47),q=pt(s+6,0,-.47);
      stamp("block","#63676a",p.x,p.y,p.z,11.15,.98,6.3,Math.atan2(p.tx,p.tz),-Math.atan((q.y-p.y)/6));
      if ((s-a)%48===0) stamp("block","#aba99b",p.x,(p.y-5)/2,p.z,5,p.y+5,3,Math.atan2(p.tx,p.tz));
    }
  }
  for(const s of [430,680,1080,1370,gorge]) {
    for(const side of [-1,1]) {
      const p=pt(s,5.06*side,0);
      stamp("block","#cf5035",p.x,p.y+16,p.z,1.1,34,2,Math.atan2(p.tx,p.tz));
      for(const dir of [-1,1])for(let k=1;k<=7;k++)
        beam(pt(s,side*5.06,19+k*1.9),pt(s+dir*k*9,side*5.08,.9),.15,"#fff1cb");
    }
    beam(pt(s,-5.55,28),pt(s,5.55,28),1.3,"#cf5035");
  }
  for(let s=72;s<end;s+=6) for(const side of [-1,1]) {
    if(side>0 && gap(s+3)) continue;
    const p=pt(s,side*4.95,.49);
    stamp("block","#444d51",p.x,p.y,p.z,.15,1,.17);
    beam(pt(s,side*4.95,.78),pt(s+6,side*4.95,.78),.17,span(s)?"#dae0d1":"#c8b69c");
    if(s%24===0) stamp("block","#ffd568",p.x,p.y+.52,p.z,.16,.18,.18);
    if(span(s) || gap(s) || random()<.24)continue;
    const q=pt(s,side*(7+random()*4),-.75), k=.45+random()*1.2;
    const verge=pt(s+1,side*(5.97+random()*.75),.14);
    stamp("rock","#4e7c50",verge.x,verge.y-.14,verge.z,.62*k,.45*k,1.23*k,s);
    for(let j=0;j<3;j++)stamp("rock",j===0?"#ffce66":"#efe9e0",verge.x+.26*Math.sin(j*2),verge.y-.1+.38*k,verge.z+.35*Math.cos(j*2),.13,.12,.14,j);
    stamp("rock",random()<.6?"#6a6262":"#8b865f",q.x,q.y,q.z,k,1.4*k,k*1.6,s);
    if(random()<.65) {
      stamp("block","#544543",q.x,q.y+1.6*k,q.z,.34*k,3.4*k,.34*k);
      for(let i=0;i<3;i++)stamp("fir",["#20554e","#387061","#63936d"][i],q.x,q.y+(3+i*1.2)*k,q.z,(1.65-i*.31)*k,3.2*k,(1.65-i*.31)*k,s);
    }
  }
  // Lava stacks in the tidal basin, each with a pale rim at sea level.
  for(let i=0;i<70;i++) {
    const s=360+random()*1080, p=road.point(s,(i%2?1:-1)*(50+random()*173)),r=7+random()*22;
    stamp("rock","#88c9b4",p.x,-3.5,p.z,r*1.35,1.4,r*1.2,i);
    const height=r*(.7+random()*1.7);
    stamp("rock","#5a5860",p.x,-6,p.z,r,height,r,i);
    stamp("rock","#739068",p.x,-6+height*.74,p.z,r*.65,height*.23,r*.6,i);
    for(let j=0;j<3;j++)stamp("rock","#81726c",p.x+r*.82*Math.sin(j),-4,p.z+r*.89*Math.cos(j),r*.37,height*.37,r*.35,j);
  }
  // Wind farm on the marsh detour.
  const rotors=[],blade=new T.BoxGeometry(.38,11,.18).translate(0,5.9,0);
  const porcelain=new T.MeshLambertMaterial({color:"#f5ecd0"});
  for(let i=0;i<6;i++) {
    const p=loop.point(146+i*62,36), rotor=new T.Group();
    obstacle(p.x,p.z,.72);
    stamp("block","#dbdcca",p.x,12,p.z,.96,24,.96);
    for(let k=0;k<3;k++){const fin=new T.Mesh(blade,porcelain);fin.rotation.z=k*Math.PI*2/3;rotor.add(fin);}
    rotor.position.set(p.x,24,p.z+.95);rotor.rotation.z=i*2;world.add(rotor);rotors.push(rotor);
  }
  const material=new T.MeshLambertMaterial({flatShading:true});
  const boughs=new T.MeshLambertMaterial({flatShading:true});
  const slopeColors=terrain.attributes.color.array.slice();
  const seasonTint=new T.Color();
  function season(index) {
    boughs.color.set(["#baffb0","#ffffff","#ffbc72","#ffffff"][index]);
    boughs.emissive.set(index===3?"#67767c":"#000000");
    const c=terrain.attributes.color;
    seasonTint.set(["#8eb25e","#849968","#bb8349","#dee6e6"][index]);
    for(let i=0;i<c.count;i++){
      const base=i*3;
      const k=slopeColors[base+1]>slopeColors[base] ? (index===1 ? 0 : .83) : (index===3?.18:0);
      c.setXYZ(i,slopeColors[base]*(1-k)+seasonTint.r*k,slopeColors[base+1]*(1-k)+seasonTint.g*k,slopeColors[base+2]*(1-k)+seasonTint.b*k);
    }
    c.needsUpdate=true;
  }
  for(const {shape,items} of groups.values()){
    const batch=new T.InstancedMesh(shapes[shape],shape==="fir"?boughs:material,items.length);
    items.forEach(([m,c],i)=>{batch.setMatrixAt(i,m);batch.setColorAt(i,new T.Color(c));});
    world.add(batch);
  }
  add(ribbon(road,summit-12,summit+12,3.88,7.3,.081),mats.road);
  for(const d of [-4.5,4.5])add(ribbon(road,summit+d,summit+d+.14,4,7,.11),mats.mark);
  add(ribbon(road,summit-4.5,summit+4.65,6.93,7.07,.11),mats.mark);
  return {bay,summit,gorge,west,terrace,season,
    label:s=>s<290?"South Pier":s<west?"Skerry Sound":s<summit-110?"Cinder Pass":
      s<summit+110?"Cloud Post":s<gorge+130?"Split Gorge":"Juniper Rim",
    blocked(x,z,yaw) {
      const n=road.nearest(x,z);
      if(n.s<=72 || n.s>=end || n.dist>60) return null;
      const p=road.sample(n.s),d=(x-p.x)*-p.tz+(z-p.z)*p.tx;
      const side=Math.abs(Math.sin(yaw)*p.tz-Math.cos(yaw)*p.tx);
      const radius=1.03*Math.sqrt(Math.max(0,1-side*side))+2.33*side;
      return Math.abs(d)+radius>(gap(n.s) && d>0?7.25:4.92);
    },
    tick(dt,still,wind) {
      if(!still)for(const rotor of rotors)rotor.rotation.z-=dt*(.12+.72*wind);
      terrace.tick(dt,still,wind);
    }
  };
}
