// The elite: the soldier at the top of the mothership, its boss (docs/PART_TWO_PLAN.md "The elite"). Tom pulls the
// core on the crown, the ship goes red, and as he comes back for the quad it drops in between them. It never leaves
// the workshop and the hangar. It has what Tom has had for an hour: the shield, the flit, the same colour.
//  - Bursts of three bolts he can see coming, from cover to cover, moving between bursts. A bench stops them.
//  - It runs him down: it leans, its shield goes white and the sound climbs; its line's fixed a moment before it goes,
//    straight through where he stood. Hit, he's thrown. Missed, its shield's spent: it skids, and stands open.
//  - Its shield refills if it's left alone (absorb and regen: encounters/greyBoss.js), and bare it gets out of sight
//    to let it. Tom's own flit into it bursts it at once.
//  - Under a third of its health all of that's quicker, and it runs twice in a row.
//  - From outside its rooms it can't be worn down: it comes to the door to shoot, and its shield's back between bursts.
//
// eliteSpace(ship, tower): its two rooms: where it can stand and walk, and its cover (the ship's frame).
// EliteMind: the fight, pure (tested headless: tests/shipElite.test.js), in the ship's frame. It says what happens
//   through cue(name, data); ShipElite turns that into sound, harm and light. render/EliteRenderer.js draws it.
// ShipElite: wired into encounters/Mothership.js: init, load, wake, update, reset, unload; `blocking`: it still
//   stands between him and the quad.
//
// Events: 'ship:elite' { x, y, z } (the world's frame, its chest): it's beaten. Flag shipElite.

import * as THREE from 'three';
import { absorb, regen, tears } from './greyBoss.js';
import { R, WALL } from '../world/mothershipTower.js';
import { EliteRenderer } from '../render/EliteRenderer.js';

const BODY = 0.42; // its radius, for walking
const STAND = { eye: 1.7, chest: 1.3, muzzle: 1.28 }; // metres over its feet, stood up
const CROUCHED = 0.85; // ...the top of its back, down behind something
const CELL = 0.5; // the grid its ways are found on

// ---- its rooms -------------------------------------------------------------------------------------

