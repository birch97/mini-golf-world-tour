/* Mini Golf World Tour: the Toscana world (landscape, landmarks, decorations). Built by game.js through window.TOSCANA3D(api). */
window.TOSCANA3D = function (A) {
'use strict';
const { T, C, add, instanced, jitter, rock, ribbon, shapeGeo, waterMat, ctex, std, withN, M, TX, rnd, fbm, lerp, smooth, clamp, holeAng, at3, occ, bake, flags, spinners, occluders, moverMeshes, bells, fountains, BLOBS, vgrad } = A;
const K = C.courses.toscana, S = K.SITE, HS = K.holes;
const RIVER_Y = -1.15, SEA_Y = -0.6, HW = S.ARNO_W / 2;

/* ---------------- small builders (into detached groups, baked later) ---------------- */
const G = (x = 0, y = 0, z = 0, ry = 0, p) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; if (p) p.add(g); return g; };
const UB = new T.BoxGeometry(1, 1, 1), UC = new T.CylinderGeometry(1, 1, 1, 16), UC8 = new T.CylinderGeometry(1, 1, 1, 8), US = new T.SphereGeometry(1, 16, 12);
function bx(p, m, w, h, d, x, y, z, ry = 0) { const o = new T.Mesh(UB, m); o.scale.set(w, h, d); o.position.set(x, y, z); o.rotation.y = ry; p.add(o); return o; }
function cy(p, m, r, h, x, y, z, geo, rt) { const o = new T.Mesh(geo || UC, m); o.scale.set(r, h, rt == null ? r : rt); o.position.set(x, y, z); p.add(o); return o; }
function sp(p, m, sx, sy, sz, x, y, z) { const o = new T.Mesh(US, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); p.add(o); return o; }
function mesh(p, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); p.add(o); return o; }
/* terracotta coppi roofs: real slope-aligned tile UVs (1 UV = 1.6 m of the kit's round-tile sheet), with a ridge of capping tiles */
const TS = 1.6;
function quadsGeo(faces) { // faces: [[a, b, c, d?], u axis, slope origin] -> flat-shaded geometry with u along the eave and v up the slope
  const P = [], U = [];
  for (const f of faces) {
    const [pts, eu] = f, o = pts[0], tri = pts.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2];
    const e = new T.Vector3(...eu).normalize(), n = new T.Vector3().subVectors(new T.Vector3(...pts[1]), new T.Vector3(...o)).cross(new T.Vector3().subVectors(new T.Vector3(...pts[2]), new T.Vector3(...o))).normalize(), up = new T.Vector3().crossVectors(n, e);
    for (const i of tri) { const q = new T.Vector3(...pts[i]).sub(new T.Vector3(...o)); P.push(...pts[i]); U.push(q.dot(e) / TS, q.dot(up) / TS); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); return g;
}
function gableGeo(w, h, d) { const a = w / 2, b = d / 2; return quadsGeo([
  [[[a, 0, b], [a, 0, -b], [0, h, -b], [0, h, b]], [0, 0, -1]], [[[-a, 0, -b], [-a, 0, b], [0, h, b], [0, h, -b]], [0, 0, 1]],
  [[[-a, 0, b], [a, 0, b], [0, h, b]], [1, 0, 0]], [[[a, 0, -b], [-a, 0, -b], [0, h, -b]], [-1, 0, 0]]]); }
function hipGeo(w, d, h) { const a = w / 2, b = d / 2, t = [0, h, 0]; return quadsGeo([
  [[[-a, 0, b], [a, 0, b], t], [1, 0, 0]], [[[a, 0, b], [a, 0, -b], t], [0, 0, -1]], [[[a, 0, -b], [-a, 0, -b], t], [-1, 0, 0]], [[[-a, 0, -b], [-a, 0, b], t], [0, 0, 1]]]); }
function gable(p, m, w, h, d, x, y, z, ry = 0) { // triangular prism, base w wide, h tall, d deep (along local z), base at y
  if (m === MT.roof && MT.coppi) { const o = mesh(p, gableGeo(w * 1.04, h, d * 1.03), MT.coppi, x, y, z, 0, ry, 0); const r = cy(o, MT.coppi, 0.07 + w * 0.012, d * 1.05, 0, h + 0.01, 0, UC8); r.rotation.x = Math.PI / 2; return o; }
  const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0);
  const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return mesh(p, g, m, x, y, z, 0, ry, 0);
}
function hipRoof(p, m, w, d, h, x, y, z, ry = 0) { if (m === MT.roof && MT.coppi) return mesh(p, hipGeo(w, d, h), MT.coppi, x, y, z, 0, ry, 0); const o = new T.Mesh(new T.ConeGeometry(Math.SQRT1_2, 1, 4, 1), m); o.rotation.y = ry + Math.PI / 4; o.scale.set(w, h, d); o.position.set(x, y + h / 2, z); p.add(o); return o; }
function arch(p, m, r, tube, x, y, z, ry = 0, arc = Math.PI) { const g = new T.TorusGeometry(r, tube, 6, 14, arc); return mesh(p, g, m, x, y, z, 0, ry, 0); }
function merlons(p, m, len, y, x0, z0, ax, n, s = 0.5, h = 0.6, d = 0.35, ry = 0) { for (let k = 0; k < n; k++) { const t = (k + 0.5) / n - 0.5; bx(p, m, ax ? s : d, h, ax ? d : s, x0 + (ax ? t * len : 0), y + h / 2, z0 + (ax ? 0 : t * len), ry); } }
function ringOf(n, r, fn) { for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; fn(Math.cos(a) * r, Math.sin(a) * r, a, k); } }
function figure(p, m, hgt, x, y, z, ry = 0, pose = 0) { // a stylised standing statue
  const g = G(x, y, z, ry, p), s = hgt / 6;
  for (const d of [-1, 1]) { const l = cy(g, m, 0.32 * s, 2.7 * s, 0, 1.35 * s, d * 0.36 * s); l.rotation.x = d * 0.05; }
  cy(g, m, 0.62 * s, 1.0 * s, 0, 3.0 * s, 0, null, 0.45 * s); cy(g, m, 0.7 * s, 1.5 * s, 0, 4.1 * s, 0, null, 0.48 * s);
  sp(g, m, 0.42 * s, 0.5 * s, 0.42 * s, 0, 5.3 * s, 0);
  const a1 = cy(g, m, 0.18 * s, 1.9 * s, 0, 4.0 * s, 0.85 * s); a1.rotation.x = pose ? -2.4 : -0.18;
  if (pose) a1.position.y = 5.0 * s;
  const a2 = cy(g, m, 0.18 * s, 1.9 * s, 0, 4.0 * s, -0.85 * s); a2.rotation.x = 0.25;
  return g;
}
function windowsOn(p, m, x0, x1, y, z, n, w, h, axis = 'x', dz = 0) { for (let k = 0; k < n; k++) { const t = n === 1 ? 0.5 : k / (n - 1), u = lerp(x0, x1, t); if (axis === 'x') bx(p, m, w, h, 0.12, u, y, z + dz); else bx(p, m, 0.12, h, w, z + dz, y, u); } }

/* ---------------- materials ---------------- */
const wm = (o, wuv) => { const m = std(o); m.userData.wuv = wuv; return m; };
const MT = {};
function mats() {
  if (MT.ok) return; MT.ok = 1;
  MT.pietra = wm({ map: TX.rustic, roughness: 0.9 }, 6); MT.pietra.normalMap = TX.rustic && M.wall.stone.normalMap;
  MT.brick = wm({ map: TX.brick, roughness: 0.85 }, TX.brick.userData.n ? 1.9 : 3); MT.marble = wm({ map: TX.marble, roughness: 0.4 }, 7); MT.poly = wm({ map: TX.poly, roughness: 0.45 }, 4.2);
  MT.bands = wm({ map: TX.bands, roughness: 0.45 }, 4.5); MT.bandsL = wm({ map: TX.bands, color: '#f4f0ea', roughness: 0.5 }, 9);
  MT.roof = wm({ map: TX.roof, roughness: 0.75 }, 3); MT.dome = wm({ map: TX.roof, color: '#e09a78', roughness: 0.7 }, 1.6);
  MT.trav = wm({ map: TX.trav, roughness: 0.85 }, 6); MT.travW = wm({ map: TX.trav, color: '#fffaf0', roughness: 0.8 }, 6);
  const st = (c) => wm({ map: TX.plaster, color: c, roughness: 0.9 }, 9);
  MT.ochre = st('#e2b07a'); MT.yellow = st('#ecc98c'); MT.rust = st('#c9845a'); MT.pink = st('#e9c3a6'); MT.cream = st('#f1e2c4'); MT.sienna = st('#b8734a');
  MT.stucco = [MT.ochre, MT.yellow, MT.rust, MT.pink, MT.cream, MT.sienna];
  MT.dark = std({ color: '#1d1916', roughness: 0.8 }); MT.shutter = std({ color: '#3c5a3c', roughness: 0.7 }); MT.wood = M.woodB; MT.woodD = std({ color: '#5b3b22', roughness: 0.8 });
  MT.gold = std({ color: '#e7bf4a', metalness: 0.85, roughness: 0.28 }); MT.bronze = std({ color: '#4b3a26', metalness: 0.75, roughness: 0.42 }); MT.bronzeG = std({ color: '#5a5a44', metalness: 0.6, roughness: 0.5 });
  MT.white = std({ color: '#f6f2ea', roughness: 0.45 }); MT.grey = std({ color: '#8f9396', roughness: 0.6, metalness: 0.2 }); MT.lead = std({ color: '#6f7a80', roughness: 0.5, metalness: 0.4 });
  MT.glass = new T.MeshStandardMaterial({ color: '#3f7a3c', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.42, side: T.DoubleSide, envMapIntensity: 1.4, depthWrite: false });
  MT.straw = wm({ map: TX.straw, roughness: 0.95 }, 1.4); MT.cloth = std({ color: '#f7f3ea', roughness: 0.9 }); MT.red = std({ color: '#a3242c', roughness: 0.7 }); MT.green = std({ color: '#2f6b3c', roughness: 0.8 });
  MT.water = waterMat(1); MT.turq = waterMat(1); MT.turq.color.set('#4fbfc8'); MT.turq.opacity = 0.9;
  MT.light = new T.MeshStandardMaterial({ color: '#fff4dc', emissive: '#ffc070', emissiveIntensity: 2.6 });
  MT.lamp = new T.MeshStandardMaterial({ color: '#fff7e0', emissive: '#ffd27a', emissiveIntensity: 3.0 });
  MT.steel = std({ color: '#c9ced3', metalness: 0.9, roughness: 0.25 }); MT.iron = std({ color: '#2a2725', metalness: 0.6, roughness: 0.45 });
  MT.cut = wm({ map: TX.marble, color: '#f4f3ef', roughness: 0.55 }, 12); MT.rockW = std({ color: '#e9e6df', map: TX.rock, roughness: 0.8 });
  MT.gravel = wm({ map: TX.sand, color: '#efe6d2', roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, 6);
  MT.paving = wm({ map: TX.stone, color: '#d8cfbf', roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, 5);
  MT.leaf = std({ color: '#ffffff', roughness: 0.9, flatShading: true, vertexColors: true });
  MT.black = std({ color: '#141414', roughness: 0.6 });
  // the kit's textures: normal maps on roofs, plaster, brick and paving, and materials for the kit's own models
  const N = (m, t, sc = 1) => { if (t && t.userData && t.userData.n) { m.normalMap = A.nrm(t); m.normalScale = new T.Vector2(sc, sc); } return m; };
  if (TX.roof.userData.n) { MT.coppi = N(std({ map: TX.roof, roughness: 0.72 }), TX.roof); N(MT.roof, TX.roof); N(MT.dome, TX.roof, 0.7); }
  N(MT.brick, TX.brick); MT.stucco.forEach(m => N(m, TX.plaster, 0.6));
  if (TX.cobble !== TX.stone) { MT.paving.map = TX.cobble; MT.paving.color.set('#d6cdbf'); MT.paving.roughness = 1; MT.paving.userData.wuv = 2.1; N(MT.paving, TX.cobble, 0.8); }
  MT.kWood = N(std({ map: TX.woodK, roughness: 0.75 }), TX.woodK); MT.kShut = N(std({ map: TX.woodK, color: '#8fc28a', roughness: 0.7 }), TX.woodK);
  MT.kRock = std({ map: TX.rockK, roughness: 0.9 }); MT.kIron = std({ map: TX.metalK, color: '#9a9590', metalness: 0.55, roughness: 0.45 });
  MT.kVine = TX.vine ? std({ map: TX.vine, alphaTest: 0.5, side: T.DoubleSide, color: '#b9d08f', roughness: 0.85 }) : null;
}
/* the kit's models (Quaternius Medieval Village MegaKit, CC0), recoloured with our materials */
const kitOK = n => !!(window.KIT && window.KIT.has(n));
function kp(p, name, x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, over = {}) {
  if (!kitOK(name)) return null; const KM = { MI_WoodTrim: MT.kWood, MI_WoodTrim_Wear: MT.kWood, MI_Vine: MT.kVine, MI_RockTrim: MT.kRock, MI_Brick: MT.brick, MI_UnevenBrick: MT.pietra, MI_MetalOrnaments: MT.kIron };
  const o = G(x, y, z, ry, p); o.scale.set(sx, sy, sz); for (const q of window.KIT.geo(name)) { const m = over[q.m] || over.all || KM[q.m] || MT.kWood; if (m) o.add(new T.Mesh(q.g, m)); } return o;
}
function shut(p, x, y, z, ry, w, h, wide) { // open green shutters round a window centred at (x, y, z) on a facade whose outward normal is local +z turned by ry
  const n = wide ? 'WindowShutters_Wide_Flat_Open' : 'WindowShutters_Thin_Flat_Open'; if (!kitOK(n)) return false;
  const o = G(x, y, z, ry, p), sx = w / (wide ? 1.36 : 0.85), sy = h / 1.43, sz = Math.min(sx, sy);
  kp(o, n, 0, -1.805 * sy, -0.13 * sz, 0, sx, sy, sz, { all: MT.kShut });
  bx(o, MT.travW, w + 0.16, 0.07, 0.14, 0, -h / 2 - 0.04, 0.06); return true; // and a stone sill
}

/* ---------------- land and water ---------------- */
const arnoSeg = []; for (let i = 0; i < S.ARNO.length - 1; i++) arnoSeg.push([...S.ARNO[i], ...S.ARNO[i + 1]]);
const arnoD = (x, z) => { let d = 1e9; for (const s of arnoSeg) d = Math.min(d, C.sdSeg(x, z, s[0], s[1], s[2], s[3])); return d; };
const seaD = (x, z) => C.sdPoly(x, z, S.SEA);
const inWater = (x, z) => arnoD(x, z) < HW + 0.6 || seaD(x, z) < 0.6;
const FOOT = []; // building footprints [x0,z0,x1,z1]
const foot = (x0, z0, x1, z1) => FOOT.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]);
const inFoot = (x, z, m = 0) => FOOT.some(f => x > f[0] - m && x < f[2] + m && z > f[1] - m && z < f[3] + m);
const laneNear = (x, z, d) => { for (const H of HS) { const b = H.bounds; if (x < b[0] - d - 1 || x > b[2] + d + 1 || z < b[1] - d - 1 || z > b[3] + d + 1) continue; if (H.laneP(x, z) < d) return true; } return false; };
const free = (x, z, d = 1.2, m = 0.6) => !laneNear(x, z, d) && !inFoot(x, z, m) && !inWater(x, z);

function farH(x, z) { // the countryside beyond the lot
  const out = Math.max(-x, x - 200, -z, z - 145, 0);
  let h = smooth(8, 320, out) * (16 + 34 * fbm(x / 160, z / 160, 4)) * (0.65 + 0.35 * Math.sin(x / 90 + 1) * Math.cos(z / 80));
  h += smooth(30, 200, out) * (fbm(x / 40, z / 40, 3) - 0.5) * 6;
  if (z < -500) h += smooth(-500, -1600, z) * 950 * (0.45 + 0.55 * fbm(x / 420, z / 420, 5)) * (1 - smooth(1400, 3200, Math.abs(x - 300))); // the Apuan Alps
  if (x < -320) h = lerp(h, -9, smooth(-320, -700, x)); // down to the Tyrrhenian
  return h;
}
function tNatural(x, z) {
  let h = S.hillH(x, z) + farH(x, z);
  if (x > 0 && x < 200 && z > 0 && z < 145) h += (fbm(x / 25, z / 25, 2) - 0.5) * 0.22;
  const ad = arnoD(x, z); if (ad < HW + 1.2) h = Math.min(h, lerp(-2.6, Math.min(h, 0.05), smooth(HW - 0.8, HW + 1.2, ad)));
  const sd = seaD(x, z); if (sd < 2.2) h = Math.min(h, lerp(-2.3, 0.1, smooth(-6, 2.2, sd)));
  return h;
}
function tGround(x, z) {
  let h = tNatural(x, z);
  if (inWater(x, z)) return h;
  for (const H of HS) { const b = H.bounds; if (x < b[0] - 3 || x > b[2] + 3 || z < b[1] - 3 || z > b[3] + 3) continue; const d = H.laneP(x, z); if (d < 3) { const lh = H.h(x, z) - 0.3; h = lerp(lh, h, smooth(0.4, 3, d)); } }
  return h;
}
const gH = (x, z) => A.groundH(x, z);

