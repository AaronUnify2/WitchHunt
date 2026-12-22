// The greys' shield and flit, in Tom's hands (Dec 22, Aaron: "the alien shield and flit ability"): one wristband, off
// the guard on the mothership's first deck (encounters/shipGuard.js).
//  - One battery for both ("flit and shield use the same resource pool"). Riding the alien quad fills it
//    (cfg.battery.fillSeconds of driving; sitting parked doesn't count).
//  - Part Two (Aaron): what he kills fills it too, a wisp of light from the body to his wrist (render/BandWisps.js;
//    cfg.drink). Full, what's left over is experience, spent at the alien terminal (world/Terminal.js) on one of
//    cfg.upgrades: the hook (the button with the stick back: onto the tree or post he's looking at), a shield that
//    throws everything off him as it bursts, a flit nothing stops.
//  - One button (LB / Q; LB stops being "previous weapon" while he has it). Pushing forward, it's a flit; standing,
//    backing up or sidestepping, it's the shield, on or off.
//  - The shield takes everything that would have hurt him (Combat.hurtPlayer), a third of a point of
//    battery for a point of damage, and drains slowly while it's up. The hit that empties it is spent on it (as the grey's is), and it bursts.
//    He can shoot from inside it. It glows: up, he can't hide, and he's seen as if his torch were on.
//  - The flit: the shield comes up and he's thrown forward the way he's facing, through whatever's in the way
//    ("doing damage like a vehicle collision"). He slips round a trunk; a big one, a wall or a fence stops him. It's loud. It tears him out of
//    a snare or a trap. The shield drops by itself a moment after, if the flit was what put it up.
//  - No flit up the lookout tower (a fall): there it's just the shield. In the mothership's tower it's shorter
//    (cfg.flit.tower), only from a floor, and stops dead at an edge (Player.dashOnDeck).
//
// Events: 'player:hook' { x, z }, 'band:bought' { id }, 'shield:up' { flit }, 'shield:down', 'shield:burst', 'shield:hit' { damage }, 'player:flit' { x, z }.

import * as THREE from 'three';
import { BandWisps } from '../render/BandWisps.js';

// What the button does: 'flit', 'hook', 'raise', 'lower', or null (nothing in it for that).
// s: { forward, canDash, up, charge, back, hook: he's the hook and there's something to catch }.
export function shieldButton(s, cfg) {
  if (s.back && s.hook && s.canDash && s.charge >= cfg.hook.cost) return 'hook';
  if (s.forward && s.canDash && s.charge >= cfg.flit.cost) return 'flit';
  // Not enough left to be thrown on: the shield's what he'd want then, never the shield dropped.
  if (s.up) return s.forward ? null : 'lower';
  return s.charge >= cfg.shield.least ? 'raise' : null;
}

// Is the stick pushed forward (more than sideways)?
export function pushingForward(move, least) {
  return move.y >= least && move.y > Math.abs(move.x);
}

// What a kill's worth to the band (cfg.drink): one of the siege's kinds, a Screamer, a mutant, or any of the dead.
export function worthOf(zombie, drink) {
  return drink[zombie?.siege] ?? drink[zombie?.variant] ?? drink[zombie?.kind] ?? drink.zombie;
}

