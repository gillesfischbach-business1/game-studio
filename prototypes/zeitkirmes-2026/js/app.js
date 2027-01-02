// Spiellogik: Bewegung, Stände, Schützenbude, Fahrten, Panels, Speichern (nur im Browser).
import { STALLS, QUIET, STAND } from './content.js';
import { sound } from './sound.js';

const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k in e ? (e[k] = v) : e.setAttribute(k, v);
  e.append(...kids.filter(k => k != null && k !== false)); return e;
};

// ---------- Speicher: ohne Zustimmung nur für diese Sitzung ----------
const KEY = 'zeitkirmes2026';
const read = s => { try { return JSON.parse(s.getItem(KEY)); } catch { return null; } };
const stored = read(localStorage);
const state = stored ?? read(sessionStorage) ?? {};
state.answers ??= {}; state.prizes ??= 0; state.best ??= 0;
let remember = !!stored;
const save = () => {
  try {
    (remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(state));
    (remember ? sessionStorage : localStorage).removeItem(KEY);
  } catch {}
};

const PLACES = [...STALLS, QUIET, { id: 'schuss', name: 'Schützenbude', topic: 'Geschick' }, { id: 'rad', name: 'Riesenrad: Mein 2026', topic: 'Jahresbilanz und Rundfahrt' }, { id: 'karussell', name: 'Kettenkarussell', topic: 'Mitfahren' }];
const visited = id => state.answers[id]?.view != null;
const answered = () => STALLS.filter(s => visited(s.id)).length;

// ---------- Welt ----------
const q = new URLSearchParams(location.search);
const small = matchMedia('(pointer: coarse)').matches;
const me = { x: 0, z: 24, yaw: 0, pitch: 0.06, moving: false };
const keys = new Set(), stick = { x: 0, y: 0 };
let goal = null, near = null, open = false, started = false, paused = false, ride = null, shoot = null, returnFocus = null;
let world = null, dia = null, CAL = null;
let hudItems = { watch: false, ticket: false };

async function boot() {
  try {
    const [{ createWorld }, { createDiegetic }, { CALIBERS }] = await Promise.all([import('./scene.js'), import('./diegetic.js'), import('./shooting.js')]);
    CAL = CALIBERS;
    world = await createWorld($('#view'), { low: small || q.has('low'), forceWebGL: q.has('webgl') });
    dia = createDiegetic(world, CALIBERS);
    dia.drawBoard(world.shooting.stats, 'frei', 6, '4.5', 0);
    $('#loading').hidden = true;
    loop();
  } catch (e) {
    console.error(e);
    $('#loading').textContent = '3D konnte nicht starten. Du kannst alle Stände trotzdem über den Festplan besuchen.';
  }
  $('#start').disabled = false;
}

// ---------- Panels ----------
const dlg = $('#panel'), body = $('#panelBody');
function show(title, sub, nodes) {
  if (!open) returnFocus = document.activeElement;
  open = true; keys.clear(); stick.x = stick.y = 0;
  $('#panelTitle').textContent = title; $('#panelSub').textContent = sub;
  body.replaceChildren(...nodes); dlg.hidden = false; $('#hud').inert = $('#intro').inert = true; body.scrollTop = 0; $('#panelTitle').focus();
}
function close() {
  open = false; dlg.hidden = true; $('#hud').inert = $('#intro').inert = false; sound.quiet(false); body.replaceChildren();
  if (returnFocus?.isConnected && !returnFocus.hidden) returnFocus.focus(); else $('#map').focus();
}
$('#close').onclick = close;

const button = (textContent, onclick, className = '') => el('button', { textContent, onclick, className });
const link = ([label, url]) => el('a', { href: url, target: '_blank', rel: 'noopener noreferrer', textContent: label, lang: /[äöü]|bpb|Jahres/i.test(label) ? 'de' : 'en' });
const sources = list => el('details', {}, el('summary', { textContent: `Quellen (${list.length})` }), el('ul', {}, ...list.map(s => el('li', {}, link(s)))));
const fmt = v => String(v).replace('.', ',');
const hit = (s, a) => a?.guess != null && Math.abs(a.guess - s.guess.value) <= s.guess.tol + 1e-9;