function buildTerrain() {
  mats();
  const x0 = -40, z0 = -40, W = 280, D = 225, res = 1, nx = W / res + 1, nz = D / res + 1;
  const g = new T.PlaneGeometry(W, D, nx - 1, nz - 1); g.rotateX(-Math.PI / 2); g.translate(x0 + W / 2, 0, z0 + D / 2);
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new T.Color(), uv = g.attributes.uv;
  const gA = new T.Color('#8aa24a'), gB = new T.Color('#a9b65e'), dry = new T.Color('#c4b46a'), earth = new T.Color('#a8865a'), mud = new T.Color('#6b5f48'), sand = new T.Color('#e6d4a4'), deep = new T.Color('#3f5d54'), lawn = new T.Color('#6f9c43'), wheat = new T.Color('#c9b36c');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), h = tGround(x, z); p.setY(i, h); uv.setXY(i, x / 6, z / 6);
    const n = fbm(x / 9, z / 9, 3); c.copy(gA).lerp(gB, n); if (fbm(x / 60 + 9, z / 60, 2) > 0.58) c.lerp(dry, 0.55);
    const out = Math.max(-x, x - 200, -z, z - 145, 0);
    if (out > 4) { const cell = Math.floor((x * 0.8 + z * 0.6) / 38) * 7 + Math.floor((z * 0.8 - x * 0.6) / 30) * 13; const k = Math.abs(cell) % 5; c.lerp(k === 0 ? wheat : k === 1 ? dry : k === 2 ? earth : gB, 0.55 * smooth(4, 30, out)); }
    if (x > 2 && x < 36 && z > 22 && z < 62) c.lerp(lawn, 0.6); // Campo dei Miracoli
    const hd = Math.hypot(x - S.HILL.x, z - S.HILL.z); if (hd < 20) c.lerp(earth, 0.35 * (1 - hd / 20));
    if (x > 120 && x < 162 && z > 72 && z < 104) c.offsetHSL(0.01, -0.05, -0.05 * (Math.sin(z * 2.4) > 0 ? 1 : 0));
    if (x > 3 && x < 197 && z > 3 && z < 142) c.offsetHSL(0, 0, Math.sin((x * 0.8 + z * 0.6) / 4.2) > 0 ? 0.018 : -0.014);
    if (seaD(x, z) < 2.2 && seaD(x, z) > -1.5) c.lerp(sand, 0.9);
    if (h < -0.2) c.lerp(h < -1.4 ? deep : mud, 0.85);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new T.Mesh(g, M.grass); m.receiveShadow = true; A.W.add(m);
  // far countryside: patchwork fields, the Apuan Alps to the north, the sea to the west
  const fg = new T.PlaneGeometry(9000, 9000, 150, 150); fg.rotateX(-Math.PI / 2); fg.translate(100, 0, 72);
  const fp = fg.attributes.position, fc = new Float32Array(fp.count * 3);
  for (let i = 0; i < fp.count; i++) {
    const x = fp.getX(i), z = fp.getZ(i), inside = x > -35 && x < 235 && z > -35 && z < 180; const h = inside ? -3 : farH(x, z) - 0.6; fp.setY(i, h);
    const cell = Math.abs(Math.floor(x / 140) * 31 + Math.floor(z / 110) * 17) % 6;
    c.set(['#b9a55e', '#8fa152', '#a5824f', '#7d9447', '#c7b673', '#8b9a6a'][cell]);
    if (h > 260) c.lerp(new T.Color('#9d9a8f'), smooth(260, 520, h)); if (h > 560) c.lerp(new T.Color('#f1efe9'), smooth(560, 760, h));
    if (h < -6) c.set('#d8c79a');
    fc[i * 3] = c.r; fc[i * 3 + 1] = c.g; fc[i * 3 + 2] = c.b;
  }
  fg.setAttribute('color', new T.BufferAttribute(fc, 3)); fg.computeVertexNormals();
  const fm = new T.Mesh(fg, std({ vertexColors: true, roughness: 1 })); A.W.add(fm);
  const sea = new T.Mesh(new T.PlaneGeometry(9000, 9000), new T.MeshStandardMaterial({ color: '#2f78a8', roughness: 0.15, metalness: 0.1, normalMap: TX.waterN.clone(), normalScale: new T.Vector2(0.2, 0.2) }));
  sea.material.normalMap.wrapS = sea.material.normalMap.wrapT = T.RepeatWrapping; sea.material.normalMap.repeat.set(90, 90); sea.material.normalMap.needsUpdate = true;
  sea.rotation.x = -Math.PI / 2; sea.position.set(-5100, -9, 72); A.W.add(sea); A.setSea(sea);
}

function buildWater() {
  mats();
  ribbon(S.ARNO, S.ARNO_W + 1.6, () => RIVER_Y, waterMat(8), false);
  const sea = new T.Mesh(shapeGeo(S.SEA, SEA_Y), waterMat(3)); sea.receiveShadow = true; A.W.add(sea);
  // the lungarni: stone embankments with a parapet along both banks of the Arno
  const g = G();
  for (const side of [-1, 1]) {
    const off = []; for (let i = 0; i < S.ARNO.length; i++) { const a = S.ARNO[Math.max(0, i - 1)], b = S.ARNO[Math.min(S.ARNO.length - 1, i + 1)]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; off.push([S.ARNO[i][0] - tz * (HW + 0.35) * side, S.ARNO[i][1] + tx * (HW + 0.35) * side]); }
    for (let i = 0; i < off.length - 1; i++) {
      const [ax, az] = off[i], [bx_, bz] = off[i + 1], mx = (ax + bx_) / 2, mz = (az + bz) / 2, l = Math.hypot(bx_ - ax, bz - az);
      if (mx < 37 || mx > 232 || laneNear(mx, mz, 1.0) || seaD(mx, mz) < 1) continue;
      const top = Math.max(0.1, tNatural(mx + (mx - S.ARNO[i][0]) * 0.2, mz + (mz - S.ARNO[i][1]) * 0.2)) + 0.5, ry = -Math.atan2(bz - az, bx_ - ax);
      bx(g, MT.trav, l + 0.08, top - RIVER_Y + 0.4, 0.7, mx, (top + RIVER_Y - 0.4) / 2, mz, ry);
      bx(g, MT.travW, l + 0.1, 0.16, 0.86, mx, top + 0.08, mz, ry);
    }
  }
  bake(g);
}

/* walkways: strade bianche from each green to the next tee, with footbridges where they cross the Arno */
const PATHS = [];
function buildPaths() {
  const pts = [[[190, 81], [171, 81]]];
  for (let i = 0; i < 17; i++) { const a = HS[i], b = HS[i + 1]; const e = a.cup, t = b.path.local(0, -2.2, 0); pts.push([[e[0], e[1]], t]); }
  pts.push([[HS[17].cup[0] + 3, HS[17].cup[1] - 4], [188, 81]]);
  pts[8] = [[46, 117], [30, 127], [18.5, 131]]; // round the bay to Saturnia
  pts.forEach(P => PATHS.push(P));
  const g = G();
  PATHS.forEach(P => {
    const segs = []; for (let k = 0; k < P.length - 1; k++) { const [ax, az] = P[k], [bx_, bz] = P[k + 1], l = Math.hypot(bx_ - ax, bz - az), n = Math.max(1, Math.ceil(l / 1)); for (let j = 0; j <= n; j++) segs.push([lerp(ax, bx_, j / n), lerp(az, bz, j / n)]); }
    let run = [], wet = [];
    const flush = () => { if (run.length > 1) ribbon(run, 3.0, (x, z) => gH(x, z) + 0.06, MT.gravel, false); run = []; };
    segs.forEach(q => { if (arnoD(q[0], q[1]) < HW + 0.9) { flush(); wet.push(q); } else { if (wet.length) { bridge(g, wet); wet = []; } run.push(q); } });
    flush();
  });
  bake(g);
}
function bridge(g, wet) {
  const a = wet[0], b = wet[wet.length - 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) + 3, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, ry = -Math.atan2(dz, dx);
  const bg = G(mx, 0.3, mz, ry, g);
  bx(bg, MT.trav, l, 0.4, 3.2, 0, 0, 0); for (const s of [-1, 1]) { bx(bg, MT.travW, l, 0.8, 0.3, 0, 0.6, s * 1.55); }
  arch(bg, MT.trav, l * 0.32, 0.35, 0, -0.2, 1.65, 0, Math.PI).scale.set(1, 0.45, 1); arch(bg, MT.trav, l * 0.32, 0.35, 0, -0.2, -1.65, 0, Math.PI).scale.set(1, 0.45, 1);
}

/* ---------------- landmarks, hole by hole ---------------- */
const Gf = (H, f, lx = 0, ly = 0, dy = 0, p) => { const [x, y, z] = at3(H, f, lx, ly); return G(x, y + dy, z, holeAng(H, f), p); };
const wy = (g, lx, lz) => { const v = new T.Vector3(lx, 0, lz).applyAxisAngle(new T.Vector3(0, 1, 0), g.rotation.y).add(g.position); return v; };
function pave(poly, m, y) { const ge = shapeGeo(poly, Math.max(y, 0.17)), ws = (m || MT.paving).userData.wuv; if (ws && ge.attributes.uv) { const P = ge.attributes.position, U = ge.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / ws, P.getZ(i) / ws); } const ms = new T.Mesh(ge, m || MT.paving); ms.receiveShadow = true; A.W.add(ms); return ms; }
function lathe(prof, seg) { return new T.LatheGeometry(prof.map(([r, y]) => new T.Vector2(r, y)), seg); }
function tower(g, m, w, d, h, x, y, z, o = {}) { // a medieval tower with slit windows and an optional crown
  bx(g, m, w, h, d, x, y + h / 2, z, o.ry || 0);
  const n = Math.max(2, Math.floor(h / 3.2));
  for (let k = 1; k < n; k++) for (const [fx, fz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) if ((k + fx + fz) % 2 === 0 || o.many) bx(g, MT.dark, fx ? 0.08 : w * 0.16, 0.7, fz ? 0.08 : d * 0.16, x + fx * (w / 2 + 0.02), y + k * h / n, z + fz * (d / 2 + 0.02));
  if (o.crown) { bx(g, m, w + 0.5, 0.5, d + 0.5, x, y + h + 0.25, z); for (let k = 0; k < 4; k++) { const t = (k + 0.5) / 4 - 0.5; for (const s of [-1, 1]) { bx(g, m, w / 6, 0.55, 0.3, x + t * (w + 0.3), y + h + 0.78, z + s * (d / 2 + 0.1)); bx(g, m, 0.3, 0.55, d / 6, x + s * (w / 2 + 0.1), y + h + 0.78, z + t * (d + 0.3)); } } }
  if (o.roof) hipRoof(g, MT.roof, w + 0.4, d + 0.4, o.roof, x, y + h, z);
}

/* 1 · Ponte Vecchio */
function ponteVecchio(H) {
  let zc = 65, best = 1e9; for (let z = 55; z < 76; z += 0.05) { const d = arnoD(168, z); if (d < best) { best = d; zc = z; } }
  const g = G(168, 0, zc), top = 0.33, half = 8.8;
  bx(g, MT.pietra, 7.8, 0.7, half * 2, -1.85, top - 0.35, 0); // deck, west part and lane
  for (const s of [-1, 1]) bx(g, MT.pietra, 3.6, 0.7, half - 1.35, 3.9, top - 0.35, s * (half + 1.35) / 2);
  for (const pz of [-3.15, 3.15]) { bx(g, MT.pietra, 11.2, 2.6, 2.0, 0, -1.35, pz); for (const s of [-1, 1]) bx(g, MT.pietra, 1.42, 2.6, 1.42, s * 5.6, -1.35, pz, Math.PI / 4); }
  for (const s of [-1, 1]) {
    bx(g, MT.pietra, 0.3, 1.0, half * 2, s * 5.72, -0.2, 0);
    for (const [c, chord] of [[0, 4.3], [-6.45, 4.7], [6.45, 4.7]]) { const rise = 1.1, Rr = (chord * chord / 4 + rise * rise) / (2 * rise), arc = 2 * Math.asin(chord / 2 / Rr); mesh(g, new T.TorusGeometry(Rr, 0.28, 6, 18, arc), MT.trav, s * 5.75, -0.55 - Rr, c, 0, Math.PI / 2, Math.PI / 2 - arc / 2); }
  }
  // goldsmiths' shops, with their back rooms hanging over the river on brackets
  let k = 0;
  for (const side of [-1, 1]) for (let z = -half + 0.95; z < half - 0.5; z += 1.9) {
    if (Math.abs(z) < 1.9) continue; k++;
    const h = 3.3 + ((k * 37) % 10) / 9, m = MT.stucco[k % 6], x = side * 4.08;
    bx(g, m, 3.0, h, 1.84, x, top + h / 2, z); bx(g, MT.roof, 3.4, 0.16, 2.0, x, top + h + 0.08, z);
    bx(g, MT.woodD, 0.08, 1.9, 1.3, side * 2.55, top + 1.35, z); bx(g, MT.gold, 0.06, 0.22, 1.1, side * 2.53, top + 2.55, z);
    bx(g, MT.dark, 0.1, 0.62, 0.5, side * 5.6, top + h - 0.9, z); if (!shut(g, side * 5.64, top + h - 0.9, z, side * Math.PI / 2, 0.5, 0.64)) for (const q of [-1, 1]) bx(g, MT.shutter, 0.08, 0.66, 0.24, side * 5.62, top + h - 0.9, z + q * 0.38);
    if (k % 3 !== 0) { bx(g, m, 1.15, 1.35, 1.6, side * 6.15, top + h - 1.1, z); bx(g, MT.roof, 1.3, 0.12, 1.75, side * 6.2, top + h - 0.38, z); for (const q of [-0.6, 0.6]) { const b = bx(g, MT.woodD, 0.14, 1.3, 0.14, side * 6.05, top + h - 2.25, z + q); b.rotation.z = side * 0.55; } }
  }
  // the Vasari Corridor along the top of the east shops, on arches over the terrace
  bx(g, MT.ochre, 2.7, 1.8, half * 2, 4.05, 5.8, 0); gable(g, MT.roof, 3.0, 0.8, half * 2, 4.05, 6.7, 0, 0);
  for (let z = -half + 0.6; z < half; z += 1.2) for (const x of [5.42, 2.68]) bx(g, MT.dark, 0.08, 0.5, 0.46, x, 5.85, z);
  for (const pz of [-1.6, 1.6]) bx(g, MT.ochre, 0.5, 4.6 - top, 0.5, 4.05, top + (4.6 - top) / 2, pz);
  mesh(g, new T.TorusGeometry(1.6, 0.25, 6, 16, Math.PI), MT.ochre, 4.05, 3.5, 0, 0, Math.PI / 2, 0).scale.set(1, 0.7, 1);
  // west terrace with Cellini's bust
  bx(g, MT.trav, 0.3, 0.9, 3.8, -5.55, top + 0.45, 0); cy(g, MT.trav, 0.32, 1.6, -4.4, top + 0.8, 0); sp(g, MT.bronze, 0.3, 0.42, 0.3, -4.4, top + 1.95, 0); bx(g, MT.bronze, 0.4, 0.4, 0.7, -4.4, top + 1.6, 0);
  // Torre dei Mannelli at the south end
  const ty = Math.max(0, tNatural(172.3, zc + 10.3)); tower(g, MT.pietra, 3, 3, 8.5, 4.3, ty, 10.3, { crown: 1 });
  bake(g, { occ: true }); foot(161, zc - 9, 176, zc + 12);
}

/* 2 · Santa Maria del Fiore: the dome, Giotto's bell tower and the Baptistery */
function duomo(H) {
  pave([[171, 31], [199, 31], [199, 58], [171, 58]], MT.paving, 0.07); pave([[180, 17], [194, 17], [194, 31], [180, 31]], MT.paving, 0.071);
  const g = G();
  bx(g, MT.poly, 12.6, 9.6, 8, 180.2, 4.8, 45); for (const s of [-1, 1]) { bx(g, MT.poly, 12.6, 6.2, 1.9, 180.2, 3.1, 45 + s * 4.95); const r = bx(g, MT.roof, 12.8, 0.18, 2.4, 180.2, 6.6, 45 + s * 4.8); r.rotation.x = s * 0.32; }
  gable(g, MT.roof, 8.6, 2.6, 12.8, 180.2, 9.6, 45, Math.PI / 2);
  for (let x = 175.6; x < 186; x += 2.1) for (const s of [-1, 1]) bx(g, MT.dark, 0.6, 2.4, 0.1, x, 7.4, 45 + s * 4.02);
  // facade
  bx(g, MT.poly, 1.0, 12.2, 11.8, 173.5, 6.1, 45); gable(g, MT.poly, 7.2, 3.4, 1.0, 173.5, 12.2, 45, Math.PI / 2);
  for (const z of [39.4, 50.6, 42.8, 47.2]) { cy(g, MT.marble, 0.32, 13.4, 173.1, 6.7, z, UC8); mesh(g, new T.ConeGeometry(0.36, 1.6, 8), MT.marble, 173.1, 14.2, z); }
  const rose = G(172.95, 8.8, 45, Math.PI / 2, g); mesh(rose, new T.CylinderGeometry(1.45, 1.45, 0.2, 28), MT.dark, 0, 0, 0, Math.PI / 2); mesh(rose, new T.TorusGeometry(1.5, 0.2, 8, 28), MT.marble, 0, 0, -0.08);
  for (let k = 0; k < 12; k++) { const sp_ = bx(rose, MT.gold, 0.08, 2.8, 0.06, 0, 0, -0.12); sp_.rotation.z = k * Math.PI / 12; }
  for (const [z, w] of [[41.2, 1.6], [45, 2.1], [48.8, 1.6]]) { bx(g, MT.dark, 0.16, 3.4, w, 172.95, 1.7, z); mesh(g, new T.TorusGeometry(w / 2 + 0.15, 0.16, 6, 14, Math.PI), MT.marble, 172.92, 3.4, z, 0, Math.PI / 2, 0); gable(g, MT.poly, w + 0.8, 1.2, 0.2, 172.9, 3.9, z, Math.PI / 2); }
  // crossing, tribunes, drum and Brunelleschi's dome
  const cx = 192, cz = 45;
  cy(g, MT.poly, 6.3, 11, cx, 5.5, cz, UC8);
  for (const [dx, dz] of [[0, -1], [0, 1], [1, 0]]) { const tx = cx + dx * 6.4, tz = cz + dz * 6.4; cy(g, MT.poly, 3.3, 8, tx, 4, tz, UC8); mesh(g, new T.SphereGeometry(3.3, 24, 10, 0, 6.3, 0, Math.PI / 2), MT.dome, tx, 8, tz).scale.y = 0.8; cy(g, MT.marble, 0.4, 1.0, tx, 10.9, tz, UC8); }
  cy(g, MT.poly, 5.75, 4.6, cx, 13.3, cz, UC8); cy(g, MT.marble, 5.95, 0.35, cx, 11.1, cz, UC8); cy(g, MT.marble, 5.95, 0.35, cx, 15.5, cz, UC8);
  for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4, r = 5.75 * Math.cos(Math.PI / 8) + 0.06, o = G(cx + Math.sin(a) * r, 13.5, cz + Math.cos(a) * r, a, g); mesh(o, new T.CylinderGeometry(0.75, 0.75, 0.14, 20), MT.dark, 0, 0, 0, Math.PI / 2); mesh(o, new T.TorusGeometry(0.8, 0.12, 6, 20), MT.marble, 0, 0, 0.05); }
  const prof = []; for (let i = 0; i <= 16; i++) { const t = i / 16; prof.push([0.95 + 4.6 * Math.pow(Math.max(0, 1 - Math.pow(t, 1.7)), 0.6), 10.2 * t]); }
  mesh(g, lathe(prof, 8), MT.dome, cx, 15.6, cz);
  for (let k = 0; k < 8; k++) { const ph = k * Math.PI / 4, pts = prof.map(([r, y]) => new T.Vector3(cx + Math.sin(ph) * (r + 0.1), 15.6 + y, cz + Math.cos(ph) * (r + 0.1))); mesh(g, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 28, 0.24, 6), MT.marble); }
  mesh(g, new T.TorusGeometry(5.6, 0.28, 6, 8), MT.marble, cx, 15.7, cz, Math.PI / 2, 0, Math.PI / 8);
  cy(g, MT.marble, 1.05, 2.4, cx, 27.0, cz, UC8); ringOf(8, 1.15, (x, z) => cy(g, MT.marble, 0.12, 2.4, cx + x, 27.0, cz + z, UC8));
  mesh(g, new T.ConeGeometry(0.85, 2.4, 8), MT.marble, cx, 29.4, cz); sp(g, MT.gold, 0.38, 0.38, 0.38, cx, 30.9, cz); bx(g, MT.gold, 0.08, 0.9, 0.08, cx, 31.6, cz); bx(g, MT.gold, 0.5, 0.08, 0.08, cx, 31.7, cz);
  // Giotto's campanile, by the tee
  const gx = 145, gz = 47.5, gy = Math.max(0, gH(gx, gz));
  bx(g, MT.poly, 3.2, 33, 3.2, gx, gy + 16.5, gz);
  for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) bx(g, MT.marble, 0.42, 33.4, 0.42, gx + s1 * 1.6, gy + 16.7, gz + s2 * 1.6);
  for (const L of [5.5, 10.5, 16.5, 23, 31.6]) bx(g, MT.marble, 3.5, 0.32, 3.5, gx, gy + L, gz);
  for (const [fx, fz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const wx = gx + fx * 1.62, wz = gz + fz * 1.62, W = (w, h, y, o = 0) => bx(g, MT.dark, fz ? w : 0.08, h, fx ? w : 0.08, wx + (fz ? o : 0), gy + y, wz + (fx ? o : 0));
    W(0.5, 2.4, 13.5, -0.5); W(0.5, 2.4, 13.5, 0.5); W(0.5, 3, 19.7, -0.5); W(0.5, 3, 19.7, 0.5); W(0.55, 6.2, 27.2);
    mesh(g, new T.TorusGeometry(0.5, 0.08, 6, 12, Math.PI), MT.marble, wx, gy + 30.3, wz, 0, fx ? Math.PI / 2 : 0, 0);
  }
  bx(g, MT.marble, 3.9, 0.55, 3.9, gx, gy + 33.2, gz); merlons(g, MT.marble, 3.8, gy + 33.5, gx, gz - 1.85, 1, 6, 0.32, 0.5, 0.2); merlons(g, MT.marble, 3.8, gy + 33.5, gx, gz + 1.85, 1, 6, 0.32, 0.5, 0.2);
  merlons(g, MT.marble, 3.8, gy + 33.5, gx - 1.85, gz, 0, 6, 0.32, 0.5, 0.2); merlons(g, MT.marble, 3.8, gy + 33.5, gx + 1.85, gz, 0, 6, 0.32, 0.5, 0.2);
  // the Baptistery and the Gates of Paradise, facing the green
  const bgx = 187, bgz = 24;
  cy(g, MT.poly, 4.3, 7.5, bgx, 3.75, bgz, UC8).rotation.y = Math.PI / 8; cy(g, MT.marble, 4.45, 0.3, bgx, 7.6, bgz, UC8).rotation.y = Math.PI / 8;
  cy(g, MT.poly, 4.05, 1.6, bgx, 8.5, bgz, UC8).rotation.y = Math.PI / 8;
  mesh(g, new T.ConeGeometry(4.45, 2.8, 8), MT.marble, bgx, 10.7, bgz, 0, Math.PI / 8, 0); cy(g, MT.marble, 0.6, 1.4, bgx, 12.6, bgz, UC8); mesh(g, new T.ConeGeometry(0.62, 1.2, 8), MT.marble, bgx, 13.9, bgz); sp(g, MT.gold, 0.25, 0.25, 0.25, bgx, 14.6, bgz);
  const dx = bgx - 4.3 * Math.cos(Math.PI / 8); bx(g, MT.marble, 0.16, 4.3, 2.9, dx - 0.04, 2.15, bgz); bx(g, MT.gold, 0.12, 3.7, 2.3, dx - 0.12, 1.9, bgz);
  for (let r = 0; r < 5; r++) for (const s of [-1, 1]) bx(g, MT.bronze, 0.04, 0.55, 0.85, dx - 0.19, 0.6 + r * 0.7, bgz + s * 0.55);
  // the font in the lane
  const o = H.obs.find(q => q.font), oy = H.h(o.x, o.z); cy(g, MT.marble, o.r, 0.55, o.x, oy + 0.25, o.z, UC8); cy(g, MT.water, o.r - 0.1, 0.05, o.x, oy + 0.5, o.z, UC8); cy(g, MT.marble, 0.14, 0.9, o.x, oy + 0.6, o.z);
  bake(g, { occ: true });
  foot(171, 36, 199, 54); foot(182, 19, 192, 29); foot(143, 45.5, 147, 49.5);
  BLOBS.push([180, 45, 9], [192, 45, 9], [187, 24, 6], [145, 47.5, 3]);
}

