/*
  PEOPLE WHO ARE BUSY. Everyone who sits, serves or cooks. One small body is
  shared by all who are built alike and the vertex shader moves the arms, the
  head and the back: a hundred people cost a handful of draws and no work a frame.
    add({ x, y, z, yaw, slim, style, skin, hair, top, bottomHex, apron, sit, act, tall, room })
    step(t, still, guest, seen, on)   seen(room): could this one be seen from there?
  act: eat, talk, drink, phone, serve, cook, browse, till, groom, greet.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";
import { mergeGeometries } from "../vendor/three-0.186.1/addons/utils/BufferGeometryUtils.js";
import { loft, paint, BODY, head } from "./figures.js";

const PI = Math.PI, W = "#ffffff", ACTS = ["eat", "talk", "drink", "phone", "serve", "cook", "browse", "till", "groom", "greet"];
// What a vertex hangs from, and whose colour it takes (0 its own).
const LEGS = 0, BACK = 1, HEAD = 2, ARM = [3, 5], FORE = [4, 6], CUP = 7, STICKS = 8, PHONE = 9, PAN = 10, APRON = 11, OWN = 0, SKIN = 1, HAIR = 2, TOP = 3, LEG = 4, WEAR = 5;

function body(slim, sit, style) {
  const G = [], k = slim ? .86 : 1, B = BODY[slim ? "slim" : "broad"], o = { sub: 1, seg: 9 }, S = { sub: 1, seg: 7 };
  const put = (g, bone, slot) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute("uv"); const n = g.attributes.position.count, a = new Uint8Array(n * 2); for (let i = 0; i < n; i++) { a[i * 2] = bone; a[i * 2 + 1] = slot; } g.setAttribute("part", new T.BufferAttribute(a, 2)); G.push(g); };
  const bit = (g, hex) => paint(g, hex);
  put(loft(B.slice(0, -1).map(([y, x, z, c]) => [y, x + .006, z + .006, c || 0]), { ...o, hex: W }), BACK, TOP); put(loft([[.42, .08, .06, -.006], [.45, .05, .05, -.004], [.5, .045, .046, 0]], { ...S, hex: W }), BACK, SKIN);
  put(loft([[.05, .14, .1], [-.02, .152, .108], [-.08, .148, .106], [-.115, .08, .06]], { ...o, hex: W }), LEGS, LEG);
  for (const s of [-1, 1]) {
    const x = s * .088;
    if (sit) { put(loft([[.02, .07, .075], [-.02, .082, .088], [-.16, .078, .084], [-.4, .058, .064]], { ...S, hex: W }).rotateX(-PI / 2).translate(x, 0, 0), LEGS, LEG); put(loft([[.04, .05, .055], [-.02, .058, .062], [-.17, .054, .062, -.004], [-.37, .05, .056]], { ...S, hex: W }).translate(x, 0, .4), LEGS, LEG); }
    else put(loft([[-.02, .082, .088], [-.16, .078, .084], [-.4, .058, .064], [-.55, .054, .062, -.004], [-.77, .05, .056]], { ...S, hex: W }).translate(x, 0, 0), LEGS, LEG);
    put(loft([[-.07, .02, .015], [-.055, .04 * k, .034], [.02, .047 * k, .042], [.1, .048 * k, .03, -.006], [.165, .01, .008, -.014]], { ...S, hex: "#2b2522" }).rotateX(PI / 2).translate(...(sit ? [x, -.415, .4] : [x, -.815, 0])), LEGS, OWN);
  }
  for (const i of [0, 1]) {
    put(loft([[.036, .02 * k, .024 * k], [.02, .046 * k, .05 * k], [-.05, .057 * k, .059 * k], [-.305, .05 * k, .051 * k]], { ...S, hex: W }), ARM[i], TOP);
    put(loft([[.03, .042 * k, .044 * k], [-.1, .043 * k, .044 * k], [-.25, .031 * k, .034 * k]], { ...S, hex: W }), FORE[i], TOP); put(bit(new T.IcosahedronGeometry(.04 * k, 1).scale(.55, 1.35, .95).translate(0, -.3, .004), W), FORE[i], SKIN);
  }
  // The head as the shop figures have it: pure red is skin, pure green is hair, the rest keeps its colour.
  { const g = head({ skin: "#ff0000", hair: "#00ff00", style }), c = g.attributes.color, n = c.count, a = new Uint8Array(n * 2); for (let i = 0; i < n; i++) { const r = c.getX(i), q = c.getY(i), red = r > .99 && q < .01, green = q > .99 && r < .01; a[i * 2] = HEAD; a[i * 2 + 1] = red ? SKIN : green ? HAIR : OWN; if (red || green) c.setXYZ(i, 1, 1, 1); else if (r > .5) c.setXYZ(i, .42, .13, .1); } g.setAttribute("part", new T.BufferAttribute(a, 2)); g.scale(k * .5 + .5, 1, 1); G.push(g); }
  // What they may be holding; it is folded away unless they are at it.
  if (sit) {
    put(bit(new T.CylinderGeometry(.034, .026, .1, 9), "#fff6ea"), CUP, OWN); put(bit(new T.CylinderGeometry(.03, .03, .008, 9).translate(0, .048, 0), "#a4673c"), CUP, OWN); put(bit(new T.BoxGeometry(.004, .11, .004).translate(.01, .08, 0), "#d8474c"), CUP, OWN);
    for (const s of [-1, 1]) put(bit(new T.BoxGeometry(.006, .006, .2).rotateX(.5).translate(s * .008, -.03, .07), "#7a4a2e"), STICKS, OWN);
    put(bit(new T.IcosahedronGeometry(.02, 0).translate(0, -.075, .155), "#e8c27a"), STICKS, OWN);
  } else {
    put(bit(new T.BoxGeometry(.02, .02, .3).rotateX(.5).translate(0, -.05, .1), "#3a2c25"), PAN, OWN); put(bit(new T.CylinderGeometry(.05, .035, .03, 9).translate(0, -.13, .23), "#aeb6bb"), PAN, OWN);
    const f = loft([[-.36, .19, .165, 0], [-.05, .185, .15, 0], [.1, .172, .138, 0], [.13, .172, .138, 0]], { ...o, hex: W, open: true, gap: () => 1.75 }).rotateY(PI); put(f, APRON, WEAR);
    put(bit(new T.BoxGeometry(.19, .2, .012).translate(0, .22, slim ? .142 : .137), W), APRON, WEAR); put(bit(new T.BoxGeometry(.05, .024, .008).translate(.06, .28, .15), "#fff6dc"), APRON, OWN);
  }
  put(bit(new T.BoxGeometry(.066, .13, .009).rotateX(-.7), "#23262b"), PHONE, OWN); put(bit(new T.BoxGeometry(.056, .11, .002).rotateX(-.7).translate(0, .005, -.007), "#cfe9ff"), PHONE, OWN);
  const g = mergeGeometries(G); for (const q of G) q.dispose(); return pack(g);
}
// Colours and normals in bytes: 20 a corner where floats took 36.
export function pack(g) {
  const n = g.attributes.normal, c = g.attributes.color, N = new Int8Array(n.count * 4), K = new Uint16Array(c.count * 4);
  for (let i = 0; i < n.count; i++) { N[i * 4] = Math.round(127 * n.getX(i)); N[i * 4 + 1] = Math.round(127 * n.getY(i)); N[i * 4 + 2] = Math.round(127 * n.getZ(i)); K[i * 4] = Math.round(65535 * c.getX(i)); K[i * 4 + 1] = Math.round(65535 * c.getY(i)); K[i * 4 + 2] = Math.round(65535 * c.getZ(i)); K[i * 4 + 3] = 65535; }
  g.setAttribute("normal", new T.BufferAttribute(N, 4, true)); g.setAttribute("color", new T.BufferAttribute(K, 4, true)); return g;
}

const HEADER = `
attribute vec2 part; attribute vec4 iAt; attribute vec4 iDo; attribute vec4 iSkin; attribute vec3 iHair; attribute vec3 iTop; attribute vec3 iLeg; attribute vec4 iWear;
uniform float uTime; uniform vec3 uGuest;
mat3 rX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0., 0.,c,s, 0.,-s,c);}
mat3 rY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s, 0.,1.,0., s,0.,c);}
mat3 rZ(float a){float c=cos(a),s=sin(a);return mat3(c,s,0., -s,c,0., 0.,0.,1.);}
float bump(float t,float a,float b){float x=fract(t);return smoothstep(a,a+.09,x)-smoothstep(b,b+.09,x);}
mat3 lvR; vec3 lvO; float lvS;
void busyPose(){
  float act=iDo.x, ph=iDo.y, q=fract(ph*.137), t=uTime*(.88+.24*q)+ph, hip=iDo.w, u, v;
  vec3 R=vec3(.06,-.5,-1.1), L=vec3(.06,-.5,-1.1); float hy=.22*sin(t*.43), hp=.04*sin(t*.8), turn=.05*sin(t*.5), lean=.02;
  if(act<.5){ u=bump(t/3.7,.2,.46); v=bump(t/11.,.5,.8); R=vec3(mix(.02,-.3,u),mix(-.86,-.97,u),mix(-1.05+.07*sin(t*5.2),-2.38,u)); L=vec3(.02,-.72,-1.2); lean=.1+.05*u; hp=.24-.12*u-.2*v; hy=mix(.05*sin(t),.55*sign(q-.5),v*(1.-u)); }
  else if(act<1.5){ v=.35+.65*bump(t/6.5,.05,.6); R=vec3(.08+.16*v*sin(t*1.7),-.62-.22*v*sin(t*2.1),-1.3-.35*v*sin(t*2.7+1.)); L=vec3(.06+.1*v*sin(t*1.3+2.),-.55-.14*v*sin(t*1.9+1.),-1.15-.22*v*sin(t*2.3)); hy=.42*sin(t*.55)+.12*sin(t*1.3); hp=.05*sin(t*3.1)*v; turn=.1*sin(t*.6); lean=.04+.03*sin(t*.7); }
  else if(act<2.5){ u=bump(t/6.2,.25,.5); R=vec3(mix(.02,-.28,u),mix(-.8,-.95,u),mix(-1.1,-2.3,u)); L=vec3(.05,-.6,-1.25); hp=.06-.2*u; hy=.4*sin(t*.37)*(1.-u); lean=.05-.05*u; }
  else if(act<3.5){ v=bump(t/9.,.62,.86); R=vec3(-.12,-.55,-1.75+.02*sin(t*7.)); L=vec3(-.12,-.5,-1.7); hp=mix(.36,-.02,v); hy=.6*v*sign(q-.5); lean=.05; }
  else if(act<4.5){ u=bump(t/5.2,.1,.4); v=bump(t/5.2,.55,.85); turn=.5*(v-u); R=vec3(.08,-.62-.42*v,-1.05+.45*v+.1*sin(t*3.)); L=vec3(.08,-.62-.42*u,-1.05+.45*u+.1*sin(t*3.4)); hp=.16; hy=-.2*turn; lean=.06+.06*(u+v); }
  else if(act<5.5){ u=bump(t/6.,.45,.58); R=vec3(.02+.13*sin(t*4.4),-.72+.1*cos(t*4.4)-.25*u,-.85-.3*u); L=vec3(.1,-.66-.2*u,-.95-.35*u); hp=.3-.12*u; hy=.18*sin(t*.6); turn=.12*sin(t*.4); lean=.08; }
  else if(act<6.5){ u=bump(t/7.,.12,.44); v=bump(t/7.,.55,.86); R=vec3(.08,mix(-.05,-1.28,u),mix(-.18,-.5,u)); L=vec3(.08,mix(-.04,-.7,v),mix(-.2,-1.5,v)); hy=.35*sin(t*.5)*(1.-u); hp=mix(.0,.32,v)-.05*u; turn=.16*sin(t*.31); }
  else if(act<7.5){ u=bump(t/4.6,.15,.42); v=bump(t/9.2,.7,.92); turn=.22*(u-.4); R=vec3(.12*u,-.6-.3*u+.03*sin(t*8.),-1.02+.4*u); L=vec3(.02,-.62+.03*sin(t*9.+1.),-1.02); hp=.2-.24*v; hy=.12*sin(t*.7); lean=.05; }
  else if(act<8.5){ u=.5+.5*sin(t*.7); R=vec3(-.05,-1.12+.07*sin(t*5.),-.72+.1*sin(t*5.+1.)); L=vec3(-.02,-1.05+.1*u,-.8); hp=.16; hy=.14*sin(t*.6); turn=.12*sin(t*.45); lean=.05; }
  else { R=vec3(-.03,-.42,-1.08+.03*sin(t*.9)); L=vec3(-.03,-.42,-1.08+.03*sin(t*.9)); hy=.4*sin(t*.38)+.1*sin(t*1.1); hp=.03*sin(t*.8); turn=.08*sin(t*.33); }
  // Staff look up when the player comes near.
  if(act>3.5){ vec2 d=uGuest.xz-iAt.xz; float l=length(d), a=atan(d.x,d.y)-iAt.w-turn; a=atan(sin(a),cos(a)); float near=(1.-smoothstep(3.2,5.4,l))*(1.-step(2.4,abs(uGuest.y-iAt.y)))*(1.-smoothstep(1.5,1.9,abs(a))); if(act>5.5&&act<6.5)near*=.3; hy=mix(hy,clamp(a,-1.05,1.05),near); hp=mix(hp,.03,near*.8); if(act>8.5)R=mix(R,vec3(.42+.16*sin(t*8.),-.35,-2.1),near*bump(t/7.,.08,.26)); }
  float w=iSkin.w, bone=part.x; vec3 sho=vec3(w,.372,-.022); lvS=1.; lvR=mat3(1.); lvO=vec3(0.);
  mat3 back=rY(turn)*rX(lean);
  if(bone<.5){}
  else if(bone<1.5||bone>10.5){ lvR=back; if(bone>10.5)lvS=iWear.w; }
  else if(bone<2.5){ lvR=back*rY(hy)*rX(hp); lvO=back*vec3(0.,.45,-.02); }
  else { bool right=bone>4.5; vec3 A=right?R:L; float s=right?1.:-1.; sho.x*=s; mat3 up=back*rZ(s*A.x)*rX(A.y); lvO=back*sho;
    if(bone<3.5||(bone>4.5&&bone<5.5))lvR=up;
    else { mat3 lo=up*rX(A.z); lvO+=up*vec3(0.,-.305,0.); if(bone<6.5)lvR=lo;
      else { lvO+=lo*vec3(0.,-.32,.035); lvR=back; lvS=bone<7.5?float(act>1.5&&act<2.5):bone<8.5?float(act<.5):bone<9.5?float(act>2.5&&act<3.5):float(act>4.5&&act<5.5); } } }
  mat3 whole=rY(iAt.w); lvR=whole*lvR; lvO=whole*lvO*iDo.z+vec3(iAt.x,iAt.y+hip*iDo.z,iAt.z); lvS*=iDo.z;
}
`;

export function createBusyPeople({ group, light, max = 260 }) {
  const kinds = new Map(), all = [], time = { value: 0 }, at = { value: new T.Vector3(1e6, 0, 1e6) }, C = new T.Color(); let dirty = true, last = "";
  const mat = new T.MeshLambertMaterial({ vertexColors: true }); mat.customProgramCacheKey = () => "busy-people";
  mat.onBeforeCompile = (sh) => {
    light(sh); sh.uniforms.uTime = time; sh.uniforms.uGuest = at;
    sh.vertexShader = HEADER + sh.vertexShader.replace("#include <color_vertex>", "#include <color_vertex>\n{ float s=part.y; vColor.rgb*=s<.5?vec3(1.):s<1.5?iSkin.rgb:s<2.5?iHair:s<3.5?iTop:s<4.5?iLeg:iWear.rgb; }")
      .replace("#include <beginnormal_vertex>", "busyPose(); vec3 objectNormal=lvR*normal;").replace("#include <begin_vertex>", "vec3 transformed=lvR*(position*lvS)+lvO;");
  };
  const rgb = (hex) => { C.set(hex); return [C.r, C.g, C.b]; };
  function kindOf(slim, sit, style) {
    const id = `${slim}|${sit}|${style}`; if (kinds.has(id)) return kinds.get(id);
    const g = new T.InstancedBufferGeometry(), b = body(slim, sit, style); for (const n of ["position", "normal", "color", "part"]) g.setAttribute(n, b.attributes[n]);
    const m = new T.Mesh(g, mat); m.name = "Busy people " + (sit ? "seated " : "") + style; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; group.add(m);
    const k = { m, g, who: [], room: 0, a: {} }; kinds.set(id, k); return k;
  }
  return {
    all,
    add(p) {
      const { slim = false, sit = false, act = "talk", tall = 1, skin = "#c08a64", hair = "#1d1715", top = "#e6dccb", bottomHex = "#2f3440", apron = "", room = "" } = p, style = slim ? (p.style === "bob" ? "long" : p.style === "scarf" ? "scarf" : p.style || "long") : "short", i = all.length;
      const one = { room, v: { iAt: [p.x, p.y, p.z, p.yaw], iDo: [ACTS.indexOf(act), i * 2.399 + 1, tall, sit ? .455 / tall : .855], iSkin: [...rgb(skin), slim ? .15 : .18], iHair: rgb(hair), iTop: rgb(top), iLeg: rgb(bottomHex), iWear: [...rgb(apron || "#ffffff"), apron ? 1 : 0] } };
      all.push(one); kindOf(slim, sit, style).who.push(one); dirty = true; return one;
    },
    step(t, still, guest, seen, on) {
      time.value = still ? 3 : t; if (guest) at.value.copy(guest); else at.value.set(1e6, 0, 1e6);
      const rooms = new Map(); for (const p of all) if (!rooms.has(p.room)) rooms.set(p.room, on && seen(p.room)); const key = [...rooms.values()].map(Number).join(""); if (!dirty && key === last) return; last = key; dirty = false;
      for (const k of kinds.values()) {
        if (k.room < k.who.length) { k.room = k.who.length; for (const n of Object.keys(k.who[0].v)) { const size = k.who[0].v[n].length; k.a[n] = new T.InstancedBufferAttribute(new Float32Array(k.room * size), size); k.g.setAttribute(n, k.a[n]); } k.g.dispose(); }
        let c = 0; for (const p of k.who) if (rooms.get(p.room)) { for (const n in p.v) k.a[n].array.set(p.v[n], c * p.v[n].length); c++; }
        for (const n in k.a) k.a[n].needsUpdate = true; k.g.instanceCount = c; k.m.visible = c > 0;
      }
    }
  };
}
