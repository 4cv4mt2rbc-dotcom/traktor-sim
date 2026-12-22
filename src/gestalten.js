// Lieblingstraktor selbst gestalten (v2.0, PLAN 22.12.2026 „v2.0 Lieblingstraktor selbst gestalten“, „v2.0 Preise Gestalten“):
// malen auf Haube und Seiten, Emblem-Feld, Farben je Teil, Text, Auspuff wechseln. Umgestalten kostet nie etwas, nur Zusatzwerkzeug
// einmalig wenig. Keine Marken, keine Vorlagen echter Hersteller. Alles bleibt im Gerät (nichts wird hochgeladen).
import * as THREE from 'three';
import { T } from './texte.js';
import { ZUSATZ } from './wirtschaft.js';
import { AUSPUFF } from './laden.js';

// Standardfarben (gratis)
export const FARBEN = {
  weiss: '#f4f4f2', schwarz: '#1b1c1e', grau: '#8d949b', rot: '#d92b2b', orange: '#ee7a1a', gelb: '#f4d21f', gruen: '#2f8a3f', blau: '#1f5fcf'
};
export const PALETTE_MAX = 8;
const STIFT = 0.012;                          // Radius in Metern
const PINSEL = [0.035, 0.07, 0.14];           // klein, mittel, gross
const PINSEL_ID = ['klein', '', 'gross'];     // Zusatz, der dafür nötig ist
const SCHABLONEN = ['stern', 'flamme', 'herz', 'streifen'];
export const EMBLEM_FORMEN = ['rund', 'schild', 'sechseck', 'raute'];
export const TEILE = ['rumpf', 'dach', 'felgen', 'rahmen'];
const ALTE_TEXTFARBEN = ['#f4f4f2', '#1b1c1e', '#f4d21f', '#d92b2b', '#1d3fa8', '#b8bec6'];
export const TEXT = {
  max: 16,
  schriften: [
    { font: '700 {g}px Barlow, system-ui, sans-serif', breite: 1 },
    { font: '600 {g}px Barlow, system-ui, sans-serif', breite: 0.72 },
    { font: '600 {g}px system-ui, -apple-system, sans-serif', breite: 1 },
    { font: '700 {g}px Barlow, system-ui, sans-serif', breite: 1.4 },
    { font: '900 {g}px Impact, "Arial Black", sans-serif', breite: 1 },
    { font: '700 {g}px Georgia, "Times New Roman", serif', breite: 1 },
    { font: 'italic 700 {g}px "Snell Roundhand", "Segoe Script", "Brush Script MT", cursive', breite: 1 },
    { font: '700 {g}px "Courier New", Menlo, monospace', breite: 1 }
  ],
  groessen: [30, 42, 58]
};
const UNDO_MAX = 20;
export const textFilter = s => String(s || '').replace(/[^A-Za-z0-9ÄÖÜäöüß \-]/g, '').slice(0, TEXT.max);
export const farbeOk = f => typeof f === 'string' && /^#[0-9a-f]{6}$/.test(f);

// Text aus dem Spielstand prüfen; Stände aus v1.x (Stufen, Farbe als Nummer) werden übernommen
export function pruefeText(t) {
  const n = (v, max, d) => (Number.isInteger(v) && v >= 0 && v <= max ? v : d);
  t = t && typeof t === 'object' ? t : {};
  return {
    inhalt: textFilter(t.inhalt), schrift: n(t.schrift, TEXT.schriften.length - 1, 0),
    farbe: farbeOk(t.farbe) ? t.farbe : ALTE_TEXTFARBEN[n(t.farbe, 5, 0)],
    umriss: t.umriss === true, schatten: t.schatten === true,
    groesse: n(t.groesse, 2, 1), lage: n(t.lage, 2, 1), neigung: [-1, 0, 1].includes(t.neigung) ? t.neigung : 0
  };
}

// Farben mischen wie Malfarben (gewichtetes geometrisches Mittel je Kanal): Gelb + Blau = Grün, Rot + Gelb = Orange
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const hex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export function mische(a, b, t) {
  const A = rgb(a), B = rgb(b);
  return hex(A.map((v, i) => Math.exp(Math.log(Math.max(8, v)) * (1 - t) + Math.log(Math.max(8, B[i])) * t)));
}

