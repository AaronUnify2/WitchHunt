// The crashed UFO and the mothership (story spine, beat 9; DESIGN.md "Crashed
// UFO and the mothership"). Nov 26: rebuilt as a low-gravity tower climb after
// Aaron's four concept pictures and his answers (docs/MOTHERSHIP_PLAN.md). The
// story beats are still the scaffolding's draft lines: they're to be settled
// once the dungeon is.
//
//  1. The crashed ship in its clearing (world/CrashedUfoSite.js), and beside
//     it the beam. Part Two (docs/PART_TWO_PLAN.md): open once Ellen's asked
//     what else is in it (config.mothership.needs). Ridden into on Earl's quad,
//     it lifts them both, and the quad's drawn up out of his hands; on foot,
//     hold X. Either way the quad's theirs from then on. Up: an interior
//     (world/Interiors.js). Flag shipEntered.
//     On deck 1 the guard with the wristband (encounters/shipGuard.js): the
//     shield and the flit; the ways up from there are shut till he has it.
//  2. Aboard: the core hall is a tower (world/mothershipTower.js): a deck
//     every 9 m round the reactor's glass column, low gravity throughout
//     (Player.updateTower; config.mothership.physics). Up by the spiral stair
//     (its second flight broken: jump it), the hover discs in the nets' holes,
//     the service wells (each with a side room of loot), the lounge's ramps.
//     A fall drops a deck, never to the bottom.
//  3. The greys: busy until they notice Tom (workers at consoles, loungers on
//     the sofas, slow to react; guards watching). A zone on alert turns its
//     strips red; a shot alerts everything near and its whole zone; deck 2 is
//     the red zone from the start. Alert greys aim, fire with a clear line,
//     sidestep, aim again. More cowboy the higher Tom goes (render/alienModel.js
//     KIT_STAGES).
//  4. The top: the workshop first (picture 4), where Earl's quad stands on its
//     lift and two mechanics drop their tools and run for the alarm panel. The
//     quad won't let him take it until he has the core. The core: pulled from
//     the reactor's socket on the crown (shipCoreTaken); the column dims and
//     the whole ship goes red.
//  5. The ride: hold X at the quad, the lift lowers, and Tom drives it through
//     the bay door into the hangar and onto the beam: down at the crash site on
//     the alien quad (world/AlienQuad.js; quadReturned), at dusk. The pad on
//     deck 0 takes him down on foot till he has the core; then it's dark, and
//     the quad's the only way.
//  6. Home: the core into the fence box (base/Station.js fitShipCore).
//
// Saved through story flags (the side rooms' loot too). Aboard, it saves as he takes the band and as he pulls the
// core (saveState): a retry, or a run picked up, starts from there; the greys are back at their posts. Off in
// Demo mode.
//
// Events: 'ship:entered', 'ship:alarm' { zone }, 'ship:core', 'ship:quad', 'ship:left'.

import * as THREE from 'three';
import { HoldAction } from '../player/HoldAction.js';
import { AlienRenderer } from '../render/AlienRenderer.js';
import { buildMothership } from '../render/mothershipModel.js';
import { buildAlienQuad } from '../render/alienQuadModel.js';
import { buildShipTower, LEVELS } from '../world/mothershipTower.js';
import { towerShape } from '../world/towerShape.js';
import { stepRide, newRide } from './shipRide.js';
import { ShipGuard, deckSpot } from './shipGuard.js';
import { ShipElite, ELITE_FLAG } from './shipElite.js';
import { DEBUG } from '../debug/DebugMenu.js';

export const ID = 'mothership';
export const SHIP_FLAGS = ['shipAsked', 'shipEntered', 'shieldTaken', 'shipCoreTaken', ELITE_FLAG, 'quadReturned', 'shipCoreFitted'];
export const LOOT_FLAGS = { well1: 'shipLootWell1', well2: 'shipLootWell2', deck2: 'shipLootDeck2' };
export const SHIP = buildShipTower();
export const TOWER = towerShape(SHIP.solids);
export const SHIP_PLACES = SHIP.places;
export const RUNWAY = SHIP.runway;
const TOP = LEVELS[4];
const EYE = 1.3; // a grey's eyes above its feet
const LIFT_UP = 1.3;
const LIFT_DOWN = 0.15;

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// The zone a point (the ship's frame, feet) is in.
export function zoneAt(p) {
  return SHIP.zones.find((z) => TOWER.contains(z.solid, p.x, p.y + 0.5, p.z))?.id ?? null;
}

// ---- the pure parts (tested) ----------------------------------------------------------------

// A busy grey, one step on: has it noticed Tom? g: { x, y, z, facing, suspicion }; tom: { x, y, z, crouched };
// n: config.mothership.greys.notice[its role]; touch: within this, any way it faces; clear: a clear line to him.
// It notices once it's seen him for n.react seconds (the seeing builds while he's in sight and fades slower).
export function noticeStep(g, tom, dt, n, touch, clear) {
  const dx = tom.x - g.x;
  const dz = tom.z - g.z;
  const d = Math.hypot(dx, (tom.y ?? 0) - (g.y ?? 0), dz);
  const range = tom.crouched ? n.crouched : n.range;
  const off = Math.abs(wrap(Math.atan2(dx, dz) - (g.facing ?? 0)));
  const sees = clear && (d < touch || (d < range && off < n.cone));
  g.suspicion = sees ? (g.suspicion ?? 0) + dt : Math.max(0, (g.suspicion ?? 0) - dt * 0.5);
  return g.suspicion >= n.react;
}

// An alert grey, one step on. g: { x, y, z, post, state, t, side, off }; tom: { x, y, z }; a: config greys;
// clear: a clear line to Tom. Waiting ('post'), it aims once he's within a.see and in sight; aiming
// (a.aim s), it fires if it still sees him (fired: true once), else waits again; then a sidestep across its
// line to him (g.off: metres along g.ax, g.az from its post, the caller keeps it on its floor), and aims again.
export function greyStep(g, tom, dt, a, clear = true) {
  const dx = tom.x - g.x;
  const dz = tom.z - g.z;
  const d = Math.hypot(dx, (tom.y ?? 0) - (g.y ?? 0), dz);
  let fired = false;
  if (g.state === 'post') {
    if (d < a.see && clear) {
      g.state = 'aim';
      g.t = a.aim;
    }
    return { fired, d };
  }
  g.t -= dt;
  if (g.state === 'aim' && g.t <= 0) {
    if (clear && d < a.see * 1.4) {
      fired = true;
      g.state = 'fired';
      g.t = a.after;
    } else g.state = 'post';
  } else if (g.state === 'fired' && g.t <= 0) {
    g.state = 'step';
    g.t = a.step;
    g.side = -(g.side || 1);
    const h = Math.hypot(dx, dz) || 1;
    g.ax = dz / h;
    g.az = -dx / h;
    g.off0 = g.off ?? 0;
  } else if (g.state === 'step') {
    const want = g.side * a.strafe;
    const off = g.off ?? 0;
    g.off = off + Math.max(-a.speed * dt, Math.min(a.speed * dt, want - off));
    if (g.t <= 0) {
      g.state = 'aim';
      g.t = a.aim;
    }
  }
  return { fired, d };
}

