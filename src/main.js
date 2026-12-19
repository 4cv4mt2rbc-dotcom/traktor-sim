// Start, Spielschleife, Zustände, Profile, Aufgaben, Anhänger, Spiegel, Münzen, Punkte, Erfolge, Schaden, Tank,
// Reparatur, Hof-Laden, Aussteigen, Einstellungen, Einführung, Speichern
// v1.0: PLAN Entscheidungen 16.12.2026 „v1.0 …“
import * as THREE from 'three';
import { T } from './texte.js';
import { baueWelt, hoehe, untergrund, START, WERKSTATT, ORTE, imBereich } from './welt.js';
import { baueTraktor, Fahrzeug, zeigeSchaden, zeigeTuning, setzeLack, setzeAuspuff, laderSchild, UEBER } from './traktor.js';
import { Gestalten, GRUNDFARBEN, AUSPUFF, TEXT, PALETTE_MAX, textFilter, farbeOk, zeichneText, ladeBild } from './gestalten.js';
import { Getriebe } from './getriebe.js';
import { Steuerung } from './steuerung.js';
import { Ton } from './ton.js';
import { Lader } from './lader.js';
import { Anhaenger } from './anhaenger.js';
import { Spiegel } from './spiegel.js';
import { Fuss } from './aussteigen.js';
import { Anprobe } from './anprobe.js';
import { LACKE, TUNING, TUNING_PREISE, TUNING_JE_STUFE, DROSSEL, tuningSumme, baueLaden } from './laden.js';
import { GERAETE, lackPreis, miete, PUNKTE, ERFOLGE, rangVon, rangInfo, rangName, tankKosten, DIESEL, KANISTER, START_MUENZEN, RAENGE, schwelle } from './wirtschaft.js';
import { Aufgaben, AUFGABEN } from './aufgaben.js';
import { ladeVerzeichnis, speichereVerzeichnis, neuesProfil, loescheProfil, ladeProfil, speichereProfil, nameOk, MAX_PROFILE } from './speicher.js';

const $ = id => document.getElementById(id);
const REPARATUR = { jeSchaden: 5, jeVerlust10: 10 };   // PLAN 16.12.2026
const TEST = new URLSearchParams(location.search).has('test');

// Texte aus texte.js setzen
document.querySelectorAll('[data-text]').forEach(el => { el.textContent = T[el.dataset.text]; });
$('hilfe').innerHTML = '';
T.hilfe.forEach(s => { const li = document.createElement('li'); li.textContent = s; $('hilfe').appendChild(li); });

// Version (einzige Quelle: version.json)
fetch('version.json').then(r => r.json()).then(j => { $('version').textContent = j.version; }).catch(() => { $('version').textContent = '?'; });

// ---- Profile und Spielstand (im Gerät gespeichert, Werte geprüft) ----
const verz = ladeVerzeichnis(TEST);
const profilId = verz.aktiv;
const zahl = (v, min, max, d) => (typeof v === 'number' && isFinite(v) ? Math.max(min, Math.min(max, v)) : d);

function baueStand(roh) {
  const st = {
    muenzen: Math.round(zahl(roh.muenzen, 0, 1e6, 0)),
    schaden: Math.round(zahl(roh.schaden, 0, 5, 0)),
    verlust: Math.round(zahl(roh.verlust, 0, UEBER.maxVerlust, 0) * 10) / 10,
    lacke: Array.isArray(roh.lacke) ? ['rot', ...roh.lacke.filter(l => LACKE[l] && l !== 'rot')] : ['rot'],
    lack: 'rot',
    geraete: {},
    auftraege: Math.round(zahl(roh.auftraege, 0, 1e6, 0)),
    // Gestalten v1.0 (alte Spraydosen entfallen, Rot und Gelb bleiben, PLAN 16.12.2026)
    farben: ['weiss', 'schwarz', ...(Array.isArray(roh.farben) ? roh.farben.filter(f => GRUNDFARBEN[f]) : [])],
    palette: Array.isArray(roh.palette) ? roh.palette.filter(farbeOk).slice(0, PALETTE_MAX) : [],
    misch: Math.round(zahl(roh.misch, 0, 3, 0)),
    pinsel: { klein: false, gross: false, schablonen: false },
    text: { stufe: 0, inhalt: '', schrift: 0, farbe: 0, umriss: false, schatten: false },
    auspuffe: ['standard', ...(Array.isArray(roh.auspuffe) ? roh.auspuffe.filter(a => AUSPUFF[a] && a !== 'standard') : [])],
    auspuff: 'standard',
    spray: {},
    tuning: Object.fromEntries(Object.keys(TUNING).map(k => [k, Math.round(zahl(roh.tuning && roh.tuning[k], 0, TUNING_PREISE.length, 0))])),
    drossel: roh.drossel === true,
    drosselWert: 0,
    code: { tag: '', ok: 0, fehl: 0 },
    // v1.0
    punkte: Math.round(zahl(roh.punkte, -1e6, 1e8, 0)),
    erfolge: {},
    aufgaben: { erledigt: {}, letzte: [], zuletzt: '', best: null },
    tank: zahl(roh.tank, 0, 1, 1),
    kanister: roh.kanister === true,   // v1.2: Kanister Diesel in der Hand (zu Fuss)
    einfuehrung: roh.einfuehrung === true || (roh.einfuehrung === undefined && Math.round(zahl(roh.auftraege, 0, 1e6, 0)) > 0)
  };
  if (st.drossel && DROSSEL.stufen.includes(roh.drosselWert)) st.drosselWert = roh.drosselWert;
  if (roh.code && typeof roh.code.tag === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(roh.code.tag)) {
    st.code = { tag: roh.code.tag, ok: Math.round(zahl(roh.code.ok, 0, 5, 0)), fehl: Math.round(zahl(roh.code.fehl, 0, 3, 0)) };
  }
  // Geräte: v1.0 Objekt; v0.3–v0.5 einzelne Felder schaufel/kipper
  for (const id of Object.keys(GERAETE)) st.geraete[id] = !!((roh.geraete && roh.geraete[id] === true) || roh[id] === true);
  st.farben = [...new Set(st.farben)];
  st.auspuffe = [...new Set(st.auspuffe)];
  if (st.auspuffe.includes(roh.auspuff)) st.auspuff = roh.auspuff;
  if (roh.pinsel && typeof roh.pinsel === 'object') for (const k of Object.keys(st.pinsel)) st.pinsel[k] = roh.pinsel[k] === true;
  if (roh.text && typeof roh.text === 'object') {
    const t = roh.text;
    st.text.stufe = Math.round(zahl(t.stufe, 0, 4, t.frei === true ? 1 : 0));   // v0.4 „frei“ = Stufe 1
    st.text.inhalt = textFilter(t.inhalt);
    st.text.schrift = Math.round(zahl(t.schrift, 0, TEXT.schriften.length - 1, 0));
    st.text.farbe = Math.round(zahl(t.farbe, 0, TEXT.farben.length - 1, 0));
    st.text.umriss = t.umriss === true; st.text.schatten = t.schatten === true;
  }
  if (roh.spray && typeof roh.spray === 'object') {
    for (const k of ['oben', 'links', 'rechts']) {
      const d = roh.spray[k];
      if (typeof d === 'string' && d.startsWith('data:image/png;base64,') && d.length < 1.5e6) st.spray[k] = d;
    }
  }
  if (st.lacke.includes(roh.lack)) st.lack = roh.lack;
  if (roh.erfolge && typeof roh.erfolge === 'object') for (const k of Object.keys(ERFOLGE)) if (roh.erfolge[k] === true) st.erfolge[k] = true;
  const a = roh.aufgaben;
  if (a && typeof a === 'object') {
    if (a.erledigt && typeof a.erledigt === 'object') for (const k of Object.keys(AUFGABEN)) { const n = Math.round(zahl(a.erledigt[k], 0, 1e6, 0)); if (n) st.aufgaben.erledigt[k] = n; }
    if (Array.isArray(a.letzte)) st.aufgaben.letzte = a.letzte.filter(k => AUFGABEN[k]).slice(-5);
    if (AUFGABEN[a.zuletzt]) st.aufgaben.zuletzt = a.zuletzt;
    if (a.best && typeof a.best.t === 'number' && isFinite(a.best.t) && a.best.t > 10) st.aufgaben.best = { t: a.best.t, kmh: Math.round(zahl(a.best.kmh, 0, 200, 40)) };
  } else if (st.auftraege > 0) st.aufgaben.erledigt.ballen = st.auftraege;   // v0.5: Aufträge waren Ballen
  return st;
}
const stand = baueStand(ladeProfil(profilId, TEST) || {});
let speicherOk = true;

