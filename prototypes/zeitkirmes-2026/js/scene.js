// 3D-Festplatz: Licht, Boden, Buden, Fahrgeschäfte, Menschenmenge, Feuerwerk.
import * as THREE from 'three/webgpu';
import { pass } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { STALLS, QUIET } from './content.js';

const R = 30; // Radius des Budenrings
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });
const glow = (hex, k = 2.2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });
const mesh = (geo, mat, x = 0, y = 0, z = 0, parent) => {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = !mat.isMeshBasicMaterial; parent?.add(m); return m;
};
const box = (w, h, d, mat, x, y, z, p) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, p);
const cyl = (r1, r2, h, mat, x, y, z, p, s = 16) => mesh(new THREE.CylinderGeometry(r1, r2, h, s), mat, x, y, z, p);

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const signTex = (title, sub, color) => canvasTex(1024, 256, (g, w, h) => {
  g.fillStyle = '#160a24'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#' + new THREE.Color(color).getHexString(); g.lineWidth = 14; g.strokeRect(12, 12, w - 24, h - 24);
  g.textAlign = 'center'; g.fillStyle = '#fff3d6';
  let size = 92; do { g.font = `800 ${size}px Georgia, serif`; size -= 4; } while (g.measureText(title).width > w - 80);
  g.fillText(title, w / 2, 130);
  g.font = '500 48px system-ui, sans-serif'; g.fillStyle = '#ffd27a'; g.fillText(sub, w / 2, 204);
});
const stripeTex = (a, b) => canvasTex(512, 64, (g, w, h) => {
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * w / 16, 0, w / 16, h); }
});

const bulbs = [];                       // [x,y,z,color] – am Ende als eine Instanz gezeichnet
function bulbString(a, b, n, sag, colors, parent) {
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = a.clone().lerp(b, t); p.y -= Math.sin(Math.PI * t) * sag;
    if (parent) p.applyMatrix4(parent.matrixWorld);
    bulbs.push([p, colors[i % colors.length]]);
  }
}

function booth(def, anim) {
  const g = new THREE.Group();
  const wood = std(0x6b4128), dark = std(0x2a1738), accent = std(def.color);
  const hex = '#' + new THREE.Color(def.color).getHexString();
  box(8, 0.3, 5, wood, 0, 0.15, -0.5, g);                         // Boden
  box(8, 4, 0.2, dark, 0, 2.3, -3, g);                            // Rückwand
  for (const x of [-3.9, 3.9]) { box(0.2, 4, 3, dark, x, 2.3, -1.6, g); cyl(0.11, 0.11, 4.4, accent, x, 2.2, 1.9, g); }
  box(6.2, 1, 0.7, wood, 0, 0.8, 1.6, g);                         // Theke
  box(6.4, 0.12, 0.9, accent, 0, 1.36, 1.6, g);
  const roof = std(0xffffff, { map: stripeTex(hex, '#f3ead8'), side: THREE.DoubleSide });
  const r = box(8.6, 0.15, 6, roof, 0, 4.7, -0.4, g); r.rotation.x = 0.12;
  const sign = mesh(new THREE.PlaneGeometry(7.6, 1.9), new THREE.MeshBasicMaterial({ map: signTex(def.name, def.topic, def.color) }), 0, 5.75, 2.55, g);
  sign.castShadow = false;
  box(7.8, 2.1, 0.12, wood, 0, 5.75, 2.45, g);
  return g;
}

