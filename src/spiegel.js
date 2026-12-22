// Seitenspiegel und Rückansicht (PLAN Abschnitt 3 und Entscheidungen 15.12.2026)
// Je Spiegel eine Kamera mit kleinem Render-Ziel (256 × 480), abwechselnd aktualisiert (jeder Spiegel jedes 2. Bild),
// Schatten werden dafür nicht neu berechnet. Spiegel antippen = Rückansicht, erneut antippen = zurück.
import * as THREE from 'three';

const EBENE_KABINE = 1;   // Spiegel selbst: nur für die Fahrerkamera sichtbar, nicht in den Spiegeln

export class Spiegel {
  constructor(renderer, szene, traktorGruppe, hauptKamera) {
    this.renderer = renderer;
    this.szene = szene;
    this.rueckAn = false;
    this.takt = 0;
    hauptKamera.layers.enable(EBENE_KABINE);
    const rahmenMat = new THREE.MeshStandardMaterial({ color: 0x1f2226, roughness: 0.7 });
    const auge = new THREE.Vector3(0, 2.48, 0.15);

    this.halter = new THREE.Group();   // Gläser und Arme, Massstab je Traktorgrösse
    traktorGruppe.add(this.halter);
    this.seiten = [-1, 1].map(s => {
      const rt = new THREE.WebGLRenderTarget(256, 480);
      rt.texture.repeat.x = -1;      // spiegelverkehrt
      rt.texture.offset.x = 1;
      const kam = new THREE.PerspectiveCamera(42, 256 / 480, 0.3, 400);
      kam.position.set(s * 1.4, 2.62, -1.45);
      kam.rotation.set(-0.07, Math.PI + s * 0.14, 0, 'YXZ');   // nach hinten, leicht nach aussen
      traktorGruppe.add(kam);

      const glas = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.58), new THREE.MeshBasicMaterial({ map: rt.texture }));
      glas.position.set(s * 1.24, 2.62, -1.45);   // v2.0: hohe Spiegel wie bei echten Traktoren
      glas.lookAt(auge);
      const rahmen = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.62, 0.03), rahmenMat);
      rahmen.position.z = -0.02;
      glas.add(rahmen);
      // Haltearm von der vorderen Kabinensäule
      const von = new THREE.Vector3(s * 0.8, 2.62, -1.08), bis = glas.position.clone();
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, von.distanceTo(bis)), rahmenMat);
      arm.position.copy(von).add(bis).multiplyScalar(0.5);
      arm.lookAt(bis);
      for (const m of [glas, rahmen, arm]) m.layers.set(EBENE_KABINE);
      this.halter.add(glas, arm);
      return { s, rt, kam, glas, bildMat: glas.material, lage: glas.quaternion.clone() };
    });
    this.kaputtMat = new THREE.MeshBasicMaterial({ color: 0x24282d });

    // Rückansicht: Kamera über dem Kabinendach, Blick nach hinten unten auf Kupplung und Anhänger
    this.rueck = new THREE.PerspectiveCamera(70, 1, 0.1, 3000);
    this.rueck.position.set(0, 3.5, 1.1);
    this.rueck.rotation.set(-0.62, Math.PI, 0, 'YXZ');
    traktorGruppe.add(this.rueck);
    this.ray = new THREE.Raycaster();
    this.ray.layers.enableAll();
  }

  // v2.0: Lage je Traktorgrösse (Kameras ohne Massstab, sonst verzerrt das Bild)
  setzeMasse(m) {
    this.halter.scale.set(m.b, m.s, m.s);
    this.halter.position.y = m.hub;
    for (const k of this.seiten) k.kam.position.set(k.s * Math.max(1.4 * m.b, m.aussen + 0.05), 2.62 * m.s + m.hub, -1.45 * m.s);
    this.rueck.position.set(0, 3.5 * m.s + m.hub, (1.1 + 0.3 * m.kraft) * m.s);   // hinter dem Dachüberstand
  }

  // v0.5: rechter Spiegel abgeknickt ab Schadenstufe 4 – zeigt kein Bild mehr, wird nicht gerendert
  setzeKaputt(an) {
    const s = this.seiten[1];
    s.kaputt = an;
    s.glas.material = an ? this.kaputtMat : s.bildMat;
    s.glas.quaternion.copy(s.lage);
    if (an) s.glas.rotateX(0.9).rotateY(-0.5);
  }

  // v1.0.1: auf dem Handy (wenig Höhe) Spiegel auf 70 % verkleinern, damit mehr Sicht bleibt
  setzeHandy(an) {
    for (const s of this.seiten) s.glas.scale.setScalar(an ? 0.7 : 1);
  }

  groesse(aspect) {
    this.rueck.aspect = aspect;
    this.rueck.fov = aspect < 1.6 ? 76 : 68;
    this.rueck.updateProjectionMatrix();
  }

  // Ein Spiegel je Bild (abwechselnd); nicht in der Rückansicht
  render() {
    if (this.rueckAn) return;
    const n = this.takt++, pause = this.pause || 1;
    if (n % pause) return;   // v2.0 „Sparsam“: nur jedes 3. Bild
    let s = this.seiten[(n / pause) % 2];
    if (s.kaputt) s = this.seiten[0];
    const r = this.renderer, auto = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    r.setRenderTarget(s.rt);
    r.render(this.szene, s.kam);
    r.setRenderTarget(null);
    r.shadowMap.autoUpdate = auto;
  }

  // Wurde ein Spiegel angetippt? ndc: Bildschirmkoordinaten -1..1
  getroffen(ndc, kamera) {
    this.ray.setFromCamera(ndc, kamera);
    return this.ray.intersectObjects(this.seiten.map(s => s.glas), true).length > 0;
  }
}