export function eliteSpace(ship, tower) {
  const y = ship.levels[4];
  const W = ship.workshop;
  const H = ship.hangar;
  const wall = R + WALL; // the shaft's outside
  const door = { x: R, y, z: 0 };

  // Is (x, z) in one of the two rooms (pad metres in from the walls), at their floor's height?
  const inRooms = (x, z, py = y, pad = 0) => {
    if (py < y - 1 || py > y + 8) return false;
    if (Math.hypot(x, z) < wall + pad || x > H.x1 - pad) return false;
    return x <= W.x1 + 0.2 ? Math.abs(z) <= W.z1 - pad : Math.abs(z) <= H.z1 - pad;
  };

  // What stands in them is all square to the walls (the lift, the benches, the shelf, the bay door's frame), so it's
  // asked of these few boxes and not of the whole tower: it's asked a lot. (The lift goes down with the quad: it's in
  // the way whatever height it's at.)
  const boxes = tower.solids.filter((s) => s.kind === 'box' && !s.a && s.shots !== false && s.x + s.hx > wall && s.x - s.hx < H.x1 && Math.abs(s.z) - s.hz < H.z1 && (s === ship.lift || (s.y1 > y + 0.05 && s.y0 < y + 8)));
  const inWay = boxes.filter((s) => s === ship.lift || (s.y1 > y + 0.45 && s.y0 < y + 1.9));

  // Can it stand there?
  const free = (x, z, r = BODY) => {
    if (!inRooms(x, z, y, r)) return false;
    for (const s of inWay) {
      const dx = Math.max(0, Math.abs(x - s.x) - s.hx);
      const dz = Math.max(0, Math.abs(z - s.z) - s.hz);
      if (dx * dx + dz * dz < r * r) return false;
    }
    return true;
  };

  // The grid, for its ways round the lift and through the bay door.
  const nx = Math.ceil((H.x1 - R) / CELL);
  const nz = Math.ceil((H.z1 * 2) / CELL);
  const open = new Uint8Array(nx * nz);
  const cx = (i) => R + (i + 0.5) * CELL;
  const cz = (j) => -H.z1 + (j + 0.5) * CELL;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) open[i * nz + j] = free(cx(i), cz(j)) ? 1 : 0;
  const from = new Int32Array(nx * nz);
  const queue = new Int32Array(nx * nz);
  // The open cell nearest (x, z).
  const cellAt = (x, z) => {
    let best = -1;
    let bd = Infinity;
    const i0 = Math.floor((x - R) / CELL);
    const j0 = Math.floor((z + H.z1) / CELL);
    for (let r = 0; r < 8 && best < 0; r++) {
      for (let i = Math.max(0, i0 - r); i <= Math.min(nx - 1, i0 + r); i++) {
        for (let j = Math.max(0, j0 - r); j <= Math.min(nz - 1, j0 + r); j++) {
          if (!open[i * nz + j]) continue;
          const d = Math.hypot(cx(i) - x, cz(j) - z);
          if (d < bd) {
            bd = d;
            best = i * nz + j;
          }
        }
      }
    }
    return best;
  };

  // A straight walk from a to b, clear the whole way?
  const straight = (ax, az, bx, bz) => {
    const d = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.ceil(d / 0.25));
    for (let k = 1; k <= n; k++) if (!free(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n)) return false;
    return true;
  };

  // Out from cell e over the open ones, till it gets to s (-1: everywhere): each cell's next one back.
  const flood = (e, s) => {
    from.fill(-1);
    from[e] = e;
    let head = 0;
    let tail = 0;
    queue[tail++] = e;
    while (head < tail && (s < 0 || from[s] < 0)) {
      const c = queue[head++];
      const i = Math.floor(c / nz);
      const j = c % nz;
      for (const [di, dj] of STEPS) {
        const i2 = i + di;
        const j2 = j + dj;
        if (i2 < 0 || j2 < 0 || i2 >= nx || j2 >= nz) continue;
        const n = i2 * nz + j2;
        if (!open[n] || from[n] >= 0) continue;
        if (di && dj && (!open[i2 * nz + j] || !open[i * nz + j2])) continue; // not across a corner
        from[n] = c;
        queue[tail++] = n;
      }
    }
  };
  flood(cellAt(17.2, 0), -1);
  for (let k = 0; k < open.length; k++) if (from[k] < 0) open[k] = 0; // shut in behind a bench: no use to it

  // The way from a to b: its corners, then b ([]: none).
  const way = (a, b) => {
    if (straight(a.x, a.z, b.x, b.z)) return [{ x: b.x, z: b.z }];
    const s = cellAt(a.x, a.z);
    const e = cellAt(b.x, b.z);
    if (s < 0 || e < 0) return [];
    flood(e, s);
    if (from[s] < 0) return [];
    const cells = [];
    for (let c = s; ; c = from[c]) {
      cells.push({ x: cx(Math.floor(c / nz)), z: cz(c % nz) });
      if (c === e) break;
    }
    cells.push({ x: b.x, z: b.z });
    // Only its corners: from each, the furthest one it can walk straight to.
    const out = [];
    let p = { x: a.x, z: a.z };
    for (let k = 0; k < cells.length; ) {
      let far = k;
      for (let m = cells.length - 1; m > k; m--) {
        if (straight(p.x, p.z, cells[m].x, cells[m].z)) {
          far = m;
          break;
        }
      }
      p = cells[far];
      out.push(p);
      k = far + 1;
    }
    return out;
  };

  // Where it fights from: beside the doors, round the lift, off the benches' ends, across the hangar.
  const L = ship.lift;
  const spots = [
    [16.4, 3.5], [16.4, -3.5], [17.2, 0], [16.6, 1.8], [16.6, -1.8],
    [L.x - L.hx - 0.8, 0.9], [L.x - L.hx - 0.8, -0.9], [L.x + L.hx + 0.8, 0.9], [L.x + L.hx + 0.8, -0.9], [L.x, L.hz + 0.8], [L.x, -L.hz - 0.8],
    ...ship.benches.flatMap((b) => [[b.x - b.hx - 0.6, b.z], [b.x + b.hx + 0.6, b.z], [b.x, b.z - Math.sign(b.z) * (b.hz + 0.6)]]),
    [W.x1 - 0.7, 3.5], [W.x1 - 0.7, -3.5], [W.x1 - 0.8, 0],
    [H.x0 + 1.1, 3.6], [H.x0 + 1.1, -3.6], [H.x0 + 2.6, 0], [31, 7.6], [31, -7.6], [34, 3.5], [34, -3.5], [38, 7], [38, -7], [38, 0], [43, 5], [43, -5], [44.2, 0],
  ]
    .map(([x, z]) => ({ x, z }))
    .filter((p) => free(p.x, p.z));

  const o = { x: 0, y: 0, z: 0 };
  const d = { x: 0, y: 0, z: 0 };
  // Nothing solid that a bolt (or a round) would stop at, from a to b?
  const shotClear = (ax, ay, az, bx, by, bz) => {
    if (inRooms(ax, az, ay) && inRooms(bx, bz, by)) {
      for (const s of boxes) if (crosses(s, ax, ay, az, bx, by, bz)) return false;
      return true;
    }
    o.x = ax;
    o.y = ay;
    o.z = az;
    d.x = bx - ax;
    d.y = by - ay;
    d.z = bz - az;
    const far = Math.hypot(d.x, d.y, d.z);
    return far < 0.05 || tower.ray(o, d, far) >= far - 0.05;
  };

  return { y, door, spots, free, inRooms, way, shotClear, tower };
}

// Does the line from a to b pass through the box? (One axis at a time: how far along it's between the two faces.)
let t0 = 0;
let t1 = 1;
function between(a, b, lo, hi) {
  const d = b - a;
  if (Math.abs(d) < 1e-9) return a >= lo && a <= hi;
  const p = (lo - a) / d;
  const q = (hi - a) / d;
  t0 = Math.max(t0, Math.min(p, q));
  t1 = Math.min(t1, Math.max(p, q));
  return t0 <= t1;
}
function crosses(s, ax, ay, az, bx, by, bz) {
  t0 = 0;
  t1 = 1;
  return between(ax, bx, s.x - s.hx, s.x + s.hx) && between(ay, by, s.y0, s.y1) && between(az, bz, s.z - s.hz, s.z + s.hz);
}

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

// ---- its bolts -------------------------------------------------------------------------------------

// How far down Tom's middle a bolt's aimed (his height over his feet): his chest, or low if he's crouched.
export const aimHeight = (tom) => (tom.crouched ? 0.62 : 1.15);

