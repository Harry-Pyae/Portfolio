// A north-up chart, traced directly from the road and water samples.
export function chart(canvas, mini, ridge, ring, loop, meadow, water, summit, mast) {
  const ctx=canvas.getContext("2d"), dial=mini.getContext("2d");
  canvas.width=1260; canvas.height=1040;
  mini.width=378; mini.height=312;
  const x=u=>(u+3180)*.386,z=v=>(v+410)*.386;
  ctx.fillStyle="#174e55";ctx.fillRect(0,0,1260,1040);
  const shape=(list,ink)=>{
    ctx.fillStyle=ink;ctx.beginPath();for(const [a,b]of list)ctx.lineTo(x(a),z(b));ctx.closePath();ctx.fill();
  };
  const line=(color,width)=>{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();};
  // Hypsometric bands and contour lines.
  for(const [cx,cz,r,rz] of [[-2480,1390,712,540],[-2080,155,1010,550],[-638,787,270,301],[-957,15,660,445]]){
    for(let j=0;j<11;j++){
      const list=[];
      for(let i=0;i<90;i++){
        const a=i*Math.PI/45,k=(1-.083*j)*(1+.096*Math.sin(a*5+cx)+.046*Math.cos(a*9+j*.35));
        list.push([cx+Math.cos(a)*r*k,cz+Math.sin(a)*rz*k]);
      }
      shape(list,["#205d57","#286459","#346c5d","#477860","#548164","#678967"][Math.floor(j/2)]);
      line("#b5d1a535",1.5);
    }
  }
  shape(water,"#103943");line("#92c9be",3);
  for(let i=0;i<15;i++) {
    const u=-1700+i*65,v=1700+Math.sin(i*3.1)*42;
    ctx.beginPath();ctx.ellipse(x(u),z(v),6+(i%4)*2,4,-.6,0,Math.PI*2);
    ctx.fillStyle="#41857b";ctx.fill();
  }
  ctx.beginPath();
  for(let i=0;i<1260;i+=90){ctx.moveTo(i,0);ctx.lineTo(i,1040);ctx.moveTo(0,i);ctx.lineTo(1260,i);}
  line("#b2e2d316",1.4);
  ctx.lineJoin=ctx.lineCap="round";
  for(const r of [loop,ridge,meadow,ring]){
    ctx.beginPath();
    for(let j=0;j<=r.n;j+=5)ctx.lineTo(x(r.x[j]),z(r.z[j]));
    line("#132f36",18);line(r===loop?"#90dec6":"#ffd069",9);
  }
  const nodes=[[summit.x,summit.z,"Cloud Post",0,-33],[-510,1640,"South Pier",-30,8],
    [-1670,568,"Orchard",32,-28],[-326,876,"Cove",-28,9],[-450,1320,"Harbor Town",-28,42],[-1000,1310,"Fairfield",0,-28],
    [-1780,76,"Juniper Rim",45,-35],[-2560,1567,"Cinder Pass",0,53]];
  if (mast) nodes.push([mast.x,mast.z,"Salt Marsh",-24,32]);
  for(const [u,v]of nodes){
    ctx.beginPath();ctx.arc(x(u),z(v),14,0,Math.PI*2);ctx.fillStyle="#fff6d8";ctx.fill();line("#0b3036",6);
  }
  const base=document.createElement("canvas");base.width=mini.width;base.height=mini.height;
  base.getContext("2d").drawImage(canvas,0,0,378,312);
  for(const [u,v,name,dx,dy]of nodes) {
    ctx.textAlign=dx<0?"right":dx>0?"left":"center";
    ctx.font="bold 36px system-ui";ctx.lineWidth=10;ctx.strokeStyle="#133d43";
    ctx.fillStyle="#fff5d6";ctx.strokeText(name,x(u)+dx,z(v)+dy);ctx.fillText(name,x(u)+dx,z(v)+dy);
  }
  ctx.textAlign="center";ctx.font="italic 39px Georgia";ctx.fillStyle="#94c9c3";ctx.fillText("Skerry Sound",698,960);
  ctx.font="bold 28px monospace";ctx.fillStyle="#f5eacf";ctx.fillText("N",1138,109);
  shape([[-232,-86],[-198,23],[-232,-4],[-266,23]],"#f6e8cc");
  let lastX,lastZ;
  return state=>{
    const a=Math.round(x(state.x)*.3),b=Math.round(z(state.z)*.3);
    if(a===lastX && b===lastZ)return;
    lastX=a;lastZ=b;
    dial.drawImage(base,0,0);
    dial.beginPath();dial.arc(a,b,10,0,Math.PI*2);dial.fillStyle="#ff623e";dial.fill();dial.strokeStyle="#fff";dial.lineWidth=4;dial.stroke();
  };
}
