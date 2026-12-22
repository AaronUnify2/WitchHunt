// The mega night's Pile (Dec 22; docs/PART_TWO_PLAN.md "The Pile, with no charges"). The tunnel's (ai/Pile.js), come
// out of the trees at home and through the fence, with nothing in it to shoot for: Aaron: "you actually have to brute
// force it down", "the damage that is done by shooting it multiplied by how many zombies are left attached to it".
//
//  - The bodies on it are its armour (cfg.armour; Pile.softness): the more it has, the less each hit does. Its tendrils
//    dragging the fallen back on is armour going back on. Stripped bare it's still alive: the heart has to be shot out.
//  - No charges, no bonus charge, so it never reels and its eyes are never weak spots.
//  - What knocks bodies off: gunfire and plasma (shots.perBody), an explosion (dynamite), either quad ridden into it
//    (ram), and a flit through it (flit: only with a run at it; it stops him).
//  - He can tell with no words: its heart opens and shines as it's stripped (`bare`; render/PileRenderer.js), a hit on
//    it armoured is a dull thud and dark scraps, a hit on it bare sprays green.
//  - It comes from the treeline, trees going down in front of it, straight at the wire: it heaves up and comes down on
//    the panel it meets, and that's a hole for the rest of them. In the yard it goes round the buildings after Tom; if
//    he's the other side of the wire, through the nearest hole (or another panel, if they've all been mended).
//  - Indoors he's out of its reach (a wall stops all of it), and up the tower only what it can throw or whip reaches him.
//  - His shield: its grab can't keep hold of it. A flit tears him out (Game: AlienShield.releases -> tearOut).
//
// config.siegePile holds only what differs from config.pile. Its events are the tunnel's ('pile:...') with
// id: 'siege', and two of its own: 'pile:breach' { segment, x, z } and 'pile:over' { x, z }: it's dead, and the last of
// its fallen are down.
//
// Pure of three.js, as Pile.js is.

import { Pile } from './Pile.js';
import { roundBoxes, outOfBox, inBox } from './roundBoxes.js';
import { zoneOf, angleOf } from '../base/stationLayout.js';
import { passable } from '../base/StationState.js';
import { fenceGaps } from '../base/siegeRouting.js';
import { DEBUG } from '../debug/DebugMenu.js';

// `diff` laid over `base`, all the way down; neither is touched. A list or null takes the place of what's there.
export function layOver(base, diff) {
  if (diff === undefined) return base;
  const isBlock = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  if (!isBlock(diff) || !isBlock(base)) return diff;
  const out = { ...base };
  for (const k of Object.keys(diff)) out[k] = layOver(base[k], diff[k]);
  return out;
}

export function siegePileConfig(cfg) {
  return layOver(cfg.pile, cfg.siegePile);
}

// Do two walls (or a wall and a line of sight) cross? Each { ax, az, bx, bz }.
function crosses(w, ax, az, bx, bz) {
  const side = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
  const a = side(w.ax, w.az, w.bx, w.bz, ax, az);
  const b = side(w.ax, w.az, w.bx, w.bz, bx, bz);
  const c = side(ax, az, bx, bz, w.ax, w.az);
  const d = side(ax, az, bx, bz, w.bx, w.bz);
  return a * b < 0 && c * d < 0;
}

const UP_HIGH = new Set(['lash', 'fling', 'shriek']); // what it can still do to him up the tower
const INDOORS = new Set(['slam', 'shriek']); // ...in the cabin: batter at it, and call the rest
const OVER = new Set(['fling', 'leap', 'shriek']); // ...round the back of a building: over the top of it

export class SiegePile extends Pile {
  // cfg: the whole config. ctx: Pile's, and { station, clearing (LandClearing), quads: [Earl's, the aliens'] }.
  constructor(cfg, bus, ctx = {}) {
    super(siegePileConfig(cfg), bus, ctx);
    this.id = 'siege';
    this.crossing = null;
    this.goal = { x: 0, z: 0 };
    this.gaps = [];
    this.near = [];
    const L = this.station?.layout;
    this.boxes = L ? buildings(L) : [];
    this.fits = (px, pz) => Math.hypot(px - L.centre.x, pz - L.centre.z) < L.radius - this.girth; // (inside the wire)
    this.unsub.push(
      ...[
        this.bus?.on?.('player:respawned', () => this.stop()),
        this.bus?.on?.('player:flit', (e) => (this.flitFrom = { x: e.x, z: e.z })),
      ].filter(Boolean),
    );
  }

