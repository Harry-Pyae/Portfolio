import * as T from "../vendor/three-0.186.1/three.module.js";

// Two refuges between the works and the coast. The same station profile
// widens the pavement, curb, lining and the car's collision envelope.
export const refuges = [{along: 148, side: 1}, {along: 276, side: -1}];
export function refugeWidth(along, side) {
  const centre = side > 0 ? refuges[0].along : refuges[1].along;
  return 2.65 * Math.max(0, Math.min(1, (17-Math.abs(along-centre))/7));
}

// The kit portal has a 5.75 m radius and twenty arch segments. The outer
// lip sits inside its concrete, so neither mouth exposes the terrain cut.
export function tunnelLining(path, start, end, material) {
  const positions = [], uv = [], indices = [];
  const rings = Math.ceil((end-start)/4), arch = 20;
  function ring(s, lip = false) {
    const p = path.sample(s), along = s-start;
    const blend = Math.min(1, Math.max(0, Math.min(along,end-s)/5));
    const radius = lip ? 6.65 : 5.65-.17*blend;
    const spring = 1.35*blend, rise = radius-1.38*blend;
    const first = positions.length/3;
    function point(d,y,shift = 0) {
      d += Math.sign(d)*shift*refugeWidth(along,Math.sign(d));
      positions.push(p.x-p.tz*d,y,p.z+p.tx*d);
      uv.push(along,d);
    }
    point(3.88,.077); point(4.62,.087,1); point(4.62,.23,1); point(radius,.23,1);
    for (let j=0; j<=arch; j++) {
      const a = j*Math.PI/arch;
      const y = .23+spring+Math.sin(a)*(rise-.23);
      point(radius*Math.cos(a),y,Math.max(0,Math.min(1,(4.3-y)/1.4)));
    }
    point(-radius,.23,1); point(-4.62,.23,1); point(-4.62,.087,1); point(-3.88,.077);
    const width = positions.length/3-first;
    if (first) for (let i=0; i<width-1; i++) {
      const a = first-width+i, b = first+i;
      indices.push(a,b,a+1,a+1,b,b+1);
    }
  }
  ring(start+.32,true);
  for (let i=0; i<=rings; i++) ring(start+(end-start)*i/rings);
  ring(end-.32,true);
  // Close the exposed noses of the two raised walks at each entrance.
  for (const station of [start,end]) {
    const p = path.sample(station);
    for (const side of [-1,1]) {
      const first = positions.length/3;
      for (const [offset,y] of [[4.62,.06],[5.65,.06],[5.65,.23],[4.62,.23]]) {
        const d = side*offset;
        positions.push(p.x-p.tz*d,y,p.z+p.tx*d);
        uv.push(station-start,d);
      }
      indices.push(first,first+1,first+2,first,first+2,first+3);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  g.setAttribute("uv",new T.Float16BufferAttribute(Uint16Array.from(uv,T.DataUtils.toHalfFloat),2));
  g.setIndex(indices); g.computeVertexNormals();
  g.setAttribute("normal",new T.Int8BufferAttribute(Int8Array.from(g.attributes.normal.array,n=>Math.round(n*127)),3,true));

  material.onBeforeCompile = sh => {
    sh.vertexShader = "varying vec3 vBore;\n"+sh.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nvBore = vec3(uv,position.y);");
    sh.fragmentShader = "varying vec3 vBore;\n"+sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      float s = vBore.x, side = abs(vBore.y), h = vBore.z;
      float lower = 1.0-smoothstep(2.10,2.14,h);
      float joint = abs(fract((s+.04)/5.0)-.5)*5.0;
      float seam = 1.0-smoothstep(.018,.018+max(.035,fwidth(s)),joint);
      diffuseColor.rgb *= mix(vec3(1.18,1.16,1.12),vec3(1.9,2.02,2.06),lower)*(1.0-.33*seam);
      if (h < .28) diffuseColor.rgb *= side < 4.61 ? .72 : (side < 4.76 ? 2.6 : 1.32);
      float trim = 1.0-smoothstep(.035,.065,abs(h-1.05));
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.54,.40,.20),trim);
      float portal = min(s,${(end-start).toFixed(4)}-s);
      float lengthLit = mix(4.7,2.5,smoothstep(10.0,40.0,portal));
      float alongLamp = abs(mod(s+3.0,7.0)-3.5);
      float lamp = (1.0-smoothstep(lengthLit*.5,lengthLit*.5+max(.06,fwidth(s)),alongLamp))
                 * (1.0-smoothstep(.09,.09+max(.035,fwidth(side)),abs(side-1.65))) * step(3.5,h);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(.046,.052,.055)*lower + lamp*vec3(1.04,.854,.614);
        float pool=1.-smoothstep(.42,3.4,alongLamp);
        totalEmissiveRadiance+=vec3(.057,.039,.023)*pool*(.55+lower);
        float seep=(1.-smoothstep(1.,16.,portal))*step(h,.36);
        diffuseColor.rgb*=1.-seep*(.26+.13*sin(s*2.3+side*4.));`);
  };
  return g;
}