function openStall(def) {
  const a = state.answers[def.id] ??= {};
  const g = def.guess;
  const facts = el('section', {}, el('h3', { textContent: 'Was passiert ist', tabIndex: -1 }), el('ul', {}, ...def.facts.map(f => el('li', { textContent: f }))), sources(def.sources));
  const result = el('p', { className: 'result', role: 'status' });
  const opinion = opinionBlock(def, a);
  const reveal = () => {
    result.textContent = `${hit(def, a) ? 'Treffer!' : 'Daneben.'} Dein Tipp: ${fmt(a.guess)}${g.unit} – richtig ist ${fmt(g.value)}${g.unit}.`;
    facts.hidden = opinion.hidden = false;
  };
  const out = el('output', { textContent: fmt(a.guess ?? g.min) + g.unit });
  const range = el('input', { type: 'range', min: g.min, max: g.max, step: g.step, value: a.guess ?? g.min, 'aria-label': g.q });
  range.oninput = () => { out.textContent = fmt(+range.value) + g.unit; };
  const btn = button('Tipp abgeben', () => { a.guess = +range.value; save(); range.disabled = btn.disabled = true; reveal(); sound.play(hit(def, a) ? 'good' : 'bad'); facts.querySelector('h3').focus(); }, 'primary');
  facts.hidden = opinion.hidden = true;
  if (a.guess != null) { range.disabled = btn.disabled = true; reveal(); }
  const nodes = [el('section', {}, el('h3', { textContent: 'Schätz mal' }), el('p', { textContent: g.q }), range, el('p', { className: 'big' }, out), btn, result), facts, opinion];
  if (def.id === 'ki') nodes.push(rayBlock());
  show(def.name, def.topic, nodes);
}

function rayBlock() {
  const canvas = el('canvas', { width: 360, height: 240, className: 'ray', role: 'img', 'aria-label': 'Spiegelkugel unter bunten Lampen, per Pathtracing berechnet' });
  const info = el('p', { role: 'status', textContent: 'Noch nicht gestartet.' });
  const angle = el('input', { type: 'range', min: -1.5, max: 1.5, step: .05, value: .25, 'aria-label': 'Blickwinkel', disabled: true });
  const go = button('Lichtstrahlen verfolgen', async () => {
    go.disabled = true;
    const { pathtracer } = await import('./pathtrace.js');
    const pt = pathtracer(canvas, n => { if (n % 20 === 0) info.textContent = `${n} Strahlen je Bildpunkt`; });
    if (!pt) { info.textContent = 'Dein Gerät unterstützt das nicht.'; return; }
    angle.disabled = false; angle.oninput = () => pt.rotate(+angle.value);
  });
  return el('section', {}, el('h3', { textContent: 'Spiegelkabinett: echtes Pathtracing' }), el('p', { textContent: 'So berechnet ein Computer Licht: Strahl für Strahl, mit Schatten und Spiegelungen. Das Bild wird mit der Zeit klarer.' }), canvas, angle, go, info);
}

function opinionBlock(def, a) {
  const box = el('section', {}, el('h3', { textContent: 'Verschiedene Sichtweisen' }), el('p', { textContent: def.ask }),
    el('p', {}, el('small', { textContent: remember ? 'Deine Wahl wird auf diesem Gerät gespeichert.' : 'Deine Wahl gilt nur, bis du den Tab schliesst. Dauerhaft speichern kannst du unter „Info“.' })));
  const set = el('div', { className: 'views', role: 'radiogroup', 'aria-label': def.ask });
  const all = [...def.views, ['Weiss noch nicht', 'Ich möchte erst mehr erfahren oder sehe es anders.']];
  const note = el('p', { className: 'result', role: 'status' });
  all.forEach(([name, text], i) => {
    const r = el('input', { type: 'radio', name: 'view', value: i, checked: a.view === (i === def.views.length ? -1 : i) });
    r.onchange = () => { a.view = i === def.views.length ? -1 : i; save(); note.textContent = 'Notiert. Auf deiner Stempelkarte ist ein neuer Stempel.'; sound.play('click'); };
    set.append(el('label', {}, r, el('span', {}, el('b', { textContent: name }), el('small', { textContent: text }))));
  });
  const w = el('input', { type: 'range', min: 1, max: 5, step: 1, value: a.weight ?? 3, id: 'weight' });
  w.oninput = () => { a.weight = +w.value; save(); };
  box.append(set, el('label', { htmlFor: 'weight', textContent: 'Wie wichtig ist dir das Thema? (1 = wenig, 5 = sehr)' }), w, note);
  return box;
}

