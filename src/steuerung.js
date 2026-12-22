// Touch-Steuerung: Lenkschieber, Pedale, Tasten, Umschauen; Tastatur nur für Tests am Desktop
const MAX_GRAD = 270;   // Lenkrad-Umdrehung bis Vollanschlag

// Zeiger festhalten; schlägt bei manchen Browsern fehl, dann ohne
function fange(el, e) { try { el.setPointerCapture(e.pointerId); } catch (x) { /* ohne Capture weiter */ } }

export class Steuerung {
  constructor(aktionen) {
    this.aktionen = aktionen;
    this.radGrad = 0; this.radAktiv = null;
    this.gasZiel = 0; this.gas = 0; this.bremse = 0;
    this.blick = { gier: 0, nick: 0 }; this.blickAktiv = null; this.blickRuhe = 0;
    this.tasten = {};

    // Lenkschieber links: Finger nach links/rechts ziehen = Einschlag (relativ, kein Sprung beim Antippen).
    // Ganzer Weg von der Mitte bis zum Rand = Vollanschlag; das Lenkrad in der Kabine dreht mit.
    const schieber = document.getElementById('lenkschieber');
    this.knopf = document.getElementById('lenkknopf');
    schieber.addEventListener('pointerdown', e => {
      fange(schieber, e);
      const r = schieber.getBoundingClientRect();
      this.radAktiv = { id: e.pointerId, x: e.clientX, weg: (r.width - this.knopf.offsetWidth) / 2 };
      schieber.classList.add('aktiv');
      e.preventDefault();
    });
    schieber.addEventListener('pointermove', e => {
      const a = this.radAktiv;
      if (!a || e.pointerId !== a.id) return;
      this.radGrad = Math.max(-MAX_GRAD, Math.min(MAX_GRAD, this.radGrad + (e.clientX - a.x) / a.weg * MAX_GRAD));
      a.x = e.clientX;
    });
    const radLos = e => {
      if (this.radAktiv && e.pointerId === this.radAktiv.id) { this.radAktiv = null; schieber.classList.remove('aktiv'); }
    };
    schieber.addEventListener('pointerup', radLos);
    schieber.addEventListener('pointercancel', radLos);

    this.pedal('gas', v => { this.gasZiel = v; });
    this.pedal('bremse', v => { this.bremse = v; });

    // Lader-Hebel (senkrecht): Finger hoch/runter = Tempo der Bewegung, beim Loslassen in die Mitte
    this.hebelWert = { hub: 0, kipp: 0 };
    this.hebel('hebelHub', 'hub');
    this.hebel('hebelKipp', 'kipp');

    for (const el of document.querySelectorAll('[data-aktion]')) {
      const a = el.dataset.aktion;
      if (a === 'hupe') {
        el.addEventListener('pointerdown', e => { fange(el, e); aktionen.hupe(true); });
        el.addEventListener('pointerup', () => aktionen.hupe(false));
        el.addEventListener('pointercancel', () => aktionen.hupe(false));
      } else {
        el.addEventListener('click', () => aktionen[a] && aktionen[a]());
      }
    }

    // Umschauen: Ziehen im freien Bild
    const flaeche = document.getElementById('bild');
    flaeche.addEventListener('pointerdown', e => {
      fange(flaeche, e);
      this.blickAktiv = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    flaeche.addEventListener('pointermove', e => {
      const b = this.blickAktiv;
      if (!b || e.pointerId !== b.id) return;
      this.blick.gier = Math.max(-1.3, Math.min(1.3, this.blick.gier + (e.clientX - b.x) * 0.004));
      this.blick.nick = Math.max(-0.45, Math.min(0.35, this.blick.nick + (e.clientY - b.y) * 0.003));
      b.x = e.clientX; b.y = e.clientY;
      this.blickRuhe = 0;
    });
    const blickLos = () => { this.blickAktiv = null; };
    flaeche.addEventListener('pointerup', blickLos);
    flaeche.addEventListener('pointercancel', blickLos);

    // Tastatur (Desktop-Test): Pfeile/WASD, Leertaste Bremse, Q/E Gang, M Modus, H Hupe, R/F/T/G Lader
    window.addEventListener('keydown', e => {
      if (e.repeat || !aktionen.tastenAn()) return;   // v2.0 F8: nur beim Fahren, nicht in Menüs
      this.tasten[e.key.toLowerCase()] = true;
      const k = e.key.toLowerCase();
      if (k === 'e') aktionen.hoch(); if (k === 'q') aktionen.runter();
      if (k === 'm') aktionen.modus(); if (k === 'h') aktionen.hupe(true);
    });
    window.addEventListener('keyup', e => {
      this.tasten[e.key.toLowerCase()] = false;
      if (e.key.toLowerCase() === 'h') aktionen.hupe(false);
    });
    // v2.0 F8: Fensterwechsel verschluckt das Loslassen, darum alles loslassen
    window.addEventListener('blur', () => { this.loslassen(); aktionen.hupe(false); });
  }


  // Pedal stufenlos: Finger oben = wenig (0,3), unten = voll (1); Pedal kippt sichtbar mit
  pedal(id, setze) {
    const el = document.getElementById(id);
    const finger = new Map();
    const wert = e => {
      const r = el.getBoundingClientRect();
      const rel = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
      return 0.3 + 0.7 * rel;
    };
    const aktualisiere = () => {
      const w = finger.size ? Math.max(...finger.values()) : 0;
      setze(w);
      this.zeigePedal(el, w);
    };
    el.addEventListener('pointerdown', e => { fange(el, e); finger.set(e.pointerId, wert(e)); aktualisiere(); e.preventDefault(); });
    el.addEventListener('pointermove', e => { if (finger.has(e.pointerId)) { finger.set(e.pointerId, wert(e)); aktualisiere(); } });
    const los = e => { finger.delete(e.pointerId); aktualisiere(); };
    el.addEventListener('pointerup', los);
    el.addEventListener('pointercancel', los);
    this.pedale = this.pedale || [];
    this.pedale.push({ el, leeren: () => { finger.clear(); aktualisiere(); } });
  }

  // Hebel: Wert -1 (unten) .. 1 (oben) aus der Fingerposition relativ zur Mitte der Bahn
  hebel(id, name) {
    const el = document.getElementById(id);
    const knauf = el.querySelector('.knauf');
    let aktiv = null;
    const setze = w => {
      this.hebelWert[name] = Math.abs(w) < 0.12 ? 0 : w;   // kleine Totzone in der Mitte
      knauf.style.setProperty('--hebel', w.toFixed(3));
      el.classList.toggle('aktiv', w !== 0);
    };
    const wert = e => {
      const r = el.getBoundingClientRect();
      const weg = (r.height - knauf.offsetHeight) / 2;
      return Math.max(-1, Math.min(1, ((r.top + r.height / 2) - e.clientY) / weg));
    };
    el.addEventListener('pointerdown', e => { fange(el, e); aktiv = e.pointerId; setze(wert(e)); e.preventDefault(); });
    el.addEventListener('pointermove', e => { if (e.pointerId === aktiv) setze(wert(e)); });
    const los = e => { if (e.pointerId === aktiv) { aktiv = null; setze(0); } };
    el.addEventListener('pointerup', los);
    el.addEventListener('pointercancel', los);
    this.hebelLeeren = this.hebelLeeren || [];
    this.hebelLeeren.push(() => { aktiv = null; setze(0); });
  }

  zeigePedal(el, w) {
    el.style.setProperty('--druck', w.toFixed(3));
    el.classList.toggle('gedrueckt', w > 0);
  }

  loslassen() {
    this.gasZiel = 0; this.bremse = 0; this.radAktiv = null; this.blickAktiv = null;
    this.tasten = {};
    (this.pedale || []).forEach(p => p.leeren());
    (this.hebelLeeren || []).forEach(f => f());
  }

  schritt(dt) {
    const t = this.tasten;
    // Tastatur
    const links = t['arrowleft'] || t['a'], rechts = t['arrowright'] || t['d'];
    if (links || rechts) this.radGrad = Math.max(-MAX_GRAD, Math.min(MAX_GRAD, this.radGrad + (rechts ? 1 : -1) * 360 * dt));
    const gasT = t['arrowup'] || t['w'], bremsT = t['arrowdown'] || t['s'] || t[' '];
    const gasZiel = Math.max(this.gasZiel, gasT ? 1 : 0);
    const bremse = Math.max(this.bremse, bremsT ? 1 : 0);
    // Tastatur-Test: Pedale ebenfalls sichtbar drücken
    if (gasT !== this.gasTaste) { this.gasTaste = gasT; if (!this.gasZiel) this.zeigePedal(document.getElementById('gas'), gasT ? 1 : 0); }
    if (bremsT !== this.bremsTaste) { this.bremsTaste = bremsT; if (!this.bremse) this.zeigePedal(document.getElementById('bremse'), bremsT ? 1 : 0); }

    // Lenkrad läuft beim Loslassen langsam zur Mitte
    if (!this.radAktiv && !links && !rechts) {
      const r = 160 * dt;
      this.radGrad = Math.abs(this.radGrad) <= r ? 0 : this.radGrad - Math.sign(this.radGrad) * r;
    }
    this.knopf.style.setProperty('--lenk', (this.radGrad / MAX_GRAD).toFixed(4));

    // Gas sanft
    this.gas += (gasZiel - this.gas) * Math.min(1, dt * (gasZiel > this.gas ? 3 : 6));

    // Blick kehrt nach 2 s ohne Berührung zur Mitte zurück
    if (!this.blickAktiv) {
      this.blickRuhe += dt;
      if (this.blickRuhe > 2) { const k = Math.min(1, dt * 2); this.blick.gier *= 1 - k; this.blick.nick *= 1 - k; }
    }
    // Lader per Tastatur: R/F heben/senken, T/G ankippen/auskippen
    const hub = this.hebelWert.hub || (t['r'] ? 1 : t['f'] ? -1 : 0);
    const kipp = this.hebelWert.kipp || (t['t'] ? 1 : t['g'] ? -1 : 0);
    return { lenk: this.radGrad / MAX_GRAD, gas: this.gas, bremse, hub, kipp };
  }
}
