// v2.0 Motorblock und Front (Nutzerwunsch 22.12.2026): je grösser der Traktor, desto beeindruckender. Der erste bleibt schlicht.
// Alle Teile liegen unter und vor der Haube, damit die Malflächen frei bleiben. Rumpf-Koordinaten wie in traktor.js, vorne = -z.
import * as THREE from 'three';
import { box } from './form.js';
import { zusammenfassen } from './zusammenfassen.js';

const STIL = {
  feld: { zylinder: 3, r: 0.1, kruemmer: 0, lamellen: 5, lampen: 2 },
  gross: { zylinder: 4, r: 0.11, kruemmer: 0.035, lamellen: 7, lampen: 4 },
  monster: { zylinder: 4, r: 0.14, kruemmer: 0.065, lamellen: 9, lampen: 6, riemen: true, glut: true }
};

function baue(art, lackMat) {
  const st = STIL[art], g = new THREE.Group(), fest = new THREE.Group();
  const block = new THREE.MeshStandardMaterial({ color: 0x8a9199, roughness: 0.5, metalness: 0.25 });
  const schwarz = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.6, metalness: 0.3 });
  const chrom = new THREE.MeshStandardMaterial({ color: 0xe8ecf0, roughness: 0.22, metalness: 0.35, emissive: 0x2c3036 });
  const rot = new THREE.MeshStandardMaterial({ color: 0xc22a1c, roughness: 0.4, metalness: 0.3 });
  const led = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf2f6ff, emissiveIntensity: 1.3 });
  const glut = new THREE.MeshStandardMaterial({ color: 0xff7a2a, emissive: 0xff4a10, emissiveIntensity: 1.4 });
  const teil = (b, h, t, mat, x, y, z) => { const m = box(b, h, t, mat, x, y, z); fest.add(m); return m; };
  const rund = (r, l, mat, x, y, z, rx = 0, rz = 0) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 16), mat);
    m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true; fest.add(m); return m;
  };
  const bogen = (punkte, r) => {
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(punkte.map(p => new THREE.Vector3(...p))), 12, r, 10), chrom);
    m.castShadow = true; fest.add(m);
  };

  // Horn: gebogen, zur Spitze dünner; bleibt innerhalb der Laderarme
  const horn = (s, gr) => {
    const kurve = new THREE.CatmullRomCurve3([[0.26, 1.6, -3.8], [0.4, 1.66, -3.88], [0.5, 1.75, -4.0], [0.5, 1.6 + 0.3 * gr, -4.16], [0.44, 1.6 + 0.4 * gr, -4.26]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z)));
    const geo = new THREE.TubeGeometry(kurve, 20, 0.062, 12), p = geo.attributes.position, v = new THREE.Vector3(), m = new THREE.Vector3();
    for (let i = 0; i <= 20; i++) { kurve.getPointAt(i / 20, m); for (let j = 0; j <= 12; j++) { const n = i * 13 + j; v.fromBufferAttribute(p, n).sub(m).multiplyScalar(1 - 0.92 * (i / 20) ** 1.4).add(m); p.setXYZ(n, v.x, v.y, v.z); } }
    geo.computeVertexNormals();
    const h = new THREE.Mesh(geo, chrom); h.castShadow = true; fest.add(h);
  };

  // Motorblock mit Zylindern und Kühlrippen beidseits unter der Haube
  teil(0.84, 0.3, 1.95, block, 0, 0.95, -2.1);
  teil(0.6, 0.16, 1.5, schwarz, 0, 0.68, -2.25);                    // Ölwanne
  const schritt = 1.85 / st.zylinder;
  for (const s of [-1, 1]) {
    for (let i = 0; i < st.zylinder; i++) {
      const z = -3.0 + schritt * (i + 0.5);
      rund(st.r, 0.16, block, s * 0.45, 0.97, z, 0, Math.PI / 2);
      for (let k = 0; k < 3; k++) rund(st.r + 0.025, 0.014, chrom, s * (0.43 + k * 0.045), 0.97, z, 0, Math.PI / 2);
      if (st.kruemmer) bogen([[s * 0.5, 0.97, z], [s * 0.6, 0.94, z + 0.05], [s * 0.6, 0.8, z + 0.14], [s * 0.56, 0.72, z + 0.26]], st.kruemmer);
    }
    if (st.kruemmer) {
      // Sammelrohr mit Endtopf, beim Monstertraktor offen zur Seite
      rund(st.kruemmer * 1.5, 1.75, chrom, s * 0.56, 0.72, -2.05, Math.PI / 2);
      rund(st.kruemmer * 2.1, 0.5, st.glut ? chrom : schwarz, s * 0.56, 0.72, -1.3, Math.PI / 2);
      if (st.glut) rund(st.kruemmer * 1.6, 0.02, glut, s * 0.56, 0.72, -1.045, Math.PI / 2);
      teil(0.1, 0.09, 1.85, rot, s * 0.45, 1.13, -2.08);            // Ventildeckel
    }
  }
  if (st.riemen) {
    // Riemenscheiben mit Keilriemen vorne am Block
    for (const [x, y, r] of [[0, 0.86, 0.13], [-0.26, 1.02, 0.08], [0.26, 1.02, 0.08]]) { rund(r, 0.07, chrom, x, y, -3.18, Math.PI / 2); rund(r * 0.5, 0.09, rot, x, y, -3.18, Math.PI / 2); }
    for (const s of [-1, 1]) { const b = teil(0.36, 0.025, 0.05, schwarz, s * 0.17, 0.86, -3.18); b.rotation.z = -s * 0.5; }
  }

  // Front: Maske in Lackfarbe, Chromrahmen, Kühlergrill mit Lamellen, Lampen
  const tief = st.lampen > 2 ? 0.3 : 0.22, z0 = -3.7 - tief / 2, zv = z0 - tief / 2;
  const breit = 0.94 + st.lamellen * 0.012, unten = 1.12 - st.lamellen * 0.02;
  teil(breit, 0.12, tief, lackMat, 0, 1.55, z0);
  teil(breit, 0.1, tief, lackMat, 0, unten, z0);
  for (const s of [-1, 1]) teil(0.12, 1.55 - unten, tief, lackMat, s * (breit / 2 - 0.06), (1.55 + unten) / 2, z0);
  const h = 1.45 - unten, gb = breit - 0.26;
  teil(gb, h, 0.03, st.glut ? glut : schwarz, 0, (1.5 + unten) / 2, zv + 0.09);
  for (let i = 0; i < st.lamellen; i++) teil(gb, h / st.lamellen * 0.45, 0.05, i % 2 || st.lamellen < 6 ? chrom : schwarz, 0, unten + 0.07 + h * (i + 0.5) / st.lamellen, zv + 0.04);
  teil(0.05, h, 0.06, chrom, 0, (1.5 + unten) / 2, zv + 0.03);
  // Blick wie ein Bulle: schräge Scheinwerfer unter kräftigen Brauen, Nüstern, ab dem dritten Traktor Hörner (kein Logo)
  for (const s of [-1, 1]) {
    teil(0.24, 0.075, 0.04, led, s * (breit / 2 - 0.15), 1.43, zv - 0.012).rotation.z = s * 0.42;
    teil(0.34, 0.075, 0.14, lackMat, s * (breit / 2 - 0.16), 1.52, zv - 0.03).rotation.z = s * 0.42;
    const ny = unten + 0.1, nx = 0.15;
    rund(0.075, 0.06, chrom, s * nx, ny, zv + 0.0, Math.PI / 2);
    rund(0.055, 0.07, st.glut ? glut : schwarz, s * nx, ny, zv - 0.005, Math.PI / 2);
    if (st.lampen > 2) horn(s, st.glut ? 1.25 : 1);
  }
  if (st.lampen > 2) {
    // Rammschutz mit Zusatzscheinwerfern
    rund(0.035, breit + 0.12, chrom, 0, 1.0, zv - 0.07, 0, Math.PI / 2);
    rund(0.035, breit + 0.12, chrom, 0, 0.82, zv - 0.07, 0, Math.PI / 2);
    for (const s of [-1, 1]) { rund(0.035, 0.34, chrom, s * 0.34, 0.88, zv - 0.07); teil(0.08, 0.08, 0.3, schwarz, s * 0.3, 0.86, z0 + 0.06); }
    const n = st.lampen - 2;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * (0.9 / n);
      rund(0.075, 0.07, schwarz, x, 0.91, zv - 0.075, Math.PI / 2);
      rund(0.06, 0.075, led, x, 0.91, zv - 0.077, Math.PI / 2);
    }
  }
  zusammenfassen(g, [fest], true);
  g.traverse(o => { if (o.isMesh) { o.receiveShadow = true; if ([led, glut, rot].includes(o.material)) o.castShadow = false; } });
  return g;
}

export class Motorraum {
  constructor(rumpf, lackMat) { this.rumpf = rumpf; this.lackMat = lackMat; this.arten = {}; }
  setze(art) {
    for (const g of Object.values(this.arten)) g.visible = false;
    if (!STIL[art]) return;
    if (!this.arten[art]) { this.arten[art] = baue(art, this.lackMat); this.rumpf.add(this.arten[art]); }
    this.arten[art].visible = true;
  }
}
