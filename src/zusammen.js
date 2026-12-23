// Mehrspieler im Spiel (PLAN Abschnitt 4 „Mehrspieler“): Raum öffnen oder beitreten, eigene Lage und Aussehen senden, Mitspieler zeigen,
// sanftes Rempeln. Gesendet werden nur Spitzname, Rang, Aussehen samt Bemalung, Lage (auch zu Fuss),
// Sprungweite und Rennzeiten (rennen.js); nichts wird gespeichert.
import { T } from './texte.js';
import { verbinde } from './leitung.js';
import { Rennen } from './rennen.js';
import { Mitspieler, aussehenVon, bilderPacken, farbeVon, WERKZEUGE, ANHAENGER_ARTEN } from './mitspieler.js';

const TAKT = 0.1, RUHE = 0.5;            // Senden alle 0,1 s, im Stand alle 0,5 s
const STUECK = 8000, STUECK_TAKT = 0.12;  // gemalte Bilder in Stücken
const FEHL_MAX = 5, SPERRE_MS = 60000;    // falsche Codes
const rund = v => Math.round(v * 1000) / 1000;
const el = (art, klasse, text) => { const e = document.createElement(art); if (klasse) e.className = klasse; if (text !== undefined) e.textContent = text; return e; };

export class Zusammen {
  // o: { szene, hoehe, stand, fz, traktor, lader, anhaenger, name(), rang(), hindernis() (Text, warum es nicht geht, oder ''), beginn(chef), schluss(text), los(),
  //      kreise(), kollision(vorher), nach(anhängerZustand), platz(nr), inhalt, anfragen (Elemente),
  //      fussOrt() ([x, z, Blick] oder null), dazu die Rückrufe für rennen.js }
  constructor(o) {
    this.o = o; this.verbinden = verbinde;
    this.andere = new Map(); this.raum = null; this.leitung = null; this.warte = false; this.text = '';
    this.fehl = 0; this.gesperrtBis = 0; this.zuletzt = null; this.schub = { x: 0, z: 0 };
    this.spruenge = new Map(); this.rennen = new Rennen(this);
  }
  get anzahl() { return this.andere.size + 1; }

