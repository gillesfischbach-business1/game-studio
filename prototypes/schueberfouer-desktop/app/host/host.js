// Host-Logik im Spielfenster der Desktop-App: nimmt Zuschauer an, schickt ihnen Bild und Ton per WebRTC
// und führt ihre Eingaben im Spiel aus. Wird nach dem Laden des Spiels per import('/host/host.js') gestartet.
//
// Bildquelle: in der Desktop-App das ganze Fenster (Spielbild + Menüs + HUD, über getDisplayMedia, das die
// App auf ihr eigenes Fenster festlegt). Ohne diese Möglichkeit (Test im normalen Browser) nur die
// 3D-Zeichenfläche; Menüs und HUD sind dann im Stream nicht zu sehen.
const D = window.__desktop || {};
const viewers = new Map();   // id -> { pc, dc }
let streamPromise = null, audioTrack = null, videoKind = 'none';

async function waitGame() { while (!(window.G && window.G.renderer && window.G.input && window.G.ui)) await new Promise(r => setTimeout(r, 200)); return window.G; }

async function getVideoStream(G) {
  if (D.captureWindow && navigator.mediaDevices?.getDisplayMedia) {
    try { const s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 60, max: 60 } }, audio: false }); videoKind = 'window'; return s; }
    catch (e) { console.warn('[host] Fensteraufnahme nicht möglich, nehme nur das 3D-Bild:', e.message); }
  }
  videoKind = 'canvas'; return G.renderer.domElement.captureStream(D.fps || 60);
}
function getAudioTrack(G) {
  if (audioTrack && audioTrack.readyState === 'live') return audioTrack;
  const a = G.audio; if (!a?.ok || !a.limiter) return null;
  try { const dest = a.ctx.createMediaStreamDestination(); a.limiter.connect(dest); audioTrack = dest.stream.getAudioTracks()[0] || null; } catch (e) { audioTrack = null; }
  return audioTrack;
}

// ---------------- Eingaben der Zuschauer ----------------
const held = new Map();   // Tasten je Zuschauer, damit beim Trennen nichts „hängen bleibt“
function key(type, code) { window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true })); }
function clickAt(G, x, y) {
  const cx = Math.round(x * innerWidth), cy = Math.round(y * innerHeight); const el = document.elementFromPoint(cx, cy); if (!el) return;
  const opt = { bubbles: true, cancelable: true, clientX: cx, clientY: cy, button: 0, view: window };
  if (el === G.renderer.domElement) { G.onClick?.({ clientX: cx, clientY: cy, button: 0, target: el, preventDefault() {} }); return; }
  for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el.dispatchEvent(new MouseEvent(t, opt));
}
function onInput(G, id, raw) {
  let m; try { m = JSON.parse(raw); } catch (e) { return; }
  if (!m || typeof m.t !== 'string') return; const inp = G.input; const mine = held.get(id) || held.set(id, new Set()).get(id);
  switch (m.t) {
    case 'kd': if (typeof m.c === 'string' && m.c.length < 24 && !mine.has(m.c)) { mine.add(m.c); key('keydown', m.c); } break;
    case 'ku': if (typeof m.c === 'string' && mine.delete(m.c)) key('keyup', m.c); break;
    case 'mm': if (m.look && Number.isFinite(m.dx) && Number.isFinite(m.dy)) { inp.lookX += Math.max(-200, Math.min(200, m.dx)); inp.lookY += Math.max(-200, Math.min(200, m.dy)); } break;
    case 'mv': if (Number.isFinite(m.x) && Number.isFinite(m.y)) inp.setJoystick(Math.max(-1, Math.min(1, m.x)), Math.max(-1, Math.min(1, m.y))); break;
    case 'cl': if (Number.isFinite(m.x) && Number.isFinite(m.y) && m.x >= 0 && m.x <= 1 && m.y >= 0 && m.y <= 1) clickAt(G, m.x, m.y); break;
    case 'wh': if (Number.isFinite(m.d)) inp.wheel += Math.max(-400, Math.min(400, m.d)); break;
    case 'gp': if (Array.isArray(m.a) && m.a.length >= 2) { const dz = v => Math.abs(v) < 0.15 ? 0 : v; inp.setJoystick(dz(+m.a[0] || 0), -dz(+m.a[1] || 0)); if (m.a.length >= 4) { inp.lookX += dz(+m.a[2] || 0) * 14; inp.lookY += dz(+m.a[3] || 0) * 10; } } break;
  }
}
function drop(G, id, tell = true) {
  const v = viewers.get(id); if (!v) return; viewers.delete(id);
  for (const c of held.get(id) || []) key('keyup', c); held.delete(id); if (!viewers.size) G.input.setJoystick(0, 0);
  try { v.pc.close(); } catch (e) { /* schon zu */ }
  if (tell) fetch('/host/closed', { method: 'POST', body: JSON.stringify({ id }) }).catch(() => {});
  badge();
}