// A mechanic running for the panel: along its way (points), at speed; returns true there.
export function runStep(g, way, dt, speed) {
  while (g.leg < way.length) {
    const w = way[g.leg];
    const dx = w.x - g.x;
    const dz = w.z - g.z;
    const d = Math.hypot(dx, dz);
    const step = speed * dt;
    g.facing = Math.atan2(dx, dz);
    if (d > step) {
      g.x += (dx / d) * step;
      g.z += (dz / d) * step;
      return false;
    }
    g.x = w.x;
    g.z = w.z;
    g.leg++;
  }
  return true;
}

// ---- the quad's escape (Player.riding while it's on: drive / eject) -------------------------------
// Off the workshop's lift, through the hangar, down the runway's track to the beam at its far end (Nov 26, Aaron:
// 300 m more, jumps for the boost, some skill). Its physics: stepRide (encounters/shipRide.js). A fall puts it back
// at the last checkpoint it passed.

class ShipRide {
  constructor(ship) {
    this.ship = ship;
    this.riding = false;
    this.q = null;
    this.cp = 0;
    this.falls = 0;
  }

  get speed() {
    return this.q?.speed ?? 0;
  }

  // Game.update holds a ridden vehicle still through a cutscene that freezes the world (`riding.speed = 0`); with
  // only the getter that threw.
  set speed(v) {
    if (!this.q) return;
    this.q.speed = v;
    if (v === 0) {
      this.q.vx = 0;
      this.q.vz = 0;
    }
  }

  // On, at the lift: it lowers first (seconds), then he drives. Or straight onto a checkpoint (the debug menu's).
  start(atCheckpoint = null) {
    const s = this.ship;
    const rc = s.sc.ride;
    this.riding = true;
    this.falls = 0;
    this.fov = 1;
    if (atCheckpoint !== null) {
      this.cp = atCheckpoint;
      this.respawn();
      this.lowering = 0;
      s.setLift(LIFT_DOWN);
    } else {
      this.cp = 0;
      this.q = newRide({ x: SHIP_PLACES.quad.x, y: TOP + LIFT_UP, z: SHIP_PLACES.quad.z }, -Math.PI / 2); // facing the bay door (+x)
      this.lowering = s.liftAt > LIFT_DOWN + 0.05 ? rc.lowerSeconds : 0; // (the elite down, it's come down by itself: lowerQuad)
      this.q.y = TOP + s.liftAt;
    }
    const p = s.player;
    p.riding = this;
    p.crouched = false;
    p.sprinting = false;
    p.yaw = this.q.heading;
    p.pitch = 0;
    s.sfx?.play('carDoor', p.position);
    s.sfx?.engine?.(true, 0);
    this.place(0);
  }

  // Back at the last checkpoint: stopped, facing down the track, the boost full.
  respawn() {
    const c = RUNWAY.checkpoints[this.cp] ?? RUNWAY.checkpoints[0];
    this.q = newRide({ x: c.x, y: c.y + 0.05, z: c.z }, c.h + Math.PI);
  }

  drive(dt, input, player) {
    const s = this.ship;
    const rc = s.sc.ride;
    const q = this.q;
    if (this.blackout > 0) {
      // A fall: a moment's dark, then back at the checkpoint.
      this.blackout -= dt;
      if (this.blackout <= 0) {
        this.respawn();
      }
    } else if (this.lowering > 0) {
      this.lowering = Math.max(0, this.lowering - dt);
      const k = 1 - this.lowering / rc.lowerSeconds;
      const h = LIFT_UP + (LIFT_DOWN - LIFT_UP) * (k * k * (3 - 2 * k));
      s.setLift(h);
      q.y = TOP + h;
    } else {
      const move = input.getMove();
      const inp = { throttle: move.y, steer: move.x, boost: input.wasPressed('sprint') || input.wasPressed('jump') };
      const yawWas = q.heading;
      const ev = stepRide(q, inp, dt, TOWER, rc, s.cfg.alienQuad, RUNWAY.fallBelow);
      player.yaw += q.heading - yawWas;
      if (ev.boosted) {
        s.sfx?.play('boost', player.position);
        player.shake(0.6);
      }
      if (ev.boostEnded) s.sfx?.play('boostEnd', player.position);
      if (ev.landed !== undefined && ev.landed > 4) {
        player.shake(Math.min(1, ev.landed / 12));
        s.sfx?.play('impact', player.position);
      }
      if (ev.bumped) {
        player.shake(0.5);
        s.sfx?.play('impact', player.position);
      }
      // Past a checkpoint (on the ground): the next fall comes back to it.
      if (q.onGround) {
        const along = this.progress();
        while (this.cp + 1 < RUNWAY.checkpoints.length && along >= RUNWAY.checkpoints[this.cp + 1].s - 0.5) this.cp++;
      }
      if (ev.fell) {
        this.falls++;
        this.blackout = rc.fallSeconds;
        s.sfx?.play('boostEnd', player.position);
        return;
      }
      if (Math.hypot(q.x - RUNWAY.exit.x, q.z - RUNWAY.exit.z) < rc.beamWithin && Math.abs(q.y - RUNWAY.exit.y) < 1.5) {
        this.place(dt);
        s.takeQuad();
        return;
      }
    }
    this.place(dt);
    const ax = -Math.sin(q.heading);
    const az = -Math.cos(q.heading);
    const aq = s.cfg.alienQuad; // (sat as on the alien quad outdoors)
    const w = s.toWorld(q.x - ax * aq.seatBack, q.z - az * aq.seatBack);
    player.position.set(w.x, s.floorY + q.y + aq.eyeHeight - player.eyeHeight, w.z);
    player.velocity.x = q.vx;
    player.velocity.z = q.vz;
    player.onGround = true;
    player.verticalSpeed = 0;
    // The view widens while it burns (as the alien quad's).
    const b = s.cfg.alienQuad.boost;
    this.fov += ((q.boosting ? b.fov : 1) - this.fov) * Math.min(1, dt * (q.boosting ? 8 : 3));
    player.fovMultiplier = this.fov;
    if (q.boosting) player.shake(b.shake * 0.5);
    s.sfx?.engine?.(true, Math.min(1, Math.abs(q.speed) / s.cfg.alienQuad.maxSpeed), Math.abs(input.getMove().y));
    const pad = input.activeDevice === 'gamepad';
    s.vhud?.show(this, 'alien', {
      speed: Math.abs(q.speed) * 3.6,
      boost: q.meter,
      boosting: q.boosting ? 1 : 0,
      cells: 0,
      cellsMax: 0,
      charge: 0,
      canOrb: false,
      inArc: true,
      hint: pad ? 'L3: boost' : 'Shift: boost',
    });
  }

