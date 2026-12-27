// Part Two (docs/PART_TWO_PLAN.md): the guard on the mothership's first deck, who has the wristband (Aaron: "Shield
// definitely comes off a guard at the beginning of the spaceship"; "it has the shield and the flit built into it").
// One of the ship's greys (encounters/Mothership.js) with this over it until the band's taken (flag shieldTaken):
//  - its shield, up as soon as it notices Tom: it takes every hit till it bursts, and comes back if it's left alone;
//  - its flit: round the deck between shots; and at him, after a moment's lean with the shield flaring (the tell).
//    It goes where he was standing: aside, or behind something, and it's past him.
//  - The way up from its deck is shut by its own field (mothershipTower.js 'gate') till the band's off it.
//  - Down, the band lies where it fell, lit. Walk onto it: it's on his wrist, half full, and the way up opens.
//
// Pure parts: absorb and regen (greyBoss.js), deckSpot() below.
// Events: 'ship:band' { x, y, z }.

import * as THREE from 'three';
import { absorb, regen, tears } from './greyBoss.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Round the deck from angle `a` by `by` radians, at radius r: { x, z }.
export function deckSpot(a, by, r) {
  return { x: Math.sin(a + by) * r, z: Math.cos(a + by) * r };
}

export class ShipGuard {
  constructor(cfg, ship) {
    this.cfg = cfg;
    this.ship = ship;
    this.band = null;
    this.reset();
  }

  get g() {
    return this.ship.greys?.find((g) => g.zone === 'deck1' && g.role === 'guard') ?? null;
  }

  // It's the one with the band.
  get armed() {
    return !this.ship.has('shieldTaken');
  }

  reset() {
    this.shield = this.cfg.shield;
    this.since = 99;
    this.flash = 0;
    this.woken = false;
    this.dash = null;
    this.lean = 0;
    this.flitIn = this.cfg.flit.first;
    this.at = 0;
    this.struck = false;
    if (this.g && this.armed) this.g.health = this.cfg.health;
    this.drop(null);
    this.ship.setGate?.(this.armed);
    if (this.orb) this.orb.visible = false;
  }