// Kameras je Fläche (Traktor-Koordinaten: Position, Blickziel)
const ANSICHT = {
  oben: { pos: [0, 5.4, -6.4], ziel: [0, 1.5, -2.3] },
  links: { pos: [-8, 2.3, -1.4], ziel: [0, 1.5, -1.4] },
  rechts: { pos: [8, 2.3, -1.4], ziel: [0, 1.5, -1.4] },
  emblem: { pos: [0, 1.5, -5.4], ziel: [0, 1.28, -3.8] },
  ganz: { pos: [-6.5, 3.2, -8.2], ziel: [0, 1.5, -1.6] }
};

// Text auf beide Haubenseiten
export function zeichneText(l, t) {
  const c = l.ctx, inhalt = textFilter(t.inhalt).trim();
  c.clearRect(0, 0, l.W, l.H);
  if (inhalt) {
    const s = TEXT.schriften[t.schrift], rand = 10;
    c.save();
    c.font = s.font.replace('{g}', TEXT.groessen[t.groesse]);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    // so gross wie gewählt, aber nie über den Rand
    const w = c.measureText(inhalt).width * s.breite + Math.abs(t.neigung) * 16, f = Math.min(1, (l.W - 2 * rand) / w), b = w * f;
    c.translate(t.lage === 0 ? rand + b / 2 : t.lage === 2 ? l.W - rand - b / 2 : l.W / 2, l.H / 2 + 2);
    c.transform(1, 0, -t.neigung * 0.28, 1, 0, 0);
    c.scale(s.breite * f, f);
    if (t.schatten) { c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillText(inhalt, 4, 4); }
    c.lineWidth = t.umriss ? 7 : 3;
    c.strokeStyle = t.umriss ? (t.farbe === FARBEN.schwarz ? '#f4f4f2' : '#111') : 'rgba(0,0,0,0.35)';
    c.strokeText(inhalt, 0, 0);
    c.fillStyle = t.farbe;
    c.fillText(inhalt, 0, 0);
    c.restore();
  }
  l.fertig();
}

// Bild (PNG-Daten) in eine Fläche laden
export function ladeBild(l, daten) {
  if (typeof daten !== 'string' || !daten.startsWith('data:image/png;base64,')) return;
  const img = new Image();
  img.onload = () => { l.ctx.clearRect(0, 0, l.W, l.H); l.ctx.drawImage(img, 0, 0); l.fertig(); };
  img.src = daten;
}

// Emblem: Gemaltes auf dem gewählten Grund in der gewählten Form (Umriss als Pfad um die Mitte, Grösse r)
function emblemPfad(c, form, r) {
  c.beginPath();
  if (form === 'schild') { c.moveTo(-r * 0.82, -r * 0.9); c.lineTo(r * 0.82, -r * 0.9); c.lineTo(r * 0.82, r * 0.1); c.quadraticCurveTo(r * 0.72, r * 0.68, 0, r); c.quadraticCurveTo(-r * 0.72, r * 0.68, -r * 0.82, r * 0.1); }
  else if (form === 'sechseck') for (let i = 0; i < 6; i++) c.lineTo(Math.cos(i * Math.PI / 3) * r, Math.sin(i * Math.PI / 3) * r);
  else if (form === 'raute') { c.moveTo(0, -r); c.lineTo(r, 0); c.lineTo(0, r); c.lineTo(-r, 0); }
  else c.arc(0, 0, r, 0, Math.PI * 2);
  c.closePath();
}
export function emblemStellen(l, e) {
  l.fertig = () => {
    const c = l.anzeige.ctx, r = l.W / 2 - 6;
    c.clearRect(0, 0, l.W, l.H);
    c.save();
    c.translate(l.W / 2, l.H / 2);
    emblemPfad(c, e.form, r);
    c.save(); c.clip();
    if (e.grund) { c.fillStyle = e.grund; c.fillRect(-l.W / 2, -l.H / 2, l.W, l.H); }
    c.drawImage(l.canvas, -l.W / 2, -l.H / 2);
    c.restore();
    if (e.grund) { c.strokeStyle = 'rgba(20,22,26,0.75)'; c.lineWidth = 7; c.stroke(); }
    c.restore();
    l.anzeige.tex.needsUpdate = true;
  };
  l.fertig();
}

