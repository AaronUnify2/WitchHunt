// One zombie (pure logic, no rendering): a normal zombie or a mutant,
// with its own size, health, reach and swipe timing set when it spawns.
// It climbs out of the ground beside its sigil, then walks where its
// brain points it (EnemyManager and ZombieBrain set `mode` and the goal):
//  - 'chase': straight at the player, swiping when in reach;
//  - 'search' / 'wander': toward (goalX, goalZ), never swiping.
// M5: at the station a route can override where it walks (via, set by
// EnemyManager from the station's siege routing): it heads for (viaX,
// viaZ) instead, and if a defence is in the way (barrier) it claws that
// when it gets there. A chasing zombie still swipes at a player in reach.
// Hit: flinches and staggers. Killed: falls, lies as a corpse, sinks away
// and returns to the pool. At dawn it can burrow back into the ground.
//
// States: 'free' (in the pool), 'rise', 'walk', 'attack', 'stagger',
// 'dying', 'corpse', 'burrow'. Facing is an angle on the ground plane:
// direction (sin a, cos a).

import { growPrickles, initPrickles } from './prickles.js';
import { initMoves, maybeStartMove, updateMove } from './mutantMoves.js';

// Sprite frame columns in the zombie atlas (see render/zombieSprite.js).
export const ZOMBIE_FRAMES = {
  walk: [0, 1, 2, 3],
  attackWindup: 4,
  attackStrike: 5,
  stagger: 6,
  dying: [7, 8, 9, 10],
  corpse: 10,
  strikeRear: 11, // Nov 16: the Screamer's snake strike: reared back, the jaw dropping
  strikeLunge: 12, // and the lunge: neck out long, the jaw unhinged
  count: 13,
};

// Session 15b: dormant (the gas station's authored mutant, crouched and still) and wake (unfolding).
const ALIVE = new Set(['rise', 'walk', 'attack', 'stagger', 'dormant', 'wake', 'move']); // Nov 16: 'move', a mutant's attack (ai/mutantMoves.js)

// Session 13: each zombie spawned gets a fresh look seed, which picks its
// clothes, hair and build (render/zombieLook.js). Cosmetic: a plain
// counter, never the game's random numbers.
let lookCounter = 0;

// Dec 22: which one it is. A zombie's place in the pool comes back as another a few seconds after it's dead (or gone
// to ground), so whoever keeps hold of one asks with stillUp(held), not z.alive. (Aaron, Night 2: the Screamer dropped
// fast; its place became one of the dead at the outpost, and the night waited on that one, its marker over it.)
let lives = 0;
export const holdOn = (z) => ({ z, life: z.life });
export const stillUp = (held) => Boolean(held?.z?.alive && held.z.life === held.life);
function nextLookSeed() {
  lookCounter = (lookCounter + 1) | 0;
  return lookCounter;
}

// Roll a zombie's speed (m/s) for a level: a multiple of the player's
// sprint, skewed toward the slow end (DESIGN.md "Speed variance").
export function rollSpeed(levelCfg, sprintSpeed, skew, rng) {
  const t = Math.pow(rng.next(), skew);
  return sprintSpeed * (levelCfg.speedMin + (levelCfg.speedMax - levelCfg.speedMin) * t);
}

export class Zombie {
  constructor(zombieConfig) {
    this.cfg = zombieConfig;
    this.state = 'free';
    this.x = 0;
    this.y = 0; // ground height under it (set by EnemyManager)
    this.z = 0;
    this.wonderTurn = 0.6; // Dec 22: how briskly it turns to look, as a share of turnRate (EnemyManager: detection.suspicion.turn)
    this.moveScale = 1; // set each frame by EnemyManager (undergrowth slows it)
    // Reused circle for the torch's glare check (no allocation per frame).
    this.glareCircle = { x: 0, z: 0, r: zombieConfig.hitRadius, vr: zombieConfig.hitRadius, base: 0, top: zombieConfig.height };
    this.applyBody(zombieConfig);
  }

