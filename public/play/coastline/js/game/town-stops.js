import * as T from "../vendor/three-0.186.1/three.module.js";
import { avoidBox } from "./walks.js";
import { mergeGeometries } from "../vendor/three-0.186.1/addons/utils/BufferGeometryUtils.js";
import { strand, bulbMesh } from "./bulbs.js";

// Reserve the paved precincts, including the lane from Orchard Street.
export function outsidePlazas(x,z,r) {
  const overlaps=(x0,x1,z0,z1)=>x+r>x0 && x-r<x1 && z+r>z0 && z-r<z1;
  return !overlaps(-686,-632,1643,1698) && !overlaps(-643,-632,1623,1662)
    && !overlaps(-495,-445,1240,1262) && !overlaps(-624,-600,1561,1568)
    && !overlaps(-1128,-874,1200,1422) && !overlaps(-594,-572,1471,1492);
}

export function townStops(world,kitPart,buildingObstacle,obstacle) {
  const places=[], tiles=[], signs=[], counters=[];
  const brick="#a95140", teal="#316c68", linen="#f3dfb9", wood="#885d42";
  function box(x,y,z,w,h,d,color) {
    tiles.push({x,y,z,w,h,d,color});
  }
  function solid(x,z,w,d,h) {
    buildingObstacle({x,z,w,d,h,half:Math.hypot(w,d)/2,yaw:0});
  }
  function sign(label,x,y,z,width) {
    signs.push({label,x,y,z,width});
  }
  function stop(id,name,x,z,dx,dz,minX,maxX,minZ,maxZ) {
    const bay={x,z,yaw:dx?0:Math.PI/2},seats=[];
    const place={id,name,bay,dx,dz,view:bay.yaw+Math.PI/2,seats,height:()=>.125,
      roam:true, onPath:(x,z)=>x>minX-.6 && x<maxX+.6 && z>minZ-.6 && z<maxZ+.6,
      bound(out,x,z) {
        out.set(T.MathUtils.clamp(x,minX,maxX),.125,T.MathUtils.clamp(z,minZ,maxZ));
        place.clear(out);
      },
      clear(out) {
        for(const seat of seats) avoidBox(out,seat.x,seat.z,1.22,.66,seat.yaw);
        if(id==="square") for(const counter of counters) avoidBox(out,counter.x,counter.z,2.9,1.79);
      }};
    box(x,.12,z,dx?2.75:7,.06,dx?7:2.75,"#87837c");
    for(const side of [-1,1])box(x+side*3.41*Math.abs(dz),.159,z+side*3.41*Math.abs(dx),
      dx?2.74:.1,.014,dx ? .1 : 2.74,linen);
    places.push(place);
    return place;
  }
  function bench(place,x,z,yaw,label) {
    const model=kitPart("Bench");
    model.position.set(x,.125,z); model.rotation.y=yaw; world.add(model);
    // Painted iron end frames with a timber grip, in the paving batch.
    for(const side of [-1,1]) {
      const a=x+side*.82*Math.cos(yaw),b=z-side*.82*Math.sin(yaw);
      box(a,.718,b,.054,.31,.06,teal);
      box(a,.89,b,.086,.055,.45,wood);
    }
    obstacle(x,z,.93); place.seats.push({x,z,yaw,label});
  }
  box(-470,.06,1249,50,.11,15,"#bca892");
  for (const [x,id,name,paint] of [[-455,"books","Quay Books",teal],[-485,"cafe","Drift Café",brick]]) {
    const place=stop(id,name,x,1242,0,1,x-7,x+7,1243.56,1249.1);
    box(x,3.5,1254,14,7,8,"#ceb99a"); solid(x,1254,14,8,7);
    box(x,2,1249.93,13,3.6,.16,paint);
    for(const side of [-1,1]) {
      box(x+side*3.72,2.03,1249.76,4.6,2.6,.18,"#34484a");
      box(x+side*3.72,.72,1249.62,4.9,.19,.42,linen);
      for(let j=0;j<11;j++) {
        const h=.44+.19*Math.sin(j*4);
        box(x+side*3.72+(j-5)*.36,.82+h/2,1249.57,.29,h,.18,[brick,linen,"#c78e44",teal][j%4]);
      }
    }
    box(x,1.57,1249.78,1.75,3.1,.24,wood);
    for(let i=0;i<16;i++) {
      const u=x+(i-7.5)*.85, shade=i%2?linen:paint;
      box(u,3.65,1248.95,.85,.14,2.3,shade);
      box(u,3.45,1247.84,.85,.32,.1,shade);
    }
    sign(name,x,4.82,1249.79,8);
    if(id==="books") {
      bench(place,x-3.6,1247.7,Math.PI,"Read on the bench");
      place.seats[0].angle=2.46;
      place.seats[0].pitch=.36;
      const book=new T.Group(); world.add(book); book.visible=false;
      for(const side of [-1,1]) {
        const page=new T.Mesh(new T.BoxGeometry(.14,.033,.19),new T.MeshLambertMaterial({color:"#faedce"}));
        page.position.set(x-3.6+.43+side*.072,1.05,1247.24);page.rotation.set(.55,0,side*.24);book.add(page);
      }
      place.seated=seat=>{book.visible=!!seat;}; place.leave=()=>{book.visible=false;};
    } else {
      bench(place,x-3.2,1246.4,0,"Sit for coffee");
      box(x-3.2,.95,1247.32,1.65,.11,.74,wood); box(x-3.2,.53,1247.32,.13,.79,.13,teal);
      const cups=new T.Group();world.add(cups);cups.visible=false;
      for(const side of [-1,1]) {
        const cup=new T.Mesh(new T.CylinderGeometry(.08,.062,.145,10),new T.MeshLambertMaterial({color:linen}));
        cup.position.set(x-3.2+side*.42,1.08,1247.22);cups.add(cup);
      }
      place.seated=seat=>{cups.visible=!!seat;};place.leave=()=>{cups.visible=false;};
      place.seats[0].angle=.72;
    }
  }
  const tower=stop("tower","Tower Terrace",-612,1566,0,-1,-621,-603,1562.55,1564.45);
  box(-612,.06,1563.5,20,.11,3.6,"#b4a38d");
  bench(tower,-617,1563.12,0,"Watch Tower Street");
  // The lift opens onto an observation deck projecting over Tower Street.
  const deckY=60, groundSeats=tower.seats, groundBounds=tower.bound;
  const deckSeats=[{x:-615.4,z:1563.7,yaw:.48,pitch:.48,label:"Look over the rooftops"}];
  const deckBench=kitPart("Bench");
  deckBench.userData.deckY=deckY;
  deckBench.position.set(deckSeats[0].x,deckY,deckSeats[0].z);deckBench.rotation.y=deckSeats[0].yaw;world.add(deckBench);
  box(-612,deckY-.32,1560,13,.64,12,"#b5a78c");
  for(const side of [-1,1]) {
    for(let k=0;k<=12;k+=2) {
      box(-612+side*6.35,deckY+.52,1554+k,.09,1.04,.09,teal);
      box(-618+k,deckY+.52,1560+side*5.88,.09,1.04,.09,teal);
    }
    box(-612+side*6.35,deckY+1.02,1560,.12,.11,12,wood);
    box(-612,deckY+1.02,1560+side*5.88,13,.11,.12,wood);
  }
  let upstairs=false;
  function floor(high) {
    upstairs=high; tower.roam=!high;   // the deck has a rail
    tower.seats=high ? deckSeats : groundSeats;
    tower.name=high ? "Observation deck" : "Tower Terrace";
  }
  tower.height=()=>upstairs ? deckY : .125;
  tower.bound=(out,x,z)=>{
    if(!upstairs) return groundBounds(out,x,z);
    out.set(T.MathUtils.clamp(x,-617.9,-606.1),deckY,T.MathUtils.clamp(z,1559.65,1565.42));
    avoidBox(out,deckSeats[0].x,deckSeats[0].z,1.2,.66,deckSeats[0].yaw);
  };
  tower.camera=(focus,eye)=>{
    if(!upstairs) return;
    // Clear the handrail on the narrow side of the deck.
    eye.y=Math.max(eye.y,deckY+1.8);
    eye.z=Math.max(eye.z,1558.9);
  };
  tower.leave=()=>floor(false);
  tower.canReturn=()=>!upstairs;
  tower.actions=[{x:-611,z:1563.36,r:1.72,label:()=>upstairs?"Take the lift down":"Take the lift up",
    run(v) {
      floor(!upstairs);
      v.x=-611;v.z=1563.36;v.orbit=upstairs ? -2.04 : Math.PI;v.pitch=.26;
      Object.assign(v.buddy,{x:-610.2,z:v.z,exploring:false,nextStop:4});
      Object.assign(v.dog,{x:-611.8,z:v.z,tx:-611.8,tz:v.z,via:null,dur:0});
      v.idle=0;
    }}];
  for(const y of [.125,deckY]) {
    const depth=1561.82;
    box(-611,y+1.25,depth,2.1,2.5,.28,teal);
    for(const sx of [-.45,.45]) box(-611+sx,y+1.1,depth+.17,.86,2.2,.08,"#bdc4ba");
  }
  const square=stop("square","Harbor Market",-641,1654,-1,0,-683,-643,1647,1694);
  box(-660,.06,1671,50,.11,51,"#d1b899");
  sign("P   Harbor Market",-644.8,2.52,1629,4.5);
  box(-644.8,1.1,1629,.15,2.25,.15,wood); obstacle(-644.8,1629,.15);
  const firstTile=tiles.length;
  for(const z of [1662,1680]) for(let i=0;i<3;i++) {
    const x=-651-12*i, color=[teal,brick,"#c58235"][i];
    counters.push({x,z});solid(x,z,5,2.6,3.25);
    box(x,.56,z,4.86,.9,1.25,wood);
    for(const u of [-2.35,2.35]) for(const v of [-1.16,1.16]) box(x+u,1.57,z+v,.1,3,.1,wood);
    for(let j=0;j<12;j++) {
      box(x+(j-5.5)*.45,3.09,z,.45,.16,3,j%2?color:linen);
      box(x+(j-5.5)*.34,1.14,z,.27,.23,.38,[brick,"#e1a74b","#7e9140"][(j+i)%3]);
    }
  }
  const lastTile=tiles.length;
  // Winter tenants use the same six pitches as the striped produce stands.
  const quay=new T.Group();
  quay.position.set(-663,0,1671);quay.rotation.y=-Math.PI/2;quay.scale.z=1.31;
  quay.visible=false;world.add(quay);
  const names=["Spiced cider","Sea glass","Ginger crew","Sailor knits","Hearth nuts","Bay lights"];
  const pitches=counters.map(({x,z},i)=>({x:z-1671,z:-(x+663)/1.31,side:z<1671?1:-1,title:names[i]}));
  let winterRow=null,summerCount=0;
  bench(square,-660,1690,Math.PI,"Rest at the market");
  square.seats[0].pitch=.32;
  // Vendors and shoppers share two batches. Shoppers pass through the middle aisle.
  const people=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),16*7);
  const heads=new T.InstancedMesh(new T.SphereGeometry(.165,8,6),new T.MeshLambertMaterial(),16);
  const crowd=new T.Group();crowd.position.set(-662,0,1671);crowd.add(people,heads);world.add(crowd);
  people.frustumCulled=heads.frustumCulled=false;
  const outfits=[teal,brick,"#526889","#ce8c3c",linen];
  for(let i=0;i<16;i++) {
    const slot=(i+10)%16;
    const shirt=outfits[i%5];
    heads.setColorAt(slot,new T.Color(["#b57952","#e0a67b","#87563d"][i%3]));
    [shirt,shirt,shirt,"#343439","#343439",i%3===0?teal:i%3===1?"#513e36":"#c68643","#513e36"].forEach((tint,j)=>people.setColorAt(slot*7+j,new T.Color(tint)));
  }
  // Each market awning lights from its centre as the sun goes down.
  const bulbs=new T.InstancedMesh(new T.IcosahedronGeometry(.064),new T.MeshBasicMaterial({color:"#ffe1a1"}),54);
  const drop=new T.Matrix4();
  for(let i=0;i<9;i++) {
    const offset=(i%2?1:-1)*Math.ceil(i/2)*.56;
    counters.forEach(({x,z},j)=>bulbs.setMatrixAt(6*i+j,drop.makeTranslation(x+offset,2.71+.026*offset*offset,z+(z<1671?1.41:-1.41))));
  }
  bulbs.count=0; bulbs.frustumCulled=false; crowd.add(bulbs);
  bulbs.position.set(662,0,-1671);
  const body=new T.Matrix4(), limb=new T.Matrix4(), scale=new T.Vector3();
  let time=0;
  function step(dt,car,still,winter,tier) {
    if(winter && !winterRow)winterRow=harborKiosks(quay,pitches);
    batch.count=winter?summerCount:tiles.length;
    quay.visible=winter && Math.hypot(car.x+662,car.z-1671)<210;
    crowd.visible=Math.hypot(car.x+662,car.z-1671)<140;
    if(!crowd.visible) return;
    if(quay.visible){winterRow.paint(car.mix);winterRow.step(time,still,tier);}
    bulbs.count=winter?0:Math.round(54*T.MathUtils.smoothstep(car.mix,.12,.57));
    heads.count=winter?10:16;people.count=heads.count*7;
    if(!still)time+=dt;
    for(let i=winter?6:0;i<16;i++) {
      const slot=(i+10)%16;
      const stall=counters[i%6], vendor=i<6, buying=i>=6&&i<12;
      const lane=i>=12, phase=.111*time+i*1.63, inward=stall.z<1671?1:-1;
      const exchange=(time*.1+i%6*.37)%1;
      const approach=T.MathUtils.smoothstep(exchange,.08,.38)-T.MathUtils.smoothstep(exchange,.68,.98);
      const reachFor=still?0:T.MathUtils.smoothstep(exchange,.34,.49)-T.MathUtils.smoothstep(exchange,.56,.71);
      const x=lane?14*Math.sin(phase):stall.x+662+(buying ? .4*(1-approach):0);
      const z=lane?(i-13.5)*1.97:stall.z-1671+inward*(vendor?-1:2.84-(winter?1.18:1.8)*approach);
      const yaw=lane?Math.atan2(Math.cos(phase),.08):inward*(vendor?1:-1)>0?0:Math.PI;
      const height=.91+(i%5)*.042, width=.93+((i*3)%5)*.04;
      body.makeRotationY(yaw).scale(scale.set(width,height,width)).setPosition(x,.116,z);
      const step=lane?Math.cos(phase):buying&&approach>0&&approach<1 ? .58:0;
      const stride=still?0:.35*Math.sin(6*time+i)*step;
      const part=(j,u,y,v,w,h,d,a=0)=>{
        limb.makeRotationX(a).scale(scale.set(w,h,d)).setPosition(u,y,v).premultiply(body);
        people.setMatrixAt(slot*7+j,limb);
      };
      part(0,0,1.12,0,.4,.61,.26);
      for(let k=0;k<2;k++) {
        const side=k?1:-1, reach=lane?stride*side:k===Number(vendor) ? .23+1.29*reachFor:.15+step*stride;
        part(1+k,side*.24,1.16,.29*Math.sin(reach),.095,.56,.104,-reach);
        part(3+k,side*.1,.44,-.19*stride*side,.144,.84,.17,stride*side);
      }
      part(5,0,1.69,i%3===0 ? .036:-.02,.34,.127,i%3===0 ? .41:.31);
      part(6,0,1.58,-.104,.315,i%3===1 ? .31 : .18,.13);
      heads.setMatrixAt(slot,limb.makeTranslation(0,1.55,0).premultiply(body));
    }
    people.instanceMatrix.needsUpdate=heads.instanceMatrix.needsUpdate=true;
  }
  const summerTiles=tiles.splice(firstTile,lastTile-firstTile);
  summerCount=tiles.length;tiles.push(...summerTiles);
  const batch=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),tiles.length);
  const matrix=new T.Matrix4(),color=new T.Color();
  tiles.forEach((p,i)=>{
    batch.setMatrixAt(i,matrix.makeScale(p.w,p.h,p.d).setPosition(p.x,p.y,p.z));
    batch.setColorAt(i,color.set(p.color));
  });
  batch.receiveShadow=true;world.add(batch);
  for(const s of signs) {
    const canvas=document.createElement("canvas");canvas.width=512;canvas.height=96;
    const ctx=canvas.getContext("2d");ctx.fillStyle="#153f46";ctx.fillRect(0,0,512,96);
    ctx.fillStyle=linen;ctx.font="bold 54px Georgia";ctx.textAlign="center";ctx.fillText(s.label,256,66,480);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const mesh=new T.Mesh(new T.PlaneGeometry(s.width,s.width*96/512),new T.MeshBasicMaterial({map}));
    mesh.position.set(s.x,s.y,s.z);mesh.rotation.y=Math.PI;world.add(mesh);
  }
  return {places,step,at(x,z,yaw) {
    return places.find(({bay,dx})=> Math.abs(x-bay.x)<(dx ? .6 : 1.28) && Math.abs(z-bay.z)<(dx?1.28:.6) &&
      Math.abs(Math.cos(yaw-bay.yaw))>.94);
  }};
}


