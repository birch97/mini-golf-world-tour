/* Mini Golf World Tour: rendering, input, camera, audio and game flow. */
(function () {
'use strict';
const C = window.Course, T = window.THREE;
const { SITE, BASE, R, CUPR, MAXV } = C;
const $ = id => document.getElementById(id);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = C.clamp, smooth = C.smooth;
const isTouch = matchMedia('(pointer:coarse)').matches;
let store = null; try { store = window.localStorage; store.getItem('x'); } catch (e) { store = null; }
const sget = k => { try { return store ? store.getItem(k) : null; } catch (e) { return null; } };
const sset = (k, v) => { try { store && store.setItem(k, v); } catch (e) {} };
let COURSE = C.courses[sget('rmg.course')] ? sget('rmg.course') : 'roseto';
let holes = C.courses[COURSE].holes;

/* ---------------- noise ---------------- */
function hash(x, y) { let h = x * 374761393 + y * 668265263; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, o = 4) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= 0.5; } return s; }
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

/* ---------------- renderer ---------------- */
const canvas = $('c');
const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let QUAL = +(sget('rmg.q') ?? (isTouch ? 1 : 2)); if (!(QUAL >= 0 && QUAL <= 2)) QUAL = isTouch ? 1 : 2;
const PR = () => Math.min(devicePixelRatio || 1, [1, 1.5, 2][QUAL]);
renderer.setPixelRatio(PR());
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const maxAniso = renderer.capabilities.getMaxAnisotropy();
const scene = new T.Scene();
let W = new T.Group(); scene.add(W); // the current course's world
const FOGC = new T.Color('#d2d7cf');
scene.fog = new T.Fog(FOGC, 320, 3800);
const camera = new T.PerspectiveCamera(52, innerWidth / innerHeight, 0.05, 9000);
camera.position.set(100, 120, 260);

/* ---------------- textures ---------------- */
const PAL = () => (WORLDS[COURSE] && WORLDS[COURSE].palette) || ['#c42f5c', '#0a568f'];
function ctex(w, h, draw, rep, srgb = true) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'); draw(g, w, h);
  const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = maxAniso;
  if (srgb) t.colorSpace = T.SRGBColorSpace; if (rep) t.repeat.set(rep, rep); return t;
}
function speckle(g, w, h, n, cols, r0, r1) { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; const r = r0 + rnd() * (r1 - r0); g.fillRect(rnd() * w, rnd() * h, r, r); } }
const TX = {};
TX.felt = ctex(256, 256, (g, w, h) => { g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, ['#ffffff', '#e2e2e2', '#d4d4d4', '#ebebeb'], 1, 2.2); });
TX.grass = ctex(256, 256, (g, w, h) => { g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { const v = 200 + rnd() * 55 | 0; g.fillStyle = `rgb(${v},${v},${v})`; const x = rnd() * w, y = rnd() * h; g.fillRect(x, y, 1.2, 3 + rnd() * 3); } });
TX.wood = ctex(256, 64, (g, w, h) => { g.fillStyle = '#8a5a33'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 1) { g.fillStyle = `rgba(${60 + rnd() * 40 | 0},${35 + rnd() * 20 | 0},15,${0.15 + rnd() * 0.25})`; g.fillRect(0, y, w, 1); } for (let i = 0; i < 14; i++) { g.strokeStyle = 'rgba(40,22,10,.35)'; g.beginPath(); const y = rnd() * h; g.moveTo(0, y); g.bezierCurveTo(w * .3, y + rnd() * 6 - 3, w * .6, y + rnd() * 6 - 3, w, y); g.stroke(); } g.fillStyle = 'rgba(30,15,5,.5)'; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 2, h); });
TX.timber = ctex(256, 64, (g, w, h) => { g.fillStyle = '#7b6650'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y++) { g.fillStyle = `rgba(${90 + rnd() * 50 | 0},${80 + rnd() * 40 | 0},${60 + rnd() * 30 | 0},.25)`; g.fillRect(0, y, w, 1); } g.fillStyle = 'rgba(20,14,8,.55)'; for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 1.5); });
TX.stone = ctex(256, 128, (g, w, h) => { g.fillStyle = '#8f8473'; g.fillRect(0, 0, w, h); for (let y = 0, r = 0; y < h; y += 32, r++) for (let x = -(r % 2) * 32; x < w; x += 64) { const v = 175 + rnd() * 45 | 0; g.fillStyle = `rgb(${v},${v - 8},${v - 22})`; g.fillRect(x + 2, y + 2, 60, 28); g.fillStyle = 'rgba(0,0,0,.06)'; for (let k = 0; k < 30; k++) g.fillRect(x + 2 + rnd() * 58, y + 2 + rnd() * 26, 2, 2); } });
TX.rock = ctex(256, 256, (g, w, h) => { const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = fbm(x / 22, y / 22, 5), v = 120 + n * 120 | 0, i = (y * w + x) * 4; im.data[i] = v; im.data[i + 1] = v - 6; im.data[i + 2] = v - 16; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); g.strokeStyle = 'rgba(40,35,30,.35)'; for (let i = 0; i < 26; i++) { g.beginPath(); let x = rnd() * w, y = rnd() * h; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += rnd() * 30 - 15; y += rnd() * 30 - 15; g.lineTo(x, y); } g.stroke(); } });
TX.clay = ctex(256, 128, (g, w, h) => { g.fillStyle = '#b9a88e'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 2) { g.fillStyle = `rgba(${120 + rnd() * 60 | 0},${105 + rnd() * 50 | 0},${85 + rnd() * 40 | 0},.35)`; g.fillRect(x, 0, 2, h * (0.4 + rnd() * 0.6)); } });
TX.tile = ctex(256, 128, (g, w, h) => { for (let x = 0; x < w; x += 64) for (let y = 0; y < h; y += 64) { g.fillStyle = '#fbf6e9'; g.fillRect(x, y, 64, 64); g.strokeStyle = '#1f4fa0'; g.lineWidth = 5; g.strokeRect(x + 4, y + 4, 56, 56); g.fillStyle = '#f2c230'; g.beginPath(); g.moveTo(x + 32, y + 12); g.lineTo(x + 52, y + 32); g.lineTo(x + 32, y + 52); g.lineTo(x + 12, y + 32); g.fill(); g.fillStyle = '#1f4fa0'; g.beginPath(); g.arc(x + 32, y + 32, 9, 0, 7); g.fill(); g.fillStyle = '#2f8f4f'; [[16, 16], [48, 16], [16, 48], [48, 48]].forEach(([a, b]) => { g.beginPath(); g.arc(x + a, y + b, 4, 0, 7); g.fill(); }); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, y, 64, 1); g.fillRect(x, y, 1, 64); } });
TX.checker = ctex(128, 128, (g, w, h) => { for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) { g.fillStyle = (x + y) % 2 ? '#e5a9a3' : '#f6ece4'; g.fillRect(x * 16, y * 16, 16, 16); } g.fillStyle = 'rgba(0,0,0,.05)'; speckle(g, w, h, 900, ['rgba(0,0,0,.06)'], 1, 2); });
TX.confetti = ctex(256, 64, (g, w, h) => { g.fillStyle = '#fbf3f5'; g.fillRect(0, 0, w, h); const cs = ['#f7c6d9', '#bfe3f5', '#fff4c2', '#d9f2c9', '#e9d4f7']; for (let i = 0; i < 60; i++) { g.fillStyle = cs[i % 5]; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 7, 4.5, rnd() * 3, 0, 7); g.fill(); } });
TX.drystone = ctex(256, 128, (g, w, h) => { g.fillStyle = '#6e675c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const v = 140 + rnd() * 70 | 0; g.fillStyle = `rgb(${v},${v - 5},${v - 16})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 10 + rnd() * 14, 6 + rnd() * 7, rnd() * 0.5, 0, 7); g.fill(); } });
TX.iron = ctex(128, 64, (g, w, h) => { g.fillStyle = '#3a3634'; g.fillRect(0, 0, w, h); speckle(g, w, h, 1500, ['#4a4543', '#2c2928', '#5a3a2a'], 1, 2); });
TX.pavers = ctex(256, 256, (g, w, h) => { g.fillStyle = '#9b6a4c'; g.fillRect(0, 0, w, h); for (let y = 0, r = 0; y < h; y += 32, r++) for (let x = -(r % 2) * 32; x < w; x += 64) { const v = rnd(); g.fillStyle = `rgb(${200 + v * 30 | 0},${140 + v * 25 | 0},${100 + v * 20 | 0})`; g.fillRect(x + 2, y + 2, 60, 28); } });
TX.trav = ctex(256, 256, (g, w, h) => { g.fillStyle = '#e6dcc6'; g.fillRect(0, 0, w, h); speckle(g, w, h, 4000, ['#d9ccb2', '#efe6d2', '#cfc0a2'], 1, 3); g.strokeStyle = 'rgba(150,130,100,.25)'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); } });
TX.roof = ctex(128, 128, (g, w, h) => { g.fillStyle = '#a84a33'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) for (let x = (y / 16 % 2) * 8; x < w; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, '#9a3f2a'); gr.addColorStop(.5, '#d0704f'); gr.addColorStop(1, '#8c3824'); g.fillStyle = gr; g.fillRect(x, y, 15, 15); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, y + 13, 15, 3); } });
TX.stucco = ctex(256, 256, (g, w, h) => { g.fillStyle = '#efdcb8'; g.fillRect(0, 0, w, h); speckle(g, w, h, 6000, ['#e8d3ad', '#f5e6c8', '#e2caa0'], 1, 3); });
TX.stripe = ctex(128, 32, (g, w, h) => { for (let x = 0; x < w; x += 16) { g.fillStyle = (x / 16) % 2 ? '#ffffff' : '#2c6fb3'; g.fillRect(x, 0, 16, h); } });
TX.stripeR = ctex(128, 32, (g, w, h) => { for (let x = 0; x < w; x += 16) { g.fillStyle = (x / 16) % 2 ? '#ffffff' : '#c42f5c'; g.fillRect(x, 0, 16, h); } });
TX.sand = ctex(256, 256, (g, w, h) => { g.fillStyle = '#efdcae'; g.fillRect(0, 0, w, h); speckle(g, w, h, 7000, ['#e4cf9c', '#f7e9c4', '#d9c08a'], 1, 2); });
TX.asphalt = ctex(256, 256, (g, w, h) => { g.fillStyle = '#5c6064'; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, ['#6c7074', '#4c5054', '#787c80'], 1, 2); });
TX.net = ctex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(240,236,225,.9)'; g.lineWidth = 2; for (let i = 0; i <= w; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } });
TX.waterN = (() => { const s = 256, cv = document.createElement('canvas'); cv.width = cv.height = s; const g = cv.getContext('2d'), im = g.createImageData(s, s); const H = new Float32Array(s * s); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) H[y * s + x] = fbm(x / 18, y / 18, 4) + 0.3 * Math.sin((x + y) / 7); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const dx = H[y * s + (x + 1) % s] - H[y * s + (x - 1 + s) % s], dy = H[((y + 1) % s) * s + x] - H[((y - 1 + s) % s) * s + x]; const i = (y * s + x) * 4; im.data[i] = 128 + dx * 300; im.data[i + 1] = 128 + dy * 300; im.data[i + 2] = 255; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; return t; })();
TX.fall = ctex(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); g.fillStyle = 'rgba(200,230,245,.6)'; g.fillRect(0, 0, w, h); for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + rnd() * 0.6})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 10 + rnd() * 40); } });
TX.ball = ctex(128, 64, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.05)'; for (let y = 2; y < h; y += 5) for (let x = (y % 10 ? 2 : 4.5); x < w; x += 5) { g.beginPath(); g.arc(x, y, 1.4, 0, 7); g.fill(); } g.fillStyle = '#c42f5c'; g.fillRect(0, h / 2 - 3, w, 6); });
TX.cloud = ctex(256, 128, (g, w, h) => { for (let i = 0; i < 26; i++) { const x = 40 + rnd() * 176, y = 50 + rnd() * 40, r = 18 + rnd() * 30; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } });
TX.marble = ctex(256, 256, (g, w, h) => { const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = fbm(x / 40, y / 40, 5), vein = Math.pow(1 - Math.abs(Math.sin((x * 0.6 + y * 0.9) / 34 + n * 7)), 22), v = 236 + n * 16 - vein * 70, i = (y * w + x) * 4; im.data[i] = v; im.data[i + 1] = v; im.data[i + 2] = v + 3; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); });
TX.brick = ctex(256, 128, (g, w, h) => { g.fillStyle = '#d9c7a8'; g.fillRect(0, 0, w, h); for (let y = 0, r = 0; y < h; y += 16, r++) for (let x = -(r % 2) * 16; x < w; x += 32) { const v = rnd(); g.fillStyle = `rgb(${168 + v * 40 | 0},${82 + v * 30 | 0},${52 + v * 18 | 0})`; g.fillRect(x + 1.5, y + 1.5, 29, 13); } });
TX.gilded = ctex(256, 64, (g, w, h) => { g.fillStyle = '#4a2c18'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 64) { g.fillStyle = '#2f4a3a'; g.fillRect(x + 6, 8, 52, h - 16); g.strokeStyle = '#e2b93b'; g.lineWidth = 3; g.strokeRect(x + 6, 8, 52, h - 16); g.strokeRect(x + 14, 16, 36, h - 32); } g.fillStyle = '#e2b93b'; g.fillRect(0, 0, w, 3); g.fillRect(0, h - 3, w, 3); });
TX.hedge = ctex(128, 128, (g, w, h) => { g.fillStyle = '#21402a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = `hsl(${105 + rnd() * 30},${35 + rnd() * 25}%,${16 + rnd() * 22}%)`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 2 + rnd() * 3, 1 + rnd() * 2, rnd() * 3, 0, 7); g.fill(); } });
TX.poly = ctex(256, 256, (g, w, h) => { g.fillStyle = '#f2ede2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2f5a45'; for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 64) { g.lineWidth = 6; g.strokeRect(x + 6, y + 6, 52, 52); g.fillStyle = '#2f5a45'; g.fillRect(x + 22, y + 22, 20, 20); g.fillStyle = '#c98e86'; g.fillRect(x + 27, y + 27, 10, 10); g.lineWidth = 2; g.strokeRect(x + 14, y + 14, 36, 36); } speckle(g, w, h, 1200, ['rgba(0,0,0,.04)'], 1, 2); });
TX.bands = ctex(128, 256, (g, w, h) => { // Sienese marble courses: wide white, narrower green-black, with block joints and veining
  for (let y = 0, r = 0; y < h; y += 64, r++) { g.fillStyle = '#ece6d8'; g.fillRect(0, y, w, 40); g.fillStyle = '#383f3c'; g.fillRect(0, y + 40, w, 24);
    g.fillStyle = 'rgba(90,80,64,.35)'; for (let x = (r % 2) * 32; x < w; x += 64) { g.fillRect(x, y, 1.5, 40); g.fillRect(x + 32, y + 40, 1.5, 24); } g.fillRect(0, y + 39, w, 1.5); g.fillRect(0, y + 63, w, 1.5); }
  speckle(g, w, h, 1400, ['rgba(140,130,110,.16)', 'rgba(255,255,255,.12)'], 1, 2.4); });
TX.straw = ctex(128, 128, (g, w, h) => { g.fillStyle = '#b8903f'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) for (let x = (y / 8 % 2) * 8; x < w; x += 16) { const gr = g.createLinearGradient(x, y, x + 16, y + 8); gr.addColorStop(0, '#9c7631'); gr.addColorStop(.5, '#e2c373'); gr.addColorStop(1, '#9c7631'); g.fillStyle = gr; g.fillRect(x, y, 15, 7); } });
TX.plaster = ctex(256, 256, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 50, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(120,100,80,.12)'); gr.addColorStop(1, 'rgba(120,100,80,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } speckle(g, w, h, 5000, ['rgba(0,0,0,.05)', 'rgba(255,255,255,.2)'], 1, 2); });
TX.rustic = ctex(256, 128, (g, w, h) => { g.fillStyle = '#7d6a55'; g.fillRect(0, 0, w, h); for (let y = 0, r = 0; y < h; y += 32, r++) for (let x = -(r % 2) * 40; x < w; x += 80) { const v = 150 + rnd() * 40 | 0, gr = g.createLinearGradient(x, y, x, y + 30); gr.addColorStop(0, `rgb(${v + 20},${v + 8},${v - 12})`); gr.addColorStop(1, `rgb(${v - 30},${v - 38},${v - 50})`); g.fillStyle = gr; g.fillRect(x + 3, y + 3, 74, 26); } });
function flagTex(n) { return ctex(128, 80, (g, w, h) => { g.fillStyle = PAL()[n % 2 ? 0 : 1]; g.fillRect(0, 0, w, h); g.strokeStyle = '#f2c230'; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10); g.fillStyle = '#fff'; g.font = '700 50px Jost, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), w / 2, h / 2 + 3); }); }
function signTex(n, name) { return ctex(256, 160, (g, w, h) => { g.fillStyle = '#fbf6e9'; g.fillRect(0, 0, w, h); g.fillStyle = PAL()[n % 2 ? 1 : 0]; g.fillRect(10, 10, 92, 92); g.strokeStyle = '#f2c230'; g.lineWidth = 6; g.strokeRect(16, 16, 80, 80); g.fillStyle = '#fff'; g.font = '700 56px Jost, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 56, 60); g.fillStyle = '#13202c'; g.textAlign = 'left'; g.font = '600 22px Jost, sans-serif'; const words = name.split(' '); let line = '', y = 128, lines = []; words.forEach(wd => { if (g.measureText(line + wd).width > 230) { lines.push(line); line = ''; } line += wd + ' '; }); lines.push(line); if (lines.length > 1) y = 118; lines.slice(0, 2).forEach((l, i) => g.fillText(l.trim(), 12, y + i * 26)); g.font = '600 26px Jost, sans-serif'; g.fillStyle = PAL()[0]; g.fillText('Par ' + holes[n - 1].par, 116, 44); g.fillStyle = '#55636f'; g.font = '500 20px Jost, sans-serif'; g.fillText(Math.round(holes[n - 1].L) + ' ft', 116, 78); }); }

/* the kit's painted PBR textures (terracotta coppi, plaster, brick, cobbles, wood and iron trims), colour-matched to our palette */
const KI = (window.KIT && window.KIT.img) || {};
function ktex(n, like, srgb = true) {
  const im = KI[n]; if (!im) return like || null;
  const t = new T.Texture(im); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = maxAniso; if (srgb) t.colorSpace = T.SRGBColorSpace;
  if (like) t.repeat.copy(like.repeat); if (KI[n + '_n']) t.userData.n = KI[n + '_n']; t.needsUpdate = true; return t;
}
TX.roof = ktex('roof', TX.roof); TX.stucco = ktex('stucco', TX.stucco); TX.plaster = ktex('plaster', TX.plaster); TX.brick = ktex('brick', TX.brick); TX.pavers = ktex('pavers', TX.pavers);
if (KI.plaster_n) TX.stucco.userData.n = KI.plaster_n; if (KI.brick_n) TX.pavers.userData.n = KI.brick_n;
TX.cobble = ktex('cobble', TX.stone); TX.woodK = ktex('woodtrim', TX.wood); TX.rockK = ktex('rocktrim', TX.stone); TX.metalK = ktex('metal', TX.iron); TX.vine = ktex('vine');
/* normal maps derived from the colour textures, for crisper surfaces (the kit textures bring their own) */
function nrm(tex, str = 2) {
  if (tex.userData && tex.userData.n) { const t = new T.Texture(tex.userData.n); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = maxAniso; t.repeat = tex.repeat; t.offset = tex.offset; t.needsUpdate = true; return t; }
  let cv = tex.image; if (!cv.getContext) { const c = document.createElement('canvas'); c.width = c.height = 256; c.getContext('2d').drawImage(cv, 0, 0, 256, 256); cv = c; }
  const w = cv.width, h = cv.height, src = cv.getContext('2d').getImageData(0, 0, w, h).data;
  const L = new Float32Array(w * h); for (let i = 0; i < w * h; i++) L[i] = (src[i * 4] * 0.3 + src[i * 4 + 1] * 0.59 + src[i * 4 + 2] * 0.11) / 255;
  const out = document.createElement('canvas'); out.width = w; out.height = h; const g = out.getContext('2d'), im = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (L[y * w + (x + 1) % w] - L[y * w + (x - 1 + w) % w]) * str, dy = (L[((y + 1) % h) * w + x] - L[((y - 1 + h) % h) * w + x]) * str;
    const l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4; im.data[i] = (-dx / l * 0.5 + 0.5) * 255; im.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; im.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); const t = new T.CanvasTexture(out); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = maxAniso; t.repeat = tex.repeat; t.offset = tex.offset; return t;
}
const withN = (m, str = 2, sc = 1) => { m.normalMap = nrm(m.map, str); m.normalScale = new T.Vector2(sc, sc); return m; };
/* ---------------- materials ---------------- */
const M = {};
const std = (o) => new T.MeshStandardMaterial(Object.assign({ roughness: 0.85, metalness: 0 }, o));
M.felt = withN(std({ map: TX.felt, vertexColors: true, roughness: 0.95 }), 3, 0.6);
M.grass = withN(std({ map: TX.grass, vertexColors: true, roughness: 1 }), 3, 0.7);
M.wall = {
  wood: withN(std({ map: TX.wood, roughness: 0.6 }), 3, 0.8), timber: withN(std({ map: TX.timber, roughness: 0.8 }), 3, 0.8), stone: withN(std({ map: TX.stone }), 4, 1), rock: withN(std({ map: TX.rock }), 4, 1),
  clay: withN(std({ map: TX.clay }), 3, 0.8), tile: withN(std({ map: TX.tile, roughness: 0.25 }), 2, 0.5), checker: withN(std({ map: TX.checker, roughness: 0.5 }), 2, 0.4), confetti: withN(std({ map: TX.confetti, roughness: 0.4 }), 2, 0.6),
  drystone: withN(std({ map: TX.drystone }), 5, 1.2), iron: withN(std({ map: TX.iron, roughness: 0.55, metalness: 0.4 }), 2, 0.6),
  marble: withN(std({ map: TX.marble, roughness: 0.35 }), 2, 0.4), brick: withN(std({ map: TX.brick, roughness: 0.85 }), 4, 1), gilded: withN(std({ map: TX.gilded, roughness: 0.4, metalness: 0.25 }), 3, 0.7),
  hedge: withN(std({ map: TX.hedge, roughness: 1 }), 5, 1.4), travertine: withN(std({ map: TX.trav, roughness: 0.8 }), 4, 0.9)
};
M.trav = withN(std({ map: TX.trav, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 3, 0.6);
M.curb = withN(std({ map: TX.stone, color: '#d9ccb0', roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 4, 0.8);
M.pavers = withN(std({ map: TX.pavers, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 4, 1);
M.sand = std({ map: TX.sand, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
M.asphalt = std({ map: TX.asphalt, roughness: 0.95 });
M.stucco = withN(std({ map: TX.stucco }), 2, 0.5); M.roof = withN(std({ map: TX.roof, roughness: 0.7 }), 4, 1);
/* coppi hip roofs with slope-aligned tile UVs, and the kit's models (Quaternius Medieval Village MegaKit, CC0) in our colours */
function hipRoofGeo(w, d, h, ts = 1.6) {
  const a = w / 2, b = d / 2, t = [0, h, 0], P = [], U = [];
  for (const [p0, p1, eu] of [[[-a, 0, b], [a, 0, b], [1, 0, 0]], [[a, 0, b], [a, 0, -b], [0, 0, -1]], [[a, 0, -b], [-a, 0, -b], [-1, 0, 0]], [[-a, 0, -b], [-a, 0, b], [0, 0, 1]]]) {
    const o = new T.Vector3(...p0), e = new T.Vector3(...eu), n = new T.Vector3(...p1).sub(o).cross(new T.Vector3(...t).sub(o)).normalize(), up = new T.Vector3().crossVectors(n, e);
    for (const q of [p0, p1, t]) { const v = new T.Vector3(...q).sub(o); P.push(...q); U.push(v.dot(e) / ts, v.dot(up) / ts); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); return g;
}
const KMAT = {};
function kitMat(n) {
  if (KMAT[n]) return KMAT[n];
  const wood = () => { const m = std({ map: TX.woodK, roughness: 0.75 }); if (TX.woodK.userData.n) m.normalMap = nrm(TX.woodK); return m; };
  return KMAT[n] = n === 'shutter' ? Object.assign(wood(), {}) : n === 'MI_Vine' ? std({ map: TX.vine, alphaTest: 0.5, side: T.DoubleSide, color: '#b9d08f' }) : n === 'MI_RockTrim' ? std({ map: TX.rockK, roughness: 0.9 }) : n === 'MI_MetalOrnaments' ? std({ map: TX.metalK, color: '#9a9590', metalness: 0.55, roughness: 0.45 }) : n === 'MI_Brick' ? M.brick : wood();
}
function kitAdd(name, x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, over = {}, parent) {
  const K = window.KIT; if (!K || !K.has(name)) return null;
  const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.set(sx, sy, sz);
  for (const q of K.geo(name)) { const m = new T.Mesh(q.g, over[q.m] || over.all || kitMat(q.m)); m.castShadow = m.receiveShadow = true; g.add(m); }
  (parent || W).add(g); return g;
}
function kitShutters(x, y, z, ry, w, h, parent) { // open shutters (and a stone sill) round a window centred at (x, y, z), facade normal = +z turned by ry
  const K = window.KIT; if (!K || !K.has('WindowShutters_Thin_Flat_Open')) return false;
  if (!KMAT.shutter) { kitMat('shutter'); KMAT.shutter.color.set('#8fc28a'); }
  const o = new T.Group(); o.position.set(x, y, z); o.rotation.y = ry; (parent || W).add(o); const sx = w / 0.85, sy = h / 1.43, sz = Math.min(sx, sy);
  kitAdd('WindowShutters_Thin_Flat_Open', 0, -1.805 * sy, -0.13 * sz, 0, sx, sy, sz, { all: KMAT.shutter }, o);
  add(new T.BoxGeometry(w + 0.2, 0.08, 0.16), M.trav, 0, -h / 2 - 0.04, 0.07, 0, { parent: o }); return true;
}
M.stoneB = withN(std({ map: TX.stone }), 4, 1); M.rockB = withN(std({ map: TX.rock, roughness: 0.95 }), 4, 1);
M.woodB = withN(std({ map: TX.wood, roughness: 0.75 }), 3, 0.8); M.timberB = withN(std({ map: TX.timber }), 3, 0.8);
M.white = std({ color: '#f4efe4', roughness: 0.6 }); M.dark = std({ color: '#1c1c1c', roughness: 0.6 });
M.limestone = std({ color: '#d8ccb2', map: TX.rock, roughness: 0.9 });
M.bronze = std({ color: '#7a5532', metalness: 0.7, roughness: 0.4 });
M.gold = std({ color: '#e2b93b', metalness: 0.8, roughness: 0.3 });
M.water = new T.MeshStandardMaterial({ color: '#2a7aa3', roughness: 0.06, metalness: 0.1, normalMap: TX.waterN, normalScale: new T.Vector2(0.35, 0.35), transparent: true, opacity: 0.88, envMapIntensity: 1.2 });
M.leaf = std({ color: '#4f7d3a', roughness: 0.9, flatShading: true });
M.trunk = std({ color: '#6b4a32', roughness: 0.95 });
M.rubber = std({ color: '#1f6b3c', roughness: 0.9 });
M.cupIn = new T.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.8, side: T.DoubleSide });
M.rim = std({ color: '#ffffff', roughness: 0.4 });

/* ---------------- sky, sun, environment ---------------- */
const SUN = new T.Vector3(-0.55, 0.5, 0.67).normalize();
const skyMat = new T.ShaderMaterial({
  side: T.BackSide, depthWrite: false, fog: false,
  uniforms: { sun: { value: SUN }, zen: { value: new T.Color(0.23, 0.47, 0.78) }, hor: { value: new T.Color(0.86, 0.85, 0.80) }, low: { value: new T.Color(0.79, 0.84, 0.86) }, sunC: { value: new T.Color(1.0, 0.78, 0.5) }, haze: { value: new T.Color(1.0, 0.86, 0.68) } },
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `varying vec3 vP; uniform vec3 sun, zen, hor, low, sunC, haze;
  void main(){ float h = vP.y;
   vec3 c = mix(hor, zen, pow(clamp(h,0.0,1.0), 0.55)); if(h<0.0) c = mix(hor, low, clamp(-h*4.0,0.0,1.0));
   float s = max(dot(normalize(vP), sun), 0.0); c += sunC * (pow(s, 12.0)*0.35 + pow(s, 400.0)*2.5);
   c = mix(c, haze, pow(1.0-abs(h), 8.0)*0.25);
   gl_FragColor = vec4(c, 1.0); }`
});
const sky = new T.Mesh(new T.SphereGeometry(8000, 32, 16), skyMat); scene.add(sky);
let envRT = null;
function makeEnv(gc) { // environment map from the sky
  const pm = new T.PMREMGenerator(renderer); const es = new T.Scene();
  es.add(new T.Mesh(new T.SphereGeometry(100, 32, 16), skyMat));
  const gnd = new T.Mesh(new T.CircleGeometry(90, 32), new T.MeshBasicMaterial({ color: gc || '#6f8a55' })); gnd.rotation.x = -Math.PI / 2; gnd.position.y = -5; es.add(gnd);
  if (envRT) envRT.dispose(); envRT = pm.fromScene(es, 0.04); scene.environment = envRT.texture; pm.dispose();
}
const hemi = new T.HemisphereLight('#cfe3ff', '#5b6b3a', 1.15); scene.add(hemi);
const sunL = new T.DirectionalLight('#ffe2bd', 3.1);
sunL.castShadow = true; const SMAP = () => [1024, 2048, 4096][QUAL]; sunL.shadow.mapSize.set(SMAP(), SMAP());
const SC = sunL.shadow.camera; SC.left = -45; SC.right = 45; SC.top = 45; SC.bottom = -45; SC.near = 1; SC.far = 400;
sunL.shadow.bias = -0.0004; sunL.shadow.normalBias = 0.03;
scene.add(sunL); scene.add(sunL.target);
function aimSun(x, z, ext) { const tx = 2 * ext / sunL.shadow.mapSize.x; x = Math.round(x / tx) * tx; z = Math.round(z / tx) * tx; SC.left = -ext; SC.right = ext; SC.top = ext; SC.bottom = -ext; SC.updateProjectionMatrix(); sunL.position.set(x + SUN.x * 200, SUN.y * 200, z + SUN.z * 200); sunL.target.position.set(x, 0, z); }
aimSun(100, 72, 120);
const LOOK0 = { sun: [-0.55, 0.5, 0.67], zen: '#3b78c7', hor: '#dbd9cc', low: '#c9d6db', sunC: '#ffc780', haze: '#ffdcad', fog: '#d2d7cf', fogN: 320, fogF: 3800, hemiS: '#cfe3ff', hemiG: '#5b6b3a', hemiI: 1.15, sunL: '#ffe2bd', sunI: 3.1, exp: 1.05, env: '#6f8a55', clouds: 0.85 };
const clouds = [];
function applyLook(L) {
  L = Object.assign({}, LOOK0, L || {});
  SUN.set(...L.sun).normalize(); const U = skyMat.uniforms; U.zen.value.set(L.zen); U.hor.value.set(L.hor); U.low.value.set(L.low); U.sunC.value.set(L.sunC); U.haze.value.set(L.haze);
  scene.fog.color.set(L.fog); scene.fog.near = L.fogN; scene.fog.far = L.fogF; FOGC.set(L.fog);
  hemi.color.set(L.hemiS); hemi.groundColor.set(L.hemiG); hemi.intensity = L.hemiI; sunL.color.set(L.sunL); sunL.intensity = L.sunI; renderer.toneMappingExposure = L.exp;
  clouds.forEach(c => { c.material.opacity = L.clouds; c.material.color.set(L.cloudC || '#ffffff'); });
  makeEnv(L.env); aimSun(100, 72, 120);
}
// clouds
for (let i = 0; i < 26; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: TX.cloud, transparent: true, depthWrite: false, opacity: 0.85, fog: false })); const a = rnd() * 6.28, d = 1500 + rnd() * 3500; s.position.set(100 + Math.cos(a) * d, 500 + rnd() * 700, 72 + Math.sin(a) * d); s.scale.set(900 + rnd() * 900, 320 + rnd() * 250, 1); scene.add(s); clouds.push(s); }

/* ---------------- helpers ---------------- */
function add(geo, mat, x, y, z, ry = 0, o = {}) {
  const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry;
  m.castShadow = o.cast !== false; m.receiveShadow = o.recv !== false; (o.parent || W).add(m); return m;
}
function group(x, y, z, ry = 0, parent) { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; (parent || W).add(g); return g; }
function jitter(geo, amt, sc = 1) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = fbm(x * sc + 3, y * sc + z * sc * 1.3 + 7, 2) - 0.5; const l = Math.hypot(x, y, z) || 1; p.setXYZ(i, x + x / l * n * amt, y + y / l * n * amt, z + z / l * n * amt); } geo.computeVertexNormals(); return geo; }
const rock = (r, d = 1) => jitter(new T.IcosahedronGeometry(r, d), r * 0.6, 1.4 / r);
function instanced(geo, mat, list, colorFn) { // list of [x,y,z,sx,sy,sz,ry]
  const im = new T.InstancedMesh(geo, mat, list.length); const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), s = new T.Vector3(), p = new T.Vector3();
  list.forEach((l, i) => { e.set(l[7] || 0, l[6] || 0, l[8] || 0); q.setFromEuler(e); p.set(l[0], l[1], l[2]); s.set(l[3], l[4] ?? l[3], l[5] ?? l[3]); m4.compose(p, q, s); im.setMatrixAt(i, m4); if (colorFn) im.setColorAt(i, colorFn(i)); });
  im.castShadow = true; im.receiveShadow = true; (W).add(im); return im;
}
const holeAng = (H, f) => -H.path.frame(f).a; // rotation.y so that local +x follows the lane
const at3 = (H, f, lx, ly) => { const [x, z] = H.path.local(f, lx, ly); return [x, H.h(x, z), z]; };

/* ---------------- terrain ---------------- */
const pondD = (x, z) => C.sdPoly(x, z, SITE.POND);
const strSeg = []; for (let i = 0; i < SITE.STREAM.length - 1; i++) strSeg.push([...SITE.STREAM[i], ...SITE.STREAM[i + 1]]);
const streamD = (x, z) => { let d = 1e9; for (const s of strSeg) d = Math.min(d, C.sdSeg(x, z, s[0], s[1], s[2], s[3])); return d; };
const lidoD = (x, z) => C.sdPoly(x, z, SITE.LIDO);
const WATER_Y = -0.45;
function rNaturalH(x, z) {
  let h = SITE.mountainH(x, z);
  const out = Math.max(-x, x - 200, -z, z - 145, 0);
  if (out > 0) h += smooth(20, 600, out) * 60 * (0.4 + fbm(x / 300, z / 300, 3)) + (fbm(x / 40, z / 40, 2) - 0.5) * 3 * smooth(5, 60, out);
  else h += (fbm(x / 25, z / 25, 2) - 0.5) * 0.25;
  if (x > 700) h = lerp(h, -12, smooth(700, 900, x)); // down to the Adriatic
  const pd = pondD(x, z); if (pd < 1.5) h = Math.min(h, lerp(-2.4, 0.05, smooth(-4, 1.5, pd)));
  const sd = streamD(x, z); if (sd < 2.6) h = Math.min(h, lerp(-1.4, h, smooth(0.6, 2.6, sd)));
  const fd = Math.hypot(x - 46, z - 38); if (fd < 5.2) h = Math.min(h, lerp(-1.6, h, smooth(3.2, 5.2, fd)));
  if (x > 84 && x < 124 && z > 99 && z < 142) h = Math.max(h, 0) * 0 + 0.02;
  return h;
}
function rGroundH(x, z) {
  let h = naturalH(x, z);
  for (const i of [7, 8]) { const H = holes[i], b = H.bounds; if (x < b[0] - 3 || x > b[2] + 3 || z < b[1] - 3 || z > b[3] + 3) continue; const d = H.lane(x, z); if (d < 3) { const lh = H.h(x, z) - 0.25; h = lerp(Math.min(h, lh), h, smooth(0.4, 3, d)); } }
  return h;
}
let naturalH = rNaturalH, groundH = rGroundH;
function buildTerrain() {
  const x0 = -40, z0 = -40, WW = 280, D = 225, res = 1; const nx = WW / res + 1, nz = D / res + 1;
  const g = new T.PlaneGeometry(WW, D, nx - 1, nz - 1); g.rotateX(-Math.PI / 2); g.translate(x0 + WW / 2, 0, z0 + D / 2);
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new T.Color(), uv = g.attributes.uv;
  const grassA = new T.Color('#7d9e4f'), grassB = new T.Color('#9db866'), dry = new T.Color('#b7b47a'), rockC = new T.Color('#a99d8b'), mud = new T.Color('#6b5f48'), sandC = new T.Color('#e8d6a6'), deep = new T.Color('#3d5a52');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), h = groundH(x, z); p.setY(i, h); uv.setXY(i, x / 6, z / 6);
    const n = fbm(x / 9, z / 9, 3); c.copy(grassA).lerp(grassB, n); if (fbm(x / 60 + 9, z / 60, 2) > 0.62) c.lerp(dry, 0.5);
    const mh = SITE.mountainH(x, z); if (mh > 0.3) c.lerp(rockC, clamp(0.35 + fbm(x / 4, z / 4, 3) * 0.9 - (mh < 1.2 ? 0.4 : 0), 0, 1));
    if (x > 3 && x < 197 && z > 3 && z < 142 && SITE.mountainH(x, z) < 0.2) c.offsetHSL(0, 0, Math.sin((x * 0.8 + z * 0.6) / 4.2) > 0 ? 0.022 : -0.016);
    if (h < -0.15) c.lerp(h < -1 ? deep : mud, 0.85);
    if (lidoD(x, z) < 0.5) c.copy(sandC);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new T.Mesh(g, M.grass); m.receiveShadow = true; W.add(m);
  // far countryside
  const fg = new T.PlaneGeometry(9000, 9000, 120, 120); fg.rotateX(-Math.PI / 2); fg.translate(100, 0, 72);
  const fp = fg.attributes.position, fc = new Float32Array(fp.count * 3);
  for (let i = 0; i < fp.count; i++) {
    const x = fp.getX(i), z = fp.getZ(i); const inside = x > -35 && x < 235 && z > -35 && z < 180;
    let h = inside ? -3 : naturalH(x, z) - 0.6;
    if (x < -900) h += smooth(-900, -3800, x) * 1800 * (0.55 + 0.45 * fbm(x / 700, z / 700, 4)) * (1 - smooth(2500, 4300, Math.abs(z - 72)));
    fp.setY(i, h); c.set(h > 900 ? '#e9eef2' : h > 380 ? '#8c8f86' : '#86a05a'); if (h < 900 && h > 30) c.lerp(new T.Color('#6f8a4c'), fbm(x / 200, z / 200)); if (h < -6) c.set('#d8c79a');
    fc[i * 3] = c.r; fc[i * 3 + 1] = c.g; fc[i * 3 + 2] = c.b;
  }
  fg.setAttribute('color', new T.BufferAttribute(fc, 3)); fg.computeVertexNormals();
  const fm = new T.Mesh(fg, std({ vertexColors: true, roughness: 1 })); fm.receiveShadow = false; W.add(fm);
  // Adriatic
  const sea = new T.Mesh(new T.PlaneGeometry(6000, 9000), new T.MeshStandardMaterial({ color: '#2f7fb0', roughness: 0.15, metalness: 0.1, normalMap: TX.waterN, normalScale: new T.Vector2(0.2, 0.2) }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(3700, -9, 72); sea.material.normalMap = TX.waterN.clone(); sea.material.normalMap.repeat.set(60, 90); sea.material.normalMap.wrapS = sea.material.normalMap.wrapT = T.RepeatWrapping; W.add(sea); seaMesh = sea;
}
let seaMesh = null;

/* ---------------- water ---------------- */
const waterMats = [];
function waterMat(rep) { const m = M.water.clone(); m.normalMap = TX.waterN.clone(); m.normalMap.wrapS = m.normalMap.wrapT = T.RepeatWrapping; m.normalMap.repeat.set(rep, rep); m.normalMap.needsUpdate = true; waterMats.push(m); return m; }
function shapeGeo(pts, y) { const s = new T.Shape(pts.map(p => new T.Vector2(p[0], -p[1]))); const g = new T.ShapeGeometry(s, 4); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 20, p.getZ(i) / 20); return g; }
function ribbon(pts, w, yfn, mat, circles) { // polyline ribbon following yfn
  const pos = [], uv = [], idx = [];
  const sub = []; for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / 1.5)); for (let k = 0; k < n; k++) sub.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]); } sub.push(pts[pts.length - 1]);
  let s = 0;
  for (let i = 0; i < sub.length; i++) {
    const a = sub[Math.max(0, i - 1)], b = sub[Math.min(sub.length - 1, i + 1)]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    if (i > 0) s += Math.hypot(sub[i][0] - sub[i - 1][0], sub[i][1] - sub[i - 1][1]);
    for (const side of [-1, 1]) { const x = sub[i][0] - tz * w / 2 * side, z = sub[i][1] + tx * w / 2 * side; pos.push(x, yfn(x, z), z); uv.push(x / 6, z / 6); }
    if (i > 0) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new T.Mesh(g, mat); m.receiveShadow = true; W.add(m);
  if (circles) pts.forEach(p => { const cg = new T.CircleGeometry(w / 2, 18); cg.rotateX(-Math.PI / 2); const cp = cg.attributes.position, cu = cg.attributes.uv; for (let i = 0; i < cp.count; i++) { const x = cp.getX(i) + p[0], z = cp.getZ(i) + p[1]; cp.setXYZ(i, x, yfn(x, z) + 0.004, z); cu.setXY(i, x / 6, z / 6); } cg.computeVertexNormals(); const cm = new T.Mesh(cg, mat); cm.receiveShadow = true; W.add(cm); });
  return m;
}
function buildWater() {
  const pond = new T.Mesh(shapeGeo(SITE.POND, WATER_Y), waterMat(3)); pond.receiveShadow = true; W.add(pond);
  ribbon(SITE.STREAM, 3.2, () => WATER_Y + 0.05, waterMat(6), true);
  const pool = new T.Mesh(new T.CircleGeometry(4.4, 32), waterMat(2)); pool.rotation.x = -Math.PI / 2; pool.scale.y = 0.78; pool.position.set(46, WATER_Y + 0.08, 38); pool.receiveShadow = true; W.add(pool);
  // waterfall from the mountain into the pool
  const fallMat = new T.MeshStandardMaterial({ map: TX.fall, transparent: true, opacity: 0.85, roughness: 0.2, depthWrite: false, side: T.DoubleSide }); fallMat.map = TX.fall.clone(); fallMat.map.needsUpdate = true; fallMat.map.wrapT = T.RepeatWrapping;
  const top = [40.5, groundH(40.5, 33.2) + 0.4, 33.2], bot = [44.2, WATER_Y, 36.4];
  const fg = new T.PlaneGeometry(2.6, 1, 1, 12); const fp = fg.attributes.position;
  for (let i = 0; i < fp.count; i++) { const u = fp.getY(i) + 0.5, x = fp.getX(i); const t = 1 - u; fp.setXYZ(i, lerp(top[0], bot[0], t * t) + x * 0.6, lerp(top[1], bot[1], t), lerp(top[2], bot[2], t * t) - x * 0.8); }
  fg.computeVertexNormals(); const fall = new T.Mesh(fg, fallMat); W.add(fall); fallTex = fallMat.map;
  // rocks round the pool
  const rl = []; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28, r = 4.6 + rnd() * 0.6; rl.push([46 + Math.cos(a) * r, WATER_Y + 0.1, 38 + Math.sin(a) * r * 0.8, 0.6 + rnd() * 0.6, 0.4 + rnd() * 0.4, 0.6 + rnd() * 0.5, rnd() * 6]); }
  instanced(rock(1, 1), M.rockB, rl);
}
let fallTex = null;

