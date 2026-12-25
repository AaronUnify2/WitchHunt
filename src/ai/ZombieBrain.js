// What each zombie is doing (DESIGN.md "Enemy targeting"). Every
// thinkSeconds (staggered so they don't all think on one frame) a zombie
// looks and listens (ai/detection.js) and picks a goal:
//  1. it notices the player → 'chase' them;
//  2. else the station is within its base radius → 'siege' it (M5);
//  3. else it carries on with its errand:
//     - 'wander': a random walk along the pathway graph;
//     - 'march' (M6): walk the shortest way home along the pathways to
//       lay siege to the station (ai/marchRoutes.js);
//     - 'linger' (M6): hang about a clearing (revisited encounters);
//     - 'held' (M6): gathered outside the station's fence, attacking it
//       while the player is away (NightWatch plays the attack out);
//     - 'driven' (Dec 22): ai/SiegeDead.js says where it goes; nothing
//       here changes its mind.
// A chasing zombie that loses the player keeps after them for a few
// seconds (memory), then 'search'es where it last saw them, then goes
// back to its errand: a marcher marches on, the rest wander.
// Dec 22 (Aaron: stealth): from a distance an ordinary zombie doesn't come at once: it stops, 'suspicious', and turns
// to look. Seeing him a moment longer, it comes; losing him, it walks over ('search', doubting) and gives up. A noise
// close by (a body falling: startle()) does the same. The numbers: config.detection.suspicion.
// A pack (a horde, or a marching group) moves together: members follow
// the leader, and when one notices the player the whole pack comes.
// M9.1, flares: while `lure` ({ x, z, radius, mill, breakDistance }) is
// set, a zombie within its radius is 'lured': it goes to the flare and
// mills about it instead of coming for the player, unless the player is
// right on top of it. When the lure goes, it carries on with its errand.

import { notices } from './detection.js';
import { ordinary } from '../combat/stealth.js';

// Modes a zombie keeps between thinks until something better comes along.
const ERRANDS = new Set(['wander', 'march', 'linger', 'held']);
// Dec 22: what it can be doing when something far off makes it stop and look.
const AT_EASE = new Set(['wander', 'march', 'linger', 'lured']);

export class ZombieBrain {
  // Session 25: a chasing zombie drops it and goes back to its errand.
  giveUp(z) {
    if (z.mode !== 'chase' && z.mode !== 'suspicious') return;
    z.memory = 0;
    this.setMode(z, z.errand ?? (z.marcher ? 'march' : 'wander'));
    if (z.horde) z.horde.alertTime = undefined;
  }

  // routes: PathRoutes (wandering). marches: MarchRoutes (M6). ground:
  // for line of sight over the hills.
  constructor(detectionConfig, wanderConfig, routes, ground, rng, marches = null) {
    this.cfg = detectionConfig;
    this.wander = wanderConfig;
    this.routes = routes;
    this.marches = marches;
    this.ground = ground;
    this.rng = rng;
    this.time = 0;
    this.lure = null; // a burning flare
    this.din = null; // Dec 25: a machine gun hammering away by itself (the outpost's): before anything else, and Tom's own shots are lost in it
    this.decoy = null; // Dec 22: a vehicle's radio left playing (the same shape, and `stand`: they gather and stare at it)
    this.stealth = null; // config.stealth (EnemyManager): who never stops to wonder
    this.onSuspicious = null; // (zombie): it's stopped to look
  }

  // Once per frame, before update() for each zombie.
  tick(dt) {
    this.time += dt;
  }

  // A freshly spawned zombie. mode: where to start ('chase' for debug
  // spawns round the player, 'wander' for sigils, 'march' or 'linger' for
  // M6's night marches and revisits).
  reset(z, mode) {
    z.thinkTimer = this.rng.range(0, this.cfg.thinkSeconds);
    z.memory = 0;
    z.searchTimer = 0;
    z.suspect = 0; // Dec 22: seconds it's had him in sight while it wonders...
    z.unseen = 0; // ...and since it last did
    z.doubting = false; // looking into it, not hunting him
    z.rapt = false;
    z.lastX = z.x;
    z.lastZ = z.z;
    z.route = null;
    z.marchLink = null;
    z.marchDone = false;
    z.marcher = mode === 'march'; // marches on after a chase
    z.errand = ERRANDS.has(mode) ? mode : null;
    z.hasGoal = false;
    z.followX = this.rng.range(-1, 1);
    z.followZ = this.rng.range(-1, 1);
    this.setMode(z, mode);
    if (mode === 'chase') {
      z.memory = this.cfg.memorySeconds;
      z.noticed?.();
    }
  }