const PROPS = {
  striker(g, def, anim) {                       // Thermometer + Lukas
    cyl(0.28, 0.28, 3.4, std(0xeeeeee), -2, 2.3, -1.2, g);
    mesh(new THREE.SphereGeometry(0.55, 24, 16), glow(0xff3b1f, 1.6), -2, 0.9, -1.2, g);
    const fill = cyl(0.3, 0.3, 1, glow(0xff3b1f, 1.4), -2, 1.5, -1.2, g);
    anim.push(t => { const h = 0.6 + 2.4 * Math.abs(Math.sin(t * 0.8)); fill.scale.y = h; fill.position.y = 1 + h / 2; });
    const hm = new THREE.Group(); hm.position.set(1.4, 1.6, -1); g.add(hm);
    cyl(0.07, 0.07, 1.8, std(0x8a5a30), 0, 0.9, 0, hm); box(0.9, 0.5, 0.5, std(0xff6a3d), 0, 1.8, 0, hm);
    anim.push(t => hm.rotation.z = Math.sin(t * 2) * 0.7);
  },
  mirrors(g, def, anim) {
    for (let i = -2; i <= 2; i++) {
      const m = box(1.1, 2.8, 0.08, std(0xbfe9ff, { metalness: 0.95, roughness: 0.08 }), i * 1.4, 2, -2.4 + Math.abs(i) * 0.3, g);
      m.rotation.y = -i * 0.25;
    }
    const core = mesh(new THREE.IcosahedronGeometry(0.55, 0), glow(0x4fd8ff, 1.8), 0, 2.6, -0.8, g);
    anim.push(t => { core.rotation.set(t * 0.7, t, 0); core.position.y = 2.6 + Math.sin(t * 1.5) * 0.2; });
  },
  phone(g, def, anim) {
    box(1.7, 3, 0.2, std(0x111118, { metalness: 0.5, roughness: 0.3 }), 0, 2.2, -2.2, g);
    mesh(new THREE.PlaneGeometry(1.5, 2.7), new THREE.MeshBasicMaterial({ map: canvasTex(256, 460, c => {
      c.fillStyle = '#2b1150'; c.fillRect(0, 0, 256, 460); c.font = '90px system-ui'; c.textAlign = 'center';
      ['❤', '👍', '🔔', '💬'].forEach((s, i) => { c.fillStyle = '#ffb3d9'; c.fillText(s, 128, 100 + i * 105); }); }) }), 0, 2.2, -2.08, g);
    for (let i = 0; i < 6; i++) {
      const h = mesh(new THREE.SphereGeometry(0.16, 10, 8), glow(0xff4fa3, 1.5), -2.6 + i, 2, -0.6, g);
      anim.push(t => { h.position.y = 1.2 + ((t * 0.6 + i * 0.37) % 1) * 2.8; });
    }
  },
  swing(g, def, anim) {                         // Schiffschaukel = auf und ab der Preise
    const steel = std(0xd9a441, { metalness: 0.6, roughness: 0.35 });
    for (const x of [-2.2, 2.2]) { const a = cyl(0.09, 0.09, 4, steel, x, 2.1, -1.4, g); a.rotation.z = x > 0 ? 0.18 : -0.18; }
    cyl(0.1, 0.1, 4.4, steel, 0, 4, -1.4, g).rotation.z = Math.PI / 2;
    const s = new THREE.Group(); s.position.set(0, 4, -1.4); g.add(s);
    box(0.08, 2.6, 0.08, steel, -1, -1.3, 0, s); box(0.08, 2.6, 0.08, steel, 1, -1.3, 0, s);
    box(2.8, 0.7, 1.1, std(0x1f1f27), 0, -2.8, 0, s); box(3, 0.15, 1.2, std(0xffc23d), 0, -2.4, 0, s);
    anim.push(t => s.rotation.z = Math.sin(t * 1.4) * 0.55);
  },
  cans(g) {
    const cols = [0x44e08a, 0xf3ead8, 0x3b7bd9];
    for (let row = 0; row < 4; row++) for (let i = 0; i < 4 - row; i++)
      cyl(0.3, 0.3, 0.62, std(cols[(row + i) % 3], { metalness: 0.5, roughness: 0.3 }), (i - (3 - row) / 2) * 0.7, 1.75 + row * 0.63, -2, g);
    box(3.2, 0.15, 0.9, std(0x6b4128), 0, 1.35, -2, g);
    for (let i = 0; i < 5; i++) mesh(new THREE.SphereGeometry(0.16, 12, 8), std(0xc23b3b), -2 + i * 0.4, 1.58, 1.6, g);
  },
  wheel(g, def, anim) {
    const w = new THREE.Group(); w.position.set(0, 2.5, -2.3); g.add(w);
    const cols = [0xff5c9a, 0xffd23d, 0x4fd8ff, 0x44e08a];
    for (let i = 0; i < 12; i++) mesh(new THREE.CircleGeometry(1.8, 6, i * Math.PI / 6, Math.PI / 6), std(cols[i % 4]), 0, 0, 0, w);
    for (let i = 0; i < 24; i++) mesh(new THREE.SphereGeometry(0.07, 8, 6), glow(0xfff0c0), Math.cos(i / 12 * Math.PI) * 1.9, Math.sin(i / 12 * Math.PI) * 1.9, 0.05, w);
    mesh(new THREE.ConeGeometry(0.2, 0.45, 8), std(0xffffff), 0, 4.55, -2.15, g).rotation.x = Math.PI;
    anim.push(t => w.rotation.z = t * 0.5);
  },
  banners(g, def, anim) {
    ['BILDUNG', 'WOHNEN', 'ZUKUNFT'].forEach((txt, i) => {
      const s = new THREE.Group(); s.position.set(-2.4 + i * 2.4, 1.4, -1.6); g.add(s);
      cyl(0.05, 0.05, 2, std(0x8a5a30), 0, 0.6, 0, s);
      box(1.8, 0.8, 0.06, new THREE.MeshStandardMaterial({ map: canvasTex(360, 160, c => {
        c.fillStyle = '#fff6e0'; c.fillRect(0, 0, 360, 160); c.fillStyle = '#b4400a'; c.font = '800 62px system-ui'; c.textAlign = 'center'; c.fillText(txt, 180, 102); }) }), 0, 1.8, 0, s);
      anim.push(t => s.rotation.z = Math.sin(t * 2 + i * 2) * 0.1);
    });
  },
  rockets(g, def, anim) {
    const car = new THREE.Group(); car.position.set(0, 0.3, -1.1); g.add(car);
    cyl(1.7, 1.9, 0.3, std(0x2b2f6b), 0, 0.2, 0, car, 24); cyl(0.15, 0.15, 3, std(0xc9c9d8, { metalness: 0.7, roughness: 0.3 }), 0, 1.6, 0, car);
    mesh(new THREE.SphereGeometry(0.5, 20, 14), glow(0xdfe6ff, 1.1), 0, 3.4, 0, car);
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * Math.PI * 2, rk = new THREE.Group(); car.add(rk);
      rk.position.set(Math.cos(a) * 1.3, 1.2, Math.sin(a) * 1.3);
      cyl(0.22, 0.22, 0.8, std(0xf2f2f2), 0, 0, 0, rk); mesh(new THREE.ConeGeometry(0.22, 0.4, 12), std(0xe2483d), 0, 0.6, 0, rk);
      mesh(new THREE.ConeGeometry(0.14, 0.45, 8), glow(0xffa53d), 0, -0.6, 0, rk).rotation.x = Math.PI;
      anim.push(t => rk.position.y = 1.4 + Math.sin(t * 2 + a) * 0.45);
    }
    anim.push(t => car.rotation.y = t * 0.7);
  },
  goal(g, def, anim) {
    const white = std(0xffffff);
    for (const x of [-2.4, 2.4]) cyl(0.08, 0.08, 2.6, white, x, 1.6, -2.3, g);
    cyl(0.08, 0.08, 4.8, white, 0, 2.9, -2.3, g).rotation.z = Math.PI / 2;
    for (const [x, y] of [[-1.5, 2.2], [1.5, 1.2]]) mesh(new THREE.TorusGeometry(0.45, 0.08, 8, 24), glow(0x2fd6c3, 1.2), x, y, -2.3, g);
    const ball = mesh(new THREE.IcosahedronGeometry(0.3, 1), std(0xf5f5f5, { flatShading: true }), 0, 1, -0.5, g);
    anim.push(t => { const p = (t * 0.7) % 1; ball.position.set(Math.sin(Math.floor(t * 0.7) * 2.4) * 1.5 * p, 0.7 + Math.sin(p * Math.PI) * 1.8, -0.2 - 2 * p); ball.rotation.x = -t * 5; });
    const cup = cyl(0.28, 0.12, 0.5, std(0xffd23d, { metalness: 0.9, roughness: 0.2 }), 2.4, 1.68, 1.6, g);
    anim.push(t => cup.rotation.y = t);
  },
  lux(g, def, anim) {
    const flag = new THREE.Group(); flag.position.set(0, 2.6, -2.8); g.add(flag);
    [0xef3340, 0xffffff, 0x00a3e0].forEach((c, i) => box(3.6, 0.7, 0.06, std(c), 0, 0.7 - i * 0.7, 0, flag));
    for (let i = 0; i < 5; i++) { cyl(0.22, 0.18, 0.4, std(0xe8a93a, { transparent: true, opacity: 0.85 }), -2 + i, 1.62, 1.6, g); cyl(0.23, 0.23, 0.1, std(0xfff6e0), -2 + i, 1.87, 1.6, g); }
  },
};

