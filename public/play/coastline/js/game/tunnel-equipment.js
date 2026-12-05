import * as T from "../vendor/three-0.186.1/three.module.js";
import {mergeGeometries} from "../vendor/three-0.186.1/addons/utils/BufferGeometryUtils.js";
import {refuges} from "./tunnel.js";

function colouredParts() {
  const pieces = [];
  function part(g,colour) {
    const c = new T.Color(colour), bytes = new Uint8Array(g.attributes.position.count*3);
    for (let i=0;i<bytes.length;i+=3) bytes.set([255*c.r,255*c.g,255*c.b],i);
    g.deleteAttribute("uv"); g.setAttribute("color",new T.BufferAttribute(bytes,3,true)); pieces.push(g);
  }
  return {part,finish:()=>mergeGeometries(pieces)};
}

function fanGeometry() {
  const {part,finish} = colouredParts();
  part(new T.CylinderGeometry(.35,.35,2.36,12,1,true).rotateX(Math.PI/2),"#a5b3ad");
  for (const sign of [-1,1]) {
    const z = sign*1.15;
    part(new T.CylinderGeometry(.37,.37,.10,12).rotateX(Math.PI/2).translate(0,0,z),"#454f50");
    for (let i=0;i<6;i++) {
      const a=i*Math.PI/3;
      part(new T.BoxGeometry(.085,.23,.045).translate(.035,.15,0).rotateZ(a).translate(0,0,z+sign*.066),"#879795");
    }
    part(new T.CylinderGeometry(.085,.085,.12,8).rotateX(Math.PI/2).translate(0,0,z+sign*.06),"#34403f");
    part(new T.BoxGeometry(.09,.51,.10).translate(0,.52,sign*.68),"#65726e");
  }
  return finish();
}