// A bolt, one step on. b: { x, y, z, dx, dy, dz (a unit vector), speed, life, r }; tom: { x, y, z, eye }. Returns
// 'tom', 'wall' (something solid stopped it), 'spent' (its time's up), or null (still going).
const boltRay = { x: 0, y: 0, z: 0 };
export function stepBolt(b, tom, dt, tower, tomRadius) {
  const go = b.speed * dt;
  boltRay.x = b.dx;
  boltRay.y = b.dy;
  boltRay.z = b.dz;
  const wall = tower.ray(b, boltRay, go);
  // The nearest it comes to Tom on the way.
  const flat = b.dx * b.dx + b.dz * b.dz || 1e-9;
  const k = Math.max(0, Math.min(wall, ((tom.x - b.x) * b.dx + (tom.z - b.z) * b.dz) / flat));
  const y = b.y + b.dy * k;
  const hit = Math.hypot(b.x + b.dx * k - tom.x, b.z + b.dz * k - tom.z) < tomRadius + b.r && y > tom.y - b.r && y < tom.eye + 0.12 + b.r;
  const at = hit ? k : Math.min(go, wall);
  b.x += b.dx * at;
  b.y += b.dy * at;
  b.z += b.dz * at;
  b.life -= dt;
  if (hit) return 'tom';
  if (wall < go - 1e-3) return 'wall';
  return b.life <= 0 ? 'spent' : null;
}

// ---- the fight ------------------------------------------------------------------------------------

// Its states, and the step each takes: 'wait' (for Tom to come back for the quad), 'drop', 'land', 'stand', 'go',
// 'duck', 'hide', 'aim', 'burst', 'wind', 'flit', 'turn', 'open', 'rest', 'stagger', 'dying', 'fall', 'corpse'.
const STEP_OF = Object.fromEntries(['wait', 'drop', 'land', 'stand', 'go', 'duck', 'hide', 'aim', 'burst', 'wind', 'flit', 'turn', 'open', 'rest', 'stagger', 'dying', 'fall'].map((s) => [s, `in${s[0].toUpperCase()}${s.slice(1)}`]));

export class EliteMind {
  // cfg: config.mothership.elite. space: eliteSpace(). rand(): 0..1. cue(name, data): what's just happened.
  constructor(cfg, space, rand = Math.random, cue = () => {}, tomRadius = 0.35) {
    Object.assign(this, { cfg, space, rand, cue, tomRadius });
    this.bolts = Array.from({ length: 12 }, () => ({ on: false, x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 1, speed: 0, life: 0, r: cfg.burst.radius, age: 0 }));
    this.x = 17.2;
    this.z = 0;
    this.y = space.y;
    this.facing = -Math.PI / 2;
    this.state = 'wait'; // for Tom to come back for the quad
    this.t = 0;
    this.health = cfg.health;
    this.shield = cfg.shield.max;
    this.since = 0;
    this.bloom = 0;
    this.white = 0; // 0..1: its shield flaring as it winds up
    this.runT = cfg.run.first;
    this.runs = 0; // how many it's to do yet, the one under way counted
    this.walked = 0;
    this.path = [];
    this.leg = 0;
    this.seen = 0;
    this.shot = 0;
    this.line = { x: 0, z: 0, dx: 0, dz: 1, length: 0, locked: false }; // its run
    this.slide = 0;
    this.wasQuick = false;
  }

  range([a, b]) {
    return a + (b - a) * this.rand();
  }

  get out() {
    return this.state === 'wait' || this.state === 'drop';
  }

  // It's here and it can be hurt.
  get live() {
    return !this.out && this.health > 0;
  }

  get quick() {
    return this.health <= this.cfg.health * this.cfg.last.under;
  }

  // Its waits are shorter, near the end.
  get pace() {
    return this.quick ? this.cfg.last.quick : 1;
  }

  get bare() {
    return this.shield <= 0;
  }

  set(state) {
    this.state = state;
    this.t = 0;
  }

  distance(tom) {
    return Math.hypot(tom.x - this.x, tom.z - this.z);
  }

  // Is Tom coming back for the quad (in its rooms already, or near the shaft's door and looking that way)?
  called(tom) {
    const { door, inRooms, y } = this.space;
    if (inRooms(tom.x, tom.z, tom.y)) return true;
    if (Math.abs(tom.y - y) > 2) return false;
    const d = Math.hypot(tom.x - door.x, tom.z - door.z);
    const D = this.cfg.drop;
    if (d > D.within) return false;
    if (d < D.close || tom.lookX === undefined) return true;
    return ((door.x + 2 - tom.x) * tom.lookX + (door.z - tom.z) * tom.lookZ) / Math.hypot(door.x + 2 - tom.x, door.z - tom.z) > 0.6;
  }

  // It drops in between Tom and the quad.
  arrive(tom) {
    const near = tom.x < 21 ? [17.2, 24.6] : [24.6, 17.2];
    const x = near.find((k) => Math.hypot(tom.x - k, tom.z) >= this.cfg.drop.clear) ?? near[1];
    this.x = x;
    this.z = 0;
    this.y = this.space.y + this.cfg.drop.height;
    this.facing = Math.atan2(tom.x - x, tom.z);
    this.set('drop');
    this.cue('drop');
  }

  // Each step. tom (the ship's frame): { x, y (feet), z, eye, crouched, lookX, lookZ (optional: where he's facing) }.
  step(dt, tom) {
    this.t += dt;
    this.stepBolts(dt, tom);
    if (this.live) this.stepShield(dt, tom);
    if (this.live && !this.bare && this.state !== 'land' && this.state !== 'stand') this.runT -= dt;
    if (!this.wasQuick && this.quick && this.live) {
      this.wasQuick = true;
      this.cue('quick');
    }
    const step = STEP_OF[this.state];
    if (step) this[step](dt, tom);
  }

