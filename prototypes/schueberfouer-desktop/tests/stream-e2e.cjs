// Ende-zu-Ende-Test des Streamings ohne Electron: Host-Seite (Spiel + host.js) und Zuschauer-Seite in einem Browser.
const { chromium } = require('playwright'); const fs = require('fs');
const { startServer } = require('../app/server.js');
const OUT = process.argv[2] || require('node:os').tmpdir();
(async () => {
  const srv = await startServer({ appDir: require('node:path').join(__dirname, '..', 'app'), port: 0, pin: '4711', host: '127.0.0.1' });
  const base = `http://127.0.0.1:${srv.port}`; const R = { port: srv.port };
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const errs = [];
  const host = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  host.on('pageerror', e => errs.push('host: ' + String(e).slice(0, 200))); host.on('console', m => { if (m.type() === 'error') errs.push('host console: ' + m.text().slice(0, 200)); });
  await host.goto(base + '/game/index.html?q=low');
  await host.waitForFunction(() => window.G && G.ui && G.ui.menu && G.audio && G.player && G.composer && G.running !== undefined, null, { timeout: 180000 });
  await host.evaluate(() => { window.__desktop = { pin: '4711', urls: ['http://test/'], fps: 30 }; return import('/host/host.js'); });
  await host.waitForFunction(() => window.__hostReady, null, { timeout: 30000 });
  await host.evaluate(() => { G.ui.menu.startGame(1); G.settings.cycle = false; });
  await host.waitForFunction(() => G.frameNo > 6, null, { timeout: 300000 });
  // --- falsche PIN wird abgewiesen ---
  const cctx = await b.newContext({ viewport: { width: 800, height: 450 } }); const cl = await cctx.newPage();
  cl.on('pageerror', e => errs.push('client: ' + String(e).slice(0, 200)));
  await cl.goto(base + '/');
  await cl.fill('#pin', '0000'); await cl.click('#go'); await cl.waitForFunction(() => /PIN/.test(document.querySelector('#msg').textContent), null, { timeout: 30000 });
  R.wrongPin = await cl.textContent('#msg');
  // --- richtige PIN ---
  await cl.fill('#pin', '4711'); await cl.click('#go');
  await cl.waitForFunction(() => document.querySelector('#gate').hidden, null, { timeout: 60000 });
  await cl.waitForFunction(() => document.querySelector('#v').videoWidth > 0 && window.__stats && window.__stats.frames > 3, null, { timeout: 240000 });
  R.video = await cl.evaluate(() => ({ w: v.videoWidth, h: v.videoHeight, stats: window.__stats, audioTracks: v.srcObject.getAudioTracks().length, hud: document.querySelector('#hud').textContent }));
  R.hostState = await host.evaluate(() => window.__hostState);
  // --- Eingaben: Taste W bewegt die Spielfigur, Umschauen dreht die Kamera ---
  const before = await host.evaluate(() => ({ x: G.player.pos.x, z: G.player.pos.z, yaw: G.player.camYaw }));
  await cl.keyboard.down('KeyW');
  await host.waitForFunction(f => G.frameNo > f + 8, await host.evaluate(() => G.frameNo), { timeout: 300000 });
  R.keyHeldOnHost = await host.evaluate(() => G.input.keys.has('KeyW'));
  await cl.keyboard.up('KeyW');
  await cl.evaluate(() => { for (let i = 0; i < 10; i++) send({ t: 'mm', look: 1, dx: 40, dy: 0 }); });
  await host.waitForFunction(f => G.frameNo > f + 4, await host.evaluate(() => G.frameNo), { timeout: 300000 });
  const after = await host.evaluate(() => ({ x: G.player.pos.x, z: G.player.pos.z, yaw: G.player.camYaw, keys: [...G.input.keys] }));
  R.moved = +Math.hypot(after.x - before.x, after.z - before.z).toFixed(2); R.yawChange = +Math.abs(after.yaw - before.yaw).toFixed(3); R.keysAfterRelease = after.keys;
  // --- Klick: Pause-Menü über Escape öffnen, dann per Klick auf das Schließen-Feld zu ---
  await cl.keyboard.press('Escape'); await host.waitForFunction(() => document.body.classList.contains('menu-open'), null, { timeout: 120000 }).catch(() => {});
  R.menuOpenedByRemoteKey = await host.evaluate(() => document.body.classList.contains('menu-open'));
  const pos = await host.evaluate(() => { const c = document.querySelector('#pmclose'); if (!c) return null; const r = c.getBoundingClientRect(); return { x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight }; });
  if (pos) { await cl.evaluate(p => send({ t: 'cl', x: p.x, y: p.y }), pos); await host.waitForFunction(() => !document.body.classList.contains('menu-open'), null, { timeout: 120000 }).catch(() => {}); }
  R.menuClosedByRemoteClick = pos ? await host.evaluate(() => !document.body.classList.contains('menu-open')) : 'kein Schließen-Feld gefunden';
  await cl.screenshot({ path: OUT + '/client.png', timeout: 120000 });
  // --- Trennen räumt auf ---
  await cl.close(); await host.waitForFunction(() => window.__hostState && window.__hostState.total === 0, null, { timeout: 60000 }).catch(() => {});
  R.afterDisconnect = await host.evaluate(() => window.__hostState); R.serverViewers = srv.viewers();
  // --- Schutz: Host-Endpunkte und Spiel nur lokal; hier nur prüfbar, dass /whep ohne PIN 401 gibt ---
  R.noPin = (await fetch(base + '/whep', { method: 'POST', headers: { 'Content-Type': 'application/sdp' }, body: 'v=0' })).status;
  R.errs = errs; console.log(JSON.stringify(R, null, 1)); await b.close(); await srv.close();
})().catch(e => { console.error('TEST FAILED', e); process.exit(1); });
