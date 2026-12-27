// The player's weapons: switching (Session 25, Aaron: RB / LB rotate through
// the kinds of weapon, the pistols, the rifles, the shotguns, then the shovel
// (and the detonator while charges are out), each kind bringing out the one
// last picked of it; the weapon cross on D-pad down picks which of a kind;
// the mouse wheel rotates too and keys 1-8 pick on a keyboard), firing
// (RT), aiming down sights (LT: zoom, tighter spread, stronger aim
// assist), reloading (B), the aim and fire slowdown, and aim assist.
// Hits are resolved here with combat/hitscan.js and applied through the
// EnemyManager. The shovel swings in an arc and connects a moment later.
// M7: other targets (the witch) can join through `extraTargets`: objects
// with the same hit shape as a zombie, a `targetable` flag and their own
// takeHit(amount, part, weapon, at, from) (returns true if killed). An
// entry with a `group` array (the witch's traps) adds each of those.
// Targets with `noAssist` don't slow the aim.
//
// Events: 'weapon:switched' { id }, 'weapon:fired' { id }, 'weapon:swing',
// 'weapon:hit' { killed, part, melee }, 'weapon:impact' { x, y, z, damage, id },
// 'weapon:reload' { id }, 'weapon:loaded' { id }, 'weapon:empty'.

import * as THREE from 'three';
import { WeaponState } from '../combat/WeaponState.js';
import { slotOf } from './loadout.js';
import { aimSlowdown } from '../combat/aimAssist.js';
import { canTakeDown } from '../combat/stealth.js';
import { rayEnemiesAll, rayBlockers, falloff, spreadDirection, meleeTarget, meleeTargets, partMultiplier, meleeFromBehind, helmetPart, inSwingHeight, surfaceAlong, shieldStops } from '../combat/hitscan.js';

// Which part counts when several pellets of one shot land: the best one.
const PART_RANK = { body: 0, helmet: 0.5, head: 1, weak: 2 }; // Session 17: 'helmet', a headshot an army helmet stopped

const DEG_TO_RAD = Math.PI / 180;
const SLOT_ACTIONS = ['weaponSlot1', 'weaponSlot2', 'weaponSlot3', 'weaponSlot4', 'weaponSlot5', 'weaponSlot6', 'weaponSlot7', 'weaponSlot8'];
const MISS_CHECK_DISTANCE = 40; // metres: how far a missed shot looks for a tree or the ground to puff
const NO_GROUND = { rayDistance: (origin, dir, max) => max }; // a swing isn't stopped by the ground between him and it

// How much a gun's zoom slows the look when its config doesn't say (config.aiming.lookFloor: the most it can).
function zoomLookScale(w, aiming) {
  const floor = aiming.lookFloor ?? 1;
  return floor + (1 - floor) * (w.aimFovMultiplier ?? 1);
}

export class Weapons {
  constructor(weaponsConfig, aimingConfig, aimAssistConfig, playerConfig, rng, bus) {
    this.cfg = weaponsConfig;
    this.aimingCfg = aimingConfig;
    this.assistCfg = aimAssistConfig;
    this.playerCfg = playerConfig;
    this.rng = rng;
    this.bus = bus;
    this.takeDowns = new Set(); // Dec 22 (stealth): who the swing on its way will put down quietly
    this.stealth = null; // config.stealth (set by Combat)
  }

  // ground: the GroundField (shots stop where they hit the terrain).
  init(player, enemies, colliders, ground) {
    this.ground = ground;
    this.player = player;
    this.enemies = enemies;
    this.colliders = colliders;
    this.eye = new THREE.Vector3();
    this.forward = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.up = new THREE.Vector3();
    this.dir = { x: 0, y: 0, z: 0 };
    this.blockers = [];
    this.pelletHits = new Map(); // zombie -> { damage, head, pellets, x, y, z }
    this.rayHits = []; // reused by rayEnemiesAll
    this.hitAt = { x: 0, y: 0, z: 0 }; // where a round meets one of them (reused)
    this.assistTargets = [];
    this.extraTargets = []; // M7: the witch
    this.prevTaken = false; // Dec 22: LB's the alien shield (combat/AlienShield.js)
    this.spaceRays = new Map(); // Session 30: an interior's id -> (origin, dir, max) => how far a shot goes in it
    this.targetList = []; // reused: zombies plus targetable extras
    this.assistCfgAiming = { ...this.assistCfg, slowFactor: this.assistCfg.aimingSlowFactor };
    this.meleeList = []; // reused by swingTargets
    this.wayDir = { x: 0, y: 0, z: 0 };
    this.assistClear = (t, dist) => this.clearWay(t.x, t.y, t.z, dist - t.r);
    this.reset();
  }