  // How far down the track it's got (metres along the centreline, the nearest point ahead of the checkpoint).
  progress() {
    const q = this.q;
    const from = RUNWAY.checkpoints[this.cp]?.s ?? 0;
    let best = -1;
    let bd = 6;
    for (const p of RUNWAY.line) {
      if (p.s < from - 2) continue;
      const d = Math.hypot(p.x - q.x, p.z - q.z) + Math.abs(p.y - q.y);
      if (d < bd) {
        bd = d;
        best = p.s;
      }
    }
    return best;
  }

  place(dt) {
    const qs = this.ship.quadShow;
    const q = this.q;
    if (!qs || !q) return;
    const w = this.ship.toWorld(q.x, q.z);
    qs.root.position.set(w.x, this.ship.floorY + q.y, w.z);
    // nose up as it climbs off a ramp, down as it falls
    const pitch = q.onGround ? 0 : Math.max(-0.5, Math.min(0.4, q.vy * 0.05));
    qs.root.rotation.set(pitch, q.heading, 0, 'YXZ');
    this.glow(dt);
  }

  // The neon, the boost's flame, the underglow: as the alien quad's outdoors (world/AlienQuad.js glow()).
  glow(dt) {
    const qs = this.ship.quadShow;
    if (!qs) return;
    this.time = (this.time ?? 0) + dt;
    const q = this.q;
    this.boostFx = (this.boostFx ?? 0) + ((q.boosting ? 1 : 0) - (this.boostFx ?? 0)) * Math.min(1, dt * 6);
    qs.setGlow(this.time, { riding: this.riding, boost: this.boostFx, boostMeter: q.meter });
    const lamp = this.ship.quadGlow;
    const u = this.ship.cfg.alienQuad.underglow;
    if (lamp) lamp.intensity = u.intensity * (this.riding ? 1 + this.boostFx * 1.5 : 0.4) * (0.85 + 0.15 * Math.sin(this.time * 3));
  }

  eject() {
    if (!this.riding) return;
    this.riding = false;
    this.blackout = 0;
    const s = this.ship;
    if (s.player?.riding === this) s.player.riding = null;
    if (s.player) s.player.fovMultiplier = 1;
    s.vhud?.hide(this);
    s.sfx?.engine?.(false);
  }
}

// ---- the encounter -----------------------------------------------------------------------------

export class Mothership {
  constructor(cfg, bus) {
    this.cfg = cfg;
    this.sc = cfg.mothership;
    this.bus = bus;
    this.hud = { prompt: '', progress: 0 };
  }

  // ctx: { scene, world, site (CrashedUfoSite), interiors, player, combat, station, megaNight, alienQuad,
  // flashlight, dialogue, subtitles, progress, demo, notify, sfx, card, rng() }.
  init(ctx) {
    Object.assign(this, ctx);
    this.rng ??= Math.random;
    this.device = 'gamepad';
    this.hold = new HoldAction(this.cfg.station.hold.releaseDrain);
    this.hold.init();
    this.ride = new ShipRide(this);
    this.tower = TOWER;
    this.guard = new ShipGuard(this.sc.guard, this);
    this.cutscenes?.liveTargets?.set('shipQuadUp', () => this.riseAt());
    this.elite = new ShipElite(this.cfg, this.bus, this, SHIP, TOWER); // the soldier at the top
    const h = this.cfg.crashedPlane.encounter.hit;
    const G = this.sc.greys;
    this.greys = SHIP.posts.map((p, i) => {
      const mech = p.role === 'mechanic';
      const g = { i, zone: p.zone, role: p.role, stage: p.stage, waitAlarm: Boolean(p.waitAlarm), post: { x: p.x, y: p.y, z: p.z, facing: p.facing }, x: p.x, y: p.y, z: p.z, facing: p.facing, alive: true };
      g.health = mech ? G.mechanic.health : G.health;
      g.look = { active: true, x: 0, y: 0, z: 0, facing: p.facing, state: 'idle', timer: 0, walked: 0, flash: 0, stage: p.stage, seed: i * 1.7 };
      g.target = { x: 0, y: 0, z: 0, targetable: false, alive: true, hitRadius: h.hitRadius, height: h.height, headBottom: h.headBottom, headRadius: h.headRadius, headshotMultiplier: h.headshotMultiplier, flitDamage: G.flitDamage, takeHit: (amount, part, weapon) => this.hitGrey(g, amount, weapon) };
      this.combat?.weapons?.extraTargets?.push(g.target);
      return g;
    });
    // The long view across the runway's hall (config.mothership.hallView): 0 in the tower, 1 in the hangar and the
    // hall, eased; the light it hands the sky is the ship's own with its fog stretched by it.
    this.hallK = 0;
    this.hallLight = { ...this.sc.light };
    if (this.ready) {
      const ship = this;
      this.interiors.define({
        id: ID,
        name: 'The mothership',
        entrance: () => this.beamAt,
        surfaceY: () => this.world.ground.heightAt(this.beamAt.x, this.beamAt.z),
        load: (scene, floorY) => this.load(scene, floorY),
        platform: (floorY) => this.platformAt(floorY),
        spawn: () => ({ ...this.toWorld(SHIP_PLACES.pad.x, SHIP_PLACES.pad.z), yaw: Math.PI }),
        exit: () => ({ x: this.beamAt.x + 2.4, z: this.beamAt.z, yaw: 0 }),
        get light() {
          return ship.hallK > 0 ? ship.hallLight : ship.sc.light;
        },
        far: () => (this.hallK > 0 ? this.sc.hallView.far : 0),
        onEnter: () => this.onEnter(),
        onLeave: () => this.onLeave(),
      });
      // Shots stop at the hull, the decks, the column (they pass the nets, the rails, the glass's frames).
      this.rayO = { x: 0, y: 0, z: 0 };
      this.combat?.weapons?.spaceRays?.set(ID, (origin, dir, max) => {
        this.rayO.x = origin.x - this.beamAt.x;
        this.rayO.y = origin.y - this.floorY;
        this.rayO.z = origin.z - this.beamAt.z;
        return TOWER.ray(this.rayO, dir, max);
      });
    }
    this.unsub = [
      this.bus.on('player:respawned', () => this.reset()),
      this.bus.on('weapon:fired', () => this.heardShot()),
      this.bus.on('ship:riseTop', () => this.riseTop()),
      this.bus.on('ship:elite', () => (this.lifting = this.sc.ride.lowerSeconds)),
    ];
    this.reset();
  }

