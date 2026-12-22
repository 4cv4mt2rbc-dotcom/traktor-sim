// v2.0 Kabine und Dach der grösseren Traktoren (Nutzerwunsch 22.12.2026): zweiter Traktor mit rundem Dach, dritter und vierter
// zusätzlich mit Überstand, Lampen und Rundumlicht. Der erste behält seine schlichte Kabine (traktor.js).
// Rumpf-Koordinaten wie in traktor.js, vorne = -z. Dachhöhe so, dass der Monstertraktor durch alle Tore passt.
import * as THREE from 'three';
import { box } from './form.js';
import { zusammenfassen } from './zusammenfassen.js';

// Scheiben und Spiegelgehäuse: nur für Kameras ausserhalb der Kabine sichtbar
export const EBENE_AUSSEN = 2;
// u: Unterkante Dach, b/vorn/hinten: Dachmasse, d: Dicke, w: Wölbung, s: Säulenstärke, lampen vorne, licht: Rundumlichter
const STIL = {
  feld: { u: 3.08, b: 1.92, vorn: -1.3, hinten: 1.0, d: 0.13, w: 0.13, s: 0.075, lampen: 2, licht: 0 },
  gross: { u: 3.14, b: 2.1, vorn: -1.47, hinten: 1.12, d: 0.15, w: 0.1, s: 0.095, lampen: 4, licht: 1, blende: true },
  monster: { u: 3.17, b: 2.3, vorn: -1.55, hinten: 1.26, d: 0.16, w: 0.08, s: 0.12, lampen: 6, licht: 2, blende: true, stufe: true }
};

// Dach: runde Kanten, oben gewölbt, Ecken von oben gesehen abgerundet
function dachGeo(b, h, l, woelbung) {
  const r = h * 0.48, geo = new THREE.BoxGeometry(b, h, l, 16, 4, 18), p = geo.attributes.position, v = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    q.set(THREE.MathUtils.clamp(v.x, r - b / 2, b / 2 - r), THREE.MathUtils.clamp(v.y, r - h / 2, h / 2 - r), THREE.MathUtils.clamp(v.z, r - l / 2, l / 2 - r));
    v.sub(q).normalize().multiplyScalar(r).add(q);
    const x = v.x / (b / 2), z = v.z / (l / 2);
    p.setXYZ(i, v.x * (1 - 0.1 * z ** 4), v.y + (v.y > 0 ? woelbung * (1 - x * x) * (1 - z * z * z * z) : 0), v.z * (1 - 0.07 * x ** 4));
  }
  geo.computeVertexNormals();
  return geo;
}