/* 3 · Piazza della Signoria */
function signoria(H) {
  pave([[128, 5], [166, 5], [166, 30], [118, 30], [118, 18]], MT.paving, 0.06);
  const g = G();
  const px = 157.5, pz = 21.6;
  bx(g, MT.pietra, 15, 11, 10, px, 5.5, pz); bx(g, MT.pietra, 15.8, 1.6, 10.8, px, 11.8, pz);
  for (let x = -7.4; x <= 7.4; x += 0.82) for (const s of [-1, 1]) bx(g, MT.pietra, 0.3, 0.5, 0.3, px + x, 10.8, pz + s * 5.25);
  merlons(g, MT.pietra, 15.6, 12.6, px, pz - 5.3, 1, 16, 0.5, 0.6, 0.32); merlons(g, MT.pietra, 15.6, 12.6, px, pz + 5.3, 1, 16, 0.5, 0.6, 0.32);
  merlons(g, MT.pietra, 10.4, 12.6, px - 7.7, pz, 0, 11, 0.5, 0.6, 0.32); merlons(g, MT.pietra, 10.4, 12.6, px + 7.7, pz, 0, 11, 0.5, 0.6, 0.32);
  for (const y of [4.6, 8.2]) for (let x = -6; x <= 6; x += 2.4) { bx(g, MT.dark, 1.0, 1.7, 0.1, px + x, y, pz - 5.02); mesh(g, new T.TorusGeometry(0.5, 0.09, 6, 12, Math.PI), MT.travW, px + x, y + 0.85, pz - 5.05); bx(g, MT.travW, 0.1, 1.6, 0.12, px + x, y, pz - 5.06); }
  bx(g, MT.dark, 1.6, 2.6, 0.12, 155.6, 1.3, pz - 5.02); bx(g, MT.travW, 15.1, 0.18, 0.2, px, 6.3, pz - 5.08);
  // Torre di Arnolfo
  const tx = 158.6, tz = 18.1; bx(g, MT.pietra, 2.7, 17, 2.7, tx, 12.8 + 8.5, tz);
  bx(g, MT.pietra, 3.5, 1.5, 3.5, tx, 30.6, tz); for (let k = -1.5; k <= 1.5; k += 0.6) for (const s of [-1, 1]) { bx(g, MT.pietra, 0.26, 0.5, 0.26, tx + k, 29.65, tz + s * 1.62); bx(g, MT.pietra, 0.26, 0.5, 0.26, tx + s * 1.62, 29.65, tz + k); }
  for (let k = 0; k < 5; k++) { const t = (k + 0.5) / 5 - 0.5; for (const s of [-1, 1]) { const m1 = bx(g, MT.pietra, 0.42, 0.65, 0.3, tx + t * 3.3, 31.7, tz + s * 1.65); gable(g, MT.pietra, 0.42, 0.25, 0.3, tx + t * 3.3, 32.02, tz + s * 1.65, 0).scale.y = -1; const m2 = bx(g, MT.pietra, 0.3, 0.65, 0.42, tx + s * 1.65, 31.7, tz + t * 3.3); } }
  for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) bx(g, MT.pietra, 0.42, 2.6, 0.42, tx + s1 * 1.0, 33.4, tz + s2 * 1.0);
  bx(g, MT.pietra, 2.6, 0.45, 2.6, tx, 34.9, tz); cy(g, MT.pietra, 0.75, 1.3, tx, 35.8, tz, UC8); mesh(g, new T.ConeGeometry(0.85, 1.2, 8), MT.lead, tx, 37.0, tz);
  bx(g, MT.iron, 0.05, 2.2, 0.05, tx, 38.6, tz); bx(g, MT.red, 0.04, 0.5, 0.8, tx, 39.2, tz + 0.42);
  mesh(g, new T.CylinderGeometry(0.75, 0.75, 0.08, 24), MT.white, tx, 26.2, tz - 1.39, Math.PI / 2); mesh(g, new T.TorusGeometry(0.78, 0.07, 6, 24), MT.gold, tx, 26.2, tz - 1.43);
  // David by the door: the plinth is the obstacle
  { const o = H.obs.find(q => q.david), y = H.h(o.x, o.z); cy(g, MT.marble, o.r, 1.0, o.x, y + 0.45, o.z, UC8); bx(g, MT.marble, 1.2, 0.2, 1.2, o.x, y + 0.98, o.z); figure(g, MT.marble, 5.2, o.x, y + 1.08, o.z, Math.PI / 2 + 0.3, 1); }
  // Neptune fountain at the corner
  { const o = H.obs.find(q => q.neptune), y = H.h(o.x, o.z); cy(g, MT.marble, o.r + 0.05, 0.6, o.x, y + 0.25, o.z, UC8); cy(g, MT.water, o.r - 0.1, 0.05, o.x, y + 0.5, o.z, UC8);
    cy(g, MT.marble, 0.45, 1.5, o.x, y + 1.2, o.z, UC8); figure(g, MT.marble, 4.6, o.x, y + 1.95, o.z, 0.6, 1);
    ringOf(4, o.r - 0.15, (x, z, a) => { const b = figure(g, MT.bronze, 1.3, o.x + x, y + 0.55, o.z + z, -a); });
    fountains.push({ x: o.x, y: y + 0.4, z: o.z, r: 0.7, h: 0.9, sp: 1.1 }); }
  // Loggia dei Lanzi over the green, with Perseus
  { const L = Gf(H, 1, 0, 0, 0, g), y0 = 0;
    for (const lx of [-6, 6]) for (const lz of [-8.6, -3.6, 3.6, 8.6]) { bx(L, MT.pietra, 0.95, 7.6, 0.95, lx, y0 + 3.8, lz); bx(L, MT.trav, 1.2, 0.4, 1.2, lx, y0 + 7.7, lz); }
    for (const lx of [-6, 6]) { mesh(L, new T.TorusGeometry(3.6, 0.45, 6, 16, Math.PI), MT.pietra, lx, y0 + 7.7, 0, 0, Math.PI / 2, 0); for (const s of [-1, 1]) mesh(L, new T.TorusGeometry(2.5, 0.45, 6, 14, Math.PI), MT.pietra, lx, y0 + 7.7, s * 6.1, 0, Math.PI / 2, 0); }
    for (const lz of [-8.6, 8.6]) mesh(L, new T.TorusGeometry(6, 0.45, 6, 18, Math.PI), MT.pietra, 0, y0 + 5.2, lz).scale.set(1, 0.95, 1);
    bx(L, MT.pietra, 13.4, 1.6, 18.6, 0, y0 + 12.3, 0); bx(L, MT.trav, 13.9, 0.35, 19.1, 0, y0 + 13.2, 0);
    for (let k = -6.5; k <= 6.5; k += 0.65) for (const s of [-1, 1]) cy(L, MT.trav, 0.1, 0.8, k, y0 + 13.75, s * 9.3, UC8);
    bx(L, MT.trav, 13.8, 0.2, 0.3, 0, y0 + 14.2, -9.3); bx(L, MT.trav, 13.8, 0.2, 0.3, 0, y0 + 14.2, 9.3);
    bx(L, MT.marble, 1.1, 2.2, 1.1, -6, y0 + 1.1, -10.4); const per = figure(L, MT.bronze, 4.6, -6, y0 + 2.2, -10.4, Math.PI / 2, 1); sp(per, MT.bronze, 0.28, 0.32, 0.28, 0, 4.6 * 1.18, 0.6);
    for (const s of [-1, 1]) { const li = G(-7.3, y0, s * 3.0, 0, L); bx(li, MT.marble, 1.4, 0.9, 0.9, 0, 0.45, 0); sp(li, MT.marble, 0.9, 0.6, 0.5, 0, 1.25, 0); sp(li, MT.marble, 0.42, 0.42, 0.4, -0.75, 1.55, 0); }
  }
  bake(g, { occ: true }); foot(149.5, 16, 165.5, 27); BLOBS.push([157.5, 21.6, 10]);
}

