window.ResourceColony = window.ResourceColony || {};

ResourceColony.Audio = {
  ctx: null,
  muted: false,
  sfxVolume: 0.7,
  musicVolume: 0.3,
  musicTimer: null,

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  },

  startMusic() {
    if (this.musicTimer) return;
    const notes = [220, 261.63, 293.66, 329.63, 261.63, 196];
    let step = 0;
    this.musicTimer = setInterval(() => {
      if (this.muted || this.musicVolume <= 0.01) return;
      const freq = notes[step % notes.length];
      this.playTone(freq, 0.9, "sine", 0.025 * this.musicVolume);
      step += 1;
    }, 1800);
  },

  setSfxVolume(v) {
    this.sfxVolume = Math.max(0, Math.min(1, v));
  },

  setMusicVolume(v) {
    this.musicVolume = Math.max(0, Math.min(1, v));
  },

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  },

  playTone(freq, duration = 0.08, type = "sine", volume = 0.07) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const vol = volume * (type === "sine" && duration >= 0.5 ? 1 : this.sfxVolume);
    if (vol <= 0.001) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  },

  playBuild() {
    this.playTone(320, 0.07, "triangle", 0.08);
    setTimeout(() => this.playTone(480, 0.09, "triangle", 0.07), 55);
  },

  playDemolish() {
    this.playTone(180, 0.14, "sawtooth", 0.05);
  },

  playResearch() {
    this.playTone(440, 0.08, "sine", 0.07);
    setTimeout(() => this.playTone(554, 0.08, "sine", 0.07), 70);
    setTimeout(() => this.playTone(659, 0.14, "sine", 0.08), 140);
  },

  playCollect() {
    this.playTone(587, 0.06, "sine", 0.05);
  },

  playGrowth() {
    this.playTone(392, 0.08, "triangle", 0.06);
    setTimeout(() => this.playTone(523, 0.1, "triangle", 0.07), 80);
  },

  playShortage() {
    this.playTone(210, 0.14, "sawtooth", 0.05);
    setTimeout(() => this.playTone(175, 0.16, "sawtooth", 0.05), 140);
  },

  playHazard() {
    this.playTone(140, 0.25, "square", 0.04);
  },

  playVictory() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => this.playTone(f, 0.18, "triangle", 0.07), i * 110);
    });
  },

  playDefeat() {
    [330, 277, 220, 174].forEach((f, i) => {
      setTimeout(() => this.playTone(f, 0.2, "sawtooth", 0.05), i * 120);
    });
  },

  playError() {
    this.playTone(160, 0.12, "square", 0.04);
  },
};
