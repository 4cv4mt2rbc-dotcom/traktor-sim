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

// Lackierungen: jede weitere kostet ×1,5 (Konzept 16.12.2026)
export const LACK_PREISE = [80, 120, 180, 270, 405];
export const lackPreis = gekaufte => LACK_PREISE[Math.min(gekaufte, LACK_PREISE.length - 1)];

// Gestalten-Stufen (v1.0 Gestalten-Stufen)
export const GRUNDFARBEN_PREISE = [20, 30, 45];        // Rot, Gelb, Blau – in beliebiger Reihenfolge, Preis nach Anzahl
export const MISCH_PREISE = [60, 90, 135];             // Stufe 1 halb-halb, 2 aufhellen/abdunkeln, 3 frei
export const PINSEL_PREISE = { klein: 30, gross: 45, schablonen: 70 };
export const TEXT_PREISE = [40, 60, 90, 135];          // Stufe 1 Weiss, 2 Farben, 3 Schriften, 4 Umriss und Schatten

// Tanken (v1.0 Tank): Volltank etwa 20–30 Münzen
export const DIESEL = { preisVoll: 30, warn: 0.1 };
// v1.2 (PLAN 19.12.2026 „Tank leer“): Kanister zu Fuss holen; Notkanister gratis, wenn der Tank leer ist und die Münzen
// nicht reichen; neue Profile starten mit 30 Münzen
export const KANISTER = { preis: 10, menge: 0.25 };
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
export function punkteAufgabe({ richtMin, zeitfaktor, anstoesse, neu, wiederholungen }) {
  const tempo = wertung(zeitfaktor).faktor;
  const sorg = anstoesse === 0 ? 1.2 : anstoesse <= 2 ? 1.0 : 0.8;
  const wdh = Math.max(0.5, 1 - 0.15 * wiederholungen);
  return Math.round(10 * richtMin * tempo * sorg * wdh + (neu ? PUNKTE.neu : 0));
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
  repariert: { name: 'Traktor repariert', muenzen: 10 }
};