  stepShield(dt, tom) {
    const S = this.cfg.shield;
    if (this.state !== 'land') this.bloom = Math.min(1, this.bloom + dt / S.bloom);
    if (this.state === 'open' || this.state === 'stagger') return;
    const away = !this.space.inRooms(tom.x, tom.z, tom.y);
    const was = this.shield;
    const r = regen(this, dt, away ? { max: S.max, delay: S.awayDelay, refill: S.awayRefill } : { max: S.max, delay: S.delay * this.pace, refill: S.refill * this.pace });
    this.since = r.since;
    this.shield = r.shield;
    if (was <= 0 && this.shield > 0) {
      this.runT = Math.max(this.runT, this.cfg.run.after * this.pace); // a burst first, not straight at him
      this.cue('refill');
    }
  }

  // A hit on it (amount: after the head bonus; part: 'head' | 'body'; id: the weapon). True: that killed it.
  hit(amount, part = 'body', id = '') {
    if (!this.live) return false;
    this.since = 0;
    this.bloom = Math.max(this.bloom, 0.6);
    const G = this.cfg.stagger;
    if (id === 'flit' && !this.bare) {
      // Tom's own flit: the shield bursts whatever's left in it.
      this.shield = 0;
      this.cue('pop', { flit: true });
      this.stagger(G.flit);
      return false;
    }
    const r = absorb(this, this.bare ? amount : tears(part === 'head' ? amount / this.cfg.hit.headshotMultiplier : amount, id, this.tornBy));
    this.shield = r.shield;
    this.health = r.health;
    this.cue('struck', { popped: r.popped, bare: this.bare && !r.popped });
    if (r.popped) {
      this.cue('pop', { flit: false });
      this.stagger(G.pop);
    } else if (this.health <= 0) {
      this.health = 0;
      this.white = 0;
      this.set('dying');
      this.cue('dead');
      return true;
    } else if (id === 'flit') this.stagger(G.bareFlit);
    return false;
  }

  stagger(seconds) {
    if (this.state === 'flit') return; // under way: nothing stops it but a wall
    if (this.state === 'open' && this.t < this.cfg.run.open) seconds = Math.max(seconds, this.cfg.run.open - this.t);
    this.white = 0;
    this.runs = 0;
    this.slide = 0;
    this.reel = seconds;
    this.set('stagger');
  }

  turnTo(x, z, dt, rate = this.cfg.turn) {
    const want = Math.atan2(x - this.x, z - this.z);
    const off = Math.atan2(Math.sin(want - this.facing), Math.cos(want - this.facing));
    this.facing += off * Math.min(1, rate * dt);
  }

  // A clear line for a bolt from (x, z) to him?
  lineFrom(x, z, tom) {
    return this.space.shotClear(x, this.space.y + STAND.muzzle, z, tom.x, tom.y + aimHeight(tom), tom.z);
  }

  // Can he see it stood up here? Crouched?
  seenAt(x, z, tom, height) {
    return this.space.shotClear(tom.x, tom.eye, tom.z, x, this.space.y + height, z);
  }

  // ---- what it does next ----

  decide(tom) {
    if (this.bare) return this.go(tom, true);
    const near = this.space.inRooms(tom.x, tom.z, tom.y);
    if (near && this.runT <= 0 && this.lane(tom)) return this.windUp(tom, this.quick ? this.cfg.last.runs : 1);
    if (!this.fired && this.lineFrom(this.x, this.z, tom)) return this.takeAim();
    return this.go(tom, false);
  }

  // A straight run from here through where he is: near enough, on its floor, nothing solid in the way.
  lane(tom) {
    const N = this.cfg.run;
    const d = this.distance(tom);
    if (d < N.near || d > N.far || Math.abs(tom.y - this.space.y) > 1.2) return false;
    const n = Math.ceil((d - 0.9) / 0.3);
    for (let k = 1; k <= n; k++) {
      const s = (k * (d - 0.9)) / n / d;
      if (!this.space.free(this.x + (tom.x - this.x) * s, this.z + (tom.z - this.z) * s)) return false;
    }
    return true;
  }

  // To the next place: one to shoot from, or (hidden) one he can't see it in.
  pick(tom, hidden) {
    const { spots } = this.space;
    const list = (this.scored ??= spots.map((p) => ({ p, s: 0 })));
    for (const e of list) {
      const { p } = e;
      const d = Math.hypot(p.x - this.x, p.z - this.z);
      const dt = Math.hypot(p.x - tom.x, p.z - tom.z);
      e.s = this.rand() * 1.1 - (hidden ? d * 0.25 : Math.abs(d - 4.5) * 0.25) - (hidden ? Math.max(0, 5 - dt) * 0.8 : Math.abs(dt - 8) * 0.22 + (dt < 4 ? 3 : 0));
      if (d < 1.2) e.s -= hidden ? 1 : 20;
      // Not past his feet on the way.
      const along = Math.max(0, Math.min(1, ((tom.x - this.x) * (p.x - this.x) + (tom.z - this.z) * (p.z - this.z)) / (d * d || 1)));
      if (Math.hypot(this.x + (p.x - this.x) * along - tom.x, this.z + (p.z - this.z) * along - tom.z) < 1.8) e.s -= 3;
    }
    list.sort((a, b) => b.s - a.s);
    let best = null;
    let bs = -Infinity;
    for (let i = 0; i < Math.min(10, list.length); i++) {
      const { p } = list[i];
      let s = list[i].s;
      const low = !this.seenAt(p.x, p.z, tom, CROUCHED);
      if (hidden) s += low ? (this.seenAt(p.x, p.z, tom, STAND.eye) ? 2 : 5) : 0;
      else {
        if (this.lineFrom(p.x, p.z, tom)) s += 5;
        if (low) s += 1.2;
      }
      if (s > bs) {
        bs = s;
        best = p;
      }
    }
    return best;
  }

