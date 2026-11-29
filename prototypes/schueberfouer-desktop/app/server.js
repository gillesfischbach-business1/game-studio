// Streaming-Server der Desktop-App (reines Node, keine Abhängigkeiten).
// - liefert das Spiel (/game/…), die Host-Logik (/host/host.js) und den Browser-Client (/)
// - vermittelt die WebRTC-Verbindung nach dem WHEP-Muster: der Client schickt sein SDP-Angebot per
//   POST /whep, der Server reicht es über Server-Sent Events an das Spielfenster weiter und gibt
//   dessen Antwort zurück
// - Zugriffsschutz: Zuschauer brauchen die PIN (Authorization: Bearer <PIN>); die Host-Endpunkte
//   sind nur vom selben Rechner aus erreichbar
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8', '.ico': 'image/x-icon' };

const isLoopback = (req) => { const a = req.socket.remoteAddress || ''; return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1'; };

/** Adressen dieses Rechners im lokalen Netz (für die Anzeige „so erreichst du den Stream“) */
function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) for (const i of list || []) if (i.family === 'IPv4' && !i.internal) out.push(i.address);
  return out;
}

/**
 * @param {{ appDir: string, port?: number, pin?: string, host?: string }} o
 *   appDir: Ordner mit game/, host/ und client/. pin: leer = zufällige vierstellige PIN.
 * @returns {Promise<{ port: number, pin: string, urls: string[], close: () => Promise<void>, viewers: () => number }>}
 */