  // How stripped it is, 0 (every body on it) to 1 (none).
  get bare() {
    return 1 - Math.min(1, Math.max(0, (this.bodies ?? this.cfg.bodies) / this.cfg.bodies));
  }

  get bar() {
    return { name: 'THE PILE', owner: 'siegePile' };
  }

  // Dead: how many of its fallen are still up, or in the air. (Null while it lives.)
  get lastStanding() {
    return this.phase === 'dead' ? this.flying.length + this.looseAlive : null;
  }

  // ---- coming ------------------------------------------------------------------------------------------------

  // A place in the trees `a` radians round the fence (0 south, + east), and which way it faces there.
  treeline(a) {
    const L = this.station.layout;
    const home = this.station.world?.home ?? L.centre;
    const edge = (home.radius ?? this.cfg.wire.homeRadius) + this.cfg.trees.back;
    let r = L.radius;
    while (r < 90 && Math.hypot(L.centre.x + Math.sin(a) * r - home.x, L.centre.z + Math.cos(a) * r - home.z) < edge) r += 1;
    return { ...L.at(a, r), facing: a + Math.PI };
  }

  // from 'trees': out of the dark at (x, z), and it's fighting from the first step. (Without it: up out of the ground,
  // as the tunnel's.)
  start(x, z, facing = 0, { from = null } = {}) {
    this.fromTrees = from === 'trees';
    super.start(x, z, facing);
    this.finished = false;
    this.felled = 0;
    this.flitFrom = null;
    this.hidden = { t: 0, on: false };
    this.path = { t: 0, x, z };
    this.crossing = null;
    const L = this.station?.layout;
    if (L && zoneOf(L, x, z) === 0) {
      const a = angleOf(L, x, z);
      const seg = panelAt(L, a);
      this.crossing = { first: true, inward: true, seg, a: within(L.segments[seg], a, this.cfg.wire.margin), stage: 'to' };
    }
    if (!this.fromTrees) return;
    this.phase = 'fight';
    this.trample(this.cfg.trees.first);
    this.tell('pile:fight', {});
  }

  // (Out of the trees, there's no ground for it to come up through.)
  get risen() {
    return this.fromTrees && this.phase !== 'buried' ? 1 : super.risen;
  }

  stop() {
    this.crossing = null;
    if (this.phase === 'buried') return;
    super.stop();
    this.updateBar();
  }

  update(dt, playing = true) {
    super.update(dt, playing);
    if (this.phase !== 'dead' || this.finished || this.lastStanding > 0) return;
    this.finished = true;
    this.tell('pile:over', { x: this.x, z: this.z });
  }

  // ---- getting about -----------------------------------------------------------------------------------------

  // How wide it is to get past things (its meat; the bodies on it squeeze by).
  get girth() {
    return this.coreRadius * this.cfg.wire.girth;
  }

  updateMove(dt) {
    const p = this.player.position;
    const toTom = Math.atan2(p.x - this.x, p.z - this.z);
    this.facing = toTom;
    if (this.grab) return;
    const a = this.attack;
    const lunging = a?.kind === 'lunge' && a.state === 'strike';
    if (a && !lunging) return;
    let { speed } = this.stageCfg;
    if (this.surge > 0) speed = Math.max(this.cfg.surge.speed, speed * this.cfg.surge.scale);
    let nx = 0;
    let nz = 0;
    if (lunging) {
      nx = this.x + Math.sin(toTom) * this.cfg.attacks.lunge.speed * dt;
      nz = this.z + Math.cos(toTom) * this.cfg.attacks.lunge.speed * dt;
    } else {
      const g = this.way(dt);
      const dx = g.x - this.x;
      const dz = g.z - this.z;
      const d = Math.hypot(dx, dz);
      if (d <= g.stop + 0.05) {
        g.there?.();
        return;
      }
      const step = Math.min(speed * dt, d - g.stop);
      nx = this.x + (dx / d) * step;
      nz = this.z + (dz / d) * step;
    }
    const h = this.home;
    const hd = Math.hypot(nx - h.x, nz - h.z);
    if (hd > this.cfg.leash) {
      nx = h.x + ((nx - h.x) / hd) * this.cfg.leash;
      nz = h.z + ((nz - h.z) / hd) * this.cfg.leash;
    }
    const pos = this.keepOff({ x: nx, z: nz });
    this.x = pos.x;
    this.z = pos.z;
    this.trample();
  }

