// v2.0 Landkarte und Navi (PLAN 22.12.2026 „v2.0 Landkarte“, „v2.0 Navi“): ganze Welt von oben, eigene Position, Orte zum Antippen.
// Das Navi führt den Strassen nach; der Hof ist unten rechts vergrössert, weil dort fünf Orte nah beieinander liegen.
import { ORTE, GRENZE, ZIEL, SCHEUNE_LAGER, WERKSTATT, HALLE, STRASSEN, FELDER, HOF, HUEGEL, SPIEL, BAHN } from './welt.js';
import { HAEUSER, NACHBARHOEFE } from './gebaeude.js';

const mitte = b => ({ x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 });
// Ziele für Karte und Navi; r = Ankunft in m, hof = im vergrösserten Ausschnitt, l = Beschriftung ('l' links, 'o' oben, 'u' unten, sonst rechts)
export const KARTEN_ORTE = {
  werkstatt: { ...mitte({ ...WERKSTATT, x0: -26 }), r: 9, f: '#c8452f', hof: true, l: 'l' },
  tankstelle: { ...mitte(ORTE.tankstelle), r: 8, f: '#2f7ed8', hof: true },
  scheune: { x: SCHEUNE_LAGER.zielX + 8, z: SCHEUNE_LAGER.zielZ, r: 8, f: '#8a3324', hof: true, l: 'l' },
  sandplatz: { ...mitte(ORTE.sandplatz), r: 8, f: '#c99a17', hof: true },
  holzplatz: { ...mitte(ORTE.holzplatz), r: 8, f: '#7a5230', hof: true },
  stall: { ...mitte(ORTE.stall), r: 9, f: '#7a5230', l: 'u' },
  muehle: { ...mitte(ORTE.muehle), r: 12, f: '#7a5230' },
  wald: { x: 178, z: -115, r: 12, f: '#2f6b34', l: 'o' },
  sandgrube: { x: -200, z: -100, r: 14, f: '#c99a17', l: 'o' },
  wasserstelle: { ...mitte(ORTE.wasserstelle), r: 9, f: '#2f7ed8' },
  traenke: { ...mitte(ORTE.traenke), r: 9, f: '#2f7ed8' },
  weide: { x: ORTE.weide.gatter.x + 6, z: ORTE.weide.gatter.z, r: 9, f: '#2f6b34', l: 'l' },
  huegel: { x: ZIEL.x, z: ZIEL.z, r: 10, f: '#e8862a', l: 'l' },
  zeitfahren: { ...ORTE.rundkurs.start, r: 10, f: '#33261a', l: 'u' },
  funpark: { x: SPIEL.tor.x, z: SPIEL.tor.z + 4, r: 12, f: '#c8452f' }
};

// ---- Wegenetz: Mittellinien der Strassen, Weg über den Hof und zum Stall ----
const K = { nw: [-80, -160], nm: [40, -160], no: [160, -160], ow: [160, -115], o: [160, 0], so: [160, 160], sm: [40, 160], sw: [-80, 160], w: [-80, 0], hof: [-16, 0], hofW: [-21, 0], stall1: [-20, 36], stall2: [-34, 52],
  muehle: [40, -178], wald: [180, -115], west: [-166, 0], westN: [-166, -150], westS: [-166, 154], hofO: [4, 0] };
const KANTEN = [['nw', 'nm'], ['nm', 'no'], ['no', 'ow'], ['ow', 'o'], ['o', 'so'], ['so', 'sm'], ['sm', 'sw'], ['sw', 'w'], ['w', 'nw'], ['w', 'hofW'], ['hofW', 'hof'], ['hof', 'hofO'], ['hofO', 'o'], ['hofW', 'stall1'], ['stall1', 'stall2'],
  ['nm', 'muehle'], ['ow', 'wald'], ['w', 'west'], ['west', 'westN'], ['west', 'westS']];