// Renderer: Pixelverhältnis höchstens 1,5 (PLAN Abschnitt 3)
const renderer = new THREE.WebGLRenderer({ canvas: $('bild'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const szene = new THREE.Scene();
const kamera = new THREE.PerspectiveCamera(68, 1, 0.05, 5000);
const welt = baueWelt(szene, renderer);
const { hindernisse, licht, gatter } = welt;
const traktor = baueTraktor(LACKE[stand.lack].lack);
setzeLack(traktor, LACKE[stand.lack]);
traktor.kopf.add(kamera);
const spiegel = new Spiegel(renderer, szene, traktor.gruppe, kamera);   // vor dem ersten Positionieren bauen
szene.add(traktor.gruppe);
const lader = new Lader(traktor.gruppe, traktor.lackMat);
laderSchild(lader.schwinge, lader.rohrZ);
const anhaenger = new Anhaenger(szene, hoehe, hindernisse);

const getriebe = new Getriebe();
const fz = new Fahrzeug({ hoehe, untergrund });
fz.verlust = stand.verlust;
fz.tank = stand.tank;
const ton = new Ton();
ton.an = verz.einstellungen.tonAn;
ton.laut = verz.einstellungen.laut;
// v1.0.2: nach Hintergrund oder Anruf den Ton beim nächsten Antippen bzw. beim Zurückkehren wieder starten
window.addEventListener('pointerdown', () => ton.wecken(), true);
document.addEventListener('visibilitychange', () => { if (!document.hidden) ton.wecken(); });
document.body.classList.toggle('links', verz.einstellungen.links);

// Aufgaben (Kontext für die einzelnen Aufgaben)
const spitze = new THREE.Vector3();
const ctx = { szene, hindernisse, welt, fz, lader, anhaenger, getriebe, gatter, ton, stand, spitze, gekippt: false, melde: (t, s) => melde(t, s) };
const aufgaben = new Aufgaben(ctx);

// Schaden überall zeigen: Modell, Spiegel, Fahrmodell (v0.5)
function schadenZeigen() {
  zeigeSchaden(traktor, stand.schaden);
  fz.schaden = stand.schaden;
  spiegel.setzeKaputt(stand.schaden >= 4);
}
// Tuning und Drossel ins Fahrmodell und ans Modell übernehmen (v0.5)
function tuningAnwenden() {
  const t = stand.tuning;
  fz.tempoFaktor = (40 + tuningSumme(t) * TUNING_JE_STUFE.kmh) / 40;
  fz.zugFaktor = 1 + TUNING_JE_STUFE.zug * (t.motor + t.turbo);
  fz.drossel = stand.drossel ? stand.drosselWert : 0;
  zeigeTuning(traktor, t);
}
schadenZeigen();
tuningAnwenden();
setzeAuspuff(traktor, stand.auspuff);
for (const [k, d] of Object.entries(stand.spray)) ladeBild(traktor.flaechen[k], d);
zeichneText(traktor.textLeinwand, stand.text);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => zeichneText(traktor.textLeinwand, stand.text));

// Aussenkamera (Verfolger schräg hinten oben), v0.4
const aussen = new THREE.PerspectiveCamera(55, 1, 0.1, 5000);
let kameraArt = 'kabine';   // kabine | aussen
const aussenZiel = new THREE.Vector3(), aussenPos = new THREE.Vector3(), aussenBlick = new THREE.Vector3();
let aussenNeu = true;
function aussenSchritt(dt) {
  const abstand = anhaenger.art && anhaenger.angekuppelt ? 13 : 9;
  const r = fz.richtung + steuerung.blick.gier * 2.2;   // Wischen dreht um den Traktor
  const hoeheK = 4.2 + steuerung.blick.nick * 6;
  aussenZiel.set(fz.x + Math.sin(r) * abstand, 0, fz.z + Math.cos(r) * abstand);
  aussenZiel.y = Math.max(hoehe(aussenZiel.x, aussenZiel.z) + 1.2, hoehe(fz.x, fz.z) + hoeheK);
  if (aussenNeu) { aussenPos.copy(aussenZiel); aussenNeu = false; }
  else aussenPos.lerp(aussenZiel, Math.min(1, dt * 3));
  aussen.position.copy(aussenPos);
  aussenBlick.set(fz.x - Math.sin(fz.richtung) * 1.5, hoehe(fz.x, fz.z) + 1.6, fz.z - Math.cos(fz.richtung) * 1.5);
  aussen.lookAt(aussenBlick);
}

// Zustände: start | fahren | fuss | pause | laden | anprobe | gestalten | code | brett | ergebnis | einstellungen | raenge
let zustand = 'start';
let anstossZeit = 0;
const lichtZiel = new THREE.Vector3(), lichtVersatz = new THREE.Vector3(-45, 70, -60);

function sichern() {
  if (!profilId) return;
  stand.verlust = fz.verlust;
  stand.tank = Math.round(fz.tank * 1000) / 1000;
  speicherOk = speichereProfil(profilId, stand, TEST);
}

function lage() {
  fz.setzeLage(traktor.gruppe);
  traktor.gruppe.updateMatrixWorld(true);
  lader.spitzeWelt(spitze);
}

// ---- Geräte: gekauft, geliehen oder immer da (Gabel, Wagen) ----
const WERKZEUGE = ['gabel', 'schaufel', 'palettengabel', 'holzgreifer'];
const ANHAENGER_ARTEN = ['wagen', 'kipper', 'wasserfass', 'vieh', 'grubber', 'langholz'];
// Anhänger, die zur laufenden Aufgabe passen (null = ohne); Zeitfahren und ohne Aufgabe: alle
const PASST = { ballen: [null, 'wagen', 'kipper'], huegel: ['wagen'], sand: [null, 'kipper'], saecke: [null, 'wagen'], wasser: [null, 'wasserfass'],
  kuehe: [null, 'vieh'], grubbern: [null, 'grubber'], holz: [null, 'langholz'] };
const hat = g => aufgaben.verfuegbar(g);
const ladeY = () => (aufgaben.aktiv ? aufgaben.aktiv.ladeY() : 0.75);

function neuStart(werkzeug = lader.werkzeug, anh = null) {
  fz.reset(START.x, START.z, START.richtung);
  getriebe.gang = 1;
  anhaenger.leeren();
  lader.hub = 0; lader.kipp = 0; lader.stellen();
  lader.setzeWerkzeug(hat(werkzeug) ? werkzeug : 'gabel');
  lader.setzeSand(false);
  spiegel.rueckAn = false;
  lage();
  anhaenger.waehle(anh, traktor.gruppe, fz.richtung, ladeY());
  $('auftrag').classList.remove('fertig');
}
neuStart('gabel', null);

// Kurze Meldungen (grün = gut, orange = schlecht)
let meldungZeit = 0;
function melde(text, schlecht) {
  const m = $('meldung');
  m.textContent = text;
  m.classList.toggle('schlecht', !!schlecht);
  m.hidden = false;
  meldungZeit = 2.2;
}

function zeigeMuenzen(plus) {
  $('muenzZahl').textContent = stand.muenzen;
  if (plus) { const m = $('muenzen'); m.classList.remove('plus'); void m.offsetWidth; m.classList.add('plus'); }
}

// ---- Punkte, Rang, Erfolge ----
// Rang-Übersicht: alle Stufen mit Punkte-Schwelle, aktuelle markiert, 2 Legenden-Stufen voraus
let raengeVorher = 'fahren';
function zeigeRaenge() {
  const r = rangInfo(stand.punkte), liste = $('raengeListe');
  $('raengePunkte').textContent = T.raengePunkte(stand.punkte);
  $('raengeNoch').textContent = stand.punkte < 0 ? T.raengeMinus(stand.punkte) : T.raengeNoch(r.bis - stand.punkte, rangName(r.n + 1));
  liste.textContent = '';
  const bisN = Math.max(RAENGE.length * 3 + 2, r.n + 2);
  let jetztEl = null;
  for (let n = 1; n <= bisN; n++) {
    if ((n - 1) % 3 === 0 && n <= RAENGE.length * 3 + 1) {
      const g = document.createElement('div'); g.className = 'gruppe';
      g.textContent = n <= RAENGE.length * 3 ? RAENGE[(n - 1) / 3] : rangName(n).split(' ')[0];
      liste.appendChild(g);
    }
    const z = document.createElement('div');
    z.className = 'stufe ' + (n === r.n ? 'jetzt' : n < r.n ? 'erreicht' : 'offen');
    const a = document.createElement('span'); a.textContent = (n < r.n ? '✓ ' : n === r.n ? '▶ ' : '') + rangName(n);
    const b = document.createElement('span'); b.textContent = T.raengeAb(schwelle(n));
    z.append(a, b); liste.appendChild(z);
    if (n === r.n) jetztEl = z;
  }
  if (jetztEl) requestAnimationFrame(() => jetztEl.scrollIntoView({ block: 'center' }));
}
function zeigeRang() {
  const r = rangInfo(stand.punkte);
  $('rangName').textContent = r.name;
  $('rangBalken').firstElementChild.style.width = Math.round(Math.max(0, Math.min(1, r.anteil)) * 100) + '%';
  $('rangText').textContent = stand.punkte < 0 ? T.rangMinus(stand.punkte) : T.rangPunkte(stand.punkte, r.bis);
  $('rang').classList.toggle('minus', stand.punkte < 0);
}
function punkte(n) {
  const vor = rangVon(Math.max(0, stand.punkte));
  stand.punkte += n;
  const nach = rangVon(Math.max(0, stand.punkte));
  zeigeRang();
  if (nach > vor) { zeigeBanner(T.rangAuf(rangName(nach))); ton.fanfare(); }
}
let bannerZeit = 0;
function zeigeBanner(text) {
  const b = $('banner');
  b.textContent = text;
  b.hidden = false;
  bannerZeit = 3.5;
}
function erfolg(id) {
  if (!id || stand.erfolge[id] || !ERFOLGE[id]) return;
  const e = ERFOLGE[id];
  stand.erfolge[id] = true;
  stand.muenzen += e.muenzen;
  zeigeMuenzen(true);
  zeigeBanner(T.erfolg(e.name, e.muenzen));
  ton.fanfare();
  punkte(PUNKTE.erfolg);
  sichern();
}

function reparaturKosten() { return stand.schaden * REPARATUR.jeSchaden + Math.round(fz.verlust * 10) * REPARATUR.jeVerlust10; }
function inWerkstatt() { return fz.x > WERKSTATT.x0 && fz.x < WERKSTATT.x1 && fz.z > WERKSTATT.z0 && fz.z < WERKSTATT.z1; }
const imStand = () => Math.abs(fz.v) < 0.3;
const anTankstelle = () => imBereich(ORTE.tankstelle, fz.x, fz.z);

// Hof-Laden
function kaufe(preis) {
  if (stand.muenzen < preis) return false;
  stand.muenzen -= preis;
  ton.muenze();
  melde(T.gekauftMeldung);
  return true;
}
function ladenAktion(art, id) {
  if (art === 'tuning') {
    const stufe = stand.tuning[id], preis = TUNING_PREISE[stufe];
    if (preis === undefined || !kaufe(preis)) return;
    stand.tuning[id] = stufe + 1;
    tuningAnwenden();
    punkte(PUNKTE.schmuck);
  } else if (art === 'drossel') {
    if (stand.drossel || !kaufe(DROSSEL.preis)) return;
    stand.drossel = true;
    stand.drosselWert = 0;
  } else if (art === 'drosselStufe') {
    if (!stand.drossel) return;
    const s = DROSSEL.stufen;
    stand.drosselWert = s[(s.indexOf(stand.drosselWert) + 1) % s.length];
    tuningAnwenden();
  } else if (art === 'geraet') {
    if (stand.geraete[id] || !GERAETE[id] || !kaufe(GERAETE[id].preis)) return;
    stand.geraete[id] = true;
    punkte(PUNKTE.kaufGeraet);
  } else if (art === 'lack') {
    if (!LACKE[id] || stand.lacke.includes(id) || !kaufe(lackPreis(stand.lacke.length - 1))) return;
    stand.lacke.push(id);
    punkte(PUNKTE.schmuck);
    art = 'waehlen';
  }
  if (art === 'waehlen' && LACKE[id] && stand.lacke.includes(id)) {
    stand.lack = id;
    setzeLack(traktor, LACKE[id]);
    schadenZeigen();
  }
  sichern();
  zeigeMuenzen();
  zeigeLaden();
}
function zeigeLaden() {
  $('ladenMuenzen').textContent = T.preis(stand.muenzen);
  baueLaden($('angebot'), stand, (art, id) => (art === 'ansehen' ? probeStart(id.art, id.id) : ladenAktion(art, id)));
}

// ---- v1.1 „Erst ansehen, dann kaufen“ (PLAN 18.12.2026) ----
// Die Ware wird nur probehalber am Traktor gezeigt (drehbare Kamera); gespeichert wird erst beim Kauf.
// „Zurück“ oder „Laden verlassen“ stellt den Traktor genau wie vorher her.
const anprobe = new Anprobe($('bild'));
let probe = null;        // { art, id, bild: true wenn am Traktor sichtbar }
let probeVorher = null;  // { werkzeug, sand, anh }
let hoerprobe = 0;       // Restzeit der Hörprobe in s
const HOERPROBE = 2.6;
const probeMitte = new THREE.Vector3();
function werkzeugProbeOk() { return !(aufgaben.aktiv && aufgaben.aktiv.gehalten); }
function anhaengerProbeOk() {
  if (aufgaben.aktiv) return 'probeAufgabe';
  if (anhaenger.art && (!anhaenger.angekuppelt || anhaenger.anzahlBallen > 0 || anhaenger.sand > 0 || anhaenger.wasser > 0)) return 'probeLeeren';
  return '';
}
function probeStart(art, id) {
  probe = { art, id, bild: false };
  probeVorher = { werkzeug: lader.werkzeug, sand: !!lader.sandVoll, anh: anhaenger.art };
  hoerprobe = 0;
  let hinweis = '';
  if (art === 'lack') { setzeLack(traktor, LACKE[id]); schadenZeigen(); probe.bild = true; }
  else if (art === 'tuning') { zeigeTuning(traktor, { ...stand.tuning, [id]: stand.tuning[id] + 1 }); probe.bild = true; }
  else if (art === 'geraet') {
    if (GERAETE[id].art === 'werkzeug') {
      if (werkzeugProbeOk()) { lader.setzeWerkzeug(id); lader.setzeSand(false); probe.bild = true; } else hinweis = T.probeBallen;
    } else {
      const grund = anhaengerProbeOk();
      if (!grund) { lage(); anhaenger.waehle(id, traktor.gruppe, fz.richtung, ladeY()); probe.bild = true; } else hinweis = T[grund];
    }
  }
  setzeZustand('anprobe');
  anprobe.start(4.5 + (anhaenger.art ? anhaenger.daten.laenge + 1 : 0));
  zeigeProbe(hinweis);
}
// Traktor wieder wie vor der Anprobe (gekaufte Teile sind dann schon im Stand bzw. in probeVorher)
function probeEnde() {
  const v = probeVorher;
  probe = null; probeVorher = null; hoerprobe = 0;
  anprobe.stop();
  for (const m of welt.schuppen) m.visible = true;
  steuerung.blick.gier = 0; steuerung.blick.nick = 0;
  setzeLack(traktor, LACKE[stand.lack]); schadenZeigen();
  zeigeTuning(traktor, stand.tuning);
  if (!v) return;
  if (lader.werkzeug !== v.werkzeug) lader.setzeWerkzeug(v.werkzeug);
  lader.setzeSand(v.sand);
  if (anhaenger.art !== v.anh) { lage(); anhaenger.waehle(v.anh, traktor.gruppe, fz.richtung, ladeY()); }
}
function zeigeProbe(hinweis = '') {
  const { art, id } = probe, info = [];
  let name, preis = 0, hat = false;
  if (art === 'lack') {
    name = LACKE[id].name; hat = stand.lacke.includes(id); preis = lackPreis(stand.lacke.length - 1);
    info.push(hat ? T.probeLackHat : T.probeLack);
  } else if (art === 'geraet') {
    name = GERAETE[id].name; preis = GERAETE[id].preis;
    info.push(T.geraetInfo[id]);
  } else if (art === 'tuning') {
    const s = stand.tuning[id] + 1, kmh = 40 + tuningSumme(stand.tuning) * TUNING_JE_STUFE.kmh;
    name = T.probeStufe(TUNING[id].name, s); preis = TUNING_PREISE[s - 1];
    info.push(T.probeTempo(kmh, kmh + TUNING_JE_STUFE.kmh));
    if (TUNING[id].zug) info.push(T.probeZug);
    info.push(id === 'reifen' ? T.probeReifen : id === 'turbo' && s === 1 ? T.probeTurbo : T.probeUnsichtbar);
  } else if (art === 'drossel') {
    name = T.drossel; preis = DROSSEL.preis;
    info.push(T.probeDrossel);
  }
  if (hinweis) info.push(hinweis);
  $('anprobeName').textContent = name;
  $('anprobeMuenzen').textContent = T.preis(stand.muenzen);
  $('anprobeInfo').textContent = info.join(' · ');
  $('anprobeDrehen').hidden = !probe.bild && art !== 'tuning';
  const k = $('anprobeKnoepfe');
  k.textContent = '';
  const knopf = (text, klasse, klick, aus) => { const b = document.createElement('button'); b.className = klasse; b.textContent = text; b.disabled = !!aus; b.addEventListener('click', klick); k.appendChild(b); return b; };
  if (hat) knopf(T.probeWaehlen, 'gross', () => { ladenAktion('waehlen', id); setzeZustand('laden'); });
  else {
    const ok = stand.muenzen >= preis;
    knopf(ok ? T.probeKaufen(preis) : T.probeSparen(preis - stand.muenzen), 'gross', probeKaufen, !ok);
  }
  if (art === 'tuning') knopf(T.probeAnhoeren, 'zweit', () => { ton.init(); hoerprobe = HOERPROBE; });
  knopf(T.probeZurueck, 'zweit', () => setzeZustand('laden'));
  knopf(T.probeLadenZu, 'zweit', () => setzeZustand('fahren'));
}
function probeKaufen() {
  const { art, id } = probe;
  const vorher = stand.muenzen;
  ladenAktion(art === 'lack' ? 'lack' : art, id);
  if (stand.muenzen === vorher) return;   // nicht gekauft
  // Gekauftes Gerät bleibt gleich am Traktor (sofern es gezeigt wurde)
  if (art === 'geraet' && probe.bild) {
    if (GERAETE[id].art === 'werkzeug') { probeVorher.werkzeug = id; probeVorher.sand = false; } else probeVorher.anh = id;
  }
  setzeZustand('laden');
}
// Mittelpunkt für die Kamera: Traktor, mit Anhänger etwas nach hinten
function probeMittelpunkt() {
  const [vx, vz] = fz.vorwaerts();
  const zurueck = anhaenger.art && anhaenger.angekuppelt ? (anhaenger.daten.laenge + 1.5) / 2 : 0.3;
  probeMitte.set(fz.x - vx * zurueck, hoehe(fz.x, fz.z) + 1.3, fz.z - vz * zurueck);
  return probeMitte;
}

// ---- Aufgaben-Brett, Start, Abschluss ----
function aufgabeStarten(id) {
  if (aufgaben.aktiv) return;
  const fehlt = aufgaben.fehlt(id);
  aufgaben.start(id);
  const d = AUFGABEN[id];
  if (id === 'kuehe') gatter.setze(false);
  neuStart(d.werkzeug, d.anhaenger);
  aufgaben.beginne();
  einfPruefen('brett');
  melde(T.aufgabe[id][0] + (fehlt.length ? ' · ' + T.geliehenAuf(fehlt.map(g => GERAETE[g].name).join(', ')) : ''));
  setzeZustand('fahren');
  sichern();
}
// geliehene Geräte zurückgeben (abbauen)
function rueckgabe(geliehen) {
  if (geliehen.includes(lader.werkzeug)) { lader.setzeWerkzeug('gabel'); lader.setzeSand(false); }
  if (anhaenger.art && geliehen.includes(anhaenger.art)) anhaenger.waehle(null, traktor.gruppe, fz.richtung);
}
let abbrechenFrage = false;
function aufgabeAbbrechen() {
  if (!aufgaben.aktiv) return;
  const geliehen = aufgaben.leihe ? aufgaben.leihe.ids : [];
  aufgaben.stop();
  rueckgabe(geliehen);
  getriebe.modusSperre = false;
  abbrechenFrage = false;
}
function abschluss() {
  const a = aufgaben.aktiv, id = aufgaben.id;
  const geliehen = aufgaben.leihe ? aufgaben.leihe.ids : [];
  const e = aufgaben.abschliessen();
  aufgaben.stop();
  rueckgabe(geliehen);
  zeigeMuenzen(true);
  ton.muenze();
  zeigeErgebnis(e);
  punkte(e.punkte);
  erfolg('ersterAuftrag');
  if (e.ohneAnstoss && id !== 'zeitfahren') erfolg('ohneAnstossen');
  if (stand.auftraege >= 5) erfolg('fuenfAuftraege');
  if (stand.auftraege >= 10) erfolg('zehnAuftraege');
  sichern();
  void a;
}
function zeigeErgebnis(e) {
  const l = $('ergebnisListe');
  l.textContent = '';
  const zeile = (name, wert, klasse) => {
    const n = document.createElement('div'); n.textContent = name;
    const w = document.createElement('div'); w.textContent = wert; w.className = 'zahl';
    if (klasse) { n.className = klasse; w.className += ' ' + klasse; }
    l.append(n, w);
  };
  $('ergebnisAufgabe').textContent = T.aufgabe[e.id][0];
  zeile(T.eLohn, '+' + e.lohn);
  if (e.sorgfalt) zeile(T.eSorgfalt, '+' + e.sorgfalt);
  if (e.erst) zeile(T.eErst, '+' + e.erst);
  if (e.abw) zeile(T.eAbw, '+' + e.abw);
  if (e.extra) zeile(T.eExtra, '+' + e.extra);
  if (e.miete) zeile(T.eMiete(e.verlaengert), '−' + e.miete);
  zeile(T.eGewinn, e.gewinn + ' ' + T.muenzen, 'summe');
  zeile(T.ePunkte, (e.punkte >= 0 ? '+' : '') + e.punkte);
  zeile(T.eZeit, T.zeit(e.t));
  const w = $('ergebnisWertung');
  w.textContent = T.wertung[e.wertung] + (e.id === 'zeitfahren' ? ' · ' + (e.neueBest ? T.eNeueBest : T.eKeineBest) : '');
  w.className = 'wertung ' + (e.wertung || 'ohne');
  setzeZustand('ergebnis');
}

function zeigeBrett() {
  const l = $('brettListe');
  l.textContent = '';
  $('brettMuenzen').textContent = T.preis(stand.muenzen);
  const A = stand.aufgaben;
  for (const [id, d] of Object.entries(AUFGABEN)) {
    const el = document.createElement('div');
    const laeuft = aufgaben.id === id;
    el.className = 'aufgabe' + (laeuft ? ' laeuft' : '');
    const kopf = document.createElement('div'); kopf.className = 'name';
    kopf.textContent = T.aufgabe[id][0];
    if (A.zuletzt && A.zuletzt !== id) { const s = document.createElement('span'); s.className = 'stern'; s.textContent = '★'; s.title = T.abwechslung; kopf.appendChild(s); }
    const info = document.createElement('div'); info.className = 'info'; info.textContent = T.aufgabe[id][1];
    const lohn = document.createElement('div'); lohn.className = 'lohn';
    const erledigt = A.erledigt[id] || 0;
    lohn.textContent = T.lohn(d.lohn, erledigt ? 0 : d.erst) + (erledigt ? ' · ' + T.geschafft(erledigt) : '');
    el.append(kopf, info, lohn);
    if (id === 'zeitfahren' && A.best) { const b = document.createElement('div'); b.className = 'info'; b.textContent = T.bestzeit(T.zeit(A.best.t)); el.appendChild(b); }
    // Geräte: gekauft oder leihen; Sparziel
    const fehlt = aufgaben.fehlt(id);
    const ger = document.createElement('div'); ger.className = 'geraete';
    if (!d.geraete.length) ger.textContent = T.keineGeraete;
    for (const g of d.geraete) {
      const z = document.createElement('div');
      z.textContent = stand.geraete[g] ? T.geraetGekauft(GERAETE[g].name) : T.geraetLeihen(GERAETE[g].name, GERAETE[g].preis);
      z.className = stand.geraete[g] ? 'ok' : 'fehlt';
      ger.appendChild(z);
    }
    el.appendChild(ger);
    let m = null;
    if (fehlt.length) {
      m = miete(fehlt, d.richt);
      const mz = document.createElement('div'); mz.className = 'info'; mz.textContent = T.miete(m.grund, m.block / 60); el.appendChild(mz);
      const ziel = fehlt.reduce((s, g) => s + GERAETE[g].preis, 0);
      const spar = document.createElement('div'); spar.className = 'spar';
      const balken = document.createElement('div'); balken.className = 'balken'; const f = document.createElement('div');
      f.style.width = Math.min(100, Math.round(stand.muenzen / ziel * 100)) + '%'; balken.appendChild(f);
      const st = document.createElement('div'); st.className = 'info'; st.textContent = T.sparziel(Math.min(stand.muenzen, ziel), ziel);
      spar.append(balken, st);
      el.appendChild(spar);
    }
    const b = document.createElement('button');
    if (laeuft) {
      b.textContent = abbrechenFrage ? T.abbrechenWirklich : T.aufgabeAbbrechen;
      b.className = 'warn';
      b.addEventListener('click', () => {
        if (!abbrechenFrage) { abbrechenFrage = true; zeigeBrett(); setTimeout(() => { if (abbrechenFrage) { abbrechenFrage = false; if (zustand === 'brett') zeigeBrett(); } }, 3000); return; }
        aufgabeAbbrechen();
        zeigeBrett();
      });
    } else if (aufgaben.aktiv) {
      b.textContent = T.zuerstAbbrechen; b.disabled = true;
    } else {
      b.textContent = m ? T.leihenStarten(m.grund) : T.aufgabeStarten;
      b.addEventListener('click', () => aufgabeStarten(id));
    }
    el.appendChild(b);
    l.appendChild(el);
  }
}

// ---- Steuerung ----
const steuerung = new Steuerung({
  hoch: () => getriebe.hoch(fz.v),
  runter: () => getriebe.runter(fz.v),
  modus: () => { if (!getriebe.wechselModus()) melde(T.modusGesperrt, true); },
  motor: () => {
    if (!fz.motorAn && fz.tank <= 0) { melde(T.keinDiesel, true); return; }   // v1.2
    if (!fz.motorAn) { fz.motorAn = true; fz.dieselAus = false; fz.abgewuergt = false; fz.ueberhitzt = false; fz.zieh = 0; }
    else { fz.motorAn = false; fz.abgewuergt = false; }
  },
  hupe: an => ton.hupe(an),
  ton: () => { ton.setzeAn(!ton.an); verz.einstellungen.tonAn = ton.an; speichereVerzeichnis(verz, TEST); zeigeTon(); },
  pause: () => setzeZustand('pause'),
  weiter: () => setzeZustand('fahren'),
  neu: () => { aufgabeAbbrechen(); neuStart(lader.werkzeug, null); setzeZustand('fahren'); },
  los: () => {
    if (!profilId) return;
    ton.init(); vollbild(); setzeZustand('fahren');
    if (!stand.einfuehrung) einfStart();
  },
  werkzeug: () => {
    const held = aufgaben.aktiv && aufgaben.aktiv.gehalten;
    if (held) { melde(T.werkzeugNichtMitBallen, true); return; }
    if (!imStand()) { melde(T.werkzeugNurStand, true); return; }
    const liste = WERKZEUGE.filter(hat);
    if (liste.length < 2) { melde(T.werkzeugFehlt, true); return; }
    const neu = liste[(liste.indexOf(lader.werkzeug) + 1) % liste.length];
    if (lader.wechsle(neu)) lader.setzeSand(false);
  },
  anhaenger: () => {
    if (anhaenger.art && !anhaenger.angekuppelt) { melde(T.erstAnkuppeln, true); return; }
    if (!imStand()) { melde(T.anhaengerNurStand, true); return; }
    if (anhaenger.anzahlBallen > 0 || anhaenger.sand > 0 || anhaenger.wasser > 0 || (aufgaben.id === 'kuehe' && aufgaben.aktiv.phase !== 'laden')) { melde(T.anhaengerNichtLeer, true); return; }
    const erlaubt = (PASST[aufgaben.id] || [null, ...ANHAENGER_ARTEN]).filter(a => a === null || hat(a));
    if (erlaubt.length < 2) { melde(T.anhaengerFalsch, true); return; }
    let neu = erlaubt[(erlaubt.indexOf(anhaenger.art) + 1) % erlaubt.length];
    lage();
    anhaenger.waehle(neu, traktor.gruppe, fz.richtung, ladeY());
    if (neu && kollisionAnhaenger()) { neu = null; anhaenger.waehle(null); melde(T.keinPlatz, true); }
  },
  abkuppeln: () => {
    if (!anhaenger.art || !anhaenger.angekuppelt || !imStand()) return;
    anhaenger.abkuppeln();
    melde(T.abgekuppelt);
  },
  ankuppeln: () => {
    if (Math.abs(fz.v) > 2.5 || !anhaenger.kannAnkuppeln(traktor.gruppe)) return;
    fz.v = 0;
    anhaenger.ankuppeln(traktor.gruppe, fz.richtung);
    melde(T.angekuppelt);
  },
  aufgabeAktion: () => { const a = aufgaben.aktiv && aufgaben.aktiv.aktion(); if (a) a.klick(); },
  laden: () => { if (inWerkstatt() && imStand()) setzeZustand('laden'); },
  gestalten: () => { if (inWerkstatt() && imStand() && !(aufgaben.aktiv && aufgaben.aktiv.gehalten)) setzeZustand('gestalten'); },
  kamera: () => {
    kameraArt = kameraArt === 'kabine' ? 'aussen' : 'kabine';
    setzeRueck(false);
    steuerung.blick.gier = 0; steuerung.blick.nick = 0;
    aussenNeu = true;
    $('kameraKnopf').classList.toggle('an', kameraArt === 'aussen');
  },
  ladenZu: () => setzeZustand('fahren'),
  reparieren: () => {
    const k = reparaturKosten();
    if (k <= 0 || stand.muenzen < k || !inWerkstatt()) return;
    stand.muenzen -= k;
    stand.schaden = 0;
    fz.verlust = 0;
    schadenZeigen();
    zeigeMuenzen();
    ton.muenze();
    melde(T.repariert);
    erfolg('repariert');
    sichern();
  },
  tanken: () => {
    if (!anTankstelle() || !imStand() || fz.tank >= 0.995) return;
    // nur so viel, wie die Münzen reichen (keine Schulden)
    const fehlend = 1 - fz.tank, kosten = tankKosten(fehlend);
    const menge = stand.muenzen >= kosten ? fehlend : stand.muenzen / DIESEL.preisVoll;
    const bezahlt = stand.muenzen >= kosten ? kosten : stand.muenzen;
    if (menge <= 0) { melde(T.zuWenigKurz, true); return; }
    stand.muenzen -= bezahlt;
    fz.tank = Math.min(1, fz.tank + menge);
    tankWarn = false;
    zeigeMuenzen();
    ton.muenze();
    melde(T.tankVoll);
    sichern();
  },
  brett: () => { if (zustand === 'fahren' || zustand === 'fuss' || zustand === 'pause') { brettVorher = zustand === 'pause' ? 'fahren' : zustand; setzeZustand('brett'); } },
  brettZu: () => setzeZustand(brettVorher),
  raenge: () => { if (zustand === 'fahren' || zustand === 'fuss' || zustand === 'pause') { raengeVorher = zustand; setzeZustand('raenge'); } },
  raengeZu: () => setzeZustand(raengeVorher),
  ergebnisZu: () => setzeZustand('fahren'),
  aussteigen: () => {
    if (zustand !== 'fahren' || !imStand()) return;
    fz.v = 0;
    fuss.start(fz);
    setzeZustand('fuss');
  },
  einsteigen: () => { if (zustand === 'fuss' && nahTraktor()) setzeZustand('fahren'); },
  // v1.2 Tank leer (PLAN 19.12.2026): an der Zapfsäule Kanister kaufen (Notkanister gratis), beim Traktor einfüllen
  kanisterKaufen: () => {
    if (zustand !== 'fuss' || !nahZapfsaeule() || stand.kanister) return;
    const geschenkt = notKanister();
    if (!geschenkt) {
      if (stand.muenzen < KANISTER.preis) { melde(T.zuWenigKurz, true); return; }
      stand.muenzen -= KANISTER.preis;
      zeigeMuenzen();
      ton.muenze();
    }
    stand.kanister = true;
    melde(geschenkt ? T.kanisterGeschenkt : T.kanisterGekauft);
    sichern();
  },
  dieselEinfuellen: () => {
    if (zustand !== 'fuss' || !nahTraktor() || !stand.kanister) return;
    stand.kanister = false;
    fz.tank = Math.min(1, fz.tank + KANISTER.menge);
    if (fz.tank > DIESEL.warn) tankWarn = false;
    ton.hydraulik(0);
    melde(T.dieselEingefuellt);
    sichern();
  },
  rennen: () => { if (zustand === 'fuss') fuss.renn = !fuss.renn; },
  gatter: () => { if (zustand === 'fuss' && nahGatter()) { gatter.setze(!gatter.offen); ton.hydraulik(0); } },
  einstellungen: () => { einstVorher = zustand; setzeZustand('einstellungen'); },
  einstZu: () => setzeZustand(einstVorher),
  profile: () => setzeZustand('start'),
  menue: () => document.body.classList.toggle('menueAuf'),
  einfSkip: () => einfFertig()
});
let brettVorher = 'fahren', einstVorher = 'start';

function zeigeTon() {
  $('tonKnopf').classList.toggle('aus', !ton.an);
  $('tonStatus').textContent = ton.an ? T.an : T.aus;
}
zeigeTon();

function vollbild() {
  const el = document.documentElement;
  try { if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(() => {}); } catch (e) { /* iPhone: nicht möglich */ }
}

// ---- v0.5.1 Versteckte Code-Eingabe (PLAN 16.12.2026): 5 s auf die Münzen halten, Code = Quersumme des
// Gerätedatums, +50 Münzen, höchstens 5× pro Tag, nach 3 Fehlversuchen bis morgen gesperrt; v1.0: −60 Punkte je Code ----
const CODE = { halten: 5000, muenzen: 50, proTag: 5, fehlMax: 3 };
function heute() {
  const d = new Date(), z = n => String(n).padStart(2, '0');
  return { tag: `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`,
    quersumme: [...`${z(d.getDate())}${z(d.getMonth() + 1)}${d.getFullYear()}`].reduce((s, c) => s + Number(c), 0) };
}
function codeTag() {
  const h = heute();
  if (stand.code.tag !== h.tag) stand.code = { tag: h.tag, ok: 0, fehl: 0 };
  return h;
}
let codeVorher = 'fahren';
function codeOeffnen() {
  if (zustand !== 'fahren' && zustand !== 'pause') return;
  codeTag();
  if (stand.code.ok >= CODE.proTag) { melde(T.codeGenug, true); return; }
  if (stand.code.fehl >= CODE.fehlMax) { melde(T.codeGesperrt, true); return; }
  codeVorher = zustand;
  setzeZustand('code');
  $('codeEingabe').value = '';
  $('codeMeldung').textContent = '';
  $('codeOk').disabled = false;
  setTimeout(() => $('codeEingabe').focus(), 50);
}
function codePruefen() {
  const h = codeTag();
  const ein = $('codeEingabe').value.trim();
  if (!ein) return;
  if (stand.code.ok >= CODE.proTag || stand.code.fehl >= CODE.fehlMax) return;
  if (Number(ein) === h.quersumme && /^\d+$/.test(ein)) {
    stand.code.ok++;
    stand.muenzen += CODE.muenzen;
    punkte(PUNKTE.code);
    zeigeMuenzen(true);
    ton.muenze();
    sichern();
    melde(T.codeOk(CODE.proTag - stand.code.ok) + ' · ' + T.punkteCode);
    setzeZustand(codeVorher);
  } else {
    stand.code.fehl++;
    sichern();
    const rest = CODE.fehlMax - stand.code.fehl;
    $('codeEingabe').value = '';
    $('codeMeldung').textContent = rest > 0 ? T.codeFalsch(rest) : T.codeGesperrt;
    if (rest <= 0) $('codeOk').disabled = true;
  }
}
{
  const m = $('muenzen');
  let uhr = null;
  const los = () => { clearTimeout(uhr); uhr = null; };
  m.addEventListener('pointerdown', e => { e.preventDefault(); los(); uhr = setTimeout(() => { uhr = null; codeOeffnen(); }, CODE.halten); });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) m.addEventListener(t, los);
  m.addEventListener('contextmenu', e => e.preventDefault());
  $('codeOk').addEventListener('click', codePruefen);
  $('codeZu').addEventListener('click', () => setzeZustand(codeVorher));
  const ein = $('codeEingabe');
  ein.addEventListener('input', () => { ein.value = ein.value.replace(/\D/g, '').slice(0, 3); });
  for (const t of ['keydown', 'keyup']) ein.addEventListener(t, e => { e.stopPropagation(); if (t === 'keydown' && e.key === 'Enter') codePruefen(); });
}
// Aufgabe antippen = Aufgaben-Brett
$('auftrag').addEventListener('click', () => steuerung.aktionen.brett());
$('rang').addEventListener('click', () => steuerung.aktionen.raenge());

const gestalten = new Gestalten({
  traktor, lader, stand,
  kaufe: (preis, schmuck) => {
    if (stand.muenzen < preis) { melde(T.zuWenigGestalten, true); return false; }
    stand.muenzen -= preis; zeigeMuenzen(); ton.muenze();
    if (schmuck) punkte(PUNKTE.schmuck);
    sichern();
    return true;
  },
  melde, sichern,
  auspuff: art => { setzeAuspuff(traktor, art); sichern(); },
  fertig: () => setzeZustand('fahren'),
  gestaltet: () => erfolg('gestaltet')
});

// ---- Aussteigen ----
function fussTrifft(x, z, r) {
  for (const o of hindernisse) if (!o.aus && trifft(x, z, r, o)) return o;
  const [fx, fzz] = fz.vorwaerts();
  for (const [kx, kz, kr] of [[fz.x + fx * 1.2, fz.z + fzz * 1.2, 1.5], [fz.x + fx * 3.3, fz.z + fzz * 3.3, 0.7], ...anhaenger.kreiseWelt()]) {
    if (Math.hypot(x - kx, z - kz) < r + kr) return true;
  }
  return null;
}
const fuss = new Fuss(hoehe, fussTrifft);
const nahTraktor = () => Math.hypot(fuss.x - fz.x, fuss.z - fz.z) < 5;
szene.add(fuss.kamera);   // v1.2: damit der Kanister an der Kamera sichtbar ist
// v1.2 Zapfsäule (welt.js: rechts neben dem Tankstellen-Dach)
const ZAPFSAEULE = { x: ORTE.tankstelle.x1 + 1, z: (ORTE.tankstelle.z0 + ORTE.tankstelle.z1) / 2 };
const nahZapfsaeule = () => Math.hypot(fuss.x - ZAPFSAEULE.x, fuss.z - ZAPFSAEULE.z) < 4;
// Notkanister: gratis, wenn der Tank leer ist und die Münzen nicht reichen
const notKanister = () => fz.tank <= 0 && stand.muenzen < KANISTER.preis;
const nahGatter = () => Math.hypot(fuss.x - ORTE.weide.gatter.x, fuss.z - ORTE.weide.gatter.z) < 6;

// ---- Einführung (Fahrschule) beim ersten Start eines Profils ----
let einf = null;   // { schritt, bewegt }
function einfStart() { einf = { schritt: 0, bewegt: false }; zeigeEinf(); }
function zeigeEinf() {
  $('einfuehrung').hidden = !einf || zustand !== 'fahren';
  if (einf) $('einfText').textContent = `${einf.schritt + 1}/${T.einfuehrung.length} · ${T.einfuehrung[einf.schritt]}`;
}
function einfWeiter() {
  einf.schritt++;
  ton.muenze();
  if (einf.schritt >= T.einfuehrung.length) { einfFertig(); melde(T.einfuehrungFertig); return; }
  zeigeEinf();
}
function einfFertig() { einf = null; stand.einfuehrung = true; sichern(); zeigeEinf(); }
function einfPruefen(ereignis) {
  if (!einf) return;
  const s = einf.schritt;
  if (s === 0 && Math.abs(fz.v) * 3.6 > 4) { einf.bewegt = true; einfWeiter(); }
  else if (s === 1 && Math.abs(steuerung.radGrad) > 60) einfWeiter();
  else if (s === 2 && imStand() && einf.bewegt) einfWeiter();
  else if (s === 3 && lader.hub > 0.4) einfWeiter();
  else if (s === 4 && ereignis === 'brett') einfWeiter();
}

// ---- Startbildschirm: Profile und Rangliste ----
function zeigeStart() {
  const liste = $('profilListe');
  liste.textContent = '';
  const alle = verz.profile.map(p => {
    const st = p.id === profilId ? stand : baueStand(ladeProfil(p.id, TEST) || {});
    return { p, st };
  });
  for (const { p, st } of alle) {
    const b = document.createElement('button');
    b.className = 'profil' + (p.id === profilId ? ' aktiv' : '');
    const f = document.createElement('i'); f.style.background = '#' + LACKE[st.lack].lack.toString(16).padStart(6, '0');
    const n = document.createElement('b'); n.textContent = p.name;
    const r = document.createElement('span'); r.textContent = rangInfo(st.punkte).name;
    const m = document.createElement('span'); m.textContent = T.preis(st.muenzen);
    b.append(f, n, r, m);
    b.addEventListener('click', () => {
      if (p.id === profilId) return;
      sichern();
      verz.aktiv = p.id;
      speichereVerzeichnis(verz, TEST);
      location.reload();
    });
    liste.appendChild(b);
  }
  if (verz.profile.length < MAX_PROFILE) {
    const b = document.createElement('button');
    b.className = 'profil neu';
    b.textContent = T.neuesProfil;
    b.addEventListener('click', () => { $('profilNeu').hidden = false; $('profilName').focus(); });
    liste.appendChild(b);
  }
  if (!verz.profile.length) $('profilNeu').hidden = false;
  $('losKnopf').disabled = !profilId;
  // Rangliste (ab 2 Profilen)
  const rl = $('rangliste');
  rl.textContent = '';
  rl.hidden = alle.length < 2;
  if (alle.length >= 2) {
    const h = document.createElement('b'); h.textContent = T.rangliste; rl.appendChild(h);
    [...alle].sort((a, b) => b.st.punkte - a.st.punkte).forEach(({ p, st }, i) => {
      const z = document.createElement('div');
      z.textContent = `${i + 1}. ${p.name} · ${rangInfo(st.punkte).name} · ${st.punkte}`;
      rl.appendChild(z);
    });
  }
}
{
  const ein = $('profilName');
  for (const t of ['keydown', 'keyup']) ein.addEventListener(t, e => { e.stopPropagation(); if (t === 'keydown' && e.key === 'Enter') $('profilAnlegen').click(); });
  ein.addEventListener('input', () => { const f = nameOk(ein.value); if (f !== ein.value.trim()) ein.value = f; });
  $('profilAnlegen').addEventListener('click', () => {
    const name = nameOk(ein.value);
    if (!name) { ein.focus(); return; }
    sichern();
    if (neuesProfil(verz, name, TEST, { muenzen: START_MUENZEN })) location.reload();
  });
}

// ---- Einstellungen ----
let loeschFrage = null;
function zeigeEinstellungen() {
  const e = $('einstInhalt'), E = verz.einstellungen;
  e.textContent = '';
  const zeile = (text, el) => { const z = document.createElement('label'); z.className = 'einst'; const s = document.createElement('span'); s.textContent = text; z.append(s, el); e.appendChild(z); };
  const schalter = (an, klick) => { const b = document.createElement('button'); b.className = 'schalter' + (an ? ' an' : ''); b.textContent = an ? T.an : T.aus; b.addEventListener('click', klick); return b; };
  zeile(T.ton, schalter(ton.an, () => { ton.setzeAn(!ton.an); E.tonAn = ton.an; speichereVerzeichnis(verz, TEST); zeigeTon(); zeigeEinstellungen(); }));
  const r = document.createElement('input');
  r.type = 'range'; r.min = 0; r.max = 100; r.value = Math.round(E.laut * 100);
  r.addEventListener('input', () => { E.laut = r.value / 100; ton.setzeLautstaerke(E.laut); });
  r.addEventListener('change', () => speichereVerzeichnis(verz, TEST));
  zeile(T.lautstaerke, r);
  zeile(T.linkshaender, schalter(E.links, () => { E.links = !E.links; document.body.classList.toggle('links', E.links); speichereVerzeichnis(verz, TEST); zeigeEinstellungen(); }));
  if (profilId) {
    const knopf = (text, klasse, klick) => { const b = document.createElement('button'); b.className = klasse; b.textContent = text; b.addEventListener('click', klick); e.appendChild(b); return b; };
    knopf(T.einfuehrungNochmal, 'zweit', () => { stand.einfuehrung = false; sichern(); einfStart(); setzeZustand(einstVorher === 'start' ? 'start' : 'fahren'); });
    const frage = (art, text, tun) => knopf(loeschFrage === art ? T.wirklich : text, 'zweit warn', () => {
      if (loeschFrage !== art) { loeschFrage = art; zeigeEinstellungen(); setTimeout(() => { if (loeschFrage === art) { loeschFrage = null; if (zustand === 'einstellungen') zeigeEinstellungen(); } }, 3000); return; }
      tun();
    });
    frage('reset', T.profilZuruecksetzen, () => { profilWeg = true; speichereProfil(profilId, {}, TEST); location.reload(); });
    frage('loeschen', T.profilLoeschen, () => { profilWeg = true; loescheProfil(verz, profilId, TEST); location.reload(); });
  }
  const i = document.createElement('p'); i.className = 'info'; i.textContent = T.speicherHinweis; e.appendChild(i);
}
let profilWeg = false;   // nach Zurücksetzen/Löschen nicht mehr speichern

function setzeZustand(z) {
  if (zustand === 'gestalten' && z !== 'gestalten') {
    gestalten.schliesse();
    sichern();
    if (!speicherOk) melde(T.speichernAus, true);
  }
  if (zustand === 'fuss' && z !== 'fuss') fuss.stop();
  if (zustand === 'anprobe' && z !== 'anprobe') probeEnde();   // v1.1: ohne Kauf wieder wie vorher
  zustand = z;
  if (z === 'gestalten') { setzeRueck(false); gestalten.oeffne(); }
  if (z === 'anprobe') { setzeRueck(false); for (const m of welt.schuppen) m.visible = false; }
  document.body.classList.toggle('anprobe', z === 'anprobe');
  $('anprobe').hidden = z !== 'anprobe';
  if (z === 'fuss') setzeRueck(false);
  document.body.classList.toggle('fuss', z === 'fuss');
  document.body.classList.remove('menueAuf');
  $('start').hidden = z !== 'start';
  $('pausemenue').hidden = z !== 'pause';
  $('laden').hidden = z !== 'laden';
  $('codeFenster').hidden = z !== 'code';
  $('brett').hidden = z !== 'brett';
  $('ergebnis').hidden = z !== 'ergebnis';
  $('einstellungen').hidden = z !== 'einstellungen';
  $('raenge').hidden = z !== 'raenge';
  if (z === 'start') zeigeStart();
  if (z === 'raenge') zeigeRaenge();
  if (z === 'brett') { abbrechenFrage = false; zeigeBrett(); einfPruefen('brett'); }
  if (z === 'einstellungen') { loeschFrage = null; zeigeEinstellungen(); }
  if (z === 'pause') {
    $('zustand').textContent = T.zustand(stand.schaden, Math.round(fz.zustand * 100)) + ' · ' + T.auftraege(stand.auftraege) +
      ' · ' + T.tuningPause(stand.tuning, Math.round(fz.tempoFaktor * 40), fz.drossel) +
      ' · ' + T.erfolgeTitel + ' ' + Object.keys(stand.erfolge).length + '/' + Object.keys(ERFOLGE).length +
      (speicherOk ? '' : ' · ' + T.speichernAus);
  }
  if (z === 'laden') zeigeLaden();
  if (z !== 'fahren') { steuerung.loslassen(); ton.hupe(false); ton.hydraulik(0); }
  if (z === 'fahren' || z === 'fuss') ton.init();
  zeigeEinf();
}
setzeZustand('start');
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (!profilWeg) sichern(); if (zustand === 'fahren' || zustand === 'fuss') setzeZustand('pause'); }
});
window.addEventListener('pagehide', () => { if (!profilWeg) sichern(); });

