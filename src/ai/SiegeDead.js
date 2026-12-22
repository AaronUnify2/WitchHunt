// The mega night's three new kinds of the dead (Dec 22). They're the
// EnemyManager's own zombies (so everything that shoots, rams or counts the
// dead works on them); what's special about each is kept here:
//
//  - 'riot': soldiers behind riot shields. The shield stops whatever comes at
//    it from the front (combat/hitscan.js meetShield); it turns slowly enough
//    to walk round, and shoves with the shield up close. A flit or a vehicle
//    knocks the shield away for good (then it's an ordinary soldier), a blast
//    knocks it aside for a moment.
//  - 'thrower': stands off among the trees and lobs the witch's green fire,
//    slow and high, at Tom, or at the tower when he's no good target (Wyatt
//    ducks). Its hands light up as it winds up; where the fire will come down
//    glows from the moment it's thrown; it burns there for a few seconds. All
//    of them share one gap between throws. Tom right on top of it: it comes
//    for him, weakly.
//  - 'hollow': huge, slow, its chest torn open and empty. Straight to the
//    fence, a wind-up, and a whole panel's gone: one, once. Then it's after
//    whoever's nearest. It swings at Tom if he's close. A flit makes it reel
//    and lose its wind-up.
//
// zombie.siege says which it is (Zombie.spawn clears it when the slot's
// used again). Numbers: config.siegeDead. Drawn by render/SiegeDeadRenderer.js
// and render/HollowRenderer.js.
//
// Events: 'siege:thrown' { zombie, x, z, at ('tom' | 'tower') },
// 'siege:landed' { x, z, at }, 'siege:panel' { zombie, index },
// 'siege:disarmed' { zombie }.

import { DEBUG, ENEMY_TABS } from '../debug/DebugMenu.js';
import { angleOf, zoneOf } from '../base/stationLayout.js';
import { passable } from '../base/StationState.js';
import { rayBlockers } from '../combat/hitscan.js';
import { ZOMBIE_FRAMES } from './Zombie.js';
import { flightSeconds, lobAt, leadPoint } from './siegeFire.js';
import { SiegeDeadRenderer } from '../render/SiegeDeadRenderer.js';
import { HollowRenderer } from '../render/HollowRenderer.js';

export const KINDS = ['riot', 'thrower', 'hollow'];

