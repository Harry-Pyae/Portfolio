import * as T from "../vendor/three-0.186.1/three.module.js";
import { mergeGeometries } from "../vendor/three-0.186.1/addons/utils/BufferGeometryUtils.js";

// A charcoal, white-socked trail dog. Bake fur markings into the moving
// parts so ears, cheeks and eyes don't each need a draw call.
export function makePip() {
  const root=new T.Group(), head=new T.Group(), legs=[], tail=new T.Group();
  const coat="#314054", bib="#fff1d3", tan="#dc8d4a", nose="#1e1c27";
  const mat=new T.MeshLambertMaterial({vertexColors:true,flatShading:true});
  const pieces=[];
  function oval(color,x,y,z,a,b,c,point=false) {
    const g=point?new T.ConeGeometry(.5,1,6).toNonIndexed():new T.IcosahedronGeometry(.5,1);
    g.deleteAttribute("uv");g.scale(a,b,c);g.translate(x,y,z);
    const cols=new Float32Array(g.attributes.position.count*3),tint=new T.Color(color);
    for(let i=0;i<cols.length;i+=3)tint.toArray(cols,i);
    g.setAttribute("color",new T.BufferAttribute(cols,3));
    pieces.push(g);
  }
  function bake(parent) {
    const m=new T.Mesh(mergeGeometries(pieces),mat);m.castShadow=true;
    for(const piece of pieces)piece.dispose();pieces.length=0; parent.add(m);
  }
  oval(coat,0,.273,-.025,.32,.315,.615);
  oval(bib,0,.27,.145,.306,.3,.28);
  oval("#fd6726",0,.354,.171,.373,.107,.315);
  oval("#ff8241",0,.313,.287,.17,.15,.076);
  bake(root);
  head.position.set(0,.395,.196); root.add(head);
  oval(coat,0,.064,0,.356,.31,.307);
  oval(bib,0,.094,.124,.07,.21,.065);
  oval(bib,0,.012,.132,.225,.142,.163);
  oval(nose,0,.045,.202,.084,.056,.05);
  for(const side of [-1,1]){
    oval(coat,side*.115,.236,-.022,.151,.207,.126,true);
    oval(tan,side*.115,.219,.02,.093,.134,.064,true);
    oval(tan,side*.129,.02,.084,.089,.087,.072);
    oval(nose,side*.079,.077,.138,.044,.05,.035);
    oval(bib,side*.076,.089,.152,.012,.012,.01);
    oval(tan,side*.088,.127,.124,.05,.022,.02);
  }
  bake(head);
  for(const z of [-.19,.139])for(const x of [-.093,.093]){
    const leg=new T.Group();leg.position.set(x,.225,z);legs.push(leg);root.add(leg);
    oval(tan,0,-.066,0,.098,.213,.095);oval(bib,0,-.179,.017,.099,.097,.133);bake(leg);
  }
  tail.position.set(0,.34,-.26);root.add(tail);
  oval(coat,0,.043,-.075,.098,.11,.207);oval(bib,0,.075,-.158,.093,.09,.104);bake(tail);
  let low=0, last=0;
  function pose(t,stride,gait,act,still,incline=0) {
    // Down and up take a moment; walking is as quick as the stride.
    const b=still || t<=last || t-last>.5 ? 1 : 1-Math.exp(-9*(t-last)), legsB=gait>.2 ? 1 : b; last=t;
    low+=((act==="lie"?.135:act==="sit"?.066:0)-low)*b;
    root.scale.y=1-low*1.6;
    root.rotation.x+=((act==="sit"?-.31:act==="bow"?.24:0)-incline-root.rotation.x)*b;
    head.rotation.x=act==="sniff"?.92:act==="woof"?-.4:still?0:.08*Math.sin(t*2.4);
    head.rotation.y=still?0:.38*Math.sin(t*1.71);
    head.rotation.z=act==="paw"?.23:0;
    tail.rotation.y=still?0:Math.sin(t*12)*.71;
    legs.forEach((leg,i)=>{
      const to=act==="paw" && i===2 ? -1.28:act==="lie"?(i<2?1:-1):
        act==="sit" && i<2?-.96:Math.sin(stride+(i===0||i===3?0:Math.PI))*.57*gait-root.rotation.x-incline;
      leg.rotation.x+=(to-leg.rotation.x)*legsB;
    });
  }
  return {root,pose,get down(){return low>.012;}};
}

