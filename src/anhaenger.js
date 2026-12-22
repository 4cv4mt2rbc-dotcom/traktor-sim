// Anhänger: Plattformwagen (6 Ballenplätze) und Kipper (4 Plätze, kippt nach hinten)
// PLAN Abschnitt 3: einachsig, Deichselgelenk an der Kupplung, folgt der Zugbahn (auch rückwärts), Knickwinkel begrenzt
// Entscheid 16.12.2026: abkuppeln im Stand, ankuppeln durch Rückwärtsfahren bis ca. 1 m an die Deichsel
// Koordinaten wie beim Traktor: Ursprung am Boden unter der Achse, vorne (Deichsel) = -z
import * as THREE from 'three';
import { box as rundBox } from './form.js';

const KNICK_MAX = 1.15;                               // ca. 66 Grad
export const KUPPLUNG = new THREE.Vector3(0, 0.62, 0.95);   // am Traktor; v2.0: je Traktorgrösse von main gesetzt
const ANKUPPELN_ABSTAND = 1.0;
const BALLEN_R = 0.75;
const RAD_R = 0.46;

// plaetze: [x, z, y] je Ladungsstück; kreise: [z, Radius] für Kollisionen; heck: lokales z der Hinterkante
// v1.0: Wasserfass, Viehanhänger, Langholzwagen, Grubber (PLAN Entscheidungen 16.12.2026 „v1.0 Geräte und Anhänger“)
export const ANHAENGER = {
  wagen: { laenge: 4.4, boden: 1.1, heck: 2.6, plaetze: [[-0.65, -1.9], [0.65, -1.9], [-0.65, -0.2], [0.65, -0.2], [-0.65, 1.5], [0.65, 1.5]], kreise: [[-1.3, 1.3], [1.3, 1.4]] },
  kipper: { laenge: 4.0, boden: 1.05, heck: 1.9, plaetze: [[-0.62, -1.5], [0.62, -1.5], [-0.62, 0.3], [0.62, 0.3]], kreise: [[-1.4, 1.3], [0.8, 1.3]] },
  wasserfass: { laenge: 4.0, boden: 1.0, heck: 2.0, plaetze: [], kreise: [[-1.2, 1.3], [0.9, 1.3]] },
  vieh: { laenge: 4.6, boden: 0.55, heck: 2.6, plaetze: [], kreise: [[-1.5, 1.35], [1.2, 1.35]] },
  langholz: { laenge: 5.0, boden: 1.15, heck: 2.8, plaetze: [[-0.62, -0.1], [0, -0.1], [0.62, -0.1], [-0.31, -0.1, 0.56]], kreise: [[-1.8, 1.3], [1.4, 1.3]] },
  grubber: { laenge: 2.2, boden: 0.4, heck: 0.6, plaetze: [], kreise: [[0, 1.6]], breite: 3.0 }
};
export const SAND_MAX = 5;

function box(b, h, t, mat, x, y, z) {
  const m = rundBox(b, h, t, mat, x, y, z);
  m.receiveShadow = true;
  return m;
}

function rad(reifen, felge) {
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(RAD_R, RAD_R, 0.38, 20);
  geo.rotateZ(Math.PI / 2);
  const t = new THREE.Mesh(geo, reifen);
  t.castShadow = true;
  g.add(t);
  const fg = new THREE.CylinderGeometry(0.26, 0.26, 0.4, 14);
  fg.rotateZ(Math.PI / 2);
  g.add(new THREE.Mesh(fg, felge));
  // Speiche als Markierung, damit das Drehen sichtbar ist
  g.add(box(0.41, 0.08, 0.42, felge, 0, 0, 0));
  return g;
}

