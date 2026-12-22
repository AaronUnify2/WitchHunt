// Dec 22 (the Part One audit, A2): everything the game plays goes through here on its way out.
//
//   effects  (Sfx.master: every sound, the engines, the dialogue's blips, a cutscene's bus) ──┐
//   ambience (the beds, the calls, the gusts) ──┐                                             ├─ limiter ─ out
//   music    (tracks and stings) ───────────────┴─ duck ──────────────────────────────────────┘
//
// The limiter only acts on what would have clipped: below its threshold nothing changes (the levels Aaron tuned
// by ear). The duck dips the music and the ambience under a line of dialogue. The three volumes are the settings
// screen's, 1 being the levels as they are.

import { dbToGain, makeupGain } from './mixMath.js';

export class Mixer {
  // cfg: config.sfx. volumes: { effects, music, ambience }.
  constructor(ctx, cfg, volumes) {
    this.ctx = ctx;
    this.cfg = cfg;
    this.ducked = false;
    this.effects = ctx.createGain();
    this.ambience = ctx.createGain();
    this.music = ctx.createGain();
    this.duck = ctx.createGain();
    this.sum = ctx.createGain();
    this.ambience.connect(this.duck);
    this.music.connect(this.duck);
    this.duck.connect(this.sum);
    this.effects.connect(this.sum);
    const L = cfg.mix.limiter;
    if (L.enabled && ctx.createDynamicsCompressor) {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = L.threshold;
      comp.knee.value = 0;
      comp.ratio.value = L.ratio;
      comp.attack.value = L.attack;
      comp.release.value = L.release;
      // The make-up gain taken off again, or everything would be louder for having a limiter.
      const trim = ctx.createGain();
      trim.gain.value = 1 / makeupGain(L.threshold, L.ratio);
      this.sum.connect(comp).connect(trim).connect(ctx.destination);
      this.limiter = comp;
    } else {
      this.sum.connect(ctx.destination);
    }
    this.setVolumes(volumes, 0);
  }

  setVolumes({ effects = 1, music = 1, ambience = 1 } = {}, seconds = 0.05) {
    const t = this.ctx.currentTime;
    const set = (node, v) => {
      if (seconds > 0) node.gain.setTargetAtTime(v, t, seconds);
      else node.gain.value = v;
    };
    set(this.effects, this.cfg.volume * effects);
    set(this.ambience, this.cfg.volume * ambience);
    set(this.music, music);
  }

  // A line's showing (or not): down quickly, held a moment after it (the next line's often close behind), up slowly.
  setDuck(on) {
    if (on === this.ducked) return;
    this.ducked = on;
    const D = this.cfg.mix.duck;
    const g = this.duck.gain;
    const t = this.ctx.currentTime;
    if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t);
    else {
      const v = g.value;
      g.cancelScheduledValues(t);
      g.setValueAtTime(v, t);
    }
    if (on) g.setTargetAtTime(dbToGain(D.db), t, D.attack / 3);
    else g.setTargetAtTime(1, t + D.hold, D.release / 3);
  }
}
