// v2.0 Landschaft (PLAN 22.12.2026 „v2.0 Spielgelände“, „Welt“): Schanzen und Wellen im Südwesten, Berge am Horizont,
// einzelne Bäume in den Wiesen. Nur im Spielgelände ist der Boden uneben; Strassen und Arbeitswege bleiben flach.
import * as THREE from 'three';

export const SPIEL = { x0: -290, x1: -100, z0: 150, z1: 310, tor: { x: -166, z: 150 } };   // Funpark, 190 × 160 m
// Schanzen: Anfang x, Mitte z, Fahrtrichtung (+1 = Osten), Länge, Höhe, Breite (12° bzw. 8°)
export const SCHANZEN = [
  { x: -180, z: 200, r: -1, l: 10, h: 2.1, b: 9 },
  { x: -210, z: 222, r: 1, l: 10, h: 2.1, b: 9 },
  { x: -165, z: 241, r: -1, l: 6, h: 0.85, b: 8 }
];
const WELLEN = { x0: -266, x1: -126, z0: 254, z1: 270, lang: 14, hoch: 0.6 };

// Rennstrecke: Rechteck mit runden Ecken um die Schanzen herum, im Uhrzeigersinn; Kontrollpunkte für die Rundenzeit
export const BAHN = { mx: -195, mz: 230, hx: 82, hz: 65, r: 32, breite: 12, start: { x: -195, z: 295 },
  punkte: [{ x: -277, z: 230 }, { x: -195, z: 165 }, { x: -113, z: 230 }] };
export function aufBahn(x, z) {
  const B = BAHN, qx = Math.abs(x - B.mx) - B.hx + B.r, qz = Math.abs(z - B.mz) - B.hz + B.r;
  const d = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - B.r;
  return Math.abs(d) < B.breite / 2;
}
export const imSpiel = (x, z) => x > SPIEL.x0 && x < SPIEL.x1 && z > SPIEL.z0 && z < SPIEL.z1;
const glatt = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
export function wellen(x, z) {
  const W = WELLEN;
  if (x <= W.x0 || x >= W.x1 || z <= W.z0 || z >= W.z1) return 0;
  return W.hoch * 0.5 * (1 - Math.cos((x - W.x0) / W.lang * Math.PI * 2)) * glatt(Math.min(z - W.z0, W.z1 - z) / 3);
}
export function schanze(x, z) {
  for (const s of SCHANZEN) {
    const u = (x - s.x) * s.r;
    if (u > 0 && u < s.l && Math.abs(z - s.z) < s.b / 2) return s.h * u / s.l;
  }
  return 0;
}
export const spielHoehe = (x, z) => (imSpiel(x, z) ? wellen(x, z) + schanze(x, z) : 0);