  reset() {
    this.order = [...this.cfg.startingLoadout];
    this.rack = []; // Session 20: guns waiting on the comms room's gun rack
    this.belt = []; // Session 20: tools out of the melee slot (the shovel)
    this.states = {};
    this.pools = {}; // Session 10b: reserve rounds by ammo type, shared by the guns that fire them
    for (const id of this.order) this.addState(id);
    this.index = Math.max(0, this.order.indexOf(this.cfg.startingWeapon));
    this.switchTimer = 0;
    this.picks = {}; // Session 25: the weapon last held of each kind (config.weapons.rotation)
    this.aiming = false;
    this.zoom = 0;
    this.fireSlow = 0;
    this.meleeTimer = -1;
    this.requireRelease = true; // the click or tap that starts the game must not fire
    this.reloadHeld = null; // Session 20: seconds B has been held (null: not held)
    this.choosing = null; // the ammo type showing while B is held
    this.fireWanted = 0; // Dec 22: a pull of the trigger, or a tap of reload, a moment too early still counts (seconds left)
    this.reloadWanted = 0;
    this.swingTime = Infinity; // seconds since the last swing (view model)
    this.shotTime = Infinity; // seconds since the last shot (view model)
  }

  get id() {
    return this.order[this.index];
  }

  get weapon() {
    return this.cfg[this.id];
  }

  get state() {
    return this.states[this.id];
  }

  // Session 10b: how far into a scope view (0 unless the gun has a scope).
  get scoped() {
    return this.weapon.scope ? this.zoom : 0;
  }

  // 0..1 through a weapon switch (1 = ready).
  get switchProgress() {
    return 1 - this.switchTimer / this.cfg.switchSeconds;
  }

  // Ignore the attack button until it's next released (game start, resume).
  holdFire() {
    this.requireRelease = true;
    this.fireWanted = 0;
    this.reloadWanted = 0;
  }

  // Dec 22: the gun's put by (onto the quad, or the controls gone elsewhere): out of the zoom, and the look, the
  // view and the walk back to normal, which stayed as they were for the whole ride. A vehicle sets its own after.
  holster() {
    this.aiming = false;
    this.zoom = 0;
    this.meleeTimer = -1;
    this.reloadHeld = null;
    this.choosing = null;
    this.player.fovMultiplier = 1;
    this.player.scopeLookScale = 1;
    this.player.lookScale = 1;
    this.player.moveMultiplier = 1;
    this.holdFire();
  }

  select(index) {
    const next = (index + this.order.length) % this.order.length;
    if (next === this.index) return;
    this.state.cancelReload();
    this.before = this.id; // Dec 25: what he had in his hands before this
    this.index = next;
    this.reloadHeld = null;
    this.choosing = null;
    this.fireWanted = 0;
    this.reloadWanted = 0;
    this.switchTimer = this.cfg.switchSeconds;
    this.meleeTimer = -1;
    const kind = this.kindOf(this.id);
    if (kind) this.picks[kind] = this.id; // Session 25: the one this kind brings out next time
    this.bus.emit('weapon:switched', { id: this.id });
  }

