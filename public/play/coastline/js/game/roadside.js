import * as T from "../vendor/three-0.186.1/three.module.js";
import { mergeGeometries } from "../vendor/three-0.186.1/addons/utils/BufferGeometryUtils.js";

// Both tiles use the ground polygons' existing world-metre UVs and mipmaps.
// The lawn is shared by the open ground and the hay meadow.
// A photographed paving (Poly Haven, CC0) for a material whose uv is in metres. Until
// it arrives, or if it never does, the material keeps the map it has, or plain white: no new shader either way.
export function pictured(mat, url, metres) {
  if (!mat.map) { mat.map = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); mat.map.colorSpace = T.SRGBColorSpace; mat.map.needsUpdate = true; }
  const first = mat.map;
  new T.TextureLoader().load(url, (t) => {
    t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.setScalar(1 / metres); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    mat.map = t; first.dispose();
  }, undefined, () => {});
  return mat;
}

export function groundTile(paving) {
  const size = 64, pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const a = x * Math.PI / 32, b = y * Math.PI / 32;
    const grain = ((x * 31 + y * 67 + x * y * 13) % 11) / 10;
    let r, g, blue;
    if (paving) {
      const course = Math.floor(y / 8), offset = x + (course % 2) * 8;
      const joint = y % 8 === 0 || offset % 16 === 0;
      const stone = joint ? 193 : 216 + ((Math.floor(offset / 16) * 3 + course * 7) % 17);
      r = stone + grain * 5; g = stone + 2; blue = stone + 4;
    } else {
      const slope = Math.sin(a + Math.cos(b)) * 9 + Math.sin(2 * b - a) * 7 + Math.cos(3 * a + 2 * b) * 4;
      r = 228 + slope + grain * 6; g = 236 + slope * .64 + grain * 5; blue = 209 + slope + grain * 8;
    }
    pixels.set([r, g, blue, 255], (y * size + x) * 4);
  }
  const t = new T.DataTexture(pixels, size, size);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.setScalar(1 / (paving ? 3.6 : 35));
  t.generateMipmaps = true;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}

// Compact opaque vertex colours let petals, leaves and stems share one draw.
function colouredMesh() {
  const positions = [], colours = [], indices = [];
  const colour = new T.Color();
  function vertex(x, y, z, hex) {
    positions.push(x, y, z);
    colour.set(hex);
    colours.push(Math.round(colour.r * 255), Math.round(colour.g * 255), Math.round(colour.b * 255));
    return positions.length / 3 - 1;
  }
  function finish() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    g.setAttribute("color", new T.Uint8BufferAttribute(colours, 3, true));
    g.setIndex(indices);
    g.computeVertexNormals();
    g.setAttribute("normal", new T.Int8BufferAttribute(Int8Array.from(g.attributes.normal.array, n => Math.round(127 * n)), 3, true));
    return g;
  }
  return { vertex, indices, finish };
}

// Each crown and stone has a closed core so it also silhouettes properly at night.
export function roadsideProp(bush) {
  const { vertex, indices, finish } = colouredMesh();
  const mound = (x, z, rx, rz, height, seed) => {
    const sides = bush ? 7 : 5, rings = [];
    for (const [level, radius, y] of [[0, .88, -.08], [1, 1, height * .38], [2, bush ? .43 : .71, height]]) {
      rings.push(Array.from({ length: sides }, (_, i) => {
        const a = i * 2 * Math.PI / sides + seed, k = radius * (1 + .14 * Math.sin(i * 4 + seed));
        const shades = bush ? ["#354d38", "#597a46", "#869958"] : ["#595652", "#8b837b", "#b9ad98"];
        return vertex(x + Math.cos(a) * rx * k + .09 * level, y + .08 * Math.sin(a * 2), z + Math.sin(a) * rz * k, shades[level]);
      }));
    }
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      for (let r = 0; r < 2; r++) indices.push(rings[r][i], rings[r+1][i], rings[r+1][j], rings[r][i], rings[r+1][j], rings[r][j]);
      if (i > 0 && i < sides - 1) indices.push(rings[2][0], rings[2][j], rings[2][i]);
    }
  };
  if (bush) {
    mound(-.62, .12, .83, .69, .95, .6);
    mound(.05, -.24, .84, .72, 1.32, 1.8);
    mound(.67, .22, .68, .65, .81, 2.4);
    for (let i = 0; i < 24; i++) {
      const a = i * 2.4, x = Math.cos(a), z = Math.sin(a), h = .6 + .35 * Math.sin(i * 1.5);
      const base = vertex(x * .78, h, z * .62, "#496341"), tip = vertex(x * 1.42, h + .47, z * 1.01, "#9ba861");
      const left = vertex(x * 1.1 - z * .16, h + .29, z * .8 + x * .16, "#789852");
      const right = vertex(x * 1.1 + z * .16, h + .12, z * .8 - x * .16, "#59804d");
      indices.push(base, left, tip, base, tip, right);
    }
  } else {
    mound(-.19, 0, 1.31, .83, .92, .22);
    mound(.9, .29, .67, .47, .39, 1.1);
  }
  return finish();
}

export function beaconSkerry(rim, depth) {
  const { vertex, indices, finish } = colouredMesh();
  const rings = [[1.45, -depth - .2, "#484d49"], [1.32, -depth + .4, "#646863"], [1.13, -.9, "#958976"], [1, 0, "#82905f"]]
    .map(([scale, y, colour]) => rim.map(([x, z]) => vertex(x * scale, y, z * scale, colour)));
  for (let i = 0; i < rim.length; i++) {
    const j = (i + 1) % rim.length;
    for (let r = 0; r < 3; r++) indices.push(rings[r][i], rings[r+1][i], rings[r+1][j], rings[r][i], rings[r+1][j], rings[r][j]);
    if (i > 0 && i < rim.length - 1) indices.push(rings[3][0], rings[3][j], rings[3][i]);
  }
  return finish();
}

