import { sfx } from './audio';

// Original dangdut-style loop, synthesized live: kendang (dut/tak), offbeat
// hi-hat, plucked bass, offbeat chord stabs and a suling-like lead.
// 8 bars of 16 steps, A harmonic minor: Am – Dm – E – Am, twice.

type Mode = 'menu' | 'game';

const CHORDS = [
  [57, 60, 64], // Am
  [62, 65, 69], // Dm
  [64, 68, 71], // E
  [57, 60, 64], // Am
];
const BASS = [45, 50, 40, 45]; // roots, A2 D3 E2 A2

// [step, midi note, length in steps] per bar
const MELODY: number[][][] = [
  [[0, 76, 3], [3, 74, 1], [4, 72, 2], [6, 71, 2], [8, 72, 4], [12, 69, 4]],
  [[0, 74, 3], [3, 72, 1], [4, 74, 2], [6, 77, 2], [8, 76, 4], [12, 74, 4]],
  [[0, 71, 2], [2, 72, 2], [4, 74, 2], [6, 76, 2], [8, 80, 4], [12, 76, 4]],
  [[0, 77, 2], [2, 76, 2], [4, 74, 2], [6, 72, 2], [8, 71, 2], [10, 72, 2], [12, 69, 4]],
  [[0, 81, 4], [4, 80, 2], [6, 81, 2], [8, 84, 4], [12, 81, 4]],
  [[0, 77, 3], [3, 76, 1], [4, 77, 2], [6, 81, 2], [8, 77, 4], [12, 74, 4]],
  [[0, 76, 2], [2, 77, 2], [4, 80, 2], [6, 77, 2], [8, 76, 2], [10, 74, 2], [12, 71, 4]],
  [[0, 72, 2], [2, 71, 2], [4, 72, 2], [6, 74, 2], [8, 69, 8]],
];

const DUT = [0, 6, 8, 11];
const TAK = [4, 12];
const HAT = [2, 6, 10, 14];
const BASS_STEPS: Record<number, number> = { 0: 0, 4: 7, 8: 0, 10: 12, 12: 7 }; // step → interval above root
const STAB = [2, 6, 10, 14];

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function loadMuted(): boolean {
  try {
    return localStorage.getItem('pakogah.music') === 'off';
  } catch {
    return false;
  }
}

class Music {
  muted = loadMuted();
  private mode: Mode = 'menu';
  private bpm = 108;
  private step = 0;
  private next = 0;
  private timer: number | null = null;
  private paused = false;
  private bus: GainNode | null = null;
  private noise: AudioBuffer | null = null;

  start(mode: Mode) {
    const o = sfx.output;
    if (!o) return;
    const { ctx, out } = o;
    if (!this.bus) {
      this.bus = ctx.createGain();
      this.bus.connect(out);
      const len = ctx.sampleRate;
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    this.bus.gain.setValueAtTime(this.muted ? 0 : 0.7, ctx.currentTime);
    this.mode = mode;
    this.bpm = mode === 'menu' ? 100 : 112;
    this.step = 0;
    this.next = ctx.currentTime + 0.08;
    this.paused = false;
    if (this.timer === null) this.timer = window.setInterval(() => this.tick(), 25);
  }

  stop() {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
  }

  setPaused(p: boolean) {
    this.paused = p;
    const o = sfx.output;
    if (!p && o) this.next = o.ctx.currentTime + 0.05;
  }

  /** 0 → 1 over the shift; rush hour pushes the tempo up. */
  setIntensity(x: number) {
    if (this.mode === 'game') this.bpm = 112 + 16 * x;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem('pakogah.music', this.muted ? 'off' : 'on');
    } catch {
      /* ignore */
    }
    const o = sfx.output;
    if (o && this.bus) this.bus.gain.setTargetAtTime(this.muted ? 0 : 0.7, o.ctx.currentTime, 0.05);
    return this.muted;
  }

  private tick() {
    const o = sfx.output;
    if (!o || this.paused) return;
    const now = o.ctx.currentTime;
    // Tab was in the background: skip ahead instead of firing a burst of notes.
    if (this.next < now - 0.05) this.next = now + 0.02;
    while (this.next < now + 0.12) {
      this.play(this.step, this.next);
      this.next += 60 / this.bpm / 4;
      this.step = (this.step + 1) % 128;
    }
  }

  private play(step: number, t: number) {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const chord = bar % 4;
    const game = this.mode === 'game';
    const sixteenth = 60 / this.bpm / 4;

    if (game) {
      if (DUT.includes(s)) this.dut(t, s === 11 ? 0.22 : 0.34);
      if (TAK.includes(s)) this.tak(t, 0.22);
      if (s === 15 && bar % 2 === 1) this.tak(t, 0.1);
      if (HAT.includes(s)) this.hat(t);
    }
    if (s in BASS_STEPS) this.bass(t, hz(BASS[chord] + BASS_STEPS[s]), game ? 0.16 : 0.1);
    if (STAB.includes(s)) for (const n of CHORDS[chord]) this.stab(t, hz(n), game ? 0.018 : 0.012);
    for (const [st, note, len] of MELODY[bar]) {
      if (st === s) this.suling(t, hz(note), len * sixteenth, game ? 0.07 : 0.055);
    }
  }

  private env(t: number, peak: number, attack: number, decay: number) {
    const g = sfx.output!.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(this.bus!);
    return g;
  }

  private osc(type: OscillatorType, f: number, t: number, dur: number, g: GainNode) {
    const o = sfx.output!.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.connect(g);
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  }

  private dut(t: number, vol: number) {
    const g = this.env(t, vol, 0.004, 0.22);
    const o = this.osc('sine', 170, t, 0.25, g);
    o.frequency.exponentialRampToValueAtTime(62, t + 0.16);
  }

  private tak(t: number, vol: number) {
    const ctx = sfx.output!.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1800;
    f.Q.value = 1.2;
    const g = this.env(t, vol, 0.002, 0.07);
    src.connect(f).connect(g);
    src.start(t, Math.random() * 0.5, 0.1);
    this.osc('triangle', 620, t, 0.06, this.env(t, vol * 0.5, 0.002, 0.05));
  }

  private hat(t: number) {
    const ctx = sfx.output!.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7000;
    src.connect(f).connect(this.env(t, 0.05, 0.002, 0.03));
    src.start(t, Math.random() * 0.5, 0.05);
  }

  private bass(t: number, f: number, vol: number) {
    this.osc('triangle', f, t, 0.3, this.env(t, vol, 0.005, 0.25));
  }

  private stab(t: number, f: number, vol: number) {
    this.osc('square', f, t, 0.09, this.env(t, vol, 0.004, 0.08));
  }

  private suling(t: number, f: number, dur: number, vol: number) {
    const ctx = sfx.output!.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.04);
    g.gain.setValueAtTime(vol, t + Math.max(0.05, dur * 0.7));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.98);
    g.connect(this.bus!);
    const o = this.osc('sine', f, t, dur, g);
    // Slight scoop into the note plus vibrato, like a bamboo flute.
    o.frequency.setValueAtTime(f * 0.97, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 5.5;
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(f * 0.012, t + Math.min(0.25, dur));
    lfo.connect(depth).connect(o.frequency);
    lfo.start(t);
    lfo.stop(t + dur + 0.05);
    // a little breath on top
    this.osc('triangle', f * 2, t, dur, this.env(t, vol * 0.12, 0.04, dur * 0.9));
  }
}

export const music = new Music();