  go(tom, hidden) {
    const p = this.pick(tom, hidden);
    this.hidden = hidden;
    this.path = p ? this.space.way(this, p) : [];
    this.leg = 0;
    this.fired = false;
    this.set('go');
  }

  // ---- its states, each a step ----

  inWait(dt, tom) {
    if (tom.ready !== false && this.called(tom)) this.arrive(tom);
  }

  inDrop() {
    const D = this.cfg.drop;
    const k = Math.min(1, this.t / D.seconds);
    this.y = this.space.y + D.height * (1 - k * k);
    if (k < 1) return;
    this.y = this.space.y;
    this.set('land');
    this.cue('land');
  }

  // Down on one knee where it hit.
  inLand(dt, tom) {
    this.turnTo(tom.x, tom.z, dt, 3);
    if (this.t < this.cfg.drop.down) return;
    this.set('stand');
    this.cue('bloom');
  }

  // Up, unhurried, its shield round it.
  inStand(dt, tom) {
    this.turnTo(tom.x, tom.z, dt);
    if (this.t >= this.cfg.drop.stand) this.decide(tom);
  }

  // On its way between places.
  inGo(dt, tom) {
    const speed = this.cfg.speed * (this.quick ? this.cfg.last.faster : 1);
    let left = speed * dt;
    while (left > 1e-6 && this.leg < this.path.length) {
      const w = this.path[this.leg];
      const dx = w.x - this.x;
      const dz = w.z - this.z;
      const d = Math.hypot(dx, dz);
      const step = Math.min(left, d);
      if (d > 1e-6) {
        this.x += (dx / d) * step;
        this.z += (dz / d) * step;
        this.turnTo(w.x + dx, w.z + dz, dt, this.cfg.turn * 1.4);
      }
      this.walked += step;
      left -= step;
      if (step >= d - 1e-6) this.leg++;
    }
    if (this.leg < this.path.length && this.t < 7) return;
    if (this.hidden) {
      this.seen = 0;
      this.set('hide');
      return;
    }
    // Behind something low: down a moment, then up to shoot.
    this.duckFor = this.seenAt(this.x, this.z, tom, CROUCHED) ? 0 : this.range(this.cfg.duck) * this.pace;
    this.set('duck');
  }

  inDuck(dt, tom) {
    this.turnTo(tom.x, tom.z, dt);
    if (this.t < this.duckFor) return;
    if (!this.lineFrom(this.x, this.z, tom) && !(this.runT <= 0 && this.lane(tom))) {
      // Nothing to shoot at from here (he's moved, or he's out of reach): it holds a moment, then tries another place.
      if (this.t < this.duckFor + 0.5) return;
      this.fired = true;
    }
    this.decide(tom);
  }

  // Bare: out of sight till the shield's back.
  inHide(dt, tom) {
    this.turnTo(tom.x, tom.z, dt);
    if (this.shield >= this.cfg.shield.max) {
      this.fired = false;
      return this.decide(tom);
    }
    this.seen = this.seenAt(this.x, this.z, tom, CROUCHED) ? this.seen + dt : 0;
    if (this.seen > this.cfg.hide.seen * this.pace && this.lineFrom(this.x, this.z, tom)) return this.takeAim(); // found: it shoots its way out
    if (this.t > this.cfg.hide.most) return this.go(tom, true);
  }

  // The muzzle gathering light: the burst's tell.
  takeAim() {
    this.aimFor = this.cfg.burst.aim * this.pace;
    this.set('aim');
    this.cue('aim', { seconds: this.aimFor });
  }

  inAim(dt, tom) {
    this.turnTo(tom.x, tom.z, dt, this.cfg.turn * 1.5);
    if (this.t < this.aimFor) return;
    this.shot = 0;
    this.set('burst');
  }

  inBurst(dt, tom) {
    const B = this.cfg.burst;
    this.turnTo(tom.x, tom.z, dt, this.cfg.turn * 1.5);
    while (this.shot < B.shots && this.t >= this.shot * B.gap) {
      this.fire(tom);
      this.shot++;
    }
    if (this.shot < B.shots || this.t < (B.shots - 1) * B.gap + B.after * this.pace) return;
    this.fired = true;
    this.decide(tom);
  }

  // One bolt, at where he is now.
  fire(tom) {
    const B = this.cfg.burst;
    const b = this.bolts.find((k) => !k.on);
    if (!b) return;
    const ahead = 0.7;
    b.x = this.x + Math.sin(this.facing) * ahead;
    b.z = this.z + Math.cos(this.facing) * ahead;
    b.y = this.y + STAND.muzzle;
    const dx = tom.x - b.x;
    const dy = tom.y + aimHeight(tom) - b.y;
    const dz = tom.z - b.z;
    const d = Math.hypot(dx, dy, dz) || 1;
    Object.assign(b, { on: true, dx: dx / d, dy: dy / d, dz: dz / d, speed: B.speed, life: B.life, age: 0 });
    this.cue('shot', b);
  }

  stepBolts(dt, tom) {
    for (const b of this.bolts) {
      if (!b.on) continue;
      b.age += dt;
      const r = stepBolt(b, tom, dt, this.space.tower, this.tomRadius);
      if (!r) continue;
      b.on = false;
      this.cue('bolt', { x: b.x, y: b.y, z: b.z, at: r });
      if (r === 'tom') this.cue('hurt', { damage: this.cfg.burst.damage, bolt: true });
    }
  }

  // ---- running him down ----