// Grösse; Handy-Darstellung bei wenig Höhe (Querformat am Telefon), PLAN 16.12.2026 „v1.0 Handy“
function groesse() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  kamera.aspect = w / h;
  kamera.fov = w / h < 1.6 ? 72 : 64;
  kamera.updateProjectionMatrix();
  spiegel.groesse(w / h);
  aussen.aspect = w / h; aussen.updateProjectionMatrix();
  gestalten.groesse(w / h);
  fuss.groesse(w / h);
  anprobe.groesse(w / h);
  document.body.classList.toggle('handy', h < 500);
  spiegel.setzeHandy(h < 500);
}
window.addEventListener('resize', groesse);
groesse();

// Rückansicht: Spiegel kurz antippen; in der Rückansicht irgendwo antippen = zurück (Taste V zum Testen)
function setzeRueck(an) {
  spiegel.rueckAn = an;
  $('rueckHinweis').hidden = !an;
}
{
  const flaeche = $('bild');
  let tipp = null;
  flaeche.addEventListener('pointerdown', e => { tipp = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }; });
  flaeche.addEventListener('pointerup', e => {
    if (!tipp || e.pointerId !== tipp.id) return;
    const kurz = Math.hypot(e.clientX - tipp.x, e.clientY - tipp.y) < 12 && performance.now() - tipp.t < 400;
    tipp = null;
    if (!kurz || zustand !== 'fahren' || kameraArt !== 'kabine') return;
    if (spiegel.rueckAn) { setzeRueck(false); return; }
    const r = flaeche.getBoundingClientRect();
    const ndc = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    if (spiegel.getroffen(ndc, kamera)) setzeRueck(true);
  });
  window.addEventListener('keydown', e => { if (!e.repeat && e.key.toLowerCase() === 'v' && zustand === 'fahren' && kameraArt === 'kabine') setzeRueck(!spiegel.rueckAn); });
}