// Follow the second traveller, ranging ahead on long walks. Stay inside
// the same footpath as the party even at the lift and on narrow ramps.
export function trailDog(pip,visit,within,height,dt,still,point) {
  const b=visit.buddy, d=visit.pip,t=visit.t;
  const gap=Math.hypot(d.x-b.x,d.z-b.z);
  d.timer=Math.max(0,d.timer-dt);
  const cue=d.timer>0;
  const angle=b.yaw+Math.sin(t*.82)*.78;
  const distance=visit.resting?1.46:1.12+.47*Math.cos(t*.91);
  let x=b.x+Math.sin(angle)*distance,z=b.z+Math.cos(angle)*distance;
  if(cue || visit.resting){x=visit.x+Math.cos(visit.yaw)*1.1;z=visit.z-Math.sin(visit.yaw)*1.1;}
  for(const peer of [visit,visit.dog,b]){
    const dx=x-peer.x,dz=z-peer.z,r=Math.hypot(dx,dz);
    if(r<.72){x+=dx*(.72-r)/(r||1);z+=dz*(.72-r)/(r||1);}
  }
  // Asked for something, or resting with the others: one spot, kept while they stay near it. Pip walks
  // there, stops, and only then sits or lies down.
  const want=cue?d.ask:visit.resting?"lie":"";
  // Walking away from it calls the request off.
  if(cue && d.spot && d.spotFor===want && Math.hypot(d.spot[0]-visit.x,d.spot[1]-visit.z)>3.2){d.timer=0;return trailDog(pip,visit,within,height,dt,still,point);}
  if(!want)d.spot=null;
  else if(!d.spot || d.spotFor!==want || Math.hypot(d.spot[0]-visit.x,d.spot[1]-visit.z)>3.2){
    within(point,x,z);d.spot=[point.x,point.z];d.spotFor=want;d.held=0;
  }
  if(d.spot)[x,z]=d.spot;
  within(point,x,z);
  const dx=point.x-d.x,dz=point.z-d.z,r=Math.hypot(dx,dz);
  const jump=gap>7 || still || !dt;
  const there=!!want && (jump || r<.1 || d.held>.4);
  if(cue && !there)d.timer+=dt;   // the time asked for starts when it gets there
  // Up on its feet before it goes anywhere.
  const speed=jump || there || pip.down?0:Math.min(4.15,r*3.5), wasX=d.x, wasZ=d.z;
  const step=jump?1:Math.min(1,dt*speed/(r||1));
  within(point,d.x+dx*step,d.z+dz*step,jump?null:d);
  if(jump || speed){d.x=point.x;d.z=point.z;}
  // Something in the way of the spot: here will do.
  if(want && speed)d.held=Math.hypot(d.x-wasX,d.z-wasZ)<speed*dt*.3?(d.held||0)+dt:0;
  const bearing=there ? d.yaw : r>.33 ? Math.atan2(dx,dz):Math.atan2(visit.x-d.x,visit.z-d.z);
  d.yaw+=Math.atan2(Math.sin(bearing-d.yaw),Math.cos(bearing-d.yaw))*(jump?1:1-Math.exp(-9*dt));
  d.stride+=speed*dt*7;
  d.act=there?want:speed>1?"trot":still?"heel":Math.sin(t*.97)>.22?"sniff":"watch";
  const gait=Math.min(1,speed/1.85);
  // Along the slope it stands on, nose up the hill.
  const nx=Math.sin(d.yaw)*.25,nz=Math.cos(d.yaw)*.25;
  const incline=Math.atan2(height(d.x+nx,d.z+nz)-height(d.x-nx,d.z-nz),.5);
  pip.root.position.set(d.x,height(d.x,d.z)+.028*gait*Math.abs(Math.sin(d.stride)),d.z);
  pip.root.rotation.order="YXZ";pip.root.rotation.y=d.yaw;
  pip.pose(t,d.stride,gait,d.act,still,incline);
}
