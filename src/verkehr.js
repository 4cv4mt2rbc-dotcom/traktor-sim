// v2.0 Verkehr (PLAN 22.12.2026 „v2.0 Verkehr“): 2 Autos und 1 Traktor fahren rechts auf der Ringstrasse, je Fahrtrichtung ein
// fester Rundweg. Sie halten vor dem Spieler, seinem Anhänger, Ladung und einander; wer lange festsitzt, wird ausser Sicht neu eingesetzt.
import * as THREE from 'three';
import { zusammenfassen } from './zusammenfassen.js';

// Mittellinie der Ringstrasse (welt.js STRASSEN)
const RING = { x0: -80, x1: 160, z0: -160, z1: 160 }, SPUR = 2;
const SICHT = 240, FERN = 120, FEST = 20;   // Meter bzw. Sekunden

// Rundweg als Punkte im Abstand von etwa 1 m: { x, z, r, eng }; r = Fahrtrichtung wie beim Traktor
function rundweg(rechtsherum) {
  const a = rechtsherum ? SPUR : -SPUR, r = rechtsherum ? 5 : 8;   // innen bzw. aussen
  const x0 = RING.x0 + a, x1 = RING.x1 - a, z0 = RING.z0 + a, z1 = RING.z1 - a, p = [];
  const gerade = (ax, az, bx, bz) => { const n = Math.round(Math.hypot(bx - ax, bz - az)); for (let i = 0; i < n; i++) p.push([ax + (bx - ax) * i / n, az + (bz - az) * i / n, false]); };
  const bogen = (mx, mz, w0) => { const n = Math.round(r * Math.PI / 2); for (let i = 0; i < n; i++) { const w = w0 + i / n * Math.PI / 2; p.push([mx + Math.cos(w) * r, mz + Math.sin(w) * r, true]); } };
  gerade(x0 + r, z0, x1 - r, z0); bogen(x1 - r, z0 + r, -Math.PI / 2);
  gerade(x1, z0 + r, x1, z1 - r); bogen(x1 - r, z1 - r, 0);
  gerade(x1 - r, z1, x0 + r, z1); bogen(x0 + r, z1 - r, Math.PI / 2);
  gerade(x0, z1 - r, x0, z0 + r); bogen(x0 + r, z0 + r, Math.PI);
  if (!rechtsherum) p.reverse();
  return p.map(([x, z, eng], i) => { const b = p[(i + 1) % p.length]; return { x, z, eng, r: Math.atan2(-(b[0] - x), -(b[1] - z)) }; });
}

// Modelle aus einfachen Formen, vorne = −z; Scheiben dunkel, ohne Marken
function bauer() {
  const g = new THREE.Group(), mats = {};
  const mat = f => mats[f] || (mats[f] = new THREE.MeshStandardMaterial({ color: f, roughness: 0.65 }));
  const k = (b, h, t, f, x, y, z, rx = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(b, h, t), mat(f)); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; g.add(m); };
  const rad = (r, b, x, z, felge) => { for (const [q, w, f] of [[r, b, 0x1a1b1d], [r * 0.55, b + 0.04, felge]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(q, q, w, 16).rotateZ(Math.PI / 2), mat(f)); m.position.set(x, r, z); m.castShadow = true; g.add(m); } };
  return { g, k, rad, fertig: () => { const z = new THREE.Group(); for (const m of zusammenfassen(z, [g])) m.castShadow = true; return z; } };
}
const GLAS = 0x25323b;
function auto(farbe, kombi) {
  const { k, rad, fertig } = bauer(), l = 4.3;
  k(1.8, 0.5, l, farbe, 0, 0.62, 0); k(1.7, 0.18, l - 0.3, 0x2b3036, 0, 0.36, 0);
  const t = kombi ? 2.7 : 2.0, z = kombi ? 0.6 : 0.35;
  k(1.55, 0.5, t, GLAS, 0, 1.1, z); k(1.5, 0.1, t - 0.25, farbe, 0, 1.4, z);
  k(1.45, 0.08, 0.7, GLAS, 0, 1.1, z - t / 2 - 0.16, -0.8);
  for (const s of [-1, 1]) {
    k(0.1, 0.52, 0.1, farbe, s * 0.76, 1.1, z); k(0.12, 0.14, 0.2, farbe, s * 0.98, 1.0, z - t / 2);
    k(0.36, 0.16, 0.06, 0xfff4cf, s * 0.62, 0.7, -l / 2); k(0.3, 0.16, 0.06, 0xc8261b, s * 0.68, 0.72, l / 2);
    for (const rz of [-1.35, 1.35]) rad(0.34, 0.24, s * 0.82, rz, 0xb9bec4);
  }
  k(1.0, 0.16, 0.05, 0x23262b, 0, 0.62, -l / 2);
  return fertig();
}
function traktor(farbe) {
  const { k, rad, fertig } = bauer();
  k(0.95, 0.75, 1.9, farbe, 0, 1.25, -1.0); k(0.7, 0.3, 3.2, 0x2b3036, 0, 0.8, -0.3); k(0.75, 0.5, 0.06, 0x1a1b1d, 0, 1.25, -1.97);
  k(1.4, 1.15, 1.3, GLAS, 0, 2.05, 0.65); k(1.6, 0.14, 1.6, 0xf3efe4, 0, 2.7, 0.65); k(1.35, 0.5, 1.3, farbe, 0, 1.3, 0.65);
  for (const s of [-1, 1]) {
    k(0.08, 1.2, 0.08, 0x2b3036, s * 0.7, 2.05, 0); k(0.45, 0.1, 1.3, farbe, s * 0.95, 1.75, 0.75); k(0.2, 0.14, 0.05, 0xfff4cf, s * 0.3, 1.5, -1.97);
    rad(0.78, 0.42, s * 0.95, 0.8, 0xe8c060); rad(0.5, 0.32, s * 0.85, -1.45, 0xe8c060);
  }
  k(0.1, 1.1, 0.1, 0x3a3f45, 0.35, 2.05, -1.2);
  return fertig();
}