  // The top deck's height in the ship's frame (the terminal's trailer stands on it: world/Terminal.js).
  get topY() {
    return TOP;
  }

  get beamAt() {
    return this.site?.spots?.beam ?? null;
  }

  get ready() {
    return Boolean(this.beamAt && this.interiors);
  }

  get inside() {
    return this.interiors?.id === ID;
  }

  has(flag) {
    return Boolean(this.progress?.has(flag));
  }

  set(flag) {
    this.progress?.setFlag(flag);
  }

  toWorld(x, z) {
    return { x: this.beamAt.x + x, z: this.beamAt.z + z };
  }

  toShip(p) {
    return { x: p.x - this.beamAt.x, z: p.z - this.beamAt.z };
  }

  // Tom in the ship's frame: { x, y (feet), z, eye, crouched }.
  tom() {
    const p = this.player.position;
    const t = (this.tomAt ??= {});
    t.x = p.x - this.beamAt.x;
    t.z = p.z - this.beamAt.z;
    t.y = p.y - (this.floorY ?? 0);
    t.eye = t.y + (this.player.eyeHeight ?? 1.7);
    t.crouched = Boolean(this.player.crouched);
    return t;
  }

  reset() {
    this.ride?.eject();
    this.rise = null;
    this.quad?.setGone?.(this.has('shipEntered')); // they've had it since he first went up
    this.alerts = new Set(['deck2']); // the red zone, on alert from the start
    this.alarmed = false; // the ship-wide alarm (the panel, or the core)
    this.told = new Set();
    this.lifting = 0;
    for (const g of this.greys ?? []) this.resetGrey(g);
    this.guard?.reset();
    this.elite?.reset();
    // The quad he came home on: there if it's been taken down, where the save left it (AlienQuad.loadState), or at the beam's foot.
    if (this.has('quadReturned') && this.alienQuad?.stored && this.beamAt) this.alienQuad.place(this.beamAt.x + 4.5, this.beamAt.z + 1, 0);
  }

  resetGrey(g) {
    if (g.home) Object.assign(g.post, g.home); // (the guard's flits move its post)
    g.home = { ...g.post };
    const mech = g.role === 'mechanic';
    Object.assign(g, { x: g.post.x, y: g.post.y, z: g.post.z, facing: g.post.facing, t: 0, side: 1, off: 0, ax: 1, az: 0, suspicion: 0, leg: 0, alive: true, health: mech ? this.sc.greys.mechanic.health : this.sc.greys.health, seeT: 0, sees: false });
    g.state = this.alerts?.has(g.zone) && !mech && g.role !== 'lounger' ? 'post' : 'busy';
    g.look.state = 'idle';
    g.look.timer = 0;
    // A target while the ship's loaded (Aaron, Nov 26: "I can't actually kill the aliens": onEnter's reset, which
    // runs after load, used to switch every grey off here, so rounds and blows went straight through them).
    g.target.targetable = Boolean(this.model);
    if (this.model && this.beamAt) {
      const w = this.toWorld(g.x, g.z);
      Object.assign(g.target, { x: w.x, y: this.floorY + g.y, z: w.z });
    }
  }

  // ---- the interior ---------------------------------------------------------------------------

  // A room platform with the tower in it (Player.updateTower walks it; the torch's glare reads it).
  platformAt(floorY) {
    const b = TOWER.bounds;
    return {
      room: ID,
      tower: TOWER,
      x: this.beamAt.x,
      z: this.beamAt.z,
      y: floorY,
      hx: Math.max(-b.x0, b.x1),
      hz: Math.max(-b.z0, b.z1),
      rx: 1,
      rz: 0,
      fx: 0,
      fz: 1,
      roofY: b.y1,
      blocks: [],
      physics: this.sc.physics,
      physicsAt: (p) => this.physicsAt(p),
    };
  }

  // The hook for gravity by zone (config.mothership.gravityZones: nothing in it yet).
  physicsAt(p) {
    const zones = this.sc.gravityZones;
    if (!zones || !Object.keys(zones).length) return this.sc.physics;
    const z = zoneAt({ x: p.x - this.beamAt.x, y: p.y - this.floorY, z: p.z - this.beamAt.z });
    return zones[z] ? { ...this.sc.physics, ...zones[z] } : this.sc.physics;
  }

  load(scene, floorY) {
    this.floorY = floorY;
    this.model = buildMothership(this.sc.look, SHIP);
    this.model.group.position.set(this.beamAt.x, floorY, this.beamAt.z);
    this.model.setCore(!this.has('shipCoreTaken'));
    this.model.setReactor(this.has('shipCoreTaken') ? 0.25 : 1);
    for (const [id, flag] of Object.entries(LOOT_FLAGS)) if (this.has(flag)) this.model.setLooted(id);
    this.model.setPad(!this.has('shipCoreTaken'));
    this.guard.load(scene);
    this.setGate(!this.has('shieldTaken'));
    scene.add(this.model.group);
    this.renderer = new AlienRenderer({ ...this.cfg.aliens.grey, albedo: this.sc.greyAlbedo ?? this.cfg.aliens.grey.albedo }); // (paler aboard: the ship's light is dim and blue)
    this.renderer.init(scene, this.greys.length);
    this.elite.load(scene);
    // Earl's quad on its lift: the alien quad's own model, standing still until he rides it.
    this.setLift(this.has('quadReturned') ? LIFT_DOWN : LIFT_UP);
    if (!this.has('quadReturned')) {
      this.quadShow = buildAlienQuad(this.cfg.alienQuad);
      const at = this.toWorld(SHIP_PLACES.quad.x, SHIP_PLACES.quad.z);
      this.quadShow.root.position.set(at.x, floorY + TOP + LIFT_UP, at.z);
      this.quadShow.root.rotation.y = -Math.PI / 2;
      // Dec 1 (Aaron: aboard it looked as if it had lost its colours): its own underglow, as outdoors (the green pool
      // under it, the light up its sides), in place of the cyan cast every material had (that washed it one flat
      // teal). Its neon pulses as outdoors too (ShipRide.glow).
      const u = this.cfg.alienQuad.underglow;
      this.quadGlow = new THREE.PointLight(u.color, u.intensity * 0.4, u.distance, 2);
      this.quadGlow.castShadow = false;
      this.quadGlow.position.set(0, 0.25, 0);
      this.quadShow.root.add(this.quadGlow);
      scene.add(this.quadShow.root);
    }
    for (const g of this.greys) g.target.targetable = g.alive;
    this.applyAlerts();
    // The second pass: a junction box or a torn cable shorting: its crackle, if he's near enough to hear it.
    this.model.onSpark = (p) => {
      const t = this.tom();
      if (Math.hypot(p.x - t.x, p.y - t.y, p.z - t.z) < this.sc.sparkHear) this.sfx?.play('shipSpark', this.toWorld(p.x, p.z));
    };
    return {
      update: () => {},
      dispose: () => {
        this.ride.eject();
        this.guard.dispose();
        this.model?.dispose();
        this.model = null;
        this.renderer?.dispose();
        this.renderer = null;
        this.elite.unload();
        this.quadShow?.dispose();
        this.quadShow = null;
        this.quadGlow?.dispose();
        this.quadGlow = null;
        this.hallK = 0;
        for (const g of this.greys) g.target.targetable = false;
      },
    };
  }