  // Where it's walking to now: goal { x, z, stop (how near is there), there() }.
  way(dt) {
    const g = this.goal;
    const p = this.player.position;
    g.x = p.x;
    g.z = p.z;
    g.stop = this.radius + 0.6;
    g.there = null;
    const L = this.station?.layout;
    if (!L) return g;
    const inside = Math.hypot(this.x - L.centre.x, this.z - L.centre.z) < L.radius;
    const tomIn = zoneOf(L, p.x, p.z) >= 1;
    let c = this.crossing;
    // Tom's come round to its side of the wire: never mind.
    if (c && !c.first && c.stage === 'to' && inside === tomIn) c = this.crossing = null;
    if (!c && inside !== tomIn) c = this.crossing = this.planCrossing(tomIn);
    if (c) this.wayThrough(c, L, g);
    // Round the buildings (worked out a few times a second).
    if (inside || c?.stage === 'through') {
      const path = this.path;
      path.t -= dt;
      if (path.t <= 0 || Math.hypot(path.x - this.x, path.z - this.z) < 0.5) {
        path.t = 0.25;
        roundBoxes(this, g, this.boxes, this.girth + this.cfg.wire.room, path, this.fits);
        path.turn = Math.hypot(path.x - g.x, path.z - g.z) > 0.1;
      }
      if (path.turn) {
        g.x = path.x;
        g.z = path.z;
        g.stop = 0.2;
        g.there = null;
      }
    }
    return g;
  }

  // The wire's between them: through the nearest hole on the way to him, or, with none, whatever panel's in front of it.
  planCrossing(inward) {
    const L = this.station.layout;
    const p = this.player.position;
    let best = null;
    let least = Infinity;
    for (const gap of fenceGaps(L, this.station.state, this.gaps)) {
      const at = L.at(gap.a, L.radius);
      const d = Math.hypot(at.x - this.x, at.z - this.z) + Math.hypot(at.x - p.x, at.z - p.z);
      if (d < least) {
        least = d;
        best = gap;
      }
    }
    if (best) return { inward, a: best.a, seg: best.a === 0 ? null : panelAt(L, best.a), stage: 'to' };
    const a = angleOf(L, this.x, this.z);
    const seg = panelAt(L, a);
    return { inward, seg, a: within(L.segments[seg], a, this.cfg.wire.margin), stage: 'to' };
  }

  wayThrough(c, L, g) {
    const W = this.cfg.wire;
    const out = c.inward ? 1 : -1; // which side of the wire it's coming from
    g.stop = 0.25;
    if (c.stage === 'through') {
      const past = (Math.hypot(this.x - L.centre.x, this.z - L.centre.z) - L.radius) * -out; // (it may have lunged)
      if (past >= this.girth + W.past) this.crossing = null;
      const at = L.at(c.a, L.radius - out * (this.girth + W.past));
      this.offBoxes(at); // (the garage is close behind it on the west side)
      g.x = at.x;
      g.z = at.z;
      g.there = () => (this.crossing = null);
      return;
    }
    const r = L.radius + out * (this.girth + W.stand);
    const here = Math.max(L.west, Math.min(L.east, angleOf(L, this.x, this.z)));
    // Outside, it has to go round the wire, not across it.
    const turn = c.inward ? Math.max(-W.turn, Math.min(W.turn, c.a - here)) : c.a - here;
    const at = L.at(here + turn, r);
    g.x = at.x;
    g.z = at.z;
    if (Math.abs(c.a - here - turn) > 1e-3) return;
    g.there = () => {
      if (this.shut(c)) this.heave(c);
      else c.stage = 'through';
    };
  }

