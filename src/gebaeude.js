// v2.0 Gebäude (PLAN 22.12.2026 „v2.0 Werkstatt“, „Tankstelle und Scheune“, „Dekoration“, „Welt“):
// Werkstatt-Halle mit drehendem Rundell, Tankstelle, Scheune, Nachbarhöfe und Weiler. Alles aus einfachen Formen, ohne Marken.
// Durchfahrten passen für den grössten Traktor (3,3 m breit, Auspuff 5,2 m hoch): Tore mindestens 7 m breit und 5,6 m hoch.
import * as THREE from 'three';
import { zusammenfassen } from './zusammenfassen.js';

const materialien = new Map();
function farbe(f, art = 'matt') {
  const k = f + art;
  if (!materialien.has(k)) {
    materialien.set(k, new THREE.MeshStandardMaterial(art === 'metall' ? { color: f, roughness: 0.4, metalness: 0.45 }
      : art === 'licht' ? { color: f, roughness: 0.6, emissive: f, emissiveIntensity: 0.9 } : { color: f, roughness: 0.85 }));
  }
  return materialien.get(k);
}
// Bausteine: legen ein Teil in die Gruppe g
function kasten(g, b, h, t, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(b, h, t), mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return m;
}
function rohr(g, r, l, mat, x, y, z, achse = 'y', r2 = r) {
  const geo = new THREE.CylinderGeometry(r, r2, l, r > 0.5 ? 24 : 10);
  if (achse === 'x') geo.rotateZ(Math.PI / 2); else if (achse === 'z') geo.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  g.add(m);
  return m;
}
// Ring an einer Wand; achse = Richtung, in die er zeigt
function ring(g, r, dicke, mat, x, y, z, achse = 'x') {
  const geo = new THREE.TorusGeometry(r, dicke, 8, 22);
  if (achse === 'x') geo.rotateY(Math.PI / 2); else if (achse === 'y') geo.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  g.add(m);
  return m;
}
// Giebeldach (First in x-Richtung): bx lang, bz breit, h hoch
function giebel(g, bx, bz, h, mat, x, y, z, ueber = 0.6) {
  const s = new THREE.Shape();
  s.moveTo(-bz / 2 - ueber, 0); s.lineTo(bz / 2 + ueber, 0); s.lineTo(0, h); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: bx + ueber * 2, bevelEnabled: false });
  geo.translate(0, 0, -(bx + ueber * 2) / 2);
  geo.rotateY(Math.PI / 2);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  g.add(m);
  return m;
}

// Halle: Masse innen; WERKSTATT in welt.js = Halle und Vorplatz
export const HALLE = { x0: -42, x1: -26, z0: 11, z1: 25, hoehe: 7, tor: 9, torH: 5.8 };

