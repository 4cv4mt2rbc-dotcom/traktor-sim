// Traktor: Modell (im Code gebaut, ohne Marken) und Fahrmodell (PLAN Abschnitt 3)
import * as THREE from 'three';
import { LEERLAUF, NENN, ABREGEL, VMAX_KMH } from './getriebe.js';
import { box } from './form.js';
import { zusammenfassen } from './zusammenfassen.js';

// v2.0 Traktoren als Daten (PLAN 22.12.2026 „v2.0 Traktoren“). Ursprung am Boden unter der Hinterachse, vorne = -z.
// s: Rumpf in Höhe und Länge, b: Rumpf in der Breite, hub: Rumpf zusätzlich höher, rh/bh: Hinterrad Radius/Breite,
// rv/bv: Vorderrad, aussen: halbe Breite über die Räder, knie: Knick der Laderarme nach oben (über die Vorderräder)
// kreise: [Abstand nach vorne, Radius] für Kollisionen; kraft: 0..1 wie bullig Haube und Frontlader sind
const GRUND = { radstand: 2.6, spur: 1.9, augeY: 2.48, augeZ: 0.15 };
function masse(d) {
  const m = { hub: 0, knie: 0, auge: 0, kraft: 0, ...d };
  return { ...m, radstand: GRUND.radstand * m.s, spur: GRUND.spur * m.b, augeY: GRUND.augeY * m.s + m.hub + m.auge, augeZ: GRUND.augeZ * m.s,
    // Drehpunkt des Laders und Gelenk des Werkzeugs (Abstand vor der Hinterachse, unten); Gelenk immer 0,95 bis 3,95 m hoch
    lader: { y: 1.9 * m.s + m.hub, z: -1.45 * m.s, vorne: 4.084 * m.s, x: 0.66 * Math.min(1.06, m.b) + 0.16 * m.kraft, knie: m.knie, kraft: m.kraft },
    kupplung: new THREE.Vector3(0, 0.62, Math.max(0.95 * m.s, m.rh + 0.1)),
    lenkMax: Math.atan(Math.tan(0.61) * (1 + (m.s - 1) * 0.55)) };
}
export const TRAKTOREN = {
  hof: { preis: 200, ertrag: 0, masse: masse({ s: 1, b: 1, rh: 0.88, bh: 0.58, rv: 0.58, bv: 0.42, aussen: 1.34, zug: 1, kreise: [[1.2, 1.7], [3.3, 0.8]] }) },
  feld: { preis: 600, ertrag: 0.15, masse: masse({ kraft: 0.4, knie: 0.12, s: 1.15, b: 1.08, rh: 1.01, bh: 0.63, rv: 0.67, bv: 0.45, aussen: 1.45, zug: 1.15, kreise: [[1.4, 1.85], [3.8, 0.9]] }) },
  gross: { preis: 1200, ertrag: 0.3, masse: masse({ kraft: 0.7, knie: 0.3, s: 1.3, b: 1.15, rh: 1.15, bh: 0.68, rv: 0.78, bv: 0.5, aussen: 1.54, zug: 1.3, kreise: [[1.55, 1.95], [4.3, 1.0]] }) },
  monster: { preis: 2400, ertrag: 0.45, masse: masse({ kraft: 1, s: 1.5, b: 1.23, hub: 0.2, rh: 1.42, bh: 0.74, rv: 1.15, bv: 0.6, aussen: 1.65, knie: 0.9, auge: 0.1, zug: 1.6,
    kreise: [[1.7, 2.1], [4.95, 1.0], [3.9, 1.6]] }) }
};

export const LACKE = { rot: 0xb3261e };

function rad(r, breite, reifen, felge) {
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(r, r, breite, 28);
  geo.rotateZ(Math.PI / 2);
  const t = new THREE.Mesh(geo, reifen);
  t.castShadow = true;
  g.add(t);
  const fg = new THREE.CylinderGeometry(r * 0.62, r * 0.62, breite + 0.02, 20);
  fg.rotateZ(Math.PI / 2);
  g.add(new THREE.Mesh(fg, felge));
  // Stollen andeuten
  const sg = new THREE.BoxGeometry(breite * 0.9, 0.06, 0.16);
  for (let i = 0; i < 14; i++) {
    const s = new THREE.Mesh(sg, reifen);
    const a = i / 14 * Math.PI * 2;
    s.position.set(0, Math.cos(a) * r, Math.sin(a) * r);
    s.rotation.x = -a;
    g.add(s);
  }
  const aussen = new THREE.Group();
  aussen.add(g);
  zusammenfassen(aussen, [g], true);
  // v2.0 grössere Traktoren: Felge mit Vertiefung, sechs Speichen, Nabe und Rand (in setzeGroesse eingeblendet)
  const zier = new THREE.Group(), z = new THREE.Group(), dx = breite / 2;
  const dreh = (r1, l, mat, x) => { const c = new THREE.CylinderGeometry(r1, r1, l, 24); c.rotateZ(Math.PI / 2); const m = new THREE.Mesh(c, mat); m.position.x = x; z.add(m); };
  for (const s of [-1, 1]) {
    dreh(r * 0.55, 0.03, reifen, s * dx);
    dreh(r * 0.17, 0.09, felge, s * dx);
    const ring = new THREE.TorusGeometry(r * 0.58, r * 0.05, 8, 28); ring.rotateY(Math.PI / 2);
    const m = new THREE.Mesh(ring, felge); m.position.x = s * dx; z.add(m);
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.05, r * 0.46, r * 0.13), felge), w = i / 6 * Math.PI * 2;
      sp.position.set(s * (dx + 0.015), Math.cos(w) * r * 0.33, Math.sin(w) * r * 0.33); sp.rotation.x = w; z.add(sp);
    }
  }
  zusammenfassen(zier, [z], true);
  zier.visible = false;
  aussen.add(zier);
  aussen.userData.zier = zier;
  return aussen;
}