let quietSeen = false;
function openQuiet() {
  sound.quiet(true);
  if (!quietSeen) {
    show(QUIET.name, 'Inhaltshinweis', [el('p', { textContent: 'Hier geht es um Krieg, Anschläge, Krankheit und Tod. Die verlinkten Nachrichtenseiten können belastende Bilder zeigen. Empfohlen ab etwa 14 Jahren.' }),
      button('Ich möchte es lesen', () => { quietSeen = true; openQuiet(); }, 'primary'), button('Lieber nicht', close)]);
    return;
  }
  const lit = () => !!state.light;
  const btn = button(lit() ? '🕯 Dein Licht brennt' : '🕯 Ein Licht anzünden', () => { state.light = true; save(); btn.disabled = true; btn.textContent = '🕯 Dein Licht brennt'; }, 'primary');
  btn.disabled = lit();
  show(QUIET.name, QUIET.topic, [el('p', { textContent: QUIET.intro }),
    ...QUIET.entries.map(([h, t, s]) => el('section', {}, el('h3', { textContent: h }), el('p', { textContent: t }), el('p', {}, link(s)))), btn]);
}

const viewName = s => state.answers[s.id].view === -1 ? 'Weiss noch nicht' : s.views[state.answers[s.id].view]?.[0];
function openWheel() {
  const done = STALLS.filter(s => visited(s.id)).sort((x, y) => (state.answers[y.id].weight ?? 3) - (state.answers[x.id].weight ?? 3));
  const hits = STALLS.filter(s => hit(s, state.answers[s.id])).length;
  const nodes = [el('p', { textContent: done.length ? `Du hast dir zu ${done.length} von ${STALLS.length} Themen eine Haltung notiert und ${hits} Mal richtig geschätzt. Oben steht, was dir am wichtigsten ist.` : 'Dein Rückblick ist noch leer. Besuch ein paar Stände und komm dann wieder.' })];
  if (world) nodes.push(button('🎡 Mitfahren', () => { close(); startRide('rad'); }, 'primary'));
  for (const s of done) { const w = state.answers[s.id].weight ?? 3; nodes.push(el('section', {}, el('h3', { textContent: s.topic }), el('p', { textContent: `${viewName(s)} · ${'★'.repeat(w)}${'☆'.repeat(5 - w)}` }))); }
  if (done.length) {
    const t = el('textarea', { readOnly: true, rows: 8, 'aria-label': 'Deine Bilanz als Text', value: `Mein 2026 auf der Zeitkirmes\n\n${done.map(s => `${s.topic}: ${viewName(s)} (Wichtigkeit ${state.answers[s.id].weight ?? 3}/5)`).join('\n')}` });
    const c = button('Bilanz kopieren', async () => { try { await navigator.clipboard.writeText(t.value); c.textContent = 'Kopiert'; } catch { t.select(); c.textContent = 'Markiert – bitte selbst kopieren'; } });
    nodes.push(el('h3', { textContent: 'Frag dich selbst' }), el('p', { textContent: 'Welches Thema hat dich überrascht? Wo würdest du heute anders antworten als vor dem Lesen?' }), t, c);
  }
  show('Mein 2026', 'Deine persönliche Jahresbilanz', nodes);
}
const openCarousel = () => show('Kettenkarussell', 'Eine Runde über dem Platz', [el('p', { textContent: 'Setz dich, halt dich fest und schau dich um. Mit Escape steigst du aus.' }),
  world ? button('🎠 Mitfahren', () => { close(); startRide('karussell'); }, 'primary') : el('p', { textContent: 'Ohne 3D nicht möglich.' })]);