function ferrisWheel(anim) {
  const g = new THREE.Group(); const steel = std(0xc7ccd8, { metalness: 0.7, roughness: 0.35 });
  const H = 17, r = 14;
  for (const z of [-1.6, 1.6]) for (const x of [-6, 6]) {
    const leg = cyl(0.3, 0.4, Math.hypot(6, H), steel, x / 2, H / 2, z, g); leg.rotation.z = Math.atan2(x, H);
  }
  const wheel = new THREE.Group(); wheel.position.y = H; g.add(wheel);
  for (const z of [-1, 1]) mesh(new THREE.TorusGeometry(r, 0.18, 8, 96), steel, 0, 0, z, wheel);
  const cabins = [];
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2;
    const spoke = box(0.14, r, 0.14, steel, -Math.sin(a) * r / 2, Math.cos(a) * r / 2, 0, wheel); spoke.rotation.z = a;
    const cab = new THREE.Group(); cab.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); wheel.add(cab);
    const col = [0xff5c9a, 0xffc23d, 0x4fd8ff, 0x44e08a][i % 4];
    box(1.8, 1.3, 1.6, std(col), 0, -1.1, 0, cab); cyl(0.2, 1.3, 0.5, std(0xf3ead8), 0, -0.2, 0, cab, 8);
    box(1.4, 0.5, 1.62, glow(0xffe0a0, 1.1), 0, -0.9, 0, cab);
    cabins.push(cab);
  }
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial(), 128);
  const m = new THREE.Matrix4(), c = new THREE.Color();
  for (let i = 0; i < 128; i++) {
    const a = i / 64 * Math.PI * 2; m.setPosition(Math.cos(a) * r, Math.sin(a) * r, i < 64 ? -1.2 : 1.2);
    lamps.setMatrixAt(i, m); lamps.setColorAt(i, c.set(i % 2 ? 0xffd27a : 0xff5ca8).multiplyScalar(2.4));
  }
  wheel.add(lamps);
  anim.push(t => { wheel.rotation.z = t * 0.12; for (const cab of cabins) cab.rotation.z = -t * 0.12; });
  const sign = mesh(new THREE.PlaneGeometry(11, 2.75), new THREE.MeshBasicMaterial({ map: signTex('Riesenrad: Mein 2026', 'Deine Jahresbilanz', 0xffd27a) }), 0, 4.2, 2.4, g);
  sign.castShadow = false;
  return g;
}