/* 4 · Il Porcellino and the Mercato Nuovo */
function porcellino(H) {
  pave([[92, 7], [119, 7], [119, 22], [100, 22], [92, 30], [86, 30], [86, 18]], MT.paving, 0.06);
  const g = G();
  for (const x of [103.6, 107.9, 112.2, 116.5]) for (const z of [8.9, 19.1]) { cy(g, MT.pietra, 0.36, 7.6, x, 3.8, z, UC8); bx(g, MT.pietra, 0.9, 0.35, 0.9, x, 7.75, z); }
  for (const z of [8.9, 19.1]) for (const x of [105.75, 110.05, 114.35]) mesh(g, new T.TorusGeometry(2.15, 0.3, 6, 14, Math.PI), MT.pietra, x, 7.75, z);
  for (const x of [103.6, 116.5]) mesh(g, new T.TorusGeometry(5.1, 0.3, 6, 16, Math.PI), MT.pietra, x, 7.75, 14, 0, Math.PI / 2, 0).scale.set(1, 0.5, 1);
  bx(g, MT.pietra, 13.6, 1.4, 11, 110.05, 10.6, 14); hipRoof(g, MT.roof, 14.4, 11.8, 2.6, 110.05, 11.3, 14);
  // stalls (the box obstacles): carts piled with leather bags and straw hats, under striped awnings
  const awn = std({ map: TX.stripeR, roughness: 0.7 });
  H.obs.filter(o => o.stall).forEach((o, i) => {
    const y = H.h(o.x, o.z), s = G(o.x, y, o.z, -o.a, g);
    bx(s, MT.woodD, o.hx * 2, 0.75, o.hz * 2, 0, 0.37, 0);
    for (let k = 0; k < 6; k++) { const u = (k / 5 - 0.5) * (o.hx * 1.6); if (i) { const hat = G(u, 0.8, (k % 2 - 0.5) * 0.4, 0, s); cy(hat, MT.straw, 0.32, 0.04, 0, 0, 0); sp(hat, MT.straw, 0.16, 0.14, 0.16, 0, 0.06, 0); } else bx(s, k % 2 ? MT.woodD : MT.bronze, 0.38, 0.32, 0.3, u, 0.92, (k % 2 - 0.5) * 0.4); }
    for (const q of [-1, 1]) bx(s, MT.woodD, 0.08, 2.6, 0.08, q * o.hx * 0.9, 1.3, Math.sign(o.hz) * 0);
    const a = bx(s, awn, o.hx * 2.2, 0.06, o.hz * 2.6, 0, 2.6, 0); a.rotation.x = 0.12;
  });
  { let n = 0; for (const [x, z, r] of [[88.6, 25.6, 0.4], [87.6, 20.4, -0.3], [118.2, 8.2, 0.2], [118.3, 20.6, -0.5], [101.2, 8.0, 0.9], [96.5, 27.8, 0.1]]) { if (!free(x, z, 1.2, 0.2)) continue; const y = gH(x, z);
      if (n++ === 0) kp(g, 'Prop_Wagon', x, y, z, r + 1.2, 0.8); else { kp(g, 'Prop_Crate', x, y, z, r, 0.5); if (n % 2) kp(g, 'Prop_Crate', x + 0.12, y + 0.53, z - 0.05, r + 0.5, 0.42); } } }
  // the boar, sitting behind the cup with its golden snout over the grate
  { const B = Gf(H, 1, 0, 0, 0, g), m = MT.bronzeG;
    sp(B, m, 1.7, 1.25, 1.05, 1.55, 1.25, 0); sp(B, m, 1.1, 0.9, 1.0, 2.6, 0.9, 0); // body and haunches
    for (const s of [-1, 1]) { sp(B, m, 0.75, 0.5, 0.4, 2.7, 0.45, s * 0.85); cy(B, m, 0.24, 1.7, -0.95, 0.85, s * 0.78); sp(B, m, 0.28, 0.16, 0.3, -1.0, 0.08, s * 0.78); }
    sp(B, m, 0.95, 0.85, 0.85, 0.05, 1.75, 0);
    const sn = mesh(B, new T.CylinderGeometry(0.34, 0.5, 1.15, 14), m, -0.75, 1.42, 0, 0, 0, 1.15); mesh(B, new T.CylinderGeometry(0.35, 0.35, 0.12, 14), MT.gold, -1.3, 1.17, 0, 0, 0, 1.15);
    for (const s of [-1, 1]) { const e = mesh(B, new T.ConeGeometry(0.22, 0.5, 6), m, 0.35, 2.55, s * 0.5); e.rotation.x = s * 0.5; mesh(B, new T.ConeGeometry(0.06, 0.4, 6), MT.white, -0.85, 1.2, s * 0.3, 0, 0, 2.4); sp(B, MT.black, 0.07, 0.07, 0.07, -0.55, 2.0, s * 0.42); }
    const tl = mesh(B, new T.TorusGeometry(0.25, 0.05, 6, 10, Math.PI * 1.5), m, 3.45, 1.3, 0);
    // the bronze grate round the cup
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; bx(B, MT.bronze, 0.26, 0.03, 0.05, Math.cos(a) * 0.38, 0.012, Math.sin(a) * 0.38, -a); }
    mesh(B, new T.RingGeometry(0.5, 0.58, 32).rotateX(-Math.PI / 2), MT.bronze, 0, 0.01, 0);
  }
  bake(g, { occ: true }); foot(102.6, 8, 117.4, 20); BLOBS.push([110, 14, 8]);
}

/* 5 · the Carrara quarry */
function carrara(H) {
  const g = G();
  // stepped white benches south of the lane, cut faces with saw lines
  const tiers = [[38, 84, 25, 38, 2.6], [40, 80, 28.2, 38, 5.6], [44, 76, 31.4, 38, 9.0], [48, 71, 34.6, 38, 13.2]];
  tiers.forEach(([x0, x1, z0, z1, h], t) => { for (let x = x0; x < x1; x += 4) { const w = Math.min(4, x1 - x), hh = h + ((x * 13 + t * 7) % 5) * 0.12; bx(g, MT.cut, w + 0.02, hh, z1 - z0, x + w / 2, hh / 2 - 0.2, (z0 + z1) / 2); } });
  for (let k = 0; k < 16; k++) { const x = 40 + ((k * 37) % 42), t = k % 4, z = tiers[t][2] + 0.9 + ((k * 7) % 3) * 0.5; if (x < tiers[t][0] + 1 || x > tiers[t][1] - 1.5) continue; const b = bx(g, MT.cut, 1.3 + (k % 3) * 0.3, 0.9 + (k % 2) * 0.4, 1.0, x, tiers[t][4] + 0.4, z, (k % 5) * 0.2); }
  for (let k = 0; k < 9; k++) { const x = 45 + k * 4.1, z = 23.9 + (k % 3) * 0.5; if (free(x, z, 1.0, 0.2)) bx(g, MT.cut, 1.2, 0.8 + (k % 3) * 0.3, 0.9, x, gH(x, z) + 0.4, z, k * 0.4); }
  // a derrick crane on the top bench
  { const d = G(60, 13.2, 36.4, 0, g); cy(d, MT.woodD, 0.18, 9, 0, 4.5, 0); const boom = cy(d, MT.woodD, 0.14, 10, -3, 4.2, -2.2); boom.rotation.z = 1.0; boom.rotation.x = 0.5; for (const a of [0, 2.1, 4.2]) { const l = cy(d, MT.iron, 0.03, 10.4, Math.cos(a) * 2.6, 4.6, Math.sin(a) * 2.6); l.rotation.set(Math.sin(a) * 0.27, 0, -Math.cos(a) * 0.27); } bx(d, MT.cut, 1.2, 0.9, 0.9, -5.2, 2.4, -3.4); cy(d, MT.iron, 0.02, 4.2, -5.2, 5, -3.4); }
  // rails and the sliding block
  const m = H.movers[0], F = H.path.frame(m.f), y = H.h(F.x, F.z), ra = G(F.x, y, F.z, -F.a, g);
  for (const s of [-0.42, 0.42]) bx(ra, MT.steel, 0.07, 0.05, 4.6, s, 0.02, 0); for (let k = -2; k <= 2; k++) bx(ra, MT.woodD, 1.1, 0.03, 0.18, 0, 0.01, k * 0.9);
  bake(g, { occ: true });
  const blk = new T.Group(); A.W.add(blk); const bm = add(new T.BoxGeometry(m.hx * 2, 1.0, m.hz * 2), MT.cut, 0, 0.5, 0, 0, { parent: blk }); bm.material = MT.marble;
  add(new T.BoxGeometry(m.hx * 2 + 0.04, 0.05, 0.06), MT.dark, 0, 0.75, 0, 0, { parent: blk });
  moverMeshes.push({ g: blk, m, H, dy: 0 });
  foot(37, 24.5, 85, 38.5);
}

/* 6 · the Leaning Tower and the Cathedral of Pisa */
function pisa(H) {
  const g = G(), F = H.path.frame(1), Rv = [-F.tz, F.tx], tx = H.end[0] + Rv[0] * 7.4, tz = H.end[1] + Rv[1] * 7.4, ty = Math.max(-0.1, gH(tx, tz));
  const tw = G(tx, ty, tz, 0, g); tw.rotation.x = 0.085; tw.rotation.z = -0.03;
  const R0 = 3.0;
  cy(tw, MT.marble, R0, 3.6, 0, 1.8, 0, new T.CylinderGeometry(1, 1, 1, 30)); cy(tw, MT.marble, R0 + 0.2, 0.3, 0, 0.15, 0, new T.CylinderGeometry(1, 1, 1, 30));
  ringOf(15, R0 + 0.02, (x, z, a) => { const o = G(x, 0, z, Math.PI / 2 - a, tw); bx(o, MT.marble, 0.3, 2.9, 0.12, 0, 1.45, 0); mesh(o, new T.TorusGeometry(0.6, 0.08, 5, 10, Math.PI), MT.marble, 0.62, 2.9, 0); });
  for (let L = 0; L < 6; L++) {
    const y0 = 3.6 + L * 3.25;
    cy(tw, MT.marble, R0 - 0.45, 3.25, 0, y0 + 1.62, 0, new T.CylinderGeometry(1, 1, 1, 24));
    cy(tw, MT.marble, R0 + 0.12, 0.28, 0, y0 + 0.14, 0, new T.CylinderGeometry(1, 1, 1, 30));
    ringOf(22, R0 - 0.08, (x, z, a) => { cy(tw, MT.marble, 0.09, 2.35, x, y0 + 1.45, z, UC8); const o = G(x * 1.0, y0 + 2.62, z, Math.PI / 2 - a - Math.PI / 22, tw); mesh(o, new T.TorusGeometry(0.42, 0.07, 4, 8, Math.PI), MT.marble, 0, 0, 0); });
  }
  const yb = 3.6 + 6 * 3.25; cy(tw, MT.marble, R0 + 0.15, 0.3, 0, yb + 0.15, 0, new T.CylinderGeometry(1, 1, 1, 30));
  cy(tw, MT.marble, 2.0, 3.4, 0, yb + 2.0, 0, new T.CylinderGeometry(1, 1, 1, 24)); ringOf(12, 2.05, (x, z, a) => { bx(tw, MT.dark, 0.08, 1.5, 0.5, x, yb + 2.0, z, Math.PI / 2 - a); });
  cy(tw, MT.marble, 2.15, 0.3, 0, yb + 3.8, 0, new T.CylinderGeometry(1, 1, 1, 24));
  // the Cathedral: nave with stacked arcades and an elliptical dome
  const cx = 8.5, z0 = 26, z1 = 52;
  bx(g, MT.bandsL, 7.6, 9.2, z1 - z0, cx, 4.6, (z0 + z1) / 2); for (const s of [-1, 1]) bx(g, MT.bandsL, 2, 6, z1 - z0 - 2, cx + s * 4.7, 3, (z0 + z1) / 2 + 1);
  gable(g, MT.lead, 8.2, 2.4, z1 - z0 + 0.2, cx, 9.2, (z0 + z1) / 2, 0);
  bx(g, MT.bandsL, 16, 8.4, 5, cx, 4.2, 40.5); gable(g, MT.lead, 5.6, 2.0, 16.4, cx, 8.4, 40.5, Math.PI / 2);
  cy(g, MT.marble, 2.6, 2.2, cx, 10.6, 40.5, new T.CylinderGeometry(1, 1, 1, 24), 3.1); sp(g, MT.lead, 2.6, 2.4, 3.1, cx, 11.7, 40.5); sp(g, MT.gold, 0.25, 0.25, 0.25, cx, 14.2, 40.5);
  cy(g, MT.bandsL, 3.8, 9, cx, 4.5, z1, new T.CylinderGeometry(1, 1, 1, 20, 1, false, Math.PI / 2, Math.PI));
  for (let r = 0; r < 4; r++) { const y = 4.9 + r * 1.75; for (let k = 0; k < 9; k++) { const z = 0; const x = cx - 3.4 + k * 0.85; cy(g, MT.marble, 0.07, 1.25, x, y, z0 - 0.15, UC8); mesh(g, new T.TorusGeometry(0.42, 0.06, 4, 8, Math.PI), MT.marble, x + 0.42, y + 0.62, z0 - 0.15); } bx(g, MT.marble, 7.8, 0.15, 0.4, cx, y + 1.08, z0 - 0.15); }
  for (const x of [-2.4, 0, 2.4]) { bx(g, MT.bronze, 1.4, 3.0, 0.12, cx + x, 1.5, z0 - 0.06); mesh(g, new T.TorusGeometry(0.75, 0.12, 6, 12, Math.PI), MT.marble, cx + x, 3.0, z0 - 0.08); }
  gable(g, MT.marble, 7.8, 2.4, 0.4, cx, 12.1, z0 - 0.15, 0); figure(g, MT.marble, 1.6, cx, 14.4, z0 - 0.2, 0);
  // the marble drum in the lane
  { const o = H.obs.find(q => q.drum), y = H.h(o.x, o.z); cy(g, MT.marble, o.r, 0.55, o.x, y + 0.25, o.z, new T.CylinderGeometry(1, 1, 1, 24)); ringOf(12, o.r + 0.01, (x, z, a) => bx(g, MT.marble, 0.05, 0.4, 0.05, o.x + x, y + 0.3, o.z + z)); }
  bake(g, { occ: true }); foot(tx - 3.6, tz - 3.6, tx + 3.6, tz + 3.6); foot(0, 23, 16, 56);
  BLOBS.push([tx + 0.7, tz + 1.4, 5], [cx, 40, 10]);
}

/* 7 · the cypress avenue of Bolgheri */
const CYP = []; // [x, y, z, radius, height]
function cypressAvenue(H) {
  const g = G();
  H.obs.filter(o => o.cyp).forEach((o, k) => { const y = gH(o.x, o.z); cy(g, M.trunk, o.r, 1.4, o.x, y + 0.6, o.z, UC8); CYP.push([o.x, y + 0.9, o.z, 1.2 + ((k * 7) % 5) * 0.05, 15 + ((k * 13) % 7)]); });
  for (const z of [113.5, 116.5, 119.5]) for (const x of [53.8, 58.2]) { const y = gH(x, z); cy(g, M.trunk, 0.34, 1.4, x, y + 0.6, z, UC8); CYP.push([x, y + 0.9, z, 1.2, 16]); }
  // the octagonal chapel of San Guido, at the tee
  const cx = 63.6, cz = 61.2, y = gH(cx, cz);
  cy(g, MT.pink, 2.1, 4.6, cx, y + 2.3, cz, UC8); mesh(g, new T.ConeGeometry(2.4, 1.6, 8), MT.roof, cx, y + 5.4, cz); bx(g, MT.pink, 1.0, 1.6, 0.4, cx, y + 6.3, cz); arch(g, MT.dark, 0.32, 0.06, cx, y + 6.4, cz - 0.21, 0);
  bx(g, MT.cream, 2.6, 0.35, 1.6, cx - 2.2, y + 3.4, cz + 0.2, 0.3); for (const s of [-1, 1]) cy(g, MT.cream, 0.13, 3.2, cx - 2.8, y + 1.6, cz + 0.2 + s * 0.65, UC8); bx(g, MT.dark, 0.1, 2.2, 1.0, cx - 2.02, y + 1.1, cz + 0.2);
  bake(g, { occ: true }); foot(60.8, 58.4, 66.4, 64);
}

/* 8 · Elba: island, causeway rocks, lighthouse, boats */
const boats = [];
function elba(H) {
  const g = G(), [ix, iz] = H.end;
  const sand = new T.Mesh(new T.CircleGeometry(6.2, 40).rotateX(-Math.PI / 2), M.sand); sand.position.set(ix, SEA_Y + 0.14, iz); sand.receiveShadow = true; A.W.add(sand);
  const rl = []; ringOf(26, 6.1, (x, z, a, k) => rl.push([ix + x * (1 + ((k * 7) % 4) * 0.03), SEA_Y + 0.05, iz + z, 0.5 + ((k * 3) % 5) * 0.12, 0.35 + ((k * 5) % 4) * 0.1, 0.5 + ((k * 11) % 5) * 0.1, k]));
  for (let s = 0; s < H.L - 4; s += 1.3) { const P = H.path.at(s); for (const side of [-1, 1]) { const x = P.x - P.tz * side * 1.95, z = P.z + P.tx * side * 1.95; if (seaD(x, z) < 0) rl.push([x, SEA_Y, z, 0.42, 0.4, 0.42, s * 3 + side]); } }
  instanced(rock(1, 1), M.rockB, rl);
  // lighthouse on its rock
  const lx = ix - 7.4, lz = iz - 2.2;
  instanced(rock(1, 1), M.rockB, [[lx, SEA_Y, lz, 2.0, 1.1, 1.8, 0.4], [lx + 1.4, SEA_Y, lz + 1.0, 1.1, 0.7, 1.0, 1.2]]);
  cy(g, MT.white, 0.9, 1.0, lx, 0.8, lz, new T.CylinderGeometry(1.05, 1.0, 1, 16)); cy(g, MT.white, 0.7, 9.0, lx, 5.6, lz, new T.CylinderGeometry(0.62, 0.85, 1, 16));
  bx(g, MT.white, 2.0, 1.8, 1.6, lx + 1.4, 1.6, lz + 0.4); bx(g, MT.roof, 2.2, 0.18, 1.8, lx + 1.4, 2.6, lz + 0.4);
  cy(g, MT.iron, 0.95, 0.15, lx, 10.2, lz); cy(g, MT.lamp, 0.48, 1.0, lx, 10.8, lz); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28; cy(g, MT.iron, 0.04, 1.0, lx + Math.cos(a) * 0.52, 10.8, lz + Math.sin(a) * 0.52); }
  mesh(g, new T.SphereGeometry(0.62, 16, 8, 0, 6.3, 0, Math.PI / 2), MT.red, lx, 11.3, lz);
  bake(g, { occ: true });
  const beam = new T.Group(); beam.position.set(lx, 10.8, lz); A.W.add(beam);
  const bm = new T.Mesh(new T.ConeGeometry(1.4, 14, 16, 1, true), new T.MeshBasicMaterial({ color: '#fff2c4', transparent: true, opacity: 0.12, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending })); bm.rotation.z = Math.PI / 2; bm.position.x = 7; beam.add(bm); spinners.push({ o: beam, ax: 'y', sp: 0.9 });
  // fishing boats on the bay
  for (const [bx_, bz, a, c] of [[10, 106, 0.6, '#2c6fb3'], [30, 77, -0.9, '#c4572e'], [12, 76, 2.1, '#f2efe6']]) { const b = new T.Group(); b.position.set(bx_, SEA_Y, bz); b.rotation.y = a; A.W.add(b);
    const hull = add(new T.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), std({ color: c, roughness: 0.6, side: T.DoubleSide }), 0, 0.25, 0, 0, { parent: b }); hull.scale.set(2.3, 0.75, 0.9);
    add(new T.BoxGeometry(4.2, 0.1, 1.5), M.woodB, 0, 0.22, 0, 0, { parent: b }); add(new T.CylinderGeometry(0.05, 0.05, 2.4, 6), M.woodB, 0.3, 1.4, 0, 0, { parent: b }); boats.push({ b, ph: bx_ }); }
}

