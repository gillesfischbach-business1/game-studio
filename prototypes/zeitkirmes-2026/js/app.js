// Spiellogik: Bewegung, Stände, Panels, Jahresbilanz, Speichern (nur im Browser).
import { STALLS, QUIET, STAND } from './content.js';
import { createWorld } from './scene.js';
import { sound } from './sound.js';

const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k in e ? (e[k] = v) : e.setAttribute(k, v);
  e.append(...kids.filter(k => k != null && k !== false)); return e;
};
const KEY = 'zeitkirmes2026';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const state = window.claude?.hot?.data?.state ?? load();
state.answers ??= {}; state.lights ??= false;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };
window.claude?.hot?.snapshot(() => ({ state }));

const PLACES = [...STALLS, QUIET, { id: 'rad', name: 'Riesenrad: Mein 2026', topic: 'Jahresbilanz' }];
const answered = () => STALLS.filter(s => state.answers[s.id]?.view != null).length;
const hud = () => { $('#count').textContent = `${answered()} / ${STALLS.length}`; };

// ---------- Welt ----------
const q = new URLSearchParams(location.search);
const small = matchMedia('(pointer: coarse)').matches;
let world;
try { world = await createWorld($('#view'), { low: small || q.has('low'), forceWebGL: q.has('webgl') }); }
catch (e) { $('#loading').textContent = '3D konnte nicht starten. Du kannst alle Stände trotzdem über die Liste besuchen.'; console.error(e); }

const me = { x: 0, z: 24, yaw: 0, pitch: 0.06 };
const keys = new Set(), stick = { x: 0, y: 0 };
let goal = null, near = null, open = false, started = false;
$('#mode').textContent = world ? (world.webgpu ? 'WebGPU' : 'WebGL') : 'ohne 3D';

// ---------- Panels ----------
const dlg = $('#panel'), body = $('#panelBody');
function show(title, sub, nodes) {
  open = true; keys.clear(); stick.x = stick.y = 0;
  $('#panelTitle').textContent = title; $('#panelSub').textContent = sub;
  body.replaceChildren(...nodes); dlg.hidden = false; body.scrollTop = 0; $('#panelTitle').focus();
}
function close() { open = false; dlg.hidden = true; sound.quiet(false); hud(); }
$('#close').onclick = close;

const link = ([label, url]) => el('a', { href: url, target: '_blank', rel: 'noopener noreferrer', textContent: label });
const sources = list => el('details', {}, el('summary', { textContent: `Quellen (${list.length})` }), el('ul', {}, ...list.map(s => el('li', {}, link(s)))));
const fmt = v => String(v).replace('.', ',');

function openStall(def) {
  const a = state.answers[def.id] ??= {};
  const g = def.guess;
  const facts = el('section', {}, el('h3', { textContent: 'Was passiert ist' }), el('ul', {}, ...def.facts.map(f => el('li', { textContent: f }))), sources(def.sources));
  const result = el('p', { className: 'result', role: 'status' });
  const opinion = opinionBlock(def, a);
  const reveal = () => {
    const hit = Math.abs(a.guess - g.value) <= g.tol + 1e-9;
    result.textContent = `${hit ? 'Treffer!' : 'Knapp daneben oder ganz woanders.'} Dein Tipp: ${fmt(a.guess)}${g.unit} – richtig ist ${fmt(g.value)}${g.unit}.`;
    facts.hidden = opinion.hidden = false; return hit;
  };
  const out = el('output', { textContent: fmt(a.guess ?? g.min) + g.unit });
  const range = el('input', { type: 'range', min: g.min, max: g.max, step: g.step, value: a.guess ?? g.min, 'aria-label': g.q });
  range.oninput = () => { out.textContent = fmt(+range.value) + g.unit; };
  const btn = el('button', { className: 'primary', textContent: 'Tipp abgeben' });
  btn.onclick = () => { a.guess = +range.value; save(); range.disabled = btn.disabled = true; sound.ding(reveal()); };
  facts.hidden = opinion.hidden = true;
  if (a.guess != null) { range.disabled = btn.disabled = true; reveal(); }
  show(def.name, def.topic, [el('section', {}, el('h3', { textContent: 'Schätz mal' }), el('p', { textContent: g.q }), range, el('p', { className: 'big' }, out), btn, result), facts, opinion]);
}