  // Size and fighting numbers: the zombie config, or a mutant's (any
  // field missing from `s` falls back to the zombie config).
  applyBody(s) {
    const c = this.cfg;
    this.radius = s.radius ?? c.radius;
    // Hit shape for hitscan (read by combat/hitscan.js).
    this.hitRadius = s.hitRadius ?? c.hitRadius;
    this.height = s.height ?? c.height;
    this.headBottom = s.headBottom ?? c.headBottom;
    this.headRadius = s.headRadius ?? c.headRadius;
    this.headAt = s.headAt ?? null; // { ahead, bottom, top, hump }: a head out in front of it (the prickle zombie)
    this.attackReach = s.attackReach ?? c.attackReach;
    this.attackWindup = s.attackWindup ?? c.attackWindup;
    this.attackRecover = s.attackRecover ?? c.attackRecover;
    this.attackDamage = s.attackDamage ?? c.attackDamage;
    this.turnRate = s.turnRate ?? c.turnRate;
    this.turnMax = s.turnMax ?? null; // Dec 22: the most it can turn (rad/s): the riot dead, slow enough to get round
    this.blow = s.blow ?? null; // { push, hop, shake, arcDegrees }: its swipe throws Tom, and only lands in front of it
    this.deathSeconds = s.deathSeconds ?? c.deathSeconds;
    this.unmoved = s.unmoved ?? false; // a vehicle stops dead against it (the Hollow)
    this.staggerScale = s.staggerScale ?? 1;
    this.headshotMultiplier = s.headshotMultiplier ?? null; // null: the weapons' default
    this.weakSpot = s.weakSpot ?? null; // { back, height, radius, multiplier }: the mutant's
    this.charge = s.charge ?? null; // the mutant's bursts of sprinting steps while chasing
    this.knockbackScale = s.knockbackScale ?? 1;
    this.moves = s.moves ?? null; // Nov 16: the mutant's slam, backhand, spin and leap (ai/mutantMoves.js)
    this.glareCircle.r = this.hitRadius;
    this.glareCircle.vr = this.hitRadius;
  }

  // opts: { kind ('zombie' | 'mutant'), variant, health, body (a mutant's
  // config), rise (climb out of the ground first), mode }.
  spawn(x, z, facing, speed, opts = {}) {
    this.kind = opts.kind ?? 'zombie';
    this.variant = opts.variant ?? 'citizen';
    this.lookSeed = nextLookSeed(); // Session 13: its clothes, hair and build (cosmetic)
    this.life = ++lives; // Dec 22: which one it is (holdOn, stillUp)
    this.applyBody(opts.body ?? this.cfg);
    this.state = opts.rise ? 'rise' : 'walk';
    this.x = x;
    this.z = z;
    this.facing = facing;
    this.speed = speed;
    this.maxHealth = opts.health ?? this.cfg.health;
    this.health = this.maxHealth;
    this.mode = opts.mode ?? 'chase';
    this.pace = 1; // speed multiplier for the mode (wandering is slower)
    this.goalX = x;
    this.goalZ = z;
    this.hasGoal = false;
    this.timer = 0;
    this.struck = false;
    this.walked = 0; // metres, drives the walk cycle
    this.kbX = 0; // knockback still to apply
    this.kbZ = 0;
    this.flash = 0;
    this.sink = opts.rise ? 1 : 0; // 0..1, how far into the ground (rising, burrowing, a sinking corpse)
    this.chargeLeft = 0; // metres of sprinting still to go in this burst
    this.chargeTimer = 0; // seconds to the next burst while chasing
    this.chargeStarted = false; // set on the frame a burst starts (EnemyManager reports it)
    this.swingStarted = false; // Dec 22: and as it winds up a swipe at Tom
    this.clearVia();
    this.attackBarrier = null; // the defence it's clawing (M5), or null for the player
    this.screamT = 0;
    this.silenced = false; // Dec 22: put down without a sound (Weapons)
    this.siege = null; // Dec 22: 'riot', 'thrower' or 'hollow' (ai/SiegeDead.js), and what that gives it:
    this.shield = null; // the riot shield (combat/hitscan.js meetShield)
    this.reel = null; // (seconds) => thrown off by a flit (AlienShield)
    this.posed = null; // the atlas column to hold while it stands or walks (the thrower's arms up)
    this.witchLit = 0; // 0..1, lit by the witch's green (ZombieRenderer)
    this.worm = false; // Dec 26: worms in somebody's clothes (EnemyManager.becomeWorm; drawn by render/WormRenderer.js)
    this.wormShown = false; // ...and it's drawn as one this frame
    this.square = 1;
    initMoves(this);
    initPrickles(this, this.moves?.throw);
  }

