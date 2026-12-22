// Werkstatt (v2.0, PLAN 22.12.2026 „v2.0 Reiter der Werkstatt“, „v2.0 Prospekt“): Waren in fünf Reitern, Antippen öffnet den Prospekt
// mit Bild, Nutzen und Preis; dort Kaufen, Mieten, Geld leihen oder am Traktor ansehen. Nie ein Kauf ohne Prospekt.
import { T } from './texte.js';
import { GERAETE, miete, kaufKredit, eintausch } from './wirtschaft.js';
import { TRAKTOREN } from './traktor.js';

// Fertige Lackierungen (gratis); ohne Grün+Gelb (PLAN „v2.0 Markenschutz beim Gestalten“)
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
  motor: { name: 'Motor', zug: true },
  turbo: { name: 'Turbo', zug: true },
  getriebe: { name: 'Getriebe', zug: false },
  reifen: { name: 'Reifen', zug: false }
};
export const TUNING_PREISE = [80, 150, 250];
export const TUNING_JE_STUFE = { kmh: 5, zug: 0.08, ertrag: 0.02 };
export const DROSSEL = { preis: 50, stufen: [0, 25, 40, 60, 80] };   // 0 = aus
export const AUSPUFF = {
  standard: { name: 'Standard', preis: 0 },
  chrom: { name: 'Chrom hoch', preis: 50 },
  gebogen: { name: 'Gebogen mit Regenklappe', preis: 80 },
  doppel: { name: 'Doppelrohr', preis: 120 }
};
export const tuningSumme = t => Object.keys(TUNING).reduce((s, k) => s + t[k], 0);
export const tuningWert = t => Object.keys(TUNING).reduce((s, k) => s + TUNING_PREISE.slice(0, t[k]).reduce((a, b) => a + b, 0), 0);

const geraete = art => Object.keys(GERAETE).filter(k => GERAETE[k].art === art).map(id => ['geraet', id]);
export const REITER = {
  lack: () => [['gestalten', ''], ...Object.keys(LACKE).map(id => ['lack', id])],
  tuning: () => [...Object.keys(TUNING).map(id => ['tuning', id]), ['drossel', ''], ...Object.keys(AUSPUFF).map(id => ['auspuff', id])],
  werkzeug: () => geraete('werkzeug'),
  anhaenger: () => geraete('anhaenger'),
  traktor: () => Object.keys(TRAKTOREN).map(id => ['traktor', id])
};

// Alles zu einer Ware: { name, text, nutzen, preis, hat, gewaehlt, voll, status, kredit, mieten }
export function ware(art, id, stand, h) {
  const w = { art, id, text: '', nutzen: [], preis: 0, hat: false, kredit: true, mieten: false };
  if (art === 'gestalten') Object.assign(w, { name: T.gestaltenTitel, text: T.gestaltenInfo, status: T.gratis, hat: true });
  else if (art === 'lack') {
    const g = stand.lack === id && !stand.teile.rumpf;
    Object.assign(w, { name: LACKE[id].name, text: T.lackInfo, hat: true, gewaehlt: g, status: g ? T.gewaehlt : T.gratis });
  } else if (art === 'tuning') {
    const s = stand.tuning[id], kmh = 40 + tuningSumme(stand.tuning) * TUNING_JE_STUFE.kmh, voll = s >= TUNING_PREISE.length;
    Object.assign(w, { name: voll ? TUNING[id].name : T.probeStufe(TUNING[id].name, s + 1), text: T.tuningInfo[id], preis: TUNING_PREISE[s] || 0, hat: voll, voll,
      status: voll ? T.tuningVoll : `${T.stufe(s)} · ${T.preis(TUNING_PREISE[s])}` });
    if (!voll) {
      w.nutzen.push(T.probeTempo(kmh, kmh + TUNING_JE_STUFE.kmh));
      if (TUNING[id].zug) w.nutzen.push(T.probeZug);
      w.nutzen.push(T.mehrErtrag(Math.round(TUNING_JE_STUFE.ertrag * 100)));
    }
  } else if (art === 'drossel') {
    const v = stand.drosselWert;
    Object.assign(w, { name: T.drossel, text: T.probeDrossel, preis: DROSSEL.preis, hat: stand.drossel, status: stand.drossel ? (v ? v + ' km/h' : T.aus) : T.preis(DROSSEL.preis) });
  } else if (art === 'auspuff') {
    const hat = stand.auspuffe.includes(id), g = stand.auspuff === id;
    Object.assign(w, { name: AUSPUFF[id].name, text: T.auspuffInfo[id], preis: AUSPUFF[id].preis, hat, gewaehlt: g, kredit: false, status: g ? T.gewaehlt : hat ? T.gekauft : T.preis(AUSPUFF[id].preis) });
  } else if (art === 'geraet') {
    const fuer = Object.keys(h.aufgaben).filter(a => h.aufgaben[a].geraete.includes(id));
    Object.assign(w, { name: GERAETE[id].name, text: T.geraetInfo[id], preis: GERAETE[id].preis, hat: !!stand.geraete[id], mieten: true, fuer,
      nutzen: [T.fuerAufgabe(fuer.map(a => T.aufgabe[a][0]).join(', '))], status: stand.geraete[id] ? T.gekauft : T.preis(GERAETE[id].preis) });
  } else if (art === 'traktor') {
    const t = TRAKTOREN[id], e = Math.round(t.ertrag * 100), eigen = stand.traktor === id;
    Object.assign(w, { name: T.traktorName[id], text: T.traktorInfo[id], preis: t.preis, hat: eigen, gewaehlt: eigen, status: eigen ? T.deinTraktor : T.preis(t.preis),
      nutzen: id === 'hof' ? [] : [T.mehrZug(Math.round((t.masse.zug - 1) * 100)), T.mehrErtrag(e), ...(t.masse.lader.kraft >= 0.7 ? [T.langeGabel] : [])] });
  }
  return w;
}

