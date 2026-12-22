// v2.0 Verstecke (PLAN 22.12.2026 „v2.0 Easter Eggs“): 10 Verstecke, zusammen 300 Münzen, einmal je Profil.
// art: 'fuss' = zu Fuss herangehen, 'hoch' = mit dem Traktor hinfahren, 'schaufel' = mit der Schaufel graben, 'sprung' = weit springen
import * as THREE from 'three';
import { zusammenfassen } from './zusammenfassen.js';

export const VERSTECKE = {
  scheune: { x: -45, z: -12, art: 'fuss', muenzen: 20 },
  muehle: { x: 40, z: -200, art: 'fuss', muenzen: 20 },
  weiler: { x: -146, z: -87, art: 'fuss', muenzen: 30 },
  teich: { x: -146.5, z: -40, art: 'fuss', muenzen: 30 },
  silo: { x: 117, z: 206, art: 'fuss', muenzen: 30 },
  wald: { x: 252, z: -128, art: 'fuss', muenzen: 30 },
  weide: { x: -258, z: 126, art: 'fuss', muenzen: 30 },
  huegel: { x: 182, z: 76, art: 'hoch', muenzen: 30 },
  sand: { x: -244, z: -78, art: 'schaufel', muenzen: 40 },
  sprung: { art: 'sprung', weite: 12, muenzen: 40 }
};
export const VERSTECK_ANZAHL = Object.keys(VERSTECKE).length;

// Schatzkiste aus einfachen Formen, ein Netz
function kiste() {
  const g = new THREE.Group(), mat = f => new THREE.MeshStandardMaterial({ color: f, roughness: 0.7 });
  const kasten = (b, h, t, f, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(b, h, t), mat(f)); m.position.set(x, y, z); g.add(m); return m; };
  kasten(0.8, 0.4, 0.5, 0x7a4b26, 0, 0.2, 0);
  for (const x of [-0.3, 0.3]) kasten(0.08, 0.42, 0.52, 0xd9a520, x, 0.21, 0);
  kasten(0.8, 0.06, 0.5, 0x8d5a30, 0, 0.62, -0.28).rotation.x = 1.1;
  for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 10), mat(0xffcf33)); m.position.set(-0.28 + (i % 5) * 0.14, 0.42 + (i % 3) * 0.03, -0.1 + (i % 2) * 0.18); m.rotation.set(i * 0.4, 0, i * 0.3); g.add(m); }
  return zusammenfassen(new THREE.Group(), [g])[0];
}

export class Verstecke {
  constructor(szene, hoehe, hindernisse, gefunden) {
    this.gefunden = gefunden;   // stand.verstecke
    this.orte = Object.entries(VERSTECKE).filter(([, v]) => v.x !== undefined).map(([id, v]) => {
      // im Wald stehen die Bäume zufällig: nächste freie Stelle
      let { x, z } = v;
      for (let i = 0; i < 40 && hindernisse.some(o => o.art === 'kreis' && Math.hypot(o.x - x, o.z - z) < o.r + 1.2); i++) { x = v.x + Math.cos(i * 2.4) * (1 + i * 0.3); z = v.z + Math.sin(i * 2.4) * (1 + i * 0.3); }
      return { id, x, z, y: hoehe(x, z), art: v.art };
    });
    const k = kiste();
    k.material.emissive = new THREE.Color(0x5a4210);
    this.kisten = new THREE.InstancedMesh(k.geometry, k.material, this.orte.length);
    this.kisten.frustumCulled = false;
    // verdächtiger Sandhügel mit Fähnchen über der vergrabenen Kiste
    const s = this.orte.find(o => o.id === 'sand'), hg = new THREE.Group();
    const huegel = new THREE.Mesh(new THREE.SphereGeometry(1.3, 14, 8), new THREE.MeshStandardMaterial({ color: 0xc9a968, roughness: 1 })); huegel.scale.y = 0.35; hg.add(huegel);
    const stab = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.5, 6), new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 1 })); stab.position.y = 0.9; stab.rotation.z = 0.2; hg.add(stab);
    const tuch = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.03), new THREE.MeshStandardMaterial({ color: 0xc8452f, roughness: 1 })); tuch.position.set(0.1, 1.45, 0); hg.add(tuch);
    hg.position.set(s.x, s.y, s.z);
    const gz = new THREE.Group(); zusammenfassen(gz, [hg]); this.huegel = gz;
    szene.add(this.kisten, this.huegel);
    this.zeige();
  }
  zeige() {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), g = new THREE.Vector3(), oben = new THREE.Vector3(0, 1, 0);
    this.orte.forEach((o, i) => {
      const an = !this.gefunden[o.id] && o.art !== 'schaufel';
      this.kisten.setMatrixAt(i, m.compose(p.set(o.x, o.y, o.z), q.setFromAxisAngle(oben, i * 1.3), g.setScalar(an ? 1 : 0)));
    });
    this.kisten.instanceMatrix.needsUpdate = true;
    this.huegel.visible = !this.gefunden.sand;
  }
  get anzahl() { return Object.keys(VERSTECKE).filter(id => this.gefunden[id]).length; }
  // l: { fuss: {x, z} oder null, fz, spitze, schaufelUnten, sprung (Weite im Funpark oder 0) }; Rückgabe: gefundenes Versteck oder null
  pruefe(l) {
    if (l.sprung >= VERSTECKE.sprung.weite && !this.gefunden.sprung) return 'sprung';
    for (const o of this.orte) {
      if (this.gefunden[o.id]) continue;
      if (o.art === 'fuss' ? l.fuss && Math.hypot(l.fuss.x - o.x, l.fuss.z - o.z) < 2
        : !l.fuss && (o.art === 'hoch' ? Math.hypot(l.fz.x - o.x, l.fz.z - o.z) < 5 : l.schaufelUnten && Math.hypot(l.spitze.x - o.x, l.spitze.z - o.z) < 1.8)) return o.id;
    }
    return null;
  }
}
