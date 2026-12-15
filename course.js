/* Mini Golf World Tour: course data, geometry and ball physics (no rendering).
   World units are feet. x = east, z = south (the plan's y). Origin = NW corner of the lot. */
(function (root) {
'use strict';
const BASE = 0.35;            // felt height above ground
const R = 0.075;              // ball radius (ft)
const CUPR = 0.22;            // cup radius (ft)
const G = 32.17;
const ROLL = 1.65, DRAG = 0.2, E = 0.7;
const MAXV = 24;

const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const smooth = (e0, e1, x) => { x = clamp((x - e0) / (e1 - e0), 0, 1); return x * x * (3 - 2 * x); };
const bump = (x, c, hw) => { const u = (x - c) / hw; return Math.abs(u) >= 1 ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * u); };
function sdSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  let t = l2 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = px - ax - dx * t, ez = pz - az - dz * t; return Math.sqrt(ex * ex + ez * ez);
}
function sdBox(lx, lz, hx, hz) {
  const qx = Math.abs(lx) - hx, qz = Math.abs(lz) - hz;
  const ox = Math.max(qx, 0), oz = Math.max(qz, 0);
  return Math.sqrt(ox * ox + oz * oz) + Math.min(Math.max(qx, qz), 0);
}
function sdPoly(px, pz, P) {
  let d = 1e9, s = 1;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = P[i], b = P[j];
    d = Math.min(d, sdSeg(px, pz, a[0], a[1], b[0], b[1]));
    if (((a[1] > pz) !== (b[1] > pz)) && (px < (b[0] - a[0]) * (pz - a[1]) / (b[1] - a[1]) + a[0])) s = -s;
  }
  return s * d;
}
function bez(p0, p1, p2, p3, n, out) {
  for (let i = 1; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
              u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]);
  }
}
function smoothPts(p, n) {
  const out = [p[0].slice()];
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] || p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] || p2;
    bez(p1, [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6], p2, n, out);
  }
  return out;
}
function pathFromSvg(d, n) { // tiny parser for M/C/L/Z absolute paths
  const tok = d.match(/[MCLZ]|-?\d*\.?\d+/g); const out = []; let i = 0, cur = null, cmd = '';
  const num = () => parseFloat(tok[i++]);
  while (i < tok.length) {
    if (/[MCLZ]/.test(tok[i])) cmd = tok[i++];
    if (cmd === 'M') { cur = [num(), num()]; out.push(cur); cmd = 'L'; }
    else if (cmd === 'L') { cur = [num(), num()]; out.push(cur); }
    else if (cmd === 'C') { const a = [num(), num()], b = [num(), num()], c = [num(), num()]; bez(cur, a, b, c, n, out); cur = c; }
    else if (cmd === 'Z') { i++; }
  }
  return out;
}

/* A polyline with arc-length helpers. */
function Path(pts) {
  this.pts = pts; this.segs = []; let s = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], len = Math.hypot(bx - ax, bz - az);
    if (len < 1e-6) continue;
    this.segs.push({ ax, az, bx, bz, len, s0: s, tx: (bx - ax) / len, tz: (bz - az) / len }); s += len;
  }
  this.L = s;
}
Path.prototype.at = function (s) {
  s = clamp(s, 0, this.L); let g = this.segs[this.segs.length - 1];
  for (const q of this.segs) if (s <= q.s0 + q.len) { g = q; break; }
  const u = s - g.s0; return { x: g.ax + g.tx * u, z: g.az + g.tz * u, tx: g.tx, tz: g.tz, a: Math.atan2(g.tz, g.tx) };
};
/* Smoothed tangent (averaged over a window) so obstacles at corners point sensibly. */
Path.prototype.frame = function (f) {
  const s = f * this.L, p = this.at(s), a = this.at(s - 0.3), b = this.at(s + 0.3);
  let tx = b.x - a.x, tz = b.z - a.z; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
  return { x: p.x, z: p.z, tx, tz, a: Math.atan2(tz, tx) };
};
/* design-local (along, lateral) -> world, same convention as the plan's SVG: lateral +y is to the right of travel */
Path.prototype.local = function (f, lx, ly) {
  const F = this.frame(f); return [F.x + lx * F.tx - ly * F.tz, F.z + lx * F.tz + ly * F.tx];
};
/* blended arc length s and lateral offset t for any point (continuous around corners) */
Path.prototype.st = function (px, pz) {
  let ws = 0, ss = 0, tt = 0, best = 1e9, bs = 0, bt = 0;
  for (const q of this.segs) {
    let u = (px - q.ax) * q.tx + (pz - q.az) * q.tz; const uc = clamp(u, 0, q.len);
    const ex = px - (q.ax + q.tx * uc), ez = pz - (q.az + q.tz * uc), d2 = ex * ex + ez * ez;
    const t = -(px - q.ax) * q.tz + (pz - q.az) * q.tx;
    const w = 1 / ((d2 + 0.04) * (d2 + 0.04));
    ws += w; ss += w * (q.s0 + uc); tt += w * t;
    if (d2 < best) { best = d2; bs = q.s0 + uc; bt = t; }
  }
  return ws > 1e-12 ? { s: ss / ws, t: tt / ws } : { s: bs, t: bt };
};