export function baueTraktor(lack) {
  const lackMat = new THREE.MeshStandardMaterial({ color: lack, roughness: 0.42, metalness: 0.25 });
  const grau = new THREE.MeshStandardMaterial({ color: 0x5d6267, roughness: 0.6, metalness: 0.35 });
  const dunkel = new THREE.MeshStandardMaterial({ color: 0x1f2226, roughness: 0.7, metalness: 0.2 });
  const reifen = new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.95 });
  const felge = new THREE.MeshStandardMaterial({ color: 0xb4bac0, roughness: 0.5, metalness: 0.25 });
  const dachMat = new THREE.MeshStandardMaterial({ color: 0xd5d8dc, roughness: 0.8 });
  const led = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf2f6ff, emissiveIntensity: 1.2 });

  // aussen: Lage in der Welt, darin Räder und Fahrerkopf; g: Rumpf (wird je Traktorgrösse gestreckt); fest: unbewegliche Teile
  const aussen = new THREE.Group();
  aussen.rotation.order = 'YXZ';
  const g = new THREE.Group(), fest = new THREE.Group();
  aussen.add(g);
  g.add(fest);

  // Rahmen und Motorhaube (lang, schmal, nach vorne leicht abfallend)
  fest.add(box(0.72, 0.42, 3.3, grau, 0, 0.92, -2.05));
  const hg = haubeGeo(0.9, 0.62, 2.75, 0.13);
  const p = hg.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i), t = (-z + 1.375) / 2.75;   // 0 hinten, 1 vorne
    const x = p.getX(i);
    p.setX(i, x * (1 - 0.14 * t));
    // Oberseite gewölbt und nach vorne abfallend
    if (p.getY(i) > 0) p.setY(i, p.getY(i) - 0.14 * t - 0.5 * x * x);
  }
  hg.translate(0, 1.36, -2.42);
  const haube = new THREE.Mesh(hg, lackMat);   // eigenes Netz: wird je Traktorgrösse bulliger verformt (muskeln)
  haube.castShadow = true;
  g.add(haube);
  fest.add(box(0.74, 0.46, 0.06, dunkel, 0, 1.28, -3.8));              // Grill
  fest.add(box(0.56, 0.03, 0.1, led, 0, 1.52, -3.68));                 // LED-Streifen
  fest.add(box(0.13, 0.07, 0.06, led, -0.28, 1.4, -3.81));
  fest.add(box(0.13, 0.07, 0.06, led, 0.28, 1.4, -3.81));

  // Vorderachse mit lenkbaren Rädern und Kotflügeln
  const vorne = [];
  for (const s of [-1, 1]) {
    const dreh = new THREE.Group();
    const r = rad(0.58, 0.42, reifen, felge);
    dreh.add(r);
    dreh.add(box(0.5, 0.05, 1.15, grau, 0, 0.66, 0));
    aussen.add(dreh);
    vorne.push({ dreh, rad: r, seite: s });
  }
  fest.add(box(GRUND.spur - 0.3, 0.16, 0.2, grau, 0, 0.58, -GRUND.radstand));

  // Hinterräder mit Kotflügeln in Lackfarbe
  const hinten = [];
  let kotfluegelVorn;   // rechts vorne am Hinterrad: hängt ab Schadenstufe 3 schief (v0.5)
  for (const s of [-1, 1]) {
    const r = rad(0.88, 0.58, reifen, felge);
    r.userData.seite = s;
    aussen.add(r);
    hinten.push(r);
    fest.add(box(0.66, 0.06, 1.95, lackMat, s * 1.05, 1.86, 0.02));
    const vorn = box(0.66, 0.5, 0.06, lackMat, s * 1.05, 1.6, -0.95);
    vorn.rotation.x = 0.5;
    g.add(vorn);
    if (s > 0) kotfluegelVorn = vorn;
  }
  // Seitenwände der hinteren Kotflügel (v0.4: Malfläche, links unten das Markenzeichen)
  for (const s of [-1, 1]) fest.add(box(0.04, 0.44, 1.7, lackMat, s * 1.37, 1.64, 0.02));
  fest.add(box(1.4, 0.5, 1.0, grau, 0, 0.95, 0.05));      // Getriebeblock
  const kupplung = box(0.5, 0.18, 1, dunkel, 0, 0.62, 0.5);   // Anhängerkupplung (v0.3), Länge je Traktorgrösse
  aussen.add(kupplung);

  // Kabine
  const kab = fest, kabineHof = new THREE.Group(), kabTeile = new THREE.Group();   // Säulen und Dach des ersten Traktors, die anderen in kabine.js
  kab.add(box(1.52, 0.1, 1.72, dunkel, 0, 1.32, -0.1));                  // Boden
  for (const [x, z] of [[-0.8, -1.08], [0.8, -1.08], [-0.8, 0.78], [0.8, 0.78]]) {
    kabTeile.add(box(0.06, 1.75, 0.06, dunkel, x, 2.2, z));                    // Säulen
  }
  kabTeile.add(box(1.76, 0.12, 2.12, dachMat, 0, 3.1, -0.15));                // Dach
  kabTeile.add(box(1.6, 0.05, 0.05, dunkel, 0, 3.03, -1.1));                  // Oberkante Frontscheibe
  for (const s of [-1, 1]) kab.add(box(0.035, 0.035, 1.8, dunkel, s * 0.8, 1.86, -0.15)); // Handläufe
  kab.add(box(0.9, 0.26, 0.24, dunkel, 0, 1.48, -0.86));                 // Armaturenträger
  // Lenksäule vom Armaturenträger schräg nach oben zum Lenkrad
  const saeule = box(0.11, 0.62, 0.11, dunkel, 0, 1.8, -0.8);
  saeule.rotation.x = 0.55;
  kab.add(saeule);
  kab.add(box(0.34, 0.5, 0.9, grau, 0.56, 1.62, 0.05));                  // Konsole rechts

  // Lenkrad: Neigung fest (Fläche zum Fahrer und nach oben), Drehung im Inneren (lenkrad.rotation.z)
  const lrHalter = new THREE.Group();
  lrHalter.position.set(0, 2.04, -0.68);
  lrHalter.scale.setScalar(0.9);
  lrHalter.rotation.x = -0.95;
  const lenkrad = new THREE.Group();
  const griff = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.55 });
  const kranz = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.022, 10, 40), griff);
  lenkrad.add(kranz);
  const nabe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.05, 18), dunkel);
  nabe.rotation.x = Math.PI / 2;
  lenkrad.add(nabe);
  for (const a of [Math.PI + 0.3, -0.3, -Math.PI / 2]) {   // drei Speichen: links, rechts, unten
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.03, 0.018), griff);
    sp.position.set(Math.cos(a) * 0.115, Math.sin(a) * 0.115, 0);
    sp.rotation.z = a;
    lenkrad.add(sp);
  }
  // Knauf oben als Markierung, damit die Drehung gut sichtbar ist
  const knauf = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8),
    new THREE.MeshStandardMaterial({ color: 0xffd34d, roughness: 0.5 }));
  knauf.position.set(0, 0.21, 0.01);
  lenkrad.add(knauf);
  lrHalter.add(lenkrad);
  g.add(lrHalter);
  zusammenfassen(g, [fest], true);
  zusammenfassen(kabineHof, [kabTeile], true);
  g.add(kabineHof);

  // Auspuffe (v0.4 wählbar): rechts auf der Haube, im Blickfeld, damit Rauch sichtbar ist
  const { auspuffArten, klappe } = baueAuspuffe(g, dunkel);

  // Schaden: Dellen und Kratzer, je Stufe zwei mehr sichtbar (Stufe 0..5)
  const dellMat = new THREE.MeshStandardMaterial({ color: 0x3a1512, roughness: 0.9, metalness: 0.1 });
  const kratzMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.6, metalness: 0.6 });
  const schaeden = [];
  const delle = (x, y, z, rx, s) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.11 * s, 10, 6), dellMat);
    m.scale.set(1.4, 0.25, 1);
    m.position.set(x, y, z); m.rotation.x = rx; m.visible = false;
    g.add(m); schaeden.push(m);
  };
  const kratzer = (x, y, z, ry, l) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, l), kratzMat);
    m.position.set(x, y, z); m.rotation.y = ry; m.visible = false;
    g.add(m); schaeden.push(m);
  };
  delle(-0.18, 1.62, -2.0, 0, 1);  kratzer(0.15, 1.645, -2.5, 0.4, 0.5);
  delle(0.22, 1.58, -3.0, 0.05, 1.2); kratzer(-0.25, 1.6, -3.1, -0.3, 0.4);
  delle(-1.05, 1.9, -0.5, 0, 1.3); kratzer(1.0, 1.895, 0.3, 0.2, 0.6);
  delle(0.0, 1.55, -3.4, 0.1, 1.1); kratzer(0.3, 1.6, -1.8, -0.5, 0.55);
  delle(1.08, 1.9, -0.2, 0, 1.2); delle(-0.3, 1.6, -2.6, 0.05, 1.4);

  // Turbo-Ansaugrohr links auf der Haube (sichtbar ab Turbo-Stufe 1, v0.5)
  const turbo = new THREE.Group();
  {
    const chrom = new THREE.MeshStandardMaterial({ color: 0xdfe4ea, roughness: 0.22, metalness: 0.35, emissive: 0x2c3036 });
    const rohrT = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 14), chrom);
    rohrT.position.set(-0.26, 1.85, -2.05);
    turbo.add(rohrT);
    const topf = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.24, 20), new THREE.MeshStandardMaterial({ color: 0xd0302a, roughness: 0.45, metalness: 0.3 }));
    topf.position.set(-0.26, 2.19, -2.05);
    turbo.add(topf);
    const deckel = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.04, 20), chrom);
    deckel.position.set(-0.26, 2.33, -2.05);
    turbo.add(deckel);
    turbo.traverse(o => { if (o.isMesh) o.castShadow = true; });
    turbo.visible = false;
    g.add(turbo);
  }

  // Risse in der Frontscheibe (ab Schadenstufe 2, Spinnennetz ab 4; v0.5)
  const riss = (() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 320;
    const tex = new THREE.CanvasTexture(canvas);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.54, 0.96),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(0, 2.5, -1.09);
    m.visible = false;
    g.add(m);
    return { canvas, ctx: canvas.getContext('2d'), tex, mesh: m, stufe: -1 };
  })();

  // Kamera-Halter (Fahrerkopf)
  const kopf = new THREE.Object3D();
  aussen.add(kopf);

  aussen.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  // Malschichten erst nach receiveShadow (durchsichtige Schichten werfen keine Schatten)
  const { flaechen, textLeinwand, textNetze, emblemVorn } = baueFlaechen(g);
  const t = { gruppe: aussen, rumpf: g, kupplung, lrHalter, vorne, hinten, kopf, lackMat, dachMat, felgeMat: felge, rahmenMat: grau, lenkrad, schaeden, haube, lackFarbe: new THREE.Color(lack),
    auspuffArten, klappe, flaechen, textLeinwand, textNetze, emblemVorn, kabineHof, turbo, riss, kotfluegelVorn };
  // Alles auf der Haube (Blech, Malflächen, Dellen) wird gemeinsam verformt, damit Bemaltes auf dem Blech bleibt
  t.muskelNetze = [];
  g.traverse(o => { if (o.isMesh && (o === haube || o.userData.haube)) t.muskelNetze.push({ geo: o.geometry, basis: o.geometry.attributes.position.array.slice() }); });
  t.muskelTeile = schaeden.filter(m => m.position.z < -1.05).map(m => ({ m, y: m.position.y }));
  setzeAuspuff(t, 'standard');
  setzeGroesse(t, TRAKTOREN.hof.masse);
  return t;
}

