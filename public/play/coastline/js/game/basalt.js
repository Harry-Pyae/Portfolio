import * as T from "../vendor/three-0.186.1/three.module.js";

// Wind-eroded teeth in the spaces between the switchbacks. The foot of
// every ridge is clipped to its distance from both driveable roads.
export function basaltRange(world,road,loop) {
  const pos=[], colors=[], count=19;
  const peaks=[
    [-2760,1189,110,316],[-2650,1194,100,270],[-2490,1180,89,196],
    [-2440,1163,92,263],[-2320,1175,82,239],[-2250,1275,85,246],
    [-2140,1380,157,195],[-2550,1503,70,178],[-2710,1509,66,169],
    [-2995,1045,158,258],[-3140,1200,157,375],[-2920,1700,126,197],
    [-2410,955,98,256],[-2705,927,100,256],[-1950,1005,157,277],
    [-1790,1080,148,175],[-2020,1277,146,182],[-2930,635,158,260],
    [-2490,548,139,282],[-2650,452,225,358],[-2214,352,92,189],
    [-2065,375,110,177],[-1675,240,106,178],[-1800,-206,172,181],
    [-1550,-216,220,244],[-1240,40,165,183],[-1290,270,138,119]
  ];
  const face=(a,b,c,i)=>{
    const h=(a[3]+b[3]+c[3])/3;
    const tint=new T.Color(h>.79?"#ebece3":h>.59?"#657580":h>.28?"#586663":"#34594b");
    tint.multiplyScalar(.84+.17*Math.cos(i*2.55));
    for(const v of [a,b,c]){pos.push(v[0],v[1],v[2]); colors.push(tint.r,tint.g,tint.b);}
  };
  for(const [x,z,width,height] of peaks) {
    const r=Math.min(width,road.nearest(x,z).dist-19,loop.nearest(x,z).dist-20);
    if(r<25)continue;
    let previous;
    for(const t of [0,.33,.59,.81,1]) {
      const row=[];
      for(let i=0;i<count;i++){
        const a=i*Math.PI*2/count;
        const edge=(.86+.09*Math.sin(a*5+x)+.05*Math.cos(a*7+z));
        const up=t+t*(1-t)*(.36*Math.cos(a*4+t*2)+.14*Math.sin(a*8+x));
        const k=r*edge*(1-t)**.86;
        row.push([x+k*Math.cos(a)+t*r*.22,up*height-2,z+k*Math.sin(a)+t*r*.13,up]);
      }
      if(previous) for(let i=0;i<count;i++) {
        const j=(i+1)%count;
        face(previous[i],row[i],previous[j],i);
        if(t!==1)face(row[i],row[j],previous[j],i+.35);
      }
      previous=row;
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  geo.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  world.add(new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide})));
}