  update(dt, input, camera) {
    this.swingTime += dt;
    this.shotTime += dt;
    this.updateSwitching(input, dt);
    for (const id of this.order) {
      if (this.states[id].update(dt) && id === this.id) this.bus.emit('weapon:loaded', { id });
    }

    camera.getWorldPosition(this.eye);
    camera.getWorldDirection(this.forward);
    this.right.crossVectors(this.forward, camera.up).normalize();
    this.up.crossVectors(this.right, this.forward);

    const w = this.weapon;
    const ready = this.switchTimer <= 0;
    this.bufferPresses(dt, input);
    // Dec 22: bringing the gun up cuts a shell-by-shell reload short, once there's a shell in it.
    if (ready && this.state.reloading && w.reloadStyle === 'single' && this.state.mag > 0 && input.wasPressed('aim')) this.state.cancelReload();
    // No shouldering the gun while reloading (Aaron, M6: the rounds came up to your face).
    this.aiming = ready && (w.kind === 'hitscan' || w.kind === 'flare' || w.kind === 'hatchet') && !this.state.reloading && input.isDown('aim');
    const zoomTarget = this.aiming ? 1 : 0;
    this.zoom += (zoomTarget - this.zoom) * Math.min(1, this.aimingCfg.zoomSpeed * dt);
    this.player.fovMultiplier = 1 + ((w.aimFovMultiplier ?? 1) - 1) * this.zoom;
    // Session 10b: a scope slows the look with its zoom, so 4x isn't twitchy.
    // Dec 22: and every gun a little, by its own zoom (the sights crept under the crosshair twice as fast as it looked).
    this.player.scopeLookScale = 1 + ((w.scopeLookScale ?? zoomLookScale(w, this.aimingCfg)) - 1) * this.zoom;

    if (ready) this.updateReload(dt, input);
    if (ready) this.updateFiring(input);
    this.updateMelee(dt);

    this.fireSlow = Math.max(0, this.fireSlow - dt);
    this.player.moveMultiplier = this.aiming || this.fireSlow > 0 ? this.playerCfg.aimMultiplier : 1;
    this.updateAimAssist();
  }

  // Dec 22: presses that come a moment early (mid-swap, between shots) are kept for config.weapons.buffer
  // seconds, so a quick second pull isn't swallowed.
  bufferPresses(dt, input) {
    const b = this.cfg.buffer;
    this.fireWanted = input.wasPressed('attack') ? b.fire : Math.max(0, this.fireWanted - dt);
    this.reloadWanted = this.switchTimer > 0 && input.wasPressed('reload') ? b.reload : Math.max(0, this.reloadWanted - dt);
  }

  // Session 20 (Aaron): tap B to reload; hold B to swap the ammo (once per
  // hold, round 31), and it reloads with the swap on release. Only when
  // there's another type to swap to: otherwise B reloads on the press.
  updateReload(dt, input) {
    const s = this.state;
    const c = this.cfg.ammoChoice;
    const early = this.reloadWanted > 0 && !input.wasPressed('reload');
    this.reloadWanted = 0;
    if (this.reloadHeld === null && !this.hasOtherAmmo()) {
      this.choosing = null;
      if (early || input.wasPressed('reload')) this.reloadInHand();
      return;
    }
    if (early || input.wasPressed('reload')) {
      this.reloadHeld = 0;
      this.swapped = false;
    }
    if (this.reloadHeld === null) return;
    if (input.isDown('reload')) {
      this.reloadHeld += dt;
      if (!this.swapped && this.reloadHeld >= c.holdSeconds) {
        this.swapped = true;
        this.chooseNextAmmo();
        this.choosing = s.chosen;
      }
      return;
    }
    this.reloadHeld = null;
    this.choosing = null;
    this.reloadInHand();
  }

  // Reload the gun in hand. Out of the chosen type (the alien shells ran
  // out), it falls back to a type that has rounds.
  reloadInHand() {
    const s = this.state;
    if (s.reserve <= 0 && s.types?.length > 1) {
      const t = s.types.find((x) => s.typePools[x].rounds > 0);
      if (t) s.choose(t);
    }
    if (!s.startReload()) return false;
    this.bus.emit('weapon:reload', { id: this.id });
    return true;
  }

  // Round 31 (Aaron): is there another ammo type in the pack for the gun in hand?
  hasOtherAmmo() {
    const s = this.state;
    if (!s.types || s.types.length < 2) return false;
    return s.types.some((t) => t !== s.chosen && s.typePools[t].rounds > 0);
  }

  // The next ammo type the gun in hand fires that has rounds (or is loaded).
  chooseNextAmmo() {
    const s = this.state;
    const i = s.types.indexOf(s.chosen);
    for (let k = 1; k <= s.types.length; k++) {
      const t = s.types[(i + k) % s.types.length];
      if (s.typePools[t].rounds > 0 || t === s.loaded) {
        s.choose(t);
        this.bus.emit('weapon:ammoChosen', { id: this.id, type: t });
        return t;
      }
    }
    return s.chosen;
  }

  // The display name of an ammo type ('normal' rounds have none).
  ammoName(type) {
    return this.cfg.ammoTypes[type]?.name ?? null;
  }

