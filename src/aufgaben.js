// v1.0 Aufgaben (PLAN Entscheidungen 16.12.2026 „v1.0 Aufgaben“, „v1.0 Lohn“, „v1.0 Leihen“, „v1.0 Rang und Punkte“)
// Katalog, Verwaltung (Start, Leih-Uhr, Abschluss mit Lohn, Bonus, Miete, Punkte) und die einzelnen Aufgaben.
import * as THREE from 'three';
import { T } from './texte.js';
import { BALLEN_PLAETZE, SCHEUNE_LAGER, ZIEL, ORTE, imBereich, hoehe } from './welt.js';
import { Stueckgut, imLager, ballenMesh } from './auftrag.js';
import { SAND_MAX } from './anhaenger.js';
import { Kuh } from './tiere.js';
import { GERAETE, miete, mietKosten, punkteAufgabe, wertung, PUNKTE, BALLEN, ballenBonus } from './wirtschaft.js';

// richt: Richtzeit (min) für ein geübtes Kind mit 40 km/h; lohn: etwa 9 Münzen je Richtminute
// werkzeug/anhaenger: werden beim Start angebaut; geraete: müssen gekauft oder geliehen sein
export const AUFGABEN = {
  ballen: { richt: 10, lohn: 90, erst: 30, geraete: [], werkzeug: 'gabel', anhaenger: 'wagen' },
  huegel: { richt: 6, lohn: 55, erst: 40, geraete: [], werkzeug: 'gabel', anhaenger: 'wagen' },
  sand: { richt: 10, lohn: 90, erst: 50, geraete: ['schaufel', 'kipper'], werkzeug: 'schaufel', anhaenger: 'kipper' },
  saecke: { richt: 9, lohn: 80, erst: 50, geraete: ['palettengabel'], werkzeug: 'palettengabel', anhaenger: 'wagen' },
  wasser: { richt: 8, lohn: 70, erst: 50, geraete: ['wasserfass'], werkzeug: 'gabel', anhaenger: 'wasserfass' },
  kuehe: { richt: 12, lohn: 110, erst: 60, geraete: ['vieh'], werkzeug: 'gabel', anhaenger: 'vieh' },
  grubbern: { richt: 12, lohn: 110, erst: 60, geraete: ['grubber'], werkzeug: 'gabel', anhaenger: 'grubber' },
  holz: { richt: 12, lohn: 110, erst: 60, geraete: ['holzgreifer', 'langholz'], werkzeug: 'holzgreifer', anhaenger: 'langholz' },
  zeitfahren: { richt: 4, lohn: 35, erst: 40, geraete: [], werkzeug: 'gabel', anhaenger: null }
};
const SORGFALT_MAX = 30;
const sorg = n => Math.max(0, Math.min(SORGFALT_MAX, Math.round(n)));
const mitte = b => ({ x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 });
const imStand = fz => Math.abs(fz.v) < 0.3;

// ---------- Grundklasse ----------
class Aufgabe {
  constructor(c) { this.c = c; this.fertig = false; this.anstoesse = 0; }
  start() { this.fertig = false; this.anstoesse = 0; }
  stop() {}
  schritt() { return []; }
  text() { return ''; }
  ziel() { return null; }
  aktion() { return null; }
  sorgfalt() { return sorg(SORGFALT_MAX - 5 * this.anstoesse); }
  extra() { return 0; }
  ladeY() { return 0.75; }
  anstoss() { this.anstoesse++; }
}

