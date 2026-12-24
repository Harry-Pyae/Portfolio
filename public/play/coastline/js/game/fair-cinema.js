/*
  THE OPEN-AIR SCREEN, on the east side of the fair: a sheet between two masts,
  deckchairs, and three short films drawn on a small canvas ten times a second,
  only while the party is at the fair. In the district's own metres.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";

const X = 1036.4, Z = 1445, W = 7.6, H = 3.7, Y = 3.45, PI = Math.PI;
const CW = 320, CH = 156;

const REELS = {
  // A crab with a chip, and the gull that wants it.
  tide(c, s) {
    c.fillStyle = "#bfe3e6"; c.fillRect(0, 0, CW, CH); c.fillStyle = "#f6cf8a"; c.beginPath(); c.arc(250, 44, 18, 0, 7); c.fill();
    c.fillStyle = "#4f97a3"; c.fillRect(0, 74, CW, 30); c.strokeStyle = "#e9fbf8"; c.lineWidth = 3; c.beginPath(); for (let x = 0; x <= CW; x += 8) c.lineTo(x, 102 + 3 * Math.sin(x * .06 + s * 1.6)); c.stroke();
    c.fillStyle = "#ecd2a0"; c.fillRect(0, 104, CW, 52);
    const x = 160 + 118 * Math.sin(s * .55), way = Math.cos(s * .55) > 0 ? 1 : -1, k = Math.sin(s * 14) * 3;
    c.strokeStyle = "#c9472f"; c.lineWidth = 3; for (const e of [-1, 1]) for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(x + e * 10, 132); c.lineTo(x + e * (17 + i * 4), 143 + (i % 2 ? k : -k)); c.stroke(); }
    c.fillStyle = "#dc5a3d"; c.beginPath(); c.ellipse(x, 130, 16, 10, 0, 0, 7); c.fill(); for (const e of [-1, 1]) { c.beginPath(); c.arc(x + e * 21, 119, 6, 0, 7); c.fill(); c.fillStyle = "#23303c"; c.beginPath(); c.arc(x + e * 5, 119, 2.4, 0, 7); c.fill(); c.fillStyle = "#dc5a3d"; }
    c.fillStyle = "#ffd76a"; c.fillRect(x + 19 * way, 100, 4, 17);
    const g = x - way * (58 + 12 * Math.sin(s * 2)), hop = Math.abs(Math.sin(s * 5)) * 9; c.save(); c.translate(g, 128 - hop); c.scale(way, 1); c.strokeStyle = "#e09a3e"; c.lineWidth = 2.4; for (const l of [-3, 4]) { c.beginPath(); c.moveTo(l, 8); c.lineTo(l, 18); c.stroke(); }
    c.fillStyle = "#ffffff"; c.beginPath(); c.ellipse(0, 0, 17, 9, -.2, 0, 7); c.fill(); c.beginPath(); c.arc(14, -11, 7, 0, 7); c.fill(); c.fillStyle = "#8d9aa3"; c.beginPath(); c.ellipse(-4, -2, 13, 5, -.25, 0, 7); c.fill(); c.fillStyle = "#e09a3e"; c.beginPath(); c.moveTo(20, -13); c.lineTo(31, -9); c.lineTo(20, -7); c.fill(); c.fillStyle = "#23303c"; c.fillRect(15, -14, 3, 3); c.restore();
  },
  // The night boat, and the light that brings it in.
  ferry(c, s) {
    const g = c.createLinearGradient(0, 0, 0, 110); g.addColorStop(0, "#0f2238"); g.addColorStop(1, "#2f5d73"); c.fillStyle = g; c.fillRect(0, 0, CW, CH);
    c.fillStyle = "#e9f4ec"; for (let i = 0; i < 38; i++) { c.globalAlpha = .35 + .6 * Math.abs(Math.sin(s * .7 + i)); c.fillRect((i * 89) % CW, (i * 47) % 84, 2, 2); } c.globalAlpha = 1;
    const a = s * .9, sweep = Math.sin(a); c.fillStyle = `rgba(255,236,170,${.12 + .22 * Math.max(0, -sweep)})`; c.beginPath(); c.moveTo(270, 46); c.lineTo(270 - 260 * Math.abs(Math.cos(a)) - 40, 46 - 34); c.lineTo(270 - 260 * Math.abs(Math.cos(a)) - 40, 46 + 40); c.fill();
    c.fillStyle = "#1a2f34"; c.beginPath(); c.moveTo(228, 116); c.quadraticCurveTo(270, 84, 322, 116); c.fill(); c.fillStyle = "#f1ead8"; c.fillRect(263, 52, 14, 48); c.fillStyle = "#cf5a3f"; c.fillRect(263, 64, 14, 9); c.fillRect(263, 82, 14, 9); c.fillStyle = "#ffe79a"; c.fillRect(265, 42, 10, 9);
    c.fillStyle = "#16384a"; c.fillRect(0, 110, CW, 46); c.strokeStyle = "rgba(220,240,240,.35)"; c.lineWidth = 2; for (let j = 0; j < 4; j++) { c.beginPath(); for (let x = 0; x <= CW; x += 10) c.lineTo(x, 118 + j * 10 + 2 * Math.sin(x * .05 + s * (1 + j * .3) + j)); c.stroke(); }
    const x = -40 + 250 * Math.min(1, (s % 20) / 16), y = 112 + 2 * Math.sin(s * 1.8); c.save(); c.translate(x, y); c.rotate(.03 * Math.sin(s * 1.4)); c.fillStyle = "#e8e2d0"; c.beginPath(); c.moveTo(-34, -8); c.lineTo(38, -8); c.lineTo(28, 8); c.lineTo(-28, 8); c.fill(); c.fillStyle = "#2f7a78"; c.fillRect(-32, -2, 62, 4); c.fillStyle = "#f8f3e4"; c.fillRect(-20, -22, 38, 14); c.fillStyle = "#cf5a3f"; c.fillRect(-6, -34, 9, 12); c.fillStyle = "#ffdf8c"; for (let i = 0; i < 4; i++) c.fillRect(-16 + i * 9, -18, 5, 6);
    c.fillStyle = "rgba(230,235,235,.4)"; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(-2 - i * 9, -40 - i * 7 + Math.sin(s + i), 4 + i * 2, 0, 7); c.fill(); } c.restore();
  },
  // Two dogs, one stick, and neither lets go.
  stick(c, s) {
    c.fillStyle = "#cfe6d6"; c.fillRect(0, 0, CW, CH); c.fillStyle = "#9fc39a"; for (let i = 0; i < 6; i++) { const x = ((i * 80 - s * 16) % 460 + 460) % 460 - 70; c.beginPath(); c.arc(x, 128, 48, PI, 0); c.fill(); } c.fillStyle = "#7fa863"; c.fillRect(0, 122, CW, 34);
    const pull = 16 * Math.sin(s * 1.7), run = s * 11, dog = (x, flip, coat, ear, sock, size) => { c.save(); c.translate(x, 134 - Math.abs(Math.sin(run)) * 3); c.scale(flip * size, size); c.lineCap = "round"; for (const [l, o] of [[-14, 0], [-8, 2], [9, 1], [14, 3]]) { c.lineWidth = 5.5; c.strokeStyle = coat; c.beginPath(); c.moveTo(l, -10); c.lineTo(l - 4 + 4 * Math.sin(run + o), -1); c.stroke(); c.strokeStyle = sock; c.beginPath(); c.moveTo(l - 4 + 4 * Math.sin(run + o), -1); c.lineTo(l - 3 + 4 * Math.sin(run + o), 1); c.stroke(); }
      c.fillStyle = coat; c.beginPath(); c.ellipse(0, -17, 20, 11, -.12, 0, 7); c.fill(); c.beginPath(); c.arc(22, -25, 11, 0, 7); c.fill(); c.fillStyle = sock; c.beginPath(); c.ellipse(30, -21, 6, 4.5, 0, 0, 7); c.fill(); c.fillStyle = ear; c.beginPath(); c.ellipse(16, -30, 5, 9, .5, 0, 7); c.fill(); c.strokeStyle = coat; c.lineWidth = 5; c.beginPath(); c.moveTo(-18, -22); c.quadraticCurveTo(-29, -30, -27, -40 + 5 * Math.sin(run * 1.5)); c.stroke(); c.fillStyle = "#1d2226"; c.beginPath(); c.arc(25, -28, 2, 0, 7); c.arc(35, -22, 2.4, 0, 7); c.fill(); c.restore(); };
    c.strokeStyle = "#7a5236"; c.lineWidth = 6; c.lineCap = "round"; c.beginPath(); c.moveTo(112 + pull, 110); c.lineTo(208 + pull, 106); c.stroke(); dog(84 + pull, 1, "#f1e3c8", "#b9743f", "#ffffff", 1.12); dog(236 + pull, -1, "#39414b", "#23292f", "#ffffff", .92);
  }
};

export function createCinema({ k, group, obstacle, bulbs, pools, words, choose, visit, chime, low }) {
  const WOOD = "#7d5a40", DARK = "#2a3338", stripes = [["#2c5f8a", "#fff0d8"], ["#d9703f", "#fff0d8"], ["#3f8f7a", "#fff0d8"]];
  // Masts with stays, the frame, and a skirt under the sheet.
  for (const s of [-1, 1]) { const z = Z + s * (W / 2 + .35); k.post(X, 3.2, z, .11, 6.4, WOOD); k.ball(X, 6.5, z, .17, "#e6bf55"); k.box(X, .22, z, 1.7, .24, .3, DARK); obstacle(X, z, .35); }
  for (const y of [Y - H / 2 - .1, Y + H / 2 + .1]) k.box(X, y, Z, .1, .1, W + .7, DARK); k.box(X + .05, Y, Z, .04, H + .1, W + .1, "#4a4f55"); k.box(X, 1, Z, .05, 1, W, "#2c5f8a"); for (let i = 0; i < 10; i++) k.box(X - .03, 1, Z - W / 2 + .38 + i * .76, .02, 1, .36, "#fff0d8");
  // Deckchairs: canvas slung between two frames. The party's own bench stands in the front row.
  const chair = (x, z, i) => {
    const [a, b] = stripes[i % 3];
    for (const s of [-.32, .32]) { k.add(new T.BoxGeometry(1.25, .045, .05).rotateZ(-.62).translate(x, .5, z + s), WOOD); k.add(new T.BoxGeometry(1.05, .045, .05).rotateZ(.52).translate(x + .08, .34, z + s), WOOD); }
    for (let j = 0; j < 4; j++) { k.add(new T.BoxGeometry(.72, .02, .145).rotateZ(-.24).translate(x + .12, .37, z - .218 + j * .145), j % 2 ? a : b); k.add(new T.BoxGeometry(.7, .02, .145).rotateZ(-1.02).translate(x - .38, .73, z - .218 + j * .145), j % 2 ? a : b); }
  };
  const off = []; let n = 0;
  for (const [x, zs] of [[1028.3, [1441.2, 1442.4, 1447.6, 1448.8]], [1026, [1440.6, 1441.8, 1448.2, 1449.4]]]) for (const z of zs) { chair(x, z, n++); off.push([x, z, .85]); obstacle(x, z, .45); }
  const seat = { x: 1028.2, z: Z, yaw: PI / 2, r: 2.2, kind: "film", label: () => words.filmSeat, where: () => words.cinema };
  k.box(seat.x - .1, .3, Z, .5, .42, 1.9, WOOD); k.box(seat.x - .1, .54, Z, .56, .07, 2, "#d9703f"); k.add(new T.BoxGeometry(.09, .62, 2).rotateZ(.16).translate(seat.x - .42, .84, Z), "#c25f33"); off.push([seat.x - .1, Z, 1.05]);
  // The projector, on a cart with two reels, and the board that says what is on.
  const px = 1023.6, pz = 1447.4; k.box(px, .72, pz, .7, .06, .6, WOOD); for (const a of [-.28, .28]) for (const b of [-.22, .22]) k.box(px + a, .36, pz + b, .05, .72, .05, DARK); k.box(px, .98, pz, .55, .42, .3, "#3f6f8a"); k.add(new T.CylinderGeometry(.07, .09, .2, 12).rotateZ(PI / 2).translate(px + .36, 1, pz), DARK); for (const s of [-.17, .19]) k.add(new T.TorusGeometry(.17, .03, 6, 18).translate(px + s, 1.36, pz), DARK); off.push([px, pz, .8]); obstacle(px, pz, .5);
  const bx = 1024.2, bz = 1441.6; k.box(bx, .7, bz, .07, 1.1, .8, WOOD); k.box(bx - .05, .78, bz, .03, .84, .68, "#1d2a2e"); for (let i = 0; i < 3; i++) k.box(bx - .07, 1.02 - i * .22, bz, .02, .06, .46 - (i % 2) * .1, "#f0e6cc"); off.push([bx, bz, .6]);
  for (const z of [Z - 6.2, Z + 6.2]) { k.post(1022.6, 2.1, z, .06, 4.2, WOOD); obstacle(1022.6, z, .2); }
  bulbs([[[X, 6.2, Z - W / 2 - .35], [1022.6, 4.1, Z - 6.2]], [[X, 6.2, Z + W / 2 + .35], [1022.6, 4.1, Z + 6.2]]], { spacing: low ? 1.4 : .7, sag: .09, radius: .06 }); pools.push([1027, Z, 6]);

  const cv = document.createElement("canvas"); cv.width = CW; cv.height = CH; const c = cv.getContext("2d");
  const map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace;
  const sheet = new T.Mesh(new T.PlaneGeometry(W, H).rotateY(-PI / 2).translate(X - .06, Y, Z), new T.MeshBasicMaterial({ map, toneMapped: false })); sheet.name = "Open-air screen"; group.add(sheet);
  const beam = new T.Mesh(new T.ConeGeometry(1, 1, 4, 1, true).rotateY(PI / 4).translate(0, -.5, 0), new T.MeshBasicMaterial({ color: "#fff2d0", transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide })); beam.name = "Projector beam";
  { const from = new T.Vector3(px + .46, 1, pz), to = new T.Vector3(X - .1, Y, Z), l = from.distanceTo(to); beam.scale.set(H * .7, l, W * .7); beam.position.copy(from); beam.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), to.sub(from).normalize()); group.add(beam); }
  let film = "tide", t = 3, tick = 0, watching = false;
  const draw = () => { REELS[film](c, t); map.needsUpdate = true; };
  draw();
  // A still from each film for the card.
  const still = (id) => { const p = document.createElement("canvas"); p.width = 160; p.height = 120; const q = p.getContext("2d"); q.scale(120 / CH, 120 / CH); q.translate(-(CW - 160 * CH / 120) / 2, 0); REELS[id](q, id === "ferry" ? 9 : 2.2); return p; };
  return {
    seat, off, get watching() { return watching; }, seated(kind) { watching = kind === "film"; },
    action: { x: bx - 1, z: bz, r: 1.5, label: () => words.pickFilm, run: () => choose({ title: words.cinema, options: Object.keys(REELS).map((id) => ({ id, name: words.films[id][0], price: words.films[id][1], picture: () => still(id) })), done: (id) => { film = id; t = 0; draw(); chime(620); return words.films[id][2]; } }) },
    frame(eye, focus, aspect) { const d = aspect < .8 ? 7.4 : 4.1; eye.set(seat.x - d, 2.35, Z); focus.set(X, aspect < .8 ? 2.7 : 2.95, Z); },
    // Dimmer after dark: the glow over the finished frame lifts it again.
    paint(m) { beam.material.opacity = .014 * m; sheet.material.color.setScalar(.86 - .36 * m); },
    step(dt, calm, here) { beam.visible = here === "fair"; if (here !== "fair" || calm) return; t += dt; if ((tick += dt) > .1) { tick = 0; draw(); } }
  };
}