  // Is there still something across the way?
  shut(c) {
    const s = this.station.state;
    if (c.seg === null) return !passable(s.gate);
    return !passable(s.segments[c.seg]) || !passable(s.segments[c.seg].barricade);
  }

  // At the wire: it heaves up, and comes down on it (a slam like any other: it can be seen coming).
  heave(c) {
    if (c.seg === null) {
      this.crossing = null; // (the gate's been shut in its face: it'll take a panel)
      return;
    }
    const p = this.player.position;
    this.attack = { kind: 'slam', state: 'windup', t: 0, at: { x: p.x, z: p.z }, panel: c.seg };
    this.tell('pile:attack', { kind: 'slam' });
    this.sound('pileWindup', this.x, this.z, { seconds: this.cfg.attacks.slam.windup, range: 90 });
  }

  // The panel (and any barricade in front of it) goes.
  breakPanel(i) {
    const st = this.station;
    const seg = st.state.segments[i];
    const at = st.layout.segments[i].mid;
    if (!passable(seg.barricade)) {
      seg.barricade.built = false;
      seg.barricade.health = 0;
      if (seg.health <= 0) st.onBreak?.(seg.barricade);
    }
    if (seg.health <= 0) return;
    const live = st.state.powered;
    seg.health = 0;
    st.onBreak?.(seg);
    this.sound('carCrash', at.x, at.z, { range: 120 });
    for (let k = -1; k <= 1; k++) {
      const w = st.layout.at(angleOf(st.layout, at.x, at.z) + (k * 2) / st.layout.radius, st.layout.radius);
      this.puff(w.x, w.z, 12, 'dust', 6, 0.4);
      if (live) this.combat?.fx?.sparks?.(w.x, (this.ground?.heightAt?.(w.x, w.z) ?? 0) + 1.4, w.z);
    }
    this.tell('pile:breach', { segment: i, x: at.x, z: at.z });
  }

  strike(a, d) {
    if (a.panel !== undefined) this.breakPanel(a.panel);
    super.strike(a, d);
    if (a.kind === 'lash' && this.tomUp) this.lash.to.y = this.player.position.y;
    // A leap comes down clear of the buildings, and off the wire.
    if (a.kind === 'leap') {
      const to = this.offWire(this.offBoxes({ x: a.to.x, z: a.to.z }));
      a.to.x = to.x;
      a.to.z = to.z;
    }
  }

  // Off the buildings, and on its own side of the wire (unless it's going through a hole in it).
  keepOff(pos) {
    this.offBoxes(pos);
    if (this.crossing?.stage !== 'through') this.offWire(pos, this);
    this.ground?.clamp?.(pos);
    return pos;
  }

  offBoxes(pos) {
    for (const b of this.boxes) outOfBox(pos, b, this.girth);
    return pos;
  }

  // Clear of the wire, on the side `was` is (default: the side it's come down).
  offWire(pos, was = pos) {
    const L = this.station?.layout;
    if (!L) return pos;
    const R = L.radius;
    const dx = pos.x - L.centre.x;
    const dz = pos.z - L.centre.z;
    const d = Math.hypot(dx, dz) || 1;
    const inside = Math.hypot(was.x - L.centre.x, was.z - L.centre.z) < R;
    const to = inside ? Math.min(d, R - this.girth) : Math.max(d, R + this.girth);
    pos.x = L.centre.x + (dx / d) * to;
    pos.z = L.centre.z + (dz / d) * to;
    return pos;
  }

