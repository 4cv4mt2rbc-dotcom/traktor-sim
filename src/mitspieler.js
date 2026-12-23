// Mehrspieler (PLAN Abschnitt 4): die Traktoren der anderen, mit ihrem eigenen Aussehen (Grösse, Farben, Bemalung, Text, Emblem,
// Auspuff, Tuning, Lader, Anhänger). Gebaut wie der eigene Traktor, dann zu wenigen Netzen zusammengefasst; Räder, Lader und
// Anhänger bleiben beweglich. Was von aussen kommt, wird hier geprüft, bevor es verwendet wird.
import * as THREE from 'three';
import { baueTraktor, setzeFarben, setzeGroesse, zeigeSchaden, zeigeTuning, setzeAuspuff, TRAKTOREN } from './traktor.js';
import { TEILE, EMBLEM_FORMEN, pruefeText, farbeOk, zeichneText, emblemStellen } from './gestalten.js';
import { LACKE, AUSPUFF, TUNING_PREISE } from './laden.js';
import { Lader } from './lader.js';
import { Motorraum } from './motorraum.js';
import { Kabine } from './kabine.js';
import { Anhaenger, ANHAENGER } from './anhaenger.js';
import { zusammenfassen } from './zusammenfassen.js';

export const EBENE_SCHILD = 3;   // Namensschilder: nicht im Rückspiegel (dort wäre die Schrift verkehrt)
export const WERKZEUGE = ['gabel', 'schaufel', 'palettengabel', 'holzgreifer'];
export const ANHAENGER_ARTEN = ['wagen', 'kipper', 'wasserfass', 'vieh', 'grubber', 'langholz'];
export const BILDER = ['oben', 'links', 'rechts', 'emblem'];
const STILL = 20000;                 // so lange nichts gehört (Gerät weggelegt): ausblenden, damit kein Traktor im Weg steht
const PUFFER = 120, VORAUS = 250;   // Anzeige 120 ms verzögert, höchstens 250 ms vorausgerechnet

// ---- Aussehen ----
export const aussehenVon = st => ({ traktor: st.traktor, lack: st.lack, teile: st.teile, auspuff: st.auspuff, emblem: st.emblem, text: st.text, turbo: st.tuning.turbo > 0 ? 1 : 0, reifen: st.tuning.reifen });
export function pruefeAussehen(a) {
  a = a && typeof a === 'object' ? a : {};
  const wahl = (liste, w, sonst) => (typeof w === 'string' && Object.hasOwn(liste, w) ? w : sonst), t = a.teile || {}, e = a.emblem || {};
  return { traktor: wahl(TRAKTOREN, a.traktor, 'hof'), lack: wahl(LACKE, a.lack, 'rot'), auspuff: wahl(AUSPUFF, a.auspuff, 'standard'),
    teile: Object.fromEntries(TEILE.map(k => [k, farbeOk(t[k]) ? t[k] : null])),
    emblem: { form: EMBLEM_FORMEN.includes(e.form) ? e.form : 'rund', grund: farbeOk(e.grund) ? e.grund : null },
    text: pruefeText(a.text), turbo: a.turbo === 1 ? 1 : 0, reifen: Number.isInteger(a.reifen) ? Math.max(0, Math.min(TUNING_PREISE.length, a.reifen)) : 0 };
}
export const farbeVon = a => a.teile.rumpf || '#' + LACKE[a.lack].lack.toString(16).padStart(6, '0');

// ---- Modell ----
const LACK = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2 });   // für alle Mitspieler dasselbe
const GLAS = new THREE.MeshStandardMaterial({ color: 0x9fc4cf, transparent: true, opacity: 0.3, roughness: 0.08, metalness: 0.3, depthWrite: false });
const farben = new Map();
const farbe = f => { const k = f.getHex(); if (!farben.has(k)) farben.set(k, new THREE.MeshStandardMaterial({ color: f.clone(), roughness: 0.5, metalness: 0.2 })); return farben.get(k); };
// Alle Malflächen eines Traktors auf einem Bild: [x, y] je Fläche
const ATLAS = { W: 896, H: 512, lage: { oben: [0, 0], links: [128, 0], rechts: [128, 208], emblem: [640, 0], text: [128, 416] } };