  windUp(tom, runs) {
    this.runs = runs;
    this.windFor = this.cfg.run.wind * this.pace;
    this.line.locked = false;
    this.aimLine(tom);
    this.set('wind');
    this.cue('wind', { seconds: this.windFor });
  }

  // Its line: from it, through where he is.
  aimLine(tom) {
    const l = this.line;
    const d = this.distance(tom) || 1;
    l.x = this.x;
    l.z = this.z;
    l.dx = (tom.x - this.x) / d;
    l.dz = (tom.z - this.z) / d;
    l.length = Math.min(this.cfg.run.max, d + this.cfg.run.past);
  }

  inWind(dt, tom) {
    const N = this.cfg.run;
    this.white = Math.min(1, this.t / (this.windFor - N.lock));
    if (this.t < this.windFor - N.lock) {
      this.turnTo(tom.x, tom.z, dt, this.cfg.turn * 2);
      this.aimLine(tom);
      return;
    }
    if (!this.line.locked) {
      this.line.locked = true;
      this.facing = Math.atan2(this.line.dx, this.line.dz);
      this.cue('lock');
    }
    if (this.t < this.windFor) return;
    this.gone = 0;
    this.caught = false;
    this.set('flit');
    this.cue('flit');
  }

  inFlit(dt, tom) {
    const N = this.cfg.run;
    const l = this.line;
    const step = 0.2;
    let left = Math.min(N.speed * dt, l.length - this.gone);
    let stopped = false;
    while (left > 1e-6) {
      const s = Math.min(step, left);
      const x = this.x + l.dx * s;
      const z = this.z + l.dz * s;
      if (!this.space.free(x, z, 0.36)) {
        stopped = true;
        break;
      }
      this.x = x;
      this.z = z;
      this.gone += s;
      left -= s;
      if (!this.caught && Math.hypot(tom.x - x, tom.z - z) < N.width && tom.y < this.y + 1.7 && tom.eye > this.y) {
        this.caught = true;
        this.cue('hurt', { damage: N.damage, bolt: false, dx: l.dx, dz: l.dz });
      }
    }
    if (!stopped && this.gone < l.length - 1e-3) return;
    this.runs--;
    this.white = 0;
    this.cue(stopped ? 'wall' : 'past', { hit: this.caught });
    this.runT = this.range(N.every) * this.pace;
    if (this.caught) {
      this.runs = 0;
      this.set('rest');
    } else if (this.runs > 0 && !this.bare) this.set('turn');
    else {
      // Sidestepped: what was in the shield went into the run. It skids, open.
      this.slide = stopped ? 0 : N.skid;
      this.shield = 0;
      this.since = 0;
      this.set('open');
      this.cue('open');
    }
  }

  // Round, for the second in a row.
  inTurn(dt, tom) {
    this.turnTo(tom.x, tom.z, dt, 16);
    if (this.t < this.cfg.last.turn) return;
    if (this.space.inRooms(tom.x, tom.z, tom.y) && this.lane(tom)) this.windUp(tom, this.runs);
    else this.decide(tom);
  }

  inOpen(dt, tom) {
    if (this.slide > 0.4) {
      const x = this.x + this.line.dx * this.slide * dt;
      const z = this.z + this.line.dz * this.slide * dt;
      if (this.space.free(x, z)) {
        this.x = x;
        this.z = z;
        this.cue('skid');
      } else this.slide = 0;
      this.slide *= Math.exp(-3.6 * dt);
    }
    if (this.t > this.cfg.run.open * 0.7) this.turnTo(tom.x, tom.z, dt);
    if (this.t >= this.cfg.run.open) this.decide(tom);
  }

  inRest(dt, tom) {
    this.turnTo(tom.x, tom.z, dt, 5);
    if (this.t >= this.cfg.run.rest * this.pace) {
      this.fired = true; // on to another place, not a burst while he's in the air
      this.decide(tom);
    }
  }

  // ---- hurt ----

  // On its feet, reeling.
  inStagger(dt, tom) {
    if (this.t > this.reel * 0.6) this.turnTo(tom.x, tom.z, dt);
    if (this.t >= this.reel) this.decide(tom);
  }

  inDying(dt, tom) {
    this.turnTo(tom.x, tom.z, dt, 2);
    if (this.t < this.cfg.death.stand) return;
    this.set('fall');
    this.cue('fall');
  }

  inFall() {
    if (this.t < this.cfg.death.fall) return;
    this.set('corpse');
    this.cue('down');
  }
}

// ---- aboard ----------------------------------------------------------------------------------------

export const ELITE_FLAG = 'shipElite';
const POSED = { wait: 'idle', stand: 'rise', duck: 'crouch', hide: 'crouch', turn: 'aim', rest: 'idle' }; // (the rest pose as they're called)

export class ShipElite {
  // ship: the Mothership it's aboard (its frame, its combat, player and sfx); layout, tower: its SHIP and TOWER.
  constructor(cfg, bus, ship, layout, tower) {
    this.cfg = cfg;
    this.ec = cfg.mothership.elite;
    this.bus = bus;
    this.ship = ship;
    this.layout = layout;
    this.tower = tower;
    this.mind = null; // awake: the fight
    this.renderer = null;
    const h = this.ec.hit;
    this.target = { x: 0, y: 0, z: 0, targetable: false, alive: true, height: this.ec.height, ...h, takeHit: (amount, part, weapon, at) => this.hit(amount, part, weapon, at) };
    this.look = { active: false, x: 0, y: 0, z: 0, facing: 0, state: 'idle', timer: 0, walked: 0, flash: 0 };
    this.at = { x: 0, y: 0, z: 0, eye: 1.7, crouched: false, lookX: 0, lookZ: 1, ready: true };
    this.rooms = null;
  }

