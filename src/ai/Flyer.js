// Session 22 (M10.3 spike, debug only): a flying enemy, the Mothman's
// flyovers and dives (DESIGN.md "The Mothman"). Rough on purpose: it
// answers "can a flyer move, read, be shot and hurt Tom, cheaply?", not
// what the Mothman looks like or how his fights are scripted.
//
//  - It works through a script (config.spikes.flyer.script): passes over
//    Tom, circling between, then dives that strike if they reach him; then
//    it leaves. Its steering is ai/flyerPath.js (tested).
//  - It's one of the weapons' extra targets (the zombies' hit shape, high
//    up). It can't die out here: below fleeAt of its health it flies off.
//  - Its look: the Mothman's model (Session 24; render/MothmanRenderer.js):
//    one draw call, no lights, red eyes that aren't fogged.
//
//  - The bug-zapper night (encounters/BugZapper.js) fights it for real, by its
//    tune (config.bugZapper.tune: a tune with a `windup`): it stops in the air
//    before every dive, wings wide, its eyes flaring, where it'll strike lit
//    red on the ground; it comes straight down that line; a flit's clear of
//    it; the alien shield stops it dead and it's down for a few seconds.
//
// Events: 'flyer:struck' { damage }, 'flyer:left' { hurt }, 'flyer:windup', 'flyer:stunned' { x, z }.

import { DEBUG, ENEMY_TABS } from '../debug/DebugMenu.js';
import { MothmanRenderer } from '../render/MothmanRenderer.js';
import { MothGaze } from '../render/mothmanFx.js';
import { steerTo, circlePoint, passEnd, climbEnd, nextMove, lineDive, passedWithin } from './flyerPath.js';

const DOWN = new Set(['thrown', 'stunned']);

export class Flyer {
  constructor(cfg, bus) {
    this.cfg = cfg;
    this.fc = cfg.spikes.flyer;
    this.bus = bus;
    this.active = false;
  }

  // ctx: { scene, player, combat, sfx, notify, rng, ground }.
  init(ctx) {
    Object.assign(this, ctx);
    this.build();
    this.p = { x: 0, y: 0, z: 0 };
    this.v = { x: 0, y: 0, z: 0 };
    const f = this.fc;
    // The weapons' extra target: the hit shape round its body's foot.
    this.target = {
      x: 0,
      y: 0,
      z: 0,
      targetable: false,
      alive: true,
      hitRadius: f.hitRadius,
      height: f.height,
      headBottom: f.headBottom,
      headRadius: f.headRadius,
      headshotMultiplier: f.headshotMultiplier,
      noAssist: true, // the aim doesn't stick to it: a fast flyer should be hard to track
      takeHit: (amount, part, weapon, at) => this.hit(amount, part, at),
    };
    this.combat.weapons.extraTargets.push(this.target);
  }

  // Its look: the Mothman's model (render/MothmanRenderer.js), posed by what it's doing.
  build() {
    this.renderer = new MothmanRenderer(this.cfg.mothman);
    this.renderer.init(this.scene, 1);
    this.gaze = new MothGaze(this.cfg.mothman.colours.eyes);
    this.gaze.init(this.scene);
    this.look = { active: false, x: 0, y: 0, z: 0, facing: 0, state: 'glide', timer: 0, flap: 0, pitch: 0, roll: 0, flash: 0 };
    this.flap = 0;
    this.flash = 0;
    this.strikeShow = 0;
    this.stand = 0; // 0: posed about its middle (flying), 1: about its feet; eased as the pose is
    this.mark = { x: 0, y: 0, z: 0 }; // where the dive it's winding up for will strike
    this.line = { x: 0, y: 0, z: 0, left: 0 }; // the way it's going, and how far
  }

  // ---- starting and stopping ----------------------------------------------------------------------

