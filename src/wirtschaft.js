// v1.0 Wirtschaft: Geräte und Anhänger (kaufen oder leihen), Lohn, Miete, Lackpreise, Tanken, Rang und Punkte, Erfolge
// Alle Werte aus PLAN Entscheidungen 16.12.2026 „v1.0 …“ (Simulationen sim_wirtschaft.py, sim_miete.py, sim_rang.py)

// art: 'werkzeug' (Frontlader) oder 'anhaenger'
export const GERAETE = {
  schaufel: { name: 'Schaufel', preis: 60, art: 'werkzeug', farbe: 0x5d6267 },
  palettengabel: { name: 'Palettengabel', preis: 120, art: 'werkzeug', farbe: 0x8a8f96 },
  holzgreifer: { name: 'Holzgreifer', preis: 180, art: 'werkzeug', farbe: 0xe8b520 },
  kipper: { name: 'Kipper', preis: 150, art: 'anhaenger', farbe: 0x2f6e4a },
  wasserfass: { name: 'Wasserfass', preis: 200, art: 'anhaenger', farbe: 0x2b6cb0 },
  vieh: { name: 'Viehanhänger', preis: 250, art: 'anhaenger', farbe: 0xb9bec4 },
  grubber: { name: 'Grubber', preis: 300, art: 'anhaenger', farbe: 0xe8b520 },
  langholz: { name: 'Langholzwagen', preis: 220, art: 'anhaenger', farbe: 0x6b4a32 }
};

// Miete: Grundmiete 20 % des Kaufpreises für 1,25× Richtzeit (auf 5 min), danach je 5 min +6 % (je auf 5 gerundet)
const auf5 = n => Math.max(5, Math.round(n / 5) * 5);
export function miete(ids, richtMin) {
  const preise = ids.map(id => GERAETE[id].preis);
  return {
    block: auf5(richtMin * 1.25) * 60,                              // Sekunden
    grund: preise.reduce((s, p) => s + auf5(p * 0.2), 0),
    verl: preise.reduce((s, p) => s + auf5(p * 0.06), 0)
  };
}
// Kosten nach t Sekunden Leihzeit
export function mietKosten(m, t) {
  const extra = t <= m.block ? 0 : Math.ceil((t - m.block) / 300);
  return { kosten: m.grund + extra * m.verl, verlaengert: extra };
}

// Zusatzwerkzeug beim Gestalten, einmalig (PLAN 22.12.2026 „v2.0 Preise Gestalten“): Umgestalten selbst kostet nie etwas
export const ZUSATZ = { misch1: 15, misch2: 20, misch3: 25, klein: 10, gross: 15, formen: 15, schablonen: 20, emblemFormen: 15, textFarbig: 15, schriften: 20, umriss: 25, teile: 30 };

// v2.0 Kredit (PLAN 22.12.2026 „v2.0 Kredit“): Kaufkredit einmalig 10 %, Limit nach Rang-Titel; Reparaturkredit zinslos ohne Limit.
// Zurückgezahlt wird mit der Hälfte von jedem Lohn, die Schuld wächst nie an.
export const KREDIT = { zins: 0.1, basis: 100, jeTitel: 50, max: 450 };
export const kreditLimit = punkte => Math.min(KREDIT.max, KREDIT.basis + KREDIT.jeTitel * Math.floor((rangVon(Math.max(0, punkte)) - 1) / 3));
// grund: '' = möglich, sonst 'genug' | 'offen' | 'limit'
export function kaufKredit(stand, preis) {
  const leihen = preis - stand.muenzen, limit = kreditLimit(stand.punkte), offen = stand.kredit.kauf;
  return { leihen, limit, offen, zurueck: Math.ceil(leihen * (1 + KREDIT.zins) - 1e-9), grund: leihen <= 0 ? 'genug' : offen > 0 ? 'offen' : leihen > limit ? 'limit' : '' };
}
// Rückzahlung von einem Lohn: zuerst Reparatur, dann Kauf. Rückgabe: bezahlter Betrag
export function tilge(stand, lohn) {
  let topf = Math.floor(Math.max(0, lohn) / 2), summe = 0;
  for (const k of ['reparatur', 'kauf']) { const n = Math.min(topf, stand.kredit[k]); stand.kredit[k] -= n; topf -= n; summe += n; }
  stand.muenzen -= summe;
  return summe;
}
// v2.0 Eintausch: halber Traktorpreis minus offene Reparatur, Tuning zum halben Preis
export const eintausch = (preisAlt, reparatur, tuning) => ({ traktor: Math.max(0, Math.floor(preisAlt / 2) - reparatur), tuning: Math.floor(tuning / 2) });

// Tanken (v1.0 Tank): Volltank etwa 20–30 Münzen
export const DIESEL = { preisVoll: 30, warn: 0.1 };
// v1.2 (PLAN 19.12.2026 „Tank leer“): Kanister zu Fuss holen; Notkanister gratis, wenn der Tank leer ist und die Münzen
// nicht reichen; neue Profile starten mit 30 Münzen
export const KANISTER = { preis: 10, menge: 0.25 };
export const FASSUNG = 2;              // Fassung des Spielstands; ältere Profile bekommen einmalig den Willkommensbonus
export const WILLKOMMEN_MUENZEN = 100; // v2.0 (PLAN 22.12.2026 „v2.0 Willkommensbonus“)
export const START_MUENZEN = 30;
export const tankKosten = fehlend => Math.max(1, Math.round(fehlend * DIESEL.preisVoll));

