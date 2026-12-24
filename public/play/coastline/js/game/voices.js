const rules = {
  traffic:[35,0], horn:[60,20], hen:[18,2], flap:[18,.8], feed:[18,1],
  gate:[40,6], bark:[25,.34], puppy:[25,.34], pant:[25,2], whine:[25,3],
  cat:[12,6], purr:[12,0], bird:[30,1.6], wings:[30,1], duck:[25,3],
  splash:[25,1], goat:[70,2], crowd:[40,0], cup:[40,3], bell:[40,8],
  grill:[20,0], boat:[30,2], putter:[30,12], crab:[6,1], kite:[20,0],
  walk:[10,.32], talk:[10,2], buzz:[8,0], fizz:[10,4]
};
export function soundscape(ctx,camera,hornClock={next:0}) {
  const now=()=>ctx.currentTime, random=Math.random;
  const gain=(to,n=0)=>{const g=ctx.createGain();g.gain.value=n;g.connect(to);return g;};
  const filter=(to,hz,type="lowpass")=>{
    const f=ctx.createBiquadFilter();f.frequency.value=hz;f.type=type;f.connect(to);return f;
  };
  const fade=(param,value,time=.055)=>param.setTargetAtTime(value,now(),time);
  const master=gain(ctx.destination), world=gain(master,1), voices=gain(world,.35);
  const cabin=filter(voices,18000), outside=gain(cabin,1), echo=ctx.createDelay(.3);
  echo.delayTime.value=.136;
  const send=gain(echo);world.connect(send);echo.connect(filter(master,1850));
  const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate), data=noise.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=random()*2-1;
  const beds=[],gates=Object.create(null), track=new WeakMap(), slots=[];
  let active=false, time=0, beat=0, nextNote=0, nextBird=0, nextHorn=7, nextCricket=0;
  function source(to,hz,type,t){
    const n=type==="noise"?ctx.createBufferSource():ctx.createOscillator();
    if(type==="noise"){n.buffer=noise;n.loop=true;}else{n.type=type;n.frequency.value=hz;}
    n.connect(to);n.start(t);return n;
  }
  function bed(hz,type,cutoff,shape){
    const f=gain(world), low=filter(f,cutoff,shape), s=source(low,hz,type,now());
    beds.push(s);return {f:f.gain,low:low.frequency,pitch:s.frequency};
  }
  const sea=bed(0,"noise",640,"bandpass"), wind=bed(0,"noise",355,"bandpass"),
    rain=bed(0,"noise",3950,"highpass"), town=bed(92,"triangle",270),
    motor=bed(61,"sawtooth",204), tyres=bed(0,"noise",990,"bandpass");
  const ramps=new Map();
  function mix(b,v){
    if(ramps.get(b)===v)return;
    ramps.set(b,v);const t=now();
    b.f.cancelScheduledValues(t);b.f.setValueAtTime(b.f.value,t);b.f.linearRampToValueAtTime(v,t+3);
  }
  function note(slot,type,hz,end,len,vol,delay=0,cut=12000,attack=.018){
    const t=now()+delay, g=gain(slot?.pan||world), f=filter(g,cut);
    const n=source(f,hz,type,t);
    if(slot)slot.sources.push(n);
    if(n.frequency)n.frequency.exponentialRampToValueAtTime(end,t+len);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+attack);
    g.gain.exponentialRampToValueAtTime(.00001,t+len);
    n.stop(t+len+.01);
    if(slot)slot.end=Math.max(slot.end,t+len+.01);
    return f;
  }
  function call(s,k,v){
    const pitch=(.96+.08*random())*v, offset=random()*.036;
    const sing=(a,b,d,g=1,j=0,type="triangle",cut=2500,attack=.018)=>
      note(s,type,a*pitch,b*pitch,d,.088*g,offset+j,cut,attack);
    const hiss=(len,hz,g=1,delay=0)=>sing(1,1,len,g,delay,"noise",hz);
    switch(k){
      case "horn":sing(306,296,.44,.63,.14,"sawtooth",1020,.04);sing(375,367,.39,.49,.14,"sawtooth",980,.04);break;
      case "hen":case "feed":case "flap":
        if(k==="flap"){hiss(.32,1900);sing(850,484,.28,1,0,"sawtooth");}
        for(let i=0;i<(k==="hen"?2:3);i++)sing(520+random()*156,330,.14,.97,i*(k==="feed"?.09:.16),"square",1310);
        break;
      case "gate":case "bark":case "puppy":
        for(let i=0;i<(k==="gate"?2:1);i++){
          sing(328,112,.28,1.6,.31*i,"sawtooth",1240);hiss(.19,1350,1.4,.31*i);
        }break;
      case "pant":for(let i=0;i<4;i++)hiss(.21,1520,.94,i*.24);break;
      case "whine":sing(518,765,.61,.45,0,"sine",2400,.2);break;
      case "cat":sing(436,720,.3,.76,0,"triangle",1900,.13);sing(713,405,.56,.9,.208,"triangle",1600,.063);break;
      case "bird":for(let i=0;i<2+(random()>.5);i++)sing(1980+i*250,3470,.14,.47,.16*i,"sine",4900);break;
      case "wings":for(let i=0;i<4;i++)hiss(.12,2250,1,.09*i);break;
      case "duck":sing(384,203,.32,1.2,0,"sawtooth",980);sing(352,230,.22,.9,.31,"square",890);break;
      case "splash":hiss(.44,3680,1.4);break;
      case "goat":for(let i=0;i<6;i++)sing(458-13*i,428-14*i,.24,1.1,.09*i,"sawtooth",1350,.04);break;
      case "cup":case "bell":sing(1540,1510,k==="cup"?.16:.72,.59,0,"sine");sing(2110,2100,.22,.25,.04,"sine");break;
      case "boat":sing(473,322,.68,.44,0,"triangle",830,.13);sing(123,66,.25,1.65,.61);break;
      case "putter":for(let i=0;i<10;i++)sing(118,61,.19,1.15,.117*i,"sawtooth",590);break;
      case "crab":case "walk":hiss(.117,k==="walk"?630:4700,1.1);sing(185,76,.12,.47);break;
      case "talk":sing(179,142,.56,.6,0,"sawtooth",530,.14);sing(229,187,.37,.45,.31,"triangle",560,.09);break;
      case "fizz":hiss(.39,4900,.52);sing(890,500,.09,.28);break;
    }
  }
  function release(s){
    for(const n of s.sources)n.stop();
    s.sources.length=0;s.kind=null;s.owner=null;s.end=0;s.dist=Infinity;
    s.level.gain.cancelScheduledValues(now());s.level.gain.value=0;
  }
  for(let i=0;i<8;i++){
    const level=gain(outside),pan=ctx.createStereoPanner();pan.connect(level);
    slots.push({level,pan,kind:null,dist:Infinity,sources:[],end:0});
  }
  function sustain(s,k){
    const noise=k==="crowd"||k==="grill"||k==="kite";
    for(let i=0;i<2;i++){
      const f=filter(s.pan,noise?(i?1180:411):410,noise?"bandpass":"lowpass");
      const n=source(gain(f,i?.038:.056),0,noise&&(k!=="grill"||i)?"noise":"triangle",now());
      s.sources.push(n);if(i)s.second=f;else s.first=f;
    }
    s.end=Infinity;
  }
  function spatial(s,d,scale){
    const p=camera.position,m=camera.matrixWorld.elements;
    const pan=((s.x-p.x)*m[0]+(s.z-p.z)*m[8])/Math.max(1,d);
    fade(s.pan.pan,Math.min(1,Math.max(-1,pan)));
    const fall=1-Math.max(0,d-4)/(rules[s.kind][0]-4);
    fade(s.level.gain,scale*fall*fall*(s.kind==="horn"&&d<6?.5:1));
    s.dist=d;
  }


  function voice(kind,x,z,owner=null,v=1,scale=1){
    if(!active||kind==="horn"&&now()<hornClock.next)return false;
    const d=Math.hypot(x-camera.position.x,z-camera.position.z), rule=rules[kind];
    if(!(d<rule[0])||time<(gates[kind]||0))return false;
    const loop=!rule[1];
    if(!loop&&owner&&time<(track.get(owner)?.[kind]||0))return false;
    let slot=null,cars=0,farCar=null;
    for(const s of slots){
      if(loop&&s.kind===kind&&s.owner===owner){slot=s;break;}
      if(s.kind==="traffic"){cars++;if(!farCar||s.dist>farCar.dist)farCar=s;}
      if(!slot||s.dist>slot.dist)slot=s;
    }
    if(!loop||slot.kind!==kind||slot.owner!==owner){
      if(kind==="traffic"&&cars>=3)slot=farCar;
      if(slot.dist<=d)return false;
      if(slot.kind)release(slot);
      slot.kind=kind;slot.owner=owner;slot.dist=d;
      if(loop)sustain(slot,kind);
      else{
        gates[kind]=time+rule[1]*(kind==="horn"?1:1+random()*(kind==="hen"?2:.34));
        if(owner){
          if(!track.has(owner))track.set(owner,Object.create(null));
          track.get(owner)[kind]=time+rule[1];
        }
        if(kind==="horn")hornClock.next=now()+20.1;
        call(slot,kind,v);
      }
    }
    slot.x=x;slot.z=z;slot.last=time;slot.scale=scale;
    if(loop){
      const speed=Math.max(-1,Math.min(1,(slot.dist-d)*.56));
      const hz=kind==="traffic"?(69+Math.abs(v)*5)*(1+.075*speed):kind==="purr"?38:kind==="grill"?78:100;
      for(let i=0;i<2;i++)if(slot.sources[i].frequency)fade(slot.sources[i].frequency,hz*(i?1.019:1));
      if(kind==="crowd"||kind==="kite"){
        fade(slot.first.frequency,450+154*Math.sin(time*3));fade(slot.second.frequency,840+270*Math.sin(time*5));
      }
      if(kind==="purr")scale*=.5+.38*Math.sin(time*20);
      if(kind==="kite")scale*=.66+.32*Math.sin(time*(6+v*9));
    }
    spatial(slot,d,scale);return true;
  }
  const chords=[[146.83,220,277,349],[130.81,196,247,330],[110,165,220,261.6],[98,147,196,247]];
  function tick(st,mode,volume,walk,windowOpen,band,gravel,indicator){
    if(!active)return;
    time+=.1;
    for(const s of slots)if(s.kind){
      const d=Math.hypot(s.x-camera.position.x,s.z-camera.position.z);
      if(s.end<=now()||d>=rules[s.kind][0]||s.end===Infinity&&time-s.last>.16)release(s);
      else if(s.end!==Infinity)spatial(s,d,s.scale);
    }
    const open=walk?1:windowOpen, speed=walk?0:Math.abs(st.v);
    fade(master.gain,volume);fade(voices.gain,band?.22:.35);
    fade(cabin.frequency,1800+open*15600);fade(outside.gain,.5+open*.5);
    fade(send.gain,st.inTunnel?.23:0);
    const p=st.placeKey, night=st.mix>.52;
    const city=p==="placeCity"||p==="placeFarBank"||p==="placeBridge";
    const beach=p==="placeCoast";
    mix(sea,beach?.103:0);fade(sea.low,640+324*Math.sin(time*.62));
    const gust=st.wind||0;
    mix(wind,p==="placeRidge"?.05+.036*gust:0);
    fade(wind.low,280+460*gust);
    mix(town,city?.011:0);mix(rain,Math.round(st.rain*10)*.0035);
    fade(motor.pitch,53+speed*4.2);fade(motor.low,145+speed*7);
    fade(motor.f,walk?0:.013+.00064*speed);fade(tyres.f,gravel?Math.min(.048,speed*.005):0);
    if(indicator&&!wasLit)note(null,"triangle",1200,470,.084,.034);
    wasLit=indicator;
    if(night&&time>=nextCricket){
      nextCricket=time+.8+random()*1.6;
      for(let i=0;i<4;i++)note(null,"sine",3820,3900,.099,.0032,i*.122);
    }
    if(!night&&(p==="placeMeadow"||p==="placeLane")&&time>=nextBird){
      nextBird=time+4+random()*6;
      for(let i=0;i<3;i++)note(null,"sine",2010+i*120,3360,.217,.007,.169*i);
    }
    if(city&&time>=nextHorn&&now()>=hornClock.next){
      hornClock.next=now()+21.1;
      nextHorn=time+24+random()*31;
      note(null,"triangle",302,291,.57,.006,1,560,.09);
    }
    if(mode==="lofi"&&time>=nextNote){
      nextNote=time+.88;
      const chord=chords[Math.floor(beat/4)%4];
      if(beat%4===0)for(const hz of chord)note(null,"triangle",hz,hz*.997,3.25,.034,.01,900,.1);
      note(null,"sine",chord[(beat+1)%4]*2,chord[(beat+1)%4]*1.995,1.22,.024,.22);
      note(null,beat%2?"noise":"sine",122,51,.26,.041,0,1230);beat++;
    }
  }
  let wasLit=false;
  return {voice,tick,voices,master,slots,rules,
    start(){active=true;},
    // Thunder (near: 0 far off .. 1 overhead) and a firework's boom, seconds from now.
    rumble(near){if(active)for(const [hz,v,d] of [[170,.34,0],[90,.5,.25]])note(null,"noise",1,1,2.2+1.6*(1-near),v*(.35+.65*near),d,hz,.05+.3*(1-near));},
    boom(wait,v){if(active){note(null,"noise",1,1,.9,.3*v,wait,420,.012);note(null,"sine",96,38,.5,.2*v,wait,300,.01);}},
    door(out){
      if(!active)return;
      // Opening: the latch, then the hinge. Shutting: one low thud, on the frame it meets the car.
      note(null,"noise",1,1,out?.11:.2,out?.07:.116,0,out?1900:1300);
      note(null,"triangle",out?225:139,63,out?.2:.34,out?.04:.068,out?.05:.012,460);
    },
    stop(){
      active=false;master.gain.cancelScheduledValues(now());master.gain.value=0;
      for(const s of slots)release(s);
      for(const b of beds)b.stop();
      master.disconnect();
    }
  };
}
