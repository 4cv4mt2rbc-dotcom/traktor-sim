// Spielwelt: Gelände, Strassen, Felder, Hof, Steigung, Himmel (PLAN Abschnitt 2/3)
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { zusammenfassen } from './zusammenfassen.js';
import { baueWerkstatt, baueScheune, baueTankstelle, baueDekoration, HALLE, HAEUSER, NACHBARHOEFE } from './gebaeude.js';
import { SPIEL, BAHN, aufBahn, spielHoehe, wellen, imSpiel, baueSchanzen, bauePark, baueBerge, wiesenBaeume } from './landschaft.js';
export { HALLE, SPIEL, BAHN, imSpiel };

// Masse in Metern; x = Osten, z = Süden
export const HUEGEL = { x: 165, z: 70, hoehe: 13, sx: 50, sz: 42 };   // grösste Steigung ca. 19 %
export const ZIEL = { x: 160, z: 70, radius: 14 };
export const START = { x: -24, z: 0, richtung: -Math.PI / 2 }; // Blick nach Osten

// Rundballen auf dem Stoppelfeld (Auftrag v0.2)
export const BALLEN_PLAETZE = [[48, -96], [70, -62], [92, -104], [104, -48], [58, -38], [116, -84]];
// Scheune: Mitte (-32, -12), 22 × 13 m, Tor (7 m) nach Osten; Lagerfläche innen, Pfeilziel kurz hinter dem Tor
const SCHEUNE = { x: -32, z: -12, bx: 22, bz: 13, tor: 7 };
export const SCHEUNE_LAGER = { x0: -42.4, x1: -21.4, z0: -17.9, z1: -6.1, zielX: -27, zielZ: -12 };
// v2.0 Werkstatt: Halle (HALLE in gebaeude.js) und Vorplatz; hier wird gekauft, lackiert, getunt, repariert
export const WERKSTATT = { x0: -42, x1: -18, z0: 12, z1: 24 };

// v1.0 neue Orte (PLAN Entscheidungen 16.12.2026 „v1.0 Welt“), Welt etwa 600 × 480 m; v2.0: im Süden 80 m mehr für den Funpark
export const GRENZE = { x0: -300, x1: 300, z0: -240, z1: 320 };
export const ORTE = {
  tankstelle: { x0: -12, x1: -2, z0: 5, z1: 13, name: 'Tankstelle' },
  sandplatz: { x0: -14, x1: -3, z0: 17, z1: 28, name: 'Sandplatz' },
  holzplatz: { x0: -15, x1: -2, z0: -25, z1: -14, name: 'Holzplatz' },
  stall: { x0: -44, x1: -34, z0: 46, z1: 58, tor: { x: -42, z: 52 }, name: 'Stall' },          // Lieferplatz vor dem Stalltor
  muehle: { x0: 28, x1: 52, z0: -184, z1: -172, name: 'Mühle' },                                // Paletten abholen
  wasserstelle: { x0: -124, x1: -112, z0: -47, z1: -33, name: 'Wasserstelle' },
  traenke: { x0: -184, x1: -173, z0: 104, z1: 118, name: 'Tränke' },
  weide: { x0: -262, x1: -186, z0: 40, z1: 130, gatter: { x: -186, z: 82, breite: 7.5 } },
  sandgrube: { x0: -255, x1: -185, z0: -140, z1: -62, haufen: { x: -218, z: -100, r: 6 } },
  holz: { x0: 182, x1: 202, z0: -132, z1: -98 },                                               // Stämme am Waldrand
  grubberfeld: { x0: 20, x1: 80, z0: 70, z1: 130 },
  // Rundkurs auf der Ringstrasse: Start/Ziel im Süden, Kontrollpunkte an den Ecken (im Uhrzeigersinn von oben gesehen)
  rundkurs: { start: { x: 40, z: 160 }, punkte: [{ x: 160, z: 160 }, { x: 160, z: -160 }, { x: -80, z: -160 }, { x: -80, z: 160 }], r: 14 }
};
export const imBereich = (b, x, z) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1;

// Höhe des Geländes an (x, z); v2.0: hoehe mit Spielgelände (Wellen, Schanzen), grund ohne
export const hoehe = (x, z) => grund(x, z) + spielHoehe(x, z);
function grund(x, z) {
  const dx = x - HUEGEL.x, dz = z - HUEGEL.z;
  const h = HUEGEL.hoehe * Math.exp(-(dx * dx) / (2 * HUEGEL.sx ** 2) - (dz * dz) / (2 * HUEGEL.sz ** 2));
  return h + 0.15 * Math.sin(x * 0.05) * Math.cos(z * 0.04);
}

