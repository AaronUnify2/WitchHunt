// The greys' shield and flit, in Tom's hands (Dec 22, Aaron: "the alien shield and flit ability"; debug menu only for
// now, no place in the story yet).
//  - One battery for both ("flit and shield use the same resource pool"). Nothing on foot fills it: only riding the
//    alien quad does (cfg.battery.fillSeconds of driving; sitting parked doesn't count).
//  - One button (LB / Q; LB stops being "previous weapon" while he has it). Pushing forward, it's a flit; standing,
//    backing up or sidestepping, it's the shield, on or off.
//  - The shield takes everything that would have hurt him (Combat.hurtPlayer), a third of a point of
//    battery for a point of damage, and drains slowly while it's up. The hit that empties it is spent on it (as the grey's is), and it bursts.
//    He can shoot from inside it. It glows: up, he can't hide, and he's seen as if his torch were on.
//  - The flit: the shield comes up and he's thrown forward the way he's facing, through whatever's in the way
//    ("doing damage like a vehicle collision"). He slips round a trunk; a big one, a wall or a fence stops him. It's loud. It tears him out of
//    a snare or a trap. The shield drops by itself a moment after, if the flit was what put it up.
//  - No flit up the lookout tower or in the mothership's tower (a fall): there it's just the shield.
//
// Events: 'shield:up' { flit }, 'shield:down', 'shield:burst', 'shield:hit' { damage }, 'player:flit' { x, z }.

import * as THREE from 'three';

// What the button does: 'flit', 'raise', 'lower', or null (nothing in it for that).
// s: { forward, canDash, up, charge }.
export function shieldButton(s, cfg) {
  if (s.forward && s.canDash && s.charge >= cfg.flit.cost) return 'flit';
  // Not enough left to be thrown on: the shield's what he'd want then, never the shield dropped.
  if (s.up) return s.forward ? null : 'lower';
  return s.charge >= cfg.shield.least ? 'raise' : null;
}

// Is the stick pushed forward (more than sideways)?
export function pushingForward(move, least) {
  return move.y >= least && move.y > Math.abs(move.x);
}

export class AlienShield {
  constructor(cfg, bus) {
    this.cfg = cfg.alienShield;
    this.bus = bus;
    this.releases = []; // () => true if something had hold of him and it's let go
    this.reset();
  }

  // ctx: { player, combat, alienQuad }.
  init(ctx) {
    Object.assign(this, ctx);
    this.combat.alienShield = this;
    this.unsubscribers = [this.bus.on('player:respawned', () => this.reset())];
  }

  reset() {
    this.has = false; // he's wearing it
    this.charge = 0; // 0 to cfg.battery.capacity
    this.up = false;
    this.dropIn = 0; // seconds till it drops by itself (a flit put it up); 0: it stays up till he drops it
    this.flash = 0; // 1 as it's hit, dying away
    this.hitFrom = null; // { x, z }: where that came from
    this.rest = 0; // seconds till the next flit
    this.full = false;
    if (this.combat?.weapons) this.combat.weapons.prevTaken = false;
  }

  give(on = true) {
    this.reset();
    this.has = on;
    if (on) this.fill();
    this.combat.weapons.prevTaken = on;
  }

  fill() {
    this.charge = this.cfg.battery.capacity;
    this.full = true;
  }

  get fraction() {
    return this.charge / this.cfg.battery.capacity;
  }

  // For the HUD.
  get view() {
    return this.has ? { charge: this.fraction, up: this.up, flash: this.flash, from: this.hitFrom, cells: this.cfg.battery.cells, ready: this.charge >= this.cfg.flit.cost } : null;
  }

  // Each frame, before Tom moves. free: the controls are his (no cutscene, menu or ledger).
  update(dt, controls, { playing, free = true }) {
    if (!this.has || !playing) return;
    const p = this.player;
    this.flash = Math.max(0, this.flash - dt / this.cfg.shield.flashSeconds);
    this.rest = Math.max(0, this.rest - dt);
    this.refill(dt);
    if (p.riding || !this.combat.alive) {
      if (this.up) this.lower();
      return;
    }
    if (free && controls.wasPressed('shield')) this.press(controls);
    if (this.up && !p.dashing) this.wear(dt);
  }

  // Driving the alien quad fills it.
  refill(dt) {
    const q = this.alienQuad;
    const b = this.cfg.battery;
    if (!q?.riding || Math.abs(q.speed) < b.minSpeed || this.full) return;
    this.charge = Math.min(b.capacity, this.charge + (b.capacity / b.fillSeconds) * dt);
    if (this.charge < b.capacity) return;
    this.full = true;
    this.combat.sfx?.play('boostReady');
  }

  press(controls) {
    const p = this.player;
    if (p.dashing) return;
    const move = controls.getMove();
    const forward = pushingForward(p.scrambled ? { x: -move.x, y: -move.y } : move, this.cfg.flit.stick);
    const act = shieldButton({ forward, canDash: this.canDash(), up: this.up, charge: this.charge }, this.cfg);
    if (act === 'flit') this.flit();
    else if (act === 'raise') this.raise();
    else if (act === 'lower') this.lower();
    else this.combat.sfx?.play('plasmaEmpty');
  }

  canDash() {
    const p = this.player;
    return this.rest === 0 && !p.glide && !p.platform?.tower && (!p.platform || Boolean(p.platform.room));
  }

  raise(dropIn = 0) {
    if (!this.up) {
      this.up = true;
      if (!dropIn) this.combat.sfx?.play('shieldUp');
      this.bus.emit('shield:up', { flit: dropIn > 0 });
    }
    this.dropIn = dropIn;
  }

  lower() {
    if (!this.up) return;
    this.up = false;
    this.dropIn = 0;
    this.combat.sfx?.play('shieldDown');
    this.bus.emit('shield:down');
  }

