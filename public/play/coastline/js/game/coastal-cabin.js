import * as T from "../vendor/three-0.186.1/three.module.js";
import { mergeGeometries } from "../vendor/three-0.186.1/addons/utils/BufferGeometryUtils.js";

const clamp=T.MathUtils.clamp;

function trinket(name, parts) {
  const geo = mergeGeometries(parts.map(([g, tint, x, y, z, angle = 0]) => {
    const piece = g.index ? g.toNonIndexed() : g;
    piece.deleteAttribute("uv");
    piece.rotateZ(angle).translate(x,y,z);
    const rgb = new T.Color(tint), data = new Float32Array(piece.attributes.position.count * 3);
    for (let i=0;i<data.length;i+=3) rgb.toArray(data,i);
    return piece.setAttribute("color",new T.BufferAttribute(data,3));
  }));
  const mesh = new T.Mesh(geo,new T.MeshLambertMaterial({ vertexColors: true }));
  mesh.name = name;
  return mesh;
}

// Two strips per sample, with an independent birth time per pair.
// Fade in the existing draw call rather than rebuilding instance matrices.
function tracks(world, surface) {
  const age = new Float32Array(64).fill(-60), born = new T.InstancedBufferAttribute(age,1);
  const geo = new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  geo.setAttribute("born",born);
  const mat = new T.MeshBasicMaterial({color:0x38443b, transparent:true, opacity:.21, depthWrite:false});
  const now = { value: 0 };
  mat.onBeforeCompile = shader => {
    shader.uniforms.clock = now;
    shader.vertexShader = "attribute float born; uniform float clock; varying float k;\n" +
      shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nk=clamp(1.-(clock-born)/40.,0.,1.);");
    shader.fragmentShader = "varying float k;\n" + shader.fragmentShader.replace("#include <opaque_fragment>",
      "diffuseColor.a*=k;\n#include <opaque_fragment>");
  };
  const mesh = new T.InstancedMesh(geo,mat,64), stamp = new T.Object3D();
  mesh.frustumCulled = false; mesh.visible = false; mesh.name = "Tyre impressions";
  mesh.count = 0; world.add(mesh);
  let lastX=NaN,lastZ=0, slot=0, last=-60;
  return (s,dt,tier) => {
    const limit = tier === 0 ? 32 : 64;
    if (slot >= limit) slot = 0;
    mesh.count = Math.min(mesh.count,limit);
    now.value += dt;
    mesh.visible = now.value-last < 40;
    if (!s.offroad || s.inTunnel || Math.abs(s.v)<.1) { lastX=NaN; return; }
    const x=s.x-1.32*Math.sin(s.yaw), z=s.z-1.32*Math.cos(s.yaw);
    const dx=x-lastX, dz=z-lastZ, dist=Math.hypot(dx,dz);
    if (dist<.71) return;
    if (dist<2.5) {
      const h=surface(x,z,s);
      if (Number.isFinite(h)) {
        const yaw=Math.atan2(dx,dz);
        stamp.rotation.y=yaw; stamp.scale.set(.188,1,dist+.018);
        for(let side=-1;side<=1;side+=2) {
          stamp.position.set(x-dx*.5+side*.753*Math.cos(yaw),h,z-dz*.5-side*.753*Math.sin(yaw));
          stamp.updateMatrix(); mesh.setMatrixAt(slot,stamp.matrix);
          age[slot]=last=now.value;
          mesh.count=Math.max(mesh.count,slot+1);
          slot=(slot+1)%limit;
        }
        mesh.visible=true; mesh.instanceMatrix.needsUpdate=born.needsUpdate=true;
      }
    }
    lastX=x; lastZ=z;
  };
}

