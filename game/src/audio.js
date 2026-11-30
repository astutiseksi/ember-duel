// EMBER DUEL — synthesized sound. No audio files: every effect is an oscillator
// or a burst of filtered noise made on the spot. The context is created lazily
// on the first user gesture (browsers refuse audio before one), and every call
// is a no-op until then, so staged screenshots and autoplay policies stay safe.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  tone(freq, dur, { type = 'square', vol = 0.2, slide = 0, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, { vol = 0.25, freq = 1200, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.8;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  swing(heavy) {
    this.noise(heavy ? 0.16 : 0.09, { vol: 0.12, freq: heavy ? 700 : 1100 });
  }

  hit(heavy) {
    this.noise(heavy ? 0.2 : 0.11, { vol: 0.3, freq: heavy ? 300 : 480 });
    this.tone(heavy ? 90 : 130, 0.12, { type: 'sine', vol: 0.35, slide: -40 });
  }

  blocked() {
    this.tone(220, 0.07, { type: 'square', vol: 0.12 });
    this.noise(0.06, { vol: 0.1, freq: 2000 });
  }

  jump() {
    this.tone(280, 0.14, { type: 'sine', vol: 0.1, slide: 260 });
  }

  special() {
    this.tone(160, 0.3, { type: 'sawtooth', vol: 0.2, slide: 640 });
    this.noise(0.3, { vol: 0.16, freq: 900 });
  }

  roundCall() {
    this.tone(392, 0.12, { type: 'square', vol: 0.16 });
    this.tone(392, 0.12, { type: 'square', vol: 0.16, delay: 0.16 });
  }

  fightCall() {
    this.tone(523, 0.1, { type: 'square', vol: 0.18 });
    this.tone(784, 0.22, { type: 'square', vol: 0.2, delay: 0.1 });
  }

  ko() {
    this.tone(196, 0.5, { type: 'sawtooth', vol: 0.25, slide: -120 });
    this.noise(0.45, { vol: 0.3, freq: 220 });
    this.tone(65, 0.6, { type: 'sine', vol: 0.4, delay: 0.05, slide: -20 });
  }

  select() {
    this.tone(660, 0.08, { type: 'square', vol: 0.14 });
  }
}
