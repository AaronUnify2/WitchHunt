// The army's dozer at Laurel Gap (Dec 27, Aaron: "could you go ahead and put the bulldozer at the Laurel tunnel"; Day 3;
// docs/PART_ONE_MACHINES_PLAN.md). It's the one they buried the tunnel with, and shoved the spoil over Bigfoot's cave
// with (world/roadNorth.js, the layout's `dozer`): stood on the shoulder with its nose at it, its engine still ticking
// over and its lamp lit, and nobody in it.
//
//  - It's there from the call to the tunnel on. Nobody says it works. It can't be got into while the Pile's about; the Pile
//    dead, hold X like any machine.
//  - From the first time he drives it it's his for the rest of Part One (flag laurelDozer): it stays where he leaves it
//    (Game's save.dozer; over a respawn, here).
//  - `lent`: till Part Two begins (planeDone) the dozer's this encounter's; then it's the cordon camp's
//    (encounters/CordonDozer.js), wherever it's been left.
//
// Off in Demo mode.

export class LaurelDozer {
  constructor(cfg, bus) {
    this.cfg = cfg;
    this.lc = cfg.laurelDozer;
    this.bus = bus;
    this.smokeIn = 0;
  }

  // ctx: { layout (map.roadNorth), dozer (world/Dozer.js), player, progress, demo, sfx }.
  init(ctx) {
    Object.assign(this, ctx);
    this.last = null;
    this.dozer?.ensureLights?.(); // (its lamp's in the scene from the start: a light added later stalls the game)
    this.bus.on('dozer:mounted', () => this.onMounted());
    this.bus.on('player:respawned', () => this.reset());
    this.reset();
  }

  get ready() {
    return Boolean(this.layout?.dozer && this.dozer);
  }

  has(flag) {
    return Boolean(this.progress?.has(flag));
  }

  get lent() {
    return this.ready && !this.has('planeDone');
  }

  // As the flags say (a new run, a load, a respawn).
  reset() {
    this.hush();
    if (!this.lent || this.dozer.riding) return;
    const d = this.dozer;
    if (this.has('laurelDozer')) {
      d.locked = false;
      const at = this.last ?? { ...this.layout.dozer, heading: this.layout.dozer.yaw };
      if (d.stored) d.place(at.x, at.z, at.heading);
    } else if (this.has('tunnelCall')) this.stand();
    else if (!d.stored) d.reset(); // (a save from before Dec 27: it stood at the cordon)
  }

  // Where the army left it, running.
  stand() {
    const s = this.layout.dozer;
    const d = this.dozer;
    d.place(s.x, s.z, s.yaw);
    d.setLamp?.(true);
    d.locked = !this.has('tunnelCleared');
    this.running = true;
  }

  update(dt, playing) {
    if (!this.ready || this.demo?.active || !this.lent) return this.hush();
    const d = this.dozer;
    if (this.has('laurelDozer')) {
      if (!d.stored) this.last = { x: d.x, z: d.z, heading: d.heading };
      return;
    }
    if (d.stored && this.has('tunnelCall')) this.stand();
    if (!this.running) return;
    if (this.has('tunnelCleared')) d.locked = false;
    this.idle(dt, playing);
  }

  // Its engine, heard from as far off as `hear`, and its smoke.
  idle(dt, playing) {
    const p = this.player.position;
    const far = Math.hypot(p.x - this.dozer.x, p.z - this.dozer.z);
    const k = Math.max(0, 1 - far / this.lc.hear);
    this.sfx?.parkedEngine?.('dozer', playing ? k * k * this.lc.loud : 0);
    this.smokeIn -= dt;
    if (!playing || this.smokeIn > 0 || far > this.lc.smoke.within) return;
    this.smokeIn = this.lc.smoke.every;
    this.dozer.puff?.(1);
  }

  hush() {
    if (!this.running) return;
    this.running = false;
    this.sfx?.parkedEngine?.('dozer', 0);
  }

  onMounted() {
    if (!this.lent || this.has('laurelDozer')) return;
    this.hush();
    this.progress?.setFlag('laurelDozer');
  }

  dispose() {
    this.hush();
  }
}