/* 9 · the hot springs of Saturnia */
const steam = [];
function saturnia(H) {
  const g = G();
  // the Cascate del Mulino: white travertine basins spilling turquoise water, in the corner of the lot
  for (let k = 0; k < 5; k++) {
    const z = 127 + k * 3.2, h = 2.6 - k * 0.55, x = 9 + (k % 2 ? 1.2 : -0.8);
    for (let j = -1; j <= 1; j++) { const bxx = x + j * 3.8 + (k % 2) * 1.2; if (bxx < 2.5 || bxx > 15.5) continue; const rim = mesh(g, new T.TorusGeometry(1.7, 0.42, 8, 20), MT.travW, bxx, h, z, Math.PI / 2); rim.scale.set(1, 0.8, 1); cy(g, MT.travW, 1.85, h + 0.4, bxx, h / 2 - 0.2, z, new T.CylinderGeometry(1, 1.15, 1, 20)); cy(g, MT.turq, 1.55, 0.06, bxx, h + 0.05, z); steam.push([bxx, h + 0.2, z]); }
  }
  // the old mill
  const mx = 4.5, mz = 128; bx(g, MT.pietra, 4.6, 4.4, 4.0, mx + 2.3, 2.2, mz); hipRoof(g, MT.roof, 5.0, 4.4, 1.4, mx + 2.3, 4.4, mz); bx(g, MT.dark, 0.1, 1.6, 0.9, mx + 4.62, 1.0, mz); windowsOn(g, MT.dark, mz - 1.2, mz + 1.2, 3.1, mx + 4.62, 2, 0.5, 0.6, 'z');
  const wh = G(mx + 4.9, 1.6, mz + 2.6, 0, g); mesh(wh, new T.TorusGeometry(1.2, 0.12, 6, 18), MT.woodD, 0, 0, 0); for (let k = 0; k < 6; k++) bx(wh, MT.woodD, 0.1, 2.4, 0.3, 0, 0, 0).rotation.z = k * Math.PI / 6;
  for (let s = 2; s < H.L - 2; s += 2.6) { const P = H.path.at(s); steam.push([P.x + (s % 3 - 1) * 0.8, H.h(P.x, P.z) + 0.25, P.z]); }
  bake(g, { occ: true }); foot(2, 124.5, 17, 143);
  const tex = TX.cloud; steam.forEach((p, i) => { const s = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, color: '#ffffff' })); s.position.set(p[0], p[1], p[2]); s.scale.set(2.2, 1.2, 1); A.W.add(s); p.push(s, i * 0.37 % 3); });
}

/* 10 · Val d'Orcia: the cypress knoll, Vitaleta chapel, hay bales */
function valdorcia(H) {
  const g = G();
  const kx = 84, kz = 124.5, kn = new T.Mesh(new T.SphereGeometry(1, 24, 10, 0, 6.3, 0, Math.PI / 2), std({ map: TX.grass, color: '#8fa64e', roughness: 1 })); kn.scale.set(4.4, 1.3, 3.6); kn.position.set(kx, gH(kx, kz) - 0.1, kz); kn.receiveShadow = true; kn.castShadow = true; A.W.add(kn);
  ringOf(9, 2.8, (x, z, a, k) => { const y = gH(kx + x, kz + z) + 1.3 * Math.sqrt(Math.max(0, 1 - (x / 4.4) ** 2 - (z / 3.6) ** 2)); CYP.push([kx + x, y - 0.3, kz + z, 1.05, 12 + (k % 3) * 2]); });
  CYP.push([kx, gH(kx, kz) + 1.0, kz, 1.2, 16]);
  // the chapel of the Madonna di Vitaleta, behind the green
  const F = H.path.frame(1), cx = H.end[0] + F.tx * 9, cz = H.end[1] + F.tz * 9, cy0 = gH(cx, cz), ch = G(cx, cy0, cz, -F.a + Math.PI, g);
  bx(ch, MT.travW, 3.6, 5.6, 6.4, 0, 2.8, 0); gable(ch, MT.travW, 3.8, 1.6, 0.4, 2.0, 5.6, 0, Math.PI / 2); gable(ch, MT.roof, 4.0, 1.5, 6.6, 0, 5.6, 0, Math.PI / 2);
  bx(ch, MT.dark, 0.1, 2.4, 1.2, 1.85, 1.2, 0); mesh(ch, new T.TorusGeometry(0.6, 0.1, 6, 12, Math.PI), MT.trav, 1.87, 2.4, 0, 0, Math.PI / 2, 0); mesh(ch, new T.CylinderGeometry(0.4, 0.4, 0.1, 16), MT.dark, 1.87, 4.2, 0, 0, 0, Math.PI / 2);
  bx(ch, MT.travW, 1.4, 8.4, 1.4, -2.0, 4.2, 2.4); bx(ch, MT.dark, 0.5, 0.9, 1.42, -2.0, 7.6, 2.4); bx(ch, MT.dark, 1.42, 0.9, 0.5, -2.0, 7.6, 2.4); hipRoof(ch, MT.roof, 1.7, 1.7, 0.8, -2.0, 8.4, 2.4);
  CYP.push([cx - F.tz * 3.2 - F.tx * 2, cy0, cz + F.tx * 3.2 - F.tz * 2, 1.0, 13], [cx + F.tz * 3.2 - F.tx * 2, cy0, cz - F.tx * 3.2 - F.tz * 2, 1.0, 14]);
  bake(g, { occ: true }); foot(cx - 4.5, cz - 4.5, cx + 4.5, cz + 4.5);
  const bales = []; [[74, 125.5], [92, 127.5], [99, 128.8], [66, 140], [78, 141], [113, 121]].forEach(([x, z], k) => { if (free(x, z, 1.6)) bales.push([x, gH(x, z) + 0.55, z, 0.62, 1.1, 0.62, k * 0.7, 0, Math.PI / 2]); });
  if (bales.length) instanced(new T.CylinderGeometry(1, 1, 1, 18), MT.straw, bales);
}

/* 11 · the towers of San Gimignano */
function sanGimignano(H) {
  const g = G(), m = MT.pietra;
  H.obs.filter(o => o.tower).forEach((o, k) => { const y = H.h(o.x, o.z) - 0.05; tower(g, m, o.hx * 2, o.hz * 2, o.tower, o.x, y, o.z, { ry: -o.a, crown: k % 2, roof: k === 2 ? 1.2 : 0 }); });
  [[113.5, 128, 2.6, 27], [118.8, 126.2, 2.2, 31], [124, 128.6, 2.8, 22], [128.8, 126.4, 2.4, 35], [133, 128.8, 2.2, 25], [117, 131.4, 2.0, 18], [122.5, 124.2, 2.2, 19], [119, 142.1, 1.8, 21], [131.5, 142.2, 2.0, 26]].forEach(([x, z, w, h], k) => {
    const y = gH(x, z) - 0.1; tower(g, m, w, w, h, x, y, z, { crown: k % 3 === 0, roof: k % 3 === 1 ? 1.3 : 0 }); foot(x - w / 2, z - w / 2, x + w / 2, z + w / 2);
    if (k < 7) { const hh = 4 + (k % 3); bx(g, MT.stucco[k % 6], 3.4, hh, 2.6, x + 1.8, y + hh / 2, z + 1.6); gable(g, MT.roof, 3.6, 0.8, 2.8, x + 1.8, y + hh, z + 1.6, 0); }
  });
  // the town gate at the tee
  const gt = Gf(H, 0.04, 0, 0, 0, g);
  for (const s of [-1, 1]) bx(gt, MT.pietra, 2.2, 8.5, 3.2, 0, 4.25, s * 4.0);
  bx(gt, MT.pietra, 2.2, 3.2, 5.0, 0, 7.3, 0); mesh(gt, new T.TorusGeometry(2.45, 0.35, 6, 16, Math.PI), MT.trav, 0, 5.3, 0, 0, Math.PI / 2, 0);
  merlons(gt, MT.pietra, 11, 8.5, 0.9, 0, 0, 12, 0.5, 0.6, 0.35); merlons(gt, MT.pietra, 11, 8.5, -0.9, 0, 0, 12, 0.5, 0.6, 0.35);
  for (const s of [-1, 1]) bx(gt, MT.pietra, 1.0, 4.6, 7.0, 0, 2.3, s * 9.0);
  bake(g, { occ: true }); BLOBS.push([126, 128, 9]);
}

/* 12 · San Galgano: the roofless abbey and the round chapel of Montesiepi */
function sanGalgano(H) {
  const g = G(), nave = Gf(H, 0.283, 0, 0, -0.35, g);
  for (const s of [-1, 1]) {
    bx(nave, MT.brick, 19.6, 4.2, 0.9, 0, 2.1, s * 4.5); bx(nave, MT.trav, 19.6, 0.3, 1.0, 0, 4.3, s * 4.5); bx(nave, MT.brick, 19.6, 3.6, 0.9, 0, 13.2, s * 4.5);
    for (let x = -9.4; x <= 9.4; x += 2.6) { bx(nave, MT.brick, 1.5, 7.2, 0.9, x, 7.6, s * 4.5); bx(nave, MT.trav, 1.7, 0.3, 1.05, x, 11.3, s * 4.5); }
    for (let x = -8.1; x < 9; x += 2.6) gable(nave, MT.brick, 1.1, 1.0, 0.9, x, 10.8, s * 4.5, 0);
    for (let x = -9.6; x <= 9.6; x += 3.2) bx(nave, MT.brick, 0.9, 6 + ((x * 7) % 3), 0.5, x, 3, s * 5.2);
  }
  for (const s of [-1, 1]) bx(nave, MT.brick, 0.9, 16.8, 2.4, -9.8, 8.4, s * 3.4);
  bx(nave, MT.brick, 0.9, 6.8, 4.6, -9.8, 13.4, 0); mesh(nave, new T.TorusGeometry(2.3, 0.4, 6, 16, Math.PI), MT.trav, -9.8, 8.2, 0, 0, Math.PI / 2, 0);
  mesh(nave, new T.TorusGeometry(1.4, 0.3, 6, 24), MT.trav, -10.3, 13.2, 0, 0, Math.PI / 2, 0);
  H.obs.filter(o => o.col).forEach(o => { const y = H.h(o.x, o.z); for (const [dx, dz] of [[0, 0], [0.22, 0], [-0.22, 0], [0, 0.22], [0, -0.22]]) cy(g, MT.trav, dx || dz ? 0.16 : o.r, 10.5, o.x + dx, y + 5.25, o.z + dz, UC8); bx(g, MT.trav, 1.0, 0.6, 1.0, o.x, y + 10.7, o.z); });
  // the low door out of the abbey at the corner
  const dr = Gf(H, 0.62, 0, 0, -0.3, g); for (const s of [-1, 1]) bx(dr, MT.brick, 1.0, 7.4, 3.0, 0, 3.7, s * 4.2); bx(dr, MT.brick, 1.0, 2.8, 5.8, 0, 6.0, 0); mesh(dr, new T.TorusGeometry(2.7, 0.35, 6, 14, Math.PI), MT.trav, 0, 3.6, 0, 0, Math.PI / 2, 0);
  // the rotunda of Montesiepi, with its striped dome
  const rx = 131.4, rz = 95.4, ry = gH(rx, rz);
  cy(g, MT.travW, 3.3, 5.2, rx, ry + 2.6, rz, new T.CylinderGeometry(1, 1, 1, 28)); cy(g, MT.brick, 3.45, 0.4, rx, ry + 5.2, rz, new T.CylinderGeometry(1, 1, 1, 28));
  mesh(g, new T.SphereGeometry(3.35, 28, 12, 0, 6.3, 0, Math.PI / 2), MT.bands, rx, ry + 5.3, rz); cy(g, MT.travW, 0.55, 1.2, rx, ry + 9.1, rz, UC8); mesh(g, new T.ConeGeometry(0.65, 0.9, 8), MT.roof, rx, ry + 10.1, rz);
  const dir = Math.atan2(H.end[1] - rz, H.end[0] - rx), pr = G(rx + Math.cos(dir) * 3.3, ry, rz + Math.sin(dir) * 3.3, -dir, g); bx(pr, MT.travW, 1.6, 3.4, 2.4, 0.5, 1.7, 0); gable(pr, MT.roof, 2.6, 0.8, 1.8, 0.5, 3.4, 0, Math.PI / 2); bx(pr, MT.dark, 0.1, 2.0, 1.0, 1.32, 1.0, 0);
  // the sword in the stone
  { const o = H.obs.find(q => q.sword), y = H.h(o.x, o.z), s = G(o.x, y, o.z, 0.4, g); const rk = mesh(s, jitter(new T.IcosahedronGeometry(o.r + 0.02, 1), 0.08, 4), M.rockB, 0, 0.12, 0); rk.scale.y = 0.8;
    bx(s, MT.steel, 0.05, 0.9, 0.12, 0, 0.75, 0); bx(s, MT.steel, 0.07, 0.07, 0.6, 0, 1.22, 0); bx(s, MT.woodD, 0.07, 0.3, 0.07, 0, 1.4, 0); sp(s, MT.gold, 0.06, 0.06, 0.06, 0, 1.58, 0); }
  bake(g, { occ: true }); foot(rx - 3.6, rz - 3.6, rx + 3.6, rz + 3.6);
}

