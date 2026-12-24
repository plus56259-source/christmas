// Gentle Web Audio music box carol synthesizer

const MELODY: Array<[number, number, number]> = [
  [392.0, 1.5, 196.0], [440.0, 0.5, 0], [392.0, 1.0, 261.63], [329.63, 3.0, 0],
  [392.0, 1.5, 196.0], [440.0, 0.5, 0], [392.0, 1.0, 261.63], [329.63, 3.0, 0],
  [587.33, 2.0, 196.0], [587.33, 1.0, 246.94], [493.88, 3.0, 0],
  [523.25, 2.0, 196.0], [523.25, 1.0, 261.63], [392.0, 3.0, 0],
  [440.0, 2.0, 174.61], [440.0, 1.0, 220.0], [523.25, 1.5, 0], [493.88, 0.5, 0], [440.0, 1.0, 0],
  [392.0, 1.5, 196.0], [440.0, 0.5, 0], [392.0, 1.0, 261.63], [329.63, 3.0, 0],
  [587.33, 2.0, 196.0], [587.33, 1.0, 246.94], [698.46, 1.5, 0], [587.33, 0.5, 0], [493.88, 1.0, 0],
  [523.25, 3.0, 261.63], [659.25, 3.0, 0],
  [523.25, 1.5, 196.0], [392.0, 0.5, 0], [329.63, 1.0, 0],
  [392.0, 1.5, 196.0], [349.23, 0.5, 0], [293.66, 1.0, 0],
  [261.63, 5.5, 130.81], [0, 1.5, 0]
];

export class MusicBoxPlayer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private playing = false;
  private noteTimer: number | null = null;
  private chimeTimers: number[] = [];
  private step = 0;

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    this.ctx = new Ctor();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.14;

    const delay = this.ctx.createDelay(1.0);
    delay.delayTime.value = 0.34;
    const fb = this.ctx.createGain();
    fb.gain.value = 0.24;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1900;

    this.masterGain.connect(this.ctx.destination);
    this.masterGain.connect(delay);
    delay.connect(lp);
    lp.connect(fb);
    fb.connect(delay);
    lp.connect(this.ctx.destination);
    return this.ctx;
  }

  public playTone(freq: number, dur: number, vol = 0.2): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || !freq) return;
    const now = ctx.currentTime;

    const o1 = ctx.createOscillator();
    o1.type = 'sine';
    o1.frequency.setValueAtTime(freq, now);

    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.setValueAtTime(freq * 2, now);

    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.exponentialRampToValueAtTime(vol, now + 0.02);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(dur * 1.45, 1.15));

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, now);
    g2.gain.exponentialRampToValueAtTime(vol * 0.11, now + 0.014);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(dur * 0.6, 0.45));

    o1.connect(g1);
    o2.connect(g2);
    g1.connect(master);
    g2.connect(master);

    o1.start(now);
    o2.start(now);
    const stopAt = now + Math.max(dur * 1.55, 1.35);
    o1.stop(stopAt);
    o2.stop(stopAt);
  }

  public playOpenChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    this.clearChimeTimers();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      const id = window.setTimeout(() => this.playTone(f, 0.85, 0.13), idx * 65);
      this.chimeTimers.push(id);
    });
  }

  public playSparkle(freq: number): void {
    if (!this.ctx || !this.playing) return;
    this.playTone(freq, 0.45, 0.09);
  }

  private clearChimeTimers(): void {
    this.chimeTimers.forEach((id) => window.clearTimeout(id));
    this.chimeTimers = [];
  }

  private scheduleNext(): void {
    if (!this.playing || !this.ctx) return;
    const [f, b, bass] = MELODY[this.step];
    const dur = b * 0.6;
    if (f > 0) this.playTone(f, dur, 0.2);
    if (bass > 0) this.playTone(bass, dur * 1.4, 0.09);
    this.step = (this.step + 1) % MELODY.length;
    this.noteTimer = window.setTimeout(() => this.scheduleNext(), dur * 1000);
  }

  public setEnabled(enabled: boolean): void {
    if (enabled) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      if (this.masterGain) {
        this.masterGain.gain.setTargetAtTime(0.14, ctx.currentTime, 0.18);
      }
      if (!this.playing) {
        this.playing = true;
        if (this.noteTimer !== null) window.clearTimeout(this.noteTimer);
        this.scheduleNext();
      }
    } else {
      this.playing = false;
      if (this.noteTimer !== null) {
        window.clearTimeout(this.noteTimer);
        this.noteTimer = null;
      }
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
      }
    }
  }

  public dispose(): void {
    this.setEnabled(false);
    this.clearChimeTimers();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
    }
  }
}