  // Tom has the core, and it hasn't been beaten (nor the quad ridden out: a save from before it was here).
  get due() {
    const s = this.ship;
    return s.has('shipCoreTaken') && !s.has(ELITE_FLAG) && !s.has('quadReturned');
  }

  // It's still between him and the quad.
  get blocking() {
    return this.due;
  }

  get awake() {
    return Boolean(this.mind);
  }

  // The ship's come in round him (its scene).
  load(scene) {
    this.rooms ??= eliteSpace(this.layout, this.tower);
    this.renderer = new EliteRenderer(this.ec, this.cfg.alienShield.color);
    this.renderer.init(scene);
    const w = this.ship.toWorld(0, 0);
    this.renderer.place(w.x, this.ship.floorY, w.z);
    this.wake();
  }

  unload() {
    this.sleep();
    this.renderer?.dispose();
    this.renderer = null;
  }

  // Waiting for him to come back for the quad.
  wake() {
    if (this.mind || !this.due || !this.renderer) return;
    this.mind = new EliteMind(this.ec, this.rooms, this.ship.rng, (name, d) => this.cue(name, d), this.cfg.player.radius);
    this.mind.tornBy = this.cfg.alienShield?.tornBy; // Dec 27: the shotguns
    this.look.state = 'idle';
    this.look.walked = 0;
  }

  // Gone, and nothing left of it: Tom's died, or he's left the ship.
  sleep() {
    if (!this.mind) return;
    this.mind = null;
    this.look.active = false;
    this.target.targetable = false;
    const xs = this.ship.combat?.weapons?.extraTargets;
    const i = xs?.indexOf(this.target) ?? -1;
    if (i >= 0) xs.splice(i, 1);
    this.ship.combat?.hud?.boss?.(null, { owner: 'elite' });
    this.holdGuards(false);
    this.renderer?.clear();
  }

  reset() {
    this.sleep();
    this.wake();
  }

  // Tom, as it sees him.
  tom() {
    const t = this.ship.tom();
    const p = this.ship.player;
    const a = this.at;
    a.x = t.x;
    a.y = t.y;
    a.z = t.z;
    a.eye = t.eye;
    a.crouched = t.crouched;
    a.lookX = -Math.sin(p.yaw ?? 0);
    a.lookZ = -Math.cos(p.yaw ?? 0);
    a.ready = !p.riding;
    return a;
  }

  world(x, y, z) {
    const w = this.ship.toWorld(x, z);
    return { x: w.x, y: this.ship.floorY + y, z: w.z };
  }

  update(dt, playing) {
    if (!this.mind) this.wake();
    const m = this.mind;
    if (!m || !this.renderer) return;
    const tom = this.tom();
    if (playing) {
      m.step(dt, tom);
      if (this.mind !== m) return; // (that ended it: he's dead, and it's all been put back)
      this.track(dt);
    }
    this.renderer.update(m, this.look, playing ? dt : 0, this.ship.player.camera);
  }

  // Its body where the mind has it, its target, its bar.
  track(dt) {
    const m = this.mind;
    const k = this.look;
    const w = this.ship.toWorld(m.x, m.z);
    k.active = !m.out || m.state === 'drop';
    const state = POSED[m.state] ?? m.state;
    k.timer = k.state === state ? k.timer + dt : 0;
    k.state = state;
    Object.assign(k, { x: m.x, y: m.y, z: m.z, facing: m.facing, walked: m.walked, flash: Math.max(0, k.flash - dt) });
    const t = this.target;
    t.x = w.x;
    t.y = this.ship.floorY + m.y;
    t.z = w.z;
    t.targetable = m.live;
    if (m.live) this.ship.combat?.hud?.boss?.(m.health / this.ec.health, { name: this.ec.name, shield: m.shield / this.ec.shield.max, owner: 'elite' });
    for (const g of this.held ?? []) if (g.health < g.heldAt) this.holdGuard(g, false);
  }

  hit(amount, part, weapon) {
    const m = this.mind;
    if (!m?.live || !this.ship.inside) return false;
    return m.hit(amount, part, weapon?.id);
  }

  // The hangar's guards stand and watch while it fights (config duel); one that's shot stops watching.
  holdGuards(on) {
    if (on && this.ec.duel) this.held = this.ship.greys.filter((g) => g.alive && g.zone === 'hangar');
    for (const g of [...(this.held ?? [])]) this.holdGuard(g, on);
    if (!on) this.held = null;
  }

  // (A grey looks for him when its seeT runs out: encounters/Mothership.js updateGreys.)
  holdGuard(g, on) {
    g.heldAt = g.health;
    g.seeT = on ? Infinity : 0;
    if (on) g.sees = false;
    else this.held = this.held.filter((x) => x !== g);
  }

  // ---- what the fight does, in the world ------------------------------------------------------------