function tent() {
  const g = new THREE.Group();
  const canvas = std(0xd8cfc0, { side: THREE.DoubleSide, roughness: 0.95 });
  mesh(new THREE.CylinderGeometry(4.4, 4.4, 3.2, 32, 1, true, Math.PI * 0.2, Math.PI * 1.6), canvas, 0, 1.6, 0, g);
  mesh(new THREE.ConeGeometry(4.9, 2.8, 32, 1, true), canvas, 0, 4.6, 0, g);
  cyl(1.4, 1.5, 0.5, std(0x4a3b33), 0, 0.25, 0, g, 32);
  const sign = mesh(new THREE.PlaneGeometry(5.6, 1.4), new THREE.MeshBasicMaterial({ map: signTex(QUIET.name, 'Innehalten', QUIET.color) }), 0, 3.6, 4.9, g);
  sign.castShadow = false;
  return g;
}

function crowd(anim) {
  const N = 110;
  const body = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.28, 0.75, 4, 10), std(0xffffff), N);
  const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 14, 10), std(0xffffff), N);
  const legs = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.1, 0.55, 3, 6), std(0x23262f), N * 2);
  const coats = [0x8c2f39, 0x2e4a7d, 0x3d6b4f, 0x7a5c3a, 0x54407a, 0xb5803a, 0x333844, 0x9aa3ad];
  const skins = [0xf1c9a5, 0xd9a066, 0xa86b43, 0x7b4b32];
  const c = new THREE.Color(), rnd = (i, k) => Math.abs(Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1;
  const people = [...Array(N)].map((_, i) => {
    body.setColorAt(i, c.set(coats[i % coats.length])); head.setColorAt(i, c.set(skins[i % skins.length]));
    return { r: 9 + rnd(i, 1) * 15, a: rnd(i, 2) * Math.PI * 2, v: (0.3 + rnd(i, 3) * 0.6) * (i % 2 ? 1 : -1), s: 0.8 + rnd(i, 4) * 0.28, o: rnd(i, 5) * 6 };
  });
  const d = new THREE.Object3D();
  const put = (im, i, x, y, z, ry, s, rx = 0) => { d.position.set(x, y, z); d.rotation.set(rx, ry, 0, 'YXZ'); d.scale.setScalar(s); d.updateMatrix(); im.setMatrixAt(i, d.matrix); };
  anim.push(t => {
    people.forEach((p, i) => {
      const a = p.a + t * p.v / p.r, x = Math.cos(a) * p.r, z = Math.sin(a) * p.r;
      const ry = Math.atan2(-Math.sin(a) * p.v, Math.cos(a) * p.v), step = Math.sin(t * 5.5 * Math.abs(p.v) + p.o);
      const bob = Math.abs(step) * 0.04;
      put(body, i, x, (1.05 + bob) * p.s, z, ry, p.s); put(head, i, x, (1.78 + bob) * p.s, z, ry, p.s);
      for (const k of [0, 1]) {
        const side = k ? 0.13 : -0.13, sw = step * (k ? 0.45 : -0.45);
        put(legs, i * 2 + k, x + Math.cos(ry) * side * p.s - Math.sin(ry) * Math.sin(sw) * 0.3, 0.38 * p.s, z - Math.sin(ry) * side * p.s - Math.cos(ry) * Math.sin(sw) * 0.3, ry, p.s, sw);
      }
    });
    body.instanceMatrix.needsUpdate = head.instanceMatrix.needsUpdate = legs.instanceMatrix.needsUpdate = true;
  });
  const g = new THREE.Group(); [body, head, legs].forEach(m => { m.castShadow = true; m.frustumCulled = false; g.add(m); });
  return g;
}