function openRange() {
  if (!world) return show('Schützenbude', 'Ohne 3D nicht möglich', []);
  const cal = el('select', { id: 'cal' }, ...Object.entries(CAL).map(([k, c]) => el('option', { value: k, textContent: c.name })));
  show('Schützenbude', 'Luftgewehr auf Enten, Scheiben, Ballons und Stofftiere', [
    el('p', { textContent: 'Die Geschosse fallen durch die Schwerkraft, der Wind treibt sie ab (schau auf die Windsäcke und Ballons), und das Gewehr zieht nach jedem Schuss hoch. Die schwere Korkkugel fliegt langsamer, schlägt aber eher durch.' }),
    el('p', {}, el('label', { htmlFor: 'cal', textContent: 'Kaliber: ' }), cal),
    el('p', { textContent: small ? 'Zielen: ziehen. Schiessen, Nachladen und Magazin prüfen: Knöpfe unten.' : 'Zielen: ziehen oder Pfeiltasten · Schiessen: Leertaste oder Klick · Nachladen: R · Magazin prüfen: V · Ende: Escape' }),
    button('Frei schiessen', () => { close(); startShooting('frei', cal.value); }, 'primary'),
    el('h3', { textContent: 'Ein-Leben-Modus (endgültiger Verlust)' }),
    el('p', { textContent: `Drei Fehlschüsse, und du verlierst alle gewonnenen Preise (derzeit ${state.prizes}) und deinen Rekord (${state.best}) für immer. Deine Meinungen und Stempel bleiben. Nur ein Spiel.` }),
    button('Ich habe verstanden – Ein-Leben spielen', () => { close(); startShooting('leben', cal.value); }),
    el('p', { textContent: `Rekord: ${state.best} Punkte · Preise: ${state.prizes}` }),
  ]);
}

function openMap() {
  show('Festplan', 'Direkt zu einem Stand', PLACES.map(p => {
    const b = el('button', { className: 'place' }, el('b', { textContent: p.name }), el('small', { textContent: p.topic + (visited(p.id) ? ' · ✓ gestempelt' : '') }));
    b.onclick = () => { close(); leaveModes(); world ? travel(p.id) : openPlace(p.id); }; return b;
  }));
}

const legal = {
  impressum: () => show('Impressum', 'Entwurf – vor Veröffentlichung ausfüllen', [el('p', { textContent: '[Name / Firma] · [Anschrift] · [E-Mail] · [Telefon] · [ggf. RCS- und MwSt-Nummer, Niederlassungsgenehmigung]' }), el('p', { textContent: 'Verantwortlich für den Inhalt: [Name]' })]),
  datenschutz: () => show('Datenschutz', 'Entwurf – vor Veröffentlichung ausfüllen', [
    el('p', { textContent: 'Verantwortlich: [Name, Anschrift, E-Mail]' }),
    el('p', { textContent: 'Das Spiel hat keine Konten, keine Werbung und kein Tracking und sendet deine Antworten nicht an den Anbieter. Antworten liegen im Speicher deines Browsers: ohne Zustimmung nur bis zum Schliessen des Tabs, mit „auf diesem Gerät merken“ bis du sie löschst. Sie können politische Meinungen erkennen lassen; merke sie nicht auf geteilten Geräten.' }),
    el('p', { textContent: 'Alle Programmteile werden von derselben Plattform geladen wie das Spiel. Diese Plattform verarbeitet technisch nötige Daten wie die IP-Adresse; dafür gelten ihre Datenschutzregeln [Hoster, Rechtsgrundlage und ggf. Drittlandübermittlung eintragen].' }),
    el('p', { textContent: 'Du hast Rechte auf Auskunft, Berichtigung, Löschung und Widerspruch und kannst dich bei der CNPD (Luxemburg) beschweren.' })]),
  lizenz: () => show('Lizenzen', '© 2026', [el('p', { textContent: 'Nutzung kostenlos für private Zwecke und Unterricht; Details in den Lizenzbedingungen.' }),
    el('p', {}, el('a', { href: 'LICENSE.txt', target: '_blank', rel: 'noopener', textContent: 'Lizenzbedingungen' })),
    el('p', {}, el('a', { href: 'THIRD-PARTY-NOTICES.txt', target: '_blank', rel: 'noopener', textContent: 'Bestandteile Dritter' })),
    el('p', { textContent: 'three.js (MIT) · Foto-Texturen und Modelle von Poly Haven (CC0) · Bewegungsdaten: CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), gefördert durch NSF EIA-0196217.' })]),
};

