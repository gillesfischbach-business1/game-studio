// Schützenbude: Luftgewehr auf Blechenten, Holzscheiben, Ballons und Stofftiere.
// Ballistik: Schwerkraft, Luftwiderstand, Wind, Kaliber, Durchschlag. Dazu Rückstoss und Trefferzeit.
import * as THREE from 'three/webgpu';

export const CALIBERS = {
  '4.5': { name: '4,5-mm-Diabolo', v: 62, mass: .53, drag: .011, r: .025, power: 1, kick: .035, color: 0xd8dde6 },
  '6': { name: '6-mm-Korkkugel', v: 34, mass: .9, drag: .03, r: .05, power: 1.6, kick: .055, color: 0xc89b62 },
};
const MATERIAL = { papier: { resist: .15, label: 'Ballon' }, holz: { resist: 1.2, label: 'Holzscheibe' }, blech: { resist: .7, label: 'Blechente' }, stoff: { resist: .5, label: 'Stofftier' } };

export function createShooting(scene, tex) {
  const root = new THREE.Group(); root.position.set(-7, 0, -33); scene.add(root);
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .7, ...o });
  const box = (w, h, d, m, x, y, z, p = root) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; p.add(b); return b; };
  const wood = std(0xffffff, { map: tex.wood.map, normalMap: tex.wood.normalMap, roughnessMap: tex.wood.roughnessMap, roughness: 1 });
  const cloth = std(0xb02a3c, { normalMap: tex.cloth.normalMap, roughnessMap: tex.cloth.roughnessMap, roughness: 1, side: THREE.DoubleSide });
  box(8, 4.6, .25, wood, 0, 2.3, -4.2);
  for (const x of [-4, 4]) { box(.25, 4.6, 6, wood, x, 2.3, -1.2); box(.2, 4.6, .2, wood, x, 2.3, 1.9); }
  box(8.6, .2, 6.8, cloth, 0, 4.75, -1.1).rotation.x = .08;
  box(8.2, 1.05, .6, wood, 0, .53, 1.9); box(8.3, .1, .8, std(0x3a1d10, { roughness: .3 }), 0, 1.1, 1.9);
  const lamp = new THREE.PointLight(0xffd9a0, 30, 11, 1.6); lamp.position.set(0, 4, -1.5); root.add(lamp);
  const sign = document.createElement('canvas'); sign.width = 1024; sign.height = 200;
  const s = sign.getContext('2d'); s.fillStyle = '#20060c'; s.fillRect(0, 0, 1024, 200); s.strokeStyle = '#ffc44d'; s.lineWidth = 14; s.strokeRect(10, 10, 1004, 180);
  s.fillStyle = '#fff3d6'; s.font = '800 104px Georgia, serif'; s.textAlign = 'center'; s.fillText('Schützenbude', 512, 136);
  const st = new THREE.CanvasTexture(sign); st.colorSpace = THREE.SRGBColorSpace;
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 1.45), new THREE.MeshBasicMaterial({ map: st })); sm.position.set(0, 5.5, 2.3); root.add(sm);

  // ---------- Ziele ----------
  const targets = [];
  function addTarget(kind, obj, radius, hp, extra = {}) { root.add(obj); const t = { kind, obj, radius, hp, max: hp, down: false, fall: 0, home: obj.position.clone(), first: 0, ...extra }; targets.push(t); return t; }
  const tin = std(0xf2b134, { metalness: .85, roughness: .35, roughnessMap: tex.metal.roughnessMap, normalMap: tex.metal.normalMap });
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(.22, 16, 10), tin); body.scale.set(1.35, .9, .35); body.position.y = .22; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 10), tin); head.position.set(.24, .48, 0); head.scale.z = .5; g.add(head);
    box(.14, .06, .05, std(0xd9531e), .4, .46, 0, g);
    g.position.set(-3 + i * 1.5, 2.05, -3.2);
    addTarget('blech', g, .28, .8, { moving: true, offset: i });
  }
  box(7.6, .1, .5, wood, 0, 2, -3.2);
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .1, 24), wood); disc.rotation.x = Math.PI / 2; disc.position.y = .32; g.add(disc);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.18, .035, 8, 24), std(0xc22f2f)); ring.position.set(0, .32, .07); g.add(ring);
    g.position.set(-2.4 + i * 1.6, 1.25, -2.4);
    addTarget('holz', g, .3, 1.3);
  }
  box(6.6, .1, .45, wood, 0, 1.2, -2.4);
  const balloonCols = [0xff4f6d, 0x49c6ff, 0x7dff8a, 0xffd23d, 0xc77dff];
  for (let i = 0; i < 7; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(.2, 18, 14), std(balloonCols[i % 5], { roughness: .18 })); b.scale.y = 1.18;
    b.position.set(-3 + i, 3.35, -3.6);
    addTarget('papier', b, .2, .2, { balloon: true, offset: i });
  }
  // Stofftiere als Gliederpuppen (Verlet): fallen bei Treffern realistisch vom Brett
  const dolls = [];
  [-3.4, 3.4].forEach((x, n) => {
    const col = std(n ? 0x8a5a33 : 0xd9a0c0, { roughness: 1 });
    const P = [[0, .62], [0, .36], [-.22, .42], [.22, .42], [-.13, .06], [.13, .06]].map(([a, b]) => new THREE.Vector3(x + a, 2.45 + b, -3.9));
    const L = [[0, 1], [1, 2], [1, 3], [1, 4], [1, 5], [0, 2], [0, 3], [2, 3], [4, 5]];
    const parts = P.map((p, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(i === 0 ? .17 : i === 1 ? .2 : .1, 14, 10), col); m.position.copy(p); m.castShadow = true; root.add(m); return m; });
    for (const e of [-.11, .11]) { const ear = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), col); ear.position.set(e, .13, 0); parts[0].add(ear); const eye = new THREE.Mesh(new THREE.SphereGeometry(.022, 8, 6), std(0x111111)); eye.position.set(e * .55, .03, .16); parts[0].add(eye); }
    const doll = { P, prev: P.map(p => p.clone()), home: P.map(p => p.clone()), L, len: L.map(([a, b]) => P[a].distanceTo(P[b])), parts, free: false };
    box(.9, .1, .5, wood, x, 2.42, -3.9);
    dolls.push(doll);
    addTarget('stoff', new THREE.Object3D(), .34, .8, { doll, pos: P[1] });
  });

  // ---------- Geschosse ----------
  const pellets = [], wind = new THREE.Vector3(), tmp = new THREE.Vector3(), local = new THREE.Vector3();
  const pg = new THREE.SphereGeometry(1, 8, 6);
  const stats = { shots: 0, hits: 0, score: 0, ttk: null, best: null, last: '' };
  let clock = 0;

  return {
    root, targets, stats, pellets,
    counter: new THREE.Vector3(-7, 1.72, -29.9),
    reset() {
      for (const t of targets) { t.hp = t.max; t.down = false; t.fall = 0; t.first = 0; t.obj.visible = true; t.obj.position.copy(t.home); t.obj.rotation.set(0, 0, 0); }
      for (const d of dolls) { d.free = false; d.P.forEach((p, i) => { p.copy(d.home[i]); d.prev[i].copy(p); }); }
      pellets.splice(0).forEach(p => root.remove(p.mesh));
      Object.assign(stats, { shots: 0, hits: 0, score: 0, ttk: null, last: '' });
    },
    fire(origin, dir, caliber) {
      const c = CALIBERS[caliber];
      const mesh = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ color: new THREE.Color(c.color).multiplyScalar(2) })); mesh.scale.setScalar(c.r);
      mesh.position.copy(origin).sub(root.position); root.add(mesh);
      pellets.push({ mesh, c, vel: dir.clone().multiplyScalar(c.v), power: c.power, age: 0, born: clock, hit: new Set() });
      stats.shots++;
    },
    update(dt, windVec, onHit) {
      clock += dt; wind.copy(windVec);
      for (const t of targets) {
        if (t.moving && !t.down) t.obj.position.x = ((t.offset * 1.5 + clock * .7) % 7.4) - 3.7;
        if (t.balloon && !t.down) { t.obj.position.x = t.home.x + Math.sin(clock * 1.3 + t.offset) * .12 + wind.x * .08; t.obj.position.y = t.home.y + Math.sin(clock * 2 + t.offset * 2) * .06; }
        if (t.down && !t.balloon && !t.doll) { t.fall = Math.min(1, t.fall + dt * 3); t.obj.rotation.x = -t.fall * 1.5; }
      }
      for (const d of dolls) {
        if (!d.free) continue;
        d.P.forEach((p, i) => {
          tmp.copy(p); p.addScaledVector(local.copy(p).sub(d.prev[i]), .99); p.y -= 9.81 * dt * dt; d.prev[i].copy(tmp);
          if (p.y < .12) { p.y = .12; d.prev[i].lerp(p, .5); }
          if (p.z < -4) p.z = -4;
        });
        for (let it = 0; it < 5; it++) d.L.forEach(([a, b], k) => { local.copy(d.P[b]).sub(d.P[a]); const l = local.length() || 1e-4; local.multiplyScalar((l - d.len[k]) / l * .5); d.P[a].add(local); d.P[b].sub(local); });
      }
      for (const d of dolls) d.parts.forEach((m, i) => m.position.copy(d.P[i]));
      for (let i = pellets.length - 1; i >= 0; i--) {
        const p = pellets[i]; p.age += dt;
        let gone = p.age > 2;
        const steps = 8, h = dt / steps;
        for (let k = 0; k < steps && !gone; k++) {
          // Luftwiderstand wirkt relativ zur bewegten Luft, so entsteht Winddrift
          tmp.copy(p.vel).sub(wind);
          p.vel.addScaledVector(tmp, -p.c.drag * tmp.length() * h); p.vel.y -= 9.81 * h;
          p.mesh.position.addScaledVector(p.vel, h);
          const pos = p.mesh.position;
          for (const t of targets) {
            if (t.down || p.hit.has(t)) continue;
            const centre = t.doll ? local.copy(t.pos) : local.copy(t.obj.position).setY(t.obj.position.y + (t.balloon ? 0 : t.kind === 'blech' ? .26 : .32));
            if (centre.distanceTo(pos) > t.radius + p.c.r) continue;
            p.hit.add(t); stats.hits++; t.first ||= p.born;
            const mat = MATERIAL[t.kind];
            t.hp -= p.power * p.vel.length() / p.c.v;
            const through = p.power > mat.resist;
            if (t.hp <= 0) {
              t.down = true; t.ttk = clock - t.first; stats.ttk = t.ttk; stats.score += { papier: 10, blech: 25, holz: 50, stoff: 100 }[t.kind];
              if (t.balloon) t.obj.visible = false;
              if (t.doll) { t.doll.free = true; t.doll.P.forEach((q, j) => t.doll.prev[j].copy(q).addScaledVector(p.vel, -.0016 * (j === 0 ? 1.6 : 1))); }
            }
            stats.last = `${mat.label}: ${t.down ? 'gefallen' : 'getroffen'}${through ? ', durchschlagen' : ', Geschoss bleibt stecken'}`;
            onHit?.(t);
            if (through) { p.power -= mat.resist; p.vel.multiplyScalar(.7); } else { gone = true; break; }
          }
          if (pos.z < -4.05 || pos.y < .03 || Math.abs(pos.x) > 4) gone = true;
        }
        if (gone) { root.remove(p.mesh); pellets.splice(i, 1); }
      }
    },
  };
}
