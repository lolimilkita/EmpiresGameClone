type OscType = OscillatorType;

const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

export class AudioEngine {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  sfxBus: GainNode | null = null;
  musicBus: GainNode | null = null;
  noiseBuf: AudioBuffer | null = null;
  sfxOn = true;
  musicOn = true;
  musicTimer: number | null = null;
  nextNoteTime = 0;
  step = 0;
  lastPlay: Record<string, number> = {};

  constructor() {
    try {
      const m = localStorage.getItem('aok_audio');
      if (m) {
        const p = JSON.parse(m);
        this.sfxOn = p.sfx !== false;
        this.musicOn = p.music !== false;
      }
    } catch {
      /* ignore */
    }
  }

  save(): void {
    try {
      localStorage.setItem('aok_audio', JSON.stringify({ sfx: this.sfxOn, music: this.musicOn }));
    } catch {
      /* ignore */
    }
  }

  init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(this.ctx.destination);
    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = this.sfxOn ? 0.6 : 0;
    this.sfxBus.connect(this.master);
    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = this.musicOn ? 0.3 : 0;
    this.musicBus.connect(this.master);
    // 1 second of white noise
    const len = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    if (this.musicOn) this.startMusic();
  }

  setSfx(on: boolean): void {
    this.sfxOn = on;
    if (this.sfxBus && this.ctx) this.sfxBus.gain.setTargetAtTime(on ? 0.6 : 0, this.ctx.currentTime, 0.03);
    this.save();
  }
  setMusic(on: boolean): void {
    this.musicOn = on;
    this.save();
    if (!this.ctx || !this.musicBus) return;
    this.musicBus.gain.setTargetAtTime(on ? 0.3 : 0, this.ctx.currentTime, 0.2);
    if (on) this.startMusic();
  }

  private tone(freq: number, opts: { to?: number; dur?: number; type?: OscType; vol?: number; when?: number; attack?: number; bus?: GainNode | null; lp?: number; detune?: number } = {}): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t0 = ctx.currentTime + (opts.when ?? 0);
    const dur = opts.dur ?? 0.15;
    const osc = ctx.createOscillator();
    osc.type = opts.type ?? 'triangle';
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (opts.to !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), t0 + dur);
    if (opts.detune) osc.detune.value = opts.detune;
    const gain = ctx.createGain();
    const vol = opts.vol ?? 0.1;
    const atk = opts.attack ?? 0.006;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + atk);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node: AudioNode = osc;
    if (opts.lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = opts.lp;
      f.Q.value = 0.7;
      osc.connect(f);
      node = f;
    }
    node.connect(gain);
    gain.connect(opts.bus ?? this.sfxBus ?? ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  private noise(opts: { dur?: number; vol?: number; when?: number; filter?: BiquadFilterType; freq?: number; q?: number; freqTo?: number } = {}): void {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuf) return;
    const t0 = ctx.currentTime + (opts.when ?? 0);
    const dur = opts.dur ?? 0.12;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = opts.filter ?? 'bandpass';
    f.frequency.setValueAtTime(opts.freq ?? 1200, t0);
    if (opts.freqTo) f.frequency.exponentialRampToValueAtTime(opts.freqTo, t0 + dur);
    f.Q.value = opts.q ?? 0.9;
    const gain = ctx.createGain();
    const vol = opts.vol ?? 0.12;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f);
    f.connect(gain);
    gain.connect(this.sfxBus ?? ctx.destination);
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + dur + 0.03);
  }

  play(name: string): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxOn) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const now = performance.now();
    const limits: Record<string, number> = {
      click: 25,
      select: 40,
      ack: 50,
      move: 70,
      attack: 90,
      sword: 80,
      bow: 85,
      hammer: 100,
      deposit: 110,
      death: 110,
      alert: 1500,
      build: 100,
      buildDone: 120,
      unitReady: 180,
      error: 200,
    };
    const lim = limits[name] ?? 50;
    if (now - (this.lastPlay[name] ?? 0) < lim) return;
    this.lastPlay[name] = now;

    switch (name) {
      case 'click':
        this.tone(640, { to: 480, dur: 0.045, type: 'triangle', vol: 0.06 });
        break;
      case 'select':
        this.tone(520, { to: 760, dur: 0.07, type: 'sine', vol: 0.08 });
        break;
      case 'ack':
        this.tone(430, { to: 520, dur: 0.06, type: 'triangle', vol: 0.07 });
        break;
      case 'move':
        this.tone(330, { dur: 0.06, type: 'triangle', vol: 0.07 });
        this.tone(470, { dur: 0.08, type: 'triangle', vol: 0.07, when: 0.07 });
        break;
      case 'attack':
        this.tone(200, { to: 260, dur: 0.1, type: 'sawtooth', vol: 0.07, lp: 900 });
        this.noise({ dur: 0.1, vol: 0.06, freq: 900, filter: 'bandpass' });
        break;
      case 'sword':
        this.noise({ dur: 0.07, vol: 0.11, filter: 'bandpass', freq: 1900, q: 1.4 });
        this.tone(2350, { to: 900, dur: 0.075, type: 'triangle', vol: 0.055 });
        this.tone(150, { to: 80, dur: 0.07, type: 'sine', vol: 0.07 });
        break;
      case 'bow':
        this.noise({ dur: 0.08, vol: 0.07, filter: 'bandpass', freq: 1500, freqTo: 700, q: 1.2 });
        this.tone(280, { to: 170, dur: 0.09, type: 'triangle', vol: 0.05 });
        break;
      case 'hammer':
        this.noise({ dur: 0.045, vol: 0.09, filter: 'bandpass', freq: 1700, q: 1.6 });
        this.tone(300, { to: 170, dur: 0.055, type: 'square', vol: 0.028, lp: 800 });
        break;
      case 'build':
        this.noise({ dur: 0.16, vol: 0.16, filter: 'lowpass', freq: 380 });
        this.tone(150, { to: 75, dur: 0.16, type: 'sine', vol: 0.14 });
        break;
      case 'buildDone':
        this.tone(523.25, { dur: 0.22, type: 'triangle', vol: 0.09 });
        this.tone(659.25, { dur: 0.24, type: 'triangle', vol: 0.085, when: 0.07 });
        this.tone(783.99, { dur: 0.3, type: 'triangle', vol: 0.09, when: 0.14 });
        break;
      case 'deposit':
        this.tone(920, { dur: 0.06, type: 'triangle', vol: 0.05 });
        this.tone(1280, { dur: 0.08, type: 'triangle', vol: 0.045, when: 0.035 });
        break;
      case 'popUp':
        this.tone(440, { to: 660, dur: 0.12, type: 'sine', vol: 0.08 });
        break;
      case 'unitReady':
        this.tone(659.25, { dur: 0.1, type: 'triangle', vol: 0.06 });
        this.tone(880, { dur: 0.14, type: 'triangle', vol: 0.06, when: 0.07 });
        break;
      case 'trainDone':
        this.tone(587.33, { dur: 0.1, type: 'triangle', vol: 0.07 });
        this.tone(783.99, { dur: 0.14, type: 'triangle', vol: 0.07, when: 0.08 });
        break;
      case 'error':
        this.tone(165, { dur: 0.09, type: 'square', vol: 0.035, lp: 600 });
        this.tone(138, { dur: 0.12, type: 'square', vol: 0.035, lp: 600, when: 0.09 });
        break;
      case 'death':
        this.tone(180, { to: 70, dur: 0.24, type: 'sawtooth', vol: 0.06, lp: 600 });
        this.noise({ dur: 0.1, vol: 0.06, filter: 'lowpass', freq: 500 });
        break;
      case 'collapse':
        this.noise({ dur: 0.75, vol: 0.24, filter: 'lowpass', freq: 420, freqTo: 100 });
        this.tone(90, { to: 34, dur: 0.7, type: 'sine', vol: 0.22 });
        this.noise({ dur: 0.25, vol: 0.12, filter: 'bandpass', freq: 900, q: 0.7, when: 0.08 });
        break;
      case 'alert':
        this.hornNote(392, 0.28, 0.085, 0);
        this.hornNote(311.13, 0.34, 0.085, 0.22);
        break;
      case 'warhorn':
        this.hornNote(146.83, 0.85, 0.12, 0);
        this.hornNote(220, 0.8, 0.05, 0.03);
        this.hornNote(174.61, 0.4, 0.07, 0.55);
        break;
      case 'ageStart':
        this.hornNote(261.63, 0.3, 0.07, 0);
        this.hornNote(329.63, 0.3, 0.07, 0.18);
        this.hornNote(392, 0.45, 0.075, 0.36);
        break;
      case 'ageUp': {
        const notes = [392, 523.25, 659.25, 783.99, 1046.5];
        notes.forEach((n, i) => {
          this.tone(n, { dur: 0.3, type: 'triangle', vol: 0.1, when: i * 0.11 });
          this.tone(n / 2, { dur: 0.32, type: 'sawtooth', vol: 0.035, when: i * 0.11, lp: 1600 });
        });
        this.tone(261.63, { dur: 1.4, type: 'sine', vol: 0.07, when: 0.1, attack: 0.2 });
        this.tone(392, { dur: 1.4, type: 'sine', vol: 0.05, when: 0.1, attack: 0.2 });
        this.tone(523.25, { dur: 1.5, type: 'triangle', vol: 0.055, when: 0.55, attack: 0.1 });
        break;
      }
      case 'victory': {
        const seq = [293.66, 369.99, 440, 587.33, 739.99, 880];
        seq.forEach((n, i) => {
          this.tone(n, { dur: 0.34, type: 'triangle', vol: 0.11, when: i * 0.13 });
          this.tone(n / 2, { dur: 0.36, type: 'sawtooth', vol: 0.035, when: i * 0.13, lp: 1500 });
        });
        [293.66, 440, 587.33, 739.99].forEach((n) => this.tone(n, { dur: 1.8, type: 'triangle', vol: 0.055, when: 0.85, attack: 0.08 }));
        break;
      }
      case 'defeat':
        [349.23, 311.13, 261.63, 196].forEach((n, i) => {
          this.tone(n, { dur: 0.5, type: 'triangle', vol: 0.095, when: i * 0.3 });
          this.tone(n / 2, { dur: 0.55, type: 'sawtooth', vol: 0.035, when: i * 0.3, lp: 900 });
        });
        this.tone(65.4, { dur: 2, type: 'sine', vol: 0.1, when: 0.2, attack: 0.2 });
        break;
      default:
        break;
    }
  }

  private hornNote(freq: number, dur: number, vol: number, when: number): void {
    this.tone(freq, { dur, type: 'sawtooth', vol, when, lp: 900, attack: 0.04 });
    this.tone(freq * 1.5, { dur, type: 'triangle', vol: vol * 0.5, when, attack: 0.04 });
    this.tone(freq * 2, { dur: dur * 0.9, type: 'sawtooth', vol: vol * 0.22, when, lp: 1200, attack: 0.05 });
  }

  // ---------------------------------------------------------------------------
  //  Generative medieval ambience
  // ---------------------------------------------------------------------------
  startMusic(): void {
    if (!this.ctx || !this.musicOn) return;
    if (this.musicTimer !== null) return;
    this.nextNoteTime = this.ctx.currentTime + 0.15;
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 180);
  }

  stopMusicScheduler(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private scheduleMusic(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus) return;
    if (ctx.state !== 'running') return;
    while (this.nextNoteTime < ctx.currentTime + 0.45) {
      this.scheduleStep(this.step, this.nextNoteTime);
      this.step++;
      this.nextNoteTime += 0.43;
    }
  }

  private scheduleStep(step: number, when: number): void {
    const ctx = this.ctx;
    const bus = this.musicBus;
    if (!ctx || !bus || !this.musicOn) return;
    const bar = Math.floor(step / 8) % 4;
    const pos = step % 8;
    // D Dorian / minor modal progression: Dm, C, G, Dm (with colours)
    const chords = [
      { root: 50, tones: [62, 65, 69, 74] }, // Dm
      { root: 48, tones: [60, 64, 67, 72] }, // C
      { root: 43, tones: [55, 59, 62, 67] }, // G
      { root: 50, tones: [62, 65, 69, 76] }, // Dm(add9)
    ];
    const ch = chords[bar];
    const patterns = [
      [0, 2, 3, 2, 1, 2, 3, 2],
      [0, 1, 2, 3, 2, 1, 2, -1],
      [0, 2, 1, 3, 2, 3, 1, 2],
      [0, 2, 3, 1, 2, 3, 2, -1],
    ];
    const pat = patterns[(Math.floor(step / 8) + bar) % patterns.length];
    const idx = pat[pos];
    // soft pad chord at bar start
    if (pos === 0) {
      for (const m of ch.tones.slice(0, 3)) {
        this.pad(mtof(m - 12), when, 2.9, 0.03);
      }
      // bass pluck
      this.pluck(mtof(ch.root - 12), when, 0.11, 1.3, true);
      this.pluck(mtof(ch.root), when + 0.01, 0.055, 1.1, true);
    }
    if (pos === 4) {
      this.pluck(mtof(ch.root - 5), when, 0.06, 0.9, true);
    }
    // melody pluck
    if (idx >= 0) {
      const m = ch.tones[idx] + 12;
      const vel = 0.08 + ((step * 7) % 5) * 0.007;
      this.pluck(mtof(m), when, vel, 0.8, false);
      if (pos === 0 || pos === 4) {
        this.pluck(mtof(m - 12), when, vel * 0.5, 0.9, false);
      }
    }
    // occasional high echo
    if (pos === 6 && (step + bar) % 3 === 0) {
      const m = ch.tones[(idx + 2) % ch.tones.length] + 24;
      this.pluck(mtof(m), when + 0.2, 0.028, 0.7, false);
    }
  }

  private pluck(freq: number, when: number, vol: number, dur: number, low: boolean): void {
    const ctx = this.ctx;
    const bus = this.musicBus;
    if (!ctx || !bus) return;
    const osc = ctx.createOscillator();
    osc.type = low ? 'sine' : 'triangle';
    osc.frequency.value = freq;
    const osc2 = ctx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.value = freq * 2.002;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(low ? 520 : 2100, when);
    filt.frequency.exponentialRampToValueAtTime(low ? 180 : 620, when + dur);
    filt.Q.value = 0.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vol, when + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    const g2 = ctx.createGain();
    g2.gain.value = low ? 0.0 : 0.16;
    osc.connect(filt);
    osc2.connect(g2);
    g2.connect(filt);
    filt.connect(g);
    g.connect(bus);
    osc.start(when);
    osc.stop(when + dur + 0.05);
    if (!low) {
      osc2.start(when);
      osc2.stop(when + dur + 0.05);
    }
  }

  private pad(freq: number, when: number, dur: number, vol: number): void {
    const ctx = this.ctx;
    const bus = this.musicBus;
    if (!ctx || !bus) return;
    for (const det of [-4, 4]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = det;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(vol, when + 1.1);
      g.gain.linearRampToValueAtTime(vol * 0.75, when + dur * 0.7);
      g.gain.linearRampToValueAtTime(0.0001, when + dur);
      osc.connect(g);
      g.connect(bus);
      osc.start(when);
      osc.stop(when + dur + 0.05);
    }
  }
}