// v2.0 Bullige Haube (Nutzerwunsch 22.12.2026): breiter Nacken, zwei Muskelstränge, Schultern und breite Stirn; k = 0 bleibt schlicht
const glocke = (v, m, s) => Math.exp(-(((v - m) / s) ** 2));
function muskel(x, y, z, k) {
  const t = Math.max(0, Math.min(1, tVon(z))), stirn = t * t * (3 - 2 * t), oben = Math.max(0, Math.min(1, (y - 1.3) / 0.2));
  const nacken = 0.12 * Math.sin(Math.PI * Math.min(1, t * 1.05)), strang = 0.055 * glocke(Math.abs(x), 0.2, 0.085) * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88));
  return [x * (1 + k * (0.06 + 0.16 * stirn + 0.06 * glocke(y, 1.34, 0.12) * Math.sin(Math.PI * t))), y + k * oben * (nacken + strang), z];
}
function setzeMuskeln(t, k) {
  if (t.kraft === k) return;
  t.kraft = k;
  for (const { geo, basis } of t.muskelNetze) {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...muskel(basis[i * 3], basis[i * 3 + 1], basis[i * 3 + 2], k));
    p.needsUpdate = true;
    normalen(geo);
    geo.computeBoundingSphere(); geo.computeBoundingBox();
  }
  for (const { m, y } of t.muskelTeile) m.position.y = muskel(m.position.x, y, m.position.z, k)[1];
}
// Normalen, an gleichen Punkten gemittelt (keine sichtbaren Nähte)
function normalen(geo) {
  geo.computeVertexNormals();
  const p = geo.attributes.position, n = geo.attributes.normal, summe = new Map(), key = i => `${Math.round(p.getX(i) * 2e4)},${Math.round(p.getY(i) * 2e4)},${Math.round(p.getZ(i) * 2e4)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), s = summe.get(k) || new THREE.Vector3(); s.x += n.getX(i); s.y += n.getY(i); s.z += n.getZ(i); summe.set(k, s); }
  for (const s of summe.values()) s.normalize();
  for (let i = 0; i < p.count; i++) { const s = summe.get(key(i)); n.setXYZ(i, s.x, s.y, s.z); }
  n.needsUpdate = true;
}
// Quader mit runden Kanten und genug Punkten auf den Flächen, damit er sich verformen lässt
function haubeGeo(b, h, l, r) {
  const geo = new THREE.BoxGeometry(b, h, l, 20, 14, 30), p = geo.attributes.position, v = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    q.set(THREE.MathUtils.clamp(v.x, r - b / 2, b / 2 - r), THREE.MathUtils.clamp(v.y, r - h / 2, h / 2 - r), THREE.MathUtils.clamp(v.z, r - l / 2, l / 2 - r));
    v.sub(q).normalize().multiplyScalar(r).add(q);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return geo;
}

// v2.0 Traktorgrösse: nur Lage und Massstab der Teile ändern sich, Lack, Spray, Text und Auspuff bleiben
export function setzeGroesse(t, m) {
  t.masse = m;
  setzeMuskeln(t, m.kraft);
  // Emblem vor dem Kühlergrill (Masse der Front in motorraum.js)
  t.emblemVorn.position.set(0, m.kraft ? 1.29 - 0.07 * m.kraft : 1.28, m.kraft > 0.5 ? -4.03 : m.kraft ? -3.95 : -3.845);
  // Text auf der Haube; bei den zwei grössten verdeckt das Vorderrad die Haube, dort steht er auf dem hinteren Kotflügel
  for (const n of t.textNetze) n.visible = n.userData.kotfluegel === (m.s >= 1.3);
  t.rumpf.scale.set(m.b, m.s, m.s);
  t.rumpf.position.y = m.hub;
  for (const r of [...t.hinten, ...t.vorne.map(v => v.rad)]) r.userData.zier.visible = m.s > 1;
  t.lrHalter.scale.set(0.9 * m.s / m.b, 0.9, 0.9);
  for (const v of t.vorne) {
    v.dreh.scale.set(m.bv / 0.42, m.rv / 0.58, m.rv / 0.58);
    v.dreh.position.set(v.seite * (m.aussen - 0.18 * m.b - m.bv / 2), m.rv, -m.radstand);
  }
  for (const h of t.hinten) h.position.set(h.userData.seite * (m.aussen - m.bh / 2), m.rh, 0);
  for (const h of t.hinten) h.scale.set(m.bh / 0.58, m.rh / 0.88, m.rh / 0.88);
  t.kupplung.scale.z = m.kupplung.z - 0.05;
  t.kupplung.position.z = m.kupplung.z / 2;
  t.kopf.position.set(0, m.augeY, m.augeZ);
}

// ---- Auspuffe: Standard, Chrom hoch, Gebogen mit Regenklappe, Doppelrohr (PLAN 16.12.2026) ----
function rohr(r, laenge, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, laenge, 12), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
function oeffnung(gruppe, x, y, z) {
  const o = new THREE.Object3D();
  o.position.set(x, y, z);
  gruppe.add(o);
  return o;
}
function baueAuspuffe(g, dunkel) {
  const chrom = new THREE.MeshStandardMaterial({ color: 0xe8ecf0, roughness: 0.22, metalness: 0.35, emissive: 0x2c3036 });
  const arten = {};
  const neu = name => { const gr = new THREE.Group(); gr.visible = false; g.add(gr); arten[name] = { gruppe: gr, oeffnungen: [] }; return arten[name]; };
  {
    const a = neu('standard');
    a.gruppe.add(rohr(0.06, 1.35, dunkel, 0.3, 2.25, -1.75));
    a.oeffnungen.push(oeffnung(a.gruppe, 0.3, 2.95, -1.75));
  }
  {
    const a = neu('chrom');
    a.gruppe.add(rohr(0.075, 1.75, chrom, 0.3, 2.45, -1.75));
    a.gruppe.add(rohr(0.09, 0.12, chrom, 0.3, 3.28, -1.75));           // Endstück etwas dicker
    a.oeffnungen.push(oeffnung(a.gruppe, 0.3, 3.36, -1.75));
  }
  let klappe;
  {
    const a = neu('gebogen');
    a.gruppe.add(rohr(0.065, 1.2, dunkel, 0.3, 2.175, -1.75));
    // Bogen nach vorne (weg von der Kabine, damit die Sicht frei bleibt), am Ende die Regenklappe
    const winkel = -0.9, l = 0.36;
    const oben = rohr(0.065, l, dunkel, 0.3, 2.775 + Math.cos(winkel) * l / 2, -1.75 + Math.sin(winkel) * l / 2);
    oben.rotation.x = winkel;
    a.gruppe.add(oben);
    const ende = new THREE.Vector3(0.3, 2.775 + Math.cos(winkel) * l, -1.75 + Math.sin(winkel) * l);
    const gelenk = new THREE.Group();
    gelenk.position.copy(ende);
    gelenk.rotation.x = winkel;
    klappe = new THREE.Group();          // Scharnier an der Hinterkante der Öffnung
    klappe.position.set(0, 0.005, 0.07);
    const blech = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.012, 14), dunkel);
    blech.position.set(0, 0, -0.07);
    blech.castShadow = true;
    klappe.add(blech);
    gelenk.add(klappe);
    a.gruppe.add(gelenk);
    a.oeffnungen.push(oeffnung(a.gruppe, ende.x, ende.y + 0.05, ende.z));
  }
  {
    const a = neu('doppel');
    for (const x of [-0.3, 0.3]) {
      a.gruppe.add(rohr(0.055, 1.35, dunkel, x, 2.25, -1.75));
      a.oeffnungen.push(oeffnung(a.gruppe, x, 2.95, -1.75));
    }
  }
  return { auspuffArten: arten, klappe };
}

export function setzeAuspuff(traktor, art) {
  if (!traktor.auspuffArten[art]) art = 'standard';
  for (const [name, a] of Object.entries(traktor.auspuffArten)) a.gruppe.visible = name === art;
  traktor.auspuffArt = art;
  traktor.auspuffOeffnungen = traktor.auspuffArten[art].oeffnungen;
}

// ---- Malflächen (v0.4): durchsichtige Schichten über dem Lack, je Fläche eine Leinwand ----
// Gleiche Pixeldichte überall (200 px je Meter), damit runde Pinsel rund bleiben.
export const PX_JE_M = 200;
const HAUBE = { z0: -3.795, z1: -1.045, cy: 1.36 };   // z0 vorne, z1 hinten (Werte aus der Haube oben)
const tVon = z => (z - HAUBE.z1) / (HAUBE.z0 - HAUBE.z1);  // 0 hinten .. 1 vorne
const haubeY = (xo, t) => HAUBE.cy + 0.31 - 0.14 * t - 0.5 * xo * xo;
const haubeX = (xo, t) => xo * (1 - 0.14 * t);

function leinwand(W, H) {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  // px: Bildpunkte je Meter beim Malen, fertig(): nach jeder Änderung aufrufen
  return { canvas, ctx: canvas.getContext('2d', { willReadFrequently: true }), tex, W, H, meshes: [], px: PX_JE_M, fertig: () => { tex.needsUpdate = true; } };
}
function schicht(tex, stufe) {
  return new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    roughness: 0.55, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2 - stufe * 2, polygonOffsetUnits: -2 - stufe * 2 });
}
// Gitter: pos(s, h) -> [x, y, z] mit s 0..1 (Bild links -> rechts) und h 0..1 (unten -> oben);
// bereich [x, y, w, h] in Bildpixeln (y von oben)
function gitter(nx, ny, pos, bereich, W, H) {
  const geo = new THREE.PlaneGeometry(1, 1, nx, ny);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  const [bx, by, bw, bh] = bereich;
  for (let i = 0; i < p.count; i++) {
    const s = uv.getX(i), h = uv.getY(i);
    const [x, y, z] = pos(s, h);
    p.setXYZ(i, x, y, z);
    uv.setXY(i, (bx + s * bw) / W, 1 - (by + (1 - h) * bh) / H);
  }
  geo.computeVertexNormals();
  return geo;
}
function flaecheMesh(g, l, geo, bereich, stufe = 0) {
  const m = new THREE.Mesh(geo, schicht(l.tex, stufe));
  m.userData.bereich = bereich;
  m.renderOrder = 2 + stufe;
  g.add(m);
  l.meshes.push(m);
  return m;
}

function baueFlaechen(g) {
  const flaechen = {};
  // Haube oben: Breite 0,64 m, Länge 2,51 m; Bild oben = vorne
  {
    const l = leinwand(128, 512), za = HAUBE.z1 - 0.12, zb = HAUBE.z0 + 0.12;
    const bereich = [0, 0, 128, Math.round((za - zb) * PX_JE_M)];
    flaecheMesh(g, l, gitter(16, 26, (s, h) => {
      const xo = -0.32 + 0.64 * s, z = za + (zb - za) * h, t = tVon(z);
      return [haubeX(xo, t), haubeY(xo, t) + 0.006, z];
    }, bereich, l.W, l.H), bereich).userData.haube = true;
    flaechen.oben = l;
  }
  // Seiten: Haube (oben im Bild) und Kotflügel-Seitenwand (unten im Bild); Bild links -> rechts so,
  // wie man von aussen draufschaut
  for (const [name, s0] of [['links', -1], ['rechts', 1]]) {
    const l = leinwand(512, 208);
    const vorne = HAUBE.z0 + 0.13, hinten = HAUBE.z1 - 0.13;
    const zEnt = s => (s0 < 0 ? vorne + (hinten - vorne) * s : hinten + (vorne - hinten) * s);
    // Haubenseite: senkrechter Teil und obere Rundung (Profil wie RoundedBox, Verformung wie die Haube)
    const bH = [0, 0, Math.round((hinten - vorne) * PX_JE_M), 104];
    flaecheMesh(g, l, gitter(26, 14, (s, h) => {
      const z = zEnt(s), t = tVon(z);
      let x, y, nx = 1, ny = 0;
      if (h <= 0.65) { x = 0.45; y = -0.18 + h / 0.65 * 0.36; }
      else { const f = (h - 0.65) / 0.35 * Math.PI / 2 * 0.9; x = 0.32 + 0.13 * Math.cos(f); y = 0.18 + 0.13 * Math.sin(f); nx = Math.cos(f); ny = Math.sin(f); }
      // senkrechte Fläche: Verformung linear von unten (0) bis zur oberen Kante; Rundung: voll
      const d = -0.14 * t - 0.5 * x * x;
      const Y = HAUBE.cy + y + (h <= 0.65 ? (y + 0.18) / 0.36 * d : d);
      return [s0 * (x * (1 - 0.14 * t) + nx * 0.006), Y + ny * 0.006, z];
    }, bH, l.W, l.H), bH).userData.haube = true;
    const bK = [0, 112, 340, 88];
    const zK = s => (s0 < 0 ? -0.83 + 1.7 * s : 0.87 - 1.7 * s);
    flaecheMesh(g, l, gitter(4, 1, (s, h) => [s0 * 1.395, 1.42 + 0.44 * h, zK(s)], bK, l.W, l.H), bK);
    flaechen[name] = l;
  }
  // Punkt auf der Haubenseite in der Höhe y (unten gerade, oben der Rundung folgend)
  const seite = (s0, y, z, ab) => {
    const t = tVon(z), kante = HAUBE.cy + 0.18 - 0.14 * t - 0.101, sinF = Math.max(0, Math.min(0.98, (y - kante) / 0.13));
    return [s0 * (haubeX(0.32 + 0.13 * Math.sqrt(1 - sinF * sinF), t) + ab), y + ab * sinF, z];
  };
  // Text auf beiden Haubenseiten (eine Leinwand für beide)
  const textLeinwand = leinwand(640, 76), bT = [0, 0, 640, 76], textNetze = [];
  for (const s0 of [-1, 1]) {
    const za = -2.98, zb = -1.38;
    const haube = flaecheMesh(g, textLeinwand, gitter(16, 8, (s, h) => seite(s0, 1.17 + 0.19 * h, s0 < 0 ? za + (zb - za) * s : zb + (za - zb) * s, 0.01), bT, 640, 76), bT, 1);
    const kot = flaecheMesh(g, textLeinwand, gitter(1, 1, (s, h) => [s0 * 1.399, 1.6 + 0.19 * h, s0 < 0 ? -0.78 + 1.6 * s : 0.82 - 1.6 * s], bT, 640, 76), bT, 1);
    haube.userData.haube = true; haube.userData.kotfluegel = false; kot.userData.kotfluegel = true;
    textNetze.push(haube, kot);
  }
  // v2.0 Emblem-Feld: einmal gemalt, vorne und auf beiden Haubenseiten sichtbar; gemalt wird auf dem vorderen
  const e = leinwand(256, 256), bE = [0, 0, 256, 256];
  e.anzeige = leinwand(256, 256);
  e.px = 500;
  const emblemVorn = flaecheMesh(g, e.anzeige, gitter(1, 1, (s, h) => [0.14 - 0.28 * s, -0.14 + 0.28 * h, 0], bE, 256, 256), bE, 2);
  e.meshes.push(emblemVorn);
  for (const s0 of [-1, 1]) {
    const za = -3.5, zb = -3.24;
    flaecheMesh(g, e.anzeige, gitter(8, 8, (s, h) => seite(s0, 1.15 + 0.26 * h, s0 < 0 ? za + (zb - za) * s : zb + (za - zb) * s, 0.01), bE, 256, 256), bE, 1).userData.haube = true;
  }
  flaechen.emblem = e;
  // Markenzeichen unten an der linken Kotflügel-Seitenwand
  {
    const l = leinwand(704, 64);
    flaecheMesh(g, l, gitter(1, 1, (s, h) => [-1.401, 1.445 + 0.1 * h, -0.55 + 1.1 * s], [0, 0, 704, 64], 704, 64), [0, 0, 704, 64], 2);
    marke(l, 44);
  }
  return { flaechen, textLeinwand, textNetze, emblemVorn };
}

// Markenzeichen „GiachenLor Traktor-Sim“, eingraviert wirkend, immer über Lack und Spray (PLAN 16.12.2026)
export const MARKE = 'GiachenLor Simulator';   // Gravur am Kotflügel (Wunsch Nutzer 17.12.2026)
function marke(l, groesse, kraeftig, text = MARKE) {
  const zeichne = (neu = text) => {
    text = neu;
    const c = l.ctx;
    c.clearRect(0, 0, l.W, l.H);
    c.font = `700 ${groesse}px Barlow, system-ui, sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = 'rgba(255,255,255,0.32)'; c.fillText(text, l.W / 2 + 2, l.H / 2 + 3);   // Lichtkante
    c.fillStyle = kraeftig ? 'rgba(20,24,30,0.92)' : 'rgba(0,0,0,0.55)'; c.fillText(text, l.W / 2, l.H / 2);   // Vertiefung
    l.tex.needsUpdate = true;
  };
  zeichne();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => zeichne());
  return zeichne;
}