// Ballen, Paletten, Stämme: gemeinsamer Ablauf mit Stückgut
class StueckAufgabe extends Aufgabe {
  constructor(c, sg) { super(c); this.sg = sg; }
  start() { super.start(); this.sg.reset(); this.sg.zeige(true); }
  stop() {
    const anh = this.c.anhaenger;
    for (const p of anh.plaetze) if (p.ballen && this.sg.ballen.includes(p.ballen)) p.ballen = null;
    this.sg.reset();
    this.sg.zeige(false);
  }
  ladeY() { return this.sg.d.griffY; }
  get gehalten() { return this.sg.gehalten; }
  schritt(dt, c) {
    const ev = [];
    if (c.gekippt && c.anhaenger.art === 'kipper') this.sg.ablade(c.anhaenger);
    for (const e of this.sg.schritt(dt, c.lader, c.spitze, c.anhaenger)) {
      if (e === 'aufgenommen') ev.push({ melde: T.aufgenommen });
      else if (e === 'zwei') ev.push({ melde: T.zweiBallen });
      else if (e === 'abgesetzt') ev.push({ melde: T.abgesetzt });
      else if (e === 'aufgeladen') ev.push({ melde: T.aufgeladen });
      else if (e === 'verloren') ev.push({ melde: T.verloren, schlecht: true });
      else if (e === 'eingelagert') ev.push({ melde: T.abgeliefert(this.sg.eingelagert, this.sg.anzahl), ton: 'muenze', erfolg: this.sg.art === 'ballen' ? 'ersterBallen' : null });
      else if (e === 'zusammen' && this.sg.art === 'ballen') ev.push({ melde: T.ballenZusammen(this.sg.eingelagert, this.sg.anzahl) });
      else if (e === 'fahrtBonus' && this.sg.art === 'ballen') ev.push({ melde: T.fahrtBonus, erfolg: 'sechsInEiner' });
      else if (e === 'fertig') this.fertig = true;
    }
    return ev;
  }
  text() { return T.abgeliefert(this.sg.eingelagert, this.sg.anzahl); }
  ziel() { return this.sg.ziel(this.c.fz.x, this.c.fz.z, this.c.anhaenger, this.c.lader.plaetze); }
  // Abladen vom Anhänger am Ziel (Wagen/Langholz zur Seite, Kipper kippt)
  aktion() {
    const a = this.c.anhaenger;
    if (!a.art || !this.sg.d.anhaenger.includes(a.art) || a.kippen > 0 || !imStand(this.c.fz)) return null;
    if (!a.plaetze.some(p => p.ballen && this.sg.ballen.includes(p.ballen))) return null;
    const m = a.mitte();
    if (!this.sg.zielBereich(m.x, m.z)) return null;
    return { text: T.abladen, klick: () => { if (a.art === 'kipper') a.kippZiel = 0.8; else this.sg.ablade(a); } };
  }
  sorgfalt() { return sorg(SORGFALT_MAX - 5 * this.anstoesse - 10 * this.sg.verloren); }
  // Anstossen mit Ladung auf der Gabel: Ladung fällt herunter
  anstoss(tempo) {
    super.anstoss();
    if (this.sg.gehalten && tempo > 0.8) { this.sg.loslassen('verloren'); return { melde: T.verloren, schlecht: true }; }
    return null;
  }
}

class BallenAufgabe extends StueckAufgabe {
  // v2.0 Ballen-Bonus: gemeinsam gefahrene Ballen und jeder neue Lösungsweg (einmal je Profil), Münzen und Punkte
  extra() {
    const b = ballenBonus(this.sg);
    this.neueWege = b.wege.filter(w => !this.c.stand.aufgaben.wege[w]);
    return b.fahrten + this.neueWege.length * BALLEN.weg;
  }
}

// Hügelfahrt: 6 Ballen auf dem Wagen, Modus Manuell, vom Fuss des Hügels bis zur Fahne
const HUEGEL_FUSS = { x: 160, z: 0 };
class HuegelAufgabe extends Aufgabe {
  constructor(c) { super(c); this.ballen = Array.from({ length: 6 }, () => ballenMesh()); this.fallend = []; }
  start() {
    super.start();
    this.abgewuergt = 0; this.verloren = 0; this.warAbgewuergt = false;
    this.unten = false;   // v2.0: gewertet wird erst ab dem Fuss des Hügels (die Aufgabe startet neu am Ort)
    const a = this.c.anhaenger;
    this.ballen.forEach((b, i) => {
      const p = a.plaetze[i];
      if (!p) return;
      p.halter.add(b); b.position.set(0, 0, 0); b.rotation.set(0, 0, 0); b.visible = true;
      p.ballen = { huegel: true };
    });
    this.modusVorher = this.c.getriebe.modus;
    this.c.getriebe.modus = 'M';
    this.c.getriebe.modusSperre = true;
  }
  stop() {
    for (const b of this.ballen) { b.parent && b.parent.remove(b); }
    for (const p of this.c.anhaenger.plaetze) if (p.ballen && p.ballen.huegel) p.ballen = null;
    this.c.getriebe.modusSperre = false;
    if (this.modusVorher) this.c.getriebe.modus = this.modusVorher;   // v2.0 F3
  }
  schritt(dt, c) {
    const ev = [];
    if (c.fz.abgewuergt && !this.warAbgewuergt) { this.abgewuergt++; ev.push({ melde: T.huegelAbgewuergt, schlecht: true }); }
    this.warAbgewuergt = c.fz.abgewuergt;
    for (const f of this.fallend) {
      f.v += 9.81 * dt; f.m.position.y -= f.v * dt;
      const boden = hoehe(f.m.position.x, f.m.position.z) + 0.75;
      if (f.m.position.y < boden) { f.m.position.y = boden; f.fertig = true; }
    }
    this.fallend = this.fallend.filter(f => !f.fertig);
    const d = Math.hypot(c.fz.x - ZIEL.x, c.fz.z - ZIEL.z);
    if (d > 65) this.unten = true;
    // v2.0 F2: nur mit angekuppeltem Wagen
    if (d < 9 && this.unten && c.anhaenger.art === 'wagen' && c.anhaenger.angekuppelt) this.fertig = true;
    return ev;
  }
  anstoss(tempo) {
    super.anstoss();
    if (tempo < 2.5) return null;
    const p = this.c.anhaenger.plaetze.find(q => q.ballen && q.ballen.huegel);
    if (!p) return null;
    const b = this.ballen[this.c.anhaenger.plaetze.indexOf(p)];
    const w = new THREE.Vector3(); b.getWorldPosition(w);
    this.c.szene.add(b); b.position.copy(w);
    p.ballen = null;
    this.fallend.push({ m: b, v: 0 });
    this.verloren++;
    return { melde: T.verloren, schlecht: true };
  }
  text() {
    if (!this.unten) return T.huegelUnten;
    return T.huegelText(this.c.anhaenger.plaetze.filter(p => p.ballen && p.ballen.huegel).length);
  }
  ziel() {
    const h = this.c.anhaenger;
    if (h.art && !h.angekuppelt) return h.auge();
    return this.unten ? { x: ZIEL.x, z: ZIEL.z } : HUEGEL_FUSS;
  }
  sorgfalt() { return sorg(SORGFALT_MAX - 10 * this.abgewuergt - 5 * this.anstoesse - 10 * this.verloren); }
}

