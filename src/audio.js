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

  playMove() {
    this._tone({ freq: 310, endFreq: 340, duration: 0.04, type: 'sine', volume: 0.035 });
  }

  playRotate() {
    this._tone({ freq: 440, endFreq: 560, duration: 0.055, type: 'triangle', volume: 0.05 });
  }

  playSoftDrop() {
    this._tone({ freq: 210, endFreq: 185, duration: 0.035, type: 'sine', volume: 0.03 });
  }

  playLock() {
    this._tone({ freq: 175, endFreq: 95, duration: 0.095, type: 'triangle', volume: 0.085, attack: 0.004 });
    this._tone({ freq: 260, endFreq: 180, duration: 0.05, type: 'sine', volume: 0.035, delay: 0.01 });
  }

  playHardDrop() {
    this._tone({ freq: 230, endFreq: 85, duration: 0.12, type: 'triangle', volume: 0.11, attack: 0.003 });
    this._tone({ freq: 420, endFreq: 200, duration: 0.06, type: 'sine', volume: 0.045 });
  }

  playClear(linesCleared = 1, combo = 1) {
    // Warm rising pentatonic/major harmonic chime
    const semitoneShift = Math.min(combo - 1, 6) * 2;
    const base = 440 * Math.pow(2, semitoneShift / 12);
    const ratios = linesCleared >= 4 ? [1, 1.25, 1.5, 2] : linesCleared >= 2 ? [1, 1.25, 1.5, 1.875] : [1, 1.25, 1.5];

    ratios.forEach((ratio, idx) => {
      this._tone({
        freq: base * ratio,
        duration: 0.18 + idx * 0.03,
        type: idx === ratios.length - 1 ? 'sine' : 'triangle',
        volume: 0.08,
        delay: idx * 0.055,
      });
    });
  }

  playLevelComplete() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this._tone({
        freq,
        duration: idx === notes.length - 1 ? 0.34 : 0.15,
        type: idx === notes.length - 1 ? 'sine' : 'triangle',
        volume: 0.095,
        delay: idx * 0.08,
      });
    });
  }

  playGameOver() {
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((freq, idx) => {
      this._tone({
        freq,
        duration: idx === notes.length - 1 ? 0.36 : 0.16,
        type: 'sine',
        volume: 0.075,
        delay: idx * 0.11,
      });
    });
  }
}