  // ---- Verbindung ----
  los(code) {
    if (this.leitung) return;
    if (code !== null && performance.now() < this.gesperrtBis) { this.text = T.mpGesperrt; this.zeige(); return; }
    this.text = code === null ? T.mpOeffnet : T.mpVerbindet; this.warte = true; this.grund = ''; this.versuch = code;
    const nr = this.nr = {};   // Nachrichten einer alten Verbindung nicht mehr beachten
    const nur = f => (...a) => { if (this.nr === nr) f(...a); };
    this.leitung = this.verbinden(code, {
      offen: nur(() => this.leitung.senden({ t: 'hallo', name: this.o.name(), rang: this.o.rang(), aussehen: aussehenVon(this.o.stand) })),
      nachricht: nur(m => this.nachricht(m)), ende: nur(() => this.ende()), bytes() {}, pong() {}
    });
    this.zeige();
  }
  verlassen() { if (this.leitung) { this.grund = this.raum ? T.mpVerlassen : ''; this.selbst = true; this.leitung.schliessen(); } }
  ende() {
    const war = !!this.raum;
    this.leitung = null; this.nr = null; this.raum = null; this.warte = false;
    for (const a of this.andere.values()) a.weg();
    this.andere.clear(); this.rennen.leeren(); this.spruenge.clear();
    this.o.anfragen.replaceChildren(); this.schub.x = this.schub.z = 0; this.post = [];
    this.text = this.grund || (war ? T.mpGetrennt : this.selbst ? '' : T.mpKeine);
    if (this.selbst) this.zuletzt = null;
    this.selbst = false;
    if (war) this.o.schluss(this.text);
    this.zeige();
  }
  nachricht(m) {
    if (m.t === 'p') { const a = this.andere.get(m.i); if (a) a.lage(m.d); }
    else if (m.t === 'b') { const a = this.andere.get(m.i); if (a) a.bildTeil(m); }
    else if (m.t === 'f') { const a = this.andere.get(m.i); if (a) a.zuFuss(m.d); }
    else if (m.t === 'warte') { this.text = T.mpWarte; this.zeige(); }
    else if (m.t === 'raum') {
      this.raum = { id: m.id, chef: m.chef === true, code: String(m.code), bis: performance.now() + m.rest };
      this.zuletzt = { code: this.raum.code }; this.warte = false; this.text = ''; this.fehl = 0;
      this.post = []; this.postZeit = 0; this.sendeZeit = RUHE; this.ruhe = 1; this.fussZeit = 0; this.fussAlt = null;
      for (const s of m.spieler) this.dazu(s);
      this.bilder = bilderPacken(this.o.stand.spray);
      this.bilderAn(0);
      this.o.beginn(this.raum.chef);
      this.zeige();
    } else if (!this.raum && m.t !== 'nein') { /* erst im Raum */ }
    else if (m.t === 'spieler') { this.dazu(m.s); this.bilderAn(m.s.id); if (this.spruenge.has(this.raum.id)) this.leitung.senden({ t: 'j', w: this.spruenge.get(this.raum.id) }); this.zeige(); }
    else if (m.t === 'r') this.rennen.nachricht(m);
    else if (m.t === 'j') { if (this.andere.has(m.i)) { this.spruenge.set(m.i, Math.max(m.w, this.spruenge.get(m.i) || 0)); this.zeige(); } }
    else if (m.t === 'weg') { const a = this.andere.get(m.id); this.rennen.raus(m.id); this.spruenge.delete(m.id); if (a) { a.weg(); this.andere.delete(m.id); } this.zeige(); }
    else if (m.t === 'chef') { this.raum.chef = m.id === this.raum.id; this.rennen.karte(); this.zeige(); }
    else if (m.t === 'offen') { this.raum.bis = performance.now() + m.rest; this.zeige(); }
    else if (m.t === 'anfrage') this.anfrage(m.id, m.name);
    else if (m.t === 'anfrageWeg') this.anfrageWeg(m.id);
    else if (m.t === 'nein') {
      this.grund = T.mpNein[m.grund] || T.mpKeine; this.zuletzt = null;
      if (m.grund === 'unbekannt' && ++this.fehl >= FEHL_MAX) { this.fehl = 0; this.gesperrtBis = performance.now() + SPERRE_MS; this.grund = T.mpGesperrt; }
    }
  }
  dazu(s) { if (s && !this.andere.has(s.id) && this.andere.size < 4) this.andere.set(s.id, new Mitspieler(s, this.o.szene, this.o.hoehe)); }
  // gemalte Bilder an einen Mitspieler (id) oder alle (0)
  async bilderAn(an) {
    const raum = this.raum, bilder = await this.bilder;
    if (this.raum !== raum) return;
    for (const [k, d] of Object.entries(bilder)) for (let n = 0, v = Math.ceil(d.length / STUECK); n < v; n++) this.post.push({ t: 'b', an, k, n, v, d: d.slice(n * STUECK, (n + 1) * STUECK) });
  }

  // ---- je Bild ----
  zeigeAndere(dt, x, z) { for (const a of this.andere.values()) a.zeige(dt, x, z); }
  sende(dt, faehrt) {
    if (this.ruhe > 0 && (this.ruhe -= dt) <= 0) this.o.platz(this.raum.id);   // erst wenn die anderen zu sehen sind
    if (this.post.length && (this.postZeit -= dt) <= 0) { this.postZeit = STUECK_TAKT; this.leitung.senden(this.post.shift()); }
    // zu Fuss: eigener Standort, in Bewegung alle 0,15 s, sonst jede Sekunde
    const ort = this.o.fussOrt();
    this.fussZeit += dt;
    if (ort) { const d = ort.map(rund), k = d.join(); if (this.fussZeit >= (k !== this.fussAlt ? 0.15 : 1)) { this.fussZeit = 0; this.fussAlt = k; this.leitung.senden({ t: 'f', d }); } }
    else if (this.fussAlt !== null) { this.fussAlt = null; this.leitung.senden({ t: 'f', d: null }); }
    const { fz, lader, anhaenger: a } = this.o, g = this.o.traktor.gruppe, v = faehrt ? fz.v : 0;
    this.sendeZeit += dt;
    const bewegt = Math.abs(v) > 0.05 || Math.hypot(this.schub.x, this.schub.z) > 0.05 || (faehrt && lader.bewegung > 0.01) || lader.wechsel > 0;
    if (this.sendeZeit < (bewegt ? TAKT : RUHE)) return;
    this.sendeZeit = 0;
    this.leitung.senden({ t: 'p', d: [Math.round(performance.now()), rund(g.position.x), rund(g.position.y), rund(g.position.z), rund(fz.richtung), rund(g.rotation.x), rund(g.rotation.z), rund(v), rund(fz.lenk),
      rund(lader.hub), rund(lader.kipp), Math.max(0, WERKZEUGE.indexOf(lader.werkzeug)), a.art ? ANHAENGER_ARTEN.indexOf(a.art) + 1 : 0, rund(a.x), rund(a.z), rund(a.richtung)] });
  }
  // eigener Sprung: nur eine neue Bestweite in diesem Raum geht an die anderen
  sprung(w) { const id = this.raum.id; if (w > 200 || w <= (this.spruenge.get(id) || 0)) return; this.spruenge.set(id, w); this.leitung.senden({ t: 'j', w }); }
  neuerPlatz() { this.schub.x = this.schub.z = 0; this.ruhe = 0.05; }

