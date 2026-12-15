/* Mini Golf World Tour: the Toscana course (data and physics shapes; no rendering).
   Same lot and units as Roseto: feet, x = east, z = south, origin at the NW corner. */
(function (root) {
'use strict';
const C = typeof module !== 'undefined' ? require('./course.js') : root.Course;
const { smooth, bump, pathFromSvg, smoothPts } = C;

/* ---------------- landscape ---------------- */
const SITE = {
  ARNO: [[262, 58]].concat(pathFromSvg('M200,62 C186,64 176,67 160,65 C146,63 136,52 126,44 C116,38 100,37 84,40 C70,43 60,52 50,58 C44,62 40,66 34,70', 8)),
  ARNO_W: 8.6,
  SEA: pathFromSvg('M3,70 C16,63 38,65 40,82 L40,114 C36,124 12,125 3,118 Z', 10),
  HILL: { x: 100, z: 82, r: 27, h: 3.0 },
  CAMPO: { x: 88, z: 76, r: 8.6 },
  CASALE: [192, 78]
};
SITE.hillH = (x, z) => { const d = Math.hypot((x - SITE.HILL.x) * 0.95, z - SITE.HILL.z); return SITE.HILL.h * smooth(SITE.HILL.r, 4, d); };
const P0 = SITE.CAMPO;
const shell = []; for (let i = 0; i <= 28; i++) { const a = -Math.PI / 2 + Math.PI * i / 28; shell.push([P0.x + Math.cos(a) * P0.r, P0.z + Math.sin(a) * P0.r]); }

const TERRA = '#b9643b', TRAV = '#e9dfc8';
const D = (lx, ly, r) => [lx, ly, r];
const cypressPosts = []; for (let s = 3; s <= 36.2; s += 2.3) for (const y of [-2.2, 2.2]) cypressPosts.push({ f: s / 42, c: D(0, y, 0.36), pin: 1, cyp: 1 });

const HOLES = [
{ it: 'Il Ponte Vecchio', en: 'The old bridge', place: 'Firenze', par: 2, w: 4.4, p: [[168,78],[168,57],[160,50]], wall: 'gilded', felt: '#4f8a3e', zone: 'fi', wallFloor: 0.0,
  haz: [{ f: 12.6 / 31.6, b: [-1.35, 1.35, 1.95, 7.5], kind: 'water' }],
  play: ['The lane crosses the Arno inside the covered bridge, under the Vasari Corridor', "Gilded goldsmiths' shopfronts form both bumpers", "Mid-bridge the shops open onto Cellini's terrace: roll through and you are in the Arno"],
  story: "Rebuilt in stone in 1345 after a flood, the bridge first held butchers' shops; in 1593 Grand Duke Ferdinando I moved the goldsmiths in. Vasari's raised corridor of 1565 runs along its top so the Medici could cross the river unseen. It was the only bridge in Florence left standing in 1944.",
  h(s) { return 0.3 * bump(s, 12.6, 11); } },
{ it: 'La Cupola', en: "Brunelleschi's dome", place: 'Piazza del Duomo, Firenze', par: 3, w: 4.6, p: [[150,44],[160,30],[176,26]], wall: 'marble', felt: '#4f8a3e', zone: 'fi',
  dome: [155.8, 35.9, 4.3],
  obs: [{ f: .79, c: D(0, -0.35, .72), font: 1 }],
  play: ["Tee off at the foot of Giotto's striped bell tower", 'The lane climbs a terracotta dome with white marble ribs: too soft rolls back, too hard slides off', 'Bank round the octagonal font to a green before the gilded Gates of Paradise'],
  story: "Filippo Brunelleschi raised the cathedral dome between 1420 and 1436 without wooden centring, laying the bricks in a self-supporting herringbone pattern. Giotto's bell tower is faced in white, green and pink marble, and Michelangelo is said to have called Ghiberti's bronze Baptistery doors the Gates of Paradise.",
  h(s, t, L, x, z) { const r = Math.hypot(x - 155.8, z - 35.9); return 0.66 * smooth(4.3, 0, r); },
  paint(H, x, z, c, k) { const dx = x - 155.8, dz = z - 35.9, r = Math.hypot(dx, dz); if (r > 4.5) return; const m = 1 - smooth(4.0, 4.5, r); c.lerp(k.set(TERRA), m); const a = Math.atan2(dz, dx), u = Math.abs(((a / (Math.PI / 4)) % 1 + 1) % 1 - 0.5); if (u > 0.44 && r < 4.3 && r > 0.5) c.lerp(k.set(TRAV), 0.9); if (r < 0.55) c.set(TRAV); } },
{ it: 'Piazza della Signoria', en: 'The town square', place: 'Firenze', par: 3, w: 5.4, p: [[162,12],[134,12],[126,22]], wall: 'stone', felt: '#4f8a3e', zone: 'fi', signSide: 1,
  obs: [{ f: .15, c: D(0, -1.55, .55), david: 1 }, { f: 28 / 40.8, c: D(0, 0, 1.2), neptune: 1 }],
  play: ['Putt past David, standing guard at the door of Palazzo Vecchio', 'Bank off the rim of the Neptune fountain, il Biancone, at the corner', 'Finish under the three great arches of the Loggia dei Lanzi, beside Perseus'],
  story: "Piazza della Signoria has been Florence's civic heart since the Middle Ages. A copy of Michelangelo's David has stood at the Palazzo Vecchio door since 1910, Ammannati's white Neptune fountain was nicknamed il Biancone, and Cellini's bronze Perseus holds up Medusa's head in the Loggia." },
{ it: 'Il Porcellino', en: 'The lucky boar', place: 'Mercato Nuovo, Firenze', par: 2, w: 4.2, p: [[116,14],[100,14],[95,23]], wall: 'timber', felt: '#4f8a3e', zone: 'fi',
  obs: [{ f: .3, b: [-1.1, 1.1, 0.95, 2.2], stall: 1 }, { f: .52, b: [-1.0, 1.0, -2.2, -0.95], stall: 1 }, { f: 1 - 0.95 / 26.3, c: D(0, 0.78, .26), leg: 1 }, { f: 1 - 0.95 / 26.3, c: D(0, -0.78, .26), leg: 1 }],
  grate: 1, noFlag: 1,
  play: ['A market lane between leather and straw-hat stalls', 'Putt between the front legs of the giant bronze boar', 'The cup is the grate under its snout: drop in for luck'],
  story: "Pietro Tacca's bronze boar at the Mercato Nuovo has a snout rubbed golden by visitors. Tradition says to put a coin in its mouth: if it falls through the grate below, you will come back to Florence." },
{ it: 'Il Marmo di Carrara', en: 'The marble quarry', place: 'Carrara, Alpi Apuane', par: 3, w: 4.6, p: [[78,9],[56,8],[44,18]], wall: 'marble', felt: '#5a8f45', zone: 'ap',
  movers: [{ k: 'slide', f: 12 / 37.6, y0: -1.55, y1: 1.55, period: 4.6, hx: 0.6, hz: 0.5, block: 1 }],
  play: ['Climb three white marble quarry benches', 'A cut marble block slides across the lane on its rails', 'Green at the foot of the quarry face'],
  story: 'White marble has been cut from the Apuan Alps above Carrara since Roman times, and the scarred white peaks look like snow from the coast. Michelangelo travelled there himself to choose his blocks.',
  h(s) { return [8, 16.5, 25].reduce((a, e) => a + 0.2 * smooth(e - 0.45, e + 0.45, s), 0); },
  paint(H, x, z, c, k) { const q = H.path.st(x, z); for (const e of [8, 16.5, 25]) { const m = bump(q.s, e, 0.55); if (m > 0) c.lerp(k.set('#dcd8cf'), m * 0.85); } } },
{ it: 'La Torre Pendente', en: 'The leaning tower', place: 'Pisa', par: 3, w: 4.6, p: [[30,28],[20,42],[26,54]], wall: 'marble', felt: '#4f8a3e', zone: 'ap',
  obs: [{ f: .62, c: D(0, -0.7, .72), drum: 1 }],
  play: ['The green tilts toward the tower, like the tower itself', 'Putt round the white marble drum', "The cathedral's arcades stand behind the cup"],
  story: 'Begun in 1173, the bell tower of Pisa started to lean within five years, its foundations sinking into soft river clay. Work between 1990 and 2001 eased the tilt from about 5.5 degrees to about 4.',
  h(s, t, L) { return -0.052 * t * smooth(.52 * L, .7 * L, s); } },
{ it: 'Il Viale dei Cipressi', en: 'The cypress avenue', place: 'Bolgheri', par: 3, w: 4.4, p: [[56,64],[56,106]], wall: 'hedge', felt: '#4f8a3e', zone: 'co',
  obs: cypressPosts,
  haz: [{ f: 19.6 / 42, b: [-16.6, 16.6, 2.05, 4.6], kind: 'oob' }, { f: 19.6 / 42, b: [-16.6, 16.6, -4.6, -2.05], kind: 'oob' }],
  play: ['The longest straight, between two rows of cypress trunks', 'Slip through a gap between the trunks and you are out of bounds', 'The little chapel of San Guido stands at the tee'],
  story: "A double row of cypresses runs nearly five kilometres from the chapel of San Guido up to Bolgheri. Giosuè Carducci made it famous in his 1874 poem Davanti San Guido, where the trees ask the poet to stay." },
{ it: "L'Isola d'Elba", en: "Napoleon's island", place: "Isola d'Elba", par: 3, w: 3.0, green: 4.4, p: [[46,114],[34,104],[22,96]], wall: 'drystone', felt: '#4f8a3e', zone: 'co',
  haz: [{ poly: SITE.SEA, kind: 'water', not: [22, 96, 5.0] }],
  play: ['An island green out in the sea', 'Reached by a narrow causeway with no walls', 'A lighthouse marks the island'],
  story: 'Napoleon was exiled to Elba in May 1814 and ruled the island for about ten months, building roads and planting vines, before slipping away in February 1815 for his Hundred Days.' },
{ it: 'Le Terme di Saturnia', en: 'The hot springs', place: 'Saturnia, Maremma', par: 3, w: 4.6, p: [[20,131],[44,136],[60,129]], wall: 'travertine', felt: '#3d9fc4', zone: 'co',
  play: ['The ball steps down four travertine pools', 'Each pool is a shallow bowl that slows the ball', 'Blue felt for the warm water, with rising steam'],
  story: 'At the Cascate del Mulino near Saturnia, sulphurous water at about 37 °C spills over terraces of white travertine into natural pools that are free to bathe in, day and night.',
  h(s, t, L) { const st = [.26, .48, .69].reduce((a, e) => a - 0.15 * smooth(e * L - 0.5, e * L + 0.5, s), 0.45); const bw = [.13, .37, .585, .85].reduce((a, e) => a - 0.05 * bump(s, e * L, 3.6), 0); return st + bw; },
  paint(H, x, z, c, k) { const q = H.path.st(x, z); for (const e of [.26, .48, .69]) { const m = bump(q.s, e * H.L - 0.15, 0.75); if (m > 0) c.lerp(k.set(TRAV), m); } } },
{ it: "La Val d'Orcia", en: 'The rolling valley', place: "San Quirico d'Orcia", par: 3, w: 4.6, p: [[70,134],[96,134],[104,122]], wall: 'drystone', felt: '#7c983e', zone: 'or',
  play: ['Four long, gentle hill swells', 'A ring of cypresses on a mound beside the lane', 'The chapel of Vitaleta behind the green'],
  story: "The Val d'Orcia was shaped as a farmed landscape in the Renaissance and painted by the Sienese school. Its cypress-topped knolls and lone chapels made it a UNESCO World Heritage site in 2004.",
  h(s, t, L) { return [.2, .34, .48, .62].reduce((a, f) => a + 0.14 * bump(s, f * L, 1.9), 0); },
  paint(H, x, z, c, k) { const q = H.path.st(x, z); const m = [.2, .34, .48, .62].reduce((a, f) => Math.max(a, bump(q.s, f * H.L, 1.9)), 0); c.lerp(k.set('#b5a24c'), m * 0.55); } },
{ it: 'Le Torri di San Gimignano', en: 'The towers', place: 'San Gimignano', par: 3, w: 4.8, p: [[112,137],[138,137]], wall: 'stone', felt: '#4f8a3e', zone: 'or',
  obs: [{ f: .28, b: [-0.65, 0.65, -1.65, -0.35], tower: 22 }, { f: .44, b: [-0.65, 0.65, 0.25, 1.55], tower: 18 }, { f: .6, b: [-0.6, 0.6, -1.2, 0], tower: 27 }, { f: .82, b: [-0.75, 0.75, -2.45, -0.95], tower: 34 }],
  play: ['Uphill through a field of towers', 'The tallest tower guards the left of the green', 'A narrow medieval street between the last two'],
  story: 'Rival families in medieval San Gimignano raised around 72 tower houses, each trying to outdo the last; 14 survive. The town has been a UNESCO World Heritage site since 1990.',
  h(s, t, L) { return 0.3 * smooth(0, 0.85 * L, s); } },
{ it: 'La Spada nella Roccia', en: 'The sword in the stone', place: 'San Galgano', par: 3, w: 4.6, p: [[144,130],[148,112],[138,102]], wall: 'brick', felt: '#4f8a3e', zone: 'or',
  obs: [{ f: .18, c: D(0, -1.15, .34), col: 1 }, { f: .3, c: D(0, 1.15, .34), col: 1 }, { f: .42, c: D(0, -1.15, .34), col: 1 }, { f: .955, c: D(0, 1.35, .32), sword: 1 }],
  play: ['Down the nave of a roofless Gothic abbey between its columns', 'Out through the low door and up to the round chapel', 'A sword in a stone stands beside the cup'],
  story: 'In 1180 the knight Galgano Guidotti gave up war and drove his sword into the rock at Montesiepi, where it still stands under a round chapel. The great Cistercian abbey below lost its roof centuries ago and is open to the sky.',
  h(s, t, L) { return 0.32 * smooth(.62 * L, .88 * L, s); } },
{ it: 'Il Duomo di Siena', en: 'The striped cathedral', place: 'Siena', par: 2, w: 4.4, p: [[128,104],[116,100],[108,90]], wall: 'marble', felt: '#2b2b2b', zone: 'si', lift: 0.9,
  obs: [{ f: .66, b: [-0.45, 0.45, -2.4, -0.6], facade: 1 }, { f: .66, b: [-0.45, 0.45, 0.6, 2.4], facade: 1 }],
  play: ['Tee off through the empty frame of the Facciatone, the unfinished giant nave', 'The lane runs over a floor striped black and white like the columns', "A short, exact putt through the cathedral's central door"],
  story: "Siena cathedral is banded in black and white marble, the colours of the city's shield, the balzana. In 1339 Siena began a vast new nave to make it the largest church in Christendom; the Black Death of 1348 stopped work, and the bare Facciatone wall still stands.",
  noGreenTint: 1,
  paint(H, x, z, c, k) { const q = H.path.st(x, z); if (Math.floor(q.s / 0.9) % 2) c.set('#ece6d6'); else c.set('#2e2d2b'); const de = Math.hypot(x - H.cup[0], z - H.cup[1]); if (de < 1.1) c.lerp(k.set('#4f8a3e'), 1 - smooth(0.9, 1.1, de)); } },
{ it: 'Il Palio', en: 'The horse race in the Campo', place: 'Piazza del Campo, Siena', par: 3, w: 4.2, green: 0, p: [[97,96],[93.5,80]], wall: 'brick', felt: '#4f8a3e', zone: 'si', lift: 2.4,
  polys: [shell], cup: [89.8, 76],
  movers: [0, 2.1, 4.2].map(ph => ({ k: 'ring', cx: P0.x, cz: P0.z, rad: 7.75, a0: 0, A: 1.2, om: 0.42, ph, r: 0.44, horse: 1 })),
  play: ['A shell-shaped piazza in nine fans, sloping down to the Palazzo Pubblico', 'A banked ring round the edge, like the race track: use it to curl round', 'Wooden horses ride the ring; the Torre del Mangia bell rings for an ace'],
  story: 'The Campo is paved in nine segments, recalling the Nine who governed Siena. On 2 July and 16 August ten of the seventeen contrade race bareback three times round it in about ninety seconds. The Torre del Mangia above was finished in 1348.',
  noGreenTint: 1,
  h(s, t, L, x, z) { const r = Math.hypot(x - P0.x, z - P0.z); if (r > P0.r) return 0.62; return 0.32 * r / P0.r + 0.3 * smooth(6.9, P0.r, r); },
  paint(H, x, z, c, k) { const dx = x - P0.x, dz = z - P0.z, r = Math.hypot(dx, dz); if (r > P0.r + 0.05 || dx < -0.1) return; c.set('#b07a5a'); const a = Math.atan2(dz, dx) + Math.PI / 2, u = a / (Math.PI / 9); if (r < 6.9 && Math.abs(u - Math.round(u)) < 0.06 * (8 / Math.max(r, 1))) c.set(TRAV); if (r > 6.9) c.lerp(k.set('#8c6a45'), smooth(6.9, 7.2, r)); if (Math.hypot(x - 89.8, z - 76) < 0.9) c.set('#4f8a3e'); } },
{ it: 'Le Contrade', en: 'The seventeen districts', place: 'Siena', par: 3, w: 4.0, smooth: 1, p: [[84,59],[96,58],[104,63],[110,71],[119,74]], wall: 'brick', felt: '#9c5a3c', zone: 'si',
  obs: [{ f: .36, c: D(0, .85, .5), fount: 'Nicchio' }, { f: .69, c: D(0, -.85, .5), fount: 'Onda' }],
  play: ['A narrow brick street winding downhill, hung with contrada flags', 'Each bend has a contrada fountain', 'The green is a little piazza with a she-wolf column'],
  story: 'Siena is divided into 17 contrade, each with its own animal emblem, colours, church and fountain. The she-wolf on columns round the city recalls the legend that Siena was founded by Senius, son of Remus.',
  h(s, t, L) { return 1.3 * (1 - smooth(.08 * L, .9 * L, s)); },
  paint(H, x, z, c, k) { const de = Math.hypot(x - H.cup[0], z - H.cup[1]); if (de < H.br) c.lerp(k.set('#4f8a3e'), 1 - smooth(H.br - 0.6, H.br, de)); } },
{ it: 'Il Gallo Nero', en: 'The black rooster', place: 'Chianti', par: 3, w: 4.6, p: [[132,82],[150,84],[156,94]], wall: 'drystone', felt: '#5e8f3a', zone: 'ch',
  obs: [{ f: .75, b: [-1.5, 1.5, -0.1, 0.1], vine: 1 }, { f: 1, c: D(-1.7, 0, .2), hub: 1 }],
  movers: [{ k: 'spin', f: 1, lx: -1.7, ly: 0, om: 1.05, hx: 1.35, hz: 0.1, rooster: 1 }],
  play: ['Down three vineyard terraces, each a ledge', 'A vine row splits the lower terrace in two', 'A black rooster weathervane turns its arm over the green'],
  story: 'By legend, Florence and Siena fixed their border with a race of riders who set off at cockcrow. Florence kept its black rooster hungry, it crowed before dawn, and the black rooster became the mark of Chianti Classico.',
  h(s, t, L) { return [.24, .46, .66].reduce((a, e) => a - 0.2 * smooth(e * L - 0.45, e * L + 0.45, s), 0.6); } },
{ it: 'La Via Francigena', en: "The pilgrims' road", place: 'Siena to Lucca', par: 4, w: 4.4, smooth: 1, p: [[166,100],[172,110],[164,121],[176,133],[190,127]], wall: 'travertine', felt: '#a8915e', zone: 'ch',
  obs: [{ f: .22, c: D(0, .9, .36), mile: 1 }, { f: .5, c: D(0, -1.0, .36), mile: 1 }, { f: .74, c: D(0, 1.0, .36), mile: 1 }],
  play: ["The longest hole, a winding gravel pilgrims' track", 'Stone milestones stand in the lane', 'A scallop-shell waymarker at each bend'],
  story: "Around 990 Sigeric, Archbishop of Canterbury, recorded the 79 stages of his journey home from Rome. His route through Tuscany became the Via Francigena, still walked by pilgrims today.",
  paint(H, x, z, c, k) { const de = Math.hypot(x - H.cup[0], z - H.cup[1]); if (de < H.br) c.lerp(k.set('#4f8a3e'), 1 - smooth(H.br - 0.5, H.br, de)); } },
{ it: 'La Cena', en: 'The harvest supper', place: 'A Chianti farmhouse', par: 3, w: 4.6, p: [[192,112],[186,96],[180,88]], wall: 'timber', felt: '#c2a25a', zone: 'ch',
  obs: [{ f: .765, b: [-1.6, 1.6, 1.15, 2.7], neck: 1 }, { f: .765, b: [-1.6, 1.6, -2.7, -1.15], neck: 1 }],
  play: ['A long supper table under string lights flanks the lane', 'Final putt down the neck of a giant straw-wrapped fiasco', 'An ace pops the cork'],
  story: 'The round ends at the table: bistecca alla fiorentina from Chianina cattle, and Chianti poured from the round, straw-wrapped bottle called a fiasco.' }
];

const META = {
  name: 'Toscana', town: 'Firenze to Siena', tagline: 'Diciotto buche attraverso la Toscana',
  sub: 'From the Ponte Vecchio to the Palio', palette: ['#c4572e', '#1d3527'], rule: 'rinascimento'
};
const course = C.register('toscana', META, HOLES, SITE);
if (typeof module !== 'undefined') module.exports = course;
})(this);
