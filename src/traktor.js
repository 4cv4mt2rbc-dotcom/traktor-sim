// Traktor: Modell (im Code gebaut, ohne Marken) und Fahrmodell (PLAN Abschnitt 3)
import * as THREE from 'three';
import { LEERLAUF, NENN, ABREGEL, VMAX_KMH } from './getriebe.js';
import { box } from './form.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Masse: Ursprung am Boden unter der Hinterachse, vorne = -z
export const MASSE = { radstand: 2.6, spur: 1.9, augeY: 2.48, augeZ: 0.15 };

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
  return g;
}

export function baueTraktor(lack) {
  const lackMat = new THREE.MeshStandardMaterial({ color: lack, roughness: 0.42, metalness: 0.25 });
  const grau = new THREE.MeshStandardMaterial({ color: 0x5d6267, roughness: 0.6, metalness: 0.35 });
  const dunkel = new THREE.MeshStandardMaterial({ color: 0x1f2226, roughness: 0.7, metalness: 0.2 });
  const reifen = new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.95 });
  const felge = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.5, metalness: 0.5 });
  const dachMat = new THREE.MeshStandardMaterial({ color: 0xd5d8dc, roughness: 0.8 });
  const led = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf2f6ff, emissiveIntensity: 1.2 });

  const g = new THREE.Group();
  g.rotation.order = 'YXZ';

  // Rahmen und Motorhaube (lang, schmal, nach vorne leicht abfallend)
  g.add(box(0.72, 0.42, 3.3, grau, 0, 0.92, -2.05));
  const hg = new RoundedBoxGeometry(0.9, 0.62, 2.75, 4, 0.13);
  const p = hg.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i), t = (-z + 1.375) / 2.75;   // 0 hinten, 1 vorne
    const x = p.getX(i);
    p.setX(i, x * (1 - 0.14 * t));
    // Oberseite gewölbt und nach vorne abfallend
    if (p.getY(i) > 0) p.setY(i, p.getY(i) - 0.14 * t - 0.5 * x * x);
  }
  hg.computeVertexNormals();
  const haube = new THREE.Mesh(hg, lackMat);
  haube.position.set(0, 1.36, -2.42);
  haube.castShadow = true;
  g.add(haube);
  g.add(box(0.74, 0.46, 0.06, dunkel, 0, 1.28, -3.8));              // Grill
  g.add(box(0.56, 0.03, 0.1, led, 0, 1.52, -3.68));                 // LED-Streifen
  g.add(box(0.13, 0.07, 0.06, led, -0.28, 1.4, -3.81));
  g.add(box(0.13, 0.07, 0.06, led, 0.28, 1.4, -3.81));

  // Vorderachse mit lenkbaren Rädern und Kotflügeln
  const vorne = [];
  for (const s of [-1, 1]) {
    const dreh = new THREE.Group();
    dreh.position.set(s * MASSE.spur / 2, 0.58, -MASSE.radstand);
    const r = rad(0.58, 0.42, reifen, felge);
    dreh.add(r);
    dreh.add(box(0.5, 0.05, 1.15, grau, 0, 0.66, 0));
    g.add(dreh);
    vorne.push({ dreh, rad: r });
  }
  g.add(box(MASSE.spur - 0.3, 0.16, 0.2, grau, 0, 0.58, -MASSE.radstand));

  // Hinterräder mit Kotflügeln in Lackfarbe
  const hinten = [];
  let kotfluegelVorn;   // rechts vorne am Hinterrad: hängt ab Schadenstufe 3 schief (v0.5)
  for (const s of [-1, 1]) {
    const r = rad(0.88, 0.58, reifen, felge);
    r.position.set(s * 1.05, 0.88, 0);
    r.userData.seite = s;
    g.add(r);
    hinten.push(r);
    g.add(box(0.66, 0.06, 1.95, lackMat, s * 1.05, 1.86, 0.02));
    const vorn = box(0.66, 0.5, 0.06, lackMat, s * 1.05, 1.6, -0.95);
    vorn.rotation.x = 0.5;
    g.add(vorn);
    if (s > 0) kotfluegelVorn = vorn;
  }
  // Seitenwände der hinteren Kotflügel (v0.4: Malfläche, links unten das Markenzeichen)
  for (const s of [-1, 1]) g.add(box(0.04, 0.44, 1.7, lackMat, s * 1.37, 1.64, 0.02));
  g.add(box(1.4, 0.5, 1.0, grau, 0, 0.95, 0.05));      // Getriebeblock
  g.add(box(0.5, 0.18, 0.4, dunkel, 0, 0.62, 0.72));   // Anhängerkupplung (v0.3)

  // Kabine
  const kab = new THREE.Group();
  kab.add(box(1.52, 0.1, 1.72, dunkel, 0, 1.32, -0.1));                  // Boden
  for (const [x, z] of [[-0.8, -1.08], [0.8, -1.08], [-0.8, 0.78], [0.8, 0.78]]) {
    kab.add(box(0.06, 1.75, 0.06, dunkel, x, 2.2, z));                    // Säulen
  }
  kab.add(box(1.76, 0.12, 2.12, dachMat, 0, 3.1, -0.15));                // Dach
  kab.add(box(1.6, 0.05, 0.05, dunkel, 0, 3.03, -1.1));                  // Oberkante Frontscheibe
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
  kab.add(lrHalter);

  g.add(kab);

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
    const chrom = new THREE.MeshStandardMaterial({ color: 0xdfe4ea, roughness: 0.15, metalness: 1 });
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
  kopf.position.set(0, MASSE.augeY, MASSE.augeZ);
  g.add(kopf);

  g.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  // Malschichten erst nach receiveShadow (durchsichtige Schichten werfen keine Schatten)
  const { flaechen, textLeinwand } = baueFlaechen(g);
  const t = { gruppe: g, vorne, hinten, kopf, lackMat, dachMat, lenkrad, schaeden, lackFarbe: new THREE.Color(lack),
    auspuffArten, klappe, flaechen, textLeinwand, turbo, riss, kotfluegelVorn };
  setzeAuspuff(t, 'standard');
  return t;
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
  const chrom = new THREE.MeshStandardMaterial({ color: 0xe8ecf0, roughness: 0.12, metalness: 1 });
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
  return { canvas, ctx: canvas.getContext('2d'), tex, W, H, meshes: [] };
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
    flaecheMesh(g, l, gitter(6, 18, (s, h) => {
      const xo = -0.32 + 0.64 * s, z = za + (zb - za) * h, t = tVon(z);
      return [haubeX(xo, t), haubeY(xo, t) + 0.006, z];
    }, bereich, l.W, l.H), bereich);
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
    flaecheMesh(g, l, gitter(16, 8, (s, h) => {
      const z = zEnt(s), t = tVon(z);
      let x, y, nx = 1, ny = 0;
      if (h <= 0.65) { x = 0.45; y = -0.18 + h / 0.65 * 0.36; }
      else { const f = (h - 0.65) / 0.35 * Math.PI / 2 * 0.9; x = 0.32 + 0.13 * Math.cos(f); y = 0.18 + 0.13 * Math.sin(f); nx = Math.cos(f); ny = Math.sin(f); }
      // senkrechte Fläche: Verformung linear von unten (0) bis zur oberen Kante; Rundung: voll
      const d = -0.14 * t - 0.5 * x * x;
      const Y = HAUBE.cy + y + (h <= 0.65 ? (y + 0.18) / 0.36 * d : d);
      return [s0 * (x * (1 - 0.14 * t) + nx * 0.006), Y + ny * 0.006, z];
    }, bH, l.W, l.H), bH);
    const bK = [0, 112, 340, 88];
    const zK = s => (s0 < 0 ? -0.83 + 1.7 * s : 0.87 - 1.7 * s);
    flaecheMesh(g, l, gitter(4, 1, (s, h) => [s0 * 1.395, 1.42 + 0.44 * h, zK(s)], bK, l.W, l.H), bK);
    flaechen[name] = l;
  }
  // Text auf beiden Haubenseiten (eine Leinwand für beide)
  const textLeinwand = leinwand(640, 48);
  for (const s0 of [-1, 1]) {
    const za = -2.95, zb = -1.35;
    const zEnt = s => (s0 < 0 ? za + (zb - za) * s : zb + (za - zb) * s);
    flaecheMesh(g, textLeinwand, gitter(10, 1, (s, h) => {
      const z = zEnt(s), t = tVon(z);
      return [s0 * (haubeX(0.45, t) + 0.008), 1.21 + 0.12 * h, z];
    }, [0, 0, 640, 48], 640, 48), [0, 0, 640, 48], 1);
  }
  // Markenzeichen unten an der linken Kotflügel-Seitenwand
  {
    const l = leinwand(704, 64);
    flaecheMesh(g, l, gitter(1, 1, (s, h) => [-1.401, 1.445 + 0.1 * h, -0.55 + 1.1 * s], [0, 0, 704, 64], 704, 64), [0, 0, 704, 64], 2);
    marke(l, 44);
  }
  return { flaechen, textLeinwand };
}