export class Anhaenger {
  constructor(szene, hoehe, hindernisse) {
    this.hoehe = hoehe;
    this.art = null;          // null | 'wagen' | 'kipper'
    this.angekuppelt = true;
    this.x = 0; this.z = 0; this.richtung = 0;
    this.kippen = 0;          // Kipper-Mulde 0..0,8 rad
    this.kippZiel = 0;
    this.plaetze = [];        // [{ halter, ballen }]
    this.kupplungWelt = new THREE.Vector3();
    // Kollisionskreise als Hindernisse (nur wenn abgekuppelt aktiv)
    this.hind = [0, 1].map(() => ({ art: 'kreis', x: 0, z: 0, r: 1, anhaenger: true, aus: true }));
    hindernisse.push(...this.hind);

    const reifen = new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.95 });
    const felge = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.5, metalness: 0.5 });
    const grau = new THREE.MeshStandardMaterial({ color: 0x4b5056, roughness: 0.6, metalness: 0.4 });
    const holz = new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 0.9 });
    const gruen = new THREE.MeshStandardMaterial({ color: 0x2f6e4a, roughness: 0.55, metalness: 0.3 });
    const gelb = new THREE.MeshStandardMaterial({ color: 0xe8b520, roughness: 0.6 });

    const deichsel = (g, L) => {
      g.add(box(0.14, 0.12, 1.95, grau, 0, 0.66, -L + 0.97));
      g.add(box(0.2, 0.06, 0.2, gelb, 0, 0.66, -L + 0.05));     // Zugöse (gelb, gut sichtbar beim Ankuppeln)
    };

    this.modelle = {};
    // Plattformwagen: Holzboden mit niedriger Bordwand, Stirnwand vorne, Tandemachse in der Mitte
    {
      const g = new THREE.Group(); g.rotation.order = 'YXZ';
      const d = ANHAENGER.wagen;
      g.add(box(2.5, 0.1, 5.6, holz, 0, d.boden - 0.05, -0.2));
      g.add(box(2.3, 0.22, 5.4, grau, 0, d.boden - 0.21, -0.2));
      for (const s of [-1, 1]) g.add(box(0.06, 0.22, 5.6, grau, s * 1.25, d.boden + 0.1, -0.2));
      g.add(box(2.5, 0.22, 0.06, grau, 0, d.boden + 0.1, 2.6));
      g.add(box(2.5, 0.5, 0.06, grau, 0, d.boden + 0.25, -3.0));
      deichsel(g, d.laenge);
      const raeder = [];
      for (const z of [-0.55, 0.55]) for (const s of [-1, 1]) { const r = rad(reifen, felge); r.position.set(s * 1.0, RAD_R, z); g.add(r); raeder.push(r); }
      this.modelle.wagen = { gruppe: g, aufbau: g, raeder };
    }
    // Kipper: Mulde dreht um die Hinterkante
    {
      const g = new THREE.Group(); g.rotation.order = 'YXZ';
      const d = ANHAENGER.kipper;
      g.add(box(1.6, 0.22, 4.4, grau, 0, d.boden - 0.2, -0.5));
      deichsel(g, d.laenge);
      const raeder = [];
      for (const s of [-1, 1]) { const r = rad(reifen, felge); r.position.set(s * 1.05, RAD_R, 0.3); g.add(r); raeder.push(r); }
      const drehpunkt = new THREE.Group();
      drehpunkt.position.set(0, d.boden, 1.9);
      const mulde = new THREE.Group();
      mulde.position.set(0, 0, -1.9);
      mulde.add(box(2.6, 0.08, 4.6, gruen, 0, 0, -0.4));
      for (const s of [-1, 1]) mulde.add(box(0.08, 0.9, 4.6, gruen, s * 1.3, 0.45, -0.4));
      mulde.add(box(2.6, 1.05, 0.08, gruen, 0, 0.5, -2.7));
      // Heckklappe hängt oben und schwingt beim Kippen auf
      const klappe = new THREE.Group();
      klappe.position.set(0, 0.9, 1.9);
      klappe.add(box(2.6, 0.9, 0.08, gruen, 0, -0.45, 0));
      mulde.add(klappe);
      // v1.0 Sand in der Mulde (Höhe nach Füllung)
      const sandMat = new THREE.MeshStandardMaterial({ color: 0xd8bf86, roughness: 1 });
      const sand = box(2.5, 0.85, 4.45, sandMat, 0, 0.43, -0.4);
      sand.visible = false;
      mulde.add(sand);
      drehpunkt.add(mulde);
      g.add(drehpunkt);
      this.modelle.kipper = { gruppe: g, aufbau: mulde, drehpunkt, klappe, raeder, sand };
    }
    // v1.0 Wasserfass: liegender Tank auf Rahmen
    {
      const g = new THREE.Group(); g.rotation.order = 'YXZ';
      const d = ANHAENGER.wasserfass;
      g.add(box(1.2, 0.18, 3.8, grau, 0, d.boden - 0.15, 0));
      deichsel(g, d.laenge);
      const tankMat = new THREE.MeshStandardMaterial({ color: 0x2b6cb0, roughness: 0.4, metalness: 0.35 });
      const tg = new THREE.CylinderGeometry(0.9, 0.9, 3.8, 22); tg.rotateX(Math.PI / 2);
      const tank = new THREE.Mesh(tg, tankMat); tank.position.set(0, d.boden + 0.85, 0); tank.castShadow = true; g.add(tank);
      for (const z of [-1.9, 1.9]) { const kg = new THREE.CylinderGeometry(0.92, 0.92, 0.06, 22); kg.rotateX(Math.PI / 2); const k = new THREE.Mesh(kg, grau); k.position.set(0, d.boden + 0.85, z); g.add(k); }
      g.add(box(0.5, 0.25, 0.5, grau, 0, d.boden + 1.82, -0.6));
      const raeder = [];
      for (const s of [-1, 1]) { const r = rad(reifen, felge); r.position.set(s * 1.05, RAD_R, 0.4); g.add(r); raeder.push(r); }
      this.modelle.wasserfass = { gruppe: g, aufbau: g, raeder };
    }
    // v1.0 Viehanhänger: Kasten mit Lüftungsschlitzen, Rampe hinten (klappt nach unten)
    {
      const g = new THREE.Group(); g.rotation.order = 'YXZ';
      const d = ANHAENGER.vieh;
      const blech = new THREE.MeshStandardMaterial({ color: 0xb9bec4, roughness: 0.45, metalness: 0.5 });
      g.add(box(2.3, 0.12, 5.0, grau, 0, d.boden, -0.1));
      for (const s of [-1, 1]) {
        g.add(box(0.06, 1.0, 5.0, blech, s * 1.15, d.boden + 0.55, -0.1));
        g.add(box(0.06, 0.7, 5.0, blech, s * 1.15, d.boden + 1.6, -0.1));
      }
      g.add(box(2.3, 1.95, 0.06, blech, 0, d.boden + 1.0, -2.6));
      g.add(box(2.36, 0.06, 5.1, blech, 0, d.boden + 2.0, -0.1));
      deichsel(g, d.laenge);
      const raeder = [];
      for (const z of [-0.5, 0.5]) for (const s of [-1, 1]) { const r = rad(reifen, felge); r.position.set(s * 1.2, RAD_R, z); g.add(r); raeder.push(r); }
      const rampe = new THREE.Group();
      rampe.position.set(0, d.boden, 2.4);
      rampe.add(box(2.2, 1.9, 0.08, blech, 0, 0.95, 0));
      g.add(rampe);
      this.modelle.vieh = { gruppe: g, aufbau: g, raeder, rampe };
    }
    // v1.0 Langholzwagen: Rahmen mit Rungen
    {
      const g = new THREE.Group(); g.rotation.order = 'YXZ';
      const d = ANHAENGER.langholz;
      g.add(box(0.3, 0.2, 5.4, grau, 0, d.boden - 0.15, -0.1));
      for (const z of [-1.8, 1.6]) {
        g.add(box(2.2, 0.16, 0.2, grau, 0, d.boden - 0.05, z));
        for (const s of [-1, 1]) g.add(box(0.1, 1.3, 0.1, gelb, s * 1.05, d.boden + 0.6, z));
      }
      deichsel(g, d.laenge);
      const raeder = [];
      for (const z of [-0.5, 0.5]) for (const s of [-1, 1]) { const r = rad(reifen, felge); r.position.set(s * 1.0, RAD_R, z + 0.6); g.add(r); raeder.push(r); }
      this.modelle.langholz = { gruppe: g, aufbau: g, raeder };
    }
    // v1.0 Grubber: Rahmen mit Zinken (Arbeitsbreite 3 m)
    {
      const g = new THREE.Group(); g.rotation.order = 'YXZ';
      const d = ANHAENGER.grubber;
      g.add(box(3.0, 0.14, 0.14, grau, 0, 0.75, -0.3));
      g.add(box(3.0, 0.14, 0.14, grau, 0, 0.75, 0.4));
      g.add(box(0.14, 0.14, 1.9, grau, 0, 0.75, -0.95));
      g.add(box(0.2, 0.06, 0.2, gelb, 0, 0.66, -d.laenge + 0.05));
      for (let i = 0; i < 7; i++) {
        const x = -1.35 + i * 0.45, z = i % 2 ? 0.4 : -0.3;
        const zinke = box(0.06, 0.75, 0.06, gelb, x, 0.4, z);
        zinke.rotation.x = 0.35;
        g.add(zinke);
      }
      const raeder = [];
      for (const s of [-1, 1]) { const r = rad(reifen, felge); r.scale.setScalar(0.7); r.position.set(s * 1.55, RAD_R * 0.7, 0.9); g.add(r); raeder.push(r); }
      this.modelle.grubber = { gruppe: g, aufbau: g, raeder };
    }
    for (const m of Object.values(this.modelle)) { m.gruppe.visible = false; szene.add(m.gruppe); }
  }

  get daten() { return this.art ? ANHAENGER[this.art] : null; }
  get anzahlBallen() { return this.plaetze.filter(p => p.ballen).length; }
  get freiePlaetze() { return this.plaetze.filter(p => !p.ballen).length; }

  // Anhänger wählen (null = ohne) und gerade hinter den Traktor hängen
  // ladeY: Höhe des Griffpunkts der Ladung über dem Boden (Ballen 0,75, Palette 0,12, Stamm 0,32)
  waehle(art, traktorGruppe, richtung, ladeY = BALLEN_R) {
    for (const m of Object.values(this.modelle)) m.gruppe.visible = false;
    this.leeren();
    for (const p of this.plaetze) p.halter.parent && p.halter.parent.remove(p.halter);
    this.art = art;
    this.plaetze = [];
    this.angekuppelt = true;
    this.kippen = this.kippZiel = 0;
    this.sand = 0; this.wasser = 0; this.rampeAuf = 0; this.rampeZiel = 0;
    for (const h of this.hind) h.aus = true;
    if (!art) return;
    const m = this.modelle[art], d = ANHAENGER[art];
    m.gruppe.visible = true;
    if (m.drehpunkt) { m.drehpunkt.rotation.x = 0; m.klappe.rotation.x = 0; }
    if (m.sand) m.sand.visible = false;
    if (m.rampe) m.rampe.rotation.x = 0;
    for (const [x, z, y = 0] of d.plaetze) {
      const h = new THREE.Object3D();
      // Wagen: Halter in Anhänger-Koordinaten; Kipper: in Mulden-Koordinaten (Boden der Mulde = 0)
      h.position.set(x, (m.drehpunkt ? 0 : d.boden) + ladeY + 0.04 + y, z);
      h.userData.y = y;
      m.aufbau.add(h);
      this.plaetze.push({ halter: h, ballen: null, y });
    }
    this.kupplung(traktorGruppe);
    this.richtung = richtung;
    this.x = this.kupplungWelt.x + Math.sin(richtung) * d.laenge;
    this.z = this.kupplungWelt.z + Math.cos(richtung) * d.laenge;
    this.px = this.x; this.pz = this.z;
    this.lage();
  }

  leeren() { for (const p of this.plaetze) p.ballen = null; }

  kupplung(traktorGruppe) {
    traktorGruppe.updateMatrixWorld(true);
    this.kupplungWelt.copy(KUPPLUNG).applyMatrix4(traktorGruppe.matrixWorld);
    return this.kupplungWelt;
  }

  // Zugöse in Welt-Koordinaten
  auge() {
    const L = this.daten.laenge;
    return { x: this.x - Math.sin(this.richtung) * L, z: this.z - Math.cos(this.richtung) * L };
  }

  // Nachziehen: Achse folgt der Kupplung im festen Abstand, Knickwinkel begrenzt
  folge(traktorGruppe, richtungTraktor) {
    if (!this.art || !this.angekuppelt) return;
    const H = this.kupplung(traktorGruppe), L = this.daten.laenge;
    let r = Math.atan2(-(H.x - this.x), -(H.z - this.z));
    const knick = Math.atan2(Math.sin(r - richtungTraktor), Math.cos(r - richtungTraktor));
    if (Math.abs(knick) > KNICK_MAX) r = richtungTraktor + Math.sign(knick) * KNICK_MAX;
    this.richtung = r;
    this.x = H.x + Math.sin(r) * L;
    this.z = H.z + Math.cos(r) * L;
    this.lage();
  }

  lage() {
    const m = this.modelle[this.art];
    if (!m) return;
    const a = this.auge();
    // v2.0 Spielgelände (springt, von main gesetzt): Achse sinkt nur begrenzt schnell, Deichsel bleibt an der Kupplung
    let ha = this.hoehe(this.x, this.z), hd = this.hoehe(a.x, a.z);
    if (this.springt && this.angekuppelt) { ha = Math.max(ha, (this.ya ?? ha) - 0.09); hd = this.kupplungWelt.y - KUPPLUNG.y; }
    this.ya = ha;
    m.gruppe.position.set(this.x, ha, this.z);
    m.gruppe.rotation.set(Math.atan2(hd - ha, this.daten.laenge), this.richtung, 0);
    // Räder drehen nach gefahrenem Weg (vorwärts = Richtung Deichsel)
    const weg = (this.x - this.px) * -Math.sin(this.richtung) + (this.z - this.pz) * -Math.cos(this.richtung);
    for (const r of m.raeder) r.rotation.x -= weg / RAD_R;
    this.px = this.x; this.pz = this.z;
    // Hindernis-Kreise nachführen (nicht benutzte Kreise bleiben aus)
    const kr = this.daten.kreise;
    this.hind.forEach((h, i) => {
      if (i >= kr.length) { h.aus = true; return; }
      const [lz, r] = kr[i];
      h.x = this.x + Math.sin(this.richtung) * lz;
      h.z = this.z + Math.cos(this.richtung) * lz;
      h.r = r;
      h.aus = this.angekuppelt;
    });
  }

  // Kollisionskreise in Welt-Koordinaten [x, z, r]
  kreiseWelt() { return this.art ? this.hind.slice(0, this.daten.kreise.length).map(h => [h.x, h.z, h.r]) : []; }

  // Punkt auf der Längsachse (lokales z) in Welt-Koordinaten, z. B. Heck
  punkt(lz) { return { x: this.x + Math.sin(this.richtung) * lz, z: this.z + Math.cos(this.richtung) * lz }; }
  heck() { return this.punkt(this.daten.heck); }

  // v1.0 Sand im Kipper anzeigen (0..SAND_MAX)
  setzeSand(n) {
    this.sand = Math.max(0, Math.min(SAND_MAX, n));
    const s = this.modelle.kipper.sand;
    s.visible = this.sand > 0;
    s.scale.y = Math.max(0.05, this.sand / SAND_MAX);
    s.position.y = 0.43 * s.scale.y;
  }

  zustand() { return { x: this.x, z: this.z, r: this.richtung }; }
  setzeZustand(s) { this.x = s.x; this.z = s.z; this.richtung = s.r; if (this.art) this.lage(); }

  abkuppeln() { this.angekuppelt = false; for (const h of this.hind) h.aus = false; }

  kannAnkuppeln(traktorGruppe, abstand = ANKUPPELN_ABSTAND) {
    if (!this.art || this.angekuppelt || this.kippen > 0) return false;
    const H = this.kupplung(traktorGruppe), a = this.auge();
    return Math.hypot(H.x - a.x, H.z - a.z) < abstand;
  }

  ankuppeln(traktorGruppe, richtungTraktor) {
    this.angekuppelt = true;
    for (const h of this.hind) h.aus = true;
    this.folge(traktorGruppe, richtungTraktor);
  }

  // Mitte der Ladefläche (für „steht in der Scheune“)
  mitte() { return { x: this.x - Math.sin(this.richtung) * 0.2, z: this.z - Math.cos(this.richtung) * 0.2 }; }

  // Freier Platz für einen Ballen an der Welt-Position p (Aufladen mit der Gabel)
  // Über der Ladefläche zählt der nächste freie Platz (bis 2,6 m), damit man nicht genau zielen muss;
  // obere (gestapelte) Plätze erst, wenn alle unteren belegt sind (v1.0-Fehlerbehebung Langholz)
  // v2.0: Höhe bis 2,3 m darüber, damit es auch mit ganz angehobener Gabel klappt
  freierPlatz(p, weit = 2.6) {
    if (!this.art || this.kippen > 0) return null;
    const w = new THREE.Vector3();
    const unten = this.plaetze.filter(pl => !(pl.y > 0));
    const untenVoll = unten.every(pl => pl.ballen);
    let best = null, bd = weit;
    for (const pl of this.plaetze) {
      if (pl.ballen || (pl.y > 0 && !untenVoll)) continue;
      pl.halter.getWorldPosition(w);
      const d = Math.hypot(w.x - p.x, w.z - p.z);
      if (d < bd && p.y > w.y - 0.35 && p.y < w.y + 2.3) { bd = d; best = pl; }
    }
    return best;
  }

  // Seitenrichtung (lokal +x) und Rückwärtsrichtung (lokal +z) in Welt-Koordinaten
  rechts() { return [Math.cos(this.richtung), -Math.sin(this.richtung)]; }
  hinten() { return [Math.sin(this.richtung), Math.cos(this.richtung)]; }

  // Kipper: Mulde hoch und wieder runter. Rückgabe true in dem Moment, in dem die Ballen herausrutschen
  // Viehanhänger: Rampe auf/zu (rampeZiel 0/1)
  schritt(dt) {
    if (this.art === 'vieh') {
      const diff = this.rampeZiel - this.rampeAuf;
      this.rampeAuf += Math.sign(diff) * Math.min(Math.abs(diff), dt * 0.8);
      this.modelle.vieh.rampe.rotation.x = this.rampeAuf * 1.86;   // klappt nach hinten bis auf den Boden
      return false;
    }
    if (this.art !== 'kipper') return false;
    const m = this.modelle.kipper;
    const alt = this.kippen;
    const diff = this.kippZiel - this.kippen;
    this.kippen += Math.sign(diff) * Math.min(Math.abs(diff), dt * 0.5);
    if (this.kippZiel > 0 && this.kippen >= this.kippZiel - 1e-3) this.kippZiel = 0;   // oben: wieder senken
    if (this.kippen < 1e-3 && this.kippZiel === 0) this.kippen = 0;
    m.drehpunkt.rotation.x = this.kippen;       // Vorderkante hoch
    m.klappe.rotation.x = -this.kippen * 1.3;   // Heckklappe hängt nach unten und schwingt nach hinten auf
    return alt < 0.45 && this.kippen >= 0.45;
  }
}
