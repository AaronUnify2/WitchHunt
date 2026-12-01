// Clearing checkpoints (Dec 1; Aaron: "save when you enter into a clearing, and if you die, it sends you back to the
// start of the clearing. Going back to the beginning of the day is a little bit tedious, and if we're going to build
// difficult and novel bosses, we can't be punishing the player too much"). His picks: the run's save and the
// checkpoint both (Continue comes back there too); a boss's cutscene plays again on a retry (the save is made at the
// edge, before it); silent.
//
// Pure: which clearing Tom has just come into, once per visit. Game writes the save (Game.saveAtPlace), with Tom where
// he crossed in, facing its middle. A clearing is re-armed once he's `rearm` metres outside its edge.
// Places that aren't clearings (the Laurel Gap tunnel) ask for the same save with 'checkpoint:here'.

export class ClearingWatch {
  // cfg: config.save.clearings: { on, rearm, names: { key: label } }.
  constructor(cfg = {}) {
    this.cfg = cfg;
    this.last = null; // the clearing this visit's save was made in (not again till he's left it)
  }

  // A clearing's name on the death screen ("try again from the gas station").
  label(c) {
    return this.cfg.names?.[c.key] ?? c.name ?? 'the clearing';
  }

  // Tom at (x, z): the clearing to save at now, or null. clearings: [{ id, key, name, x, z, radius }].
  update(x, z, clearings) {
    if (this.cfg.on === false) return null;
    const rearm = this.cfg.rearm ?? 20;
    if (this.last && Math.hypot(this.last.x - x, this.last.z - z) > this.last.radius + rearm) this.last = null;
    for (const c of clearings) {
      if (Math.hypot(c.x - x, c.z - z) > c.radius) continue;
      if (this.last === c) return null;
      this.last = c;
      return c;
    }
    return null;
  }

  // Where the save puts him: where he crossed in, facing the clearing's middle (the yaw the player uses: 0 is -z).
  static spot(c, x, z) {
    return { x, z, yaw: Math.atan2(-(c.x - x), -(c.z - z)) };
  }

  // A run loaded inside a clearing doesn't save again as it starts.
  seed(x, z, clearings) {
    this.last = clearings.find((c) => Math.hypot(c.x - x, c.z - z) <= c.radius) ?? null;
  }
}
