// Töne, im Code erzeugt (Web Audio, keine Tondateien). Start erst nach dem ersten Antippen (Safari).

// 0,05 s Stille als WAV (8 kHz, 8 Bit, mono), im Code erzeugt – nur zum Freischalten des Medien-Kanals auf iOS
function stilleWav() {
  const n = 400, b = new Uint8Array(44 + n), v = new DataView(b.buffer);
  const s = (o, t) => { for (let i = 0; i < t.length; i++) b[o + i] = t.charCodeAt(i); };
  s(0, 'RIFF'); v.setUint32(4, 36 + n, true); s(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  s(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44);
  let bin = ''; for (const x of b) bin += String.fromCharCode(x);
  return 'data:audio/wav;base64,' + btoa(bin);
}

export class Ton {
  constructor() { this.ctx = null; this.an = true; this.laut = 0.9; }

  // v1.0 Einstellungen: Lautstärke 0..1
  setzeLautstaerke(v) {
    this.laut = Math.max(0, Math.min(1, v));
    if (this.master) this.master.gain.setTargetAtTime(this.an ? this.laut : 0, this.ctx.currentTime, 0.05);
  }

  // kurzer Ton: Liste [Frequenz, Start, Dauer, Lautstärke, Form]
  toene(liste) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const [f, d, lang, g0, form = 'sine', f2] of liste) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = form; o.frequency.setValueAtTime(f, t + d);
      if (f2) o.frequency.linearRampToValueAtTime(f2, t + d + lang);
      g.gain.setValueAtTime(0, t + d);
      g.gain.linearRampToValueAtTime(g0, t + d + 0.03);
      g.gain.setValueAtTime(g0, t + d + lang * 0.7);
      g.gain.exponentialRampToValueAtTime(0.001, t + d + lang);
      o.connect(g); g.connect(this.master);
      o.start(t + d); o.stop(t + d + lang + 0.05);
    }
  }
  // Kuh: tiefes „Muuh“ mit fallender Tonhöhe
  muh() { this.toene([[150, 0, 1.1, 0.16, 'sawtooth', 105], [300, 0, 1.1, 0.04, 'sine', 210]]); }
  // Warnton Tank (zweimal kurz)
  warn() { this.toene([[880, 0, 0.14, 0.12, 'square'], [880, 0.22, 0.14, 0.12, 'square']]); }
  // Erfolg / Rang auf: kleine Fanfare
  fanfare() { this.toene([[523, 0, 0.18, 0.14], [659, 0.15, 0.18, 0.14], [784, 0.3, 0.4, 0.16]]); }

  // v1.0.2: Ton wieder starten, wenn Safari ihn angehalten oder unterbrochen hat (Hintergrund, Anruf)
  wecken() {
    const c = this.ctx;
    if (c && c.state !== 'running' && c.state !== 'closed') c.resume().catch(() => {});
  }

  // v1.0.2: iPhone/iPad – Ton auch im Lautlos-Modus wie ein Medien-Abspieler ausgeben.
  // iOS 17+: audioSession „playback“; ältere Geräte: einmal ganz kurze Stille über ein Audio-Element abspielen.
  // Nur beim ersten Antippen (Benutzergeste), keine Tondatei, nichts verlässt das Gerät.
  entsperren() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* nicht unterstützt */ }
    try {
      const a = new Audio(stilleWav());
      a.setAttribute('playsinline', '');
      a.play().catch(() => {});
    } catch { /* nicht unterstützt */ }
  }

  init() {
    if (this.ctx) { this.wecken(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.entsperren();
    const c = this.ctx = new AC();
    this.master = c.createGain();
    this.master.gain.value = this.an ? this.laut : 0;
    this.master.connect(c.destination);

    // Motor: zwei Oszillatoren durch Tiefpass
    this.filter = c.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 400;
    this.motorGain = c.createGain();
    this.motorGain.gain.value = 0;
    this.o1 = c.createOscillator(); this.o1.type = 'sawtooth';
    this.o2 = c.createOscillator(); this.o2.type = 'square';
    const g2 = c.createGain(); g2.gain.value = 0.35;
    this.o1.connect(this.filter); this.o2.connect(g2); g2.connect(this.filter);
    this.filter.connect(this.motorGain); this.motorGain.connect(this.master);
    this.o1.start(); this.o2.start();
    // v0.5 Renn-Klang: dritter, hoher Oszillator (rau) und Turbo-Pfeifen, lauter je Tuning-Stufe
    this.o3 = c.createOscillator(); this.o3.type = 'sawtooth';
    this.g3 = c.createGain(); this.g3.gain.value = 0;
    this.o3.connect(this.g3); this.g3.connect(this.filter);
    this.o3.start();
    this.pfeif = c.createOscillator(); this.pfeif.type = 'sine'; this.pfeif.frequency.value = 2600;
    this.pfeifGain = c.createGain(); this.pfeifGain.gain.value = 0;
    this.pfeif.connect(this.pfeifGain); this.pfeifGain.connect(this.master);
    this.pfeif.start();

    // Hupe
    this.hupeGain = c.createGain(); this.hupeGain.gain.value = 0;
    for (const f of [392, 494]) {
      const o = c.createOscillator(); o.type = 'square'; o.frequency.value = f;
      o.connect(this.hupeGain); o.start();
    }
    const hf = c.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 1800;
    this.hupeGain.connect(hf); hf.connect(this.master);

    // Hydraulik: leises Summen, lauter bei Bewegung des Laders
    this.hydGain = c.createGain(); this.hydGain.gain.value = 0;
    this.hydOsz = c.createOscillator(); this.hydOsz.type = 'triangle'; this.hydOsz.frequency.value = 150;
    const hf2 = c.createBiquadFilter(); hf2.type = 'bandpass'; hf2.frequency.value = 420; hf2.Q.value = 1.2;
    this.hydOsz.connect(hf2); hf2.connect(this.hydGain); this.hydGain.connect(this.master);
    this.hydOsz.start();

    // Rauschen für Anstossen
    const n = c.sampleRate * 0.4;
    this.rauschen = c.createBuffer(1, n, c.sampleRate);
    const d = this.rauschen.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  }

  setzeAn(an) {
    this.an = an;
    if (this.master) this.master.gain.setTargetAtTime(an ? this.laut : 0, this.ctx.currentTime, 0.05);
  }

  // sport 0..1: Tuning-Anteil (je schneller getunt, desto sportlicher); stottert: kurzer Aussetzer (Schaden)
  motor(drehzahl, last, sport = 0, stottert = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const f = Math.max(1, drehzahl) / 60 * 2 * (1 + sport * 1.4);    // Zündfrequenz, getunt höher
    this.o1.frequency.setTargetAtTime(f * 2, t, 0.06);
    this.o2.frequency.setTargetAtTime(f, t, 0.06);
    this.o3.frequency.setTargetAtTime(f * 3.02, t, 0.06);
    this.g3.gain.setTargetAtTime(sport * 0.55, t, 0.1);
    this.filter.frequency.setTargetAtTime(260 + last * 900 + drehzahl * 0.15 + sport * (1400 + last * 1800), t, 0.08);
    const laut = drehzahl > 0 ? (0.16 + last * 0.12) * (stottert ? 0.25 : 1) : 0;
    this.motorGain.gain.setTargetAtTime(laut, t, stottert ? 0.02 : drehzahl > 0 ? 0.1 : 0.35);
    // Turbo-Pfeifen ab etwa der Hälfte des Tunings, steigt mit Drehzahl und Gas
    const p = drehzahl > 0 ? Math.max(0, sport - 0.45) * last * 0.06 : 0;
    this.pfeif.frequency.setTargetAtTime(1800 + drehzahl * 0.9, t, 0.1);
    this.pfeifGain.gain.setTargetAtTime(p, t, 0.15);
  }

  hupe(an) {
    if (!this.ctx) return;
    this.hupeGain.gain.setTargetAtTime(an ? 0.12 : 0, this.ctx.currentTime, 0.02);
  }

  hydraulik(staerke) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, s = Math.min(1, staerke);
    this.hydGain.gain.setTargetAtTime(s * 0.07, t, 0.05);
    this.hydOsz.frequency.setTargetAtTime(140 + s * 60, t, 0.1);
  }

  // kurzer Doppelton für Münzen
  muenze() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [[988, 0], [1319, 0.08]].forEach(([f, d]) => {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t + d);
      g.gain.linearRampToValueAtTime(0.18, t + d + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.25);
      o.connect(g); g.connect(this.master);
      o.start(t + d); o.stop(t + d + 0.3);
    });
  }

  // v2.0 Landung nach einem Sprung: dumpfer Schlag
  landung(w) { this.toene([[95, 0, 0.35, Math.min(0.5, 0.15 + w * 0.06), 'sine', 42], [60, 0.03, 0.3, 0.2, 'triangle', 35]]); }

  anstoss() {
    if (!this.ctx) return;
    const s = this.ctx.createBufferSource();
    s.buffer = this.rauschen;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
    const g = this.ctx.createGain(); g.gain.value = 0.8;
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start();
  }
}
