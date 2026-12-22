// v2.0 3D-Bilder für die Werkstatt (PLAN 22.12.2026 „v2.0 Icons“): mit dem Renderer des Spiels aufgenommen, kein Fremdmaterial.
// Traktor, Anhänger, Werkzeuge und Auspuffe sind die echten Spielmodelle, Ersatzteile kleine eigene Modelle.
import * as THREE from 'three';
import { box } from './form.js';
import { EBENE_AUSSEN } from './kabine.js';

const B = 320, H = 210;
const mat = (color, roughness = 0.5, metalness = 0.25) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const zyl = (r, l, m, x = 0, y = 0, z = 0, r2 = r, n = 28) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r2, l, n), m); c.position.set(x, y, z); return c; };

const TEILE = {
  motor() {
    const g = new THREE.Group(), grau = mat(0x8a9199), rot = mat(0xc0392b), chrom = mat(0xe8ecf0, 0.22, 0.35), dunkel = mat(0x22262b);
    g.add(box(1.7, 0.7, 0.8, grau, 0, 0, 0), box(1.5, 0.25, 0.6, dunkel, 0, -0.45, 0), box(1.6, 0.14, 0.5, rot, 0, 0.72, 0));
    for (let i = 0; i < 4; i++) {
      const x = -0.6 + i * 0.4;
      g.add(zyl(0.17, 0.34, grau, x, 0.5, 0));
      for (let k = 0; k < 3; k++) g.add(zyl(0.2, 0.03, chrom, x, 0.42 + k * 0.09, 0));
      const k = new THREE.CatmullRomCurve3([[x, 0.2, 0.4], [x, 0.18, 0.62], [x + 0.1, -0.1, 0.68], [x + 0.25, -0.22, 0.66]].map(p => new THREE.Vector3(...p)));
      g.add(new THREE.Mesh(new THREE.TubeGeometry(k, 12, 0.06, 10), chrom));
    }
    const rad = zyl(0.3, 0.12, dunkel, 0.95, 0, 0); rad.rotation.z = Math.PI / 2; g.add(rad);
    return g;
  },
  turbo() {
    const g = new THREE.Group(), alu = mat(0xc4cad0, 0.35, 0.3), rost = mat(0x8a5a3c, 0.6), dunkel = mat(0x1d2024), rot = mat(0xd0302a);
    const schnecke = (m, z) => {
      const k = new THREE.CatmullRomCurve3(Array.from({ length: 14 }, (_, i) => { const w = i / 13 * Math.PI * 1.9; return new THREE.Vector3(Math.cos(w) * 0.42, Math.sin(w) * 0.42, z); }));
      g.add(new THREE.Mesh(new THREE.TubeGeometry(k, 40, 0.17, 14), m));
      const s = zyl(0.3, 0.3, m, 0, 0, z); s.rotation.x = Math.PI / 2; g.add(s);
    };
    schnecke(alu, 0.32); schnecke(rost, -0.34);
    const w = zyl(0.16, 0.7, dunkel); w.rotation.x = Math.PI / 2; g.add(w);
    const oeff = zyl(0.25, 0.08, dunkel, 0, 0, 0.5); oeff.rotation.x = Math.PI / 2; g.add(oeff);
    for (let i = 0; i < 8; i++) { const f = box(0.04, 0.2, 0.04, alu, 0, 0, 0); f.position.set(Math.cos(i / 8 * 6.283) * 0.12, Math.sin(i / 8 * 6.283) * 0.12, 0.55); f.rotation.z = i / 8 * 6.283 - 1.2; g.add(f); }
    g.add(zyl(0.17, 0.5, rot, 0.44, -0.3, 0.32));
    return g;
  },
  getriebe() {
    const g = new THREE.Group();
    const zahnrad = (r, m, x, y, z, n, dreh) => {
      const a = new THREE.Group(); a.position.set(x, y, z); a.rotation.z = dreh;
      const k = zyl(r, 0.28, m); k.rotation.x = Math.PI / 2; a.add(k);
      for (let i = 0; i < n; i++) { const w = i / n * Math.PI * 2, t = box(r * 0.3, r * 0.26, 0.28, m, Math.cos(w) * (r + 0.05), Math.sin(w) * (r + 0.05), 0); t.rotation.z = w; a.add(t); }
      const nabe = zyl(r * 0.35, 0.42, mat(0xd5b25a, 0.35, 0.3)); nabe.rotation.x = Math.PI / 2; a.add(nabe);
      g.add(a);
    };
    zahnrad(0.55, mat(0x9aa3ab, 0.35, 0.3), -0.4, 0, 0, 14, 0);
    zahnrad(0.34, mat(0x6d7780, 0.35, 0.3), 0.64, 0.16, 0, 9, 0.2);
    zahnrad(0.24, mat(0xb8c0c7, 0.35, 0.3), 0.2, 0.72, 0.05, 7, 0.1);
    return g;
  },
  reifen() {
    const g = new THREE.Group(), gummi = mat(0x24262a, 0.9, 0), felge = mat(0xb4bac0, 0.45, 0.25);
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.27, 16, 40), gummi); r.scale.z = 1.3; g.add(r);
    for (let i = 0; i < 18; i++) for (const s of [-1, 1]) {
      const w = (i + (s > 0 ? 0.5 : 0)) / 18 * Math.PI * 2, st = box(0.12, 0.13, 0.4, gummi, Math.cos(w) * 0.88, Math.sin(w) * 0.88, s * 0.17); st.rotation.z = w; st.rotateX(s * 0.5); g.add(st);
    }
    const f = zyl(0.42, 0.3, felge); f.rotation.x = Math.PI / 2; g.add(f);
    const n = zyl(0.13, 0.42, mat(0xe8b520)); n.rotation.x = Math.PI / 2; g.add(n);
    for (let i = 0; i < 6; i++) { const b = zyl(0.035, 0.36, mat(0x3a3f45), Math.cos(i * 1.047) * 0.27, Math.sin(i * 1.047) * 0.27, 0); b.rotation.x = Math.PI / 2; g.add(b); }
    return g;
  },
  drossel() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = '#fbfaf5'; x.beginPath(); x.arc(128, 128, 128, 0, 7); x.fill();
    x.strokeStyle = '#c8302a'; x.lineWidth = 34; x.beginPath(); x.arc(128, 128, 108, 0, 7); x.stroke();
    x.fillStyle = '#1b1c1e'; x.font = '700 118px Barlow, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('25', 128, 136);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.Group(), s = zyl(0.8, 0.08, mat(0x8a9199)); s.rotation.x = Math.PI / 2; g.add(s);
    const v = new THREE.Mesh(new THREE.CircleGeometry(0.78, 40), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 })); v.position.z = 0.05; g.add(v);
    return g;
  },
  gestalten() {
    const g = new THREE.Group(), blech = mat(0xc4cad0, 0.35, 0.3);
    [[0xc8302a, -0.75, 0], [0xf0b81c, -0.25, 0.25], [0x2f8a3f, 0.25, 0], [0x2559b5, 0.75, 0.25]].forEach(([f, x, z]) => {
      const m = mat(f, 0.4, 0.1);
      g.add(zyl(0.21, 0.8, m, x, 0, z), zyl(0.14, 0.12, blech, x, 0.45, z, 0.21), zyl(0.08, 0.14, m, x, 0.57, z));
    });
    const stiel = zyl(0.05, 1.5, mat(0xb98a4c, 0.8, 0), 0, -0.36, 0.72); stiel.rotation.z = 1.35; g.add(stiel);
    const spitze = zyl(0.02, 0.34, mat(0xc8302a, 0.7, 0), -0.88, -0.16, 0.72, 0.09); spitze.rotation.z = 1.35; g.add(spitze);
    return g;
  }
};