export class Verkehr {
  // hoehe(x, z); hindernisse: Liste der Welt (Ladung und Anhänger sind schon darin)
  constructor(szene, hoehe, hindernisse) {
    this.hoehe = hoehe;
    this.im_weg = hindernisse.filter(o => o.ladung || o.anhaenger);
    this.wege = [rundweg(true), rundweg(false)];
    this.fahrzeuge = [
      { mesh: auto(0x3b6ea5, false), weg: 0, s: 300, tempo: 30 / 3.6, halb: 2.2, breit: 1.15 },
      { mesh: traktor(0x8a3f6b), weg: 0, s: 700, tempo: 24 / 3.6, halb: 2.1, breit: 1.25 },
      { mesh: auto(0xe0b23a, true), weg: 1, s: 500, tempo: 30 / 3.6, halb: 2.2, breit: 1.15 }
    ];
    for (const f of this.fahrzeuge) {
      szene.add(f.mesh);
      f.mesh.rotation.order = 'YXZ';
      f.v = f.tempo; f.wartet = 0;
      f.hind = [-1, 1].map(() => ({ art: 'kreis', x: 0, z: 0, r: f.breit, verkehr: true, aus: true }));
      hindernisse.push(...f.hind);
    }
    this.an = false;
    this.stelle();
  }
  punkt(f, s) { const w = this.wege[f.weg], n = w.length; return w[((Math.round(s) % n) + n) % n]; }
  ort(f, s) {   // zwischen zwei Punkten, damit nichts ruckelt
    const i = Math.floor(s), t = s - i, a = this.punkt(f, i), b = this.punkt(f, i + 1);
    return [a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t];
  }
  stelle() {
    for (const f of this.fahrzeuge) {
      const [vx, vz] = this.ort(f, f.s + 1.4), [hx, hz] = this.ort(f, f.s - 1.4), yv = this.hoehe(vx, vz), yh = this.hoehe(hx, hz);
      f.x = (vx + hx) / 2; f.z = (vz + hz) / 2;
      f.mesh.position.set(f.x, (yv + yh) / 2 + 0.06, f.z);
      f.mesh.rotation.set(Math.atan2(yv - yh, 2.8), Math.atan2(-(vx - hx), -(vz - hz)), 0);
      f.hind[0].x = vx; f.hind[0].z = vz; f.hind[1].x = hx; f.hind[1].z = hz;
    }
  }
  schalte(an, x, z) {
    if (an === this.an) return;
    this.an = an;
    for (const f of this.fahrzeuge) {
      if (an) this.setzeNeu(f, x, z);
      for (const h of f.hind) h.aus = !an;
      f.mesh.visible = an;
    }
    this.stelle();
  }
  // an eine Stelle weit weg vom Spieler und von den anderen
  setzeNeu(f, x, z) {
    const n = this.wege[f.weg].length;
    for (let i = 0; i < 30; i++) {
      const s = (f.s + i * 53) % n, p = this.punkt(f, s);
      if (Math.hypot(p.x - x, p.z - z) < FERN || this.fahrzeuge.some(o => o !== f && Math.hypot(o.x - p.x, o.z - p.z) < 25) || this.im_weg.some(o => !o.aus && Math.hypot(o.x - p.x, o.z - p.z) < 12)) continue;
      f.s = s; break;
    }
    f.v = 0; f.wartet = 0;
  }
  // freie Strecke vor dem Fahrzeug, höchstens weit m; kreise: [x, z, r] vom Spieler
  frei(f, weit, kreise) {
    for (let d = 0.5; d < weit; d += 1.5) {
      const p = this.punkt(f, f.s + f.halb + d), b = f.breit + 0.1;
      for (const k of kreise) if (Math.hypot(k[0] - p.x, k[1] - p.z) < k[2] + b) return d;
      for (const o of this.im_weg) if (!o.aus && Math.hypot(o.x - p.x, o.z - p.z) < o.r + b) return d;
      for (const o of this.fahrzeuge) if (o !== f) for (const h of o.hind) if (Math.hypot(h.x - p.x, h.z - p.z) < h.r + b) return d;
    }
    return weit;
  }
  schritt(dt, x, z, kreise) {
    if (!this.an) return;
    for (const f of this.fahrzeuge) {
      const ab = Math.hypot(f.x - x, f.z - z);
      const weit = 5 + f.v * f.v / 5, d = this.frei(f, weit, kreise);
      let ziel = [2, 6, 10].some(q => this.punkt(f, f.s + q).eng) ? Math.min(f.tempo, 4.2) : f.tempo;
      if (d < weit) ziel = Math.min(ziel, Math.sqrt(2 * 3 * Math.max(0, d - 2.5)));
      f.v = f.v < ziel ? Math.min(ziel, f.v + 1.8 * dt) : Math.max(ziel, f.v - 6 * dt);
      if (d <= 0.5) f.v = 0;
      f.s = (f.s + f.v * dt) % this.wege[f.weg].length;
      f.wartet = f.v < 0.2 ? f.wartet + dt : 0;
      if (f.wartet > FEST && ab > FERN) this.setzeNeu(f, x, z);
      f.mesh.visible = ab < SICHT;
    }
    this.stelle();
  }
}