// The light halos, winkers and a breath of exhaust share one soft-dot pass.
function lamps(root, dot) {
  const glows = new T.InstancedMesh(new T.PlaneGeometry(), new T.MeshBasicMaterial({
    map:dot, transparent:true, depthWrite:false, side:T.DoubleSide, blending:T.AdditiveBlending
  }), 8);
  glows.material.forceSinglePass=true; glows.frustumCulled=false;
  glows.name = "Running lights"; glows.visible = false;
  root.add(glows);
  const pose = new T.Object3D(), rgb = new T.Color();
  const sills = new T.InstancedMesh(new T.BoxGeometry(.019,.074,1.79),
    new T.MeshLambertMaterial({color:0x927758,transparent:true,depthWrite:false}),2);
  for (let i=0;i<2;i++) sills.setMatrixAt(i,new T.Matrix4().makeTranslation(i ? .918 : -.918,.39,0));
  root.add(sills);
  const dotAt=(x,y,z,w,h,color,k)=>{
    pose.position.set(x,y,z); pose.scale.set(w,h,1); pose.updateMatrix();
    glows.setMatrixAt(glows.count,pose.matrix);
    glows.setColorAt(glows.count++,rgb.setHex(color).multiplyScalar(k));
  };
  let dirt=0;
  return (s,t,dt,still,junction,on)=>{
    const lit=on && junction && Math.abs(s.steer)>.045 && (still || t%.85<.43);
    glows.count=0;
    if (on) {
      if (s.mix>.03) for(let i=-1;i<=1;i+=2) dotAt(i*.6,.72,2.385,.9,.66,0xffebcf,s.mix*.65);
      if (s.stopping) for(let i=-1;i<=1;i+=2) dotAt(i*.6,.72,-2.375,.57,.42,0xff2414,.95);
      if (lit)
        for(let i=-1;i<=1;i+=2) dotAt(-Math.sign(s.steer)*.79,.72,i*2.39,.32,.32,0xff8204,2.6);
      if (!still && s.clock>.01 && s.clock<.20 && Math.abs(s.v)<4) for (let i=0;i<2;i++) {
        const f=(t*1.3+.5*i)%1;
        dotAt(-.52+.06*f,.31+.29*f,-2.39-f*.52,.16+f*.37,.16+f*.4,0xcbd7df,.25*(1-f));
      }
    }
    glows.visible=!!glows.count;
    if (glows.visible) glows.instanceMatrix.needsUpdate=glows.instanceColor.needsUpdate=true;
    dirt=clamp(dirt+dt*(s.rain>.08 ? Math.abs(s.v)*.003 : -.001),0,.37);
    sills.visible=dirt>.01; sills.material.opacity=dirt;
    return lit;
  };
}

// A separate rear pane. Clip the motion to its jambs and preserve the
// quantized transform on the second shell.
export function rearGlass(wagon, front) {
  let rear=front;
  wagon.getObjectByName("Glazing")?.traverse(o=>{ if(o.material?.name==="Glass") rear=o; });
  if (rear!==front) rear.geometry=rear.geometry.clone();
  wagon.updateMatrixWorld(true);
  const matrix=wagon.matrixWorld.clone().invert().multiply(rear.matrixWorld), inv=matrix.clone().invert();
  const pos=rear.geometry.attributes.position, v=new T.Vector3(), corners=[];
  for(let i=0;i<pos.count;i++) {
    v.fromBufferAttribute(pos,i).applyMatrix4(matrix);
    if(v.x<-.69 && v.z<-.402 && v.z>-1.222) corners.push([i,v.clone()]);
  }
  let last=0;
  return amount=>{
    if (last===amount) return;
    last=amount;
    for (const [i,p] of corners) {
      v.copy(p); v.y-=.475*amount; v.applyMatrix4(inv);
      pos.setXYZ(i,v.x,v.y,v.z);
    }
    pos.needsUpdate=true;
  };
}

function swing(length,decay) {
  let angle=0, speed=0;
  return (dt,accel,calm)=>{
    if (calm) { angle=speed=0; return 0; }
    const steps=Math.ceil(dt*180);
    for(let j=0;j<steps;j++){
      const h=dt/steps;
      speed-=h*((9.81*Math.sin(angle)+accel*Math.cos(angle))/length+speed*decay);
      angle=clamp(angle+speed*h,-.47,.47);
    }
    return angle;
  };
}