// Werkstatt: Wände aussen hell, Boden grau, Rolltor nach Osten offen. Rückgabe: { teile, oben, schritt }
export function baueWerkstatt(szene, hindernisse, hoehe) {
  const H = HALLE, mx = (H.x0 + H.x1) / 2, mz = (H.z0 + H.z1) / 2, bx = H.x1 - H.x0, bz = H.z1 - H.z0, y0 = hoehe(mx, mz);
  const unten = new THREE.Group(), oben = new THREE.Group();
  unten.position.set(mx, y0, mz); oben.position.copy(unten.position);
  const wand = farbe(0xe9e2d0), sockel = farbe(0x4a5560), stahl = farbe(0x8a9299, 'metall'), gelb = farbe(0xf0b429), rot = farbe(0xd9483b), dunkel = farbe(0x2b3036), gummi = farbe(0x1a1b1d), chrom = farbe(0xd9dee3, 'metall');
  const hind = (x0, x1, z0, z1) => hindernisse.push({ art: 'box', x0: mx + x0, x1: mx + x1, z0: mz + z0, z1: mz + z1 });
  const mauer = (b, t, x, z) => {
    kasten(unten, b, H.hoehe + 0.6, t, wand, x, H.hoehe / 2 - 0.3, z);
    kasten(unten, b + 0.06, 1.0, t + 0.06, sockel, x, 0.4, z);
    hind(x - b / 2, x + b / 2, z - t / 2, z + t / 2);
  };
  mauer(bx, 0.3, 0, -bz / 2); mauer(bx, 0.3, 0, bz / 2); mauer(0.3, bz, -bx / 2, 0);
  const seite = (bz - H.tor) / 2;
  for (const s of [-1, 1]) {
    mauer(0.3, seite, bx / 2, s * (H.tor / 2 + seite / 2));
    // Torpfosten gelb-schwarz gestreift
    for (let i = 0; i < 6; i++) kasten(unten, 0.36, 0.5, 0.3, i % 2 ? dunkel : gelb, bx / 2, 0.25 + i * 0.5, s * (H.tor / 2 + 0.12));
  }
  // Sturz mit hochgerolltem Tor, Dach
  kasten(oben, 0.3, H.hoehe - H.torH, H.tor, wand, bx / 2, (H.hoehe + H.torH) / 2, 0);
  rohr(oben, 0.42, H.tor - 0.2, stahl, bx / 2 - 0.5, H.torH + 0.55, 0, 'z');
  for (let i = 0; i < 3; i++) kasten(oben, 0.08, 0.2, H.tor - 0.1, i % 2 ? stahl : chrom, bx / 2 - 0.25, H.torH + 0.12 + i * 0.22, 0);
  kasten(oben, bx + 1, 0.35, bz + 1, sockel, 0, H.hoehe + 0.17, 0);
  kasten(oben, bx + 1.1, 0.25, bz + 1.1, gelb, 0, H.hoehe + 0.42, 0);
  for (const z of [-3.5, 3.5]) kasten(oben, bx - 3, 0.1, 0.35, farbe(0xfff6dc, 'licht'), 0, H.hoehe - 0.1, z).castShadow = false;
  // Boden
  const boden = kasten(unten, bx, 0.06, bz, farbe(0x9a9c9b), 0, 0.02, 0); boden.castShadow = false;
  for (const z of [-3.2, 3.2]) kasten(unten, bx - 1.5, 0.02, 0.15, gelb, 0.4, 0.06, z).castShadow = false;

  // Hebebühne: zwei Säulen, Auffahrschienen (flach, überfahrbar)
  for (const s of [-1, 1]) {
    kasten(unten, 0.7, 4.6, 0.45, rot, -1, 2.3, s * 4.2);
    kasten(unten, 0.5, 0.14, 1.6, dunkel, -1, 0.12, s * 3.3);
    hind(-1.35, -0.65, s * 4.2 - 0.25, s * 4.2 + 0.25);
    kasten(unten, 7, 0.06, 0.8, stahl, -1, 0.07, s * 1.0).castShadow = false;
  }
  // Reifenstapel hinten rechts und vorne links
  const stapel = (x, z, r, n) => {
    for (let i = 0; i < n; i++) { rohr(unten, r, 0.42, gummi, x, 0.24 + i * 0.44, z); rohr(unten, r * 0.5, 0.44, i % 2 ? gelb : stahl, x, 0.24 + i * 0.44, z); }
    hindernisse.push({ art: 'kreis', x: mx + x, z: mz + z, r });
  };
  stapel(-6.8, 5.7, 0.85, 4); stapel(-5.0, 6.0, 0.65, 3);
  // Werkzeugwand (Rückwand): Lochplatte mit Schraubenschlüsseln, Hammer, Zange, Säge; darunter Werkbank
  const wx = -bx / 2 + 0.2;
  kasten(unten, 0.08, 2.4, 5.2, farbe(0x3f6e8c), wx, 2.7, -3.4);
  for (let i = 0; i < 4; i++) {      // Schraubenschlüssel, je grösser desto länger
    const l = 0.7 + i * 0.22, z = -5.6 + i * 0.45;
    kasten(unten, 0.05, l, 0.09, chrom, wx + 0.08, 2.9, z);
    for (const e of [-1, 1]) ring(unten, 0.1 + i * 0.012, 0.035, chrom, wx + 0.08, 2.9 + e * l / 2, z);
  }
  kasten(unten, 0.07, 1.0, 0.09, farbe(0xa8743f), wx + 0.09, 2.7, -3.4); kasten(unten, 0.14, 0.2, 0.55, dunkel, wx + 0.1, 3.25, -3.4);   // Hammer
  for (const s of [-1, 1]) { const g = kasten(unten, 0.05, 0.95, 0.08, rot, wx + 0.08, 2.75, -2.6 + s * 0.09); g.rotation.x = s * 0.18; }     // Zange
  const saege = kasten(unten, 0.04, 0.3, 1.2, chrom, wx + 0.08, 3.4, -1.7); saege.rotation.x = 0.12; kasten(unten, 0.07, 0.34, 0.22, rot, wx + 0.09, 3.32, -1.0);
  kasten(unten, 0.9, 0.12, 5.2, farbe(0xa8743f), wx + 0.5, 1.05, -3.4);
  for (const z of [-5.8, -1.0]) kasten(unten, 0.8, 1.0, 0.12, sockel, wx + 0.5, 0.5, z);
  kasten(unten, 0.5, 0.35, 0.7, rot, wx + 0.5, 1.28, -5.2); kasten(unten, 0.3, 0.3, 0.4, stahl, wx + 0.55, 1.26, -2.2);
  hind(-bx / 2, -bx / 2 + 1.2, -6.1, -0.7);
  // Einzelteile an der Rückwand rechts: Felgen, Keilriemen, Auspuff
  for (const [z, r] of [[1.4, 0.62], [3.0, 0.75]]) {
    ring(unten, r, 0.09, chrom, wx + 0.12, 3.3, z); rohr(unten, r * 0.22, 0.14, gelb, wx + 0.14, 3.3, z, 'x');
    for (let i = 0; i < 6; i++) { const w = i / 6 * Math.PI * 2, sp = kasten(unten, 0.07, r * 0.8, 0.12, chrom, wx + 0.12, 3.3 + Math.cos(w) * r * 0.55, z + Math.sin(w) * r * 0.55); sp.rotation.x = w; }
  }
  for (let i = 0; i < 3; i++) { const k = ring(unten, 0.34 + i * 0.07, 0.035, gummi, wx + 0.08, 4.8, 1.0 + i * 1.0); k.scale.set(1, 1.35, 0.75); }
  rohr(unten, 0.12, 1.7, chrom, wx + 0.18, 3.2, 4.8); rohr(unten, 0.2, 0.7, stahl, wx + 0.22, 2.7, 4.8); rohr(unten, 0.09, 1.7, chrom, wx + 0.18, 3.2, 5.4);
  // Lackierecke vorne links (Norden): farbiger Boden, Farbtafel, Dosen, Vorhang
  const lack = [0xd9483b, 0xf08a24, 0xf4d21f, 0x3d9e52, 0x2f7ed8, 0x7a4bc2];
  kasten(unten, 5.2, 0.03, 1.9, farbe(0xf6f2e6), 4.4, 0.055, -5.7).castShadow = false;
  lack.forEach((f, i) => {
    kasten(unten, 0.7, 0.9, 0.05, farbe(f), 2.3 + i * 0.82, 3.0, -bz / 2 + 0.2);
    rohr(unten, 0.2, 0.42, farbe(f), 2.3 + i * 0.7, 1.12, -bz / 2 + 0.55); rohr(unten, 0.21, 0.05, chrom, 2.3 + i * 0.7, 1.34, -bz / 2 + 0.55);
  });
  kasten(unten, 4.8, 0.1, 0.7, sockel, 4.2, 0.85, -bz / 2 + 0.55); for (const x of [2, 6.4]) kasten(unten, 0.1, 0.85, 0.6, sockel, x, 0.42, -bz / 2 + 0.55);
  hind(1.8, 6.6, -bz / 2, -bz / 2 + 0.95);
  for (let i = 0; i < 5; i++) { const o = i / 5; kasten(unten, 0.1, 0.5, 0.05, chrom, 6.9, 2.4 + o, -bz / 2 + 0.2).rotation.z = 0.5; }
  // Ölfässer vorne rechts
  for (const [x, z, f] of [[5.6, 6.0, 0x2f7ed8], [6.6, 6.1, 0xf0b429]]) {
    rohr(unten, 0.42, 1.15, farbe(f), x, 0.6, z); for (const y of [0.35, 0.8]) rohr(unten, 0.44, 0.05, dunkel, x, y, z);
    hindernisse.push({ art: 'kreis', x: mx + x, z: mz + z, r: 0.45 });
  }

  // Rundell: selbstleuchtend, darum nie im Schatten; dreht sich langsam (schritt)
  const c = document.createElement('canvas'); c.width = 2048; c.height = 192;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const zeichne = () => {
    const g = c.getContext('2d');
    g.fillStyle = '#f0b429'; g.fillRect(0, 0, 2048, 192);
    g.fillStyle = '#23262b'; g.fillRect(0, 0, 2048, 14); g.fillRect(0, 178, 2048, 14);
    g.font = '700 122px Barlow, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 3; i++) { g.fillText('Werkstatt', (i + 0.5) * 2048 / 3, 98, 560); g.beginPath(); g.arc(i * 2048 / 3, 98, 16, 0, 7); g.fill(); }
    g.beginPath(); g.arc(2048, 98, 16, 0, 7); g.fill();
    tex.needsUpdate = true;
  };
  zeichne();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(zeichne);
  const rundell = new THREE.Group();
  rundell.add(new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 1.8, 40, 1, true), new THREE.MeshBasicMaterial({ map: tex, fog: false, toneMapped: false })));
  const deckel = new THREE.Mesh(new THREE.CylinderGeometry(3.08, 3.08, 1.7, 40), farbe(0x2b3036)); deckel.scale.set(0.985, 1, 0.985); deckel.scale.y = 1.06; deckel.scale.x = deckel.scale.z = 0.97;
  rundell.add(deckel);
  rundell.position.set(mx, y0 + H.hoehe + 3, mz);
  for (const [dx, dz] of [[-1.6, 0], [1.6, 0], [0, 1.6], [0, -1.6]]) rohr(oben, 0.12, 2, stahl, dx, H.hoehe + 1.4, dz);

  const teile = [];
  for (const g of [unten, oben]) { szene.add(g); const z = new THREE.Group(); zusammenfassen(z, [g]); szene.add(z); teile.push(z); }
  szene.add(rundell);
  return { teile: [...teile, rundell], oben: [teile[1], rundell], schritt: dt => { rundell.rotation.y += dt * 0.5; } };
}

