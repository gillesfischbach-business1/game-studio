// Selbst erzeugter Klang (WebAudio), räumlich verteilt: Drehorgel am Karussell, Buden-Geräusche,
// Stimmengewirr, Wind, Regen, Schritte und Effekte. Keine fremden Aufnahmen.
let ctx, master, organ, crowd, windGain, rainGain, noise, next = 0, step = 0, clockT = 0;
const midi = n => 440 * 2 ** ((n - 69) / 12);
const MELODY = [72,76,79, 77,76,74, 71,74,79, 76,0,0, 69,72,76, 74,72,69, 71,72,74, 72,0,0];
const BASS = [[48,55,64],[53,57,65],[55,59,65],[48,55,64],[45,57,64],[50,57,65],[55,59,65],[48,55,64]];
const emitters = [];

function tone(freq, at, len, vol, type, out, slide) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, at); if (slide) o.frequency.exponentialRampToValueAtTime(slide, at + len);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.008);
  g.gain.setTargetAtTime(0, at + len * 0.6, len * 0.18);
  o.connect(g).connect(out); o.start(at); o.stop(at + len * 1.5);
}
function burst(at, len, vol, freq, q, out) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + len);
  s.connect(f).connect(g).connect(out); s.start(at, Math.random() * 2, len + 0.02);
}
function panner(x, z, ref = 4) {
  const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = 1.4;
  p.positionX.value = x; p.positionY.value = 2.5; p.positionZ.value = z; p.connect(master); return p;
}
function bed(freq, q, vol) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
  s.connect(f).connect(g); s.start(0, Math.random() * 3); return g;
}
const EFFECTS = { // Geräusch je Bude
  striker: (t, o) => { tone(200, t, .5, .25, 'sawtooth', o, 900); tone(1320, t + .55, .5, .2, 'sine', o); },
  mirrors: (t, o) => [88, 95, 91].forEach((n, i) => tone(midi(n), t + i * .12, .2, .1, 'sine', o)),
  phone: (t, o) => { tone(midi(84), t, .08, .2, 'square', o); tone(midi(91), t + .1, .08, .2, 'square', o); },
  swing: (t, o) => tone(90, t, .8, .2, 'sawtooth', o, 140),
  cans: (t, o) => [0, .07, .13, .22].forEach(d => burst(t + d, .12, .5, 2600, 9, o)),
  wheel: (t, o) => { for (let i = 0; i < 12; i++) burst(t + i * i * .009, .03, .6, 1800, 4, o); },
  banners: (t, o) => [57, 60, 64].forEach(n => tone(midi(n), t, .6, .08, 'sawtooth', o)),
  rockets: (t, o) => burst(t, 1.4, .5, 500, .6, o),
  goal: (t, o) => { burst(t, .08, .8, 200, 1, o); burst(t + .2, 1.2, .4, 1100, .8, o); },
  lux: (t, o) => [96, 103].forEach((n, i) => tone(midi(n), t + i * .05, .3, .1, 'triangle', o)),
  gate: (t, o) => tone(520, t, .4, .1, 'square', o, 480),
};