// Schablonen-Form um (0,0) mit Grösse r
function form(c, art, r) {
  c.beginPath();
  if (art === 'stern') {
    for (let i = 0; i < 10; i++) {
      const w = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.42 : r;
      c.lineTo(Math.cos(w) * rr, Math.sin(w) * rr);
    }
    c.closePath(); c.fill();
  } else if (art === 'herz') {
    c.moveTo(0, r * 0.9);
    c.bezierCurveTo(-r * 1.3, -r * 0.1, -r * 0.6, -r * 1.1, 0, -r * 0.4);
    c.bezierCurveTo(r * 0.6, -r * 1.1, r * 1.3, -r * 0.1, 0, r * 0.9);
    c.fill();
  } else if (art === 'flamme') {
    // Flammen zeigen nach hinten (nach rechts auf der Fläche)
    for (const [dy, l] of [[-0.45, 1.3], [0, 1.7], [0.45, 1.2]]) {
      c.beginPath();
      c.moveTo(-r, dy * r - r * 0.22);
      c.quadraticCurveTo(0, dy * r - r * 0.5, r * l, dy * r);
      c.quadraticCurveTo(0, dy * r + r * 0.5, -r, dy * r + r * 0.22);
      c.closePath(); c.fill();
    }
  } else if (art === 'streifen') {
    for (const dy of [-0.6, 0, 0.6]) c.fillRect(-r * 1.8, dy * r - r * 0.16, r * 3.6, r * 0.32);
  }
}

// Zusammenhängende Fläche gleicher Farbe füllen, begrenzt auf den Bereich [x, y, b, h]; weiche Kanten bleiben sauber
function fuelle(c, px, py, [bx, by, bw, bh], farbe) {
  const bild = c.getImageData(bx, by, bw, bh), d = bild.data, x0 = Math.floor(px - bx), y0 = Math.floor(py - by);
  if (x0 < 0 || y0 < 0 || x0 >= bw || y0 >= bh) return;
  const s = (y0 * bw + x0) * 4, ziel = [d[s], d[s + 1], d[s + 2], d[s + 3]], f = rgb(farbe), maske = new Uint8Array(bw * bh), stapel = [y0 * bw + x0];
  const gleich = i => { i *= 4; if (ziel[3] < 40) return d[i + 3] < 40; return Math.abs(d[i] - ziel[0]) + Math.abs(d[i + 1] - ziel[1]) + Math.abs(d[i + 2] - ziel[2]) + Math.abs(d[i + 3] - ziel[3]) < 110; };
  maske[stapel[0]] = 1;
  const rand = [];
  while (stapel.length) {
    const i = stapel.pop(), x = i % bw;
    for (const n of [x > 0 ? i - 1 : -1, x < bw - 1 ? i + 1 : -1, i - bw, i + bw]) {
      if (n < 0 || n >= bw * bh || maske[n]) continue;
      if (gleich(n)) { maske[n] = 1; stapel.push(n); } else { maske[n] = 2; rand.push(n); }
    }
  }
  for (let i = 0; i < maske.length; i++) if (maske[i] === 1) { d[i * 4] = f[0]; d[i * 4 + 1] = f[1]; d[i * 4 + 2] = f[2]; d[i * 4 + 3] = 255; }
  for (const i of rand) { const a = d[i * 4 + 3] / 255; for (let k = 0; k < 3; k++) d[i * 4 + k] = d[i * 4 + k] * a + f[k] * (1 - a); d[i * 4 + 3] = 255; }
  c.putImageData(bild, bx, by);
}

const BILD = p => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const PUNKT = r => BILD(`<circle cx="12" cy="12" r="${r}" fill="currentColor" stroke="none"/>`);
// [Werkzeug, Bild, nötiger Zusatz]
const WERKZEUGE = [
  ['stift', BILD('<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>'), ''],
  ['linie', BILD('<path d="M5 19L19 5"/>'), ''],
  ['spray0', PUNKT(3), 'klein'],
  ['spray1', PUNKT(5.5), ''],
  ['spray2', PUNKT(9), 'gross'],
  ['kreis', BILD('<circle cx="12" cy="12" r="8"/>'), 'formen'],
  ['rechteck', BILD('<path d="M4 6h16v12H4z"/>'), 'formen'],
  ['fuellen', BILD('<path d="M10 3l9 9-8 7-8-8zM4 11h14"/><path d="M20 15c2 3 1 5 0 5s-2-2 0-5z" fill="currentColor"/>'), 'formen'],
  ['schablone', BILD('<path d="M12 3l2.7 5.8 6.3.7-4.7 4.2 1.3 6.3L12 16.8 6.4 20l1.3-6.3L3 9.5l6.3-.7z"/>'), 'schablonen']
];