export class Bilder {
  // h: { renderer, szene, traktor, lader, anhaenger, vor({ lack, groesse }), nach() }
  constructor(h) {
    this.h = h;
    this.fertig = new Map();
    this.s = new THREE.Scene();
    this.s.background = new THREE.Color(0xdfeaf0);
    this.s.add(new THREE.HemisphereLight(0xffffff, 0xb9b09a, 2.4));
    const l = new THREE.DirectionalLight(0xfff4e0, 2.6); l.position.set(-3, 5, 4); this.s.add(l);
    const g = new THREE.DirectionalLight(0xdfe9ff, 1.0); g.position.set(5, 2, -3); this.s.add(g);
    this.k = new THREE.PerspectiveCamera(26, B / H, 0.1, 100);
    this.k.layers.enable(EBENE_AUSSEN);
  }

  // art: 'lack' | 'traktor' | 'geraet' | 'auspuff' | 'tuning' | 'drossel' | 'gestalten'; zusatz: ändert sich das Aussehen, neues Bild
  hole(art, id, zusatz = '') {
    const k = [art, id, zusatz].join('|');
    if (!this.fertig.has(k)) this.fertig.set(k, this.mache(art, id));
    return this.fertig.get(k);
  }

  mache(art, id) {
    const { traktor, lader, anhaenger } = this.h;
    if (art === 'lack' || art === 'traktor') return this.vomTraktor(art === 'lack' ? { lack: id } : { groesse: id });
    let o, blick = [-0.75, 0.35];
    if (art === 'geraet' && lader.modelle[id]) { o = lader.modelle[id].clone(); o.scale.set(1, 1, 1); blick = [2.5, 0.45]; }
    else if (art === 'geraet') {
      o = anhaenger.modelle[id].gruppe.clone();
      const weg = []; o.traverse(x => { if (x.userData.y !== undefined) weg.push(x); });   // ohne aufgeladene Ladung
      for (const x of weg) x.parent.remove(x);
      blick = [0.9, 0.35];
    } else if (art === 'auspuff') { o = traktor.auspuffArten[id].gruppe.clone(); blick = [2.3, 0.15]; }
    else o = TEILE[art === 'tuning' ? id : art]();
    if (art === 'drossel') blick = [-0.35, 0.1];
    o.visible = true;
    o.position.set(0, 0, 0); o.rotation.set(0, 0, 0);
    this.s.add(o);
    const b = new THREE.Box3().setFromObject(o), m = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2;
    const bild = this.foto(m, r * (art === 'auspuff' ? 1.15 : 0.88), ...blick);
    this.s.remove(o);
    return bild;
  }