// Scheune: rotes Holz mit weissen Balken, grosses Tor nach Osten, Heuboden, Hofgeräte neben dem Tor
export function baueScheune(szene, hindernisse, hoehe, S, holz, blech) {
  const d = 0.3, wandH = 8, torH = 5.8, y0 = hoehe(S.x, S.z), g = new THREE.Group(), oben = new THREE.Group();
  g.position.set(S.x, y0, S.z); oben.position.copy(g.position);
  const weiss = farbe(0xf3efe4), braun = farbe(0x8a6237), dunkelbraun = farbe(0x5a3d22), heu = farbe(0xd8b75c), eisen = farbe(0x6b7278, 'metall');
  const wand = (b, t, x, z) => {
    kasten(g, b, wandH + 1, t, holz, x, wandH / 2 - 0.5, z);
    hindernisse.push({ art: 'box', x0: S.x + x - b / 2, x1: S.x + x + b / 2, z0: S.z + z - t / 2, z1: S.z + z + t / 2 });
  };
  wand(S.bx, d, 0, -S.bz / 2); wand(S.bx, d, 0, S.bz / 2); wand(d, S.bz, -S.bx / 2, 0);
  const seite = (S.bz - S.tor) / 2, ost = S.bx / 2, vx = ost + 0.2;
  for (const s of [-1, 1]) {
    const z = s * (S.tor / 2 + seite / 2);
    wand(d, seite, ost, z);
    kasten(g, 0.12, torH, 0.3, weiss, vx, torH / 2, s * (S.tor / 2 + 0.15));          // Torrahmen
    kasten(g, 0.12, wandH, 0.25, weiss, vx, wandH / 2, s * (S.bz / 2 - 0.12));        // Eckbalken
  }
  kasten(oben, d, wandH - torH, S.tor, holz, ost, (wandH + torH) / 2, 0);
  kasten(oben, 0.12, 0.35, S.bz, weiss, vx, torH + 0.17, 0);
  giebel(oben, S.bx, S.bz, S.bz * 0.36, blech, 0, wandH, 0);
  // Giebelfeld aus Holz mit Heuluke
  const s = new THREE.Shape(); s.moveTo(-S.bz / 2, 0); s.lineTo(S.bz / 2, 0); s.lineTo(0, S.bz * 0.34); s.closePath();
  const feld = new THREE.Mesh(new THREE.ShapeGeometry(s), farbe(0x8f3424)); feld.rotation.y = Math.PI / 2; feld.position.set(ost + 0.63, wandH + 0.05, 0); oben.add(feld);
  kasten(oben, 0.1, 2.0, 2.2, weiss, ost + 0.66, wandH + 1.4, 0); kasten(oben, 0.12, 1.6, 1.8, dunkelbraun, ost + 0.68, wandH + 1.4, 0);
  kasten(oben, 0.5, 0.7, 1.6, heu, ost + 0.6, wandH + 1.0, 0); kasten(oben, 1.6, 0.16, 0.16, dunkelbraun, ost + 1.2, wandH + 2.8, 0); rohr(oben, 0.03, 1.2, braun, ost + 1.8, wandH + 2.2, 0);
  // Heuboden innen (hinten, über der Durchfahrt)
  kasten(oben, 5, 0.2, S.bz - 0.4, braun, -S.bx / 2 + 2.6, 5.9, 0);
  for (const z of [-5.6, 5.6]) kasten(g, 0.3, 5.8, 0.3, dunkelbraun, -S.bx / 2 + 5, 2.9, z);
  for (let i = 0; i < 6; i++) { const h = kasten(oben, 1.5, 0.8, 1.7, heu, -S.bx / 2 + 1.4 + (i % 2) * 1.6, 6.4, -4.6 + i * 1.8); h.rotation.y = (i % 3 - 1) * 0.12; }
  // Leiter zum Heuboden
  for (const z of [4.4, 5.0]) kasten(g, 0.08, 6.4, 0.08, braun, -S.bx / 2 + 5.3, 3.2, z);
  for (let i = 0; i < 9; i++) kasten(g, 0.06, 0.06, 0.6, braun, -S.bx / 2 + 5.3, 0.6 + i * 0.62, 4.7);
  // Hofgeräte aussen neben dem Tor: links Mistgabel und Rechen, rechts Seil und Laterne
  const zl = -(S.tor / 2 + 1.0), zr = S.tor / 2 + 1.0, hx = vx + 0.06;
  rohr(g, 0.04, 2.0, braun, hx, 1.7, zl); kasten(g, 0.06, 0.06, 0.42, eisen, hx, 2.72, zl); for (let i = 0; i < 4; i++) rohr(g, 0.018, 0.5, eisen, hx, 2.97, zl - 0.18 + i * 0.12);
  rohr(g, 0.04, 2.1, braun, hx, 1.75, zl - 0.95); kasten(g, 0.08, 0.1, 0.85, braun, hx, 2.82, zl - 0.95); for (let i = 0; i < 7; i++) rohr(g, 0.02, 0.2, eisen, hx + 0.05, 2.95, zl - 1.33 + i * 0.127);
  for (let i = 0; i < 3; i++) ring(g, 0.34 + i * 0.045, 0.035, farbe(0xc9a86a), hx + i * 0.03, 2.3, zr + 0.1);
  kasten(g, 0.5, 0.06, 0.06, eisen, hx + 0.2, 3.2, zr + 1.0); rohr(g, 0.14, 0.34, farbe(0xffd873, 'licht'), hx + 0.42, 2.78, zr + 1.0); rohr(g, 0.17, 0.06, eisen, hx + 0.42, 2.6, zr + 1.0); rohr(g, 0.05, 0.14, eisen, hx + 0.42, 3.04, zr + 1.0, 'y', 0.17);
  // Milchkanne und Strohballen vor der Wand
  kasten(g, 0.8, 0.6, 1.2, heu, vx + 0.55, 0.3, S.bz / 2 - 0.8); hindernisse.push({ art: 'kreis', x: S.x + vx + 0.5, z: S.z + S.bz / 2 - 0.8, r: 0.6 });
  szene.add(oben);
  const o = new THREE.Group(); zusammenfassen(o, [oben]); szene.add(o);
  szene.add(g);   // unterer Teil wird mit der übrigen Welt zusammengefasst
  return { oben: o };
}