function opinionBlock(def, a) {
  const box = el('section', {}, el('h3', { textContent: 'Verschiedene Sichtweisen' }), el('p', { textContent: def.ask }));
  const set = el('div', { className: 'views', role: 'radiogroup', 'aria-label': def.ask });
  const all = [...def.views, ['Weiss noch nicht', 'Ich möchte erst mehr erfahren oder sehe es anders.']];
  all.forEach(([name, text], i) => {
    const r = el('input', { type: 'radio', name: 'view', value: i, checked: a.view === i });
    r.onchange = () => { a.view = i; save(); hud(); note.textContent = 'Gespeichert – nur auf diesem Gerät.'; };
    set.append(el('label', {}, r, el('span', {}, el('b', { textContent: name }), el('small', { textContent: text }))));
  });
  const w = el('input', { type: 'range', min: 1, max: 5, step: 1, value: a.weight ?? 3, id: 'weight' });
  w.oninput = () => { a.weight = +w.value; save(); };
  const note = el('p', { className: 'result', role: 'status' });
  box.append(set, el('label', { htmlFor: 'weight', textContent: 'Wie wichtig ist dir das Thema? (1 = wenig, 5 = sehr)' }), w, note);
  return box;
}

function openQuiet() {
  sound.quiet(true);
  const btn = el('button', { className: 'primary', textContent: state.lights ? '🕯 Dein Licht brennt' : '🕯 Ein Licht anzünden', disabled: state.lights });
  btn.onclick = () => { state.lights = true; save(); btn.disabled = true; btn.textContent = '🕯 Dein Licht brennt'; };
  show(QUIET.name, QUIET.topic, [el('p', { textContent: QUIET.intro }),
    ...QUIET.entries.map(([h, t, s]) => el('section', {}, el('h3', { textContent: h }), el('p', { textContent: t }), el('p', {}, link(s)))), btn]);
}

function summaryText() {
  const rows = STALLS.filter(s => state.answers[s.id]?.view != null).map(s => {
    const a = state.answers[s.id], v = s.views[a.view]?.[0] ?? 'Weiss noch nicht';
    return `${s.topic}: ${v} (Wichtigkeit ${a.weight ?? 3}/5)`;
  });
  return `Mein 2026 auf der Zeitkirmes\n\n${rows.join('\n')}`;
}
function openWheel() {
  const done = STALLS.filter(s => state.answers[s.id]?.view != null)
    .sort((x, y) => (state.answers[y.id].weight ?? 3) - (state.answers[x.id].weight ?? 3));
  const hits = STALLS.filter(s => state.answers[s.id]?.guess != null && Math.abs(state.answers[s.id].guess - s.guess.value) <= s.guess.tol + 1e-9).length;
  const nodes = [el('p', { textContent: done.length ? `Du hast dir zu ${done.length} von ${STALLS.length} Themen eine Haltung notiert und ${hits} Mal richtig geschätzt. Oben steht, was dir am wichtigsten ist.` : 'Dein Rückblick ist noch leer. Besuch ein paar Stände und komm dann wieder.' })];
  for (const s of done) {
    const a = state.answers[s.id];
    nodes.push(el('section', {}, el('h3', { textContent: s.topic }), el('p', { textContent: `${s.views[a.view]?.[0] ?? 'Weiss noch nicht'} · ${'★'.repeat(a.weight ?? 3)}${'☆'.repeat(5 - (a.weight ?? 3))}` })));
  }
  if (done.length) {
    const t = el('textarea', { readOnly: true, rows: 8, value: summaryText(), 'aria-label': 'Deine Bilanz als Text' });
    const c = el('button', { className: 'primary', textContent: 'Bilanz kopieren' });
    c.onclick = async () => { try { await navigator.clipboard.writeText(t.value); c.textContent = 'Kopiert'; } catch { t.select(); c.textContent = 'Markiert – bitte selbst kopieren'; } };
    nodes.push(el('h3', { textContent: 'Frag dich selbst' }), el('p', { textContent: 'Welches Thema hat dich überrascht? Wo würdest du heute anders antworten als vor dem Lesen?' }), t, c);
  }
  show('Mein 2026', 'Deine persönliche Jahresbilanz', nodes);
}