export class Gestalten {
  // h: { traktor, lader, stand, kaufe(preis) -> bool, melde(text, schlecht), auspuff(art), farben(), sichern(), fertig(), gestaltet() }
  constructor(h) {
    this.h = h;
    this.aktiv = false;
    this.seite = 'links';
    this.farbe = FARBEN.weiss;
    this.werkzeug = 'stift';
    this.schablone = SCHABLONEN[0];
    this.teil = 'rumpf';
    this.undo = { oben: [], links: [], rechts: [], emblem: [] };
    this.geaendert = {};
    this.misch = { a: FARBEN.rot, b: FARBEN.gelb, t: 0.5 };
    this.kamera = new THREE.PerspectiveCamera(40, 1, 0.1, 500);
    this.ray = new THREE.Raycaster();
    this.el = document.getElementById('gestalten');
    this.baue();
    this.zeiger();
    const weg = () => { if (this.aktiv && Object.keys(this.geaendert).length) { this.ablegen(); this.h.sichern(); } };
    document.addEventListener('visibilitychange', () => { if (document.hidden) weg(); });
    window.addEventListener('pagehide', weg);
  }

  groesse(aspect) { this.kamera.aspect = aspect; this.kamera.updateProjectionMatrix(); if (!this.panel.hidden) this.schiebe(true); }
  hat(z) { return !z || !!this.h.stand.zusatz[z]; }

  oeffne() {
    this.aktiv = true;
    this.h.lader.schwinge.visible = false;   // Lader verdeckt sonst die Haube
    document.body.classList.add('gestalten');
    this.el.hidden = false;
    this.zeigeSeite(this.seite);
  }

  schliesse() {
    this.aktiv = false;
    this.malen = null;
    this.el.hidden = true;
    this.panelWeg();
    document.body.classList.remove('gestalten');
    this.h.lader.schwinge.visible = true;
    this.ablegen();
  }

  // geänderte Flächen als PNG im Stand ablegen (auch, wenn das Spiel mitten im Malen geschlossen wird)
  ablegen() {
    const st = this.h.stand;
    for (const k of Object.keys(this.geaendert)) st.spray[k] = this.h.traktor.flaechen[k].canvas.toDataURL('image/png');
    this.geaendert = {};
  }

  zeigeSeite(s) { this.seite = s; this.panelWeg(); this.setzeKamera(); this.aktualisiere(); }

  // Fenster offen: Traktor rückt nach links, damit man jede Änderung gleich sieht
  schiebe(an) {
    this.el.classList.toggle('offen', an);
    const k = this.kamera, a = k.aspect;
    if (an) k.setViewOffset(a, 1, a * 0.17, 0, a, 1); else k.clearViewOffset();
  }

  setzeKamera() {
    const g = this.h.traktor.gruppe, a = ANSICHT[this.ganz ? 'ganz' : this.seite], m = this.h.traktor.masse;
    const punkt = p => new THREE.Vector3(...p).multiplyScalar(m.s).setY(p[1] * m.s + m.hub).applyMatrix4(g.matrixWorld);
    g.updateMatrixWorld(true);
    this.kamera.position.copy(punkt(a.pos));
    this.kamera.lookAt(punkt(a.ziel));
  }

  // ---- Oberfläche ----
  knopf(eltern, text, klasse, klick) {
    const b = document.createElement('button');
    b.className = klasse;
    b.textContent = text;
    b.addEventListener('click', klick);
    eltern.appendChild(b);
    return b;
  }
  kiste(eltern, id, klasse) { const d = document.createElement('div'); if (id) d.id = id; if (klasse) d.className = klasse; eltern.appendChild(d); return d; }

  baue() {
    const el = this.el;
    el.textContent = '';
    const seiten = this.kiste(el, 'gSeiten');
    this.seitenKnoepfe = {};
    for (const [k, t] of [['oben', T.gOben], ['links', T.gLinks], ['rechts', T.gRechts], ['emblem', T.gEmblem]]) this.seitenKnoepfe[k] = this.knopf(seiten, t, 'gTab', () => this.zeigeSeite(k));
    const links = this.kiste(el, 'gLinks');
    const wz = this.kiste(links, 'gWerkzeuge');
    this.wzKnoepfe = {};
    for (const [id, bild] of WERKZEUGE) {
      const b = this.knopf(wz, '', 'gWerkzeug', () => this.waehle(id));
      b.innerHTML = bild + '<small></small>';
      b.setAttribute('aria-label', T.gWerkzeug[id]);
      this.wzKnoepfe[id] = b;
    }
    this.farbenEl = this.kiste(links, 'gFarben');
    const rechts = this.kiste(el, 'gRechts');
    this.knopf(rechts, T.gZurueck, 'gAktion', () => this.rueckgaengig());
    this.loeschKnopf = this.knopf(rechts, T.gLoeschen, 'gAktion', () => this.loeschen());
    this.knopf(rechts, T.gMischen, 'gAktion', () => this.zeigeMischen());
    this.knopf(rechts, T.gTeile, 'gAktion', () => this.zeigeTeile());
    this.formKnopf = this.knopf(rechts, T.gEmblemForm, 'gAktion', () => this.zeigeEmblem());
    this.knopf(rechts, T.gText, 'gAktion', () => this.zeigeText());
    this.knopf(rechts, T.gAuspuff, 'gAktion', () => this.zeigeAuspuff());
    this.knopf(rechts, T.gFertig, 'gAktion gross', () => this.h.fertig());
    this.hinweis = this.kiste(el, 'gHinweis');
    this.panel = this.kiste(el, 'gPanel', 'karte'); this.panel.hidden = true;
  }