  updateSwitching(input, dt) {
    this.switchTimer = Math.max(0, this.switchTimer - dt);
    // Session 25 (Aaron): every gun's carried. RB / LB (and the wheel) rotate through the kinds
    // (config.weapons.rotation), each bringing out the one last held; the weapon cross picks which.
    if (input.wasPressed('weaponNext') || input.wasPressed('weaponCycle')) this.rotate(1);
    // Dec 22: LB is the alien shield's while he has it (the wheel still rolls back).
    if (input.wasPressed('weaponPrev') && !(this.prevTaken && input.activeDevice === 'gamepad')) this.rotate(-1);
    SLOT_ACTIONS.forEach((action, i) => {
      if (i < this.order.length && input.wasPressed(action)) this.select(i);
    });
  }

  // Guns fire once per trigger pull; the shovel keeps swinging while held.
  updateFiring(input) {
    if (this.requireRelease) {
      if (!input.isDown('attack')) this.requireRelease = false;
      this.fireWanted = 0;
      return;
    }
    const w = this.weapon;
    const s = this.state;
    if (w.kind === 'none') return; // Session 15b: empty-handed
    if (w.kind === 'thrown') return; // Session 27: dynamite: combat/Dynamite.js lights and throws it
    if (w.kind === 'saw') return; // Session 28: the chainsaw: combat/Chainsaw.js revs it and cuts
    // Session 10b: automatic guns keep firing while the trigger is held.
    // Dec 22 (Settings: Hold to keep firing): so do the others, if he's asked for it.
    const wants = w.kind === 'melee' || w.auto || (this.keepFiring && w.kind === 'hitscan') ? input.isDown('attack') : w.kind === 'remote' ? input.wasPressed('attack') : this.fireWanted > 0;
    if (!wants) return;
    // M7: the detonator only signals (combat/Explosives.js sets the charges off).
    if (w.kind === 'remote') {
      this.triggered = true;
      return;
    }
    if (s.usesAmmo && s.mag === 0) {
      if (!this.reloadInHand() && input.wasPressed('attack')) this.bus.emit('weapon:empty');
      this.fireWanted = 0;
      return;
    }
    if (!s.fire()) return;
    this.fireWanted = 0;
    // Dec 23: the flare gun: combat/Flares.js counts the flares and flies them.
    if (w.kind === 'flare') {
      if (!this.fireFlare?.()) return this.bus.emit('weapon:empty');
      this.shotTime = 0;
      this.fireSlow = this.cfg.fireSlowSeconds;
      return;
    }
    // Dec 25: a hatchet: combat/Hatchets.js throws it.
    if (w.kind === 'hatchet') {
      if (!this.throwHatchet?.()) return;
      this.shotTime = 0;
      this.fireSlow = w.slowSeconds;
      return;
    }
    this.fireSlow = w.slowSeconds ?? this.cfg.fireSlowSeconds; // Session 27: the maul's heavier
    if (w.kind === 'melee') {
      this.meleeTimer = w.hitDelay;
      this.swingTime = 0;
      this.bus.emit('weapon:swing', { id: this.id, quiet: this.markTakeDowns(w) });
    } else {
      this.shotTime = 0;
      this.fireHitscan(w);
      this.player.kick(w.recoilDegrees);
      this.player.shake(w.shake ?? 0);
      this.bus.emit('weapon:fired', { id: this.id, ammo: s.loaded });
    }
  }