// Schild auf dem Querrohr des Frontladers: zeigt zum Fahrer, gut lesbar, sobald der Lader angehoben ist
// (Wunsch Nutzer 16.12.2026). v2.0: zeigt die Version; Rückgabe: Funktion zum Setzen des Textes. schwinge: Gruppe des Laders, Querrohr bei z = rohrZ
export function laderSchild(schwinge, rohrZ) {
  const b = 1.2, h = 0.24, y = -0.19;   // unter dem Rohr: ragt bei gesenktem Lader nicht durch die Haube
  // helles Metallschild (leicht selbstleuchtend), damit die Schrift auch im Schatten lesbar bleibt
  const blech = new THREE.MeshStandardMaterial({ color: 0xdfe3e8, roughness: 0.35, metalness: 0.6, emissive: 0x4a4e54 });
  const platte = new THREE.Mesh(new THREE.BoxGeometry(b, h, 0.04), blech);
  platte.position.set(0, y, rohrZ);
  platte.castShadow = true;
  schwinge.add(platte);
  const l = leinwand(704, 128);
  flaecheMesh(schwinge, l, gitter(1, 1, (s, v) => [-b / 2 + 0.03 + (b - 0.06) * s, y - h / 2 + 0.02 + (h - 0.04) * v, rohrZ + 0.023],
    [0, 0, 704, 128], 704, 128), [0, 0, 704, 128], 2);
  return marke(l, 78, true, '');
}

