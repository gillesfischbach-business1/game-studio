// 3D-Festplatz: Licht, Boden, Buden, Fahrgeschäfte, Menschenmenge, Feuerwerk.
import * as THREE from 'three/webgpu';
import { pass, reflector, uniform, mx_noise_float, positionWorld, smoothstep, vec2 } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createPeople } from './people.js';
import { createShooting } from './shooting.js';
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

const TEX = {};
async function loadTextures() {
  const loader = new THREE.TextureLoader();
  const load = async (file, repeat, srgb) => {
    const t = await loader.loadAsync(new URL('../assets/tex/' + file, import.meta.url).href);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  await Promise.all([['ground', 'cobblestone_floor_08', 70], ['wood', 'brown_planks_05', 2], ['cloth', 'fabric_pattern_07', 4], ['metal', 'metal_plate', 1]].map(async ([key, name, rep]) => {
    const [map, normalMap, roughnessMap] = await Promise.all([load(name + '_diff.jpg', rep, true), load(name + '_nor.jpg', rep), load(name + '_rough.jpg', rep)]);
    TEX[key] = { map, normalMap, roughnessMap };
  }));
  const night = await loader.loadAsync(new URL('../assets/tex/night.jpg', import.meta.url).href);
  night.mapping = THREE.EquirectangularReflectionMapping; night.colorSpace = THREE.SRGBColorSpace; TEX.night = night;
}

// Die Seite darf keine data:-Adressen nachladen, deshalb wird das Modell hier selbst zusammengesetzt (GLB).
async function toGlb(name) {
  const json = await (await fetch(new URL(`../assets/models/${name}.gltf.json`, import.meta.url))).json();
  const bin = Uint8Array.from(atob(json.buffers[0].uri.split(',')[1]), c => c.charCodeAt(0));
  delete json.buffers[0].uri;
  const text = new TextEncoder().encode(JSON.stringify(json));
  const jl = Math.ceil(text.length / 4) * 4, bl = Math.ceil(bin.length / 4) * 4;
  const out = new Uint8Array(28 + jl + bl), head = new DataView(out.buffer);
  [0x46546c67, 2, out.length, jl, 0x4e4f534a].forEach((v, i) => head.setUint32(i * 4, v, true));
  out.fill(32, 20, 20 + jl); out.set(text, 20);
  head.setUint32(20 + jl, bl, true); head.setUint32(24 + jl, 0x004e4942, true); out.set(bin, 28 + jl);
  return out.buffer;
}

function booth(def, anim) {
  const g = new THREE.Group();
  const wood = std(0xd9c2ae, { ...TEX.wood, roughness: 1 }), dark = std(0x2a1738), accent = std(def.color);
  const hex = '#' + new THREE.Color(def.color).getHexString();
  box(8, 0.3, 5, wood, 0, 0.15, -0.5, g);                         // Boden
  box(8, 4, 0.2, dark, 0, 2.3, -3, g);                            // Rückwand
  for (const x of [-3.9, 3.9]) { box(0.2, 4, 3, dark, x, 2.3, -1.6, g); cyl(0.11, 0.11, 4.4, accent, x, 2.2, 1.9, g); }
  box(6.2, 1, 0.7, wood, 0, 0.8, 1.6, g);                         // Theke
  box(6.4, 0.12, 0.9, accent, 0, 1.36, 1.6, g);
  const roof = std(0xffffff, { map: stripeTex(hex, '#f3ead8'), normalMap: TEX.cloth.normalMap, roughnessMap: TEX.cloth.roughnessMap, roughness: 1, side: THREE.DoubleSide });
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
  gate(g, def, anim) {
    const steel = std(0x9aa6b8, { metalness: .8, roughness: .35 });
    for (const x of [-2.2, 2.2]) box(.3, 2.8, .3, steel, x, 1.7, -2, g);
    for (let i = -7; i <= 7; i++) box(.07, 2, .07, steel, i * .27, 1.3, -2, g);
    const arm = new THREE.Group(); arm.position.set(-2.2, 2.7, -1.7); g.add(arm);
    box(4.2, .16, .16, std(0xf3ead8), 2.1, 0, 0, arm); for (let i = 0; i < 4; i++) box(.4, .18, .18, std(0xc22f2f), .6 + i, 0, 0, arm);
    anim.push(t => arm.rotation.z = Math.max(0, Math.sin(t * .6)) * .9);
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
  g.userData.cabins = cabins;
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
  await loadTextures();
  scene.environment = TEX.night; scene.environmentIntensity = 0.55; scene.add(camera);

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

  // Kopfsteinpflaster aus Foto-Scan; bei Regen spiegelt es (Strahlen werden an der Ebene reflektiert)
  const ground = mesh(new THREE.CircleGeometry(150, 64), std(0xb9a9b4, { ...TEX.ground, roughness: 1 }), 0, 0, 0, scene);
  ground.rotation.x = -Math.PI / 2; ground.castShadow = false;
  const wet = uniform(0.15); let mirror = null;
  if (!low) {
    const refl = reflector({ resolution: 0.5 });
    refl.target.rotateX(-Math.PI / 2); scene.add(refl.target);
    const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    const puddle = smoothstep(-0.15, 0.45, mx_noise_float(positionWorld.xz.mul(0.22)));
    mat.colorNode = refl; mat.opacityNode = puddle.mul(wet).mul(0.75);
    mirror = mesh(new THREE.CircleGeometry(60, 48), mat, 0, 0.012, 0, scene);
    mirror.rotation.x = -Math.PI / 2; mirror.castShadow = mirror.receiveShadow = false;
  }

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
    if (i) mesh(new THREE.CapsuleGeometry(0.22, 0.4, 3, 8), std(0x39415c), 0, -3.55, 0, s); // Platz 0 ist für den Fahrgast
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
  const people = await createPeople(scene, low ? 45 : 80);
  const shooting = createShooting(scene, TEX);
  spots.schuss = { x: -7, z: -28.2, bx: -7, bz: -33 };

  // Gescannte Requisiten
  const gltf = new GLTFLoader();
  const prop = async (name, places) => {
    const g = (await gltf.parseAsync(await toGlb(name), new URL('../assets/models/', import.meta.url).href)).scene;
    g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    for (const [x, z, ry, sc] of places) { const c = g.clone(); c.position.set(x, 0, z); c.rotation.y = ry; c.scale.setScalar(sc); scene.add(c); }
  };
  await Promise.all([
    prop('wooden_barrels_01', [[-16, 20, .4, 1], [18, -17, 2.2, 1], [1.5, -34, 1, 1]]),
    prop('painted_wooden_bench', [[-9, 15, 2.6, 1.3], [9, 15, -2.6, 1.3], [-17, -4, 1.6, 1.3], [17, 4, -1.6, 1.3]]),
    prop('street_lamp_01', [[-36, 12, 0, 1], [36, 12, 3.1, 1], [-24, -30, 0, 1], [24, -30, 3.1, 1]]),
  ]).catch(e => console.warn('Requisiten fehlen', e));

  // ---------- Wetter: Wind mit Böen, Regen, Glut, Luftballons ----------
  const wind = new THREE.Vector3(); let rain = 0, rainTarget = 0, weatherMode = 'auto', clock = 0;
  const rn = 1400, rpos = new Float32Array(rn * 6), rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rpos, 3));
  const rmat = new THREE.LineBasicMaterial({ color: 0x9db4e0, transparent: true, opacity: 0, depthWrite: false });
  const rainLines = new THREE.LineSegments(rg, rmat); rainLines.frustumCulled = false; scene.add(rainLines);
  const drops = [...Array(rn)].map((_, i) => [((i * 61) % 100) / 100 * 40 - 20, ((i * 37) % 97) / 97 * 16, ((i * 89) % 101) / 101 * 40 - 20]);
  const fires = [[-11, 4], [11, -4], [6, 17]], en = 40;
  const embers = fires.map(([x, z]) => {
    cyl(.45, .35, .7, std(0x2a2a30, { ...TEX.metal, metalness: .7, roughness: 1 }), x, .5, z, scene);
    const flame = mesh(new THREE.ConeGeometry(.3, .7, 9), glow(0xff8a2a, 2), x, 1.15, z, scene);
    const light = new THREE.PointLight(0xff7a2a, 8, 9, 1.8); light.position.set(x, 1.5, z); scene.add(light);
    const g = new THREE.BufferGeometry(), a = new Float32Array(en * 3); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: new THREE.Color(0xffa040).multiplyScalar(2.5), size: 2.5, sizeAttenuation: false })); pts.frustumCulled = false; scene.add(pts);
    return { x, z, flame, light, g, a };
  });
  const balloons = [...Array(18)].map((_, i) => {
    const b = mesh(new THREE.SphereGeometry(.28, 16, 12), std([0xff4f6d, 0x49c6ff, 0x7dff8a, 0xffd23d, 0xc77dff][i % 5], { roughness: .15, envMapIntensity: 2 }), 0, 0, 0, scene);
    b.scale.y = 1.2; b.userData = { home: new THREE.Vector3(13 + (i % 4) * .35 - .5, 2.4 + (i % 5) * .22, 13 + ((i / 4) | 0) % 3 * .35), free: false, v: 0 };
    b.position.copy(b.userData.home); return b;
  });
  cyl(.04, .04, 2, std(0x555555), 13, 1, 13.3, scene);
  const socks = [[-3, -28], [20, 0], [-20, 6]].map(([x, z]) => {
    cyl(.05, .05, 4, std(0x777788), x, 2, z, scene);
    const g = new THREE.Group(); g.position.set(x, 4, z); scene.add(g);
    const flag = mesh(new THREE.ConeGeometry(.28, 1.4, 10, 1, true), std(0xff6a3d, { side: THREE.DoubleSide }), 0, 0, 0, g); flag.rotation.z = -Math.PI / 2; flag.position.x = .7; return g;
  });
  function weather(dt, player) {
    clock += dt;
    if (weatherMode === 'auto') rainTarget = (clock % 130) > 75 && (clock % 130) < 115 ? 1 : 0;
    rain += (rainTarget - rain) * Math.min(1, dt * .35);
    const gust = 1.4 + Math.sin(clock * .31) * 1.1 + Math.max(0, Math.sin(clock * .83)) * 1.5 + rain * 1.5, dirA = Math.sin(clock * .07) * 1.4;
    wind.set(Math.cos(dirA) * gust, 0, Math.sin(dirA) * gust);
    wet.value = .12 + rain * .88; ground.material.roughness = 1 - rain * .35;
    rmat.opacity = rain * .45;
    if (rain > .02) {
      for (let i = 0; i < rn; i++) {
        const d = drops[i]; d[1] -= dt * 14; if (d[1] < 0) d[1] += 16;
        const x = d[0] + (player?.x ?? 0), z = d[2] + (player?.z ?? 0), sl = .045;
        rpos.set([x, d[1], z, x - wind.x * sl, d[1] + .55, z - wind.z * sl], i * 6);
      }
      rg.attributes.position.needsUpdate = true;
    }
    for (const f of embers) {
      f.flame.scale.set(1, .7 + Math.abs(Math.sin(clock * 9 + f.x)) * .6 - rain * .4, 1); f.light.intensity = (8 + Math.sin(clock * 13 + f.z) * 2.5) * (1 - rain * .6);
      for (let i = 0; i < en; i++) { const u = (clock * .45 + i / en) % 1; f.a.set([f.x + Math.sin(i * 7.3 + clock) * .2 + wind.x * u * u * .9, 1.2 + u * 3.2 * (1 - rain * .7), f.z + Math.cos(i * 3.1 + clock) * .2 + wind.z * u * u * .9], i * 3); }
      f.g.attributes.position.needsUpdate = true;
    }
    for (const b of balloons) {
      const u = b.userData;
      if (!u.free) { b.position.set(u.home.x + wind.x * .06 + Math.sin(clock * 1.7 + u.home.y * 5) * .05, u.home.y, u.home.z + wind.z * .06); if (player?.moving && Math.hypot(player.x - 13, player.z - 13.3) < 1.2) { u.free = true; u.v = .5 + Math.abs(Math.sin(u.home.y * 9)); player.balloons?.(); } }
      else { b.position.addScaledVector(wind, dt * .45); b.position.y += dt * (u.v + .6); if (b.position.y > 45) { u.free = false; } }
    }
    for (const g of socks) { g.rotation.y = -Math.atan2(wind.z, wind.x); g.rotation.z = -Math.max(0, 1.2 - gust * .32) + Math.sin(clock * 7) * .05; }
  }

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

  const carSeat = seats[0], cabin = wheel.userData.cabins[0], tmpV = new THREE.Vector3();
  return {
    renderer, camera, scene, spots, people, shooting, wind, tex: TEX,
    webgpu: !!renderer.backend.isWebGPUBackend,
    get rain() { return rain; },
    setWeather(m) { weatherMode = m; if (m !== 'auto') rainTarget = m === 'rain' ? 1 : 0; },
    // Position und Blickrichtung eines Fahrgasts
    ride(kind) {
      if (kind === 'rad') { cabin.getWorldPosition(tmpV); return { x: tmpV.x, y: tmpV.y - .5, z: tmpV.z + .9, yaw: Math.PI, pitch: -.3 }; }
      carSeat.updateWorldMatrix(true, false); carSeat.localToWorld(tmpV.set(.45, -3.05, 0));
      const a = Math.atan2(tmpV.x, tmpV.z);
      return { x: tmpV.x, y: tmpV.y, z: tmpV.z, yaw: a - Math.PI / 2, pitch: -.12 };
    },
    update(t, dt, player) { for (const f of anim) f(t); weather(dt, player); people.update(dt, { player, rain, time: t }); shooting.update(dt, wind.clone().multiplyScalar(.6), player?.hit); },
    render() { post ? post.render() : renderer.render(scene, camera); },
  };
}