// ---------------- Verbindungsaufbau ----------------
async function accept(G, id, sdp) {
  const pc = new RTCPeerConnection({ iceServers: D.iceServers || [{ urls: 'stun:stun.l.google.com:19302' }] });
  viewers.set(id, { pc, dc: null });
  pc.ondatachannel = (e) => { const dc = e.channel; viewers.get(id) && (viewers.get(id).dc = dc); dc.onmessage = (ev) => onInput(G, id, ev.data); };
  pc.onconnectionstatechange = () => { if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) drop(G, id); badge(); };
  await pc.setRemoteDescription({ type: 'offer', sdp });
  const stream = await (streamPromise ||= getVideoStream(G)); const vt = stream.getVideoTracks()[0]; const at = getAudioTrack(G);
  for (const tr of pc.getTransceivers()) {
    const kind = tr.receiver.track?.kind;
    if (kind === 'video' && vt) { tr.direction = 'sendonly'; await tr.sender.replaceTrack(vt); }
    else if (kind === 'audio' && at) { tr.direction = 'sendonly'; await tr.sender.replaceTrack(at); }
    else if (kind === 'audio') tr.direction = 'inactive';
  }
  await pc.setLocalDescription(await pc.createAnswer());
  // Bildqualität: hohe Bitrate, bei Engpässen lieber Auflösung senken als ruckeln
  for (const s of pc.getSenders()) if (s.track?.kind === 'video') { try { const prm = s.getParameters(); prm.encodings = prm.encodings?.length ? prm.encodings : [{}]; prm.encodings[0].maxBitrate = (D.maxMbit || 12) * 1e6; prm.encodings[0].maxFramerate = D.fps || 60; prm.degradationPreference = 'maintain-framerate'; await s.setParameters(prm); } catch (e) { /* Browser ohne setParameters */ } }
  await new Promise(r => { if (pc.iceGatheringState === 'complete') return r(); const t = setTimeout(r, 2500); pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } }; });
  return pc.localDescription.sdp;
}

// ---------------- Anzeige im Spielfenster ----------------
let el = null;
function badge() {
  if (!el) { el = document.createElement('div'); el.id = 'streamBadge';
    Object.assign(el.style, { position: 'fixed', left: '14px', bottom: '14px', zIndex: 60, font: '600 13px/1.45 system-ui, sans-serif', color: '#eafff9', background: 'rgba(6,20,28,.82)', border: '1px solid rgba(53,242,230,.55)', borderRadius: '10px', padding: '9px 13px', pointerEvents: 'none', whiteSpace: 'pre', transition: 'opacity .4s' });
    document.body.appendChild(el); }
  const n = [...viewers.values()].filter(v => v.pc.connectionState === 'connected').length;
  const urls = (D.urls || []).join('\n            ') || '(keine Netzwerkadresse)';
  el.textContent = `📡 Streaming  ${n ? n + ' Zuschauer verbunden' : 'bereit'}\nAdresse:    ${urls}\nPIN:        ${D.pin || '–'}\nF10 blendet diese Anzeige aus`;
  window.__hostState = { viewers: n, videoKind, total: viewers.size };
}
window.addEventListener('keydown', (e) => { if (e.code === 'F10' && el) el.style.opacity = el.style.opacity === '0' ? '1' : '0'; });

// ---------------- Desktop-Extras ----------------
// Foto-Dialog des Spiels um „Im Bilder-Ordner speichern“ ergänzen (nur in der Desktop-App)
function photoButton() {
  const api = window.desktopApp; if (!api?.savePhoto) return;
  new MutationObserver(() => {
    const img = document.querySelector('img[alt^="Foto vun"]'); if (!img || img.dataset.desk || !img.src.startsWith('data:image/')) return; img.dataset.desk = '1';
    const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:8px;margin-top:10px;flex-wrap:wrap';
    const save = document.createElement('button'); save.textContent = '💾 Am Biller-Dossier späicheren';
    const open = document.createElement('button'); open.textContent = '📂 Dossier opmaachen'; open.onclick = () => api.openPhotos();
    const note = document.createElement('p'); note.className = 'sub'; note.style.cssText = 'margin:8px 0 0;word-break:break-all';
    save.onclick = async () => { save.disabled = true; const r = await api.savePhoto(img.src).catch((e) => ({ ok: false, error: String(e) }));
      note.textContent = r.ok ? 'Gespäichert: ' + r.file : 'Späichere geet net: ' + r.error; if (!r.ok) save.disabled = false; };
    row.append(save, open); img.after(row, note);
  }).observe(document.body, { childList: true, subtree: true });
}

(async () => {
  const G = await waitGame(); photoButton();
  if (!D.stream) { window.__hostState = { viewers: 0, videoKind: 'off', total: 0 }; window.__hostReady = true; return; }   // nur lokal: kein Streaming
  badge();
  const es = new EventSource('/host/events');
  es.addEventListener('offer', async (e) => { const { id, sdp } = JSON.parse(e.data);
    try { const answer = await accept(G, id, sdp); await fetch('/host/answer', { method: 'POST', body: JSON.stringify({ id, sdp: answer }) }); }
    catch (err) { console.warn('[host] Zuschauer abgelehnt:', err); drop(G, id, false); fetch('/host/answer', { method: 'POST', body: JSON.stringify({ id, error: String(err.message || err) }) }).catch(() => {}); }
    badge(); });
  es.addEventListener('bye', (e) => drop(G, JSON.parse(e.data).id, false));
  window.__hostReady = true;
})();
