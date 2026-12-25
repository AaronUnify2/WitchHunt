// The outpost's dead (Dec 25, docs/OUTPOST_PLAN.md, Aaron's picks 1A to 3A). No waves: every soldier who died at the
// checkpoint is standing at his post when Tom gets there (outpost.json garrison), looking the way he was looking.
//  - They don't know he's about (config.outpost.garrison.unaware: their eyes, till one first goes for him), so he can
//    creep round them: four matter on the way from the tear to the gun.
//  - A shot brings the ones within `earshot` at once. The rest heard it, and come on in lots, the nearest first.
//  - The machine gun going (din()): every one of them turns and goes for it, by the gap in the barricade nearest his
//    line, and Tom's own shots are lost in it.
//  - The last few, once there's been a noise, come looking for him: nobody has to be hunted for.
// Down for good is down: the ones he's put down are saved. Pure of the scene: Outpost.js owns it.

import { frameToWorld, frameYaw } from '../world/clearingFrame.js';

export class Garrison {
  // cfg: config.outpost.garrison. data: outpost.json.
  constructor(cfg, data) {
    this.gc = cfg;
    this.posts = data.garrison.posts;
    this.gaps = data.garrison.gaps;
    this.line = data.barricade.z;
    this.reset();
  }

  init({ enemies, frame }) {
    this.enemies = enemies;
    this.frame = frame;
  }

  reset() {
    this.men = []; // out now: [{ i (its post), z (the zombie) }]
    this.down = new Set(); // the posts of the ones put down
    this.out = false;
    this.loud = false; // there's been a noise: they know someone's here
    this.lotTimer = 0;
    this.lastTimer = 0;
    this.lateFor = 0;
  }

  get left() {
    return this.men.length;
  }

  get cleared() {
    return this.out && this.men.length === 0;
  }

  // Every one not put down yet, standing at his post.
  send() {
    if (this.out) return;
    this.out = true;
    this.posts.forEach(([x, z, yaw], i) => {
      if (this.down.has(i) || !this.enemies) return;
      const w = frameToWorld(this.frame, x, z);
      const facing = frameYaw(this.frame, yaw);
      const zb = this.enemies.spawnZombie(w.x, w.z, { variant: 'army', mode: 'linger', linger: { ...w, r: 0.5, facing, unaware: this.gc.unaware }, facing, authored: 'outpost' });
      if (!zb) return;
      zb.earshot = this.gc.earshot;
      this.men.push({ i, z: zb });
    });
  }

  onKilled(zombie) {
    const k = this.men.findIndex((m) => m.z === zombie);
    if (k < 0) return false;
    this.down.add(this.men[k].i);
    this.men.splice(k, 1);
    return true;
  }

  // One that's no longer the outpost's: far off, or stuck somewhere.
  letGo(k) {
    this.men[k].z.authored = null;
    this.men[k].z.earshot = 0;
    this.down.add(this.men[k].i);
    this.men.splice(k, 1);
  }

  // player: { x, z }. fromCentre: how far he is from the outpost's middle. gun: it's drawing them.
  update(dt, player, fromCentre, gun) {
    if (!this.out) return;
    const g = this.gc;
    const f = this.frame;
    const d = (z) => Math.hypot(z.x - player.x, z.z - player.z);
    // (A zombie put away by something else, or lost far off in the woods, is a stray.)
    for (let k = this.men.length - 1; k >= 0; k--) {
      const z = this.men[k].z;
      if (!z.alive) {
        this.down.add(this.men[k].i);
        this.men.splice(k, 1);
      } else if (fromCentre < g.near && z.mode !== 'chase' && Math.hypot(z.x - f.x, z.z - f.z) > g.lostAt) this.letGo(k);
    }
    if (gun) {
      this.loud = true;
      this.lotTimer = g.lot.every;
      return;
    }
    // The ones who heard it from further off: on in lots, the nearest to him first.
    const heard = this.men.filter((m) => m.z.heard);
    if (heard.length) this.loud = true;
    this.lotTimer -= dt;
    if (heard.length && this.lotTimer <= 0) {
      this.lotTimer = g.lot.every;
      heard.sort((a, b) => d(a.z) - d(b.z));
      for (const { z } of heard.slice(0, g.lot.size)) this.bring(z, z.heard);
    }
    // The last few come to him.
    if (this.loud && this.men.length && this.men.length <= g.last.count && fromCentre < g.near) {
      this.lastTimer -= dt;
      if (this.lastTimer <= 0) {
        this.lastTimer = g.last.every;
        for (const { z } of this.men) if (z.mode !== 'chase') this.bring(z, player);
      }
      // One stuck somewhere can't hold the place shut for ever.
      this.lateFor += dt;
      if (this.lateFor > g.last.timeout) for (let k = this.men.length - 1; k >= 0; k--) this.letGo(k);
    }
  }

  bring(z, at) {
    z.heard = null;
    z.earshot = 0;
    this.enemies.brain?.chase(z, at.x, at.z, this.gc.memory);
  }

  // What the machine gun at `at` is to them (EnemyManager.setDin).
  din(at) {
    const g = this.gc.din;
    return { x: at.x, z: at.z, radius: g.radius, mill: g.mill, breakDistance: g.breakDistance, via: (z) => this.via(z, at) };
  }

  // The way round to `at` for one on the far side of the barricade: the gap nearest his line to it, or null.
  via(z, at) {
    const f = this.frame;
    const local = (p) => ({ x: (p.x - f.x) * f.rx + (p.z - f.z) * f.rz, z: (p.x - f.x) * f.fx + (p.z - f.z) * f.fz });
    const a = local(z);
    if (a.z <= this.line - 0.9) return null; // through it (or never behind it)
    const b = local(at);
    let best = this.gaps[0];
    let bestD = Infinity;
    for (const x of this.gaps) {
      const way = Math.hypot(a.x - x, a.z - this.line) + Math.hypot(b.x - x, b.z - this.line);
      if (way < bestD) {
        bestD = way;
        best = x;
      }
    }
    // Lined up behind it first, then straight through.
    const lined = Math.abs(a.x - best) < 1.1;
    return frameToWorld(f, best, lined ? this.line - 1.6 : this.line + 1.6);
  }

  // How many are still on their way to `at`: alive within `within` metres of it, but not yet inside `inside`.
  coming(at, inside, within) {
    let n = 0;
    for (const { z } of this.men) {
      const d = Math.hypot(z.x - at.x, z.z - at.z);
      if (d > inside && d < within) n++;
    }
    return n;
  }

  saveState() {
    return [...this.down];
  }

  loadState(down) {
    this.reset();
    this.down = new Set((Array.isArray(down) ? down : []).filter((i) => Number.isInteger(i) && i >= 0 && i < this.posts.length));
  }
}