  // The lift's top, metres over the workshop's floor (solid and drawn).
  setLift(h) {
    this.liftAt = h;
    SHIP.lift.y1 = TOP + h;
    this.model?.setLift(h);
    if (this.quadShow && !this.ride?.riding) this.quadShow.root.position.y = this.floorY + TOP + h;
  }

  // The elite's down (encounters/shipElite.js): Tom's quad comes down to him on its lift.
  updateLift(dt) {
    if (!this.lifting || this.ride.riding) return;
    this.lifting = Math.max(0, this.lifting - dt);
    const k = 1 - this.lifting / this.sc.ride.lowerSeconds;
    this.setLift(LIFT_UP + (LIFT_DOWN - LIFT_UP) * (k * k * (3 - 2 * k)));
  }

  // The fields over the ways up from deck 1.
  setGate(shut) {
    for (const s of SHIP.gate) s.off = !shut;
    this.model?.setGate(shut);
  }

  onEnter() {
    this.set('shipEntered');
    this.quad?.setGone?.(true);
    this.hold1 = this.clock ? { phase: this.clock.phase } : null;
    // Back aboard: the alarms have settled, the greys are at their posts.
    this.alerts = new Set(['deck2']);
    this.alarmed = this.has('shipCoreTaken');
    if (this.alarmed) for (const z of SHIP.zones) this.alerts.add(z.id);
    for (const g of this.greys) this.resetGrey(g);
    this.guard.reset();
    this.applyAlerts();
    if (this.sfx) this.sfx.muffled = 1;
    this.bus.emit('ship:entered');
    if (!this.dialogue?.heard?.has('ship.up.wyatt')) this.dialogue?.play('ship.up.wyatt');
  }

  onLeave() {
    this.ride.eject();
    this.resume = null;
    this.bus.emit('ship:left');
  }

  // ---- up the beam (Part Two) -------------------------------------------------------------------

  // The way up is open.
  get beamOpen() {
    return this.has(this.sc.needs) && !this.has('quadReturned');
  }

  // He's in the light: up they go, the quad first, out of his hands.
  startRise() {
    if (this.rise || this.inside || !this.ready) return false;
    const p = this.player;
    const q = this.quad;
    const mine = Boolean(q && p.riding === q);
    if (mine) {
      q.eject();
      p.riding = null;
    } else p.riding?.dismount?.();
    const near = q && !q.gone && (mine || Math.hypot(q.x - this.beamAt.x, q.z - this.beamAt.z) < this.sc.rise.quadWithin);
    this.rise = { t: 0, x: p.position.x, z: p.position.z, y: p.position.y, quad: near ? q : null, quadY: near ? q.mesh.position.y : 0 };
    this.sfx?.play('zap');
    if (!this.cutscenes?.play('ship.up', { onDone: () => this.riseTop() })) this.riseTop();
    return true;
  }

  // Where he's looking: the quad going up over him (or just up).
  riseAt() {
    const m = this.rise?.quad?.mesh;
    if (m) return { x: m.position.x, y: m.position.y + 0.5, z: m.position.z };
    return { x: this.beamAt.x, y: this.world.ground.heightAt(this.beamAt.x, this.beamAt.z) + 30, z: this.beamAt.z };
  }

  updateRise(dt) {
    const r = this.rise;
    const c = this.sc.rise;
    r.t += dt;
    const k = Math.min(1, r.t / c.seconds);
    const p = this.player;
    p.position.x = r.x + (this.beamAt.x - r.x) * k * 0.6;
    p.position.z = r.z + (this.beamAt.z - r.z) * k * 0.6;
    p.position.y = r.y + c.height * k * k;
    p.verticalSpeed = 0;
    p.velocity.x = 0;
    p.velocity.z = 0;
    p.onGround = false;
    if (!r.quad) return;
    const q = r.quad;
    const kq = Math.min(1, r.t / (c.seconds * 0.8));
    q.mesh.position.y = r.quadY + c.quadHeight * kq * kq;
    q.mesh.rotation.z = Math.sin(r.t * 1.3) * 0.12 * k;
    q.mesh.rotation.x = -0.18 * k;
  }

  // The top of it: aboard.
  riseTop() {
    if (!this.rise) return;
    if (this.rise.quad) {
      this.rise.quad.mesh.rotation.z = 0;
      this.rise.quad.mesh.rotation.x = 0;
    }
    this.rise = null;
    this.enter();
  }

  // ---- saving aboard ------------------------------------------------------------------------------

  // at: 'band' (deck 1, the band just taken), 'core' (the core's still in its socket). A save now, with Tom at the
  // beam's foot for the world outside; loaded, it goes back up to there.
  checkpoint(at) {
    this.resume = at;
    this.bus.emit('checkpoint:here', { label: 'the ship', x: this.beamAt.x + 2.4, z: this.beamAt.z, yaw: 0 });
  }

  saveState() {
    return this.inside && this.resume ? { at: this.resume } : null;
  }

  loadState(d) {
    this.resumeAt = d?.at ?? null;
  }

  // A run picked up aboard (after everything's been put back).
  comeBack() {
    const at = this.resumeAt;
    this.resumeAt = null;
    if (!at || !this.ready || this.inside) return;
    if (!this.enter()) return;
    this.resume = at;
    // The guard he took the band off is where he left it: dead.
    const g = this.guard.g;
    if (g) {
      Object.assign(g, { alive: false, state: 'dead' });
      Object.assign(g.look, { state: 'dying', timer: 60 });
      g.target.targetable = false;
    }
    const to = at === 'core' ? SHIP_PLACES.core : { ...deckSpot(-0.1 * Math.PI, 0, this.sc.guard.radius), y: LEVELS[1] };
    const w = this.toWorld(to.x, to.z);
    this.player.position.set(w.x, this.floorY + to.y + 0.1, w.z);
    this.player.verticalSpeed = 0;
  }

  // The guard's wristband (encounters/shipGuard.js): on his wrist, and the way up opens.
  takeBand() {
    if (this.has('shieldTaken')) return;
    this.guard.drop(null);
    this.set('shieldTaken');
    this.combat?.alienShield?.take?.(this.sc.guard.charge);
    this.sfx?.play('boostReady');
    this.setGate(false);
    this.checkpoint('band');
    this.teach();
    this.bus.emit('ship:band', {});
  }