// The fence panel a Hollow coming in at bearing `a` makes for: the nearest round the fence still standing, or -1.
export function panelFor(segments, state, a) {
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < segments.length; i++) {
    if (passable(state[i])) continue;
    const mid = (segments[i].a0 + segments[i].a1) / 2;
    const d = Math.abs(Math.atan2(Math.sin(mid - a), Math.cos(mid - a)));
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

// ---- the dead themselves ---------------------------------------------------------------------

export class SiegeDead {
  constructor(cfg, bus) {
    this.cfg = cfg;
    this.sc = cfg.siegeDead;
    this.bus = bus;
    this.all = []; // every one of them out there (and their bodies), whatever the kind
    this.orbs = []; // thrown fire in the air
    this.patches = []; // and burning on the ground
    this.dropped = []; // riot shields lying about: { x, y, z, facing, spin, t }
    this.at = { x: 0, y: 0, z: 0 }; // scratch
    this.dir = { x: 0, y: 0, z: 0 };
    this.near = [];
    this.tom = { x: 0, z: 0, vx: 0, vz: 0 }; // Tom, and how he's moving
  }

  // ctx: { scene (optional: without one nothing's drawn), enemies, player, combat, station, sniper, colliders, ground, sfx, rng }.
  init(ctx) {
    Object.assign(this, ctx);
    this.random = this.rng ? () => this.rng.next() : Math.random;
    if (this.scene) {
      this.view = new SiegeDeadRenderer(this.sc, this.cfg.zombies);
      this.view.init(this.scene, this.ground);
      this.hollowView = new HollowRenderer(this.sc.hollow, this.cfg.zombies);
      this.hollowView.init(this.scene);
    }
    this.unsubscribers = [
      this.bus.on('player:respawned', () => this.reset()),
      this.bus.on('player:overrun', () => this.reset()),
      this.bus.on('enemy:shield', (e) => this.onShield(e)),
    ];
    this.reset();
  }

  // Forget them all: the fire, the dropped shields, and the dead themselves.
  reset() {
    for (const z of this.all) if (z.siege && z.active) z.state = 'free';
    this.all.length = 0;
    this.orbs.length = 0;
    this.patches.length = 0;
    this.dropped.length = 0;
    this.gap = this.sc.thrower.first; // until the next throw, whoever's it is
    this.tom.moving = false;
  }

  clear() {
    this.reset();
  }

  // The living ones of a kind (all of them, if none's given).
  list(kind = null) {
    return this.all.filter((z) => z.alive && z.siege && (!kind || z.siege === kind));
  }

  // kind: 'riot' | 'thrower' | 'hollow' at (x, z). opts: { facing (radians; else at home, or at Tom), mode: a riot
  // dead's errand (the EnemyManager's: 'chase', 'march', 'siege'...; default 'chase'); a Hollow given one skips the
  // fence, authored, rise }. Returns the zombie, or null if there's no room.
  spawn(kind, x, z, { facing = null, mode = null, authored = null, rise = false } = {}) {
    const c = this.sc[kind];
    if (!c) return null;
    if (kind === 'hollow' && this.list('hollow').length >= c.most) return null;
    const home = this.home(x, z);
    const to = home ? this.station.layout.centre : this.player.position;
    const speed = c.speed / this.cfg.zombies.sprintSpeed;
    const zb = this.enemies.spawnZombie(x, z, {
      kind: kind === 'hollow' ? 'mutant' : 'zombie',
      variant: kind === 'hollow' ? undefined : kind,
      body: c.body,
      mode: mode ?? (kind === 'riot' || (kind === 'hollow' && !home) ? 'chase' : 'driven'),
      facing: facing ?? Math.atan2(to.x - x, to.z - z),
      speedRange: [speed, speed],
      authored,
      rise,
    });
    if (!zb) return null;
    zb.siege = kind;
    if (!this.all.includes(zb)) this.all.push(zb); // (its slot may have been one of them before)
    if (kind === 'riot') zb.shield = this.newShield();
    else if (kind === 'thrower') this.setUpThrower(zb, home);
    else this.setUpHollow(zb, home && !mode);
    return zb;
  }

  // Is (x, z) near enough the station for it to matter?
  home(x, z) {
    const L = this.station?.layout;
    return Boolean(L) && Math.hypot(x - L.centre.x, z - L.centre.z) < this.sc.homeWithin;
  }

  // ---- each frame ------------------------------------------------------------------------------

  update(dt, playing) {
    if (playing) {
      this.watchTom(dt);
      this.gap = Math.max(0, this.gap - dt);
      for (let i = this.all.length - 1; i >= 0; i--) {
        const z = this.all[i];
        if (!z.active || !z.siege) {
          this.all.splice(i, 1);
          continue;
        }
        if (z.siege === 'riot') this.updateRiot(z, dt);
        else if (z.siege === 'thrower') this.updateThrower(z, dt);
        else this.updateHollow(z, dt);
      }
      this.updateOrbs(dt);
      this.updatePatches(dt);
      for (let i = this.dropped.length - 1; i >= 0; i--) if ((this.dropped[i].t += dt) > this.sc.riot.shield.liesFor) this.dropped.splice(i, 1);
    }
    this.view?.update(playing ? dt : 0, this);
    this.hollowView?.update(playing ? dt : 0, this.all, this.player.position);
  }

  // How Tom's moving, over the last moment or so.
  watchTom(dt) {
    const p = this.player.position;
    const t = this.tom;
    if (t.moving && dt > 0) {
      const k = Math.min(1, dt * 5);
      const vx = (p.x - t.x) / dt;
      const vz = (p.z - t.z) / dt;
      if (Math.hypot(vx, vz) < 60) {
        t.vx += (vx - t.vx) * k;
        t.vz += (vz - t.vz) * k;
      } else t.vx = t.vz = 0; // put somewhere else
    } else t.vx = t.vz = 0;
    t.moving = true;
    t.x = p.x;
    t.z = p.z;
  }

  // ---- the riot dead ---------------------------------------------------------------------------

  newShield() {
    const s = this.sc.riot.shield;
    return { up: true, aside: 0, rock: 0, cos: Math.cos((s.coversDegrees * Math.PI) / 180), ahead: s.ahead, bottom: s.bottom, top: s.top, asideFor: s.asideFor, rockFor: s.rockFor };
  }

  updateRiot(z, dt) {
    const s = z.shield;
    if (!s) return;
    s.rock = Math.max(0, s.rock - dt);
    s.aside = Math.max(0, s.aside - dt);
    if (!z.alive && s.up) {
      s.up = false;
      this.drop(z, 0);
    }
    if (!s.up) z.shield = null;
  }

  onShield({ what, zombie }) {
    if (what !== 'off' || zombie.siege !== 'riot') return;
    this.drop(zombie, 1);
    // Without it, it's any other soldier.
    const c = this.cfg.zombies;
    zombie.turnMax = null;
    zombie.square = 1;
    zombie.blow = null;
    for (const k of ['turnRate', 'attackReach', 'attackWindup', 'attackRecover', 'attackDamage']) zombie[k] = c[k];
    this.bus.emit('siege:disarmed', { zombie });
  }

  // Its shield, out of its hands. thrown: 1 knocked away, 0 let go of.
  drop(z, thrown) {
    const s = this.sc.riot.shield;
    const side = this.random() < 0.5 ? -1 : 1;
    const out = s.ahead + thrown * 1.3;
    const x = z.x + Math.sin(z.facing) * out + Math.cos(z.facing) * side * thrown;
    const zz = z.z + Math.cos(z.facing) * out - Math.sin(z.facing) * side * thrown;
    this.dropped.push({ x, y: this.ground.heightAt(x, zz), z: zz, fromX: z.x + Math.sin(z.facing) * s.ahead, fromZ: z.z + Math.cos(z.facing) * s.ahead, facing: z.facing, spin: side * (0.4 + this.random() * 1.2), t: 0 });
  }

  // ---- the thrower -----------------------------------------------------------------------------

  setUpThrower(z, home) {
    const t = this.sc.thrower;
    const L = this.station?.layout;
    // state: 'stand', 'gather' (winding up) or 'thrown'. cool: seconds till it may throw again. a, r: its post round the fence.
    // walking: on its way there; tries: posts looked at for a clear line; glow: how bright its hands are.
    const lob = { state: 'stand', t: 0, cool: t.cooldown * this.random() * 0.5, look: 0, tries: 0, clear: false, close: false, a: 0, r: 0, home, at: 'tom', glow: 0, walking: true, walkT: 0 };
    if (home) {
      lob.a = angleOf(L, z.x, z.z);
      lob.r = Math.max(L.radius + t.out[0], Math.min(L.radius + t.out[1], Math.hypot(z.x - L.centre.x, z.z - L.centre.z)));
      this.post(z, lob, lob.a, lob.r);
    } else {
      z.goalX = z.x;
      z.goalZ = z.z;
    }
    z.lob = lob;
  }

  post(z, lob, a, r) {
    const p = this.station.layout.at(a, r);
    lob.a = a;
    lob.r = r;
    z.goalX = p.x;
    z.goalZ = p.z;
    lob.walking = true;
    lob.walkT = 0;
  }

  updateThrower(z, dt) {
    const lob = z.lob;
    const t = this.sc.thrower;
    if (!z.alive) {
      lob.glow = Math.max(0, lob.glow - dt * 3);
      z.witchLit = lob.glow;
      z.posed = null;
      return;
    }
    if (z.mode === 'held') return;
    const p = this.player.position;
    const d = Math.hypot(p.x - z.x, p.z - z.z);
    // Tom right on top of it: it comes for him, till he's well away again.
    if (!lob.close && d < t.closeWithin && !this.player.space) {
      lob.close = true;
      this.enemies.brain.setMode(z, 'chase');
      this.enemies.brain.chase(z, p.x, p.z, 20);
    } else if (lob.close && (d > t.farAgain || z.mode !== 'chase')) {
      lob.close = false;
      this.enemies.brain.setMode(z, 'driven');
      lob.walking = true;
      lob.walkT = 0;
    }
    lob.cool = Math.max(0, lob.cool - dt);
    if (lob.close || z.state !== 'walk') lob.state = 'stand'; // (a hit that staggers it loses the throw)
    let glow = t.ember;
    z.posed = null;
    if (lob.state === 'gather') {
      lob.t += dt;
      this.faceTarget(z, lob, dt);
      z.posed = ZOMBIE_FRAMES.attackWindup;
      glow = Math.min(1, t.ember + (lob.t / t.windup) * (1 - t.ember));
      if (lob.t >= t.windup) this.throwFire(z, lob);
    } else if (lob.state === 'thrown') {
      lob.t += dt;
      z.posed = ZOMBIE_FRAMES.attackStrike;
      glow = 0;
      if (lob.t >= t.follow) lob.state = 'stand';
    } else if (!lob.close && z.state === 'walk') this.standThere(z, lob, dt);
    lob.glow += (glow - lob.glow) * Math.min(1, dt * 10);
    z.witchLit = lob.glow;
    if (!lob.close) z.hasGoal = lob.walking && lob.state === 'stand'; // (stood still while it throws)
  }

  // At its post: turn to what it's after, look for a clear line, and throw when it's its turn.
  standThere(z, lob, dt) {
    const t = this.sc.thrower;
    const off = Math.hypot(z.goalX - z.x, z.goalZ - z.z);
    if (lob.walking) {
      lob.walkT += dt;
      if (off < 0.6) lob.walking = false;
      else if (lob.walkT > t.walkFor) {
        // It can't get there (a rock, a car): where it's got to will do.
        z.goalX = z.x;
        z.goalZ = z.z;
        lob.walking = false;
      }
    } else if (off > 2.5) {
      lob.walking = true; // knocked off it
      lob.walkT = 0;
    }
    const there = !lob.walking;
    const at = this.pickTarget(z);
    if (!at) return;
    lob.at = at;
    if (there) this.faceTarget(z, lob, dt);
    lob.look -= dt;
    if (lob.look <= 0) {
      lob.look = t.lookEvery;
      lob.clear = this.seesTarget(z.x, z.y, z.z, at);
      // Trees in the way: along the ring a step at a time, first one side then the other, further each time.
      if (!lob.clear && there && lob.home && lob.tries < t.tries) {
        lob.tries++;
        const side = lob.tries % 2 ? 1 : -1;
        const step = ((t.stepMetres * lob.tries) / lob.r) * side;
        this.post(z, lob, lob.a + step, lob.r);
      }
      if (lob.clear) lob.tries = 0;
    }
    // (With nowhere clear it throws all the same: the fire goes over the trees.)
    if (!there || lob.cool > 0 || this.gap > 0 || !(lob.clear || lob.tries >= t.tries || !lob.home)) return;
    lob.state = 'gather';
    lob.t = 0;
    lob.cool = t.cooldown;
    this.gap = t.gap + t.windup;
    this.sfx?.play('emberGather', { x: z.x, z: z.z, range: t.heard });
  }

  // Tom, the tower, or nobody.
  pickTarget(z) {
    const t = this.sc.thrower;
    const p = this.player.position;
    const L = this.station?.layout;
    const inReach = (x, zz) => {
      const d = Math.hypot(x - z.x, zz - z.z);
      return d >= t.range[0] && d <= t.range[1];
    };
    const up = this.onTower;
    const indoors = L ? zoneOf(L, p.x, p.z) >= 2 : false;
    if (!up && !indoors && !this.player.platform && !this.player.space && inReach(p.x, p.z)) return 'tom';
    if (L && inReach(L.tower.x, L.tower.z) && (up || this.sniper?.posted)) return 'tower';
    return null;
  }

  // Is Tom up the lookout tower?
  get onTower() {
    const pl = this.player.platform;
    return Boolean(pl) && !pl.room && !pl.outpost;
  }

  aimPoint(at, out) {
    if (at === 'tower') {
      const w = this.station.layout.tower;
      out.x = w.x;
      out.z = w.z;
      out.y = this.ground.heightAt(w.x, w.z) + w.height;
    } else {
      const p = this.player.position;
      out.x = p.x;
      out.z = p.z;
      out.y = this.ground.heightAt(p.x, p.z);
    }
    return out;
  }

  faceTarget(z, lob, dt) {
    const a = this.aimPoint(lob.at, this.at);
    z.turnToward(a.x - z.x, a.z - z.z, dt);
  }

  // From its raised hands to its target's head: trunks, rocks and walls in the way?
  seesTarget(x, y, z, at) {
    const a = this.aimPoint(at, this.at);
    const from = (this.eye ??= { x: 0, y: 0, z: 0 });
    from.x = x;
    from.y = (y ?? this.ground.heightAt(x, z)) + this.sc.thrower.hands;
    from.z = z;
    const dx = a.x - x;
    const dy = a.y + 1.5 - from.y;
    const dz = a.z - z;
    const d = Math.hypot(dx, dy, dz);
    this.dir.x = dx / d;
    this.dir.y = dy / d;
    this.dir.z = dz / d;
    this.colliders.query((x + a.x) / 2, (z + a.z) / 2, d / 2 + 1, this.near);
    return rayBlockers(from, this.dir, this.near, d, this.ground) >= d - 2.5; // (the tower's own legs and rail)
  }

  throwFire(z, lob) {
    const t = this.sc.thrower;
    const at = this.pickTarget(z);
    if (!at) {
      lob.state = 'stand'; // he's gone in, and there's nobody up the tower: it lets it die
      return;
    }
    lob.state = 'thrown';
    lob.t = 0;
    // Where it'll come down, settled as it lets go: that's what glows.
    const a = this.aimPoint(at, this.at);
    const y = z.y + t.hands;
    let seconds = flightSeconds(Math.hypot(a.x - z.x, a.z - z.z), t);
    if (at === 'tom') {
      const riding = Boolean(this.player.riding);
      leadPoint(a.x, a.z, this.tom.vx, this.tom.vz, seconds, riding ? t.lead.riding : t.lead.walking, riding ? t.lead.mostRiding : t.lead.most, a);
      a.y = this.ground.heightAt(a.x, a.z);
      seconds = flightSeconds(Math.hypot(a.x - z.x, a.z - z.z), t);
    }
    this.orbs.push({ fx: z.x + Math.sin(z.facing) * 0.4, fy: y, fz: z.z + Math.cos(z.facing) * 0.4, tx: a.x, ty: a.y, tz: a.z, seconds, t: 0, at, x: z.x, y, z: z.z, seed: this.random() * 10 });
    this.sfx?.play('witchHex', { x: z.x, z: z.z, range: t.heard });
    this.bus.emit('siege:thrown', { zombie: z, x: a.x, z: a.z, at });
  }

  updateOrbs(dt) {
    const t = this.sc.thrower;
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      o.t += dt;
      lobAt(o, Math.min(o.t, o.seconds), t.flight.gravity, o);
      if (o.t < o.seconds) continue;
      this.orbs.splice(i, 1);
      this.land(o);
    }
  }

  land(o) {
    const t = this.sc.thrower;
    const p = this.player.position;
    const d = Math.hypot(p.x - o.tx, p.z - o.tz);
    const from = { x: o.tx, z: o.tz };
    const damage = t.damage * (this.enemies.stats?.damage ?? 1);
    if (o.at === 'tower') {
      this.sniper?.duck?.(t.duckSeconds);
      if (this.onTower) this.combat.hurtPlayer(damage, 1.4, from);
    } else {
      if (this.inFire(p, o.tx, o.tz, t.radius)) this.combat.hurtPlayer(damage * this.cover(), 1.2, from);
      this.patches.push({ x: o.tx, y: o.ty, z: o.tz, t: 0, tick: t.patch.every, seed: o.seed });
    }
    if (d < 20) this.player.shake?.(0.5 * (1 - d / 20));
    this.view?.burst(o);
    if (this.view) this.combat.fx?.emit?.(o.tx, o.ty + 0.3, o.tz, 26, this.view.spark, 5);
    this.sfx?.play('emberBurst', { x: o.tx, z: o.tz, range: t.heard });
    this.bus.emit('siege:landed', { x: o.tx, z: o.tz, at: o.at });
  }

  // Is Tom in it: near enough on the ground, not up on or down in something?
  inFire(p, x, z, r) {
    return !this.player.space && !this.player.platform && Math.hypot(p.x - x, p.z - z) <= r && !(this.station && zoneOf(this.station.layout, p.x, p.z) >= 2);
  }

  // What a vehicle keeps off him (the ute's cab).
  cover() {
    return this.player.riding?.strikeScale?.() ?? 1;
  }

  updatePatches(dt) {
    const k = this.sc.thrower.patch;
    const p = this.player.position;
    let burnt = false;
    for (let i = this.patches.length - 1; i >= 0; i--) {
      const f = this.patches[i];
      f.t += dt;
      if (f.t >= k.seconds) {
        this.patches.splice(i, 1);
        continue;
      }
      f.tick -= dt;
      if (f.tick > 0) continue;
      f.tick = k.every;
      if (burnt || !this.inFire(p, f.x, f.z, k.radius)) continue; // (two over each other burn no harder)
      burnt = true;
      this.combat.hurtPlayer(k.damage * (this.enemies.stats?.damage ?? 1) * this.cover(), 0.4, f);
      this.sfx?.play('fireLick');
    }
  }

  // ---- the Hollow ------------------------------------------------------------------------------

  setUpHollow(z, home) {
    z.tear = null; // { t, seconds, index } while it has hold of a panel
    z.tore = false;
    z.loose = !home; // after whoever's nearest: the panel's down, or there's no fence here
    z.panel = -1;
    z.swingCool = 0;
    z.strideAt = z.walked;
    z.fell = false;
    z.reel = (seconds) => this.reel(z, seconds);
  }

  // Thrown off by a flit: its wind-up's lost, whichever it was.
  reel(z, seconds) {
    if (!z.alive) return;
    z.tear = null;
    z.sceneLit = 0;
    z.state = 'stagger';
    z.attackBarrier = null;
    z.timer = Math.max(seconds, this.sc.hollow.reelSeconds);
    this.sfx?.play('mutantGroan', z);
  }

  updateHollow(z, dt) {
    const h = this.sc.hollow;
    this.weigh(z);
    if (!z.alive) z.sceneLit = 0;
    if (!z.alive || z.state === 'rise') return;
    z.swingCool = Math.max(0, z.swingCool - dt);
    if (z.state === 'attack') z.swingCool = h.swingEvery;
    if (z.loose || z.mode === 'held') return;
    if (z.tear) {
      this.tearing(z, dt);
      return;
    }
    if (z.state !== 'walk') return;
    // Tom close to, out here with it: it swings at him, now and then, and goes on.
    const p = this.player.position;
    const L = this.station.layout;
    if (z.swingCool <= 0 && !this.player.space && !this.player.platform && Math.hypot(p.x - z.x, p.z - z.z) < h.swingWithin && zoneOf(L, p.x, p.z) === 0) {
      z.state = 'attack';
      z.timer = 0;
      z.struck = false;
      z.swingStarted = true;
      z.attackBarrier = null;
      return;
    }
    // On to the wire: the nearest panel still up on its side of the fence.
    const S = this.station.state.segments;
    if (z.panel < 0 || passable(S[z.panel])) {
      // The one it was making for is down already: it goes in by it.
      if (z.panel >= 0 || (z.panel = panelFor(L.segments, S, angleOf(L, z.x, z.z))) < 0) {
        this.letLoose(z);
        return;
      }
    }
    const seg = L.segments[z.panel];
    const g = L.at((seg.a0 + seg.a1) / 2, L.radius + h.standOff);
    z.goalX = g.x;
    z.goalZ = g.z;
    z.hasGoal = true;
    // In reach of the panel anywhere along it.
    const r = Math.hypot(z.x - L.centre.x, z.z - L.centre.z);
    const a = angleOf(L, z.x, z.z);
    if (r <= L.radius + h.standOff + 0.4 && a > seg.a0 && a < seg.a1) {
      z.tear = { t: 0, seconds: h.tearSeconds, index: z.panel, rattle: 0 };
      z.hasGoal = false;
      this.sfx?.play('mutantWindup', { x: z.x, z: z.z, range: h.heard }, { seconds: h.tearSeconds });
    }
  }

  // Its hands in the wire, leaning back on it: the panel's gone when it's done.
  tearing(z, dt) {
    const L = this.station.layout;
    const seg = this.station.state.segments[z.tear.index];
    z.turnToward(L.centre.x - z.x, L.centre.z - z.z, dt);
    if (passable(seg)) {
      this.letLoose(z);
      return;
    }
    const k = z.tear;
    k.t += dt;
    k.rattle -= dt;
    // The wire sparks as it works at it, and lights it up in flickers: seen from right across the yard.
    z.sceneLit = Math.max(0, z.sceneLit - dt * 5);
    if (k.rattle <= 0) {
      k.rattle = 0.18 + this.random() * 0.2;
      z.sceneLit = 0.6 + this.random() * 0.4;
      const at = L.at(angleOf(L, z.x, z.z) + (this.random() - 0.5) * 0.09, L.radius);
      this.combat.fx?.sparks?.(at.x, z.y + 1 + this.random() * 1.3, at.z);
      this.sfx?.play('fenceHit', { x: z.x, z: z.z, range: this.sc.hollow.heard });
    }
    if (k.t < k.seconds) return;
    // The panel, and whatever was built against it.
    seg.health = 0;
    if (seg.barricade?.built) {
      seg.barricade.health = 0;
      seg.barricade.built = false;
    }
    z.tore = true;
    const mid = L.segments[k.index].mid;
    this.station.onBreak?.(seg);
    this.sfx?.play('carCrash', { ...mid, range: this.sc.hollow.heard });
    this.shakeFrom(mid, 1.6, 45);
    for (let i = 0; i < 6; i++) this.combat.fx?.dust?.(mid.x + (this.random() - 0.5) * 6, this.ground.heightAt(mid.x, mid.z) + 0.2, mid.z + (this.random() - 0.5) * 6);
    this.bus.emit('siege:panel', { zombie: z, index: k.index });
    this.letLoose(z);
  }

  letLoose(z) {
    z.tear = null;
    z.sceneLit = 0;
    z.loose = true;
    if (z.mode !== 'driven') return;
    const p = this.player.position;
    const base = this.enemies.station; // (the siege's own middle: the comms room)
    const near = base && Math.hypot(z.x - base.x, z.z - base.z) < base.baseRadius;
    this.enemies.brain.setMode(z, near ? 'siege' : 'wander');
    if (!this.player.space && Math.hypot(p.x - z.x, p.z - z.z) < this.sc.hollow.notices) this.enemies.brain.chase(z, p.x, p.z, 20);
  }

  // Its weight: every stride's felt, and so is its fall.
  weigh(z) {
    const h = this.sc.hollow;
    if (z.alive) {
      if (z.walked - z.strideAt < h.stride) return;
      z.strideAt = z.walked;
      this.sfx?.play('mutantSlam', z, { gain: 0.35 });
      this.shakeFrom(z, 0.5, 26);
    } else if (!z.fell && z.state === 'dying' && z.timer > z.deathSeconds * h.landsAt) {
      z.fell = true;
      this.sfx?.play('mutantSlam', { x: z.x, z: z.z, range: h.heard });
      this.shakeFrom(z, 1.8, 40);
      for (let i = 1; i < 5; i++) this.combat.fx?.dust?.(z.x + Math.sin(z.facing) * i * 0.8, z.y + 0.1, z.z + Math.cos(z.facing) * i * 0.8);
    }
  }

  shakeFrom(at, amount, within) {
    const d = Math.hypot(at.x - this.player.position.x, at.z - this.player.position.z);
    if (d < within) this.player.shake?.(amount * (1 - d / within));
  }

  // ---- debug -----------------------------------------------------------------------------------

  addDebugItems(menu) {
    const tab = menu.tab(DEBUG.enemies, ENEMY_TABS.zombies);
    const ahead = (dist, side = 0) => {
      const p = this.player.position;
      const fx = -Math.sin(this.player.yaw);
      const fz = -Math.cos(this.player.yaw);
      return { x: p.x + fx * dist + fz * side, z: p.z + fz * dist - fx * side };
    };
    // At home: the way he's looking, `out` metres past the fence; else `dist` ahead of him.
    const placed = (dist, out) => {
      const p = this.player.position;
      const L = this.station?.layout;
      if (!L || Math.hypot(p.x - L.centre.x, p.z - L.centre.z) > L.radius + 15) return ahead(dist);
      const a = Math.max(L.west + 0.3, Math.min(L.east - 0.3, Math.atan2(-Math.sin(this.player.yaw), -Math.cos(this.player.yaw))));
      return L.at(a, L.radius + out);
    };
    const p = () => this.player.position;
    tab.addItem('Meet the riot dead (6)', () => {
      for (let i = 0; i < 6; i++) {
        const at = ahead(i % 2 ? 15.5 : 14, (i - 2.5) * 1.2);
        this.spawn('riot', at.x, at.z, { facing: Math.atan2(p().x - at.x, p().z - at.z) });
      }
    });
    tab.addItem('Meet a thrower', () => {
      const at = placed(34, this.sc.thrower.out[0] + 2);
      this.spawn('thrower', at.x, at.z);
    });
    tab.addItem('Meet a Hollow', () => {
      const at = placed(26, 30);
      this.spawn('hollow', at.x, at.z);
    });
  }

  overlayLine() {
    const n = (k) => this.list(k).length;
    return `siege dead: riot ${n('riot')} thrower ${n('thrower')} hollow ${n('hollow')} fire ${this.orbs.length}+${this.patches.length} gap ${this.gap.toFixed(1)}`;
  }

  setThermal(on, t) {
    this.hollowView?.setThermal(on, t);
  }

  dispose() {
    for (const off of this.unsubscribers ?? []) off?.();
    this.view?.dispose();
    this.hollowView?.dispose();
  }
}