// Sand: mit der Schaufel in den Kipper (5 Schaufeln), zum Sandplatz, abkippen
class SandAufgabe extends Aufgabe {
  constructor(c) {
    super(c);
    const S = ORTE.sandplatz, m = mitte(S);
    this.haufen = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.6, 24), new THREE.MeshStandardMaterial({ color: 0xd8bf86, roughness: 1 }));
    this.haufen.position.set(m.x, hoehe(m.x, m.z) + 0.8, m.z);
    this.haufen.visible = false;
    c.szene.add(this.haufen);
  }
  start() {
    super.start();
    this.abgeliefert = 0; this.verschuettet = 0;
    this.c.lader.setzeSand(false);
    this.c.anhaenger.setzeSand(0);
    this.zeigeHaufen();
  }
  stop() { this.c.lader.setzeSand(false); if (this.c.anhaenger.art === 'kipper') this.c.anhaenger.setzeSand(0); this.haufen.visible = false; }
  zeigeHaufen() {
    this.haufen.visible = this.abgeliefert > 0;
    this.haufen.scale.setScalar(0.4 + 0.6 * Math.min(1, this.abgeliefert / SAND_MAX));
  }
  imKipper(p) {
    const a = this.c.anhaenger;
    if (a.art !== 'kipper' || a.kippen > 0) return false;
    const dx = p.x - a.x, dz = p.z - a.z;
    const lx = dx * Math.cos(a.richtung) - dz * Math.sin(a.richtung);
    const lz = dx * Math.sin(a.richtung) + dz * Math.cos(a.richtung);
    return Math.abs(lx) < 1.5 && lz > -2.9 && lz < 2.1 && p.y > hoehe(a.x, a.z) + 1.0;
  }
  schritt(dt, c) {
    const ev = [], L = c.lader, p = c.spitze, H = ORTE.sandgrube.haufen;
    if (L.werkzeug === 'schaufel' && L.wechsel === 0) {
      const d = Math.hypot(p.x - H.x, p.z - H.z);
      if (!L.sandVoll && d < H.r && p.y < hoehe(H.x, H.z) + 3.2 * (1 - d / H.r) + 0.3 && L.kipp < -0.25) {
        L.setzeSand(true); ev.push({ melde: T.schaufelVoll });
      } else if (L.sandVoll && L.kipp > 0.6) {
        L.setzeSand(false);
        if (this.imKipper(p) && c.anhaenger.sand < SAND_MAX) { c.anhaenger.setzeSand(c.anhaenger.sand + 1); ev.push({ melde: T.sandImKipper(c.anhaenger.sand, SAND_MAX) }); }
        else if (imBereich(ORTE.sandplatz, p.x, p.z)) { this.abgeliefert++; this.zeigeHaufen(); ev.push({ melde: T.sandAbgeladen(this.abgeliefert, SAND_MAX), ton: 'muenze' }); }
        else { this.verschuettet++; ev.push({ melde: T.sandVerschuettet, schlecht: true }); }
      }
    }
    if (c.gekippt && c.anhaenger.art === 'kipper' && c.anhaenger.sand > 0) {
      this.abgeliefert += c.anhaenger.sand;
      c.anhaenger.setzeSand(0);
      this.zeigeHaufen();
      ev.push({ melde: T.sandAbgeladen(Math.min(this.abgeliefert, SAND_MAX), SAND_MAX), ton: 'muenze' });
    }
    if (this.abgeliefert >= SAND_MAX) this.fertig = true;
    return ev;
  }
  aktion() {
    const a = this.c.anhaenger;
    if (a.art !== 'kipper' || !a.angekuppelt || a.sand <= 0 || a.kippen > 0 || !imStand(this.c.fz)) return null;
    const h = a.heck(), m = a.mitte();
    if (!imBereich(ORTE.sandplatz, h.x, h.z) && !imBereich(ORTE.sandplatz, m.x, m.z)) return null;
    return { text: T.abkippen, klick: () => { a.kippZiel = 0.8; } };
  }
  text() { return T.sandText(this.c.anhaenger.art === 'kipper' ? this.c.anhaenger.sand : 0, Math.min(this.abgeliefert, SAND_MAX), SAND_MAX); }
  ziel() {
    const a = this.c.anhaenger, H = ORTE.sandgrube.haufen;
    const kipperSand = a.art === 'kipper' ? a.sand : 0;
    if (kipperSand + this.abgeliefert >= SAND_MAX || (kipperSand > 0 && a.angekuppelt)) return mitte(ORTE.sandplatz);
    if (this.c.lader.sandVoll) return a.art === 'kipper' && !a.angekuppelt ? a.mitte() : mitte(ORTE.sandplatz);
    return { x: H.x, z: H.z };
  }
  sorgfalt() { return sorg(SORGFALT_MAX - 5 * this.anstoesse - 5 * this.verschuettet); }
}

