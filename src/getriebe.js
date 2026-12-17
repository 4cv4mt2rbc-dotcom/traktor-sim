// Getriebe: Automatik/Manuell, 4 Gänge + R (PLAN Abschnitt 3, Fahrwerte)
export const VMAX_KMH = { '-1': 8, 1: 6, 2: 12, 3: 22, 4: 40 };
export const LEERLAUF = 800, NENN = 2200, ABREGEL = 2350;

export class Getriebe {
  constructor() {
    this.modus = 'A';   // 'A' Automatik, 'M' Manuell
    this.gang = 1;      // -1 = R, 1..4
    this.sperre = 0;    // Wartezeit nach automatischem Schalten (s)
  }
  vmax() { return VMAX_KMH[this.gang] / 3.6; }
  anzeige() { return this.gang < 0 ? 'R' : String(this.gang); }
  hoch(v) {
    if (this.gang < 0) { if (Math.abs(v) < 0.3) this.gang = 1; return; }
    if (this.modus === 'M' && this.gang < 4) this.gang++;
    else if (this.modus === 'A' && this.gang < 4 && Math.abs(v) > 0.5) this.gang++;
  }
  runter(v) {
    if (this.gang === 1) { if (Math.abs(v) < 0.3) this.gang = -1; return; }
    if (this.gang > 1) this.gang--;
  }
  // v1.0 Hügelfahrt: Modus Manuell gesperrt (modusSperre). Rückgabe false, wenn nicht gewechselt
  wechselModus() {
    if (this.modusSperre) return false;
    this.modus = this.modus === 'A' ? 'M' : 'A';
    return true;
  }

  // Automatik: schaltet nach Drehzahl; nie im Rückwärtsgang
  automatik(dt, v, drehzahlRad, gas) {
    if (this.modus !== 'A' || this.gang < 0) return;
    this.sperre = Math.max(0, this.sperre - dt);
    if (Math.abs(v) < 0.4 && this.gang > 1) { this.gang = 1; return; }
    if (this.sperre > 0) return;
    // Hochschalten bei 2120/min ergibt im nächsten Gang mind. ca. 1060/min, Runterschalten erst unter 950/min
    if (drehzahlRad > 2120 && this.gang < 4 && gas > 0.1) { this.gang++; this.sperre = 0.8; }
    else if (drehzahlRad < 950 && this.gang > 1 && gas > 0.2) { this.gang--; this.sperre = 0.8; }
  }
}