const openPlace = id => id === 'rad' ? openWheel() : id === QUIET.id ? openQuiet() : openStall(STALLS.find(s => s.id === id));

function openMap() {
  show('Festplan', 'Direkt zu einem Stand', PLACES.map(p => {
    const b = el('button', { className: 'place' }, el('b', { textContent: p.name }), el('small', { textContent: p.topic + (state.answers[p.id]?.view != null ? ' · ✓ besucht' : '') }));
    b.onclick = () => { close(); world ? travel(p.id) : openPlace(p.id); }; return b;
  }));
}
function openInfo() {
  const reset = el('button', { textContent: 'Meine Antworten löschen' });
  let armed = false;
  reset.onclick = () => { if (!armed) { armed = true; reset.textContent = 'Wirklich löschen? Nochmals klicken'; return; } state.answers = {}; state.lights = false; save(); hud(); reset.textContent = 'Gelöscht'; };
  show('Über das Spiel', `Faktenstand: ${STAND}`, [
    el('p', { textContent: 'Die Zeitkirmes blickt auf 2026 zurück. Sie will dir keine Meinung vorgeben. Die Sichtweisen sind vereinfacht und nicht vollständig; die Auswahl der Themen ist eine redaktionelle Entscheidung.' }),
    el('p', { textContent: 'Texte und Spielkonzept wurden mit Unterstützung von KI erstellt. Prüfe wichtige Fakten an den verlinkten Quellen; Zahlen können sich noch ändern.' }),
    el('h3', { textContent: 'Datenschutz' }),
    el('p', { textContent: 'Keine Konten, keine Werbung, kein Tracking durch das Spiel. Deine Antworten bleiben im Speicher deines Browsers. Die 3D-Bibliothek wird von cdn.jsdelivr.net geladen; die Plattform, auf der das Spiel läuft, hat eigene Datenschutzregeln.' }),
    el('h3', { textContent: 'Lizenzen' }),
    el('p', { textContent: '© 2026, alle Rechte vorbehalten. Enthält three.js (MIT-Lizenz, © three.js authors). Grafik und Klang werden vom Spiel selbst erzeugt.' }),
    reset]);
}