// Wasser: an der Wasserstelle füllen, vorsichtig zur Tränke, ablassen
const WASSER_MIN = 0.4;
class WasserAufgabe extends Aufgabe {
  start() { super.start(); this.c.anhaenger.wasser = 0; this.fuellt = false; this.schwapper = 0; this.schwappRuhe = 0; this.vAlt = 0; this.gefuellt = false; }
  schritt(dt, c) {
    const ev = [], a = c.anhaenger, fz = c.fz;
    if (a.art !== 'wasserfass') return ev;
    if (this.fuellt) {
      a.wasser = Math.min(1, a.wasser + dt / 5);
      if (a.wasser >= 1 || !imStand(fz)) { this.fuellt = false; if (a.wasser >= 1) { this.gefuellt = true; ev.push({ melde: T.wasserVoll }); } }
    }
    // Schwappen bei scharfen Kurven oder starkem Bremsen/Beschleunigen
    const quer = fz.v * fz.v * Math.abs(Math.tan(fz.lenk)) / fz.masse.radstand;
    const laengs = Math.abs(fz.v - this.vAlt) / Math.max(dt, 1e-3);
    this.vAlt = fz.v;
    this.schwappRuhe = Math.max(0, this.schwappRuhe - dt);
    const zuviel = Math.max(0, quer - 2.0) + Math.max(0, laengs - 2.6);
    if (a.wasser > 0 && !this.fuellt && zuviel > 0) {
      a.wasser = Math.max(0, a.wasser - zuviel * dt * 0.05);
      if (this.schwappRuhe === 0) { this.schwapper++; this.schwappRuhe = 1.5; ev.push({ melde: T.wasserSchwappt, schlecht: true }); }
    }
    return ev;
  }
  aktion() {
    const a = this.c.anhaenger;
    if (a.art !== 'wasserfass' || !imStand(this.c.fz) || this.fuellt) return null;
    const m = a.mitte(), h = a.heck();
    const bei = b => imBereich(b, m.x, m.z) || imBereich(b, h.x, h.z);
    if (bei(ORTE.wasserstelle) && a.wasser < 0.99) return { text: T.fuellen, klick: () => { this.fuellt = true; } };
    if (bei(ORTE.traenke) && a.wasser > 0) {
      return { text: T.ablassen, klick: () => {
        if (a.wasser < WASSER_MIN) { this.c.melde(T.zuWenigWasser, true); return; }
        this.rest = a.wasser; a.wasser = 0; this.fertig = true;
      } };
    }
    return null;
  }
  text() { return T.wasserText(Math.round(this.c.anhaenger.wasser * 100)); }
  ziel() { const w = this.c.anhaenger.wasser; return w < WASSER_MIN || (w < 0.99 && !this.gefuellt) ? mitte(ORTE.wasserstelle) : mitte(ORTE.traenke); }
  sorgfalt() { return sorg(SORGFALT_MAX * (this.rest || 0) - 5 * this.anstoesse); }
}