// v2.0 Farben je Teil: eigene Farben gehen vor, sonst gilt die fertige Lackierung; danach zeigeSchaden aufrufen (Schaden-Farbton)
export function setzeFarben(traktor, lack, teile) {
  traktor.lackFarbe.set(teile.rumpf || lack.lack);
  traktor.dachMat.color.set(teile.dach || lack.dach);
  traktor.felgeMat.color.set(teile.felgen || 0xb4bac0);
  traktor.rahmenMat.color.set(teile.rahmen || 0x5d6267);
}

// Schaden sichtbar machen: Dellen/Kratzer, matterer Lack; ab v0.5 Scheibenrisse (ab 2) und schiefer Kotflügel (ab 3)
export function zeigeSchaden(traktor, stufe) {
  traktor.schaeden.forEach((m, i) => { m.visible = i < stufe * 2; });
  traktor.lackMat.color.copy(traktor.lackFarbe).multiplyScalar(1 - stufe * 0.05);
  traktor.lackMat.roughness = 0.42 + stufe * 0.07;
  const k = traktor.kotfluegelVorn;
  k.rotation.set(0.5, 0, stufe >= 3 ? -0.35 : 0);
  k.position.y = stufe >= 3 ? 1.5 : 1.6;
  zeichneRisse(traktor.riss, stufe);
}