/* 13 · the striped cathedral of Siena: the Facciatone, the façade, the dome and the campanile */
function duomoSiena(H) {
  const g = G();
  { const f = Gf(H, 0.07, 0, 0, 0, g), y0 = -1.3; // the Facciatone: a giant wall with an empty arch, over the tee
    for (const s of [-1, 1]) bx(f, MT.brick, 1.3, 25, 4.8, 0, y0 + 12.5, s * 5.3);
    bx(f, MT.brick, 1.3, 14.6, 5.8, 0, y0 + 17.7, 0); mesh(f, new T.TorusGeometry(2.9, 0.5, 6, 16, Math.PI), MT.travW, 0, y0 + 10.2, 0, 0, Math.PI / 2, 0);
    for (const s of [-1, 1]) { bx(f, MT.dark, 1.32, 6.4, 1.6, 0, y0 + 15, s * 5.0); mesh(f, new T.TorusGeometry(0.8, 0.18, 6, 12, Math.PI), MT.travW, 0, y0 + 18.2, s * 5.0, 0, Math.PI / 2, 0); }
    bx(f, MT.travW, 1.6, 0.4, 16, 0, y0 + 25.2, 0); for (let z = -7.6; z <= 7.6; z += 0.6) cy(f, MT.iron, 0.03, 0.9, 0.6, y0 + 25.8, z, UC8);
  }
  { const F = Gf(H, 0.66, 0, 0, 0, g), y0 = 0; // the façade with three portals
    for (const [z0, z1] of [[-5.2, -0.6], [0.6, 5.2]]) bx(F, MT.marble, 0.9, 10.5, z1 - z0, 0, y0 + 5.25, (z0 + z1) / 2);
    bx(F, MT.marble, 0.9, 6.6, 1.2, 0, y0 + 7.2, 0); mesh(F, new T.TorusGeometry(0.75, 0.18, 6, 12, Math.PI), MT.pink, -0.47, y0 + 3.8, 0, 0, Math.PI / 2, 0);
    for (const s of [-1, 1]) { bx(F, MT.bronze, 0.12, 3.6, 1.2, -0.46, y0 + 1.8, s * 2.6); mesh(F, new T.TorusGeometry(0.75, 0.18, 6, 12, Math.PI), MT.pink, -0.47, y0 + 3.8, s * 2.6, 0, Math.PI / 2, 0); gable(F, MT.pink, 2.0, 1.6, 0.3, -0.5, y0 + 4.4, s * 2.6, Math.PI / 2); bx(F, MT.bronze, 0.06, 3.4, 0.5, -0.9, y0 + 1.7, s * 0.85); }
    gable(F, MT.pink, 2.0, 1.6, 0.3, -0.5, y0 + 4.4, 0, Math.PI / 2);
    for (const z of [-5.0, -2.6, 2.6, 5.0]) { cy(F, MT.bands, 0.22, 10.6, -0.55, y0 + 5.3, z, UC8); mesh(F, new T.ConeGeometry(0.3, 1.8, 8), MT.marble, -0.55, y0 + 11.6, z); }
    bx(F, MT.marble, 0.8, 9, 7.6, 0.1, y0 + 15, 0); gable(F, MT.marble, 7.6, 4.4, 0.8, 0.1, y0 + 19.5, 0, Math.PI / 2);
    for (const s of [-1, 1]) { gable(F, MT.marble, 3.0, 4.8, 0.8, 0.1, y0 + 10.5, s * 3.8, Math.PI / 2); gable(F, MT.gold, 2.0, 3.2, 0.1, -0.35, y0 + 11.0, s * 3.8, Math.PI / 2); }
    gable(F, MT.gold, 4.6, 3.2, 0.1, -0.35, y0 + 19.8, 0, Math.PI / 2); bx(F, MT.gold, 0.1, 2.6, 2.8, -0.35, y0 + 11.8, 0);
    const rw = G(-0.35, y0 + 15.4, 0, Math.PI / 2, F); mesh(rw, new T.CylinderGeometry(1.8, 1.8, 0.15, 28), MT.dark, 0, 0, 0, Math.PI / 2); mesh(rw, new T.TorusGeometry(1.9, 0.24, 8, 28), MT.pink, 0, 0, -0.05); for (let k = 0; k < 16; k++) { const b = bx(rw, MT.marble, 0.07, 3.6, 0.05, 0, 0, -0.1); b.rotation.z = k * Math.PI / 16; }
    for (let z = -4.4; z <= 4.4; z += 1.1) figure(F, MT.marble, 1.0, -0.15, y0 + 10.6, z, Math.PI);
    for (const s of [-1, 1]) bx(F, MT.bands, 9.5, 13, 0.8, 4.9, y0 + 6.5, s * 5.2);
  }
  // the dome on its hexagonal drum, and the striped campanile
  const dx = 103, dz = 81.6, dy = gH(dx, dz);
  cy(g, MT.bands, 3.6, 6, dx, dy + 3, dz, new T.CylinderGeometry(1, 1, 1, 6)); cy(g, MT.marble, 3.75, 0.35, dx, dy + 6.1, dz, new T.CylinderGeometry(1, 1, 1, 6));
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + Math.PI / 6, o = G(dx + Math.sin(a) * 3.15, dy + 4.6, dz + Math.cos(a) * 3.15, a, g); bx(o, MT.dark, 0.7, 1.5, 0.1, 0, 0, 0); }
  sp(g, MT.lead, 3.3, 3.0, 3.3, dx, dy + 6.2, dz); cy(g, MT.marble, 0.5, 1.4, dx, dy + 9.8, dz, UC8); sp(g, MT.gold, 0.32, 0.32, 0.32, dx, dy + 10.8, dz);
  const cx = 116.2, cz = 87.8, cy0 = gH(cx, cz);
  bx(g, MT.bands, 2.7, 27, 2.7, cx, cy0 + 13.5, cz);
  for (let L = 1; L <= 6; L++) { const y = cy0 + 3 + L * 3.4; bx(g, MT.marble, 2.9, 0.18, 2.9, cx, y + 1.3, cz); for (const [fx, fz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let k = 0; k < L; k++) { const o = (k - (L - 1) / 2) * (2.0 / Math.max(L, 1)); bx(g, MT.dark, fz ? 0.22 : 0.06, 1.4, fx ? 0.22 : 0.06, cx + fx * 1.37 + (fz ? o : 0), y, cz + fz * 1.37 + (fx ? o : 0)); } }
  mesh(g, new T.ConeGeometry(1.95, 4.2, 4), MT.lead, cx, cy0 + 29.1, cz, 0, Math.PI / 4, 0); for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) mesh(g, new T.ConeGeometry(0.28, 1.6, 6), MT.marble, cx + s1 * 1.25, cy0 + 27.8, cz + s2 * 1.25);
  bake(g, { occ: true }); foot(dx - 3.8, dz - 3.8, dx + 3.8, dz + 3.8); foot(cx - 1.5, cz - 1.5, cx + 1.5, cz + 1.5);
}

/* 14 · the Campo: Palazzo Pubblico, Torre del Mangia, Fonte Gaia, the ring of palazzi and the Palio horses */
function campo(H) {
  const g = G(), P0 = S.CAMPO, y0 = Math.max(gH(80, 76), 2.2);
  const px0 = 77.6, px1 = 87.3, pz0 = 63.6, pz1 = 88.6, xm = (px0 + px1) / 2;
  bx(g, MT.trav, px1 - px0, 5, pz1 - pz0, xm, y0 + 2.5 - 1, (pz0 + pz1) / 2); bx(g, MT.brick, px1 - px0, 10, pz1 - pz0, xm, y0 + 9 - 1, (pz0 + pz1) / 2); bx(g, MT.brick, px1 - px0 - 0.6, 4.2, 9, xm - 0.3, y0 + 16.1 - 1, 76);
  for (const [z0, z1, top] of [[pz0, pz1, y0 + 13], [71.5, 80.5, y0 + 17.2]]) for (let z = z0 + 0.4; z < z1; z += 0.95) bx(g, MT.brick, 0.6, 0.7, 0.45, px1 + 0.05, top + 0.35, z);
  for (let z = pz0 + 1.6; z < pz1 - 1; z += 2.45) { bx(g, MT.dark, 0.1, 2.4, 1.0, px1 + 0.02, y0 + 1.4, z); mesh(g, new T.TorusGeometry(0.5, 0.1, 6, 12, Math.PI), MT.travW, px1 + 0.05, y0 + 2.6, z, 0, Math.PI / 2, 0);
    for (const y of [y0 + 6.5, y0 + 10.2]) { bx(g, MT.travW, 0.12, 1.9, 1.5, px1 + 0.04, y, z); for (const q of [-0.42, 0, 0.42]) bx(g, MT.dark, 0.12, 1.3, 0.3, px1 + 0.09, y - 0.1, z + q); mesh(g, new T.TorusGeometry(0.75, 0.1, 6, 12, Math.PI), MT.travW, px1 + 0.08, y + 0.75, z, 0, Math.PI / 2, 0); } }
  for (const [z, c] of [[70, MT.black], [82, MT.black]]) { bx(g, MT.white, 0.1, 1.2, 0.9, px1 + 0.1, y0 + 14.4, z); bx(g, c, 0.11, 0.6, 0.9, px1 + 0.11, y0 + 14.7, z); }
  // the other three faces: gothic trifore, travertine string courses and battlements, so the palazzo reads from every hole
  { const face = (ax, at, sg, u0, u1) => { const P = (u, y, d, w, h, t) => ax === 'x' ? bx(g, MT.travW, t, h, w, at + sg * d, y, u) : bx(g, MT.travW, w, h, t, u, y, at + sg * d), Pd = (u, y, d, w, h) => ax === 'x' ? bx(g, MT.dark, 0.12, h, w, at + sg * d, y, u) : bx(g, MT.dark, w, h, 0.12, u, y, at + sg * d);
      for (const y of [y0 + 3.9, y0 + 12.4]) P((u0 + u1) / 2, y, 0.06, u1 - u0 + 0.12, 0.26, 0.16);
      for (let u = u0 + 1.6; u < u1 - 1; u += 2.45) for (const y of [y0 + 6.5, y0 + 10.2]) { P(u, y, 0.04, 1.5, 1.9, 0.12); for (const q of [-0.42, 0, 0.42]) Pd(u + q, y - 0.1, 0.09, 0.3, 1.3);
        mesh(g, new T.TorusGeometry(0.75, 0.1, 6, 12, Math.PI), MT.travW, ax === 'x' ? at + sg * 0.08 : u, y + 0.75, ax === 'x' ? u : at + sg * 0.08, 0, ax === 'x' ? Math.PI / 2 : 0, 0); }
      for (let u = u0 + 0.4; u < u1; u += 0.95) ax === 'x' ? bx(g, MT.brick, 0.6, 0.7, 0.45, at + sg * 0.05, y0 + 13.35, u) : bx(g, MT.brick, 0.45, 0.7, 0.6, u, y0 + 13.35, at + sg * 0.05); };
    face('x', px0, -1, pz0, pz1); face('z', pz0, -1, px0, px1); face('z', pz1, 1, px0, px1); }
  // Torre del Mangia: the tallest thing in the park
  const tx = 82.6, tz = 64.4; bx(g, MT.brick, 2.7, 42, 2.7, tx, y0 + 21, tz);
  for (let k = 0; k < 9; k++) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const y = y0 + 8 + k * 3.8 + (dx ? 0 : 1.9); if (dx) bx(g, MT.dark, 0.08, 0.9, 0.3, tx + dx * 1.37, y, tz); else bx(g, MT.dark, 0.3, 0.9, 0.08, tx, y, tz + dz * 1.37); }
  for (const y of [y0 + 10, y0 + 26]) bx(g, MT.travW, 2.86, 0.24, 2.86, tx, y, tz); for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) bx(g, MT.travW, 0.34, 6, 0.34, tx + dx * 1.26, y0 + 3, tz + dz * 1.26); // string courses and a stone footing
  bx(g, MT.travW, 3.7, 1.6, 3.7, tx, y0 + 42.8, tz); for (let k = -1.6; k <= 1.6; k += 0.53) for (const s of [-1, 1]) { bx(g, MT.travW, 0.24, 0.6, 0.24, tx + k, y0 + 41.75, tz + s * 1.72); bx(g, MT.travW, 0.24, 0.6, 0.24, tx + s * 1.72, y0 + 41.75, tz + k); }
  merlons(g, MT.travW, 3.6, y0 + 43.6, tx, tz - 1.75, 1, 5, 0.42, 0.55, 0.25); merlons(g, MT.travW, 3.6, y0 + 43.6, tx, tz + 1.75, 1, 5, 0.42, 0.55, 0.25); merlons(g, MT.travW, 3.6, y0 + 43.6, tx - 1.75, tz, 0, 5, 0.42, 0.55, 0.25); merlons(g, MT.travW, 3.6, y0 + 43.6, tx + 1.75, tz, 0, 5, 0.42, 0.55, 0.25);
  for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) bx(g, MT.travW, 0.4, 3.6, 0.4, tx + s1 * 0.95, y0 + 45.4, tz + s2 * 0.95);
  for (const r of [0, Math.PI / 2]) mesh(g, new T.TorusGeometry(0.75, 0.16, 6, 12, Math.PI), MT.travW, tx, y0 + 46.4, tz, 0, r, 0);
  bx(g, MT.travW, 2.4, 0.4, 2.4, tx, y0 + 47.4, tz); cy(g, MT.travW, 0.75, 1.8, tx, y0 + 48.5, tz, UC8); mesh(g, new T.ConeGeometry(0.9, 1.6, 8), MT.lead, tx, y0 + 50.2, tz); bx(g, MT.iron, 0.05, 1.6, 0.05, tx, y0 + 51.6, tz);
  mesh(g, new T.CylinderGeometry(0.85, 0.85, 0.1, 24), MT.white, tx + 1.4, y0 + 36, tz, 0, 0, Math.PI / 2);
  // the chapel at the foot of the tower
  for (const z of [64.4, 66.8]) for (const x of [85.4, 87.4]) cy(g, MT.marble, 0.18, 3.8, x, y0 + 1.9 - 0.6, z, UC8); bx(g, MT.marble, 2.6, 0.6, 3.0, 86.4, y0 + 1.7 + 0.6, 65.6);
  // Fonte Gaia at the top of the slope
  { const fx = 99.6, fz = 76, fy = gH(fx, fz); bx(g, MT.marble, 0.5, 2.8, 5.4, fx + 0.9, fy + 1.4, fz); for (const s of [-1, 1]) bx(g, MT.marble, 1.9, 1.6, 0.4, fx, fy + 0.8, fz + s * 2.5); bx(g, MT.marble, 1.6, 0.4, 4.6, fx, fy + 0.2, fz);
    cy(g, MT.water, 0.75, 0.05, fx, fy + 0.45, fz, null, 2.2); for (let k = -2; k <= 2; k++) { bx(g, MT.dark, 0.1, 1.2, 0.6, fx + 0.62, fy + 1.6, fz + k * 1.0); figure(g, MT.marble, 0.9, fx + 0.5, fy + 1.0, fz + k * 1.0, Math.PI); }
    fountains.push({ x: fx - 0.2, y: fy + 0.2, z: fz, r: 0.4, h: 0.5, sp: 1.3 }); foot(fx - 1, fz - 3, fx + 1.3, fz + 3); }
  // the curved row of palazzi round the Campo, leaving a street for the lane
  let k = 0; for (let a = -82; a <= 84; a += 7.5) { if (a > 42 && a < 74) continue; k++; const r = 13.6 + (k % 2) * 0.6, ar = a * Math.PI / 180, x = P0.x + Math.cos(ar) * r, z = P0.z + Math.sin(ar) * r, y = gH(x, z) - 0.2, h = 8 + ((k * 7) % 5); const b = G(x, y, z, -ar, g);
    bx(b, MT.stucco[k % 6], 3.4, h, 2.1 * r / 13.6 + 0.35, 0, h / 2, 0); hipRoof(b, MT.roof, 3.8, 2.6, 1.0, 0, h, 0); for (let fl = 1; fl < h / 2.6; fl++) for (const q of [-0.5, 0.5]) { bx(b, MT.dark, 0.1, 0.9, 0.42, -1.72, fl * 2.6 + 0.4, q); if (!shut(b, -1.72, fl * 2.6 + 0.4, q, -Math.PI / 2, 0.44, 0.92)) bx(b, MT.shutter, 0.1, 0.95, 0.2, -1.74, fl * 2.6 + 0.4, q + 0.33 * Math.sign(q)); } bx(b, MT.dark, 0.1, 1.8, 0.9, -1.72, 0.9, 0); foot(x - 1.7, z - 1.7, x + 1.7, z + 1.7); }
  bake(g, { occ: true }); foot(px0, pz0, px1, pz1); foot(81, 63, 88, 68);
  // the bell of the Mangia swings for an ace
  const bell = new T.Group(); bell.position.set(tx, y0 + 46.2, tz); A.W.add(bell); add(new T.CylinderGeometry(0.35, 0.75, 1.0, 18, 1, true), MT.bronze, 0, -0.5, 0, 0, { parent: bell }); bells.push(bell);
  // the Palio horses
  const cols = [['#2f7d3a', '#ffffff', '#c8102e'], ['#7a1f2b', '#f2efe6', '#2a5fa8'], ['#1a1a1a', '#f2efe6', '#e07a1f']];
  H.movers.forEach((m, i) => { const hg = new T.Group(); A.W.add(hg); const c = cols[i % 3], body = std({ color: ['#6b4026', '#3a2516', '#d9cfbf'][i % 3], roughness: 0.6 }), silk = std({ color: c[0], roughness: 0.6 });
    const bdy = add(new T.SphereGeometry(1, 14, 10), body, 0, 0.62, 0, 0, { parent: hg }); bdy.scale.set(0.52, 0.24, 0.2);
    const nk = add(new T.CylinderGeometry(0.09, 0.13, 0.5, 8), body, 0.5, 0.86, 0, 0, { parent: hg }); nk.rotation.z = -0.7; const hd = add(new T.BoxGeometry(0.34, 0.14, 0.13), body, 0.72, 1.06, 0, 0, { parent: hg }); hd.rotation.z = -0.4;
    for (const [lx, lz] of [[-0.32, -0.1], [-0.32, 0.1], [0.32, -0.1], [0.32, 0.1]]) add(new T.CylinderGeometry(0.04, 0.035, 0.5, 6), body, lx, 0.25, lz, 0, { parent: hg });
    add(new T.BoxGeometry(0.4, 0.04, 0.42), silk, 0, 0.86, 0, 0, { parent: hg }); const tl = add(new T.CylinderGeometry(0.02, 0.06, 0.4, 6), std({ color: '#1a120c' }), -0.58, 0.6, 0, 0, { parent: hg }); tl.rotation.z = 0.8;
    const jk = add(new T.CylinderGeometry(0.08, 0.1, 0.32, 8), silk, 0.05, 1.04, 0, 0, { parent: hg }); add(new T.SphereGeometry(0.08, 10, 8), std({ color: c[1] }), 0.05, 1.26, 0, 0, { parent: hg });
    moverMeshes.push({ g: hg, m, H, dy: 0, face: 0, horse: 1 }); });
}