export const sound = {
  on: false,
  set(on, spots = [], props = []) {
    this.on = on;
    if (on && !ctx) {
      ctx = new AudioContext();
      const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
      master = ctx.createGain(); master.connect(comp);
      noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
      const d = noise.getChannelData(0); let b = 0;
      for (let i = 0; i < d.length; i++) { b = 0.9 * b + 0.1 * (Math.random() * 2 - 1); d[i] = b * 2.5; }
      organ = ctx.createGain(); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3000;
      organ.connect(lp).connect(panner(0, 0, 9));
      crowd = ctx.createGain(); crowd.connect(master);
      for (const [f, rate, vol] of [[420, .31, .1], [900, .53, .05], [1600, .77, .02]]) {
        const g = bed(f, 1.4, vol), lfo = ctx.createOscillator(), depth = ctx.createGain();
        lfo.frequency.value = rate; depth.gain.value = vol * .6; lfo.connect(depth).connect(g.gain); g.connect(crowd); lfo.start();
      }
      windGain = bed(300, .7, 0); windGain.connect(master); rainGain = bed(5000, .4, 0); rainGain.connect(master);
      spots.forEach((s, i) => { if (EFFECTS[props[i]]) emitters.push({ fx: EFFECTS[props[i]], out: panner(s.bx, s.bz, 3), next: 1 + i * .7, every: 4 + (i % 4) }); });
      next = ctx.currentTime + 0.1;
    }
    if (ctx) { on ? ctx.resume() : ctx.suspend(); }
  },
  update(dt, cam, wind, rain) {
    if (!ctx || !this.on) return;
    const L = ctx.listener, fx = -Math.sin(cam.rotation.y), fz = -Math.cos(cam.rotation.y);
    if (L.positionX) { L.positionX.value = cam.position.x; L.positionY.value = cam.position.y; L.positionZ.value = cam.position.z; L.forwardX.value = fx; L.forwardY.value = 0; L.forwardZ.value = fz; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
    else { L.setPosition(cam.position.x, cam.position.y, cam.position.z); L.setOrientation(fx, 0, fz, 0, 1, 0); }
    windGain.gain.value = Math.min(.12, wind * .022); rainGain.gain.value = rain * .12;
    clockT += dt;
    for (const e of emitters) if (clockT > e.next) { e.next = clockT + e.every + Math.random() * 3; e.fx(ctx.currentTime + .02, e.out); }
    next = Math.max(next, ctx.currentTime);
    while (next < ctx.currentTime + 0.4) {
      const n = MELODY[step % MELODY.length], bar = BASS[Math.floor(step / 3) % BASS.length], beat = step % 3;
      if (n) { tone(midi(n), next, .34, .14, 'square', organ); tone(midi(n + 12) * 1.003, next, .34, .05, 'triangle', organ); }
      if (beat === 0) tone(midi(bar[0]), next, .3, .25, 'triangle', organ);
      else { tone(midi(bar[1]), next, .16, .08, 'square', organ); tone(midi(bar[2]), next, .16, .08, 'square', organ); }
      step++; next += 0.36;
    }
  },
  quiet(q) { if (ctx) master.gain.setTargetAtTime(q ? .12 : 1, ctx.currentTime, .4); },
  play(kind) {
    if (!ctx || !this.on) return; const t = ctx.currentTime;
    if (kind === 'good') [76, 83, 88].forEach((n, i) => tone(midi(n), t + i * .09, .25, .14, 'sine', master));
    else if (kind === 'bad') [64, 60].forEach((n, i) => tone(midi(n), t + i * .12, .25, .14, 'sine', master));
    else if (kind === 'shot') { burst(t, .16, 1, 900, .7, master); tone(160, t, .12, .5, 'sine', master, 50); }
    else if (kind === 'blech') [2100, 3150, 4700].forEach(f => tone(f, t, .35, .07, 'sine', master));
    else if (kind === 'holz') burst(t, .1, .9, 420, 6, master);
    else if (kind === 'papier') burst(t, .07, 1.2, 3200, .6, master);
    else if (kind === 'stoff') { burst(t, .2, .8, 180, 2, master); burst(t + .25, 1.3, .35, 1100, .8, master); }
    else if (kind === 'step') burst(t, .07, .18, 260 + Math.random() * 200, 2, master);
    else if (kind === 'fall') { burst(t, .25, .9, 150, 2, master); tone(300, t, .3, .12, 'triangle', master, 140); }
    else if (kind === 'balloons') [700, 900, 1100].forEach((f, i) => tone(f, t + i * .08, .3, .08, 'sine', master, f * 1.6));
    else if (kind === 'click') burst(t, .03, .5, 3000, 5, master);
  },
};