// Kollision. tiefe > 0: Kreis (x, z, r) steckt so tief im Hindernis
function tiefe(x, z, r, o) {
  if (o.art === 'kreis') return r + o.r - Math.hypot(x - o.x, z - o.z);
  if (o.art === 'box') {
    const nx = Math.max(o.x0, Math.min(x, o.x1)), nz = Math.max(o.z0, Math.min(z, o.z1));
    if (nx === x && nz === z) return r + Math.min(x - o.x0, o.x1 - x, z - o.z0, o.z1 - z);   // Mitte in der Box
    return r - Math.hypot(x - nx, z - nz);
  }
  if (o.art === 'grenze') return Math.max(o.x0 - (x - r), x + r - o.x1, o.z0 - (z - r), z + r - o.z1);
  return -1;
}
const trifft = (x, z, r, o) => tiefe(x, z, r, o) > 0;
// Kreise von Traktor und angekuppeltem Anhänger: [x, z, r, art]; art 'koerper' | 'werkzeug' | 'anhaenger'
// Traktor: zwei Kreise (Kabine, Haube) und einer am Werkzeug
function kreiseJetzt() {
  const [fx, fzz] = fz.vorwaerts();
  const k = [[fz.x + fx * 1.2, fz.z + fzz * 1.2, 1.7, 'koerper'], [fz.x + fx * 3.3, fz.z + fzz * 3.3, 0.8, 'koerper'], [spitze.x, spitze.z, 0.85, 'werkzeug']];
  if (anhaenger.art && anhaenger.angekuppelt) for (const [x, z, r] of anhaenger.kreiseWelt()) k.push([x, z, r, 'anhaenger']);
  return k;
}
// Werkzeug ignoriert Ladung, den Sandhaufen und, wenn angehoben, den abgestellten Anhänger (Beladen über die Ladefläche);
// der angekuppelte Anhänger ignoriert Ladung und Anhänger
function zaehlt(art, o) {
  if (o.aus) return false;
  if (art === 'werkzeug') return !(o.ballen || o.haufen || (o.anhaenger && lader.hub >= 0.3));
  if (art === 'anhaenger') return !(o.ballen || o.anhaenger || o.haufen);
  return true;
}
// Kollision nur, wenn ein Kreis tiefer in ein Hindernis gerät als vorher (vorher = Kreise vor dem Schritt).
// So kann der Traktor immer wegfahren, auch wenn er schon an etwas klemmt (z. B. Ballen direkt vor der Haube, v1.0-Fehlerbehebung)
function kollision(vorher) {
  const nach = kreiseJetzt();
  for (let i = 0; i < nach.length; i++) {
    const [x, z, r, art] = nach[i], v = vorher && vorher[i];
    for (const o of hindernisse) {
      if (!zaehlt(art, o)) continue;
      const t = tiefe(x, z, r, o);
      if (t <= 0) continue;
      // nur wenn es nicht tiefer wird (ohne Toleranz, sonst kriecht der Traktor Bild für Bild hinein)
      if (v && v[3] === art) {
        const tv = tiefe(v[0], v[1], v[2], o);
        if (t < tv) continue;
        // Anhänger steckt schon im Hindernis (Schwenken um die Kupplung): frei lassen, sonst klemmt das Gespann
        if (art === 'anhaenger' && tv > 0) continue;
      }
      return o;
    }
  }
  return null;
}
const kollisionAnhaenger = () => {
  if (!anhaenger.art || !anhaenger.angekuppelt) return null;
  for (const [x, z, r] of anhaenger.kreiseWelt()) for (const o of hindernisse) if (zaehlt('anhaenger', o) && trifft(x, z, r, o)) return o;
  return null;
};

