import * as T from "../vendor/three-0.186.1/three.module.js";

// The station uses local x along the summit straight and z out over the valley.
const calendar=[
  ["Spring","Petal wind","Scatter blossoms","#f7b1ad","#7eac65","#e39aab"],
  ["Summer","Kite week","Fly the kite","#ffc448","#65a573","#e6af55"],
  ["Autumn","Lantern flight","Release lanterns","#ff773b","#be643e","#ffad40"],
  ["Winter","Polar night","Light the sky","#6ef5d0","#9cbab8","#e4f1ef"]
];

export function seasonalStation(world,p,yaw,h) {
  const root=new T.Group(), c=p.tx, s=p.tz;
  root.position.set(p.x,h,p.z); root.rotation.y=yaw-Math.PI/2;
  world.add(root);
  const project=(x,z)=>({x:p.x+c*x-s*z,z:p.z+s*x+c*z});
  const ink=new T.MeshLambertMaterial({color:"#204856"});
  const wood=new T.MeshLambertMaterial({color:"#d5a878"});
  const accent=new T.MeshBasicMaterial({color:"#ffc448"});
  const block=new T.BoxGeometry(), timber=new Map();
  function box(m,x,y,z,w,a,d) {
    const b=new T.Mesh(block,m); b.scale.set(w,a,d);b.position.set(x,y,z);
    if(!timber.has(m))timber.set(m,[]);
    timber.get(m).push(b);return b;
  }
  box(ink,0,-.37,12,16,.76,10);
  for(let i=0;i<33;i++)box(wood,0,.075,7.16+i*.302,16,.079,.296);
  for(let i=-8;i<=8;i+=2)box(ink,i,.59,17,.105,1.1,.105);
  for(const x of [-8,8]){
    for(let j=7;j<17;j+=2)box(ink,x,.59,j,.105,1.1,.105);
    for(const y of [.48,1.1])box(ink,x,y,12,.095,.08,10);
    box(wood,x,1.81,7.3,.21,3.6,.21);
    box(accent,x,3.31,7.3,.33,.45,.33);
  }
  for(const y of [.48,1.1])box(ink,0,y,17,16,.08,.095);
  // Station flags and the brass release switch.
  for(let i=-4;i<=4;i++)box(accent,i*1.78,3.25+.018*i*i,7.3,.53,.52,.04).rotation.z=Math.PI/4;
  box(ink,0,3.88,7.3,16.3,.08,.08);
  box(ink,0,.65,15.8,.5,1.08,.48); box(accent,0,1.24,15.8,.64,.15,.57);
  const canvas=document.createElement("canvas"); canvas.width=768;canvas.height=192;
  const ctx=canvas.getContext("2d"), map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const board=box(new T.MeshBasicMaterial({map}),-8,2.5,6.6,3,.95,.08);
  board.rotation.y=-Math.PI/2;
  for(const [material,parts] of timber){
    const batch=new T.InstancedMesh(block,material,parts.length);
    parts.forEach((b,i)=>{b.updateMatrix();batch.setMatrixAt(i,b.matrix);});
    batch.receiveShadow=true; batch.castShadow=true; root.add(batch);
  }
  timber.clear();
  let mode=1, elapsed=-1, time=0;
  const mark=project(0,15.8);
  const stop={id:"summit",name:"Cloud Post",dx:-s,dz:c,view:yaw-Math.PI/2,seats:[],
    line:[project(0,7.75),project(0,11),project(0,14.5)],
    actions:[{...mark,r:2.55,view:yaw-Math.PI/2,label:()=>calendar[mode][2],
      run(v){ elapsed=0; v.pitch=.07; return calendar[mode][1]+" · Cloud Post"; }}],
    height:()=>h+.12,
    camera(focus,eye) {
      // Clear the parked wagon when entering from the road. Move back to
      // the regular walking boom as the group clears the gate.
      const along=-(focus.x-p.x)*s+(focus.z-p.z)*c;
      const back=-(eye.x-p.x)*s+(eye.z-p.z)*c;
      const k=(1-T.MathUtils.smoothstep(along,7.6,10.3))*(1-T.MathUtils.smoothstep(back,4.7,7.4));
      eye.x+=(focus.x-eye.x)*.52*k;
      eye.z+=(focus.z-eye.z)*.52*k;
      eye.y+=k*Math.max(0,h+4.9-eye.y);
    },
    bound(out,x,z) {
      const a=T.MathUtils.clamp((x-p.x)*c+(z-p.z)*s,-7.5,7.5);
      let b=T.MathUtils.clamp(-(x-p.x)*s+(z-p.z)*c,7.55,16.48);
      if(Math.abs(a)<.59 && b>15.19)b=15.19;
      out.set(p.x+c*a-s*b,h+.12,p.z+s*a+c*b);
    }};
  const petal=new T.SphereGeometry(.5,7,4);
  const petalPaint=new T.MeshBasicMaterial({color:"#ffaba5"});
  // Paper bellows surrounding a warm core, with a narrow bamboo hoop.
  const paper=new T.LatheGeometry([[.19,-.42],[.33,-.42],[.34,-.35],[.42,-.24],
    [.48,.12],[.47,.36],[.36,.46],[.01,.47]].map(([x,y])=>new T.Vector2(x,y)),12);
  const paint=new Float32Array(paper.attributes.position.count*3);
  const glow=new T.Color();
  for(let i=0;i<paper.attributes.position.count;i++){
    const y=paper.attributes.position.getY(i);
    glow.set(y<-.39?"#a54121":y<-.29?"#fff5a4":y<0?"#ffd261":y<.3?"#ff9538":"#ed4a2e");
    glow.multiplyScalar(.92+.08*Math.cos(i*1.18)).toArray(paint,i*3);
  }
  paper.setAttribute("color",new T.Float32BufferAttribute(paint,3));
  const paperPaint=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const glowMap=document.createElement("canvas");glowMap.width=glowMap.height=64;
  const soft=glowMap.getContext("2d"),fade=soft.createRadialGradient(32,32,0,32,32,32);
  fade.addColorStop(0,"#ffe996");fade.addColorStop(.28,"#ff9b3366");fade.addColorStop(1,"#ff652000");
  soft.fillStyle=fade;soft.fillRect(0,0,64,64);
  const halos=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(glowMap),transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}),22);
  halos.frustumCulled=false;root.add(halos);
  const flight=new T.InstancedMesh(petal,petalPaint,180),dummy=new T.Object3D();
  flight.frustumCulled=false;root.add(flight);
  const thread=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]),
    new T.LineBasicMaterial({color:"#f7f1dc"}));thread.frustumCulled=false;root.add(thread);
  const kite=new T.Group();root.add(kite);
  for(const side of [-1,1]){
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute([0,1.4,0,side*1.17,0,0,0,0,.31,
        0,0,.31,side*1.17,0,0,0,-2,.2],3));
    kite.add(new T.Mesh(geo,new T.MeshBasicMaterial({color:side<0?"#ff634b":"#ffe173",side:T.DoubleSide})));
  }
  const streamer=new T.BufferGeometry();
  streamer.setAttribute("position",new T.Float32BufferAttribute(new Float32Array(25*3),3));
  const cord=new T.Line(streamer,new T.LineBasicMaterial({color:"#fff4cb"}));cord.frustumCulled=false;kite.add(cord);
  const bows=new T.InstancedMesh(new T.ConeGeometry(.095,.19,3),new T.MeshBasicMaterial({color:"#ff5539"}),10);
  bows.frustumCulled=false;kite.add(bows);
  const curtains=new T.Mesh(new T.PlaneGeometry(100,23,90,2),new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{phase:{value:0},strength:{value:0}},
    vertexShader:`varying vec2 panel;
      void main(){panel=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 panel;
      uniform float phase,strength;
      void main(){
        float x=panel.x, y=panel.y;
        float edge=.27+.06*sin(x*32.+phase)+.025*cos(x*61.-phase);
        float glow=smoothstep(edge-.10,edge+.07,y)*(1.-smoothstep(edge+.07,.97,y));
        float rays=.69+.12*sin(x*172.+phase*2.)+.13*cos(x*257.-phase)+.06*sin(x*840.);
        vec3 light=mix(vec3(.04,.94,.62),vec3(.62,.37,.99),smoothstep(edge,.9,y));
        gl_FragColor=vec4(light,strength*glow*rays*(1.-smoothstep(.32,.5,abs(x-.5))));
      }`
  }));
  curtains.position.set(0,9,62);root.add(curtains);
  const speck=document.createElement("canvas");speck.width=speck.height=32;
  const pen=speck.getContext("2d");
  pen.fillStyle="white";pen.beginPath();pen.arc(16,16,14,0,2*Math.PI);pen.fill();
  const particles=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({
    map:new T.CanvasTexture(speck),size:.066,transparent:true,opacity:.78,depthWrite:false}));
  const dust=new Float32Array(540*3);
  for(let i=0;i<dust.length;i++)dust[i]=((i*73.13+Math.sin(i*72)*18)%36+36)%36-18;
  particles.geometry.setAttribute("position",new T.BufferAttribute(dust,3));
  particles.frustumCulled=false;world.add(particles);
  const hide=()=>{halos.visible=flight.visible=thread.visible=kite.visible=curtains.visible=false;};
  hide();
  function choose(i,materials){
    mode=i; elapsed=-1;hide();
    flight.geometry=i===2?paper:petal;flight.material=i===2?paperPaint:petalPaint;
    const [season,title,,color,leaf,other]=calendar[i];
    accent.color.set(color);particles.material.color.set(i===3?"#ffffff":color);
    materials.Autumn?.color.set(leaf);materials.AutumnDeep?.color.set(other);
    ctx.fillStyle="#163b42";ctx.fillRect(0,0,768,192);
    ctx.fillStyle=color;ctx.font="bold 54px sans-serif";ctx.fillText("P   CLOUD POST   184 m",31,73);
    ctx.fillStyle="#fff5dc";ctx.font="46px sans-serif";ctx.fillText(season+" / "+title,31,149);map.needsUpdate=true;
  }
  function tick(dt,still,wind=.5) {
    if(!still)time+=dt;
    if(elapsed<0)return;
    elapsed+=dt;
    if(elapsed>22){hide();elapsed=-1;return;}
    const t=still?5:elapsed, k=still?1:T.MathUtils.smoothstep(t,0,3);
    kite.visible=thread.visible=mode===1;curtains.visible=mode===3;
    flight.visible=mode===0 || mode===2;
    halos.visible=mode===2;
    if(kite.visible){
      const phase=t*(.66+.32*wind), line=15.5*k;
      const lift=.49+.25*wind+.12*Math.sin(2*phase), sweep=.36*Math.sin(phase);
      kite.position.set(line*Math.cos(lift)*Math.sin(sweep),1.3+line*Math.sin(lift),
        15.8+line*Math.cos(lift)*Math.cos(sweep));
      kite.scale.setScalar(k);kite.rotation.z=-Math.cos(phase)*.42;
      const a=streamer.attributes.position;
      for(let i=0;i<25;i++){
        const f=i/24;
        const sway=Math.sin(phase-.85*f)-Math.sin(phase);
        const x=f*1.2*Math.sin(8*f-3*t)+sway*1.4,y=-2-3.2*f,z=.2+f*(.68+wind);
        a.setXYZ(i,x,y,z);
        if(i%5===4)for(const side of [-1,1]){
          dummy.scale.setScalar(1);dummy.position.set(x+.09*side,y,z);
          dummy.rotation.set(0,0,side*Math.PI/2+.28*Math.sin(i+t));dummy.updateMatrix();
          bows.setMatrixAt(2*Math.floor(i/5)+(side>0?1:0),dummy.matrix);
        }
      }
      a.needsUpdate=true;bows.instanceMatrix.needsUpdate=true;
      const p=thread.geometry.attributes.position;
      p.setXYZ(0,0,1.3,15.8);p.setXYZ(1,kite.position.x,kite.position.y,kite.position.z);p.needsUpdate=true;
      return;
    }
    if(curtains.visible) {
      curtains.material.uniforms.strength.value=.94*k;
      curtains.material.uniforms.phase.value=t;
      const p=curtains.geometry.attributes.position;
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i);
        p.setY(i,11-Math.floor(i/91)*11+3*Math.sin(x*.19+t)+Math.sin(x*.87+t*2));
        p.setZ(i,5*Math.cos(x*.16+t*.6));
      }
      p.needsUpdate=true;
    }
    if(mode===3)return;
    flight.count=mode===2?22:180;
    for(let i=0;i<flight.count;i++) {
      const a=i*2.4,u=(t+i*.57)%8;
      if(mode===2) {
        const age=Math.max(0,t-i*.49),size=Math.min(1,age*1.8);
        dummy.position.set(Math.sin(a)*(1.7+age*1.4),1+age*(.93+.26*Math.cos(a)),17+age*1.68);
        dummy.scale.setScalar(2*size);dummy.rotation.set(0,0,0);dummy.updateMatrix();
        halos.setMatrixAt(i,dummy.matrix);
        dummy.scale.set(.46,.61,.46).multiplyScalar(size);
      }else{
        dummy.position.set(Math.sin(a)*(1.3+u*2),1+Math.sin(u*.36)*(4+3*Math.cos(a)),16+u*2.6);
        dummy.scale.set(.16,.12,.04).multiplyScalar(k);
      }
      dummy.rotation.set(mode===2?0:u,a,mode===2?.08:u);dummy.updateMatrix();flight.setMatrixAt(i,dummy.matrix);
    }
    flight.instanceMatrix.needsUpdate=true;
    if(mode===2)halos.instanceMatrix.needsUpdate=true;
  }
  const wrap=n=>n-36*Math.floor((n+18)/36);
  return {stop,choose,tick,info:()=>({season:calendar[mode][0],event:calendar[mode][1],active:elapsed>=0}),
    atmosphere(camera,hidden,snow,shelter) {
      const flurries = snow > .025;
      particles.visible=!hidden && (flurries || mode===0 || mode===2);
      if(!particles.visible)return;
      particles.material.color.set(flurries ? "#ffffff" : calendar[mode][3]);
      particles.geometry.setDrawRange(0, flurries ? Math.ceil(540*snow) : 540);
      const x=camera.position.x,y=camera.position.y,z=camera.position.z;
      particles.position.copy(camera.position);
      const a=particles.geometry.attributes.position;
      for(let i=0;i<particles.geometry.drawRange.count;i++){
        const px=wrap(i*67.37-x+time*.58), pz=wrap(i*89.81-z);
        let py=wrap(i*79.33-y-time*1.28);
        if(shelter) {
          const dx=x+px-shelter.centre.x, dz=z+pz-shelter.centre.z;
          const u=dx*shelter.cs-dz*shelter.sn, v=dx*shelter.sn+dz*shelter.cs;
          if(Math.abs(u)<2.38 && Math.abs(v)<2 && y+py<shelter.centre.y+3.18-.56*Math.abs(u)/2.38) py=-1000;
        }
        a.setXYZ(i,px,py,pz);
      }
      a.needsUpdate=true;
    }};
}