// ---- Rang und Punkte ----
export const RAENGE = ['Hofhelfer', 'Traktor-Lehrling', 'Jungbauer', 'Fahrprofi', 'Lader-Profi', 'Hofmeister', 'Traktor-Meister', 'Landwirt-Legende'];
export const PUNKTE = { neu: 100, kaufGeraet: 30, leihen: 5, schmuck: 10, erfolg: 50, code: -60 };
export const schwelle = n => (n <= 1 ? 0 : Math.round(60 * (n - 1) ** 1.6 / 10) * 10);
export function rangVon(p) {
  let n = 1;
  while (p >= schwelle(n + 1)) n++;
  return n;
}
export function rangName(n) {
  const i = Math.floor((n - 1) / 3);
  if (i < RAENGE.length) return `${RAENGE[i]} ${['I', 'II', 'III'][(n - 1) % 3]}`;
  return `Legende ★${n - RAENGE.length * 3}`;
}
// Fortschritt zum nächsten Rang (für den Ladebalken); bei Minus-Punkten Balken 0 und Hinweis
export function rangInfo(p) {
  const n = rangVon(Math.max(0, p)), von = schwelle(n), bis = schwelle(n + 1);
  return { n, name: rangName(n), punkte: p, von, bis, anteil: p < 0 ? 0 : (p - von) / (bis - von) };
}

// Zeitwertung: Gold ≤ 0,8 · Silber ≤ 1,0 · Bronze ≤ 1,3 der (an den Traktor angepassten) Richtzeit
export function wertung(zeitfaktor) {
  if (zeitfaktor <= 0.8) return { stufe: 'gold', faktor: 1.3 };
  if (zeitfaktor <= 1.0) return { stufe: 'silber', faktor: 1.15 };
  if (zeitfaktor <= 1.3) return { stufe: 'bronze', faktor: 1.0 };
  return { stufe: '', faktor: 0.8 };
}
// Punkte für eine Aufgabe: 10 je Richtminute × Tempo × Sorgfalt × Wiederholung (+100 beim ersten Mal)
// ertrag: Zuschlag durch Tuning und Traktorgrösse (v2.0), nicht auf die 100 Punkte
export function punkteAufgabe({ richtMin, zeitfaktor, anstoesse, neu, wiederholungen, ertrag = 0 }) {
  const tempo = wertung(zeitfaktor).faktor;
  const sorg = anstoesse === 0 ? 1.2 : anstoesse <= 2 ? 1.0 : 0.8;
  const wdh = Math.max(0.5, 1 - 0.15 * wiederholungen);
  return Math.round(10 * richtMin * tempo * sorg * wdh * (1 + ertrag) + (neu ? PUNKTE.neu : 0));
}

// ---- Erfolge (einmalig, Münzen + 50 Punkte) ----
export const ERFOLGE = {
  ersterBallen: { name: 'Erster Ballen in der Scheune', muenzen: 10 },
  ersterAuftrag: { name: 'Erste Aufgabe geschafft', muenzen: 20 },
  ohneAnstossen: { name: 'Aufgabe ohne Anstossen', muenzen: 20 },
  sechsInEiner: { name: '6 Ballen in einer Fahrt', muenzen: 30 },
  fuenfAuftraege: { name: '5 Aufgaben geschafft', muenzen: 50 },
  zehnAuftraege: { name: '10 Aufgaben geschafft', muenzen: 80 },
  tempo50: { name: '50 km/h gefahren', muenzen: 30 },
  gestaltet: { name: 'Traktor zum ersten Mal gestaltet', muenzen: 20 },
  sprung20: { name: 'Sprung über 20 Meter', muenzen: 40 },
  repariert: { name: 'Traktor repariert', muenzen: 10 },
  alleVerstecke: { name: 'Alle 10 Verstecke gefunden', muenzen: 100 }
};

// ---- v2.0 Ballen-Bonus (PLAN 22.12.2026): Münzen und Punkte gleich viel ----
export const BALLEN = { je: 5, alle: 20, weg: 20 };
export const WEGE = ['gabel', 'wagen', 'kipper', 'alle'];
// sg: Stückgut nach dem Abliefern. Rückgabe: { fahrten: Bonus für gemeinsam gefahrene Ballen, wege: benutzte Lösungswege }
export function ballenBonus(sg) {
  let fahrten = 0;
  const wege = new Set();
  if (sg.einzeln === sg.anzahl) wege.add('gabel');
  for (const [nr, n] of Object.entries(sg.fahrten)) {
    if (n < 2) continue;
    fahrten += n * BALLEN.je;
    wege.add(sg.fahrtArt[nr]);
    if (n === sg.anzahl) { fahrten += BALLEN.alle; wege.add('alle'); }
  }
  return { fahrten, wege: WEGE.filter(w => wege.has(w)) };
}

