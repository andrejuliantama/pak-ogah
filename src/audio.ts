// Tiny synth so the prototype needs no audio files.

class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private last: Record<string, number> = {};

  unlock() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  /** Shared with the music player. Null until the first click or key press. */
  get output(): { ctx: AudioContext; out: GainNode } | null {
    return this.ctx && this.master ? { ctx: this.ctx, out: this.master } : null;
  }

  private ready(name: string, cooldown: number): AudioContext | null {
    if (!this.ctx || !this.master) return null;
    const now = this.ctx.currentTime;
    if ((this.last[name] ?? -99) > now - cooldown) return null;
    this.last[name] = now;
    return this.ctx;
  }

  private tone(ctx: AudioContext, freq: number, dur: number, type: OscillatorType, vol: number, delay = 0, slideTo?: number) {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  /** Vehicle horn: a two-note chord through a lowpass, in "TIIN TIIN" pulses. */
  honk(kind = 'car') {
    const c = this.ready('honk_' + kind, 0.18);
    if (!c) return;
    const horns: Record<string, { f: number; pulses: [number, number][]; type: OscillatorType; vol: number }> = {
      motor: { f: 470, pulses: [[0, 0.08], [0.12, 0.08], [0.24, 0.08]], type: 'square', vol: 0.07 },
      car: { f: 360, pulses: [[0, 0.13], [0.19, 0.32]], type: 'sawtooth', vol: 0.09 },
      angkot: { f: 520, pulses: [[0, 0.1], [0.15, 0.1], [0.3, 0.25]], type: 'square', vol: 0.07 },
      truck: { f: 175, pulses: [[0, 0.65]], type: 'sawtooth', vol: 0.12 },
    };
    const profile = kind === 'truck' ? 'truck' : kind === 'motor' ? 'motor' : kind === 'angkot' || kind === 'bajaj' ? 'angkot' : 'car';
    const h = horns[profile];
    const f = h.f * (0.94 + Math.random() * 0.12); // every driver's horn is a bit different
    const t0 = c.currentTime;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2400;
    lp.connect(this.master!);
    for (const [start, dur] of h.pulses) {
      const t = t0 + start;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(h.vol, t + 0.012);
      g.gain.setValueAtTime(h.vol, t + dur - 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      g.connect(lp);
      for (const mult of [1, 1.26]) {
        const o = c.createOscillator();
        o.type = h.type;
        o.frequency.value = f * mult;
        o.detune.value = Math.random() * 12 - 6;
        o.connect(g);
        o.start(t);
        o.stop(t + dur + 0.02);
      }
    }
  }

  coin() {
    const c = this.ready('coin', 0.05);
    if (!c) return;
    this.tone(c, 988, 0.08, 'square', 0.05);
    this.tone(c, 1319, 0.18, 'square', 0.05, 0.07);
  }

  whistle(long = false) {
    const c = this.ready('whistle', 0.12);
    if (!c) return;
    const t = c.currentTime;
    const dur = long ? 0.45 : 0.16;
    const o = c.createOscillator();
    const lfo = c.createOscillator();
    const lfoGain = c.createGain();
    const g = c.createGain();
    o.frequency.value = 2650;
    lfo.frequency.value = 32;
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.06, t + 0.015);
    g.gain.setValueAtTime(0.06, t + dur - 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t);
    lfo.start(t);
    o.stop(t + dur + 0.02);
    lfo.stop(t + dur + 0.02);
  }

  crash() {
    const c = this.ready('crash', 0.1);
    if (!c) return;
    const t = c.currentTime;
    const len = Math.floor(c.sampleRate * 0.6);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(3000, t);
    f.frequency.exponentialRampToValueAtTime(200, t + 0.5);
    const g = c.createGain();
    g.gain.value = 0.35;
    src.connect(f).connect(g).connect(this.master!);
    src.start(t);
    this.tone(c, 120, 0.35, 'sine', 0.3, 0, 40);
  }

  bad() {
    const c = this.ready('bad', 0.2);
    if (!c) return;
    this.tone(c, 220, 0.25, 'sawtooth', 0.04, 0, 140);
  }
}

export const sfx = new Sfx();