  // In from far off, on its script. Session 25: opts { script } (the crashed plane's Mothman, story: true).
  // Aaron (Nov 14): opts.tune: numbers that replace the flyer's own for this one fight (the plane's Mothman:
  // faster, closer, far harder: config.crashedPlane.encounter.mothmanTune). stop() puts the usual ones back.
  // The bug-zapper night: opts.at { x, y, z }: it starts there, already moving (opts.first); opts.canDive(): false
  // while it can't get at him (indoors): it passes over instead; opts.settle(at): where it may lie, thrown down.
  send(opts = {}) {
    this.baseFc ??= this.fc;
    this.fc = opts.tune ? { ...this.baseFc, ...opts.tune } : this.baseFc;
    const f = this.fc;
    this.script = opts.script ?? f.script;
    this.story = Boolean(opts.story);
    this.unbeatable = Boolean(opts.unbeatable); // Session 32: the Mothman at the plane: it flinches, it never leaves
    const t = this.player.position;
    const a = this.rng.range(0, Math.PI * 2);
    this.p.x = t.x + Math.sin(a) * f.startDistance;
    this.p.z = t.z + Math.cos(a) * f.startDistance;
    this.p.y = t.y + f.circleHeight + 6;
    this.v.x = this.v.y = this.v.z = 0;
    this.health = f.health;
    this.index = 0;
    this.strikes = 0;
    this.active = true;
    this.hurt = false;
    this.target.targetable = true;
    this.look.active = true;
    this.look.mothPose = null;
    this.canDive = opts.canDive ?? null;
    this.settle = opts.settle ?? null;
    this.taken = 0; // what it's been hurt for while it couldn't be beaten
    this.stand = 0;
    this.marked = 0;
    if (opts.at) {
      Object.assign(this.p, opts.at);
      const d = Math.hypot(this.p.x - t.x, this.p.z - t.z) || 1;
      this.v.x = ((t.x - this.p.x) / d) * f.flyoverSpeed;
      this.v.z = ((t.z - this.p.z) / d) * f.flyoverSpeed;
    }
    this.begin(opts.first ?? 'circle');
    this.moveTimer = this.rng.range(f.circleSeconds[0], f.circleSeconds[1]) + (f.arriveSeconds ?? 3);
  }

  // Build queue item 2: hooked on a cable (the dozer's winch at the station). It thrashes round `at`
  // ({ x, y, z }: the fairlead) at radius and height, can't leave and can't dive; its health is `health` now
  // and every hit is the owner's to count: onHit(amount), onDown() at zero.
  tether(at, { radius, height, speed, health, onHit = null, onDown = null }) {
    this.tethered = { at, radius, height, speed, onHit, onDown };
    this.unbeatable = false;
    this.health = health;
    this.offFeet();
    this.gaze.off();
    this.move = 'tether';
    this.angle = Math.atan2(this.p.x - at.x, this.p.z - at.z);
    this.sfx?.play('screech', this.p);
  }

  // Let go again: back to its script, unbeatable, `taken` already done to it.
  untether(taken = 0) {
    this.tethered = null;
    this.unbeatable = true;
    this.taken = taken;
    this.health = this.fc.health;
    this.begin('climb');
  }

  stop() {
    if (this.baseFc) this.fc = this.baseFc;
    this.tethered = null;
    this.active = false;
    this.target.targetable = false;
    this.look.active = false;
    this.gaze.off();
    this.renderer.update([this.look], 0);
  }

  begin(move) {
    const f = this.fc;
    const t = this.player.position;
    if (move === 'dive' && f.windup) move = this.canDive && !this.canDive() ? 'flyover' : 'windup';
    this.move = move;
    if (move === 'circle') {
      this.angle = Math.atan2(this.p.x - t.x, this.p.z - t.z);
      this.moveTimer = this.rng.range(f.circleSeconds[0], f.circleSeconds[1]);
    } else if (move === 'flyover') {
      this.goal = passEnd(this.p, t.x, t.y, t.z, f.flyoverPast, f.flyoverHeight);
    } else if (move === 'dive') {
      this.sfx?.play('screech', this.p);
    } else if (move === 'windup') {
      // Where it hangs: the way it's already off, a little nearer.
      const a = Math.atan2(this.p.x - t.x, this.p.z - t.z);
      this.goal = circlePoint(t.x, t.y, t.z, f.hangRange, f.hangHeight, a);
      this.moveTimer = f.windup;
      this.marked = 0;
      this.locked = false;
      this.sfx?.play('screech', this.p);
      this.bus.emit('flyer:windup');
    } else if (move === 'climb') {
      this.goal = climbEnd(this.p, this.v, t.y, f.climbDistance, f.circleHeight);
    } else if (move === 'leave') {
      const d = Math.hypot(this.p.x - t.x, this.p.z - t.z) || 1;
      this.goal = { x: this.p.x + ((this.p.x - t.x) / d) * f.leaveDistance * 2, y: t.y + 40, z: this.p.z + ((this.p.z - t.z) / d) * f.leaveDistance * 2 };
    }
  }