  alleFarben() { return [...Object.entries(FARBEN).map(([k, f]) => [T.farbe[k], f]), ...this.h.stand.palette.map(f => [T.gEigene, f])]; }
  // Reihe mit Farbknöpfen
  farbReihe(eltern, gewaehlt, klick, klasse = 'gFarbe') {
    for (const [name, f] of this.alleFarben()) {
      const b = this.knopf(eltern, '', klasse, () => klick(f));
      b.style.setProperty('--f', f);
      b.setAttribute('aria-label', name);
      b.classList.toggle('an', f === gewaehlt);
    }
  }

  aktualisiere() {
    for (const [k, b] of Object.entries(this.seitenKnoepfe)) b.classList.toggle('an', k === this.seite);
    this.farbenEl.textContent = '';
    this.farbReihe(this.farbenEl, this.farbe, f => { this.farbe = f; this.aktualisiere(); });
    for (const [id, , z] of WERKZEUGE) {
      const b = this.wzKnoepfe[id];
      b.classList.toggle('an', id === this.werkzeug);
      b.classList.toggle('zu', !this.hat(z));
      b.lastElementChild.textContent = this.hat(z) ? '' : ZUSATZ[z];
    }
    this.formKnopf.hidden = this.seite !== 'emblem';
    this.hinweis.textContent = `${T.gWerkzeug[this.werkzeug]}: ${T.gHinweis[this.werkzeug.startsWith('spray') ? 'spray' : this.werkzeug]}`;
  }

  waehle(id) {
    const z = WERKZEUGE.find(w => w[0] === id)[2], setze = () => { this.werkzeug = id; this.panelWeg(); this.aktualisiere(); if (id === 'schablone') this.zeigeSchablonen(); };
    if (this.hat(z)) setze();
    else { this.panelStart(T.zusatz[z][0]); this.zusatzZeile(this.panel, z, setze); this.panelZu(); }
  }

  // ---- Malen ----
  zeiger() {
    const flaeche = document.getElementById('bild');
    const punkt = e => {
      const r = flaeche.getBoundingClientRect();
      const ndc = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
      this.ray.setFromCamera(ndc, this.kamera);
      const l = this.h.traktor.flaechen[this.seite];
      const hit = this.ray.intersectObjects(l.meshes, false)[0];
      if (!hit || !hit.uv) return null;
      return { l, mesh: hit.object, x: hit.uv.x * l.W, y: (1 - hit.uv.y) * l.H };
    };
    flaeche.addEventListener('pointerdown', e => {
      if (!this.aktiv || !this.panel.hidden || this.malen) return;
      const p = punkt(e), w = this.werkzeug;
      if (w === 'schablone' || w === 'fuellen') {
        if (!p) return;
        this.beginne();
        if (w === 'fuellen') fuelle(p.l.ctx, p.x, p.y, p.mesh.userData.bereich, this.farbe);
        else this.imBereich(p, c => { c.translate(p.x, p.y); form(c, this.schablone, PINSEL[1] * p.l.px * 2.6); });
        p.l.fertig();
        return;
      }
      // Strich beginnt auch neben der Fläche; Rückgängig-Schritt erst beim ersten Treffer
      this.malen = { id: e.pointerId, letzter: null, start: null };
      if (p) this.strich(p);
    });
    flaeche.addEventListener('pointermove', e => {
      if (!this.malen || e.pointerId !== this.malen.id) return;
      const p = punkt(e);
      if (p) this.strich(p); else this.malen.letzter = null;
    });
    const ende = e => { if (this.malen && e.pointerId === this.malen.id) this.malen = null; };
    flaeche.addEventListener('pointerup', ende);
    flaeche.addEventListener('pointercancel', ende);
  }