// Tankstelle: Vordach mit Schrift, zwei Zapfsäulen mit Schlauch, Kassenhäuschen, Preistafel
export function baueTankstelle(szene, hindernisse, hoehe, T0, brett) {
  const mx = (T0.x0 + T0.x1) / 2, mz = (T0.z0 + T0.z1) / 2, g = new THREE.Group(), H = 6.2;
  g.position.set(mx, hoehe(mx, mz), mz);
  const stahl = farbe(0xd5d8dc, 'metall'), blau = farbe(0x2f7ed8), weiss = farbe(0xf4f2ea), rot = farbe(0xe5483b), dunkel = farbe(0x23262b), glas = farbe(0x9fc7dc, 'metall');
  const hx = T0.x1 - T0.x0 + 2.4, hz = T0.z1 - T0.z0 + 1;
  kasten(g, hx, 0.35, hz, weiss, 0.7, H + 0.17, 0); kasten(g, hx + 0.1, 0.9, hz + 0.1, blau, 0.7, H + 0.75, 0); kasten(g, hx + 0.2, 0.15, hz + 0.2, rot, 0.7, H + 0.32, 0);
  for (const z of [-2.2, 2.2]) kasten(g, 7, 0.08, 0.5, farbe(0xfff6dc, 'licht'), 0, H - 0.04, z).castShadow = false;
  for (const [dx, dz] of [[-5, -4], [5, -4], [-5, 4], [5, 4]]) {
    rohr(g, 0.16, H, stahl, dx, H / 2, dz);
    hindernisse.push({ art: 'kreis', x: mx + dx, z: mz + dz, r: 0.3 });
  }
  // Schrift auf allen vier Seiten
  const schrift = (x, z, r) => { const t = brett('Tankstelle', '#f4f2ea', 3.6, 1.2); t.position.set(x, H + 0.85, z); t.rotation.y = r; g.add(t); };
  schrift(0.7 + hx / 2 + 0.1, 0, Math.PI / 2); schrift(0.7 - hx / 2 - 0.1, 0, Math.PI / 2); schrift(0.7, hz / 2 + 0.1, 0); schrift(0.7, -hz / 2 - 0.1, 0);
  // Insel mit zwei Zapfsäulen (Mitte = Zapfsäulen-Punkt in main.js)
  const ix = T0.x1 + 1 - mx;
  kasten(g, 1.2, 0.18, 5, farbe(0xc9c6bb), ix, 0.09, 0);
  for (const s of [-1, 1]) {
    const z = s * 1.4;
    kasten(g, 0.7, 1.9, 0.9, rot, ix, 1.1, z); kasten(g, 0.74, 0.4, 0.94, weiss, ix, 1.95, z);
    for (const e of [-1, 1]) { kasten(g, 0.03, 0.34, 0.6, dunkel, ix + e * 0.37, 1.55, z); kasten(g, 0.03, 0.1, 0.4, farbe(0x7bd14a, 'licht'), ix + e * 0.39, 1.6, z); }
    // Schlauch und Zapfpistole
    const hz2 = z + s * 0.55, sch = ring(g, 0.42, 0.045, dunkel, ix, 1.0, hz2); sch.scale.y = 1.35;
    kasten(g, 0.12, 0.3, 0.1, dunkel, ix - 0.2, 1.45, hz2); kasten(g, 0.3, 0.07, 0.07, stahl, ix - 0.35, 1.55, hz2);
    hindernisse.push({ art: 'kreis', x: mx + ix, z: mz + z, r: 0.6 });
  }
  // Kassenhäuschen
  const kx = T0.x1 + 7 - mx;
  kasten(g, 3.6, 3.2, 5, weiss, kx, 1.6, 0); kasten(g, 4.4, 0.3, 5.8, blau, kx, 3.35, 0); kasten(g, 3.7, 0.5, 5.1, rot, kx, 0.25, 0);
  kasten(g, 0.06, 1.3, 2.4, glas, kx - 1.82, 1.9, 0.9); kasten(g, 0.08, 2.3, 1.0, dunkel, kx - 1.82, 1.2, -1.4); kasten(g, 2.2, 1.2, 0.06, glas, kx, 1.9, 2.52); kasten(g, 2.2, 1.2, 0.06, glas, kx, 1.9, -2.52);
  kasten(g, 0.7, 0.08, 2.6, stahl, kx - 2.0, 1.15, 0.9);
  hindernisse.push({ art: 'box', x0: mx + kx - 1.9, x1: mx + kx + 1.9, z0: mz - 2.6, z1: mz + 2.6 });
  // Preistafel an der Zufahrt
  const px = T0.x1 + 3.4 - mx, pz = T0.z0 - 0.6 - mz;
  for (const e of [-0.9, 0.9]) rohr(g, 0.08, 4.4, stahl, px, 2.2, pz + e);
  kasten(g, 0.14, 2.3, 2.3, dunkel, px, 3.5, pz);
  for (const [text, f, y] of [['Diesel', '#e5483b', 4.05], ['voll: 30', '#f4f2ea', 3.0]]) { const t = brett(text, f, 2.1, 0.9); t.position.set(px, y, pz); t.rotation.y = Math.PI / 2; g.add(t); }
  hindernisse.push({ art: 'box', x0: mx + px - 0.2, x1: mx + px + 0.2, z0: mz + pz - 1.1, z1: mz + pz + 1.1 });
  szene.add(g);
}

