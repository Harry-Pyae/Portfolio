import * as T from "../vendor/three-0.186.1/three.module.js";
// Route and bird positions use the port plan. The parent mirrors it into Harbor Town.
function liftOff(post, heading, seconds) {
  return { x:post.x+Math.sin(heading)*seconds*4.5,
    z:post.z+Math.cos(heading)*seconds*4.5,
    y:post.y+3.1*(1-Math.exp(-seconds/1.25))+.48*seconds };
}

const radius = 17.5, trigger = 14, duration = 180, ramp = 9;
const smooth = T.MathUtils.smoothstep;
function passage(x, z) {
  const route = new T.CurvePath(), v = (x, z) => new T.Vector2(x, z);
  let p = v(x, z);
  function leg(a,b,c,d,e,f) {
    const end = v(e,f);
    route.add(new T.CubicBezierCurve(p,v(a,b),v(c,d),end));
    p = end;
  }
  leg(x+2,z+17.5,292,1706,282,1706);
  leg(268,1706,276,1681,269,1672);
  leg(262,1663,244,1680-radius,232,1680-radius);
  const start = route.getLength();
  for (let i=0; i<7; i++) {
    const a = -Math.PI/2*(1+i);
    route.add(new T.ArcCurve(232,1680,radius,a,a-Math.PI/2,true));
  }
  const finish = route.getLength();
  p = v(232+radius,1680);
  leg(p.x,1660,264,1642,277,1642);
  leg(289,1642,x-2,z-17.5,x,z);
  const length = route.getLength(), speed = length/(duration-ramp);
  const ease = t => t<ramp ? t*t/(2*ramp) : t-ramp/2;
  return clock => {
    const t = Math.min(duration,clock*360);
    const d = t<duration/2 ? speed*ease(t) : length-speed*ease(duration-t);
    const pos = route.getPoint(d/length), tangent = route.getTangent(d/length);
    return { x:pos.x,z:pos.y,yaw:Math.atan2(tangent.x,tangent.y),
      nets:smooth(d,start-9,start+4)*(1-smooth(d,finish-4,finish+9)),distance:d };
  };
}

