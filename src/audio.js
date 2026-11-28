export class SoundFX {
  constructor(initialMuted = false) {
    this.muted = Boolean(initialMuted);
    this.ctx = null;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  isMuted() {
    return this.muted;
  }

  _ensureContext() {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone({
    freq,
    endFreq = null,
    duration = 0.08,
    type = 'sine',
    volume = 0.06,
    delay = 0,
    attack = 0.008,
  }) {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playPickup() {
    this._tone({ freq: 340, endFreq: 420, duration: 0.055, type: 'sine', volume: 0.045 });
  }

  playPlace() {
    this._tone({ freq: 210, endFreq: 130, duration: 0.085, type: 'triangle', volume: 0.08, attack: 0.004 });
    this._tone({ freq: 320, endFreq: 260, duration: 0.05, type: 'sine', volume: 0.035, delay: 0.01 });
  }

  playInvalid() {
    this._tone({ freq: 165, endFreq: 120, duration: 0.09, type: 'sawtooth', volume: 0.035 });
  }

  playClear(linesCleared = 1, combo = 1) {
    const semitoneShift = Math.min(combo - 1, 6) * 2;
    const base = 440 * Math.pow(2, semitoneShift / 12);
    const ratios =
      linesCleared >= 3 ? [1, 1.25, 1.5, 2] : linesCleared >= 2 ? [1, 1.25, 1.5, 1.875] : [1, 1.25, 1.5];

    ratios.forEach((ratio, idx) => {
      this._tone({
        freq: base * ratio,
        duration: 0.17 + idx * 0.03,
        type: idx === ratios.length - 1 ? 'sine' : 'triangle',
        volume: 0.08,
        delay: idx * 0.05,
      });
    });
  }

  playGemCollect() {
    this._tone({ freq: 880, endFreq: 1174.66, duration: 0.12, type: 'sine', volume: 0.075, delay: 0.04 });
    this._tone({ freq: 1318.5, duration: 0.18, type: 'sine', volume: 0.07, delay: 0.11 });
  }

  playGoalComplete() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this._tone({
        freq,
        duration: idx === notes.length - 1 ? 0.34 : 0.14,
        type: idx === notes.length - 1 ? 'sine' : 'triangle',
        volume: 0.095,
        delay: idx * 0.075,
      });
    });
  }

  playGameOver() {
    const notes = [370, 329.63, 293.66, 246.94];
    notes.forEach((freq, idx) => {
      this._tone({
        freq,
        duration: idx === notes.length - 1 ? 0.34 : 0.15,
        type: 'sine',
        volume: 0.075,
        delay: idx * 0.11,
      });
    });
  }
}