// ---- Dekoration: Weiler mit 5 Häusern, zwei Nachbarhöfe mit Silo (nicht betretbar) ----
// [x, z, Drehung in Vierteln, Wandfarbe, Dachfarbe]; Haustür zeigt bei Drehung 0 nach Westen
export const HAEUSER = [
  [-146, -142, 0, 0xf1e3c4, 0xa8452f], [-146, -120, 0, 0xdfe7ea, 0x5b4a44], [-146, -98, 0, 0xf4d9a8, 0x8c3b2a], [-146, -76, 0, 0xe3ead2, 0xa8452f], [-124, -108, 1, 0xf3efe6, 0x4c5a66]
];
export const NACHBARHOEFE = [{ x: 95, z: 196, s: 1 }, { x: -40, z: -196, s: -1 }];   // s: Seite der Zufahrt (1 = Strasse im Norden)

function haus(g, hindernisse, x, y, z, dreh, wand, dach) {
  const h = new THREE.Group(), weiss = farbe(0xf7f5ee), glas = farbe(0x7fa9bd, 'metall'), holz = farbe(0x7a5230);
  kasten(h, 8, 5, 10, farbe(wand), 0, 2.2, 0);
  const d = giebel(h, 10, 8, 3.4, farbe(dach), 0, 4.7, 0); d.rotation.y = Math.PI / 2;
  kasten(h, 0.9, 2.2, 0.9, farbe(0x9c5a44), 1.8, 7.4, 2.4);
  for (const s of [-1, 1]) for (const wz of [-3.2, 0, 3.2]) for (const wy of [1.6, 3.7]) {
    if (s < 0 && wz === 0 && wy < 2) { kasten(h, 0.1, 2.3, 1.2, holz, -4.02, 1.15, 0); kasten(h, 0.9, 0.2, 1.8, farbe(0xbab6aa), -4.4, 0.1, 0); continue; }
    kasten(h, 0.08, 1.3, 1.3, weiss, s * 4.01, wy, wz); kasten(h, 0.1, 1.05, 1.05, glas, s * 4.02, wy, wz);
    if (s < 0) for (const e of [-1, 1]) kasten(h, 0.08, 1.3, 0.35, farbe(dach), -4.02, wy, wz + e * 0.86);
  }
  for (const s of [-1, 1]) { kasten(h, 1.2, 1.2, 0.08, weiss, 0, 5.8, s * 5.55); kasten(h, 0.95, 0.95, 0.1, glas, 0, 5.8, s * 5.56); }
  // Blumen vor dem Haus
  for (const wz of [-3.2, 3.2]) { kasten(h, 0.4, 0.3, 1.3, holz, -4.25, 0.95, wz); for (let i = 0; i < 4; i++) kasten(h, 0.2, 0.22, 0.2, farbe([0xe5483b, 0xf4d21f, 0xffffff, 0xd66fb0][i]), -4.25, 1.2, wz - 0.45 + i * 0.3); }
  h.position.set(x, y, z); h.rotation.y = dreh * Math.PI / 2;
  g.add(h);
  const [a, b] = dreh % 2 ? [5.3, 4.3] : [4.3, 5.3];
  hindernisse.push({ art: 'box', x0: x - a, x1: x + a, z0: z - b, z1: z + b });
}