/* 15 · the contrada streets: houses, flags, fountains and the she-wolf */
const banners = [];
function contrade(H) {
  const g = G(); let k = 0;
  const colors = [['#2f7d3a', '#c8102e'], ['#1f4fa0', '#f2c230'], ['#7a1f2b', '#f2efe6'], ['#e07a1f', '#1a1a1a'], ['#2a7fc4', '#ffffff'], ['#5a2a7a', '#f2c230']];
  for (let s = 2.4; s < H.L - 5.4; s += 2.5) for (const side of [-1, 1]) {
    k++; const F = H.path.frame(s / H.L), off = H.w / 2 + 0.36 + 0.25 + 1.4, x = F.x - F.tz * off * side, z = F.z + F.tx * off * side;
    if (inFoot(x, z, 0.6) || laneNear(x, z, 1.5)) continue;
    const h = 8 + ((k * 7) % 6), y = Math.min(gH(x, z), H.h(F.x, F.z)) - 0.25, b = G(x, y, z, -F.a, g), m = k % 3 ? MT.stucco[k % 6] : MT.brick;
    bx(b, m, 2.45, h, 2.8, 0, h / 2, 0); gable(b, MT.roof, 3.1, 0.9, 2.6, 0, h, 0, Math.PI / 2);
    const fr = side > 0 ? Math.PI : 0;
    for (let fl = 1; fl < h / 2.5; fl++) { bx(b, MT.dark, 0.6, 0.85, 0.1, 0, fl * 2.5 + 0.5, -side * 1.41); if (!shut(b, 0, fl * 2.5 + 0.5, -side * 1.4, fr, 0.62, 0.88)) for (const q of [-1, 1]) bx(b, MT.shutter, 0.24, 0.9, 0.1, q * 0.44, fl * 2.5 + 0.5, -side * 1.43); }
    // kit dressing: a stone balcony on the first floor, a chimney, ivy down a corner
    if (k % 4 === 1 && kitOK('Balcony_Simple_Straight')) { const bl = G(0, 2.48, -side * 1.4, fr, b); bx(bl, MT.travW, 1.4, 0.12, 0.55, 0, 0, 0.27); kp(bl, 'Balcony_Simple_Straight', 0, 0.06, 0.5 - 0.62, 0, 0.66, 0.8, 0.62, { all: MT.travW }); }
    if (k % 2 === 0) kp(b, 'Prop_Chimney', ((k * 13) % 3 - 1) * 0.55, h + 0.15, side * 0.6, 0, 0.32, 0.36, 0.32, { MI_Brick: m });
    if (k % 5 === 2 && MT.kVine) kp(b, 'Prop_Vine2', 0.85 * (k % 2 ? 1 : -1), 3.4, -side * 1.41, fr, 1.3);
    foot(x - 1.4, z - 1.4, x + 1.4, z + 1.4);
    if (k % 3 === 0) { const c = colors[k % colors.length], pole = bx(b, MT.iron, 0.05, 0.05, 1.6, 0, 6.5, -side * 2.1); const tex = ctex(32, 96, (cg, w, hh) => { cg.fillStyle = c[0]; cg.fillRect(0, 0, w, hh); cg.fillStyle = c[1]; cg.fillRect(0, 0, w / 2, hh / 2); cg.fillRect(w / 2, hh / 2, w / 2, hh / 2); }); const fl = new T.Mesh(new T.PlaneGeometry(0.7, 2.0), new T.MeshStandardMaterial({ map: tex, side: T.DoubleSide, roughness: 0.8 })); fl.position.set(x - F.tz * -side * 2.6, y + 5.5, z + F.tx * -side * 2.6); fl.rotation.y = -F.a + Math.PI / 2; fl.castShadow = true; A.W.add(fl); banners.push({ fl, ph: k, ry: fl.rotation.y }); }
  }
  // contrada fountains at the bends
  H.obs.filter(o => o.fount).forEach((o, i) => { const y = H.h(o.x, o.z); cy(g, MT.marble, o.r, 0.5, o.x, y + 0.22, o.z, UC8); cy(g, MT.water, o.r - 0.08, 0.05, o.x, y + 0.45, o.z, UC8); cy(g, MT.marble, 0.14, 0.7, o.x, y + 0.75, o.z, UC8);
    if (i === 0) { const sh = sp(g, MT.marble, 0.32, 0.12, 0.28, o.x, y + 1.15, o.z); } else { const d = mesh(g, new T.TorusGeometry(0.22, 0.07, 6, 12, Math.PI * 1.4), MT.bronze, o.x, y + 1.2, o.z); }
    fountains.push({ x: o.x, y: y + 0.6, z: o.z, r: 0.25, h: 0.5, sp: 1.5 }); });
  // the she-wolf column at the green
  const F = H.path.frame(1), wx = H.end[0] - F.tz * (H.br + 1.1), wz = H.end[1] + F.tx * (H.br + 1.1), wy0 = gH(wx, wz);
  cy(g, MT.travW, 0.42, 1.0, wx, wy0 + 0.5, wz, UC8); cy(g, MT.travW, 0.3, 6.4, wx, wy0 + 4.2, wz, UC8); bx(g, MT.travW, 0.85, 0.35, 0.85, wx, wy0 + 7.5, wz);
  const w = G(wx, wy0 + 7.7, wz, -F.a, g); sp(w, MT.bronze, 0.55, 0.22, 0.2, 0, 0.42, 0); sp(w, MT.bronze, 0.15, 0.14, 0.13, 0.6, 0.55, 0); for (const [lx, lz] of [[-0.35, -0.1], [-0.35, 0.1], [0.35, -0.1], [0.35, 0.1]]) cy(w, MT.bronze, 0.04, 0.4, lx, 0.2, lz, UC8); for (const q of [-0.12, 0.12]) sp(w, MT.bronze, 0.08, 0.06, 0.06, 0.05, 0.1, q);
  bake(g, { occ: true });
}

/* 16 · the Chianti terraces: vine rows and the black rooster */
function galloNero(H) {
  const g = G();
  { const o = H.obs.find(q => q.vine), y = H.h(o.x, o.z), v = G(o.x, y, o.z, -o.a, g); bx(v, M.wall.drystone, o.hx * 2, 0.4, o.hz * 2 + 0.06, 0, 0.18, 0); for (let x = -o.hx + 0.2; x < o.hx; x += 0.55) { cy(v, M.trunk, 0.05, 0.9, x, 0.6, 0, UC8); sp(v, M.leaf, 0.32, 0.26, 0.22, x, 1.05, 0); sp(v, std({ color: '#3d1f3a', roughness: 0.4 }), 0.07, 0.11, 0.07, x + 0.1, 0.78, 0.12); } }
  const m = H.movers[0], hy = H.h(m.hubX, m.hubZ);
  cy(g, MT.iron, 0.2, 0.5, m.hubX, hy + 0.25, m.hubZ, UC8); cy(g, MT.iron, 0.06, 7.2, m.hubX, hy + 3.9, m.hubZ, UC8);
  for (const [dx, dz, c] of [[1, 0, 'E'], [-1, 0, 'O'], [0, 1, 'S'], [0, -1, 'N']]) bx(g, MT.iron, dx ? 0.9 : 0.04, 0.04, dz ? 0.9 : 0.04, m.hubX + dx * 0.45, hy + 6.4, m.hubZ + dz * 0.45);
  bake(g, { occ: true });
  const arm = new T.Group(); A.W.add(arm);
  add(new T.BoxGeometry(m.hx * 2, 0.24, m.hz * 2 + 0.06), MT.woodD, 0, 0.12, 0, 0, { parent: arm });
  for (const s of [-1, 1]) add(new T.BoxGeometry(0.14, 0.4, 0.26), MT.red, s * (m.hx - 0.07), 0.2, 0, 0, { parent: arm });
  const ro = new T.Group(); ro.position.y = 7.6; arm.add(ro); const sh = new T.Shape(); [[-0.9, 0], [-0.5, 0.15], [-0.75, 0.75], [-0.35, 0.45], [0, 0.35], [0.35, 0.55], [0.45, 0.95], [0.62, 0.85], [0.72, 0.5], [0.95, 0.4], [0.6, 0.25], [0.5, -0.1], [0.15, -0.25], [0.05, -0.55], [-0.1, -0.25], [-0.5, -0.15]].forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]));
  const rg = new T.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false }); rg.translate(0, 0, -0.04); rg.scale(1.3, 1.3, 1); add(rg, MT.black, 0, 0, 0, 0, { parent: ro }); add(new T.SphereGeometry(0.07, 8, 6), MT.red, 0.85, 1.12, 0, 0, { parent: ro });
  moverMeshes.push({ g: arm, m, H, dy: 0 });
  // the vineyard round the terraces
  const posts = [], vines = [], grapes = [];
  for (let z = 73; z <= 104; z += 2.7) for (let x = 121; x <= 163; x += 1.1) { if (!free(x, z, 1.1, 0.5) || x > 160 && z < 84) continue; const y = gH(x, z); if (((x - 121) / 1.1 | 0) % 4 === 0) posts.push([x, y + 0.75, z, 0.07, 1.5, 0.07]); vines.push([x, y + 1.1, z, 0.5 + ((x * 7) % 3) * 0.06, 0.55, 0.42, x]); if (((x * 13 + z) | 0) % 3 === 0) grapes.push([x + 0.2, y + 0.7, z + 0.2, 0.12, 0.18, 0.12]); }
  instanced(new T.BoxGeometry(1, 1, 1), M.trunk, posts); instanced(rock(1, 1), M.leaf, vines); instanced(new T.SphereGeometry(1, 8, 6), std({ color: '#3d1f3a', roughness: 0.4 }), grapes);
}

/* 17 · the Via Francigena: milestones, scallop waymarks, a shrine and a pilgrim */
function francigena(H) {
  const g = G();
  H.obs.filter(o => o.mile).forEach((o, i) => { const y = H.h(o.x, o.z); cy(g, MT.trav, o.r, 1.0, o.x, y + 0.5, o.z, UC8); sp(g, MT.trav, o.r, 0.25, o.r, o.x, y + 1.0, o.z); cy(g, MT.dark, o.r + 0.01, 0.12, o.x, y + 0.75, o.z, UC8); });
  [0.25, 0.47, 0.72].forEach((f, i) => { const P = H.path.frame(f), side = i % 2 ? 1 : -1, x = P.x - P.tz * side * 3.6, z = P.z + P.tx * side * 3.6; if (!free(x, z, 1.0, 0.2)) return; const y = gH(x, z), s = G(x, y, z, -P.a + Math.PI / 2, g);
    cy(s, MT.woodD, 0.07, 2.4, 0, 1.2, 0, UC8); bx(s, MT.woodD, 0.7, 0.5, 0.06, 0, 2.2, 0.08); const sc = mesh(s, new T.CylinderGeometry(0.22, 0.22, 0.04, 12, 1, false, 0, Math.PI), std({ color: '#f2c230' }), 0, 2.2, 0.13, Math.PI / 2); });
  { const P = H.path.frame(0.6), x = P.x + P.tz * 4.4, z = P.z - P.tx * 4.4; if (free(x, z, 1, 0.3)) { const y = gH(x, z), s = G(x, y, z, -P.a, g); bx(s, MT.trav, 1.1, 2.4, 0.9, 0, 1.2, 0); gable(s, MT.roof, 1.4, 0.6, 1.1, 0, 2.4, 0, Math.PI / 2); bx(s, MT.dark, 0.6, 0.8, 0.1, 0, 1.6, -0.46); sp(s, MT.gold, 0.1, 0.14, 0.05, 0, 1.6, -0.45); } }
  { const F = H.path.frame(1), x = H.end[0] + F.tz * (H.br + 1.6), z = H.end[1] - F.tx * (H.br + 1.6), y = gH(x, z), p = figure(g, MT.bronze, 2.6, x, y + 0.3, z, -F.a); bx(g, MT.trav, 1.0, 0.3, 1.0, x, y + 0.15, z); const st = cy(p, MT.bronze, 0.03, 2.4, 0.2, 1.2, 0.5, UC8); cy(p, MT.bronze, 0.42, 0.05, 0, 2.62, 0); }
  bake(g, { occ: true });
}

/* 18 · La Cena: the supper table, string lights, the casale and the giant fiasco */
let cork = null;
function cena(H) {
  const g = G();
  { const F = H.path.frame(0.3), tw = G(F.x + F.tz * 4.3, gH(F.x + F.tz * 4.3, F.z - F.tx * 4.3), F.z - F.tx * 4.3, -F.a, g), L = 10.4;
    bx(tw, MT.woodD, L, 0.12, 1.7, 0, 1.9, 0); bx(tw, MT.cloth, L + 0.1, 0.03, 1.8, 0, 1.97, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(tw, MT.woodD, 0.12, 1.9, 0.12, sx * (L / 2 - 0.3), 0.95, sz * 0.7);
    for (let x = -L / 2 + 0.7; x < L / 2; x += 1.2) for (const sz of [-1, 1]) { const ch = G(x, 0, sz * 1.35, 0, tw); bx(ch, MT.woodD, 0.6, 0.08, 0.6, 0, 1.15, 0); bx(ch, MT.woodD, 0.6, 1.0, 0.07, 0, 1.6, sz * 0.3); for (const q of [-0.25, 0.25]) for (const r of [-0.25, 0.25]) bx(ch, MT.woodD, 0.05, 1.15, 0.05, q, 0.57, r);
      cy(tw, MT.white, 0.26, 0.03, x, 2.0, sz * 0.5); cy(tw, MT.glass, 0.06, 0.22, x + 0.3, 2.1, sz * 0.32); }
    for (let x = -L / 2 + 1.3; x < L / 2; x += 2.4) { const b = G(x, 2.0, 0, 0, tw); sp(b, MT.straw, 0.17, 0.17, 0.17, 0, 0.16, 0); cy(b, MT.glass, 0.04, 0.4, 0, 0.5, 0); sp(tw, std({ color: '#c99a5a' }), 0.32, 0.12, 0.16, x + 0.8, 2.08, 0); cy(tw, MT.white, 0.035, 0.3, x - 0.6, 2.15, 0.1); sp(tw, MT.lamp, 0.035, 0.06, 0.035, x - 0.6, 2.34, 0.1); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) cy(tw, MT.woodD, 0.08, 4.2, sx * (L / 2 + 0.3), 2.1, sz * 1.9, UC8);
    for (const sz of [-1, 1]) bx(tw, MT.woodD, L + 0.8, 0.12, 0.12, 0, 4.2, sz * 1.9); for (let x = -L / 2; x <= L / 2; x += 1.0) bx(tw, MT.woodD, 0.1, 0.1, 3.9, x, 4.25, 0);
    const lv = []; for (let x = -L / 2; x < L / 2; x += 0.35) { const v = wy(tw, x, (x * 7 % 3) - 1); lv.push([v.x, tw.position.y + 4.45, v.z, 0.5, 0.25, 0.6, x]); } instanced(rock(1, 1), M.leaf, lv).castShadow = true;
    foot(tw.position.x - 6, tw.position.z - 6, tw.position.x + 6, tw.position.z + 6);
  }
  // string lights on poles over the lane and the table
  { const bulbs = [], wire = []; const poles = []; [0.06, 0.34, 0.6].forEach(f => { const F = H.path.frame(f); for (const s of [-1, 1]) { const off = s < 0 ? 6.6 : 3.2, x = F.x + F.tz * off * -s, z = F.z - F.tx * off * -s; poles.push([x, z]); cy(g, MT.iron, 0.07, 8.6, x, gH(x, z) + 4.3, z, UC8); } });
    const strand = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.9); for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t), y = lerp(gH(a[0], a[1]), gH(b[0], b[1]), t) + 8.4 - 1.6 * 4 * t * (1 - t); wire.push(new T.Vector3(x, y, z)); bulbs.push([x, y - 0.18, z, 0.11]); } wire.push(null); };
    for (let i = 0; i < poles.length - 2; i += 2) { strand(poles[i], poles[i + 1]); strand(poles[i], poles[i + 3]); strand(poles[i + 1], poles[i + 2]); }
    const bm = instanced(new T.SphereGeometry(1, 10, 8), MT.light, bulbs); bm.castShadow = false;
    const segs = []; for (let i = 0; i < wire.length - 1; i++) if (wire[i] && wire[i + 1]) segs.push(wire[i], wire[i + 1]); A.W.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(segs), new T.LineBasicMaterial({ color: '#1c1a18' }))); }
  // the casale: the clubhouse farmhouse with its dovecote tower and pergola
  { const [cx, cz] = S.CASALE, y = gH(cx, cz), c = G(cx, y, cz, 0, g);
    bx(c, MT.pietra, 9, 6.4, 7.6, 0, 3.2, 0); hipRoof(c, MT.roof, 9.8, 8.4, 2.0, 0, 6.4, 0); bx(c, MT.pietra, 3.2, 11, 3.2, -3.2, 5.5, -2.2); hipRoof(c, MT.roof, 3.8, 3.8, 1.4, -3.2, 11, -2.2);
    for (const y2 of [1.6, 4.6]) for (const x of [-2.6, 0, 2.6]) { bx(c, MT.dark, 0.7, 1.1, 0.1, x, y2, 3.82); if (!(x === 0 && y2 < 2) && !shut(c, x, y2, 3.8, 0, 0.72, 1.12)) for (const q of [-1, 1]) bx(c, MT.shutter, 0.32, 1.15, 0.1, x + q * 0.52, y2, 3.84); }
    kp(c, 'Prop_Chimney', 2.6, 7.2, -1.2, 0, 0.5, 0.45, 0.5, { MI_Brick: MT.pietra }); if (MT.kVine) { kp(c, 'Prop_Vine6', 3.2, 2.3, 3.8, 0, 0.9); kp(c, 'Prop_Vine2', -4.56, 5.6, 1.4, -Math.PI / 2, 1.2); }
    for (const x of [-3, 3]) bx(c, MT.dark, 0.1, 1.1, 0.7, -4.52, 4.6, x * 0.6); bx(c, MT.woodD, 1.4, 2.4, 0.1, 0, 1.2, 3.84 + 0 * 0);
    for (let k = 0; k < 3; k++) bx(c, MT.dark, 0.3, 0.4, 0.1, -3.2 + (k - 1) * 0.7, 9.8, -0.58);
    const sign = new T.Mesh(new T.PlaneGeometry(6.4, 1.1), new T.MeshStandardMaterial({ roughness: 0.6, map: ctex(512, 88, (cg, w, h) => { cg.fillStyle = '#1d3527'; cg.fillRect(0, 0, w, h); cg.strokeStyle = '#d9a441'; cg.lineWidth = 5; cg.strokeRect(4, 4, w - 8, h - 8); cg.fillStyle = '#f3ede1'; cg.font = '700 30px "Barlow Condensed", Jost, sans-serif'; cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.fillText('MINI GOLF WORLD TOUR · TOSCANA', w / 2, h / 2 + 2); }) }));
    sign.position.set(0, 3.2, -3.85); sign.rotation.y = Math.PI; c.add(sign);
    for (let x = -4; x <= 4; x += 2) for (const z of [-4.2, -7.4]) cy(c, MT.woodD, 0.1, 2.8, x, 1.4, z, UC8); for (let x = -4.2; x <= 4.2; x += 0.7) bx(c, MT.woodD, 0.08, 0.08, 3.6, x, 2.85, -5.8);
    const lv = []; for (let x = -4.2; x <= 4.2; x += 0.5) for (let z = -7.4; z <= -4.2; z += 0.6) { const v = wy(c, x, z); if ((x * 31 + z * 17 | 0) % 3) lv.push([v.x, y + 3.05, v.z, 0.45, 0.2, 0.45, x + z]); } instanced(rock(1, 1), M.leaf, lv);
    foot(cx - 5, cz - 8, cx + 5, cz + 4.2); BLOBS.push([cx, cz, 7]); }
  // barrels flanking the neck, then the fiasco round the green
  H.obs.filter(o => o.neck).forEach(o => { const y = H.h(o.x, o.z), b = G(o.x, y, o.z, -o.a, g); for (const dx of [-0.85, 0.85]) { const br = cy(b, MT.woodD, 0.7, 1.5, dx, 0.7, 0, new T.CylinderGeometry(0.85, 0.85, 1, 18)); br.rotation.x = Math.PI / 2; br.scale.set(0.72, 1.4, 0.72); for (const q of [-0.45, 0.45]) { const hp = cy(b, MT.iron, 0.75, 0.06, dx, 0.7, q, new T.CylinderGeometry(1, 1, 1, 18, 1, true)); hp.rotation.x = Math.PI / 2; } } });
  bake(g, { occ: true });
  const F = H.path.frame(1), fy = H.cupY != null ? H.cupY : H.h(H.cup[0], H.cup[1]), fb = new T.Group(); fb.position.set(H.cup[0], fy, H.cup[1]); fb.rotation.y = -F.a; A.W.add(fb);
  const Rb = 5.0, glass = new T.SphereGeometry(Rb, 40, 24, 0, Math.PI * 2, 0.27, Math.PI - 0.27); glass.rotateZ(Math.PI / 2);
  const gm = add(glass, MT.glass, 0, 1.3, 0, 0, { parent: fb, cast: false }); gm.renderOrder = 2; occ(gm);
  const straw = new T.SphereGeometry(Rb + 0.06, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2 - 0.05); straw.rotateZ(-Math.PI / 2); occ(add(straw, MT.straw, 0, 1.3, 0, 0, { parent: fb, cast: false }));
  for (const x of [1.3, 2.9]) { const rr = Math.sqrt(Rb * Rb - x * x) + 0.08, t = new T.Mesh(new T.TorusGeometry(rr, 0.09, 6, 40), MT.woodD); t.rotation.y = Math.PI / 2; t.position.set(x, 1.3, 0); fb.add(t); }
  const neck = new T.CylinderGeometry(1.22, 1.3, 4.6, 28, 1, true); neck.rotateZ(Math.PI / 2); const nm = add(neck, MT.glass, -6.85, 1.0, 0, 0, { parent: fb, cast: false }); nm.renderOrder = 2; occ(nm);
  add(new T.TorusGeometry(1.32, 0.16, 8, 28).rotateY(Math.PI / 2), MT.glass, -9.15, 1.0, 0, 0, { parent: fb, cast: false });
  cork = new T.Group(); cork.position.set(-9.9, 0.3, 2.3); fb.add(cork); const ck = add(new T.CylinderGeometry(0.95, 1.05, 1.6, 20), std({ color: '#c79a62', roughness: 0.95 }), 0, 0.55, 0, 0, { parent: cork }); ck.rotation.z = Math.PI / 2; cork.userData = { t: -1, base: cork.position.clone() };
}