// Kühe: rückwärts ans Gatter, Gatter zu Fuss öffnen, Kühe laufen hinein; am Stall laufen sie hinaus
const KUH_PLAETZE = [[-0.55, -1.25], [0.55, -1.25], [-0.55, 1.0], [0.55, 1.0]];
class KuhAufgabe extends Aufgabe {
  constructor(c) {
    super(c);
    this.kuehe = Array.from({ length: 4 }, () => new Kuh(c.szene));
    this.verteile();
  }
  verteile() {
    const W = ORTE.weide;
    this.kuehe.forEach((k, i) => { k.setze(W.x1 - 14 - (i % 2) * 8, W.gatter.z - 10 + i * 6, Math.random() * 6); k.mesh.visible = true;
      k.imStall = false; k.drin = false; k.raus = false; k.zielPlatz = undefined; });   // v2.0 F1: alter Ablauf darf nicht nachwirken
  }
  start() {
    super.start();
    this.verteile();
    this.phase = 'laden';     // laden | fahren | ausladen
    this.lauf = (this.lauf || 0) + 1;   // verzögerte Schritte eines abgebrochenen Laufs verfallen
    this.laedt = false; this.hinweisGatter = false;
    this.ruppig = 0; this.ruhe = 0; this.vAlt = 0; this.gatterOffen = false;
  }
  stop() {
    this.lauf++; this.laedt = false; this.phase = '';
    this.verteile();
    this.c.anhaenger.rampeZiel = 0;
  }
  schritt(dt, c) {
    const ev = [], a = c.anhaenger, fz = c.fz, G = ORTE.weide.gatter;
    for (const k of this.kuehe) k.schritt(dt, this.phase === 'laden' && !k.drin && !k.laeuft ? ORTE.weide : null);
    if (a.art !== 'vieh') return ev;
    const h = a.heck();
    if (this.phase === 'laden') {
      const amGatter = Math.hypot(h.x - (G.x + 1.5), h.z - G.z) < 4.5;
      if (amGatter && !c.gatter.offen && imStand(fz) && !this.hinweisGatter) { this.hinweisGatter = true; ev.push({ melde: T.gatterOeffnen }); }
      if (amGatter && c.gatter.offen && imStand(fz) && !this.laedt) {
        this.laedt = true; a.rampeZiel = 1;
        const lauf = this.lauf;
        const [hx, hz] = a.hinten(), rEnde = { x: h.x + hx * 2.2, z: h.z + hz * 2.2 };
        this.kuehe.forEach((k, i) => {
          const [lx, lz] = KUH_PLAETZE[i];
          const p = a.punkt(lz); const [rx, rz] = a.rechts();
          const ziel = { x: p.x + rx * lx, z: p.z + rz * lx, y: hoehe(a.x, a.z) + 0.55 };
          setTimeout(() => { if (!this.laedt || this.lauf !== lauf) return; k.laufe([{ x: G.x - 3, z: G.z }, { x: G.x + 1, z: G.z }, rEnde, { x: h.x, z: h.z, y: hoehe(h.x, h.z) + 0.55 }, ziel]); k.tempo = 2.2; k.zielPlatz = i; }, 1000 + i * 1200);
        });
      }
      if (this.laedt) {
        for (const k of this.kuehe) {
          if (!k.drin && k.zielPlatz !== undefined && !k.laeuft) {
            // in den Anhänger einhängen (fährt mit)
            const m = a.modelle.vieh;
            m.aufbau.add(k.mesh);
            const [lx, lz] = KUH_PLAETZE[k.zielPlatz];
            k.mesh.position.set(lx, a.daten.boden, lz); k.mesh.rotation.set(0, 0, 0);
            k.drin = true;
          }
        }
        if (this.kuehe.every(k => k.drin)) {
          this.laedt = false; a.rampeZiel = 0; this.phase = 'fahren';
          ev.push({ melde: T.kueheDrin });
          this.c.ton.muh();
        }
      }
    } else if (this.phase === 'fahren') {
      // ruppiges Fahren: starkes Bremsen/Beschleunigen oder scharfe Kurven
      const quer = fz.v * fz.v * Math.abs(Math.tan(fz.lenk)) / fz.masse.radstand, laengs = Math.abs(fz.v - this.vAlt) / Math.max(dt, 1e-3);
      this.vAlt = fz.v;
      this.ruhe = Math.max(0, this.ruhe - dt);
      if ((quer > 2.2 || laengs > 2.4) && this.ruhe === 0) { this.ruppig++; this.ruhe = 2; this.c.ton.muh(); ev.push({ melde: T.kueheRuppig, schlecht: true }); }
      const S = ORTE.stall.tor;
      if (Math.hypot(h.x - S.x, h.z - S.z) < 4.5 && imStand(fz)) {
        this.phase = 'ausladen'; a.rampeZiel = 1;
        this.gatterOffen = c.gatter.offen;
        const [hx, hz] = a.hinten(), lauf = this.lauf;
        this.kuehe.forEach((k, i) => setTimeout(() => {
          if (this.phase !== 'ausladen' || this.lauf !== lauf) return;
          const w = new THREE.Vector3(); k.mesh.getWorldPosition(w);
          c.szene.add(k.mesh); k.mesh.position.copy(w);
          k.laufe([{ x: h.x, z: h.z, y: w.y }, { x: h.x + hx * 2.4, z: h.z + hz * 2.4 }, { x: S.x, z: S.z }, { x: S.x - 6, z: S.z }]);
          k.drin = false; k.raus = true; k.tempo = 2.2;
        }, 900 + i * 1100));
      }
    } else if (this.phase === 'ausladen') {
      for (const k of this.kuehe) if (k.raus && !k.laeuft && !k.imStall) { k.imStall = true; k.mesh.visible = false; }
      if (this.kuehe.every(k => k.imStall)) { a.rampeZiel = 0; this.fertig = true; }
    }
    return ev;
  }
  text() {
    if (this.phase === 'laden') return this.laedt ? T.kueheSteigenEin(this.kuehe.filter(k => k.drin).length) : T.kueheLaden;
    if (this.phase === 'fahren') return T.kueheFahren;
    return T.kueheAusladen;
  }
  ziel() {
    if (this.phase === 'laden') return { x: ORTE.weide.gatter.x + 4, z: ORTE.weide.gatter.z };
    return { x: ORTE.stall.tor.x + 3, z: ORTE.stall.tor.z };
  }
  sorgfalt() { return sorg(SORGFALT_MAX - 5 * this.ruppig - 5 * this.anstoesse - (this.gatterOffen ? 5 : 0)); }
}