/* ---------------- walkways, piazza, buildings ---------------- */
function buildSite() {
  SITE.PATHS.forEach(p => ribbon(p, 5.4, (x, z) => groundH(x, z) + 0.05, M.curb, true));
  SITE.PATHS.forEach(p => ribbon(p, 4.5, (x, z) => groundH(x, z) + 0.075, M.trav, true));
  { // low bollard lights along the walkways
    const posts = [], caps = []; let acc = 0;
    SITE.PATHS.forEach(P => { for (let k = 0; k < P.length - 1; k++) { const [ax, az] = P[k], [bx, bz] = P[k + 1], l = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / l, tz = (bz - az) / l; for (let u = 0; u < l; u += 1) { acc += 1; if (acc < 16) continue; acc = 0; const side = (posts.length % 2 ? 1 : -1) * 2.95, x = ax + tx * u - tz * side, z = az + tz * u + tx * side; let ok = true; for (const H of holes) if (H.lane(x, z) < 0.6) { ok = false; break; } if (!ok || pondD(x, z) < 1 || streamD(x, z) < 2) continue; const y = groundH(x, z); posts.push([x, y + 0.55, z, 0.11, 1.1, 0.11]); caps.push([x, y + 1.18, z, 0.16, 0.12, 0.16]); } } });
    instanced(new T.CylinderGeometry(1, 1, 1, 10), std({ color: '#2d2a26', metalness: 0.6, roughness: 0.4 }), posts);
    const cm = instanced(new T.CylinderGeometry(1, 1, 1, 10), new T.MeshStandardMaterial({ color: '#fff1d0', emissive: '#ffcf80', emissiveIntensity: 2.2 }), caps); cm.castShadow = false;
  }
  { // festoon lights over the piazza
    const poles = [[85, 100], [123, 100], [123, 120.5], [85, 120.5]], bulbs = [], wire = [];
    poles.forEach(([x, z]) => add(new T.CylinderGeometry(0.1, 0.13, 11, 8), std({ color: '#2d2a26', metalness: 0.5, roughness: 0.4 }), x, 5.5, z));
    const strand = (a, b, sag) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.6); for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t), y = 10.6 - sag * 4 * t * (1 - t); wire.push(new T.Vector3(x, y, z)); if (i % 1 === 0) bulbs.push([x, y - 0.25, z, 0.14]); } wire.push(null); };
    strand(poles[0], poles[2], 2.2); strand(poles[1], poles[3], 2.2); strand(poles[0], poles[1], 1.4); strand(poles[3], poles[2], 1.4);
    const bm = instanced(new T.SphereGeometry(1, 10, 8), new T.MeshStandardMaterial({ color: '#fff4dc', emissive: '#ffc070', emissiveIntensity: 2.6 }), bulbs); bm.castShadow = false;
    const segs = []; for (let i = 0; i < wire.length - 1; i++) if (wire[i] && wire[i + 1]) segs.push(wire[i], wire[i + 1]);
    W.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(segs), new T.LineBasicMaterial({ color: '#1c1a18' })));
  }
  // piazza
  const pz = new T.Mesh(new T.PlaneGeometry(40, 23), M.pavers); pz.rotation.x = -Math.PI / 2; pz.position.set(104, 0.1, 110.5); pz.receiveShadow = true; M.pavers.map.repeat.set(1, 1); W.add(pz);
  { const g = pz.geometry, uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 40 / 8, uv.getY(i) * 23 / 8); }
  // central fountain
  add(new T.CylinderGeometry(4.2, 4.4, 1.4, 40), M.white, 104, 0.7, 110);
  const fw = add(new T.CylinderGeometry(3.7, 3.7, 0.1, 40), waterMat(1), 104, 1.25, 110, 0, { cast: false });
  add(new T.CylinderGeometry(0.5, 0.7, 3.2, 16), M.white, 104, 1.6, 110); add(new T.CylinderGeometry(1.4, 0.4, 0.4, 24), M.white, 104, 3.2, 110); add(new T.SphereGeometry(0.4, 16, 10), M.white, 104, 3.6, 110);
  fountains.push({ x: 104, y: 3.7, z: 110, n: 60, r: 1.3, h: 1.8 });
  // street & sidewalk
  const st = new T.Mesh(new T.PlaneGeometry(500, 10), M.asphalt); st.rotation.x = -Math.PI / 2; st.position.set(100, 0.03, 150); st.receiveShadow = true; W.add(st);
  M.asphalt.map.repeat.set(60, 1.2);
  for (let x = -140; x < 340; x += 7) add(new T.BoxGeometry(4, 0.02, 0.35), M.white, x, 0.05, 150, 0, { cast: false });
  add(new T.BoxGeometry(500, 0.25, 2), M.trav, 100, 0.12, 145.4, 0, { cast: false });
  // clubhouse
  const ch = group(100, 0, 132);
  add(new T.BoxGeometry(32, 11, 20), M.stucco, 0, 5.5, 0, 0, { parent: ch });
  M.stucco.map.repeat.set(3, 1);
  const roofG = new T.BufferGeometry(); { const y0 = 11, y1 = 17, ox = 17, oz = 11, rx = 9; const v = [[-ox, y0, -oz], [ox, y0, -oz], [ox, y0, oz], [-ox, y0, oz], [-rx, y1, 0], [rx, y1, 0]]; const f = [[0, 4, 5, 0, 5, 1], [2, 5, 4, 2, 4, 3], [1, 5, 2], [3, 4, 0]]; const pos = [], uv = []; f.forEach(fc => { for (const k of fc) { pos.push(...v[k]); uv.push((v[k][0] + v[k][2]) / 4, v[k][1] / 2 + (v[k][2] < 0 ? v[k][2] : -v[k][2]) / 3); } }); roofG.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); roofG.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); roofG.computeVertexNormals(); }
  add(roofG, M.roof, 0, 0, 0, 0, { parent: ch });
  // loggia on the piazza side
  for (let x = -15; x <= 15; x += 3) add(new T.CylinderGeometry(0.35, 0.4, 7.5, 12), M.white, x, 3.75, -11.2, 0, { parent: ch });
  add(new T.BoxGeometry(33, 0.8, 3), M.stucco, 0, 7.8, -11, 0, { parent: ch });
  add(new T.BoxGeometry(33, 0.3, 3.4), M.roof, 0, 8.3, -11.1, 0, { parent: ch });
  for (let x = -12; x <= 12; x += 6) { add(new T.BoxGeometry(2.4, 4, 0.2), M.dark, x, 3.5, -10.05, 0, { parent: ch }); add(new T.BoxGeometry(1, 4, 0.15), std({ color: '#2f6b4a' }), x - 1.75, 3.5, -10.1, 0, { parent: ch }); add(new T.BoxGeometry(1, 4, 0.15), std({ color: '#2f6b4a' }), x + 1.75, 3.5, -10.1, 0, { parent: ch }); }
  const sign = new T.Mesh(new T.PlaneGeometry(14, 2.2), new T.MeshStandardMaterial({ map: ctex(512, 80, (g, w, h) => { g.fillStyle = '#0a568f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f2c230'; g.lineWidth = 6; g.strokeRect(4, 4, w - 8, h - 8); g.fillStyle = '#fff'; g.font = '700 30px "Barlow Condensed", Jost, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MINI GOLF WORLD TOUR · ROSETO', w / 2, h / 2 + 2); }), roughness: 0.6 }));
  sign.position.set(0, 9.6, -12.85); sign.rotation.y = Math.PI; ch.add(sign); sign.rotation.y = 0; sign.position.z = -12.9; sign.scale.x = 1;
  const sign2 = sign.clone(); sign2.position.set(0, 8.5, 10.1); sign2.rotation.y = Math.PI; ch.add(sign2); sign.rotation.y = Math.PI; sign.position.z = -12.6;
  sign.rotation.y = 0; sign.lookAt(100, 9.6, 0);
  // piazza tables with umbrellas and the gelato cart
  [[90, 104], [90, 116], [118, 116], [96, 118], [112, 105]].forEach(([x, z], i) => { add(new T.CylinderGeometry(1, 1, 0.08, 20), M.white, x, 2.4, z); add(new T.CylinderGeometry(0.06, 0.06, 2.4, 8), M.dark, x, 1.2, z); umbrella(x, z, i % 2 ? TX.stripeR : TX.stripe, 2.6); });
  { const g = group(119.2, 0, 103.6, 0.4); add(new T.BoxGeometry(3.4, 2.6, 2.2), std({ color: '#fbf6e9' }), 0, 1.6, 0, 0, { parent: g }); add(new T.TorusGeometry(0.6, 0.12, 8, 18), M.dark, -1.2, 0.6, 1.15, 0, { parent: g }); add(new T.TorusGeometry(0.6, 0.12, 8, 18), M.dark, 1.2, 0.6, 1.15, 0, { parent: g }); add(new T.BoxGeometry(3.6, 0.2, 2.4), std({ color: '#c42f5c' }), 0, 2.95, 0, 0, { parent: g }); umbrella(0, 0, TX.stripeR, 2.2, g); }
  // lido umbrellas and loungers
  const sandG = shapeGeo(SITE.LIDO, 0.09); const sm = new T.Mesh(sandG, M.sand); sm.receiveShadow = true; W.add(sm);
  { const uv = sandG.attributes.uv, p = sandG.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 8, p.getZ(i) / 8); }
  [[127, 132], [137, 137], [146, 131], [156, 137], [163, 131]].forEach(([x, z], i) => { umbrella(x, z, i % 2 ? TX.stripeR : TX.stripe, 2.6); add(new T.BoxGeometry(2.2, 0.3, 5), std({ color: i % 2 ? '#f6f1e6' : '#2c6fb3' }), x + 2.2, 0.6, z + 0.5, 0.2); });
  // belvedere bench, pump house
  add(new T.BoxGeometry(5, 0.3, 1.6), M.woodB, 56.5, groundH(56.5, 33.8) + 1.4, 33.8, 0); add(new T.BoxGeometry(5, 1.4, 0.2), M.woodB, 56.5, groundH(56.5, 33.8) + 2.1, 34.6, 0);
  add(new T.BoxGeometry(8, 4.5, 7), M.stoneB, 192, 2.25, 137.5); if (window.KIT && TX.roof.userData.n) { add(hipRoofGeo(8.9, 7.9, 2.0), M.roof, 192, 4.5, 137.5); kitAdd('Prop_Chimney', 193.6, 4.6, 138.6, 0, 0.42, 0.42, 0.42); } else add(new T.BoxGeometry(8.6, 0.4, 7.6), M.roof, 192, 4.7, 137.5);
  // footbridges
  SITE.FOOTBRIDGES.forEach(([x, z, a]) => { const g = group(x, 0.5, z, -a * Math.PI / 180); add(new T.BoxGeometry(8, 0.3, 4.8), M.woodB, 0, 0, 0, 0, { parent: g }); for (const s of [-1, 1]) { add(new T.BoxGeometry(8, 0.15, 0.15), M.woodB, 0, 1.4, s * 2.4, 0, { parent: g }); for (let k = -3.5; k <= 3.5; k += 1.75) add(new T.BoxGeometry(0.15, 1.4, 0.15), M.woodB, k, 0.7, s * 2.4, 0, { parent: g }); } });
  // calanchi fins
  // calanchi: eroded clay ridges, a sharp crest with gullies running down both flanks and banded strata
  const calM = std({ map: TX.clay, vertexColors: true, roughness: 0.95, flatShading: true }); M.wall.clay.map.repeat.set(2, 1);
  [[163, 24, 7, -55], [168, 33, 6, -40], [159, 35, 4.5, -70]].forEach(([x, z, r, a], j) => {
    const g = new T.IcosahedronGeometry(1, 4), p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { let px = p.getX(i), py = p.getY(i), pz = p.getZ(i); const up = Math.max(py, 0);
      const gul = Math.pow(Math.abs(Math.sin(px * 7.5 + j * 2 + fbm(px * 3, py * 3, 2) * 2.5)), 0.6), cut = 0.22 * up * gul;
      pz *= (1 - cut) * (0.72 + 0.28 * (1 - up)); px *= 1 - 0.06 * gul; py = py < 0 ? py * 0.15 : Math.pow(py, 0.85) * (1 - 0.1 * gul); p.setXYZ(i, px, py, pz);
      const band = 0.9 + 0.1 * Math.sin(py * 26 + fbm(px * 2, 0, 2) * 3), v = band * (1 - 0.32 * gul * up); col[i * 3] = v; col[i * 3 + 1] = v * 0.97; col[i * 3 + 2] = v * 0.93; }
    g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = add(g, calM, x, -0.2, z, -a * Math.PI / 180); m.scale.set(r, 2.6 + r * 0.32, 2.6); });
  // vineyard
  const posts = [], vines = [], grapes = [];
  for (let x = 119; x <= 141; x += 2.75) { for (let z = 23; z <= 42; z += 4.75) posts.push([x, 1.4, z, 0.08, 2.8, 0.08]); for (let z = 23.5; z < 42; z += 1.1) { vines.push([x, 2.2, z, 0.55 + rnd() * 0.2, 0.7 + rnd() * 0.3, 0.6, rnd() * 3]); if (rnd() < 0.4) grapes.push([x + (rnd() - 0.5) * 0.8, 1.6, z, 0.16, 0.24, 0.16]); } }
  instanced(new T.BoxGeometry(1, 1, 1), M.trunk, posts); instanced(rock(1, 1), M.leaf, vines); instanced(new T.SphereGeometry(1, 8, 6), std({ color: '#4a2346', roughness: 0.4 }), grapes);
  // trabocco: platform, hut, arms and the net
  add(new T.BoxGeometry(23, 0.35, 10.5), M.timberB, 178.5, 0.0, 93.3); M.timberB.map.repeat.set(4, 1);
  add(new T.BoxGeometry(17, 0.35, 19), M.timberB, 179.5, -0.05, 107.5);
  for (const [x, z] of [[167.5, 88.5], [189.5, 88.5], [171, 99], [188, 99], [171, 108], [188, 108], [171, 116.5], [188, 116.5], [178, 104], [178, 114], [167.5, 98], [189.5, 98]]) add(new T.CylinderGeometry(0.3, 0.3, 3.4, 8), M.trunk, x, -1.6, z);
  if (window.KIT && TX.roof.userData.n) { // the trabocco hut: limewashed plaster, green shutters, a coppi roof
    const hm = std({ map: TX.plaster, color: '#e98a62', roughness: 0.9 }); if (TX.plaster.userData.n) hm.normalMap = nrm(TX.plaster);
    add(new T.BoxGeometry(5.5, 5, 5), hm, 186.2, 2.6, 91.5); add(hipRoofGeo(6.5, 6.5, 2.1), M.roof, 186.2, 5.1, 91.5);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, x = 186.2 + Math.sin(a) * 2.76, z = 91.5 + Math.cos(a) * 2.76; add(new T.BoxGeometry(0.95, 1.2, 0.06), M.dark, x, 2.9, z, a); kitShutters(x + Math.sin(a) * 0.02, 2.9, z + Math.cos(a) * 0.02, a, 0.95, 1.22); }
  } else { add(new T.BoxGeometry(5.5, 5, 5), std({ color: '#c0573e' }), 186.2, 2.6, 91.5); add(new T.ConeGeometry(4.4, 2, 4), M.roof, 186.2, 6.1, 91.5, Math.PI / 4); }
  for (const x of [170, 186]) { const a = new T.Vector3(x, 0.2, 89), b = new T.Vector3(x - 1 + (x - 178) * 0.2, 9.5, 72); const l = a.distanceTo(b); const m = add(new T.CylinderGeometry(0.16, 0.22, l, 8), M.trunk, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize()); }
  const netM = new T.MeshStandardMaterial({ map: TX.net, transparent: true, side: T.DoubleSide, roughness: 0.9, alphaTest: 0.2 }); TX.net.repeat.set(4, 4);
  const net = add(new T.PlaneGeometry(14, 14, 8, 8), netM, 178, 3, 74, 0, { cast: true }); net.rotation.x = -Math.PI / 2; trabNet = net;
  { const p = net.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, -(1 - (x / 7) ** 2) * (1 - (y / 7) ** 2) * 1.5); } net.geometry.computeVertexNormals(); }
  // the street-side entrance gate posts
  for (const x of [82, 118]) { add(new T.BoxGeometry(1.6, 7, 1.6), M.stoneB, x, 3.5, 144); add(new T.SphereGeometry(0.7, 14, 10), M.white, x, 7.6, 144); }
}
let trabNet = null;
const fountains = [];
function umbrella(x, z, tex, h, parent) {
  const g = group(x, 0, z, 0, parent);
  add(new T.CylinderGeometry(0.06, 0.06, h + 0.8, 8), M.white, 0, (h + 0.8) / 2, 0, 0, { parent: g });
  const m = new T.MeshStandardMaterial({ map: tex, roughness: 0.7, side: T.DoubleSide });
  add(new T.ConeGeometry(2.6, 0.9, 16, 1, true), m, 0, h + 0.8, 0, 0, { parent: g });
  return g;
}