let shortcuts = true, immersive = false, weatherMode = 'auto';
function openInfo() {
  const keep = el('input', { type: 'checkbox', checked: remember }); keep.onchange = () => { remember = keep.checked; save(); };
  const short = el('input', { type: 'checkbox', checked: shortcuts }); short.onchange = () => shortcuts = short.checked;
  const weather = el('select', { id: 'weather' }, ...[['auto', 'Wechselnd'], ['clear', 'Trocken'], ['rain', 'Regen']].map(([value, textContent]) => el('option', { value, textContent, selected: value === weatherMode })));
  weather.onchange = () => { weatherMode = weather.value; world?.setWeather(weatherMode); };
  let armed = false;
  const reset = button('Meine Antworten löschen', () => {
    if (!armed) { armed = true; reset.textContent = 'Wirklich löschen? Nochmals klicken'; return; }
    state.answers = {}; state.prizes = 0; state.best = 0; state.light = false; remember = false; keep.checked = false;
    try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); } catch {}
    reset.textContent = 'Gelöscht';
  });
  show('Über das Spiel', `Faktenstand: ${STAND}`, [
    el('p', { textContent: 'Die Zeitkirmes blickt auf 2026 zurück und will dir keine Meinung vorgeben. Die Sichtweisen sind vereinfacht und nicht vollständig; die Auswahl der Themen ist eine redaktionelle Entscheidung (Ereignisse mit weltweiter Wirkung oder direktem Bezug zum Alltag in Europa).' }),
    el('p', { textContent: 'Texte und Konzept wurden mit Unterstützung von KI erstellt. Prüfe wichtige Fakten an den verlinkten Quellen.' }),
    el('h3', { textContent: 'Einstellungen' }),
    el('p', {}, el('label', {}, keep, ' Antworten auf diesem Gerät merken')),
    el('p', {}, el('label', {}, short, ' Tastenkürzel mit Buchstaben (E, M, T, B, H, P)')),
    el('p', {}, el('label', { htmlFor: 'weather', textContent: 'Wetter: ' }), weather),
    el('p', {}, button('Impressum', legal.impressum), ' ', button('Datenschutz', legal.datenschutz), ' ', button('Lizenzen', legal.lizenz)),
    reset]);
}
const openPlace = id => id === 'rad' ? openWheel() : id === 'karussell' ? openCarousel() : id === 'schuss' ? openRange() : id === QUIET.id ? openQuiet() : openStall(STALLS.find(s => s.id === id));