  setMode(z, mode) {
    z.mode = mode;
    z.doubting = false;
    z.rapt = false; // stood staring at a radio (detection.notices)
    z.pace = mode === 'wander' || mode === 'linger' || mode === 'held' ? this.wander.pace : 1;
    if (mode === 'wander' || mode === 'linger' || mode === 'held' || mode === 'suspicious') z.hasGoal = false; // pick a goal on the next step
    if (mode === 'march') {
      z.marcher = true;
      z.marchLink = null; // re-plan from wherever it is
      z.marchDone = false;
      z.hasGoal = false;
    }
  }

  // Go for the player, remembering them for `memory` seconds.
  chase(z, x, zz, memory) {
    if (z.mode === 'driven') return;
    if (z.mode !== 'chase') {
      if (ERRANDS.has(z.mode)) z.errand = z.mode; // Session 25: what to go back to (EnemyManager.forgetPlayer)
      this.setMode(z, 'chase');
      z.noticed?.(); // the mutant charges
    }
    z.unaware = 1; // it knows he's about now
    z.memory = Math.max(z.memory, memory);
    z.lastX = x;
    z.lastZ = zz;
  }

  // senses: from detection.playerSenses(). station: { x, z, baseRadius } or null.
  update(z, dt, senses, station = null) {
    z.thinkTimer -= dt;
    if (z.thinkTimer <= 0) {
      z.thinkTimer += this.cfg.thinkSeconds;
      this.think(z, senses, station, this.cfg.thinkSeconds);
    }
    switch (z.mode) {
      case 'wander':
        this.stepWander(z);
        break;
      case 'march':
        this.stepMarch(z);
        break;
      case 'linger':
      case 'held':
        this.stepLinger(z, dt);
        break;
      case 'search':
        if (Math.hypot(z.goalX - z.x, z.goalZ - z.z) < this.wander.waypointReach) z.searchTimer = z.doubting ? Math.min(z.searchTimer, this.cfg.suspicion.pause) : 0;
        break;
      case 'lured':
        this.stepLured(z, dt);
        break;
      default:
        break;
    }
  }

  think(z, senses, station, dt) {
    // Held at the fence (M6): NightWatch is playing its attack out while
    // you're away; it pays you no mind until the attack is released.
    if (z.mode === 'held' || z.mode === 'driven') return;
    const pack = z.horde;
    const sees = notices(z, senses, this.cfg, z.mode === 'chase', this.ground);
    // A burning flare draws it instead of you (unless you're right there).
    const lure = this.lureFor(z);
    if (lure) {
      const close = Math.hypot(senses.x - z.x, senses.z - z.z) <= lure.breakDistance;
      if (!(sees && close) && !(z.mode === 'suspicious' && lure === this.decoy)) {
        if (z.mode !== 'lured') {
          if (ERRANDS.has(z.mode)) z.errand = z.mode;
          this.setMode(z, 'lured');
          z.hasGoal = false;
        }
        return;
      }
    }
    // Dec 22: he's up the station's tower, where none of them can reach him: the ones at the fence go for the family
    // instead of standing at its foot.
    if (senses.aloft && station && Math.hypot(station.x - z.x, station.z - z.z) <= station.baseRadius) {
      z.memory = 0;
      this.layIn(z, station);
      return;
    }
    if (sees) {
      if (this.wonders(z, senses, dt)) return;
      this.chase(z, senses.x, senses.z, this.cfg.memorySeconds);
      if (pack) {
        pack.alertTime = this.time;
        pack.lastX = senses.x;
        pack.lastZ = senses.z;
      }
      return;
    }
    if (pack && pack.alertTime !== undefined && this.time - pack.alertTime < this.cfg.memorySeconds) {
      this.chase(z, pack.lastX, pack.lastZ, this.cfg.memorySeconds - (this.time - pack.alertTime));
      return;
    }
    switch (z.mode) {
      case 'suspicious':
        // It can't see him now: a moment more, then over to have a look.
        z.unseen += dt;
        if (z.unseen >= this.cfg.suspicion.doubt) this.lookInto(z);
        return;
      case 'chase':
        z.memory -= dt;
        if (z.memory <= 0) {
          this.setMode(z, 'search');
          z.goalX = z.lastX;
          z.goalZ = z.lastZ;
          z.hasGoal = true;
          z.searchTimer = this.cfg.searchSeconds;
        }
        return;
      case 'search':
        z.searchTimer -= dt;
        if (z.searchTimer <= 0) this.setMode(z, z.doubting ? z.errand ?? 'wander' : z.marcher ? 'march' : 'wander');
        return;
      default:
        break;
    }
    if (station && Math.hypot(station.x - z.x, station.z - z.z) <= station.baseRadius) {
      this.layIn(z, station);
      return;
    }
    if (!ERRANDS.has(z.mode)) this.setMode(z, z.marcher ? 'march' : 'wander');
  }

