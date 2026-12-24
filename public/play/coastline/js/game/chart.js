// A north-up chart, traced directly from the road and water samples. The whole island, and a closer
// sheet for each part with more stops than the island sheet has room for: [west, north, metres across].
const SHEETS={
  island:[-3180,-410,3264],
  orchard:[-1560,345,720,"Orchard Road",[-1210,655],"right"],
  town:[-880,1140,760,"Harbor Town",[-450,1420],"left"],
  fairfield:[-1155,1205,330,"Fairfield",[-1010,1290],"left"],
};
// Which side of its pin a name goes, and how far the pin is nudged (percent of the sheet) where two bays touch.
const LABEL={"Cloud Post":["right"],"Juniper Rim":["right"],"Cinder Pass":["right"],
  "Apple Walk":["bottom"],"Orchard Farm":["top"],"Windmill Trail":["bottom"],"Willow Bank":["bottom",-2,3],"Bandstand Green":["top",2,-8],"Pasture View":["bottom"],"Pine Grove":["bottom"],
  "Harbor Market":["left",0,-3],"Quay Books":["right"],"South Bank":["right"],"Harbor kiosk":["right",0,-1],"Fishing quay":["right"],"Harbor Grill":["right",0,5],"Lantern Market":["right",0,2],"Fairfield Fair":["right"]};