  // The trees it walks into go down in front of it (world/LandClearing.js: they stay down).
  trample(reach = this.cfg.trees.reach) {
    const T = this.cfg.trees;
    const lc = this.clearing;
    if (!lc?.treesNear || this.felled >= T.max || this.radius < T.least) return;
    const at = this.crossing ? this.station.layout.centre : this.player.position;
    const ax = at.x - this.x;
    const az = at.z - this.z;
    const n = Math.hypot(ax, az) || 1;
    for (const { tree, index } of lc.treesNear(this.x, this.z, this.coreRadius + reach, this.near)) {
      if (this.felled >= T.max) break;
      const dx = tree.x - this.x;
      const dz = tree.z - this.z;
      const d = Math.hypot(dx, dz) || 1;
      if ((dx * ax + dz * az) / (d * n) < -0.3) continue; // (behind it)
      this.felled++;
      lc.fell(index, ax / n + (dx / d) * 0.8, az / n + (dz / d) * 0.8);
    }
  }

  // ---- what it can do to him ---------------------------------------------------------------------------------

  // Up the lookout tower?
  get tomUp() {
    const pl = this.player.platform;
    return Boolean(pl && !pl.room);
  }

  // Is there a wall of the station's between them? (Asked a few times a second. Not up the tower: it looks over them.)
  walled() {
    const L = this.station?.layout;
    if (!L || this.tomUp) return false;
    const h = this.hidden;
    if (this.t < h.t) return h.on;
    h.t = this.t + 0.15;
    const p = this.player.position;
    const doors = this.station.state.doors;
    const hit = (w) => crosses(w, this.x, this.z, p.x, p.z);
    h.on = L.cabin.walls.some(hit) || Boolean(L.garage?.walls.some(hit)) || (!passable(doors?.front) && hit(L.cabin.frontDoor.line)) || (!passable(doors?.comms) && hit(L.cabin.commsDoor.line));
    return h.on;
  }

  // Is the fence between them? (It can whip and slam and throw over it, and leap it; not drag him through it.)
  get fenced() {
    const L = this.station?.layout;
    if (!L) return false;
    const p = this.player.position;
    return Math.hypot(this.x - L.centre.x, this.z - L.centre.z) < L.radius !== Math.hypot(p.x - L.centre.x, p.z - L.centre.z) < L.radius;
  }

  // (Null: it'll choose again next frame.)
  pickAttack(d) {
    const kind = super.pickAttack(d);
    if (!kind) return null;
    if (this.crossing?.first && (kind === 'leap' || kind === 'fling')) return null; // the wire first
    if ((kind === 'grab' || kind === 'lunge') && this.fenced) return null;
    if (this.tomUp) return UP_HIGH.has(kind) ? kind : null;
    const p = this.player.position;
    if (this.station && zoneOf(this.station.layout, p.x, p.z) >= 2) return INDOORS.has(kind) || !this.walled() ? kind : null;
    if (this.walled()) return OVER.has(kind) ? kind : null;
    return kind;
  }

  hurt(damage, shake, how) {
    if (this.tomUp && !UP_HIGH.has(how)) return;
    if (how !== 'ram' && how !== 'fling' && this.walled()) return;
    this.combat?.hurtPlayer?.(damage, shake, { x: this.x, z: this.z });
  }

  updateSnap(dt) {
    if (this.tomUp || this.walled()) this.snapCool = Math.max(this.snapCool, 0.2);
    super.updateSnap(dt);
  }

  // Up the tower: a body thrown at him comes down on the platform, and falls off it.
  throwBody(tx, tz, flight, atTom) {
    const high = atTom && this.tomUp;
    const to = high ? { x: tx, z: tz } : this.outdoors({ x: tx, z: tz });
    super.throwBody(to.x, to.z, flight, atTom);
    if (!high) return;
    const f = this.flying[this.flying.length - 1];
    f.high = true;
    f.vy += (this.player.position.y - (this.ground?.heightAt?.(tx, tz) ?? 0)) / flight;
  }

  land(f) {
    if (f.high) {
      const p = this.player.position;
      if (this.tomUp && Math.hypot(p.x - f.tx, p.z - f.tz) <= this.cfg.attacks.fling.reach) this.hurt(this.cfg.attacks.fling.damage, 1.2, 'fling');
      f.atTom = false;
      const to = this.outdoors({ x: f.tx, z: f.tz });
      f.tx = to.x;
      f.tz = to.z;
    }
    super.land(f);
  }