export function tunnelEquipment(world,path,start,end) {
  const frames=[];
  for (let s=start+36;s<end-15;s+=74) for (const d of [-.86,.86]) {
    const p=path.point(s,d);
    frames.push(new T.Matrix4().makeRotationY(Math.atan2(p.tx,p.tz)).setPosition(p.x,4.62,p.z));
  }
  const fans=new T.InstancedMesh(fanGeometry(),new T.MeshLambertMaterial({vertexColors:true}),frames.length);
  frames.forEach((m,i)=>fans.setMatrixAt(i,m)); fans.name="Tunnel jet fans"; world.add(fans);

  // The four by two sheet supplies every sign, including the live lane signal.
  const canvas=document.createElement("canvas"); canvas.width=128; canvas.height=64;
  const ctx=canvas.getContext("2d");
  function tile(i,bg,paint) {
    ctx.save(); ctx.translate(i%4*32,Math.floor(i/4)*32);
    ctx.fillStyle=bg;ctx.fillRect(0,0,32,32);ctx.lineWidth=3;ctx.lineCap="round";
    ctx.fillStyle=ctx.strokeStyle="#fff6dd"; paint();ctx.restore();
  }
  function text(label,size,y) {
    ctx.font="bold "+size+"px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(label,16,y);
  }
  function limit(label) {
    ctx.fillStyle="#fff4da";ctx.beginPath();ctx.arc(16,16,14,0,2*Math.PI);ctx.fill();
    ctx.strokeStyle="#b74634";ctx.stroke();ctx.fillStyle="#282e2b";text(label,label==="40"?15:11,17);
  }
  tile(0,"#303c3b",()=>limit("3.3m")); tile(1,"#303c3b",()=>limit("40"));
  tile(2,"#183c30",()=>{ctx.fillStyle="#8dffad";text("↓",30,15);});
  tile(3,"#332526",()=>{ctx.strokeStyle="#ff765b";ctx.beginPath();ctx.moveTo(8,8);ctx.lineTo(24,24);ctx.moveTo(24,8);ctx.lineTo(8,24);ctx.stroke();});
  tile(4,"#bf5829",()=>{text("SOS",12,8);ctx.beginPath();ctx.moveTo(10,16);ctx.quadraticCurveTo(11,24,22,26);ctx.lineTo(24,22);ctx.stroke();});
  tile(5,"#246848",()=>{text("EXIT",10,9);text("←",21,23);});
  tile(6,"#246848",()=>{text("EXIT",10,9);text("→",21,23);});
  tile(7,"#a13b30",()=>{ctx.fillRect(11,12,10,15);ctx.fillRect(15,7,4,6);ctx.fillRect(12,6,11,2);});
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const pos=[],uv=[],indices=[];
  function setTile(base,t) {
    const u=(t%4*32+.6)/128,v=1-(Math.floor(t/4)*32+31.4)/64;
    uv.splice(base*2,8,u,v,u+30.8/128,v,u+30.8/128,v+30.8/64,u,v+30.8/64);
  }
  function sign(s,d,y,w,h,angle,t) {
    const p=path.point(s,d), yaw=Math.atan2(p.tx,p.tz)+angle, dx=w*Math.cos(yaw)/2,dz=-w*Math.sin(yaw)/2;
    const b=pos.length/3;
    pos.push(p.x-dx,y-h/2,p.z-dz,p.x+dx,y-h/2,p.z+dz,p.x+dx,y+h/2,p.z+dz,p.x-dx,y+h/2,p.z-dz);
    indices.push(b,b+1,b+2,b,b+2,b+3);setTile(b,t);return b;
  }
  for (const [s,side,yaw] of [[start-1.47,1,Math.PI],[end+1.47,-1,0]]) {
    sign(s,side*6.7,3.2,1.42,1.42,yaw,0);sign(s,side*6.7,1.72,1.42,1.42,yaw,1);
  }
  sign(start-1.47,1.8,5.94,1.14,.87,Math.PI,3);
  const signal=sign(start-1.47,-1.8,5.94,1.14,.87,Math.PI,2);
  const cabinet = colouredParts();
  for (const {along,side} of refuges) {
    const s=start+along,yaw=side*Math.PI/2;
    const p=path.point(s,side*8.10), facing=Math.atan2(p.tx,p.tz)+yaw;
    function mount(geometry,colour,x,y,z) {
      cabinet.part(geometry.translate(x,y,z).rotateY(facing).translate(p.x,0,p.z),colour);
    }
    mount(new T.BoxGeometry(.94,1.23,.24),"#5b5e58",0,1.55,-.02);
    mount(new T.BoxGeometry(.22,.05,.22),"#634a3b",.26,1.04,.15);
    mount(new T.CylinderGeometry(.115,.115,.46,8),"#b53d30",-side*.9,.77,.22);
    mount(new T.BoxGeometry(.21,.04,.07),"#403a34",-side*.9,1.04,.22);
    sign(s,side*7.98,1.55,.82,1.12,yaw,4);
    sign(s+.9,side*7.98,1.27,.5,.7,yaw,7);
    // The nearest portal lies toward decreasing station in the first refuge.
    sign(s,side*7.80,2.43,1.12,.50,yaw,side*(along<(end-start)/2?-1:1)<0?6:5);
  }
  const hardware=new T.Mesh(cabinet.finish(),fans.material);
  hardware.name="Emergency cabinets";world.add(hardware);
  const g=new T.BufferGeometry();g.setIndex(indices);g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  const tiles=new T.Float32BufferAttribute(uv,2);g.setAttribute("uv",tiles);
  const signs=new T.Mesh(g,new T.MeshBasicMaterial({map}));signs.name="Tunnel safety signs";world.add(signs);
  let shown=2;
  return phase=>{
    const t=phase==="green"?2:3;
    if (shown===t) return;
    shown=t;setTile(signal,t);tiles.array.set(uv.slice(signal*2,signal*2+8),signal*2);tiles.needsUpdate=true;
  };
}
