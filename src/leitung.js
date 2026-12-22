// Verbindung zum Mehrspieler-Raum (WebSocket zur Weiterleitung bei Cloudflare, PLAN Abschnitt 4 „Mehrspieler“). Verbunden wird nur, wenn der
// Mehrspieler eingeschaltet ist und jemand einen Raum öffnet oder einem beitritt.
// verbinde liefert { senden(objekt), schliessen() } und ruft auf.offen(), auf.nachricht(objekt), auf.ende() auf.
const LEITUNG = 'wss://traktor-sim.patalesta.workers.dev/ws';
export function verbinde(code, auf) {
  const w = new WebSocket(LEITUNG + (code === null ? '' : '?code=' + code));
  let zu = false;
  const ende = () => { if (!zu) { zu = true; auf.ende(); } };
  w.onopen = () => auf.offen();
  w.onmessage = e => { let o; try { o = JSON.parse(e.data); } catch { return; } if (o && !zu) auf.nachricht(o); };
  w.onclose = w.onerror = ende;
  return { senden: o => { if (w.readyState === 1) w.send(JSON.stringify(o)); }, schliessen: () => { w.close(); ende(); } };
}
