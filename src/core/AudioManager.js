export class AudioManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this.adPaused = false;
    this.hiddenPaused = false;

    this.machineOsc = null;
    this.machineLfo = null;
    this.machineGain = null;
    this.machineActive = false;

    this.coinCombo = 0;
    this.lastCoinTime = 0;
    this.noiseBuffer = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !this._isEffectivelyMuted()) {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this._isEffectivelyMuted() ? 0 : 0.45;
    this.masterGain.connect(this.ctx.destination);

    // Pre-generate short white noise buffer for crit shimmer
    const sampleRate = this.ctx.sampleRate;
    const len = Math.floor(sampleRate * 0.25);
    this.noiseBuffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  _isEffectivelyMuted() {
    return this.muted || this.adPaused || this.hiddenPaused;
  }

  _syncGain() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const target = this._isEffectivelyMuted() ? 0 : 0.45;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(target, now, 0.02);

    if (this._isEffectivelyMuted()) {
      this.setMachineActive(false);
      if (this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } else if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    this._syncGain();
    return this.muted;
  }

  setAdPaused(paused) {
    this.adPaused = paused;
    this._syncGain();
  }

  setHiddenPaused(paused) {
    this.hiddenPaused = paused;
    this._syncGain();
  }

  setMachineActive(active, intensity = 1) {
    if (!this.ctx || !this.masterGain || this._isEffectivelyMuted()) {
      active = false;
    }

    if (active && !this.machineActive) {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(92, now);

      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(16, now);

      const lfoGain = this.ctx.createGain();
      lfoGain.gain.setValueAtTime(9, now);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(620, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.08 * intensity, now + 0.04);

      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      lfo.start(now);

      this.machineOsc = osc;
      this.machineLfo = lfo;
      this.machineGain = gain;
      this.machineActive = true;
    } else if (active && this.machineActive && this.machineOsc) {
      const now = this.ctx.currentTime;
      const targetFreq = 86 + Math.min(24, intensity * 14);
      this.machineOsc.frequency.setTargetAtTime(targetFreq, now, 0.05);
    } else if (!active && this.machineActive) {
      const now = this.ctx.currentTime;
      const osc = this.machineOsc;
      const lfo = this.machineLfo;
      const gain = this.machineGain;
      this.machineOsc = null;
      this.machineLfo = null;
      this.machineGain = null;
      this.machineActive = false;
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0.0001, now, 0.025);
        osc.stop(now + 0.09);
        lfo.stop(now + 0.09);
      } catch {
        // oscillator already stopped
      }
    }
  }

  playPurchase() {
    if (!this.ctx || this._isEffectivelyMuted()) return;
    const now = this.ctx.currentTime;
    // C5 -> G5
    [523.25, 783.99].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.075;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  }

  playCoin() {
    if (!this.ctx || this._isEffectivelyMuted()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCoinTime < 0.5) {
      this.coinCombo = Math.min(10, this.coinCombo + 1);
    } else {
      this.coinCombo = 0;
    }
    this.lastCoinTime = now;

    // Triangle wave with +5% pitch rise per combo step
    const freq = 660 * Math.pow(1.05, this.coinCombo);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + 0.06);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playPerfect() {
    if (!this.ctx || this._isEffectivelyMuted()) return;
    const now = this.ctx.currentTime;
    // Bright harmonic chime
    [880, 1174.66, 1567.98].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.035;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.38);
    });
    // Sparkle noise burst
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(3400, now);
      filter.Q.setValueAtTime(2.5, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.2);
    }
  }

  playHardClientBell() {
    if (!this.ctx || this._isEffectivelyMuted()) return;
    const now = this.ctx.currentTime;
    // Double bell chime
    [0, 0.16].forEach((delay) => {
      const t = now + delay;
      [1046.5, 1567.98].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(i === 0 ? 0.16 : 0.08, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.4);
      });
    });
  }

  playSterilize() {
    if (!this.ctx || this._isEffectivelyMuted()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.18);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playPrestige() {
    if (!this.ctx || this._isEffectivelyMuted()) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.07;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.6);
    });
  }

  playDeny() {
    if (!this.ctx || this._isEffectivelyMuted()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.linearRampToValueAtTime(140, now + 0.1);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }
}