// A cork float on waxed cord, and a little gull above the heater.
export function coastalCabin(root,world,dot,surface) {
  const orange=0xff682a, shell=0xfff2d4, ink=0x21323b, teal=0x167e81;
  const float=trinket("Harbour float",[
    [new T.CylinderGeometry(.0009,.0009,.089,5),ink,0,-.044,0],
    [new T.CylinderGeometry(.011,.026,.029,10),orange,0,-.089,0],
    [new T.CylinderGeometry(.026,.026,.012,10),shell,0,-.109,0],
    [new T.CylinderGeometry(.026,.014,.022,10),teal,0,-.126,0],
    [new T.CylinderGeometry(.008,.008,.01,6),ink,0,-.141,0]
  ]);
  float.position.set(0,1.366,.30);
  const oval=(a,b,c)=>new T.IcosahedronGeometry(1,0).scale(a,b,c);
  const gull=trinket("Gull",[
    [new T.CylinderGeometry(.038,.043,.011,12),teal,0,.005,0],
    [oval(.044,.029,.028),shell,0,.036,0],
    [oval(.038,.014,.014),0x9baeb6,.011,.037,-.018,.24],
    [oval(.018,.008,.009),ink,.039,.045,-.018,.24]
  ]);
  const head=trinket("Gull head",[
    [oval(.023,.024,.024),shell,0,.015,0],
    [oval(.017,.006,.008),orange,-.024,.013,0],
    ...[-1,1].map(s=>[oval(.003,.003,.003),ink,-.008,.022,.021*s])
  ]);
  gull.position.set(.026,.969,.66); head.position.set(-.023,.05,0);
  gull.add(head);root.add(gull,float);
  // The fit-out chosen on the title: a crab can take the gull's place, sea glass the float's.
  const crab=trinket("Crab",[
    [oval(.04,.016,.03),0xd2512e,0,.018,0],
    ...[-1,1].flatMap(s=>[
      [oval(.014,.012,.012),0xe46a3c,-.04,.03,.03*s],
      [oval(.003,.012,.003),ink,-.012,.04,.012*s],
      ...[0,1,2].map(i=>[oval(.022,.003,.004),0xb8442a,.01-.012*i,.008,.03*s,s*.5])
    ])
  ]);
  crab.position.copy(gull.position);crab.visible=false;root.add(crab);
  const seaGlass=trinket("Sea glass",[
    [new T.CylinderGeometry(.0009,.0009,.089,5),ink,0,-.044,0],
    [oval(.016,.024,.008),0x8fd3b6,0,-.104,0]
  ]);
  seaGlass.material.transparent=true;seaGlass.material.opacity=.82;
  seaGlass.position.copy(float.position);seaGlass.visible=false;root.add(seaGlass);
  const paints={buoy:"#e2632f",sand:"#e6d3ad",kelp:"#4a6a3f",slate:"#4d5862"};
  let paintMats=null, seatMats=null;
  const cloth={value:0};
  function own() {
    paintMats=[];seatMats=[];
    const seen=new Map();
    root.traverse(o=>{
      if(!o.isMesh||!/^(Paint|Seat)$/.test(o.material?.name))return;
      // The car's own copies: the kit shares these materials with traffic and other props.
      if(!seen.has(o.material)){const k=o.material.clone();k.userData.base=k.color.clone();seen.set(o.material,k);(k.name==="Paint"?paintMats:seatMats).push(k);}
      o.material=seen.get(o.material);
    });
    for(const k of seatMats) k.onBeforeCompile=sh=>{
      sh.uniforms.cloth=cloth;
      sh.vertexShader="varying vec3 vCloth;\n"+sh.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nvCloth=position;");
      sh.fragmentShader="uniform float cloth; varying vec3 vCloth;\n"+sh.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        if(cloth>.5){
          vec2 uv=vec2(vCloth.x,vCloth.y-vCloth.z)*12.;
          float soft=smoothstep(.05,.3,fwidth(uv.x)+fwidth(uv.y));
          float a=mix(smoothstep(.42,.5,abs(fract(uv.x)-.5)*2.),.3,soft);
          if(cloth<1.5) diffuseColor.rgb=mix(vec3(.93,.91,.85),vec3(.16,.3,.42),a);
          else { float b=mix(smoothstep(.42,.5,abs(fract(uv.y)-.5)*2.),.3,soft); diffuseColor.rgb=mix(vec3(.94,.92,.86),vec3(.15,.45,.47),.5*(a+b)); }
        }`);
    };
  }
  function fit(r={}){
    if(!paintMats)own();
    for(const k of paintMats)k.color.set(paints[r.paint]||k.userData.base);
    cloth.value=r.seats==="ticking"?1:r.seats==="check"?2:0;
    gull.visible=!r.dash;crab.visible=r.dash==="crab";
    float.visible=!r.hang;seaGlass.visible=r.hang==="glass";
  }
  const roll=swing(.14,4.7), pitch=swing(.14,4.7), nod=swing(.035,6.3);
  const marks=tracks(world,surface), signals=lamps(root,dot);
  let time=0, rough=false;
  return {
    step(s,dt,yaw,v,calm,tier){
      if (!(dt>0))return;
      const dy=s.yaw-yaw, accel=clamp((s.v-v)/dt,-7,7);
      seaGlass.rotation.z=float.rotation.z=roll(dt,clamp(Math.atan2(Math.sin(dy),Math.cos(dy))*s.v/dt,-6,6),calm);
      seaGlass.rotation.x=float.rotation.x=-pitch(dt,accel,calm);
      head.rotation.z=nod(dt,rough!==s.offroad?10:accel,calm);
      rough=s.offroad;time+=dt;
      marks(s,dt,tier);
    },
    fit,
    frame(s,dt,calm,nearTurn,on){return signals(s,time,dt,calm,nearTurn,on);}
  };
}
