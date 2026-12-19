// v0.4 Traktor selbst gestalten (Werkstatt): Spray auf Haube oben und beiden Seiten, Text, Auspuffwahl
// v1.0 Stufen (PLAN Entscheidungen 16.12.2026 „v1.0 Gestalten-Stufen“): Grundfarben Rot/Gelb/Blau (Weiss, Schwarz frei),
// Mischpalette in 3 Stufen, Pinsel klein/gross und Schablonen, Text in 4 Stufen. Alte Spraydosen entfallen.
// Alles bleibt im Gerät (nichts wird hochgeladen).
import * as THREE from 'three';
import { T } from './texte.js';
import { PX_JE_M } from './traktor.js';
import { GRUNDFARBEN_PREISE, MISCH_PREISE, PINSEL_PREISE, TEXT_PREISE } from './wirtschaft.js';

export const GRUNDFARBEN = {
  weiss: { name: 'Weiss', farbe: '#f4f4f2', frei: true },
  schwarz: { name: 'Schwarz', farbe: '#1b1c1e', frei: true },
  rot: { name: 'Rot', farbe: '#d92b2b' },
  gelb: { name: 'Gelb', farbe: '#f4d21f' },
  blau: { name: 'Blau', farbe: '#1f5fcf' }
};
export const PALETTE_MAX = 8;
export const PINSEL = [0.035, 0.07, 0.14];   // Radius in Metern: klein, mittel, gross
const PINSEL_ID = ['klein', 'mittel', 'gross'];
export const SCHABLONEN = ['stern', 'flamme', 'herz', 'streifen'];
export const TEXT = {
  max: 12,
  schriften: [
    { name: 'Fett', font: '700 40px Barlow, system-ui, sans-serif', breite: 1 },
    { name: 'Schmal', font: '600 40px Barlow, system-ui, sans-serif', breite: 0.72 },
    { name: 'System', font: '600 37px system-ui, -apple-system, sans-serif', breite: 1 }
  ],
  farben: ['#f4f4f2', '#1b1c1e', '#f4d21f', '#d92b2b', '#1d3fa8', '#b8bec6']
};
export const AUSPUFF = {
  standard: { name: 'Standard', preis: 0 },
  chrom: { name: 'Chrom hoch', preis: 50 },
  gebogen: { name: 'Gebogen mit Regenklappe', preis: 80 },
  doppel: { name: 'Doppelrohr', preis: 120 }
};
const UNDO_MAX = 20;
export const textFilter = s => String(s || '').replace(/[^A-Za-z0-9ÄÖÜäöüß]/g, '').slice(0, TEXT.max);
export const farbeOk = f => typeof f === 'string' && /^#[0-9a-f]{6}$/.test(f);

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
  rechts: { pos: [8, 2.3, -1.4], ziel: [0, 1.5, -1.4] }
};

// Text auf die Haube; Stufe 1 nur weiss und Fett, 2 Farben, 3 Schriften, 4 Umriss und Schatten
export function zeichneText(l, text) {
  const c = l.ctx;
  c.clearRect(0, 0, l.W, l.H);
  const inhalt = textFilter(text && text.inhalt);
  const st = (text && text.stufe) || 0;
  if (st >= 1 && inhalt) {
    const s = TEXT.schriften[st >= 3 ? text.schrift : 0] || TEXT.schriften[0];
    c.save();
    c.translate(l.W / 2, l.H / 2 + 2);
    c.scale(s.breite, 1);
    c.font = s.font;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    // so breit wie möglich, aber nie über den Rand
    const w = c.measureText(inhalt).width;
    const max = (l.W - 24) / s.breite;
    if (w > max) c.scale(max / w, max / w);
    const farbe = TEXT.farben[st >= 2 ? text.farbe : 0] || TEXT.farben[0];
    if (st >= 4 && text.schatten) { c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillText(inhalt, 3, 3); }
    c.lineWidth = st >= 4 && text.umriss ? 7 : 4;
    c.strokeStyle = st >= 4 && text.umriss ? '#111' : 'rgba(0,0,0,0.35)';
    c.lineJoin = 'round';
    c.strokeText(inhalt, 0, 0);
    c.fillStyle = farbe;
    c.fillText(inhalt, 0, 0);
    c.restore();
  }
  l.tex.needsUpdate = true;
}

