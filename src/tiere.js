// v1.0 Kühe (PLAN Entscheidungen 16.12.2026 „v1.0 Aufgaben“: Kühe laufen selbst über die Rampe)
// Einfache Formen, gefleckt; laufen auf Wegpunkten, keine Unfälle (Kinderschutz T-O6).
import * as THREE from 'three';
import { hoehe } from './welt.js';

function fellTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#1e1d1c';
  let s = 11;
  const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(r() * 128, r() * 128, 10 + r() * 18, 8 + r() * 14, r() * 3, 0, Math.PI * 2); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function kuhMesh() {
  if (!kuhMesh.mat) {
    kuhMesh.mat = new THREE.MeshStandardMaterial({ map: fellTextur(), roughness: 0.9 });
    kuhMesh.dunkel = new THREE.MeshStandardMaterial({ color: 0x2a2624, roughness: 0.9 });
    kuhMesh.rosa = new THREE.MeshStandardMaterial({ color: 0xe8b4a8, roughness: 0.8 });
  }
  const g = new THREE.Group();
  const rumpf = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.7, 1.6), kuhMesh.mat); rumpf.position.y = 1.05; rumpf.castShadow = true; g.add(rumpf);
  const kopf = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.45, 0.55), kuhMesh.mat); kopf.position.set(0, 1.3, -0.98); g.add(kopf);
  const maul = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.16), kuhMesh.rosa); maul.position.set(0, 1.18, -1.3); g.add(maul);
  for (const s of [-1, 1]) {
    const ohr = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.12), kuhMesh.dunkel); ohr.position.set(s * 0.28, 1.45, -0.9); g.add(ohr);
  }
  g.userData.beine = [];
  for (const [x, z] of [[-0.25, -0.6], [0.25, -0.6], [-0.25, 0.6], [0.25, 0.6]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.72, 0.15), kuhMesh.dunkel);
    b.geometry.translate(0, -0.36, 0);
    b.position.set(x, 0.72, z);
    g.add(b);
    g.userData.beine.push(b);
  }
  return g;
}

// Eine Kuh läuft eine Liste von Weltpunkten ab (oder steht). Im Anhänger hängt sie am Anhänger-Aufbau.
export class Kuh {
  constructor(szene) {
    this.mesh = kuhMesh();
    szene.add(this.mesh);
    this.szene = szene;
    this.weg = [];
    this.tempo = 1.3;
    this.takt = Math.random() * 6;
    this.grasen = Math.random() * 4;
  }
  setze(x, z, r) {
    if (this.mesh.parent !== this.szene) this.szene.add(this.mesh);
    this.mesh.position.set(x, hoehe(x, z), z);
    this.mesh.rotation.set(0, r, 0);
    this.weg = [];
  }
  laufe(punkte) { this.weg = punkte.slice(); }
  get laeuft() { return this.weg.length > 0; }
  schritt(dt, bereich) {
    const m = this.mesh;
    if (m.parent !== this.szene) return;
    if (this.weg.length) {
      const z = this.weg[0];
      const dx = z.x - m.position.x, dz = z.z - m.position.z, d = Math.hypot(dx, dz);
      if (d < 0.15) { this.weg.shift(); return; }
      const s = Math.min(d, this.tempo * dt);
      m.position.x += dx / d * s; m.position.z += dz / d * s;
      m.position.y = z.y !== undefined ? z.y : hoehe(m.position.x, m.position.z);
      m.rotation.y = Math.atan2(-dx, -dz);
      this.takt += dt * 8;
    } else if (bereich) {
      // gemütlich auf der Weide umherschlendern
      this.grasen -= dt;
      if (this.grasen < 0) {
        this.grasen = 4 + Math.random() * 6;
        const x = Math.max(bereich.x0 + 4, Math.min(bereich.x1 - 4, m.position.x + (Math.random() - 0.5) * 10));
        const z = Math.max(bereich.z0 + 4, Math.min(bereich.z1 - 4, m.position.z + (Math.random() - 0.5) * 10));
        this.weg = [{ x, z }];
        this.tempo = 0.6;
      }
    }
    const b = m.userData.beine, w = this.weg.length ? Math.sin(this.takt) * 0.35 : 0;
    b[0].rotation.x = b[3].rotation.x = w; b[1].rotation.x = b[2].rotation.x = -w;
  }
}