export function fishing(model, dock, posts, water, mirror=-1) {
  const sample = passage(...dock);
  const geometry = name => model.scene.getObjectByName(name).geometry;
  const hull=geometry("Cutter"), light=geometry("Lantern"), net=geometry("Trawl"), gull=geometry("Gull");
  const clip = name => {
    const track = model.animations.find(a=>a.name===name).tracks[0];
    const sampler = track.createInterpolant();
    return t => sampler.evaluate(t%track.times.at(-1));
  };
  const flap=clip("flap"), perch=clip("perch");
  const birds = [3,8,5,7].map((j,i)=>({ x:posts[j][0],y:.67,z:posts[j][1],t:0,wet:false,phase:i*1.9 }));
  const parts=[hull,light,net,...birds.map(()=>gull)];
  const g=new T.BufferGeometry(), positions=[], colors=[], indices=[], lamps=[];
  const offsets=parts.map(part=>{
    const offset=positions.length/3, {position:p,color:c}=part.attributes;
    for(let j=0;j<p.count;j++){
      positions.push(p.getX(j),p.getY(j),p.getZ(j));
      colors.push(c.getX(j),c.getY(j),c.getZ(j));
      lamps.push(part===light ? 1 : 0);
    }
    for(const j of part.index.array) indices.push(j+offset);
    return offset;
  });
  const attr=new T.Float32BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage);
  g.setAttribute("position",attr);
  g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  g.setAttribute("lamp",new T.Float32BufferAttribute(lamps,1));
  g.setIndex(indices);
  g.boundingSphere=new T.Sphere(new T.Vector3(),125);
  const mat=new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide});
  const glow={value:0};
  mat.onBeforeCompile=s=>{
    s.uniforms.deckLight=glow;
    s.vertexShader="attribute float lamp; varying float bulb;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nbulb=lamp;");
    s.fragmentShader="uniform float deckLight; varying float bulb;\n"+s.fragmentShader.replace("#include <emissivemap_fragment>","#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.62,.22)*bulb*deckLight;");
  };
  const mesh=new T.Mesh(g,mat), local=new T.Matrix4(), bird=new T.Object3D(), v=new T.Vector3(), delta=new T.Vector3();
  const morph=gull.morphAttributes.position;
  let state, lastNet=-1;
  function frame(dt,time,clock,car,still,tier,ripples,mix) {
    const near = !car || Math.hypot(car.x*mirror-dock[0],car.z-dock[1])<150;
    mesh.visible=near;
    if(!near) return;
    state=sample(still ? .5 : clock);
    mesh.position.set(state.x,-water+(still?0:.042*Math.sin(time)),state.z);
    mesh.rotation.set(0,state.yaw,still?0:.023*Math.sin(time*.87),"YXZ");
    mesh.updateMatrix();
    local.copy(mesh.matrix).invert();
    glow.value=Math.max(mix,smooth(clock,.455,.49)*(1-smooth(clock,.92,1)));
    if(lastNet!==state.nets){
      const k=lastNet=state.nets;
      for(let j=0;j<net.attributes.position.count;j++){
        v.fromBufferAttribute(net.attributes.position,j);
        attr.setXYZ(offsets[2]+j,v.x*(.7+.3*k),1.05+(v.y-1.05)*(.37+.63*k),-3.12+(v.z+3.12)*k+(.7+.12*v.y)*(1-k));
      }
    }
    const count=tier ? 4 : 2;
    g.setDrawRange(0,indices.length-(4-count)*gull.index.count);
    for(let i=0;i<count;i++){
      const b=birds[i], a=b.phase+time*.59;
      const close=car && Math.hypot(car.x*mirror-b.x,car.z-b.z)<trigger;
      const follow=i%2===0 && !still ? smooth(state.distance,9,50)*(1-smooth(state.distance,340,387)) : 0;
      if(still || follow) b.t=0;
      else if(close || b.t) {
        b.t+=dt;
        if(b.t>6 && close) b.t=6;
        if(b.t>10) b.t=0;
      }
      let flying=0, yaw=-1.35;
      bird.position.set(b.x,b.y,b.z);
      if(follow){
        const gain=follow;
        v.set(3.6*Math.sin(a),3.7+.61*Math.sin(1.4*a),-6+2*Math.cos(a)).applyMatrix4(mesh.matrix);
        bird.position.lerp(v,gain);
        bird.position.y+=Math.sin(Math.PI*gain)*5;
        yaw=state.yaw+.6*Math.cos(a);
        flying=Math.min(1,gain*6);
      } else if(b.t){
        const t=b.t, up=liftOff(b,-1.57,Math.min(t,2));
        const land=smooth(t,2,4), back=smooth(t,6,10);
        bird.position.set(up.x+9*back,up.y+(b.y-up.y)*back,up.z);
        bird.position.y+=(-water+.02-up.y)*land*(1-back)+Math.sin(Math.PI*back)*4;
        yaw+=Math.PI*back;
        flying=Math.min(1,t*5)*(1-land+Math.sin(Math.PI*back));
        if(t>=4 && !b.wet) ripples.add(up.x*mirror,-water,up.z,{size:.83});
        b.wet=t>=4;
      } else b.wet=false;
      bird.rotation.y=yaw;
      bird.updateMatrix();
      bird.matrix.premultiply(local);
      const idle=perch(still?0:time+b.phase), beat=flap(time+b.phase);
      for(let j=0;j<gull.attributes.position.count;j++){
        v.fromBufferAttribute(gull.attributes.position,j);
        for(let k=0;k<3;k++) v.addScaledVector(delta.fromBufferAttribute(morph[k],j),idle[k]*(1-flying)+beat[k]*flying);
        v.applyMatrix4(bird.matrix);
        attr.setXYZ(offsets[3+i]+j,v.x,v.y,v.z);
      }
    }
    attr.needsUpdate=true;
  }
  return {mesh,frame,sample,stats:()=>({...state,light:glow.value,lifts:birds.map(b=>b.t)})};
}