  cue(name, d) {
    const { ship, renderer: r } = this;
    const m = this.mind;
    if (!m) return;
    const { sfx, player, fx } = { sfx: ship.sfx, player: ship.player, fx: ship.combat?.fx };
    const here = this.world(m.x, m.y, m.z);
    const near = (k, reach = 14) => player.shake?.(k * Math.max(0, 1 - Math.hypot(player.position.x - here.x, player.position.z - here.z) / reach));
    const spray = (y, n, speed) => fx?.emit?.(here.x, here.y + y, here.z, n, (this.tint ??= new THREE.Color(this.cfg.alienShield.color).multiplyScalar(2)), speed);
    switch (name) {
      case 'drop':
        sfx?.play('flit', here);
        break;
      case 'land':
        sfx?.play('eliteLand', here);
        near(this.ec.drop.shake, 22);
        spray(0.1, 30, 6);
        r?.ring(m.x, m.y, m.z);
        if (!ship.combat.weapons.extraTargets.includes(this.target)) ship.combat.weapons.extraTargets.push(this.target);
        this.holdGuards(true);
        break;
      case 'bloom':
      case 'refill':
        sfx?.play('shieldUp', here);
        break;
      case 'struck':
        if (d.bare) this.look.flash = this.cfg.aliens.grey.hitFlashSeconds;
        else if (!d.popped) sfx?.play('plasmaFizzle', here);
        r?.struck();
        break;
      case 'pop':
        sfx?.play('shieldBurst', here);
        near(0.5);
        spray(1, d.flit ? 60 : 40, 7);
        r?.pop(m);
        break;
      case 'aim':
        sfx?.play('plasmaCharge', here, { gain: 0.55, rate: 0.9 / d.seconds });
        break;
      case 'shot':
        this.look.kick = 1;
        sfx?.play('plasmaShot', here, { rate: 0.85 });
        break;
      case 'bolt': {
        const w = this.world(d.x, d.y, d.z);
        if (d.at !== 'wall') break; // (on Tom: the hurt, or his own shield, shows it)
        r?.splash(d.x, d.y, d.z);
        sfx?.play('impact', w);
        sfx?.play('plasmaFizzle', w);
        break;
      }
      case 'wind':
        sfx?.play('eliteWind', here, { seconds: d.seconds });
        break;
      case 'flit':
        sfx?.play('flit', here);
        near(0.5);
        break;
      case 'wall':
        sfx?.play('fenceHit', here);
        near(1);
        spray(0.8, 24, 5);
        break;
      case 'open':
        sfx?.play('shieldDown', here);
        break;
      case 'skid':
        if (this.ship.rng() < 0.5) fx?.emit?.(here.x, here.y + 0.06, here.z, 2, (this.spark ??= new THREE.Color(0xffc890).multiplyScalar(1.6)), 3);
        break;
      case 'hurt': {
        const from = { x: here.x, z: here.z };
        if (!d.bolt) {
          // Thrown: on the way it was going, and off to whichever side of its line he was on.
          const N = this.ec.run;
          const side = Math.sign((player.position.x - here.x) * d.dz - (player.position.z - here.z) * d.dx) || 1;
          player.push?.((d.dx * 0.85 + d.dz * side * 0.5) * N.push, (d.dz * 0.85 - d.dx * side * 0.5) * N.push, N.hop);
          sfx?.play('fenceHit', here);
        }
        ship.combat.hurtPlayer(d.damage, d.bolt ? 0.8 : this.ec.run.shake, from);
        break;
      }
      case 'dead':
        this.dead(here);
        break;
      case 'fall':
        sfx?.play('shieldDown', here);
        break;
      case 'down':
        sfx?.play('mutantSlam', here, { gain: 0.6 });
        near(0.4);
        this.holdGuards(false);
        break;
      default:
    }
  }

  // Beaten: on its feet yet, what it has leaving it for Tom's band.
  dead(here) {
    const { ship } = this;
    ship.set(ELITE_FLAG);
    this.target.targetable = false;
    ship.combat?.hud?.boss?.(null, { owner: 'elite' });
    ship.sfx?.play('shieldBurst', here);
    ship.sfx?.play('mothDie', here, { gain: 0.8, rate: 0.7 });
    this.renderer?.stream(this.ec.death.stream);
    this.bus.emit('ship:elite', { x: here.x, y: here.y + STAND.chest, z: here.z });
  }

  // ---- debug ----------------------------------------------------------------------------------------

  addDebugItems(category) {
    category.addItem('The mothership: meet the elite (core just pulled)', () => this.meet());
    category.addItem(() => `The mothership: kill the elite${this.mind ? ` (${this.mind.state}, ${Math.round(this.mind.health)})` : ''}`, () => this.kill());
  }

  // On the crown, the core in his hands, the ship red, the way back to the workshop in front of him.
  meet() {
    const s = this.ship;
    s.set('megaNightDone');
    for (const f of [ELITE_FLAG, 'quadReturned']) s.progress?.setFlag(f, false);
    s.ride?.eject();
    if (s.inside) s.leave();
    s.set('shipCoreTaken');
    if (!s.enter() || !s.inside) return;
    // The two up there are dealt with already.
    for (const g of s.greys) {
      if (g.zone !== 'top') continue;
      g.alive = false;
      g.state = 'dead';
      g.look.state = 'corpse';
      g.target.targetable = false;
    }
    const c = this.layout.places.core;
    const w = this.world(c.x, c.y, c.z);
    s.player.position.set(w.x, w.y, w.z);
    s.player.yaw = -Math.PI / 2;
    s.player.pitch = 0;
    s.player.onGround = true;
    s.player.verticalSpeed = 0;
    this.reset();
  }

  kill() {
    const m = this.mind;
    if (!m) return;
    if (m.out) {
      m.arrive(this.tom());
      m.set('land');
      m.y = this.rooms.y;
      this.cue('land');
    }
    m.shield = 0;
    this.hit(1e6, 'body');
  }

  overlayLine() {
    const m = this.mind;
    return m ? ` elite ${m.state} hp ${Math.round(m.health)} sh ${Math.round(m.shield)} run ${m.runT.toFixed(1)}` : this.due ? ' elite due' : '';
  }

  dispose() {
    this.unload();
  }
}