// Cupped poppies in the fields, ivory daisies on the wooded ridge. A clump
// shares one centre vertex per flower and is bounded to fit the narrow verge.
export function vergeFlowers(poppies) {
  const { vertex, indices, finish } = colouredMesh();
  const petals = poppies ? ["#e07a3f", "#f2b84b", "#c8553d"] : ["#fff1ca", "#d1b6e3", "#f7e0ab"];
  for (let stem = 0; stem < 9; stem++) {
    const angle = stem * 2.4, radius = .25 * Math.sqrt(stem);
    const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius * .69;
    const h = .33 + .21 * (1 + Math.sin(stem * 1.82)), dx = .08 * Math.sin(angle), dz = .08 * Math.cos(angle);
    const root = vertex(x - .023, 0, z, "#637952"), heel = vertex(x + .023, 0, z, "#758951");
    const bud = vertex(x + dx, h, z + dz, "#b98b42");
    indices.push(root, heel, bud);
    for (const side of [-1, 1]) {
      const tip = vertex(x + side * .23, h * .64, z + dz * 2, "#98a55f");
      const fold = vertex(x + side * .07, h * .38, z + .075, "#72844f");
      indices.push(root, fold, tip);
    }
    const n = poppies ? 4 : 6, r = poppies ? .18 : .155;
    for (let petal = 0; petal < n; petal++) {
      const a = angle + petal * Math.PI * 2 / n, colour = petals[stem % 3];
      const rim = (turn, len, lift) => vertex(x + dx + len * Math.cos(a + turn), h + lift, z + dz + len * Math.sin(a + turn), colour);
      const left = rim(-.42, r * .86, .036), end = rim(0, r, poppies ? .095 : .04), right = rim(.42, r * .86, .045);
      indices.push(bud, right, end, bud, end, left);
    }
  }
  return finish();
}

// A broken reef, visible from the coast road. Each rock has a dark wet foot,
// a weathered upper face, and a few short arcs of foam on the seaward side.
// side: which side of the road the sea is on (-1 left, 1 right).
export function shoreReef(road, start, end, depth, wet, side = -1) {
  const { vertex, indices, finish } = colouredMesh();
  for (let i = 0, s = start + 33; s < end - 10; s += 39, i++) {
    const centre = road.point(s, side * (31 + 11 * Math.sin(i * 2.3)));
    for (let k = 0; k < 4; k++) {
      const x = centre.x + side * Math.sin(k * 2.2 + i) * k * 2.8, z = centre.z + k * 2.5;
      const r = (k ? 1.4 : 3.1) * (1 + .24 * Math.sin(i)), height = r * (.55 + .18 * Math.cos(i + k));
      const point = (j, scale) => {
        const a = j * Math.PI / 4 + .28 * Math.sin(i + k), radius = r * scale * (1 + .14 * Math.sin(3 * a + i));
        return [x + Math.cos(a) * radius * 1.4, z + Math.sin(a) * radius];
      };
      if (!wet(x, z) || !Array.from({ length: 8 }, (_, j) => point(j, 1.55)).every(([px, pz]) => wet(px, pz))) continue;
      const ring = (scale, y, colour) => Array.from({ length: 8 }, (_, j) => {
        const [px, pz] = point(j, scale);
        return vertex(px, y + (y > -depth + .2 ? Math.sin(j * 1.8 + k) * height * .12 : 0), pz, colour);
      });
      const base = ring(1, -depth - .1, "#485757"), seam = ring(.87, -depth + height * .48, "#827c68");
      const cap = ring(.52, -depth + height, "#a9a38e");
      for (let j = 0; j < 8; j++) {
        const next = (j + 1) % 8;
        for (const [lo, hi] of [[base, seam], [seam, cap]]) indices.push(lo[j], hi[j], hi[next], lo[j], hi[next], lo[next]);
        if (j > 0 && j < 7) indices.push(cap[0], cap[next], cap[j]);
      }
      // Taper both ends of the wash into the water, leaving a break between crests.
      for (const from of [1.8, 4.1]) {
        let previous;
        for (let step = 0; step <= 5; step++) {
          const j = from + step * .33, swell = .09 * Math.sin(Math.PI * step / 5);
          const pair = [-1, 1].map(edge => {
            const [px, pz] = point(j, 1.13 + .025 * Math.cos(j * 2) + edge * swell);
            return vertex(px, -depth + .045, pz, edge < 0 ? "#a6d9d0" : "#d8ece6");
          });
          if (previous) indices.push(previous[0], pair[1], previous[1], previous[0], pair[0], pair[1]);
          previous = pair;
        }
      }
    }
  }
  return finish();
}

