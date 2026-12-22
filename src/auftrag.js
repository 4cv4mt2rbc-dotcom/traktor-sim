// Stückgut mit dem Frontlader: aufnehmen, verlieren, auf den Anhänger laden, abladen, am Ziel abliefern.
// v0.2/v0.3 Ballen; v1.0 verallgemeinert für Paletten (Palettengabel) und Stämme (Holzgreifer), PLAN 16.12.2026.
// Münzen zahlt die Aufgabe am Ende (aufgaben.js); hier nur Ereignisse und Zähler.
import * as THREE from 'three';
import { SCHEUNE_LAGER, hoehe } from './welt.js';

const tmp = new THREE.Vector3();

// Rundballen (Mittelpunkt = Griffpunkt)
export function ballenMesh() {
  if (!ballenMesh.geo) {
    ballenMesh.geo = new THREE.CylinderGeometry(0.75, 0.75, 1.2, 22);
    ballenMesh.geo.rotateZ(Math.PI / 2);
    ballenMesh.mat = [new THREE.MeshStandardMaterial({ color: 0xd2b25e, roughness: 1 }), new THREE.MeshStandardMaterial({ color: 0xc19d48, roughness: 1 })];
  }
  const m = new THREE.Mesh(ballenMesh.geo, [ballenMesh.mat[0], ballenMesh.mat[1], ballenMesh.mat[1]]);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// Palette mit Futtersäcken (Griffpunkt = Gabelhöhe 0,12 m über dem Boden)
function paletteMesh() {
  const g = new THREE.Group();
  const holz = new THREE.MeshStandardMaterial({ color: 0xb08a5a, roughness: 0.9 });
  const sack = new THREE.MeshStandardMaterial({ color: 0xe9e1c8, roughness: 1 });
  const p = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 1.1), holz); p.position.y = -0.05; g.add(p);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.26, 0.95), sack);
    s.position.set(-0.27 + j * 0.54, 0.16 + i * 0.27, 0);
    s.castShadow = true;
    g.add(s);
  }
  return g;
}

// Baumstamm, 5 m lang, liegt längs (lokal z); Griffpunkt = Mitte
function stammMesh() {
  if (!stammMesh.geo) {
    stammMesh.geo = new THREE.CylinderGeometry(0.3, 0.34, 5, 12);
    stammMesh.geo.rotateX(Math.PI / 2);
    stammMesh.mat = [new THREE.MeshStandardMaterial({ color: 0x6b4a32, roughness: 1 }), new THREE.MeshStandardMaterial({ color: 0xd9b98a, roughness: 1 })];
  }
  const m = new THREE.Mesh(stammMesh.geo, [stammMesh.mat[0], stammMesh.mat[1], stammMesh.mat[1]]);
  m.castShadow = m.receiveShadow = true;
  return m;
}

export const LADUNG = {
  ballen: { mesh: ballenMesh, griffY: 0.75, werkzeug: 'gabel', anhaenger: ['wagen', 'kipper'], r: 0.9, quer: false },
  palette: { mesh: paletteMesh, griffY: 0.12, werkzeug: 'palettengabel', anhaenger: ['wagen'], r: 0.8, quer: false },
  stamm: { mesh: stammMesh, griffY: 0.32, werkzeug: 'holzgreifer', anhaenger: ['langholz'], r: 1.0, quer: true }
};

export class Stueckgut {
  // art: Schlüssel in LADUNG; plaetze: [[x, z, drehung]]; zielBereich(x, z) -> bool; zielPunkt: { x, z }
  constructor(szene, hindernisse, art, plaetze, zielBereich, zielPunkt) {
    this.szene = szene;
    this.art = art;
    this.d = LADUNG[art];
    this.zielBereich = zielBereich;
    this.zielPunkt = zielPunkt;
    this.ballen = plaetze.map(([x, z, r]) => {
      const mesh = this.d.mesh();
      szene.add(mesh);
      const hind = { art: 'kreis', x, z, r: this.d.r, ballen: true, ladung: true, aus: true };
      hindernisse.push(hind);
      return { mesh, hind, start: [x, z, r || 0] };
    });
    this.aktiv = false;
    this.reset();
    this.zeige(false);
  }

  // sichtbar/aktiv schalten (nur die laufende Aufgabe hat ihre Ladung in der Welt)
  zeige(an) {
    this.aktiv = an;
    for (const b of this.ballen) {
      b.mesh.visible = an;
      if (!an) b.hind.aus = true;
      else b.hind.aus = b.zustand === 'gehalten' || b.zustand === 'anhaenger';
    }
  }