/* ---------------- vegetation ---------------- */
const BLOBS = [];
function vgrad(geo, y0, y1, dark) { const p = geo.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const v = lerp(dark, 1, smooth(y0, y1, p.getY(i))); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = v; } geo.setAttribute('color', new T.BufferAttribute(c, 3)); return geo; }
function buildGround(okFn) {
  okFn = okFn || rGrassOK;
  // soft contact shadows under trees, buildings and features
  const bt = ctex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, 0, false);
  const bm = new T.InstancedMesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), BLOBS.length);
  const m = new T.Matrix4(); BLOBS.forEach(([x, z, r], i) => { m.makeScale(r, 1, r).setPosition(x, Math.max(groundH(x, z), 0) + 0.09, z); bm.setMatrixAt(i, m); }); bm.renderOrder = 1; W.add(bm);
  // grass tufts across the lawns and along the bumpers
  const tt = ctex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 26; i++) { const x = 6 + rnd() * 52, hh = 24 + rnd() * 38, lean = (rnd() - 0.5) * 18; g.strokeStyle = `hsl(${85 + rnd() * 25},${45 + rnd() * 20}%,${30 + rnd() * 25}%)`; g.lineWidth = 2 + rnd() * 2; g.beginPath(); g.moveTo(x, 64); g.quadraticCurveTo(x + lean * 0.3, 64 - hh * 0.6, x + lean, 64 - hh); g.stroke(); } });
  tt.wrapS = tt.wrapT = T.ClampToEdgeWrapping;
  const tg = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0), tg2 = tg.clone().rotateY(Math.PI / 2);
  const tuft = new T.BufferGeometry(); { const a = tg.toNonIndexed(), b = tg2.toNonIndexed(); const merge = (k, n) => { const x = new Float32Array(a.attributes[k].array.length * 2); x.set(a.attributes[k].array); x.set(b.attributes[k].array, a.attributes[k].array.length); tuft.setAttribute(k, new T.BufferAttribute(x, n)); }; merge('position', 3); merge('uv', 2); tuft.computeVertexNormals(); const nn = tuft.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0); }
  const N = [3000, 8000, 14000][QUAL], list = [], cols = [];
  const PS = (WORLDS[COURSE] && WORLDS[COURSE].paths) || SITE.PATHS;
  const pathNear = (x, z, d) => { for (const P of PS) for (let k = 0; k < P.length - 1; k++) if (C.sdSeg(x, z, P[k][0], P[k][1], P[k + 1][0], P[k + 1][1]) < d) return true; return false; };
  for (let i = 0; i < N * 3 && list.length < N; i++) {
    const edge = i % 3 === 0; let x, z;
    if (edge) { const H = holes[(rnd() * 18) | 0], b = H.bounds; x = b[0] + rnd() * (b[2] - b[0]); z = b[1] + rnd() * (b[3] - b[1]); const l = H.lane(x, z); if (l < 0.42 || l > 1.3) continue; }
    else { x = 2 + rnd() * 196; z = 2 + rnd() * 141; let bad = false; for (const H of holes) if (H.lane(x, z) < 0.42) { bad = true; break; } if (bad) continue; }
    if (!okFn(x, z, pathNear)) continue;
    const s = edge ? 0.22 + rnd() * 0.22 : 0.18 + rnd() * 0.2; list.push([x, groundH(x, z) - 0.02, z, s * 1.4, s, s * 1.4, rnd() * 6]); cols.push(new T.Color().setHSL(0.22 + rnd() * 0.04, 0.32, 0.5 + rnd() * 0.12));
  }
  const gm = instanced(tuft, new T.MeshStandardMaterial({ map: tt, alphaTest: 0.45, side: T.DoubleSide, roughness: 1 }), list, i => cols[i]); gm.castShadow = false;
}
const rGrassOK = (x, z, pathNear) => !(pondD(x, z) < 0.6 || streamD(x, z) < 1.9 || lidoD(x, z) < 0.5 || (x > 83 && x < 125 && z > 98) || SITE.mountainH(x, z) > 1.2 || pathNear(x, z, 2.75));

/* ---------------- trees: branching models, one merged mesh per variant ----------------
   Every leaf clump sits on the end of a real limb (no floating canopies), leaves shade dark underneath and light on top,
   and a vertex sway moves the crowns in the wind. Variants are generated once and instanced across the course. */
const WIND = { value: 0 };
function windMat(m) {
  m.onBeforeCompile = sh => { sh.uniforms.uWind = WIND; sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec3 wp = instanceMatrix[3].xyz; float wh = max(transformed.y - 1.2, 0.0);
  float ws = sin(uWind * 1.3 + wp.x * 0.23 + wp.z * 0.19) + 0.35 * sin(uWind * 2.9 + wp.x * 0.7 + transformed.y);
  transformed.x += ws * wh * 0.011; transformed.z += ws * wh * 0.007;
#endif`); };
  m.customProgramCacheKey = () => 'wind'; return m;
}
const TREE_SP = {
  pine: { bark: ['#6e4b33', '#4a3222'], leaf: ['#355f35', '#4f7f45', '#3f6a3a'] },
  olive: { bark: ['#7b6a58', '#4f4134'], leaf: ['#6b8460', '#8aa07a', '#778f6c'] },
  round: { bark: ['#6b4a32', '#4a3222'], leaf: ['#4a7a38', '#62924a', '#3f6e33'] }
};
function treeGeo(kind, seed) {
  let sd = (seed * 7919 + 17) % 233280; const r = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
  const SP = TREE_SP[kind], P = [], N = [], Cl = [], V = (x, y, z) => new T.Vector3(x, y, z), cb = SP.bark.map(c => new T.Color(c));
  const push = (g, colFn) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); const c = colFn(i, p); Cl.push(c.r, c.g, c.b); } };
  const limb = (a, b, r0, r1) => { const d = new T.Vector3().subVectors(b, a), L = d.length(); const g = new T.CylinderGeometry(r1, r0 * 1.04, L * 1.06, 6, 1); g.translate(0, L * 0.5, 0); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z); const c = cb[0].clone().lerp(cb[1], 0.25 + r() * 0.4); push(g, (i, p) => c.clone().multiplyScalar(0.85 + 0.15 * Math.sin(p.getX(i) * 9 + p.getY(i) * 5))); };
  const blob = (c, sx, sy, sz) => { const g = new T.IcosahedronGeometry(1, 1); g.rotateX(r() * 3); g.rotateY(r() * 3); jitter(g, 0.32, 1.4 + r()); const base = new T.Color(SP.leaf[(r() * 3) | 0]).offsetHSL((r() - 0.5) * 0.02, 0, (r() - 0.5) * 0.04); const ny = g.attributes.position.array.slice(); g.scale(sx, sy, sz); g.translate(c.x, c.y, c.z);
    push(g, i => { const y = ny[i * 3 + 1] / 1.2, out = Math.hypot(ny[i * 3], ny[i * 3 + 2]); return base.clone().multiplyScalar(lerp(0.52, 1.12, smooth(-0.9, 0.85, y)) * lerp(0.86, 1, Math.min(1, out))); }); };
  const lean = r() * 6.283, dir = V(Math.cos(lean), 0, Math.sin(lean));
  if (kind === 'pine') { // Pinus pinea: a tall leaning trunk forking into an umbrella
    const H = 12, R = 0.42 * H, l = 0.06 + r() * 0.1;
    const p0 = V(0, 0, 0), p1 = dir.clone().multiplyScalar(l * 0.3 * H).setY(0.36 * H), p2 = dir.clone().multiplyScalar(l * 0.62 * H).add(V((r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.5)).setY(0.68 * H);
    limb(V(0, -0.4, 0), p0, 0.48, 0.42); limb(p0, p1, 0.42, 0.32); limb(p1, p2, 0.32, 0.24);
    const n = 3 + (r() * 2 | 0); for (let k = 0; k < n; k++) { const a = lean + k * 6.283 / n + (r() - 0.5) * 0.8, rr = R * (0.45 + r() * 0.2), e = V(p2.x + Math.cos(a) * rr, (0.82 + r() * 0.05) * H, p2.z + Math.sin(a) * rr);
      limb(p2, e, 0.2, 0.1); const t = V(e.x + Math.cos(a + 0.4) * R * 0.25, e.y + 0.04 * H, e.z + Math.sin(a + 0.4) * R * 0.25); limb(e, t, 0.1, 0.06);
      blob(V(e.x, e.y + 0.07 * H, e.z), R * (0.36 + r() * 0.1), 0.085 * H, R * (0.36 + r() * 0.1)); blob(V(t.x, t.y + 0.04 * H, t.z), R * (0.3 + r() * 0.08), 0.075 * H, R * (0.3 + r() * 0.08)); }
    blob(V(p2.x, 0.9 * H, p2.z), R * 0.5, 0.08 * H, R * 0.5);
  } else if (kind === 'olive') { // a short gnarled twin trunk, silvery clumps on every limb
    const ns = 2 + (r() * 2 | 0); for (let k = 0; k < ns; k++) { const a = lean + k * 6.283 / ns + (r() - 0.5), d = V(Math.cos(a), 0, Math.sin(a));
      const b0 = d.clone().multiplyScalar(0.08), b1 = d.clone().multiplyScalar(0.3 + r() * 0.2).setY(1.0 + r() * 0.3), b2 = d.clone().multiplyScalar(0.6 + r() * 0.3).add(V((r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4)).setY(1.8 + r() * 0.4);
      limb(V(b0.x, -0.3, b0.z), b1, 0.24, 0.16); limb(b1, b2, 0.16, 0.1);
      for (let j = 0; j < 2; j++) { const aa = a + (j - 0.5) * 1.3 + (r() - 0.5) * 0.5, rr = 1.0 + r() * 0.6, e = V(Math.cos(aa) * rr, 2.6 + r() * 0.9, Math.sin(aa) * rr); limb(b2, e, 0.09, 0.05);
        blob(e.clone().setY(e.y + 0.25), 0.95 + r() * 0.35, 0.62 + r() * 0.2, 0.95 + r() * 0.35); } }
    blob(V(0, 3.5, 0), 1.1, 0.7, 1.1);
  } else { // round broadleaf: trunk, a crown of limbs, clumps at their ends
    const H = 16, Rc = 0.24 * H, c = V(0, 0.66 * H, 0), t0 = dir.clone().multiplyScalar(0.3).setY(0.45 * H);
    limb(V(0, -0.4, 0), t0, 0.5, 0.34); limb(t0, c.clone().setY(0.62 * H), 0.34, 0.2);
    const n = 5 + (r() * 2 | 0); for (let k = 0; k < n; k++) { const a = k * 6.283 / n + r() * 0.6, el = -0.2 + r() * 0.9, e = V(Math.cos(a) * Math.cos(el) * Rc * 0.8, c.y + Math.sin(el) * Rc * 0.7, Math.sin(a) * Math.cos(el) * Rc * 0.8);
      limb(t0, e, 0.2, 0.08); const sc = 0.17 * H * (0.8 + r() * 0.35); blob(e, sc, sc * 0.82, sc); }
    blob(V(0, c.y + Rc * 0.45, 0), 0.2 * H, 0.17 * H, 0.2 * H);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(Cl, 3)); g.computeBoundingSphere(); return g;
}
const TREE_GEOS = {}, TREE_MAT = { m: null };
function treeField(kind, list) { // list of [x, y, z, scale, ry]: instanced over 4 variants per kind
  if (!TREE_MAT.m) TREE_MAT.m = windMat(std({ color: '#ffffff', roughness: 0.9, flatShading: true, vertexColors: true }));
  if (!TREE_GEOS[kind]) TREE_GEOS[kind] = [0, 1, 2, 3].map(v => treeGeo(kind, v * 31 + kind.length * 7 + 3));
  const by = [[], [], [], []]; list.forEach((t, i) => by[i % 4].push(t));
  by.forEach((l, v) => { if (l.length) instanced(TREE_GEOS[kind][v], TREE_MAT.m, l.map(t => [t[0], t[1], t[2], t[3], t[3] * (t[5] || 1), t[3], t[4] || 0]), i => new T.Color('#ffffff').offsetHSL(0, 0, ((i * 0.618) % 1 - 0.5) * 0.08)); });
}
function buildTrees() {
  const cyp = [], gap = (x, z) => z > 140 && x > 80 && x < 120;
  for (let x = 2; x <= 198; x += 3.5) for (const z of [1.8, 143.2]) if (!gap(x, z)) cyp.push([x, groundH(x, z), z]);
  for (let z = 5.3; z < 142; z += 3.5) for (const x of [1.8, 198.2]) cyp.push([x, groundH(x, z), z]);
  // cypress: flame shaped lathe
  const prof = []; for (let i = 0; i <= 12; i++) { const t = i / 12; prof.push(new T.Vector2(Math.sin(Math.PI * Math.pow(t, 0.75)) * 0.5 * (1 - t * 0.2) + 0.02, t)); }
  const cg = vgrad(jitter(new T.LatheGeometry(prof, 10), 0.08, 6), 0, 1, 0.45);
  instanced(cg, std({ color: '#2f5a35', roughness: 0.9, flatShading: true, vertexColors: true }), cyp.map(([x, y, z]) => { const h = 14 + rnd() * 5; return [x, y - 0.3, z, 2.6 + rnd() * 0.5, h, 2.6 + rnd() * 0.5, rnd() * 6]; }), i => new T.Color('#ffffff').offsetHSL(0, 0, -rnd() * 0.12));
  cyp.forEach(([x, y, z]) => BLOBS.push([x, z, 2.2]));
  const trunks = [], crowns = [], cCols = [];
  const TF = { pine: [], olive: [], round: [] };
  const tree = (x, z, r, h, kind) => { const y = groundH(x, z); BLOBS.push([x, z, kind === 'dwarf' ? r * 1.1 : r * 1.5]);
    if (kind === 'pine') return TF.pine.push([x, y, z, (h + 1.5) / 12, rnd() * 6]); if (kind === 'olive') return TF.olive.push([x, y, z, r / 1.7, rnd() * 6]); if (kind === 'beech') return TF.round.push([x, y, z, (h + 1) / 16, rnd() * 6]);
    trunks.push([x, y + h * 0.35, z, 0.25 + r * 0.06, h * 0.7, 0.25 + r * 0.06, rnd() * 6, (rnd() - 0.5) * 0.15, (rnd() - 0.5) * 0.15]);
    if (kind === 'pine') { crowns.push([x, y + h, z, r * 1.25, r * 0.45, r * 1.25, rnd() * 6]); cCols.push('#3e6e3c'); crowns.push([x + 0.5, y + h + 0.6, z - 0.3, r * 0.9, r * 0.35, r * 0.9, rnd() * 6]); cCols.push('#4f8248'); }
    else if (kind === 'olive') { for (let k = 0; k < 3; k++) { crowns.push([x + (rnd() - 0.5) * r, y + h * 0.75 + rnd(), z + (rnd() - 0.5) * r, r * 0.7, r * 0.55, r * 0.7, rnd() * 6]); cCols.push(k % 2 ? '#8fa37a' : '#a9bb94'); } }
    else if (kind === 'beech') { crowns.push([x, y + h * 0.72, z, r * 1.1, r * 1.0, r * 1.1, rnd() * 6]); cCols.push('#4f7d3a'); crowns.push([x - r * 0.3, y + h * 0.85, z + r * 0.2, r * 0.75, r * 0.7, r * 0.75, rnd() * 6]); cCols.push('#6a9a48'); }
    else { crowns.push([x, y + h * 0.55, z, r * 0.8, h * 0.6, r * 0.8, rnd() * 6]); cCols.push('#2e5a3a'); } };
  SITE.PINES.forEach(([x, z, r]) => tree(x, z, r, 15 + r, 'pine'));
  SITE.OLIVES.forEach(([x, z, r]) => tree(x, z, r, 8, 'olive'));
  SITE.BEECH.forEach(([x, z, r]) => tree(x, z, r, 16 + r * 2, 'beech'));
  SITE.MPINES.forEach(([x, z]) => tree(x, z, 1.8, 6, 'dwarf'));
  [[66, 128], [70, 136], [44, 145 - 6], [150, 18], [194, 50], [194, 80], [160, 140], [8, 75], [6, 60], [96, 6], [60, 92]].forEach(([x, z], i) => tree(x, z, 2.4 + (i % 3) * 0.4, 9, i % 2 ? 'olive' : 'dwarf'));
  instanced(new T.CylinderGeometry(0.6, 1, 1, 7), M.trunk, trunks);
  for (const k in TF) treeField(k, TF[k]);
  const crownG = vgrad(jitter(new T.IcosahedronGeometry(1, 2), 0.35, 2.2), -1, 1, 0.55);
  const cm = std({ color: '#ffffff', roughness: 0.9, flatShading: true, vertexColors: true });
  instanced(crownG, cm, crowns, i => new T.Color(cCols[i]).offsetHSL(0, 0, (rnd() - 0.5) * 0.05));
  // flower beds: saffron, roses, lavender
  const fl = [], fc = [];
  const bed = (x, z, w, d, n, cols, r) => { for (let i = 0; i < n; i++) { const px = x + rnd() * w, pz = z + rnd() * d; fl.push([px, groundH(px, pz) + r * 0.8, pz, r]); fc.push(cols[i % cols.length]); } };
  bed(90, 77, 24, 3.5, 160, ['#8e5cc2', '#a77ad6'], 0.25); bed(128, 115, 16, 6, 140, ['#e2577f', '#f6a3bd', '#c42f5c'], 0.32); bed(86, 94, 36, 3, 160, ['#8e7cc3', '#a493d1'], 0.26); bed(46, 104, 4, 14, 60, ['#8e7cc3', '#a493d1'], 0.26);
  bed(20, 132, 26, 2, 70, ['#f2c230', '#ffffff', '#e2577f'], 0.22); bed(60, 104, 6, 10, 50, ['#8e7cc3', '#ffffff'], 0.22);
  instanced(new T.IcosahedronGeometry(0.7, 1), std({ color: '#fff', roughness: 0.8 }), fl, i => new T.Color(fc[i]));
  const sh = []; for (let i = 0; i < 260; i++) { const x = rnd() * 200, z = rnd() * 145; let ok = groundH(x, z) > -0.1 && lidoD(x, z) > 2 && !(x > 82 && x < 126 && z > 97); for (const H of holes) if (H.lane(x, z) < 1.6) { ok = false; break; } if (ok) for (const p of SITE.PATHS) { for (let k = 0; k < p.length - 1; k++) if (C.sdSeg(x, z, p[k][0], p[k][1], p[k + 1][0], p[k + 1][1]) < 3) { ok = false; break; } if (!ok) break; } if (ok) sh.push([x, groundH(x, z) + 0.3, z, 0.6 + rnd() * 0.7, 0.45 + rnd() * 0.4, 0.6 + rnd() * 0.7, rnd() * 6]); }
  instanced(crownG, std({ color: '#5d8a40', roughness: 0.9, flatShading: true }), sh, () => new T.Color('#5d8a40').offsetHSL((rnd() - 0.5) * 0.04, 0, (rnd() - 0.5) * 0.08));
  // boulders on the mountain
  const bl = []; for (let i = 0; i < 70; i++) { const a = rnd() * 6.28, rr = 0.45 + rnd() * 0.55; const x = 27 + Math.cos(a) * 24 * rr, z = 25 + Math.sin(a) * 21 * rr; let ok = true; for (const H of [holes[7], holes[8]]) if (H.lane(x, z) < 1.2) ok = false; if (ok) bl.push([x, groundH(x, z), z, 0.6 + rnd() * 1.3, 0.5 + rnd() * 0.9, 0.6 + rnd() * 1.2, rnd() * 6]); }
  instanced(rock(1, 1), M.rockB, bl);
  // snow on the summit
  instanced(jitter(new T.SphereGeometry(1, 16, 8, 0, 6.3, 0, 1.4), 0.2, 2), std({ color: '#f6f8fa', roughness: 0.5 }), [[30.5, groundH(30.5, 29) - 0.1, 29, 3.5, 0.5, 2], [24, groundH(24, 26) - 0.1, 26, 2, 0.4, 1.4]]);
}

/* ---------------- hole meshes from the signed distance field ---------------- */
const felts = [];
const colA = new T.Color(), colB = new T.Color();
function feltColor(H, x, z, out) {
  colA.set(H.felt);
  const de = Math.hypot(x - H.end[0], z - H.end[1]);
  if (!H.heartGreen && !H.noGreenTint) colA.lerp(colB.set(H.greenTint || '#3aa35c'), (1 - smooth(H.br - 1.2, H.br - 0.2, de)) * 0.55);
  if (H.heart && C.sdPoly(x, z, H.heart) < 0.05) colA.set('#3a86c4');
  if (COURSE === 'roseto' && (H.idx === 3 || H.idx === 7)) {
    const q = H.path.st(x, z);
    if (H.idx === 3) { const m = [.22, .5, .66, .82].reduce((a, f) => Math.max(a, C.bump(q.s, f * H.L, 1.25)), 0); colA.lerp(colB.set('#b8a58a'), smooth(0.45, 0.85, m)); }
    if (H.idx === 7) { const m = [.18, .34, .5].reduce((a, f) => Math.max(a, C.bump(q.s, f * H.L, 0.6)), 0); colA.lerp(colB.set('#1f6e3a'), m * 0.8); }
  }
  if (H.bowl) { const d = Math.hypot(x - H.bowl.x, z - H.bowl.z); if (d < H.bowl.r) colA.lerp(colB.set('#f3b9cf'), 1 - smooth(H.bowl.r - 0.4, H.bowl.r, d)); }
  if (H.paint) H.paint(H, x, z, colA, colB);
  const l = H.laneP(x, z); colA.multiplyScalar(0.74 + 0.26 * smooth(0, 0.55, -l));
  out[0] = colA.r; out[1] = colA.g; out[2] = colA.b;
}
function buildHoleGeometry(H) {
  const res = 0.25, [bx0, bz0, bx1, bz1] = H.bounds;
  const nx = Math.ceil((bx1 - bx0) / res) + 1, nz = Math.ceil((bz1 - bz0) / res) + 1, N = nx * nz;
  const V = new Float32Array(N), Fv = new Float32Array(N), Hh = new Float32Array(N), Cc = new Float32Array(N * 3), tmp = [0, 0, 0];
  const [cx, cz] = H.cup;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = bx0 + i * res, z = bz0 + j * res, l = H.laneP(x, z);
    V[k] = l; Fv[k] = Math.max(l, 0.6 - Math.hypot(x - cx, z - cz));
    if (l < 0.6) { Hh[k] = H.h(x, z); if (l < 0.3) { feltColor(H, x, z, tmp); Cc[k * 3] = tmp[0]; Cc[k * 3 + 1] = tmp[1]; Cc[k * 3 + 2] = tmp[2]; } } else Hh[k] = BASE;
  }
  // normals from the height grid
  const Nn = new Float32Array(N * 3);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, hl = Hh[j * nx + Math.max(0, i - 1)], hr = Hh[j * nx + Math.min(nx - 1, i + 1)], hu = Hh[Math.max(0, j - 1) * nx + i], hd = Hh[Math.min(nz - 1, j + 1) * nx + i];
    const gx = (hr - hl) / (2 * res), gz = (hd - hu) / (2 * res), l = Math.hypot(gx, 1, gz); Nn[k * 3] = -gx / l; Nn[k * 3 + 1] = 1 / l; Nn[k * 3 + 2] = -gz / l;
  }
  const pos = [], nor = [], col = [], uv = [];
  const corner = (i, j) => j * nx + i;
  const pushV = (x, z, k0, k1, t) => { // vertex on grid edge between k0 and k1 at t
    const h = Hh[k0] + (Hh[k1] - Hh[k0]) * t; pos.push(x, h, z); uv.push(x / 3, z / 3);
    for (let c = 0; c < 3; c++) { nor.push(Nn[k0 * 3 + c] + (Nn[k1 * 3 + c] - Nn[k0 * 3 + c]) * t); }
    // colour: take the inside corner's colour
    const ki = Fv[k0] < Fv[k1] ? k0 : k1; col.push(Cc[ki * 3], Cc[ki * 3 + 1], Cc[ki * 3 + 2]);
  };
  const segs = [];
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const ks = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)];
    const xs = [bx0 + i * res, bx0 + (i + 1) * res, bx0 + (i + 1) * res, bx0 + i * res], zs = [bz0 + j * res, bz0 + j * res, bz0 + (j + 1) * res, bz0 + (j + 1) * res];
    // felt
    let anyIn = false, allIn = true; for (const k of ks) { if (Fv[k] < 0) anyIn = true; else allIn = false; }
    if (anyIn) {
      const poly = [];
      for (let e = 0; e < 4; e++) {
        const a = ks[e], b = ks[(e + 1) % 4];
        if (Fv[a] < 0) poly.push([xs[e], zs[e], a, a, 0]);
        if ((Fv[a] < 0) !== (Fv[b] < 0)) { const t = Fv[a] / (Fv[a] - Fv[b]); poly.push([xs[e] + (xs[(e + 1) % 4] - xs[e]) * t, zs[e] + (zs[(e + 1) % 4] - zs[e]) * t, a, b, t]); }
      }
      for (let q = 1; q < poly.length - 1; q++) for (const p of [poly[0], poly[q + 1], poly[q]]) pushV(p[0], p[1], p[2], p[3], p[4]);
    }
    // wall contour from the lane field
    const ins = ks.map(k => V[k] < 0), cnt = ins.filter(Boolean).length;
    if (cnt === 0 || cnt === 4) continue;
    const cr = [];
    for (let e = 0; e < 4; e++) { const a = ks[e], b = ks[(e + 1) % 4]; if (ins[e] !== ins[(e + 1) % 4]) { const t = V[a] / (V[a] - V[b]); cr[e] = [xs[e] + (xs[(e + 1) % 4] - xs[e]) * t, zs[e] + (zs[(e + 1) % 4] - zs[e]) * t, Hh[a] + (Hh[b] - Hh[a]) * t]; } }
    const es = cr.map((c, e) => c ? e : -1).filter(e => e >= 0);
    if (es.length === 2) segs.push([cr[es[0]], cr[es[1]]]);
    else if (es.length === 4) { const cin = (V[ks[0]] + V[ks[1]] + V[ks[2]] + V[ks[3]]) < 0; for (let c = 0; c < 4; c++) if (ins[c] !== cin) segs.push([cr[(c + 3) % 4], cr[c]]); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  const fm = new T.Mesh(g, M.felt); fm.receiveShadow = true; W.add(fm); felts.push(fm);
  // ring round the cup
  const hc = H.h(cx, cz);
  const rg = new T.RingGeometry(CUPR, 0.64, 48, 1); rg.rotateX(-Math.PI / 2);
  const rp = rg.attributes.position, rc = new Float32Array(rp.count * 3), ru = rg.attributes.uv;
  for (let i = 0; i < rp.count; i++) { const x = rp.getX(i) + cx, z = rp.getZ(i) + cz; rp.setXYZ(i, x, H.h(x, z) + 0.002, z); ru.setXY(i, x / 3, z / 3); feltColor(H, x, z, tmp); rc.set(tmp, i * 3); }
  rg.setAttribute('color', new T.BufferAttribute(rc, 3)); rg.computeVertexNormals();
  add(rg, M.felt, 0, 0, 0, 0, { cast: false });
  add(new T.CylinderGeometry(CUPR, CUPR, 0.4, 32, 1, true), M.cupIn, cx, hc - 0.2, cz, 0, { cast: false });
  add(new T.RingGeometry(CUPR - 0.005, CUPR + 0.03, 40).rotateX(-Math.PI / 2), M.rim, cx, hc + 0.004, cz, 0, { cast: false });
  const bot = add(new T.CircleGeometry(CUPR, 24).rotateX(-Math.PI / 2), M.cupIn, cx, hc - 0.38, cz, 0, { cast: false });
  H.cupY = hc;
  buildWalls(H, segs);
}
function buildWalls(H, segs) {
  // chain segments into loops
  const key = p => Math.round(p[0] * 1000) + ',' + Math.round(p[1] * 1000);
  const map = new Map(); segs.forEach((s, i) => { for (const e of [0, 1]) { const k = key(s[e]); if (!map.has(k)) map.set(k, []); map.get(k).push(i); } });
  const used = new Uint8Array(segs.length), loops = [];
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue; used[i] = 1; const loop = [segs[i][0], segs[i][1]];
    for (let guard = 0; guard < 100000; guard++) {
      const last = loop[loop.length - 1], cand = map.get(key(last)) || []; let nxt = -1;
      for (const c of cand) if (!used[c]) { nxt = c; break; }
      if (nxt < 0) break; used[nxt] = 1; const s = segs[nxt]; loop.push(key(s[0]) === key(last) ? s[1] : s[0]);
    }
    loops.push(loop);
  }
  const WH = 0.45, TH = 0.36, CH = 0.06;
  const pos = [], nor = [], uv = [], idx = [];
  const grad = (x, z) => { const e = 0.02; const gx = H.laneP(x + e, z) - H.laneP(x - e, z), gz = H.laneP(x, z + e) - H.laneP(x, z - e); const l = Math.hypot(gx, gz) || 1; return [gx / l, gz / l]; };
  for (const loop of loops) {
    // simplify very short steps
    const pts = [loop[0]]; for (let i = 1; i < loop.length; i++) { const a = pts[pts.length - 1], b = loop[i]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.06 || i === loop.length - 1) pts.push(b); }
    let s = 0; const base = pos.length / 3; const n = pts.length;
    for (let i = 0; i < n; i++) {
      const [x, z, h] = pts[i]; if (i) s += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
      const [gx, gz] = grad(x, z), sk = H.haz.length && H.hazD(x, z) < -0.05, top = h + (sk ? -0.01 : WH); let gb = Math.min(groundH(x + gx * TH, z + gz * TH), h) - 0.25; if (H.wallFloor != null) gb = Math.max(gb, H.wallFloor);
      const u = s / 1.2;
      // 8 verts: inner bottom, inner top(chamfer start), chamfer end, top inner, top outer, outer top, outer bottom
      const V = [
        [x, h - 0.03, z, -gx, 0, -gz, u, 0], [x, top - CH, z, -gx, 0, -gz, u, WH],
        [x, top - CH, z, -gx * .7, .7, -gz * .7, u, WH], [x + gx * CH, top, z + gz * CH, -gx * .7, .7, -gz * .7, u, WH + 0.05],
        [x + gx * CH, top, z + gz * CH, 0, 1, 0, u, 0.5], [x + gx * TH, top, z + gz * TH, 0, 1, 0, u, 0.8],
        [x + gx * TH, top, z + gz * TH, gx, 0, gz, u, 1], [x + gx * TH, gb, z + gz * TH, gx, 0, gz, u, 1 + (top - gb)]
      ];
      for (const v of V) { pos.push(v[0], v[1], v[2]); nor.push(v[3], v[4], v[5]); uv.push(v[6], v[7]); }
      if (i > 0) { const a = base + (i - 1) * 8, b = base + i * 8; for (const [p, q] of [[0, 1], [2, 3], [4, 5], [6, 7]]) idx.push(a + p, b + p, a + q, b + p, b + q, a + q); }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const mat = (M.wall[H.wall] || M.wall.stone).clone(); mat.side = T.DoubleSide; mat.map = mat.map.clone(); mat.map.needsUpdate = true; mat.map.repeat.set(1, H.wall === 'tile' || H.wall === 'checker' ? 1.6 : 1); if (mat.normalMap) { mat.normalMap = mat.normalMap.clone(); mat.normalMap.needsUpdate = true; mat.normalMap.repeat.copy(mat.map.repeat); }
  const m = new T.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; W.add(m);
}