// Only under the autumn avenue: fallen leaves. A single opaque mesh sits on the narrow
// gravel shoulders, above the verge and outside the painted lane.
export function fallenBlossom(road, trees) {
  const { vertex, indices, finish } = colouredMesh();
  let seed = 837;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (const { s, side } of trees) for (let i = 0; i < 46; i++) {
    const q = road.point(s + (rnd() - rnd()) * 9, side * (4.02 + rnd() * 1.45));
    const a = rnd() * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a), r = .035 + rnd() * .045;
    const color = rnd() < .62 ? "#c8642e" : "#e0a03a";
    const base = vertex(q.x - r * dx, .065, q.z - r * dz, color);
    for (const [along, across] of [[.15, .55], [1, .13], [.32, -.61]]) {
      vertex(q.x + r * (along * dx - across * dz), .069, q.z + r * (along * dz + across * dx), color);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return finish();
}



export function vergeGap(routes) {
  const grid=new Map(), key=(i,j)=>i*100003+j;
  for(const [path,width] of routes){
    for(let start=0;start<=path.n;start+=32){
      const end=Math.min(start+32,path.n+1),mid=(start+end)>>1;
      const x=path.x[mid],z=path.z[mid],r=width+5+16*path.step;
      const run={path,width,start,end};
      for(let i=Math.floor((x-r)/16);i<=Math.floor((x+r)/16);i++)
        for(let j=Math.floor((z-r)/16);j<=Math.floor((z+r)/16);j++){
          const k=key(i,j);
          if(!grid.has(k))grid.set(k,[]);
          grid.get(k).push(run);
        }
    }
  }
  return (x,z)=>{
    const runs=grid.get(key(Math.floor(x/16),Math.floor(z/16)));
    if(!runs)return Infinity;
    let gap=Infinity;
    for(const {path,width,start,end} of runs){
      let d=Infinity;
      for(let i=start;i<end;i++)d=Math.min(d,(path.x[i]-x)**2+(path.z[i]-z)**2);
      gap=Math.min(gap,Math.sqrt(d)-width);
    }
    return gap;
  };
}


export function bladeField(world,stand,placed,wind,windStrength) {
  const step=1.6, radius=25, extent=Math.ceil(radius/step)+2, slots=(extent*2+1)**2;
  const anchors=new Set(), key=(i,j)=>i*100003+j;
  const noise=(i,j,k)=>{const n=Math.sin(i*97.67+j*313.4+k*81.72)*41782.84;return n-Math.floor(n);};
  const positions=[],colours=[], tint=new T.Color(), transform=new T.Matrix4();
  for(let i=0;i<18;i++){
    const a=i*2.4, dx=Math.sin(a), dz=Math.cos(a);
    const r=.46*noise(i,1,2)**1.6, x=r*dx, z=r*dz, h=.09+.17*noise(i,4,2);
    positions.push(x-.026*dz,0,z+.026*dx,x+.026*dz,0,z-.026*dx,x+.12*dx,h,z+.12*dz);
    tint.setHex([0xcbb46b,0xa9b572,0x809553,0xcbbe7d][i%4]);
    for(const k of [.38,.43,1])colours.push(k*tint.r,k*tint.g,k*tint.b);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colours,3));
  geometry.computeVertexNormals();
  const range={value:radius}, strength={value:1};
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{bladeClock:wind,bladeRadius:range,bladeWind:strength});
    shader.vertexShader="uniform float bladeClock,bladeRadius,bladeWind;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
      vec2 root=instanceMatrix[3].xz;
      float fade=1.-smoothstep(bladeRadius*.62,bladeRadius,distance(root,cameraPosition.xz));
      float ripple=sin(dot(root,vec2(.66,.41))+bladeClock*2.34)+.35*sin(bladeClock*4.+root.y*1.38);
      vec3 transformed=position;
      transformed.x+=.74*bladeWind*ripple*position.y*position.y;
      transformed*=fade;
    `);
  };
  const mesh=new T.InstancedMesh(geometry,material,slots);
  mesh.name="Dune grass";mesh.frustumCulled=false;mesh.receiveShadow=true;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0;world.add(mesh);


  const index=new Int32Array(slots).fill(-1), cell=new Int32Array(slots);
  let ci=Infinity,cj=Infinity,low=false,seen=0,half=0;
  function plant(i,j) {
    const side=2*half+1, slot=((i%side+side)%side)*side+(j%side+side)%side;
    const x=step*(i+.76*(noise(i,j,1)-.5)), z=step*(j+.76*(noise(i,j,2)-.5));
    const seed={thick:anchors.has(key(i,j))}, y=stand(x,z,seed);
    let n=index[slot];
    if(y===null){
      if(n<0)return;
      const last=--mesh.count;
      if(n!==last){
        mesh.instanceMatrix.array.copyWithin(n*16,last*16,last*16+16);
        cell[n]=cell[last];index[cell[n]]=n;
      }
      index[slot]=-1;
      return;
    }
    if(n<0){n=mesh.count++;index[slot]=n;cell[n]=slot;}
    const scale=(seed.thick?1.22:.67)+noise(i,j,3)*.44;
    transform.makeScale(scale,scale,scale).setPosition(x,y+.013,z);
    mesh.setMatrixAt(n,transform);
  }
  return (x,z,tier,still)=>{
    const a=Math.round(x/step),b=Math.round(z/step);
    strength.value=still?0:Math.min(1.8,windStrength());

    while(seen<placed.length){
      const {name,M}=placed[seen++];
      if(!/^(Fence|Rock|LampPost|Barrier|House|Barn)$/.test(name))continue;
      const u=Math.round(M.elements[12]/step),v=Math.round(M.elements[14]/step);
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)anchors.add(key(u+i,v+j));
    }
    if(a===ci && b===cj && low===(tier===0))return;
    if(low!==(tier===0) || !half){
      low=tier===0;range.value=low?15:radius;
      geometry.setDrawRange(0,low?27:54);
      half=Math.ceil(range.value/step+.5);
      index.fill(-1);mesh.count=0;ci=cj=Infinity;
    }
    for(let i=a-half;i<=a+half;i++){
      if(Math.abs(i-ci)>half){
        for(let j=b-half;j<=b+half;j++)plant(i,j);
      }else if(b!==cj){
        const lo=b>cj?Math.max(b-half,cj+half+1):b-half;
        const hi=b<cj?Math.min(b+half,cj-half-1):b+half;
        for(let j=lo;j<=hi;j++)plant(i,j);
      }
    }
    ci=a;cj=b;mesh.instanceMatrix.needsUpdate=true;
  };
}

export function createIcePond(world, scene, x, z, reflectors) {
  const pool = new T.Group(), level = .065, tau = 2*Math.PI;
  pool.name = "Orchard ice";
  pool.position.set(x,level,z);
  const surface = new T.BufferGeometry(), points=[], uv=[], faces=[];
  function bank(t,r,y=0) {
    const scale = r*(1+.082*Math.sin(3*t)+.041*Math.sin(7*t+.65));
    return [5.45*scale*Math.cos(t),y,3.75*scale*Math.sin(t)];
  }
  const rings = [[0,0],[.85,0],[.94,.027],[.99,.093],[1.03,-.057]];
  for(let j=0;j<rings.length;j++)for(let i=0;i<80;i++){
    const [r,y]=rings[j], t=i*tau/80, a=j*80+i, b=j*80+(i+1)%80;
    points.push(...bank(t,r,y));uv.push(r*Math.cos(t),r*Math.sin(t));
    if(j)faces.push(a-80,b,a,b-80,b,a-80);
  }
  surface.setAttribute("position",new T.Float32BufferAttribute(points,3));
  surface.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  surface.setIndex(faces);
  const uniforms = { night:{value:0}, thaw:{value:0}, reflected:{value:0},
    reflection:{value:null}, mirrorVP:{value:new T.Matrix4()} };
  const ice = new T.Mesh(surface,new T.ShaderMaterial({
    uniforms, vertexShader:`
      uniform mat4 mirrorVP;
      varying vec2 shore; varying vec3 local,eye; varying vec4 projected;
      void main(){
        vec4 w=modelMatrix*vec4(position,1.);
        shore=uv; local=position; eye=cameraPosition-w.xyz;
        projected=mirrorVP*w;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:`
      uniform sampler2D reflection;
      uniform float night, thaw, reflected;
      varying vec2 shore; varying vec3 local,eye; varying vec4 projected;
      vec2 hash(vec2 p){
        vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.xx+a.yz)*a.zy);
      }

      float fracture(vec2 p){
        vec2 f=fract(p), cell=floor(p);
        float d1=8.,d2=8.;
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
          vec2 q=vec2(float(x),float(y));
          vec2 v=q+.16+.68*hash(cell+q)-f;
          float r=dot(v,v);
          d2=min(d2,max(d1,r)); d1=min(d1,r);
        }
        return 1.-smoothstep(.001,.008+min(.043,fwidth(d2-d1)),d2-d1);
      }
      void main(){
        vec3 dir=normalize(eye);
        vec2 p=local.xz;
        float grain=hash(floor(p*74.)).x;
        float radius=length(shore)+.009*sin(17.*p.x+4.*sin(p.y*6.))+.027*(grain-.5);
        float wet=thaw*smoothstep(.66,.85,radius)*(1.-smoothstep(.91,.99,radius));
        float frost=smoothstep(.81,.985,radius)*(1.-wet);
        vec2 below=p-dir.xz*.059/max(.24,dir.y);
        float line=fracture(below*.54+.012*sin(below.yx*9.));
        float light=.86+.055*sin(p.x*2.+p.y*4.)+.09*grain;
        vec3 col=mix(vec3(.26,.56,.55),vec3(.042,.157,.172),night)*light;
        col+=line*(.05+.10*smoothstep(.22,.95,radius))*(1.-night*.6);
        col=mix(col,vec3(.026,.09,.097),wet);
        col=mix(col,mix(vec3(.83,.9,.93),vec3(.215,.33,.42),night),frost);
        if(reflected>.0 && projected.w>0.){
          vec2 q=.5+.5*projected.xy/projected.w;
          vec2 d=vec2(.005,.009);
          vec3 glow=(texture2D(reflection,q-d).rgb+texture2D(reflection,q+d).rgb+
            texture2D(reflection,q+vec2(d.x,-d.y)).rgb+texture2D(reflection,q-vec2(d.x,-d.y)).rgb)*.25;
          col=mix(col,glow,(.14+.29*pow(1.-abs(dir.y),3.))*(1.-frost));
        }
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  ice.name="Frosted rim";pool.add(ice);
  function piece(list,g,color,px,py,pz){
    const part=g.index?g.toNonIndexed():g;
    part.deleteAttribute("uv");part.translate(px,py,pz);
    const rgb=new T.Color(color), values=new Float32Array(part.attributes.position.count*3);
    for(let i=0;i<values.length;i+=3)rgb.toArray(values,i);
    part.setAttribute("color",new T.BufferAttribute(values,3));list.push(part);
  }
  const reeds=[],parts=[],mat=new T.MeshLambertMaterial({vertexColors:true});
  for(const t of [.23,.56,1.9,2.16,3.56,4.8,5.48])for(let j=0;j<8;j++){
    const [u,,v]=bank(t+.037*j,.88+.071*Math.sin(j*7+t));
    const h=.36+.39*Math.abs(Math.sin(j*1.43+t)), lean=.13*Math.sin(t+j);
    piece(reeds,new T.CylinderGeometry(.012,.024,h,4).rotateZ(lean),j%2?0xa07b44:0xc1a56c,u,h/2,v);
    if(j%3===1)piece(reeds,new T.CylinderGeometry(.037,.045,.16,5).rotateZ(lean),0x734630,u-h*lean,h,v);
  }
  pool.add(new T.Mesh(mergeGeometries(reeds),mat));
  const oval=(a,b,c)=>new T.SphereGeometry(1,10,7).scale(a,b,c);
  piece(parts,oval(.215,.193,.35),0xe6dabc,0,.255,0);
  piece(parts,oval(.158,.161,.161),0x225668,0,.51,.205);
  piece(parts,oval(.095,.038,.136),0xf2a53a,0,.474,.375);
  piece(parts,oval(.135,.051,.135),0xf2dfb5,0,.405,.182);
  for(const side of [-1,1]){
    piece(parts,oval(.026,.026,.026),0x1f2125,side*.119,.554,.299);
    piece(parts,oval(.076,.118,.243),0x755b4e,side*.165,.27,-.058);
    piece(parts,new T.BoxGeometry(.108,.046,.16),0xe69731,side*.087,.028,.046);
  }
  const birds=new T.InstancedMesh(mergeGeometries(parts),mat,3), pose=new T.Object3D();
  birds.name="Teal";birds.frustumCulled=false;pool.add(birds);

  const mirror=new T.PerspectiveCamera(), layer=7, focus=new T.Vector3();
  const bounds=new T.Sphere(pool.position,6.3), frustum=new T.Frustum(), matrix=new T.Matrix4();
  mirror.layers.set(layer);
  for(const obj of reflectors) obj?.layers.enable(layer);
  world.getObjectByName("House")?.traverse(o=>{
    if(o.material?.name==="Wall" || o.material?.name==="Roof")o.layers.enable(layer);
  });
  let target=null, age=0, frozen=false;
  function reflect(renderer,camera,enabled) {
    uniforms.reflected.value=0;
    if(!enabled || !pool.visible || camera.position.distanceToSquared(pool.position)>60*60 || camera.position.y<=level)return;
    camera.updateMatrixWorld();
    if(!frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)).intersectsSphere(bounds))return;
    if(!target){
      target=new T.WebGLRenderTarget(192,128);
      uniforms.reflection.value=target.texture;
    }
    mirror.position.copy(camera.position);mirror.position.y=2*level-camera.position.y;
    camera.getWorldDirection(focus);focus.y*=-1;focus.add(mirror.position);
    mirror.up.set(0,1,0).applyQuaternion(camera.quaternion);mirror.up.y*=-1;
    mirror.lookAt(focus);mirror.updateMatrixWorld();
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    uniforms.mirrorVP.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    const previous=renderer.getRenderTarget(), auto=renderer.shadowMap.autoUpdate;
    try{
      renderer.shadowMap.autoUpdate=false;
      renderer.setRenderTarget(target);renderer.render(scene,mirror);
      uniforms.reflected.value=1;
    }finally{renderer.setRenderTarget(previous);renderer.shadowMap.autoUpdate=auto;}
  }
  const ease=T.MathUtils.smoothstep;
  function step(dt,car,still,winter){
    pool.visible=winter && (car.x-x)**2+(car.z-z)**2<145*145;
    const night=car.mix>.52;
    if(night!==frozen){age=0;frozen=night;}
    if(!pool.visible)return;
    uniforms.night.value=car.mix;
    uniforms.thaw.value=1-ease(Math.abs(car.clock-.25),.035,.22);
    if(!still && (car.x-x)**2+(car.z-z)**2<46*46)age=Math.min(12,age+dt);
    for(let i=0;i<3;i++){
      const t=still?12:Math.max(0,age-i*.74);
      const walk=Math.min(3,t), glide=Math.max(0,Math.min(.5,t-3));
      const brake=Math.max(0,Math.min(1.17/3.1,t-3.5));

      const distance=.68*walk+glide*(1.48-.31*glide)+brake*(1.17-1.55*brake);
      const slip=ease(t,3,3.19)-ease(t,3.54,3.97), sit=ease(t,4.18,4.85);
      const stride=Math.sin(t*11)*ease(t,0,.24)*(1-ease(t,2.77,3));
      pose.position.set(-2.32+distance-.58*i,.028+.029*Math.abs(stride)-sit*.078,
        (i-1)*1.03+.16*Math.sin(walk*1.3+i)+slip*.11);
      pose.rotation.set(-.29*slip+.12*sit,Math.PI/2+.2*Math.cos(walk*1.5+i)+slip*.43-.36*sit,
        .128*stride+.27*slip*(i===1?-1:1),"YXZ");
      pose.scale.setScalar(i===0?1.12:.89);pose.updateMatrix();birds.setMatrixAt(i,pose.matrix);
    }
    birds.instanceMatrix.needsUpdate=true;
  }
  pool.visible=false;world.add(pool);
  return {step,reflect};
}


export function snowSurface(full){
  const frost={value:0}, cover={value:0}, origin={value:new T.Vector2()}, applied=new Set();
  const size=256, pixels=full && new Uint8Array(size*size);
  const tracks=full && new T.DataTexture(pixels,size,size,T.RedFormat);
  if(tracks){tracks.magFilter=T.LinearFilter;tracks.needsUpdate=true;}
  // thin: grass blades face every way, so frost covers them whole and snow leaves them be.
  function coat(material,field=false,ice=false,thin=false){
    if(!material || applied.has(material) || (!full && !ice))return;
    applied.add(material);
    const before=material.onBeforeCompile, key=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>key+":snow:"+full+":"+field+":"+ice+":"+thin;
    material.onBeforeCompile=function(shader,renderer){
      before.call(this,shader,renderer);
      Object.assign(shader.uniforms,{dawnTint:frost,snowDepth:cover,printAt:origin,printMap:{value:tracks}});
      const deep=full && !thin, prints=deep && field;
      const shared=`
        uniform float dawnTint,snowDepth;
        varying vec3 vWinter;
        ${prints?`uniform sampler2D printMap;uniform vec2 printAt;
        float imprint(vec2 p){
          vec2 uv=(p-printAt)/24.+.5;
          return max(abs(uv.x-.5),abs(uv.y-.5))<.5?texture2D(printMap,uv).r:0.;
        }`:""}`;
      shader.vertexShader=shared+"\n"+shader.vertexShader.replace("#include <project_vertex>",`
        vec4 basePos=vec4(transformed,1.);
        vec3 topNormal=normal;
        #ifdef USE_INSTANCING
          basePos=instanceMatrix*basePos;
          topNormal=mat3(instanceMatrix)*topNormal;
        #endif
        vec3 surfacePoint=(modelMatrix*basePos).xyz;
        float facingUp=${thin?"1.":"smoothstep(.12,.87,normalize(mat3(modelMatrix)*topNormal).y)"};
        vWinter=vec3(surfacePoint.xz,facingUp);
        #include <project_vertex>
        ${deep?`
          float cap=snowDepth*facingUp*${field?".029":".065"};
          ${prints?"cap*=1.-.76*imprint(surfacePoint.xz);":""}
          mvPosition.xyz+=viewMatrix[1].xyz*cap;
          gl_Position=projectionMatrix*mvPosition;`:""}`);
      shader.fragmentShader=shared+"\n"+shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        ${ice?"diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.738,.807,.863),dawnTint*vWinter.z);":""}
        ${deep?`if(snowDepth>0.){
          vec2 q=vWinter.xy;
          float patchiness=.45+.17*sin(q.x*.81+sin(q.y*1.9))+.19*cos(q.y*1.36+q.x*.27)+.065*sin(q.x*4.+q.y*3.7);
          float coating=smoothstep(patchiness-.14,patchiness+.13,snowDepth)*vWinter.z;
          float dent=${prints?"imprint(q)":"0."};
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.855,.888,.913),coating*.60*(1.-.76*dent));
        }`:""}`);
    };
    material.needsUpdate=true;
  }
  const last=[new T.Vector2(Infinity,0),new T.Vector2(Infinity,0),new T.Vector2(Infinity,0)];
  function clear(){
    if(!tracks)return;
    pixels.fill(0);tracks.needsUpdate=true;
    for(const p of last)p.x=Infinity;
  }
  function mark(x,z,yaw,who){
    if(!tracks || cover.value<.55)return;
    const car=who===2, p=last[who], len=Math.hypot(p.x-x,p.y-z);
    if(len<(car ? .18:.42))return;
    const mid=origin.value;
    if(Math.max(Math.abs(mid.x-x),Math.abs(mid.y-z))>10){

      const dx=Math.round((x-mid.x)*size/24), dz=Math.round((z-mid.y)*size/24);
      if(Math.max(Math.abs(dx),Math.abs(dz))>=size)clear();
      else{
        const offset=dx+dz*size;
        if(offset>=0)pixels.copyWithin(0,offset);else pixels.copyWithin(-offset,0);
        for(let j=0;j<size;j++){
          if(j+dz<0 || j+dz>=size)pixels.fill(0,j*size,(j+1)*size);
          else if(dx>0)pixels.fill(0,(j+1)*size-dx,(j+1)*size);
          else pixels.fill(0,j*size,j*size-dx);
        }
      }
      mid.x+=dx*24/size;mid.y+=dz*24/size;
    }
    const count=car && len<3 ? Math.ceil(len/.12) : 1;
    const c=Math.cos(yaw),s=Math.sin(yaw);
    for(let n=0;n<count;n++){
      const u=x+(n?(p.x-x)*n/count:0),v=z+(n?(p.y-z)*n/count:0);
      for(let side=-1;side<=1;side+=2){
        const a=(u-mid.x+c*side*(car ? .77:.13)-s*(side+1)*.11)*size/24+128;
        const b=(v-mid.y-s*side*(car ? .77:.13)-c*(side+1)*.11)*size/24+128;
        for(let j=Math.floor(b)-2;j<=b+2;j++)for(let i=Math.floor(a)-2;i<=a+2;i++){
          const dx=i+.5-a,dz=j+.5-b, d=(dx*c-dz*s)**2+.42*(dx*s+dz*c)**2;
          if(d<2)pixels[j*size+i]=Math.max(pixels[j*size+i],Math.min(255,(2-d)*190));
        }
      }
    }
    p.set(x,z);tracks.needsUpdate=true;
  }
  function paint(clock,amount,active){
    const hour=clock>.95?clock-1:clock;
    frost.value=active ? Math.round(100*(full ? .35:.15)*T.MathUtils.smoothstep(hour,-.009,0)*(1-T.MathUtils.smoothstep(hour,0,1/24)))/100 : 0;
    const depth=full?Math.round(amount*96)/96:0;
    if(cover.value && !depth)clear();
    cover.value=depth;
  }
  return {frost,cover,coat,paint,mark,clear};
}

