// The Mothman in the cave's last chamber (encounters/BigfootCave.js; Dec 22): how he fights with no room to fly. Pure
// (no three.js), in the cave's own frame (world/bigfootCaveShape.js: x across, z in from the mouth, y up off the floor).
//
// He goes for Tom one move at a time, and every one can be seen coming (config.bigfootCave.mothman):
//  - leap: he crouches, his eyes flare, where he'll land is lit red on the floor under Tom; it stops, and he's across
//    the chamber onto it;
//  - rake: in close: up with his wings wide, a hiss, and down with both hands in front of him;
//  - gust: up off the floor, three beats of his wings: Tom's thrown back and the torch blows out; a leap comes after it;
//  - drop: up onto the roof, over to where Tom is, looking down at him, and down.
// Each leaves him open a moment. A strike that meets the alien shield throws him off it and he's down for longer. A flit
// is clear of all of them. Between moves he prowls with his wings shut round him: little gets through them. Hurt enough
// in one move, he tears himself out of it. Twice (broodAt) he won't be hurt past a point: he breaks off, shrieks, and a
// clutch hatches; the second time he's quicker for good.
// Tom back out in the passage: he goes up over its mouth and waits there, out of sight.

import { CAVE, CAVE_SECTIONS, confine } from '../world/bigfootCaveShape.js';

const LAIR = CAVE_SECTIONS.find((s) => s.id === 'lair');
const BACK = CAVE.cocoon.z - 2.2; // he keeps off the silk

// A point kept in the last chamber, r off its rock.
export function lairPoint(x, z, r) {
  return confine(x, Math.min(BACK, Math.max(LAIR.z0 + r + 0.3, z)), r);
}

// Is Tom in the chamber with him?
export function inLair(z) {
  return z >= LAIR.z0;
}

const turn = (from, to, step) => {
  let d = to - from;
  d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
  return from + Math.max(-step, Math.min(step, d));
};

export class LairMoth {
  // cfg: config.bigfootCave.mothman. on: { hurt(damage, dir | null) (dir: { x, z }, thrown that way), shielded(),
  // dashing(), gust(dir), torchOut(seconds), sound(name), landed(x, z), brood() }.
  constructor(cfg, on, rng = Math.random) {
    this.cfg = cfg;
    this.on = on;
    this.rng = rng;
    this.mark = { x: 0, z: 0, r: 0, k: 0, locked: false }; // the red on the floor: how far he reaches, how near he is to going (0: none)
    this.dir = { x: 0, z: 1 };
    this.from = { x: 0, y: 0, z: 0 };
    this.to = { x: 0, z: 0 };
    this.rakeAt = { x: 0, z: 0 };
    this.hitOut = { dealt: 0, killed: false };
    this.reset(0, 0);
  }

  reset(x, z) {
    this.x = x;
    this.y = 0;
    this.z = z;
    this.facing = Math.PI;
    this.health = this.cfg.health;
    this.alive = true;
    this.gustIn = this.cfg.gust.every * 0.4;
    this.dropIn = this.cfg.drop.every * 0.6;
    this.broods = 0; // how many times he's called them
    this.quicker = false;
    this.last = null;
    this.next = 'leap'; // his first: across the chamber at him
    this.go('stalk', 'act', 0.35);
  }

  go(move, phase, seconds) {
    this.move = move;
    this.phase = phase;
    this.t = seconds;
    this.of = seconds; // the whole of it
    if (phase === 'windup') {
      this.last = move;
      this.mark.locked = false;
    } else this.mark.k = 0;
    if (move === 'stalk' || move === 'away') this.lost = 0; // what he's been hurt for in this move
  }

  // x the wind-ups, rests and recoveries.
  get pace() {
    return this.quicker ? this.cfg.quick : 1;
  }

  // Off balance: down, or just landed.
  get open() {
    return this.move === 'stunned' || this.phase === 'recover';
  }

  // Shut round him, his wings take most of it.
  get shut() {
    return this.move === 'stalk' || this.move === 'wait' || this.move === 'away';
  }

  // He won't be hurt past here till he's shrieked for the next clutch.
  get stop() {
    const c = this.cfg;
    return this.broods < c.broodAt.length ? c.broodAt[this.broods] * c.health : 0;
  }

