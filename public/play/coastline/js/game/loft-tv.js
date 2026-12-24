/*
  THE TELEVISION in the loft: a small canvas redrawn ten times a second while
  it is on, and only while someone is in the room. Each press goes round the
  channels and then off. A channel is one draw(c, t) in a 320 x 180 picture;
  glow is roughly what the picture throws into the room.
*/
import * as T from "../vendor/three-0.186.1/three.module.js";

const A = 320, B = 180, TAU = Math.PI * 2;
const disc = (c, x, y, r, hex) => { c.fillStyle = hex; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const fill = (c, a, b, y0 = 0, y1 = B) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, y0, A, y1 - y0); };
const text = (c, s, x, y, size, hex = "#fff", align = "left", face = "600") => { c.font = `${face} ${size}px system-ui, sans-serif`; c.textAlign = align; c.fillStyle = hex; c.fillText(s, x, y); };
function pup(c, x, y, s, hex, ear, t) {   // a small dog, running to the right
  const run = Math.sin(t * 14); c.save(); c.translate(x, y - Math.abs(run) * 4 * s); c.scale(s, s); c.fillStyle = hex;
  for (const [lx, f] of [[-13, run], [-8, -run], [9, run], [14, -run]]) { c.save(); c.translate(lx, 6); c.rotate(f * .7); c.fillRect(-2.5, 0, 5, 13); c.restore(); }
  c.beginPath(); c.ellipse(0, 0, 20, 10, 0, 0, TAU); c.fill(); c.save(); c.translate(-19, -4); c.rotate(-.7 + Math.sin(t * 22) * .4); c.fillRect(-10, -2, 11, 4); c.restore();
  disc(c, 21, -11, 9, hex); c.beginPath(); c.ellipse(29, -8, 6, 4.5, 0, 0, TAU); c.fill(); disc(c, 34, -9, 2, "#1c1512"); disc(c, 24, -13, 1.6, "#1c1512"); c.fillStyle = ear; c.beginPath(); c.ellipse(15, -12, 4, 8, .4 + run * .3, 0, TAU); c.fill(); c.restore();
}
const CHANNELS = [
  { glow: "#8fb6e8", draw(c, t, w) {   // the harbour weather
    fill(c, "#3f78b8", "#9cc7e6"); c.fillStyle = "#6fa06a"; c.beginPath(); c.moveTo(0, 150); for (let x = 0; x <= A; x += 20) c.lineTo(x, 142 + 12 * Math.sin(x * .021 + 1)); c.lineTo(A, B); c.lineTo(0, B); c.fill();
    disc(c, 246, 54, 22 + Math.sin(t * 2), "#ffd86b"); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + t * .3; c.strokeStyle = "#ffe59a"; c.lineWidth = 3; c.beginPath(); c.moveTo(246 + Math.cos(a) * 29, 54 + Math.sin(a) * 29); c.lineTo(246 + Math.cos(a) * 36, 54 + Math.sin(a) * 36); c.stroke(); }
    for (const [x, y, s] of [[60, 50, 1], [150, 34, .7]]) { const q = (x + t * 7 * s) % 380 - 30; for (const [a, b, r] of [[-15, 3, 11], [0, -3, 15], [16, 3, 12]]) disc(c, q + a * s, y + b * s, r * s, "#fff"); }
    c.fillStyle = "rgba(16,34,60,.72)"; c.fillRect(0, 124, A, 34); text(c, w[0], 14, 146, 15); } },
  { glow: "#a8d08a", draw(c, t) {   // the dog race
    fill(c, "#8fcbe8", "#cfeaf2", 0, 80); c.fillStyle = "#c9b18a"; c.fillRect(0, 62, A, 20); for (let i = 0; i < 46; i++) disc(c, (i * 37) % A, 66 + (i * 13) % 11 - Math.abs(Math.sin(t * 5 + i)) * 2, 3.4, ["#cf5a3a", "#e6c07a", "#1f4a5a", "#f3e9da"][i % 4]); fill(c, "#6fae57", "#4f8f45", 80);
    c.strokeStyle = "#ffffff88"; c.lineWidth = 2; for (let i = 0; i < 6; i++) { const x = A - (t * 150 + i * 70) % 420; c.beginPath(); c.moveTo(x + 24, 80); c.lineTo(x, B); c.stroke(); }
    pup(c, 118 + 26 * Math.sin(t * .7), 112, 1.05, "#c9853f", "#6b3f1f", t); pup(c, 160 + 30 * Math.sin(t * .5 + 2), 136, 1.15, "#4a4f55", "#23272b", t + .2); pup(c, 100 + 24 * Math.sin(t * .6 + 4), 160, 1.2, "#efe6d6", "#b9a88c", t + .4); disc(c, 252 + 22 * Math.sin(t * .9), 150 - Math.abs(Math.sin(t * 4)) * 26, 7, "#d94f45"); } },
  { glow: "#e8b27a", draw(c, t) {   // noodles, slowly
    fill(c, "#5b3a2c", "#8a5b3f"); c.fillStyle = "#b98353"; c.fillRect(0, 128, A, 52); disc(c, 160, 128, 66, "#f3e9da"); c.fillStyle = "#b98353"; c.fillRect(80, 60, 160, 52); c.fillStyle = "#e9dccb"; c.beginPath(); c.ellipse(160, 112, 68, 17, 0, 0, TAU); c.fill(); c.fillStyle = "#b5622f"; c.beginPath(); c.ellipse(160, 112, 60, 13, 0, 0, TAU); c.fill();
    c.strokeStyle = "#f4d58e"; c.lineWidth = 3; const lift = 26 + 22 * Math.sin(t * .8); for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(150 + i * 4, 112); c.quadraticCurveTo(152 + i * 3 + Math.sin(t * 2 + i) * 4, 100 - lift * .5, 160 + i * 1.6, 100 - lift); c.stroke(); }
    c.strokeStyle = "#3a241b"; c.lineWidth = 4; for (const e of [-3, 5]) { c.beginPath(); c.moveTo(152, 98 - lift + e); c.lineTo(262, 52 - lift + e * 1.8); c.stroke(); } disc(c, 122, 110, 10, "#fff6e6"); disc(c, 122, 110, 5, "#f0a62f"); for (const x of [196, 206, 188]) disc(c, x, 113, 3.4, "#6fae57");
    for (let i = 0; i < 6; i++) { const h = (t * .22 + i / 6) % 1; c.globalAlpha = .22 * (1 - h); disc(c, 120 + i * 16 + Math.sin(h * 6 + i) * 9, 96 - h * 74, 7 + h * 11, "#fff"); } c.globalAlpha = 1; } },
  { glow: "#7f93c9", draw(c, t) {   // the late film: a lighthouse, and the last boat in
    fill(c, "#121b34", "#33507a"); for (let i = 0; i < 36; i++) { c.globalAlpha = .4 + .4 * Math.sin(t * 1.3 + i); disc(c, (i * 71) % A, (i * 29) % 88, .9, "#fff"); } c.globalAlpha = 1;
    c.fillStyle = "#0f2238"; c.fillRect(0, 118, A, 62); const a = t * .8, s = Math.sin(a); c.globalAlpha = .1 + .18 * Math.abs(Math.cos(a)); c.fillStyle = "#ffe9a8"; c.beginPath(); c.moveTo(250, 58); c.lineTo(250 + s * 330, 26); c.lineTo(250 + s * 330, 96); c.fill(); c.globalAlpha = 1;
    c.fillStyle = "#e9e2d2"; c.beginPath(); c.moveTo(241, 126); c.lineTo(245, 64); c.lineTo(255, 64); c.lineTo(259, 126); c.fill(); c.fillStyle = "#a63c2c"; c.fillRect(243, 82, 14, 12); c.fillRect(244, 52, 12, 4); disc(c, 250, 59, 4, "#ffe9a8"); c.fillStyle = "#0a1626"; c.beginPath(); c.ellipse(252, 132, 44, 12, 0, 0, TAU); c.fill();
    const x = (t * 11) % 400 - 60, y = 142 + Math.sin(t * 1.6) * 2; c.fillStyle = "#0a1220"; c.beginPath(); c.moveTo(x - 24, y); c.lineTo(x + 28, y); c.lineTo(x + 20, y + 11); c.lineTo(x - 19, y + 11); c.fill(); c.fillRect(x - 12, y - 11, 20, 11); c.fillStyle = "#ffcf7a"; for (const e of [-8, 0]) c.fillRect(x + e, y - 8, 5, 5);
    c.fillStyle = "#000"; c.fillRect(0, 0, A, 17); c.fillRect(0, 163, A, 17); } },
  { glow: "#ff9a4a", draw(c, t) {   // a log fire, all night
    fill(c, "#1a0d08", "#3a1a0e"); c.fillStyle = "#4b2f22"; for (const [x, y, r] of [[92, 150, .1], [124, 158, -.08], [108, 142, -.14]]) { c.save(); c.translate(x, y); c.rotate(r); c.fillRect(0, 0, 120, 14); c.restore(); }
    c.globalCompositeOperation = "lighter"; for (let i = 0; i < 26; i++) { const h = (t * (.7 + (i % 5) * .12) + i * .137) % 1, x = 160 + Math.sin(i * 2.4) * 52 * (1 - h * .6) + Math.sin(t * 5 + i) * 5; c.globalAlpha = .34 * (1 - h); disc(c, x, 148 - h * 96, 22 * (1 - h) + 5, h < .35 ? "#ffcf5e" : "#e8551f"); } c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; } },
  { glow: "#4fb0c4", draw(c, t) {   // under the sea
    fill(c, "#1f86a8", "#0b3555"); c.globalAlpha = .1; c.fillStyle = "#fff"; for (let i = 0; i < 5; i++) { const x = 30 + i * 64 + Math.sin(t * .4 + i) * 14; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 26, 0); c.lineTo(x - 18, B); c.lineTo(x - 62, B); c.fill(); } c.globalAlpha = 1;
    c.fillStyle = "#d8c08a"; c.fillRect(0, 164, A, 16); c.strokeStyle = "#2f8f63"; c.lineWidth = 6; c.lineCap = "round"; for (let i = 0; i < 9; i++) { const x = 18 + i * 37; c.beginPath(); c.moveTo(x, 168); c.quadraticCurveTo(x + Math.sin(t + i) * 9, 142, x + Math.sin(t + i + .6) * 14, 118 + (i % 3) * 12); c.stroke(); }
    for (let i = 0; i < 9; i++) { const d = i % 2 ? 1 : -1, x = ((t * (16 + i * 4) * d + i * 90) % 380 + 380) % 380 - 30, y = 34 + (i * 31) % 100 + Math.sin(t * 1.4 + i) * 5, s = .7 + (i % 3) * .25; c.fillStyle = ["#ffb03b", "#ff7d6b", "#f7e06e"][i % 3]; c.beginPath(); c.ellipse(x, y, 13 * s, 7.5 * s, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(x - d * 10 * s, y); c.lineTo(x - d * 20 * s, y - 7 * s); c.lineTo(x - d * 20 * s, y + 7 * s); c.fill(); disc(c, x + d * 7 * s, y - 1.5 * s, 1.7 * s, "#1c1512"); } } }
];