  // Jeder schiebt nur sich selbst: je Bild einen Teil der Überdeckung, dazu ein sanfter Stoss. Rückgabe: Tempo des Aufpralls (0 = keiner)
  rempeln(dt) {
    if (this.ruhe > 0) return 0;
    const { fz } = this.o, s = this.schub, [fx, fzz] = fz.vorwaerts();
    let stoss = 0;
    const schiebe = (dx, dz) => {
      const vorher = this.o.kreise(), alt = [fz.x, fz.z], altA = this.o.anhaenger.zustand();
      fz.x += dx; fz.z += dz; this.o.nach();
      if (!this.o.kollision(vorher)) return true;
      [fz.x, fz.z] = alt; this.o.nach(altA);
      return false;
    };
    if (Math.hypot(s.x, s.z) > 0.02) { if (!schiebe(s.x * dt, s.z * dt)) s.x = s.z = 0; const ab = Math.exp(-dt * 4); s.x *= ab; s.z *= ab; } else s.x = s.z = 0;
    for (const a of this.andere.values()) {
      if (!a.jetzt || Math.hypot(a.jetzt.x - fz.x, a.jetzt.z - fz.z) > 30) { a.beruehrt = false; continue; }
      if (this.rennen.geist(a.id)) { a.beruehrt = false; continue; }
      const seine = a.kreise();
      let best = null;
      for (const e of this.o.kreise()) for (const f of seine) {
        const dx = e[0] - f[0], dz = e[1] - f[1], d = Math.hypot(dx, dz), t = e[2] + f[2] - d;
        if (t > 0 && (!best || t > best.t)) best = { t, nx: d > 0.01 ? dx / d : fx, nz: d > 0.01 ? dz / d : fzz };
      }
      if (!best) { a.beruehrt = false; continue; }
      const { nx, nz } = best, weg = Math.min(0.12, best.t * 0.35);
      schiebe(nx * weg, nz * weg);
      const rel = (fx * fz.v + s.x + Math.sin(a.jetzt.r) * a.jetzt.v) * nx + (fzz * fz.v + s.z + Math.cos(a.jetzt.r) * a.jetzt.v) * nz;
      if (rel < 0) {
        const j = -rel * 0.6, l = (nx * fx + nz * fzz) * j;
        fz.v += l; s.x += nx * j - fx * l; s.z += nz * j - fzz * l;
        if (!a.beruehrt && rel < -0.8) stoss = Math.max(stoss, -rel);
      }
      a.beruehrt = true;
    }
    const q = Math.hypot(s.x, s.z); if (q > 5) { s.x *= 5 / q; s.z *= 5 / q; }
    return stoss;
  }
  // Zu Fuss wird man nie angefahren: der Traktor schiebt einen nur zur Seite
  ausweichen(fuss, trifft) {
    for (const a of this.andere.values()) for (const [x, z, r] of a.kreise()) {
      const dx = fuss.x - x, dz = fuss.z - z, d = Math.hypot(dx, dz) || 0.01, soll = r + 0.6;
      if (d >= soll) continue;
      const nx = x + dx / d * soll, nz = z + dz / d * soll;
      if (!trifft(nx, nz, 0.35)) { fuss.x = nx; fuss.z = nz; }
    }
  }
  // näher als so viele Meter an einem Mitspieler?
  nah(kreise, abstand) { for (const a of this.andere.values()) for (const f of a.kreise()) for (const e of kreise) if (Math.hypot(e[0] - f[0], e[1] - f[1]) < e[2] + f[2] + abstand) return true; return false; }
  fuerKarte() { return [...this.andere.values()].filter(a => a.jetzt).map(a => ({ x: a.jetzt.x, z: a.jetzt.z, name: a.name, farbe: farbeVon(a.aussehen) })); }

