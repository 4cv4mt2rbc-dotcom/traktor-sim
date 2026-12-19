// Hof-Laden im Geräteschuppen (v0.3): Lackierungen, Geräte, Tuning – alles mit Münzen
// PLAN: Marktfarben ohne Grün+Gelb; Start Rot mit grauem Rahmen (Entscheid 16.12.2026)
// v1.0: jede weitere Lackierung ×1,5 (80/120/180/270/405), Geräte und Anhänger (8 Stück), PLAN 16.12.2026
import { T } from './texte.js';
import { GERAETE, lackPreis } from './wirtschaft.js';

export const LACKE = {
  rot: { name: 'Rot', lack: 0xb3261e, dach: 0xd5d8dc },
  gruen: { name: 'Grün', lack: 0x2f7d3a, dach: 0xd5d8dc },
  blau: { name: 'Blau', lack: 0x1f4f9c, dach: 0xd5d8dc },
  orange: { name: 'Orange', lack: 0xe0661b, dach: 0xd5d8dc },
  hellgruen: { name: 'Hellgrün, weisses Dach', lack: 0x7cb342, dach: 0xfafbfc },
  schwarz: { name: 'Schwarz', lack: 0x222428, dach: 0xd5d8dc }
};

// v0.5 Tuning (PLAN 16.12.2026): je Teil 3 Stufen, nur der Reihe nach; jede Stufe +5 km/h, Motor/Turbo +8 % Zug
export const TUNING = {
  motor: { name: 'Motor', farbe: 0xc0392b, zug: true },
  turbo: { name: 'Turbo', farbe: 0x7f8c8d, zug: true },
  getriebe: { name: 'Getriebe', farbe: 0x34495e, zug: false },
  reifen: { name: 'Reifen', farbe: 0x1b1c1e, zug: false }
};
export const TUNING_PREISE = [80, 150, 250];
export const TUNING_JE_STUFE = { kmh: 5, zug: 0.08 };
export const DROSSEL = { preis: 50, stufen: [0, 25, 40, 60, 80] };   // 0 = aus
export const tuningSumme = t => Object.keys(TUNING).reduce((s, k) => s + t[k], 0);

const hex = n => '#' + n.toString(16).padStart(6, '0');

// Liste neu aufbauen; aktion(art, id) mit art = 'lack' | 'waehlen' | 'geraet' | 'tuning' | 'drossel' | 'drosselStufe'
// v1.1 „Erst ansehen, dann kaufen“: Waren werden nicht mehr direkt gekauft, sondern mit aktion('ansehen', { art, id })
// am Traktor gezeigt; gekauft wird erst in der Anprobe-Leiste. Ansehen geht auch bei zu wenig Münzen (Sparziel).
export function baueLaden(liste, stand, aktion) {
  const ansehen = (art, id) => () => aktion('ansehen', { art, id });
  liste.textContent = '';
  const kopf = text => {
    const h = document.createElement('h2');
    h.className = 'abschnitt';
    h.textContent = text;
    liste.appendChild(h);
  };
  const ware = (farbe, name, preis, knopf, frei, klick, gewaehlt) => {
    const el = document.createElement('div');
    el.className = 'ware' + (gewaehlt ? ' gewaehlt' : '');
    const f = document.createElement('div');
    f.className = 'farbe';
    f.style.background = hex(farbe);
    const n = document.createElement('div');
    n.className = 'name';
    n.textContent = name;
    const p = document.createElement('div');
    p.className = 'preis';
    p.textContent = preis;
    const b = document.createElement('button');
    b.textContent = knopf;
    b.disabled = !frei;
    b.addEventListener('click', klick);
    el.append(f, n, p, b);
    liste.appendChild(el);
  };
  const lp = lackPreis(stand.lacke.length - 1);
  kopf(`${T.lacke} · ${T.lackNaechste(lp)}`);
  for (const [id, l] of Object.entries(LACKE)) {
    if (stand.lacke.includes(id)) {
      const g = stand.lack === id;
      ware(l.lack, l.name, T.gekauft, g ? T.gewaehlt : T.ansehen, !g, ansehen('lack', id), g);
    } else {
      ware(l.lack, l.name, T.preis(lp), T.ansehen, true, ansehen('lack', id));
    }
  }
  kopf(T.geraeteKopf);
  for (const [id, g] of Object.entries(GERAETE)) {
    if (stand.geraete[id]) ware(g.farbe, g.name, T.gekauft, T.gekauft, false, () => {});
    else ware(g.farbe, g.name, T.preis(g.preis), T.ansehen, true, ansehen('geraet', id));
  }
  // Tuning (v0.5)
  kopf(T.tuning(Math.round(40 + tuningSumme(stand.tuning) * TUNING_JE_STUFE.kmh)));
  for (const [id, t] of Object.entries(TUNING)) {
    const stufe = stand.tuning[id];
    const name = `${t.name} ${T.stufe(stufe)}`;
    if (stufe >= TUNING_PREISE.length) { ware(t.farbe, name, T.tuningVoll, T.gekauft, false, () => {}); continue; }
    ware(t.farbe, name, T.preis(TUNING_PREISE[stufe]), T.ansehenStufe(stufe + 1), true, ansehen('tuning', id));   // v1.1
  }
  if (!stand.drossel) {
    ware(0xe0a800, T.drossel, T.preis(DROSSEL.preis), T.ansehen, true, ansehen('drossel'));
  } else {
    const w = stand.drosselWert;
    ware(0xe0a800, T.drossel + ': ' + (w ? w + ' km/h' : T.aus), T.drosselInfo, T.drosselAendern, true, () => aktion('drosselStufe'));
  }
}