/* ---------------- flags, tees and hole decorations ---------------- */
const flags = [], spinners = [], occluders = [], sheepMeshes = [], moverMeshes = [], bells = [];
function flagFor(H, n) {
  if (H.noFlag) { H.cupY = H.h(H.cup[0], H.cup[1]); flags.push({ g: new T.Group(), fl: { geometry: { attributes: { position: { array: [], count: 0, needsUpdate: false } } } }, base: [], lift: 0, y: H.cupY }); return; }
  const [cx, cz] = H.cup, y = H.cupY; const g = group(cx, y, cz);
  add(new T.CylinderGeometry(0.022, 0.022, 3.4, 8), new T.MeshStandardMaterial({ map: ctex(8, 64, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? PAL()[0] : '#ffffff'; c.fillRect(0, i * 8, w, 8); } }), roughness: 0.4 }), 0, 1.7 - 0.3, 0, 0, { parent: g });
  const fg = new T.PlaneGeometry(1.0, 0.62, 10, 3); fg.translate(0.5, 0, 0);
  const fl = add(fg, new T.MeshStandardMaterial({ map: flagTex(n), side: T.DoubleSide, roughness: 0.8 }), 0.02, 2.75, 0, 0, { parent: g });
  flags.push({ g, fl, base: fg.attributes.position.array.slice(), lift: 0, y });
}
function teeFor(H, n) {
  const F = H.path.frame(0), ang = -F.a;
  const [x, z] = H.path.local(0, 0.9, 0);
  const pad = add(new T.BoxGeometry(1.9, 0.03, H.w - 1.4), M.rubber, x, H.h(x, z) + 0.016, z, ang, { cast: false });
  const [dx, dz] = H.path.local(0, 0.9, 0); add(new T.CircleGeometry(0.1, 16).rotateX(-Math.PI / 2), M.white, dx, H.h(dx, dz) + 0.035, dz, 0, { cast: false });
  // hole sign beside the tee
  const [sx, sz] = H.path.local(0, -2.6, (H.signSide || -1) * (H.w / 2 + 2.8)), sy = groundH(sx, sz);
  const sg = group(sx, sy, sz, ang - Math.PI / 2 + 0.35);
  add(new T.BoxGeometry(0.12, 2.4, 0.12), M.woodB, -1, 1.2, 0, 0, { parent: sg }); add(new T.BoxGeometry(0.12, 2.4, 0.12), M.woodB, 1, 1.2, 0, 0, { parent: sg });
  add(new T.BoxGeometry(2.6, 1.65, 0.1), M.woodB, 0, 2.3, -0.02, 0, { parent: sg });
  const pl = new T.Mesh(new T.PlaneGeometry(2.45, 1.53), new T.MeshStandardMaterial({ map: signTex(n, H.it), roughness: 0.6 })); pl.position.set(0, 2.3, 0.04); sg.add(pl);
}
function occ(o) { o.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.transparent = true; m.userData.fade = 1; occluders.push(m); } }); return o; }
function rDecorate(H) {
  const i = H.idx, A = f => holeAng(H, f);
  const G = (f, lx = 0, ly = 0, dy = 0) => { const [x, y, z] = at3(H, f, lx, ly); return group(x, y + dy, z, A(f)); };
  const obsMesh = (mat, hgt, filter) => H.obs.filter(o => !filter || filter(o)).forEach(o => {
    const y = H.h(o.x, o.z);
    if (o.k === 'c') add(new T.CylinderGeometry(o.r, o.r, hgt, 24), mat, o.x, y + hgt / 2 - 0.05, o.z);
    else add(new T.BoxGeometry(o.hx * 2, hgt, o.hz * 2), mat, o.x, y + hgt / 2 - 0.05, o.z, -o.a);
  });
  if (i === 0) { // rose arch + beach cabin
    const g = G(.33); const arch = add(new T.TorusGeometry(2.75, 0.09, 8, 28, Math.PI), std({ color: '#2b2b2b', metalness: 0.6, roughness: 0.4 }), 0, 0, 0, Math.PI / 2, { parent: g });
    const roses = [], rc = []; for (let k = 0; k < 140; k++) { const a = rnd() * Math.PI, r = 2.75 + (rnd() - 0.5) * 0.35; roses.push([0, 0, 0, 0.14 + rnd() * 0.1]); const lx = (rnd() - 0.5) * 0.5; const wp = new T.Vector3(lx, Math.sin(a) * r, Math.cos(a) * r).applyAxisAngle(new T.Vector3(0, 1, 0), g.rotation.y).add(g.position); roses[k] = [wp.x, wp.y, wp.z, 0.12 + rnd() * 0.12]; rc.push(['#f06a96', '#ffd0de', '#d63a6a', '#3f7a3a', '#2f6b3a'][k % 5]); }
    instanced(new T.IcosahedronGeometry(1, 1), std({ roughness: 0.8 }), roses, k => new T.Color(rc[k]));
    const cb = G(1, 6.1, 0); add(new T.BoxGeometry(2.4, 6, 5.2), new T.MeshStandardMaterial({ map: TX.stripe, roughness: 0.7 }), 0, 3, 0, 0, { parent: cb }); add(new T.ConeGeometry(4, 1.4, 4), M.white, 0, 6.7, 0, Math.PI / 4, { parent: cb }).scale.set(0.5, 1, 1);
  }
  if (i === 1) { // pier deck and pilings in the lane
    const F = H.path.frame(0.5); add(new T.BoxGeometry(6, 0.3, 30), M.timberB, F.x, BASE - 0.32, 113);
    for (let z = 100; z < 128; z += 4) for (const s of [-2.8, 2.8]) add(new T.CylinderGeometry(0.22, 0.22, 3, 8), M.trunk, 178 + s, -1.2, z);
    obsMesh(M.trunk, 2.4);
    H.obs.forEach(o => add(new T.TorusGeometry(o.r + 0.02, 0.06, 8, 24).rotateX(Math.PI / 2), std({ color: '#d9c7a0' }), o.x, H.h(o.x, o.z) + 0.6, o.z));
  }
  if (i === 2) { // biplane over the lane
    const g = G(.4, 0, 0, 3.1); occ(g);
    const cream = std({ color: '#efe9da', roughness: 0.6 }), red = std({ color: '#8a2a2a' });
    add(new T.BoxGeometry(2.6, 0.14, 16), cream, 0, 0, 0, 0, { parent: g }); add(new T.BoxGeometry(2.4, 0.12, 14), cream, 0.2, -1.6, 0, 0, { parent: g });
    for (const s of [-5, -2, 2, 5]) add(new T.CylinderGeometry(0.05, 0.05, 1.6, 6), M.dark, 0, -0.8, s, 0, { parent: g });
    const fus = add(new T.CylinderGeometry(0.55, 0.3, 9.4, 12), std({ color: '#c9b27a', roughness: 0.6 }), 0.1, -0.6, 0, 0, { parent: g }); fus.rotation.z = Math.PI / 2;
    add(new T.BoxGeometry(1.3, 1.4, 0.1), red, -4.3, -0.1, 0, 0, { parent: g }); add(new T.BoxGeometry(1.3, 0.08, 3.4), cream, -4.3, -0.55, 0, 0, { parent: g });
    const pr = group(4.95, -0.6, 0, 0, g); add(new T.BoxGeometry(0.08, 4.8, 0.3), M.dark, 0, 0, 0, 0, { parent: pr }); add(new T.SphereGeometry(0.3, 12, 8), M.dark, 0, 0, 0, 0, { parent: pr }); spinners.push({ o: pr, ax: 'x', sp: 9 });
    for (const s of [-1, 1]) { const [x, , z] = at3(H, .4, 0, s * 3.3); add(new T.CylinderGeometry(0.12, 0.12, 4.6, 8), M.dark, x, 1.6, z); }
    const r = rock(1, 1); for (let k = 0; k < 4; k++) { const [x, , z] = at3(H, 0.33 + k * 0.03, 0, (k % 2 ? 1 : -1) * 4); add(r, M.stoneB, x, -0.6, z).scale.set(1.4, 0.8, 1.2); }
  }
  if (i === 4) { obsMesh(M.wall.tile, 0.5); H.obs.forEach(o => add(new T.BoxGeometry(1.2, 0.08, 1.2), M.gold, o.x, H.h(o.x, o.z) + 0.47, o.z, -o.a)); }
  if (i === 5) { // pergola and barrel
    const g = G(.38); occ(g);
    for (let x = -7; x <= 7; x += 3.5) for (const s of [-3.3, 3.3]) add(new T.BoxGeometry(0.3, 7, 0.3), M.woodB, x, 3.2, s, 0, { parent: g });
    for (const s of [-3.3, 3.3]) add(new T.BoxGeometry(14.6, 0.3, 0.3), M.woodB, 0, 6.8, s, 0, { parent: g });
    for (let x = -7; x <= 7; x += 1.4) add(new T.BoxGeometry(0.18, 0.18, 7.2), M.woodB, x, 7.0, 0, 0, { parent: g });
    const lv = []; const wp = new T.Vector3(); for (let k = 0; k < 90; k++) { wp.set((rnd() - 0.5) * 14.5, 7.1 + rnd() * 0.4, (rnd() - 0.5) * 7).applyAxisAngle(new T.Vector3(0, 1, 0), g.rotation.y).add(g.position); lv.push([wp.x, wp.y, wp.z, 0.6 + rnd() * 0.5, 0.35, 0.6 + rnd() * 0.5, rnd() * 6]); }
    occ(instanced(rock(1, 1), M.leaf, lv));
    const gr = []; for (let k = 0; k < 28; k++) { wp.set((rnd() - 0.5) * 13, 6.3 + rnd() * 0.3, (rnd() < 0.5 ? -1 : 1) * (1 + rnd() * 2)).applyAxisAngle(new T.Vector3(0, 1, 0), g.rotation.y).add(g.position); gr.push([wp.x, wp.y, wp.z, 0.18, 0.32, 0.18]); }
    instanced(new T.SphereGeometry(1, 8, 6), std({ color: '#4a2346', roughness: 0.4 }), gr);
    const b = G(.86); occ(b);
    const bar = add(new T.CylinderGeometry(1.15, 1.15, 4, 24, 1, true), new T.MeshStandardMaterial({ map: TX.wood, side: T.DoubleSide, roughness: 0.7 }), 0, 1.05, 0, 0, { parent: b }); bar.rotation.z = Math.PI / 2;
    for (const x of [-1.7, 0, 1.7]) { const hp = add(new T.TorusGeometry(1.18, 0.05, 6, 28), std({ color: '#3a3634', metalness: 0.5 }), x, 1.05, 0, Math.PI / 2, { parent: b }); }
    obsMesh(std({ color: '#5a3a22' }), 0.5);
  }
  if (i === 6) { // warrior of Capestrano
    const g = G(.52); occ(g); const L = M.limestone;
    obsMesh(L, 0.8);
    for (const s of [-1, 1]) { const leg = add(new T.CylinderGeometry(0.34, 0.42, 3.3, 10), L, 0, 2.3, s * 1.05, 0, { parent: g }); leg.rotation.x = -s * 0.35; }
    add(new T.CylinderGeometry(1.0, 0.75, 2.6, 14), L, 0, 5.2, 0, 0, { parent: g });
    add(new T.BoxGeometry(0.5, 0.45, 2.0), L, 0.5, 5.4, 0, 0, { parent: g }); add(new T.BoxGeometry(0.4, 1.4, 0.3), L, 0.85, 5.0, 0.2, 0, { parent: g });
    add(new T.SphereGeometry(0.55, 14, 10), L, 0, 7.0, 0, 0, { parent: g });
    add(new T.CylinderGeometry(1.75, 1.75, 0.12, 32), L, 0, 7.55, 0, 0, { parent: g }); add(new T.CylinderGeometry(0.4, 0.5, 0.6, 14), L, 0, 7.85, 0, 0, { parent: g });
    add(new T.CylinderGeometry(0.85, 0.85, 0.1, 20), L, 0.95, 5.3, 0, 0, { parent: g }).rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) add(new T.BoxGeometry(0.2, 6.2, 0.2), L, -0.2, 3.6, s * 2.1, 0, { parent: g });
  }
  if (i === 8) { // Rocca Calascio gatehouse and the octagonal church
    const g = G(.28); occ(g);
    for (const s of [-1, 1]) { add(new T.BoxGeometry(4, 6.5, 2.1), M.stoneB, 0, 3.0, s * 3.35, 0, { parent: g }); for (const x of [-2, 2]) add(new T.CylinderGeometry(0.9, 1.0, 7.5, 14), M.stoneB, x, 3.4, s * 4.4, 0, { parent: g }); }
    add(new T.BoxGeometry(4, 1.6, 9), M.stoneB, 0, 5.6, 0, 0, { parent: g });
    for (let z = -4.2; z <= 4.2; z += 1.2) add(new T.BoxGeometry(4.1, 0.6, 0.6), M.stoneB, 0, 6.7, z, 0, { parent: g });
    const o = H.obs[0], y = H.h(o.x, o.z);
    const ch = group(o.x, y, o.z); occ(ch);
    add(new T.CylinderGeometry(0.95, 0.95, 2.4, 8), M.white, 0, 1.1, 0, Math.PI / 8, { parent: ch }); add(new T.ConeGeometry(1.15, 1.1, 8), M.roof, 0, 2.85, 0, Math.PI / 8, { parent: ch }); add(new T.SphereGeometry(0.3, 10, 8), M.white, 0, 3.4, 0, 0, { parent: ch });
  }
  if (i === 9) { // wall of masks with spouts, and the mask boulder
    const wall = []; const masks = [];
    for (let k = 0; k < 13; k++) { const f = 0.06 + k * 0.04, [x, y, z] = at3(H, f, 0, -3.0); masks.push([x, y, z, f]); }
    const { x: ax, z: az } = H.path.frame(0.06), { x: bx, z: bz } = H.path.frame(0.56);
    const [wx0, wz0] = H.path.local(0.02, 0, -3.15), [wx1, wz1] = H.path.local(0.58, 0, -3.15);
    const wl = Math.hypot(wx1 - wx0, wz1 - wz0); const wm = std({ map: TX.checker.clone(), roughness: 0.6 }); wm.map.repeat.set(wl / 2, 1.2); wm.map.needsUpdate = true;
    add(new T.BoxGeometry(wl, 2.6, 0.5), wm, (wx0 + wx1) / 2, 1.3, (wz0 + wz1) / 2, holeAng(H, 0.3));
    masks.forEach(([x, y, z, f]) => { const g = group(x, 1.6, z, A(f)); const face = add(new T.SphereGeometry(0.42, 14, 10), std({ color: '#f1e6d6', map: TX.rock, roughness: 0.8 }), 0, 0, 0.0, 0, { parent: g }); face.scale.set(1, 1.05, 0.55); for (const s of [-1, 1]) add(new T.SphereGeometry(0.07, 6, 6), M.dark, s * 0.15, 0.1, 0.22, 0, { parent: g }); add(new T.CylinderGeometry(0.05, 0.05, 0.3, 6), M.bronze, 0, -0.18, 0.3, 0, { parent: g }).rotation.x = Math.PI / 2;
      const curve = new T.QuadraticBezierCurve3(new T.Vector3(0, -0.18, 0.45), new T.Vector3(0, -0.1, 0.95), new T.Vector3(0, -1.35, 1.05)); add(new T.TubeGeometry(curve, 8, 0.035, 5), new T.MeshStandardMaterial({ color: '#bfe3f5', transparent: true, opacity: 0.6, roughness: 0.1 }), 0, 0, 0, 0, { parent: g, cast: false }); });
    const o = H.obs[0], y = H.h(o.x, o.z); const mb = add(rock(o.r, 2), std({ color: '#e8d8c8', map: TX.rock }), o.x, y + 0.35, o.z); mb.scale.y = 0.75;
    // the 99 Cannelle basin from the plan
    const bs = new T.Mesh(shapeGeo([[24, 67], [39, 67], [38, 78], [25, 78]], 0.6), std({ map: TX.checker }));
    add(new T.BoxGeometry(15, 1.2, 0.6), std({ map: TX.checker }), 31.5, 0.6, 67); add(new T.BoxGeometry(13.5, 1.2, 0.6), std({ map: TX.checker }), 31.5, 0.6, 78);
    add(new T.BoxGeometry(0.6, 1.2, 11), std({ map: TX.checker }), 24.5, 0.6, 72.5); add(new T.BoxGeometry(0.6, 1.2, 11), std({ map: TX.checker }), 38.5, 0.6, 72.5);
    const wq = new T.Mesh(shapeGeo([[25, 68], [38, 68], [37.5, 77.4], [25.4, 77.4]], 0.5), waterMat(1)); W.add(wq);
    for (let x = 26.5; x < 37; x += 1.1) add(new T.SphereGeometry(0.28, 8, 6), std({ color: '#f1e6d6' }), x, 1.0, 67.4);
  }
  if (i === 10) { // basilica façade with three doors
    const g = G(.46); occ(g); const ck = std({ map: TX.checker.clone(), roughness: 0.6 }); ck.map.repeat.set(2, 2); ck.map.needsUpdate = true;
    H.obs.forEach(o => { const y = H.h(o.x, o.z); });
    for (const [y0, y1] of [[-5.2, -1.85], [-1.25, -0.6], [0.6, 1.25], [1.85, 5.2]]) add(new T.BoxGeometry(2.2, 2.4, y1 - y0), ck, 0, 1.15, (y0 + y1) / 2, 0, { parent: g });
    add(new T.BoxGeometry(2.2, 7.5, 10.4), ck, 0, 6.1, 0, 0, { parent: g });
    const glass = std({ color: '#2a4f8a', metalness: 0.3, roughness: 0.2, emissive: '#0d2244' });
    for (const [z, r, y] of [[0, 1.4, 6.6], [-3.4, 0.8, 5.6], [3.4, 0.8, 5.6]]) { const rw = add(new T.CylinderGeometry(r, r, 0.3, 24), glass, -1.05, y, z, 0, { parent: g }); rw.rotation.z = Math.PI / 2; const rr = add(new T.TorusGeometry(r, 0.12, 8, 28), M.white, -1.15, y, z, Math.PI / 2, { parent: g }); }
    add(new T.BoxGeometry(0.2, 2.5, 1.6), M.gold, -1.1, 1.2, 0, 0, { parent: g }).scale.set(1, 1, 1);
    add(new T.BoxGeometry(2.4, 0.4, 10.8), M.white, 0, 9.95, 0, 0, { parent: g });
  }
  if (i === 11) { // bear cave
    const g = G(.46); occ(g);
    const tun = add(new T.CylinderGeometry(2.7, 2.7, 10, 24, 1, true, 0, Math.PI), new T.MeshStandardMaterial({ map: TX.rock, side: T.DoubleSide, roughness: 0.95, color: '#a39783' }), 0, -0.1, 0, 0, { parent: g });
    tun.rotation.set(Math.PI / 2, 0, -Math.PI / 2); tun.scale.set(1.35, 1, 1);
    const rs = rock(1, 1); for (let k = 0; k < 16; k++) { const a = rnd() * Math.PI, x = (rnd() - 0.5) * 10; add(rs, M.rockB, x, Math.sin(a) * 2.9, Math.cos(a) * 3.7, rnd() * 6, { parent: g }).scale.set(1 + rnd(), 0.7 + rnd() * 0.6, 1 + rnd()); }
    obsMesh(M.rockB, 0.5);
    const bear = group(5.2, groundH(5.2, 124) + 1.2, 124, Math.PI / 2 + 0.5); const bm = std({ color: '#5e412b', metalness: 0.4, roughness: 0.5 });
    add(rock(1.4, 1), M.rockB, 0, -0.6, 0, 0, { parent: bear }).scale.set(1.5, 0.8, 1.3);
    add(new T.SphereGeometry(1, 16, 12), bm, 0, 1.1, 0, 0, { parent: bear }).scale.set(1.2, 0.95, 1.8);
    add(new T.SphereGeometry(0.65, 16, 12), bm, 0, 1.7, 1.6, 0, { parent: bear }); add(new T.SphereGeometry(0.3, 10, 8), bm, 0, 1.5, 2.2, 0, { parent: bear });
    for (const s of [-1, 1]) { add(new T.SphereGeometry(0.2, 8, 6), bm, s * 0.42, 2.25, 1.5, 0, { parent: bear }); for (const z of [-0.9, 0.9]) add(new T.CylinderGeometry(0.28, 0.3, 1.1, 8), bm, s * 0.6, 0.35, z, 0, { parent: bear }); }
  }
  if (i === 12) { // stepping stones on the approach
    [[0, -1.2], [1, 1.1]].forEach(([lx, ly]) => { const [x, y, z] = at3(H, .45, lx, ly); add(new T.CylinderGeometry(0.55, 0.6, 0.12, 16), std({ color: '#cfc6b6', map: TX.rock }), x, y + 0.03, z, 0, { cast: false }); });
    for (let k = 0; k < 6; k++) add(new T.CylinderGeometry(0.7, 0.7, 0.15, 14), std({ color: '#cfc6b6', map: TX.rock }), 52 + k * 1.6, 0.1, 128.5 - k * 0.6);
  }
  if (i === 13) { // Majella cliff with hermit niche and bell; rock ledges
    obsMesh(M.rockB, 0.7);
    const cl = add(jitter(new T.BoxGeometry(6, 9, 20, 6, 8, 12), 0.9, 0.7), M.rockB, 65.5, 3.5, 90); occ(cl);
    add(new T.BoxGeometry(0.4, 2.2, 1.6), M.dark, 62.4, 2.8 + 1.2, 86.5);
    const bf = group(63, 0, 82.5); add(new T.BoxGeometry(0.15, 3.4, 0.15), M.woodB, 0, 1.7, -0.6, 0, { parent: bf }); add(new T.BoxGeometry(0.15, 3.4, 0.15), M.woodB, 0, 1.7, 0.6, 0, { parent: bf }); add(new T.BoxGeometry(0.15, 0.15, 1.4), M.woodB, 0, 3.4, 0, 0, { parent: bf }); add(new T.CylinderGeometry(0.15, 0.32, 0.5, 14, 1, true), M.bronze, 0, 3.0, 0, 0, { parent: bf });
  }
  if (i === 14) { // laurel tree in its planter and Ovid's book
    const o = H.obs[0], y = H.h(o.x, o.z);
    add(new T.CylinderGeometry(o.r, o.r + 0.1, 0.7, 28), M.stoneB, o.x, y + 0.3, o.z); add(new T.CylinderGeometry(o.r - 0.15, o.r - 0.15, 0.05, 28), std({ color: '#4a3a28' }), o.x, y + 0.66, o.z);
    add(new T.CylinderGeometry(0.2, 0.3, 4, 8), M.trunk, o.x, y + 2.5, o.z);
    const lc = add(jitter(new T.IcosahedronGeometry(2.3, 2), 0.6, 1), std({ color: '#3f6e3a', flatShading: true, roughness: 0.9 }), o.x, y + 5.2, o.z); lc.scale.y = 1.15; occ(lc);
    const [bx, by, bz] = at3(H, .9, 0, -3.6); const bk = group(bx, groundH(bx, bz), bz, A(.9));
    add(new T.BoxGeometry(0.4, 1.6, 0.4), M.stoneB, 0, 0.8, 0, 0, { parent: bk });
    for (const s of [-1, 1]) { const pg = add(new T.BoxGeometry(0.9, 0.06, 0.7), M.bronze, s * 0.42, 1.7, 0, 0, { parent: bk }); pg.rotation.z = s * 0.25; }
  }
  if (i === 15) { // sugar bowl, pipe, confetti stones
    const b = H.bowl, y = H.h(b.x, b.z);
    add(new T.TorusGeometry(b.r + 0.18, 0.18, 10, 48).rotateX(Math.PI / 2), std({ color: '#fdfbff', roughness: 0.25 }), b.x, BASE + 0.45, b.z);
    const exitY = H.h(H.pipeOut.x, H.pipeOut.z);
    const curve = new T.CatmullRomCurve3([new T.Vector3(b.x, BASE - 0.6, b.z), new T.Vector3(b.x - 0.4, BASE + 0.6, b.z + 2.2), new T.Vector3(H.pipeOut.x + 0.6, BASE + 1.0, H.pipeOut.z - 1.6), new T.Vector3(H.pipeOut.x - H.pipeOut.tx * 0.8, exitY + 0.2, H.pipeOut.z - H.pipeOut.tz * 0.8)]);
    add(new T.TubeGeometry(curve, 30, 0.26, 12), std({ color: '#f7c6d9', roughness: 0.3 }), 0, 0, 0);
    const cs = []; const cc = ['#f7c6d9', '#bfe3f5', '#fff4c2', '#d9f2c9', '#ffffff'];
    [.12, .3, .62, .8, .95].forEach((f, k) => { const [x, yy, z] = at3(H, f, 0, k % 2 ? 2.45 : -2.45); cs.push([x, yy + 0.55, z, 0.32, 0.2, 0.22, rnd() * 3]); });
    for (let k = 0; k < 24; k++) { const a = rnd() * 6.28; cs.push([126 + Math.cos(a) * 1.5, 0.3 + rnd() * 0.6, 46 + Math.sin(a) * 1.5, 0.3, 0.2, 0.22, rnd() * 3, rnd(), rnd()]); }
    instanced(new T.SphereGeometry(1, 14, 10), std({ roughness: 0.35 }), cs, k => new T.Color(cc[k % 5]));
  }
  if (i === 16) { // dry-stone walls, sheep, sheepdog
    obsMesh(M.wall.drystone, 0.85);
    const wool = std({ color: '#f7f4ec', roughness: 1, flatShading: true }), blk = std({ color: '#2a2622' });
    const woolG = jitter(new T.IcosahedronGeometry(0.62, 1), 0.2, 3);
    H.movers.forEach(m => { const g = group(0, 0, 0); const body = add(woolG, wool, 0, 0.72, 0, 0, { parent: g }); body.scale.set(1.25, 0.85, 0.95); add(new T.SphereGeometry(0.24, 10, 8), blk, 0.82, 0.95, 0, 0, { parent: g }).scale.set(1.3, 1, 0.9); for (const [x, z] of [[-0.4, -0.3], [-0.4, 0.3], [0.4, -0.3], [0.4, 0.3]]) add(new T.CylinderGeometry(0.06, 0.06, 0.5, 6), blk, x, 0.25, z, 0, { parent: g }); sheepMeshes.push({ g, m, H }); });
    const [dx, dy, dz] = at3(H, 0, -0.5, -3.6); const dog = group(dx, groundH(dx, dz), dz, A(0)); add(new T.SphereGeometry(0.5, 12, 8), M.white, 0, 0.9, 0, 0, { parent: dog }).scale.set(1.5, 0.9, 0.8); add(new T.SphereGeometry(0.34, 10, 8), M.white, 0.75, 1.4, 0, 0, { parent: dog });
  }
  if (i === 17) { // arrosticini pins, the fornacella trough, the bell
    H.obs.filter(o => o.pin).forEach(o => { const y = H.h(o.x, o.z); add(new T.CylinderGeometry(o.r, o.r, 0.25, 12), std({ color: '#2b1f17', roughness: 0.9 }), o.x, y + 0.12, o.z); add(new T.CylinderGeometry(0.035, 0.035, 0.55, 6), std({ color: '#b9b9b9', metalness: 0.9, roughness: 0.3 }), o.x, y + 0.5, o.z); add(new T.BoxGeometry(0.12, 0.08, 0.08), std({ color: '#8a4a2a' }), o.x, y + 0.6, o.z); });
    obsMesh(M.wall.iron, 0.7, o => !o.pin);
    H.obs.filter(o => !o.pin).forEach(o => { add(new T.BoxGeometry(o.hx * 2 - 0.2, 0.06, o.hz * 2 - 0.3), std({ color: '#ff6a1a', emissive: '#ff4a00', emissiveIntensity: 1.6 }), o.x, H.h(o.x, o.z) + 0.67, o.z, -o.a, { cast: false }); });
    const [bx, , bz] = at3(H, 1, 2.0, -6.0); const bf = group(bx, groundH(bx, bz), bz); add(new T.BoxGeometry(0.15, 4, 0.15), M.woodB, -0.6, 2, 0, 0, { parent: bf }); add(new T.BoxGeometry(0.15, 4, 0.15), M.woodB, 0.6, 2, 0, 0, { parent: bf }); add(new T.BoxGeometry(1.4, 0.15, 0.15), M.woodB, 0, 4, 0, 0, { parent: bf });
    const bell = group(0, 3.9, 0, 0, bf); add(new T.CylinderGeometry(0.18, 0.4, 0.6, 16, 1, true), M.gold, 0, -0.3, 0, 0, { parent: bell }); bells.push(bell);
    add(new T.BoxGeometry(5, 0.8, 1.6), M.wall.iron, 66, 0.4, 111.8); add(new T.BoxGeometry(4.6, 0.05, 1.2), std({ color: '#ff6a1a', emissive: '#ff4a00', emissiveIntensity: 1.6 }), 66, 0.82, 111.8, 0, { cast: false });
  }
  if (i === 3) { const r = rock(1, 1); [[.3, -3.6], [.45, -3.8], [.6, -3.5], [.78, -3.9]].forEach(([f, ly]) => { const [x, , z] = at3(H, f, 0, ly); add(r, M.wall.clay, x, 0.2, z, rnd() * 6).scale.set(1.2, 1.4 + rnd(), 0.9); }); }
}

