// v2.0 Innenraum der grösseren Traktoren (Nutzerwunsch 22.12.2026): breites Armaturenbrett und Seitenverkleidung, dahinter
// sind die Kotflügel nicht mehr zu sehen; je grösser der Traktor, desto wuchtiger. Der erste Traktor bleibt innen, wie er ist.
// Nur für die Fahrerkamera sichtbar (eigene Ebene). Masse in Rumpf-Koordinaten wie in traktor.js, vorne = -z.
import * as THREE from 'three';
import { box } from './form.js';
import { zusammenfassen } from './zusammenfassen.js';

const EBENE_KABINE = 1;
const STIL = {
  feld: { polster: 0x6f675c, schale: 0x2b2e32, licht: 0x7ee08a, bilder: 1 },
  gross: { polster: 0x3c4047, schale: 0x1d2024, licht: 0x4db4ff, bilder: 2 },
  monster: { polster: 0x1b1c20, schale: 0x0f1012, licht: 0xff4a2e, bilder: 3 }
};

function bildschirm(b, h) {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = Math.round(256 * h / b);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(b, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  return { canvas, c: canvas.getContext('2d'), tex, mesh };
}

function baue(art) {
  const st = STIL[art], stufe = st.bilder, g = new THREE.Group(), fest = new THREE.Group();
  const polster = new THREE.MeshStandardMaterial({ color: st.polster, roughness: 0.85 });
  const schale = new THREE.MeshStandardMaterial({ color: st.schale, roughness: 0.45, metalness: 0.25 });
  const chrom = new THREE.MeshStandardMaterial({ color: 0xc9ced4, roughness: 0.25, metalness: 0.8 });
  const licht = new THREE.MeshBasicMaterial({ color: st.licht, toneMapped: false });
  const teil = (b, h, t, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = box(b, h, t, mat, x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = false; fest.add(m); return m; };
  const rund = (r, l, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 20), mat); m.position.set(x, y, z); m.rotation.x = rx; fest.add(m); return m; };

  // Armaturenbrett über die ganze Breite, Oberseite zum Fahrer geneigt
  teil(1.64, 0.34, 0.3, schale, 0, 1.6, -0.97);
  teil(1.66, 0.09, 0.36, polster, 0, 1.8, -0.95, 0.16);
  // Seitenverkleidung mit Armauflage: verdeckt die Kotflügel
  for (const s of [-1, 1]) {
    teil(0.1, 0.76, 2.0, schale, s * 0.68, 1.72, -0.12);
    teil(0.2, 0.1, 2.0, polster, s * 0.73, 2.1, -0.12);
    teil(0.012, 0.025, 1.7, stufe > 1 ? licht : chrom, s * 0.625, 1.99, -0.15);
    // Lüftungsdüsen
    for (let i = 0; i < 4; i++) teil(0.16, 0.012, 0.02, chrom, s * 0.42, 1.66 + i * 0.03, -0.81);
  }
  // Bedienkonsole rechts mit Joystick und Tasten
  teil(0.26, 0.12, 0.62, polster, 0.56, 1.92, -0.16, 0.1);
  rund(0.02, 0.16, chrom, 0.52, 2.04, -0.36);
  rund(0.035, 0.1, schale, 0.52, 2.13, -0.36);
  for (let i = 0; i < 6; i++) teil(0.035, 0.02, 0.035, i === 0 ? licht : chrom, 0.6 + (i % 2) * 0.055, 1.995, -0.4 + Math.floor(i / 2) * 0.06);

  const bilder = [];
  const schirm = (b, h, x, y, z, ry) => {
    const s = bildschirm(b, h), halter = new THREE.Group();
    const rahmen = box(b + 0.035, h + 0.035, 0.03, schale, 0, 0, -0.02);
    rahmen.castShadow = false;
    halter.add(rahmen, s.mesh);
    halter.position.set(x, y, z);
    halter.rotation.set(-0.3, ry, 0, 'YXZ');
    g.add(halter);
    bilder.push(s);
  };
  schirm(0.3, 0.19, 0.45, 2.0, -0.88, -0.45);
  if (stufe >= 2) {
    schirm(0.3, 0.19, -0.45, 2.0, -0.88, 0.45);
    teil(1.5, 0.014, 0.014, licht, 0, 1.765, -0.785);              // Lichtleiste
    for (const x of [-0.5, 0.5]) teil(0.36, 0.05, 0.5, polster, x, 3.11, -0.7);   // Dachkonsole
  }
  if (stufe >= 3) {
    schirm(0.2, 0.12, 0.6, 2.75, -1.0, -0.4);                       // Zusatzbild an der Säule
    // Überrollrohre und Kippschalter-Reihe unter dem Dach, Hutzen mit Rundinstrumenten
    for (const s of [-1, 1]) { teil(0.08, 1.3, 0.08, schale, s * 0.76, 2.55, -1.0); teil(0.012, 1.1, 0.012, licht, s * 0.735, 2.55, -0.955); }
    teil(1.1, 0.1, 0.16, schale, 0, 3.08, -0.92);
    for (let i = 0; i < 9; i++) { rund(0.014, 0.07, chrom, -0.44 + i * 0.11, 3.02, -0.84, 0.6); teil(0.03, 0.012, 0.012, licht, -0.44 + i * 0.11, 3.065, -0.835); }
    for (const x of [-0.27, 0.27]) {
      rund(0.085, 0.09, chrom, x, 1.9, -0.86, 1.2);
      rund(0.074, 0.095, schale, x, 1.9, -0.86, 1.2);
      teil(0.012, 0.09, 0.01, licht, x + 0.015, 1.92, -0.81, -0.37, 0, -0.6);
    }
    rund(0.05, 0.03, licht, 0.36, 1.86, -0.8, 0.5);                 // Startknopf
  }
  zusammenfassen(g, [fest], true);
  g.traverse(o => { if (o.isMesh) { o.layers.set(EBENE_KABINE); o.castShadow = false; } });
  g.visible = false;
  return { gruppe: g, bilder, licht: '#' + st.licht.toString(16).padStart(6, '0') };
}