  // Dec 22: "What was that?" It can see him: does it stop and look first (true), or come?
  wonders(z, senses, dt) {
    const S = this.cfg.suspicion;
    if (!S || !ordinary(z, this.stealth)) return false;
    const d = Math.hypot(senses.x - z.x, senses.z - z.z);
    if (d <= (senses.sneaking ? S.low.near : S.near)) return false;
    if (z.mode !== 'suspicious') {
      if (!AT_EASE.has(z.mode)) return false; // already hunting him, or at the station's fence
      this.wonder(z, senses.x, senses.z);
      return true;
    }
    z.lastX = senses.x;
    z.lastZ = senses.z;
    z.unseen = 0;
    z.suspect += dt;
    const far = Math.min(1, (d - S.near) / Math.max(1, S.far - S.near));
    return z.suspect < (S.seconds[0] + (S.seconds[1] - S.seconds[0]) * far) * (senses.sneaking ? S.low.slower : 1);
  }

  // It stops where it is and turns toward (x, zz).
  wonder(z, x, zz) {
    if (ERRANDS.has(z.mode)) z.errand = z.mode;
    this.setMode(z, 'suspicious');
    z.lastX = x;
    z.lastZ = zz;
    z.suspect = 0;
    z.unseen = 0;
    this.onSuspicious?.(z);
  }

  // Nothing there now: over to where it was, slowly, and about a bit.
  lookInto(z) {
    const S = this.cfg.suspicion;
    this.setMode(z, 'search');
    z.doubting = true;
    z.pace = S.pace;
    z.goalX = z.lastX;
    z.goalZ = z.lastZ;
    z.hasGoal = true;
    z.searchTimer = S.look;
  }

  // Dec 22: a small noise at (x, zz), close by: an ordinary one turns round to see; the big ones come.
  startle(z, x, zz) {
    if (z.mode === 'chase' || z.mode === 'held' || z.mode === 'driven') return;
    if (!this.cfg.suspicion || !ordinary(z, this.stealth)) this.chase(z, x, zz, this.cfg.gunfireMemory);
    else if (z.mode === 'suspicious') {
      z.lastX = x;
      z.lastZ = zz;
      z.unseen = 0;
    } else {
      if (z.attackBarrier) {
        // Clawing at the fence: it leaves off.
        z.attackBarrier = null;
        z.state = 'walk';
      }
      this.wonder(z, x, zz);
    }
  }

  // What's drawing it: a gun going first, the flare, then a radio left on; null if none's near enough.
  lureFor(z) {
    for (const l of [this.din, this.lure, this.decoy]) if (l && Math.hypot(l.x - z.x, l.z - z.z) <= l.radius) return l;
    return null;
  }

  // Lay siege: to the family, through whatever's in the way (EnemyManager.routeAtStation).
  layIn(z, station) {
    if (z.mode !== 'siege') this.setMode(z, 'siege');
    z.goalX = station.x;
    z.goalZ = station.z;
    z.hasGoal = true;
  }

  // A pack member follows a little behind its leader, each at its own spot
  // in the pack, while the leader is on the same errand. Returns true if
  // it's following; false if it should find its own way (it's the leader,
  // or the leader is busy or dead, and then it may become the leader).
  followLeader(z) {
    const pack = z.horde;
    if (!pack) return false;
    const leader = pack.leader;
    if (leader && leader !== z && leader.alive && leader.mode === z.mode) {
      const back = this.wander.hordeFollow;
      const spread = pack.radius ?? 3;
      z.goalX = leader.x - Math.sin(leader.facing) * back + z.followX * spread;
      z.goalZ = leader.z - Math.cos(leader.facing) * back + z.followZ * spread;
      z.hasGoal = true;
      z.route = null; // rejoins the pathways by itself if the leader falls
      z.routeNode = -1;
      z.marchLink = null;
      return true;
    }
    if (!leader || !leader.alive) pack.leader = z; // the pack picks a new leader
    return false;
  }

  stepWander(z) {
    if (this.followLeader(z)) return;
    this.routes.step(z, this.rng, this.wander.waypointReach);
  }

