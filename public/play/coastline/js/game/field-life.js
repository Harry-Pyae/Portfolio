import * as T from "../vendor/three-0.186.1/three.module.js";

// One set of slots per mounted world. Restarting the drive keeps its tracks.
export function fieldLife(world) {
  const grid = new Map(), herd = [], falling = [], motes = [];
  const key = (x, z) => x * 100000 + z;
  const pose = new T.Matrix4(), transform = new T.Matrix4(), local = new T.Matrix4();
  const dust = new T.InstancedMesh(new T.BoxGeometry(.14, .14, .14), new T.MeshLambertMaterial({color: "#e4d3ae"}), 32);
  dust.name = "Field dust"; dust.visible = false; dust.frustumCulled = false; world.add(dust);
  let time = 0, lastGraze = -1;

  function register(kind, matrices, meshes) {
    if (!meshes) return;
    for (const [i, matrix] of matrices.entries()) {
      const x = matrix.elements[12], z = matrix.elements[14], animal = kind === "Sheep" || kind === "Cow";
      const entry = {kind, i, matrix, meshes, x, z, animal, gone: false, t: 0};
      const k = key(Math.floor(x / 12), Math.floor(z / 12));
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(entry);
      if (animal) herd.push(entry);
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
    time += dt;
    if (Math.abs(state.v) > .18) {
      const gx = Math.floor(state.x / 12), gz = Math.floor(state.z / 12);
      const dx = Math.sin(state.yaw), dz = Math.cos(state.yaw);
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
    if (time - lastGraze > .1) {
      lastGraze = time;
      for (const e of herd) {
        if (e.gone || Math.abs(e.x-state.x) > 85 || Math.abs(e.z-state.z) > 85) continue;
        const phase = still ? 0 : Math.sin(time * .85 + e.i * 2.4);
        local.makeRotationX(.09 * phase);
        local.elements[14] = .36 * phase;
        write(e, local);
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
  return {register,step};
}