/* ---------------- hole designs (from the Roseto Mini Golf Plan) ---------------- */
const HOLES = [
{ it: 'La Città delle Rose', en: 'The city of roses', place: 'Roseto degli Abruzzi', par: 2, w: 4.5, p: [[128,110],[146,110],[158,124]], wall: 'wood', felt: '#2f8f4f',
  play: ['Climbing-rose arch over the lane', 'A gentle wave swale where the lane bends', 'Green backed by a striped beach cabin'],
  story: "The home hole. Roseto grew up as the seaside marina below the hilltop village of Montepagano. Named Rosburgo by royal decree, it became Roseto degli Abruzzi in 1927, after the roses and oleanders that line its streets. Locals still call the beach the Lido delle Rose.",
  h(s, t, L) { return 0.11 * (bump(s, 0.72 * L - 1.0, 0.9) + bump(s, 0.72 * L + 1.0, 0.9)); } },
{ it: 'Il Trabocco', en: 'The fishing machine', place: 'Costa dei Trabocchi', par: 3, w: 4, p: [[178,134],[178,98]], wall: 'timber', felt: '#2f8f4f',
  obs: [{ f: .3, c: [0, -.9, .75] }, { f: .56, c: [0, .9, .75] }],
  play: ['The lane runs out over the pond on a timber pier', 'Two pier pilings stand in the lane', 'The green is the trabocco platform, under the lifting net'],
  story: "South of Pescara the shore is lined with trabocchi: timber fishing machines on stilts, reached by a narrow catwalk, with long arms that lower a great square net into the sea. D'Annunzio compared one to a colossal spider." },
{ it: 'Il Volo del Vate', en: "The poet's flight", place: 'Pescara', par: 3, w: 4.5, p: [[150,98],[150,70],[157,60]], wall: 'stone', felt: '#2f8f4f',
  play: ['A long ramp lifts the ball over a stone bridge across the stream', 'Putt under a biplane wing with a turning propeller', 'Dogleg right to a green by the pinewood'],
  story: "Gabriele D'Annunzio, born in Pescara in 1863 and called il Vate, the prophet-poet, flew over Vienna on 9 August 1918 in a squadron of SVA biplanes and dropped leaflets instead of bombs.",
  h(s) { return 0.8 * bump(s, 15.5, 8.5); } },
{ it: 'I Calanchi di Atri', en: 'The badlands of Atri', place: 'Atri', par: 3, w: 4.5, p: [[170,48],[188,44],[190,18]], wall: 'clay', felt: '#2f8f4f',
  play: ['Four clay mogul ridges, each a little taller', 'A bend between the first and second ridge', 'Bare clay fins and gullies on the left'],
  story: "Inland from Roseto, the hills around Atri break into calanchi: steep ridges of grey clay carved by rain into fins and gullies, now a WWF nature reserve.",
  h(s, t, L) { return [.22, .5, .66, .82].reduce((a, f, i) => a + (0.14 + i * 0.045) * bump(s, f * L, 1.25), 0); } },
{ it: 'La Maiolica di Castelli', en: 'The painted tiles', place: 'Castelli', par: 3, w: 4.5, p: [[180,8],[156,8],[148,22]], wall: 'tile', felt: '#2f8f4f',
  obs: [{ f: .3, b: [-1.27, 1.27, -1.27, 1.27], rot: 45 }],
  play: ['Bumpers faced with blue and yellow majolica', 'A tiled diamond splits the lane', 'Bank off the tiled corner to reach the cup'],
  story: "Castelli sits under the cliffs of the Gran Sasso and has made painted majolica since the Renaissance. The church of San Donato has a ceiling of hand-painted tiles, nicknamed the Sistine Chapel of majolica." },
{ it: 'Il Montepulciano', en: 'The vineyard', place: 'Colline teramane', par: 3, w: 4.5, p: [[138,12],[112,12],[104,24]], wall: 'wood', felt: '#2f8f4f',
  obs: [{ f: .86, b: [-2, 2, -2.9, -0.9] }, { f: .86, b: [-2, 2, 0.9, 2.9] }],
  play: ['A pergola tunnel of grapevines, 14 ft long', 'The lane turns left out of the pergola', 'Final putt straight through an open wine barrel'],
  story: "Montepulciano d'Abruzzo is the region's great red wine, a DOC since 1968. Abruzzo vines are often trained on the tendone, a high pergola that roofs the rows in leaves." },
{ it: 'Il Guerriero di Capestrano', en: 'The ancient warrior', place: 'Capestrano', par: 2, w: 4.5, p: [[98,34],[72,34]], wall: 'stone', felt: '#2f8f4f',
  obs: [{ f: .52, b: [-1, 1, -2.6, -0.62] }, { f: .52, b: [-1, 1, 0.62, 2.6] }],
  play: ['An 8 ft statue stands astride the lane', 'The only way through is the 15 in gap between his feet', 'Straight shot: the gap is the whole hole'],
  story: "In 1934 a farmer ploughing near Capestrano struck a limestone warrior from around 550 BC, with a huge disc-brimmed hat and arms crossed over his weapons. He has become the symbol of Abruzzo." },
{ it: 'Il Gran Sasso', en: 'The great rock', place: 'Corno Grande', par: 3, w: 4.5, p: [[62,10],[40,8],[26,12]], wall: 'rock', felt: '#2f8f4f',
  play: ['Climbs 4 ft up the rockwork mountain', 'Three step-up ledges on the way', 'Flat summit green: Campo Imperatore'],
  story: "The Gran Sasso d'Italia is the highest range of the Apennines; Corno Grande reaches 2,912 m. Below it spreads Campo Imperatore, a high plateau nicknamed Little Tibet.",
  h(s, t, L) { return 2.5 * smooth(0, 0.62 * L, s) + [.18, .34, .5].reduce((a, f) => a + 0.5 * smooth(f * L - 0.6, f * L + 0.6, s), 0); } },
{ it: 'Rocca Calascio', en: 'The castle in the clouds', place: 'Calascio', par: 3, w: 4.5, p: [[14,16],[8,30],[14,44]], wall: 'rock', felt: '#2f8f4f',
  obs: [{ f: .83, c: [0, -.8, .95] }],
  play: ['Downhill off the summit through the castle gatehouse', 'Dogleg at the castle courtyard', 'A little octagonal church guards the green'],
  story: "Rocca Calascio stands at about 1,460 m, the highest fortress in the Apennines, with the octagonal church of Santa Maria della Pietà just below. It starred in Ladyhawke and The Name of the Rose.",
  h(s, t, L) { return 4.0 - 3.6 * smooth(0.06 * L, 0.78 * L, s); } },
{ it: 'Le 99 Cannelle', en: 'The fountain of 99 spouts', place: "L'Aquila", par: 3, w: 4.5, p: [[18,56],[44,56],[50,70]], wall: 'checker', felt: '#2f8f4f',
  obs: [{ f: .78, c: [0, 1.2, .8] }],
  play: ['A wall of carved stone masks runs along the left bumper', 'Bank off the fountain wall at the corner', 'One mask boulder sits in front of the green'],
  story: "L'Aquila was founded, by legend, when 99 castles joined into one city. Its fountain of 1272 has 99 spouts, and every evening the civic tower bell rings 99 times." },
{ it: 'La Porta Santa', en: "Celestine's Holy Door", place: "Santa Maria di Collemaggio, L'Aquila", par: 3, w: 4.5, p: [[40,84],[12,84],[10,96]], wall: 'checker', felt: '#2f8f4f',
  obs: [{ f: .46, b: [-1.1, 1.1, -5.2, -1.85] }, { f: .46, b: [-1.1, 1.1, -1.25, -.6] }, { f: .46, b: [-1.1, 1.1, .6, 1.25] }, { f: .46, b: [-1.1, 1.1, 1.85, 5.2] }],
  play: ['A pink-and-white basilica façade spans the lane', 'The centre Holy Door (14 in) runs straight on', 'The narrow side doors (7 in) go through too, if you dare'],
  story: "The hermit Pietro da Morrone was crowned Pope Celestine V at Collemaggio in 1294 and granted a pardon to all who entered on that feast. The Perdonanza is still held each August, when the Holy Door opens." },
{ it: "L'Orso Marsicano", en: "The bear's den", place: "Parco Nazionale d'Abruzzo", par: 2, w: 4.5, p: [[12,106],[12,134]], wall: 'rock', felt: '#2f8f4f',
  obs: [{ f: .46, b: [-3.4, 3.4, -.14, .14] }],
  play: ['Straight putt into a boulder cave, 10 ft long', 'Two inner lanes: the wrong one curls you to the edge', 'The bear watches from the beech wood'],
  story: "The Abruzzo National Park, founded in 1922, protects the Marsican brown bear, found only in these mountains. Only around 50 to 60 survive in some of Europe's oldest beech forests.",
  h(s, t, L) { const e = 0.46 * L + 3.4; return -0.3 * smooth(0.25, 2.25, t) * smooth(e - 1.5, e + 0.5, s) * (1 - smooth(e + 4.5, e + 7, s)); } },
{ it: 'Il Lago a Cuore', en: 'The heart-shaped lake', place: 'Scanno', par: 2, w: 4.5, p: [[24,138],[44,133]], wall: 'stone', felt: '#2f8f4f', green: '#3d86c0',
  play: ['Short approach over two stepping-stone bumps', 'The green is a heart, in blue felt for the lake', 'The cup sits in the notch, guarded by both lobes'],
  story: "Lake Scanno looks like a heart when seen from the path above it, the Sentiero del Cuore. Scanno is also known for the presentosa, a filigree pendant given as a love token." },
{ it: 'La Majella Madre', en: 'The mother mountain', place: 'Majella', par: 3, w: 4.5, p: [[57,124],[57,100],[62,80]], wall: 'rock', felt: '#2f8f4f',
  obs: [{ f: .22, b: [-2, 2, .9, 2.9] }, { f: .62, b: [-1.8, 1.8, -2.9, -1.05] }],
  play: ['A long uphill climb, about 2 ft of rise', 'Two rock ledges pinch the lane to 3 ft', "A hermit's cave cut into the cliff beside the green"],
  story: "Abruzzesi call the Majella la Montagna Madre. Hermits carved cells into its cliffs, and the young Pietro da Morrone, the future Celestine V, lived on these slopes.",
  h(s, t, L) { return 2.0 * smooth(0.04 * L, 0.86 * L, s); } },
{ it: 'Sulmo Mihi Patria Est', en: "Ovid's home town", place: 'Sulmona', par: 3, w: 5.5, p: [[78,46],[104,46],[118,54]], wall: 'stone', felt: '#2f8f4f',
  obs: [{ f: .36, c: [0, 0, 2] }],
  play: ['A wider lane splits around a laurel tree', 'The left route is shorter but tight', 'The right route banks home'],
  story: "The poet Ovid was born in Sulmona in 43 BC and wrote from exile: Sulmo mihi patria est. In his Metamorphoses the nymph Daphne escapes Apollo by turning into a laurel, the tree that splits this hole.",
  h(s, t, L) { return 0.28 * smooth(1.0, 2.75, t) * bump(s, 0.62 * L, 0.3 * L); } },
{ it: 'I Confetti di Sulmona', en: 'Sugared almonds', place: 'Sulmona', par: 3, w: 4.5, p: [[128,52],[136,64],[127,80]], wall: 'confetti', felt: '#2f8f4f',
  bowl: { x: 136, z: 64, r: 3.1 },
  play: ['The ball drops into a giant sugar bowl that spins it into a pipe', 'The pipe releases it across the stream bridge', 'Bumpers dotted with pastel confetti'],
  story: "Sulmona has made confetti, sugared almonds, for centuries; the Pelino family has done so since 1783. White for weddings, red for graduations, pink or blue for a birth.",
  h(s, t, L, x, z) { const d = Math.hypot(x - 136, z - 64); return d < 3.1 ? -0.55 * (1 - d / 3.1) ** 2 : 0; } },
{ it: 'Il Tratturo Magno', en: 'The great sheep road', place: "L'Aquila to Foggia", par: 4, w: 5, smooth: 1, p: [[124,91],[114,84],[104,88],[94,92],[86,87],[84,80]], wall: 'drystone', felt: '#5e9e45',
  obs: [{ f: .33, b: [-.4, .4, -3.5, -.4] }, { f: .33, b: [-.4, .4, 1.4, 3.5] }, { f: .62, b: [-.4, .4, -3.5, -1.4] }, { f: .62, b: [-.4, .4, .4, 3.5] }],
  sheep: [[.2, .9, 0], [.47, -1.1, 2.1], [.76, .8, 4.2]],
  play: ['The longest hole, a winding grassy track', 'Two dry-stone walls with gaps on alternate sides', 'Three sheep wander across the lane'],
  story: "Each autumn shepherds walked their flocks from the Abruzzo mountains to Puglia along grassy drove roads called tratturi. The Tratturo Magno runs about 244 km from L'Aquila to Foggia. Settembre, andiamo. È tempo di migrare.",
  h(s, t) { return 0.07 * Math.sin(s * 0.45) * Math.cos(t * 0.5); } },
{ it: 'La Festa degli Arrosticini', en: 'The final feast', place: 'Abruzzo hill country', par: 3, w: 4.5, p: [[72,90],[72,108],[80,116]], wall: 'iron', felt: '#2f8f4f',
  obs: [].concat(...[.16, .26, .36, .46].map((f, i) => [-1.5, 0, 1.5].map(y => ({ f, c: [0, y + (i % 2 ? .75 : 0), .13], pin: 1 })))).filter(o => Math.abs(o.c[1]) < 2.1)
    .concat([{ f: .84, b: [-1.4, 1.4, -2.9, -1.3] }, { f: .84, b: [-1.4, 1.4, 1.3, 2.9] }]),
  play: ['A field of upright skewer pins scatters the ball', 'The lane narrows to the fornacella, a 2½ ft trough', 'An ace rings the bell'],
  story: "Arrosticini, little skewers of mutton grilled over a long narrow trough called the fornacella, were shepherds' food in the hills behind Pescara. The round ends where the feast begins.",
  h(s, t, L) { return 0.22 * (1 - s / L); } }
];