// ---------- Fahrten ----------
function startRide(kind) { leaveModes(); ride = kind; me.yaw = 0; me.pitch = 0; modeUI(); }
// ---------- Schützenbude ----------
function startShooting(mode, cal) {
  leaveModes();
  const c = world.shooting.counter;
  shoot = { mode, cal, ammo: 6, lives: 3, wait: 0, reload: 0, last: 0 };
  Object.assign(me, { x: c.x, z: c.z, yaw: 0, pitch: .04 }); goal = null;
  world.shooting.reset(); hudItems = { watch: false, ticket: false };
  dia.magazine(6); board(); modeUI();
}
const board = () => dia.drawBoard(world.shooting.stats, shoot.mode, shoot.ammo, shoot.cal, shoot.lives);
const say = t => { $('#live').textContent = t; };
function fire() {
  if (!shoot || open || paused || shoot.wait > 0 || shoot.reload > 0) return;
  if (shoot.ammo === 0) { sound.play('click'); say('Magazin leer. Nachladen.'); return; }
  const c = world.camera, dir = me.dir ??= new world.camera.position.constructor();
  c.getWorldDirection(dir); dir.y += .012; dir.normalize();
  const origin = c.position.clone().addScaledVector(dir, .7); origin.y -= .05;
  world.shooting.fire(origin, dir, shoot.cal);
  shoot.ammo--; shoot.wait = .35; shoot.pending = (shoot.pending ?? 0) + 1;
  const k = CAL[shoot.cal].kick;
  me.pitch += k; me.yaw += (Math.random() - .5) * k; shoot.recover = (shoot.recover ?? 0) + k * .35; // Rest muss man selbst ausgleichen
  dia.recoil(k); dia.magazine(shoot.ammo); sound.play('shot'); board();
}
function reload() { if (shoot && shoot.ammo < 6 && shoot.reload <= 0) { shoot.reload = 1.4; dia.check(); sound.play('click'); say('Nachladen.'); } }
const inspect = () => { if (shoot) { dia.check(); say(`${shoot.ammo} von 6 Kugeln im Magazin.`); } };
function onHit(t) {
  if (!shoot) return;
  sound.play(t.kind);
  if (t.down && t.doll) { state.prizes++; }
  state.best = Math.max(state.best, world.shooting.stats.score); save(); board(); say(world.shooting.stats.last);
}
function shootingTick(dt) {
  shoot.wait -= dt;
  if (shoot.reload > 0 && (shoot.reload -= dt) <= 0) { shoot.ammo = 6; dia.magazine(6); board(); sound.play('click'); }
  if (shoot.recover > 0) { const step = Math.min(shoot.recover, dt * .12); me.pitch -= step; shoot.recover -= step; }
  // Fehlschüsse zählen, sobald das Geschoss weg ist
  const s = world.shooting.stats;
  if (shoot.pending && world.shooting.pellets.length === 0) {
    const misses = shoot.pending - Math.min(shoot.pending, s.hits - shoot.last);
    shoot.pending = 0; shoot.last = s.hits;
    if (misses > 0) { s.last = 'Daneben'; if (shoot.mode === 'leben') shoot.lives -= misses; }
    board();
    if (shoot.mode === 'leben' && shoot.lives <= 0) {
      const lost = `${state.prizes} Preise und dein Rekord von ${state.best} Punkten`;
      state.prizes = 0; state.best = 0; save(); sound.play('bad'); leaveModes();
      show('Vorbei', 'Ein-Leben-Modus', [el('p', { textContent: `Drei Fehlschüsse. Verloren sind ${lost}.` }), button('Zurück zur Kirmes', close, 'primary')]);
    }
  }
  if (shoot && world.shooting.targets.every(t => t.down)) { world.shooting.reset(); shoot.last = 0; shoot.pending = 0; say('Alles abgeräumt. Neue Runde.'); board(); }
}
function leaveModes() {
  if (ride) { const p = world.spots[ride === 'rad' ? 'rad' : 'schuss']; if (ride === 'rad') Object.assign(me, { x: p.x, z: p.z, yaw: 0, pitch: .2 }); else Object.assign(me, { x: 0, z: 10, yaw: 0, pitch: .1 }); ride = null; }
  if (shoot) { shoot = null; Object.assign(me, { x: -7, z: -26.5, pitch: .08 }); }
  modeUI();
}
function modeUI() {
  $('#shootBar').hidden = !shoot; $('#leave').hidden = !(ride || shoot); $('#cross').hidden = !shoot;
  $('#pad').hidden = !(small && world && !ride && !shoot); $('#act').hidden = true;
}
$('#leave').onclick = leaveModes; $('#fire').onclick = fire; $('#reload').onclick = reload; $('#check').onclick = inspect;

// ---------- Gegenstände und Ansicht ----------
function toggleItem(name) {
  if (!dia || shoot) return;
  hudItems = { watch: false, ticket: false, [name]: !hudItems[name] };
  if (name === 'ticket' && hudItems.ticket) { dia.drawTicket(STALLS, visited, state.prizes); say(`Stempelkarte: ${answered()} von ${STALLS.length} Ständen gestempelt.`); }
  if (name === 'watch' && hudItems.watch) say(`Es ist ${new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr.`);
}
function setImmersive(v) { immersive = v; document.body.classList.toggle('immersive', v); $('#exitImmersive').hidden = !v; }
function setPaused(v) { paused = v; $('#pause').setAttribute('aria-pressed', v); $('#pause').textContent = v ? 'Weiter' : 'Pause'; }

