// Besucher: echte Bewegungsaufnahmen (CMU Motion Capture), Stürze als Gliederpuppe (Verlet-Ragdoll).
// Bewusst stilisierte Gesichter: fast-echte Gesichter wirken schnell unheimlich (Uncanny Valley).
import * as THREE from 'three/webgpu';

const BONES = [ // [von, nach, Dicke, Farbe: 0 Jacke, 1 Haut, 2 Hose]
  [0, 1, .16, 0], [1, 2, .15, 0], [2, 3, .06, 1], [1, 4, .09, 0], [4, 5, .065, 0], [5, 6, .05, 1],
  [1, 7, .09, 0], [7, 8, .065, 0], [8, 9, .05, 1], [0, 10, .1, 2], [10, 11, .085, 2], [11, 12, .065, 2],
  [0, 13, .1, 2], [13, 14, .085, 2], [14, 15, .065, 2]];
const LINKS = [...BONES.map(b => [b[0], b[1]]), [4, 7], [10, 13], [4, 0], [7, 0], [2, 4], [2, 7], [1, 3], [10, 1], [13, 1]];

export async function createPeople(scene, count) {
  const mocap = await (await fetch(new URL('../assets/mocap.json', import.meta.url))).json();
  const coats = [0x8c2f39, 0x2e4a7d, 0x3d6b4f, 0x7a5c3a, 0x54407a, 0xb5803a, 0x333844, 0x9aa3ad];
  const skins = [0xf1c9a5, 0xd9a066, 0xa86b43, 0x7b4b32], pants = [0x23262f, 0x35405c, 0x4a3b30];
  const rnd = (i, k) => Math.abs(Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1;
  const mat = () => new THREE.MeshStandardMaterial({ roughness: .85 });
  const limb = new THREE.InstancedMesh(new THREE.CylinderGeometry(.85, 1, 1, 8, 1), mat(), count * BONES.length);
  const joint = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), mat(), count * BONES.length);
  const head = new THREE.InstancedMesh(new THREE.SphereGeometry(.135, 16, 12), mat(), count);
  const hair = new THREE.InstancedMesh(new THREE.SphereGeometry(.142, 16, 10, 0, Math.PI * 2, 0, Math.PI * .55), mat(), count);
  const eyes = new THREE.InstancedMesh(new THREE.SphereGeometry(.018, 8, 6), new THREE.MeshBasicMaterial({ color: 0x141014 }), count * 2);
  const umbrellas = new THREE.InstancedMesh(new THREE.ConeGeometry(.62, .28, 12, 1, true), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .5 }), count);
  const c = new THREE.Color();
  const folk = [...Array(count)].map((_, i) => {
    const walker = i % 5 !== 0;
    const clip = walker ? ['walk', 'slow', 'slow', 'brisk'][i % 4] : ['laugh', 'wave', 'drink'][(i / 5) % 3 | 0];
    const coat = coats[i % coats.length], skin = skins[(i * 3) % skins.length], pant = pants[i % 3];
    BONES.forEach((b, k) => { c.set([coat, skin, pant][b[3]]); limb.setColorAt(i * BONES.length + k, c); joint.setColorAt(i * BONES.length + k, c); });
    head.setColorAt(i, c.set(skin)); hair.setColorAt(i, c.set([0x1d130d, 0x4a2c14, 0x9a7a45, 0x8c8c8c, 0x111111][i % 5]));
    umbrellas.setColorAt(i, c.set(coats[(i + 3) % coats.length]));
    return {
      clip: mocap.clips[clip], walker, r: walker ? 9 + rnd(i, 1) * 15 : 12 + rnd(i, 1) * 11, a: rnd(i, 2) * Math.PI * 2,
      dir: i % 2 ? 1 : -1, s: .93 + rnd(i, 4) * .14, t: rnd(i, 5) * 8, x: 0, z: 0, yaw: 0, doll: null, gaze: 0,
      pts: [...Array(16)].map(() => new THREE.Vector3()),
    };
  });
  const meshes = [limb, joint, head, hair, eyes, umbrellas];
  meshes.forEach(m => { m.frustumCulled = false; m.castShadow = m !== eyes; scene.add(m); });

  const d = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
  const put = (mesh, i, pos, sx, sy, sz, quat) => {
    d.position.copy(pos); d.scale.set(sx, sy, sz); quat ? d.quaternion.copy(quat) : d.rotation.set(0, 0, 0);
    d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
  };
  const q = new THREE.Quaternion(), mid = new THREE.Vector3(), dir = new THREE.Vector3(), hp = new THREE.Vector3(), tmp = new THREE.Vector3();

  function poseFromClip(p, out) {
    const f = p.clip.frames, x = (p.t * mocap.fps) % f.length, i = x | 0, k = x - i, A = f[i], B = f[(i + 1) % f.length];
    const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw);
    for (let j = 0; j < 16; j++) {
      const lx = (A[j * 3] + (B[j * 3] - A[j * 3]) * k) * p.s, ly = (A[j * 3 + 1] + (B[j * 3 + 1] - A[j * 3 + 1]) * k) * p.s, lz = (A[j * 3 + 2] + (B[j * 3 + 2] - A[j * 3 + 2]) * k) * p.s;
      out[j].set(p.x + lx * cy + lz * sy, ly, p.z - lx * sy + lz * cy);
    }
  }
  function startFall(p, fx, fz) {
    p.doll = { age: 0, prev: p.pts.map((pt, j) => pt.clone().sub(tmp.set(fx, .2, fz).multiplyScalar(j > 0 && j < 10 ? .075 : .02))),
      len: LINKS.map(([a, b]) => p.pts[a].distanceTo(p.pts[b])) };
  }
  function simulate(p, dt) {
    const dl = p.doll; dl.age += dt;
    if (dl.age > 3.2) { // wieder aufstehen
      const target = p.standing ??= [...Array(16)].map(() => new THREE.Vector3());
      poseFromClip(p, target);
      p.pts.forEach((pt, j) => pt.lerp(target[j], Math.min(1, dt * 4)));
      if (dl.age > 4.4) p.doll = null;
      return;
    }
    p.pts.forEach((pt, j) => {
      tmp.copy(pt); pt.addScaledVector(v.copy(pt).sub(dl.prev[j]), .985); pt.y -= 9.81 * dt * dt; dl.prev[j].copy(tmp);
      if (pt.y < .06) { pt.y = .06; dl.prev[j].lerp(pt, .5); }
    });
    for (let it = 0; it < 6; it++) LINKS.forEach(([a, b], k) => {
      const A = p.pts[a], B = p.pts[b]; v.copy(B).sub(A); const l = v.length() || 1e-4;
      v.multiplyScalar((l - dl.len[k]) / l * .5); A.add(v); B.sub(v);
    });
  }

  return {
    get fallen() { return folk.filter(p => p.doll).length; },
    update(dt, { player, rain, time }) {
      folk.forEach((p, i) => {
        if (p.doll) simulate(p, dt);
        else {
          const hurry = rain > .4 ? 1.35 : 1;
          p.t += dt * hurry;
          if (p.walker) {
            p.a += p.dir * p.clip.speed * p.s * hurry * dt / p.r;
            p.x = Math.cos(p.a) * p.r; p.z = Math.sin(p.a) * p.r;
            p.yaw = Math.atan2(-Math.sin(p.a) * p.dir, Math.cos(p.a) * p.dir);
          } else {
            p.x = Math.cos(p.a) * p.r; p.z = Math.sin(p.a) * p.r;
            p.yaw = Math.atan2(-p.x, -p.z);
            if (player && Math.hypot(player.x - p.x, player.z - p.z) < 5) p.yaw = Math.atan2(player.x - p.x, player.z - p.z);
          }
          poseFromClip(p, p.pts);
          if (player?.moving && Math.hypot(player.x - p.x, player.z - p.z) < .65) { startFall(p, p.x - player.x, p.z - player.z); player.bumped?.(p); }
        }
        BONES.forEach(([a, b, th], k) => {
          const A = p.pts[a], B = p.pts[b]; dir.copy(B).sub(A); const l = dir.length() || 1e-4;
          q.setFromUnitVectors(up, dir.divideScalar(l)); mid.copy(A).add(B).multiplyScalar(.5);
          put(limb, i * BONES.length + k, mid, th * p.s, l, th * p.s, q);
          put(joint, i * BONES.length + k, B, th * .9 * p.s, th * .9 * p.s, th * .9 * p.s);
        });
        // Kopf über dem Nacken; Augen blinzeln und schauen zum Spieler
        dir.copy(p.pts[3]).sub(p.pts[2]).normalize(); hp.copy(p.pts[3]).addScaledVector(dir, .12);
        q.setFromUnitVectors(up, dir);
        put(head, i, hp, p.s, p.s * 1.12, p.s, q); put(hair, i, hp, p.s, p.s * 1.12, p.s, q);
        let want = p.yaw;
        if (player && !p.doll && Math.hypot(player.x - p.x, player.z - p.z) < 4) {
          const to = Math.atan2(player.x - p.x, player.z - p.z), diff = Math.atan2(Math.sin(to - p.yaw), Math.cos(to - p.yaw));
          want = p.yaw + Math.max(-.9, Math.min(.9, diff));
        }
        p.gaze += Math.atan2(Math.sin(want - p.yaw - p.gaze), Math.cos(want - p.yaw - p.gaze)) * Math.min(1, dt * 5);
        const g = p.yaw + p.gaze, blink = (time + p.t * 3) % 3.7 < .12 ? .15 : 1;
        for (const e of [0, 1]) {
          const side = e ? .046 : -.046;
          v.set(hp.x + Math.sin(g) * .128 + Math.cos(g) * side, hp.y + .015, hp.z + Math.cos(g) * .128 - Math.sin(g) * side);
          put(eyes, i * 2 + e, v, 1, blink, 1);
        }
        const open = rain > .25 && i % 3 === 0 && !p.doll ? 1 : 0;
        v.set(hp.x, hp.y + .42, hp.z); put(umbrellas, i, v, open, open, open);
      });
      meshes.forEach(m => m.instanceMatrix.needsUpdate = true);
    },
  };
}
