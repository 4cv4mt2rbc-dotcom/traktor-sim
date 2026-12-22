// Speichern im Gerät (localStorage, PLAN Abschnitt 3): Versionsschlüssel, Fehler abgefangen.
// Es wird nichts hochgeladen. Im Test (?test) eigene Schlüssel, damit Tests den echten Stand nicht verändern.
// v1.0 Profile (PLAN 16.12.2026 „v1.0 Profile“): bis 4 Profile je Gerät; Verzeichnis + ein Schlüssel je Profil.
// Der alte Stand (v0.2–v0.5) wird beim ersten Start einmalig als erstes Profil übernommen; der alte Schlüssel bleibt
// unverändert liegen (Rückweg).
const ALT = 'traktor-sim:stand:1';
const VERZ = 'traktor-sim:profile:1';
const PROFIL = 'traktor-sim:profil:1:';
export const MAX_PROFILE = 4;
const s = test => (test ? ':test' : '');

function lies(k) {
  try {
    const t = localStorage.getItem(k);
    if (!t) return null;
    const j = JSON.parse(t);
    return j && typeof j === 'object' ? j : null;
  } catch (e) { return null; }
}
function schreib(k, v) {
  try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; }
}

const nameOk = n => String(n || '').replace(/[^A-Za-z0-9ÄÖÜäöüß ]/g, '').trim().slice(0, 12);

// Verzeichnis: { profile: [{ id, name }], aktiv, einstellungen: { laut, links } }
export function ladeVerzeichnis(test) {
  let v = lies(VERZ + s(test));
  if (!v || !Array.isArray(v.profile)) {
    v = { profile: [], aktiv: null, einstellungen: {} };
    const alt = lies(ALT + s(test));
    if (alt) {
      // Übernahme: alter Stand wird Profil 1
      v.profile.push({ id: 'p1', name: 'Profil 1' });
      v.aktiv = 'p1';
      schreib(PROFIL + 'p1' + s(test), alt);
    }
    schreib(VERZ + s(test), v);
  }
  v.profile = v.profile.filter(p => p && /^p\d{1,3}$/.test(p.id)).slice(0, MAX_PROFILE).map(p => ({ id: p.id, name: nameOk(p.name) || 'Profil' }));
  if (!v.profile.some(p => p.id === v.aktiv)) v.aktiv = v.profile.length ? v.profile[0].id : null;
  const e = v.einstellungen && typeof v.einstellungen === 'object' ? v.einstellungen : {};
  v.einstellungen = {
    laut: typeof e.laut === 'number' && isFinite(e.laut) ? Math.max(0, Math.min(1, e.laut)) : 0.9,
    tonAn: e.tonAn !== false,
    links: e.links === true,
    tipp: Number.isInteger(e.tipp) && e.tipp >= 0 && e.tipp < 50 ? e.tipp : 0,   // v2.0 zuletzt gezeigter Tipp
    verkehr: e.verkehr !== false,   // v2.0 Autos auf der Ringstrasse
    sparsam: e.sparsam === true,   // v2.0 Grafik „Hoch / Sparsam“
    mehrspieler: e.mehrspieler === true   // Mehrspieler: nur wenn ein Erwachsener ihn eingeschaltet hat
  };
  return v;
}
export function speichereVerzeichnis(v, test) { return schreib(VERZ + s(test), v); }

// v1.2: start = Anfangsstand des neuen Profils (z. B. Startgeld)
export function neuesProfil(v, name, test, start) {
  if (v.profile.length >= MAX_PROFILE) return null;
  let n = 1;
  while (v.profile.some(p => p.id === 'p' + n)) n++;
  const p = { id: 'p' + n, name: nameOk(name) || `Profil ${n}` };
  v.profile.push(p);
  v.aktiv = p.id;
  if (start) schreib(PROFIL + p.id + s(test), start);
  speichereVerzeichnis(v, test);
  return p;
}
export function loescheProfil(v, id, test) {
  try { localStorage.removeItem(PROFIL + id + s(test)); } catch (e) { /* weiter */ }
  v.profile = v.profile.filter(p => p.id !== id);
  if (v.aktiv === id) v.aktiv = v.profile.length ? v.profile[0].id : null;
  speichereVerzeichnis(v, test);
}
export function ladeProfil(id, test) { return id ? lies(PROFIL + id + s(test)) : null; }
// Rückgabe: true, wenn gespeichert werden konnte
export function speichereProfil(id, stand, test) { return id ? schreib(PROFIL + id + s(test), stand) : false; }
export { nameOk };