// Sichtbare Teile unter den Wurzeln zu einem Netz mit Eckpunktfarben (dazu Scheiben und Bemalung, falls vorhanden)
function netz(wurzeln, schatten, bemalt, bildMat) {
  const ziel = new THREE.Group(), bunt = new THREE.Group(), glas = new THREE.Group(), bild = new THREE.Group();
  const dazu = (g, geo, mat, o) => { const n = new THREE.Mesh(geo, mat); n.matrixAutoUpdate = false; n.matrix.copy(o.matrixWorld); g.add(n); return n; };
  for (const w of wurzeln) {
    w.updateMatrixWorld(true);
    w.traverseVisible(o => {
      if (!o.isMesh) return;
      const m = o.material;
      if (m.map) {
        const b = bemalt && bemalt.get(m.map);
        if (!b) return;
        const geo = o.geometry.clone(), uv = geo.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, (b.x + uv.getX(i) * b.W) / ATLAS.W, 1 - (b.y + (1 - uv.getY(i)) * b.H) / ATLAS.H);
        dazu(bild, geo, bildMat, o);
      } else if (m.transparent) dazu(glas, o.geometry, GLAS, o);
      else { const n = dazu(bunt, o.geometry, farbe(m.color), o); n.castShadow = schatten; n.receiveShadow = true; }
    });
  }
  for (const n of zusammenfassen(ziel, [bunt])) n.material = LACK;
  zusammenfassen(ziel, [glas], true).forEach(n => { n.renderOrder = 4; });
  zusammenfassen(ziel, [bild], true).forEach(n => { n.renderOrder = 2; });
  return ziel;
}
const abnehmen = o => { o.parent.remove(o); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.visible = true; return o; };
const halter = (o, innen) => { const g = new THREE.Group(); g.position.copy(o.position); g.scale.copy(o.scale); g.add(innen); return g; };

function baueModell(a) {
  const masse = TRAKTOREN[a.traktor].masse, t = baueTraktor(LACKE[a.lack].lack), lader = new Lader(t.gruppe, t.lackMat, t.rumpf);
  setzeFarben(t, LACKE[a.lack], a.teile); zeigeSchaden(t, 0); setzeAuspuff(t, a.auspuff);
  setzeGroesse(t, masse); lader.setzeMasse(masse);
  new Motorraum(t.rumpf, t.lackMat).setze(a.traktor); new Kabine(t).setze(a.traktor);
  zeigeTuning(t, { turbo: a.turbo, reifen: a.reifen });

  // Bemalung: die Leinwände des Traktors zeichnen weiter, jede Änderung kommt auf das gemeinsame Bild
  const c = document.createElement('canvas'); c.width = ATLAS.W; c.height = ATLAS.H;
  const g2 = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const bildMat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.55, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  const bemalt = new Map();
  emblemStellen(t.flaechen.emblem, a.emblem);
  const flaechen = { ...t.flaechen, text: t.textLeinwand };
  for (const [k, l] of Object.entries(flaechen)) {
    const [x, y] = ATLAS.lage[k], quelle = l.anzeige || l, vorher = l.fertig;
    bemalt.set(quelle.tex, { x, y, W: l.W, H: l.H });
    l.fertig = () => { vorher(); g2.clearRect(x, y, l.W, l.H); g2.drawImage(quelle.canvas, x, y); tex.needsUpdate = true; };
    l.fertig();
  }
  zeichneText(t.textLeinwand, a.text);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => zeichneText(t.textLeinwand, a.text));

  // bewegliche Teile abnehmen, den Rest zusammenfassen
  const gruppe = new THREE.Group(); gruppe.rotation.order = 'YXZ';
  const vorne = t.vorne.map(v => { const rad = netz([abnehmen(v.rad)], false), d = halter(v.dreh, rad); gruppe.add(d); return { dreh: d, rad }; });
  const hinten = t.hinten.map(r => { const lage = { position: r.position.clone(), scale: r.scale.clone() }, rad = netz([abnehmen(r)], false); gruppe.add(halter(lage, rad)); return rad; });
  const modelle = lader.modelle, gelenk = new THREE.Group(), werkzeuge = {};
  gelenk.position.copy(lader.gelenk.position);
  for (const w of WERKZEUGE) { werkzeuge[w] = netz([abnehmen(modelle[w]), lader.traeger.clone()], false); werkzeuge[w].visible = false; gelenk.add(werkzeuge[w]); }
  lader.schwinge.remove(lader.gelenk);
  const dreh = { position: lader.schwinge.position.clone(), scale: lader.schwinge.scale.clone() };   // Drehpunkt merken: abnehmen setzt ihn auf 0
  const schwinge = halter(dreh, netz([abnehmen(lader.schwinge)], false));
  schwinge.add(gelenk);
  gruppe.add(schwinge, netz([t.gruppe], true, bemalt, bildMat));
  const arm = -gelenk.position.z;
  return { gruppe, masse, vorne, hinten, schwinge, gelenk, werkzeuge, flaechen, tex, bildMat, unten: lader.unten, oben: lader.oben, arm, lang: lader.lang };
}