export class Cockpit {
  constructor(rumpf) { this.rumpf = rumpf; this.arten = {}; this.jetzt = null; this.uhr = 0; }

  // Innenraum erst bauen, wenn er gebraucht wird
  setze(art) {
    if (this.jetzt) this.jetzt.gruppe.visible = false;
    this.jetzt = null;
    if (!STIL[art]) return;
    if (!this.arten[art]) { this.arten[art] = baue(art); this.rumpf.add(this.arten[art].gruppe); }
    this.jetzt = this.arten[art];
    this.jetzt.gruppe.visible = true;
    this.uhr = 0;
  }

  // Bildschirme fünfmal je Sekunde: rechts Tempo, links Drehzahl und Tank, oben Hubhöhe
  schritt(dt, w) {
    if (!this.jetzt || (this.uhr -= dt) > 0) return;
    this.uhr = 0.2;
    const { bilder, licht } = this.jetzt;
    bilder.forEach(({ canvas, c, tex }, i) => {
      const W = canvas.width, H = canvas.height;
      c.fillStyle = '#0b1016'; c.fillRect(0, 0, W, H);
      c.textBaseline = 'middle';
      const balken = (y, anteil, farbe) => { c.fillStyle = '#2a323b'; c.fillRect(20, y, W - 40, 16); c.fillStyle = farbe; c.fillRect(20, y, (W - 40) * Math.max(0, Math.min(1, anteil)), 16); };
      if (i === 0) {
        c.textAlign = 'center'; c.fillStyle = '#f3f0e8'; c.font = '700 84px Barlow, system-ui, sans-serif'; c.fillText(String(w.kmh), W / 2, H * 0.4);
        c.fillStyle = licht; c.font = '600 24px Barlow, system-ui, sans-serif'; c.fillText('km/h', W / 2, H * 0.7);
        balken(H - 26, w.kmh / Math.max(1, w.max), licht);
      } else if (i === 1) {
        c.textAlign = 'left'; c.fillStyle = '#f3f0e8'; c.font = '600 26px Barlow, system-ui, sans-serif';
        c.fillText('Drehzahl', 20, H * 0.18); balken(H * 0.3, w.dreh, licht);
        c.fillStyle = '#f3f0e8'; c.fillText('Diesel', 20, H * 0.62); balken(H * 0.74, w.tank, w.tank < 0.1 ? '#e5483b' : '#e0a800');
      } else {
        c.textAlign = 'center'; c.fillStyle = '#f3f0e8'; c.font = '600 34px Barlow, system-ui, sans-serif'; c.fillText('Lader', W / 2, H * 0.3); balken(H * 0.6, w.hub, licht);
      }
      tex.needsUpdate = true;
    });
  }
}