  // The script's next move, with a circle between each.
  advance() {
    if (this.move === 'circle') {
      const script = this.script ?? this.fc.script;
      let next = nextMove(script, this.index++);
      if (next === 'leave' && this.unbeatable) next = this.fc.windup ? script[(this.index - 1) % script.length] : script[script.length - 1]; // Session 32: it doesn't tire (the bug-zapper night: round again)
      this.begin(next);
    } else {
      this.begin('circle');
    }
  }

  // ---- each frame --------------------------------------------------------------------------------

  // Round 2 (the Pruitt farm's glimpse): shown standing somewhere for a moment: not flying, not a target.
  // at: { x, y, z, facing } (null: where he is), state: a standing pose of MothmanRenderer ('perch', 'mantle').
  perch(at, state = 'perch') {
    if (this.active) return;
    const k = this.look;
    if (at) {
      k.x = at.x;
      k.y = at.y;
      k.z = at.z;
      k.facing = at.facing ?? 0;
    }
    k.state = state;
    k.timer = 0;
    k.pitch = 0;
    k.roll = 0;
    k.flash = 0;
    k.active = true;
    this.shown = true;
  }

  unperch() {
    if (!this.shown) return;
    this.shown = false;
    if (this.active) return;
    this.look.active = false;
    this.renderer.update([this.look], 0);
  }

  update(dt, playing) {
    if (!this.active && this.shown) {
      this.look.timer += dt;
      this.renderer.update([this.look], dt);
      return;
    }
    if (!this.active) return;
    const f = this.fc;
    if (playing) this.fly(dt);
    // The look: facing where it's going, banked into its turns, nose up
    // or down with its climb, the wings beating faster in a dive.
    const k = this.look;
    const t = this.player.position;
    const down = DOWN.has(this.move);
    // Winding up, or knocked down, it's turned on Tom.
    const heading = down || this.move === 'windup' ? Math.atan2(t.x - this.p.x, t.z - this.p.z) : Math.atan2(this.v.x, this.v.z);
    let turned = heading - k.facing;
    turned -= Math.round(turned / (Math.PI * 2)) * Math.PI * 2;
    const bank = dt > 0 ? Math.max(-f.bankMax, Math.min(f.bankMax, (-turned / dt) * f.bank)) : k.roll;
    k.roll += (bank - k.roll) * Math.min(1, dt * 4);
    const up = down || this.move === 'windup';
    if (up) k.roll = 0;
    const mc = this.cfg.mothman;
    this.stand += ((up ? 1 : 0) - this.stand) * Math.min(1, dt * mc.poseRate);
    k.x = this.p.x;
    k.y = this.p.y - (down ? 0 : mc.height * mc.middle * this.stand); // (down, p is where its feet are)
    k.z = this.p.z;
    k.facing = heading;
    k.pitch = up ? 0 : Math.max(-0.6, Math.min(0.6, -this.v.y * 0.04));
    this.strikeShow = Math.max(0, this.strikeShow - dt);
    k.state = this.strikeShow > 0 ? 'strike' : this.move === 'dive' ? 'dive' : this.move === 'circle' ? 'glide' : 'fly';
    if (this.move === 'windup') k.state = 'mantle';
    else if (down) {
      // Down on its knuckles, shaking its head.
      k.state = this.move === 'thrown' || this.moveTimer > f.stunSeconds - 0.25 ? 'flinch' : 'perch';
      k.roll = 0.09 * Math.sin(this.moveTimer * 5.3);
    }
    k.look = this.move === 'stunned' ? 0.75 * Math.sin(this.moveTimer * 11) : 0;
    k.timer = f.strikeShowSeconds - this.strikeShow;
    const fast = this.move === 'dive' ? 1 : this.move === 'flyover' ? 0.5 : 0.15;
    const hz = f.flapHz[0] + (f.flapHz[1] - f.flapHz[0]) * fast;
    const before = Math.sin(this.flap);
    this.flap += dt * hz * Math.PI * 2;
    const beat = Math.sin(this.flap);
    k.flap = this.flap;
    if (before > 0 && beat <= 0 && playing) this.sfx?.play('wingbeat', this.p);
    this.flash = Math.max(0, this.flash - dt);
    k.flash = this.flash * (this.cfg.mothman.hitFlashSeconds / f.hitFlashSeconds);
    this.showGaze(k);
    this.renderer.update([k], dt);
    // The hit shape follows the body (its foot a little under the body's middle; down, its feet).
    const tg = this.target;
    tg.x = this.p.x;
    tg.y = this.p.y - (down ? 0 : f.height * 0.55);
    tg.z = this.p.z;
    tg.noRam = this.move === 'dive' && Boolean(f.windup); // a flit goes clear of it, not into it
    // A dive that's coming can be led; one hanging there, or down, is easy to stay on.
    tg.noAssist = !up;
  }