// Anhänger: ein Netz je Art, für alle Mitspieler dasselbe
let vorlage = null;
const wagen = {};
function anhaengerNetz(art) {
  if (!wagen[art]) {
    if (!vorlage) vorlage = new Anhaenger(new THREE.Group(), () => 0, []);
    wagen[art] = netz([abnehmen(vorlage.modelle[art].gruppe)], true).children[0];
  }
  const n = new THREE.Mesh(wagen[art].geometry, LACK); n.castShadow = n.receiveShadow = true; n.rotation.order = 'YXZ';
  return n;
}

// Kind zu Fuss: einfache Figur mit Helm in der Farbe des Traktors, ein Netz
function baueFigur(helm) {
  const g = new THREE.Group(), teil = (geo, f, x, y, z = 0) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: f })); m.position.set(x, y, z); g.add(m); };
  for (const s of [-1, 1]) { teil(new THREE.CapsuleGeometry(0.085, 0.5, 3, 8), 0x3b4a63, s * 0.11, 0.34); teil(new THREE.CapsuleGeometry(0.06, 0.4, 3, 8), 0xf4d21f, s * 0.27, 0.92); }
  teil(new THREE.CapsuleGeometry(0.19, 0.32, 4, 12), 0xf4d21f, 0, 0.92);   // Warnweste
  teil(new THREE.SphereGeometry(0.15, 14, 10), 0xe3b78f, 0, 1.37);
  teil(new THREE.SphereGeometry(0.18, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), helm, 0, 1.4);
  teil(new THREE.BoxGeometry(0.2, 0.025, 0.14), helm, 0, 1.41, -0.2);
  const n = new THREE.Mesh(netz([g], true).children[0].geometry, LACK); n.castShadow = true;
  return n;
}

function schild(name, rang) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 144;
  const x = c.getContext('2d'); x.fillStyle = 'rgba(15,18,21,.78)'; x.beginPath(); x.roundRect(4, 4, 504, 136, 30); x.fill();
  x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = '700 62px Barlow, system-ui, sans-serif'; x.fillText(name, 256, 70, 480);
  x.fillStyle = '#ffd34d'; x.font = '600 42px Barlow, system-ui, sans-serif'; x.fillText(rang, 256, 120, 480);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  s.layers.set(EBENE_SCHILD); s.renderOrder = 6;
  return s;
}