  get atStop() {
    return this.stop > 0 && this.health <= this.stop + 0.01;
  }

  // Out of sight over the passage's mouth.
  get hidden() {
    return this.move === 'wait';
  }

  // ---- being hurt --------------------------------------------------------------------------------------

  // Returns { dealt, killed } (this.hitOut, reused).
  hit(amount) {
    const out = this.hitOut;
    const c = this.cfg;
    out.dealt = this.alive ? Math.min(amount * (this.shut ? c.wings : 1), Math.max(0, this.health - this.stop)) : 0;
    this.health -= out.dealt;
    out.killed = this.alive && this.health <= 0;
    this.lost += out.dealt;
    if (out.killed) {
      this.alive = false;
      this.mark.k = 0;
    } else if ((this.lost >= c.breakAt * c.health || this.atStop) && (this.open || this.phase === 'windup')) this.breakAway();
    return out;
  }

  // Enough: out of there, to the far side of the chamber.
  breakAway() {
    const t = this.tom ?? this;
    let best = null;
    let far = -1;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + this.rng();
      const p = lairPoint(Math.sin(a) * 7, 53 + Math.cos(a) * 8, this.cfg.radius);
      const d = Math.hypot(p.x - t.x, p.z - t.z);
      if (d > far) {
        far = d;
        best = p;
      }
    }
    this.on.sound?.('screech');
    this.jump(best, 'away');
  }

  // ---- each frame --------------------------------------------------------------------------------------

  update(dt, tom) {
    if (!this.alive) return;
    this.tom = tom;
    const c = this.cfg;
    this.t -= dt;
    this.gustIn -= dt;
    this.dropIn -= dt;
    const dx = tom.x - this.x;
    const dz = tom.z - this.z;
    const d = Math.hypot(dx, dz);
    const want = Math.atan2(dx, dz);
    const here = inLair(tom.z);
    switch (this.move) {
      case 'stalk': {
        this.facing = turn(this.facing, want, c.turn * dt);
        this.prowl(dt, dx, dz, d);
        if (this.t <= 0) this.choose(d, here);
        return;
      }
      case 'leap':
        this.leap(dt, want, tom);
        return;
      case 'away':
        this.fly(dt);
        if (this.t <= 0) this.rest(this.cfg.wary);
        return;
      case 'rake':
        this.rake(dt, want, tom);
        return;
      case 'gust':
        this.gust(dt, want, d, tom);
        return;
      case 'drop':
        this.drop(dt, tom);
        return;
      case 'roar':
        this.facing = turn(this.facing, want, c.turn * dt);
        if (this.t <= 0) this.rest();
        return;
      case 'stunned':
        if (this.t <= 0) this.rest();
        return;
      case 'wait':
        this.wait(dt, here);
        return;
      default:
    }
  }

  rest(more = 0) {
    this.y = 0;
    const [a, b] = this.cfg.stalk;
    this.go('stalk', 'act', this.atStop ? 0.2 : (a + (b - a) * this.rng() + more) * this.pace);
  }

  recover(move) {
    if (move !== 'gust') this.y = 0;
    this.go(move, 'recover', this.cfg[move].recover * this.pace);
  }

  // Round Tom at about arm's length and a half.
  prowl(dt, dx, dz, d) {
    const c = this.cfg;
    this.side ??= 1;
    const k = Math.max(-1, Math.min(1, (d - c.keepOff) / 2));
    const n = d || 1;
    const s = c.stalkSpeed * dt;
    const p = lairPoint(this.x + ((dx / n) * k - (dz / n) * this.side * 0.8) * s, this.z + ((dz / n) * k + (dx / n) * this.side * 0.8) * s, c.radius);
    if (Math.hypot(p.x - this.x, p.z - this.z) < s * 0.3) this.side = -this.side; // along the rock: the other way
    this.x = p.x;
    this.z = p.z;
  }

  choose(d, here) {
    const c = this.cfg;
    if (!here) {
      this.hop(c.waitAt);
      return;
    }
    if (this.atStop) {
      this.broods++;
      if (this.broods === c.broodAt.length) this.quicker = true;
      this.go('roar', 'act', 1.1);
      this.on.sound?.('screech');
      this.on.brood?.();
      return;
    }
    let move = this.next;
    this.next = null;
    if (!move) {
      const r = this.rng();
      if (this.gustIn <= 0 && d < c.gust.within * 0.8 && d > 3 && r < 0.45) move = 'gust';
      else if (this.dropIn <= 0 && r < 0.6) move = 'drop';
      else if (d < c.rake.within) move = this.last === 'rake' && r > 0.6 ? 'drop' : 'rake';
      else move = 'leap';
    }
    if (move === 'leap' && d < c.leap.from) move = 'rake';
    this.side = this.rng() < 0.5 ? -1 : 1;
    if (move === 'gust') this.gustIn = c.gust.every * this.pace;
    if (move === 'drop') {
      this.dropIn = c.drop.every * this.pace;
      this.last = 'drop';
      this.hop(this);
      return;
    }
    this.go(move, 'windup', c[move].windup * this.pace);
    this.mark.r = c[move].reach ?? 0;
    this.on.sound?.(move === 'leap' ? 'screech' : move === 'rake' ? 'screamerHiss' : 'wingbeat');
  }

  // The mark, k (0 to 1) of the way to his going; it follows `at` until `lock` seconds before.
  aim(at, r) {
    const m = this.mark;
    m.r = r;
    m.k = Math.max(0.02, 1 - Math.max(0, this.t) / this.of);
    if (m.locked) return;
    const p = lairPoint(at.x, at.z, this.cfg.radius);
    m.x = p.x;
    m.z = p.z;
    if (this.t <= this.cfg.lock) m.locked = true;
  }

  // ---- the moves ---------------------------------------------------------------------------------------

  // Off his feet from here to `to`.
  jump(to, move) {
    const L = this.cfg.leap;
    this.from.x = this.x;
    this.from.y = this.y;
    this.from.z = this.z;
    this.to.x = to.x;
    this.to.z = to.z;
    const d = Math.hypot(to.x - this.x, to.z - this.z);
    if (d > 0.1) {
      this.dir.x = (to.x - this.x) / d;
      this.dir.z = (to.z - this.z) / d;
      this.facing = Math.atan2(this.dir.x, this.dir.z);
    }
    this.go(move, 'act', Math.max(L.least, d / L.speed));
  }

  fly() {
    const k = Math.min(1, 1 - Math.max(0, this.t) / this.of);
    const h = this.cfg.leap.height;
    this.x = this.from.x + (this.to.x - this.from.x) * k;
    this.z = this.from.z + (this.to.z - this.from.z) * k;
    this.y = this.from.y * (1 - k * k) + 4 * h * k * (1 - k);
  }

  leap(dt, want, tom) {
    if (this.phase === 'windup') {
      this.facing = turn(this.facing, want, this.cfg.turn * dt);
      this.aim(tom, this.cfg.leap.reach);
      if (this.t > 0) return;
      const m = this.mark;
      this.jump(m, 'leap');
      m.k = 1; // it burns on till he's on it
      this.on.sound?.('windGust');
    } else if (this.phase === 'act') {
      this.fly(dt);
      if (this.t <= 0) this.land('leap', tom);
    } else if (this.t <= 0) this.rest();
  }

  // Down, on the mark. Tom under it: it's on him, or on his shield.
  land(move, tom) {
    const m = this.mark;
    this.y = 0;
    this.on.sound?.('mothThud');
    this.on.landed?.(this.x, this.z);
    if (!this.strike(move, tom, m.x, m.z, m.r)) this.recover(move);
  }

  // Is Tom in reach of (x, z)? True if his shield's thrown him off (the move's over).
  strike(move, tom, x, z, r) {
    if (Math.hypot(tom.x - x, tom.z - z) > r || this.on.dashing?.()) return false;
    const c = this.cfg[move];
    if (this.on.shielded?.()) {
      this.on.hurt?.(c.shield, null);
      this.thrownOff(tom);
      return true;
    }
    this.on.hurt?.(c.damage, this.dir);
    return false;
  }

  // Off the shield, and down.
  thrownOff(tom) {
    const c = this.cfg;
    let dx = this.x - tom.x;
    let dz = this.z - tom.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.4) {
      dx = -this.dir.x; // right on top of him: back the way he came
      dz = -this.dir.z;
    } else {
      dx /= d;
      dz /= d;
    }
    const p = lairPoint(tom.x + dx * c.thrown, tom.z + dz * c.thrown, c.radius);
    this.x = p.x;
    this.z = p.z;
    this.y = 0;
    this.facing = Math.atan2(tom.x - p.x, tom.z - p.z);
    this.on.sound?.('mothThud');
    this.go('stunned', 'act', c.stun);
  }

  rake(dt, want, tom) {
    const R = this.cfg.rake;
    if (this.phase === 'windup') {
      if (!this.mark.locked) this.facing = turn(this.facing, want, this.cfg.turn * dt);
      this.dir.x = Math.sin(this.facing);
      this.dir.z = Math.cos(this.facing);
      this.rakeAt.x = this.x + this.dir.x * R.lunge;
      this.rakeAt.z = this.z + this.dir.z * R.lunge;
      this.aim(this.rakeAt, R.reach);
      if (this.t > 0) return;
      this.from.x = this.x;
      this.from.z = this.z;
      const p = lairPoint(this.x + this.dir.x * R.lunge * 0.6, this.z + this.dir.z * R.lunge * 0.6, this.cfg.radius);
      this.to.x = p.x;
      this.to.z = p.z;
      this.go('rake', 'act', R.seconds);
      this.mark.k = 1;
      this.on.sound?.('clawSlash');
    } else if (this.phase === 'act') {
      const k = Math.min(1, 1 - Math.max(0, this.t) / this.of);
      this.x = this.from.x + (this.to.x - this.from.x) * k;
      this.z = this.from.z + (this.to.z - this.from.z) * k;
      if (this.t <= 0 && !this.strike('rake', tom, this.mark.x, this.mark.z, this.mark.r)) this.recover('rake');
    } else if (this.t <= 0) this.rest();
  }

  gust(dt, want, d, tom) {
    const G = this.cfg.gust;
    if (this.phase === 'windup') {
      this.facing = turn(this.facing, want, this.cfg.turn * dt);
      this.y = 0.9 * (1 - Math.max(0, this.t) / this.of);
      if (this.t > 0) return;
      this.beats = 0;
      this.go('gust', 'act', G.seconds);
    }
    if (this.phase === 'act') {
      this.facing = turn(this.facing, want, this.cfg.turn * 0.3 * dt);
      this.y = 0.9 + 0.15 * Math.sin((this.t / G.seconds) * G.beats * Math.PI * 2);
      const due = Math.floor((1 - this.t / G.seconds) * G.beats + 1);
      if (this.beats < Math.min(G.beats, due)) {
        this.beats++;
        this.on.sound?.('windGust');
        if (d < G.within && inLair(tom.z)) {
          if (this.beats === 1) this.on.torchOut?.(G.torch);
          this.dir.x = (tom.x - this.x) / (d || 1);
          this.dir.z = (tom.z - this.z) / (d || 1);
          if (this.on.shielded?.()) this.on.hurt?.(G.shield, null); // it holds him where he is, and it costs it
          else if (!this.on.dashing?.()) {
            this.on.gust?.(this.dir, G.push);
            this.on.hurt?.(G.damage, null);
          }
        }
      }
      if (this.t <= 0) {
        this.next = 'leap'; // out of the dark
        this.recover('gust');
      }
    } else if (this.phase === 'recover') {
      this.y = 0.9 * Math.max(0, this.t / this.of);
      if (this.t <= 0) this.choose(d, inLair(tom.z));
    }
  }

  // Up onto the roof over (x, z).
  hop(at) {
    const D = this.cfg.drop;
    this.from.x = this.x;
    this.from.y = this.y;
    this.from.z = this.z;
    const p = lairPoint(at.x, at.z, this.cfg.radius);
    this.to.x = p.x;
    this.to.z = p.z;
    this.up = at === this ? D.y : at.y;
    const d = Math.hypot(p.x - this.x, p.z - this.z);
    this.go(at === this ? 'drop' : 'wait', 'up', Math.max(D.up, d / this.cfg.leap.speed));
    this.on.sound?.('wingbeat');
  }

  rise() {
    const k = Math.min(1, 1 - Math.max(0, this.t) / this.of);
    this.x = this.from.x + (this.to.x - this.from.x) * k;
    this.z = this.from.z + (this.to.z - this.from.z) * k;
    this.y = this.from.y + (this.up - this.from.y) * (1 - (1 - k) * (1 - k));
    return this.t <= 0;
  }

  drop(dt, tom) {
    const D = this.cfg.drop;
    if (this.phase === 'up') {
      if (!this.rise()) return;
      this.go('drop', 'windup', D.hang * this.pace);
      this.on.sound?.('scratch');
    } else if (this.phase === 'windup') {
      // Over the roof to where Tom is, looking down at him.
      this.aim(tom, D.reach);
      const dx = this.mark.x - this.x;
      const dz = this.mark.z - this.z;
      const d = Math.hypot(dx, dz);
      const s = Math.min(d, 5.5 * dt);
      if (d > 0.05) {
        this.x += (dx / d) * s;
        this.z += (dz / d) * s;
        this.dir.x = dx / d;
        this.dir.z = dz / d;
      }
      this.y = D.y;
      if (this.t > 0) return;
      this.from.x = this.x;
      this.from.y = this.y;
      this.from.z = this.z;
      this.go('drop', 'act', D.fall);
      this.mark.k = 1;
      this.on.sound?.('screech');
    } else if (this.phase === 'act') {
      const k = Math.min(1, 1 - Math.max(0, this.t) / this.of);
      this.x = this.from.x + (this.mark.x - this.from.x) * k;
      this.z = this.from.z + (this.mark.z - this.from.z) * k;
      this.y = this.from.y * (1 - k * k);
      if (this.t <= 0) this.land('drop', tom);
    } else if (this.t <= 0) this.rest();
  }

  // Up over the passage's mouth till Tom comes back in; then he's right over him.
  wait(dt, here) {
    if (this.phase === 'up' && !this.rise()) return;
    if (this.phase === 'up') this.go('wait', 'act', 0);
    if (!here) return;
    this.dropIn = this.cfg.drop.every * this.pace;
    this.go('drop', 'windup', this.cfg.drop.hang * this.pace);
    this.on.sound?.('scratch');
  }

  // How far into a wind-up he is, 0 to 1 (0: he's not).
  get wind() {
    return this.phase === 'windup' ? 1 - Math.max(0, this.t) / this.of : 0;
  }

  // ---- how he looks ------------------------------------------------------------------------------------

  // Into MothmanRenderer's m: his state, his eyes, and how he hangs. (The place is the encounter's: it knows the world.)
  look(m) {
    const c = this.cfg;
    const wind = this.wind;
    m.pitch = 0;
    m.roll = 0;
    m.look = 0;
    m.beat = 0;
    let state = 'stand';
    if (this.move === 'stunned') {
      state = this.of - this.t < 0.3 ? 'flinch' : 'perch';
      m.look = 0.75 * Math.sin(this.t * 11);
      m.roll = 0.09 * Math.sin(this.t * 5.3);
    } else if (this.move === 'wait' || (this.move === 'drop' && (this.phase === 'windup' || this.phase === 'up'))) {
      state = this.phase === 'up' ? 'fly' : 'cling';
      m.pitch = this.phase === 'up' ? -1.1 : -Math.PI / 2; // on his back to the floor, his head turned round to it
    } else if (this.phase === 'act' && (this.move === 'leap' || this.move === 'away' || this.move === 'drop')) {
      state = 'dive';
      m.pitch = this.move === 'drop' ? 0.35 : 0;
    } else if (this.move === 'leap') state = 'perch';
    else if (this.move === 'drop') state = 'perch';
    else if (this.move === 'rake') state = this.phase === 'windup' ? 'rear' : 'rake';
    else if (this.move === 'gust') {
      state = 'mantle';
      m.beat = this.phase === 'act' ? 0.8 * Math.sin((1 - this.t / c.gust.seconds) * c.gust.beats * Math.PI * 2) : 0.45 * wind;
    } else if (this.move === 'roar') state = 'mantle';
    if (state !== m.state) m.timer = 0;
    m.state = state;
    m.eyes = this.move === 'stunned' ? 0.3 + 0.2 * Math.sin(this.t * 21) : (this.quicker ? 1.8 : 1) + (c.eyes - 1) * (this.move === 'roar' ? 1 : wind);
    return m;
  }
}