  // One picture of its button, till he's put it up; one of the stick with it, till he's flitted.
  teach() {
    const b = this.combat?.alienShield;
    if (!b || !this.hint) return;
    let up = false;
    let flown = false;
    const offs = [this.bus.on('shield:up', () => (up = true)), this.bus.on('player:flit', () => (flown = up = true))];
    this.hint('LB', 'Q', () => up);
    this.teaching = { next: () => up, then: () => this.hint('Left stick forward + LB', 'W + Q', () => flown), end: () => offs.forEach((off) => off?.()), flown: () => flown };
  }

  updateTeach() {
    const t = this.teaching;
    if (!t) return;
    if (t.then && t.next()) {
      t.then();
      t.then = null;
    }
    if (t.flown()) {
      t.end();
      this.teaching = null;
    }
  }

  enter() {
    if (!this.ready || this.inside) return false;
    this.player.riding?.dismount?.();
    this.sfx?.play('zap');
    return this.interiors.enter(ID);
  }

  leave() {
    this.ride.eject();
    if (this.inside) this.interiors.leave();
  }

  // ---- alerts ---------------------------------------------------------------------------------

  alertZone(zone, why = '') {
    if (!zone || this.alerts.has(zone)) return;
    this.alerts.add(zone);
    for (const g of this.greys) if (g.zone === zone) this.alertGrey(g);
    this.applyAlerts();
    this.sfx?.play('shipAlarm');
    this.bus.emit('ship:alarm', { zone, why });
  }

  alertAll(why) {
    this.alarmed = true;
    for (const z of SHIP.zones) this.alertZone(z.id, why);
  }

  alertGrey(g) {
    if (!g.alive || g.state !== 'busy') return;
    if (g.role === 'mechanic') {
      g.state = 'flee';
      g.leg = 0;
      g.way = this.fleeWay(g);
      return;
    }
    if (g.role === 'lounger') {
      g.state = 'rise';
      g.t = 0.8;
      return;
    }
    g.state = 'post';
    g.t = 0;
  }

  fleeWay(g) {
    const k = this.greys.filter((x) => x.role === 'mechanic').indexOf(g);
    return [...(SHIP_PLACES.fleeFrom[k] ?? []), SHIP_PLACES.panelStand];
  }

  applyAlerts() {
    if (!this.model) return;
    for (const z of SHIP.zones) this.model.setZoneAlert(z.id, this.alerts.has(z.id));
  }

  // A shot (any gun): every grey within earshot, and the zone he's in.
  heardShot() {
    if (!this.inside || !this.model) return;
    const tom = this.tom();
    const hear = this.sc.greys.hear;
    for (const g of this.greys) if (g.alive && Math.hypot(g.x - tom.x, g.y - tom.y, g.z - tom.z) < hear) this.alertZone(g.zone, 'shot');
    this.alertZone(zoneAt(tom), 'shot');
  }

  // ---- each frame ---------------------------------------------------------------------------

  update(dt, input, playing, canInteract) {
    if (!this.ready || this.demo?.active) return;
    if (input) this.device = input.activeDevice;
    const beam = this.site?.model?.beam;
    if (beam) beam.visible = !this.has('quadReturned');
    if (this.resumeAt) this.comeBack();
    this.updateTeach();
    if (this.rise) {
      this.updateRise(dt);
      return;
    }
    if (this.inside) this.holdClock();
    else if (playing && this.quad && this.player.riding === this.quad && this.beamOpen && Math.hypot(this.player.position.x - this.beamAt.x, this.player.position.z - this.beamAt.z) < this.sc.rise.within) {
      this.startRise();
      return;
    }
    if (this.inside && this.model) {
      if (playing) {
        this.updateGreys(dt);
        this.guard.update(dt, this.tom());
        this.updateLift(dt);
      }
      this.elite.update(dt, playing);
      if (!this.inside || !this.model) return;
      this.model.update(dt, this.player.camera);
      this.renderer.update(this.greys.map((g) => g.look), dt);
      this.updateHallView(dt);
      // Off the runway's track on foot (it's no place to walk): back at the hangar's end.
      if (!this.ride.riding) {
        const t = this.tom();
        if (t.y < RUNWAY.fallBelow + 2 && zoneAt(t) === 'runway') {
          const w = this.toWorld(SHIP_PLACES.hangar.x, SHIP_PLACES.hangar.z);
          this.player.position.set(w.x, this.floorY + SHIP_PLACES.hangar.y + 0.2, w.z);
          this.player.onGround = false;
          this.player.verticalSpeed = 0;
        }
      }
    }
    const best = canInteract && input && playing && !this.ride.riding ? this.pick(input.activeDevice === 'gamepad' ? 'X' : 'E') : null;
    const key = best?.act ? best.key : null;
    const done = this.hold.update(dt, key, Boolean(input?.isDown('interact')) && Boolean(best), best?.seconds ?? 1);
    if (done && best?.act) best.act();
    this.hud.prompt = best ? (this.hold.active && best.busy ? best.busy : best.prompt) : '';
    this.hud.progress = this.hold.key !== null ? this.hold.progress : 0;
  }

  // Dec 1 (Aaron: the hall's far walls were open night sky): in the hangar and the runway's hall, or on the quad, the
  // camera sees across the whole hall and the fog stretches with it (the interior's `far` and `light` read hallK).
  updateHallView(dt) {
    const hv = this.sc.hallView;
    const z = zoneAt(this.tom());
    const want = this.ride.riding || z === 'runway' || z === 'hangar' ? 1 : 0;
    const k = this.hallK + Math.sign(want - this.hallK) * Math.min(Math.abs(want - this.hallK), dt / hv.ease);
    this.hallK = k < 0.001 ? 0 : k;
    const e = this.hallK * this.hallK * (3 - 2 * this.hallK);
    const L = this.sc.light;
    this.hallLight.fogNear = L.fogNear + (hv.fogNear - L.fogNear) * e;
    this.hallLight.fogFar = L.fogFar + (hv.fogFar - L.fogFar) * e;
  }

  // No night falls while he's up here (he comes down at dusk): the clock waits at the end of what it's on.
  holdClock() {
    const c = this.clock;
    if (!c) return;
    const last = c.currentPhase.seconds - 2;
    if (c.phaseElapsed > last) c.phaseElapsed = last;
  }