// Rauch aus dem Auspuff (Überdrehen)
const rauchTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const v = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  v.addColorStop(0, 'rgba(70,70,70,1)'); v.addColorStop(1, 'rgba(70,70,70,0)');
  g.fillStyle = v; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const rauch = Array.from({ length: 28 }, () => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: rauchTex, transparent: true, depthWrite: false, opacity: 0 }));
  s.visible = false; s.userData.alter = 99;
  szene.add(s);
  return s;
});
let rauchTakt = 0, rauchNr = 0, klappeAuf = 0;
const rauchPos = new THREE.Vector3();
function rauchSchritt(dt, gas) {
  // Regenklappe (Auspuff „Gebogen“): öffnet beim Gasgeben
  const klZiel = fz.motorAn ? Math.min(1.2, 0.15 + gas * 1.1 + (fz.rauch ? 0.3 : 0)) : 0;
  klappeAuf += (klZiel - klappeAuf) * Math.min(1, dt * 8);
  traktor.klappe.rotation.x = klappeAuf;
  rauchTakt -= dt;
  // Überdrehen: dichter Rauch; Schaden ab Stufe 4 dauerhaft dünn, Stufe 5 dicker und dunkler (v0.5)
  const schadRauch = fz.motorAn && stand.schaden >= 4;
  if ((fz.rauch || schadRauch) && rauchTakt <= 0) {
    const oeff = traktor.auspuffOeffnungen;
    rauchTakt = (fz.rauch ? 0.09 : stand.schaden >= 5 ? 0.14 : 0.3) / oeff.length;
    const s = rauch.find(r => r.userData.alter > 2.6);
    if (s) {
      oeff[rauchNr++ % oeff.length].getWorldPosition(rauchPos);
      s.position.copy(rauchPos);
      s.userData.dicht = fz.rauch || stand.schaden >= 5 ? 1 : 0.45;
      s.material.color.setScalar(fz.rauch ? 1 : stand.schaden >= 5 ? 0.7 : 1.6);
      s.userData.alter = 0;
      s.userData.wind = (Math.random() - 0.5) * 0.6;
      s.visible = true;
    }
  }
  for (const s of rauch) {
    if (s.userData.alter > 2.6) { s.visible = false; continue; }
    s.userData.alter += dt;
    const a = s.userData.alter;
    s.position.y += dt * 1.3;
    s.position.x += dt * s.userData.wind;
    s.scale.setScalar(0.5 + a * 0.9);
    s.material.opacity = Math.max(0, 0.75 * (s.userData.dicht || 1) * (1 - a / 2.6));
  }
}