  // The leap's landing, and being flung out of its grab: a shove the walls still stop (it fades in about a fifth of a
  // second: Player.push).
  updateShove() {
    const s = this.shove;
    if (!s) return;
    this.shove = null;
    if (!this.tomUp) this.player.push?.(s.vx, s.vz, 2);
  }

  throwTom(ux, uz, metres) {
    if (this.player.push) this.player.push(ux * metres * 5, uz * metres * 5, 2);
    else super.throwTom(ux, uz, metres);
  }

  // A corner (or the fence) between them breaks its hold, and it can't keep hold of the shield: put up, before or after, it slides off
  // (and has cost some of the battery).
  updateGrab(dt) {
    if (this.grab && (this.tomUp || this.fenced || this.walled())) this.tearOut();
    super.updateGrab(dt);
    if (this.grab?.state !== 'hold' || !this.combat?.alienShield?.up) return;
    this.hurt(this.cfg.attacks.grab.shielded, 0.6, 'grab');
    this.tearOut();
  }

  // Out of its grab. True if it had him.
  tearOut() {
    const g = this.grab;
    if (!g) return false;
    this.sound('ropeSnap', g.head.x, g.head.z);
    this.release();
    return true;
  }

  // Both quads.
  updateRam(dt) {
    this.ramCool = Math.max(0, this.ramCool - dt);
    const q = this.quads?.find((k) => k?.riding);
    if (!q || this.ramCool > 0) return;
    const r = this.cfg.ram;
    if (Math.abs(q.speed ?? 0) < r.minSpeed) return;
    if (Math.hypot(q.x - this.x, q.z - this.z) > this.radius + r.reach) return;
    this.ramCool = r.every;
    const from = { x: q.x, z: q.z };
    this.wound(r.wound, from, { x: q.x, y: (q.y ?? 0) + 1, z: q.z });
    if (!this.alive) return;
    this.shed(q.boosting ? r.shedBoosting : q.spiked ? r.shedSpiked : r.shed, from);
    q.speed *= r.keep;
    if (q.boosting) q.boosting = false; // it stops the boost dead, as a tree does
    this.sound('fenceHit');
    this.hurt(r.damage, 1.6, 'ram');
  }

  // ---- being hit ---------------------------------------------------------------------------------------------

  hitMass(amount, from, weapon, at) {
    if (this.phase !== 'fight') return false;
    this.wound(amount, from, at);
    if (weapon?.id === 'flit' && this.alive) this.flitted(from);
    return false;
  }

  // Something into the mass: what Pile.hitMass does with it, and how it looks and sounds.
  wound(amount, from, at) {
    const bare = this.bare;
    super.hitMass(amount, from);
    this.flash = 0.02 + 0.1 * bare; // (the bodies take it: they hardly show it)
    if (!at) return;
    const F = this.cfg.fx.hit;
    const k = Math.min(1.6, Math.max(0.5, amount / 40));
    const fx = this.combat?.fx;
    // Out toward where it came from: its heart and the bodies stand out past the shape he hits.
    const d = from ? Math.hypot(from.x - at.x, from.z - at.z) || 1 : 1;
    const x = at.x + (from ? ((from.x - at.x) / d) * Math.min(F.out, d * 0.5) : 0);
    const z = at.z + (from ? ((from.z - at.z) / d) * Math.min(F.out, d * 0.5) : 0);
    fx?.emit?.(x, at.y, z, Math.round(F.scraps * k * (1 - bare)), this.cfg.fx.scrap, F.scrapSpeed);
    fx?.emit?.(x, at.y, z, Math.round(F.spray * k * bare), this.cfg.fx.magic, F.spraySpeed);
    this.sound('pileHit', at.x, at.z, { bare, range: 60 });
  }

