// Frontlader: Schwinge (Heben/Senken) und Werkzeug (Ankippen/Auskippen), Werkzeuge Ballengabel und Schaufel
// PLAN Abschnitt 3: Hebelstellung = Geschwindigkeit der Bewegung; Werkzeug bleibt durch Parallelführung waagrecht
import * as THREE from 'three';
import { box } from './form.js';

const DREH = { y: 1.9, z: -1.45 };          // Drehpunkt der Schwinge am Traktor (Ursprung: Boden unter Hinterachse)
const ARM = 2.8;                            // Länge Drehpunkt -> Werkzeug-Gelenk (Gelenk unten bei z ≈ -4,1)
const WINKEL_UNTEN = -0.346, WINKEL_OBEN = 0.82;    // ca. -19,8° (Gabel auf Ballenhöhe) bis +47°
const KIPP = 0.65;                          // Kippwinkel bei Vollausschlag (ca. 37°)
const HUB_TEMPO = 0.32, KIPP_TEMPO = 0.9;   // Anteil je Sekunde bei Vollausschlag

export class Lader {
  constructor(traktorGruppe, lackMat) {
    this.hub = 0;          // 0 unten .. 1 oben
    this.kipp = 0;         // -1 angekippt (Spitzen hoch) .. 1 ausgekippt (Spitzen runter)
    this.werkzeug = 'gabel';
    this.wechsel = 0;      // laufende Wechsel-Animation (s), 0 = keine
    this.bewegung = 0;     // für Hydraulik-Ton

    const grau = new THREE.MeshStandardMaterial({ color: 0x4b5056, roughness: 0.55, metalness: 0.45 });
    const stahl = new THREE.MeshStandardMaterial({ color: 0xb9bec4, roughness: 0.35, metalness: 0.7 });
    const gelb = new THREE.MeshStandardMaterial({ color: 0xe8b520, roughness: 0.6, metalness: 0.2 });

    // Konsolen am Rahmen
    for (const s of [-1, 1]) traktorGruppe.add(box(0.1, 0.7, 0.35, grau, s * 0.6, 1.5, DREH.z));

    // Schwinge: zwei Arme mit Querrohr, dreht um x
    this.schwinge = new THREE.Group();
    this.schwinge.position.set(0, DREH.y, DREH.z);
    for (const s of [-1, 1]) {
      const arm = box(0.14, 0.2, ARM, lackMat, s * 0.66, 0, -ARM / 2);
      this.schwinge.add(arm);
      // Hydraulikzylinder angedeutet
      const zyl = box(0.07, 0.07, 1.4, stahl, s * 0.66, -0.22, -0.85);
      zyl.rotation.x = 0.12;
      this.schwinge.add(zyl);
    }
    this.schwinge.add(box(1.46, 0.14, 0.14, lackMat, 0, 0, -ARM + 0.6));
    this.rohrZ = -ARM + 0.6;   // Querrohr (Markenschild, v0.4)
    traktorGruppe.add(this.schwinge);

    // Werkzeug-Gelenk am Ende der Schwinge
    this.gelenk = new THREE.Group();
    this.gelenk.position.set(0, 0, -ARM);
    this.schwinge.add(this.gelenk);

    // Ballengabel: Rahmen, drei Zinken; Spitzen-Mitte als Messpunkt
    this.gabel = new THREE.Group();
    this.gabel.add(box(1.5, 0.1, 0.1, grau, 0, -0.25, -0.05));
    this.gabel.add(box(1.5, 0.08, 0.08, grau, 0, 0.55, -0.05));
    for (const s of [-1, 1]) this.gabel.add(box(0.08, 0.9, 0.08, grau, s * 0.7, 0.15, -0.05));
    const zinkeGeo = new THREE.CylinderGeometry(0.028, 0.045, 1.25, 8);
    zinkeGeo.rotateX(Math.PI / 2);
    for (const x of [-0.42, 0, 0.42]) {
      const z = new THREE.Mesh(zinkeGeo, stahl);
      z.position.set(x, -0.25, -0.72);
      z.castShadow = true;
      this.gabel.add(z);
    }
    this.halter0 = new THREE.Object3D();          // hier hängt ein aufgenommener Ballen
    this.halter0.position.set(0, -0.08, -0.8);
    this.gabel.add(this.halter0);

    // Schaufel: Boden, Rückwand, Seitenwände, Schneide
    this.schaufel = new THREE.Group();
    this.schaufel.add(box(1.95, 0.06, 1.0, grau, 0, -0.55, -0.55));
    const rueck = box(1.95, 0.85, 0.06, grau, 0, -0.15, -0.05);
    rueck.rotation.x = -0.25;
    this.schaufel.add(rueck);
    for (const s of [-1, 1]) this.schaufel.add(box(0.05, 0.6, 1.0, grau, s * 0.97, -0.28, -0.55));
    this.schaufel.add(box(1.95, 0.05, 0.12, stahl, 0, -0.56, -1.08));
    // v1.0 Sand in der Schaufel
    this.sand = box(1.8, 0.35, 0.85, new THREE.MeshStandardMaterial({ color: 0xd8bf86, roughness: 1 }), 0, -0.36, -0.55);
    this.sand.visible = false;
    this.schaufel.add(this.sand);
    this.schaufel.visible = false;

    // v1.0 Palettengabel: zwei flache Zinken tief unten (Palette liegt auf dem Boden)
    this.palettengabel = new THREE.Group();
    this.palettengabel.add(box(1.3, 0.1, 0.1, grau, 0, -0.25, -0.05));
    this.palettengabel.add(box(1.3, 0.08, 0.08, grau, 0, 0.45, -0.05));
    for (const s of [-1, 1]) {
      this.palettengabel.add(box(0.09, 1.25, 0.09, grau, s * 0.6, -0.27, -0.05));
      this.palettengabel.add(box(0.12, 0.05, 1.15, stahl, s * 0.35, -0.88, -0.62));
      this.palettengabel.add(box(0.12, 0.7, 0.07, stahl, s * 0.35, -0.55, -0.07));
    }
    this.palettengabel.visible = false;
    // v1.0 Holzgreifer: Zinken unten, Klammer oben
    this.holzgreifer = new THREE.Group();
    this.holzgreifer.add(box(1.5, 0.12, 0.12, grau, 0, -0.25, -0.05));
    for (const x of [-0.55, 0.55]) {
      this.holzgreifer.add(box(0.1, 0.1, 1.0, stahl, x, -0.72, -0.55));
      this.holzgreifer.add(box(0.1, 0.55, 0.1, grau, x, -0.47, -0.05));
      const klammer = box(0.1, 0.1, 0.9, gelb, x, 0.05, -0.45);
      klammer.rotation.x = 0.45;
      this.holzgreifer.add(klammer);
    }
    this.holzgreifer.visible = false;

    this.gelenk.add(this.gabel, this.schaufel, this.palettengabel, this.holzgreifer);
    // Messpunkte je Werkzeug (Griffhöhe): Gabel auf Ballenmitte, Palettengabel tief, Greifer auf Stammhöhe
    const mess = (y, z) => { const o = new THREE.Object3D(); o.position.set(0, y, z); this.gelenk.add(o); return o; };
    this.messpunkte = { gabel: mess(-0.25, -0.75), schaufel: mess(-0.25, -0.75), palettengabel: mess(-0.88, -0.8), holzgreifer: mess(-0.68, -0.6) };
    // Halter je Werkzeug (aufgenommene Ladung)
    const halterAn = (g, y, z) => { const o = new THREE.Object3D(); o.position.set(0, y, z); g.add(o); return o; };
    this.halterJe = { gabel: this.halter0, palettengabel: halterAn(this.palettengabel, -0.88, -0.8), holzgreifer: halterAn(this.holzgreifer, -0.68, -0.6), schaufel: halterAn(this.schaufel, -0.3, -0.6) };
    this.stellen();
  }