  fireHitscan(w) {
    const eye = this.eye;
    const dmg = w.damage * this.state.damageScale; // Session 20: alien shells hit 1.5x
    const spread = (this.aiming ? w.aimSpreadDegrees : w.spreadDegrees) * DEG_TO_RAD;
    const check = Math.min(w.range, MISS_CHECK_DISTANCE);
    const half = check / 2;
    this.colliders.query(eye.x + this.forward.x * half, eye.z + this.forward.z * half, half + spread * check, this.blockers);
    const living = this.targets();
    this.pelletHits.clear();

    for (let i = 0; i < w.pellets; i++) {
      const dir = spreadDirection(this.forward, this.right, this.up, spread, this.rng, this.dir);
      const inRoom = this.player.space ? this.spaceRays.get(this.player.space) : null;
      const blocked = inRoom ? inRoom(eye, dir, w.range) : rayBlockers(eye, dir, this.blockers, w.range, this.ground);
      const count = rayEnemiesAll(eye, dir, living, blocked, this.rayHits);
      if (count === 0) {
        if (blocked < check) {
          // damage: what the round still carries (Session 14: cars take it).
          const damage = dmg * falloff(blocked, w.falloffStart, w.falloffEnd, w.falloffMin);
          this.bus.emit('weapon:impact', { x: eye.x + dir.x * blocked, y: eye.y + dir.y * blocked, z: eye.z + dir.z * blocked, damage, id: this.id });
        }
        continue;
      }
      // Penetration: the round carries on through up to `pierce` zombies,
      // keeping `pierceKeep` of its damage after each one.
      const pierce = Math.min(count, w.pierce ?? 1);
      let carried = 1;
      for (let k = 0; k < pierce; k++) {
        const hit = this.rayHits[k];
        const at = this.hitAt;
        at.x = eye.x + dir.x * hit.distance;
        at.y = eye.y + dir.y * hit.distance;
        at.z = eye.z + dir.z * hit.distance;
        const stopped = shieldStops(hit.enemy, at, eye); // Dec 22: a riot shield: this pellet goes no further
        const part = helmetPart(hit.enemy, hit.part, w); // Session 17: an army helmet stops the headshot bonus
        const mult = partMultiplier(hit.enemy, part, this.cfg.headshotMultiplier);
        const damage = stopped ? 0 : dmg * carried * falloff(hit.distance, w.falloffStart, w.falloffEnd, w.falloffMin) * mult;
        let entry = this.pelletHits.get(hit.enemy);
        if (!entry) {
          entry = { damage: 0, part: stopped ? 'shield' : 'body', pellets: 0, x: at.x, y: at.y, z: at.z };
          this.pelletHits.set(hit.enemy, entry);
        }
        if (stopped) break; // (one that got round it says where the shot landed)
        if (entry.part === 'shield') entry.part = 'body';
        entry.damage += damage;
        if (PART_RANK[part] > PART_RANK[entry.part]) entry.part = part;
        entry.pellets += 1;
        entry.x = at.x;
        entry.y = at.y;
        entry.z = at.z;
        carried *= w.pierceKeep ?? 1;
      }
    }

    // One hit per zombie per shot, however many pellets landed.
    for (const [zombie, e] of this.pelletHits) {
      const scaled = { id: this.id, stagger: w.stagger, knockback: w.knockback * e.pellets, helmetPierce: Boolean(w.helmetPierce) }; // id: the witch backs off from the shotgun
      const killed = this.applyHit(zombie, e.damage, e.part, scaled, e, eye);
      if (!zombie.shrugs) this.bus.emit('weapon:hit', { killed, part: e.part, melee: false });
    }
  }

  // Dec 22 (stealth): as a swing starts, who it'd put down without a sound (they hadn't noticed him, and he's behind
  // them). True if the one it's going for is: then the swing itself is too quiet to turn round to.
  markTakeDowns(w) {
    const S = this.stealth;
    this.takeDowns.clear();
    if (!S) return false;
    for (const e of this.swingTargets(w.reach + 0.6)) if (canTakeDown(this.eye, e, S)) this.takeDowns.add(e);
    if (!this.takeDowns.size) return false;
    const flat = Math.hypot(this.forward.x, this.forward.z) || 1;
    const first = meleeTarget(this.eye, this.forward.x / flat, this.forward.z / flat, this.meleeList, w.reach + 0.6, w.arcDegrees * DEG_TO_RAD);
    return Boolean(first && this.takeDowns.has(first));
  }

  // The blow lands on one of them: it's down (the witch: a share of her health).
  takeDown(target, w, at) {
    const S = this.stealth;
    const witch = Boolean(target.takeHit);
    const amount = witch ? target.maxHealth * S.witchShare : target.health;
    target.silenced = true;
    const killed = this.applyHit(target, amount, 'weak', w, at, this.eye);
    if (!witch) this.enemies.startle?.(target.x, target.z, S.startle, target);
    this.bus.emit('stealth:takedown', { target, witch });
    return killed;
  }