// Tank: Warnung ab 10 % (PLAN 16.12.2026 „v1.0 Tank“); leer = Motor aus, zu Fuss Kanister holen (v1.2, PLAN 19.12.2026)
let tankWarn = fz.tank <= DIESEL.warn, tankLeerGemeldet = fz.tank <= 0, tankPiep = 0;
function tankSchritt(dt) {
  const geraet = anhaenger.art && anhaenger.angekuppelt ? 0.3 : 0;
  fz.lastFaktor = 1 + geraet + (fz.extraWider ? 0.5 : 0) + tuningSumme(stand.tuning) * 0.04;
  if (fz.tank <= DIESEL.warn) {
    if (!tankWarn) { tankWarn = true; melde(T.tankWarnung, true); ton.warn(); tankPiep = 30; }
    tankPiep -= dt;
    if (tankPiep <= 0) { ton.warn(); tankPiep = 30; }
  } else tankWarn = false;
  if (fz.tank <= 0 && !tankLeerGemeldet) { tankLeerGemeldet = true; melde(T.tankLeer, true); }
  if (fz.tank > 0) tankLeerGemeldet = false;
}

// Anzeigen
const anz = { tempo: $('tempo'), dreh: $('drehBalken'), gang: $('gang'), modus: $('modusText'), modusKnopf: $('modusKnopf'), warn: $('warnung'), motor: $('motorKnopf'), pfeil: $('pfeil'), dist: $('distanz'), kompass: $('kompass'), rep: $('reparieren') };
function zeige(id, an) { const el = $(id); if (el.hidden === an) el.hidden = !an; }
function setzeText(id, t) { const el = $(id); if (el.textContent !== t) el.textContent = t; }
function kompass(ziel, x, z, richtung) {
  anz.kompass.style.visibility = ziel ? 'visible' : 'hidden';
  if (!ziel) return;
  const dx = ziel.x - x, dz = ziel.z - z;
  let rel = Math.atan2(-dx, -dz) - richtung;
  rel = Math.atan2(Math.sin(rel), Math.cos(rel));
  anz.pfeil.style.transform = `rotate(${-rel}rad)`;
  anz.dist.textContent = Math.round(Math.hypot(dx, dz)) + ' ' + T.weg;
}
function anzeigeAufgabe(x, z, richtung) {
  const a = aufgaben.aktiv;
  setzeText('auftragKopf', a ? T.aufgabe[aufgaben.id][0] : T.aufgabenKopf);
  setzeText('auftragText', a ? a.text() : T.keineAufgabe);
  const uhr = aufgaben.leihUhr();
  zeige('leihUhr', !!uhr);
  if (uhr) { setzeText('leihUhr', T.leihUhr(uhr.rest, uhr.kosten, uhr.verlaengert)); $('leihUhr').classList.toggle('rot', uhr.verlaengert > 0); }
  kompass(a ? a.ziel() : null, x, z, richtung);
}
function anzeigen() {
  anz.tempo.textContent = Math.round(Math.abs(fz.v) * 3.6);
  // v0.5 Zustand: Balken, Prozent, Tacho-Marke (nur bei Änderung neu setzen)
  const proz = Math.round(fz.zustand * 100), maxK = Math.round(fz.erreichbar);
  if (proz !== anz.proz || maxK !== anz.maxK) {
    anz.proz = proz; anz.maxK = maxK;
    const b = $('zustandBalken').firstElementChild;
    b.style.width = proz + '%';
    b.style.background = proz >= 80 ? '#2e8b47' : proz >= 50 ? '#e0a800' : '#e5483b';
    $('zustandText').textContent = T.leistung(proz);
    $('zustandAnz').classList.toggle('warn', proz < 50);
    $('tempoMax').textContent = T.maxTempo(maxK);
    $('tempoMax').classList.toggle('rot', proz < 100);
  }
  // Tank
  const tp = Math.round(fz.tank * 100);
  if (tp !== anz.tank) {
    anz.tank = tp;
    const tb = $('tankBalken').firstElementChild;
    tb.style.width = tp + '%';
    tb.style.background = fz.tank <= DIESEL.warn ? '#e5483b' : '#e0a800';
    $('tankAnz').classList.toggle('warn', fz.tank <= DIESEL.warn);
  }
  anz.dreh.style.width = Math.min(100, fz.drehzahl / 2350 * 100) + '%';
  anz.dreh.classList.toggle('rot', fz.drehzahl > UEBER.rot ||
    (fz.drehzahl > 0 && fz.drehzahlRad < 900 && getriebe.gang >= 3 && getriebe.modus === 'M' && fz.last > 0.2));
  anz.gang.textContent = getriebe.anzeige();
  anz.modus.textContent = getriebe.modus === 'A' ? T.automatik : T.manuell;
  anz.modusKnopf.textContent = getriebe.modus;
  anz.motor.classList.toggle('aus', !fz.motorAn);
  setzeText('werkzeugText', T[lader.werkzeug]);
  setzeText('anhaengerText', T.anhaenger + ': ' + T[anhaenger.art || 'ohne']);
  let w = '';
  if (anstossZeit > 0) w = T.anstossen;
  else if (fz.ueberhitzt && !fz.motorAn) w = T.ueberhitzt;
  else if (fz.abgewuergt) w = T.abgewuergt;
  else if (!fz.motorAn && fz.reserve) w = T.keinDiesel;
  else if (!fz.motorAn) w = T.motorAus;
  else if (fz.warnung === 'runterschalten') w = T.runterschalten;
  else if (fz.warnung === 'hochschalten') w = T.hochschalten;
  anz.warn.textContent = w;
  anz.warn.hidden = !w;

  anzeigeAufgabe(fz.x, fz.z, fz.richtung);

  // Aktionen je nach Ort (nicht in der Rückansicht, dort steht der Hinweis)
  const frei = !spiegel.rueckAn;
  const stand0 = imStand();
  const werk = frei && inWerkstatt() && stand0;
  const gehalten = aufgaben.aktiv && aufgaben.aktiv.gehalten;
  zeige('ladenKnopf', werk);
  zeige('gestaltenKnopf', werk && !gehalten);
  const k = reparaturKosten();
  zeige('reparieren', werk && k > 0);
  if (werk && k > 0) {
    anz.rep.disabled = stand.muenzen < k;
    anz.rep.textContent = stand.muenzen < k ? T.zuWenig(k) : T.reparieren(k);
  }
  const akt = frei && aufgaben.aktiv ? aufgaben.aktiv.aktion() : null;
  zeige('aufgabeAktion', !!akt);
  if (akt) setzeText('aufgabeAktion', akt.text);
  zeige('abkuppeln', frei && !akt && !!anhaenger.art && anhaenger.angekuppelt && stand0 && anhaenger.kippen === 0);
  zeige('ankuppeln', Math.abs(fz.v) < 2.5 && anhaenger.kannAnkuppeln(traktor.gruppe));   // auch beim langsamen Heranrollen
  const tank = frei && anTankstelle() && stand0 && fz.tank < 0.995;
  zeige('tanken', tank);
  if (tank) {
    const kosten = tankKosten(1 - fz.tank);
    setzeText('tanken', T.tanken(Math.min(kosten, stand.muenzen)));
  }
  zeige('aussteigen', frei && stand0 && (!werk || fz.reserve));   // v1.2: ohne Diesel auch in der Werkstatt
}
function anzeigenFuss() {
  anzeigeAufgabe(fuss.x, fuss.z, fuss.gier);
  // v1.2 Tank leer: Pfeil zur Zapfsäule, mit Kanister zurück zum Traktor
  if (stand.kanister) kompass({ x: fz.x, z: fz.z }, fuss.x, fuss.z, fuss.gier);
  else if (fz.reserve) kompass(ZAPFSAEULE, fuss.x, fuss.z, fuss.gier);
  fuss.kanister.visible = stand.kanister;
  const kaufen = nahZapfsaeule() && !stand.kanister;
  zeige('kanisterKaufen', kaufen);
  if (kaufen) {
    const gratis = notKanister(), b = $('kanisterKaufen');
    setzeText('kanisterKaufen', gratis ? T.kanisterGratis : stand.muenzen < KANISTER.preis ? T.zuWenig2(KANISTER.preis) : T.kanisterKaufen(KANISTER.preis));
    b.disabled = !gratis && stand.muenzen < KANISTER.preis;
  }
  zeige('dieselEinfuellen', nahTraktor() && stand.kanister && fz.tank < 0.995);
  zeige('rennen', !stand.kanister);
  $('rennen').classList.toggle('an', fuss.renn);
  setzeText('rennen', fuss.renn ? T.rennenAn : T.rennen);
  zeige('einsteigen', nahTraktor() && !(stand.kanister && fz.reserve));
  zeige('gatterKnopf', nahGatter());
  if (nahGatter()) setzeText('gatterKnopf', gatter.offen ? T.gatterZu : T.gatterAuf);
}