const weit = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// nächster Punkt auf dem Wegenetz: { p, kante, d }
function zurStrasse(x, z) {
  let best = null;
  for (const k of KANTEN) {
    const a = K[k[0]], b = K[k[1]], l = weit(a, b);
    const t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / (l * l)));
    const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], d = weit(p, [x, z]);
    if (!best || d < best.d) best = { p, kante: k, d };
  }
  return best;
}
// Route als Punkte [x, z] von (x, z) zum Ziel; abseits der Strasse (über 14 m) oder ganz nah: direkt
export function route(x, z, ziel) {
  const von = [x, z], nach = [ziel.x, ziel.z], s = zurStrasse(x, z), e = zurStrasse(ziel.x, ziel.z);
  if (s.d > 14 || weit(von, nach) < 35) return [von, nach];
  if (s.kante === e.kante) return [von, s.p, e.p, nach];
  const d = {}, vor = {}, offen = new Set(Object.keys(K));
  for (const k of offen) d[k] = Infinity;
  for (const k of s.kante) d[k] = weit(s.p, K[k]);
  while (offen.size) {
    let n = null;
    for (const k of offen) if (n === null || d[k] < d[n]) n = k;
    offen.delete(n);
    for (const [a, b] of KANTEN) {
      const m = a === n ? b : b === n ? a : null;
      if (m && d[n] + weit(K[n], K[m]) < d[m]) { d[m] = d[n] + weit(K[n], K[m]); vor[m] = n; }
    }
  }
  const [a, b] = e.kante, ende = d[a] + weit(K[a], e.p) < d[b] + weit(K[b], e.p) ? a : b, weg = [];
  for (let k = ende; k; k = vor[k]) weg.unshift(K[k]);
  return [von, s.p, ...weg, e.p, nach];
}
export const laenge = r => r.reduce((s, p, i) => (i ? s + weit(p, r[i - 1]) : 0), 0);
// Punkt, zu dem der Pfeil zeigt: die nächste Abzweigung, an der es nicht schon vorbei ist
export function naechster(r) {
  const p = r.find((q, i) => i > 0 && weit(q, r[0]) > 12) || r[r.length - 1];
  return { x: p[0], z: p[1] };
}

// ---- Zeichnen ----
const W = GRENZE.x1 - GRENZE.x0, H = GRENZE.z1 - GRENZE.z0;
export const KARTE_FORM = W / H;
const LUPE = { x0: -94, x1: 62, z0: -29, z1: 33, bx: 26, bz: 207, b: 268 };   // Ausschnitt Hof; Lage und Breite auf der Karte (in m)