// Markenzeichen „GiachenLor Traktor-Sim“, eingraviert wirkend, immer über Lack und Spray (PLAN 16.12.2026)
export const MARKE = 'GiachenLor Simulator';   // Gravur und Frontlader-Schild (Wunsch Nutzer 17.12.2026, vorher „GiachenLor Traktor-Sim“)
export const MARKE_LADER = MARKE;
function marke(l, groesse, kraeftig, text = MARKE) {
  const zeichne = () => {
    const c = l.ctx;
    c.clearRect(0, 0, l.W, l.H);
    c.font = `700 ${groesse}px Barlow, system-ui, sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = 'rgba(255,255,255,0.32)'; c.fillText(text, l.W / 2 + 2, l.H / 2 + 3);   // Lichtkante
    c.fillStyle = kraeftig ? 'rgba(20,24,30,0.92)' : 'rgba(0,0,0,0.55)'; c.fillText(text, l.W / 2, l.H / 2);   // Vertiefung
    l.tex.needsUpdate = true;
  };
  zeichne();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(zeichne);
}

// Schild auf dem Querrohr des Frontladers: zeigt zum Fahrer, gut lesbar, sobald der Lader angehoben ist
// (Wunsch Nutzer 16.12.2026). schwinge: Gruppe des Laders, Querrohr bei z = rohrZ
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
  marke(l, 66, true, MARKE_LADER);
}

// Lackierung wechseln (Hof-Laden, v0.3); danach zeigeSchaden aufrufen, damit der Schaden-Farbton stimmt
export function setzeLack(traktor, lack) {
  traktor.lackFarbe.set(lack.lack);
  traktor.dachMat.color.set(lack.dach);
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
    const f = 1 + 0.12 * tuning.reifen, w = 0.58 * f;
    r.scale.x = f;
    r.position.x = r.userData.seite * (1.34 - w / 2);
  }
}

// Fahrmodell: einfache Spiellogik (PLAN: keine Physik-Engine)
const M = 7500, G = 9.81, LEISTUNG = 75000, HAFTUNG = 0.6;   // ca. 100 PS, mit Frontlader
// Überdrehen: rote Zone ab 2250/min, Rauch nach 5 s, Motor aus nach 12 s, je Mal 10 %, höchstens 50 %
export const UEBER = { rot: 2250, rauch: 5, aus: 12, schritt: 0.1, maxVerlust: 0.5 };
const ROLL = { strasse: 0.015, hof: 0.022, wiese: 0.035, feld: 0.055 };
const SCHADEN_JE_STUFE = 0.12, MIN_TEMPO = 5 / 3.6;   // v0.5 (PLAN 16.12.2026)

export class Fahrzeug {
  constructor(welt) {
    this.welt = welt;   // { hoehe, untergrund }
    this.verlust = 0;   // dauerhafter Leistungsverlust durch Überdrehen (0..0,5), bleibt bis zur Reparatur
    // v0.5: Tuning, Drossel, Schaden (von main gesetzt, PLAN 16.12.2026)
    this.tempoFaktor = 1;   // Tuning: Höchsttempo ×, 1 = 40 km/h im 4. Gang
    this.zugFaktor = 1;     // Tuning Motor/Turbo: Zugkraft ×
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
  get faktorTuning() { return this.drossel > 0 ? Math.min(this.tempoFaktor, this.drossel / VMAX_KMH[4]) : this.tempoFaktor; }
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
  }
  get rauch() { return this.ueber > UEBER.rauch || this.rauchNach > 0; }
  vorwaerts() { return [-Math.sin(this.richtung), -Math.cos(this.richtung)]; }

  schritt(dt, ein, getr) {
    const [fx, fz] = this.vorwaerts();
    const h = this.welt.hoehe;
    const L = 2.6;
    // Steigung in Fahrtrichtung (Mitte zwischen den Achsen)
    const mx = this.x + fx * L / 2, mz = this.z + fz * L / 2;
    const sinA = (h(mx + fx * 1.5, mz + fz * 1.5) - h(mx - fx * 1.5, mz - fz * 1.5)) / 3;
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
    const fMax = Math.min(LEISTUNG * this.zugFaktor / getr.vmax() * 0.9 * zugAnteil, HAFTUNG * M * G);
    // Stottern ab Schadenstufe 3: kurze Aussetzer beim Gasgeben
    this.stotter = Math.max(0, this.stotter - dt);
    if (this.motorAn && this.schaden >= 3 && gas > 0.1 && this.stotter === 0 && Math.random() < dt * (this.schaden - 2) * 0.35) this.stotter = 0.22;
    // v1.2: kurz vor leer stottert der Motor
    if (this.motorAn && this.tank < 0.012 && gas > 0.1 && this.stotter === 0 && Math.random() < dt * 1.5) this.stotter = 0.3;
    const fAntrieb = gas * fMax * kurve * richt * (this.stotter > 0 ? 0.15 : 1);
    const fHang = M * G * sinA;
    const crr = ROLL[this.welt.untergrund(this.x, this.z)] || 0.03;
    // Motor aus = Feststellbremse greift (kein Zurückrollen nach dem Abwürgen)
    const fWider = crr * M * G + ein.bremse * 0.65 * M * G + (gas < 0.05 && this.motorAn ? 1800 : 0) + (this.motorAn ? 0 : 0.7 * M * G) + this.extraWider;
    // Verbrauch: Volltank reicht etwa 35 Minuten Fahren (3–4 Aufgaben); Leerlauf wenig, Gas und Last mehr
    if (this.motorAn) this.tank = Math.max(0, this.tank - (0.15 + 0.85 * gas * this.lastFaktor) / 1200 * dt);
    if (this.motorAn && this.tank <= 0) { this.motorAn = false; this.dieselAus = true; }

    const fNetto = fAntrieb - fHang;
    if (!(this.v === 0 && Math.abs(fNetto) <= fWider)) {
      this.v += fNetto / M * dt;
      const brems = fWider / M * dt;   // Widerstände wirken gegen die Bewegung, nie darüber hinaus
      if (Math.abs(this.v) <= brems) this.v = 0;
      else this.v -= Math.sign(this.v) * brems;
    }
    // Abregeln: nicht schneller als der Gang erlaubt (in Gangrichtung)
    if (this.v * richt > vGrenze) this.v = richt * Math.max(vGrenze, Math.abs(this.v) - 3 * dt);

    // Motor-Anzeige
    this.last = gas;
    this.drehzahl = this.motorAn ? Math.min(ABREGEL, Math.max(LEERLAUF + gas * 350, this.drehzahlRad)) : 0;

    // Lenkung (Fahrradmodell)
    // max. 35 Grad; ab 25 km/h sanfter, bei 100 km/h noch 30 % (v0.5)
    const kmh = Math.abs(this.v) * 3.6;
    const ziel = ein.lenk * 0.61 * (1 - 0.7 * Math.min(1, Math.max(0, (kmh - 25) / 75)));
    this.lenk += (ziel - this.lenk) * Math.min(1, dt * 8);
    this.richtung -= this.v / L * Math.tan(this.lenk) * dt;   // positiver Einschlag = rechts
    this.x += fx * this.v * dt;
    this.z += fz * this.v * dt;
  }

  // Lage im Gelände
  setzeLage(gruppe) {
    const h = this.welt.hoehe;
    const [fx, fz] = this.vorwaerts();
    const rx = -fz, rz = fx;   // rechts
    const hh = h(this.x, this.z);
    const hv = h(this.x + fx * 2.6, this.z + fz * 2.6);
    const hr = h(this.x + rx * 0.95, this.z + rz * 0.95);
    const hl = h(this.x - rx * 0.95, this.z - rz * 0.95);
    gruppe.position.set(this.x, hh, this.z);
    gruppe.rotation.set(Math.atan2(hv - hh, 2.6), this.richtung, Math.atan2(hr - hl, 1.9));
  }
}