// ---------- Bewegung ----------
function travel(id) {
  const s = world.spots[id];
  goal = { id, x: s.x, z: s.z, yaw: Math.atan2(-(s.bx - s.x), -(s.bz - s.z)), pitch: id === 'rad' ? 0.55 : 0.1, fx: me.x, fz: me.z, fyaw: me.yaw, fp: me.pitch, t: 0 };
}
const act = () => { if (!open && near) openPlace(near.id); };
addEventListener('keydown', e => {
  if (!started) return;
  if (e.key === 'Escape') { open ? close() : openMap(); return; }
  if (open) return;
  if ((e.key === 'e' || e.key === 'Enter') && e.target === document.body) act();
  if (e.key === 'm') openMap();
  keys.add(e.key.toLowerCase()); if (e.key.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
const view = $('#view'); let drag = null;
view.addEventListener('pointerdown', e => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; view.setPointerCapture(e.pointerId); });
view.addEventListener('pointermove', e => {
  if (drag?.id !== e.pointerId) return;
  me.yaw += (e.clientX - drag.x) * 0.004; me.pitch = Math.max(-0.5, Math.min(0.9, me.pitch + (e.clientY - drag.y) * 0.003));
  drag.x = e.clientX; drag.y = e.clientY; goal = null;
});
view.addEventListener('pointerup', () => drag = null); view.addEventListener('pointercancel', () => drag = null);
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
  if (goal) {
    goal.t = Math.min(1, goal.t + dt / 1.8);
    const k = goal.t * goal.t * (3 - 2 * goal.t);
    const dyaw = Math.atan2(Math.sin(goal.yaw - goal.fyaw), Math.cos(goal.yaw - goal.fyaw));
    me.x = goal.fx + (goal.x - goal.fx) * k; me.z = goal.fz + (goal.z - goal.fz) * k;
    me.yaw = goal.fyaw + dyaw * k; me.pitch = goal.fp + (goal.pitch - goal.fp) * k;
    if (goal.t === 1) goal = null;
    return;
  }
  const has = (...k) => k.some(x => keys.has(x));
  if (has('arrowleft')) me.yaw += dt * 1.9;
  if (has('arrowright')) me.yaw -= dt * 1.9;
  const f = (has('w', 'arrowup') ? 1 : 0) - (has('s', 'arrowdown') ? 1 : 0) - stick.y;
  const s = (has('d') ? 1 : 0) - (has('a') ? 1 : 0) + stick.x;
  if (!f && !s) return;
  const v = 7 * dt / Math.max(1, Math.hypot(f, s));
  me.x += (-Math.sin(me.yaw) * f + Math.cos(me.yaw) * s) * v;
  me.z += (-Math.cos(me.yaw) * f - Math.sin(me.yaw) * s) * v;
  const d = Math.hypot(me.x, me.z);
  if (d < 7) { me.x *= 7 / d; me.z *= 7 / d; }          // Karussell
  if (d > 42) { me.x *= 42 / d; me.z *= 42 / d; }        // Rand
  for (const def of [...STALLS, QUIET]) {                // nicht durch Buden laufen
    const p = world.spots[def.id], dx = me.x - p.bx, dz = me.z - p.bz, l = Math.hypot(dx, dz);
    if (l < 4.6) { me.x = p.bx + dx / l * 4.6; me.z = p.bz + dz / l * 4.6; }
  }
}

// ---------- Schleife ----------
if (world) {
  let last = performance.now(), t = 0;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  world.renderer.setAnimationLoop(now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += still ? dt * 0.35 : dt;
    if (started && !open) move(dt);
    const c = world.camera;
    if (!started) { const a = t * 0.06; c.position.set(Math.sin(a) * 34, 15, Math.cos(a) * 34); c.lookAt(0, 4, 0); }
    else if (!window.freeCam) { c.position.set(me.x, 2.3, me.z); c.rotation.set(me.pitch, me.yaw, 0, 'YXZ'); }
    near = null; let best = 6;
    for (const p of PLACES) { const s = world.spots[p.id], d = Math.hypot(me.x - s.x, me.z - s.z); if (d < best) { best = d; near = p; } }
    const b = $('#act'); b.hidden = !(started && near && !open);
    if (near) b.textContent = `${near.name} – öffnen${small ? '' : ' (E)'}`;
    world.update(t); world.render();
  });
}
$('#loading').hidden = !!world;
$('#start').disabled = false;
$('#start').onclick = () => {
  started = true; $('#intro').hidden = true; $('#hud').hidden = false; pad.hidden = !(small && world);
  sound.set($('#withSound').checked); $('#snd').setAttribute('aria-pressed', sound.on); hud();
  if (!world) openMap();
};
$('#act').onclick = act;
$('#map').onclick = openMap;
$('#info').onclick = openInfo;
$('#snd').onclick = () => { sound.set(!sound.on); $('#snd').setAttribute('aria-pressed', sound.on); };
window.kirmes = { travel: id => travel(id), open: openPlace, me };