export async function createWorld(canvas, { low = false, forceWebGL = false } = {}) {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL });
  await renderer.init();
  renderer.setPixelRatio(Math.min(devicePixelRatio, low ? 1 : 1.75));
  renderer.shadowMap.enabled = !low;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x241338, 0.0065);
  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 700);
  const anim = [];

  // Himmelskuppel mit Farbverlauf
  const sky = new THREE.SphereGeometry(500, 32, 16), col = [], cc = new THREE.Color();
  const pos = sky.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const h = Math.max(0, pos.getY(i) / 500);
    cc.set(0x3a1d52).lerp(new THREE.Color(0x05071a), Math.min(1, h * 2.2));
    if (h < 0.08) cc.lerp(new THREE.Color(0x8a3d52), (0.08 - h) * 6);
    col.push(cc.r, cc.g, cc.b);
  }
  sky.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  scene.add(new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })));
  const starPos = [];
  for (let i = 0; i < 700; i++) { const a = i * 2.39996, y = 0.15 + (i % 97) / 115; const k = Math.sqrt(1 - y * y); starPos.push(Math.cos(a) * k * 480, y * 480, Math.sin(a) * k * 480); }
  const stars = new THREE.BufferGeometry(); stars.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: 0xbfc8ff, size: 1.5, sizeAttenuation: false, fog: false })));

  scene.add(new THREE.HemisphereLight(0x8f86d8, 0x3a2418, 1.1));
  const moon = new THREE.DirectionalLight(0xaebcff, 1.1);
  moon.position.set(30, 50, 25); moon.castShadow = !low;
  Object.assign(moon.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, far: 140 });
  moon.shadow.mapSize.set(2048, 2048); moon.shadow.bias = -0.0008; scene.add(moon);

  // Kopfsteinpflaster
  const cobble = canvasTex(512, 512, g => {
    g.fillStyle = '#241c22'; g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 17; x++) {
      const v = 62 + ((x * 37 + y * 91) % 34);
      g.fillStyle = `rgb(${v + 6},${v - 4},${v})`; g.beginPath(); g.roundRect(x * 32 - (y % 2) * 16 + 2, y * 32 + 2, 28, 28, 7); g.fill();
    }
  });
  cobble.wrapS = cobble.wrapT = THREE.RepeatWrapping; cobble.repeat.set(30, 30);
  const ground = mesh(new THREE.CircleGeometry(150, 64), std(0xffffff, { map: cobble, roughness: 0.62 }), 0, 0, 0, scene);
  ground.rotation.x = -Math.PI / 2; ground.castShadow = false;

  // Buden ringförmig, Riesenrad im Norden (-z), Eingang im Süden (+z)
  const all = [...STALLS, QUIET];
  const spots = {};
  const slots = all.length;
  all.forEach((def, i) => {
    const a = -Math.PI / 2 + (i + 0.5 + (i >= slots / 2 ? 0 : 0)) / slots * Math.PI * 2 * 0.88 + Math.PI * 2 * 0.06;
    const g = def === QUIET ? tent() : booth(def, anim);
    g.position.set(Math.cos(a) * R, 0, Math.sin(a) * R);
    g.lookAt(0, 0, 0);
    if (def !== QUIET) PROPS[def.prop](g, def, anim);
    scene.add(g); g.updateMatrixWorld(true);
    if (def !== QUIET) {
      bulbString(new THREE.Vector3(-4.2, 4.55, 2.55), new THREE.Vector3(4.2, 4.55, 2.55), 22, 0.25, [0xffd27a, def.color], g);
      bulbString(new THREE.Vector3(-4, 6.85, 2.5), new THREE.Vector3(4, 6.85, 2.5), 18, 0, [0xffd27a], g);
      const lamp = new THREE.PointLight(def.color, 14, 12, 1.8); lamp.position.set(0, 3.6, 0.6); g.add(lamp);
    } else {
      const lamp = new THREE.PointLight(0xffb060, 10, 12, 1.8); lamp.position.set(0, 2.4, 0); g.add(lamp);
    }
    const front = new THREE.Vector3(0, 0, def === QUIET ? 7.5 : 7.2).applyMatrix4(g.matrixWorld);
    spots[def.id] = { x: front.x, z: front.z, bx: g.position.x, bz: g.position.z, group: g };
  });
  const wheel = ferrisWheel(anim); wheel.position.set(0, 0, -52); scene.add(wheel);
  spots.rad = { x: 0, z: -40, bx: 0, bz: -52 };

  // Kettenkarussell in der Mitte
  const car = new THREE.Group(); scene.add(car);
  cyl(5.5, 5.8, 0.5, std(0x5b2b6e), 0, 0.25, 0, car, 40); cyl(0.6, 0.8, 7, std(0xe9c46a, { metalness: 0.7, roughness: 0.3 }), 0, 3.8, 0, car);
  const top = new THREE.Group(); top.position.y = 7; car.add(top);
  mesh(new THREE.ConeGeometry(6.2, 2.4, 40), std(0xffffff, { map: stripeTex('#d8334a', '#f3ead8') }), 0, 1.2, 0, top);
  const seats = [...Array(12)].map((_, i) => {
    const arm = new THREE.Group(); arm.rotation.y = i / 12 * Math.PI * 2; top.add(arm);
    const s = new THREE.Group(); s.position.set(5.2, 0, 0); arm.add(s);
    cyl(0.025, 0.025, 4, std(0x999999), 0, -2, 0, s, 6); box(0.8, 0.18, 0.8, std([0xffc23d, 0x4fd8ff, 0xff5c9a][i % 3]), 0, -4, 0, s);
    mesh(new THREE.CapsuleGeometry(0.22, 0.4, 3, 8), std(0x39415c), 0, -3.55, 0, s);
    return s;
  });
  for (let i = 0; i < 90; i++) { const a = i / 90 * Math.PI * 2; const l = mesh(new THREE.SphereGeometry(0.11, 6, 4), glow(i % 2 ? 0xffd27a : 0xff6a8a), Math.cos(a) * 6.2, 0.02, Math.sin(a) * 6.2, top); l.castShadow = false; }
  anim.push(t => { top.rotation.y = t * 0.55; seats.forEach((s, i) => s.rotation.z = 0.42 + Math.sin(t * 1.2 + i) * 0.04); });

  // Lichtergirlanden quer über den Platz und Laternen
  const posts = [...Array(12)].map((_, i) => { const a = (i + 0.5) / 12 * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * 19, 6.4, Math.sin(a) * 19); });
  posts.forEach((p, i) => {
    cyl(0.1, 0.14, 6.4, std(0x1f2230, { metalness: 0.6 }), p.x, 3.2, p.z, scene);
    mesh(new THREE.SphereGeometry(0.3, 12, 10), glow(0xffdca0, 1.8), p.x, 6.6, p.z, scene);
    bulbString(p, posts[(i + 1) % 12], 26, 1.1, [0xffd27a, 0xff6a8a, 0x7fd8ff]);
    bulbString(p, new THREE.Vector3(0, 9.6, 0), 30, 1.6, [0xffd27a]);
  });
  const bm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 6, 4), new THREE.MeshBasicMaterial(), bulbs.length);
  const mm = new THREE.Matrix4(), bc = new THREE.Color();
  bulbs.forEach(([p, color], i) => { mm.setPosition(p); bm.setMatrixAt(i, mm); bm.setColorAt(i, bc.set(color).multiplyScalar(2.3)); });
  bm.frustumCulled = false; scene.add(bm);
  scene.add(crowd(anim));

  // Silhouetten von Häusern und Bäumen am Rand
  for (let i = 0; i < 70; i++) {
    const a = i / 70 * Math.PI * 2, d = 68 + (i * 13) % 22, h = 6 + (i * 29) % 14;
    if (Math.abs(a - Math.PI * 1.5) < 0.3) continue;
    const win = canvasTex(64, 128, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 64, 128); for (let y = 8; y < 120; y += 14) for (let x = 6; x < 58; x += 13) if ((x * 7 + y * 3 + i * 11) % 9 < 2) { g.fillStyle = '#ffcf7a'; g.fillRect(x, y, 6, 8); } });
    const b = box(5.5, h, 5, std(0x171426, { emissive: 0xffffff, emissiveMap: win, emissiveIntensity: 0.7 }), Math.cos(a) * d, h / 2, Math.sin(a) * d, scene);
    b.castShadow = false; b.lookAt(0, h / 2, 0);
  }

  // Feuerwerk
  const fw = [...Array(3)].map((_, k) => {
    const n = 160, g = new THREE.BufferGeometry(), arr = new Float32Array(n * 3);
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const m = new THREE.PointsMaterial({ size: 3, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false });
    const p = new THREE.Points(g, m); p.frustumCulled = false; scene.add(p);
    const dirs = [...Array(n)].map((_, i) => { const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
    return { g, m, arr, dirs, k };
  });
  anim.push(t => fw.forEach(f => {
    const period = 5.5, u = (t + f.k * 1.9) % period, n = Math.floor((t + f.k * 1.9) / period), s = n * 7 + f.k * 3;
    const cx = Math.sin(s) * 60, cy = 38 + (s % 5) * 4, cz = -70 - Math.cos(s * 1.7) * 30;
    f.dirs.forEach((d, i) => { const r = 16 * (1 - Math.exp(-u * 2.4)); f.arr[i * 3] = cx + d[0] * r; f.arr[i * 3 + 1] = cy + d[1] * r - u * u * 1.2; f.arr[i * 3 + 2] = cz + d[2] * r; });
    f.g.attributes.position.needsUpdate = true;
    f.m.color.setHSL((s * 0.17) % 1, 0.9, 0.62).multiplyScalar(2);
    f.m.opacity = Math.max(0, 1 - u / 2.6);
  }));

  // Nachbearbeitung: Bloom auf hellen Lichtern
  let post = null;
  if (!low) {
    post = new THREE.PostProcessing(renderer);
    const color = pass(scene, camera).getTextureNode('output');
    post.outputNode = color.add(bloom(color, 0.55, 0.4, 0.95));
  }
  const resize = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();

  return {
    renderer, camera, scene, spots,
    webgpu: !!renderer.backend.isWebGPUBackend,
    update(t) { for (const f of anim) f(t); },
    render() { post ? post.render() : renderer.render(scene, camera); },
  };
}
