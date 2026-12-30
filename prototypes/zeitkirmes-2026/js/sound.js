// Selbst erzeugter Klang (WebAudio): Drehorgel-Walzer, Stimmengewirr, Effekte. Keine fremden Aufnahmen.
let ctx, master, organ, timer, step = 0, next = 0;
const midi = n => 440 * 2 ** ((n - 69) / 12);
// Eigene kleine Melodie in C-Dur, 3/4-Takt
const MELODY = [72,76,79, 77,76,74, 71,74,79, 76,0,0, 69,72,76, 74,72,69, 71,72,74, 72,0,0];
const BASS = [[48,55,64],[53,57,65],[55,59,65],[48,55,64],[45,57,64],[50,57,65],[55,59,65],[48,55,64]];

function tone(freq, at, len, vol, type, out) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.02);
  g.gain.setTargetAtTime(0, at + len * 0.7, len * 0.15);
  o.connect(g).connect(out); o.start(at); o.stop(at + len * 1.4);
}
function schedule() {
  while (next < ctx.currentTime + 0.4) {
    const n = MELODY[step % MELODY.length], bar = BASS[Math.floor(step / 3) % BASS.length], beat = step % 3;
    if (n) { tone(midi(n), next, 0.34, 0.07, 'square', organ); tone(midi(n + 12) * 1.003, next, 0.34, 0.025, 'triangle', organ); }
    if (beat === 0) tone(midi(bar[0]), next, 0.3, 0.12, 'triangle', organ);
    else { tone(midi(bar[1]), next, 0.16, 0.04, 'square', organ); tone(midi(bar[2]), next, 0.16, 0.04, 'square', organ); }
    step++; next += 0.36;
  }
}
function crowdNoise() {
  const len = ctx.sampleRate * 4, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  let b = 0;
  for (let i = 0; i < len; i++) { b = 0.97 * b + 0.03 * (Math.random() * 2 - 1); d[i] = b * 3; }
  for (const [f, rate, vol] of [[420, 0.31, 0.12], [900, 0.53, 0.06], [1600, 0.77, 0.025]]) {
    const s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
    s.buffer = buf; s.loop = true; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 1.4; g.gain.value = vol;
    lfo.frequency.value = rate; depth.gain.value = vol * 0.6; lfo.connect(depth).connect(g.gain);
    s.connect(bp).connect(g).connect(master); s.start(0, Math.random() * 3); lfo.start();
  }
}
export const sound = {
  on: false,
  set(on) {
    this.on = on;
    if (on && !ctx) {
      ctx = new AudioContext(); master = ctx.createGain(); master.connect(ctx.destination);
      organ = ctx.createGain(); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
      organ.connect(lp).connect(master); crowdNoise(); next = ctx.currentTime + 0.1; timer = setInterval(schedule, 100);
    }
    if (ctx) { on ? ctx.resume() : ctx.suspend(); }
  },
  // Im stillen Zelt wird die Musik leiser.
  quiet(q) { if (ctx) { organ.gain.setTargetAtTime(q ? 0.08 : 1, ctx.currentTime, 0.4); master.gain.setTargetAtTime(q ? 0.35 : 1, ctx.currentTime, 0.4); } },
  ding(good) { if (!this.on || !ctx) return; const t = ctx.currentTime; (good ? [76, 83, 88] : [64, 60]).forEach((n, i) => tone(midi(n), t + i * 0.09, 0.25, 0.14, 'sine', master)); },
};