  reset() {
    for (const b of this.ballen) {
      if (b.mesh.parent !== this.szene) this.szene.add(b.mesh);
      const [x, z, r] = b.start;
      b.mesh.position.set(x, hoehe(x, z) + this.d.griffY, z);
      b.mesh.rotation.set(0, r, 0);
      b.hind.x = x; b.hind.z = z; b.hind.aus = !this.aktiv;
      b.zustand = 'feld';      // feld | gehalten | faellt | lager | anhaenger
      b.sperre = false;
      b.platz = null;
      b.fallV = 0; b.vx = 0; b.vz = 0;
      b.fahrt = 0;
    }
    this.traegt = [];        // Stücke auf dem Werkzeug (lange Gabel: bis 2, das erste hinten)
    this.kippSperre = false; // nach dem Loslassen zuerst zurückkippen
    this.sperrPunkt = null;
    this.eingelagert = 0;
    this.verloren = 0;
    this.fertig = false;
    this.fahrtBonus = false;
    this.fahrtNr = 0;
    this.fahrten = {};       // Fahrt -> abgelieferte Stücke
    this.fahrtArt = {};      // Fahrt -> Anhänger
    this.einzeln = 0;        // direkt mit dem Werkzeug abgeliefert
  }

  get gehalten() { return this.traegt[0] || null; }
  get anzahl() { return this.ballen.length; }

  weltPos(b) {
    if (b.zustand === 'anhaenger') return b.mesh.getWorldPosition(tmp);
    return b.mesh.position;
  }

  // Pro Bild: Aufnehmen prüfen, fallende Stücke bewegen. Rückgabe: Ereignisse für Anzeige/Ton
  schritt(dt, lader, spitze, anh) {
    const ereignisse = [];
    if (!this.aktiv) return ereignisse;
    const passt = anh && anh.art && this.d.anhaenger.includes(anh.art) ? anh : null;
    // Aufnehmen (vom Boden oder vom Anhänger): Werkzeug etwa waagrecht, Messpunkt im Stück
    // Nach dem Loslassen erst wieder aufnehmen, wenn das Werkzeug 1,6 m weg ist
    if (this.sperrPunkt && Math.hypot(spitze.x - this.sperrPunkt.x, spitze.z - this.sperrPunkt.z) > 1.6) this.sperrPunkt = null;
    if (this.traegt.length < lader.plaetze && !this.sperrPunkt && lader.werkzeug === this.d.werkzeug && lader.wechsel === 0 && Math.abs(lader.kipp) < 0.5) {
      for (const b of this.ballen) {
        if (b.zustand !== 'feld' && b.zustand !== 'anhaenger') continue;
        const p = this.weltPos(b);
        const d = Math.hypot(spitze.x - p.x, spitze.z - p.z);
        if (b.sperre) { if (d > 1.6) b.sperre = false; continue; }
        if (d < (this.d.quer ? 1.2 : 0.75) && Math.abs(spitze.y - p.y) < 0.45) {
          this.nimm(b, lader);
          ereignisse.push(this.traegt.length > 1 ? 'zwei' : 'aufgenommen');
          break;
        }
      }
    }
    // Loslassen: Werkzeug deutlich nach vorn gekippt -> auf den Anhänger, abgesetzt (unten) oder verloren (oben)
    if (lader.kipp < 0.5) this.kippSperre = false;
    if (this.gehalten && lader.kipp > 0.6 && !this.kippSperre) {
      this.sperrPunkt = { x: spitze.x, z: spitze.z };
      this.kippSperre = true;
      // Ist eines über dem Anhänger, kommen alle dorthin; was keinen Platz mehr hat, bleibt auf der Gabel
      const ort = b => b.mesh.getWorldPosition(new THREE.Vector3()), ueber = passt && this.traegt.some(b => passt.freierPlatz(ort(b)));
      let geladen = 0;
      for (const b of ueber ? [...this.traegt].reverse() : []) { const pl = passt.freierPlatz(ort(b), 5); if (pl) { this.aufladen(b, pl); geladen++; } }
      if (geladen) ereignisse.push('aufgeladen');
      else ereignisse.push(this.loslassen(lader.hub < 0.25 ? 'abgesetzt' : 'verloren'));
    }
    // Der erste Ballen rutscht auf der langen Gabel nach hinten
    if (this.gehalten && this.gehalten.mesh.position.z < 0) this.gehalten.mesh.position.z = Math.min(0, this.gehalten.mesh.position.z + dt * 3);

    // Fallende Stücke (auch beim Abladen vom Anhänger, dann mit Schwung zur Seite oder nach hinten)
    for (const b of this.ballen) {
      if (b.zustand !== 'faellt') continue;
      const p = b.mesh.position;
      const boden = hoehe(p.x, p.z) + this.d.griffY;
      b.fallV += 9.81 * dt;
      p.y -= b.fallV * dt;
      p.x += b.vx * dt;
      p.z += b.vz * dt;
      b.mesh.rotation.x *= 1 - Math.min(1, dt * 4);
      b.mesh.rotation.z *= 1 - Math.min(1, dt * 4);
      if (p.y <= boden) {
        p.y = boden;
        b.vx = b.vz = 0;
        b.mesh.rotation.x = b.mesh.rotation.z = 0;
        b.hind.x = p.x; b.hind.z = p.z; b.hind.aus = false;
        if (this.zielBereich(p.x, p.z)) {
          b.zustand = 'lager';
          this.eingelagert++;
          ereignisse.push('eingelagert');
          if (b.fahrt) {
            this.fahrten[b.fahrt] = (this.fahrten[b.fahrt] || 0) + 1;
            if (this.fahrten[b.fahrt] > 1) ereignisse.push('zusammen');
            if (this.fahrten[b.fahrt] === this.anzahl) { this.fahrtBonus = true; ereignisse.push('fahrtBonus'); }
          } else this.einzeln++;
          if (this.eingelagert === this.anzahl && !this.fertig) { this.fertig = true; ereignisse.push('fertig'); }
        } else b.zustand = 'feld';
        b.fahrt = 0;
      }
    }
    return ereignisse;
  }