  load(scene) {
    const c = this.cfg;
    const additive = (color, opacity, extra = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, ...extra });
    this.orb = new THREE.Group();
    this.skin = new THREE.Mesh(new THREE.SphereGeometry(c.orb, 24, 16), additive(c.color, 0.14));
    this.lattice = new THREE.Mesh(new THREE.IcosahedronGeometry(c.orb * 1.02, 2), additive(c.color, 0.35, { wireframe: true }));
    this.orb.add(this.skin, this.lattice);
    this.orb.visible = false;
    // The band: a cuff, two lit seams, a ring of its light on the floor under it.
    this.cuff = new THREE.Group();
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.17, 14, 1, true), new THREE.MeshLambertMaterial({ color: 0x39464f, side: THREE.DoubleSide }));
    this.cuff.add(cuff);
    for (const y of [-0.045, 0.045]) {
      const seam = new THREE.Mesh(new THREE.TorusGeometry(0.099, 0.009, 6, 22).rotateX(Math.PI / 2), additive(c.color, 1));
      seam.position.y = y;
      this.cuff.add(seam);
    }
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.62, 28).rotateX(-Math.PI / 2), additive(c.color, 0.55, { side: THREE.DoubleSide }));
    this.cuff.visible = false;
    this.ring.visible = false;
    this.group = new THREE.Group();
    this.group.add(this.orb, this.cuff, this.ring);
    this.group.position.set(this.ship.beamAt.x, this.ship.floorY, this.ship.beamAt.z);
    scene.add(this.group);
  }

  dispose() {
    if (!this.group) return;
    this.group.removeFromParent();
    this.group.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    this.group = null;
    this.orb = null;
    this.cuff = null;
    this.ring = null;
  }

  // Its hits go through here (Mothership.hitGrey). Returns what's left to come off its health.
  hit(amount, weapon = null) {
    if (!this.armed) return amount;
    this.woken = true;
    const r = absorb({ shield: this.shield, health: 1e9 }, tears(amount, weapon?.id, this.ship.cfg?.alienShield?.tornBy));
    const through = this.shield > 0 ? 0 : amount;
    const was = this.shield;
    this.shield = r.shield;
    this.since = 0;
    this.flash = 1;
    const g = this.g;
    if (was > 0) this.ship.sfx?.play(r.popped ? 'plasmaBurst' : 'plasmaFizzle', this.ship.toWorld(g.x, g.z));
    if (r.popped) this.burstFx();
    return through;
  }

  burstFx() {
    const g = this.g;
    const w = this.ship.toWorld(g.x, g.z);
    this.tint ??= new THREE.Color(this.cfg.color);
    this.ship.combat?.fx?.emit?.(w.x, this.ship.floorY + g.y + 0.8, w.z, 40, this.tint, 7);
    this.ship.player.shake?.(0.35);
  }

  // One step of it, awake (Mothership.stepGrey hands over). tom: the ship's frame. True: this moved it; else the
  // ordinary grey's aim, fire and sidestep.
  step(dt, tom, dist, look) {
    const c = this.cfg;
    const f = c.flit;
    const g = this.g;
    if (!this.woken) {
      this.woken = true;
      this.ship.sfx?.play('plasmaCharge', this.ship.toWorld(g.x, g.z));
    }
    if (this.dash) {
      this.stepDash(dt, tom, look);
      return true;
    }
    if (this.lean > 0) {
      // Leaning in, the shield flaring: it goes where he's standing as it lets go.
      this.lean -= dt;
      this.flash = Math.max(this.flash, 0.8);
      look.state = 'sneak';
      if (this.lean > f.lock) this.mark = { x: tom.x, z: tom.z };
      look.facing = Math.atan2(this.mark.x - g.x, this.mark.z - g.z);
      g.facing = look.facing;
      if (this.lean <= 0) this.go(this.mark, true);
      return true;
    }
    this.flitIn -= dt;
    if (this.flitIn > 0 || g.state === 'fired') return false;
    const level = Math.abs(tom.y - g.y) < 1.2;
    const T = this.ship.tower;
    // At him: on its deck, near enough, a floor all the way.
    if (level && this.at >= f.every && dist < f.reach && this.clearFloor(g, tom)) {
      this.at = 0;
      this.lean = f.lean;
      this.mark = { x: tom.x, z: tom.z };
      this.ship.sfx?.play('plasmaCharge', this.ship.toWorld(g.x, g.z));
      return true;
    }
    this.at++;
    const a = Math.atan2(g.x, g.z);
    // Round the deck, whichever side takes it off his aim, staying on the balcony.
    for (const by of this.sides(a, tom)) {
      const to = deckSpot(a, by, c.radius);
      if (Math.abs(T.floorAt(to.x, to.z, g.post.y + 0.3) - g.post.y) > 0.25 || !this.clearFloor(g, to)) continue;
      this.go(to, false);
      return true;
    }
    this.flitIn = 0.6;
    return false;
  }

  // Away from him while he's near; once it's a way round the deck, back toward him: in reach of its run at him.
  sides(a, tom) {
    const off = wrap(Math.atan2(tom.x, tom.z) - a);
    const by = this.cfg.flit.round;
    const s = (off > 0 ? -1 : 1) * (Math.abs(off) > by * 1.4 ? -1 : 1);
    return [s * by, -s * by, s * by * 0.6, -s * by * 0.6];
  }

  // Floor under it, and nothing in the way, from a to b.
  clearFloor(a, b) {
    const T = this.ship.tower;
    const y = this.g.post.y;
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.ceil(d / 0.5);
    for (let i = 1; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n;
      const z = a.z + ((b.z - a.z) * i) / n;
      if (Math.abs(T.floorAt(x, z, y + 0.3) - y) > 0.3) return false;
      const p = { x, z };
      if (T.confine(p, 0.25, y, 1.4)) return false;
    }
    return true;
  }

  go(to, atHim) {
    const f = this.cfg.flit;
    const g = this.g;
    let { x, z } = to;
    if (atHim) {
      // On past where he was, as far as there's floor.
      const d = Math.hypot(x - g.x, z - g.z) || 1;
      for (const past of [f.past, f.past / 2, 0]) {
        const on = { x: x + ((x - g.x) / d) * past, z: z + ((z - g.z) / d) * past };
        if (past && !this.clearFloor(g, on)) continue;
        x = on.x;
        z = on.z;
        break;
      }
    }
    this.dash = { x0: g.x, z0: g.z, x, z, t: 0, seconds: Math.max(0.12, Math.hypot(x - g.x, z - g.z) / f.speed), atHim };
    this.struck = false;
    this.flitIn = f.wait[0] + (f.wait[1] - f.wait[0]) * this.ship.rng();
    this.ship.sfx?.play('boostEnd', this.ship.toWorld(g.x, g.z));
    const w = this.ship.toWorld(g.x, g.z);
    this.tint ??= new THREE.Color(this.cfg.color);
    this.ship.combat?.fx?.emit?.(w.x, this.ship.floorY + g.y + 0.8, w.z, 14, this.tint, 2.5);
  }

  stepDash(dt, tom, look) {
    const g = this.g;
    const d = this.dash;
    const f = this.cfg.flit;
    d.t += dt;
    const k = Math.min(1, d.t / d.seconds);
    g.x = d.x0 + (d.x - d.x0) * k;
    g.z = d.z0 + (d.z - d.z0) * k;
    look.state = 'ambush';
    look.facing = Math.atan2(d.x - d.x0, d.z - d.z0);
    if (d.atHim && !this.struck && Math.hypot(tom.x - g.x, tom.z - g.z) < f.hit && Math.abs(tom.y - g.y) < 1.4) {
      this.struck = true;
      const w = this.ship.toWorld(d.x0, d.z0);
      this.ship.combat.hurtPlayer(f.damage, 1.4, { x: w.x, z: w.z });
      this.ship.sfx?.play('fenceHit', this.ship.player.position);
      const n = Math.hypot(d.x - d.x0, d.z - d.z0) || 1;
      this.ship.player.push?.(((d.x - d.x0) / n) * f.push, ((d.z - d.z0) / n) * f.push, 0);
    }
    if (k < 1) return;
    this.dash = null;
    // Where it's landed is its post now: it aims and sidesteps from here.
    Object.assign(g.post, { x: g.x, z: g.z });
    g.off = 0;
    g.state = 'aim';
    g.t = d.atHim ? f.skid : this.ship.sc.greys.aim;
  }

  // Each frame it's loaded: its shield, the band on the floor.
  update(dt, tom) {
    const g = this.g;
    if (!this.group || !g) return;
    const up = this.armed && g.alive && this.woken;
    if (up) {
      const c = this.cfg;
      const r = regen({ since: this.since, shield: this.shield }, dt, { max: c.shield, delay: c.delay, refill: c.refill });
      this.since = r.since;
      this.shield = r.shield;
    }
    this.flash = Math.max(0, this.flash - dt * 3.5);
    const k = this.shield / this.cfg.shield;
    this.orb.visible = up && this.shield > 0;
    if (this.orb.visible) {
      this.orb.position.set(g.x, g.y + 0.75, g.z);
      this.lattice.rotation.y += dt * 0.6;
      this.skin.material.opacity = 0.05 + 0.1 * k + 0.35 * this.flash;
      this.lattice.material.opacity = 0.1 + 0.28 * k + 0.5 * this.flash;
    }
    if (!this.band) return;
    this.time = (this.time ?? 0) + dt;
    this.cuff.position.set(this.band.x, this.band.y + 0.5 + Math.sin(this.time * 1.7) * 0.05, this.band.z);
    this.cuff.rotation.set(0.35, this.time * 0.9, 0);
    this.ring.material.opacity = 0.4 + 0.2 * Math.sin(this.time * 3);
    if (Math.hypot(tom.x - this.band.x, tom.z - this.band.z) < this.cfg.take && Math.abs(tom.y - this.band.y) < 1.5) this.ship.takeBand();
  }

  died() {
    if (!this.armed) return;
    const g = this.g;
    this.burstFx();
    this.drop({ x: g.x, y: g.y, z: g.z });
  }

  drop(at) {
    this.band = at;
    if (!this.cuff) return;
    this.cuff.visible = Boolean(at);
    this.ring.visible = Boolean(at);
    if (at) this.ring.position.set(at.x, at.y + 0.03, at.z);
  }
}