// What the hook would catch: of the trees and posts (cs: colliders), the one nearest the middle of his look within
// cfg.degrees, cfg.range metres off and not at his feet. Returns { x, z, r, d } or null.
export function hookTarget(cs, from, yaw, cfg) {
  const dx = -Math.sin(yaw);
  const dz = -Math.cos(yaw);
  const least = Math.cos((cfg.degrees * Math.PI) / 180);
  let best = null;
  let score = least;
  for (const c of cs) {
    if (c.seg || c.off || c.noBody || !(c.r >= cfg.thick[0] && c.r <= cfg.thick[1])) continue;
    const x = c.x - from.x;
    const z = c.z - from.z;
    const d = Math.hypot(x, z);
    if (d > cfg.range || d < cfg.least) continue;
    const s = (x * dx + z * dz) / d - d * 0.0001; // (nearer, of two in line)
    if (s <= score) continue;
    score = s;
    best = { x: c.x, z: c.z, r: c.r, d };
  }
  return best;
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
    this.unsubscribers = [
      this.bus.on('player:respawned', () => this.reset()),
      this.bus.on('player:kill', ({ zombie }) => this.kill(zombie.x, (zombie.y ?? 0) + 1, zombie.z, worthOf(zombie, this.cfg.drink))),
      // The elite at the top of the ship: a full battery, and enough past it for the first upgrade.
      this.bus.on('ship:elite', ({ x, y, z }) => this.kill(x, y, z, Math.max(this.cfg.drink.elite, this.cfg.battery.capacity - this.charge + Math.max(0, (this.price ?? 0) - this.xp)))),
      this.bus.on('alien:killed', ({ x, y, z, kind = 'grey' }) => this.kill(x, y + 0.6, z, this.cfg.drink[kind])),
    ];
    this.wisps = this.scene ? new BandWisps(this.cfg.wisps, this.scene) : null;
  }

  reset() {
    this.has = false; // he's wearing it
    this.charge = 0; // 0 to cfg.battery.capacity
    this.up = false;
    this.dropIn = 0; // seconds till it drops by itself (a flit put it up); 0: it stays up till he drops it
    this.flash = 0; // 1 as it's hit, dying away
    this.hitFrom = null; // { x, z }: where that came from
    this.rest = 0; // seconds till the next flit
    this.xp = 0; // Part Two: toward the next upgrade
    this.upgrades = new Set(); // 'hook', 'shield', 'flit'
    this.aim = null; // what the hook would catch
    this.wisps?.clear();
    this.full = false;
    if (this.combat?.weapons) this.combat.weapons.prevTaken = false;
  }

  give(on = true) {
    this.reset();
    this.has = on;
    if (on) this.fill();
    this.combat.weapons.prevTaken = on;
  }

  // Off the guard's wrist (encounters/shipGuard.js): part full, so what it needs is what he goes after next.
  take(fraction) {
    this.give();
    this.charge = this.cfg.battery.capacity * fraction;
    this.full = false;
  }

  // ---- what he kills ------------------------------------------------------------------------------------

  // Something he's killed, at (x, y, z), worth so much: it comes to his wrist.
  kill(x, y, z, worth) {
    if (!this.has) return;
    if (this.wisps) this.wisps.send(x, y, z, worth);
    else this.drink(worth);
  }

  // Into the battery first; past full, it's experience.
  drink(worth) {
    if (!this.has) return;
    const cap = this.cfg.battery.capacity;
    const into = Math.min(worth, cap - this.charge);
    this.charge += into;
    if (this.charge >= cap) this.full = true;
    const over = worth - into;
    if (over <= 0 || this.price === null) return;
    const could = this.canBuy;
    this.xp += over;
    if (!could && this.canBuy) this.combat.sfx?.play('boostReady');
  }

  // The next upgrade's price (each dearer than the last), or null with them all.
  get price() {
    return this.cfg.prices[this.upgrades.size] ?? null;
  }

  get canBuy() {
    return this.price !== null && this.xp >= this.price;
  }

  buy(id) {
    if (!this.has || !this.canBuy || this.upgrades.has(id)) return false;
    this.xp -= this.price;
    this.upgrades.add(id);
    this.bus.emit('band:bought', { id });
    return true;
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
    return this.has ? { charge: this.fraction, up: this.up, flash: this.flash, from: this.hitFrom, cells: this.cfg.battery.cells, ready: this.charge >= this.cfg.flit.cost, xp: this.price === null ? null : Math.min(1, this.xp / this.price), buy: this.canBuy } : null;
  }

  // Each frame, before Tom moves. free: the controls are his (no cutscene, menu or ledger).
  update(dt, controls, { playing, free = true }) {
    if (!this.has || !playing) return;
    const p = this.player;
    this.flash = Math.max(0, this.flash - dt / this.cfg.shield.flashSeconds);
    this.rest = Math.max(0, this.rest - dt);
    this.refill(dt);
    this.wisps?.update(dt, p.camera?.position ?? p.position, (worth) => this.drink(worth));
    this.updateHook(dt, free);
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
    const way = p.scrambled ? { x: -move.x, y: -move.y } : move;
    const forward = pushingForward(way, this.cfg.flit.stick);
    const back = pushingForward({ x: way.x, y: -way.y }, this.cfg.flit.stick);
    const act = shieldButton({ forward, back, hook: Boolean(this.aim), canDash: this.canDash(), up: this.up, charge: this.charge }, this.cfg);
    if (act === 'flit') this.flit();
    else if (act === 'hook') this.hook();
    else if (act === 'raise') this.raise();
    else if (act === 'lower') this.lower();
    else this.combat.sfx?.play('plasmaEmpty');
  }

  canDash() {
    const p = this.player;
    if (this.rest > 0 || p.glide) return false;
    if (p.platform?.tower) return p.onGround;
    return !p.platform || Boolean(p.platform.room);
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
    if (this.upgrades.has('shield')) this.throwOff();
    this.bus.emit('shield:burst');
  }

  // The better shield: as it bursts, everything round him's thrown back.
  throwOff() {
    const b = this.cfg.burst;
    const p = this.player.position;
    for (const t of [...this.combat.weapons.targets()]) {
      const y = t.y ?? p.y;
      if (Math.hypot(t.x - p.x, t.z - p.z) > b.radius + (t.radius ?? 0) || Math.abs(y - p.y) > 2.5) continue;
      this.combat.weapons.applyHit(t, b.damage, 'body', { id: 'burst', stagger: 1, knockback: b.knockback }, { x: t.x, y: y + 1, z: t.z }, { x: p.x, z: p.z });
      t.reel?.(b.reel);
    }
    this.puff(60);
  }

  // ---- the hook ----------------------------------------------------------------------------------------

  updateHook(dt, free) {
    const h = this.cfg.hook;
    const p = this.player;
    this.wisps?.line(dt);
    const could = this.upgrades.has('hook') && free && !p.riding && !p.platform && !p.dashing && this.charge >= h.cost;
    this.aimIn = (this.aimIn ?? 0) - dt;
    if (!could) this.aim = null;
    else if (this.aimIn <= 0) {
      this.aimIn = h.lookEvery;
      this.near ??= [];
      this.aim = hookTarget(p.colliders.query(p.position.x, p.position.z, h.range, this.near), p.position, p.yaw, h);
    }
    this.wisps?.glint(this.aim && { x: this.aim.x, y: p.position.y + h.up, z: this.aim.z, r: this.aim.r }, p.position);
  }

  // Thrown out at it and he's pulled to it. Something solid between stops him, as the flit does.
  hook() {
    const h = this.cfg.hook;
    const p = this.player;
    const t = this.aim;
    if (p.rooted) {
      this.combat.sfx?.play('plasmaEmpty');
      return false;
    }
    const d = Math.hypot(t.x - p.position.x, t.z - p.position.z);
    const metres = Math.max(0.5, d - t.r - h.short);
    const seconds = metres / h.speed;
    this.spend(h.cost);
    this.rest = seconds + this.cfg.flit.rest;
    this.wisps?.throwLine({ x: t.x, y: p.position.y + h.up, z: t.z }, () => p.camera.position, seconds);
    p.startDash({ x: (t.x - p.position.x) / d, z: (t.z - p.position.z) / d, metres, seconds, ease: h.ease, round: this.cfg.flit.round, onEnd: () => p.shake(h.shake) });
    this.combat.sfx?.play('flit');
    this.combat.enemies.alert(p.position.x, p.position.z, h.noise);
    this.aim = null;
    this.bus.emit('player:hook', { x: t.x, z: t.z });
    return true;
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
    p.startDash({ x: -Math.sin(p.yaw), z: -Math.cos(p.yaw), metres: p.platform?.tower ? f.tower.metres : f.metres, seconds: p.platform?.tower ? f.tower.seconds : f.seconds, ease: f.ease, round: f.round, onStep: () => this.ram(), onEnd: (stopped) => this.landed(stopped) });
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
      const damage = t.flitDamage ? t.flitDamage : t.kind === 'mutant' ? f.damage * f.mutantScale : t.takeHit ? f.other : f.damage;
      const killed = this.combat.weapons.applyHit(t, damage, 'body', { id: 'flit', stagger: f.stagger, knockback: f.knockback }, { x: t.x, y: y + 1, z: t.z }, { x: p.x, z: p.z });
      if (!killed) t.reel?.(f.reel); // the witch
      this.bus.emit('weapon:hit', { id: 'flit', killed: Boolean(killed), part: 'body' });
      this.combat.sfx?.play('fenceHit', t);
      this.player.shake(f.hitShake);
      this.puff(10, t.x, y + 1, t.z);
      if (big && !killed && r >= f.stoppedBy && !(this.upgrades.has('flit') && !t.solid)) on = false;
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
    return this.has ? { charge: this.charge, xp: this.xp, upgrades: [...this.upgrades] } : undefined;
  }

  load(d) {
    this.give(Boolean(d));
    if (!d) return;
    this.charge = Math.max(0, Math.min(this.cfg.battery.capacity, d.charge ?? 0));
    this.full = this.charge >= this.cfg.battery.capacity;
    this.xp = Math.max(0, d.xp ?? 0);
    this.upgrades = new Set((d.upgrades ?? []).filter((id) => this.cfg.upgrades.includes(id)));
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
    category.addItem(() => `Alien wristband: enough experience for the next upgrade (${Math.round(this.xp)}/${this.price ?? 'all taken'})`, () => {
      if (!this.has) this.give();
      this.xp = Math.max(this.xp, this.price ?? 0);
    });
    for (const id of this.cfg.upgrades) {
      category.addItem(() => `Alien wristband: ${{ hook: 'the hook (LB, stick back)', shield: 'the better shield', flit: 'the better flit' }[id]} ${this.upgrades.has(id) ? 'on' : 'off'}`, () => {
        if (!this.has) this.give();
        if (!this.upgrades.delete(id)) this.upgrades.add(id);
      });
    }
    category.addItem('Alien shield: empty its battery', () => {
      this.spend(this.charge);
      this.lower();
    });
  }

  overlayLine() {
    if (this.has && (this.xp || this.upgrades.size)) return `${Math.round(this.charge)}/${this.cfg.battery.capacity} xp ${Math.round(this.xp)}/${this.price ?? '-'} [${[...this.upgrades].join(' ')}]`;
    return this.has ? `${Math.round(this.charge)}/${this.cfg.battery.capacity}${this.up ? ' UP' : ''}${this.player.dashing ? ' FLIT' : ''}` : 'none';
  }

  dispose() {
    for (const off of this.unsubscribers ?? []) off();
    this.wisps?.dispose();
  }
}