const cream="#fff3cd", pine="#184660", cherry="#23767a", gold="#efaa4b", cocoa="#673f33";
const turn=Math.PI/2, ease=T.MathUtils.smoothstep;

// A shared mesh for the carpentry, goods and shopkeepers. Local +Z is out.
function batch(){
  const list=[], rgb=new T.Color();
  function add(g,x,y,z,c){
    if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
    g.deleteAttribute("uv");
    const a=new Uint8Array(3*g.attributes.position.count);
    rgb.set(c).multiplyScalar(255);
    for(let i=0;i<a.length;i+=3)rgb.toArray(a,i);
    g.setAttribute("color",new T.BufferAttribute(a,3,true));
    list.push(g.translate(x,y,z));
  }
  const box=(x,y,z,w,h,d,c,r=0)=>add(new T.BoxGeometry(w,h,d).rotateZ(r),x,y,z,c);
  const oval=(x,y,z,w,h,d,c)=>add(new T.IcosahedronGeometry(1).scale(w,h,d),x,y,z,c);
  const pot=(x,y,z,r,h,c,b=r)=>add(new T.CylinderGeometry(r,b,h,8),x,y,z,c);
  return {add,box,oval,pot,finish:()=>mergeGeometries(list)};
}

function harborKiosks(group,stands){
  const solids=[], signs=[], lights=[], mist=[];
  const labels=document.createElement("canvas");labels.width=labels.height=256;
  const pen=labels.getContext("2d");
  pen.textAlign="center";pen.font="bold 25px sans-serif";
  for(const [i,{x,z,side,title}] of stands.entries()){
    const yaw=side*turn, {box,oval,pot,finish}=batch();
    const trim=[cherry,pine,"#497e81","#8d425b","#9e5329","#384f75"][i], wood="#224d5c";
    const lamp=(u,v,w)=>lights.push([x+side*w,v,z-side*u]);
    box(0,.122,.27,3.54,.034,2.52,"#a16a49");
    for(let j=-6;j<=6;j++){
      const u=j*.26, stain=["#598b86","#659896","#578481"][(j+6)%3];
      box(u,1.27,-.92,.252,2.36,.1,stain);
      box(u,.62,.78,.25,.91,.1,stain);
      box(u,2.48+(6-Math.abs(j))*.056,.94,.25,.16+(6-Math.abs(j))*.112,.07,stain);
      box(u,.141,1.31,.251,.032,.46,stain);
    }
    for(const s of [-1,1]){
      for(const w of [-.9,.88])box(1.57*s,1.32,w,.15,2.42,.15,wood);
      for(let j=0;j<5;j++)box(s*1.56,.25+j*.18,0,.105,.17,1.77,"#598b86");
      box(.91*s,2.83,0,2.07,.16,2.55,trim,-s*.415);
      box(.91*s,2.93,0,2.09,.077,2.51,"#e6eff0",-s*.415);
      box(.91*s,2.84,1.29,2.09,.112,.07,cream,-s*.415);
      box(1.45*s,2.14,1.06,.19,.32,.16,wood);
      lamp(1.45*s,2.15,1.16);
    }
    box(0,1.1,.82,3.52,.114,.67,"#efb878");
    box(0,.29,.85,3.36,.14,.09,trim);
    box(0,.91,.85,3.36,.09,.09,cream);
    box(0,1.41,-.71,2.96,.075,.32,wood);
    for(let j=0;j<8;j++)pot(j*.35-1.25,1.62,-.7,.12,.32,j%2?trim:cream);
    {
      const line=strand([[-1.57,2.47,1.28],[0,2.33,1.28],[1.57,2.47,1.28]],{spacing:.33,sag:.117});
      for(const [u,v,w] of line.wire)oval(u,v,w,.158,.104,.1,pine);
      for(const [u,v,w] of line.bulbs)lamp(u,v-.068,w+.066);
    }
    // Raised enamel sign and gold pinstripe.
    pen.fillStyle=trim;pen.fillRect(0,i*42,256,42);
    pen.strokeStyle="#ffd082";pen.strokeRect(3,i*42+3,250,36);
    pen.fillStyle=cream;pen.fillText(title,128,i*42+29,236);
    const board=new T.BoxGeometry(2.32,.39,.07);
    box(0,2.61,1.22,2.4,.445,.095,wood);
    const uv=board.attributes.uv;
    for(let n=0;n<uv.count;n++)uv.setY(n,1-(i*42+1+40*(1-uv.getY(n)))/256);
    signs.push(board.translate(0,2.61,1.31).rotateY(yaw).translate(x,0,z));

    const skin=["#e3a17a","#bf7e58","#f0ba91"][i%3];
    pot(0,1.07,0,.265,.99,trim,.33);
    oval(0,1.66,.05,.24,.268,.235,skin);
    pot(0,1.85,.05,.178,.2,trim,.249);
    pot(0,1.78,.05,.245,.07,cream);
    oval(0,1.99,.05,.071,.071,.071,cream);
    for(const s of [-1,1])oval(s*.085,1.67,.257,.028,.038,.024,"#3f2828");
    box(0,1.565,.258,.083,.022,.026,"#943832");
    box(0,1.24,.275,.36,.45,.04,cream);
    box(-.3,1.29,.13,.153,.43,.19,trim,.23);
    oval(-.36,1.14,.36,.097,.107,.146,skin);
    if(i===0){
      for(let j=-2;j<=2;j++){
        pot(j*.5,1.28,.88,.1,.23,j%2?trim:cream,.075);
        pot(j*.5,1.4,.88,.091,.014,cocoa);
      }
      mist.push([x+side*.88,1.42,z-side*.5]);
    }else if(i===1){
      for(let j=-3;j<=3;j++){
        const y=1.65+.2*Math.cos(j*2);
        box(j*.37,(2.36+y)/2,.97,.015,2.36-y,.015,gold);
        oval(j*.37,y,.97,.138,.16,.138,[gold,cherry,"#7ecbc7"][(j+3)%3]);
      }
    }else if(i===2){
      for(let j=-3;j<=3;j++){
        const u=j*.4,h=1.21;
        box(u,h+.09,.95,.15,.25,.05,"#c07c42");
        oval(u,h+.262,.95,.11,.105,.062,"#c07c42");
        for(const s of [-1,1]){
          box(u+s*.102,h+.137,.95,.17,.064,.055,"#c07c42",s*.44);
          box(u+s*.06,h-.003,.95,.07,.12,.05,"#c07c42",s*.35);
          oval(u+s*.042,h+.276,1.012,.016,.016,.013,cream);
        }
      }
    }else if(i===3){
      for(let j=0;j<9;j++){
        const u=(j%5-2+Math.floor(j/5)*.5)*.43, v=1.31+Math.floor(j/5)*.291;
        pot(u,v,.87,.169,.295,[cream,cherry,"#68bcab","#35456b"][j%4]);
        pot(u,v,.87,.175,.041,gold);
      }
    }else if(i===4){
      pot(0,1.27,.88,.43,.15,"#39343d",.36);
      for(let j=0;j<20;j++)oval(Math.sin(j*2.4)*Math.sqrt(j)*.083,1.35,.88+Math.cos(j*2.4)*Math.sqrt(j)*.083,.074,.06,.074,j%2?"#894127":"#ac652d");
      mist.push([x+side*.88,1.4,z]);
    }else{
      for(let j=-3;j<=3;j++){
        const h=.19+.065*((j+3)%3);
        pot(j*.38,1.16+h/2,.83,.092,h,j%2?cream:"#f4b269");
        lamp(j*.38,1.21+h,.83);
      }
    }
    solids.push(finish().rotateY(yaw).translate(x,0,z));
  }
  const timber=new T.MeshLambertMaterial({vertexColors:true});
  // Light the original paint under the eaves. No point lights or shadow maps.
  timber.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <emissivemap_fragment>",
      "totalEmissiveRadiance*=diffuseColor.rgb*(.8+.2*normal.y);");
  };
  const row=new T.Mesh(mergeGeometries(solids),timber);
  const glow=new T.InstancedMesh(new T.PlaneGeometry(4.7,4.7).rotateX(-turn),
    new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,
      uniforms:{power:{value:0}},
      vertexShader:`varying vec2 d;void main(){d=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 d;uniform float power;void main(){
        float light=1.-smoothstep(.0,.5,length(d));gl_FragColor=vec4(1.,.55,.18,power*light*light);
      }`
    }),stands.length);
  const transform=new T.Matrix4();
  stands.forEach(({x,z,side},i)=>glow.setMatrixAt(i,transform.makeTranslation(x+side*1.72,.162,z)));
  group.add(glow);
  const map=new T.CanvasTexture(labels);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const boards=new T.Mesh(mergeGeometries(signs),new T.MeshBasicMaterial({map}));
  const bulbs=bulbMesh(T,lights,{radius:.073,palette:["#94f4d0","#ffe0a6"]});
  const arm=batch();
  arm.box(0,.144,0,.128,.3,.14,pine);arm.oval(0,.342,0,.086,.098,.075,"#ecad81");
  const waves=new T.InstancedMesh(arm.finish(),timber,stands.length);
  const m=new T.Matrix4(),spin=new T.Matrix4();
  const vapour=new T.Points(new T.BufferGeometry(),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{t:{value:0}},
    vertexShader:`uniform float t;varying float a;
      void main(){
        float i=float(gl_VertexID);
        float f=fract(t*.61+i*.276);
        vec3 p=position+vec3(.059*sin(i+t*2.)*f,.41*f,.03*cos(i+t));
        vec4 v=modelViewMatrix*vec4(p,1.);
        a=.31*sin(3.14159*f);
        gl_PointSize=clamp((19.+f*58.)/max(.1,-v.z),1.,90.);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`varying float a; void main(){gl_FragColor=vec4(1.,.96,.84,a*(1.-smoothstep(.04,.5,length(gl_PointCoord-.5))));}`
  }));
  const steam=new T.BufferAttribute(new Float32Array(3*mist.length*5),3);
  vapour.geometry.setAttribute("position",steam);
  for(let j=0;j<mist.length*5;j++)steam.setXYZ(j,...mist[j%mist.length]);
  // Keep the cider steam inside the bounds of the row.
  row.geometry.computeBoundingSphere();
  vapour.geometry.boundingSphere=row.geometry.boundingSphere.clone();
  vapour.geometry.boundingSphere.radius+=2;
  row.name="Winter stalls";waves.name="Vendors";boards.name="Enamel signs";
  group.add(row,boards,bulbs,waves,vapour);
  function step(t,still,tier){
    for(let i=0;i<stands.length;i++){
      const {x,z,side}=stands[i];
      const swing=still?-.54:Math.sin(t*2.4+i*4.3)*.36-.26;
      waves.setMatrixAt(i,m.makeRotationY(side*turn).multiply(spin.makeRotationZ(swing))
        .setPosition(x+side*.19,1.376,z-side*.244));
    }
    waves.instanceMatrix.needsUpdate=true;
    vapour.visible=!still;
    vapour.material.uniforms.t.value=t;
    const count=(tier?5:2)*mist.length;
    vapour.geometry.setDrawRange(0,count);
  }
  function paint(mix){
    bulbs.material.color.setScalar(.74+mix*2.2);
    glow.visible=mix>.03;
    glow.material.uniforms.power.value=mix*.42;
    timber.emissive.setRGB(1,.56,.27).multiplyScalar(.69*mix);
  }
  step(0,true,1);
  return {step,paint};
}

