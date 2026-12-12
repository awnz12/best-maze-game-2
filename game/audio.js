// Tideglass Labyrinth — original synthesized sound, no audio files.
// A soft sonar ping for shards, a low bell for the gate, watery steps and a
// cold wisp sting, all from oscillators so the game loads nothing.

export class TideAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    amp.gain.setValueAtTime(0, t0);
    amp.gain.linearRampToValueAtTime(gain, t0 + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  step() { this.tone(180 + Math.random() * 40, 0.09, 'sine', 0.018, 110); }
  shard(n) { this.tone(660 + n * 160, 0.5, 'sine', 0.09); this.tone(1320 + n * 320, 0.7, 'sine', 0.05, null, 0.07); }
  gateOpen() { this.tone(196, 1.4, 'triangle', 0.12); this.tone(294, 1.4, 'triangle', 0.09, null, 0.12); this.tone(392, 1.6, 'sine', 0.08, null, 0.24); }
  sting() { this.tone(880, 0.35, 'sawtooth', 0.05, 220); }
  flare() { this.tone(440, 0.6, 'sine', 0.06, 1180); }
  dash() { this.tone(300, 0.22, 'sine', 0.04, 640); }
  denied() { this.tone(160, 0.25, 'square', 0.035, 120); }
  win() { [392, 494, 587, 784].forEach((f, i) => this.tone(f, 0.9, 'triangle', 0.09, null, i * 0.16)); }
  lose() { [330, 262, 196].forEach((f, i) => this.tone(f, 0.8, 'triangle', 0.08, null, i * 0.2)); }
}