  beginne() {
    const l = this.h.traktor.flaechen[this.seite], u = this.undo[this.seite];
    u.push(l.ctx.getImageData(0, 0, l.W, l.H));
    if (u.length > UNDO_MAX) u.shift();
    this.geaendert[this.seite] = true;
    this.h.gestaltet();
  }
  // auf den Bereich des getroffenen Teils begrenzt zeichnen
  imBereich(p, tu) {
    const c = p.l.ctx, [bx, by, bw, bh] = p.mesh.userData.bereich;
    c.save();
    c.beginPath(); c.rect(bx, by, bw, bh); c.clip();
    c.fillStyle = c.strokeStyle = this.farbe; c.lineCap = c.lineJoin = 'round';
    c.lineWidth = STIFT * 2 * p.l.px;
    tu(c);
    c.restore();
  }

  strich(p) {
    const m = this.malen, w = this.werkzeug;
    if (!m.start) { this.beginne(); m.start = p; }
    const a = m.letzter && m.letzter.mesh === p.mesh ? m.letzter : p;
    if (w === 'stift') this.imBereich(p, c => { c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(p.x + 0.01, p.y); c.stroke(); });
    else if (w.startsWith('spray')) {
      const r = PINSEL[Number(w[5])] * p.l.px, n = Math.max(1, Math.ceil(Math.hypot(p.x - a.x, p.y - a.y) / (r * 0.35)));
      this.imBereich(p, c => { for (let i = 1; i <= n; i++) this.tupfe(c, a.x + (p.x - a.x) * i / n, a.y + (p.y - a.y) * i / n, r); });
    } else if (m.start.mesh === p.mesh) {
      // Linie, Kreis, Rechteck: Vorschau folgt dem Finger
      const s = m.start, u = this.undo[this.seite];
      p.l.ctx.putImageData(u[u.length - 1], 0, 0);
      this.imBereich(p, c => {
        c.lineWidth *= 1.5;
        c.beginPath();
        if (w === 'linie') { c.moveTo(s.x, s.y); c.lineTo(p.x, p.y); } else if (w === 'kreis') c.arc(s.x, s.y, Math.hypot(p.x - s.x, p.y - s.y), 0, Math.PI * 2);
        else c.rect(Math.min(s.x, p.x), Math.min(s.y, p.y), Math.abs(p.x - s.x), Math.abs(p.y - s.y));
        c.stroke();
      });
    }
    m.letzter = p;
    p.l.fertig();
  }

  // Ein weicher Sprühpunkt
  tupfe(c, x, y, r) {
    const f = this.farbe, v = c.createRadialGradient(x, y, 0, x, y, r);
    v.addColorStop(0, f); v.addColorStop(0.55, f + 'e6'); v.addColorStop(1, f + '00');
    c.fillStyle = v;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }

  rueckgaengig() {
    const u = this.undo[this.seite], l = this.h.traktor.flaechen[this.seite];
    if (!u.length) return;
    l.ctx.putImageData(u.pop(), 0, 0);
    l.fertig();
    this.geaendert[this.seite] = true;
  }

  // Erst antippen = Rückfrage, zweites Antippen innerhalb 3 s = löschen
  loeschen() {
    if (!this.loeschFrage) {
      this.loeschFrage = true;
      this.loeschKnopf.textContent = T.gLoeschenWirklich;
      this.loeschKnopf.classList.add('warn');
      clearTimeout(this.loeschUhr);
      this.loeschUhr = setTimeout(() => this.loeschZurueck(), 3000);
      return;
    }
    this.loeschZurueck();
    this.beginne();
    const l = this.h.traktor.flaechen[this.seite];
    l.ctx.clearRect(0, 0, l.W, l.H);
    l.fertig();
  }
  loeschZurueck() {
    this.loeschFrage = false;
    this.loeschKnopf.textContent = T.gLoeschen;
    this.loeschKnopf.classList.remove('warn');
  }

