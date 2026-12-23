// Wettrennen im Funpark mit den Mitspielern (PLAN Abschnitt 4 „Plan Version 2.2“): Einladung, Startaufstellung, Countdown, Runden, Rangliste.
// Jedes Gerät misst seine eigene Zeit ab seinem „Los“. Gesendet werden nur Mitmachen, Runden und Zeiten; nichts wird gespeichert.
import { T } from './texte.js';
import { BAHN } from './landschaft.js';

const RUF_MS = 20000, VORLAUF_MS = 4000, SCHONUNG_MS = 3000, NACH_MS = 60000, RUNDE_MAX_MS = 240000;
export const RUNDEN = [1, 3, 5];
// Kontrollpunkte im Uhrzeigersinn ab dem Start: Kurven und Geraden abwechselnd, damit niemand abkürzt
const B = BAHN, ecke = (ex, ez) => ({ x: B.mx + ex * (B.hx - B.r + B.r * Math.SQRT1_2), z: B.mz + ez * (B.hz - B.r + B.r * Math.SQRT1_2) });
export const KONTROLLE = [ecke(-1, 1), B.punkte[0], ecke(-1, -1), B.punkte[1], ecke(1, -1), B.punkte[2], ecke(1, 1)];
const NAH = 9;
const amStart = (x, z) => Math.abs(x - B.start.x) < 2.5 && Math.abs(z - B.start.z) < 7;
// Startplätze hinter der Linie, zwei nebeneinander und versetzt; Fahrtrichtung Westen
export const startplatz = nr => ({ x: B.start.x + 6 + nr * 6, z: B.start.z + (nr % 2 ? 2.9 : -2.9), r: Math.PI / 2 });
const el = (art, klasse, text) => { const e = document.createElement(art); if (klasse) e.className = klasse; if (text !== undefined) e.textContent = text; return e; };

export class Rennen {
  // z: Zusammen; aus z.o: aufstellen(platz), zurueck() (Anhänger wieder da), rennenFertig(), melde(text, schlecht), banner(text), piep(los), zahl(text)
  constructor(z) { this.z = z; this.uhr = () => performance.now(); this.phase = null; this.letzte = null; this.laeufer = new Map(); }
  get ich() { return this.z.raum ? this.z.raum.id : 0; }
  get chef() { return !!this.z.raum && this.z.raum.chef; }
  get aktiv() { return this.phase === 'count' || this.phase === 'lauf'; }
  faehrt(id = this.ich) { const l = this.aktiv && this.laeufer.get(id); return !!l && !l.fertig && !l.aus; }
  get gesperrt() { return this.phase === 'count' && this.faehrt(); }
  // Kein Rempeln zwischen Fahrern und Zuschauern und in den ersten Sekunden
  geist(id) { return this.aktiv && (this.faehrt() !== this.faehrt(id) || (this.faehrt() && this.uhr() < this.los + SCHONUNG_MS)); }
  name(id) { const a = this.z.andere.get(id); return id === this.ich ? this.z.o.name() : a ? a.name : null; }
  sende(o) { if (this.z.leitung) this.z.leitung.senden({ t: 'r', ...o }); }