  // Up: it drains, unless it's only up for a flit (that's paid for).
  wear(dt) {
    if (this.dropIn > 0) {
      this.dropIn = Math.max(0, this.dropIn - dt);
      if (this.dropIn === 0) this.lower();
      return;
    }
    this.spend((this.cfg.battery.capacity / this.cfg.shield.lastsSeconds) * dt);
    if (this.charge <= 0) this.burst();
  }

  spend(amount) {
    this.charge = Math.max(0, this.charge - amount);
    this.full = false;
  }

  // Combat.hurtPlayer asks first. True: it never reached him.
  absorb(damage, from = null) {
    if (!this.up) return false;
    this.spend(damage * this.cfg.shield.perDamage);
    this.flash = 1;
    this.hitFrom = from ? { x: from.x, z: from.z } : null;
    this.bus.emit('shield:hit', { damage });
    if (this.charge <= 0) this.burst();
    else this.combat.sfx?.play('shieldHit');
    return true;
  }

  burst() {
    this.up = false;
    this.dropIn = 0;
    this.flash = 1;
    this.player.shake(this.cfg.shield.burstShake);
    this.combat.sfx?.play('shieldBurst');
    this.bus.emit('shield:burst');
  }

  // ---- the flit --------------------------------------------------------------------------------------

  flit() {
    const f = this.cfg.flit;
    const p = this.player;
    // Out of whatever has him by the leg (still held after that: by something that won't let go).
    for (const release of this.releases) release();
    if (p.rooted) {
      this.combat.sfx?.play('plasmaEmpty');
      return false;
    }
    const kept = this.up && !this.dropIn;
    this.spend(f.cost);
    this.raise(kept ? 0 : f.shieldFor);
    this.rest = f.seconds + f.rest;
    this.struck = new Set();
    p.startDash({ x: -Math.sin(p.yaw), z: -Math.cos(p.yaw), metres: f.metres, seconds: f.seconds, ease: f.ease, round: f.round, onStep: () => this.ram(), onEnd: (stopped) => this.landed(stopped) });
    this.combat.sfx?.play('flit');
    p.shake(f.shake);
    this.combat.enemies.alert(p.position.x, p.position.z, f.noise);
    this.puff(f.puff);
    this.bus.emit('player:flit', { x: p.position.x, z: p.position.z });
    return true;
  }

  // Into whatever he's touching, once each. False stops him.
  ram() {
    const f = this.cfg.flit;
    const p = this.player.position;
    let on = true;
    for (const t of [...this.combat.weapons.targets()]) {
      const key = t.ramAs ?? t; // one thing in several pieces is struck once
      if (t.noRam || this.struck.has(key)) continue;
      const r = t.radius ?? t.hitRadius ?? 0;
      if (Math.hypot(t.x - p.x, t.z - p.z) > f.reach + r) continue;
      const y = t.y ?? p.y;
      if (y > p.y + f.height || y + (t.height ?? 1.7) < p.y - 0.4) continue; // over his head, or a floor below
      this.struck.add(key);
      const big = t.kind === 'mutant' || Boolean(t.takeHit);
      const damage = t.kind === 'mutant' ? f.damage * f.mutantScale : t.takeHit ? f.other : f.damage;
      const killed = this.combat.weapons.applyHit(t, damage, 'body', { id: 'flit', stagger: f.stagger, knockback: f.knockback }, { x: t.x, y: y + 1, z: t.z }, { x: p.x, z: p.z });
      if (!killed) t.reel?.(f.reel); // the witch
      this.bus.emit('weapon:hit', { id: 'flit', killed: Boolean(killed), part: 'body' });
      this.combat.sfx?.play('fenceHit', t);
      this.player.shake(f.hitShake);
      this.puff(10, t.x, y + 1, t.z);
      if (big && !killed && r >= f.stoppedBy) on = false;
    }
    return on;
  }

  // stopped: by something solid.
  landed(stopped) {
    if (!stopped) return;
    this.player.shake(this.cfg.flit.bumpShake);
    this.combat.sfx?.play('impact', this.player.position);
  }

  puff(n, x = this.player.position.x, y = this.player.position.y + 0.8, z = this.player.position.z) {
    this.tint ??= new THREE.Color(this.cfg.color).multiplyScalar(2);
    this.combat.fx?.emit?.(x, y, z, n, this.tint, 4);
  }

  // ---- saving, debug ---------------------------------------------------------------------------------

  save() {
    return this.has ? { charge: this.charge } : undefined;
  }

  load(d) {
    this.give(Boolean(d));
    if (!d) return;
    this.charge = Math.max(0, Math.min(this.cfg.battery.capacity, d.charge ?? 0));
    this.full = this.charge >= this.cfg.battery.capacity;
  }

  addDebugItems(category, notify) {
    category.addItem(() => `Alien shield and flit: ${this.has ? 'on' : 'off'}`, () => {
      this.give(!this.has);
      if (this.has) notify?.('Alien shield on. LB: shield. LB while moving forward: flit. Driving the alien quad charges it');
    });
    category.addItem(() => `Alien shield: fill its battery (${Math.round(this.charge)}/${this.cfg.battery.capacity})`, () => {
      if (!this.has) this.give();
      this.fill();
    });
    category.addItem('Alien shield: empty its battery', () => {
      this.spend(this.charge);
      this.lower();
    });
  }

  overlayLine() {
    return this.has ? `${Math.round(this.charge)}/${this.cfg.battery.capacity}${this.up ? ' UP' : ''}${this.player.dashing ? ' FLIT' : ''}` : 'none';
  }

  dispose() {
    for (const off of this.unsubscribers ?? []) off();
  }
}