  nimm(b, lader) {
    if (b.platz) { b.platz.ballen = null; b.platz = null; }
    b.zustand = 'gehalten';
    b.hind.aus = true;
    const zweiter = this.traegt.length > 0;
    (zweiter ? lader.halterVorn : lader.halter).add(b.mesh);
    b.mesh.position.set(0, 0, !zweiter && lader.plaetze > 1 ? lader.halterVorn.position.z - lader.halter.position.z : 0);
    if (zweiter) this.gehalten.mesh.position.z = 0;
    b.mesh.rotation.set(0, this.d.quer ? Math.PI / 2 : 0, 0);   // Stamm quer vor dem Traktor
    this.traegt.push(b);
  }

  aufladen(b, platz) {
    platz.halter.add(b.mesh);
    b.mesh.position.set(0, 0, 0);
    b.mesh.rotation.set(0, 0, 0);
    b.zustand = 'anhaenger';
    b.platz = platz;
    platz.ballen = b;
    b.sperre = true;
    this.traegt = this.traegt.filter(t => t !== b);
  }

  // Stück aus der Gruppe lösen und frei fallen lassen (Weltlage bleibt erhalten)
  freigeben(b) {
    const pos = new THREE.Vector3(), quat = new THREE.Quaternion();
    b.mesh.getWorldPosition(pos);
    b.mesh.getWorldQuaternion(quat);
    this.szene.add(b.mesh);
    b.mesh.position.copy(pos);
    const e = new THREE.Euler().setFromQuaternion(quat, 'YXZ');
    b.mesh.rotation.set(e.x, e.y, e.z, 'YXZ');
    b.zustand = 'faellt';
    b.fallV = 0; b.vx = 0; b.vz = 0;
    b.sperre = true;
  }

  // art: 'abgesetzt' (unten, sanft) oder 'verloren' (von oben gefallen / beim Anstossen)
  loslassen(art) {
    if (!this.gehalten) return null;
    for (const b of this.traegt) { this.freigeben(b); if (art === 'verloren') this.verloren++; }
    this.traegt = [];
    return art;
  }

  // Abladen vom Anhänger: Wagen/Langholz -> zur Seite, Kipper -> hinten heraus. Rückgabe: Anzahl
  ablade(anh) {
    this.fahrtNr++;
    this.fahrtArt[this.fahrtNr] = anh.art;
    let n = 0;
    const [rx, rz] = anh.rechts(), [hx, hz] = anh.hinten();
    for (const pl of anh.plaetze) {
      const b = pl.ballen;
      if (!b || !this.ballen.includes(b)) continue;
      const seite = Math.sign(pl.halter.position.x) || (n % 2 ? 1 : -1);
      this.freigeben(b);
      if (anh.art === 'kipper') { b.vx = hx * 2.6 + rx * seite * 0.4; b.vz = hz * 2.6 + rz * seite * 0.4; }
      else { b.vx = rx * seite * 2.4; b.vz = rz * seite * 2.4; b.fallV = -1.5; }
      b.fahrt = this.fahrtNr;
      b.platz = null;
      pl.ballen = null;
      n++;
    }
    return n;
  }

  // Ziel für den Richtungspfeil
  ziel(x, z, anh, plaetze = 1) {
    if (this.fertig) return null;
    const ablage = this.zielPunkt;
    const passt = anh && anh.art && this.d.anhaenger.includes(anh.art);
    const abgestellt = passt && !anh.angekuppelt;
    const feld = this.ballen.filter(b => b.zustand === 'feld' && !this.zielBereich(b.mesh.position.x, b.mesh.position.z));
    const nochEiner = this.traegt.length < plaetze && feld.length > 0;   // lange Gabel: zuerst den zweiten Ballen holen
    if (this.gehalten && !nochEiner) {
      if (abgestellt && anh.freiePlaetze > 0) return anh.mitte();
      return ablage;
    }
    const geladen = passt ? anh.plaetze.filter(p => p.ballen && this.ballen.includes(p.ballen)).length : 0;
    if (passt && !this.gehalten && geladen > 0 && (anh.freiePlaetze === 0 || feld.length === 0)) return abgestellt ? anh.auge() : ablage;
    let best = null, bd = Infinity;
    for (const b of feld) {
      const d = Math.hypot(b.mesh.position.x - x, b.mesh.position.z - z);
      if (d < bd) { bd = d; best = { x: b.mesh.position.x, z: b.mesh.position.z }; }
    }
    return best;
  }
}

export function imLager(x, z) {
  const l = SCHEUNE_LAGER;
  return x > l.x0 && x < l.x1 && z > l.z0 && z < l.z1;
}