  updateMelee(dt) {
    if (this.meleeTimer < 0) return;
    this.meleeTimer -= dt;
    if (this.meleeTimer > 0) return;
    this.meleeTimer = -1;
    const w = this.weapon;
    if (w.kind !== 'melee') return;
    const flat = Math.hypot(this.forward.x, this.forward.z) || 1;
    const fx = this.forward.x / flat;
    const fz = this.forward.z / flat;
    // Session 27: a heavy weapon cleaves through everything in its arc (the nearest first).
    const near = this.swingTargets(w.reach);
    const hits = w.cleave > 1 ? meleeTargets(this.eye, fx, fz, near, w.reach, w.arcDegrees * DEG_TO_RAD, w.cleave) : [meleeTarget(this.eye, fx, fz, near, w.reach, w.arcDegrees * DEG_TO_RAD)].filter(Boolean);
    if (!hits.length) {
      // The maul's head into the ground (or the air): a thud and a jolt.
      if (w.thudShake) {
        this.player.shake(w.thudShake);
        this.bus.emit('weapon:thud', { id: this.id, x: this.eye.x + fx * w.reach * 0.7, z: this.eye.z + fz * w.reach * 0.7 });
      } else this.clank(w);
      return;
    }
    let scale = 1;
    for (const target of hits) {
      const at = { x: target.x, y: this.eye.y - 0.4, z: target.z };
      // A swing from behind a mutant lands on its weak spot.
      const quiet = this.takeDowns.has(target) && canTakeDown(this.eye, target, { ...this.stealth, behindDegrees: 110 }); // (it may have shifted since the swing began)
      const part = quiet || meleeFromBehind(this.eye, target) ? 'weak' : shieldStops(target, at, this.eye) ? 'shield' : 'body';
      const killed = quiet ? this.takeDown(target, w, at) : this.applyHit(target, w.damage * scale * partMultiplier(target, part, 1), part, w, at, this.eye);
      if (!target.shrugs) this.bus.emit('weapon:hit', { killed, part, melee: true, id: this.id, x: target.x, z: target.z, first: scale === 1, target });
      scale *= w.cleaveKeep ?? 1;
    }
    this.takeDowns.clear();
    this.player.shake(w.shake ?? 0.15);
  }

  // Dec 22: who a swing could reach at all: near enough, at his height (not
  // the dead at the foot of the tower) and with no wall, door or trunk between
  // (the shovel used to land straight through them). The chain-link doesn't
  // stop it, as it doesn't stop a shot. Combat's chainsaw asks too.
  swingTargets(reach) {
    const out = this.meleeList;
    out.length = 0;
    const eye = this.eye;
    for (const e of this.targets()) {
      const d = Math.hypot(e.x - eye.x, e.z - eye.z);
      if (d - e.hitRadius > reach || !inSwingHeight(eye.y, e)) continue;
      const y = Math.max((e.y ?? 0) + 0.3, Math.min((e.y ?? 0) + e.height - 0.1, eye.y - 0.4));
      if (this.clearWay(e.x, y, e.z, d - e.hitRadius)) out.push(e);
    }
    return out;
  }

  // Nothing solid between the eye and (x, y, z), over the first `reach` metres of the way there.
  clearWay(x, y, z, reach) {
    if (reach <= 0.05) return true;
    const eye = this.eye;
    const d = this.wayDir;
    d.x = x - eye.x;
    d.y = y - eye.y;
    d.z = z - eye.z;
    const len = Math.hypot(d.x, d.y, d.z) || 1;
    d.x /= len;
    d.y /= len;
    d.z /= len;
    return this.solidAlong(d, reach, NO_GROUND) >= reach - 0.05;
  }

  // How far along dir from the eye before something solid (an interior's walls, when he's in one), up to max.
  solidAlong(dir, max, ground = this.ground) {
    const eye = this.eye;
    const inRoom = this.player.space ? this.spaceRays.get(this.player.space) : null;
    if (inRoom) return inRoom(eye, dir, max);
    this.colliders.query(eye.x + (dir.x * max) / 2, eye.z + (dir.z * max) / 2, max / 2 + 1, this.blockers);
    return rayBlockers(eye, dir, this.blockers, max, ground);
  }

  // Dec 22: a swing that finds no one but does find a trunk, a wall or the ground: it rings, and jolts his arms.
  clank(w) {
    const t = this.solidAlong(this.forward, w.reach);
    if (t >= w.reach) return;
    const { eye, forward: f } = this;
    this.player.shake(0.1);
    const surface = this.player.space ? 'stone' : surfaceAlong(eye, f, this.blockers, t + 0.1);
    this.bus.emit('weapon:clank', { id: this.id, x: eye.x + f.x * t, y: eye.y + f.y * t, z: eye.z + f.z * t, surface });
  }