export const STRASSEN = [
  // [x0, z0, x1, z1, richtung] richtung 'x' = verläuft Ost-West, 'z' = Nord-Süd
  [-84, -164, 164, -156, 'x'],
  [-84, 156, 164, 164, 'x'],
  [-84, -156, -76, 156, 'z'],
  [156, -156, 164, 156, 'z'],
  [-76, -4, -46, 4, 'x'],
  [4, -4, 156, 4, 'x'],
  // v1.0: Weg nach Westen (Weide, Sandgrube, Wasserstelle), Abzweige zur Mühle und zum Wald
  [-162, -4, -84, 4, 'x'],
  [-170, -150, -162, 140, 'z'],
  [36, -184, 44, -164, 'z'],
  [164, -119, 182, -111, 'x']
];
export const FELDER = [
  { x0: 20, z0: -130, x1: 130, z1: -20, art: 'stoppel' },
  { x0: 20, z0: 20, x1: 130, z1: 130, art: 'acker' }
];
export const HOF = { x0: -46, z0: -26, x1: 10, z1: 30 };

// Untergrund für den Rollwiderstand
export function untergrund(x, z) {
  for (const s of STRASSEN) if (x >= s[0] && x <= s[2] && z >= s[1] && z <= s[3]) return 'strasse';
  if (x >= HOF.x0 && x <= HOF.x1 && z >= HOF.z0 && z <= HOF.z1) return 'hof';
  if (imBereich(ORTE.sandgrube, x, z)) return 'feld';
  if (imSpiel(x, z)) return aufBahn(x, z) ? 'strasse' : 'hof';
  for (const f of FELDER) if (x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1) return 'feld';
  return 'wiese';
}

function leinwand(w, h, zeichne, wdh) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  zeichne(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (wdh) t.repeat.set(wdh, wdh);
  return t;
}

function punkte(g, w, h, n, farben, groesse) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = farben[(Math.random() * farben.length) | 0];
    const s = 1 + Math.random() * groesse;
    g.fillRect(Math.random() * w, Math.random() * h, s, s);
  }
}

const TEX = {
  wiese: () => leinwand(256, 256, (g, w, h) => {
    g.fillStyle = '#5b8a37'; g.fillRect(0, 0, w, h);
    punkte(g, w, h, 9000, ['#4f7c2f', '#679a40', '#71a34a', '#4a7329', '#82ad55'], 2);
  }),
  stoppel: () => leinwand(256, 256, (g, w, h) => {
    g.fillStyle = '#c6af66'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) { g.fillStyle = 'rgba(150,125,60,0.35)'; g.fillRect(x, 0, 16, h); }
    punkte(g, w, h, 7000, ['#b39a52', '#d4bf7a', '#a88e48', '#dcc98a'], 2);
  }),
  acker: () => leinwand(256, 256, (g, w, h) => {
    g.fillStyle = '#6c4d31'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) { g.fillStyle = '#5a3f27'; g.fillRect(x, 0, 7, h); g.fillStyle = '#7e5c3c'; g.fillRect(x + 8, 0, 3, h); }
    punkte(g, w, h, 5000, ['#4f3722', '#87653f', '#5e4329'], 2);
  }),
  kies: () => leinwand(256, 256, (g, w, h) => {
    g.fillStyle = '#8b857a'; g.fillRect(0, 0, w, h);
    punkte(g, w, h, 9000, ['#76716a', '#a19b8f', '#6a655e', '#b3ada0', '#948d80'], 3);
  }),
  strasse: () => leinwand(128, 256, (g, w, h) => {
    g.fillStyle = '#5c5f63'; g.fillRect(0, 0, w, h);
    punkte(g, w, h, 4000, ['#53565a', '#686b70', '#4b4e52'], 2);
    g.fillStyle = '#e8e8e2'; g.fillRect(5, 0, 4, h); g.fillRect(w - 9, 0, 4, h);
    g.fillRect(w / 2 - 2, 0, 4, h / 2);
  }),
  holz: () => leinwand(256, 256, (g, w, h) => {
    g.fillStyle = '#8a3324'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) { g.fillStyle = '#6e2619'; g.fillRect(x, 0, 2, h); }
    punkte(g, w, h, 2500, ['#7d2d20', '#96402f'], 2);
  }),
  sand: () => leinwand(256, 256, (g, w, h) => {
    g.fillStyle = '#d8bf86'; g.fillRect(0, 0, w, h);
    punkte(g, w, h, 9000, ['#c9ad70', '#e3cf9c', '#bfa063', '#ead8a8'], 2);
  }),
  blech: () => leinwand(128, 128, (g, w, h) => {
    g.fillStyle = '#7c8186'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 8) { g.fillStyle = '#6b7075'; g.fillRect(x, 0, 3, h); }
  })
};