// Rennstrecke, farbiger Rand, Fahnen, Reifenstapel und Torbogen: der Funpark ist von weitem als eigene Zone zu sehen
export function bauePark(szene, hoehe, brett) {
  const g = new THREE.Group(), mat = (f, extra) => new THREE.MeshStandardMaterial({ color: f, roughness: 0.85, ...extra });
  const flach = { polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 };
  const farben = [mat(0xe5483b), mat(0xf4f2ea), mat(0xf4d21f), mat(0x2f7ed8)], gummi = mat(0x1a1b1d), stahl = mat(0xc4cacf, { metalness: 0.4 });
  // Mittellinie der Bahn als Punkte [x, z, nach aussen x, z]
  const B = BAHN, linie = [];
  for (const [ex, ez, w0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= 12; i++) {
    const w = (w0 + i / 12) * Math.PI / 2, nx = Math.cos(w), nz = Math.sin(w);
    linie.push([B.mx + ex * (B.hx - B.r) + nx * B.r, B.mz + ez * (B.hz - B.r) + nz * B.r, nx, nz]);
  }
  const punkte = [];
  linie.forEach((a, i) => { const b = linie[(i + 1) % linie.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3)); for (let k = 0; k < n; k++) punkte.push(a.map((v, j) => v + (b[j] - v) * k / n)); });
  const band = (von, bis, material, auf, muster) => {
    const pos = [];
    punkte.forEach((a, i) => {
      if (muster && !muster(i)) return;
      const b = punkte[(i + 1) % punkte.length], p = (q, d) => { const x = q[0] + q[2] * d, z = q[1] + q[3] * d; return [x, hoehe(x, z) + auf, z]; };
      pos.push(...p(a, von), ...p(b, von), ...p(a, bis), ...p(a, bis), ...p(b, von), ...p(b, bis));
    });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
    // Normale nach oben erzwingen
    const n = geo.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
    const m = new THREE.Mesh(geo, material); m.receiveShadow = true; g.add(m);
  };
  const beide = { side: THREE.DoubleSide };
  band(-B.breite / 2, B.breite / 2, mat(0x55585d, { ...flach, ...beide }), 0.06);
  for (const s of [-1, 1]) for (const k of [0, 1]) band(s > 0 ? B.breite / 2 : -B.breite / 2 - 0.9, s > 0 ? B.breite / 2 + 0.9 : -B.breite / 2, mat(k ? 0xf4f2ea : 0xe5483b, { ...flach, ...beide }), 0.07, i => i % 2 === k);
  const platte = (b, t, m, x, z, auf = 0.09) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(b, t), m); p.rotation.x = -Math.PI / 2; p.position.set(x, hoehe(x, z) + auf, z); p.receiveShadow = true; g.add(p); };
  // Start und Ziel: Schachbrett
  const hell = mat(0xf4f2ea, flach), schwarz = mat(0x1b1c1e, flach);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 8; j++) platte(1.5, 1.5, (i + j) % 2 ? hell : schwarz, B.start.x - 0.75 + i * 1.5, B.start.z - 5.25 + j * 1.5);
  // Rand: Farbstreifen am Boden, alle 14 m eine Fahne
  const S = SPIEL, rand = [];
  for (let x = S.x0; x < S.x1; x += 14) rand.push([x + 7, S.z0, 1], [x + 7, S.z1, 1]);
  for (let z = S.z0; z < S.z1; z += 14) rand.push([S.x0, z + 7, 0], [S.x1, z + 7, 0]);
  rand.forEach(([x, z, quer], i) => {
    if (z === S.z0 && Math.abs(x - S.tor.x) < 15) return;
    const f = farben[i % 4];
    platte(quer ? 13.6 : 1.2, quer ? 1.2 : 11, mat(f.color, flach), x, z);
    const y = hoehe(x, z), p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 5.5, 6), stahl); p.position.set(x, y + 2.75, z); g.add(p);
    const t = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.0, 0.05), f); t.position.set(x + 0.9, y + 4.9, z); g.add(t);
  });
  // Reifenstapel innen an den Kurven
  for (const [ex, ez] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) for (let i = 0; i < 4; i++) {
    const w = (0.12 + i * 0.25) * Math.PI / 2, r = B.r - B.breite / 2 - 2.2, x = B.mx + ex * (B.hx - B.r + Math.cos(w) * r), z = B.mz + ez * (B.hz - B.r + Math.sin(w) * r), y = hoehe(x, z);
    for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.36, 14), k === 1 ? farben[1] : k ? farben[0] : gummi); m.position.set(x, y + 0.2 + k * 0.38, z); m.castShadow = true; g.add(m); }
  }
  // Torbogen am Ende der Weststrasse (Durchfahrt 12 m breit, 6,4 m hoch)
  const T0 = S.tor, y = hoehe(T0.x, T0.z);
  for (const e of [-1, 1]) for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1, 0.9), farben[i % 2]); m.position.set(T0.x + e * 6.6, y + 0.5 + i, T0.z); m.castShadow = true; g.add(m); }
  const balken = new THREE.Mesh(new THREE.BoxGeometry(14.1, 2.2, 0.7), farben[2]); balken.position.set(T0.x, y + 7.6, T0.z); balken.castShadow = true; g.add(balken);
  const t = brett('Funpark', '#f4d21f', 5.4, 2.0); t.scale.z = 4.6; t.position.set(T0.x, y + 7.6, T0.z); g.add(t);
  szene.add(g);
  return [-1, 1].map(e => ({ art: 'kreis', x: T0.x + e * 6.6, z: T0.z, r: 0.6 }));
}

// Schanzen als Keile aus Holz mit Streifen, Fahnen daneben
export function baueSchanzen(szene, hoehe) {
  const g = new THREE.Group(), mat = (f, m = 0) => new THREE.MeshStandardMaterial({ color: f, roughness: 0.8, metalness: m });
  const holz = mat(0xb5854f), rot = mat(0xe5483b), weiss = mat(0xf4f2ea), stahl = mat(0xc4cacf, 0.4);
  const keil = (s, b, dz, auf, m) => {
    const f = new THREE.Shape(); f.moveTo(0, -0.3); f.lineTo(s.l, -0.3); f.lineTo(s.l, s.h + auf); f.lineTo(0, auf); f.closePath();
    const geo = new THREE.ExtrudeGeometry(f, { depth: b, bevelEnabled: false }); geo.translate(0, 0, -b / 2);
    const k = new THREE.Mesh(geo, m);
    if (s.r < 0) k.rotation.y = Math.PI;
    k.position.set(s.x, hoehe(s.x - s.r, s.z), s.z + dz); k.castShadow = k.receiveShadow = true;
    g.add(k);
  };
  for (const s of SCHANZEN) {
    keil(s, s.b, 0, 0.01, holz);
    for (const e of [-1, 1]) for (let i = 0; i < 2; i++) keil(s, 0.35, e * (s.b / 2 - 0.2 - i * 0.35), 0.03, i ? weiss : rot);
    for (const e of [-1, 1]) {
      const x = s.x + s.r * s.l, z = s.z + e * (s.b / 2 + 0.6), y = hoehe(s.x - s.r, s.z);
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 5, 6), stahl); p.position.set(x, y + 2.5, z); g.add(p);
      const t = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.8, 0.04), e > 0 ? rot : weiss); t.position.set(x + 0.7, y + 4.5, z); g.add(t);
    }
  }
  szene.add(g);
}