  // ---- Fenster ----
  anfrage(id, name) {
    this.anfrageWeg(id);
    const d = el('div', 'anfrage'); d.dataset.id = id;
    d.append(el('span', '', T.mpAnfrage(name)));
    for (const [t, ja] of [[T.mpRein, true], [T.mpRaus, false]]) { const b = el('button', ja ? 'gross' : 'zweit', t); b.onclick = () => { this.leitung.senden({ t: 'lass', id, ja }); d.remove(); }; d.append(b); }
    this.o.anfragen.append(d);
  }
  anfrageWeg(id) { for (const d of [...this.o.anfragen.children]) if (d.dataset.id === String(id)) d.remove(); }
  zeige() {
    const z = this.o.inhalt, r = this.raum;
    const knopf = (klasse, text, klick, aus) => { const b = el('button', klasse, text); b.disabled = !!aus; b.onclick = klick; return b; };
    const reihe = (...e) => { const d = el('div', 'zeile'); d.append(...e); return d; };
    z.replaceChildren();
    if (this.text) { const p = el('p', 'mpText', this.text); p.setAttribute('role', 'status'); z.append(p); }
    if (r) {
      const c = el('div', 'mpCode', r.code); c.setAttribute('aria-label', T.mpCode + ' ' + [...r.code].join(' '));
      z.append(el('p', 'info', r.chef ? T.mpCodeSagen : T.mpCode), c);
      const l = el('div', 'mpListe'); l.append(el('span', '', this.o.name() + ' ' + T.mpDu));
      for (const a of this.andere.values()) l.append(el('span', '', a.name + ' · ' + a.rang));
      z.append(l, el('p', 'info', T.mpRegeln), knopf('gross', T.losfahren, () => this.o.los()));
      this.rennen.fenster(z, knopf, reihe);
      if (this.spruenge.size) {
        const s = el('div', 'rennListe');
        [...this.spruenge].sort((a, b) => b[1] - a[1]).forEach(([id, w], i) => s.append(el('b', '', i + 1 + '.'), el('span', '', this.rennen.name(id) + (id === r.id ? ' ' + T.mpDu : '')), el('span', 'zahl', T.spWeite(w)), el('span')));
        z.append(el('h2', '', T.spTitel), s);
      }
      const v = knopf('zweit warn', T.mpRaumVerlassen, () => this.verlassen());
      z.append(r.chef ? reihe(knopf('zweit', T.mpVerlaengern, () => this.leitung.senden({ t: 'offen' })), v) : v);
      return;
    }
    if (this.warte) { z.append(knopf('zweit', T.abbrechen, () => this.verlassen())); return; }
    const nein = this.o.hindernis();
    if (nein) { z.append(el('p', '', nein)); return; }
    if (this.zuletzt) z.append(knopf('gross', T.mpWieder(this.zuletzt.code), () => this.los(this.zuletzt.code)));
    const ein = el('input', 'mpEingabe'); ein.type = 'text'; ein.inputMode = 'numeric'; ein.maxLength = 4; ein.autocomplete = 'off'; ein.setAttribute('aria-label', T.mpCode);
    const mit = knopf('gross', T.mpMitfahren, () => { if (/^\d{4}$/.test(ein.value)) this.los(ein.value); }, true);
    ein.oninput = () => { ein.value = ein.value.replace(/\D/g, '').slice(0, 4); mit.disabled = ein.value.length !== 4; };
    for (const t of ['keydown', 'keyup']) ein.addEventListener(t, e => { e.stopPropagation(); if (t === 'keydown' && e.key === 'Enter') mit.click(); });
    z.append(el('p', '', T.mpInfo), knopf('gross', T.mpOeffnen, () => this.los(null)), el('p', 'info', T.mpOderCode), reihe(ein, mit), el('p', 'info', T.mpDaten));
  }
}