// Bild (PNG-Daten) in eine Fläche laden
export function ladeBild(l, daten) {
  if (typeof daten !== 'string' || !daten.startsWith('data:image/png;base64,')) return;
  const img = new Image();
  img.onload = () => { l.ctx.clearRect(0, 0, l.W, l.H); l.ctx.drawImage(img, 0, 0); l.tex.needsUpdate = true; };
  img.src = daten;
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

export class Gestalten {
  // h: { traktor, lader, stand, kaufe(preis, schmuck) -> bool, melde(text, schlecht), auspuff(art), sichern(), fertig(), gestaltet() }
  constructor(h) {
    this.h = h;
    this.aktiv = false;
    this.seite = 'links';
    this.farbe = GRUNDFARBEN.weiss.farbe;
    this.pinsel = 1;
    this.schablone = null;
    this.undo = { oben: [], links: [], rechts: [] };
    this.geaendert = {};
    this.misch = { a: GRUNDFARBEN.weiss.farbe, b: GRUNDFARBEN.schwarz.farbe, t: 0.5 };
    this.kamera = new THREE.PerspectiveCamera(40, 1, 0.1, 500);
    this.ray = new THREE.Raycaster();
    this.el = document.getElementById('gestalten');
    this.baue();
    this.zeiger();
  }

  groesse(aspect) { this.kamera.aspect = aspect; this.kamera.updateProjectionMatrix(); }

  oeffne() {
    this.aktiv = true;
    this.h.lader.schwinge.visible = false;   // Lader verdeckt sonst die Haube
    document.body.classList.add('gestalten');
    this.el.hidden = false;
    this.zeigeSeite(this.seite);
    this.aktualisiere();
  }

  schliesse() {
    this.probeWeg();
    this.aktiv = false;
    this.malen = null;
    this.el.hidden = true;
    this.panel.hidden = true;
    document.body.classList.remove('gestalten');
    this.h.lader.schwinge.visible = true;
    // geänderte Flächen als PNG im Stand ablegen
    const st = this.h.stand;
    for (const k of Object.keys(this.geaendert)) st.spray[k] = this.h.traktor.flaechen[k].canvas.toDataURL('image/png');
    this.geaendert = {};
  }

  zeigeSeite(s) {
    this.seite = s;
    this.setzeKamera();
    this.aktualisiere();
  }

  setzeKamera() {
    const g = this.h.traktor.gruppe, a = ANSICHT[this.seite];
    g.updateMatrixWorld(true);
    this.kamera.position.set(...a.pos).applyMatrix4(g.matrixWorld);
    this.kamera.lookAt(new THREE.Vector3(...a.ziel).applyMatrix4(g.matrixWorld));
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

  baue() {
    const el = this.el;
    el.textContent = '';
    const seiten = document.createElement('div'); seiten.id = 'gSeiten'; el.appendChild(seiten);
    this.seitenKnoepfe = {};
    for (const [k, t] of [['oben', T.gOben], ['links', T.gLinks], ['rechts', T.gRechts]]) {
      this.seitenKnoepfe[k] = this.knopf(seiten, t, 'gTab', () => this.zeigeSeite(k));
    }
    const links = document.createElement('div'); links.id = 'gLinks'; el.appendChild(links);
    this.farbenEl = document.createElement('div'); this.farbenEl.id = 'gFarben'; links.appendChild(this.farbenEl);
    const pinsel = document.createElement('div'); pinsel.id = 'gPinsel'; links.appendChild(pinsel);
    this.pinselKnoepfe = PINSEL.map((r, i) => {
      const b = this.knopf(pinsel, '', 'gPinselKnopf', () => this.waehlePinsel(i));
      b.style.setProperty('--d', (0.5 + i * 0.55) + 'rem');
      b.setAttribute('aria-label', T.gPinsel[i]);
      return b;
    });
    this.schabKnopf = this.knopf(links, T.gSchablonen, 'gAktion klein', () => this.zeigeSchablonen());
    const rechts = document.createElement('div'); rechts.id = 'gRechts'; el.appendChild(rechts);
    this.knopf(rechts, T.gZurueck, 'gAktion', () => this.rueckgaengig());
    this.loeschKnopf = this.knopf(rechts, T.gLoeschen, 'gAktion', () => this.loeschen());
    this.knopf(rechts, T.gMischen, 'gAktion', () => this.zeigeMischen());
    this.knopf(rechts, T.gText, 'gAktion', () => this.zeigeText());
    this.knopf(rechts, T.gAuspuff, 'gAktion', () => this.zeigeAuspuff());
    this.knopf(rechts, T.gFertig, 'gAktion gross', () => this.h.fertig());
    this.hinweis = document.createElement('div'); this.hinweis.id = 'gHinweis'; el.appendChild(this.hinweis);
    this.panel = document.createElement('div'); this.panel.id = 'gPanel'; this.panel.className = 'karte'; this.panel.hidden = true;
    el.appendChild(this.panel);
  }

  // Farbknöpfe: Grundfarben (gekauft oder mit Preis) und gemischte Palette
  aktualisiere() {
    const st = this.h.stand;
    for (const [k, b] of Object.entries(this.seitenKnoepfe)) b.classList.toggle('an', k === this.seite);
    this.farbenEl.textContent = '';
    const preis = GRUNDFARBEN_PREISE[Math.min(st.farben.filter(f => !GRUNDFARBEN[f].frei).length, GRUNDFARBEN_PREISE.length - 1)];
    for (const [k, f] of Object.entries(GRUNDFARBEN)) {
      const hat = st.farben.includes(k);
      const b = this.knopf(this.farbenEl, hat ? '' : String(preis), 'gFarbe', () => this.waehleGrund(k, preis));
      b.style.setProperty('--f', f.farbe);
      b.setAttribute('aria-label', hat ? f.name : T.gFarbeKaufen(f.name, preis));
      b.classList.toggle('zu', !hat);
      b.classList.toggle('an', hat && f.farbe === this.farbe);
    }
    for (const f of st.palette) {
      const b = this.knopf(this.farbenEl, '', 'gFarbe', () => { this.farbe = f; this.aktualisiere(); });
      b.style.setProperty('--f', f);
      b.setAttribute('aria-label', f);
      b.classList.toggle('an', f === this.farbe);
    }
    this.pinselKnoepfe.forEach((b, i) => {
      const id = PINSEL_ID[i], hat = id === 'mittel' || st.pinsel[id];
      b.classList.toggle('an', !this.schablone && i === this.pinsel);
      b.classList.toggle('zu', !hat);
      b.textContent = hat ? '' : PINSEL_PREISE[id];
    });
    this.schabKnopf.classList.toggle('an', !!this.schablone);
    this.schabKnopf.textContent = this.schablone ? T.gSchablone[SCHABLONEN.indexOf(this.schablone)] : T.gSchablonen;
    this.hinweis.textContent = T.gHinweis;
  }

  waehleGrund(k, preis) {
    const st = this.h.stand;
    if (!st.farben.includes(k)) {
      if (!this.h.kaufe(preis, true)) return;
      st.farben.push(k);
      this.h.melde(T.gekauftMeldung);
    }
    this.farbe = GRUNDFARBEN[k].farbe;
    this.aktualisiere();
  }

  waehlePinsel(i) {
    const st = this.h.stand, id = PINSEL_ID[i];
    if (id !== 'mittel' && !st.pinsel[id]) {
      if (!this.h.kaufe(PINSEL_PREISE[id], true)) return;
      st.pinsel[id] = true;
      this.h.melde(T.gekauftMeldung);
    }
    this.pinsel = i;
    this.schablone = null;
    this.aktualisiere();
  }

  // ---- Sprühen ----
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
      if (this.schablone) {
        const p = punkt(e);
        if (p) { this.merke(this.seite); this.geaendert[this.seite] = true; this.stempel(p); this.h.gestaltet(); }
        return;
      }
      // Strich beginnt auch neben der Fläche; Rückgängig-Schritt erst beim ersten Treffer
      this.malen = { id: e.pointerId, letzter: null, gemerkt: false };
      const p = punkt(e);
      if (p) this.tupfeStart(p);
    });
    flaeche.addEventListener('pointermove', e => {
      if (!this.malen || e.pointerId !== this.malen.id) return;
      const p = punkt(e);
      if (!p) { this.malen.letzter = null; return; }
      if (!this.malen.gemerkt) { this.tupfeStart(p); return; }
      const a = this.malen.letzter;
      const r = PINSEL[this.pinsel] * PX_JE_M;
      if (a && a.mesh === p.mesh) {
        const d = Math.hypot(p.x - a.x, p.y - a.y), n = Math.max(1, Math.ceil(d / (r * 0.35)));
        for (let i = 1; i <= n; i++) this.tupfe({ ...p, x: a.x + (p.x - a.x) * i / n, y: a.y + (p.y - a.y) * i / n }, true);
        p.l.tex.needsUpdate = true;
      } else this.tupfe(p);
      this.malen.letzter = p;
    });
    const ende = e => { if (this.malen && e.pointerId === this.malen.id) this.malen = null; };
    flaeche.addEventListener('pointerup', ende);
    flaeche.addEventListener('pointercancel', ende);
  }

  tupfeStart(p) {
    this.merke(this.seite);
    this.malen.gemerkt = true;
    this.malen.letzter = p;
    this.geaendert[this.seite] = true;
    this.tupfe(p);
    this.h.gestaltet();
  }

  // Ein weicher Sprühpunkt, auf den Bereich des getroffenen Teils begrenzt
  tupfe(p, ohneUpdate) {
    const c = p.l.ctx, r = PINSEL[this.pinsel] * PX_JE_M;
    const [bx, by, bw, bh] = p.mesh.userData.bereich;
    const f = this.farbe;
    const v = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    v.addColorStop(0, f); v.addColorStop(0.55, f + 'e6'); v.addColorStop(1, f + '00');
    c.save();
    c.beginPath(); c.rect(bx, by, bw, bh); c.clip();
    c.fillStyle = v;
    c.beginPath(); c.arc(p.x, p.y, r, 0, Math.PI * 2); c.fill();
    c.restore();
    if (!ohneUpdate) p.l.tex.needsUpdate = true;
  }

  // Schablone: Form in der Pinselgrösse stempeln (klein/mittel/gross)
  stempel(p) {
    const c = p.l.ctx, r = PINSEL[this.pinsel] * PX_JE_M * 2.6;
    const [bx, by, bw, bh] = p.mesh.userData.bereich;
    c.save();
    c.beginPath(); c.rect(bx, by, bw, bh); c.clip();
    c.translate(p.x, p.y);
    c.fillStyle = this.farbe;
    form(c, this.schablone, r);
    c.restore();
    p.l.tex.needsUpdate = true;
  }

  merke(seite) {
    const l = this.h.traktor.flaechen[seite], u = this.undo[seite];
    u.push(l.ctx.getImageData(0, 0, l.W, l.H));
    if (u.length > UNDO_MAX) u.shift();
  }

  rueckgaengig() {
    const u = this.undo[this.seite], l = this.h.traktor.flaechen[this.seite];
    if (!u.length) return;
    l.ctx.putImageData(u.pop(), 0, 0);
    l.tex.needsUpdate = true;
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
    const l = this.h.traktor.flaechen[this.seite];
    this.merke(this.seite);
    l.ctx.clearRect(0, 0, l.W, l.H);
    l.tex.needsUpdate = true;
    this.geaendert[this.seite] = true;
  }
  loeschZurueck() {
    this.loeschFrage = false;
    this.loeschKnopf.textContent = T.gLoeschen;
    this.loeschKnopf.classList.remove('warn');
  }

  // ---- Panels ----
  panelStart(titel) {
    if (titel !== this.probeTitel) this.probeWeg();   // v1.1: Anprobe endet beim Wechsel in ein anderes Fenster
    const p = this.panel;
    p.textContent = '';
    p.hidden = false;
    const h = document.createElement('h2'); h.textContent = titel; p.appendChild(h);
    return p;
  }
  panelZu(p) { this.knopf(p, T.gPanelZu, 'gross', () => { this.probeWeg(); this.panel.hidden = true; this.h.sichern(); this.aktualisiere(); }); }

  // v1.1 „Erst ansehen, dann kaufen“: Auspuff oder Text-Stufe nur probehalber zeigen; ohne Kauf wieder wie vorher
  probeWeg() {
    const st = this.h.stand;
    if (this.probeAuspuff) this.h.auspuff(st.auspuff);
    if (this.probeText) zeichneText(this.h.traktor.textLeinwand, st.text);
    this.probeAuspuff = null; this.probeText = 0; this.probeTitel = null;
  }
  // Kauf-Knopf der Anprobe: bei zu wenig Münzen grau mit „Noch n Münzen sparen“
  probeKaufKnopf(p, preis, kauf) {
    const st = this.h.stand, ok = st.muenzen >= preis;
    const b = this.knopf(p, ok ? T.probeKaufen(preis) : T.probeSparen(preis - st.muenzen), 'gross', () => {
      if (!this.h.kaufe(preis, true)) return;
      this.probeAuspuff = null; this.probeText = 0; this.probeTitel = null;   // gekauft: nicht zurückstellen
      kauf();
      this.h.melde(T.gekauftMeldung);
    });
    b.disabled = !ok;
    return b;
  }
  info(p, text) { const i = document.createElement('p'); i.className = 'info'; i.textContent = text; p.appendChild(i); return i; }
  kaufKnopf(p, text, preis, kauf) {
    const st = this.h.stand;
    const b = this.knopf(p, st.muenzen >= preis ? text : `${text} – ${T.zuWenigKurz}`, 'gross', () => { if (this.h.kaufe(preis, true)) { kauf(); this.h.melde(T.gekauftMeldung); } });
    b.disabled = st.muenzen < preis;
    return b;
  }

  zeigeSchablonen() {
    const st = this.h.stand, p = this.panelStart(T.gSchablonen);
    if (!st.pinsel.schablonen) {
      this.kaufKnopf(p, T.gPinselKaufen(T.gSchablonen, PINSEL_PREISE.schablonen), PINSEL_PREISE.schablonen, () => { st.pinsel.schablonen = true; this.zeigeSchablonen(); });
      this.panelZu(p);
      return;
    }
    const liste = document.createElement('div'); liste.className = 'zeile gWahl'; p.appendChild(liste);
    SCHABLONEN.forEach((s, i) => {
      const b = this.knopf(liste, T.gSchablone[i], 'zweit', () => { this.schablone = s; this.panel.hidden = true; this.aktualisiere(); });
      b.classList.toggle('an', this.schablone === s);
    });
    this.knopf(p, T.gPinsel[1], 'zweit', () => { this.schablone = null; this.panel.hidden = true; this.aktualisiere(); });
    this.panelZu(p);
  }

  // Mischpalette: Stufe 1 halb-halb, 2 heller/dunkler, 3 frei
  zeigeMischen() {
    const st = this.h.stand, p = this.panelStart(T.gMischen);
    if (st.misch < 1) {
      this.info(p, T.gMischInfo[0]);
      this.kaufKnopf(p, T.gMischenFrei(MISCH_PREISE[0]), MISCH_PREISE[0], () => { st.misch = 1; this.zeigeMischen(); });
      this.panelZu(p);
      return;
    }
    const m = this.misch;
    if (st.misch < 3) m.t = 0.5;
    const verfuegbar = [...st.farben.map(k => GRUNDFARBEN[k].farbe), ...st.palette];
    const wahl = (titel, key) => {
      this.info(p, titel);
      const z = document.createElement('div'); z.className = 'gMischZeile'; p.appendChild(z);
      for (const f of verfuegbar) {
        const b = this.knopf(z, '', 'gFarbe klein', () => { m[key] = f; this.zeigeMischen(); });
        b.style.setProperty('--f', f);
        b.classList.toggle('an', m[key] === f);
      }
    };
    wahl(T.gMischA, 'a');
    wahl(T.gMischB, 'b');
    if (st.misch >= 3) {
      const r = document.createElement('input');
      r.type = 'range'; r.min = 10; r.max = 90; r.step = 10; r.value = Math.round(m.t * 100);
      r.setAttribute('aria-label', 'Mischverhältnis');
      r.addEventListener('input', () => { m.t = r.value / 100; vorschau.style.background = mische(m.a, m.b, m.t); });
      p.appendChild(r);
    }
    const vorschau = document.createElement('div'); vorschau.className = 'gVorschau'; p.appendChild(vorschau);
    vorschau.style.background = mische(m.a, m.b, m.t);
    if (st.misch >= 2) {
      const z = document.createElement('div'); z.className = 'zeile'; p.appendChild(z);
      this.knopf(z, T.gHeller, 'zweit', () => { m.a = mische(m.a, GRUNDFARBEN.weiss.farbe, 0.3); m.b = m.a; m.t = 0.5; this.zeigeMischen(); });
      this.knopf(z, T.gDunkler, 'zweit', () => { m.a = mische(m.a, GRUNDFARBEN.schwarz.farbe, 0.3); m.b = m.a; m.t = 0.5; this.zeigeMischen(); });
    }
    const voll = st.palette.length >= PALETTE_MAX;
    const b = this.knopf(p, voll ? T.gPaletteVoll : T.gInPalette, 'gross', () => {
      const f = mische(m.a, m.b, m.t);
      if (!st.palette.includes(f)) st.palette.push(f);
      this.farbe = f;
      this.h.sichern();
      this.panel.hidden = true;
      this.aktualisiere();
    });
    b.disabled = voll;
    if (st.misch < 3) {
      const s = st.misch + 1;
      this.info(p, T.gMischInfo[s - 1]);
      this.kaufKnopf(p, T.gMischStufe(s, MISCH_PREISE[s - 1]), MISCH_PREISE[s - 1], () => { st.misch = s; this.zeigeMischen(); });
    }
    this.panelZu(p);
  }

  zeigeText() {
    const st = this.h.stand, t = st.text, p = this.panelStart(T.gText);
    // v1.1: nächste Stufe erst ansehen (Beispiel am Traktor), dann kaufen oder zurück
    const stufeKaufen = () => {
      if (t.stufe >= TEXT_PREISE.length) return;
      const s = t.stufe + 1, preis = TEXT_PREISE[s - 1];
      this.info(p, T.gTextStufeInfo[s - 1]);
      if (this.probeText !== s) {
        this.knopf(p, T.probeStufeAnsehen(s), 'gross', () => {
          this.probeTitel = T.gText; this.probeText = s;
          if (this.seite === 'oben') this.zeigeSeite('links');   // Text steht seitlich an der Haube
          zeichneText(this.h.traktor.textLeinwand, {
            ...t, stufe: s, inhalt: t.inhalt || T.gTextBeispiel,
            farbe: s === 2 ? 3 : t.farbe, schrift: s === 3 ? Math.min(2, TEXT.schriften.length - 1) : t.schrift,
            umriss: s === 4 ? true : t.umriss, schatten: s === 4 ? true : t.schatten
          });
          this.zeigeText();
        });
        return;
      }
      this.info(p, T.probeTextInfo);
      const z = document.createElement('div'); z.className = 'zeile'; p.appendChild(z);
      this.probeKaufKnopf(z, preis, () => { t.stufe = s; zeichneText(this.h.traktor.textLeinwand, t); this.h.sichern(); this.zeigeText(); });
      this.knopf(z, T.probeDochNicht, 'zweit', () => { this.probeWeg(); this.zeigeText(); });
    };
    if (t.stufe < 1) {
      this.info(p, T.gTextInfo);
      stufeKaufen();
      this.panelZu(p);
      return;
    }
    const neu = () => { zeichneText(this.h.traktor.textLeinwand, t); this.h.gestaltet(); };
    const ein = document.createElement('input');
    ein.type = 'text'; ein.maxLength = TEXT.max; ein.value = t.inhalt;
    ein.autocomplete = 'off'; ein.spellcheck = false;
    ein.setAttribute('autocapitalize', 'characters');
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
    const zeile = (werte, aktiv, setze, mach) => {
      const z = document.createElement('div'); z.className = 'zeile gWahl';
      werte.forEach((w, i) => {
        const b = this.knopf(z, '', 'zweit', () => { setze(i); neu(); this.zeigeText(); });
        mach(b, w, i);
        b.classList.toggle('an', i === aktiv);
      });
      p.appendChild(z);
    };
    if (t.stufe >= 2) zeile(TEXT.farben, t.farbe, i => { t.farbe = i; }, (b, f) => { b.style.background = f; b.setAttribute('aria-label', f); });
    if (t.stufe >= 3) zeile(TEXT.schriften, t.schrift, i => { t.schrift = i; }, (b, s) => { b.textContent = s.name; b.style.font = s.font.replace(/\d+px/, '1.1rem'); });
    if (t.stufe >= 4) {
      const z = document.createElement('div'); z.className = 'zeile gWahl'; p.appendChild(z);
      const u = this.knopf(z, T.gUmriss, 'zweit', () => { t.umriss = !t.umriss; neu(); this.zeigeText(); });
      u.classList.toggle('an', !!t.umriss);
      const s = this.knopf(z, T.gSchatten, 'zweit', () => { t.schatten = !t.schatten; neu(); this.zeigeText(); });
      s.classList.toggle('an', !!t.schatten);
    }
    stufeKaufen();
    this.panelZu(p);
  }

  zeigeAuspuff() {
    const st = this.h.stand, p = this.panelStart(T.gAuspuff);
    const liste = document.createElement('div'); liste.className = 'gListe'; p.appendChild(liste);
    for (const [k, a] of Object.entries(AUSPUFF)) {
      const hat = st.auspuffe.includes(k), gew = st.auspuff === k, probe = this.probeAuspuff === k;
      const z = document.createElement('div'); z.className = 'ware' + (gew && !this.probeAuspuff ? ' gewaehlt' : '') + (probe ? ' probe' : '');
      const n = document.createElement('div'); n.className = 'name'; n.textContent = a.name;
      const pr = document.createElement('div'); pr.className = 'preis'; pr.textContent = hat ? T.gekauft : T.preis(a.preis);
      z.append(n, pr);
      if (hat) {
        const b = this.knopf(z, gew ? T.gewaehlt : T.waehlen, '', () => { this.probeWeg(); st.auspuff = k; this.h.auspuff(k); this.zeigeAuspuff(); });
        b.disabled = gew;
      } else if (!probe) {
        // v1.1: erst ansehen – Auspuff probehalber am Traktor
        this.knopf(z, T.ansehen, '', () => { this.probeTitel = T.gAuspuff; this.probeAuspuff = k; this.h.auspuff(k); this.zeigeAuspuff(); });
      } else {
        this.probeKaufKnopf(z, a.preis, () => { st.auspuffe.push(k); st.auspuff = k; this.h.auspuff(k); this.h.sichern(); this.zeigeAuspuff(); });
        this.knopf(z, T.probeDochNicht, 'zweit', () => { this.probeWeg(); this.zeigeAuspuff(); });
      }
      liste.appendChild(z);
    }
    if (this.probeAuspuff) this.info(p, T.probeAuspuffInfo);
    this.panelZu(p);
  }
}