// Berge: ein Ring aus Dreiecken mit Schneekuppen, ohne Nebel gezeichnet; unten in der Nebelfarbe, damit sie aus dem Dunst wachsen
export function baueBerge(szene) {
  let s = 11; const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  const pos = [], far = [], dunst = new THREE.Color(0xc9d9e4), fels = new THREE.Color(0x7f95a6), dunkel = new THREE.Color(0x6b8294), schnee = new THREE.Color(0xf7fbff), wald = new THREE.Color(0x9ab3ae);
  const ecke = (p, c) => { pos.push(...p); far.push(c.r, c.g, c.b); };
  for (const [radius, n, hMin, hMax, hell] of [[1500, 26, 210, 430, 0.35], [1150, 34, 90, 210, 0.15]]) {
    for (let i = 0; i < n; i++) {
      const w = (i + rnd() * 0.6) / n * Math.PI * 2, h = hMin + rnd() * (hMax - hMin), b = (1.1 + rnd() * 0.7) * radius * Math.PI * 2 / n;
      const mx = Math.cos(w) * radius, mz = Math.sin(w) * radius, tx = -Math.sin(w), tz = Math.cos(w), ix = -Math.cos(w), iz = -Math.sin(w);
      const punkt = (q, y, vor) => [mx + tx * q * b + ix * vor, y, mz + tz * q * b + iz * vor];
      const spitze = punkt((rnd() - 0.5) * 0.15, h, 0), grat = punkt((rnd() - 0.5) * 0.1, -30, b * 0.35), l = punkt(-0.62, -30, 0), r = punkt(0.62, -30, 0);
      const c = (f, y) => new THREE.Color().copy(f).lerp(dunst, Math.min(1, hell + (1 - glatt(y / 130)) * 0.9));
      const zwischen = (a, q, t) => a.map((v, k) => v + (q[k] - v) * t);
      const oben = h > 230 ? 0.3 : 0, seite = (u, f) => {
        // Schneekuppe, darunter Fels, unten Wald im Dunst
        const a1 = zwischen(spitze, grat, oben), b1 = zwischen(spitze, u, oben), a2 = zwischen(spitze, grat, 0.62), b2 = zwischen(spitze, u, 0.62);
        if (oben) for (const [p, k] of [[spitze, schnee], [a1, schnee], [b1, schnee]]) ecke(p, c(k, h));
        for (const p of [a1, a2, b1, b1, a2, b2]) ecke(p, c(f, p[1]));
        for (const p of [a2, grat, b2, b2, grat, u]) ecke(p, c(wald, p[1]));
      };
      seite(l, fels); seite(r, dunkel);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(far, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
  m.matrixAutoUpdate = false; m.userData.einzeln = true;
  szene.add(m);
  return m;
}

// Einzelne Bäume in den Wiesen: nur in Zonen ohne Wege und Arbeitsflächen; frei(x, z) prüft zusätzlich
const ZONEN = [[132, 150, -145, -15, 5], [-60, 145, 136, 150, 8], [-70, -50, -145, -50, 5], [-70, -52, 85, 145, 3], [-152, -110, 20, 138, 10], [-290, -262, -230, -150, 4],
  [-250, -180, -230, -160, 5], [-150, 20, -232, -205, 7], [130, 290, 180, 312, 18], [215, 290, -20, 170, 10], [-75, 55, 190, 312, 14], [-290, -272, -60, 30, 3]];
export function wiesenBaeume(rnd, frei) {
  const liste = [];
  for (const [x0, x1, z0, z1, n] of ZONEN) for (let i = 0, k = 0; i < n && k < n * 6; k++) {
    const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0);
    if (!frei(x, z) || liste.some(b => Math.hypot(b[0] - x, b[1] - z) < 9)) continue;
    liste.push([x, z]); i++;
  }
  return liste;
}