// Grubbern: Feld mit dem Grubber bearbeiten (bis 15 km/h), bearbeitete Fläche wird dunkel, Ziel 85 %
class GrubberAufgabe extends Aufgabe {
  constructor(c) {
    super(c);
    const F = ORTE.grubberfeld;
    this.nx = F.x1 - F.x0; this.nz = F.z1 - F.z0;
    this.zellen = new Uint8Array(this.nx * this.nz);
    const cv = document.createElement('canvas'); cv.width = this.nx * 4; cv.height = this.nz * 4;
    this.ctx = cv.getContext('2d');
    this.tex = new THREE.CanvasTexture(cv); this.tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({ map: this.tex, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    this.feld = c.welt.flaeche(F.x0, F.z0, F.x1, F.z1, 3, 0.05, (x, z) => [(x - F.x0) / this.nx, 1 - (z - F.z0) / this.nz], mat);
    c.szene.add(this.feld);
    this.leeren();
  }
  leeren() {
    this.zellen.fill(0); this.anzahl = 0;
    const g = this.ctx, w = g.canvas.width, h = g.canvas.height;
    g.fillStyle = '#b39a58'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) { g.fillStyle = ['#a08a4c', '#c3ab6a', '#8f7d45'][i % 3]; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    this.tex.needsUpdate = true;
  }
  start() { super.start(); this.leeren(); this.warnRuhe = 0; this.updateRuhe = 0; this.c.fz.extraWider = 0; }
  stop() { this.c.fz.extraWider = 0; }
  markiere(x, z) {
    const F = ORTE.grubberfeld, i = Math.floor(x - F.x0), j = Math.floor(z - F.z0);
    if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return false;
    const k = j * this.nx + i;
    if (this.zellen[k]) return false;
    this.zellen[k] = 1; this.anzahl++;
    const g = this.ctx;
    g.fillStyle = (i + j) % 2 ? '#563b24' : '#4d3420';
    g.fillRect(i * 4, j * 4, 4, 4);
    return true;
  }
  get anteil() { return this.anzahl / this.zellen.length; }
  schritt(dt, c) {
    const ev = [], a = c.anhaenger, fz = c.fz;
    this.warnRuhe = Math.max(0, this.warnRuhe - dt);
    const arbeitet = a.art === 'grubber' && a.angekuppelt && imBereich(ORTE.grubberfeld, a.x, a.z) && fz.v > 0.3;
    fz.extraWider = arbeitet ? 0.12 * 7500 * 9.81 : 0;
    if (arbeitet) {
      if (fz.v * 3.6 > 15) {
        if (this.warnRuhe === 0) { this.warnRuhe = 3; ev.push({ melde: T.grubberLangsamer, schlecht: true }); }
      } else {
        const [rx, rz] = a.rechts(); let neu = false;
        for (let s = -1.5; s <= 1.5; s += 0.5) neu = this.markiere(a.x + rx * s, a.z + rz * s) || neu;
        if (neu) { this.updateRuhe -= dt; if (this.updateRuhe <= 0) { this.tex.needsUpdate = true; this.updateRuhe = 0.2; } }
      }
    }
    if (this.anteil >= 0.85) { this.tex.needsUpdate = true; this.fertig = true; }
    return ev;
  }
  text() { return T.grubberText(Math.round(this.anteil * 100)); }
  ziel() {
    const F = ORTE.grubberfeld, fz = this.c.fz;
    if (!imBereich(F, fz.x, fz.z)) return mitte(F);
    // nächste noch nicht bearbeitete Stelle (grobes Raster)
    let best = null, bd = Infinity;
    for (let j = 2; j < this.nz; j += 5) for (let i = 2; i < this.nx; i += 5) {
      if (this.zellen[j * this.nx + i]) continue;
      const x = F.x0 + i, z = F.z0 + j, d = Math.hypot(x - fz.x, z - fz.z);
      if (d < bd && d > 4) { bd = d; best = { x, z }; }
    }
    return best || mitte(F);
  }
}

// Zeitfahren: eine Runde auf der Ringstrasse, Kontrollpunkte an den Ecken
class ZeitAufgabe extends Aufgabe {
  start() { super.start(); this.phase = 'start'; this.t = 0; this.punkt = 0; this.neueBest = false; }
  get laenge() {
    const R = ORTE.rundkurs, w = [R.start, ...R.punkte, R.start];
    let L = 0; for (let i = 1; i < w.length; i++) L += Math.hypot(w[i].x - w[i - 1].x, w[i].z - w[i - 1].z);
    return L;
  }
  richtzeit() { return 1.4 * this.laenge / (40 * this.c.fz.tempoFaktor / 3.6); }
  schritt(dt, c) {
    const ev = [], R = ORTE.rundkurs, fz = c.fz;
    const amStart = Math.abs(fz.x - R.start.x) < 3 && Math.abs(fz.z - R.start.z) < 6;
    if (this.phase === 'start' && amStart && Math.abs(fz.v) > 0.5) { this.phase = 'runde'; this.t = 0; this.punkt = 0; ev.push({ melde: T.zeitLos }); }
    else if (this.phase === 'runde') {
      this.t += dt;
      const p = R.punkte[this.punkt];
      if (p && Math.hypot(fz.x - p.x, fz.z - p.z) < R.r) { this.punkt++; ev.push({ melde: T.zeitPunkt(this.punkt, R.punkte.length) }); }
      if (this.punkt >= R.punkte.length && amStart) {
        this.phase = 'ziel'; this.fertig = true;
        const best = c.stand.aufgaben.best;
        this.neueBest = !best || this.t < best.t;
        if (this.neueBest) c.stand.aufgaben.best = { t: Math.round(this.t * 10) / 10, kmh: Math.round(40 * fz.tempoFaktor) };
      }
    }
    return ev;
  }
  zeit() { return this.t; }
  extra() { return this.neueBest ? 20 : 0; }
  text() {
    if (this.phase === 'start') return T.zeitZumStart;
    return T.zeitText(this.t, this.punkt, ORTE.rundkurs.punkte.length);
  }
  ziel() {
    const R = ORTE.rundkurs;
    if (this.phase !== 'runde') return R.start;
    return R.punkte[this.punkt] || R.start;
  }
}

// ---------- Verwaltung ----------
export class Aufgaben {
  // c: { szene, hindernisse, welt, fz, lader, anhaenger, getriebe, gatter, ton, melde, stand }
  constructor(c) {
    this.c = c;
    const scheune = { x: SCHEUNE_LAGER.zielX, z: SCHEUNE_LAGER.zielZ };
    const M = ORTE.muehle, H = ORTE.holz;
    const paletten = [[M.x0 + 4, M.z0 + 4], [M.x0 + 8, M.z0 + 4], [M.x0 + 12, M.z0 + 4], [M.x0 + 16, M.z0 + 4]].map(([x, z]) => [x, z, 0]);
    const staemme = [[H.x0 + 4, H.z0 + 8], [H.x0 + 4, H.z0 + 17], [H.x0 + 13, H.z0 + 10], [H.x0 + 13, H.z0 + 22]].map(([x, z]) => [x, z, 0]);
    this.liste = {
      ballen: new BallenAufgabe(c, new Stueckgut(c.szene, c.hindernisse, 'ballen', BALLEN_PLAETZE.map(([x, z], i) => [x, z, i * 0.7]), imLager, scheune)),
      huegel: new HuegelAufgabe(c),
      sand: new SandAufgabe(c),
      saecke: new StueckAufgabe(c, new Stueckgut(c.szene, c.hindernisse, 'palette', paletten, (x, z) => imBereich(ORTE.stall, x, z), mitte(ORTE.stall))),
      wasser: new WasserAufgabe(c),
      kuehe: new KuhAufgabe(c),
      grubbern: new GrubberAufgabe(c),
      holz: new StueckAufgabe(c, new Stueckgut(c.szene, c.hindernisse, 'stamm', staemme, (x, z) => imBereich(ORTE.holzplatz, x, z), mitte(ORTE.holzplatz))),
      zeitfahren: new ZeitAufgabe(c)
    };
    this.id = null;         // laufende Aufgabe
    this.zeit = 0;          // Sekunden (nur während des Fahrens)
    this.leihe = null;      // { ids, m }
  }
  get aktiv() { return this.id ? this.liste[this.id] : null; }
  // Geräte, die für eine Aufgabe fehlen (nicht gekauft)
  fehlt(id) { return AUFGABEN[id].geraete.filter(g => !this.c.stand.geraete[g]); }
  geliehen(g) { return !!(this.leihe && this.leihe.ids.includes(g)); }
  verfuegbar(g) { return g === 'gabel' || g === 'wagen' || !!this.c.stand.geraete[g] || this.geliehen(g); }

  start(id) {
    if (this.id) this.stop();
    const fehlt = this.fehlt(id);
    this.leihe = fehlt.length ? { ids: fehlt, m: miete(fehlt, AUFGABEN[id].richt) } : null;
    this.id = id;
    this.zeit = 0;
  }
  // nach dem Anbauen der Geräte (main) die Aufgabe beginnen
  beginne() { this.aktiv.start(); }
  stop() {
    if (this.aktiv) this.aktiv.stop();
    this.id = null;
    this.leihe = null;
    this.c.fz.extraWider = 0;
  }
  schritt(dt, c) {
    const a = this.aktiv;
    if (!a) return [];
    this.zeit += dt;
    const ev = a.schritt(dt, c);
    return ev;
  }
  // Abschluss: Lohn, Boni, Miete, Punkte; Stand wird aktualisiert. Rückgabe für die Ergebnis-Karte
  abschliessen() {
    const id = this.id, a = this.aktiv, d = AUFGABEN[id], st = this.c.stand, A = st.aufgaben, fz = this.c.fz;
    const vorher = A.erledigt[id] || 0;
    // Zeitfahren: Münzen nur für eine neue Bestzeit (PLAN 16.12.2026 „v1.0 Aufgaben“)
    const ohneLohn = id === 'zeitfahren' && !a.neueBest;
    const lohn = ohneLohn ? 0 : d.lohn;
    // v2.0 Ertrag: +2 % je Tuning-Stufe, +15 % je Traktorgrösse, addiert; nur auf Lohn und Punkte der Aufgabe
    const ertrag = this.c.ertrag(), zuschlag = Math.round(lohn * ertrag);
    const sorgfalt = ohneLohn ? 0 : a.sorgfalt(), extra = a.extra();
    const neu = !A.erst[id];   // Erstbonus: einmal je Aufgabe seit v2.0
    const erst = neu ? d.erst : 0;
    const abw = !ohneLohn && A.zuletzt && A.zuletzt !== id ? Math.round((lohn + sorgfalt) * 0.2) : 0;
    const m = this.leihe ? mietKosten(this.leihe.m, this.zeit) : null;
    const brutto = lohn + zuschlag + sorgfalt + extra + erst + abw;
    const gewinn = Math.max(0, brutto - (m ? m.kosten : 0));
    // Punkte: Richtzeit mit dem eigenen Höchsttempo
    const richt = a.richtzeit ? a.richtzeit() : d.richt * 60 * (0.5 + 0.5 / fz.tempoFaktor);
    const t = a.zeit ? a.zeit() : this.zeit;
    const zf = t / richt;
    const wdh = A.letzte.filter(x => x === id).length;
    let punkte = punkteAufgabe({ richtMin: d.richt, zeitfaktor: zf, anstoesse: a.anstoesse, neu, wiederholungen: wdh, ertrag });
    if (this.leihe) punkte += PUNKTE.leihen;
    const neueWege = a.neueWege || [];
    if (id === 'ballen') { punkte += extra; for (const w of neueWege) A.wege[w] = true; }
    st.muenzen += gewinn;            // Punkte gibt main dazu (Rang-Meldung)
    A.erledigt[id] = vorher + 1;
    A.erst[id] = true;
    A.letzte = [...A.letzte, id].slice(-5);
    A.zuletzt = id;
    st.auftraege++;
    return { id, lohn, zuschlag, ertrag, neueWege, sorgfalt, extra, erst, abw, miete: m ? m.kosten : 0, verlaengert: m ? m.verlaengert : 0, gewinn, punkte, t, wertung: wertung(zf).stufe,
      ohneAnstoss: a.anstoesse === 0, neueBest: !!a.neueBest, ohneLohn };
  }
  // Leih-Uhr für die Anzeige: Restzeit (s) im Grundblock, danach Verlängerungen
  leihUhr() {
    if (!this.leihe) return null;
    const m = this.leihe.m, k = mietKosten(m, this.zeit);
    return { rest: Math.max(0, m.block - this.zeit), kosten: k.kosten, verlaengert: k.verlaengert };
  }
}
export { GERAETE };
