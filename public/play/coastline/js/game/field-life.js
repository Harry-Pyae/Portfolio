import * as T from "../vendor/three-0.186.1/three.module.js";

// One set of slots per mounted world. Restarting the drive keeps its tracks.
export function fieldLife(world, meadow, obstacleAt) {
  const grid = new Map(), herd = [], falling = [], motes = [];
  const key = (x, z) => x * 100000 + z;
  const pose = new T.Matrix4(), transform = new T.Matrix4(), local = new T.Matrix4();
  const dust = new T.InstancedMesh(new T.BoxGeometry(.14, .14, .14), new T.MeshLambertMaterial({color: "#e4d3ae"}), 32);
  dust.name = "Field dust"; dust.visible = false; dust.frustumCulled = false; world.add(dust);
  const rotations = new T.Euler(0, 0, 0, "YXZ"), facing = new T.Quaternion();
  const location = new T.Vector3(), size = new T.Vector3(), sample = {};
  let carry = 0, seed = 9127;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);

  function register(kind, matrices, meshes, pasture) {
    if (!meshes) return;
    if (kind === "Wildflowers") {
      const tint=new T.Color();
      for(let i=0;i<matrices.length;i++){
        const a=i*2.4;
        tint.setRGB(1+.05*Math.cos(a),1+.05*Math.cos(a+2.09),1+.05*Math.cos(a-2.09));
        for(const mesh of meshes)mesh.setColorAt(i,tint);
      }
    }
    if (kind === "Cow") {
      const dye=new T.Color();
      for(const mesh of meshes) if(mesh.material.name==="CowBrown"){
        for(let i=0;i<matrices.length;i++) mesh.setColorAt(i,dye.setScalar(1+.049*Math.cos(i*2.35)));
      }
    }
    if (pasture) for (const mesh of meshes) {
      mesh.computeBoundingSphere(); mesh.boundingSphere.radius += 9;
    }
    for (const [i, matrix] of matrices.entries()) {
      const x = matrix.elements[12], z = matrix.elements[14], animal = kind === "Sheep" || kind === "Cow";
      const entry = {kind, i, matrix, meshes, x, z, animal, gone: false, t: 0};
      if (pasture) {
        const m = matrix.elements;
        Object.assign(entry, pasture[i], {homeX:x, homeZ:z, base:m[13], scale:Math.hypot(m[0],m[1],m[2]),
          yaw:Math.atan2(m[8],m[10]), act:"graze", left:2+random()*7, angle:random()*2*Math.PI, cooldown:0});
        herd.push(entry); continue;
      }
      const k = key(Math.floor(x / 12), Math.floor(z / 12));
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(entry);
    }
  }
  // Keep movement in the station and offset range that actually spawned each animal.
  // Its home radius also leaves three metres to the nearest road on this map.
  function roam(e, car, still) {
    const rx = e.x-car.x, rz = e.z-car.z, distance = Math.hypot(rx,rz);
    if (e.gone || distance > 120) return;
    const cow = e.kind === "Cow", speed = Math.abs(car.v);
    e.left -= .1; e.cooldown -= .1;
    if (cow && car.mix > .5) e.act = "rest";
    else if (e.cooldown <= 0 && distance < 10 && speed > 6 && !still) {
      e.act = "retreat"; e.left = 2; e.cooldown = 6;
      const road = meadow.sample(e.s, sample);
      e.angle = Math.atan2(-rx*road.tz + rz*road.tx, rx*road.tx + rz*road.tz);
    } else if (e.cooldown <= 0 && distance < 24 && speed < 2) {
      e.act = "look"; e.left = 2; e.cooldown = 9;
    } else if (e.act === "rest" || e.left <= 0 || (still && ["walk","retreat"].includes(e.act))) {
      if (e.act === "graze" && !still) {
        e.act = "walk"; e.left = 5+random()*6; e.angle = random()*Math.PI*2;
      } else { e.act = "graze"; e.left = 4+random()*8; }
    }
    let pitch = 0, roll = 0, lift = 0;
    if (e.act === "walk" || e.act === "retreat") {
      const step = .1 * (e.act === "retreat" ? 1.4 : cow ? .45 : .6);
      const s = e.s + step*Math.cos(e.angle), d = e.d + step*Math.sin(e.angle);
      const p = meadow.point(s, d, sample), yaw = Math.atan2(p.x-e.x, p.z-e.z);
      const clear = s >= e.s0 && s <= e.s1 && d >= e.d0 && d <= e.d1 &&
        Math.hypot(p.x-e.homeX,p.z-e.homeZ) <= e.radius && !obstacleAt(p.x,p.z,yaw) &&
        !herd.some(other => other !== e && !other.gone && Math.hypot(other.x-p.x,other.z-p.z) < (cow ? 2 : 1.2));
      if (clear) {
        e.s = s; e.d = d; e.x = p.x; e.z = p.z;
        e.yaw += T.MathUtils.clamp(Math.atan2(Math.sin(yaw-e.yaw),Math.cos(yaw-e.yaw)), -.32, .32);
        e.t += step*8; roll = .045*Math.sin(e.t); lift = .015*Math.abs(Math.sin(e.t));
      } else e.angle += 1.8;
    } else if (e.act === "rest") lift = -.35;
    else if (e.act === "look") {
      const delta = Math.atan2(-rx,-rz) - e.yaw;
      e.yaw += T.MathUtils.clamp(Math.atan2(Math.sin(delta), Math.cos(delta)), -.28, .28);
    } else if (!still) { e.t += .13; pitch = .15 + .027*Math.sin(e.t); }
    facing.setFromEuler(rotations.set(pitch, e.yaw, roll));
    local.compose(location.set(e.x,e.base+lift,e.z),facing,size.setScalar(e.scale));
    for (const mesh of e.meshes) {
      mesh.setMatrixAt(e.i, transform.multiplyMatrices(local, mesh.userData.child));
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  function write(entry, offset) {
    pose.multiplyMatrices(entry.matrix, offset);
    for (const mesh of entry.meshes) {
      mesh.setMatrixAt(entry.i, mesh.userData.child ? transform.multiplyMatrices(pose, mesh.userData.child) : pose);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  function remove(entry, still) {
    entry.gone = true;
    if (!still && !entry.animal) { falling.push(entry); return; }
    write(entry, local.makeTranslation(0, -100, 0));
    if (entry.animal && !still) for (let i = 0; i < 8; i++) {
      if (motes.length >= dust.instanceMatrix.count) motes.shift();
      motes.push({x: entry.x, z: entry.z, angle: i * 2.4 + entry.i, t: 0});
    }
  }
  function step(dt, state, still) {
    carry += dt;
    while (carry >= .1 - 1e-9) { carry -= .1; for (const e of herd) roam(e, state, still); }
    if (Math.abs(state.v) > .18) {
      const gx = Math.floor(state.x / 12), gz = Math.floor(state.z / 12);
      const dx = Math.sin(state.yaw), dz = Math.cos(state.yaw);
      for (const e of herd) {
        const rx = e.x - state.x, rz = e.z - state.z;
        if (!e.gone && Math.abs(rx*dx + rz*dz) < 2.35 && Math.abs(rx*dz - rz*dx) < 1.4) remove(e, still);
      }
      for (let x = gx-1; x <= gx+1; x++) for (let z = gz-1; z <= gz+1; z++) {
        const entries = grid.get(key(x,z));
        if (!entries) continue;
        for (const e of entries) {
          if (e.gone) continue;
          const rx = e.x - state.x, rz = e.z - state.z;
          if (Math.abs(rx*dx + rz*dz) < 2.35 && Math.abs(rx*dz - rz*dx) < (e.kind === "Wildflowers" ? 1 : 1.4)) remove(e, still);
        }
      }
    }
    for (let i = falling.length - 1; i >= 0; i--) {
      const e = falling[i]; e.t += dt;
      if (still || e.t >= .2) { write(e, local.makeTranslation(0, -100, 0)); falling.splice(i,1); }
      else write(e, local.makeScale(1, Math.max(.04, 1 - e.t / .2), 1));
    }
    if (still) motes.length = 0;
    for (let i = motes.length-1; i >= 0; i--) { motes[i].t += dt; if (motes[i].t >= .72) motes.splice(i,1); }
    dust.visible = !!motes.length; dust.count = motes.length;
    for (const [i,m] of motes.entries()) {
      const f = m.t/.72, radius = .2 + f * 1.1, size = (1-f) * (1.45 + .4*Math.sin(m.angle));
      local.makeScale(size,size,size).setPosition(m.x + Math.cos(m.angle)*radius, .55 + f*(.9+.4*Math.sin(m.angle)), m.z + Math.sin(m.angle)*radius);
      dust.setMatrixAt(i,local);
    }
    if (motes.length) dust.instanceMatrix.needsUpdate = true;
  }
  return {register,step,snapshot:() => herd.map(({kind,x,z,act,gone}) => ({kind,x,z,act,gone}))};
}