function decorate(H) {
  const f = [ponteVecchio, duomo, signoria, porcellino, carrara, pisa, cypressAvenue, elba, saturnia, valdorcia, sanGimignano, sanGalgano, duomoSiena, campo, contrade, galloNero, francigena, cena][H.idx];
  if (f) try { f(H); } catch (e) { console.error('Toscana hole ' + (H.idx + 1), e); }
}

/* ---------------- cypresses, olives, stone pines, far towns ---------------- */
function treeGeos() {
  const cp = [[0.0, 0], [0.62, 0.02], [0.92, 0.14], [1.0, 0.3], [0.9, 0.52], [0.66, 0.74], [0.38, 0.9], [0.1, 0.99], [0, 1]];
  const cyp = vgrad(jitter(lathe(cp, 9), 0.07, 5), 0, 0.9, 0.42);
  const ol = vgrad(jitter(new T.IcosahedronGeometry(1, 1), 0.35, 1.6), -1, 1, 0.5);
  const pn = vgrad(jitter(new T.SphereGeometry(1, 12, 6), 0.25, 1.4), -0.6, 0.6, 0.45);
  return { cyp, ol, pn };
}
function buildTrees() {
  const TG = treeGeos(), olives = [], olT = [], pines = [], pnT = [], far = [], blobs = [];
  const pathNear = (x, z, d) => { for (const P of PATHS) for (let k = 0; k < P.length - 1; k++) if (C.sdSeg(x, z, P[k][0], P[k][1], P[k + 1][0], P[k + 1][1]) < d) return true; return false; };
  const vine = (x, z) => x > 120 && x < 164 && z > 72 && z < 105;
  const ok = (x, z, d) => free(x, z, d, 1.4) && !pathNear(x, z, 2.4) && !vine(x, z) && seaD(x, z) > 2;
  // the cypress border round the lot, the classic Tuscan boundary
  const edge = []; for (let x = -7; x <= 207; x += 3.4) edge.push([x, -7], [x, 152]); for (let z = -3.6; z < 152; z += 3.4) edge.push([-7, z], [207, z]);
  edge.forEach(([x, z], k) => { if (ok(x, z, 3) && seaD(x, z) > 6) CYP.push([x + Math.sin(k) * 0.4, gH(x, z) - 0.2, z, 1.1 + (k % 3) * 0.1, 13 + (k * 7 % 5)]); });
  // stone pines along the coast
  for (let i = 0; i < 400 && pines.length < 26; i++) { const x = rnd() * 60 - 8, z = 55 + rnd() * 80, d = seaD(x, z); if (d < 2.5 || d > 11 || !ok(x, z, 3.5)) continue; const h = 6.5 + rnd() * 3; pines.push([x, gH(x, z), z, (h + 1.6) / 12, rnd() * 6]); blobs.push([x, z, 4]); }
  // olives and cypresses across the fields
  for (let i = 0; i < 2200; i++) {
    const x = rnd() * 204 - 2, z = rnd() * 149 - 2;
    if (rnd() < 0.62) { if (!ok(x, z, 3.2) || olives.length > 150) continue; const s = 1.5 + rnd() * 0.8, y = gH(x, z); olives.push([x, y, z, s / 1.55, rnd() * 6]); blobs.push([x, z, s * 1.3]); }
    else { if (!ok(x, z, 4.2) || CYP.length > 420) continue; const n = rnd() < 0.4 ? 3 : 1; for (let k = 0; k < n; k++) { const xx = x + k * 1.9, zz = z + (k % 2) * 1.2; if (!ok(xx, zz, 4.2)) continue; CYP.push([xx, gH(xx, zz) - 0.2, zz, 0.95 + rnd() * 0.3, 10 + rnd() * 6]); } }
  }
  // far away: cypress lines on the ridges
  for (let k = 0; k < 70; k++) { const a = rnd() * 6.28, d = 230 + rnd() * 700, x = 100 + Math.cos(a) * d, z = 72 + Math.sin(a) * d; if (x < -300) continue; const n = 3 + (rnd() * 8 | 0), dir = rnd() * 6.28; for (let j = 0; j < n; j++) { const xx = x + Math.cos(dir) * j * 6, zz = z + Math.sin(dir) * j * 6; far.push([xx, farH(xx, zz) - 1.2, zz, 2.2, 20 + rnd() * 8, 2.2, 0]); } }
  CYP.forEach(c => far.push([c[0], c[1], c[2], c[3], c[4], c[3], (c[0] * 7) % 6]));
  CYP.forEach(c => blobs.push([c[0], c[2], c[3] * 1.4]));
  const dg = i => new T.Color().setHSL(0.26 + (i * 0.618 % 1) * 0.05, 0.42, 0.16 + (i * 0.37 % 1) * 0.06);
  instanced(TG.cyp, MT.leaf, far, dg);
  A.treeField('olive', olives); A.treeField('pine', pines);
  blobs.forEach(b => BLOBS.push(b));
  hillTowns();
}
function hillTowns() { // a ring of hill towns on the far ridges, each with a tower and a few with a dome
  const walls = [], roofs = [], towers = [], domes = [], wc = [];
  const spots = [[-140, -260], [260, -380], [520, -60], [480, 260], [180, 520], [-120, 470], [720, 520], [880, -260], [-60, -560], [360, 820]];
  spots.forEach(([cx, cz], t) => {
    let bx_ = cx, bz_ = cz, bh = -1e9; for (let i = 0; i < 60; i++) { const x = cx + (rnd() - 0.5) * 160, z = cz + (rnd() - 0.5) * 160, h = farH(x, z); if (h > bh) { bh = h; bx_ = x; bz_ = z; } }
    const n = 26 + (rnd() * 20 | 0);
    for (let i = 0; i < n; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 26, x = bx_ + Math.cos(a) * r, z = bz_ + Math.sin(a) * r, y = farH(x, z) - 1.5, w = 5 + rnd() * 5, d = 5 + rnd() * 4, h = 5 + rnd() * 6 + (1 - r / 26) * 6, ry = rnd() * 6; walls.push([x, y + h / 2, z, w, h, d, ry]); wc.push(new T.Color(['#e2b07a', '#ecc98c', '#c9845a', '#e9c3a6', '#f1e2c4', '#b8734a'][i % 6])); roofs.push([x, y + h + 1, z, w * 0.75, 2, d * 0.75, ry + Math.PI / 4]); }
    const tw = 2 + (t % 3); for (let k = 0; k < tw; k++) { const x = bx_ + (k - 1) * 9, z = bz_ + (k % 2) * 7, y = farH(x, z); towers.push([x, y + 14, z, 4.5, 30 + k * 6 + (t % 2) * 8, 4.5, 0.3 * k]); }
    if (t % 3 === 0) domes.push([bx_ + 6, farH(bx_ + 6, bz_ - 6) + 15, bz_ - 6, 8, 8, 8]);
  });
  instanced(UB, std({ color: '#ffffff', roughness: 0.9 }), walls, i => wc[i]);
  instanced(new T.ConeGeometry(Math.SQRT1_2, 1, 4), std({ color: '#b5583a', roughness: 0.8 }), roofs);
  instanced(UB, std({ color: '#c9a476', roughness: 0.9 }), towers);
  if (domes.length) instanced(new T.SphereGeometry(1, 16, 8, 0, 6.3, 0, Math.PI / 2), std({ color: '#c06a48', roughness: 0.7 }), domes);
}

/* ---------------- grass, map, sky, motion ---------------- */
const grassOK = (x, z, pathNear) => !(inWater(x, z) || inFoot(x, z, 0.3) || pathNear(x, z, 2.2) || Math.hypot(x - S.CAMPO.x, z - S.CAMPO.z) < 10);
function mini(g, s) {
  g.fillStyle = '#a9b65e'; g.fillRect(0, 0, 400, 290);
  const poly = (P, f) => { g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0] * s, p[1] * s) : g.moveTo(p[0] * s, p[1] * s)); g.closePath(); g.fillStyle = f; g.fill(); };
  g.fillStyle = '#9aa255'; g.beginPath(); g.arc(S.HILL.x * s, S.HILL.z * s, S.HILL.r * s, 0, 7); g.fill();
  g.fillStyle = '#7f8f45'; for (let z = 74; z < 104; z += 2.7) g.fillRect(122 * s, z * s, 40 * s, 1.4);
  poly(S.SEA, '#3d93c0');
  g.strokeStyle = '#3d93c0'; g.lineWidth = S.ARNO_W * s; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); S.ARNO.forEach((p, i) => i ? g.lineTo(p[0] * s, p[1] * s) : g.moveTo(p[0] * s, p[1] * s)); g.stroke();
  g.strokeStyle = '#efe6d2'; g.lineWidth = 6; PATHS.forEach(P => { g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0] * s, p[1] * s) : g.moveTo(p[0] * s, p[1] * s)); g.stroke(); });
  g.fillStyle = '#c9845a'; g.beginPath(); g.arc(S.CAMPO.x * s, S.CAMPO.z * s, S.CAMPO.r * s, 0, 7); g.fill();
  g.fillStyle = '#d6a07a'; FOOT.forEach(f => g.fillRect(f[0] * s, f[1] * s, (f[2] - f[0]) * s, (f[3] - f[1]) * s));
}
const LOOK = { sun: [-0.72, 0.34, 0.6], zen: '#3d6fae', hor: '#f0d6a8', low: '#d9c6a4', sunC: '#ffb766', haze: '#ffcf93', fog: '#e7cfa6', fogN: 280, fogF: 3400, hemiS: '#ffe6c4', hemiG: '#6b5a34', hemiI: 1.0, sunL: '#ffc27a', sunI: 3.3, exp: 1.06, env: '#8a7a4a', clouds: 0.7, cloudC: '#ffe9cc' };
function tick(dt, t) {
  steam.forEach(p => { const s = p[3]; if (!s) return; const u = ((t * 0.35 + p[4]) % 1.6) / 1.6; s.position.y = p[1] + u * 2.4; s.material.opacity = 0.32 * Math.sin(u * Math.PI); const k = 1.6 + u * 2.4; s.scale.set(k, k * 0.55, 1); });
  boats.forEach(({ b, ph }) => { b.position.y = SEA_Y + Math.sin(t * 1.3 + ph) * 0.07; b.rotation.z = Math.sin(t * 1.1 + ph) * 0.05; b.rotation.x = Math.cos(t * 0.9 + ph) * 0.03; });
  banners.forEach(({ fl, ph, ry }) => { fl.rotation.y = ry + Math.sin(t * 2.1 + ph) * 0.16; });
  if (cork && cork.userData.t >= 0) { const c = cork.userData, u = c.t += dt; if (u > 2.6) { c.t = -1; cork.position.copy(c.base); cork.rotation.set(0, 0, 0); } else { cork.position.set(c.base.x + u * 1.6, c.base.y + Math.max(0, 14 * u - 6 * u * u), c.base.z - u * 0.8); cork.rotation.z = u * 9; } }
}
function reset() {
  FOOT.length = 0; CYP.length = 0; boats.length = 0; steam.length = 0; banners.length = 0; PATHS.length = 0; cork = null;
  if (MT.ok) { MT.water = waterMat(1); MT.turq = waterMat(1); MT.turq.color.set('#4fbfc8'); MT.turq.opacity = 0.9; }
}
return {
  crest: '#crest-toscana', palette: K.palette || ['#c4572e', '#1d3527'], rule: 'rinascimento', bellHole: 13, acesRing: true, look: LOOK,
  groundH: tGround, naturalH: tNatural, decorate, paths: PATHS, mini, tick, song: A.song,
  tagline: K.tagline || 'Diciotto buche attraverso la Toscana', thanks: "Grazie per aver giocato: a tavola, c'è la bistecca.",
  waterY: (x, z) => seaD(x, z) < 1.5 ? SEA_Y : RIVER_Y,
  onAce: i => { if (i === 17 && cork) cork.userData.t = 0; },
  steps: () => [['Shaping the Tuscan hills', () => { reset(); mats(); buildTerrain(); }], ['Filling the Arno and the sea', buildWater], ['Laying the strade bianche', buildPaths], ...A.holeSteps(),
    ['Planting cypresses, olives and stone pines', buildTrees], ['Growing the grass', () => A.buildGround(grassOK)], ['Drawing the map', () => A.drawMiniBase()]]
};
};