export function chart(canvas, mini, ridge, ring, loop, meadow, water, summit, mast, town) {
  const dial=mini.getContext("2d");
  canvas.width=1260; canvas.height=1040;
  mini.width=378; mini.height=312;
  let ctx, sheet, k, x, z;
  function draw(name) {
  sheet=SHEETS[name];k=1260/sheet[2];x=u=>(u-sheet[0])*k;z=v=>(v-sheet[1])*k;
  ctx=canvas.getContext("2d");
  const near=name!=="island";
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
        const a=i*Math.PI/45,s=(1-.083*j)*(1+.096*Math.sin(a*5+cx)+.046*Math.cos(a*9+j*.35));
        list.push([cx+Math.cos(a)*r*s,cz+Math.sin(a)*rz*s]);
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
  if(near){
    for(const b of town.boxes){
      const c=Math.cos(b.yaw)/2,s=Math.sin(b.yaw)/2;
      shape([[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[b.x+c*i*b.w+s*j*b.d,b.z-s*i*b.w+c*j*b.d]),"#3d7a70");
    }
    for(const [ink,width] of [["#132f36",17],["#b9d3bd",9]]) for(const s of town.streets){
      ctx.beginPath();ctx.moveTo(x(s.x0),z(s.z0));ctx.lineTo(x(s.x1),z(s.z1));line(ink,width);
    }
  }
  for(const r of [loop,ridge,meadow,ring]){
    ctx.beginPath();
    for(let j=0;j<=r.n;j+=5)ctx.lineTo(x(r.x[j]),z(r.z[j]));
    line("#132f36",near?24:18);line(r===loop?"#90dec6":"#ffd069",near?14:9);
  }
  ctx.textAlign="center";ctx.font="bold 28px monospace";ctx.fillStyle="#f5eacf";ctx.fillText("N",1138,109);
  ctx.beginPath();for(const [a,b] of [[1138,125],[1151,167],[1138,157],[1125,167]])ctx.lineTo(a,b);ctx.fillStyle="#f6e8cc";ctx.fill();
  if(!near){ctx.font="italic 39px Georgia";ctx.fillStyle="#94c9c3";ctx.fillText("Skerry Sound",698,960);}
  }
  draw("island");
  // The small one in the corner of the screen is a copy, with a dot for each main place.
  const base=document.createElement("canvas");base.width=mini.width;base.height=mini.height;
  const small=base.getContext("2d");small.drawImage(canvas,0,0,378,312);
  const nodes=[summit,mast,{x:-510,z:1640},{x:-1670,z:568},{x:-326,z:876},{x:-450,z:1320},{x:-1000,z:1310},{x:-1780,z:76},{x:-2560,z:1567}];
  for(const n of nodes) if(n){
    small.beginPath();small.arc(x(n.x)*.3,z(n.z)*.3,4.2,0,Math.PI*2);small.fillStyle="#fff6d8";small.fill();small.strokeStyle="#0b3036";small.lineWidth=1.8;small.stroke();
  }
  let lastX,lastZ;
  const follow=state=>{
    const a=Math.round((state.x+3180)*.386*.3),b=Math.round((state.z+410)*.386*.3);
    if(a===lastX && b===lastZ)return;
    lastX=a;lastZ=b;
    dial.drawImage(base,0,0);
    dial.beginPath();dial.arc(a,b,10,0,Math.PI*2);dial.fillStyle="#ff623e";dial.fill();dial.strokeStyle="#fff";dial.lineWidth=4;dial.stroke();
  };

  // The big one, in the menus: every stop is a button on it. A numbered pin opens that part closer up.
  function pins(holder, back, stops, onPick, still) {
    let open="island", you=null;
    const all=[], here=document.createElement("i");
    here.className="map-you"; here.hidden=true; holder.append(here);
    const put=(e,at,[side="left",dx=0,dy=0]=[])=>{ e.style.left=((at.x-sheet[0])*k/12.6+dx).toFixed(2)+"%"; e.style.top=((at.z-sheet[1])*k/10.4+dy).toFixed(2)+"%"; e.dataset.side=side; };
    const pin=(on,name,label,run)=>{
      const e=document.createElement("button"), dot=document.createElement("i"), words=document.createElement("span");
      e.type="button"; e.className="map-pin"; words.textContent=name; dot.setAttribute("aria-hidden","true");
      e.setAttribute("aria-label",label); e.append(dot,words); e.addEventListener("click",run); holder.append(e);
      all.push({e,on}); return {e,dot};
    };
    const sheetOf=s=>Object.keys(SHEETS).find(n=>n!=="island" && s.area===SHEETS[n][3]) || "island";
    for(const [name,[,,,title,[u,v]=[],side]] of Object.entries(SHEETS)) if(title){
      const n=stops.filter(s=>s.area===title).length; if(!n) continue;
      const {e,dot}=pin("island",title,`${title}, ${n} stops: look closer`,ev=>{ show(name,ev); back.focus({preventScroll:true}); });
      e.classList.add("map-area"); e.dataset.sheet=name; dot.textContent=n; put(e,{x:u,z:v},[side]);
    }
    for(const s of stops){
      sheet=SHEETS[sheetOf(s)]; k=1260/sheet[2];
      put(pin(sheetOf(s),s.name,s.name,ev=>onPick(s,ev.currentTarget)).e,s,LABEL[s.name]);
    }
    const mark=()=>{ here.hidden=!you; if(!you) return; put(here,you); here.hidden=!(parseFloat(here.style.left)>=0 && parseFloat(here.style.left)<=100 && parseFloat(here.style.top)>=0 && parseFloat(here.style.top)<=100); };
    function show(name,ev) {
      const area=SHEETS[name==="island"?open:name][4]; open=name; draw(name);
      for(const {e,on} of all) e.hidden=on!==name;
      back.hidden=name==="island"; mark();
      // Closer, from the part that was pressed. A key press just changes the sheet.
      if(ev?.detail && !still() && area){
        const o=SHEETS.island; canvas.style.transformOrigin=`${(area[0]-o[0])/o[2]*100}% ${(area[1]-o[1])/o[2]*121.2}%`;
        canvas.animate?.([{transform:`scale(${name==="island"?1.06:.94})`,opacity:.5},{transform:"none",opacity:1}],{duration:200,easing:"cubic-bezier(.23, 1, .32, 1)"});
      }
    }
    back.addEventListener("click",ev=>{ const was=open; show("island",ev); all.find(a=>a.e.dataset.sheet===was)?.e.focus({preventScroll:true}); });
    show("island");
    return {reset(at){ you=at; if(open!=="island") show("island"); else mark(); }};
  }
  return {follow,pins};
}