  // M5: no station route this frame.
  clearVia() {
    this.via = false;
    this.viaX = 0;
    this.viaZ = 0;
    this.barrier = null;
    this.viaReach = 0.55;
  }

  // It has just become aware of the player: a mutant charges a few fast
  // steps at them, then keeps bursting forward every few seconds.
  noticed() {
    const c = this.charge;
    if (!c) return;
    this.startCharge(c.firstSteps);
    this.chargeTimer = c.interval;
  }

  startCharge(steps) {
    this.chargeLeft = steps * this.charge.stepLength;
    this.chargeStarted = true;
  }

  get charging() {
    return this.chargeLeft > 0;
  }

  get alive() {
    return ALIVE.has(this.state);
  }

  get active() {
    return this.state !== 'free';
  }

  // player: { x, z }. onStrike(zombie) is called when a swipe lands while
  // the player is still in reach.
  update(dt, player, onStrike) {
    const c = this.cfg;
    this.flash = Math.max(0, this.flash - dt);
    this.applyKnockback(dt);
    growPrickles(this, this.moves?.throw, dt);

    switch (this.state) {
      case 'rise':
        this.timer += dt;
        this.sink = Math.max(0, 1 - this.timer / (c.riseSeconds ?? 1.5));
        if (this.sink === 0) {
          this.state = 'walk';
          this.timer = 0;
        }
        break;
      case 'dormant':
        // Crouched, folded over, waiting (the renderer twitches it). Nothing else.
        this.timer += dt;
        break;
      case 'wake':
        // Unfolding to its full height (the renderer's 'wake', over wakeSeconds); then it comes.
        this.timer += dt;
        if (this.timer >= (this.wakeSeconds ?? 2)) {
          this.state = 'walk';
          this.timer = 0;
        }
        break;
      case 'walk':
        if (this.mode === 'chase') {
          this.updateCharge(dt);
          if (this.via && Math.hypot(player.x - this.x, player.z - this.z) > this.attackReach) this.walkVia(dt);
          else this.walkToPlayer(dt, player);
        } else {
          this.chargeLeft = 0; // bursts are only ever at the player
          if (this.mode === 'suspicious') this.turnToward(this.lastX - this.x, this.lastZ - this.z, dt * this.wonderTurn); // Dec 22: it stops and looks
          else if (this.via) this.walkVia(dt);
          else if (this.hasGoal) this.walkToGoal(dt);
        }
        break;
      case 'attack': {
        if (this.attackBarrier) {
          this.clawBarrier(dt, onStrike);
          break;
        }
        const dx = player.x - this.x;
        const dz = player.z - this.z;
        this.turnToward(dx, dz, dt);
        this.timer += dt;
        // Dec 22: it leans in as it winds up (config.zombies.attackStep m/s): a half step back doesn't lose it.
        if (!this.struck && c.attackStep) {
          const gap = Math.hypot(dx, dz) - this.attackReach * 0.9;
          if (gap > 0) this.stepForward(Math.min(gap, c.attackStep * this.moveScale * dt));
        }
        if (!this.struck && this.timer >= this.attackWindup) {
          this.struck = true;
          if (Math.hypot(dx, dz) <= this.attackReach && this.inFront(dx, dz)) onStrike?.(this);
        }
        if (this.timer >= this.attackWindup + this.attackRecover) this.state = 'walk';
        break;
      }
      case 'move':
        updateMove(this, this.moves, player, dt, onStrike);
        break;
      case 'stagger':
        this.timer -= dt;
        if (this.timer <= 0) this.state = 'walk';
        break;
      case 'dying':
        this.timer += dt;
        if (this.timer >= this.deathSeconds) {
          this.state = 'corpse';
          this.timer = 0;
        }
        break;
      case 'corpse':
        this.timer += dt;
        this.sink = Math.max(0, (this.timer - (c.corpseSeconds - c.corpseSinkSeconds)) / c.corpseSinkSeconds);
        if (this.timer >= c.corpseSeconds) this.state = 'free';
        break;
      case 'burrow':
        this.timer += dt;
        this.sink = Math.min(1, this.timer / (c.burrowSeconds ?? 2.5));
        if (this.sink >= 1) this.state = 'free';
        break;
      default:
        break;
    }
  }

