// Every sound in BLOCKVERSE is synthesized at runtime with WebAudio: no audio files,
// no network. A small sequencer plays a drifting pad; actions get short, readable cues.

const NOTES = [0, 2, 4, 7, 9, 12, 14, 16];

export class Audio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.timer = null;
    this.step = 0;
    this.mood = 'calm';
    this.started = false;
  }

  /** Create the context on the first real gesture. Safe to call often. */
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      this.startMusic();
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  /** A single shaped tone. */
  tone(freq, duration = 0.14, type = 'sine', volume = 0.2, slide = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide !== 0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + duration);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + duration + 0.03);
  }

  /** A burst of filtered noise, for hits and craters. */
  noise(duration = 0.2, volume = 0.16, cutoff = 900) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const length = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(t);
  }

  /** Named cues for the game's actions. */
  sfx(name) {
    if (!this.ctx) return;
    switch (name) {
      case 'mine': this.tone(220 + Math.random() * 60, 0.07, 'square', 0.08, -60); break;
      case 'break': this.noise(0.12, 0.14, 700); break;
      case 'place': this.tone(330, 0.08, 'triangle', 0.1, 30); break;
      case 'jump': this.tone(420, 0.09, 'sine', 0.07, 180); break;
      case 'hurt': this.tone(150, 0.25, 'sawtooth', 0.16, -80); this.noise(0.16, 0.1, 400); break;
      case 'kill': this.tone(520, 0.12, 'square', 0.1, -200); break;
      case 'pickup': this.tone(660, 0.09, 'sine', 0.1, 220); break;
      case 'level': [523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, 0.2, 'triangle', 0.14), i * 110)); break;
      case 'chaos': this.tone(90, 0.9, 'sawtooth', 0.14, 120); this.noise(0.7, 0.12, 300); break;
      case 'boss': this.tone(60, 1.4, 'sawtooth', 0.18, 40); this.noise(1.2, 0.14, 220); break;
      case 'portal': this.tone(440, 0.4, 'sine', 0.1, 400); break;
      case 'meteor': this.tone(110, 0.5, 'triangle', 0.12, -70); this.noise(0.4, 0.1, 500); break;
      case 'reward': [392, 523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, 0.18, 'sine', 0.12), i * 90)); break;
      case 'click': this.tone(520, 0.05, 'sine', 0.06); break;
      case 'win': [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 'triangle', 0.14), i * 140)); break;
      default: this.tone(300, 0.08, 'sine', 0.07);
    }
  }

  /** Drifting pad, one note every half second, in the current mood's scale. */
  startMusic() {
    if (!this.ctx || this.timer) return;
    this.started = true;
    this.step = 0;
    this.timer = setInterval(() => {
      if (!this.ctx || this.muted) return;
      this.step += 1;
      const scale = this.mood === 'boss' ? [0, 1, 3, 6, 8, 10] : NOTES;
      const root = this.mood === 'boss' ? 98 : 147;
      if (this.step % 2 === 1) return;
      const note = scale[(this.step / 2) % scale.length];
      const freq = root * Math.pow(2, note / 12);
      this.tone(freq, 0.55, 'sine', 0.045);
      if (this.step % 8 === 0) this.tone(freq / 2, 1.1, 'triangle', 0.035);
    }, 480);
  }

  setMood(mood) {
    this.mood = mood;
  }
}
