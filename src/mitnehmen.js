// „Spielstand mitnehmen“ (PLAN Abschnitt 4, Stufe 2): alle Profile samt Bemalung als Datei sichern und an einer anderen Adresse oder
// auf einem anderen Gerät wieder laden. Es wird nichts hochgeladen, die Datei bleibt beim Benutzer.
import { T } from './texte.js';
import { nameOk, MAX_PROFILE, ladeProfil, speichereProfil, neuesProfil, loescheProfil, speichereVerzeichnis } from './speicher.js';
import { TRAKTOREN } from './traktor.js';
import { LACKE, AUSPUFF } from './laden.js';

const ART = 'traktor-sim-spielstand', MAX_BYTES = 25e6;

export function packe(verz, version, test) {
  return JSON.stringify({ art: ART, fassung: 1, version, profile: verz.profile.map(p => ({ name: p.name, stand: ladeProfil(p.id, test) || {} })) });
}
// Datei prüfen; baueStand prüft jeden Wert wie beim normalen Laden. Rückgabe [{ name, stand }] oder null
export function lies(text, baueStand) {
  try {
    const d = JSON.parse(text);
    if (!d || d.art !== ART || d.fassung !== 1 || !Array.isArray(d.profile)) return null;
    const p = d.profile.slice(0, MAX_PROFILE).filter(q => q && q.stand && typeof q.stand === 'object' && !Array.isArray(q.stand)).map(q => ({ name: nameOk(q.name) || 'Profil', stand: baueStand(q.stand) }));
    const eigen = (liste, w) => Object.hasOwn(liste, w);
    return p.length && p.every(({ stand: s }) => eigen(LACKE, s.lack) && eigen(TRAKTOREN, s.traktor) && s.auspuffe.every(a => eigen(AUSPUFF, a))) ? p : null;
  } catch { return null; }
}

// iPhone und iPad: Teilen-Menü („In Dateien sichern“), sonst Herunterladen
async function gib(text) {
  const datei = new File([text], 'Traktor-Spielstand.json', { type: 'application/json' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [datei] })) {
    try { await navigator.share({ files: [datei] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(datei); a.download = datei.name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return true;
}

export class Mitnehmen {
  // o: { inhalt, verz, test, sichern(), baueStand, version(), rang(stand), ersetzt(id) (aktives Profil nicht mehr speichern) }
  constructor(o) { this.o = o; this.datei = null; this.text = ''; this.geaendert = false; this.frage = -1; }
  oeffne() { this.datei = null; this.text = ''; this.frage = -1; this.zeige(); }
  async laden(f) {
    this.datei = f.size <= MAX_BYTES ? lies(await f.text(), this.o.baueStand) : null;
    this.text = this.datei ? T.mnGefunden : T.mnFalsch; this.frage = -1;
    this.zeige();
  }
  nimm(i) {
    const { verz, test } = this.o, q = this.datei[i], da = verz.profile.find(p => p.name === q.name);
    if (da && this.frage !== i) { this.frage = i; this.zeige(); return; }
    this.frage = -1;
    let gut;
    if (da) { if (da.id === verz.aktiv) this.o.ersetzt(); gut = speichereProfil(da.id, q.stand, test); }
    else {
      const aktiv = verz.aktiv, p = neuesProfil(verz, q.name, test);
      gut = !!p && speichereProfil(p.id, q.stand, test);
      if (p && !gut) loescheProfil(verz, p.id, test);
      if (aktiv) { verz.aktiv = aktiv; speichereVerzeichnis(verz, test); }
    }
    if (gut) { q.fertig = true; this.geaendert = true; }
    this.text = gut ? T.mnGeladen(q.name) : T.speichernAus;
    this.zeige();
  }
  zeige() {
    const z = this.o.inhalt, { verz } = this.o;
    const el = (art, klasse, text) => { const e = document.createElement(art); if (klasse) e.className = klasse; if (text !== undefined) e.textContent = text; z.append(e); return e; };
    z.replaceChildren();
    el('p', '', T.mnInfo);
    const s = el('button', 'zweit', T.mnSichern); s.disabled = !verz.profile.length || this.geaendert;
    s.onclick = async () => { this.o.sichern(); this.text = (await gib(packe(verz, this.o.version(), this.o.test))) ? T.mnGesichert : ''; this.zeige(); };
    const wahl = document.createElement('input'); wahl.type = 'file'; wahl.accept = '.json,application/json'; wahl.hidden = true;
    wahl.onchange = () => { if (wahl.files[0]) this.laden(wahl.files[0]); };
    el('button', 'zweit', T.mnLaden).onclick = () => wahl.click();
    z.append(wahl);
    if (this.text) el('p', 'mpText', this.text).setAttribute('role', 'status');
    (this.datei || []).forEach((q, i) => {
      const da = verz.profile.some(p => p.name === q.name), voll = !da && verz.profile.length >= MAX_PROFILE;
      const b = el('button', 'zweit' + (this.frage === i ? ' warn' : ''), q.name + ' · ' + this.o.rang(q.stand) + ' · ' + T.preis(q.stand.muenzen) + ' – ' + (q.fertig ? T.mnFertig : this.frage === i ? T.mnErsetzenFrage : da ? T.mnErsetzen : voll ? T.profilVoll : T.mnDazu));
      b.disabled = !!q.fertig || voll; b.onclick = () => this.nimm(i);
    });
  }
}