  walkToPlayer(dt, player) {
    const dx = player.x - this.x;
    const dz = player.z - this.z;
    const dist = Math.hypot(dx, dz);
    this.turnToward(dx, dz, dt);
    // Nov 16: a mutant picks its attacks (from further off than its old swipe: ai/mutantMoves.js).
    if (this.moves && !this.via && maybeStartMove(this, this.moves, player, dt)) return;
    if (dist <= this.attackReach) {
      if (!this.inFront(dx, dz)) return; // round behind it: it has to turn first
      this.state = 'attack';
      this.timer = 0;
      this.struck = false;
      this.swingStarted = true;
      this.chargeLeft = 0; // a burst ends in a swipe
      return;
    }
    const speed = this.charging ? this.charge.speed * this.moveScale : this.speed * this.pace * this.moveScale;
    const step = Math.min(speed * dt, dist - this.attackReach * 0.9);
    this.stepForward(step);
    if (this.charging) {
      this.chargeLeft = Math.max(0, this.chargeLeft - Math.max(0, step));
      // Nov 16: a mutant charging into a car or a pump sets it off.
      if (this.moves) this.impact = { x: this.x + Math.sin(this.facing) * this.radius, z: this.z + Math.cos(this.facing) * this.radius, r: this.radius + 0.5, kind: 'charge' };
    }
  }

  // M5: along the station route; at a defence in the way, start clawing it.
  walkVia(dt) {
    const dx = this.viaX - this.x;
    const dz = this.viaZ - this.z;
    const dist = Math.hypot(dx, dz);
    if (this.barrier && dist <= this.viaReach) {
      this.state = 'attack';
      this.timer = 0;
      this.struck = false;
      this.chargeLeft = 0;
      this.attackBarrier = this.barrier;
      return;
    }
    if (dist < 1e-3) return;
    this.turnToward(dx, dz, dt);
    const speed = this.charging ? this.charge.speed : this.speed * this.pace;
    const step = Math.min(speed * this.moveScale * dt, dist);
    this.stepForward(step);
    if (this.charging) this.chargeLeft = Math.max(0, this.chargeLeft - step);
  }

  // One swipe at a defence: wind up, strike (onStrike(zombie, barrier)), recover.
  clawBarrier(dt, onStrike) {
    this.turnToward(this.viaX - this.x, this.viaZ - this.z, dt);
    this.timer += dt;
    if (!this.struck && this.timer >= this.attackWindup) {
      this.struck = true;
      onStrike?.(this, this.attackBarrier);
    }
    if (this.timer >= this.attackWindup + this.attackRecover) {
      this.state = 'walk';
      this.attackBarrier = null;
    }
  }

  // Every `interval` seconds of chasing, another burst of sprinting steps.
  updateCharge(dt) {
    const c = this.charge;
    if (!c) return;
    this.chargeTimer -= dt; // counts from the start of the last burst
    if (this.chargeTimer > 0 || this.charging) return;
    this.startCharge(c.steps);
    this.chargeTimer = c.interval;
  }