/* ---------------- ball, aim, guide, trail, confetti ---------------- */
const PCOL = ['#ffffff', '#ffd23f', '#ff7ea5', '#79bdf0'];
const ballMat = new T.MeshPhysicalMaterial({ map: TX.ball, roughness: 0.35, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1 });
const ball = new T.Mesh(new T.SphereGeometry(R, 32, 20), ballMat); ball.castShadow = true; scene.add(ball);
const marker = new T.Mesh(new T.RingGeometry(0.16, 0.2, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false })); scene.add(marker);
const arrowTex = ctex(256, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0.15)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
arrowTex.wrapS = arrowTex.wrapT = T.ClampToEdgeWrapping;
const arrowMat = new T.MeshBasicMaterial({ color: '#ffffff', map: arrowTex, transparent: true, opacity: 0.95, depthWrite: false, depthTest: false, toneMapped: false });
const arrowG = new T.BufferGeometry(); { const s = new T.Shape(); s.moveTo(0, -0.06); s.lineTo(0.8, -0.06); s.lineTo(0.8, -0.16); s.lineTo(1, 0); s.lineTo(0.8, 0.16); s.lineTo(0.8, 0.06); s.lineTo(0, 0.06); s.lineTo(0, -0.06); arrowG.copy(new T.ShapeGeometry(s)); arrowG.rotateX(-Math.PI / 2); }
const arrow = new T.Mesh(arrowG, arrowMat); arrow.visible = false; arrow.renderOrder = 20; arrow.frustumCulled = false; scene.add(arrow);
const arrowOut = new T.Mesh(arrowG, new T.MeshBasicMaterial({ color: '#0b1622', transparent: true, opacity: 0.45, depthWrite: false, depthTest: false })); arrowOut.renderOrder = 19; arrowOut.frustumCulled = false; arrowOut.visible = false; scene.add(arrowOut);
const ghost = new T.Mesh(new T.SphereGeometry(R * 1.15, 20, 12), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false, depthTest: false })); ghost.renderOrder = 21; ghost.visible = false; scene.add(ghost);
const DOTS = 90; const dots = new T.InstancedMesh(new T.CircleGeometry(0.045, 10).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, toneMapped: false }), DOTS); dots.renderOrder = 18; dots.count = 0; dots.frustumCulled = false; scene.add(dots);
const TRAIL = 48; const trailG = new T.BufferGeometry(); trailG.setAttribute('position', new T.BufferAttribute(new Float32Array(TRAIL * 3), 3)); trailG.setDrawRange(0, 0);
const trail = new T.Line(trailG, new T.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.45 })); trail.frustumCulled = false; scene.add(trail); const trailPts = [];
const CONF = 220; const confM = new T.InstancedMesh(new T.PlaneGeometry(0.12, 0.07), new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.6 }), CONF); confM.count = 0; confM.frustumCulled = false; scene.add(confM);
const conf = []; const CC = ['#f7c6d9', '#bfe3f5', '#fff4c2', '#d9f2c9', '#ffffff', '#c42f5c', '#f2c230', '#0a568f'];
for (let i = 0; i < CONF; i++) confM.setColorAt(i, new T.Color(CC[i % CC.length]));
function burst(x, y, z, n = 160) { conf.length = 0; for (let i = 0; i < Math.min(n, CONF); i++) { const a = rnd() * 6.28, sp = 2 + rnd() * 5; conf.push({ p: new T.Vector3(x, y, z), v: new T.Vector3(Math.cos(a) * sp * 0.4, 6 + rnd() * 6, Math.sin(a) * sp * 0.4), r: new T.Euler(rnd() * 6, rnd() * 6, rnd() * 6), w: (rnd() - 0.5) * 18, life: 3 + rnd() * 1.5 }); } }
// fountain spray particles
const sprayN = 160; const spray = new T.InstancedMesh(new T.SphereGeometry(0.05, 6, 4), new T.MeshStandardMaterial({ color: '#e6f4fb', transparent: true, opacity: 0.7, roughness: 0.1 }), sprayN); spray.frustumCulled = false; scene.add(spray); const sprayP = [];
for (let i = 0; i < sprayN; i++) sprayP.push({ t: rnd() * 1.2, a: rnd() * 6.28 });

/* ---------------- audio ---------------- */
const AU = { ctx: null, on: sget('rmg.sound') !== '0', music: sget('rmg.music') !== '0', master: null, mus: null, sfx: null, next: 0, step: 0 };
function audioInit() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  try { AU.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  const c = AU.ctx; AU.master = c.createGain(); AU.master.gain.value = AU.on ? 0.9 : 0; AU.master.connect(c.destination);
  AU.sfx = c.createGain(); AU.sfx.connect(AU.master); AU.mus = c.createGain(); AU.mus.gain.value = AU.music ? 0.16 : 0; AU.mus.connect(AU.master);
  // ambience: soft wind and distant sea
  const len = c.sampleRate * 4, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0); let b = 0; for (let i = 0; i < len; i++) { b = b * 0.985 + (Math.random() * 2 - 1) * 0.015; d[i] = b * 3; }
  const src = c.createBufferSource(); src.buffer = buf; src.loop = true; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; const ag = c.createGain(); ag.gain.value = 0.16; src.connect(lp).connect(ag).connect(AU.master); src.start();
  const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.08; lg.gain.value = 0.08; lfo.connect(lg).connect(ag.gain); lfo.start();
  AU.noise = (() => { const l = c.sampleRate * 0.5, nb = c.createBuffer(1, l, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < l; i++) nd[i] = Math.random() * 2 - 1; return nb; })();
  AU.next = c.currentTime + 0.2;
}
function tone(f, t0, dur, type, vol, f2, dest) { const c = AU.ctx; if (!c) return; const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); o.connect(g).connect(dest || AU.sfx); o.start(t0); o.stop(t0 + dur + 0.05); }
function noiseHit(t0, dur, freq, q, vol) { const c = AU.ctx; if (!c) return; const s = c.createBufferSource(); s.buffer = AU.noise; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; const g = c.createGain(); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); s.connect(f).connect(g).connect(AU.sfx); s.start(t0); s.stop(t0 + dur + 0.02); }
const SFX = {
  putt(p) { const t = AU.ctx && AU.ctx.currentTime; if (!t) return; noiseHit(t, 0.05, 3200, 1.2, 0.5 + p * 0.6); tone(1400, t, 0.09, 'sine', 0.25 + p * 0.25, 900); },
  wall(v, kind) { const t = AU.ctx && AU.ctx.currentTime; if (!t) return; const vol = Math.min(0.7, v / 10); if (kind === 'iron' || kind === 'tile') tone(900, t, 0.12, 'triangle', vol * 0.6, 700); tone(kind === 'rock' || kind === 'stone' || kind === 'drystone' ? 300 : 210, t, 0.09, 'sine', vol, 120); noiseHit(t, 0.04, 1200, 2, vol * 0.6); },
  cup() { const t = AU.ctx && AU.ctx.currentTime; if (!t) return; [0, 0.07, 0.12, 0.2].forEach((d, i) => noiseHit(t + d, 0.05, 2200 - i * 300, 4, 0.35 - i * 0.06)); tone(170, t + 0.18, 0.25, 'sine', 0.5, 90); },
  lip() { const t = AU.ctx && AU.ctx.currentTime; if (!t) return; noiseHit(t, 0.06, 2600, 3, 0.4); tone(600, t, 0.06, 'triangle', 0.15, 400); },
  bell() { const t = AU.ctx && AU.ctx.currentTime; if (!t) return; [0, 0.9, 1.8].forEach(d => { tone(880, t + d, 2.2, 'sine', 0.35); tone(2210, t + d, 1.2, 'sine', 0.12); tone(1320, t + d, 1.6, 'sine', 0.1); }); },
  cheer(big) { const t = AU.ctx && AU.ctx.currentTime; if (!t) return; for (let i = 0; i < (big ? 70 : 30); i++) noiseHit(t + Math.random() * (big ? 2.2 : 1.2), 0.04, 1500 + Math.random() * 2500, 3, 0.12); [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.09, 0.5, 'triangle', 0.18)); },
  baa() { const t = AU.ctx && AU.ctx.currentTime; if (!t) return; const c = AU.ctx, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(330, t); o.frequency.linearRampToValueAtTime(300, t + 0.5); const v = c.createOscillator(), vg = c.createGain(); v.frequency.value = 22; vg.gain.value = 14; v.connect(vg).connect(o.frequency); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 2; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6); o.connect(f).connect(g).connect(AU.sfx); o.start(t); v.start(t); o.stop(t + 0.65); v.stop(t + 0.65); },
  splash() { const t = AU.ctx && AU.ctx.currentTime; if (!t) return; noiseHit(t, 0.4, 800, 0.8, 0.4); },
  whoosh() { const t = AU.ctx && AU.ctx.currentTime; if (!t) return; noiseHit(t, 0.5, 600, 0.6, 0.15); },
  chirp() { const t = AU.ctx && AU.ctx.currentTime; if (!t) return; const f = 2500 + Math.random() * 1500; for (let i = 0; i < 2 + (Math.random() * 3 | 0); i++) tone(f, t + i * 0.11, 0.08, 'sine', 0.04, f * 1.3); }
};
// a light tarantella-flavoured loop in A minor (6/8), synthesised
const SONG = (() => { const A = [57, 60, 64, 69, 64, 60], Dm = [62, 65, 69, 74, 69, 65], E = [64, 68, 71, 76, 71, 68], F = [65, 69, 72, 77, 72, 69]; const prog = [A, A, Dm, Dm, E, E, A, A, F, F, Dm, E, A, Dm, E, A]; const mel = [76, 0, 74, 72, 0, 71, 72, 74, 76, 77, 76, 74, 72, 0, 71, 69, 0, 71, 72, 0, 74, 76, 0, 0]; return { prog, mel }; })();
const SONG_T = (() => { // D major waltz for Tuscany: bass, oom-pah chords, tremolo mandolin
  const D = [50, 66, 69], Bm = [47, 62, 66], G = [43, 62, 67], A = [45, 64, 69];
  const bars = [D, D, Bm, Bm, G, G, A, A, D, D, Bm, Bm, G, A, D, D];
  const mel = [74, 0, 0, 73, 0, 74, 76, 0, 0, 74, 0, 71, 71, 0, 0, 69, 0, 71, 74, 0, 0, 0, 0, 0, 79, 0, 0, 78, 0, 76, 74, 0, 0, 76, 0, 78, 76, 0, 0, 73, 0, 69, 74, 0, 0, 0, 0, 0];
  return { prog: bars.map(c => [c[0], c[1], c[2], c[1]]), roots: bars.map(c => c[0]), mel, bpm: 132, waltz: true }; })();