  // Der echte Traktor kommt kurz in die Bilder-Szene; alle Grössen im gleichen Massstab, damit man den Unterschied sieht
  vomTraktor(opt) {
    const g = this.h.traktor.gruppe, pos = g.position.clone(), rot = g.rotation.clone();
    this.h.vor(opt);
    this.s.add(g);
    g.position.set(0, 0, 0); g.rotation.set(0, 0, 0);
    const bild = opt.groesse ? this.foto(new THREE.Vector3(0, 2.1, -2.7), 4.1, 2.45, 0.22) : this.foto(new THREE.Vector3(0, 1.5, -2).multiplyScalar(this.h.traktor.masse.s), 2.7 * this.h.traktor.masse.s, 2.45, 0.25);
    this.h.szene.add(g);
    g.position.copy(pos); g.rotation.copy(rot);
    this.h.nach();
    return bild;
  }

  // winkel: um die Hochachse (0 = Kamera bei +z), nick: Höhe des Blicks. Aufnahme in einer Ecke des Spielbilds, danach wird neu gezeichnet
  foto(mitte, radius, winkel, nick) {
    const r = this.h.renderer, a = radius / Math.sin(THREE.MathUtils.degToRad(13)), c = document.createElement('canvas');
    this.k.position.set(mitte.x + Math.sin(winkel) * Math.cos(nick) * a, mitte.y + Math.sin(nick) * a, mitte.z + Math.cos(winkel) * Math.cos(nick) * a);
    this.k.lookAt(mitte);
    const gr = r.getSize(new THREE.Vector2()), pr = r.getPixelRatio();
    r.setScissorTest(true); r.setViewport(0, 0, B, H); r.setScissor(0, 0, B, H);
    r.render(this.s, this.k);
    c.width = Math.floor(B * pr); c.height = Math.floor(H * pr);
    c.getContext('2d').drawImage(r.domElement, 0, r.domElement.height - c.height, c.width, c.height, 0, 0, c.width, c.height);
    r.setScissorTest(false); r.setViewport(0, 0, gr.x, gr.y); r.setScissor(0, 0, gr.x, gr.y);
    return c.toDataURL('image/jpeg', 0.88);
  }
}