function startServer(o) {
  const appDir = path.resolve(o.appDir);
  const pin = o.pin || String(crypto.randomInt(0, 10000)).padStart(4, '0');
  const pending = new Map();   // id -> { res, timer }  (wartende WHEP-Anfragen)
  const sessions = new Set();  // ids verbundener Zuschauer
  let hostStream = null;       // SSE-Antwort zum Spielfenster
  let fails = new Map();       // ip -> { n, until }  (Bremse gegen PIN-Raten)

  const sse = (event, data) => { if (hostStream) hostStream.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); };
  const send = (res, code, body = '', headers = {}) => { res.writeHead(code, { 'Cache-Control': 'no-store', ...headers }); res.end(body); };
  const readBody = (req, limit = 256 * 1024) => new Promise((resolve, reject) => { const chunks = []; let n = 0;
    req.on('data', (c) => { n += c.length; if (n > limit) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8'))); req.on('error', reject); });

  function serveStatic(res, baseDir, rel) {
    const file = path.normalize(path.join(baseDir, rel));
    if (!file.startsWith(baseDir + path.sep) && file !== baseDir) return send(res, 403, 'forbidden');
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) return send(res, 404, 'not found');
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-cache' });
      fs.createReadStream(file).pipe(res);
    });
  }

  function pinOk(req, res) {
    const ip = req.socket.remoteAddress || '?'; const f = fails.get(ip);
    if (f && f.until > Date.now()) { send(res, 429, 'Zu viele Fehlversuche. Bitte kurz warten.', { 'Retry-After': '30' }); return false; }
    const given = (req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
    const a = Buffer.from(given.padEnd(16).slice(0, 16)), b = Buffer.from(pin.padEnd(16).slice(0, 16));
    if (given.length === pin.length && crypto.timingSafeEqual(a, b)) { fails.delete(ip); return true; }
    const n = (f?.n || 0) + 1; fails.set(ip, { n, until: n >= 5 ? Date.now() + 30000 : 0 });
    send(res, 401, 'PIN falsch', { 'WWW-Authenticate': 'Bearer' }); return false;
  }

  const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'POST, DELETE, OPTIONS', 'Access-Control-Expose-Headers': 'Location' };

  const server = http.createServer(async (req, res) => {
    let url; try { url = new URL(req.url, 'http://x'); } catch (e) { return send(res, 400, 'bad url'); }
    const p = decodeURIComponent(url.pathname);
    try {
      // ---- Zuschauer ----
      if (req.method === 'GET' && (p === '/' || p === '/index.html')) return serveStatic(res, path.join(appDir, 'client'), 'index.html');
      if (req.method === 'GET' && p.startsWith('/client/')) return serveStatic(res, path.join(appDir, 'client'), p.slice(8));
      if (req.method === 'GET' && p === '/info') return send(res, 200, JSON.stringify({ name: 'Schueberfouer 2026', host: !!hostStream, viewers: sessions.size }), { 'Content-Type': 'application/json' });
      if (p === '/whep' && req.method === 'OPTIONS') return send(res, 204, '', CORS);
      if (p === '/whep' && req.method === 'POST') {
        if (!pinOk(req, res)) return;
        if (!hostStream) return send(res, 503, 'Das Spiel läuft noch nicht.', CORS);
        const sdp = await readBody(req); if (!/^v=0/.test(sdp)) return send(res, 400, 'kein SDP', CORS);
        const id = crypto.randomBytes(8).toString('hex');
        const timer = setTimeout(() => { if (pending.delete(id)) send(res, 504, 'Das Spiel antwortet nicht.', CORS); }, 20000);
        pending.set(id, { res, timer }); sse('offer', { id, sdp });
        return;
      }
      if (p.startsWith('/whep/') && req.method === 'DELETE') { const id = p.slice(6); if (sessions.delete(id)) sse('bye', { id }); return send(res, 200, '', CORS); }
      if (p.startsWith('/whep/') && req.method === 'OPTIONS') return send(res, 204, '', CORS);
      // ---- Spielfenster (nur vom selben Rechner) ----
      if (p.startsWith('/game/') || p.startsWith('/host/')) {
        if (!isLoopback(req)) return send(res, 403, 'nur lokal');
        if (req.method === 'GET' && p === '/host/events') {
          res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' }); res.write(': ok\n\n');
          hostStream = res; const beat = setInterval(() => res.write(': hb\n\n'), 15000);
          req.on('close', () => { clearInterval(beat); if (hostStream === res) hostStream = null; }); return;
        }
        if (req.method === 'POST' && p === '/host/answer') {
          const { id, sdp, error } = JSON.parse(await readBody(req)); const w = pending.get(id); if (!w) return send(res, 410, 'abgelaufen');
          clearTimeout(w.timer); pending.delete(id);
          if (error || !sdp) send(w.res, 500, 'Host-Fehler: ' + (error || 'keine Antwort'), CORS);
          else { sessions.add(id); send(w.res, 201, sdp, { 'Content-Type': 'application/sdp', Location: '/whep/' + id, ...CORS }); }
          return send(res, 200, 'ok');
        }
        if (req.method === 'POST' && p === '/host/closed') { const { id } = JSON.parse(await readBody(req)); sessions.delete(id); return send(res, 200, 'ok'); }
        if (req.method === 'GET' && p.startsWith('/host/')) return serveStatic(res, path.join(appDir, 'host'), p.slice(6));
        if (req.method === 'GET') return serveStatic(res, path.join(appDir, 'game'), p.slice(6) || 'index.html');
      }
      send(res, 404, 'not found');
    } catch (e) { try { send(res, 500, 'Fehler'); } catch (e2) { /* Antwort schon gesendet */ } }
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(o.port ?? 8765, o.host || '0.0.0.0', () => {
      const port = server.address().port;
      resolve({ port, pin, urls: lanAddresses().map((a) => `http://${a}:${port}/`), viewers: () => sessions.size,
        close: () => new Promise((r) => { for (const w of pending.values()) clearTimeout(w.timer); hostStream?.end(); server.close(() => r()); server.closeAllConnections?.(); }) });
    });
  });
}

module.exports = { startServer, lanAddresses };

// Direktstart zum Testen ohne Electron:  node app/server.js [port] [pin]
if (require.main === module) {
  startServer({ appDir: __dirname, port: +process.argv[2] || 8765, pin: process.argv[3] }).then((s) => {
    console.log(`Spiel (nur lokal):  http://127.0.0.1:${s.port}/game/index.html`);
    console.log(`Zuschauer:          ${s.urls.join('  ') || '(keine Netzwerkadresse gefunden)'}   PIN ${s.pin}`);
  });
}