function musicTick() {
  const c = AU.ctx; if (!c || !AU.music) return; const SG = (WORLDS[COURSE] && WORLDS[COURSE].song) || SONG; const spb = 60 / (SG.bpm || 168);
  if (SG.waltz) { // 3/4 with a mandolin tremolo melody
    while (AU.next < c.currentTime + 0.25) {
      const s = AU.step, bar = Math.floor(s / 6) % SG.prog.length, b = s % 6, ch = SG.prog[bar], t = AU.next, mf = n => 440 * Math.pow(2, (n - 69) / 12);
      if (b === 0) tone(mf(SG.roots[bar]), t, 0.6, 'sine', 0.32, null, AU.mus);
      if (b === 2 || b === 4) { tone(mf(ch[1]), t, 0.25, 'triangle', 0.12, null, AU.mus); tone(mf(ch[2]), t, 0.25, 'triangle', 0.1, null, AU.mus); }
      const mn = SG.mel[s % SG.mel.length]; if (mn && Math.floor(s / 48) % 2 === 1) for (let k = 0; k < 4; k++) tone(mf(mn), t + k * spb / 8, spb / 9, 'sawtooth', 0.022, null, AU.mus);
      else if (b === 0 || b === 3) tone(mf(ch[(s >> 1) % 3 + 1] + 12), t, 0.3, 'triangle', 0.05, null, AU.mus);
      AU.next += spb / 2; AU.step++;
    }
    return;
  }
  while (AU.next < c.currentTime + 0.25) {
    const s = AU.step, bar = Math.floor(s / 6) % SG.prog.length, b = s % 6, ch = SG.prog[bar], t = AU.next;
    const mf = n => 440 * Math.pow(2, (n - 69) / 12);
    tone(mf(ch[b] - 12), t, 0.35, 'triangle', 0.22, null, AU.mus);
    if (b === 0 || b === 3) tone(mf(ch[0] - 24), t, 0.5, 'sine', 0.35, null, AU.mus);
    const mi = s % SG.mel.length, mn = SG.mel[mi]; if (mn && (Math.floor(s / 24) % 2 === 1)) { tone(mf(mn), t, 0.22, 'square', 0.05, null, AU.mus); tone(mf(mn), t + 0.06, 0.18, 'square', 0.035, null, AU.mus); }
    AU.next += spb / 2; AU.step++;
  }
}
function setSound(on) { AU.on = on; sset('rmg.sound', on ? '1' : '0'); if (AU.master) AU.master.gain.value = on ? 0.9 : 0; $('bSound').classList.toggle('off', !on); }
function setMusic(on) { AU.music = on; sset('rmg.music', on ? '1' : '0'); if (AU.mus) AU.mus.gain.value = on ? 0.16 : 0; $('bMusic').querySelector('.v').textContent = on ? 'On' : 'Off'; $('oMusic').textContent = on ? 'On' : 'Off'; if (on && AU.ctx) AU.next = AU.ctx.currentTime + 0.1; }

/* ---------------- minimap ---------------- */
const mm = $('mmc'), mg = mm.getContext('2d'), mmBase = document.createElement('canvas'); mmBase.width = 400; mmBase.height = 290;
function drawMiniBase() { if (WORLDS[COURSE] && WORLDS[COURSE].mini) { WORLDS[COURSE].mini(mmBase.getContext('2d'), 2); return; }
  const g = mmBase.getContext('2d'), s = 2; g.fillStyle = '#9db866'; g.fillRect(0, 0, 400, 290);
  const poly = (P, f) => { g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0] * s, p[1] * s) : g.moveTo(p[0] * s, p[1] * s)); g.closePath(); g.fillStyle = f; g.fill(); };
  poly(SITE.MOUNTAIN, '#b7ab9a'); poly(SITE.POND, '#3d93c0'); poly(SITE.LIDO, '#f0e0b0');
  g.strokeStyle = '#3d93c0'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); SITE.STREAM.forEach((p, i) => i ? g.lineTo(p[0] * s, p[1] * s) : g.moveTo(p[0] * s, p[1] * s)); g.stroke();
  g.strokeStyle = '#ecdfc4'; g.lineWidth = 7; g.lineJoin = 'round'; SITE.PATHS.forEach(P => { g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0] * s, p[1] * s) : g.moveTo(p[0] * s, p[1] * s)); g.stroke(); });
  g.fillStyle = '#d6a07a'; g.fillRect(84 * s, 99 * s, 40 * s, 23 * s); g.fillStyle = '#c0573e'; g.fillRect(84 * s, 122 * s, 32 * s, 20 * s);
}
function lanePath(g, H, s) { g.beginPath(); H.caps.forEach(c => { g.moveTo(c[0] * s, c[1] * s); g.lineTo(c[2] * s, c[3] * s); }); }
function drawMini() {
  const g = mg, s = 2; g.drawImage(mmBase, 0, 0);
  holes.forEach((H, i) => { const cur = i === S.hole; g.strokeStyle = cur ? PAL()[0] : '#2e8b4f'; g.lineWidth = H.w * s * (cur ? 1.15 : 1); g.lineCap = 'round'; g.lineJoin = 'round'; lanePath(g, H, s); g.stroke(); g.fillStyle = cur ? PAL()[0] : '#2e8b4f'; H.polys.forEach(P => { g.beginPath(); P.forEach((p, k) => k ? g.lineTo(p[0] * s, p[1] * s) : g.moveTo(p[0] * s, p[1] * s)); g.fill(); }); H.circles.forEach(c => { g.beginPath(); g.arc(c[0] * s, c[1] * s, c[2] * s, 0, 7); g.fill(); }); });
  holes.forEach((H, i) => { const [x, z] = H.tee; g.fillStyle = '#fff'; g.beginPath(); g.arc(x * s - H.teeDir[0] * 9, z * s - H.teeDir[1] * 9, 7, 0, 7); g.fill(); g.fillStyle = '#0a568f'; g.font = '700 9px Jost, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i + 1, x * s - H.teeDir[0] * 9, z * s - H.teeDir[1] * 9 + 0.5); });
  const bx = B.x * s, bz = B.z * s; const yaw = CAM.yaw;
  g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(bx, bz); g.arc(bx, bz, 30, yaw - 0.45, yaw + 0.45); g.closePath(); g.fill();
  g.fillStyle = PCOL[S.player % 4]; g.strokeStyle = '#13202c'; g.lineWidth = 2; g.beginPath(); g.arc(bx, bz, 5, 0, 7); g.fill(); g.stroke();
}

/* ---------------- game state ---------------- */
const S = { mode: 'title', hole: 0, player: 0, players: [], strokes: 0, practice: false, guide: sget('rmg.guide') !== '0', state: 'title', time: 0, last: null, stillT: 0, shotT: 0, pipeT: 0, sunkT: 0, introT: 0 };
const B = { x: 100, z: 72, vx: 0, vz: 0, y: 0, hidden: false, sink: 0, rot: new T.Quaternion() };
const CAM = { yaw: 0, pitch: 0.42, dist: 5.2, mode: 'title', t: new T.Vector3(100, 0, 72), look: new T.Vector3(100, 0, 72), fly: 0, over: false };
const H_ = () => holes[S.hole];

function lookAheadYaw(H, x, z) {
  const q = H.path.st(x, z); const dc = Math.hypot(H.cup[0] - x, H.cup[1] - z);
  let tx, tz; if (dc < 9 || q.s > H.L - 6) { tx = H.cup[0]; tz = H.cup[1]; } else { const p = H.path.at(Math.min(H.L, q.s + 9)); tx = p.x; tz = p.z; }
  return Math.atan2(tz - z, tx - x);
}
function placeBall(x, z) { B.x = x; B.z = z; B.vx = B.vz = 0; B.hidden = false; B.sink = 0; trailPts.length = 0; S.last = [x, z]; }
function startRound(n, names, practiceHole) {
  S.players = []; for (let i = 0; i < n; i++) S.players.push({ name: names[i] || ('Player ' + (i + 1)), scores: Array(18).fill(null), rif: false });
  S.practice = practiceHole != null; S.hole = practiceHole || 0; S.player = 0;
  $('title').classList.remove('on');
  ballMat.color.set(PCOL[0]);
  beginHole(S.hole);
}
function beginHole(i) {
  S.hole = i; S.player = 0; S.strokes = 0; S.undo = null; const H = H_();
  placeBall(H.tee[0], H.tee[1]); B.hidden = true;
  S.state = 'intro'; CAM.mode = 'fly'; CAM.fly = 0;
  aimSun((H.bounds[0] + H.bounds[2]) / 2, (H.bounds[1] + H.bounds[3]) / 2, Math.max(H.bounds[2] - H.bounds[0], H.bounds[3] - H.bounds[1]) * 0.75 + 12);
  showIntro(H, i); updateHud();
}
function showIntro(H, i) {
  $('inum').textContent = 'Buca ' + (i + 1); $('iof').textContent = S.practice ? 'Practice' : 'of 18';
  $('iname').textContent = H.it; $('ien').textContent = H.en + ' · ' + H.place;
  $('ipar').textContent = H.par; $('ilen').textContent = Math.round(H.L) + ' ft'; $('imax').textContent = H.par + 3;
  $('iplay').innerHTML = H.play.map(p => `<li>${p}</li>`).join(''); $('istory').textContent = H.story;
  $('iwho').textContent = S.players.length > 1 ? S.players[0].name + ' tees off first' : 'Space or tap to tee off';
  if (S.online) setTimeout(() => { if (S.state === 'intro' && S.hole === i) teeOff(); }, 7000);
  $('intro').classList.remove('on'); void $('intro').offsetWidth; $('intro').classList.add('on'); document.body.classList.add('cine'); $('hud').classList.remove('on'); setTimeout(() => $('bTee').focus(), 50);
}
function teeOff() {
  if (S.state !== 'intro') return; $('intro').classList.remove('on'); document.body.classList.remove('cine'); $('hud').classList.add('on'); audioInit();
  fadeTo(() => { const H = H_(); placeBall(H.tee[0], H.tee[1]); CAM.mode = 'follow'; CAM.yaw = lookAheadYaw(H, B.x, B.z); CAM.pitch = innerWidth < innerHeight ? 0.5 : 0.36; CAM.dist = innerWidth < innerHeight ? 8.5 : 6.4; snapCam(); S.state = 'aim'; turnBanner(); updateHud(); });
}
function turnBanner() { if (S.players.length > 1) toast(S.players[S.player].name, S.online && !myTurn() ? 'Is putting · watch the shot' : S.online ? 'Tocca a te · your turn' : 'Tocca a te · your turn', 1400); ballMat.color.set(PCOL[S.player % 4]); }
function fadeTo(fn) { const f = $('fade'); f.style.opacity = 1; setTimeout(() => { fn(); f.style.opacity = 0; }, 460); }
let toastTimer = 0;
function toast(big, small, ms = 1800) { $('tb').textContent = big; $('ts').textContent = small || ''; const t = $('toast'); t.classList.remove('on'); void t.offsetWidth; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), ms); }
function shoot(dirx, dirz, p) {
  if (S.state !== 'aim' || !myTurn()) return; p = clamp(p, 0, 1); if (p < 0.02) return;
  const v = 0.8 + (MAXV - 0.8) * Math.pow(p, 1.4);
  S.undo = { x: B.x, z: B.z, strokes: S.strokes }; B.vx = dirx * v; B.vz = dirz * v; S.strokes++; S.state = 'roll'; S.shotT = 0; S.last = [B.x, B.z]; trailPts.length = 0;
  SFX.putt(p); updateHud(); $('hint').style.opacity = 0; hintShown = true;
}
let hintShown = false;
const scoreName = (d, s) => s === 1 ? ['Buca in uno!', 'Hole in one'] : d <= -3 ? ['Albatros!', 'Three under par'] : d === -2 ? ['Aquila!', 'Eagle'] : d === -1 ? ['Birdie!', 'One under par'] : d === 0 ? ['Par', 'Bravo'] : d === 1 ? ['Bogey', 'One over'] : d === 2 ? ['Doppio bogey', 'Two over'] : ['+' + d, 'Avanti!'];
function holeDone(sunk) {
  const H = H_(), P = S.players[S.player], sc = S.strokes, d = sc - H.par;
  P.scores[S.hole] = sc; S.state = 'done'; S.sunkT = 0; S.sunk = !!sunk; if (S.online) onlinePub(true);
  if (sunk) { const [a, b] = scoreName(d, sc); toast(a, b + (S.players.length > 1 ? ' · ' + P.name : ''), 2300); if (sc === 1) { SFX.cheer(true); burst(H.cup[0], H.cupY, H.cup[1], 220); if (S.hole === CW.bellHole || CW.acesRing) { SFX.bell(); } if (CW.onAce) CW.onAce(S.hole); } else if (d < 0) { SFX.cheer(false); burst(H.cup[0], H.cupY, H.cup[1], 120); } }
  else toast('Max strokes', `Score ${sc} on this hole`, 2000);
  if (S.hole === CW.bellHole && sunk) ringBell = 3;
  updateHud();
  setTimeout(nextTurn, sunk ? 2500 : 2100);
}
let ringBell = 0;
function nextTurn() {
  if (S.player < S.players.length - 1) { S.player++; S.strokes = 0; S.undo = null; fadeTo(() => { const H = H_(); placeBall(H.tee[0], H.tee[1]); CAM.mode = 'follow'; CAM.yaw = lookAheadYaw(H, B.x, B.z); CAM.pitch = innerWidth < innerHeight ? 0.5 : 0.36; CAM.dist = innerWidth < innerHeight ? 8.5 : 6.4; snapCam(); S.state = 'aim'; turnBanner(); updateHud(); }); return; }
  if (S.practice) { fadeTo(() => beginHole(S.hole)); return; }
  if (S.hole < 17) fadeTo(() => beginHole(S.hole + 1)); else showResults();
}
function rinascimento() {
  const P = S.players[S.player]; if (S.state !== 'aim' || !myTurn() || P.rif || S.practice || !S.undo || S.strokes < 1) return;
  const b = $('bRifiuto'); if (!b.dataset.arm) { b.dataset.arm = '1'; $('rtxt').textContent = 'Again to take back the stroke'; setTimeout(() => { delete b.dataset.arm; updateHud(); }, 3000); return; }
  delete b.dataset.arm; P.rif = true; placeBall(S.undo.x, S.undo.z); S.strokes = S.undo.strokes; S.undo = null; CAM.yaw = lookAheadYaw(H_(), B.x, B.z);
  toast('Il Rinascimento', `${P.name} is reborn: the last stroke is taken back`, 2400); updateHud();
}
function ruleKey() { if (CW.rule === 'rinascimento') rinascimento(); else rifiuto(); }
function rifiuto() {
  const P = S.players[S.player]; if (S.state !== 'aim' || P.rif || S.practice) return;
  const b = $('bRifiuto'); if (!b.dataset.arm) { b.dataset.arm = '1'; $('rtxt').textContent = 'Again to resign · par +1'; setTimeout(() => { delete b.dataset.arm; updateHud(); }, 3000); return; }
  delete b.dataset.arm; P.rif = true; const H = H_(); S.strokes = H.par + 1; P.scores[S.hole] = S.strokes; S.state = 'done';
  toast('Il Gran Rifiuto', `${P.name} resigns the hole, as Celestine V resigned the papacy: par + 1`, 2600); updateHud(); setTimeout(nextTurn, 2700);
}
function totals(P) { let s = 0, p = 0; P.scores.forEach((v, i) => { if (v != null) { s += v; p += holes[i].par; } }); return { s, d: s - p }; }
const fmtD = d => d === 0 ? 'E' : (d > 0 ? '+' + d : String(d));
function updateHud() {
  const H = H_(), i = S.hole, P = S.players[S.player] || { name: '', rif: true };
  $('hnum').textContent = i + 1; $('hbadge').querySelector('svg').style.color = PAL()[i % 2 ? 0 : 1];
  $('hname').textContent = H.it; $('hsub').textContent = H.en + ' · ' + H.place;
  $('hpar').textContent = 'PAR ' + H.par + (DIFF === 'easy' ? '' : ' · ' + DIFFS[DIFF].label.toUpperCase());
  const mx = H.par + 3, cur = S.state === 'aim' ? S.strokes : -1;
  $('pips').innerHTML = Array.from({ length: mx }, (_, k) => `<i class="${k < S.strokes ? 'f' : k === cur ? 'c' : ''}${k >= H.par ? ' x' : ''}"></i>`).join('');
  $('hplayer').innerHTML = S.players.length > 1 ? `<span class="dot" style="background:${PCOL[S.player % 4]}"></span>${esc(P.name)}` : '';
  if (P.scores) { const t = totals(P), el = $('totv'); el.textContent = fmtD(t.d); el.className = t.d < 0 ? 'u' : t.d > 0 ? 'o' : ''; $('totl').textContent = `To par · ${t.s} strokes`; }
  const rin = CW.rule === 'rinascimento', b = $('bRifiuto'); b.style.display = (!P.rif && !S.practice && S.state === 'aim' && myTurn() && (!rin || (S.undo && S.strokes > 0))) ? '' : 'none'; if (!b.dataset.arm) $('rtxt').textContent = rin ? 'Rinascimento' : 'Gran Rifiuto'; b.title = rin ? 'Once per round: take back your last stroke and replay it from where it started' : 'Once per round: resign this hole and take par plus one, as Celestine V resigned the papacy';
  $('gtxt').textContent = 'Guide ' + (S.guide ? 'on' : 'off'); $('bAssist').style.display = DIFFS[DIFF].guide ? '' : 'none'; $('hint').textContent = S.online && !myTurn() ? 'Watching ' + P.name + ' putt' : DIFF === 'easy' ? 'Pull back from the ball · release to putt' : 'The arrow sways · release when it lines up'; if (S.online && !myTurn()) $('hint').style.opacity = 1;
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function scoreTable(el, curHole) {
  const cell = (v, par) => { if (v == null) return ''; const d = v - par, c = v === 1 ? 'a' : d <= -2 ? 'e' : d === -1 ? 'b' : d === 1 ? 'g' : d >= 2 ? 'd' : ''; return c ? `<i class="s ${c}">${v}</i>` : v; };
  const sum = (P, a, b) => P.scores.slice(a, b).reduce((s, v) => s + (v || 0), 0);
  const parS = (a, b) => holes.slice(a, b).reduce((s, h) => s + h.par, 0);
  const hc = i => i === curHole ? 'cur' : '';
  let h = '<thead><tr><th class="n">Buca</th>' + holes.slice(0, 9).map((_, i) => `<th class="${hc(i)}">${i + 1}</th>`).join('') + '<th class="t">Out</th>' + holes.slice(9).map((_, i) => `<th class="${hc(i + 9)}">${i + 10}</th>`).join('') + '<th class="t">In</th><th class="t">Tot</th></tr></thead><tbody>';
  h += '<tr class="par"><td class="n">Par</td>' + holes.slice(0, 9).map(x => `<td>${x.par}</td>`).join('') + `<td class="t">${parS(0, 9)}</td>` + holes.slice(9).map(x => `<td>${x.par}</td>`).join('') + `<td class="t">${parS(9, 18)}</td><td class="t">${parS(0, 18)}</td></tr>`;
  S.players.forEach((P, k) => { h += `<tr><td class="n"><span style="display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:8px;background:${PCOL[k % 4]}"></span>${esc(P.name)}</td>` + P.scores.slice(0, 9).map((v, i) => `<td class="${hc(i)}">${cell(v, holes[i].par)}</td>`).join('') + `<td class="t">${sum(P, 0, 9) || ''}</td>` + P.scores.slice(9).map((v, i) => `<td class="${hc(i + 9)}">${cell(v, holes[i + 9].par)}</td>`).join('') + `<td class="t">${sum(P, 9, 18) || ''}</td><td class="t">${sum(P, 0, 18) || ''}</td></tr>`; });
  el.innerHTML = h + '</tbody>';
}
function bestKey(c, d) { c = c || COURSE; d = d || DIFF; return (c === 'roseto' ? 'rmg.best' : 'rmg.' + c + '.best') + (d === 'easy' ? '' : '.' + d); }
function bestLine() { const b = +(sget(bestKey()) || 0), K = C.courses[COURSE]; return b ? `${DIFFS[DIFF].label} course record · ${b} strokes` : `18 holes · par ${K.par} · up to 4 players`; }
function showResults() {
  S.state = 'results'; scoreTable($('rtab'), -1);
  const ranked = S.players.map(P => ({ P, t: totals(P) })).sort((a, b) => a.t.s - b.t.s);
  const w = ranked[0]; $('rtitle').textContent = S.players.length > 1 ? `${w.P.name} vince` : `${w.t.s} strokes · ${fmtD(w.t.d)}`;
  $('podium').innerHTML = ranked.map((r, k) => `<div><span class="r">${k + 1}</span><span>${esc(r.P.name)}</span><span>${r.t.s}</span><span class="d">${fmtD(r.t.d)}</span></div>`).join('');
  const BK = bestKey(); const best = +(sget(BK) || 0); let note = '';
  if (!best || w.t.s < best) { sset(BK, String(w.t.s)); note = best ? `A new ${DIFFS[DIFF].label} course record on this device, beating ${best}.` : `Your first full ${DIFFS[DIFF].label} round here is now the course record on this device.`; } else note = `${DIFFS[DIFF].label} course record on this device: ${best}.`;
  const aces = S.players.reduce((a, P) => a + P.scores.filter(v => v === 1).length, 0);
  if (aces) note += ` ${aces} hole${aces > 1 ? 's' : ''} in one this round.`;
  $('rnote').textContent = note + ' ' + (CW.thanks || 'Grazie per aver giocato: dinner is arrosticini.');
  $('results').classList.add('on'); $('hud').classList.remove('on'); setTimeout(() => $('bAgain').focus(), 50);
  $('bAgain').style.display = S.online && !ON.host ? 'none' : ''; if (S.online && !ON.host) $('rnote').textContent += ' The host can start another round.';
}

/* ---------------- camera ---------------- */
const tmpV = new T.Vector3(), tmpL = new T.Vector3();
function camDesired(dt, outPos, outLook) {
  const H = H_();
  if (CAM.dbg) { outPos.set(...CAM.dbg.p); outLook.set(...CAM.dbg.l); return 60; }
  if (CAM.mode === 'title') {
    const a = S.time * 0.05; outPos.set(100 + Math.cos(a) * 150, 62 + Math.sin(S.time * 0.11) * 8, 72 + Math.sin(a) * 120); outLook.set(100, 0, 72); return 2;
  }
  if (CAM.mode === 'fly') {
    CAM.fly = Math.min(1, CAM.fly + dt / 7.5); const u = CAM.fly, e = u * u * (3 - 2 * u);
    const cx = (H.bounds[0] + H.bounds[2]) / 2, cz = (H.bounds[1] + H.bounds[3]) / 2, size = Math.max(H.bounds[2] - H.bounds[0], H.bounds[3] - H.bounds[1]);
    const a0 = Math.atan2(H.teeDir[1], H.teeDir[0]) + Math.PI, a = a0 + e * 1.6 - 0.8;
    const r = size * 0.85 + 10; outPos.set(cx + Math.cos(a) * r, size * 0.55 + 12 - e * 4, cz + Math.sin(a) * r); outLook.set(cx, BASE + 1, cz); return 1.6;
  }
  if (CAM.over) {
    const cx = (H.bounds[0] + H.bounds[2]) / 2, cz = (H.bounds[1] + H.bounds[3]) / 2, size = Math.max(H.bounds[2] - H.bounds[0], H.bounds[3] - H.bounds[1]);
    outPos.set(cx - Math.cos(CAM.yaw) * size * 0.35, size * 1.05 + 6, cz - Math.sin(CAM.yaw) * size * 0.35); outLook.set(cx, BASE, cz); return 4;
  }
  // follow / orbit around the ball
  const by = H.h(B.x, B.z) + R;
  CAM.t.lerp(tmpV.set(B.x, by, B.z), 1 - Math.exp(-dt * (S.state === 'roll' ? 9 : 14)));
  const cp = Math.cos(CAM.pitch), fx = Math.cos(CAM.yaw), fz = Math.sin(CAM.yaw);
  outPos.set(CAM.t.x - fx * CAM.dist * cp, CAM.t.y + CAM.dist * Math.sin(CAM.pitch), CAM.t.z - fz * CAM.dist * cp);
  const floor = Math.max(H.lane(outPos.x, outPos.z) < 0.5 ? H.h(outPos.x, outPos.z) : -10, groundH(outPos.x, outPos.z)) + 0.45;
  if (outPos.y < floor) outPos.y = floor;
  outLook.set(CAM.t.x + fx * 0.8, CAM.t.y + 0.15, CAM.t.z + fz * 0.8); return 16;
}
const camLook = new T.Vector3(100, 0, 72);
function snapCam() { camDesired(1, tmpV, tmpL); CAM.t.set(B.x, H_().h(B.x, B.z) + R, B.z); camDesired(1, tmpV, tmpL); camera.position.copy(tmpV); camLook.copy(tmpL); camera.lookAt(camLook); }
function updateCam(dt) {
  const k = camDesired(dt, tmpV, tmpL), a = 1 - Math.exp(-dt * k);
  camera.position.lerp(tmpV, a); camLook.lerp(tmpL, a); camera.lookAt(camLook);
}
// fade structures that block the view of the ball
const ray = new T.Raycaster(); let ballBlocked = false;
function updateOccluders(dt) {
  const vis = !B.hidden && (S.state === 'aim' || S.state === 'roll' || S.state === 'done');
  const hits = new Set();
  if (vis && occluders.length) { const bp = tmpV.set(B.x, H_().h(B.x, B.z) + R, B.z), d = camera.position.distanceTo(bp); ray.set(camera.position, bp.clone().sub(camera.position).normalize()); ray.far = d - 0.1; ray.intersectObjects(occluders, false).forEach(h => hits.add(h.object)); }
  ballBlocked = hits.size > 0;
  occluders.forEach(m => { const tgt = hits.has(m) ? 0.22 : 1; m.userData.fade = lerp(m.userData.fade, tgt, 1 - Math.exp(-dt * 8)); m.material.opacity = m.userData.fade; m.material.depthWrite = m.userData.fade > 0.95; m.material.transparent = m.userData.fade < 0.999; });
}

/* ---------------- input ---------------- */
const ptrs = new Map(); let drag = null; let pinch0 = 0; const keys = {};
const ndc = new T.Vector2(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), hitP = new T.Vector3();
function ballScreen() { const v = new T.Vector3(B.x, H_().h(B.x, B.z) + R, B.z).project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, v.z]; }
function groundAt(sx, sy, y) { ndc.set(sx / innerWidth * 2 - 1, -(sy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); plane.constant = -y; return ray.ray.intersectPlane(plane, hitP) ? hitP.clone() : null; }
/* Difficulty. Tune Hard and Expert here: sway = how far the arrow swings each side of your aim (degrees),
   period = seconds for one full swing left-right-left (smaller is faster). The swing is at a constant speed, so it never lingers at the ends, guide = predicted path allowed. */
const DIFFS = {
  easy:   { label: 'Easy',   sway: 0,  period: 1,    guide: true },
  hard:   { label: 'Hard',   sway: 24, period: 0.95, guide: false },
  expert: { label: 'Expert', sway: 34, period: 0.75, guide: false }
};
const DKEYS = Object.keys(DIFFS);
let DIFF = DKEYS.includes(sget('rmg.diff')) ? sget('rmg.diff') : 'easy';
const AIM = { on: false, dx: 0, dz: 0, p: 0, kb: false, charge: 0, dir: 1, t0: 0, ph: 0, ex: 1, ez: 0 };
function swayStart() { AIM.t0 = performance.now() / 1000; AIM.ph = Math.random() * Math.PI * 2; }
function swayed(dx, dz) { const D = DIFFS[DIFF]; if (!D.sway) return [dx, dz]; const u = ((performance.now() / 1000 - AIM.t0) / D.period + AIM.ph / (Math.PI * 2)) % 1, a = D.sway * Math.PI / 180 * (u < 0.5 ? 4 * u - 1 : 3 - 4 * u), c = Math.cos(a), s = Math.sin(a); return [dx * c - dz * s, dx * s + dz * c]; }
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  canvas.focus(); audioInit(); canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptrs.size === 2) { if (drag && drag.kind === 'aim') cancelAim(); const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); drag = { kind: 'pinch', d0: CAM.dist, cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2 }; return; }
  if (S.state === 'aim' && myTurn() && e.button === 0 && !CAM.over) {
    const [bx, by] = ballScreen(), d = Math.hypot(e.clientX - bx, e.clientY - by);
    if (d < (e.pointerType === 'touch' ? 120 : 90)) { drag = { kind: 'aim', sx: e.clientX, sy: e.clientY, bx, by }; AIM.on = true; AIM.p = 0; swayStart(); return; }
  }
  drag = { kind: 'orbit', x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointermove', e => {
  if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (!drag) return;
  if (drag.kind === 'pinch' && ptrs.size === 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); CAM.dist = clamp(drag.d0 * pinch0 / Math.max(20, d), 1.4, 45); const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2; CAM.yaw += (cx - drag.cx) * 0.006; CAM.pitch = clamp(CAM.pitch + (cy - drag.cy) * 0.004, 0.08, 1.45); drag.cx = cx; drag.cy = cy; return; }
  if (drag.kind === 'orbit') { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; CAM.yaw += dx * 0.0065; CAM.pitch = clamp(CAM.pitch + dy * 0.005, 0.08, 1.45); return; }
  if (drag.kind === 'aim') {
    const by = H_().h(B.x, B.z) + R, sx = e.clientX - drag.sx, sy = e.clientY - drag.sy, len = Math.hypot(sx, sy);
    AIM.p = clamp(len / (Math.min(innerWidth, innerHeight) * 0.36), 0, 1);
    const p = groundAt(drag.bx + sx, drag.by + sy, by); let dx, dz;
    if (p && p.distanceTo(tmpV.set(B.x, by, B.z)) < 60) { dx = B.x - p.x; dz = B.z - p.z; } else { const fx = Math.cos(CAM.yaw), fz = Math.sin(CAM.yaw); dx = -(sx * -fz + -sy * fx) * -1; dz = -(sx * fx + -sy * fz) * -1; dx = -(-fz * sx + fx * -sy); dz = -(fx * sx + fz * -sy); }
    const l = Math.hypot(dx, dz); if (l > 1e-4) { AIM.dx = dx / l; AIM.dz = dz / l; }
    if (len < 10) AIM.p = 0;
  }
});
function endPtr(e) {
  if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId);
  if (drag && drag.kind === 'aim') { const p = AIM.p; AIM.on = false; drag = null; if (p > 0.02) { const [x, z] = swayed(AIM.dx, AIM.dz); shoot(x, z, p); } return; }
  if (ptrs.size === 0) drag = null; else if (drag && drag.kind === 'pinch') { const [k, v] = [...ptrs.entries()][0]; drag = { kind: 'orbit', x: v[0], y: v[1] }; }
}
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', e => { if (drag && drag.kind === 'aim') cancelAim(); endPtr(e); });
function cancelAim() { AIM.on = false; AIM.p = 0; drag = null; }
canvas.addEventListener('wheel', e => { e.preventDefault(); CAM.dist = clamp(CAM.dist * Math.exp(e.deltaY * 0.0012), 1.4, 45); }, { passive: false });
addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') return;
  keys[e.code] = true;
  if (e.code === 'Tab') { e.preventDefault(); if (S.players.length) toggleScore(); }
  if (e.code === 'Escape') { if ($('score').classList.contains('on')) toggleScore(false); else if (drag && drag.kind === 'aim') cancelAim(); else if ($('hud').classList.contains('on')) toggleMenu(); }
  if (e.code === 'KeyV' && S.players.length) CAM.over = !CAM.over;
  if (e.code === 'KeyG') { S.guide = !S.guide; sset('rmg.guide', S.guide ? '1' : '0'); updateHud(); }
  if (e.code === 'KeyM') setSound(!AU.on);
  if (e.code === 'KeyR') ruleKey();
  if ((e.code === 'Space' || e.code === 'Enter') && S.state === 'intro') { e.preventDefault(); teeOff(); return; }
  if (e.code === 'Space' && S.state === 'aim' && myTurn() && !AIM.kb) { e.preventDefault(); audioInit(); AIM.kb = true; AIM.charge = 0; AIM.dir = 1; swayStart(); }
});
addEventListener('keyup', e => {
  keys[e.code] = false;
  if (e.code === 'Space' && AIM.kb) { AIM.kb = false; const p = AIM.charge; AIM.charge = 0; if (S.state === 'aim') { const [x, z] = swayed(Math.cos(CAM.yaw), Math.sin(CAM.yaw)); shoot(x, z, p); } }
});
function keyInput(dt) {
  if (keys.ArrowLeft || keys.KeyA) CAM.yaw -= dt * (keys.ShiftLeft ? 0.25 : 1.1);
  if (keys.ArrowRight || keys.KeyD) CAM.yaw += dt * (keys.ShiftLeft ? 0.25 : 1.1);
  if (keys.ArrowUp || keys.KeyW) CAM.pitch = clamp(CAM.pitch + dt * 0.8, 0.08, 1.45);
  if (keys.ArrowDown || keys.KeyS) CAM.pitch = clamp(CAM.pitch - dt * 0.8, 0.08, 1.45);
  if (keys.Equal || keys.NumpadAdd) CAM.dist = clamp(CAM.dist * (1 - dt * 1.5), 1.4, 45);
  if (keys.Minus || keys.NumpadSubtract) CAM.dist = clamp(CAM.dist * (1 + dt * 1.5), 1.4, 45);
  if (AIM.kb) { AIM.charge += AIM.dir * dt / 1.5; if (AIM.charge > 1) { AIM.charge = 1; AIM.dir = -1; } if (AIM.charge < 0) { AIM.charge = 0; AIM.dir = 1; } }
}

