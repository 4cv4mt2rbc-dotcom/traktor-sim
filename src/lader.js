// Frontlader: Schwinge (Heben/Senken) und Werkzeug (Ankippen/Auskippen), Werkzeuge Ballengabel und Schaufel
// PLAN Abschnitt 3: Hebelstellung = Geschwindigkeit der Bewegung; Werkzeug bleibt durch Parallelführung waagrecht
import * as THREE from 'three';
import { box } from './form.js';
import { TRAKTOREN } from './traktor.js';
import { zusammenfassen } from './zusammenfassen.js';

// Höhe des Werkzeug-Gelenks über Boden: bei jeder Traktorgrösse gleich (Gabel unten auf Ballenhöhe), damit alle Aufgaben gleich gehen
const GELENK_UNTEN = 0.95, GELENK_OBEN = 3.95;
const KIPP = 0.65;                          // Kippwinkel bei Vollausschlag (ca. 37°)
// v2.0 lange Gabel (Nutzerwunsch 22.12.2026): Gross- und Monstertraktor tragen zwei Ballen hintereinander
const ZINKE = 1.25, ZINKE_LANG = 2.8, VORN = -2.34;
const HUB_TEMPO = 0.32, KIPP_TEMPO = 0.9;   // Anteil je Sekunde bei Vollausschlag