  walkToGoal(dt) {
    const dx = this.goalX - this.x;
    const dz = this.goalZ - this.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 1e-3) return;
    this.turnToward(dx, dz, dt);
    this.stepForward(Math.min(this.speed * this.pace * this.moveScale * dt, dist));
  }

  stepForward(step) {
    step *= this.square;
    if (step <= 0) return;
    this.x += Math.sin(this.facing) * step;
    this.z += Math.cos(this.facing) * step;
    this.walked += step;
  }

  // Sink back into the ground (dawn). No corpse, no loot.
  burrow() {
    if (!this.alive) return;
    this.state = 'burrow';
    this.timer = this.sink * (this.cfg.burrowSeconds ?? 2.5);
  }

  // Take a hit. from: { x, z } where it came from (for knockback).
  // Returns true if this hit killed it.
  // Session 15b: wake a dormant one (the gas station's mutant): it unfolds, then comes.
  wake(seconds) {
    if (this.state !== 'dormant') return;
    this.state = 'wake';
    this.timer = 0;
    this.wakeSeconds = seconds;
  }

  hit(damage, stagger, knockback, from) {
    if (!this.alive) return false;
    if (this.state === 'dormant') this.wake(this.wakeSeconds ?? 2); // shot in its sleep: it wakes
    this.health -= damage;
    this.flash = this.cfg.hitFlashSeconds;
    const max = this.cfg.maxKnockback;
    const dx = this.x - from.x;
    const dz = this.z - from.z;
    const len = Math.hypot(dx, dz) || 1;
    const push = Math.min(knockback * this.knockbackScale, max);
    this.kbX = Math.max(-max, Math.min(max, this.kbX + (dx / len) * push));
    this.kbZ = Math.max(-max, Math.min(max, this.kbZ + (dz / len) * push));
    // Dec 1 (Aaron: the Screamer's death shown as a cutscene, Wyatt's the final shot): lastStand, once, may take
    // the killing blow: if it says so, the zombie stays up on 1 health (the scene kills it).
    if (this.health <= 0 && this.lastStand) {
      const stand = this.lastStand;
      this.lastStand = null;
      if (stand(this)) {
        this.health = 1;
        return false;
      }
    }
    if (this.health <= 0) {
      this.state = 'dying';
      this.timer = 0;
      this.sink = 0;
      this.move = null;
      this.air = 0;
      return true;
    }
    // Nov 16: in the middle of one of its moves a mutant shrugs a hit off (unless it's dizzy from its spin).
    if (this.state === 'move' && this.move?.phase !== 'dizzy') return false;
    if (this.state === 'move') {
      this.move = null;
      this.air = 0;
    }
    // A hit interrupts a swipe that hasn't landed, and stuns for a moment
    // (not while it's still climbing out of the ground).
    const stun = stagger * this.staggerScale;
    if (stun > 0 && this.state !== 'rise' && this.state !== 'wake' && !(this.state === 'attack' && this.struck)) {
      const left = this.state === 'stagger' ? this.timer : 0;
      this.state = 'stagger';
      this.attackBarrier = null;
      this.chargeLeft = 0;
      this.timer = Math.max(left, stun);
    }
    return false;
  }

  applyKnockback(dt) {
    if (this.kbX === 0 && this.kbZ === 0) return;
    const k = Math.min(1, this.cfg.knockbackSpeed * dt);
    const mx = this.kbX * k;
    const mz = this.kbZ * k;
    this.x += mx;
    this.z += mz;
    this.kbX -= mx;
    this.kbZ -= mz;
    if (Math.abs(this.kbX) < 1e-3 && Math.abs(this.kbZ) < 1e-3) this.kbX = this.kbZ = 0;
  }

  turnToward(dx, dz, dt) {
    if (dx === 0 && dz === 0) return;
    const want = Math.atan2(dx, dz);
    let diff = want - this.facing;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff)); // wrap to -pi..pi
    const turn = diff * Math.min(1, this.turnRate * dt);
    if (this.turnMax === null) {
      this.facing += turn;
      return;
    }
    // A slow turner: capped, and it stands and turns rather than walking a wide circle round what it's after.
    const most = this.turnMax * dt;
    this.facing += Math.max(-most, Math.min(most, turn));
    this.square = Math.max(0, Math.cos(diff));
  }

  // Can its blow land that way? (Only a siege one's `blow` has a front.)
  inFront(dx, dz) {
    if (!this.blow?.arcDegrees) return true;
    const d = Math.hypot(dx, dz) || 1;
    return (dx * Math.sin(this.facing) + dz * Math.cos(this.facing)) / d >= Math.cos((this.blow.arcDegrees * Math.PI) / 180);
  }

  // The atlas column to draw this frame.
  get frame() {
    const f = ZOMBIE_FRAMES;
    switch (this.state) {
      case 'rise':
      case 'burrow':
        return f.walk[0];
      case 'walk':
        if (this.screamT > 0) return f.attackWindup; // Round 2: the Screamer, screaming (ai/Screamers.js)
        if (this.posed !== null) return this.posed;
        return f.walk[Math.floor(this.walked * this.cfg.walkFrameRate * f.walk.length) % f.walk.length];
      case 'move':
        if (this.move?.kind === 'snake') return this.move.phase === 'rear' ? f.strikeRear : f.strikeLunge; // Nov 16: the Screamer's strike
        return this.struck ? f.attackStrike : f.attackWindup;
      case 'attack':
        return this.struck ? f.attackStrike : f.attackWindup;
      case 'stagger':
        return f.stagger;
      case 'dying':
        return f.dying[Math.min(f.dying.length - 1, Math.floor((this.timer / this.deathSeconds) * f.dying.length))];
      default:
        return f.corpse;
    }
  }
}
