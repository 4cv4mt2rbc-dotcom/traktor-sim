// v2.0 Leistung (PLAN 22.12.2026): feste Teile der Welt zu wenigen grossen Netzen zusammenfassen.
// Teile ohne Bild teilen sich ein Material, ihre Farbe steckt in den Eckpunkten; Teile mit Bild bleiben nach Material getrennt.
import * as THREE from 'three';

function schluessel(m) {
  const t = m.material;
  const gemeinsam = [t.side, t.transparent, t.flatShading, t.polygonOffset ? t.polygonOffsetFactor : 0, m.castShadow, m.receiveShadow];
  return (t.map ? [t.uuid, ...gemeinsam] : ['farbe', t.metalness >= 0.25, t.roughness < 0.6, t.emissive ? t.emissive.getHex() : 0, ...gemeinsam]).join('|');
}

function material(meshes) {
  const a = meshes[0].material;
  if (a.map) return a;
  const mittel = k => meshes.reduce((s, m) => s + m.material[k], 0) / meshes.length;
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: mittel('roughness'), metalness: mittel('metalness'), side: a.side, flatShading: a.flatShading,
    emissive: a.emissive, polygonOffset: a.polygonOffset, polygonOffsetFactor: a.polygonOffsetFactor, polygonOffsetUnits: a.polygonOffsetUnits });
}

// behalten: Material der Teile weiterverwenden (Farbe bleibt später änderbar, z. B. am Traktor)
function vereine(meshes, behalten) {
  let n = 0, ni = 0;
  for (const m of meshes) { const g = m.geometry; n += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const mitFarbe = !behalten && !meshes[0].material.map;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = mitFarbe ? null : new Float32Array(n * 2), far = mitFarbe ? new Float32Array(n * 3) : null;
  const idx = new Uint32Array(ni), v = new THREE.Vector3(), nm = new THREE.Matrix3();
  let o = 0, oi = 0;
  for (const m of meshes) {
    const g = m.geometry, p = g.attributes.position, q = g.attributes.normal, u = g.attributes.uv, f = m.material.color;
    nm.getNormalMatrix(m.matrixWorld);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).toArray(pos, (o + i) * 3);
      v.fromBufferAttribute(q, i).applyMatrix3(nm).normalize().toArray(nor, (o + i) * 3);
      if (uv && u) { uv[(o + i) * 2] = u.getX(i); uv[(o + i) * 2 + 1] = u.getY(i); }
      if (far) f.toArray(far, (o + i) * 3);
    }
    const k = g.index ? g.index.count : p.count;
    for (let i = 0; i < k; i++) idx[oi + i] = o + (g.index ? g.index.getX(i) : i);
    o += p.count; oi += k;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (uv) geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (far) geo.setAttribute('color', new THREE.BufferAttribute(far, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const m = new THREE.Mesh(geo, behalten ? meshes[0].material : material(meshes));
  m.castShadow = meshes[0].castShadow; m.receiveShadow = meshes[0].receiveShadow;
  m.matrixAutoUpdate = false;
  return m;
}

// wurzeln: Objekte, deren feste Netze zusammengefasst werden; ziel: Gruppe oder Szene für das Ergebnis (Lage relativ zur Welt)
export function zusammenfassen(ziel, wurzeln, jeMaterial = false) {
  const gruppen = new Map();
  for (const w of wurzeln) {
    w.updateMatrixWorld(true);
    w.traverse(m => {
      if (!m.isMesh || m.isInstancedMesh || Array.isArray(m.material)) return;
      const k = jeMaterial ? m.material.uuid + m.castShadow : schluessel(m);
      if (!gruppen.has(k)) gruppen.set(k, []);
      gruppen.get(k).push(m);
    });
  }
  const neu = [...gruppen.values()].map(g => vereine(g, jeMaterial));
  for (const w of wurzeln) w.parent && w.parent.remove(w);
  for (const m of neu) ziel.add(m);
  return neu;
}