export class Karte {
  constructor(leinwand, namen, waehle) {
    this.c = leinwand; this.namen = namen; this.marken = [];
    leinwand.addEventListener('click', e => {
      const r = leinwand.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      let best = null, bd = 34;
      for (const m of this.marken) { const d = Math.hypot(m.x - x, m.y - y); if (d < bd) { bd = d; best = m.id; } }
      if (best) waehle(best);
    });
  }
  // l: { x, z, r (Blickrichtung), andere: Mitspieler [{ x, z, name, farbe }], fuss, traktor: {x, z}, ziel (Aufgabe) oder null, route oder null, navi (id) }; t: Zeit in s fürs Blinken
  zeichne(l, t) {
    const c = this.c, b = c.clientWidth, h = c.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!b || !h) return;
    if (c.width !== Math.round(b * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(b * dpr); c.height = Math.round(h * dpr); this.grund = null; }
    const g = c.getContext('2d'), s = b / W;
    this.marken = [];
    // Der Untergrund ändert sich nie: einmal zeichnen
    if (!this.grund) {
      this.grund = document.createElement('canvas'); this.grund.width = c.width; this.grund.height = c.height;
      const q = this.grund.getContext('2d'); q.scale(dpr, dpr); this.welt(q, (x, z) => [(x - GRENZE.x0) * s, (z - GRENZE.z0) * s], s, false);
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.grund, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const p = (x, z) => [(x - GRENZE.x0) * s, (z - GRENZE.z0) * s];
    this.lebend(g, p, s, l, t, false);
    // Lupe: Hof vergrössert
    const L = LUPE, f = L.b / (L.x1 - L.x0), [lx, ly] = p(L.bx, L.bz), lb = L.b * s, lh = (L.z1 - L.z0) * f * s, sl = s * f, pl = (x, z) => [lx + (x - L.x0) * sl, ly + (z - L.z0) * sl];
    g.save(); g.beginPath(); g.roundRect(lx, ly, lb, lh, 8); g.fillStyle = '#7fae5b'; g.fill(); g.clip();
    this.welt(g, pl, sl, true); this.lebend(g, pl, sl, l, t, true);
    g.restore();
    g.strokeStyle = '#fff8e6'; g.lineWidth = 3; g.beginPath(); g.roundRect(lx, ly, lb, lh, 8); g.stroke();
    const [hx, hy] = p(L.x0, L.z0), hb = (L.x1 - L.x0) * s, hh = (L.z1 - L.z0) * s; g.lineWidth = 2; g.strokeRect(hx, hy, hb, hh);
    g.beginPath(); g.moveTo(hx + hb, hy + hh); g.lineTo(lx + lb * 0.45, ly); g.stroke();
  }
  welt(g, p, s, lupe) {
    const kasten = (o, f) => { const [x, y] = p(o.x0, o.z0); g.fillStyle = f; g.fillRect(x, y, (o.x1 - o.x0) * s, (o.z1 - o.z0) * s); };
    const kreis = (x, z, r, f) => { const [a, b] = p(x, z); g.fillStyle = f; g.beginPath(); g.arc(a, b, r * s, 0, 7); g.fill(); };
    if (!lupe) kasten(GRENZE, '#7fae5b');
    // Hügel mit Höhenlinien, Felder, Weide, Sandgrube, Wald, Teich, Funpark
    for (const [r, f] of [[62, '#93bb68'], [42, '#a8c877'], [22, '#bdd58a']]) kreis(HUEGEL.x, HUEGEL.z, r, f);
    for (const f of FELDER) kasten(f, f.art === 'stoppel' ? '#d8c27c' : '#8a6642');
    kasten(ORTE.grubberfeld, '#a5845a'); kasten(ORTE.sandgrube, '#e0c88e');
    kasten(ORTE.weide, '#93c46a'); { const [x, y] = p(ORTE.weide.x0, ORTE.weide.z0); g.strokeStyle = '#7a5230'; g.lineWidth = 1.5; g.strokeRect(x, y, (ORTE.weide.x1 - ORTE.weide.x0) * s, (ORTE.weide.z1 - ORTE.weide.z0) * s); }
    for (let i = 0; i < 90; i++) kreis(208 + (i * 37 % 83), -224 + (i * 61 % 188), 7, i % 3 ? '#3f7a42' : '#4f8c4c');
    kreis(ORTE.wasserstelle.x0 - 12, mitte(ORTE.wasserstelle).z, 9, '#4d93bd');
    kasten(SPIEL, '#f0dba8');
    const [bx, by] = p(BAHN.mx - BAHN.hx, BAHN.mz - BAHN.hz); g.strokeStyle = '#6b6e73'; g.lineWidth = BAHN.breite * s; g.beginPath(); g.roundRect(bx, by, BAHN.hx * 2 * s, BAHN.hz * 2 * s, BAHN.r * s); g.stroke();
    // Strassen mit hellem Rand, Hof
    kasten(HOF, '#b9b2a3');
    for (const e of [1.5, 0]) for (const [x0, z0, x1, z1] of STRASSEN) kasten({ x0: x0 - e, z0: z0 - e, x1: x1 + e, z1: z1 + e }, e ? '#f3efe4' : '#6b6e73');
    kasten({ x0: -170, x1: -162, z0: 138, z1: 152 }, '#b9b2a3');
    // Gebäude
    const L = SCHEUNE_LAGER, S = ORTE.stall, M = ORTE.muehle, T = ORTE.tankstelle;
    kasten({ x0: L.x0 - 0.6, x1: L.x1 + 0.6, z0: L.z0 - 0.6, z1: L.z1 + 0.6 }, '#8a3324'); kasten(HALLE, '#e8b84a'); kasten(T, '#2f7ed8');
    kasten(ORTE.sandplatz, '#e0c88e'); kasten(ORTE.holzplatz, '#a5845a');
    kasten({ x0: S.x0 - 14, x1: S.x0, z0: S.z0, z1: S.z1 }, '#8a3324'); kasten({ x0: M.x0 + 1, x1: M.x1 - 1, z0: M.z0 - 13, z1: M.z0 - 1 }, '#8a3324');
    for (const [x, z] of HAEUSER) kasten({ x0: x - 5, x1: x + 5, z0: z - 5, z1: z + 5 }, '#a8452f');
    for (const N of NACHBARHOEFE) { kasten({ x0: N.x - 20, x1: N.x - 10, z0: N.z - 5, z1: N.z + 5 }, '#a8452f'); const z = N.z + N.s * 4; kasten({ x0: N.x - 3, x1: N.x + 15, z0: z - 5, z1: z + 5 }, '#4e7a55'); }
  }
  lebend(g, p, s, l, t, lupe) {
    const linie = (farbe, dick) => { g.strokeStyle = farbe; g.lineWidth = dick; g.lineJoin = g.lineCap = 'round'; g.beginPath(); l.route.forEach((q, i) => { const [x, y] = p(...q); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); };
    if (l.route) { linie('#ffffff', lupe ? 9 : 7); linie('#1f6fe0', lupe ? 6 : 4.5); }
    const gr = Math.max(11, Math.min(15, this.c.clientWidth / 42));
    for (const [id, o] of Object.entries(KARTEN_ORTE)) {
      if (!!o.hof !== lupe) continue;
      const [x, y] = p(o.x, o.z), r = gr * 0.5;
      this.marken.push({ id, x, y });
      g.fillStyle = id === l.navi ? '#1f6fe0' : o.f; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke();
      g.font = `700 ${gr}px Barlow, system-ui, sans-serif`; g.textBaseline = 'middle';
      g.textAlign = o.l === 'l' ? 'right' : o.l === 'o' || o.l === 'u' ? 'center' : 'left';
      const tx = x + (o.l === 'l' ? -r - 4 : o.l === 'o' || o.l === 'u' ? 0 : r + 4), ty = y + (o.l === 'o' ? -gr * 1.1 : o.l === 'u' ? gr * 1.15 : 0);
      g.lineJoin = 'round'; g.lineWidth = 3.5; g.strokeStyle = '#fffaf0'; g.strokeText(this.namen[id], tx, ty); g.fillStyle = '#33261a'; g.fillText(this.namen[id], tx, ty);
    }
    // Ziel der laufenden Aufgabe blinkt
    if (l.ziel) { const [x, y] = p(l.ziel.x, l.ziel.z), q = 0.5 + 0.5 * Math.sin(t * 5); g.strokeStyle = `rgba(255,180,0,${0.35 + 0.65 * q})`; g.lineWidth = 4; g.beginPath(); g.arc(x, y, gr * (0.8 + 0.5 * q), 0, 7); g.stroke(); }
    if (l.fuss) { const [x, y] = p(l.traktor.x, l.traktor.z), a = gr * 0.55; g.fillStyle = '#c8261b'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.roundRect(x - a, y - a, a * 2, a * 2, 3); g.fill(); g.stroke(); }
    for (const a of l.andere || []) {
      const [x, y] = p(a.x, a.z), r = gr * 0.55;
      g.fillStyle = a.farbe; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke();
      g.font = `700 ${gr}px Barlow, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3.5; g.strokeText(a.name, x, y - gr * 1.2); g.fillStyle = '#7b2fd1'; g.fillText(a.name, x, y - gr * 1.2);
    }
    // Pfeil: eigene Position und Blickrichtung
    const [x, y] = p(l.x, l.z), a = gr * 0.95;
    g.save(); g.translate(x, y); g.rotate(-l.r); g.beginPath(); g.moveTo(0, -a); g.lineTo(a * 0.75, a * 0.8); g.lineTo(0, a * 0.4); g.lineTo(-a * 0.75, a * 0.8); g.closePath();
    g.fillStyle = l.fuss ? '#7b2fd1' : '#e01f14'; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.lineJoin = 'round'; g.stroke(); g.fill(); g.restore();
  }
}
