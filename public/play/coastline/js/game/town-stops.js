import * as T from "../vendor/three-0.186.1/three.module.js";
import { avoidBox } from "./walks.js";

// Reserve the paved precincts, including the lane from Orchard Street.
export function outsidePlazas(x,z,r) {
  const overlaps=(x0,x1,z0,z1)=>x+r>x0 && x-r<x1 && z+r>z0 && z-r<z1;
  return !overlaps(-686,-632,1643,1698) && !overlaps(-643,-632,1623,1662)
    && !overlaps(-495,-445,1240,1262) && !overlaps(-624,-600,1561,1568);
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
      bound(out,x,z) {
        out.set(T.MathUtils.clamp(x,minX,maxX),.125,T.MathUtils.clamp(z,minZ,maxZ));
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
    upstairs=high;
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
  box(-637,.065,1639,6.3,.11,33,"#686965");box(-660,.06,1671,50,.11,51,"#d1b899");
  sign("P   Harbor Market",-641.6,2.52,1629,4.5);
  box(-641.6,1.1,1629,.15,2.25,.15,wood); obstacle(-641.6,1629,.15);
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
  bench(square,-660,1690,Math.PI,"Rest at the market");
  square.seats[0].pitch=.32;
  // Vendors and shoppers share two batches. Shoppers pass through the middle aisle.
  const people=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),10*7);
  const heads=new T.InstancedMesh(new T.SphereGeometry(.165,8,6),new T.MeshLambertMaterial(),10);
  const crowd=new T.Group();crowd.position.set(-662,0,1671);crowd.add(people,heads);world.add(crowd);
  people.frustumCulled=heads.frustumCulled=false;
  const outfits=[teal,brick,"#526889","#ce8c3c",linen];
  for(let i=0;i<10;i++) {
    const shirt=outfits[i%5];
    heads.setColorAt(i,new T.Color(["#b57952","#e0a67b","#87563d"][i%3]));
    [shirt,shirt,shirt,"#343439","#343439","#3a2e27","#513e36"].forEach((tint,j)=>people.setColorAt(i*7+j,new T.Color(tint)));
  }
  const body=new T.Matrix4(), limb=new T.Matrix4(), scale=new T.Vector3();
  let time=0;
  function step(dt,car,still) {
    crowd.visible=Math.hypot(car.x+662,car.z-1671)<140;
    if(!crowd.visible) return;
    if(!still)time+=dt;
    for(let i=0;i<10;i++) {
      const stall=counters[i], phase=.117*time+i*1.6;
      const x=stall ? stall.x+662 : 14*Math.sin(phase);
      const z=stall ? stall.z-1671+(stall.z<1671?-1:1) : (i-7.5)*2.25;
      const yaw=stall ? (z<0?0:Math.PI) : Math.atan2(Math.cos(phase),.08);
      body.makeRotationY(yaw).setPosition(x,.116,z);
      const stride=still||stall ? 0 : .35*Math.sin(6*time+i)*Math.cos(phase);
      const part=(j,u,y,v,w,h,d,a=0)=>{
        limb.makeRotationX(a).scale(scale.set(w,h,d)).setPosition(u,y,v).premultiply(body);
        people.setMatrixAt(i*7+j,limb);
      };
      part(0,0,1.12,0,.4,.61,.26);
      for(let k=0;k<2;k++) {
        const side=k?1:-1, reach=stall ? .6+.28*Math.sin(2*time+i) : stride*side;
        part(1+k,side*.24,1.16,.29*Math.sin(reach),.095,.56,.104,-reach);
        part(3+k,side*.1,.44,-.19*stride*side,.144,.84,.17,stride*side);
      }
      part(5,0,1.69,-.02,.31,.127,.31);
      part(6,0,1.58,-.104,.315,.18,.13);
      heads.setMatrixAt(i,limb.makeTranslation(0,1.55,0).premultiply(body));
    }
    people.instanceMatrix.needsUpdate=heads.instanceMatrix.needsUpdate=true;
  }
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