  // Controller look slows over a zombie's body or head (stronger aimed).
  // Dec 22: with a gun in hand only, not at a sprint, and only for a body he
  // could hit (it used to drag the look over the dead behind walls and trees).
  updateAimAssist() {
    if (!this.assistCfg.enabled || this.assistShare === 0 || (this.weapon.kind !== 'hitscan' && this.weapon.kind !== 'hatchet') || this.player.sprinting) {
      this.player.lookScale = 1;
      return;
    }
    const targets = this.assistTargets;
    const living = this.targets();
    while (targets.length < living.length * 2) targets.push({ x: 0, y: 0, z: 0, r: 0 });
    let n = 0;
    for (const z of living) {
      if (z.noAssist) continue;
      const body = targets[n++];
      body.x = z.x;
      body.z = z.z;
      body.y = z.y + z.headBottom * 0.55;
      body.r = z.hitRadius;
      const head = targets[n++];
      const h = z.headAt;
      head.x = z.x + (h ? Math.sin(z.facing) * h.ahead : 0);
      head.z = z.z + (h ? Math.cos(z.facing) * h.ahead : 0);
      head.y = z.y + (h ? h.bottom + h.top : z.headBottom + z.height) / 2;
      head.r = z.headRadius;
    }
    const slow = aimSlowdown(this.eye, this.forward, targets, this.aiming ? this.assistCfgAiming : this.assistCfg, n, this.assistClear);
    this.player.lookScale = Math.max(0.15, 1 - (1 - slow) * (this.assistShare ?? 1)); // Dec 22: as much of it as he's asked for
  }

  // Which rounds a gun fires (its config's `ammo`, else its own id).
  ammoType(id) {
    return this.cfg[id].ammo ?? id;
  }

  // A weapon's state, drawing on its ammo type's pool (made the first
  // time, holding that gun's starting reserve).
  addState(id) {
    if (!(this.cfg[id].magSize > 0)) {
      // No rounds (the shovel, the detonator): no pool.
      const state = new WeaponState(this.cfg[id]);
      state.init();
      this.states[id] = state;
      return state;
    }
    const type = this.ammoType(id);
    const fresh = !this.pools[type];
    if (fresh) this.pools[type] = { rounds: 0 };
    const state = new WeaponState(this.cfg[id], this.pools[type], type);
    // Session 20: the other ammo types it fires (alien shells), each a shared pool.
    for (const alt of this.cfg[id].altAmmo ?? []) {
      if (!this.pools[alt]) this.pools[alt] = { rounds: 0 };
      state.addType(alt, this.pools[alt], this.cfg.ammoTypes[alt]);
    }
    state.init(this.cfg[id].magSize, fresh ? this.cfg[id].startReserve ?? 0 : null);
    this.states[id] = state;
    return state;
  }

  // Rounds of an ammo type in reserve (null if no gun here fires them).
  ammoRounds(type) {
    return this.pools[type] ? this.pools[type].rounds : null;
  }

  // Add rounds to a pool; false if no gun here fires them.
  addAmmo(type, rounds) {
    if (!this.pools[type]) return false;
    this.pools[type].rounds += rounds;
    return true;
  }

  // M7: add or take away a weapon slot (the detonator, while charges are
  // out or in hand). Taking away the one in hand switches back to the
  // starting weapon.
  setSlot(id, present) {
    const has = this.order.includes(id);
    if (present === has) return;
    const current = this.id;
    if (present) {
      this.order.push(id);
      if (!this.states[id]) this.addState(id); // Session 20: a gun off the rack keeps its magazine
      return;
    }
    this.order = this.order.filter((x) => x !== id);
    if (current === id) {
      // Dec 25: back to what he had before it (the detonator, once it's gone off), not the shovel.
      const back = this.order.indexOf(this.before);
      this.index = back >= 0 ? back : Math.max(0, this.order.indexOf(this.cfg.startingWeapon));
      this.switchTimer = this.cfg.switchSeconds;
      this.bus.emit('weapon:switched', { id: this.id });
    } else {
      this.index = this.order.indexOf(current);
    }
  }

  // ---- what Tom carries (Session 20; Session 25: everything) -------------------

  // Does Tom own it? (Session 25: everything found is carried. `rack` and
  // `belt` are kept empty, for older saves: loadPlayer hands their guns back.)
  has(id) {
    return this.order.includes(id) || this.rack.includes(id) || this.belt.includes(id);
  }