const el = (art, klasse, text) => { const e = document.createElement(art); if (klasse) e.className = klasse; if (text !== undefined) e.textContent = text; return e; };

// sicht: { reiter, ware: null | [art, id], mieten, tuningMit, sicher }; h: { bild(art, id), reparatur(), aufgaben, aktiv, gehalten, tu(was, ...) }
export function baueLaden(ziel, sicht, stand, h) {
  ziel.textContent = '';
  ziel.className = sicht.ware ? 'prospekt' : '';
  if (sicht.ware) { baueProspekt(ziel, sicht, stand, h); return; }
  const reiter = el('div', 'reiter');
  for (const r of Object.keys(REITER)) {
    const b = el('button', r === sicht.reiter ? 'an' : '', T.reiter[r]);
    b.addEventListener('click', () => h.tu('reiter', r));
    reiter.appendChild(b);
  }
  const liste = el('div', 'waren');
  for (const [art, id] of REITER[sicht.reiter]()) {
    const w = ware(art, id, stand, h), b = el('button', 'ware' + (w.gewaehlt ? ' gewaehlt' : w.hat && art !== 'lack' && art !== 'gestalten' ? ' hat' : ''));
    const i = el('img'); i.src = h.bild(art, id); i.alt = '';
    b.append(i, el('span', 'name', art === 'tuning' ? T.tuningName[id] : w.name), el('span', 'preis', w.status));
    b.addEventListener('click', () => h.tu('ware', art, id));
    liste.appendChild(b);
  }
  ziel.append(reiter, liste);
}