  // Its eyes as it winds up, and where it's going to strike. (Only in a fight with wind-ups.)
  showGaze(k) {
    const f = this.fc;
    k.eyes = 1;
    if (!f.windup) return;
    const on = this.move === 'windup' ? 1 - this.moveTimer / f.windup : this.move === 'dive' ? 1 : 0;
    if (DOWN.has(this.move)) k.eyes = 0.25 + 0.2 * Math.sin(this.moveTimer * 21);
    else k.eyes = 1 + (f.eyes - 1) * on;
    const s = Math.sin(k.facing);
    const c = Math.cos(k.facing);
    const h = this.cfg.mothman.height;
    const off = Math.hypot(this.p.x - this.player.position.x, this.p.z - this.player.position.z); // (never too small to see, however far)
    if (this.move === 'windup') this.gaze.eyes(0.3 + 0.7 * on, k.x + s * 0.45, k.y + h * 0.9, k.z + c * 0.45, off);
    else this.gaze.eyes(DOWN.has(this.move) ? 0 : Math.max(on, f.glint), this.p.x + s * 1.1, this.p.y + 0.1, this.p.z + c * 1.1, off);
    this.groundAt ??= this.ground ? (x, z) => this.ground.heightAt(x, z) : null;
    // (Up the tower or on a deck, it's lit where he stands, not on the ground under it.)
    this.gaze.spot(on, this.mark.x, this.mark.y, this.mark.z, f.strikeRange, this.locked, this.player.platform ? null : this.groundAt);
  }