  // ---- Fenster ----
  panelStart(titel) {
    const p = this.panel, h = document.createElement('h2');
    p.textContent = '';
    p.hidden = false;
    this.ganz = false;
    this.schiebe(true);
    h.textContent = titel; p.appendChild(h);
    return p;
  }
  panelWeg() { this.panel.hidden = true; this.ganz = false; this.schiebe(false); }
  panelZu() { this.knopf(this.panel, T.gPanelZu, 'gross', () => { this.panelWeg(); this.h.sichern(); this.aktualisiere(); }); }
  info(p, text) { const i = document.createElement('p'); i.className = 'info'; i.textContent = text; p.appendChild(i); return i; }
  // Zusatzwerkzeug: was es kann, was es kostet, dann kaufen; true, wenn schon vorhanden
  zusatzZeile(p, z, danach) {
    if (this.hat(z)) return true;
    const st = this.h.stand, preis = ZUSATZ[z], ok = st.muenzen >= preis, k = this.kiste(p, '', 'gZusatz'), t = this.kiste(k);
    const b = document.createElement('b'); b.textContent = T.zusatz[z][0]; t.appendChild(b);
    this.info(t, T.zusatz[z][1]);
    const kauf = this.knopf(k, ok ? T.probeKaufen(preis) : T.probeSparen(preis - st.muenzen), 'gross', () => {
      if (!this.h.kaufe(preis)) return;
      st.zusatz[z] = true;
      this.h.sichern();
      this.h.melde(T.gekauftMeldung);
      danach();
    });
    kauf.disabled = !ok;
    return false;
  }
  wahl(p, werte, aktiv, setze, mach) {
    const z = this.kiste(p, '', 'zeile gWahl');
    werte.forEach((w, i) => {
      const b = this.knopf(z, String(w), 'zweit', () => setze(i));
      if (mach) mach(b, i);
      b.classList.toggle('an', i === aktiv);
    });
  }

  zeigeSchablonen() {
    const p = this.panelStart(T.gSchablonen);
    this.wahl(p, T.gSchablone, SCHABLONEN.indexOf(this.schablone), i => { this.schablone = SCHABLONEN[i]; this.panelWeg(); this.aktualisiere(); });
    this.panelZu();
  }

  // Farben je Teil: Rumpf gratis, Dach, Felgen und Rahmen mit Zusatz
  zeigeTeile() {
    const st = this.h.stand, p = this.panelStart(T.gTeile), neu = () => { this.h.farben(); this.h.gestaltet(); this.zeigeTeile(); };
    this.ganz = true;
    this.wahl(p, TEILE.map(t => T.teil[t]), TEILE.indexOf(this.teil), i => { this.teil = TEILE[i]; this.zeigeTeile(); });
    if (this.teil === 'rumpf' || this.zusatzZeile(p, 'teile', () => this.zeigeTeile())) {
      this.farbReihe(this.kiste(p, '', 'gMischZeile'), st.teile[this.teil], f => { st.teile[this.teil] = f; neu(); });
      this.knopf(p, T.gTeilStandard, 'zweit', () => { st.teile[this.teil] = null; neu(); }).disabled = !st.teile[this.teil];
      this.info(p, T.gTeileInfo);
    }
    this.panelZu();
  }

  zeigeEmblem() {
    const e = this.h.stand.emblem, p = this.panelStart(T.gEmblemForm), neu = () => { this.h.traktor.flaechen.emblem.fertig(); this.h.gestaltet(); this.zeigeEmblem(); };
    if (this.zusatzZeile(p, 'emblemFormen', () => this.zeigeEmblem())) this.wahl(p, T.gFormen, EMBLEM_FORMEN.indexOf(e.form), i => { e.form = EMBLEM_FORMEN[i]; neu(); });
    this.info(p, T.gEmblemGrund);
    this.farbReihe(this.kiste(p, '', 'gMischZeile'), e.grund, f => { e.grund = f; neu(); });
    this.knopf(p, T.gOhneGrund, 'zweit', () => { e.grund = null; neu(); }).disabled = !e.grund;
    this.panelZu();
  }

