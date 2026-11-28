// All sound is synthesized with WebAudio: mining thuds, placement clacks, hits, hurt cries, pickups,
// chaos horns, a boss growl and a generative ambient score that shifts with the region. No audio files.
export class AudioKit {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.musicTimer = null;
    this.musicStep = 0;
    this.muted = false;
    this.mode = 'forest';
    this.lastSound = {};
    this.throttleMs = { dig: 70, step: 140, hit: 45, coin: 40 };
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return false;
    try {
      this.ctx = new Ctor();
    } catch {
      return false;
    }
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.6;
    this.master.connect(this.ctx.destination);
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.7;
    this.sfxGain.connect(this.master);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.24;
    this.musicGain.connect(this.master);
    return true;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.6;
    return this.muted;
  }

  tone(freq, dur, type = 'sine', vol = 0.2, slide = 0, when = 0, dest = null) {
    if (!this.ensure() || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.02, dur * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(dest ?? this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur = 0.09, vol = 0.25, cutoff = 1400, when = 0) {
    if (!this.ensure() || this.muted) return;
    const sr = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, Math.max(1, Math.floor(sr * dur)), sr);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(this.ctx.currentTime + when);
  }

  play(name) {
    if (!this.ensure() || this.muted) return;
    // Repeated mining and footsteps would stack into noise: keep the bus clean.
    const gate = this.throttleMs[name];
    if (gate) {
      const now = performance.now();
      if (now - (this.lastSound[name] ?? 0) < gate) return;
      this.lastSound[name] = now;
    }
    switch (name) {
      case 'dig':
        this.noise(0.07, 0.3, 900);
        this.tone(120 + Math.random() * 40, 0.06, 'triangle', 0.12, 80);
        break;
      case 'break':
        this.noise(0.14, 0.36, 1600);
        this.tone(180, 0.12, 'square', 0.12, 90);
        break;
      case 'place':
        this.tone(150, 0.09, 'triangle', 0.24, 220);
        this.noise(0.04, 0.14, 700);
        break;
      case 'craft':
        this.tone(392, 0.1, 'triangle', 0.16);
        this.tone(523, 0.12, 'triangle', 0.14, 0, 0.07);
        this.tone(659, 0.18, 'triangle', 0.12, 0, 0.14);
        break;
      case 'step':
        this.noise(0.05, 0.09, 500);
        break;
      case 'jump':
        this.tone(300, 0.12, 'sine', 0.12, 520);
        break;
      case 'hit':
        this.tone(320, 0.09, 'square', 0.2, 90);
        this.noise(0.06, 0.2, 2200);
        break;
      case 'hurt':
        this.tone(220, 0.22, 'sawtooth', 0.22, 70);
        break;
      case 'coin':
        this.tone(880, 0.06, 'sine', 0.18);
        this.tone(1320, 0.1, 'sine', 0.16, 0, 0.05);
        break;
      case 'cache':
        this.tone(520, 0.1, 'triangle', 0.2);
        this.tone(780, 0.12, 'triangle', 0.18, 0, 0.08);
        this.tone(1040, 0.16, 'triangle', 0.16, 0, 0.16);
        break;
      case 'level':
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.24, 'triangle', 0.18, 0, i * 0.09));
        break;
      case 'chaos':
        [110, 146, 174].forEach((f, i) => this.tone(f, 1.1, 'sawtooth', 0.14, f * 0.6, i * 0.04));
        this.noise(0.8, 0.16, 300);
        break;
      case 'chaosEnd':
        [392, 523, 659].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.16, 0, i * 0.1));
        break;
      case 'boss':
        this.tone(64, 1.4, 'sawtooth', 0.28, 40);
        this.tone(96, 1.1, 'square', 0.14, 55, 0.1);
        this.noise(0.9, 0.2, 220);
        break;
      case 'ability':
        this.tone(420, 0.16, 'sawtooth', 0.18, 900);
        this.noise(0.12, 0.18, 2600);
        break;
      case 'win':
        [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.32, 'triangle', 0.2, 0, i * 0.13));
        break;
      case 'die':
        [392, 311, 262, 196].forEach((f, i) => this.tone(f, 0.34, 'sawtooth', 0.16, f * 0.7, i * 0.16));
        break;
      case 'ui':
        this.tone(660, 0.05, 'square', 0.08);
        break;
      case 'meteor':
        this.noise(0.7, 0.3, 600);
        this.tone(70, 0.6, 'sawtooth', 0.22, 30);
        break;
      case 'freeze':
        [1200, 1500, 900].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.09, f * 0.5, i * 0.12));
        break;
      default:
        break;
    }
  }

  startMusic(mode = 'forest') {
    if (!this.ensure()) return;
    this.mode = mode;
    if (this.musicTimer) return;
    const scales = {
      forest: [0, 2, 4, 7, 9, 12, 14, 16],
      desert: [0, 3, 5, 7, 10, 12, 15, 17],
      frost: [0, 2, 3, 7, 8, 12, 14, 15],
      ember: [0, 1, 5, 6, 8, 12, 13, 17],
      hollow: [0, 3, 7, 10, 12, 15, 19, 22],
      sky: [0, 4, 7, 11, 12, 16, 19, 23],
    };
    const root = 130.81;
    const playStep = () => {
      if (this.muted) return;
      const scale = scales[this.mode] ?? scales.forest;
      const step = this.musicStep;
      const deg = scale[(step * 3 + (step % 2)) % scale.length];
      const freq = root * Math.pow(2, deg / 12);
      this.tone(freq, 1.4, 'triangle', 0.09, 0, 0, this.musicGain);
      if (step % 4 === 0) {
        const chordRoot = root * Math.pow(2, scale[(step / 4) % 4 === 0 ? 0 : 3] / 12);
        this.tone(chordRoot, 3.6, 'sine', 0.07, 0, 0, this.musicGain);
        this.tone(chordRoot * 1.5, 3.6, 'sine', 0.045, 0, 0, this.musicGain);
      }
      if (step % 8 === 6) this.tone(freq * 2, 0.3, 'sine', 0.05, 0, 0, this.musicGain);
      this.musicStep = (step + 1) % 64;
    };
    playStep();
    this.musicTimer = window.setInterval(playStep, 1600);
  }

  stopMusic() {
    if (this.musicTimer) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
  }

  setRegion(mode) {
    this.mode = mode;
  }
}