/* ---------------- build physics objects ---------------- */
function buildHole(def, idx) {
  const H = Object.assign({ idx }, def);
  const pts = def.smooth ? smoothPts(def.p, 10) : def.p;
  const path = H.path = new Path(pts);
  const L = H.L = path.L, w = def.w, hw = w / 2;
  H.br = w * 0.95;
  const end = pts[pts.length - 1];
  H.end = end;
  // capsule pieces of the lane
  let caps = path.segs.map(q => [q.ax, q.az, q.bx, q.bz, hw]);
  const circles = [];
  let polys = [];
  if (def.bowl) { // confetti bowl: lane A into the bowl, lane B starts after the pipe
    const q2 = path.segs[1], sB = def.bowl.sB || 6.6;
    caps = [[path.segs[0].ax, path.segs[0].az, path.segs[0].bx, path.segs[0].bz, hw], [q2.ax + q2.tx * sB, q2.az + q2.tz * sB, q2.bx, q2.bz, hw]];
    circles.push([def.bowl.x, def.bowl.z, def.bowl.r]);
    H.pipeOut = { x: q2.ax + q2.tx * (sB + 0.4), z: q2.az + q2.tz * (sB + 0.4), tx: q2.tx, tz: q2.tz };
  }
  if (def.heartGreen) { // heart green, tip toward the tee, notch away
    const raw = pathFromSvg('M0,3 C-6,-1 -5,-6 -2.4,-6 C-1,-6 0,-5 0,-4 C0,-5 1,-6 2.4,-6 C5,-6 6,-1 0,3Z', 12);
    const heart = raw.map(([x, y]) => [47.3 + (-y * 1.05), 133.5 + x * 1.05]);
    polys.push(heart); H.heart = heart;
    H.cup = [50.2, 133.5];
  } else {
    if (def.green != null) H.br = def.green;
    if (H.br > 0) circles.push([end[0], end[1], H.br]);
    H.cup = def.cup ? def.cup.slice() : [end[0], end[1]];
  }
  if (def.polys) def.polys.forEach(P => polys.push(P));
  if (def.discs) def.discs.forEach(c => circles.push(c));
  H.caps = caps; H.circles = circles; H.polys = polys;
  // obstacles
  H.obs = (def.obs || []).map(o => {
    const F = path.frame(o.f);
    if (o.c) { const [x, z] = path.local(o.f, o.c[0], o.c[1]); return Object.assign({}, o, { k: 'c', x, z, r: o.c[2] }); }
    const [x0, x1, y0, y1] = o.b; const [x, z] = path.local(o.f, (x0 + x1) / 2, (y0 + y1) / 2);
    const a = F.a + (o.rot || 0) * Math.PI / 180;
    return Object.assign({}, o, { k: 'b', x, z, a, c: Math.cos(a), s: Math.sin(a), hx: (x1 - x0) / 2, hz: (y1 - y0) / 2 });
  });
  // moving sheep (Roseto) and generic movers: each pos(t) gives [x, z, vx, vz, angle, lateral, angular velocity]
  H.movers = (def.sheep || []).map(([f, y0, ph], i) => {
    const F = path.frame(f), A = 1.45, om = 0.55 + i * 0.12;
    return { r: 0.62, f, kind: 'sheep', pos(t) { const y = clamp(y0 * 0.3 + A * Math.sin(om * t + ph), -1.75, 1.75), vy = A * om * Math.cos(om * t + ph); return [F.x - y * F.tz, F.z + y * F.tx, -vy * F.tz, vy * F.tx, F.a, y, 0]; } };
  });
  (def.movers || []).forEach((d, i) => {
    const m = Object.assign({ kind: d.k }, d);
    if (d.k === 'slide') { // slides across the lane at f, between lateral y0 and y1, constant speed with short dwell at the ends
      const F = path.frame(d.f), A = (d.y1 - d.y0) / 2, mid = (d.y0 + d.y1) / 2, om = 2 * Math.PI / d.period;
      m.pos = t => { const y = mid + A * Math.sin(om * t + (d.ph || 0)), vy = A * om * Math.cos(om * t + (d.ph || 0)); return [F.x - y * F.tz, F.z + y * F.tx, -vy * F.tz, vy * F.tx, F.a, y, 0]; };
    } else if (d.k === 'ring') { // rides an arc of a circle, back and forth
      m.pos = t => { const u = d.om * t + (d.ph || 0), a = d.a0 + d.A * Math.sin(u), da = d.A * d.om * Math.cos(u); const x = d.cx + Math.cos(a) * d.rad, z = d.cz + Math.sin(a) * d.rad; return [x, z, -Math.sin(a) * d.rad * da, Math.cos(a) * d.rad * da, a + (da >= 0 ? Math.PI / 2 : -Math.PI / 2), 0, 0]; };
    } else if (d.k === 'spin') { // a bar turning about a hub
      const [hx, hz] = d.f != null ? path.local(d.f, d.lx || 0, d.ly || 0) : [d.cx, d.cz]; m.hubX = hx; m.hubZ = hz;
      m.pos = t => [hx, hz, 0, 0, d.om * t + (d.ph || 0), 0, d.om];
    }
    H.movers.push(m);
  });
  // hazards (water or out of bounds): open regions beside the lane; the ball that rolls in costs a stroke
  H.haz = (def.haz || []).map(o => {
    if (o.poly) return { k: 'p', P: o.poly, kind: o.kind || 'water', not: o.not };
    if (o.c) { const [x, z] = path.local(o.f, o.c[0], o.c[1]); return { k: 'c', x, z, r: o.c[2], kind: o.kind || 'water', not: o.not }; }
    const F = path.frame(o.f), [x0, x1, y0, y1] = o.b; const [x, z] = path.local(o.f, (x0 + x1) / 2, (y0 + y1) / 2); const a = F.a;
    return { k: 'b', x, z, c: Math.cos(a), s: Math.sin(a), hx: (x1 - x0) / 2, hz: (y1 - y0) / 2, kind: o.kind || 'water', not: o.not };
  });
  // tee
  const T = path.frame(0.9 / L);
  H.tee = [T.x, T.z]; H.teeDir = [T.tx, T.tz];
  // bounds
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  const grow = (x, z, r) => { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); z0 = Math.min(z0, z - r); z1 = Math.max(z1, z + r); };
  caps.forEach(c => { grow(c[0], c[1], c[4]); grow(c[2], c[3], c[4]); });
  circles.forEach(c => grow(c[0], c[1], c[2]));
  polys.forEach(P => P.forEach(p => grow(p[0], p[1], 0)));
  H.bounds = [x0 - 1, z0 - 1, x1 + 1, z1 + 1];
  const hfn = def.h;
  H.laneP = function (x, z) {
    let d = 1e9;
    for (const c of caps) d = Math.min(d, sdSeg(x, z, c[0], c[1], c[2], c[3]) - c[4]);
    for (const c of circles) d = Math.min(d, Math.hypot(x - c[0], z - c[1]) - c[2]);
    for (const P of polys) d = Math.min(d, sdPoly(x, z, P));
    return d;
  };
  H.hazD = function (x, z) {
    let d = 1e9;
    for (const o of H.haz) {
      let e;
      if (o.k === 'p') e = sdPoly(x, z, o.P);
      else if (o.k === 'c') e = Math.hypot(x - o.x, z - o.z) - o.r;
      else { const dx = x - o.x, dz = z - o.z; e = sdBox(dx * o.c + dz * o.s, -dx * o.s + dz * o.c, o.hx, o.hz); }
      if (o.not) e = Math.max(e, o.not[2] - Math.hypot(x - o.not[0], z - o.not[1]));
      if (e < d) { d = e; H._hk = o.kind; }
    }
    return d;
  };
  H.lane = H.haz.length ? (x, z) => Math.min(H.laneP(x, z), H.hazD(x, z)) : H.laneP;
  H.obsD = function (x, z) {
    let d = 1e9;
    for (const o of H.obs) {
      if (o.k === 'c') d = Math.min(d, Math.hypot(x - o.x, z - o.z) - o.r);
      else { const dx = x - o.x, dz = z - o.z; d = Math.min(d, sdBox(dx * o.c + dz * o.s, -dx * o.s + dz * o.c, o.hx, o.hz)); }
    }
    return d;
  };
  H.D = function (x, z) { return Math.max(H.lane(x, z), -H.obsD(x, z)); };
  H.h = function (x, z) {
    if (!hfn) return BASE + (def.lift || 0);
    const q = path.st(x, z); return BASE + (def.lift || 0) + hfn(q.s, q.t, L, x, z);
  };
  return H;
}
HOLES[12].heartGreen = true;
const holes = HOLES.map(buildHole);