  // ---- Einladung ----
  ausrufen(n) { if (this.chef && !this.phase && this.z.andere.size) this.sende({ a: 'ruf', n }); }
  antworte(ja) { if (this.phase !== 'ruf') return; this.antworten.set(this.ich, ja); this.sende({ a: 'mit', ja }); this.karte(); }
  get dabei() { return [...this.antworten].filter(([id, ja]) => ja && this.name(id) !== null).map(([id]) => id); }
  starte() {
    const ids = this.dabei;
    if (this.geschickt || !this.chef) return;
    this.geschickt = true;
    if (ids.length < 2) { this.sende({ a: 'ab' }); return; }
    for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }   // Startplätze gelost
    this.sende({ a: 'start', n: this.n, ids });
  }
  karte() {
    const o = this.z.o.anfragen;
    let k = o.querySelector('.rennKarte');
    if (this.phase !== 'ruf') { if (k) k.remove(); this.karteArt = ''; return; }
    const art = [this.chef, this.antworten.get(this.ich), this.dabei.length].join();
    if (!k || this.karteArt !== art) {
      this.karteArt = art;
      const neu = el('div', 'anfrage rennKarte');
      neu.append(el('span', '', ''));
      const knopf = (klasse, text, klick, aus) => { const b = el('button', klasse, text); b.disabled = !!aus; b.onclick = klick; neu.append(b); };
      if (this.antworten.get(this.ich) === undefined) { knopf('gross', T.rnMit, () => this.antworte(true)); knopf('zweit', T.rnZu, () => this.antworte(false)); }
      if (this.chef) { if (this.antworten.has(this.ich)) knopf('gross', T.rnStart, () => this.starte(), this.dabei.length < 2); knopf('zweit', T.rnAb, () => this.sende({ a: 'ab' })); }
      if (k) k.replaceWith(neu); else o.append(neu);
      k = neu;
    }
    const text = T.rnRuf(this.n, this.dabei.length, Math.max(0, Math.ceil((this.bis - this.uhr()) / 1000)));
    if (k.firstChild.textContent !== text) k.firstChild.textContent = text;
  }

  // ---- Nachrichten (die Weiterleitung prüft Form und Absender) ----
  nachricht(m) {
    if (m.a === 'ruf') {
      if (this.aktiv) this.ende();   // war beim Rennende im Hintergrund
      this.phase = 'ruf'; this.n = m.n; this.bis = this.uhr() + RUF_MS; this.antworten = new Map(); this.geschickt = false;
      if (this.chef) this.antworte(true); else this.z.o.piep(true);
      this.karte(); this.z.zeige();
    } else if (m.a === 'mit') { if (this.phase === 'ruf') { this.antworten.set(m.i, m.ja === true); this.karte(); } }
    else if (m.a === 'start') this.aufstellen(m);
    else if (m.a === 'ab') { if (this.phase === 'ruf') this.absagen(); else if (this.aktiv) this.ende(); }
    else if (m.a === 'aus') this.raus(m.i);
    else if (m.a === 'stand') {
      const l = (this.aktiv ? this.laeufer : this.letzte ? this.letzte.laeufer : new Map()).get(m.i);
      if (!l || l.fertig || (l.aus && this.aktiv)) return;
      [l.runde, l.zeit, l.beste] = m.d; l.punkt = 0;
      if (m.d[3] === 1) this.imZiel(l);
      this.z.zeige();
    }
  }
  absagen() { this.phase = null; this.karte(); this.z.o.melde(T.rnAbgesagt, true); this.z.zeige(); }
  aufstellen({ n, ids }) {
    if (this.aktiv) this.ende();
    this.phase = 'count'; this.n = n; this.los = this.uhr() + VORLAUF_MS; this.erste = 0; this.zahl = null; this.karte();
    this.laeufer = new Map(ids.filter(id => this.name(id) !== null).map(id => [id, { id, name: this.name(id), runde: 0, punkt: 0, zeit: 0, beste: 0, fertig: false, aus: false, weit: 0 }]));
    this.teil = this.laeufer.has(this.ich);
    if (this.teil) this.z.o.aufstellen(startplatz(ids.indexOf(this.ich)));
    else this.z.o.melde(T.rnLaeuft);
    this.z.zeige();
  }
  raus(id) {
    if (this.phase === 'ruf') { this.antworten.delete(id); this.karte(); }
    const l = this.aktiv && this.laeufer.get(id);
    if (l && !l.fertig) l.aus = true;
  }
  aufgeben() { if (!this.faehrt()) return; this.sende({ a: 'aus' }); this.raus(this.ich); this.teil = false; this.z.o.zurueck(); this.z.zeige(); }
  imZiel(l) { l.fertig = true; if (!this.erste) this.erste = this.uhr(); }

  // ---- je Bild ----
  // Kontrollpunkte abhaken und ausrechnen, wie weit jemand ist (für den Platz)
  verfolge(l, x, z) {
    if (l.punkt < KONTROLLE.length && Math.hypot(x - KONTROLLE[l.punkt].x, z - KONTROLLE[l.punkt].z) < NAH) l.punkt++;
    const p = KONTROLLE[l.punkt] || B.start;
    l.weit = l.runde * 8 + l.punkt + Math.max(0, 1 - Math.hypot(x - p.x, z - p.z) / 100);
  }
  schritt() {
    if (!this.phase) return;
    const jetzt = this.uhr();
    if (this.phase === 'ruf') {
      if (jetzt > this.bis + 5000) { this.absagen(); return; }
      const alle = [this.ich, ...this.z.andere.keys()].every(id => this.antworten.has(id));
      if (this.chef && (jetzt > this.bis || (alle && this.antworten.size > 1))) this.starte();
      this.karte();
      return;
    }
    if (this.phase === 'count') {
      const rest = Math.ceil((this.los - jetzt) / 1000), zahl = rest > 3 ? '' : rest > 0 ? String(rest) : T.zeitLos;
      if (zahl !== this.zahl) { this.zahl = zahl; if (this.teil) { this.z.o.zahl(zahl); if (zahl) this.z.o.piep(rest <= 0); } }
      if (rest > 0) return;
      this.phase = 'lauf';
      for (const l of this.laeufer.values()) l.von = this.los;
      this.z.zeige();
    }
    if (jetzt > this.los + 1000 && this.zahl) { this.zahl = null; this.z.o.zahl(''); }
    const fz = this.z.o.fz;
    for (const l of this.laeufer.values()) {
      if (l.fertig || l.aus) continue;
      if (l.id !== this.ich) { const a = this.z.andere.get(l.id); if (a && a.jetzt) this.verfolge(l, a.jetzt.x, a.jetzt.z); continue; }
      this.verfolge(l, fz.x, fz.z);
      if (l.punkt < KONTROLLE.length || !amStart(fz.x, fz.z)) continue;
      const lang = Math.round(jetzt - l.von);
      l.von = jetzt; l.runde++; l.punkt = 0; l.zeit = Math.round(jetzt - this.los); l.beste = l.beste ? Math.min(l.beste, lang) : lang;
      if (l.runde >= this.n) this.imZiel(l);
      this.sende({ a: 'stand', d: [l.runde, l.zeit, l.beste, l.fertig ? 1 : 0] });
      if (l.fertig) this.z.o.banner(T.rnZiel(this.platz(l.id), T.rnZeit(l.zeit))); else this.z.o.melde(T.rnRunde(l.runde + 1, this.n));
      this.z.zeige();
    }
    if ([...this.laeufer.values()].every(l => l.fertig || l.aus) || (this.erste && jetzt > this.erste + NACH_MS) || jetzt > this.los + this.n * RUNDE_MAX_MS) this.ende();
  }
  liste(laeufer = this.laeufer) {
    const art = l => (l.fertig ? 0 : l.aus ? 2 : 1);
    return [...laeufer.values()].sort((a, b) => art(a) - art(b) || (a.fertig ? a.zeit - b.zeit : b.weit - a.weit));
  }
  platz(id = this.ich) { return this.liste().findIndex(l => l.id === id) + 1; }
  ende() {
    const teil = this.teil;
    this.phase = null; this.teil = false; this.letzte = { n: this.n, laeufer: this.laeufer };
    this.z.o.zahl('');
    const erster = this.liste()[0];
    if (teil) { this.z.o.zurueck(); this.z.o.rennenFertig(); } else if (erster && erster.fertig) this.z.o.melde(T.rnSieger(erster.name));
    this.z.zeige();
  }
  // Raum verlassen
  leeren() { const teil = this.teil && this.aktiv; this.phase = null; this.teil = false; this.letzte = null; this.laeufer = new Map(); this.karte(); this.z.o.zahl(''); if (teil) this.z.o.zurueck(); }

  // ---- Anzeige ----
  kopf() { return this.aktiv ? (this.laeufer.has(this.ich) && !this.laeufer.get(this.ich).aus ? T.rnPlatz(this.platz(), this.laeufer.size) : T.rnLaeuft) : null; }
  text() {
    const l = this.laeufer.get(this.ich);
    if (this.phase === 'count') return T.rnGleich;
    if (!l || l.aus) return T.rnVorne(this.liste()[0].name);
    return l.fertig ? T.rnImZiel(T.rnZeit(l.zeit)) : T.rnText(l.runde + 1, this.n, T.zeit((this.uhr() - this.los) / 1000));
  }
  ziel() { if (!this.faehrt()) return null; const l = this.laeufer.get(this.ich); return KONTROLLE[l.punkt] || B.start; }
  tabelle(laeufer) {
    const t = el('div', 'rennListe');
    this.liste(laeufer).forEach((l, i) => {
      const wert = l.fertig ? T.rnZeit(l.zeit) : l.aus ? T.rnRaus : this.aktiv ? T.rnRundeKurz(l.runde + 1) : T.rnUnterwegs;
      t.append(el('b', '', l.aus ? '–' : i + 1 + '.'), el('span', '', l.name + (l.id === this.ich ? ' ' + T.mpDu : '')), el('span', 'zahl', wert), el('span', 'zahl info', l.beste ? T.rnBeste(T.rnZeit(l.beste)) : ''));
    });
    return t;
  }
  // Abschnitt im Fenster „Zusammen fahren“
  fenster(z, knopf, reihe) {
    if (this.phase === 'ruf') return;
    if (this.aktiv) {
      z.append(el('h2', '', T.rnLaeuft), this.tabelle(this.laeufer));
      const k = [];
      if (this.faehrt()) k.push(knopf('zweit', T.rnAufgeben, () => this.aufgeben()));
      if (this.chef) k.push(knopf('zweit', T.rnBeenden, () => this.sende({ a: 'ab' })));
      if (k.length) z.append(reihe(...k));
      return;
    }
    if (this.letzte) z.append(el('h2', '', T.rnErgebnis), this.tabelle(this.letzte.laeufer));
    if (this.chef) z.append(el('h2', '', this.letzte ? T.rnNochmal : T.rnTitel), reihe(...RUNDEN.map(n => knopf(n === 3 ? 'gross' : 'zweit', T.rnRunden(n), () => this.ausrufen(n), !this.z.andere.size))));
    else z.append(el('p', 'info', T.rnWer));
  }
}
