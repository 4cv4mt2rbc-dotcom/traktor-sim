// v1.1 „Erst ansehen, dann kaufen“ (PLAN 18.12.2026): drehbare Kamera um den Traktor für die Anprobe in der Werkstatt.
// Kreist langsam von selbst; Ziehen mit dem Finger dreht und neigt, zwei Finger oder Mausrad zoomen.
import * as THREE from 'three';

const NAH = 5.5, FERN = 22;

export class Anprobe {
  constructor(flaeche) {
    this.kamera = new THREE.PerspectiveCamera(45, 1, 0.1, 2000);
    this.aktiv = false;
    this.winkel = 0.7;        // um den Traktor, 0 = von vorne
    this.nick = 0.32;         // Höhe des Blicks
    this.abstand = 10;
    this.ruhe = 0;            // nach Ziehen kurz nicht selbst drehen
    this.mitte = new THREE.Vector3();
    const finger = new Map();
    let pinch = 0;
    flaeche.addEventListener('pointerdown', e => {
      if (!this.aktiv) return;
      finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (finger.size === 2) { const [a, b] = [...finger.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
    });
    flaeche.addEventListener('pointermove', e => {
      const f = finger.get(e.pointerId);
      if (!this.aktiv || !f) return;
      if (finger.size === 1) {
        this.winkel -= (e.clientX - f.x) * 0.008;
        this.nick = Math.max(0.05, Math.min(1.1, this.nick + (e.clientY - f.y) * 0.004));
      }
      f.x = e.clientX; f.y = e.clientY;
      if (finger.size === 2) {
        const [a, b] = [...finger.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch > 0) this.abstand = Math.max(NAH, Math.min(FERN, this.abstand * pinch / d));
        pinch = d;
      }
      this.ruhe = 3;
    });
    const los = e => { finger.delete(e.pointerId); pinch = 0; };
    flaeche.addEventListener('pointerup', los);
    flaeche.addEventListener('pointercancel', los);
    flaeche.addEventListener('wheel', e => {
      if (!this.aktiv) return;
      e.preventDefault();
      this.abstand = Math.max(NAH, Math.min(FERN, this.abstand * (e.deltaY > 0 ? 1.1 : 0.9)));
      this.ruhe = 3;
    }, { passive: false });
  }

  groesse(aspect) { this.kamera.aspect = aspect; this.kamera.fov = aspect < 1.6 ? 50 : 42; this.kamera.updateProjectionMatrix(); }

  // laenge: Gespann-Länge in m (mit Anhänger grösserer Abstand)
  start(laenge) {
    this.aktiv = true;
    this.winkel = 0.7; this.nick = 0.32; this.ruhe = 0;
    this.abstand = Math.max(9, Math.min(FERN, 6 + laenge * 0.75));
  }
  stop() { this.aktiv = false; }

  // mitte: Weltpunkt, um den die Kamera kreist; richtung: Fahrtrichtung des Traktors
  schritt(dt, mitte, richtung) {
    this.ruhe = Math.max(0, this.ruhe - dt);
    if (this.ruhe === 0) this.winkel += dt * 0.22;
    this.mitte.copy(mitte);
    const r = richtung + this.winkel, a = this.abstand;
    // vorwärts = (-sin r, -cos r): Winkel 0 = Kamera vor dem Traktor
    this.kamera.position.set(
      mitte.x - Math.sin(r) * Math.cos(this.nick) * a,
      mitte.y + Math.sin(this.nick) * a,
      mitte.z - Math.cos(r) * Math.cos(this.nick) * a);
    this.kamera.lookAt(mitte);
  }
}