  // Mischpalette: Stufe 1 halb-halb, 2 heller/dunkler, 3 frei
  zeigeMischen() {
    const st = this.h.stand, p = this.panelStart(T.gMischen), m = this.misch, nochmal = () => this.zeigeMischen();
    if (this.zusatzZeile(p, 'misch1', nochmal)) {
      if (!this.hat('misch3')) m.t = 0.5;
      for (const [titel, k] of [[T.gMischA, 'a'], [T.gMischB, 'b']]) {
        this.info(p, titel);
        this.farbReihe(this.kiste(p, '', 'gMischZeile'), m[k], f => { m[k] = f; nochmal(); }, 'gFarbe klein');
      }
      const vorschau = document.createElement('div'); vorschau.className = 'gVorschau';
      const zeige = () => { vorschau.style.background = mische(m.a, m.b, m.t); };
      if (this.hat('misch3')) {
        const r = document.createElement('input');
        r.type = 'range'; r.min = 10; r.max = 90; r.step = 10; r.value = Math.round(m.t * 100);
        r.setAttribute('aria-label', T.gVerhaeltnis);
        r.addEventListener('input', () => { m.t = r.value / 100; zeige(); });
        p.appendChild(r);
      }
      p.appendChild(vorschau); zeige();
      if (this.hat('misch2')) {
        const z = this.kiste(p, '', 'zeile');
        for (const [text, f] of [[T.gHeller, FARBEN.weiss], [T.gDunkler, FARBEN.schwarz]]) this.knopf(z, text, 'zweit', () => { m.a = m.b = mische(mische(m.a, m.b, m.t), f, 0.25); m.t = 0.5; nochmal(); });
      }
      const voll = st.palette.length >= PALETTE_MAX;
      this.knopf(p, voll ? T.gPaletteVoll : T.gInPalette, 'gross', () => {
        const f = mische(m.a, m.b, m.t);
        if (!this.alleFarben().some(x => x[1] === f)) st.palette.push(f);
        this.farbe = f;
        this.h.sichern();
        this.panelWeg();
        this.aktualisiere();
      }).disabled = voll;
      if (voll) this.knopf(p, T.gPaletteLeeren, 'zweit', () => { st.palette.shift(); this.h.sichern(); nochmal(); this.aktualisiere(); });
      if (this.zusatzZeile(p, 'misch2', nochmal)) this.zusatzZeile(p, 'misch3', nochmal);
    }
    this.panelZu();
  }

  zeigeText() {
    const st = this.h.stand, t = st.text;
    if (this.seite !== 'links' && this.seite !== 'rechts') this.zeigeSeite('links');   // Text steht seitlich an der Haube
    const p = this.panelStart(T.gText), nochmal = () => this.zeigeText();
    const neu = () => { zeichneText(this.h.traktor.textLeinwand, t); this.h.gestaltet(); };
    const ein = document.createElement('input');
    ein.type = 'text'; ein.maxLength = TEXT.max; ein.value = t.inhalt;
    ein.autocomplete = 'off'; ein.spellcheck = false;
    ein.setAttribute('aria-label', T.gText);
    // Tastenkürzel des Spiels (E, Q, M, H, V) beim Tippen nicht auslösen
    for (const ty of ['keydown', 'keyup']) ein.addEventListener(ty, e => e.stopPropagation());
    ein.addEventListener('input', () => {
      const f = textFilter(ein.value);
      if (f !== ein.value) ein.value = f;
      t.inhalt = f;
      neu();
    });
    p.appendChild(ein);
    this.info(p, T.gTextHinweis);
    const setze = (k, w) => { t[k] = w; neu(); nochmal(); };
    this.wahl(p, T.gGroessen, t.groesse, i => setze('groesse', i));
    this.wahl(p, T.gLagen, t.lage, i => setze('lage', i));
    this.wahl(p, T.gNeigung, t.neigung + 1, i => setze('neigung', i - 1));
    if (this.zusatzZeile(p, 'textFarbig', nochmal)) this.farbReihe(this.kiste(p, '', 'gMischZeile'), t.farbe, f => setze('farbe', f), 'gFarbe klein');
    if (this.zusatzZeile(p, 'schriften', nochmal)) this.wahl(p, T.gSchriften, t.schrift, i => setze('schrift', i), (b, i) => { b.style.font = TEXT.schriften[i].font.replace('{g}px', '1.05rem'); });
    if (this.zusatzZeile(p, 'umriss', nochmal)) {
      const z = this.kiste(p, '', 'zeile gWahl');
      this.knopf(z, T.gUmriss, 'zweit' + (t.umriss ? ' an' : ''), () => setze('umriss', !t.umriss));
      this.knopf(z, T.gSchatten, 'zweit' + (t.schatten ? ' an' : ''), () => setze('schatten', !t.schatten));
    }
    this.panelZu();
  }

  // Nur zwischen gekauften Auspuffen wechseln; neue gibt es in der Werkstatt unter „Tuning“
  zeigeAuspuff() {
    const st = this.h.stand, p = this.panelStart(T.gAuspuff);
    this.ganz = true;
    this.wahl(p, st.auspuffe.map(a => AUSPUFF[a].name), st.auspuffe.indexOf(st.auspuff), i => { st.auspuff = st.auspuffe[i]; this.h.auspuff(st.auspuff); this.zeigeAuspuff(); });
    this.info(p, T.gAuspuffInfo);
    this.panelZu();
  }
}