export class Lader {
  constructor(traktorGruppe, lackMat, rumpf) {
    this.hub = 0;          // 0 unten .. 1 oben
    this.kipp = 0;         // -1 angekippt (Spitzen hoch) .. 1 ausgekippt (Spitzen runter)
    this.werkzeug = 'gabel';
    this.wechsel = 0;      // laufende Wechsel-Animation (s), 0 = keine
    this.bewegung = 0;     // für Hydraulik-Ton

    const grau = new THREE.MeshStandardMaterial({ color: 0x4b5056, roughness: 0.55, metalness: 0.45 });
    const stahl = new THREE.MeshStandardMaterial({ color: 0xb9bec4, roughness: 0.35, metalness: 0.7 });
    const gelb = new THREE.MeshStandardMaterial({ color: 0xe8b520, roughness: 0.6, metalness: 0.2 });

    // Konsolen am Rahmen
    for (const s of [-1, 1]) rumpf.add(box(0.1, 0.7, 0.35, grau, s * 0.6, 1.5, -1.45));

    // Schwinge: zwei Arme mit Querrohr, dreht um x
    this.schwinge = new THREE.Group();
    this.teile = new THREE.Group();   // Einzelteile (nicht in der Szene); setzeMasse fasst sie zu wenigen Netzen zusammen
    this.netze = [];
    // je Seite: zwei Armstücke (mit Knick bei grossen Vorderrädern) und angedeuteter Zylinder; Masse in setzeMasse
    this.arme = [-1, 1].map(s => {
      const teile = { s, hinten: box(0.14, 0.2, 1, lackMat, 0, 0, 0), vorne: box(0.14, 0.2, 1, lackMat, 0, 0, 0), zyl: box(0.07, 0.07, 1.4, stahl, 0, 0, 0) };
      this.teile.add(teile.hinten, teile.vorne, teile.zyl);
      return teile;
    });
    // v2.0 grössere Traktoren (Nutzerwunsch 22.12.2026): Knieplatten, dicke Bolzen und zweiter Zylinder, Stärke in setzeMasse
    this.bullig = [-1, 1].map(s => {
      const bolzen = [0, 1, 2].map(() => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.3, 18), stahl); c.rotation.z = Math.PI / 2; c.castShadow = true; return c; });
      const t = { s, knie: box(0.1, 0.46, 0.62, grau, 0, 0, 0), fuss: box(0.12, 0.42, 0.5, grau, 0, 0, 0), zyl: box(0.09, 0.09, 1, stahl, 0, 0, 0), bolzen };
      return t;
    });
    this.rohr = box(1.46, 0.14, 0.14, lackMat, 0, 0, 0);
    this.teile.add(this.rohr);
    traktorGruppe.add(this.schwinge);

    // Werkzeug-Gelenk am Ende der Schwinge
    this.gelenk = new THREE.Group();
    this.schwinge.add(this.gelenk);
    this.traeger = box(1, 0.18, 0.14, grau, 0, 0.04, 0.04);   // verbindet die breiteren Arme mit dem Werkzeug
    this.gelenk.add(this.traeger);

    // Ballengabel: Rahmen, drei Zinken; Spitzen-Mitte als Messpunkt
    this.gabel = new THREE.Group();
    this.gabel.add(box(1.5, 0.1, 0.1, grau, 0, -0.25, -0.05));
    this.gabel.add(box(1.5, 0.08, 0.08, grau, 0, 0.55, -0.05));
    for (const s of [-1, 1]) this.gabel.add(box(0.08, 0.9, 0.08, grau, s * 0.7, 0.15, -0.05));
    const zinkeGeo = new THREE.CylinderGeometry(0.028, 0.045, 1.25, 8);
    zinkeGeo.rotateX(Math.PI / 2);
    const zinken = new THREE.Group();   // eigenes Netz: wird für die lange Gabel gestreckt
    for (const x of [-0.42, 0, 0.42]) {
      const z = new THREE.Mesh(zinkeGeo, stahl);
      z.position.set(x, -0.25, -0.72);
      z.castShadow = true;
      zinken.add(z);
    }
    this.halter0 = new THREE.Object3D();          // hier hängt ein aufgenommener Ballen
    this.halter0.position.set(0, -0.08, -0.8);
    this.gabel.add(this.halter0);
    this.halterVorn = new THREE.Object3D();       // zweiter Ballen (nur lange Gabel)
    this.halterVorn.position.set(0, -0.08, VORN);
    this.gabel.add(this.halterVorn);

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

    // feste Teile je Werkzeug zusammenfassen (Sand bleibt einzeln)
    for (const w of [this.gabel, this.schaufel, this.palettengabel, this.holzgreifer]) {
      const fest = new THREE.Group();
      fest.add(...w.children.filter(c => c.isMesh && c !== this.sand));
      zusammenfassen(w, [fest], true);
    }
    this.zinken = new THREE.Group();
    zusammenfassen(this.zinken, [zinken], true);
    this.gabel.add(this.zinken);
    this.gelenk.add(this.gabel, this.schaufel, this.palettengabel, this.holzgreifer);
    // Messpunkte je Werkzeug (Griffhöhe): Gabel auf Ballenmitte, Palettengabel tief, Greifer auf Stammhöhe
    const mess = (y, z) => { const o = new THREE.Object3D(); o.position.set(0, y, z); this.gelenk.add(o); return o; };
    this.messpunkte = { gabel: mess(-0.25, -0.75), schaufel: mess(-0.25, -0.75), palettengabel: mess(-0.88, -0.8), holzgreifer: mess(-0.68, -0.6) };
    // Halter je Werkzeug (aufgenommene Ladung)
    const halterAn = (g, y, z) => { const o = new THREE.Object3D(); o.position.set(0, y, z); g.add(o); return o; };
    this.halterJe = { gabel: this.halter0, palettengabel: halterAn(this.palettengabel, -0.88, -0.8), holzgreifer: halterAn(this.holzgreifer, -0.68, -0.6), schaufel: halterAn(this.schaufel, -0.3, -0.6) };
    this.setzeMasse(TRAKTOREN.hof.masse);
  }

  // v2.0: Drehpunkt und Armlänge je Traktorgrösse; die Winkel ergeben sich aus der festen Gelenkhöhe
  setzeMasse(masse) {
    const m = masse.lader, runter = GELENK_UNTEN - m.y, vor = m.vorne + m.z;
    const arm = Math.hypot(runter, vor);
    this.unten = Math.atan2(runter, vor);
    this.oben = Math.asin(Math.min(0.95, (GELENK_OBEN - m.y) / arm));
    this.schwinge.position.set(0, m.y, m.z);
    this.gelenk.position.set(0, 0, -arm);
    const kz = arm * 0.62, k = m.kraft;
    const stueck = (t, s, y0, z0, y1, z1) => {
      const dy = y1 - y0, dz = z1 - z0;
      t.position.set(s * m.x, (y0 + y1) / 2, -(z0 + z1) / 2);
      t.rotation.x = Math.atan2(dy, dz);
      t.scale.set(1 + 1.05 * k, 1 + 1.25 * k, Math.hypot(dy, dz) + (m.knie ? 0.1 : 0));
    };
    for (const a of this.arme) {
      stueck(a.hinten, a.s, 0, 0, m.knie, kz);
      stueck(a.vorne, a.s, m.knie, kz, 0, arm);
      a.zyl.position.set(a.s * m.x, -0.22 - 0.1 * k + m.knie * 0.45, -0.3 * arm);
      a.zyl.rotation.x = 0.12 + Math.atan2(m.knie, kz);
      a.zyl.scale.set(1 + 0.7 * k, 1 + 0.7 * k, 1);
    }
    const wv = Math.atan2(-m.knie, arm - kz);   // Neigung des vorderen Armstücks
    for (const b of this.bullig) {
      for (const o of [b.knie, b.fuss, b.zyl, ...b.bolzen]) if (k > 0) this.teile.add(o); else this.teile.remove(o);
      const x = b.s * m.x, dick = 0.6 + 0.65 * k, ab = b.s * 0.07 * (1 + 1.05 * k);   // Platten aussen auf den Armen
      b.knie.position.set(x + ab, m.knie - 0.04, -kz); b.knie.scale.set(1, dick, dick); b.knie.rotation.x = (Math.atan2(m.knie, kz) + wv) / 2;
      b.fuss.position.set(x + ab, 0, -arm + 0.14); b.fuss.scale.set(1, dick, dick); b.fuss.rotation.x = wv;
      // zweiter Zylinder oben auf dem vorderen Armstück, zum Werkzeug
      b.zyl.position.set(x, m.knie * 0.5 + 0.16 + 0.17 * k, -(kz + arm) / 2 + 0.1); b.zyl.rotation.x = wv; b.zyl.scale.set(dick, dick, (arm - kz) * 0.85);
      [[0, 0], [m.knie, kz], [0, arm]].forEach(([y, z], i) => { b.bolzen[i].position.set(x, y, -z); b.bolzen[i].scale.set(dick, 1 + 0.75 * k, dick); });
    }
    this.traeger.visible = k > 0;
    this.lang = k >= 0.7;
    // strecken um das hintere Ende der Zinken (z = -0,095)
    const st = this.lang ? ZINKE_LANG / ZINKE : 1;
    this.zinken.scale.z = st; this.zinken.position.z = -0.095 * (1 - st);
    this.messpunkte.gabel.position.z = this.lang ? VORN + 0.05 : -0.75;
    this.traeger.scale.x = 2 * m.x + 0.1;
    this.rohr.scale.set((2 * m.x + 0.14) / 1.46, 1 + 0.7 * k, 1 + 0.7 * k);
    this.rohr.position.set(0, 0, -arm + 0.6);
    for (const n of this.netze) { this.schwinge.remove(n); n.geometry.dispose(); }
    this.netze = zusammenfassen(this.schwinge, [this.teile], true);
    if (this.schild) this.schild.position.z = -arm + 0.6;
    this.stellen();
  }

  get spitze() { return this.messpunkte[this.werkzeug]; }
  // so viele Stücke passen auf das Werkzeug
  get plaetze() { return this.lang && this.werkzeug === 'gabel' ? 2 : 1; }
  get halter() { return this.halterJe[this.werkzeug]; }
  get modelle() { return { gabel: this.gabel, schaufel: this.schaufel, palettengabel: this.palettengabel, holzgreifer: this.holzgreifer }; }

  stellen() {
    const arm = this.unten + (this.oben - this.unten) * this.hub;
    this.schwinge.rotation.x = arm;
    this.gelenk.rotation.x = -arm - this.kipp * KIPP * (this.lang && this.werkzeug === 'gabel' ? 0.6 : 1);   // Parallelführung + Kippwinkel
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