  // A flit into it: bodies knocked off it by the run he had at it, and it's thrown out of whatever it was winding up to.
  flitted(from) {
    const F = this.cfg.flit;
    const s = this.flitFrom;
    const run = s && from ? Math.hypot(from.x - s.x, from.z - s.z) : 0;
    const k = Math.min(1, run / F.run);
    const n = Math.round(F.shed * k);
    if (n > 0) this.shed(n, from);
    if (k < 0.5) return;
    if (this.attack?.state === 'windup' && this.attack.panel === undefined) this.attack = null;
    this.surge = 0;
    this.attackCool = Math.max(this.attackCool, F.reel);
    this.contactCool = Math.max(this.contactCool, F.reel);
    this.snapCool = Math.max(this.snapCool, F.reel);
  }

  // One of its tendrils shot through. (True to a flit: he goes straight on through it.)
  cut(t, weapon) {
    if (t.state === 'drag' && t.body) this.outdoors(t.body);
    super.cut(t);
    return weapon?.id === 'flit';
  }

  cutGrab(weapon) {
    super.cutGrab();
    return weapon?.id === 'flit';
  }

  // Nothing it throws or drops lands in the cabin (they'd be in with the family), or the garage, or the tower's legs.
  outdoors(pos) {
    for (const b of this.boxes) if (inBox(pos.x, pos.z, b, 0.5)) outOfBox(pos, b, 0.8);
    return pos;
  }

  dispose() {
    super.dispose();
    this.crossing = null;
  }

  // ---- debug -------------------------------------------------------------------------------------------------

  addDebugItems(menu) {
    const cat = menu.category(DEBUG.story);
    cat.addItem('The siege Pile: bring it out of the trees at home', () => {
      const L = this.station.layout;
      const p = this.player;
      if (p.riding) p.riding.dismount?.();
      // Tom in the yard, south of the cabin, looking at where it'll come from.
      if (zoneOf(L, p.position.x, p.position.z) === 0) p.teleport(L.centre.x + 2, L.centre.z + 13, 0);
      const a = 0.45;
      const at = this.treeline(a);
      p.yaw = Math.atan2(-(at.x - p.position.x), -(at.z - p.position.z));
      p.pitch = 0;
      this.stop();
      this.start(at.x, at.z, at.facing, { from: 'trees' });
    });
    cat.addItem(() => `The siege Pile: strip it to 5 bodies (${this.alive ? this.bodies : 'not up'})`, () => {
      if (this.alive) this.bodies = Math.min(this.bodies, 5);
    });
    cat.addItem('The siege Pile: kill it', () => this.phase === 'fight' && this.hurtMagic(this.magic));
  }

  debugLine() {
    const c = this.crossing;
    return `siege ${super.debugLine()}${this.alive ? ` hit x${this.softness.toFixed(2)}${c ? ` wire:${c.stage}` : ''}` : ''}${this.phase === 'dead' ? ` last ${this.lastStanding}` : ''}`;
  }
}

// ---- the station (pure) ------------------------------------------------------------------------------------------

// What it can't walk through, as boxes: the cabin, the garage, the tower's legs.
export function buildings(L) {
  const c = L.cabin;
  const boxes = [{ x0: c.x - c.halfW, x1: c.x + c.halfW, z0: c.z - c.halfD, z1: c.z + c.halfD }];
  const g = L.garage;
  if (g) boxes.push({ x0: g.x - g.w / 2, x1: g.x + g.w / 2, z0: g.z - g.depth / 2, z1: g.z + g.depth / 2 });
  const t = L.tower;
  boxes.push({ x0: t.x - t.legSpread, x1: t.x + t.legSpread, z0: t.z - t.legSpread, z1: t.z + t.legSpread });
  return boxes;
}

// The fence panel nearest `a` radians round it (never the gate).
export function panelAt(L, a) {
  let best = 0;
  let least = Infinity;
  L.segments.forEach((s, i) => {
    const d = a < s.a0 ? s.a0 - a : a > s.a1 ? a - s.a1 : 0;
    if (d < least) {
      least = d;
      best = i;
    }
  });
  return best;
}

// `a`, kept `margin` radians inside a panel's ends.
function within(seg, a, margin) {
  const m = Math.min(margin, (seg.a1 - seg.a0) / 2);
  return Math.max(seg.a0 + m, Math.min(seg.a1 - m, a));
}
