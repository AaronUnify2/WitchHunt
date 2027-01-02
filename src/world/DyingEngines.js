// Near the crashed plane, engines die (Dec 27; docs/PART_ONE_MACHINES_PLAN.md, 10): what's always said of cars near those
// things. The ute and the dozer, till Part Two (planeDone): from `falters` metres of the wreck the engine misses and the
// lamps go with it, more and more; at `dies` it's gone, and it rolls to a stop. Get out and walk. Not the quad (Aaron:
// "with the quad, you definitely ride it to the ship and they take it up").
// Jan 2 (Aaron: "let's just let the player play with the Ute"): it isn't lost there. Hold the stick back and it catches,
// to back out and drive off; it dies again if he tries for the plane.
//
// A vehicle's `stalled` (dead) and `missing` (for a moment) are all this sets, and `backing` all it reads: world/Ute.js
// and Dozer.js do the rest (engineDead).

export class DyingEngines {
  constructor(cfg) {
    this.dc = cfg.dyingEngines;
  }

  // ctx: { site: { x, z } or null, vehicles, progress, sfx, rng() }.
  init(ctx) {
    Object.assign(this, ctx);
    this.rng ??= Math.random;
    this.turn = 0; // seconds till it misses, or catches, again
  }

  update(dt, playing) {
    const over = !this.site || this.progress.has('planeDone');
    for (const v of this.vehicles) {
      if (over || v.stored) {
        v.stalled = false;
        v.missing = false;
        v.backedTo = null;
        continue;
      }
      const d = Math.hypot(v.x - this.site.x, v.z - this.site.z);
      if (v.backedTo != null) v.backedTo = Math.max(v.backedTo, d); // (going again: as far as he's got out)
      if (d < this.dc.dies) {
        if (v.stalled) this.back(v, d, dt, playing);
        else if (v.backedTo == null || d < v.backedTo - this.dc.nearer) {
          v.backedTo = null;
          v.pulled = 0;
          v.stalled = true;
          v.wasLit = v.lampOn || (v.missing && this.lit);
          v.missing = false;
          v.setLamp(false);
          if (v.riding) this.sfx?.play('engineDies', v);
        }
        continue;
      }
      if (d > this.dc.falters) {
        v.stalled = false;
        v.backedTo = null;
      } else if (v.stalled) this.back(v, d, dt, playing);
      if (d > this.dc.falters || !v.riding || v.stalled || v.backedTo != null) {
        v.missing = false;
        continue;
      }
      if (playing) this.falter(v, (this.dc.falters - d) / (this.dc.falters - this.dc.dies), dt);
    }
  }

  // Dead, and he's pulling back: it turns over, and catches.
  back(v, d, dt, playing) {
    if (!playing || !v.riding || !v.backing) {
      v.pulled = 0;
      return;
    }
    if (!v.pulled) this.sfx?.play('uteCrank', v, { seconds: this.dc.back });
    v.pulled = (v.pulled ?? 0) + dt;
    if (v.pulled < this.dc.back) return;
    v.pulled = 0;
    v.stalled = false;
    v.backedTo = d;
    if (v.wasLit) v.setLamp(true);
  }

  // k: 0 (it's just begun) .. 1 (about to go).
  falter(v, k, dt) {
    this.turn -= dt;
    if (this.turn > 0) return;
    const { runs, misses } = this.dc;
    v.missing = !v.missing;
    const [a, b] = v.missing ? misses : runs;
    this.turn = (a + (b - a) * k) * (0.6 + 0.8 * this.rng());
    if (v.missing) {
      this.lit = v.lampOn;
      v.setLamp(false);
      this.sfx?.play('engineMiss', v);
    } else if (this.lit) v.setLamp(true);
  }
}