// Ereignisse der Aufgaben (Meldung, Ton, Erfolg)
function ereignisse(liste) {
  for (const e of liste) {
    if (e.melde) melde(e.melde, e.schlecht);
    if (e.ton === 'muenze') ton.muenze();
    if (e.erfolg) erfolg(e.erfolg);
  }
}

// Nur für Tests (Adresse mit ?test)
if (TEST) {
  window.ts = {
    fz, getriebe, lader, anhaenger, spiegel, stand, traktor, sichern, aufgaben, gatter, fuss, verz, hindernisse, ton, anprobe, welt,
    get probe() { return probe; }, probeStart: (a, id) => probeStart(a, id),
    setzeSchaden: s => { stand.schaden = s; schadenZeigen(); }, tuningAnwenden, ladenAktion: (a, id) => ladenAktion(a, id),
    get gestalten() { return gestalten; }, get kameraArt() { return kameraArt; }, get zustand() { return zustand; },
    get speicherOk() { return speicherOk; },
    setzeMuenzen: m => { stand.muenzen = m; zeigeMuenzen(); },
    setzePunkte: p => { stand.punkte = p; zeigeRang(); },
    starte: id => aufgabeStarten(id), abbrechen: aufgabeAbbrechen, setzeZustand: z => setzeZustand(z),
    get muenzen() { return stand.muenzen; }, get schaden() { return stand.schaden; },
    // Test: Traktor versetzen; angekuppelter Anhänger wird gerade dahinter gestellt
    setzeLage: (x, z, r) => {
      fz.x = x; fz.z = z; if (r !== undefined) fz.richtung = r; fz.v = 0; lage();
      if (anhaenger.art && anhaenger.angekuppelt) { const [fx, fzz] = fz.vorwaerts(); anhaenger.x = fz.x - fx * 100; anhaenger.z = fz.z - fzz * 100; }
      anhaenger.folge(traktor.gruppe, fz.richtung);
    }
  };
}