// ---- Ein Mitspieler: Nachrichten entgegennehmen, geglättet zeigen ----
// Lage d: [Zeit, x, y, z, Richtung, Nick, Neigung, Tempo, Lenkung, Hub, Kipp, Werkzeug-Nr, Anhänger-Nr (0 = ohne), Anhänger x, z, Richtung]
const LAENGE = 16, WINKEL = [4, 15];
export class Mitspieler {
  constructor(s, szene, hoehe) {
    this.id = s.id; this.name = String(s.name || ''); this.rang = String(s.rang || ''); this.szene = szene; this.hoehe = hoehe;
    this.aussehen = pruefeAussehen(s.aussehen);
    this.proben = []; this.versatz = Infinity; this.jetzt = null; this.eimer = {}; this.zeit = 0; this.beruehrt = false;
    this.m = baueModell(this.aussehen);
    this.gruppe = this.m.gruppe;
    this.schild = schild(this.name, this.rang);
    this.schild.position.y = 3.9 * this.m.masse.s + this.m.masse.hub;
    this.gruppe.add(this.schild);
    this.gruppe.visible = false;
    this.wagen = null; this.wagenNr = 0; this.figur = null; this.fuss = null;
    szene.add(this.gruppe);
  }
  weg() {
    this.szene.remove(this.gruppe);
    if (this.wagen) this.szene.remove(this.wagen);
    if (this.figur) { this.szene.remove(this.figur); this.figur.children[0].geometry.dispose(); }
    this.gruppe.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
    this.m.tex.dispose(); this.m.bildMat.dispose(); this.schild.material.map.dispose(); this.schild.material.dispose();
    this.entfernt = true;
  }
  // Teil n von v eines gemalten Bildes k
  bildTeil({ k, n, v, d }) {
    if (!BILDER.includes(k) || !Number.isInteger(n) || !Number.isInteger(v) || v < 1 || v > 40 || n < 0 || n >= v || typeof d !== 'string') return;
    let e = this.eimer[k];
    if (!e || e.v !== v || n === 0) e = this.eimer[k] = { v, teile: [] };
    e.teile[n] = d;
    for (let i = 0; i < v; i++) if (e.teile[i] === undefined) return;
    delete this.eimer[k];
    const daten = e.teile.join('');
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(daten)) return;
    const img = new Image(), l = this.m.flaechen[k];
    img.onload = () => {
      if (this.entfernt || img.naturalWidth > l.W || img.naturalHeight > l.H) return;
      l.ctx.clearRect(0, 0, l.W, l.H); l.ctx.drawImage(img, 0, 0, l.W, l.H); l.fertig();
      (this.bilder = this.bilder || {})[k] = true;
    };
    img.src = 'data:image/png;base64,' + daten;
  }
  lage(d) {
    if (!Array.isArray(d) || d.length !== LAENGE || !d.every(Number.isFinite)) return;
    // Uhren sind verschieden: der kleinste gesehene Abstand zählt als Weg, langsam nachgeführt
    this.versatz = Math.min(this.versatz + 0.2, performance.now() - d[0]);
    this.proben.push(d); this.empfang = performance.now();
    if (this.proben.length > 30) this.proben.shift();
  }
  // Standort zu Fuss [x, z, Blickrichtung] oder null (sitzt im Traktor)
  zuFuss(d) {
    if (d === null) { this.fuss = null; return; }
    if (!Array.isArray(d) || d.length !== 3 || !d.every(Number.isFinite)) return;
    if (!this.figur) {
      this.figur = new THREE.Group(); this.figur.visible = false;
      this.fussSchild = new THREE.Sprite(this.schild.material); this.fussSchild.layers.set(EBENE_SCHILD); this.fussSchild.renderOrder = 6; this.fussSchild.position.y = 2.2;
      this.figur.add(baueFigur(farbeVon(this.aussehen)), this.fussSchild); this.szene.add(this.figur);
    }
    this.fuss = d;
  }
  zeigeFigur(dt, blickX, blickZ, da) {
    this.schild.visible = !(da && this.fuss);   // der Name steht beim Kind
    const f = this.figur, d = this.fuss;
    if (!f) return;
    if (!d || !da) { f.visible = false; return; }
    const neu = !f.visible || Math.hypot(d[0] - f.position.x, d[1] - f.position.z) > 12, k = neu ? 1 : Math.min(1, dt * 9);
    const x = f.position.x + (d[0] - f.position.x) * k, z = f.position.z + (d[1] - f.position.z) * k, dr = d[2] - f.rotation.y;
    f.visible = true;
    f.position.set(x, this.hoehe(x, z), z); f.rotation.y += Math.atan2(Math.sin(dr), Math.cos(dr)) * k;
    const gr = Math.max(0.6, Math.min(6, Math.hypot(x - blickX, z - blickZ) / 22));
    this.fussSchild.scale.set(4.2 * gr, 1.18 * gr, 1); this.fussSchild.position.y = 1.75 + 0.6 * gr;
  }
  // blickX, blickZ: Ort des Betrachters (Grösse des Namensschilds)
  zeige(dt, blickX, blickZ) {
    const p = this.proben, zeit = performance.now() - this.versatz - PUFFER;
    if (!p.length) return;
    const da = performance.now() - this.empfang <= STILL;
    this.zeigeFigur(dt, blickX, blickZ, da);
    if (!da) { this.jetzt = null; this.gruppe.visible = false; if (this.wagen) this.wagen.visible = false; return; }
    while (p.length > 2 && p[1][0] <= zeit) p.shift();
    const q = p[0], w = p[1] || q, spanne = w[0] - q[0], letzte = p[p.length - 1];
    let d;
    if (spanne > 0 && zeit <= w[0]) {
      const f = Math.max(0, (zeit - q[0]) / spanne);
      d = q.map((a, i) => (WINKEL.includes(i) ? a + Math.atan2(Math.sin(w[i] - a), Math.cos(w[i] - a)) * f : a + (w[i] - a) * f));
      d[11] = q[11]; d[12] = q[12];
      if (q[12] !== w[12]) for (const i of [13, 14, 15]) d[i] = q[i];
    } else {   // Nachricht fehlt: kurz in Fahrtrichtung weiter, dann stehen bleiben
      d = [...letzte];
      const s = Math.min(VORAUS, Math.max(0, zeit - letzte[0])) / 1000, dx = -Math.sin(d[4]) * d[7] * s, dz = -Math.cos(d[4]) * d[7] * s;
      d[1] += dx; d[3] += dz; d[13] += dx; d[14] += dz;
      if (zeit - letzte[0] > VORAUS) d[7] = 0;
    }
    const m = this.m, werkzeug = WERKZEUGE[d[11]] || 'gabel', art = ANHAENGER_ARTEN[d[12] - 1] || null;
    const hub = Math.max(0, Math.min(1, d[9])), kipp = Math.max(-1, Math.min(1, d[10])), neig = m.unten + (m.oben - m.unten) * hub, lang = m.lang && werkzeug === 'gabel';
    this.jetzt = { x: d[1], z: d[3], r: d[4], v: d[7], art, ax: d[13], az: d[14], ar: d[15], vorn: -m.schwinge.position.z + Math.cos(neig) * m.arm + 0.75, lang };
    const g = this.gruppe;
    g.visible = true; if (this.wagen) this.wagen.visible = true;
    g.position.set(d[1], d[2], d[3]); g.rotation.set(d[5], d[4], d[6]);
    for (const v of m.vorne) { v.dreh.rotation.y = -d[8]; v.rad.rotation.x -= d[7] * dt / m.masse.rv; }
    for (const h of m.hinten) h.rotation.x -= d[7] * dt / m.masse.rh;
    m.schwinge.rotation.x = neig; m.gelenk.rotation.x = -neig - kipp * 0.65 * (lang ? 0.6 : 1);
    for (const [k, o] of Object.entries(m.werkzeuge)) o.visible = k === werkzeug;
    if (this.wagenNr !== (art ? d[12] : 0)) {
      this.wagenNr = art ? d[12] : 0;
      if (this.wagen) this.szene.remove(this.wagen);
      this.wagen = art ? anhaengerNetz(art) : null;
      if (art) this.szene.add(this.wagen);
    }
    if (art) {
      const L = ANHAENGER[art].laenge, y = this.hoehe(d[13], d[14]), yd = this.hoehe(d[13] - Math.sin(d[15]) * L, d[14] - Math.cos(d[15]) * L);
      this.wagen.position.set(d[13], y, d[14]); this.wagen.rotation.set(Math.atan2(yd - y, L), d[15], 0);
    }
    const gr = Math.max(1, Math.min(6, Math.hypot(d[1] - blickX, d[3] - blickZ) / 22));
    this.schild.scale.set(4.2 * gr, 1.18 * gr, 1);
  }
  // Kreise für das Rempeln [x, z, r]: Rumpf, Werkzeug, Anhänger
  kreise() {
    const j = this.jetzt;
    if (!j) return [];
    const s = Math.sin(j.r), c = Math.cos(j.r), k = this.m.masse.kreise.map(([v, r]) => [j.x - s * v, j.z - c * v, r]);
    for (const v of j.lang ? [j.vorn, j.vorn + 1.5] : [j.vorn]) k.push([j.x - s * v, j.z - c * v, 0.85]);
    if (j.art) for (const [lz, r] of ANHAENGER[j.art].kreise) k.push([j.ax + Math.sin(j.ar) * lz, j.az + Math.cos(j.ar) * lz, r]);
    return k;
  }
}

// ---- Eigene Bilder zum Verschicken: ohne Kopf der Daten-Adresse, zu grosse werden verkleinert ----
const GESAMT = 200000;
export async function bilderPacken(spray) {
  const kopf = 'data:image/png;base64,', da = BILDER.filter(k => typeof spray[k] === 'string' && spray[k].startsWith(kopf));
  let aus = Object.fromEntries(da.map(k => [k, spray[k]]));
  const zuGross = () => Object.values(aus).reduce((s, d) => s + d.length, 0) > GESAMT;
  if (zuGross()) {
    const bilder = {};
    for (const k of da) { const i = new Image(); i.src = spray[k]; try { await i.decode(); bilder[k] = i; } catch { /* unlesbar: weglassen */ } }
    for (const f of [0.5, 0.25, 0.125]) {
      aus = {};
      for (const [k, i] of Object.entries(bilder)) { const c = document.createElement('canvas'); c.width = Math.ceil(i.naturalWidth * f); c.height = Math.ceil(i.naturalHeight * f); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); aus[k] = c.toDataURL('image/png'); }
      if (!zuGross()) break;
    }
  }
  return Object.fromEntries(Object.entries(aus).map(([k, d]) => [k, d.slice(kopf.length)]));
}