export function winterTrees(){
  const tree=new T.Group(), wood=new T.MeshLambertMaterial({color:0x74503c});
  const segments=[];
  function twig(x,y,z,h,r,t,roll,turn){
    const g=new T.CylinderGeometry(t,r,h,6);
    g.translate(0,h/2,0).rotateZ(roll).rotateY(turn).translate(x,y,z);
    segments.push(g);
  }
  twig(0,0,0,4.9,.27,.085,0,0);
  for(let i=0;i<5;i++)twig(0,1.8+i*.55,0,2.75-i*.21,.12,.025,.99-i*.10,i*2.39);
  tree.add(new T.Mesh(mergeGeometries(segments),wood));
  return tree;
}


export function breathCloud(world){
  const g=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(24),3);
  const life=new T.BufferAttribute(new Float32Array(8).fill(1),1);
  g.setAttribute("position",pos);g.setAttribute("age",life);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`attribute float age;varying float fade;
      void main(){
        vec3 p=position;p.y+=age*.15;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        gl_PointSize=(36.+age*82.)/max(1.,gl_Position.w);
        fade=.28*sin(age*3.14159);
      }`,
    fragmentShader:`varying float fade;
      void main(){gl_FragColor=vec4(.9,.96,1.,fade*(1.-smoothstep(.04,.49,distance(gl_PointCoord,vec2(.5)))));}`
  });
  const mist=new T.Points(g,mat),v=new T.Vector3();
  mist.frustumCulled=false;mist.name="Cold breath";world.add(mist);
  let next=0;
  const timers=[.2,1.48,.8,1.33,1.86];
  return (dt,on,people,lone,pack)=>{
    mist.visible=!!on;
    if(!on){life.array.fill(1);return;}
    for(let i=0;i<8;i++)life.array[i]=Math.min(1,life.array[i]+dt);
    for(let i=0;i<3+pack.length;i++){
      if((timers[i]-=dt)>0)continue;
      timers[i]+=i===0?3.8:i===1?3.27:2;
      if(i<2)people[i].head.localToWorld(v.set(0,.045,.18));
      else (i===2?lone:pack[i-3].rig).neck.localToWorld(v.set(0,0,.27));
      pos.setXYZ(next,v.x,v.y,v.z);life.setX(next,0);next=(next+1)%8;
    }
    pos.needsUpdate=life.needsUpdate=true;
  };
}