export function baueDekoration(szene, hindernisse, hoehe) {
  const g = new THREE.Group();
  for (const [x, z, r, w, d] of HAEUSER) haus(g, hindernisse, x, hoehe(x, z), z, r, w, d);
  for (const N of NACHBARHOEFE) {
    const y = hoehe(N.x, N.z), stahl = farbe(0xc4cacf, 'metall'), gruen = farbe(0x4e7a55), dach = farbe(0x6a6f73, 'metall'), weiss = farbe(0xf3efe4);
    haus(g, hindernisse, N.x - 15, y, N.z, N.s > 0 ? 3 : 1, 0xf3e6cc, 0x9a4632);
    // Stallgebäude
    kasten(g, 18, 6, 11, gruen, N.x + 6, y + 2.8, N.z + N.s * 4); giebel(g, 18, 11, 3.6, dach, N.x + 6, y + 5.8, N.z + N.s * 4);
    const vz = N.z + N.s * 4 - N.s * 5.55;
    kasten(g, 5, 4.2, 0.12, weiss, N.x + 6, y + 2.1, vz); kasten(g, 4.6, 4, 0.16, farbe(0x3c5f42), N.x + 6, y + 2, vz);
    for (const e of [-1, 1]) { const k = kasten(g, 5.6, 0.2, 0.2, weiss, N.x + 6, y + 2, vz); k.rotation.z = e * 0.72; }
    hindernisse.push({ art: 'box', x0: N.x - 3, x1: N.x + 15, z0: N.z + N.s * 4 - 5.5, z1: N.z + N.s * 4 + 5.5 });
    // Silos mit Kuppel
    for (const [dx, h, r] of [[19, 11, 2.3], [24, 8.5, 2]]) {
      const x = N.x + dx, z = N.z + N.s * 5;
      rohr(g, r, h, stahl, x, y + h / 2, z); for (let i = 1; i < 5; i++) rohr(g, r + 0.05, 0.12, dach, x, y + h * i / 5, z);
      const k = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), farbe(0xd9483b)); k.position.set(x, y + h, z); k.castShadow = true; g.add(k);
      hindernisse.push({ art: 'kreis', x, z, r: r + 0.1 });
    }
  }
  szene.add(g);
}