  // A weapon found: Tom carries it (Session 25, Aaron: "I think the player
  // should be able to carry every gun"). Returns 'carried'.
  take(id) {
    for (const list of [this.rack, this.belt]) {
      const i = list.indexOf(id);
      if (i >= 0) list.splice(i, 1);
    }
    if (this.order.includes(id)) return 'carried';
    this.setSlot(id, true);
    if (id !== 'hands') this.setSlot('hands', false);
    return 'carried';
  }

  // The guns Tom has found (for the comms room's rack, which shows them).
  get found() {
    return this.order.filter((id) => slotOf(this.cfg.loadout, id) && slotOf(this.cfg.loadout, id) !== 'melee');
  }

  // Into Tom's hands, by id (the weapon cross). False if he hasn't got it.
  selectId(id) {
    const i = this.order.indexOf(id);
    if (i < 0) return false;
    this.select(i);
    return true;
  }

  // Session 25: which kind (config.weapons.rotation) a weapon is, or null.
  kindOf(id) {
    return this.cfg.rotation?.find((k) => k.weapons.includes(id))?.id ?? null;
  }

  // The weapon a kind brings out: the one last held of it, else the first
  // of it Tom carries (null: none of that kind).
  // able(id): only the ones it says yes to.
  pickOf(kind, able = () => true) {
    const k = this.cfg.rotation.find((x) => x.id === kind);
    const last = this.picks[kind];
    if (last && this.order.includes(last) && able(last)) return last;
    return k.weapons.find((id) => this.order.includes(id) && able(id)) ?? null;
  }

  // Dec 22 (the text audit): anything left to fire in it? (Yes, for what doesn't take ammo.)
  hasRounds(id) {
    const s = this.states[id];
    return !s?.usesAmmo || s.mag > 0 || Object.values(s.typePools).some((p) => p.rounds > 0);
  }

  // RB / LB: on to the next (dir 1) or previous (-1) kind Tom carries anything of. Dec 22 (the text audit): a gun
  // with nothing to fire is passed over (the weapon cross still has it).
  rotate(dir) {
    const kinds = this.cfg.rotation ?? [];
    if (!kinds.length) return this.select(this.index + dir);
    // Dec 27: one the moment asks for by name (encounters/Outpost.js, up the watchtower): the next press brings it out.
    if (this.nextUp && this.nextUp !== this.id && this.order.includes(this.nextUp)) return this.selectId(this.nextUp);
    const here = kinds.findIndex((k) => k.id === this.kindOf(this.id));
    for (let step = 1; step <= kinds.length; step++) {
      const i = (((here < 0 ? (dir > 0 ? -1 : 0) : here) + dir * step) % kinds.length + kinds.length) % kinds.length;
      const id = this.pickOf(kinds[i].id, (w) => this.hasRounds(w));
      if (id && id !== this.id) {
        this.swapped = true; // Dec 27: he knows how (story/FirstDay.js's prompt)
        return this.selectId(id);
      }
    }
    return false;
  }

  // Was the detonator's trigger pulled since the last call? (M7)
  consumeTrigger() {
    const t = this.triggered;
    this.triggered = false;
    return t;
  }

  // The zombies, plus any extra targets that can be hit now (M7).
  targets() {
    const living = this.enemies.living;
    if (this.extraTargets.length === 0) return living;
    const list = this.targetList;
    list.length = 0;
    for (const z of living) list.push(z);
    for (const t of this.extraTargets) {
      if (t.group) {
        for (const g of t.group) if (g.targetable) list.push(g);
      } else if (t.targetable) list.push(t);
    }
    return list;
  }

  applyHit(target, amount, part, weapon, at, from) {
    if (target.takeHit) return target.takeHit(amount, part, weapon, at, from);
    const killed = this.enemies.damage(target, amount, part, weapon, at, from);
    if (!killed) this.enemies.provoke?.(target, this.player.position?.x ?? from.x, this.player.position?.z ?? from.z); // Dec 22
    else this.bus?.emit('player:kill', { zombie: target }); // Part Two: the band drinks it (combat/AlienShield.js)
    return killed;
  }

  // Debug: rounds into every pool (each shared pool once).
  giveAmmo(rounds) {
    for (const [type, pool] of Object.entries(this.pools)) if (!this.cfg.ammoTypes[type]) pool.rounds += rounds; // not alien shells (their own item)
  }

  dispose() {}
}
