import * as T from "../vendor/three-0.186.1/three.module.js";

// One circuit of the forecast, in seconds of active play. A chosen front
// supplies the first frame and then follows the same timetable as every other.
const fronts = [
  {kind:"clear", label:"Clear", seconds:30, cloud:0, wind:.15},
  {kind:"breezy", label:"Sea breeze", seconds:28, cloud:.2, wind:.9},
  {kind:"mist", label:"Sea mist", seconds:32, cloud:.48, wind:.15, mist:.8},
  {kind:"overcast", label:"Overcast", seconds:26, cloud:.76, wind:.52},
  {kind:"showers", label:"Showers", seconds:32, cloud:.84, wind:.45, rain:.5},
  {kind:"storm", label:"Thunderstorm", seconds:44, cloud:1, wind:.95, rain:1, thunder:true},
  {kind:"rain", label:"Driving rain", seconds:38, cloud:1, wind:1, rain:1},
  {kind:"snow", label:"Snow flurries", seconds:34, cloud:.65, wind:.32, snow:.85},
];
export const weatherOptions = fronts.map(({kind,label}) => [kind,label]);

export function coastalWeather(scene) {
  let index=0, elapsed=0, fall=0, cloud=0, rain=0, wind=.15, damp=0, mist=0, snow=0;
  // wet: how much water stands on the road. dry: seconds since the rain let up.
  // bolt: the age of the last lightning (-1: none); its thunder comes `thunder` seconds after.
  let wet=0, dry=Infinity, bolt=-1, gloom=0, thunder=0, nextBolt=6, strikes=0;
  const positions=new Float32Array(1800*6);
  let seed=211;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<positions.length;i+=6) {
    const x=random()*34-17, y=random()*18, z=random()*34-17;
    positions.set([x,y,z,x+.046,y,z-.028],i);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.BufferAttribute(positions,3));
  const uniforms={fall:{value:0}, strength:{value:0}, roof:{value:new T.Vector3()}, roofAxes:{value:new T.Vector2(1,0)}};
  const drops=new T.LineSegments(geometry,new T.ShaderMaterial({
    transparent:true, depthWrite:false, uniforms,
    vertexShader:`
      uniform float fall;
      uniform vec3 roof;
      uniform vec2 roofAxes;
      varying float fade;
      void main() {
        vec3 p=position;
        p.y=mod(p.y-fall,18.)-6.-float(gl_VertexID%2)*.31;
        p.x-=p.y*.1;
        fade=smoothstep(1.5,3.,length(p))*(1.-smoothstep(11.,17.,length(p.xz)));
        vec3 localRoof=(modelMatrix*vec4(p,1.)).xyz-roof;
        vec2 uv=vec2(dot(localRoof.xz,vec2(roofAxes.x,-roofAxes.y)),dot(localRoof.xz,roofAxes.yx));
        if(abs(uv.x)<2.38 && abs(uv.y)<2. && localRoof.y<3.18-.56*abs(uv.x)/2.38) fade=0.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float strength;
      varying float fade;
      void main(){gl_FragColor=vec4(.73,.85,.91,fade*strength);}`
  }));
  drops.name="Coastal showers"; drops.frustumCulled=false; drops.visible=false; scene.add(drops);
  const grey=new T.Color("#a5b2be"), slate=new T.Color("#5d6b76"), white=new T.Color("#dfe9ff"), black=new T.Color("#05080c");
  return {
    get wind(){return wind;},
    get rain(){return rain;},
    get snow(){return snow;},
    get wet(){return wet;}, get dry(){return dry;}, get bolt(){return bolt;}, get thunder(){return thunder;},
    get label(){return fronts[index].label;},
    get visibility(){return 1 - .78*mist - .21*rain - .19*snow;},
    step(dt, winter) {
      elapsed+=dt;
      while (elapsed >= fronts[index].seconds) {
        elapsed -= fronts[index].seconds;
        index = (index+1) % fronts.length;
        // Flurries can be requested in any season. Only winter brings them
        // back naturally when the wet front reaches the mountains.
        if (fronts[index].kind === "snow" && !winter) index = 0;
      }
      const target=fronts[index];
      cloud=T.MathUtils.damp(cloud,target.cloud,.09,dt);
      rain=T.MathUtils.damp(rain,target.rain || 0,.14,dt);
      wind=T.MathUtils.damp(wind,target.wind,.1,dt);
      mist=T.MathUtils.damp(mist,target.mist || 0,.14,dt);
      snow=T.MathUtils.damp(snow,target.snow || 0,.16,dt);
      damp=T.MathUtils.damp(damp,rain,.03,dt);
      fall=(fall+dt*(8+6*rain))%18;
      gloom=T.MathUtils.damp(gloom,target.thunder ? 1 : 0,.16,dt);
      wet=Math.max(0,Math.min(1,wet+(rain>.3 ? dt*rain/40 : -dt/70)));
      dry=rain>.42 ? 0 : dry+dt;
      if(bolt>=0 && (bolt+=dt)>6)bolt=-1;
      if(target.thunder && rain>.6 && (nextBolt-=dt)<0){
        const k=(++strikes*.618)%1;
        bolt=0; thunder=1+3*k; nextBolt=8+9*((k*7.13)%1);
      }
    },
    lighting(sky,fog,road,flash=0) {
      sky.top.value.lerp(grey,cloud*.42*sky.glow.value);
      sky.horizon.value.lerp(fog.color,cloud*.6);
      sky.glow.value*=1-cloud*.78;
      // Under a thunderhead the whole sky goes slate, and the distance with it.
      const heavy=.72*gloom*(.35+.65*sky.haze.value);
      sky.top.value.lerp(slate,heavy); sky.horizon.value.lerp(slate,heavy*.8); fog.color.lerp(slate,heavy*.8); sky.sunset.value*=1-gloom;
      if(flash){const lit=flash>0?white:black,k=Math.abs(flash)*.55;sky.top.value.lerp(lit,k);sky.horizon.value.lerp(lit,k);}
      road.color.multiplyScalar(1-.17*damp);
    },
    get shade(){return (1-.48*cloud)*(1-.42*gloom);},
    get paintKey(){return Math.round(cloud*50)*100+Math.round(damp*50)+Math.round(gloom*50)*1e4;},
    draw(camera,tier,hidden,night,shelter) {
      drops.visible=!hidden && rain>.025;
      if(!drops.visible)return;
      drops.position.copy(camera.position);
      if (shelter) {
        uniforms.roof.value.copy(shelter.centre);
        uniforms.roofAxes.value.set(shelter.cs,shelter.sn);
      } else uniforms.roof.value.set(0,-10000,0);
      geometry.setDrawRange(0,2*Math.round((tier===0?900:1800)*rain));
      uniforms.fall.value=fall; uniforms.strength.value=(.25+.14*rain)*(1-.4*night);
    },
    reset(kind) {
      index=Math.max(0,fronts.findIndex(front => front.kind === kind));
      const front=fronts[index];
      elapsed=fall=0;
      cloud=front.cloud; wind=front.wind; damp=rain=front.rain || 0;
      mist=front.mist || 0; snow=front.snow || 0;
      gloom=front.thunder ? 1 : 0; wet=rain===1 ? .7 : rain*.6; dry=Infinity; bolt=-1; nextBolt=6;
    },
    get kind(){return fronts[index].kind;},
    state:()=>({kind:fronts[index].kind,elapsed,rain,snow,mist,damp,wet,wind,bolt,visible:drops.visible})
  };
}
