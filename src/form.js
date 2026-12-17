// Abgerundete Quader für Traktor, Lader und Anhänger (Nutzerwunsch 16.12.2026: Kanten wie bei Gas und Bremse)
// RoundedBoxGeometry gehört zu Three.js (gleiche Quelle wie three selbst, kein zusätzlicher Download).
// Radius je nach Teilgrösse: höchstens 8 cm, sehr dünne Teile bleiben eckig. Gleiche Masse teilen sich eine Geometrie.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const vorrat = new Map();

export function rundGeo(b, h, t, radius) {
  const r = radius !== undefined ? radius : Math.min(0.08, Math.min(b, h, t) * 0.35);
  const schluessel = `${b}|${h}|${t}|${r}`;
  let g = vorrat.get(schluessel);
  if (!g) {
    g = r < 0.012 ? new THREE.BoxGeometry(b, h, t) : new RoundedBoxGeometry(b, h, t, 2, r);
    vorrat.set(schluessel, g);
  }
  return g;
}

export function box(b, h, t, mat, x, y, z) {
  const m = new THREE.Mesh(rundGeo(b, h, t), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