  // M6: on the way home to the station. A group's leader walks at the
  // group's pace (its slowest member's, from formMarch()) so it stays together.
  stepMarch(z) {
    if (this.followLeader(z)) {
      z.pace = 1;
      return;
    }
    const groupSpeed = z.horde?.marchSpeed;
    z.pace = groupSpeed ? Math.min(1, groupSpeed / Math.max(z.speed, 1e-3)) : 1;
    if (this.marches) this.marches.step(z, this.wander.waypointReach);
    else this.routes.step(z, this.rng, this.wander.waypointReach);
  }

  // M9.1: mill about the flare, from spot to spot close round it. With
  // the lure gone (burnt out, or a newer one out of reach) it carries on.
  stepLured(z, dt) {
    const lure = this.lureFor(z);
    if (!lure) {
      this.setMode(z, z.marcher ? 'march' : z.errand ?? 'wander');
      return;
    }
    if (lure.stand) {
      this.stare(z, lure, dt);
      return;
    }
    // Dec 25: the way round to it (a barricade between): the gap first.
    const via = lure.via?.(z);
    if (via) {
      z.goalX = via.x;
      z.goalZ = via.z;
      z.hasGoal = true;
      z.route = null;
      z.marchLink = null;
      return;
    }
    const dx = z.goalX - lure.x;
    const dz = z.goalZ - lure.z;
    if (z.hasGoal && Math.hypot(dx, dz) <= lure.mill && Math.hypot(z.goalX - z.x, z.goalZ - z.z) > this.wander.waypointReach) return;
    const a = this.rng.range(0, Math.PI * 2);
    const r = lure.mill * (0.4 + 0.6 * this.rng.next());
    z.goalX = lure.x + Math.sin(a) * r;
    z.goalZ = lure.z + Math.cos(a) * r;
    z.hasGoal = true;
    z.route = null;
    z.marchLink = null;
  }

  // Dec 22: a radio playing by itself: they come up round it, each to its own place, and stand there facing it.
  stare(z, lure, dt) {
    const dx = lure.x - z.x;
    const dz = lure.z - z.z;
    const d = Math.hypot(dx, dz) || 1;
    // (Its place in the ring: worked out from which way it came.)
    const at = lure.mill * (1 + 0.35 * z.followX);
    z.route = null;
    z.marchLink = null;
    z.hasGoal = d > at + 0.3;
    z.rapt = !z.hasGoal;
    if (z.hasGoal) {
      z.goalX = lure.x - (dx / d) * at;
      z.goalZ = lure.z - (dz / d) * at;
    } else this.face(z, Math.atan2(dx, dz) + 0.25 * z.followZ, dt);
  }

  // Standing: turned toward an angle, unhurried.
  face(z, want, dt) {
    const diff = Math.atan2(Math.sin(want - z.facing), Math.cos(want - z.facing));
    z.facing += diff * Math.min(1, 2 * dt);
  }

  // M6: hang about a clearing, strolling from spot to spot inside it.
  // Dec 22: one with a post (postFacing: spawnZombie's linger.facing) stands at it, looking that way, shifting about.
  stepLinger(z, dt) {
    if (z.postFacing != null) {
      const off = Math.hypot(z.lingerX - z.x, z.lingerZ - z.z);
      z.hasGoal = z.hasGoal ? off > 0.3 : off > 1.2;
      if (z.hasGoal) {
        z.goalX = z.lingerX;
        z.goalZ = z.lingerZ;
        return;
      }
      z.shiftIn = (z.shiftIn ?? 0) - dt;
      if (z.shiftIn <= 0) {
        z.shiftIn = this.rng.range(4, 9);
        z.shift = this.rng.range(-0.35, 0.35);
      }
      this.face(z, z.postFacing + z.shift, dt);
      return;
    }
    if (z.hasGoal && Math.hypot(z.goalX - z.x, z.goalZ - z.z) > this.wander.waypointReach) return;
    // Nov 24: re-rolled if it falls in a kept-out interior (the gas station's shop; EnemyManager.keepOuts).
    for (let i = 0; i < 10; i++) {
      const a = this.rng.range(0, Math.PI * 2);
      const r = Math.sqrt(this.rng.next()) * z.lingerRadius;
      z.goalX = z.lingerX + Math.sin(a) * r;
      z.goalZ = z.lingerZ + Math.cos(a) * r;
      if (!this.keepOut?.(z.goalX, z.goalZ)) break;
      z.goalX = z.lingerX; // none found: stay at the centre
      z.goalZ = z.lingerZ;
    }
    z.hasGoal = true;
  }
}