  updateGreys(dt) {
    const a = this.sc.greys;
    const tom = this.tom();
    const tomEye = { x: tom.x, y: tom.eye, z: tom.z };
    const fy = this.floorY;
    for (const g of this.greys) {
      const k = g.look;
      k.timer += dt;
      k.flash = Math.max(0, k.flash - dt);
      if (g.alive) {
        const dist = Math.hypot(tom.x - g.x, tom.y - g.y, tom.z - g.z);
        // Its line to him, checked every 0.2 s, and only when he's near enough to matter.
        g.seeT -= dt;
        if (g.seeT <= 0) {
          g.seeT = 0.2 + (g.i % 5) * 0.01;
          g.sees = dist < a.see * 1.4 && TOWER.clear({ x: g.x, y: g.y + EYE, z: g.z }, tomEye);
        }
        this.stepGrey(g, tom, dt, dist);
        k.far = dist > this.sc.greyFar; // far off: its pose refreshes less often (render/AlienRenderer.js)
      }
      const w = this.toWorld(g.x, g.z);
      k.x = w.x;
      k.y = fy + g.y;
      k.z = w.z;
      g.target.x = w.x;
      g.target.y = fy + g.y;
      g.target.z = w.z;
    }
  }

  stepGrey(g, tom, dt, dist) {
    const a = this.sc.greys;
    const k = g.look;
    switch (g.state) {
      case 'busy': {
        const n = a.notice[g.role] ?? a.notice.worker;
        k.state = g.role === 'worker' || g.role === 'mechanic' ? 'work' : g.role === 'lounger' ? 'sit' : 'idle';
        k.facing = g.facing;
        if (dist < Math.max(n.range, a.touch) + 1 && noticeStep(g, tom, dt, n, a.touch, g.sees)) {
          this.alertZone(g.zone, 'seen');
          this.alertGrey(g);
        }
        break;
      }
      case 'rise': // up off its sofa, a step clear of it
        g.post.x += Math.sin(g.facing) * (Math.min(dt, g.t) / 0.8) * 0.65;
        g.post.z += Math.cos(g.facing) * (Math.min(dt, g.t) / 0.8) * 0.65;
        g.x = g.post.x;
        g.z = g.post.z;
        g.t -= dt;
        k.state = 'rise';
        k.facing = Math.atan2(tom.x - g.x, tom.z - g.z);
        if (g.t <= 0) {
          g.state = 'post';
          g.t = 0;
        }
        break;
      case 'flee': {
        k.state = 'run';
        k.walked += dt * 2.4;
        const there = runStep(g, g.way, dt, a.mechanic.runSpeed);
        k.facing = g.facing;
        if (there) {
          g.state = 'panel';
          g.t = a.mechanic.panelSeconds;
        }
        break;
      }
      case 'panel':
        k.state = 'work';
        k.facing = 0; // at the wall
        g.t -= dt;
        if (g.t <= 0) {
          g.state = 'cower';
          if (!this.alarmed) {
            this.alertAll('panel');
          }
        }
        break;
      case 'cower':
        k.state = 'flinch';
        k.facing = Math.atan2(tom.x - g.x, tom.z - g.z);
        break;
      default: {
        // Part Two: the one with the band has more to it.
        if (g === this.guard.g && this.guard.armed && this.guard.step(dt, tom, dist, k)) break;
        // Alert: aim, fire, sidestep.
        const before = g.off ?? 0;
        const { fired, d } = greyStep(g, tom, dt, a, g.sees);
        if (g.state === 'step' && g.off !== before) {
          // Keep it on its own floor and out of the walls.
          const nx = g.post.x + g.ax * g.off;
          const nz = g.post.z + g.az * g.off;
          const floor = TOWER.floorAt(nx, nz, g.post.y + 0.3);
          const p = { x: nx, z: nz };
          TOWER.confine(p, 0.3, g.post.y, 1.4);
          if (Math.abs(floor - g.post.y) < 0.25 && Math.hypot(p.x - nx, p.z - nz) < 0.05) {
            g.x = nx;
            g.z = nz;
          } else g.off = before;
        }
        k.facing = Math.atan2(tom.x - g.x, tom.z - g.z);
        g.facing = k.facing;
        if (fired) {
          k.state = 'fire';
          k.timer = 0;
          this.sfx?.play('greyShot', this.toWorld(g.x, g.z));
          if (d < a.range && this.rng() < a.hitChance) this.combat.hurtPlayer(a.damage, 1);
          else this.sfx?.play('ricochet', this.player.position);
        } else if (g.state === 'aim') k.state = 'aim';
        else if (g.state === 'step') {
          k.state = 'walk';
          k.walked += dt * 1.5;
        } else if (g.state === 'post') k.state = 'idle';
      }
    }
  }

  hitGrey(g, amount, weapon = null) {
    if (!this.inside || !g.alive) return false;
    g.health -= g === this.guard.g ? this.guard.hit(amount, weapon) : amount;
    g.look.flash = this.cfg.aliens.grey.hitFlashSeconds;
    this.alertZone(g.zone, 'hit');
    this.alertGrey(g);
    if (g.state === 'post') {
      g.state = 'aim';
      g.t = this.sc.greys.aim;
    }
    if (g.health > 0) return false;
    g.alive = false;
    g.state = 'dead';
    g.look.state = 'dying';
    g.look.timer = 0;
    g.target.targetable = false;
    const at = this.toWorld(g.x, g.z);
    if (g === this.guard.g && this.guard.armed) this.guard.died();
    else this.bus.emit('alien:killed', { x: at.x, y: this.floorY + g.y, z: at.z, kind: g.role === 'mechanic' ? 'mechanic' : 'grey' });
    if (g.role !== 'mechanic') {
      const n = this.sc.greys.shells;
      if (!this.combat.weapons.addAmmo('alienShells', n)) this.combat.inventory?.addAmmo?.('alienShells', n);
      this.combat?.hud?.pickup?.(`${n} alien shells`);
    }
    this.sfx?.play('mothDie', this.toWorld(g.x, g.z));
    return true;
  }

  // ---- hold X ---------------------------------------------------------------------------------

