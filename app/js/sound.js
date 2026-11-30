/* ---------- 极简音效：机械提示音，无素材 ---------- */

export class Sound {
  constructor(enabled = true) {
    this.enabled = enabled;
    this.ctx = null;
    this.master = null;
    this.comp = null;
  }

  setEnabled(v) {
    this.enabled = !!v;
  }

  _ctx() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.95;
      this.comp = this.ctx.createDynamicsCompressor();
      this.comp.threshold.value = -18;
      this.comp.knee.value = 18;
      this.comp.ratio.value = 8;
      this.comp.attack.value = 0.003;
      this.comp.release.value = 0.25;
      this.master.connect(this.comp);
      this.comp.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  tone({ freq = 880, dur = 0.08, type = "square", gain = 0.03, when = 0, slideTo = null } = {}) {
    const ctx = this._ctx();
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  tick() {
    this.tone({ freq: 1320, dur: 0.035, gain: 0.04, type: "square" });
  }

  start() {
    this.tone({ freq: 330, dur: 0.1, gain: 0.06, type: "square" });
    this.tone({ freq: 495, dur: 0.14, gain: 0.05, type: "square", when: 0.09 });
    this.tone({ freq: 660, dur: 0.2, gain: 0.04, type: "triangle", when: 0.18 });
  }

  arrive() {
    this.tone({ freq: 110, dur: 0.55, gain: 0.14, type: "sine", slideTo: 70 });
    this.tone({ freq: 1568, dur: 0.4, gain: 0.04, type: "triangle", when: 0.02 });
    this.tone({ freq: 2093, dur: 0.5, gain: 0.028, type: "sine", when: 0.14 });
  }
}