// ---------- Bewegung und Eingabe ----------
function travel(id) {
  const s = world.spots[id] ?? { x: 0, z: 11, bx: 0, bz: 0 };
  goal = { id, x: s.x, z: s.z, yaw: Math.atan2(-(s.bx - s.x), -(s.bz - s.z)), pitch: id === 'rad' ? .55 : id === 'karussell' ? .3 : .1, fx: me.x, fz: me.z, fyaw: me.yaw, fp: me.pitch, t: 0 };
}
const act = () => { if (!open && near) openPlace(near.id); };
addEventListener('keydown', e => {
  if (!started || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') { if (open) close(); else if (ride || shoot) leaveModes(); else if (immersive) setImmersive(false); else openMap(); return; }
  if (open || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase(), onBody = e.target === document.body;
  if (shoot) { if (k === ' ' && onBody) { e.preventDefault(); fire(); } if (shortcuts && k === 'r') reload(); if (shortcuts && k === 'v') inspect(); }
  else {
    if (k === 'enter' && onBody) act();
    if (shortcuts) ({ e: act, m: openMap, t: () => toggleItem('watch'), b: () => toggleItem('ticket'), h: () => setImmersive(!immersive), p: () => setPaused(!paused) })[k]?.();
  }
  keys.add(k); if (k.startsWith('arrow')) e.preventDefault();
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
const view = $('#view'); let drag = null;
view.addEventListener('pointerdown', e => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, at: performance.now() }; view.setPointerCapture(e.pointerId); });
view.addEventListener('pointermove', e => {
  if (drag?.id !== e.pointerId) return;
  const k = shoot ? .0016 : .004;
  me.yaw += (e.clientX - drag.x) * k; me.pitch = Math.max(-.6, Math.min(.9, me.pitch + (e.clientY - drag.y) * k * .75));
  drag.x = e.clientX; drag.y = e.clientY; goal = null;
});
view.addEventListener('pointerup', e => { if (shoot && !small && drag && performance.now() - drag.at < 250 && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6) fire(); drag = null; });
view.addEventListener('pointercancel', () => drag = null);
const pad = $('#pad'); let padId = null;
const padMove = e => {
  if (e.pointerId !== padId) return;
  const r = pad.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, l = Math.max(1, Math.hypot(x, y));
  stick.x = x / l; stick.y = y / l; $('#knob').style.transform = `translate(${stick.x * 34}px,${stick.y * 34}px)`; goal = null;
};
const padEnd = () => { padId = null; stick.x = stick.y = 0; $('#knob').style.transform = ''; };
pad.addEventListener('pointerdown', e => { padId = e.pointerId; pad.setPointerCapture(e.pointerId); padMove(e); });
pad.addEventListener('pointermove', padMove); pad.addEventListener('pointerup', padEnd); pad.addEventListener('pointercancel', padEnd);

function move(dt) {
  const bx = me.x, bz = me.z;
  if (goal) {
    goal.t = Math.min(1, goal.t + dt / 1.8);
    const k = goal.t * goal.t * (3 - 2 * goal.t), dyaw = Math.atan2(Math.sin(goal.yaw - goal.fyaw), Math.cos(goal.yaw - goal.fyaw));
    me.x = goal.fx + (goal.x - goal.fx) * k; me.z = goal.fz + (goal.z - goal.fz) * k;
    me.yaw = goal.fyaw + dyaw * k; me.pitch = goal.fp + (goal.pitch - goal.fp) * k;
    if (goal.t === 1) goal = null;
    me.moving = false; return;
  }
  const has = (...k) => k.some(x => keys.has(x));
  if (has('arrowleft')) me.yaw += dt * 1.9;
  if (has('arrowright')) me.yaw -= dt * 1.9;
  const f = (has('w', 'arrowup') ? 1 : 0) - (has('s', 'arrowdown') ? 1 : 0) - stick.y;
  const s = (has('d') ? 1 : 0) - (has('a') ? 1 : 0) + stick.x;
  if (f || s) {
    const v = (has('shift') ? 9 : 5.5) * dt / Math.max(1, Math.hypot(f, s));
    me.x += (-Math.sin(me.yaw) * f + Math.cos(me.yaw) * s) * v;
    me.z += (-Math.cos(me.yaw) * f - Math.sin(me.yaw) * s) * v;
    const d = Math.hypot(me.x, me.z);
    if (d < 7) { me.x *= 7 / d; me.z *= 7 / d; }
    if (d > 42) { me.x *= 42 / d; me.z *= 42 / d; }
    for (const id of [...STALLS.map(x => x.id), QUIET.id, 'schuss']) {
      const p = world.spots[id], dx = me.x - p.bx, dz = me.z - p.bz, l = Math.hypot(dx, dz);
      if (l < 4.6) { me.x = p.bx + dx / l * 4.6; me.z = p.bz + dz / l * 4.6; }
    }
  }
  me.moving = Math.hypot(me.x - bx, me.z - bz) > dt * 2;
}

// ---------- Schleife ----------
function loop() {
  let last = performance.now(), t = 0, stride = 0;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  me.hit = onHit;
  me.bumped = () => { sound.play('fall'); say('Du hast jemanden angerempelt.'); };
  me.balloons = () => { sound.play('balloons'); say('Die Ballons haben sich losgerissen.'); };
  world.renderer.setAnimationLoop(now => {
    const real = Math.min(.05, (now - last) / 1000); last = now;
    const dt = paused ? 0 : real; t += dt * (still ? .35 : 1);
    const c = world.camera;
    if (started && !open && dt) {
      if (shoot) { shootingTick(dt); if (shoot) { if (keys.has('arrowleft')) me.yaw += dt * .5; if (keys.has('arrowright')) me.yaw -= dt * .5; if (keys.has('arrowup')) me.pitch += dt * .4; if (keys.has('arrowdown')) me.pitch -= dt * .4; } }
      else if (!ride) move(dt);
    }
    let fov = 70;
    if (!started) { const a = t * .06; c.position.set(Math.sin(a) * 34, 15, Math.cos(a) * 34); c.lookAt(0, 4, 0); }
    else if (ride) { const r = world.ride(ride); c.position.set(r.x, r.y, r.z); c.rotation.set(r.pitch + me.pitch, r.yaw + me.yaw, ride === 'karussell' && !still ? .12 : 0, 'YXZ'); fov = ride === 'karussell' ? 86 : 74; }
    else if (!window.freeCam) {
      stride += me.moving ? dt * 9 : 0;
      const bob = me.moving && !still ? Math.sin(stride) * .045 : 0;
      if (me.moving && Math.floor(stride / Math.PI) !== Math.floor((stride - dt * 9) / Math.PI)) sound.play('step');
      c.position.set(me.x, shoot ? world.shooting.counter.y : 1.75 + bob, me.z); c.rotation.set(me.pitch, me.yaw, 0, 'YXZ'); if (shoot) fov = small ? 62 : 52;
    }
    if (Math.abs(c.fov - fov) > .1) { c.fov += (fov - c.fov) * Math.min(1, real * 4); c.updateProjectionMatrix(); }
    near = null; let best = 6;
    for (const p of PLACES) { const s = p.id === 'karussell' ? { x: 0, z: 0 } : world.spots[p.id], d = Math.hypot(me.x - s.x, me.z - s.z) - (p.id === 'karussell' ? 5 : 0); if (d < best) { best = d; near = p; } }
    const b = $('#act'); b.hidden = !(started && near && !open && !ride && !shoot);
    if (near) { const label = `${near.name} – öffnen${small ? '' : ' (E)'}`; if (b.textContent !== label) b.textContent = label; }
    dia.update(dt, { watch: hudItems.watch && !ride, ticket: hudItems.ticket, rifle: !!shoot });
    world.update(t, dt, started && !ride && !shoot ? me : { x: me.x, z: me.z, moving: false, hit: me.hit });
    sound.update(dt, c, world.wind.length(), world.rain);
    world.render();
  });
}

// ---------- Start ----------
$('#start').onclick = () => {
  remember = $('#keep').checked || remember; save();
  started = true; $('#intro').hidden = true; $('#hud').hidden = false;
  turnSound($('#withSound').checked); modeUI();
  if (!world) openMap();
};
function turnSound(on) {
  const ids = [...STALLS];
  sound.set(on, world ? ids.map(s => world.spots[s.id]) : [], ids.map(s => s.prop));
  $('#snd').setAttribute('aria-pressed', on);
}
$('#act').onclick = act; $('#map').onclick = openMap; $('#info').onclick = openInfo;
$('#snd').onclick = () => turnSound(!sound.on);
$('#pause').onclick = () => setPaused(!paused);
$('#watch').onclick = () => toggleItem('watch'); $('#ticket').onclick = () => toggleItem('ticket');
$('#immersive').onclick = () => setImmersive(true); $('#exitImmersive').onclick = () => setImmersive(false);
$('#impressum').onclick = legal.impressum; $('#datenschutz').onclick = legal.datenschutz; $('#lizenz').onclick = legal.lizenz;
$('#keep').checked = remember;
window.kirmes = { travel: id => travel(id), open: openPlace, me, ride: startRide, shoot: startShooting, fire, item: toggleItem, get world() { return world; } };
boot();