  pick(X) {
    const r = this.sc.interactRange;
    if (this.inside) {
      const t = this.tom();
      const near = (q, within) => Math.hypot(t.x - q.x, t.z - q.z) < within && Math.abs(t.y - q.y) < 1.6;
      if (!this.has('shipCoreTaken') && near(SHIP_PLACES.core, r + 0.6)) return { key: 'core', prompt: `Hold ${X}: pull the core out of the reactor`, busy: 'Pulling it free…', seconds: 2, act: () => this.takeCore() };
      const quadAt = { x: SHIP_PLACES.quad.x, y: TOP, z: SHIP_PLACES.quad.z };
      if (!this.has('quadReturned') && near(quadAt, 2.9) && !this.elite.blocking) {
        if (!this.has('shipCoreTaken')) return { key: 'quad-info', prompt: 'Clamped to its lift', act: null };
        return { key: 'quad', prompt: `Hold ${X}: ride it out`, seconds: 1.2, act: () => this.ride.start() };
      }
      for (const c of SHIP.curios) if (near({ ...c.at, y: TOP }, this.sc.curioRange)) return { key: c.id, prompt: `Hold ${X}: look at it`, seconds: 0.4, act: () => this.lookAt(c) };
      for (const l of SHIP.loot) if (!this.has(LOOT_FLAGS[l.id]) && near(l.at, r)) return { key: `loot-${l.id}`, prompt: `Hold ${X}: open it`, seconds: 0.8, act: () => this.takeLoot(l) };
      if (!this.has('shipCoreTaken') && near(SHIP_PLACES.pad, r)) return { key: 'down', prompt: `Hold ${X}: step onto the pad (down)`, seconds: 0.8, act: () => this.leave() };
      return null;
    }
    if (this.player.riding) return null;
    const p = this.player.position;
    if (this.beamOpen && Math.hypot(p.x - this.beamAt.x, p.z - this.beamAt.z) < this.sc.beamRange) return { key: 'up', prompt: `Hold ${X}: step into the light`, seconds: 1.0, act: () => this.startRise() };
    return null;
  }

  takeCore() {
    this.checkpoint('core'); // (first: a retry finds it still in its socket)
    this.set('shipCoreTaken');
    this.model?.setPad(false);
    this.model?.setCore(false);
    this.model?.setReactor(0.25);
    this.sfx?.play('pickup');
    this.dialogue?.play('ship.core.ellen');
    this.alertAll('core');
    this.elite.wake();
    this.bus.emit('ship:core');
  }

  takeLoot(l) {
    this.set(LOOT_FLAGS[l.id]);
    this.model?.setLooted(l.id);
    const inv = this.combat?.inventory;
    let kept = true;
    if (l.kits) kept = (inv?.addKits?.('alienMed', l.kits) ?? 0) > 0;
    if (!kept) this.station?.state?.stashKits?.('alienMed', l.kits);
    if (l.shells && !this.combat.weapons.addAmmo('alienShells', l.shells)) inv?.addAmmo?.('alienShells', l.shells);
    if (l.energy) this.combat?.armour?.add?.('energy', l.energy);
    this.sfx?.play('pickup');
    const parts = [];
    if (l.energy) parts.push(`an alien shield (energy armour +${l.energy})`);
    if (l.kits) parts.push(`${l.kits === 1 ? 'an alien med kit' : `${l.kits} alien med kits`}${kept ? '' : ' (sent home: your healing is full)'}`);
    if (l.shells) parts.push(`${l.shells} alien shells`);
    this.combat?.hud?.pickup?.(`In the locker: ${parts.join(', ')}`);
  }

  lookAt(c) {
    if (!this.card?.show(c.id, { ok: () => {} }, this.device)) this.combat?.hud?.pickup?.(c.id);
  }

  // Down the beam on it: back on the ground at the crash site, on the alien quad.
  takeQuad() {
    this.ride.eject();
    this.set('quadReturned');
    this.leave();
    this.skipToPhase?.('dusk'); // (its checkpoint has him down here, on the quad he left with)
    const b = this.beamAt;
    this.alienQuad?.place?.(b.x + 4.5, b.z + 1, 0);
    this.alienQuad?.mount?.();
    this.sfx?.play('zap');
    this.dialogue?.play('ship.quad.wyatt');
    this.bus.emit('ship:quad');
  }

  // ---- debug ----------------------------------------------------------------------------------

  addDebugItems(menu) {
    const cat = menu.category(DEBUG.story);
    cat.addItem(() => `The mothership: go up (${this.inside ? 'aboard' : this.has('shipCoreTaken') ? 'core taken' : 'not yet'})`, () => {
      this.set(this.sc.needs);
      this.enter();
    });
    const spots = {
      'deck 1': { x: 12.5, y: LEVELS[1], z: 1.5 },
      'deck 2': { x: -12.5, y: LEVELS[2], z: -1.5 },
      'deck 3': { x: 0, y: LEVELS[3], z: 12.5 },
      'the lounge': SHIP_PLACES.lounge,
      'the top (the core)': SHIP_PLACES.core,
      'the workshop': SHIP_PLACES.workshop,
      'the hangar': SHIP_PLACES.hangar,
    };
    for (const [name, at] of Object.entries(spots)) {
      cat.addItem(`The mothership: put me on ${name}`, () => {
        this.set(this.sc.needs);
        if (!this.inside) this.enter();
        if (!this.inside) return;
        const w = this.toWorld(at.x, at.z);
        this.player.position.set(w.x, this.floorY + at.y + 0.2, w.z);
        this.player.onGround = false;
        this.player.verticalSpeed = 0;
      });
    }
    // The runway (Nov 26: for Aaron's play-tests): on the quad at any checkpoint, the core taken.
    RUNWAY.checkpoints.forEach((c, i) => cat.addItem(`The mothership: ride the runway from ${c.name}`, () => this.debugRide(i)));
    this.elite.addDebugItems(cat);
    cat.addItem('The mothership: kill the greys aboard', () => this.greys.forEach((g) => this.hitGrey(g, 1e6)));
    cat.addItem('The mothership: start it again (flags cleared)', () => {
      this.leave();
      for (const f of [...SHIP_FLAGS, ...Object.values(LOOT_FLAGS)]) this.progress?.setFlag(f, false);
      this.reset();
    });
  }

  // On the quad at a runway checkpoint (debug): aboard, the core taken, the quad back on its lift.
  debugRide(i) {
    this.set(this.sc.needs);
    this.set('shieldTaken');
    if (!this.combat.alienShield?.has) this.combat.alienShield?.take?.(this.sc.guard.charge);
    this.set('shipCoreTaken');
    this.progress?.setFlag('quadReturned', false);
    this.ride.eject();
    if (this.inside) this.leave();
    this.enter();
    if (!this.inside) return;
    this.model?.setCore(false);
    this.model?.setReactor(0.25);
    this.ride.start(i);
  }

  overlayLine() {
    if (!this.inside) return `ship -${this.has('shipCoreTaken') ? ' core' : ''}`;
    const t = this.tom();
    const r = this.ride.riding && this.ride.q ? ` ride ${this.ride.q.speed.toFixed(1)}m/s boost ${(this.ride.q.meter * 100).toFixed(0)}% cp ${RUNWAY.checkpoints[this.ride.cp]?.name} falls ${this.ride.falls}` : '';
    return `ship ${zoneAt(t) ?? '?'} y ${t.y.toFixed(1)}${r} greys ${this.greys.filter((g) => g.alive).length} alert ${[...this.alerts].join(',')}${this.has('shipCoreTaken') ? ' core' : ''}${this.elite.overlayLine()}`;
  }

  dispose() {
    this.leave();
    this.elite.dispose();
    this.unsub?.forEach((u) => u?.());
  }
}