  get spitze() { return this.messpunkte[this.werkzeug]; }
  get halter() { return this.halterJe[this.werkzeug]; }
  get modelle() { return { gabel: this.gabel, schaufel: this.schaufel, palettengabel: this.palettengabel, holzgreifer: this.holzgreifer }; }

  stellen() {
    const arm = WINKEL_UNTEN + (WINKEL_OBEN - WINKEL_UNTEN) * this.hub;
    this.schwinge.rotation.x = arm;
    this.gelenk.rotation.x = -arm - this.kipp * KIPP;   // Parallelführung + Kippwinkel
  }

  // hebelHub/hebelKipp: -1..1 (Hebel in Mittelstellung = 0)
  schritt(dt, hebelHub, hebelKipp) {
    const h0 = this.hub, k0 = this.kipp;
    this.hub = Math.max(0, Math.min(1, this.hub + hebelHub * HUB_TEMPO * dt));
    this.kipp = Math.max(-1, Math.min(1, this.kipp - hebelKipp * KIPP_TEMPO * dt));   // Hebel hoch = ankippen
    this.bewegung = (Math.abs(this.hub - h0) + Math.abs(this.kipp - k0) * 0.4) / Math.max(dt, 1e-3);

    // Werkzeugwechsel: Werkzeug klappt weg, das andere klappt her
    if (this.wechsel > 0) {
      const vorher = this.wechsel;
      this.wechsel = Math.max(0, this.wechsel - dt);
      if (vorher > 0.45 && this.wechsel <= 0.45) this.setzeWerkzeug(this.ziel);
      const s = Math.max(0.05, Math.abs(this.wechsel - 0.45) / 0.45);
      for (const m of Object.values(this.modelle)) m.scale.y = s;
    }
    this.stellen();
  }

  // ziel: Werkzeugname; ohne Angabe Gabel <-> Schaufel (wie bisher)
  wechsle(ziel) {
    if (this.wechsel > 0) return false;
    this.ziel = ziel || (this.werkzeug === 'gabel' ? 'schaufel' : 'gabel');
    if (this.ziel === this.werkzeug) return false;
    this.wechsel = 0.9;
    return true;
  }

  // sofort umstellen (Spielstart, Aufgabenstart)
  setzeWerkzeug(w) {
    this.werkzeug = w;
    for (const [k, m] of Object.entries(this.modelle)) { m.visible = k === w; m.scale.y = 1; }
  }

  setzeSand(voll) { this.sandVoll = voll; this.sand.visible = voll; }

  spitzeWelt(ziel) { return this.spitze.getWorldPosition(ziel); }
}