/* ---------------- predicted path ---------------- */
const m4 = new T.Matrix4();
function updateGuide() {
  const aiming = S.state === 'aim' && ((AIM.on && AIM.p > 0.02) || AIM.kb);
  arrow.visible = aiming; arrowOut.visible = aiming; ghost.visible = ballBlocked && !B.hidden && (S.state === 'aim' || S.state === 'roll'); dots.count = 0; ghost.position.copy(ball.position);
  if (!aiming) return;
  const H = H_(), [dx, dz] = swayed(AIM.kb ? Math.cos(CAM.yaw) : AIM.dx, AIM.kb ? Math.sin(CAM.yaw) : AIM.dz), p = AIM.kb ? AIM.charge : AIM.p;
  const by = H.h(B.x, B.z) + 0.02; arrow.position.set(B.x + dx * 0.14, by, B.z + dz * 0.14); arrow.rotation.y = -Math.atan2(dz, dx); arrow.scale.set(0.5 + p * 2.6, 1, 1 + p * 0.6); arrowOut.position.copy(arrow.position); arrowOut.rotation.y = arrow.rotation.y; arrowOut.scale.set(arrow.scale.x * 1.04 + 0.03, 1, arrow.scale.z * 1.35);
  arrowMat.color.setHSL(0.33 - p * 0.33, 0.85, 0.55);
  $('pwl').innerHTML = Math.round(p * 100) + '<small>%</small>'; const on = Math.round(p * SEG.length); SEG.forEach((el, k) => { const lit = k < on; if (el._l !== lit) { el._l = lit; el.className = lit ? 'on' : ''; el.style.background = lit ? `hsl(${120 - k / SEG.length * 120},85%,55%)` : ''; } });
  if (!S.guide || !DIFFS[DIFF].guide) return;
  const v = 0.8 + (MAXV - 0.8) * Math.pow(p, 1.4), b = { x: B.x, z: B.z, vx: dx * v, vz: dz * v };
  let n = 0, walls = 0, distAcc = 0, lx = b.x, lz = b.z, maxDist = 3 + p * 9;
  for (let i = 0; i < 2400 && n < DOTS; i++) {
    const r = C.step(H, b, 1 / 240, S.time, (t) => { if (t === 'wall') walls++; });
    distAcc += Math.hypot(b.x - lx, b.z - lz); lx = b.x; lz = b.z;
    if (distAcc > 0.28) { distAcc = 0; m4.makeTranslation(b.x, H.h(b.x, b.z) + 0.012, b.z); dots.setMatrixAt(n++, m4); maxDist -= 0.28; }
    if (r || walls > 1 || maxDist < 0) break;
  }
  dots.count = n; dots.instanceMatrix.needsUpdate = true;
}

