// Dźwięki i muzyka generowane w kodzie (bez plików audio).
'use strict';

const Sfx = {
  ctx: null, on: true, listener: { x: 0, z: 0 }, song: null, step: 0,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C(); this.master = c.createGain(); this.master.gain.value = this.on ? 0.5 : 0;
    const comp = c.createDynamicsCompressor(); this.master.connect(comp); comp.connect(c.destination);
    this.music = c.createGain(); this.music.gain.value = 0.3; this.music.connect(this.master);
    const b = this.noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.next = c.currentTime + 0.1; setInterval(() => this._music(), 60);
  },
  mute(on) { this.on = on; if (this.ctx) this.master.gain.value = on ? 0.5 : 0; },
  tone(f0, f1, dur, type = 'square', vol = 0.2, at = 0, out) {
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol * this.v, t + Math.min(0.015, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out || this.master); o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur, freq, q = 1, vol = 0.3, at = 0, type = 'lowpass', f1) {
    const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noiseBuf; s.loop = true;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol * this.v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  },
  v: 1,
  play(n, vol = 1) { if (!this.ctx || !this.on || this.ctx.state !== 'running') return; this.v = vol; (SOUNDS[n] || HORNS[n])?.(this); this.v = 1; },
  at(n, x, z) { const d = Math.hypot(x - this.listener.x, z - this.listener.z), v = 1 - d / 95; if (v > 0.03) this.play(n, v * v); },
  /** Uderzenie rytmu HUS: co drugi takt muzyki. phase 0..1 = droga do następnego uderzenia. */
  beat() {
    const period = 60 / RACE_SONG.bpm * 2, on = this.ctx?.state === 'running' && this.song === 'race' && this.b0 !== undefined && this.ctx.currentTime - this.b0 < period * 2, u = on ? (this.ctx.currentTime - this.b0) / period + this.b0n : performance.now() / 1000 / period, n = Math.floor(u); return { period, n, phase: u - n };
  },
  _music() {
    const c = this.ctx; if (!c || !this.song || c.state !== 'running') { if (c) this.next = c.currentTime + 0.1; return; }
    if (this.next < c.currentTime - 0.5) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.15) {
      const S = this.song === 'race' ? RACE_SONG : MENU_SONG, i = this.step % (S.bass.length * 8), at = this.next - c.currentTime, st = 60 / S.bpm / 4, hz = n => 440 * Math.pow(2, (n - 69) / 12); this.v = 1;
      const root = S.bass[Math.floor(i / 8)], b = i % 8;
      if (S.fast && b === 0) { this.b0 = this.next; this.b0n = this.step / 8; this.tone(120, 42, 0.2, 'sine', 0.9, at, this.music); this.tone(620, 560, 0.05, 'triangle', 0.35, at, this.music); }
      if (b === 0 || b === 4) this.tone(hz(root + (b ? 7 : 0)), hz(root + (b ? 7 : 0)), 0.22, 'triangle', 0.5, at, this.music);
      if (b === 2 || b === 6 || (S.fast && b % 2 === 1)) for (const k of S.minor ? [12, 15, 19] : [12, 16, 19]) this.tone(hz(root + k), hz(root + k), 0.07, 'sawtooth', b % 2 ? 0.03 : 0.08, at, this.music);
      const m = S.mel[i % S.mel.length]; if (m) this.tone(hz(m), hz(m) * 1.004, S.fast ? 0.2 : 0.42, S.lead, 0.2, at, this.music);
      this.next += st; this.step++;
    }
  },
};
const RACE_SONG = {
  bpm: 132, fast: true, minor: true, lead: 'square', bass: [45, 45, 43, 43, 41, 41, 40, 40, 45, 45, 48, 43, 41, 43, 45, 45],
  mel: [69, 0, 0, 72, 0, 0, 76, 0, 74, 0, 72, 0, 69, 0, 0, 0, 67, 0, 0, 71, 0, 0, 74, 0, 72, 0, 71, 0, 67, 0, 0, 0, 65, 0, 0, 69, 0, 0, 72, 0, 71, 0, 69, 0, 65, 0, 0, 0, 64, 0, 68, 0, 71, 0, 74, 0, 72, 71, 68, 0, 64, 0, 0, 0,
    81, 0, 0, 79, 0, 76, 0, 0, 72, 0, 74, 0, 76, 0, 0, 0, 79, 0, 0, 76, 0, 72, 0, 0, 74, 0, 71, 0, 67, 0, 0, 0, 69, 0, 72, 0, 77, 0, 76, 0, 74, 0, 71, 0, 74, 0, 0, 0, 72, 0, 71, 0, 69, 0, 0, 0, 69, 0, 0, 0, 0, 0, 0, 0],
};
const MENU_SONG = {
  bpm: 84, fast: false, minor: true, lead: 'sine', bass: [38, 38, 41, 36, 38, 38, 33, 38],
  mel: [74, 0, 0, 0, 77, 0, 81, 0, 79, 0, 77, 0, 74, 0, 0, 0, 77, 0, 0, 0, 76, 0, 72, 0, 76, 0, 0, 0, 0, 0, 0, 0, 74, 0, 0, 0, 77, 0, 81, 0, 86, 0, 84, 0, 81, 0, 0, 0, 79, 0, 77, 0, 76, 0, 73, 0, 74, 0, 0, 0, 0, 0, 0, 0],
};
const SOUNDS = {
  dodge: s => { s.noise(0.24, 700, 2, 0.4, 0, 'bandpass', 2400); s.noise(0.12, 300, 1, 0.3, 0.2); },
  perfect: s => { s.tone(1319, 1319, 0.1, 'sine', 0.3); s.tone(1976, 1976, 0.4, 'sine', 0.26, 0.07); },
  hit: s => { s.noise(0.12, 1800, 1, 0.5, 0, 'lowpass', 200); s.tone(170, 60, 0.12, 'sine', 0.4); },
  sword: s => { s.noise(0.2, 1500, 3, 0.45, 0, 'bandpass', 5000); s.tone(2300, 1700, 0.22, 'triangle', 0.07, 0.08); },
  shotgun: s => { s.noise(0.45, 2600, 1, 1, 0, 'lowpass', 120); s.tone(160, 38, 0.28, 'square', 0.35); },
  reload: s => { s.noise(0.04, 3000, 3, 0.35, 0, 'bandpass'); s.noise(0.05, 1800, 3, 0.4, 0.09, 'bandpass'); },
  died: s => { s.tone(110, 40, 1.8, 'sawtooth', 0.25); s.tone(116, 43, 1.8, 'sawtooth', 0.2); s.noise(1.5, 300, 1, 0.5, 0, 'lowpass', 60); },
  hus: s => { const p = 0.9 + Math.random() * 0.35; s.noise(0.07, 1100, 1, 0.3, 0, 'bandpass'); s.tone(185 * p, 165 * p, 0.13, 'sawtooth', 0.16, 0.05); s.tone(370 * p, 330 * p, 0.12, 'sine', 0.16, 0.05); s.noise(0.14, 6500, 1, 0.22, 0.16, 'highpass'); },
  ghost: s => { s.tone(300, 720, 0.7, 'sine', 0.2); s.tone(306, 700, 0.8, 'triangle', 0.14, 0.05); s.noise(0.9, 900, 6, 0.3, 0, 'bandpass', 2200); },
  bell: s => { for (const [f, v] of [[440, 0.3], [881, 0.16], [1213, 0.1], [1764, 0.06]]) s.tone(f, f * 0.995, 1.7, 'sine', v); },
  bell2: s => { s.tone(1480, 1470, 0.35, 'sine', 0.25); s.tone(2960, 2950, 0.2, 'sine', 0.12); },
  grind: s => { s.noise(0.3, 3800, 6, 0.35, 0, 'bandpass', 4600); s.tone(1300, 1420, 0.25, 'sawtooth', 0.03); },
  gong: s => { for (const [f, v] of [[98, 0.5], [147, 0.3], [233, 0.2], [349, 0.12]]) s.tone(f, f * 0.98, 2.6, 'sine', v); s.noise(1.6, 900, 2, 0.35, 0, 'bandpass', 250); },
  drum: s => { s.tone(105, 45, 0.35, 'sine', 0.9); s.noise(0.12, 500, 1, 0.5); },
  slash: s => { s.noise(0.35, 2500, 3, 0.9, 0, 'bandpass', 7000); s.tone(2700, 1500, 0.5, 'triangle', 0.14); s.noise(0.3, 600, 1, 0.6, 0.1, 'lowpass', 90); },
  wave: s => { s.noise(1.8, 500, 1, 0.8, 0, 'bandpass', 1500); s.noise(1.6, 3000, 1, 0.25, 0.3, 'highpass'); s.tone(70, 45, 1.2, 'sine', 0.4); },
  arrow: s => { s.noise(0.25, 2600, 4, 0.4, 0, 'bandpass', 900); s.tone(300, 140, 0.12, 'triangle', 0.3); },
  victory: s => { [293, 349, 440, 587].forEach((f, i) => { s.tone(f, f, 1.9 - i * 0.25, 'triangle', 0.22, i * 0.22); s.tone(f / 2, f / 2, 1.9 - i * 0.25, 'sawtooth', 0.06, i * 0.22); }); },
  chest: s => { s.noise(0.5, 300, 2, 0.6, 0, 'bandpass', 900); s.tone(140, 210, 0.45, 'sawtooth', 0.1); },
  hoof: s => { s.noise(0.05, 700, 2, 0.12, 0, 'bandpass'); s.tone(130, 70, 0.05, 'sine', 0.16); },
  jump: s => s.tone(260, 520, 0.14, 'triangle', 0.22),
  land: s => s.noise(0.12, 420, 1, 0.3),
  coin: s => { s.tone(988, 988, 0.06, 'square', 0.12); s.tone(1319, 1319, 0.2, 'square', 0.12, 0.06); },
  crate: s => { s.noise(0.18, 1600, 1, 0.35, 0, 'bandpass', 500); s.tone(440, 880, 0.2, 'square', 0.1, 0.05); },
  boost: s => { s.noise(0.5, 500, 1, 0.4, 0, 'bandpass', 2600); s.tone(180, 620, 0.4, 'sawtooth', 0.12); },
  spark: s => s.tone(700, 1200, 0.1, 'square', 0.08),
  hurt: s => { s.tone(420, 110, 0.4, 'sawtooth', 0.2); s.noise(0.2, 900, 1, 0.3); },
  boom: s => { s.noise(0.9, 1100, 1, 0.9, 0, 'lowpass', 60); s.tone(110, 30, 0.6, 'sine', 0.6); },
  shot: s => { s.noise(0.22, 3200, 1, 0.7, 0, 'lowpass', 300); s.tone(240, 60, 0.12, 'square', 0.25); },
  thud: s => { s.noise(0.3, 260, 1, 0.7); s.tone(90, 35, 0.3, 'sine', 0.5); },
  rumble: s => { s.noise(1.4, 190, 2, 1); s.tone(55, 28, 1.2, 'sine', 0.7); },
  wind: s => s.noise(1, 380, 4, 0.5, 0, 'bandpass', 760),
  ufo: s => { s.tone(520, 860, 0.2, 'sine', 0.18); s.tone(860, 520, 0.2, 'sine', 0.18, 0.2); },
  oink: s => { for (let i = 0; i < 3; i++) s.tone(190 + i * 30, 110, 0.12, 'sawtooth', 0.25, i * 0.13); },
  pour: s => { s.noise(2, 900, 1, 0.5, 0, 'bandpass', 300); for (let i = 0; i < 8; i++) s.tone(300 + Math.random() * 400, 700, 0.09, 'sine', 0.12, i * 0.16); },
  gulp: s => { for (let i = 0; i < 3; i++) s.tone(170, 340, 0.1, 'sine', 0.4, i * 0.13); },
  lasso: s => s.noise(0.45, 900, 5, 0.6, 0, 'bandpass', 2400),
  tick: s => s.tone(880, 880, 0.09, 'square', 0.16),
  count: s => s.tone(440, 440, 0.2, 'square', 0.2),
  go: s => { s.tone(880, 880, 0.6, 'square', 0.22); s.tone(1109, 1109, 0.6, 'square', 0.14); },
  lap: s => { [659, 784, 988].forEach((f, i) => s.tone(f, f, 0.14, 'square', 0.16, i * 0.1)); },
  finish: s => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => s.tone(f, f, 0.22, 'square', 0.18, i * 0.13)); },
  click: s => s.tone(320, 240, 0.05, 'square', 0.1),
  reel: s => { s.noise(0.05, 2000, 3, 0.25, 0, 'bandpass'); s.tone(200, 160, 0.06, 'square', 0.18); },
  lose: s => { s.tone(300, 260, 0.2, 'triangle', 0.25); s.tone(230, 180, 0.35, 'triangle', 0.25, 0.2); },
  win: s => { [523, 659, 784, 1047, 1319].forEach((f, i) => { s.tone(f, f, 0.16, 'square', 0.17, i * 0.08); s.tone(f * 2, f * 2, 0.12, 'sine', 0.12, i * 0.08 + 0.04); }); },
  burn: s => { s.noise(0.8, 2400, 1, 0.5, 0, 'bandpass', 400); s.tone(300, 60, 0.7, 'sawtooth', 0.2); },
};
/** Klaksony do odblokowania (id takie samo jak w CATALOG.horn). */
const HORNS = {
  neigh: s => { for (let i = 0; i < 7; i++) s.tone(1150 - i * 95 + (i % 2) * 130, 1020 - i * 95, 0.09, 'sawtooth', 0.16, i * 0.075); s.noise(0.3, 700, 2, 0.2, 0.5, 'bandpass'); },
  duck: s => { for (let i = 0; i < 2; i++) { s.tone(520, 330, 0.14, 'sawtooth', 0.28, i * 0.2); s.tone(1040, 660, 0.12, 'square', 0.08, i * 0.2); } },
  whistle: s => { [1175, 1568, 1175, 1568, 1175].forEach((f, i) => s.tone(f, f * 1.01, i === 4 ? 0.6 : 0.11, 'sine', 0.3, i * 0.12)); },
  bugle: s => { [392, 523, 659, 784, 659, 784].forEach((f, i) => s.tone(f, f, i === 5 ? 0.5 : 0.13, 'sawtooth', 0.16, i * 0.13)); },
  train: s => { for (const f of [311, 370, 466, 554]) { s.tone(f, f, 0.35, 'sawtooth', 0.1); s.tone(f, f * 0.96, 0.9, 'sawtooth', 0.1, 0.45); } s.noise(1.2, 1800, 1, 0.12); },
};