// Risse: fester Zufall (immer dasselbe Bild), damit sie nicht bei jedem Anstossen springen
function zeichneRisse(r, stufe) {
  const art = stufe >= 4 ? 2 : stufe >= 2 ? 1 : 0;
  if (art === r.stufe) return;
  r.stufe = art;
  r.mesh.visible = art > 0;
  const c = r.ctx;
  c.clearRect(0, 0, 512, 320);
  if (!art) { r.tex.needsUpdate = true; return; }
  let s = 7;
  const zufall = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const linie = (x, y, w, laenge, stufen) => {
    c.beginPath(); c.moveTo(x, y);
    for (let i = 0; i < stufen; i++) {
      w += (zufall() - 0.5) * 0.6;
      x += Math.cos(w) * laenge / stufen; y += Math.sin(w) * laenge / stufen;
      c.lineTo(x, y);
    }
    c.stroke();
  };
  const stern = (x, y, strahlen, laenge) => {
    c.strokeStyle = 'rgba(235,240,245,0.85)'; c.lineWidth = 2;
    for (let i = 0; i < strahlen; i++) linie(x, y, i / strahlen * Math.PI * 2 + zufall() * 0.4, laenge * (0.6 + zufall() * 0.6), 6);
    c.fillStyle = 'rgba(235,240,245,0.6)';
    c.beginPath(); c.arc(x, y, 6, 0, Math.PI * 2); c.fill();
  };
  // Stufe 2–3: ein Einschlag rechts unten; ab 4: Spinnennetz mittig links plus mehr
  stern(380, 230, 7, 120);
  if (art === 2) {
    stern(170, 150, 12, 190);
    c.strokeStyle = 'rgba(235,240,245,0.55)'; c.lineWidth = 1.5;
    for (const rr of [30, 60, 95]) {
      c.beginPath();
      for (let i = 0; i <= 12; i++) {
        const w = i / 12 * Math.PI * 2, q = rr * (0.85 + zufall() * 0.3);
        const x = 170 + Math.cos(w) * q, y = 150 + Math.sin(w) * q;
        i ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.stroke();
    }
    stern(440, 70, 5, 90);
  }
  r.tex.needsUpdate = true;
}

// Tuning sichtbar: Turbo-Rohr ab Stufe 1, Hinterreifen je Stufe 12 % breiter (nach innen, Aussenkante bleibt)
export function zeigeTuning(traktor, tuning) {
  traktor.turbo.visible = tuning.turbo > 0;
  for (const r of traktor.hinten) {
    const w = traktor.masse.bh * (1 + 0.12 * tuning.reifen);
    r.scale.x = w / 0.58;
    r.position.x = r.userData.seite * (traktor.masse.aussen - w / 2);
  }
}

// Fahrmodell: einfache Spiellogik (PLAN: keine Physik-Engine)
const M = 7500, G = 9.81, LEISTUNG = 75000, HAFTUNG = 0.6;   // ca. 100 PS, mit Frontlader
// Überdrehen: rote Zone ab 2250/min, Rauch nach 5 s, Motor aus nach 12 s, je Mal 10 %, höchstens 50 %
export const UEBER = { rot: 2250, rauch: 5, aus: 12, schritt: 0.1, maxVerlust: 0.5 };
const ROLL = { strasse: 0.015, hof: 0.022, wiese: 0.035, feld: 0.055 };
const STRASSE_PLUS = 0.1;   // v2.0 (Nutzer 22.12.2026): auf Strassen 10 % schneller als abseits
const SCHADEN_JE_STUFE = 0.12, MIN_TEMPO = 5 / 3.6;   // v0.5 (PLAN 16.12.2026)

export class Fahrzeug {
  constructor(welt) {
    this.welt = welt;   // { hoehe, untergrund }
    this.masse = TRAKTOREN.hof.masse;   // v2.0: Traktorgrösse (von main gesetzt)
    this.verlust = 0;   // dauerhafter Leistungsverlust durch Überdrehen (0..0,5), bleibt bis zur Reparatur
    // v0.5: Tuning, Drossel, Schaden (von main gesetzt, PLAN 16.12.2026)
    this.tempoFaktor = 1;   // Tuning: Höchsttempo ×, 1 = 40 km/h im 4. Gang
    this.zugFaktor = 1;     // Tuning Motor/Turbo: Zugkraft ×
    this.park = 1;          // v2.0 Funpark: 1,5 = 50 % mehr Kraft und Tempo (die Drossel gilt weiter)
    this.strasse = 1;       // v2.0: 1..1,1 je nach Untergrund, geht sanft über (die Drossel gilt weiter)
    this.drossel = 0;       // km/h im 4. Gang, 0 = aus
    this.schaden = 0;       // Schadenstufe 0..5
    this.stotter = 0;       // laufendes Stottern (s)
    // v1.0 (PLAN 16.12.2026 „v1.0 Tank“): Tank 0..1, Verbrauch nach Last
    // v1.2 (PLAN 19.12.2026 „Tank leer“, ersetzt den Kriechgang): leer = Motor stottert und geht aus, startet nicht mehr
    this.tank = 1;
    this.dieselAus = false;   // Motor ging aus, weil der Tank leer ist
    this.lastFaktor = 1;    // schwere Geräte und Tuning brauchen mehr (von main gesetzt)
    this.extraWider = 0;    // Zusatzwiderstand in N (Grubber im Boden)
    this.reset(0, 0, 0);
  }
  get reserve() { return this.tank <= 0; }
  // Anteil der vollen Leistung durch Schaden und Überdrehen (je Stufe 12 % weniger)
  get zustand() { return Math.max(0, 1 - SCHADEN_JE_STUFE * this.schaden) * (1 - this.verlust); }
  // Tempofaktor aus Tuning und Drossel (Drossel begrenzt das Höchsttempo im 4. Gang)
  get faktorTuning() { const f = this.tempoFaktor * this.park * this.strasse; return this.drossel > 0 ? Math.min(f, this.drossel / VMAX_KMH[4]) : f; }
  // Höchsttempo eines Gangs (m/s) mit Tuning, Drossel, Schaden; nie unter 5 km/h (wenn der Gang so schnell kann)
  gangVmax(gang) {
    const basis = VMAX_KMH[gang] / 3.6;
    const vT = gang > 0 ? basis * this.faktorTuning : basis;
    return Math.max(vT * this.zustand, Math.min(vT, MIN_TEMPO));
  }
  // zurzeit erreichbares Höchsttempo im 4. Gang (km/h), für die Tacho-Marke
  get erreichbar() { return this.gangVmax(4) * 3.6; }
  reset(x, z, richtung) {
    this.x = x; this.z = z; this.richtung = richtung;
    this.v = 0;            // m/s, vorwärts positiv
    this.strasse = 1;
    this.lenk = 0;         // Radeinschlag (rad)
    this.motorAn = true;
    this.drehzahl = LEERLAUF;
    this.drehzahlRad = 0;
    this.last = 0;
    this.warnung = '';
    this.zieh = 0;         // Zeit unter Mindestdrehzahl (Abwürgen)
    this.abgewuergt = false;
    this.steigung = 0;
    this.ueber = 0;        // Zeit in der roten Zone (s)
    this.rauchNach = 0;    // Rauch läuft nach dem Abstellen noch nach (s)
    this.ueberhitzt = false;
    this.frei = false;     // v2.0 Spielgelände: Achsen folgen dem Boden nicht mehr starr (Springen)
    this.luft = false;     // beide Achsen in der Luft
    this.sprung = null;    // letzter Sprung { weite, wucht }, holt main ab
    this.feder = 0; this.federV = 0;
  }
  // v2.0 Flugphase (PLAN 22.12.2026 „v2.0 Spielgelände“): jede Achse fällt frei, sobald der Boden schneller wegfällt.
  // Rückgabe false: senkrechte Wand (Schanze von hinten oder von der Seite), dann nicht weiterfahren
  springen(dt) {
    const h = this.welt.hoehe, [fx, fz] = this.vorwaerts(), L = this.masse.radstand;
    if (!this.welt.imSpiel(this.x, this.z) && !this.luft) { this.frei = false; this.feder = 0; return true; }
    const bh = h(this.x, this.z), bv = h(this.x + fx * L, this.z + fz * L);
    if (!this.frei) { this.frei = true; this.yh = bh; this.yv = bv; this.vh = this.vv = 0; this.neig = 0; }
    if (bh - this.yh > 0.45 || bv - this.yv > 0.45) return false;
    const g = this.gezogen ? 26 : G;   // mit Anhänger nur leichtes Hüpfen
    const achse = (y, v, boden) => {
      const f = y + v * dt - g * dt * dt / 2;
      if (f > boden + 0.002) return [f, v - g * dt, true];
      return [boden, Math.max(-4, Math.min(8, (boden - y) / dt)), false];
    };
    const wucht = Math.max(0, -Math.min(this.vh, this.vv));
    let lh, lv;
    [this.yh, this.vh, lh] = achse(this.yh, this.vh, bh);
    [this.yv, this.vv, lv] = achse(this.yv, this.vv, bv);
    const luft = lh && lv;
    if (luft && !this.luft) this.absprung = { x: this.x, z: this.z };
    if (!luft && this.luft) {
      this.sprung = { weite: Math.hypot(this.x - this.absprung.x, this.z - this.absprung.z), wucht };
      this.federV = Math.min(2.2, wucht * 0.35);
    }
    this.luft = luft;
    // Federn: gedämpftes Einsinken nach der Landung
    this.federV += (-this.feder * 160 - this.federV * 9) * dt;
    this.feder = Math.max(-0.05, Math.min(0.16, this.feder + this.federV * dt));
    return true;
  }
  get rauch() { return this.ueber > UEBER.rauch || this.rauchNach > 0; }
  vorwaerts() { return [-Math.sin(this.richtung), -Math.cos(this.richtung)]; }

  schritt(dt, ein, getr) {
    const [fx, fz] = this.vorwaerts(), vorX = this.x, vorZ = this.z;
    const h = this.welt.hoehe;
    const L = this.masse.radstand;
    const boden = this.welt.untergrund(this.x, this.z);
    this.park = this.welt.imSpiel(this.x, this.z) ? 1.5 : 1;
    // Strassenzuschlag in etwa 1 s auf- und abbauen, damit der Motor beim Abbiegen ins Feld nicht überdreht
    const zuschlag = boden === 'strasse' && this.park === 1 ? 1 + STRASSE_PLUS : 1;
    this.strasse += Math.max(-STRASSE_PLUS * dt, Math.min(STRASSE_PLUS * dt, zuschlag - this.strasse));
    // Steigung in Fahrtrichtung (Mitte zwischen den Achsen)
    const mx = this.x + fx * L / 2, mz = this.z + fz * L / 2;
    const sinA = this.frei ? Math.sin(Math.atan2(this.yv - this.yh, L)) * (this.luft ? 0 : 1) : (h(mx + fx * 1.5, mz + fz * 1.5) - h(mx - fx * 1.5, mz - fz * 1.5)) / 3;
    this.steigung = sinA;

    // Tuning, Drossel, Schaden und Leistungsverlust bestimmen das Höchsttempo; Manuell in Gang 1–3 dreht der Motor bis
    // zur Abregeldrehzahl (rote Zone)
    const vmax = this.gangVmax(getr.gang);
    const rotMoeglich = getr.modus === 'M' && getr.gang >= 1 && getr.gang <= 3;
    const vGrenze = vmax * (rotMoeglich ? ABREGEL / NENN : 1);
    const richt = getr.gang < 0 ? -1 : 1;
    const anteil = Math.abs(this.v) / vmax;
    this.drehzahlRad = anteil * NENN;
    const gas = this.motorAn ? ein.gas : 0;

    // Drehmomentkurve über der radgebundenen Drehzahl (Kupplung schleift beim Anfahren)
    let kurve;
    if (this.drehzahlRad < 1000) kurve = 0.85;
    else if (this.drehzahlRad <= 2000) kurve = 1;
    else kurve = Math.max(0, 1 - (this.drehzahlRad - 2000) / (ABREGEL - 2000));

    // Manuell: hoher Gang beim Anfahren oder am Berg -> Abwürgen
    this.warnung = '';
    if (this.motorAn && getr.modus === 'M' && getr.gang >= 3 && gas > 0.2) {
      if (this.drehzahlRad < 900) this.warnung = 'runterschalten';
      if (this.drehzahlRad < 700) {
        this.zieh += dt;
        kurve *= 0.35;
        if (this.zieh > 1.2) { this.motorAn = false; this.abgewuergt = true; }
      } else this.zieh = Math.max(0, this.zieh - dt);
    } else this.zieh = Math.max(0, this.zieh - dt * 2);

    // Überdrehen (nur Manuell, PLAN 16.12.2026): rote Zone -> Rauch -> Motor aus, je Mal 10 % weniger Leistung
    this.rauchNach = Math.max(0, this.rauchNach - dt);
    if (this.motorAn && getr.modus === 'M' && this.drehzahlRad > UEBER.rot) {
      this.warnung = 'hochschalten';
      this.ueber += dt;
      if (this.ueber > UEBER.aus) {
        this.motorAn = false;
        this.ueberhitzt = true;
        this.verlust = Math.min(UEBER.maxVerlust, Math.round((this.verlust + UEBER.schritt) * 10) / 10);
        this.ueber = 0;
        this.rauchNach = 6;
      }
    } else this.ueber = Math.max(0, this.ueber - dt * 0.5);

    // Zugkraft: Leistung über dem Grund-Höchsttempo des Gangs (Tuning erhöht Tempo bei gleicher Zugkraft),
    // Motor/Turbo mehr Zug, Schaden/Verlust weniger (aber mind. so viel, dass 5 km/h erreichbar bleiben)
    // Anfahren (unter 4 km/h): mindestens 70 % Zug, damit auch ein stark beschädigter Traktor sofort anrollt (v1.0)
    const zugAnteil = Math.abs(this.v) < 1.1 ? Math.max(0.7, this.zustand) : Math.max(0.35, this.zustand);
    const fMax = Math.min(LEISTUNG * this.zugFaktor * this.masse.zug / getr.vmax() * 0.9 * zugAnteil, HAFTUNG * M * G) * this.park;
    // Stottern ab Schadenstufe 3: kurze Aussetzer beim Gasgeben
    this.stotter = Math.max(0, this.stotter - dt);
    if (this.motorAn && this.schaden >= 3 && gas > 0.1 && this.stotter === 0 && Math.random() < dt * (this.schaden - 2) * 0.35) this.stotter = 0.22;
    // v1.2: kurz vor leer stottert der Motor
    if (this.motorAn && this.tank < 0.012 && gas > 0.1 && this.stotter === 0 && Math.random() < dt * 1.5) this.stotter = 0.3;
    const fAntrieb = gas * fMax * kurve * richt * (this.stotter > 0 ? 0.15 : 1);
    const fHang = M * G * sinA;
    const crr = ROLL[boden] || 0.03;
    // Motor aus = Feststellbremse greift (kein Zurückrollen nach dem Abwürgen)
    const fWider = crr * M * G + ein.bremse * 0.65 * M * G + (gas < 0.05 && this.motorAn ? 1800 : 0) + (this.motorAn ? 0 : 0.7 * M * G) + this.extraWider;
    // Verbrauch: Volltank reicht etwa 35 Minuten Fahren (3–4 Aufgaben); Leerlauf wenig, Gas und Last mehr
    if (this.motorAn) this.tank = Math.max(0, this.tank - (0.15 + 0.85 * gas * this.lastFaktor) / 1200 * dt);
    if (this.motorAn && this.tank <= 0) { this.motorAn = false; this.dieselAus = true; }

    const fNetto = fAntrieb - fHang;
    if (this.luft) { /* in der Luft: weder Antrieb noch Bremse */ }
    else if (!(this.v === 0 && Math.abs(fNetto) <= fWider)) {
      this.v += fNetto / M * dt;
      const brems = fWider / M * dt;   // Widerstände wirken gegen die Bewegung, nie darüber hinaus
      if (Math.abs(this.v) <= brems) this.v = 0;
      else this.v -= Math.sign(this.v) * brems;
    }
    // Abregeln: nicht schneller als der Gang erlaubt (in Gangrichtung)
    if (!this.luft && this.v * richt > vGrenze) this.v = richt * Math.max(vGrenze, Math.abs(this.v) - 3 * dt);

    // Motor-Anzeige
    this.last = gas;
    this.drehzahl = this.motorAn ? Math.min(ABREGEL, Math.max(LEERLAUF + gas * 350, this.drehzahlRad)) : 0;

    // Lenkung (Fahrradmodell)
    // max. 35 Grad (grosse Traktoren mehr, damit der Wendekreis nicht zu gross wird); ab 25 km/h sanfter, bei 100 km/h noch 30 % (v0.5)
    const kmh = Math.abs(this.v) * 3.6;
    const ziel = ein.lenk * this.masse.lenkMax * (1 - 0.7 * Math.min(1, Math.max(0, (kmh - 25) / 75)));
    this.lenk += (ziel - this.lenk) * Math.min(1, dt * 8);
    if (!this.luft) this.richtung -= this.v / L * Math.tan(this.lenk) * dt;   // positiver Einschlag = rechts
    this.x += fx * this.v * dt;
    this.z += fz * this.v * dt;
    if (!this.springen(dt)) { this.x = vorX; this.z = vorZ; this.v = 0; }
  }

  // Lage im Gelände
  setzeLage(gruppe) {
    const h = this.welt.hoehe;
    const [fx, fz] = this.vorwaerts();
    const rx = -fz, rz = fx;   // rechts
    const hh = this.frei ? this.yh : h(this.x, this.z);
    const L = this.masse.radstand, B = this.masse.spur / 2;
    const hv = this.frei ? this.yv : h(this.x + fx * L, this.z + fz * L);
    const hr = h(this.x + rx * B, this.z + rz * B);
    const hl = h(this.x - rx * B, this.z - rz * B);
    let neig = Math.atan2(hr - hl, 2 * B);
    if (this.frei) neig = this.neig += ((this.luft ? 0 : Math.max(-0.25, Math.min(0.25, neig))) - this.neig) * 0.12;   // Kanten der Schanzen weich
    gruppe.position.set(this.x, hh - (this.frei ? this.feder : 0), this.z);
    gruppe.rotation.set(Math.atan2(hv - hh, L), this.richtung, neig);
  }
}
