window.ResourceColony = window.ResourceColony || {};

ResourceColony.Audio = {
  ctx: null,
  muted: false,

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

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  },

  playTone(freq, duration = 0.08, type = "sine", volume = 0.07) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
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

  playError() {
    this.playTone(160, 0.12, "square", 0.04);
  },
};