  fly(dt) {
    const f = this.fc;
    const t = this.player.position;
    if (this.move === 'circle') {
      this.angle += (f.circleSpeed / f.circleRadius) * dt;
      steerTo(this.p, this.v, circlePoint(t.x, t.y, t.z, f.circleRadius, f.circleHeight, this.angle), f.circleSpeed, f.steer, dt);
      this.moveTimer -= dt;
      if (this.moveTimer <= 0) this.advance();
    } else if (this.move === 'tether') {
      // Round and round on the cable, jerking up and down against it.
      const T = this.tethered;
      this.angle += (T.speed / T.radius) * dt;
      const lift = Math.sin(this.angle * 3.1) * 2.2;
      steerTo(this.p, this.v, circlePoint(T.at.x, T.at.y, T.at.z, T.radius, T.height + lift, this.angle), T.speed, f.steer * 1.5, dt);
    } else if (this.move === 'flyover') {
      if (steerTo(this.p, this.v, this.goal, f.flyoverSpeed, f.steer, dt) < 4) this.advance();
    } else if (this.move === 'windup') {
      this.hang(dt);
    } else if (this.move === 'dive' && f.windup) {
      this.comeDown(dt);
    } else if (this.move === 'thrown') {
      this.v.y -= f.fall * dt;
      this.p.x += this.v.x * dt;
      this.p.y += this.v.y * dt;
      this.p.z += this.v.z * dt;
      const g = this.floorUnder();
      if (this.p.y > g || this.v.y > 0) return;
      this.p.y = g;
      this.move = 'stunned';
      this.moveTimer = f.stunSeconds;
      this.sfx?.play('mothThud', this.p);
      for (let i = 0; i < 3; i++) this.combat.fx?.dust?.(this.p.x, g, this.p.z);
      this.bus.emit('flyer:stunned', { x: this.p.x, z: this.p.z });
    } else if (this.move === 'stunned') {
      this.moveTimer -= dt;
      this.v.x = this.v.y = this.v.z = 0;
      this.p.y = this.floorUnder();
      if (this.moveTimer > 0) return;
      // Up again, away from him.
      this.v.x = this.p.x - t.x;
      this.v.z = this.p.z - t.z;
      this.offFeet();
      this.sfx?.play('screech', this.p);
      this.begin('climb');
    } else if (this.move === 'dive') {
      const aim = { x: t.x, y: t.y + f.diveAt, z: t.z };
      const d = steerTo(this.p, this.v, aim, f.diveSpeed, f.steer * 1.6, dt);
      if (d < f.strikeRange) {
        // (strikeRamp: each rake that lands, the next is this much worse: a fight that can't be healed through.)
        const damage = f.strikeDamage + (f.strikeRamp ?? 0) * this.strikes++;
        this.combat.hurtPlayer(damage, 1.5, { x: this.p.x, z: this.p.z });
        this.bus.emit('flyer:struck', { damage });
        this.strikeShow = f.strikeShowSeconds;
        this.begin('climb');
      } else if (this.p.y < t.y + 0.3) {
        this.begin('climb'); // missed, at the ground: pull up
      }
    } else if (this.move === 'climb') {
      if (steerTo(this.p, this.v, this.goal, f.climbSpeed, f.steer, dt) < 4) this.advance();
    } else if (this.move === 'leave') {
      steerTo(this.p, this.v, this.goal, f.leaveSpeed, f.steer, dt);
      if (Math.hypot(this.p.x - t.x, this.p.z - t.z) > f.leaveDistance) {
        this.stop();
        this.bus.emit('flyer:left', { hurt: this.hurt });
      }
    }
  }

  // Off the ground again: p's its middle once more, not its feet.
  offFeet() {
    if (DOWN.has(this.move)) this.p.y += this.cfg.mothman.height * this.cfg.mothman.middle;
  }

  floorUnder() {
    return this.ground?.heightAt(this.p.x, this.p.z) ?? this.player.position.y;
  }

  // The wind-up: it stops where it is, wings thrown wide. The red on the ground follows Tom, then stops: that's the
  // line it'll take.
  hang(dt) {
    const f = this.fc;
    const t = this.player.position;
    steerTo(this.p, this.v, this.goal, Math.min(f.circleSpeed, 4 * Math.hypot(this.goal.x - this.p.x, this.goal.y - this.p.y, this.goal.z - this.p.z)), f.steer * 1.6, dt);
    this.moveTimer -= dt;
    if (!this.locked) {
      this.mark.x = t.x;
      this.mark.y = t.y;
      this.mark.z = t.z;
      if (this.moveTimer <= f.lock) {
        this.locked = true;
        this.sfx?.play('wingbeat', this.p);
      }
    }
    if (this.moveTimer > 0) return;
    this.move = 'dive';
    lineDive(this.p, this.mark, f.diveAt, this.line);
    this.sfx?.play('windGust', this.p);
  }