export function packedSnow(recipe){
  const sizes={two:[.44,.31],three:[.42,.34,.255],chubby:[.54,.36,.26],tiny:[.26,.20,.15]};
  const radii=sizes[recipe.body]||sizes.three, r=radii.at(-1), k=r/.255;
  const root=new T.Group(), mat=new T.MeshLambertMaterial({vertexColors:true});
  root.name="Snow skipper";
  const white=0xe0f1ee,ink=0x242732,bark=0x684637,red=0xed712f,gold=0xebad3b;
  const segments=[];
  function put(g,x,y,z,c,rz=0,rx=0){
    g.rotateZ(rz).rotateX(rx).translate(x,y,z);g.deleteAttribute("uv");
    const col=new T.Color(c), array=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<array.length;i+=3)col.toArray(array,i);
    g.setAttribute("color",new T.BufferAttribute(array,3));segments.push(g);
  }
  const dot=(x,y,z,a,c,b=a,d=a)=>put(new T.SphereGeometry(1,9,6).scale(a,b,d),x,y,z,c);
  function stick(a,b,w,c,tip=w){
    const p=new T.Vector3(...a),q=new T.Vector3(...b),direction=q.clone().sub(p);
    const g=new T.CylinderGeometry(tip,w,direction.length(),7);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize()));
    p.lerp(q,.5);put(g,p.x,p.y,p.z,c);
  }
  function merge(name){
    if(!segments.length)return null;
    const m=new T.Mesh(mergeGeometries(segments),mat);
    segments.length=0;
    m.name=name;m.castShadow=m.receiveShadow=true;root.add(m);return m;
  }
  function ball(rad){
    const g=new T.SphereGeometry(rad,20,14), p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const bump=1+.024*Math.sin(18*x+6*y)*Math.cos(20*z-7*y)+.012*Math.sin(33*y+13*z);
      p.setXYZ(i,x*bump,y*bump,z*bump);
    }
    g.computeVertexNormals();put(g,0,0,0,white);
  }
  const base=radii[0],torso=radii.at(-2),chest=radii.length===2?base:2*base+torso-.025;
  const top=chest+torso+r-.025;
  ball(base);const bottom=merge("Roll");
  if(radii.length===3)ball(torso);
  const middle=merge("Waist");
  ball(r);
  const eye=recipe.eyes,button={"buttons-red":red,"buttons-blue":0x396ea0,"buttons-gold":gold};
  for(const side of [-1,1]){
    if(eye==="happy"){
      for(let j=-2;j<=2;j++)dot((side*.39+j*.072)*r,(.24-.023*j*j)*r,.9*r,r*.055,bark);
    }else{
      const color=button[eye]|| (eye==="coal"?0x191921:0x56565d);
      dot(side*r*.39,r*.21,r*.893,r*(button[eye]? .155:.113),color);
      if(button[eye])for(const off of [-.04,.04])dot(r*(side*.39+off),.215*r,1.04*r,.023*r,ink);
    }
  }
  const n=recipe.nose;
  if(n==="button")dot(0,-.04*r,r,.146*r,red);
  else if(n==="pinecone"){
    for(let j=0;j<4;j++)dot(0,-r*.04,(1+.135*j)*r,r*(.19-j*.026),j%2?bark:0x875837);
  }else{
    const len=n==="carrot-short"? .46:n==="carrot-bent"? .58:.98;
    stick([0,0,.92*r],[0,.035*r,(1+len)*r],.17*r,0xf48d34,n==="carrot-bent"? .078*r:.014*r);
    if(n==="carrot-bent")stick([0,.035*r,1.58*r],[.21*r,.18*r,1.89*r],r*.08,0xdf7028,.01*r);
  }
  const count=recipe.mouth==="o"?10:recipe.mouth==="grin"?13:7;
  for(let i=0;i<count;i++){
    const a=i/count*6.283,u=2*i/(count-1)-1;
    const x=recipe.mouth==="o"? .145*Math.sin(a):u*.47;
    const y=recipe.mouth==="o"?-.41+.16*Math.cos(a):-.5+.19*u*u;
    dot(x*r,y*r,Math.sqrt(1-x*x-y*y)*r,r*(count===13? .047:.061),count===13?bark:ink);
  }
  const hat=recipe.hat||"none";
  if(hat.startsWith("beanie")){
    const hue={"beanie-red":red,"beanie-mint":0x438485,"beanie-cream":0xffeac7}[hat];
    dot(0,.84*r,0,.91*r,hue,.69*r,.91*r);
    put(new T.TorusGeometry(.81*r,.132*r,6,22),0,.65*r,0,hue,0,Math.PI/2);
    dot(-.15*r,1.56*r,0,.23*r,0xfff3d8);
  }else if(hat==="bucket"||hat==="top"){
    const c=hat==="bucket"?0x567786:ink;
    put(new T.CylinderGeometry(.69*r,.84*r,r,14),0,1.21*r,0,c);
    put(new T.CylinderGeometry(r,r,.09*r,16),0,.73*r,0,c);
    put(new T.CylinderGeometry(.84*r,.87*r,.17*r,16),0,.94*r,0,hat==="top"?red:gold);
  }else if(hat==="flowers"){
    for(let i=0;i<16;i++)dot(.78*r*Math.sin(i*.393),.69*r,.78*r*Math.cos(i*.393),r*.2,[0xf3a6b7,0xffdf8f,0xfff3df][i%3]);
  }
  const head=merge("Lift");
  const extras=recipe.extras||[];
  if(extras.includes("buttons"))for(let i=-1;i<=1;i++)dot(0,torso*.36*i,torso*(i? .94:1),.046*k,ink);
  if(extras.includes("heart"))for(const s of [-1,1])
    put(new T.SphereGeometry(1,9,6).scale(.045*k,.079*k,.037*k),.32*torso+s*.027*k,.37*torso,.88*torso,red,-s*.59);
  if(extras.includes("broom")){
    stick([.55*k,-chest,0],[.84*k,.6*k,0],.025*k,bark);
    put(new T.CylinderGeometry(.048*k,.14*k,.29*k,8),.575*k,-chest+.14*k,0,0xd6a14b);
  }
  if(extras.includes("blossom")){
    stick([-.15*k,.11*k,torso],[-.34*k,.38*k,torso],.012*k,bark);
    for(let i=0;i<5;i++)dot(-(.28+.046*Math.sin(i*2.4))*k,(.26+i*.03)*k,torso,.036*k,0xff91b4);
  }
  const decorations=merge("Pins");
  for(const side of [-1,1]){
    const arm=recipe.arms||"birch";if(arm==="none")break;
    const c=arm==="birch"?0xc9ad8f:bark, end=torso+.44*k;
    stick([side*torso*.77,0,0],[end*side,.29*k,0],.031*k,c,.019*k);
    if(arm==="mittens"){
      dot(end*side,.31*k,0,.092*k,red,.124*k,.068*k);
      dot((end-.078*k)*side,.295*k,.034*k,.046*k,red);
    }else if(arm==="pine"){
      for(let i=0;i<4;i++)stick([(end-i*.081*k)*side,(.29-.04*i)*k,0],[(end+.035*k-i*.081*k)*side,(.44-.04*i)*k,.03*k],.045*k,0x44654a,.004);
    }else for(let j=0;j<(arm==="forked"?2:1);j++)
      stick([(end-.16*k)*side,.21*k,0],[(end-.12*k+.15*k*j)*side,(.39-.36*j)*k,0],.02*k,c,.012*k);
  }
  const arms=merge("Twigs");
  if(recipe.scarf && recipe.scarf!=="none"){
    const c={red,mint:0x258287,"mint-stripe":0x258287,pink:0xed9ab6,bandana:0x934351}[recipe.scarf];
    for(let i=0;i<5;i++)put(new T.TorusGeometry(.78*r,.155*r,6,28),0,i*.025*k,0,i%2&&recipe.scarf==="mint-stripe"?0xfff4dc:c,0,Math.PI/2);
    for(let i=0;i<13;i++){
      const y=torso-.022*k-i*.034*k;
      const z=Math.sqrt(Math.max(.044*k*k,torso*torso-y*y-.01*k*k))+.027*k;
      put(new T.BoxGeometry(.14*k,.048*k,.046*k),.102*k,y-torso,z,recipe.scarf==="mint-stripe"&&i%4===2?0xfff0d1:c);
      if(recipe.scarf==="bandana" && i%3===1)dot(.102*k,y-torso,z+.025*k,.015*k,0xffe9cd);
    }
  }
  const scarf=merge("Knit");
  const ease=T.MathUtils.smoothstep;
  function pose(t){
    const u=ease(t,0,6), lift=ease(t,7,12);
    bottom.scale.setScalar(1);head.scale.setScalar(1);
    bottom.position.set(-1.12*(1-u),base,0);bottom.rotation.z=(1-u)*1.12/base;
    if(middle){middle.position.y=chest;middle.scale.setScalar(ease(t,5,7));}
    head.position.set(.94*(1-lift),r+(top-r)*lift+.13*Math.sin(Math.PI*lift),0);
    if(arms){arms.position.y=chest;arms.scale.setScalar(ease(t,12,15));}
    if(scarf){scarf.position.y=top-r-.03*k;scarf.scale.setScalar(ease(t,15,18));}
    if(decorations){decorations.position.y=chest;decorations.scale.setScalar(ease(t,17,19));}
  }
  pose(20);
  return {root,pose,top,base,dispose(){root.removeFromParent();for(const m of root.children)m.geometry.dispose();mat.dispose();}};
}