// Fläche, die dem Gelände folgt
function flaeche(x0, z0, x1, z1, schritt, versatz, uv, mat, h = grund) {
  const nx = Math.max(1, Math.ceil((x1 - x0) / schritt));
  const nz = Math.max(1, Math.ceil((z1 - z0) / schritt));
  const pos = [], uvs = [], idx = [];
  for (let i = 0; i <= nx; i++) {
    for (let j = 0; j <= nz; j++) {
      const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz;
      pos.push(x, h(x, z) + versatz, z);
      const [u, v] = uv(x, z);
      uvs.push(u, v);
    }
  }
  const k = (i, j) => i * (nz + 1) + j;
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      idx.push(k(i, j), k(i, j + 1), k(i + 1, j));
      idx.push(k(i + 1, j), k(i, j + 1), k(i + 1, j + 1));
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  return m;
}

function material(tex, rauh, extra) {
  return new THREE.MeshStandardMaterial(Object.assign({ map: tex, roughness: rauh, metalness: 0 }, extra || {}));
}

export function baueWelt(szene, renderer) {
  const hindernisse = [], vorher = new Set(szene.children);

  // Himmel
  const himmel = new Sky();
  himmel.scale.setScalar(4500);
  const u = himmel.material.uniforms;
  u.turbidity.value = 4; u.rayleigh.value = 1.4; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.8;
  const sonne = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(52), THREE.MathUtils.degToRad(215));
  u.sunPosition.value.copy(sonne);
  szene.add(himmel);
  szene.fog = new THREE.Fog(0xc9d9e4, 140, 460);

  // Licht (v2.0: mehr Himmelslicht und helleres Bodenlicht, damit Schattenseiten und Schilder lesbar sind)
  szene.add(new THREE.HemisphereLight(0xe4eeff, 0xa39a80, 2.0));
  const licht = new THREE.DirectionalLight(0xfff4e0, 2.2);
  licht.position.copy(sonne).multiplyScalar(80);
  licht.castShadow = true;
  licht.shadow.mapSize.set(1024, 1024);
  const sc = licht.shadow.camera;
  sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.near = 1; sc.far = 220;
  licht.shadow.bias = -0.0006;
  szene.add(licht, licht.target);

  // Gelände
  const tw = TEX.wiese();
  szene.add(flaeche(GRENZE.x0 - 10, GRENZE.z0 - 10, GRENZE.x1 + 10, GRENZE.z1 + 10, 5, 0, (x, z) => [x / 6, z / 6], material(tw, 0.95)));
  const rand = new THREE.Mesh(new THREE.RingGeometry(420, 1800, 48), new THREE.MeshStandardMaterial({ color: 0x55802f, roughness: 1 }));
  rand.rotation.x = -Math.PI / 2; rand.position.y = -0.4;
  szene.add(rand);
  const rand2 = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({ color: 0x55802f, roughness: 1 }));
  rand2.rotation.x = -Math.PI / 2; rand2.position.y = -0.45;
  szene.add(rand2);

  const versatzMat = (tex, rauh) => material(tex, rauh, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

  // Felder
  const ts = TEX.stoppel(), ta = TEX.acker();
  for (const f of FELDER) {
    const mat = versatzMat(f.art === 'stoppel' ? ts : ta, 1);
    szene.add(flaeche(f.x0, f.z0, f.x1, f.z1, 4, 0.03, (x, z) => [x / 8, z / 8], mat));
  }

  // Hof
  szene.add(flaeche(HOF.x0, HOF.z0, HOF.x1, HOF.z1, 4, 0.04, (x, z) => [x / 5, z / 5], versatzMat(TEX.kies(), 0.9)));

  // Strassen
  const tsx = TEX.strasse();
  const matS = versatzMat(tsx, 0.85);
  for (const s of STRASSEN) {
    const [x0, z0, x1, z1, r] = s;
    const uv = r === 'z' ? (x, z) => [(x - x0) / (x1 - x0), z / 10] : (x, z) => [(z - z0) / (z1 - z0), x / 10];
    szene.add(flaeche(x0, z0, x1, z1, 3, 0.06, uv, matS));
  }

  // Spielgelände: heller Boden mit Wellen
  szene.add(flaeche(SPIEL.x0, SPIEL.z0, SPIEL.x1, SPIEL.z1, 2, 0.03, (x, z) => [x / 7, z / 7], material(TEX.sand(), 1, { color: 0xf2dcae, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    (x, z) => grund(x, z) + wellen(x, z)));
  szene.add(flaeche(-170, 140, -162, 151, 3, 0.03, (x, z) => [x / 5, z / 5], versatzMat(TEX.kies(), 0.9)));   // Zufahrt zum Funpark
  // Zufahrten zu den Nachbarhöfen
  for (const N of NACHBARHOEFE) szene.add(flaeche(N.x - 4, N.s > 0 ? 164 : N.z + 1, N.x + 4, N.s > 0 ? N.z - 1 : -164, 4, 0.03, (x, z) => [x / 5, z / 5], versatzMat(TEX.kies(), 0.9)));

  // Gebäude
  const holz = material(TEX.holz(), 0.85);
  const blech = new THREE.MeshStandardMaterial({ map: TEX.blech(), roughness: 0.5, metalness: 0.4 });
  const dunkel = new THREE.MeshStandardMaterial({ color: 0x24211e, roughness: 1 });

  function gebaeude(cx, cz, bx, by, bz, dach, tor) {
    const g = new THREE.Group();
    const y0 = hoehe(cx, cz) - 1;
    const wand = new THREE.Mesh(new THREE.BoxGeometry(bx, by + 1, bz), holz);
    wand.position.set(0, (by + 1) / 2, 0);
    wand.castShadow = wand.receiveShadow = true;
    g.add(wand);
    if (dach === 'giebel') {
      const s = new THREE.Shape();
      s.moveTo(-bz / 2 - 0.6, 0); s.lineTo(bz / 2 + 0.6, 0); s.lineTo(0, bz * 0.36); s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: bx + 1.2, bevelEnabled: false });
      geo.translate(0, 0, -(bx + 1.2) / 2);
      geo.rotateY(Math.PI / 2);
      const d = new THREE.Mesh(geo, blech);
      d.position.y = by + 1;
      d.castShadow = true;
      g.add(d);
    } else {
      const d = new THREE.Mesh(new THREE.BoxGeometry(bx + 1, 0.3, bz + 1.2), blech);
      d.position.y = by + 1.3;
      d.rotation.x = 0.08;
      d.castShadow = true;
      g.add(d);
    }
    const t = new THREE.Mesh(new THREE.PlaneGeometry(tor[0], tor[1]), dunkel);
    t.position.set(bx / 2 + 0.02, 1 + tor[1] / 2, 0);
    t.rotation.y = Math.PI / 2;
    g.add(t);
    g.position.set(cx, y0, cz);
    szene.add(g);
    hindernisse.push({ art: 'box', x0: cx - bx / 2, x1: cx + bx / 2, z0: cz - bz / 2, z1: cz + bz / 2 });
    return g;
  }
  // v2.0: Scheune, Werkstatt-Halle, Nachbarhöfe und Weiler (gebaeude.js)
  const scheune = baueScheune(szene, hindernisse, hoehe, SCHEUNE, holz, blech);
  {
    const L = SCHEUNE_LAGER;   // Lagerfläche innen sichtbar markieren
    const lager = new THREE.Mesh(new THREE.PlaneGeometry(L.x1 - L.x0 - 1, L.z1 - L.z0 - 1),
      new THREE.MeshStandardMaterial({ color: 0xc9ad62, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    lager.rotation.x = -Math.PI / 2;
    lager.position.set((L.x0 + L.x1) / 2, hoehe(SCHEUNE.x, SCHEUNE.z) + 0.09, (L.z0 + L.z1) / 2);
    lager.receiveShadow = true;
    szene.add(lager);
  }
  const werkstatt = baueWerkstatt(szene, hindernisse, hoehe);
  baueDekoration(szene, hindernisse, hoehe);
  baueSchanzen(szene, hoehe);
  const berge = baueBerge(szene);

  // Bäume entlang der Ringstrasse
  const baeume = [];
  let zufall = 7;
  const rnd = () => { zufall = (zufall * 9301 + 49297) % 233280; return zufall / 233280; };
  for (let x = -70; x <= 150; x += 22) {
    const a = [x + rnd() * 6, -174 - rnd() * 8], b = [x + rnd() * 6, 174 + rnd() * 8];
    const hof = (p, N) => Math.abs(p[0] - N.x - 4) < 30;   // Platz für die Nachbarhöfe
    if (Math.abs(a[0] - 40) > 14 && !hof(a, NACHBARHOEFE[1])) baeume.push(a);   // Abzweig zur Mühle frei
    if (!hof(b, NACHBARHOEFE[0])) baeume.push(b);
  }
  for (let z = -140; z <= 140; z += 24) {
    const a = [-94 - rnd() * 8, z + rnd() * 6], b = [174 + rnd() * 8, z + rnd() * 6];
    if (Math.abs(a[1]) > 12) baeume.push(a);                                 // Weg nach Westen frei
    if (Math.abs(b[1] - 70) > 40 && Math.abs(b[1] + 115) > 14) baeume.push(b);   // Hügel und Weg zum Wald frei
  }
  // v1.0 Wald im Osten (Stämme liegen am Waldrand)
  for (let i = 0; i < 150; i++) {
    const x = 206 + rnd() * 84, z = -225 + rnd() * 190;
    if (z > -136 && z < -94 && x < 222) continue;
    baeume.push([x, z]);
  }
  // ein paar Bäume an der Weide
  for (let z = 36; z <= 134; z += 14) baeume.push([-270 - rnd() * 6, z + rnd() * 4]);
  // v2.0 einzelne Bäume in den Wiesen, nicht auf Wegen, Plätzen und neben Häusern
  baeume.push(...wiesenBaeume(rnd, (x, z) => {
    for (const [dx, dz] of [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]]) if (untergrund(x + dx, z + dz) !== 'wiese') return false;
    for (const o of Object.values(ORTE)) if (o.x0 !== undefined && x > o.x0 - 8 && x < o.x1 + 8 && z > o.z0 - 8 && z < o.z1 + 8) return false;
    return HAEUSER.every(h => Math.hypot(h[0] - x, h[1] - z) > 14) && NACHBARHOEFE.every(N => Math.hypot(N.x + 4 - x, N.z - z) > 32) && Math.hypot(x - HUEGEL.x, z - HUEGEL.z) > 50 && Math.hypot(x + 136, z + 40) > 16;
  }));
  const stamm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.32, 3.2, 7), new THREE.MeshStandardMaterial({ color: 0x5a4130, roughness: 1 }), baeume.length);
  const krone = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.8, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), baeume.length);
  const m4 = new THREE.Matrix4(), gruenton = new THREE.Color();
  baeume.forEach(([x, z], i) => {
    const y = hoehe(x, z);
    const s = 0.8 + rnd() * 0.5;
    m4.makeScale(s, s, s).setPosition(x, y + 1.6 * s, z); stamm.setMatrixAt(i, m4);
    m4.makeScale(s, s * (0.95 + rnd() * 0.45), s).setPosition(x, y + 4.4 * s, z); krone.setMatrixAt(i, m4);
    krone.setColorAt(i, gruenton.setHSL(0.25 + rnd() * 0.08, 0.36 + rnd() * 0.14, 0.24 + rnd() * 0.12));
    hindernisse.push({ art: 'kreis', x, z, r: 0.6 });
  });
  stamm.castShadow = krone.castShadow = true;
  szene.add(stamm, krone);

  // Zielmarke auf dem Hügel
  const fahne = new THREE.Group();
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4, 8), new THREE.MeshStandardMaterial({ color: 0xdddddd }));
  mast.position.y = 2;
  const tuch = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.9), new THREE.MeshStandardMaterial({ color: 0xe8862a, side: THREE.DoubleSide }));
  tuch.position.set(0.7, 3.5, 0);
  fahne.add(mast, tuch);
  fahne.position.set(ZIEL.x + 6, hoehe(ZIEL.x + 6, ZIEL.z), ZIEL.z);
  szene.add(fahne);
  hindernisse.push({ art: 'kreis', x: ZIEL.x + 6, z: ZIEL.z, r: 0.3 });

  // ---- v1.0 neue Orte ----
  const bodenRahmen = (b, farbe) => {
    const y = hoehe((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2) + 0.1;
    const mat = new THREE.MeshStandardMaterial({ color: farbe, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const bx = b.x1 - b.x0, bz = b.z1 - b.z0, mx = (b.x0 + b.x1) / 2, mz = (b.z0 + b.z1) / 2;
    for (const [w, t, x, z] of [[bx, 0.35, mx, b.z0], [bx, 0.35, mx, b.z1], [0.35, bz, b.x0, mz], [0.35, bz, b.x1, mz]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, t), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, hoehe(x, z) + 0.1 || y, z);
      szene.add(m);
    }
  };
  // v2.0: alle Tafeln auf einem gemeinsamen Bild (ein Zeichenbefehl); von beiden Seiten richtig lesbar (F6)
  const TB = 256, TH = 96, SPALTEN = 4, ZEILEN = 5, tafeln = [];
  const tafelBild = document.createElement('canvas'); tafelBild.width = TB * SPALTEN; tafelBild.height = TH * ZEILEN;
  const tafelTex = new THREE.CanvasTexture(tafelBild); tafelTex.colorSpace = THREE.SRGBColorSpace; tafelTex.anisotropy = 4;
  const tafelMat = new THREE.MeshStandardMaterial({ map: tafelTex, roughness: 0.7 });
  const tafelnZeichnen = () => {
    const g = tafelBild.getContext('2d');
    tafeln.forEach(({ text, farbe }, i) => {
      const px = (i % SPALTEN) * TB, py = Math.floor(i / SPALTEN) * TH;
      g.fillStyle = farbe; g.fillRect(px, py, TB, TH);
      g.fillStyle = '#1b1e22'; g.font = '700 50px Barlow, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, px + TB / 2, py + 50, 236);
    });
    tafelTex.needsUpdate = true;
  };
  // Brett mit Vorder- und Rückseite, Ausschnitt i aus dem gemeinsamen Bild
  const tafelBrett = (text, farbe, b, h) => {
    const i = tafeln.push({ text, farbe }) - 1, g = new THREE.Group();
    const u0 = (i % SPALTEN) / SPALTEN, v1 = 1 - Math.floor(i / SPALTEN) / ZEILEN;
    for (const s of [1, -1]) {
      const geo = new THREE.PlaneGeometry(b, h), uv = geo.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) / SPALTEN, v1 - (1 - uv.getY(k)) / ZEILEN);
      const m = new THREE.Mesh(geo, tafelMat);
      m.position.z = s * 0.08; if (s < 0) m.rotation.y = Math.PI;
      g.add(m);
    }
    return g;
  };
  const tafel = (text, x, z, farbe = '#e8b520', rotY = 0, hoeheM = 2.6) => {
    const t = new THREE.Group();
    const brett = tafelBrett(text, farbe, 2.4, 0.9);
    brett.position.y = hoeheM;
    const kante = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.94, 0.14), new THREE.MeshStandardMaterial({ color: 0x3a3f45 }));
    kante.position.y = hoeheM;
    const pfosten = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, hoeheM, 6), new THREE.MeshStandardMaterial({ color: 0x6b5a45 }));
    pfosten.position.y = hoeheM / 2;
    t.add(brett, kante, pfosten);
    t.position.set(x, hoehe(x, z), z);
    t.rotation.y = rotY;
    szene.add(t);
    hindernisse.push({ art: 'kreis', x, z, r: 0.25 });
  };
  const O = ORTE;
  // Lieferplätze mit Rahmen und Tafel
  bodenRahmen(O.tankstelle, 0x3d7fd9);
  bodenRahmen(O.sandplatz, 0xe8b520); tafel('Sandplatz', O.sandplatz.x1 + 1, O.sandplatz.z1 - 1, '#e8b520', Math.PI / 2);
  bodenRahmen(O.holzplatz, 0xe8b520); tafel('Holzplatz', O.holzplatz.x1 + 1, O.holzplatz.z0 + 1, '#e8b520', Math.PI / 2);
  bodenRahmen(O.stall, 0xe8b520);
  bodenRahmen(O.muehle, 0xe8b520);
  bodenRahmen(O.wasserstelle, 0x3d7fd9);
  bodenRahmen(O.traenke, 0x3d7fd9);

  baueTankstelle(szene, hindernisse, hoehe, O.tankstelle, tafelBrett);
  hindernisse.push(...bauePark(szene, hoehe, tafelBrett));
  // Stall (Tor nach Osten) und Mühle
  gebaeude(O.stall.x0 - 7, (O.stall.z0 + O.stall.z1) / 2, 14, 4.5, 11, 'giebel', [4.5, 3.5]);
  tafel('Stall', O.stall.x0 + 1, O.stall.z0 - 1.5, '#e8b520', Math.PI / 2);
  gebaeude((O.muehle.x0 + O.muehle.x1) / 2, O.muehle.z0 - 7, 22, 7, 12, 'giebel', [6, 4.5]);
  tafel('Mühle', O.muehle.x1 + 1.5, O.muehle.z1 - 1, '#e8b520', Math.PI / 2);

  // Wasserstelle: Teich und Zapfstelle
  {
    const W = O.wasserstelle, tx = W.x0 - 12, tz = (W.z0 + W.z1) / 2;
    const teich = new THREE.Mesh(new THREE.CircleGeometry(9, 32), new THREE.MeshStandardMaterial({ color: 0x3f7fa8, roughness: 0.15, metalness: 0.2,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    teich.rotation.x = -Math.PI / 2; teich.position.set(tx, hoehe(tx, tz) + 0.12, tz); szene.add(teich);
    hindernisse.push({ art: 'kreis', x: tx, z: tz, r: 8.5 });
    const rohr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.4, 8), new THREE.MeshStandardMaterial({ color: 0x5d6267, metalness: 0.5, roughness: 0.4 }));
    rohr.position.set(W.x0 - 1, hoehe(W.x0 - 1, tz) + 1.2, tz); szene.add(rohr);
    hindernisse.push({ art: 'kreis', x: W.x0 - 1, z: tz, r: 0.3 });
    tafel('Wasser', W.x0 - 1, W.z0 - 1, '#3d7fd9', Math.PI / 2);
  }

  // Weide: Zaun mit Gatter im Osten, Tränke ausserhalb
  const holzZaun = new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 0.9 });
  const zaun = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 4));
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n;
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.4, 0.15), holzZaun);
      p.position.set(x, hoehe(x, z) + 0.7, z); szene.add(p);
    }
    for (const yy of [0.55, 1.1]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, L), holzZaun);
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      r.position.set(mx, hoehe(mx, mz) + yy, mz);
      r.rotation.y = Math.atan2(x1 - x0, z1 - z0);
      szene.add(r);
    }
    hindernisse.push({ art: 'box', x0: Math.min(x0, x1) - 0.1, x1: Math.max(x0, x1) + 0.1, z0: Math.min(z0, z1) - 0.1, z1: Math.max(z0, z1) + 0.1 });
  };
  const Wd = O.weide, G = Wd.gatter;
  zaun(Wd.x0, Wd.z0, Wd.x1, Wd.z0); zaun(Wd.x0, Wd.z1, Wd.x1, Wd.z1); zaun(Wd.x0, Wd.z0, Wd.x0, Wd.z1);
  zaun(Wd.x1, Wd.z0, Wd.x1, G.z - G.breite / 2); zaun(Wd.x1, G.z + G.breite / 2, Wd.x1, Wd.z1);
  // Gatter: dreht um den nördlichen Pfosten, offen = 90° nach aussen
  const gatter = { offen: false, gruppe: new THREE.Group(), hind: { art: 'box', x0: G.x - 0.15, x1: G.x + 0.15, z0: G.z - G.breite / 2, z1: G.z + G.breite / 2 } };
  {
    const gelb = new THREE.MeshStandardMaterial({ color: 0xe8b520, roughness: 0.6, metalness: 0.2 });
    for (const yy of [0.35, 0.75, 1.15]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, G.breite), gelb); s.position.set(0, yy, G.breite / 2); gatter.gruppe.add(s); }
    for (const zz of [0.1, G.breite / 2, G.breite - 0.1]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.2, 0.08), gelb); s.position.set(0, 0.75, zz); gatter.gruppe.add(s); }
    gatter.gruppe.position.set(G.x, hoehe(G.x, G.z), G.z - G.breite / 2);
    szene.add(gatter.gruppe);
    hindernisse.push(gatter.hind);
    gatter.setze = offen => {
      gatter.offen = offen;
      gatter.gruppe.rotation.y = offen ? Math.PI / 2 : 0;   // schwingt nach Osten auf
      gatter.hind.aus = offen;
    };
  }
  tafel('Weide', Wd.x1 + 1.5, G.z - G.breite / 2 - 2, '#7bd14a', Math.PI / 2);
  {
    const Tr = O.traenke, z = (Tr.z0 + Tr.z1) / 2;
    const trog = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 3.2), new THREE.MeshStandardMaterial({ color: 0x7c8186, metalness: 0.4, roughness: 0.5 }));
    trog.position.set(Wd.x1 - 0.8, hoehe(Wd.x1, z) + 0.35, z); szene.add(trog);
    tafel('Tränke', Tr.x1 + 0.5, Tr.z0 - 1, '#3d7fd9', Math.PI / 2);
  }

  // Sandgrube: Sandboden und Haufen
  {
    const S = O.sandgrube, H = S.haufen;
    szene.add(flaeche(S.x0, S.z0, S.x1, S.z1, 4, 0.03, (x, z) => [x / 6, z / 6], versatzMat(TEX.sand(), 1)));
    const kegel = new THREE.Mesh(new THREE.ConeGeometry(H.r, 3.2, 28), material(TEX.sand(), 1));
    kegel.position.set(H.x, hoehe(H.x, H.z) + 1.5, H.z); kegel.castShadow = kegel.receiveShadow = true; szene.add(kegel);
    hindernisse.push({ art: 'kreis', x: H.x, z: H.z, r: H.r - 1.6, haufen: true });
    tafel('Sandgrube', S.x1 + 2, (S.z0 + S.z1) / 2, '#e8b520', Math.PI / 2);
  }
  tafel('Wald', O.holz.x0 - 2, O.holz.z1 + 4, '#7bd14a', Math.PI / 2);

  // Rundkurs: Start/Ziel-Bogen über der Südstrasse
  {
    const R = O.rundkurs.start;
    const weiss = new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.5 });
    for (const dz of [-5.5, 5.5]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 7.4, 0.4), weiss);   // v2.0: Durchfahrt 5,7 m für den Monstertraktor
      p.position.set(R.x, hoehe(R.x, R.z + dz) + 3.7, R.z + dz); szene.add(p);
      hindernisse.push({ art: 'kreis', x: R.x, z: R.z + dz, r: 0.4 });
    }
    const c = document.createElement('canvas'); c.width = 512; c.height = 96;
    const g = c.getContext('2d');
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#1b1c1e' : '#f4f4f2'; g.fillRect(i * 32, 0, 32, 18); g.fillRect(i * 32, 78, 32, 18); g.fillStyle = i % 2 ? '#f4f4f2' : '#1b1c1e'; }
    g.fillStyle = '#e5483b'; g.fillRect(0, 18, 512, 60);
    g.fillStyle = '#fff'; g.font = '700 50px Barlow, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Start / Ziel', 256, 50);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const bandMat = new THREE.MeshStandardMaterial({ map: tex });
    for (const s of [1, -1]) {   // zwei Seiten, beide richtig lesbar (F6)
      const band = new THREE.Mesh(new THREE.PlaneGeometry(11.4, 2.1), bandMat);
      band.position.set(R.x + s * 0.03, hoehe(R.x, R.z) + 6.8, R.z); band.rotation.y = s * Math.PI / 2; szene.add(band);
    }
    // Ziellinie am Boden
    const linie = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 8), new THREE.MeshStandardMaterial({ color: 0xf4f4f2, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
    linie.rotation.x = -Math.PI / 2; linie.position.set(R.x, hoehe(R.x, R.z) + 0.12, R.z); szene.add(linie);
  }

  // Weltgrenze (Rechteck)
  hindernisse.push({ art: 'grenze', ...GRENZE });

  tafelnZeichnen();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(tafelnZeichnen);

  // v2.0: feste Teile zusammenfassen (Himmel, Licht, Bäume, Berge, Gatter und Teile, die ausgeblendet werden, bleiben einzeln)
  const einzeln = new Set([himmel, gatter.gruppe, berge, scheune.oben, ...werkstatt.teile]);
  zusammenfassen(szene, szene.children.filter(o => !vorher.has(o) && !einzeln.has(o) && !o.isLight && !o.isInstancedMesh && o !== licht.target));

  return { hindernisse, licht, gatter, flaeche, versatzMat, halle: werkstatt.teile, schritt: werkstatt.schritt,
    // Dächer, die in der Aussenansicht stören, wenn der Traktor darunter steht
    daecher: [{ teile: werkstatt.oben, x0: HALLE.x0, x1: HALLE.x1 + 3, z0: HALLE.z0, z1: HALLE.z1 },
      { teile: [scheune.oben], x0: SCHEUNE.x - SCHEUNE.bx / 2, x1: SCHEUNE.x + SCHEUNE.bx / 2 + 3, z0: SCHEUNE.z - SCHEUNE.bz / 2, z1: SCHEUNE.z + SCHEUNE.bz / 2 }] };
}
