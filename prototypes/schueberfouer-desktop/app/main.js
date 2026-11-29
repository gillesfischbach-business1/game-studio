// Desktop-App (Electron): startet den lokalen Server, öffnet das Spiel in höchster Qualität und macht
// diesen Rechner zum Streaming-Host für Browser im selben Netz (Handy, Tablet, Laptop).
'use strict';
const { app, BrowserWindow, session, desktopCapturer, Menu, shell, dialog, ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { startServer } = require('./server.js');

// Ton ohne vorherigen Klick erlauben (das Spiel startet seine Klangkulisse selbst)
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// Volle Bildrate auch dann, wenn das Fenster verdeckt ist: sonst friert der Stream für Zuschauer ein
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');

const arg = (name) => { const a = process.argv.find((x) => x.startsWith(`--${name}=`)); return a ? a.slice(name.length + 3) : undefined; };
const flag = (name) => process.argv.includes(`--${name}`);
let win = null, server = null;

async function create() {
  // Standard: nur lokal. Der Server hört dann allein auf diesem Rechner (127.0.0.1), nichts ist im Netz erreichbar.
  // Streaming an andere Geräte gibt es nur mit dem Schalter --stream.
  const stream = flag('stream'); const host = stream ? '0.0.0.0' : '127.0.0.1';
  server = await startServer({ appDir: __dirname, host, port: arg('port') !== undefined ? +arg('port') : 8765, pin: arg('pin') })
    .catch(async (e) => { if (e.code !== 'EADDRINUSE') throw e; return startServer({ appDir: __dirname, host, port: 0, pin: arg('pin') }); });   // Port belegt: freien nehmen

  win = new BrowserWindow({
    width: 1600, height: 900, minWidth: 960, minHeight: 540, backgroundColor: '#05030f', title: 'Schueberfouer 2026', autoHideMenuBar: true, show: !flag('hidden'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false },
  });
  Menu.setApplicationMenu(null);

  // Das Spielfenster darf genau eine Bildquelle aufnehmen: sich selbst (für den Stream inkl. Menüs und HUD)
  session.defaultSession.setDisplayMediaRequestHandler(async (request, callback) => {
    let own = null;
    try { const id = win.getMediaSourceId(); const sources = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 } });
      own = sources.find((s) => s.id === id) || sources.find((s) => s.name === win.getTitle()) || null; } catch (e) { own = null; }
    // Ohne eigenes Fenster in der Liste ablehnen; host.js nimmt dann nur das 3D-Bild
    try { if (own) callback({ video: own }); else callback(); } catch (e) { /* Ablehnung: je nach Electron-Version wirft der leere Aufruf */ }
  });
  // Keine weiteren Rechte, keine fremden Seiten im Spielfenster
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => cb(['media', 'display-capture', 'pointerLock', 'fullscreen'].includes(permission)));
  const origin = `http://127.0.0.1:${server.port}`;
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(origin + '/')) e.preventDefault(); });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });

  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    if (input.key === 'F12' && flag('dev')) win.webContents.toggleDevTools();
  });

  // Fotos aus dem Spiel im Bilder-Ordner ablegen (nur vom Spielfenster aus, nur PNG/JPEG bis 40 MB)
  const photoDir = () => path.join(app.getPath('pictures'), 'Schueberfouer 2026');
  const fromGame = (e) => e.sender === win.webContents && String(e.senderFrame?.url || '').startsWith(origin + '/');
  ipcMain.handle('save-photo', async (e, dataUrl) => {
    if (!fromGame(e)) return { ok: false, error: 'nicht erlaubt' };
    const m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || '')); if (!m) return { ok: false, error: 'kein Bild' };
    const buf = Buffer.from(m[2], 'base64'); if (buf.length < 100 || buf.length > 40 * 1024 * 1024) return { ok: false, error: 'Bildgröße' };
    try { const dir = photoDir(); await fs.promises.mkdir(dir, { recursive: true });
      const d = new Date(); const z = (n) => String(n).padStart(2, '0');
      const file = path.join(dir, `Fouer-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.${m[1] === 'png' ? 'png' : 'jpg'}`);
      await fs.promises.writeFile(file, buf, { flag: 'wx' }); return { ok: true, file };
    } catch (err) { return { ok: false, error: String(err.message || err) }; }
  });
  ipcMain.handle('open-photos', async (e) => { if (!fromGame(e)) return false; await fs.promises.mkdir(photoDir(), { recursive: true }); return !(await shell.openPath(photoDir())); });
  ipcMain.handle('toggle-fullscreen', (e) => { if (!fromGame(e)) return false; win.setFullScreen(!win.isFullScreen()); return win.isFullScreen(); });

  const desktop = { stream, pin: server.pin, urls: server.urls, port: server.port, captureWindow: !flag('canvas-only'), fps: 60, maxMbit: +(arg('mbit') || 12) };
  win.webContents.on('did-finish-load', () => {
    win.webContents.executeJavaScript(`window.__desktop = ${JSON.stringify(desktop)}; import('/host/host.js').then(() => true)`).catch((e) => console.error('host.js:', e));
  });
  const q = arg('quality') || 'ultra';
  await win.loadURL(`${origin}/game/index.html?q=${encodeURIComponent(q)}&desktop=1`);
  if (flag('fullscreen')) win.setFullScreen(true);
  console.log(stream ? `Schueberfouer läuft. Stream: ${server.urls.join('  ') || '(keine Netzwerkadresse)'}  PIN ${server.pin}` : 'Schueberfouer läuft (nur lokal, kein Streaming).');

  // Selbsttest für die Entwicklung: Zustand in eine Datei schreiben und beenden
  if (arg('selftest')) {
    const out = arg('selftest'); const log = []; const t0 = Date.now(); const limit = +(arg('selftest-ms') || 120000);
    win.webContents.on('console-message', (...a) => { const e = a[0] && a[0].message !== undefined ? a[0] : { level: a[1], message: a[2] }; if (String(e.level) !== 'info' && e.level !== 0 && e.level !== 1) log.push(String(e.message).slice(0, 200)); });
    const probe = `(async () => { const G = window.G; const ready = !!(G && G.renderer && G.ui && G.running !== undefined && window.__hostReady); if (!ready) return { ready, loading: document.querySelector('#loading')?.innerText?.slice(0, 80) || null, err: document.body.innerText.match(/Feeler[^\\n]*/)?.[0] || null };
      let cap = null; if (window.__desktop.captureWindow) { try { const s = await navigator.mediaDevices.getDisplayMedia({ video: true }); const t = s.getVideoTracks()[0]; cap = { label: t.label, w: t.getSettings().width, h: t.getSettings().height }; s.getTracks().forEach(x => x.stop()); } catch (e) { cap = { error: String(e) }; } }
      const gl = G.renderer.getContext(); const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      return { ready, three: G.THREE.REVISION, preset: G.settings.preset, style: G.settings.artStyle, isMobile: G.isMobile, gl: gl.getParameter(gl.VERSION), gpu: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null, webgpu: !!navigator.gpu, capture: cap, photo: window.desktopApp ? await window.desktopApp.savePhoto(G.renderer.domElement.toDataURL('image/png')) : 'keine Brücke', badge: document.querySelector('#streamBadge')?.textContent }; })()`;
    const finish = async (state) => { try { const img = await win.webContents.capturePage(); fs.writeFileSync(out.replace(/\.json$/, '') + '.png', img.toPNG()); } catch (e) { state.shot = String(e); }
      fs.writeFileSync(out, JSON.stringify({ ...state, seconds: Math.round((Date.now() - t0) / 1000), port: server.port, urls: server.urls, console: [...new Set(log)].slice(0, 12) }, null, 1)); app.quit(); };
    const tick = async () => { let state; try { state = await win.webContents.executeJavaScript(probe); } catch (e) { state = { ready: false, error: String(e) }; }
      if (state.ready || Date.now() - t0 > limit) return finish(state); setTimeout(tick, 3000); };
    setTimeout(tick, 5000);
  }
}

app.whenReady().then(create).catch((e) => { console.error(e); dialog.showErrorBox('Schueberfouer 2026', 'Start fehlgeschlagen:\n' + (e.stack || e)); app.exit(1); });
app.on('window-all-closed', async () => { try { await server?.close(); } catch (e) { /* egal beim Beenden */ } app.quit(); });