/* ---------------- ball physics ---------------- */
function gradD(H, x, z) {
  const e = 0.01;
  const nx = H.D(x + e, z) - H.D(x - e, z), nz = H.D(x, z + e) - H.D(x, z - e);
  const l = Math.hypot(nx, nz) || 1; return [nx / l, nz / l];
}
/* One fixed physics step. b = {x,z,vx,vz}. Returns null, 'stop', 'sunk', 'pipe' or 'out'. ev(type, strength) reports impacts. */
function step(H, b, dt, time, ev) {
  const x = b.x, z = b.z, e = 0.04;
  const hx = (H.h(x + e, z) - H.h(x - e, z)) / (2 * e), hz = (H.h(x, z + e) - H.h(x, z - e)) / (2 * e);
  const k = G * (5 / 7) / (1 + hx * hx + hz * hz);
  let ax = -k * hx, az = -k * hz;
  if (H.bowl) { // the sugar bowl spins the ball
    const dx = x - H.bowl.x, dz = z - H.bowl.z, d = Math.hypot(dx, dz);
    if (d < H.bowl.r && d > 0.05) { const sp = 1.4 * (d / H.bowl.r), pull = 2.6; ax += -dz / d * sp - dx / d * pull; az += dx / d * sp - dz / d * pull; }
    if (d < 0.42) return 'pipe';
  }
  b.vx += ax * dt; b.vz += az * dt;
  let v = Math.hypot(b.vx, b.vz);
  if (v > 0) { const nv = Math.max(0, v - (ROLL + DRAG * v) * dt); b.vx *= nv / v; b.vz *= nv / v; v = nv; }
  b.x += b.vx * dt; b.z += b.vz * dt;
  let cnx = 0, cnz = 0;
  for (let it = 0; it < 3; it++) {
    const d = H.D(b.x, b.z);
    if (d <= -R) break;
    const [nx, nz] = gradD(H, b.x, b.z); cnx = nx; cnz = nz;
    b.x -= nx * (d + R); b.z -= nz * (d + R);
    const vn = b.vx * nx + b.vz * nz;
    if (vn > 0) { b.vx -= (1 + E) * vn * nx; b.vz -= (1 + E) * vn * nz; b.vx *= 0.985; b.vz *= 0.985; if (ev && vn > 0.25) ev('wall', vn); }
  }
  for (const m of H.movers) {
    const P = m.pos(time), mx = P[0], mz = P[1];
    let nx, nz, pen;
    if (m.r) { const dx = b.x - mx, dz = b.z - mz, d = Math.hypot(dx, dz); pen = m.r + R - d; if (pen <= 0 || d < 1e-4) continue; nx = dx / d; nz = dz / d; }
    else { // oriented box
      const c = Math.cos(P[4]), s = Math.sin(P[4]), dx = b.x - mx, dz = b.z - mz, lx = dx * c + dz * s, lz = -dx * s + dz * c;
      const d = sdBox(lx, lz, m.hx, m.hz); pen = R - d; if (pen <= 0) continue;
      const e = 0.005, gx = sdBox(lx + e, lz, m.hx, m.hz) - sdBox(lx - e, lz, m.hx, m.hz), gz = sdBox(lx, lz + e, m.hx, m.hz) - sdBox(lx, lz - e, m.hx, m.hz), gl = Math.hypot(gx, gz) || 1;
      nx = (gx * c - gz * s) / gl; nz = (gx * s + gz * c) / gl;
    }
    b.x += nx * pen; b.z += nz * pen;
    const w = P[6] || 0, cvx = P[2] - w * (b.z - mz), cvz = P[3] + w * (b.x - mx);
    const rv = (b.vx - cvx) * nx + (b.vz - cvz) * nz;
    if (rv < 0) { b.vx -= (1 + 0.55) * rv * nx; b.vz -= (1 + 0.55) * rv * nz; if (ev) ev(m.kind === 'sheep' ? 'sheep' : 'mover', -rv); }
  }
  if (H.haz.length && H.laneP(b.x, b.z) > 0.04 && H.hazD(b.x, b.z) < 0) return H._hk === 'oob' ? 'oob' : 'water';
  if (H.D(b.x, b.z) > 0.2 || !isFinite(b.x)) return 'out';
  // cup
  const cx = b.x - H.cup[0], cz = b.z - H.cup[1], dc = Math.hypot(cx, cz);
  v = Math.hypot(b.vx, b.vz);
  if (dc < CUPR) {
    const lim = 1.4 + 4.6 * Math.sqrt(Math.max(0, 1 - (dc / CUPR) ** 2));
    if (v < lim) return 'sunk';
    if (!b.lip) { // lip-out: the far edge kicks it sideways and steals speed
      b.lip = 0.12; const side = Math.sign(cx * b.vz - cz * b.vx) || 1, ang = side * 0.35 * (1 - dc / CUPR + 0.3);
      const c = Math.cos(ang), s = Math.sin(ang), vx = b.vx * c - b.vz * s, vz = b.vx * s + b.vz * c;
      b.vx = vx * 0.82; b.vz = vz * 0.82; if (ev) ev('lip', v);
    }
  }
  if (b.lip) b.lip = Math.max(0, b.lip - dt);
  if (v < 0.11) { // at rest unless gravity can overcome rolling friction (a wall takes the push into it)
    let gx = ax, gz = az; const an = gx * cnx + gz * cnz; if (an > 0) { gx -= an * cnx; gz -= an * cnz; }
    if (Math.hypot(gx, gz) < ROLL * 1.02) { b.vx = b.vz = 0; return 'stop'; }
  }
  return null;
}