function baueProspekt(ziel, sicht, stand, h) {
  const [art, id] = sicht.ware, w = ware(art, id, stand, h);
  const links = el('div', 'bildseite'), rechts = el('div', 'textseite'), i = el('img');
  i.src = h.bild(art, id); i.alt = w.name;
  links.appendChild(i);
  rechts.append(el('h2', '', w.name), el('p', '', w.text));
  if (w.nutzen.length) { const u = el('ul'); for (const n of w.nutzen) u.appendChild(el('li', '', n)); rechts.appendChild(u); }
  // Knopf; mit Grund ist er grau und sagt, warum
  const knopf = (eltern, text, klasse, klick, grund, zusatz) => {
    const b = el('button', klasse); b.append(el('span', '', text));
    if (grund || zusatz) b.append(el('small', '', grund || zusatz));
    b.disabled = !!grund;
    b.addEventListener('click', klick);
    eltern.appendChild(b);
    return b;
  };
  const knoepfe = el('div', 'kaufknoepfe');

  // Eintausch: eigener Traktor wird verkauft, Tuning auf Wunsch auch
  let preis = w.preis, tausch = null;
  if (art === 'traktor' && !w.hat) {
    const tw = tuningWert(stand.tuning), e = eintausch(TRAKTOREN[stand.traktor].preis, h.reparatur(), tw);
    tausch = { ...e, summe: e.traktor + (sicht.tuningMit ? 0 : e.tuning) };
    preis = w.preis - tausch.summe;
    const rechnung = el('div', 'rechnung');
    const zeile = (a, b, k) => { rechnung.append(el('span', k, a), el('span', 'zahl ' + (k || ''), b)); };
    zeile(T.neuerTraktor, String(w.preis));
    zeile(h.reparatur() > 0 ? T.eintauschSchaden(h.reparatur()) : T.eintausch, '−' + e.traktor);
    if (tw && !sicht.tuningMit) zeile(T.tuningVerkauft, '−' + e.tuning);
    zeile(preis >= 0 ? T.zuZahlen : T.bekommst, Math.abs(preis) + ' ' + T.muenzen, 'summe');
    rechts.appendChild(rechnung);
    if (tw) {
      const z = el('div', 'zeile wahl');
      knopf(z, T.tuningBehalten, 'zweit' + (sicht.tuningMit ? ' an' : ''), () => h.tu('tuningMit', true));
      knopf(z, T.tuningVerkaufen(e.tuning), 'zweit' + (sicht.tuningMit ? '' : ' an'), () => h.tu('tuningMit', false));
      rechts.append(z, el('p', 'info', sicht.tuningMit ? T.tuningBleibt : T.tuningWeg(tuningSumme(stand.tuning) * TUNING_JE_STUFE.ertrag * 100)));
    }
    rechts.appendChild(el('p', 'info', T.bleibtDein));
  } else if (w.preis && !w.hat) rechts.appendChild(el('div', 'grosspreis', T.preis(w.preis)));

  if (sicht.mieten) {
    // Miete gilt für eine Aufgabe: passende Aufgaben zum Starten
    rechts.appendChild(el('p', '', T.mietenWahl));
    for (const a of w.fuer) {
      const m = miete(h.aufgaben[a].geraete.filter(g => !stand.geraete[g]), h.aufgaben[a].richt);
      knopf(knoepfe, T.aufgabe[a][0], 'gross', () => h.tu('mieten', a), '', T.miete(m.grund, m.block / 60));
    }
    knopf(knoepfe, T.zurueck, 'zweit', () => h.tu('ware', art, id));
  } else {
    const sperre = art === 'traktor' && h.aktiv ? T.zuerstAbbrechen : '';
    const gehalten = h.gehalten ? T.zuerstAblegen : '';
    if (art === 'gestalten') knopf(knoepfe, T.gestaltenLos, 'gross', () => h.tu('gestalten'), gehalten);
    else if (art === 'drossel' && w.hat) knopf(knoepfe, T.drosselStellen(w.status), 'gross', () => h.tu('drosselStufe'));
    else if (w.hat && !w.voll) { if (art === 'lack' || art === 'auspuff') knopf(knoepfe, T.nehmen, 'gross', () => h.tu('nehmen', art, id), w.gewaehlt ? T.gewaehlt : ''); }
    else if (!w.hat) {
      const fehlt = preis - stand.muenzen;
      const text = sicht.sicher && fehlt <= 0 ?T.wirklichKaufen : preis < 0 ? T.tauschen : T.probeKaufen(preis);
      knopf(knoepfe, text, 'gross', () => h.tu('kaufen', art, id, preis), sperre || (fehlt > 0 ? T.probeSparen(fehlt) : ''));
      if (w.mieten) knopf(knoepfe, T.mieten, 'zweit', () => h.tu('mietenWahl'), h.aktiv ? T.zuerstAbbrechen : '', T.mietenInfo);
      if (w.kredit) {
        const k = kaufKredit(stand, preis);
        knopf(knoepfe, sicht.sicher && !k.grund ? T.wirklichLeihen : T.geldLeihen, 'zweit', () => h.tu('leihen', art, id, preis), sperre || k.grund && T.kreditGrund[k.grund](k), k.grund ? '' : T.kreditInfo(k.leihen, k.zurueck));
      }
    }
    if (art !== 'gestalten' && !(w.hat && (w.voll || art === 'traktor')))
      knopf(knoepfe, art === 'tuning' ? T.ansehenHoeren : T.ansehenTraktor, 'zweit', () => h.tu('ansehen', art, id), sperre || (art === 'drossel' ? T.probeNichtSichtbar : ''));
    knopf(knoepfe, T.zurueck, 'zweit', () => h.tu('liste'));
  }
  rechts.appendChild(knoepfe);
  ziel.append(links, rechts);
}