function baue(art, dachMat) {
  const st = STIL[art], g = new THREE.Group(), fest = new THREE.Group(), aussen = new THREE.Group(), glasTeile = new THREE.Group();
  const dunkel = new THREE.MeshStandardMaterial({ color: 0x1b1e22, roughness: 0.55, metalness: 0.25 });
  const led = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf2f6ff, emissiveIntensity: 1.2 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xff8a1a, emissive: 0xff6a00, emissiveIntensity: 0.8, roughness: 0.4 });
  const glas = new THREE.MeshStandardMaterial({ color: 0x9fc4cf, transparent: true, opacity: 0.3, roughness: 0.08, metalness: 0.3, depthWrite: false });
  const teil = (b, h, t, mat, x, y, z, ziel = fest) => { const m = box(b, h, t, mat, x, y, z); ziel.add(m); return m; };
  const rund = (r, l, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 16), mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; fest.add(m); return m; };
  const dach = (b, h, l, w, y, z) => { const m = new THREE.Mesh(dachGeo(b, h, l, w), dachMat); m.position.set(0, y, z); m.castShadow = true; fest.add(m); };

  // Säulen: vorne gerade, hinten schräg nach aussen gestellt
  const u = st.u + 0.03, x = 0.84, hoch = u - 1.32;
  for (const s of [-1, 1]) {
    teil(st.s, hoch, st.s, dunkel, s * x, 1.32 + hoch / 2, -1.1);
    teil(st.s, hoch, st.s * 1.3, dunkel, s * x, 1.32 + hoch / 2, 0.82).rotation.x = 0.07;
    teil(0.05, 0.07, 1.95, dunkel, s * x, u - 0.04, -0.14);              // Dachholm
    teil(0.05, 0.52, 0.72, dunkel, s * x, 1.6, -0.72);                   // Türunterteil
    // Aussenspiegel, von innen übernimmt der echte Spiegel
    teil(0.3, 0.04, 0.04, dunkel, s * (x + 0.15), 2.85, -1.32, aussen);
    teil(0.27, 0.56, 0.1, dunkel, s * (x + 0.36), 2.62, -1.42, aussen);
    teil(0.012, 1.15, 1.72, glas, s * x, 2.5, -0.14, glasTeile);
  }
  teil(1.64, 0.08, 0.07, dunkel, 0, u - 0.04, -1.1);
  teil(1.64, 0.08, 0.07, dunkel, 0, u - 0.04, 0.88);
  teil(1.6, 1.15, 0.012, glas, 0, 2.5, -1.1, glasTeile);
  teil(1.6, 1.15, 0.012, glas, 0, 2.5, 0.86, glasTeile);

  // Dach
  const l = st.hinten - st.vorn, mz = (st.hinten + st.vorn) / 2, oben = st.u + st.d + st.w;
  dach(st.b, st.d, l, st.w, st.u + st.d / 2, mz);
  if (st.stufe) dach(st.b * 0.66, 0.1, l * 0.6, 0.04, oben - 0.03, mz + 0.05);          // zweite Stufe
  if (st.blende) teil(st.b * 0.82, 0.07, 0.1, dunkel, 0, st.u - 0.005, st.vorn + 0.13);   // Blende unter dem Überstand
  // Lampen vorne, bei Überstand unter der Dachkante eingelassen, dazu Arbeitslicht hinten
  for (let i = 0; i < st.lampen; i++) {
    const lx = st.lampen === 2 ? (i ? 0.72 : -0.72) : (i - (st.lampen - 1) / 2) * (st.b * 0.8 / st.lampen);
    teil(0.17, 0.085, 0.05, dunkel, lx, st.u + st.d * 0.5, st.vorn + 0.02);
    teil(0.14, 0.06, 0.05, led, lx, st.u + st.d * 0.5, st.vorn + 0.008);
  }
  for (const s of [-1, 1]) teil(0.16, 0.07, 0.05, led, s * 0.68, st.u + st.d * 0.5, st.hinten - 0.015);
  // Rundumlicht hinten auf dem Dach
  for (let i = 0; i < st.licht; i++) {
    const lx = st.licht === 1 ? -0.72 : (i ? 0.78 : -0.78), y = st.u + st.d + st.w * 0.4;
    rund(0.05, 0.05, dunkel, lx, y + 0.01, 0.6);
    rund(0.048, 0.1, orange, lx, y + 0.08, 0.6);
  }
  zusammenfassen(g, [fest], true);
  const a = new THREE.Group(), sch = new THREE.Group();
  zusammenfassen(a, [aussen], true); zusammenfassen(sch, [glasTeile], true);
  g.traverse(o => { if (o.isMesh && (o.material === led || o.material === orange)) o.castShadow = false; });
  for (const gr of [a, sch]) gr.traverse(o => { if (o.isMesh) o.layers.set(EBENE_AUSSEN); });
  g.add(a, sch);
  g.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  sch.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = false; o.renderOrder = 4; } });
  return g;
}

export class Kabine {
  constructor(traktor) { this.t = traktor; this.arten = {}; }
  setze(art) {
    for (const g of Object.values(this.arten)) g.visible = false;
    this.t.kabineHof.visible = !STIL[art];
    if (!STIL[art]) return;
    if (!this.arten[art]) { this.arten[art] = baue(art, this.t.dachMat); this.t.rumpf.add(this.arten[art]); }
    this.arten[art].visible = true;
  }
}