/* ---------------- landscape data from the site plan ---------------- */
const SITE = {
  W: 200, Dp: 145,
  STREAM: smoothPts([[46,38],[56,46],[66,56],[82,62],[100,60],[118,66],[132,78],[146,82],[163,84]], 8),
  POND: pathFromSvg('M163,58 C176,51 193,53 196,63 L196,108 C191,117 172,118 164,109 C157,98 158,72 163,58Z', 10),
  LIDO: pathFromSvg('M119,127 Q118,124 122,124 L163,124 Q168,125 168,130 L168,138 Q167,142 162,142 L122,142 Q119,142 119,139Z'.replace(/Q([\d.]+),([\d.]+) ([\d.]+),([\d.]+)/g, (m, a, b, c, d) => `C${a},${b} ${a},${b} ${c},${d}`), 4),
  MOUNTAIN: pathFromSvg('M4,10 C6,3 22,1 38,3 C50,5 54,16 52,28 C50,40 40,48 26,47 C12,46 3,38 4,24Z', 10),
  PATHS: [
    [[124,101],[146,101],[153,102],[161,112],[167,122],[171,134],[176,140],[184,140],[184,117]],
    [[143,101],[143,74],[146,61],[152,53],[162,45],[168,40],[181,36],[183,14],[185,10]],
    [[146,61],[151,59]],
    [[178,14],[160,15],[155,26],[147,29],[141,22],[141,18],[118,18],[110,29],[100,28],[74,28],[66,20],[64,16],[58,16],[40,14],[28,18],[20,22],[16,32],[22,46],[12,52],[12,60],[20,62.5],[40,62.5],[43,74],[46,79],[46,90],[18,90],[17,100],[18,104],[18,130],[30,129],[38,124],[51,121],[51,100],[55,80],[58,72],[64,62],[68,54],[72,47],[76,39.5],[104,39.5],[122,47],[125,49]],
    [[125,49],[123,56],[127,64],[121,72],[120,82],[129,89],[129,99],[84,99]],
    [[84,82],[78,86],[77.5,101],[84,101]],
    [[76,122],[84,122]]
  ],
  FOOTBRIDGES: [[68,54,-60],[143,82,0],[121.5,70,-55]],
  OLIVES: [[86,70,3],[96,74,2.8],[108,73,3],[78,74,2.6],[114,58,2.4]],
  PINES: [[150,41,4.6],[140,47,3.2],[192,125,3.6],[132,63,2.4],[194,30,2.6]],
  BEECH: [[28,100,3.4],[38,104,3.2],[30,111,3.6],[42,113,3],[26,121,2.8],[36,96,2.6],[5,112,2.8],[4,98,2.6]],
  MPINES: [[48,20],[6,40],[44,42],[36,40],[5,9]]
};
SITE.mountainH = function (x, z) {
  const d = sdPoly(x, z, SITE.MOUNTAIN); if (d > 0) return 0;
  const u = Math.min(1, -d / 16), cx = x - 26, cz = z - 22;
  return 6.4 * smooth(0, 1, u) * (1 - 0.15 * Math.hypot(cx, cz) / 25) + 0.4 * Math.sin(x * 0.7) * Math.cos(z * 0.6) * u;
};

const courses = {
  roseto: { key: 'roseto', name: 'Abruzzo', town: 'Roseto degli Abruzzi', holes, SITE, par: holes.reduce((a, h) => a + h.par, 0) }
};
function register(key, meta, defs, site) {
  const hs = defs.map(buildHole);
  courses[key] = Object.assign({ key, holes: hs, SITE: site, par: hs.reduce((a, h) => a + h.par, 0) }, meta);
  return courses[key];
}
const API = { BASE, R, CUPR, MAXV, holes, step, SITE, sdPoly, sdSeg, sdBox, smooth, bump, clamp, Path, smoothPts, pathFromSvg, buildHole, courses, register };
if (typeof module !== 'undefined') module.exports = API; else root.Course = API;
})(this);
