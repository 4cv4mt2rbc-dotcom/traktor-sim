// v1.0 Aussteigen (PLAN 16.12.2026 „v1.0 Aussteigen“): Ich-Sicht ohne Figur, links Joystick zum Gehen,
// Wischen im Bild zum Umschauen; Gatter der Weide zu Fuss öffnen; „Einsteigen“ nahe am Traktor.
import * as THREE from 'three';

const AUGE = 1.6, TEMPO = 3.2, R = 0.35;

export class Fuss {
  constructor(hoehe, trifft) {
    this.hoehe = hoehe;
    this.trifft = trifft;        // (x, z, r) -> Hindernis oder null
    this.kamera = new THREE.PerspectiveCamera(70, 1, 0.05, 5000);
    this.kamera.rotation.order = 'YXZ';
    this.x = 0; this.z = 0; this.gier = 0; this.nick = 0;
    this.stick = { x: 0, y: 0 };
    this.tasten = {};
    this.baueJoystick();
    this.baueBlick();
    window.addEventListener('keydown', e => { this.tasten[e.key.toLowerCase()] = true; });
    window.addEventListener('keyup', e => { this.tasten[e.key.toLowerCase()] = false; });
  }

  baueJoystick() {
    const el = document.getElementById('joystick'), knauf = el.querySelector('div');
    let aktiv = null;
    const setze = e => {
      const r = el.getBoundingClientRect(), m = r.width / 2;
      let dx = (e.clientX - r.left - m) / m, dy = (e.clientY - r.top - m) / m;
      const l = Math.hypot(dx, dy);
      if (l > 1) { dx /= l; dy /= l; }
      this.stick = { x: dx, y: dy };
      knauf.style.transform = `translate(${dx * m * 0.55}px, ${dy * m * 0.55}px)`;
    };
    el.addEventListener('pointerdown', e => { try { el.setPointerCapture(e.pointerId); } catch (x) { /* ohne */ } aktiv = e.pointerId; setze(e); e.preventDefault(); });
    el.addEventListener('pointermove', e => { if (e.pointerId === aktiv) setze(e); });
    const los = e => { if (e.pointerId === aktiv) { aktiv = null; this.stick = { x: 0, y: 0 }; knauf.style.transform = ''; } };
    el.addEventListener('pointerup', los);
    el.addEventListener('pointercancel', los);
    this.leeren = () => { aktiv = null; this.stick = { x: 0, y: 0 }; knauf.style.transform = ''; };
  }

  baueBlick() {
    const flaeche = document.getElementById('bild');
    let b = null;
    flaeche.addEventListener('pointerdown', e => { if (this.aktiv) b = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
    flaeche.addEventListener('pointermove', e => {
      if (!b || e.pointerId !== b.id) return;
      this.gier -= (e.clientX - b.x) * 0.005;
      this.nick = Math.max(-1.2, Math.min(1.2, this.nick - (e.clientY - b.y) * 0.004));
      b.x = e.clientX; b.y = e.clientY;
    });
    const los = () => { b = null; };
    flaeche.addEventListener('pointerup', los);
    flaeche.addEventListener('pointercancel', los);
  }

  // neben die Fahrertür (links) stellen, Blick wie der Traktor
  start(fz) {
    const rx = -Math.cos(fz.richtung), rz = Math.sin(fz.richtung);   // links vom Traktor
    this.x = fz.x + rx * 2.2; this.z = fz.z + rz * 2.2;
    this.gier = fz.richtung; this.nick = 0;
    this.aktiv = true;
  }
  stop() { this.aktiv = false; this.leeren(); }

  groesse(aspect) { this.kamera.aspect = aspect; this.kamera.updateProjectionMatrix(); }

  schritt(dt) {
    const t = this.tasten;
    let vx = this.stick.x, vy = this.stick.y;
    if (t['w'] || t['arrowup']) vy = -1;
    if (t['s'] || t['arrowdown']) vy = 1;
    if (t['a'] || t['arrowleft']) vx = -1;
    if (t['d'] || t['arrowright']) vx = 1;
    const v = Math.min(1, Math.hypot(vx, vy));
    if (v > 0.1) {
      // vorne = Blickrichtung (-z bei Gier 0)
      const s = Math.sin(this.gier), c = Math.cos(this.gier);
      const dx = (-s * -vy + c * vx) * TEMPO * dt, dz = (-c * -vy - s * vx) * TEMPO * dt;
      if (!this.trifft(this.x + dx, this.z, R)) this.x += dx;
      if (!this.trifft(this.x, this.z + dz, R)) this.z += dz;
    }
    this.kamera.position.set(this.x, this.hoehe(this.x, this.z) + AUGE, this.z);
    this.kamera.rotation.set(this.nick, this.gier, 0, 'YXZ');
  }
}
