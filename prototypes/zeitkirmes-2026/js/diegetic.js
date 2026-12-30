// Diegetische Anzeigen: alles, was man wissen muss, ist ein Gegenstand in der Spielwelt.
import * as THREE from 'three/webgpu';

function card(w, h, pw, ph) {
  const c = document.createElement('canvas'); c.width = pw; c.height = ph;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  return { mesh, g: c.getContext('2d'), c, redraw: () => tex.needsUpdate = true };
}
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .6, ...o });

export function createDiegetic(world, CAL) {
  const { camera, scene, tex } = world;
  const portrait = () => camera.aspect < 1;

  // Armbanduhr am linken Unterarm
  const watch = new THREE.Group();
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(.045, .06, .5, 14), std(0x2e4a7d)); arm.rotation.z = Math.PI / 2; arm.position.x = -.22; watch.add(arm);
  const skin = new THREE.Mesh(new THREE.SphereGeometry(.05, 14, 10), std(0xd9a066)); skin.position.x = .1; skin.scale.x = 1.5; watch.add(skin);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(.053, .053, .045, 16), std(0x1a1210)); band.rotation.z = Math.PI / 2; watch.add(band);
  const face = card(.15, .15, 256, 256); face.mesh.position.z = .065; watch.add(face.mesh);

  // Stempelkarte: welche Stände sind besucht?
  const ticket = card(.46, .6, 512, 668);

  // Luftgewehr mit durchsichtigem Magazin
  const rifle = new THREE.Group();
  const wood = std(0xbf9a7a, { map: tex.wood.map, roughness: .5 }), steel = std(0x3a3f49, { metalness: .9, roughness: .3 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); rifle.add(m); return m; };
  add(new THREE.CylinderGeometry(.014, .014, .62, 12), steel, 0, .012, -.38).rotation.x = Math.PI / 2;
  add(new THREE.BoxGeometry(.05, .06, .3), steel, 0, -.012, -.02);
  add(new THREE.BoxGeometry(.055, .1, .28), wood, 0, -.05, .25).rotation.x = .18;
  add(new THREE.BoxGeometry(.045, .045, .34), wood, 0, -.03, -.25);
  add(new THREE.TorusGeometry(.016, .004, 8, 16), steel, 0, .045, -.62);
  add(new THREE.BoxGeometry(.006, .03, .006), steel, -.012, .035, .08); add(new THREE.BoxGeometry(.006, .03, .006), steel, .012, .035, .08);
  add(new THREE.BoxGeometry(.04, .09, .07), new THREE.MeshStandardMaterial({ color: 0x9fd8ff, transparent: true, opacity: .28, roughness: .1 }), 0, -.085, .02);
  const rounds = [...Array(6)].map((_, i) => add(new THREE.SphereGeometry(.011, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd27a }), 0, -.12 + i * .0145, .02));

  // Kreidetafel in der Schützenbude
  const board = card(1.7, 1.25, 512, 376); board.mesh.position.set(-10.2, 2.7, -32.8); board.mesh.rotation.y = .42; scene.add(board.mesh);

  watch.visible = ticket.mesh.visible = rifle.visible = false;
  camera.add(watch, ticket.mesh, rifle);

  let inspect = 0, kick = 0;
  return {
    watch, ticket: ticket.mesh, rifle,
    drawTicket(stalls, visited, prizes) {
      const g = ticket.g; g.fillStyle = '#f3e3bd'; g.fillRect(0, 0, 512, 668); g.strokeStyle = '#8a2432'; g.lineWidth = 10; g.strokeRect(14, 14, 484, 640);
      g.fillStyle = '#8a2432'; g.textAlign = 'center'; g.font = '800 46px Georgia, serif'; g.fillText('Stempelkarte', 256, 76);
      g.textAlign = 'left'; g.font = '600 29px system-ui';
      stalls.forEach((s, i) => { const y = 132 + i * 44, done = visited(s.id); g.fillStyle = '#3a2418'; g.fillText(s.topic, 96, y); g.strokeStyle = '#8a2432'; g.lineWidth = 3; g.beginPath(); g.arc(58, y - 10, 16, 0, 7); g.stroke(); if (done) { g.fillStyle = '#c0392b'; g.beginPath(); g.arc(58, y - 10, 13, 0, 7); g.fill(); } });
      g.fillStyle = '#3a2418'; g.font = '700 27px system-ui'; g.fillText(`Gewonnene Preise: ${prizes}`, 40, 634);
      ticket.redraw();
    },
    drawBoard(stats, mode, ammo, cal, lives) {
      const g = board.g; g.fillStyle = '#1d2a24'; g.fillRect(0, 0, 512, 376); g.strokeStyle = '#8a5a30'; g.lineWidth = 16; g.strokeRect(8, 8, 496, 360);
      g.fillStyle = '#eef3ea'; g.font = '600 32px system-ui'; g.textAlign = 'left';
      [`Punkte: ${stats.score}`, `Schüsse: ${stats.shots}  Treffer: ${stats.hits}`, `Zeit bis zum Fall: ${stats.ttk == null ? '–' : stats.ttk.toFixed(2).replace('.', ',') + ' s'}`,
        CAL[cal].name, mode === 'leben' ? `Ein-Leben: noch ${lives} Fehlschüsse` : `Magazin: ${ammo} von 6`, stats.last].forEach((t, i) => g.fillText(t, 34, 62 + i * 54, 450));
      board.redraw();
    },
    magazine(n) { rounds.forEach((r, i) => r.visible = i < n); },
    check() { inspect = 1.8; },
    recoil(k) { kick = Math.min(.12, kick + k); },
    update(dt, show) {
      const now = new Date();
      if (show.watch) {
        const g = face.g; g.fillStyle = '#f6f1e4'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.lineWidth = 8; g.strokeStyle = '#b58a35'; g.stroke();
        for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.fillStyle = '#222'; g.beginPath(); g.arc(128 + Math.sin(a) * 100, 128 - Math.cos(a) * 100, 5, 0, 7); g.fill(); }
        const hand = (a, l, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.sin(a) * l, 128 - Math.cos(a) * l); g.stroke(); };
        const s = now.getSeconds(), m = now.getMinutes(), h = now.getHours() % 12;
        hand((h + m / 60) / 12 * Math.PI * 2, 56, 10, '#222'); hand(m / 60 * Math.PI * 2, 86, 7, '#222'); hand(s / 60 * Math.PI * 2, 94, 3, '#c0392b');
        face.redraw();
      }
      watch.visible = show.watch; ticket.mesh.visible = show.ticket; rifle.visible = show.rifle;
      const narrow = portrait();
      watch.position.set(narrow ? .02 : -.1, -.14, -.42); watch.rotation.set(-.25, .1, .12);
      ticket.mesh.position.set(narrow ? 0 : .22, -.03, narrow ? -1.05 : -.62); ticket.mesh.rotation.set(-.08, narrow ? 0 : -.18, .03);
      kick *= Math.exp(-dt * 9); inspect = Math.max(0, inspect - dt);
      const k = Math.min(1, inspect * 2.5, (1.8 - inspect) * 4) * (inspect > 0 ? 1 : 0);
      rifle.position.set((narrow ? .05 : .16) - k * .03, -.14 + k * .05 + kick * .25, -.46 + kick - k * .22);
      rifle.rotation.set(kick * 1.6, k * .9, k * -.2);
    },
  };
}