  // Down the line, whatever Tom's done since. What it meets on the way settles it.
  comeDown(dt) {
    const f = this.fc;
    const l = this.line;
    const step = f.diveSpeed * dt;
    const from = (this.was ??= { x: 0, y: 0, z: 0 });
    Object.assign(from, this.p);
    this.v.x = l.x * f.diveSpeed;
    this.v.y = l.y * f.diveSpeed;
    this.v.z = l.z * f.diveSpeed;
    this.p.x += l.x * step;
    this.p.y += l.y * step;
    this.p.z += l.z * step;
    l.left -= step;
    const t = this.player.position;
    if (!this.player.dashing && passedWithin(from, this.p, t.x, t.y + f.diveAt, t.z, f.strikeRange)) {
      this.land();
      return;
    }
    if (l.left <= 0) this.begin('climb'); // where he was: missed, it pulls up
  }

  // It's on him. The shield up: it stops dead on it and it's thrown off. If not: he's carried off his feet.
  land() {
    const f = this.fc;
    const p = this.player;
    const from = { x: this.p.x, z: this.p.z };
    if (this.combat.alienShield?.up && !p.riding) {
      this.combat.hurtPlayer(f.shieldStrike, 1.5, from);
      const flat = Math.hypot(this.line.x, this.line.z) || 1;
      this.v.x = (-this.line.x / flat) * f.thrownBack;
      this.v.y = f.thrownUp;
      this.v.z = (-this.line.z / flat) * f.thrownBack;
      // Not down inside something: the encounter knows the yard.
      const fly = (2 * f.thrownUp) / f.fall;
      const to = this.settle?.({ x: this.p.x + this.v.x * fly, z: this.p.z + this.v.z * fly });
      if (to) {
        this.v.x = (to.x - this.p.x) / fly;
        this.v.z = (to.z - this.p.z) / fly;
      }
      this.move = 'thrown';
      this.gaze.off();
      this.sfx?.play('impact', this.p);
      return;
    }
    this.strikes++;
    this.strikeShow = f.strikeShowSeconds;
    this.combat.hurtPlayer(f.strikeDamage, 2, from);
    this.bus.emit('flyer:struck', { damage: f.strikeDamage });
    this.sfx?.play('impact', p.position);
    if (p.riding) p.riding.eject?.(); // out of the seat
    p.push?.(this.line.x * f.strikePush, this.line.z * f.strikePush, f.strikeHop);
    this.begin('climb');
  }

  // A shot or a swing. It can't die: hurt enough, it leaves.
  hit(amount, part = null, at = null) {
    if (!this.active || this.move === 'leave') return false;
    this.health -= amount;
    if (this.fc.windup) {
      if (at) this.bus.emit('enemy:hit', { x: at.x, y: at.y, z: at.z, part: part === 'head' ? 'head' : 'body', killed: false });
      if (this.unbeatable) this.taken += amount;
    }
    this.flash = this.fc.hitFlashSeconds;
    if (this.tethered) {
      this.tethered.onHit?.(amount);
      if (this.health <= 0) {
        const down = this.tethered.onDown;
        this.tethered.onHit = null;
        this.tethered.onDown = null;
        down?.();
      }
      return false;
    }
    if (this.unbeatable) {
      this.health = Math.max(this.fc.health * this.fc.fleeAt + 1, this.health);
      return false;
    }
    if (this.health <= this.fc.health * this.fc.fleeAt) {
      this.hurt = true;
      this.begin('leave');
      this.notify?.('It shrieks and flies off, hurt');
    }
    return false;
  }

  // ---- debug -------------------------------------------------------------------------------------

  addDebugItems(menu) {
    const sp = menu.tab(DEBUG.enemies, ENEMY_TABS.mothman); // Session 25: the Enemies menu
    sp.addItem(() => `Flyer: send one at me (${this.active ? `${this.move}, health ${Math.round(this.health)}` : 'none up'})`, () => this.send());
    sp.addItem('Flyer: send it away', () => this.active && this.begin('leave'));
  }

  overlayLine() {
    if (!this.active) return 'flyer -';
    const t = this.player.position;
    return `flyer ${this.move} ${this.index}/${(this.script ?? this.fc.script).length} hp ${Math.round(this.health)} up ${(this.p.y - t.y).toFixed(0)}m off ${Math.hypot(this.p.x - t.x, this.p.z - t.z).toFixed(0)}m`;
  }

  dispose() {
    this.gaze?.dispose();
    this.renderer?.dispose();
  }
}