/* ---------------- post-processing ---------------- */
let composer = null, bloom = null, grade = null;
const GradeShader = { uniforms: { tDiffuse: { value: null }, px: { value: new T.Vector2(1 / 1280, 1 / 800) }, sharp: { value: 0.35 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 px; uniform float sharp; varying vec2 vUv;
  void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
   vec3 b = (texture2D(tDiffuse, vUv + vec2(px.x,0.)).rgb + texture2D(tDiffuse, vUv - vec2(px.x,0.)).rgb + texture2D(tDiffuse, vUv + vec2(0.,px.y)).rgb + texture2D(tDiffuse, vUv - vec2(0.,px.y)).rgb) * 0.25;
   c += (c - b) * sharp; float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, 1.1); c = (c - 0.5) * 1.05 + 0.5;
   c *= vec3(1.015, 1.0, 0.975); gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0); }` };
function buildFX() {
  const F = window.FX; if (composer) { composer.renderTarget1.dispose(); composer.renderTarget2.dispose(); composer = null; }
  if (!F || QUAL === 0) return;
  const pr = renderer.getPixelRatio();
  const rt = new T.WebGLRenderTarget(innerWidth * pr, innerHeight * pr, { type: T.HalfFloatType, samples: QUAL === 2 ? 4 : 2 });
  composer = new F.EffectComposer(renderer, rt); composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight);
  composer.addPass(new F.RenderPass(scene, camera));
  if (QUAL === 2) { bloom = new F.UnrealBloomPass(new T.Vector2(innerWidth, innerHeight), 0.32, 0.45, 1.0); composer.addPass(bloom); }
  composer.addPass(new F.OutputPass());
  grade = new F.ShaderPass(GradeShader); composer.addPass(grade); resizeFX();
}
function resizeFX() { if (!composer) return; const pr = renderer.getPixelRatio(); composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight); if (grade) grade.uniforms.px.value.set(1 / (innerWidth * pr), 1 / (innerHeight * pr)); }
function setQuality(q) {
  QUAL = q; sset('rmg.q', String(q)); renderer.setPixelRatio(PR()); renderer.setSize(innerWidth, innerHeight);
  sunL.shadow.mapSize.set(SMAP(), SMAP()); if (sunL.shadow.map) { sunL.shadow.map.dispose(); sunL.shadow.map = null; }
  buildFX(); const t = ['Low', 'Medium', 'High'][q]; $('oQual').textContent = t; $('bQuality').querySelector('.v').textContent = t;
}

/* ---------------- loop ---------------- */
let lastT = performance.now(), acc = 0, birdT = 4, hitCD = 0;
const up = new T.Vector3(0, 1, 0), axis = new T.Vector3(), dq = new T.Quaternion();
function physics(dt) {
  if (!myTurn()) { acc = 0; return; }
  const H = H_(); acc += dt; const h = 1 / 600; let n = 0;
  while (acc >= h && n < 60) {
    acc -= h; n++; S.time += 0; S.shotT += h;
    if (S.state === 'pipe') { S.pipeT -= h; if (S.pipeT <= 0) { const p = H.pipeOut; B.x = p.x; B.z = p.z; const sp = 5.2 + Math.random() * 2.4, sd = (Math.random() - 0.5) * 0.25; B.vx = p.tx * sp - p.tz * sd * sp; B.vz = p.tz * sp + p.tx * sd * sp; B.hidden = false; S.state = 'roll'; SFX.whoosh(); } continue; }
    if (S.state !== 'roll') { acc = 0; break; }
    const r = C.step(H, B, h, S.time, (t, v) => { if (hitCD > 0) return; hitCD = 0.03; if (t === 'wall') SFX.wall(v, H.wall); else if (t === 'lip') SFX.lip(); else if (t === 'sheep') { SFX.wall(v, 'wood'); SFX.baa(); } else if (t === 'mover') SFX.wall(v, 'stone'); });
    hitCD = Math.max(0, hitCD - h);
    if (r === 'sunk') { S.state = 'sinking'; B.sink = 0; SFX.cup(); B.vx *= 0.3; B.vz *= 0.3; break; }
    if (r === 'pipe') { S.state = 'pipe'; S.pipeT = 1.1; B.hidden = true; SFX.whoosh(); break; }
    if (r === 'out') { const [x, z] = S.last; placeBall(x, z); S.state = 'aim'; toast('Fuori!', 'Back to where you putted from', 1500); updateHud(); break; }
    if (r === 'water' || r === 'oob') {
      S.pen = { w: r === 'water' ? 1 : 0, x: +B.x.toFixed(2), z: +B.z.toFixed(2) }; if (r === 'water') { SFX.splash(); splashAt(B.x, B.z); }
      const [x, z] = S.last; S.strokes++; placeBall(x, z); B.hidden = true; S.state = 'penalty';
      toast(r === 'water' ? 'Splash!' : 'Fuori!', (r === 'water' ? 'In the water' : 'Out between the cypresses') + ' · one penalty stroke', 1700); updateHud();
      setTimeout(() => { B.hidden = false; if (S.strokes >= H.par + 3) holeDone(false); else { S.state = 'aim'; CAM.yaw = lookAheadYaw(H, B.x, B.z); updateHud(); } }, 1100); break;
    }
    if (r === 'stop' || S.shotT > 30) { B.vx = B.vz = 0; S.state = 'settle'; S.stillT = 0; break; }
  }
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now; S.time += dt; WIND.value = now / 1000;
  keyInput(dt);
  if (S.players.length) {
    physics(dt);
    const H = H_();
    if (S.online) onlineTick(dt);
    if (S.state === 'settle' && myTurn()) { S.stillT += dt; if (S.stillT > 0.35) { if (S.strokes >= H.par + 3) holeDone(false); else { S.state = 'aim'; const ny = lookAheadYaw(H, B.x, B.z); let dy = ((ny - CAM.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; CAM.yaw += dy; updateHud(); if (!hintShown) $('hint').style.opacity = 1; } } }
    if (S.state === 'sinking' && myTurn()) { B.sink += dt; const dx = H.cup[0] - B.x, dz = H.cup[1] - B.z; B.x += dx * Math.min(1, dt * 10); B.z += dz * Math.min(1, dt * 10); if (B.sink > 0.45) holeDone(true); }
    // ball transform
    const by = H.h(B.x, B.z) + R - (S.state === 'sinking' || S.state === 'done' ? Math.min(0.3, B.sink * 0.9 + (S.state === 'done' ? 1 : 0)) : 0);
    const spd = Math.hypot(B.vx, B.vz);
    if (spd > 0.01 && S.state === 'roll') { axis.set(B.vz, 0, -B.vx).normalize(); dq.setFromAxisAngle(axis, spd * dt / R); B.rot.premultiply(dq); }
    ball.position.set(B.x, by, B.z); ball.quaternion.copy(B.rot); ball.visible = !B.hidden && S.state !== 'intro';
    marker.visible = ball.visible && S.state === 'aim'; marker.position.set(B.x, H.h(B.x, B.z) + 0.006, B.z); marker.material.opacity = 0.35 + 0.25 * Math.sin(S.time * 4);
    marker.scale.setScalar(1 + CAM.dist * 0.05);
    if (S.state === 'roll' && !B.hidden) { trailPts.push([B.x, by, B.z]); if (trailPts.length > TRAIL) trailPts.shift(); }
    else if (trailPts.length && S.state !== 'roll') trailPts.shift();
    const ta = trailG.attributes.position; trailPts.forEach((p, i) => ta.setXYZ(i, p[0], p[1], p[2])); ta.needsUpdate = true; trailG.setDrawRange(0, trailPts.length);
    // flag lifts when the ball comes near
    flags.forEach((f, i) => { const near = i === S.hole && (S.state === 'roll' || S.state === 'sinking' || S.state === 'done') && Math.hypot(B.x - holes[i].cup[0], B.z - holes[i].cup[1]) < 6; f.lift = lerp(f.lift, near ? 1 : 0, 1 - Math.exp(-dt * 4)); f.g.position.y = f.y + f.lift * 1.4; });
    const aimingNow = (AIM.on && AIM.p > 0.02) || AIM.kb; $('pw').classList.toggle('on', aimingNow); $('hint').style.visibility = aimingNow ? 'hidden' : '';
    updateGuide(); updateOccluders(dt);
  }
  // animate world
  flags.forEach((f, k) => { const p = f.fl.geometry.attributes.position, a = p.array, b = f.base; for (let i = 0; i < p.count; i++) { const x = b[i * 3]; a[i * 3 + 2] = Math.sin(x * 5 - S.time * 6 + k) * 0.08 * x; } p.needsUpdate = true; });
  spinners.forEach(s => s.o.rotation[s.ax] += dt * s.sp);
  for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.t += dt; if (r.d) { const m4 = new T.Matrix4(); r.P.forEach((q, k) => { q[4] -= 16 * dt; q[0] += q[3] * dt; q[1] += q[4] * dt; q[2] += q[5] * dt; const s = q[1] < r.y0 ? 0.001 : 1; m4.makeScale(s, s, s).setPosition(q[0], q[1], q[2]); r.d.setMatrixAt(k, m4); }); r.d.instanceMatrix.needsUpdate = true; if (r.t > 1.4) { W.remove(r.d); r.d.geometry.dispose(); rings.splice(i, 1); } continue; } if (r.t < 0) { r.m.visible = false; continue; } r.m.visible = true; r.m.scale.setScalar(1 + r.t * 9); r.m.material.opacity = Math.max(0, 0.85 * (1 - r.t / 1.2)); if (r.t > 1.2) { W.remove(r.m); r.m.geometry.dispose(); rings.splice(i, 1); } }
  if (CW.tick) CW.tick(dt, S.time);
  moverMeshes.forEach(({ g, m, H, dy, face }) => { const P = m.pos(S.time); g.position.set(P[0], H.h(P[0], P[1]) + (dy || 0), P[1]); g.rotation.y = -(P[4] + (face || 0)); });
  sheepMeshes.forEach(({ g, m, H }) => { const [x, z, vx, vz, a, y] = m.pos(S.time); g.position.set(x, H.h(x, z), z); const v = Math.hypot(vx, vz); g.rotation.y = -Math.atan2(vz, vx) + (v < 0.05 ? 0 : 0); g.position.y += Math.abs(Math.sin(S.time * 7)) * 0.04 * Math.min(1, v); });
  bells.forEach(b => { b.rotation.x = ringBell > 0 ? Math.sin(S.time * 14) * 0.5 * ringBell / 3 : 0; }); ringBell = Math.max(0, ringBell - dt);
  if (trabNet) trabNet.position.y = 1.2 + (Math.sin(S.time * 0.25) * 0.5 + 0.5) * 4.5;
  waterMats.forEach((m, i) => { m.normalMap.offset.set(S.time * 0.02 * (i % 2 ? 1 : -1), S.time * 0.035); });
  if (fallTex) fallTex.offset.y = -S.time * 1.4;
  if (seaMesh) seaMesh.material.normalMap.offset.set(S.time * 0.004, S.time * 0.006);
  // fountain spray
  sprayP.forEach((p, i) => { p.t += dt; if (p.t > 1.2) { p.t = 0; p.a = rnd() * 6.28; } const f = fountains[i % Math.max(1, fountains.length)]; if (!f) { m4.makeScale(0, 0, 0); spray.setMatrixAt(i, m4); return; } const t = p.t * (f.sp || 1), r = (0.2 + t * 1.1) * (f.r || 1.3) / 1.3; m4.makeTranslation(f.x + Math.cos(p.a) * r, f.y + (f.h || 1.8) * 1.78 * t - 4.9 * t * t * 1.1 + 0.3, f.z + Math.sin(p.a) * r); spray.setMatrixAt(i, m4); }); spray.instanceMatrix.needsUpdate = true;
  // confetti
  if (conf.length) { conf.forEach((c, i) => { c.v.y -= 9 * dt; c.v.multiplyScalar(1 - dt * 1.8); c.p.addScaledVector(c.v, dt); c.r.x += c.w * dt; c.r.y += c.w * dt * 0.7; c.life -= dt; m4.makeRotationFromEuler(c.r).setPosition(c.p); if (c.life < 0) m4.makeScale(0, 0, 0); confM.setMatrixAt(i, m4); }); confM.count = conf.length; confM.instanceMatrix.needsUpdate = true; if (conf.every(c => c.life < 0)) { conf.length = 0; confM.count = 0; } }
  // birds, music
  if (AU.ctx) { musicTick(); birdT -= dt; if (birdT < 0) { birdT = 3 + Math.random() * 7; SFX.chirp(); } }
  updateCam(dt);
  if (S.players.length && CAM.mode === 'follow' && !CAM.over) aimSun(CAM.t.x + Math.cos(CAM.yaw) * 10, CAM.t.z + Math.sin(CAM.yaw) * 10, 34);
  else if (CAM.over && S.players.length) { const H = H_(); aimSun((H.bounds[0] + H.bounds[2]) / 2, (H.bounds[1] + H.bounds[3]) / 2, Math.max(H.bounds[2] - H.bounds[0], H.bounds[3] - H.bounds[1]) * 0.75 + 12); }
  if (S.players.length && $('hud').classList.contains('on')) drawMini();
  if (composer) composer.render(); else renderer.render(scene, camera);
}

/* ---------------- UI wiring ---------------- */
function toggleScore(force) { const on = force ?? !$('score').classList.contains('on'); if (on) scoreTable($('sct'), S.hole); $('score').classList.toggle('on', on); }
function toggleMenu(force) { const on = force ?? !$('menu').classList.contains('on'); $('bRestartHole').style.display = S.online ? 'none' : ''; $('menu').classList.toggle('on', on); if (on) $('bResume').focus(); }
let nPlayers = 1; const defNames = ['Alessandra', 'Marco', 'Giulia', 'Luca'];
const SEG = []; for (let k = 0; k < 24; k++) { const el = document.createElement('i'); $('seg').appendChild(el); SEG.push(el); }
function renderNames() { const saved = (sget('rmg.names') || '').split('|'); $('names').innerHTML = Array.from({ length: nPlayers }, (_, i) => `<input id="pn${i}" maxlength="14" aria-label="Player ${i + 1} name" value="${esc(saved[i] || (nPlayers === 1 ? 'Player 1' : defNames[i]))}" style="background-image:radial-gradient(circle,${PCOL[i]} 5px,transparent 5.5px)">`).join(''); $('pcv').textContent = nPlayers; }
function names() { const n = Array.from({ length: nPlayers }, (_, i) => ($('pn' + i).value || '').trim() || ('Player ' + (i + 1))); sset('rmg.names', n.join('|')); return n; }
$('bPlayers').onclick = () => { nPlayers = nPlayers % 4 + 1; renderNames(); };
$('oDiffB').onclick = () => { DIFF = DKEYS[(DKEYS.indexOf(DIFF) + 1) % DKEYS.length]; sset('rmg.diff', DIFF); $('best').textContent = bestLine(); $('oDiff').textContent = DIFFS[DIFF].label; renderCourses(); };
$('oGuideB').onclick = () => { S.guide = !S.guide; sset('rmg.guide', S.guide ? '1' : '0'); $('oGuide').textContent = S.guide ? 'On' : 'Off'; };
$('oMusicB').onclick = () => { audioInit(); setMusic(!AU.music); };
$('oQualB').onclick = () => setQuality((QUAL + 1) % 3);
$('bStart').onclick = () => { audioInit(); startRound(nPlayers, names()); };
$('bPractice').onclick = () => $('holesel').classList.toggle('on');
$('holesel').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; audioInit(); startRound(1, [names()[0]], +b.dataset.h); });
$('bTee').onclick = teeOff;
$('bScore').onclick = () => toggleScore(); $('bScoreClose').onclick = () => toggleScore(false);
$('bView').onclick = () => { CAM.over = !CAM.over; $('bView').classList.toggle('act', CAM.over); };
$('bSound').onclick = () => { audioInit(); setSound(!AU.on); };
$('bMenu').onclick = () => toggleMenu(); $('bResume').onclick = () => toggleMenu(false);
$('bMusic').onclick = () => { audioInit(); setMusic(!AU.music); };
$('bQuality').onclick = () => setQuality((QUAL + 1) % 3);
$('bRestartHole').onclick = () => { toggleMenu(false); S.players.forEach(P => P.scores[S.hole] = null); fadeTo(() => beginHole(S.hole)); };
$('bQuit').onclick = () => { toggleMenu(false); if (S.online) leaveOnline(); toTitle(); };
$('bRifiuto').onclick = ruleKey;
$('bAssist').onclick = () => { S.guide = !S.guide; sset('rmg.guide', S.guide ? '1' : '0'); updateHud(); };
$('bAgain').onclick = () => { if (S.online) { if (ON.host) hostRestart(); return; } $('results').classList.remove('on'); startRound(S.players.length, S.players.map(p => p.name)); };
$('bTitle').onclick = () => { $('results').classList.remove('on'); if (S.online) leaveOnline(); toTitle(); };
function toTitle() { S.players = []; S.state = 'title'; CAM.mode = 'title'; CAM.over = false; document.body.classList.remove('cine'); $('hud').classList.remove('on'); $('intro').classList.remove('on'); $('title').classList.add('on'); ball.visible = false; marker.visible = false; arrow.visible = false; arrowOut.visible = false; ghost.visible = false; dots.count = 0; aimSun(100, 72, 120); courseUI(); $('best').textContent = bestLine(); $('oDiff').textContent = DIFFS[DIFF].label; $('oGuide').textContent = S.guide ? 'On' : 'Off'; setTimeout(() => $('bStart').focus({ preventScroll: true }), 60); }
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); resizeFX(); });
$('bSound').classList.toggle('off', !AU.on); setMusic(AU.music); setQuality(QUAL);
renderNames();

/* ---------------- course worlds, switching and the build with a progress bar ---------------- */
const rings = [];
function splashAt(x, z) {
  const y = CW.waterY ? CW.waterY(x, z) : WATER_Y;
  for (let k = 0; k < 2; k++) { const m = new T.Mesh(new T.RingGeometry(0.12, 0.2, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false })); m.position.set(x, y + 0.03, z); W.add(m); rings.push({ m, t: -k * 0.25 }); }
  const n = 46, d = new T.InstancedMesh(new T.SphereGeometry(0.06, 6, 4), new T.MeshStandardMaterial({ color: '#eef8ff', roughness: 0.1, transparent: true, opacity: 0.9 }), n), P = [];
  for (let i = 0; i < n; i++) { const a = rnd() * 6.28, sp = 0.6 + rnd() * 1.8; P.push([x, y, z, Math.cos(a) * sp, 3 + rnd() * 3.5, Math.sin(a) * sp]); }
  d.frustumCulled = false; W.add(d); rings.push({ d, P, y0: y, t: 0 });
}
/* merge a detached group into one mesh per material, so big landmarks cost few draw calls */
function bake(g, opt = {}) {
  g.updateMatrixWorld(true); const byMat = new Map();
  g.traverse(o => { if (!o.isMesh || o.isInstancedMesh) return; if (!byMat.has(o.material)) byMat.set(o.material, []); byMat.get(o.material).push(o); });
  const out = [];
  byMat.forEach((list, mat) => {
    const parts = list.map(o => { const ge = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); ge.applyMatrix4(o.matrixWorld); return ge; });
    let n = 0; parts.forEach(p => n += p.attributes.position.count);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o3 = 0, o2 = 0;
    parts.forEach(p => { const c = p.attributes.position.count; pos.set(p.attributes.position.array, o3); if (p.attributes.normal) nor.set(p.attributes.normal.array, o3); if (p.attributes.uv) uv.set(p.attributes.uv.array, o2); o3 += c * 3; o2 += c * 2; p.dispose(); });
    const ws = mat.userData && mat.userData.wuv; if (ws) for (let i = 0; i < n; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], ax = Math.abs(nor[i * 3]), ay = Math.abs(nor[i * 3 + 1]), az = Math.abs(nor[i * 3 + 2]); if (ay > ax && ay > az) { uv[i * 2] = x / ws; uv[i * 2 + 1] = z / ws; } else if (ax > az) { uv[i * 2] = z / ws; uv[i * 2 + 1] = y / ws; } else { uv[i * 2] = x / ws; uv[i * 2 + 1] = y / ws; } }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.computeBoundingSphere();
    const m = new T.Mesh(geo, mat); m.castShadow = opt.cast !== false; m.receiveShadow = true; W.add(m); out.push(m);
  });
  g.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  if (opt.occ) out.forEach(m => occ(m));
  return out;
}
let CW = null;
const holeSteps = () => holes.map((H, i) => [`Building hole ${i + 1}: ${H.it}`, () => { buildHoleGeometry(H); flagFor(H, i + 1); teeFor(H, i + 1); CW.decorate(H); }]);
const WORLDS = {
  roseto: {
    crest: '#crest', palette: ['#c42f5c', '#0a568f'], rule: 'rifiuto', bellHole: 17, look: {}, groundH: rGroundH, naturalH: rNaturalH, decorate: rDecorate,
    tagline: "Diciotto buche attraverso l'Abruzzo", thanks: 'Grazie per aver giocato: dinner is arrosticini.',
    steps: () => [['Shaping the land', buildTerrain], ['Filling the pond and stream', buildWater], ['Laying the piazza and paths', buildSite], ['Planting cypresses and olives', buildTrees], ...holeSteps(),
      ['Growing the grass', () => { BLOBS.push([100, 132, 22], [192, 137.5, 6], [119.2, 103.6, 2.5]); buildGround(rGrassOK); }], ['Drawing the map', drawMiniBase]]
  }
};
const API = { T, C, treeField, get W() { return W; }, get holes() { return holes; }, add, group, instanced, jitter, rock, ribbon, shapeGeo, waterMat, ctex, std, withN, nrm, M, TX, rnd, fbm, vnoise, lerp, smooth, clamp, holeAng, at3, occ, bake, speckle,
  flags, spinners, occluders, moverMeshes, bells, fountains, BLOBS, vgrad, umbrella, buildGround, holeSteps, drawMiniBase, signTex, flagTex, WATER_Y, setSea: m => { seaMesh = m; }, setFall: t => { fallTex = t; },
  groundH: (x, z) => groundH(x, z), SFX, tone, get AU() { return AU; }, ringBell: v => { ringBell = v; }, sunL, hemi, song: SONG_T };
if (window.TOSCANA3D) { try { WORLDS.toscana = window.TOSCANA3D(API); } catch (e) { console.error('Toscana world', e); } }
if (!WORLDS[COURSE]) COURSE = 'roseto';
holes = C.courses[COURSE].holes; CW = WORLDS[COURSE];

function clearWorld() {
  W.traverse(o => { if (o.geometry) o.geometry.dispose(); }); scene.remove(W); W = new T.Group(); scene.add(W);
  [flags, spinners, occluders, sheepMeshes, moverMeshes, bells, fountains, waterMats, BLOBS, felts, rings].forEach(a => a.length = 0);
  trabNet = null; fallTex = null; seaMesh = null; seed = 11; conf.length = 0; confM.count = 0;
}
const ORDER = () => Object.keys(C.courses).filter(k => WORLDS[k]);
function renderCourses() {
  $('courses').innerHTML = ORDER().map(k => { const K = C.courses[k], Wd = WORLDS[k], b = +(sget(bestKey(k)) || 0); return `<button class="cc${k === COURSE ? ' on' : ''}" data-k="${k}" role="option" aria-selected="${k === COURSE}"><svg viewBox="0 0 100 100"><use href="${Wd.crest}"/></svg><span class="cn">${esc(K.name)}</span><span class="ct">${esc(K.town)}</span><span class="cs">${K.holes.length} holes · Par ${K.par}</span><span class="cb">${b ? DIFFS[DIFF].label + ' record ' + b : 'No ' + DIFFS[DIFF].label.toLowerCase() + ' record yet'}</span></button>`; }).join('')
    + `<div class="cc lock" aria-hidden="true"><svg viewBox="0 0 100 100"><use href="#tilebg"/></svg><span class="cn">Prossima</span><span class="ct">A course for every region</span><span class="cs">In costruzione</span></div>`;
  const cs = $('courses'), on = cs.querySelector('.cc.on'); if (on) { const l = on.getBoundingClientRect().left - cs.getBoundingClientRect().left + cs.scrollLeft, r = l + on.offsetWidth; if (l < cs.scrollLeft) cs.scrollLeft = l; else if (r > cs.scrollLeft + cs.clientWidth) cs.scrollLeft = r - cs.clientWidth; }
}
function courseUI() {
  const K = C.courses[COURSE];
  $('ttag').textContent = CW.tagline || K.tagline || ''; $('bStart').querySelector('small').textContent = 'Par ' + K.par;
  $('holesel').innerHTML = holes.map((h, i) => `<button data-h="${i}" title="${esc(h.it)}">${i + 1}</button>`).join('');
  $('scEy').textContent = (COURSE === 'roseto' ? 'Roseto' : K.name) + ' · Par ' + K.par;
  renderCourses();
}
function pickCourse(k) {
  if (!WORLDS[k] || k === COURSE || !$('title').classList.contains('on')) return;
  $('title').classList.remove('on'); loadCourse(k, () => toTitle());
}
$('courses').addEventListener('click', e => { const b = e.target.closest('.cc[data-k]'); if (b) pickCourse(b.dataset.k); });
const stepCourse = d => { const o = ORDER(), i = o.indexOf(COURSE); pickCourse(o[(i + d + o.length) % o.length]); };
$('crPrev').onclick = () => stepCourse(-1); $('crNext').onclick = () => stepCourse(1);
addEventListener('keydown', e => { if (!$('title').classList.contains('on') || (e.target && e.target.tagName === 'INPUT')) return; if (e.code === 'BracketLeft' || e.code === 'PageUp') stepCourse(-1); if (e.code === 'BracketRight' || e.code === 'PageDown') stepCourse(1); });

function showLoad() {
  const K = C.courses[COURSE], L = $('load'); $('lcrest').setAttribute('href', CW.crest); $('lt').innerHTML = esc(K.name) + '<small>Mini Golf World Tour</small>';
  L.style.display = 'grid'; void L.offsetWidth; L.style.opacity = 1; $('lbar').style.width = '0%';
}
function hideLoad() { const L = $('load'); L.style.opacity = 0; setTimeout(() => { if (L.style.opacity === '0') L.style.display = 'none'; }, 850); }
let loading = false;
function loadCourse(key, done) {
  if (loading) return; loading = true;
  COURSE = key; sset('rmg.course', key); holes = C.courses[key].holes; CW = WORLDS[key];
  showLoad(); S.players = []; S.state = 'title'; CAM.mode = 'title';
  setTimeout(() => {
    clearWorld(); applyLook(CW.look); groundH = CW.groundH; naturalH = CW.naturalH || CW.groundH; AU.step = 0;
    const steps = CW.steps(); let si = 0;
    const next = () => {
      if (si >= steps.length) { loading = false; hideLoad(); done && done(); return; }
      const [label, fn] = steps[si]; $('ltxt').textContent = label + '…'; $('lbar').style.width = (si / steps.length * 100).toFixed(0) + '%';
      setTimeout(() => { try { fn(); } catch (e) { console.error(label, e); } si++; next(); }, 0);
    };
    next();
  }, 60);
}
/* ---------------- online play: rooms through encrypted relays, the same turn-taking as play on one device ---------------- */
// The shooter's device runs the physics and streams its ball; everyone else mirrors it. Every message is absolute
// state, so a dropped one heals itself on the next.
const ON = { room: null, me: null, code: '', host: false, peers: new Map(), g: null, round: 0, unsub: null, pubAt: 0, lastSt: '', rb: null, rbAt: 0, gone: {}, joinedAt: 0, busy: false };
function myTurn() { if (!S.online) return true; const P = S.players[S.player]; return !!P && P.id === ON.me; }
const onName = () => (($('onName').value || '').trim().slice(0, 14) || 'Player');
const inApp = (() => { const ua = navigator.userAgent || ''; const m = ua.match(/Instagram|FBAN|FBAV|Messenger|TikTok|Snapchat|LinkedInApp|GSA\//); return m ? m[0].replace(/FBAN|FBAV/, 'Facebook').replace('GSA/', 'the Google app') : ''; })();
const genCode = () => { const a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; const r = crypto.getRandomValues(new Uint8Array(5)); for (let i = 0; i < 5; i++) s += a[r[i] % a.length]; return s; };
const inviteUrl = () => location.href.split('#')[0] + '#g-' + ON.code.toLowerCase();
function onNote(t) { $('onNote').textContent = t || ''; }
function openOnline() {
  $('title').classList.remove('on'); $('online').classList.add('on');
  if (!$('onName').value) $('onName').value = ((sget('rmg.names') || '').split('|')[0] || '').slice(0, 14);
  const m = /^#g-([a-z0-9]{4,6})$/i.exec(location.hash || ''); if (m && !ON.room) $('onCode').value = m[1].toUpperCase();
  onStep(ON.room ? 'lobby' : 'start');
  onNote(m && !ON.room ? 'You’re invited to room ' + m[1].toUpperCase() + '. Enter your name, then press Join.' : 'Host a room and send friends the invite link. Everyone can be on any network, anywhere.' + (inApp ? ' Tip: you’re in ' + inApp + '’s built-in browser, which can block online play. Open this page in Safari or Chrome instead.' : ''));
  setTimeout(() => (ON.room ? $('onGo') : $('onName')).focus(), 60);
}
function onStep(k) { $('onStart').style.display = k === 'start' ? '' : 'none'; $('onLobby').style.display = k === 'lobby' ? '' : 'none'; $('onTitle').textContent = k === 'lobby' ? 'Lobby' : 'Play online'; }
async function joinRoom(code, host) {
  if (ON.busy) return; ON.busy = true; sset('rmg.names', [onName()].concat((sget('rmg.names') || '').split('|').slice(1)).join('|'));
  onNote('Connecting to the game relays…'); $('onHost').disabled = $('onJoin').disabled = true;
  try {
    ON.room = await RMGNet.join(code.toLowerCase());
    ON.code = code.toUpperCase(); ON.host = host; ON.round = 0; ON.joinedAt = Date.now(); ON.peers = new Map(); ON.gone = {};
    if (host) ON.g = { h: 1, ph: 'lobby', r: 0, c: COURSE, d: DIFF, ids: [] };
    ON.unsub = ON.room.onPeers(onPeers);
    pres({ n: onName(), g: host ? ON.g : null });
    try { history.replaceState(null, '', '#g-' + ON.code.toLowerCase()); } catch (e) { }
    onStep('lobby'); renderLobby();
  } catch (e) { onNote(String(e && e.message || e)); ON.room = null; }
  ON.busy = false; $('onHost').disabled = $('onJoin').disabled = false;
}
function pres(p) { if (ON.room) Promise.resolve(ON.room.presence(p)).catch(() => { }); }
function leaveOnline() {
  if (ON.room) { const r = ON.room; ON.room = null; try { r.presence({ n: null, g: null, b: null, sc: null }); } catch (e) { } setTimeout(() => { try { r.leave && r.leave(); } catch (e) { } }, 150); }
  if (ON.unsub) try { ON.unsub(); } catch (e) { }
  ON.unsub = null; ON.host = false; ON.g = null; ON.rb = null; S.online = false; ON.peers = new Map();
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { }
}
function hostPeer() { let best = null; ON.peers.forEach((p, id) => { const g = p.g; if (g && g.h && (!best || id < best.id)) best = { id, g }; }); return best; }
function onPeers(ch) {
  const ps = (ch && ch.peers) || [], now = Date.now(), m = new Map();
  ps.forEach(p => { if (p.isMe) ON.me = p.peer; m.set(p.peer, p.presence || {}); });
  ON.peers = m;
  if (ON.host) { // the host keeps the seat order: whoever arrives fills the next of four seats while the room waits
    const g = ON.g; let ch2 = false;
    if (g.ph === 'lobby') {
      const before = g.ids.join();
      g.ids = g.ids.filter(id => m.has(id) && m.get(id).n);
      if (ON.me && !g.ids.includes(ON.me)) g.ids.unshift(ON.me);
      m.forEach((p, id) => { if (p.n && !g.ids.includes(id) && g.ids.length < 4) g.ids.push(id); });
      g.nm = g.ids.map(id => (m.get(id) || {}).n || 'Player');
      ch2 = before !== g.ids.join() || JSON.stringify(g.nm) !== JSON.stringify(ON._nm); ON._nm = g.nm.slice();
    }
    if (ch2) pres({ g: Object.assign({}, g) });
  } else {
    const hp = hostPeer();
    if (hp && hp.g.ph === 'play' && hp.g.r > ON.round && hp.g.ids.includes(ON.me)) { ON.round = hp.g.r; startOnline(hp.g); }
  }
  if (S.online) { // the shooter's ball, and the scores everyone keeps for themselves
    fillScores(S.hole - 1);
    S.players.forEach(Q => { if (m.has(Q.id)) delete ON.gone[Q.id]; else if (!ON.gone[Q.id]) ON.gone[Q.id] = now; });
  }
  if ($('online').classList.contains('on')) renderLobby();
}
function renderLobby() {
  if (!ON.room) return;
  const hp = ON.host ? { id: ON.me, g: ON.g } : hostPeer(), g = hp && hp.g;
  $('onCodeBig').textContent = ON.code;
  const ids = g ? g.ids : [];
  $('onPlayers').innerHTML = ids.map((id, i) => { const p = ON.peers.get(id) || {}; return `<li><span class="dot" style="background:${PCOL[i % 4]}"></span>${esc(p.n || (g.nm && g.nm[i]) || 'Player')}${id === (hp && hp.id) ? ' <small>host</small>' : ''}${id === ON.me ? ' <small>you</small>' : ''}</li>`; }).join('') || '<li class="w">Waiting…</li>';
  const K = g && C.courses[g.c]; $('onCourseV').textContent = K ? K.name : '…'; $('onDiffV').textContent = g && DIFFS[g.d] ? DIFFS[g.d].label : '…';
  $('onCourse').disabled = $('onDiff').disabled = !ON.host; $('onGo').style.display = ON.host ? '' : 'none';
  const waited = Date.now() - ON.joinedAt;
  onNote(ON.host ? (ids.length < 2 ? 'Send the invite link to up to three friends. They can be anywhere. You can also start on your own.' : 'Ready when you are.')
    : !g ? (waited < 8000 ? 'Looking for the host…' : 'No host in room ' + ON.code + ' yet. The host needs the game open on screen: if they switched apps to send the link, ask them to come back to it.' + (inApp ? ' You’re in ' + inApp + '’s built-in browser, which can block this: open the link in Safari or Chrome.' : ''))
      : !ids.includes(ON.me) ? (ids.length >= 4 ? 'This room is full (four players).' : 'Joining…') : g.ph === 'play' ? 'A round is under way. You’ll join the next one.' : 'Waiting for ' + ((ON.peers.get(hp.id) || {}).n || 'the host') + ' to start.');
}
setInterval(() => { if (ON.room && $('online').classList.contains('on')) renderLobby(); }, 2000);
function startOnline(g) {
  const go = () => {
    DIFF = DIFFS[g.d] ? g.d : DIFF; $('online').classList.remove('on'); $('results').classList.remove('on'); $('menu').classList.remove('on');
    S.online = true; ON.rb = null; ON.lastSt = ''; ON.gone = {};
    startRound(g.ids.length, g.nm); S.players.forEach((P, i) => { P.id = g.ids[i]; }); updateHud();
  };
  if (g.c !== COURSE && WORLDS[g.c]) loadCourse(g.c, go); else go();
}
function hostStart() {
  const g = ON.g; if (!g || !g.ids.length) return;
  g.ph = 'play'; g.r++; g.c = COURSE; g.d = DIFF; g.nm = g.ids.map(id => (ON.peers.get(id) || {}).n || 'Player');
  pres({ g: Object.assign({}, g) }); ON.round = g.r; startOnline(g);
}
function hostRestart() { const g = ON.g; g.ids = g.ids.filter(id => ON.peers.has(id)); hostStart(); }
// the shooter publishes its ball: right away when the state changes, ten times a second while it rolls
function onlinePub(force) {
  if (!S.online || !myTurn() || !ON.room || S.state === 'intro' || S.state === 'results' || (S.state === 'done' && !force)) return;
  const now = performance.now(), moving = S.state === 'roll' || S.state === 'sinking' || S.state === 'pipe';
  if (!force && S.state === ON.lastSt && now - ON.pubAt < (moving ? 95 : 1500)) return;
  ON.pubAt = now; ON.lastSt = S.state; ON.seq = (ON.seq || 0) + 1;
  const me = S.players[S.player];
  pres({ b: { n: ON.seq, h: S.hole, p: S.player, st: S.state, k: S.strokes, x: +B.x.toFixed(3), z: +B.z.toFixed(3), vx: +B.vx.toFixed(2), vz: +B.vz.toFixed(2), hd: B.hidden ? 1 : 0, sk: +B.sink.toFixed(2), t: +S.time.toFixed(2), su: S.sunk ? 1 : 0, pe: S.state === 'penalty' ? S.pen : null }, sc: me.scores });
}
function fillScores(upto) { S.players.forEach(Q => { const q = ON.peers.get(Q.id); if (q && Array.isArray(q.sc) && Q.id !== ON.me) q.sc.forEach((v, i) => { if (v != null && Q.scores[i] == null && i <= upto) Q.scores[i] = v; }); }); }
function closeIntro() { if (S.state !== 'intro') return; $('intro').classList.remove('on'); document.body.classList.remove('cine'); $('hud').classList.add('on'); const H = H_(); placeBall(H.tee[0], H.tee[1]); CAM.mode = 'follow'; CAM.yaw = lookAheadYaw(H, B.x, B.z); snapCam(); S.state = 'aim'; }
function onlineTick(dt) {
  if (myTurn()) { onlinePub(false); return; }
  const H = H_(), P = S.players[S.player], pp = P && ON.peers.get(P.id);
  if (pp && pp.b && pp.b !== ON.rb) { ON.rb = pp.b; ON.rbAt = Date.now(); }
  const rb = ON.rb;
  // a player who has gone for good: their turns count as the maximum, so the round carries on
  if (P && ON.gone[P.id] && Date.now() - ON.gone[P.id] > 12000 && S.state !== 'done' && S.state !== 'results') { closeIntro(); S.strokes = H.par + 3; toast(P.name + ' left', 'Their turn counts as ' + S.strokes, 1800); holeDone(false); return; }
  if (!rb || S.state === 'done' || S.state === 'results') return;
  if (rb.h > S.hole || (rb.h === S.hole && rb.p > S.player)) { // we missed the end of a turn: catch up
    fillScores(rb.h - 1); S.players.forEach((Q, i) => { for (let j = 0; j < rb.h; j++) if (Q.scores[j] == null) Q.scores[j] = holes[j].par + 3; });
    S.hole = rb.h; S.player = rb.p; S.strokes = 0; S.undo = null; $('intro').classList.remove('on'); document.body.classList.remove('cine'); $('hud').classList.add('on');
    const H2 = H_(); placeBall(H2.tee[0], H2.tee[1]); CAM.mode = 'follow'; CAM.yaw = lookAheadYaw(H2, B.x, B.z); snapCam(); S.state = 'aim'; ballMat.color.set(PCOL[S.player % 4]); updateHud(); return;
  }
  if (rb.h !== S.hole || rb.p !== S.player) return;
  if (rb.st === 'done' && rb.k > 0) { closeIntro(); B.x = rb.x; B.z = rb.z; S.strokes = rb.k; if (rb.su) { SFX.cup(); B.sink = 1; } holeDone(!!rb.su); return; }
  if (S.state === 'intro' || rb.st === 'intro') return;
  const age = Math.min(0.2, (Date.now() - ON.rbAt) / 1000);
  if (rb.st !== S.state) {
    if (rb.st === 'roll' && S.state === 'aim') SFX.putt(Math.min(1, Math.hypot(rb.vx, rb.vz) / 14));
    if (rb.st === 'sinking') SFX.cup();
    if (rb.st === 'penalty' && rb.pe) { if (rb.pe.w) { SFX.splash(); splashAt(rb.pe.x, rb.pe.z); } toast(rb.pe.w ? 'Splash!' : 'Fuori!', P.name + ' · one penalty stroke', 1700); }
    if (rb.st === 'aim' && S.state !== 'aim') { CAM.yaw = lookAheadYaw(H, rb.x, rb.z); }
    S.state = rb.st; S.stillT = 0;
  }
  if (S.strokes !== rb.k) { S.strokes = rb.k; updateHud(); }
  const tx = rb.x + (S.state === 'roll' ? rb.vx * age : 0), tz = rb.z + (S.state === 'roll' ? rb.vz * age : 0), far = Math.hypot(tx - B.x, tz - B.z) > 3;
  const k = far ? 1 : 1 - Math.exp(-dt * 14); B.x += (tx - B.x) * k; B.z += (tz - B.z) * k;
  B.vx = S.state === 'roll' ? rb.vx : 0; B.vz = S.state === 'roll' ? rb.vz : 0; B.hidden = !!rb.hd; B.sink = rb.sk || 0;
  if (rb.t != null) { const tt = rb.t + (Date.now() - ON.rbAt) / 1000; if (Math.abs(tt - S.time) > 0.5) S.time = tt; else S.time += (tt - S.time) * 0.1; } // the windmills and horses keep the shooter's time
}
$('bOnline').onclick = () => { audioInit(); openOnline(); };
$('onHost').onclick = () => joinRoom(genCode(), true);
$('onJoin').onclick = () => { const c = ($('onCode').value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length < 4) { onNote('Enter the room code your friend sent (five letters and numbers).'); return; } joinRoom(c, false); };
$('onCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('onJoin').click(); });
$('onCopy').onclick = async () => { const url = inviteUrl(); const data = { title: 'Mini Golf World Tour', text: 'Play Mini Golf World Tour with me: room ' + ON.code, url }; try { if (navigator.share && matchMedia('(pointer:coarse)').matches) { await navigator.share(data); return; } await navigator.clipboard.writeText(url); $('onCopy').textContent = 'Link copied'; setTimeout(() => $('onCopy').textContent = 'Copy invite link', 1800); } catch (e) { onNote('Invite link: ' + url); } };
$('onCourse').onclick = () => { if (!ON.host) return; const o = ORDER(), k = o[(o.indexOf(COURSE) + 1) % o.length]; if (k === COURSE) return; loadCourse(k, () => { ON.g.c = COURSE; pres({ g: Object.assign({}, ON.g) }); renderLobby(); }); };
$('onDiff').onclick = () => { if (!ON.host) return; DIFF = DKEYS[(DKEYS.indexOf(DIFF) + 1) % DKEYS.length]; sset('rmg.diff', DIFF); ON.g.d = DIFF; pres({ g: Object.assign({}, ON.g) }); renderLobby(); };
$('onGo').onclick = () => { audioInit(); hostStart(); };
$('onBack').onclick = () => { leaveOnline(); $('online').classList.remove('on'); toTitle(); };

loadCourse(COURSE, () => { toTitle(); window.__ready = true; requestAnimationFrame(frame); if (/^#g-[a-z0-9]{4,6}$/i.test(location.hash || '')) openOnline(); });
window.__game = { ON, get online() { return S.online; }, DIFFS, setDiff: d => { DIFF = d; }, ballScreen, AIM, S, B, CAM, get holes() { return holes; }, shoot, teeOff, startRound, beginHole, camera, scene, loadCourse, get course() { return COURSE; }, get W() { return W; }, renderer };
})();