// Spielschleife, höchstens 60 Bilder/s (PLAN T-O9)
let zuletzt = performance.now(), sammel = 0, fpsZeit = 0, fpsBilder = 0;
function schleife(jetzt) {
  const roh = (jetzt - zuletzt) / 1000;
  zuletzt = jetzt;
  sammel += roh;
  if (sammel < 1 / 62) return;
  const dt = Math.min(0.05, sammel);
  sammel = 0;
  fpsBilder++; fpsZeit += dt;
  if (fpsZeit > 1) { $('fps').textContent = Math.round(fpsBilder / fpsZeit); fpsBilder = 0; fpsZeit = 0; }

  let gas = 0;
  if (zustand === 'fahren') {
    const ein = steuerung.schritt(dt);
    gas = ein.gas || 0;
    // Hydraulik nur mit laufendem Motor
    const hub0 = lader.hub, kipp0 = lader.kipp;
    const vorherBild = kreiseJetzt();
    lader.schritt(dt, fz.motorAn ? ein.hub : 0, fz.motorAn ? ein.kipp : 0);
    // Bei hohem Tempo in Teilschritten fahren (höchstens 0,35 m je Schritt), damit der Traktor nicht durch
    // Hindernisse rutscht (v0.5, PLAN Risiko „Hohes Tempo“)
    const n = Math.min(8, Math.max(1, Math.ceil(Math.abs(fz.v) * dt / 0.35)));
    for (let i = 0; i < n; i++) {
      const alt = { x: fz.x, z: fz.z, r: fz.richtung };
      const altA = anhaenger.zustand();
      const vorher = i === 0 ? vorherBild : kreiseJetzt();
      fz.schritt(dt / n, ein, getriebe);
      lage();
      anhaenger.folge(traktor.gruppe, fz.richtung);
      const o = kollision(vorher);
      if (!o) continue;
      const tempo = Math.abs(fz.v);
      fz.x = alt.x; fz.z = alt.z; fz.richtung = alt.r;
      if (!o.ballen) { lader.hub = hub0; lader.kipp = kipp0; lader.stellen(); }   // Werkzeug im Hindernis
      if (!o.ballen && tempo > 0.8) {
        ton.anstoss(); anstossZeit = 1.2;
        const r = aufgaben.aktiv ? aufgaben.aktiv.anstoss(tempo) : null;
        if (r) melde(r.melde, r.schlecht);
        stand.schaden = Math.min(5, stand.schaden + (tempo > 3 ? 2 : 1));
        schadenZeigen();
        sichern();
      }
      fz.v = 0;
      lage();
      if (anhaenger.angekuppelt) anhaenger.setzeZustand(altA);
      break;
    }
    getriebe.automatik(dt, fz.v, fz.drehzahlRad, ein.gas);
    anstossZeit = Math.max(0, anstossZeit - dt);
    // Rückwärts an die Zugöse: Traktor hält 0,5 m davor an (Fangmaul), dann erscheint „Ankuppeln“
    if (fz.v < 0 && anhaenger.kannAnkuppeln(traktor.gruppe, 0.5)) fz.v = 0;
    if (Math.abs(fz.v) * 3.6 >= 50) erfolg('tempo50');

    ctx.gekippt = anhaenger.schritt(dt);
    ereignisse(aufgaben.schritt(dt, ctx));
    tankSchritt(dt);
    einfPruefen();
    ton.motor(fz.drehzahl, fz.last, tuningSumme(stand.tuning) / 12, fz.stotter > 0);
    ton.hydraulik(fz.motorAn ? lader.bewegung * 2.5 : 0);
    anzeigen();
    if (aufgaben.aktiv && aufgaben.aktiv.fertig) abschluss();
  } else if (zustand === 'fuss') {
    fuss.schritt(dt);
    ctx.gekippt = anhaenger.schritt(dt);
    ereignisse(aufgaben.schritt(dt, ctx));
    ton.motor(fz.motorAn ? fz.drehzahl : 0, 0);
    anzeigenFuss();
    if (aufgaben.aktiv && aufgaben.aktiv.fertig) abschluss();
  } else if (zustand === 'anprobe' && hoerprobe > 0) {
    // v1.1 Hörprobe: Motor heult mit dem Klang der nächsten Tuning-Stufe einmal auf
    hoerprobe = Math.max(0, hoerprobe - dt);
    const p = 1 - hoerprobe / HOERPROBE, d = hoerprobe > 0 ? 850 + 1500 * Math.sin(p * Math.PI) : 0;
    ton.motor(d, 0.85, (tuningSumme(stand.tuning) + 1) / 12);
    lage();
  } else {
    ton.motor(0, 0);
    lage();
  }
  meldungZeit -= dt;
  if (meldungZeit <= 0) $('meldung').hidden = true;
  bannerZeit -= dt;
  if (bannerZeit <= 0) $('banner').hidden = true;
  rauchSchritt(dt, gas);

  for (const v of traktor.vorne) { v.dreh.rotation.y = -fz.lenk; v.rad.rotation.x -= fz.v * dt / 0.58; }
  traktor.lenkrad.rotation.z = -steuerung.radGrad * Math.PI / 180;   // rechts = im Uhrzeigersinn
  for (const h of traktor.hinten) h.rotation.x -= fz.v * dt / 0.88;
  kamera.rotation.set(-0.09 - steuerung.blick.nick, -steuerung.blick.gier, 0, 'YXZ');

  // Schatten folgt dem Traktor (zu Fuss: der Person)
  const sx = zustand === 'fuss' ? fuss.x : fz.x, sz = zustand === 'fuss' ? fuss.z : fz.z;
  lichtZiel.set(sx, hoehe(sx, sz), sz);
  licht.target.position.copy(lichtZiel);
  licht.position.copy(lichtZiel).add(lichtVersatz);

  if (zustand === 'gestalten') {
    gestalten.setzeKamera();
    renderer.render(szene, gestalten.kamera);
  } else if (zustand === 'anprobe') {
    anprobe.schritt(dt, probeMittelpunkt(), fz.richtung);
    renderer.render(szene, anprobe.kamera);
  } else if (zustand === 'fuss') {
    renderer.render(szene, fuss.kamera);
  } else if (kameraArt === 'aussen') {
    aussenSchritt(dt);
    renderer.render(szene, aussen);
  } else {
    spiegel.render();
    renderer.render(szene, spiegel.rueckAn ? spiegel.rueck : kamera);
  }
}
zeigeMuenzen();
zeigeRang();
renderer.setAnimationLoop(schleife);

// Offline und Home-Bildschirm (PWA, PLAN 16.12.2026 „v1.0 Offline“): nur über https oder localhost
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* ohne Offline weiter */ });
}