export function createTelly(words) {
  const canvas = document.createElement("canvas"); canvas.width = A; canvas.height = B; const c = canvas.getContext("2d"), texture = new T.CanvasTexture(canvas); texture.colorSpace = T.SRGBColorSpace; texture.generateMipmaps = false; texture.minFilter = T.LinearFilter;
  const glow = new T.Color("#000"), hue = new T.Color(); let channel = -1, since = 0, wait = 0, clock = 0;
  const draw = () => {
    if (channel < 0) { fill(c, "#0c0e12", "#15181e"); } else {
      const q = CHANNELS[channel]; c.save(); q.draw(c, clock, words.lines); c.restore();
      if (since < 2.6) { c.globalAlpha = Math.min(1, (2.6 - since) * 2); c.fillStyle = "rgba(10,12,18,.72)"; c.fillRect(10, 10, 14 + 9 * words.names[channel].length, 26); text(c, `${channel + 1}  ${words.names[channel]}`, 18, 28, 14); c.globalAlpha = 1; }
    }
    texture.needsUpdate = true;
  };
  draw();
  return {
    texture, glow, count: CHANNELS.length, get on() { return channel >= 0; }, get channel() { return channel; }, name: () => channel < 0 ? "" : words.names[channel],
    next() { channel = channel + 1 >= CHANNELS.length ? -1 : channel + 1; since = 0; wait = 0; draw(); return channel; },
    off() { channel = -1; draw(); },
    step(dt, t) { if (channel < 0) return; clock += dt; since += dt; glow.copy(hue.set(CHANNELS[channel].glow)).multiplyScalar(.85 + .15 * Math.sin(t * 7) * Math.sin(t * 2.3)); wait -= dt; if (wait <= 0) { wait = .1; draw(); } }
  };
}
