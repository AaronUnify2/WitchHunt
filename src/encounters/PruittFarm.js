// The Pruitt farm (Round 2; Aaron's play-test of Nov 13: "A, with sigil elements"). The old storm
// shelter clearing east of home is Earl and Marcy's farmhouse now, and Day 3's road into the army's
// outpost runs through it.
//
//  1. The call (farmCall). Nov 25 (Aaron): no shut gate, no sleep and no fade. Day 3 goes to the caved-in
//     tunnel and the Pile (encounters/Tunnel.js); once that's done, late in the afternoon, the Pruitts'
//     generator is heard across the valley and Ellen sends Tom to check on Marcy. The clock holds short of
//     dusk until he reaches the farm, so dusk falls there, with the moths, and night on the way to the outpost.
//  2. The farm (farmVisited): the porch light is on, off Earl's generator, and giant moths are thick on
//     the wall round it. Walk up and they come for him; shoot one from far off and most scatter and a
//     few come; or go round the side and shut the generator down: with no light they leave (unless
//     Tom's torch is on: then it's him they come to). Dead or gone: farmMothsDone.
//  3. The Mothman, briefly (mothmanGlimpsed): something huge in the dead oak across the yard, watching;
//     it throws its wings wide, screams and is gone. Those were its young.
//  4. The house: Marcy's journal on the kitchen table (she believed him; the family loved him), Earl's
//     shotgun on its pegs (farmShotgun, Nov 24: its own flag; it used to be the campsite's), the pantry and the sideboard, and
//     things that only say something: the children's drawings, the beds (Nov 24: the photographs, Earl's map and the
//     door frame cut, Aaron: too many; Dec 25: the mailbox too).
//     Dec 25 (Aaron's documentary; docs/MEDIA_PLAN.md): Earl's armchair faces an old set and a video recorder, run off a
//     car battery, so the generator's nothing to it. A tape's paused on it, something tall between two trees; on its box, in
//     his capitals, THEY CUT THE GOOD PART. The watch button plays it (bigfoot.tape; the stereo's switched off first).
//     Watched (earlTapeSeen), there's snow on it, and once he's been gone from the farm the battery's flat.
//  5. The family plot, down the track: what the witch buried there on Night 2 is still in the ground,
//     and more moths come to its glow as Tom reaches it. Dug up (the director's own dig), the way on
//     is the tear in the army's fence.
//
// The frame (PruittFarm.frame): walking in from home, x to the right, z ahead. Saved: story flags
// (farmCall, farmVisited, farmMothsDone, mothmanGlimpsed, marcyJournal, farmShotgun, plotMoths) and
// what's been looked at and searched, the generator's state. Off in Demo mode.
//
// Events: 'farm:call', 'farm:arrived', 'farm:moths' { killed, fled }, 'farm:mothman', 'farm:journal', 'farm:shotgun'.

import { SearchLids, lidPlace, nearLids } from '../render/SearchLids.js';
import * as THREE from 'three';
import farmData from '../data/pruittFarm.json';
import { clearingFrame, frameToWorld, frameAnchor } from '../world/clearingFrame.js';
import { toWorld } from '../world/CrashSite.js';
import { buildPruittFarm, FARM } from '../render/pruittFarmModel.js';
import { segmentCollider } from '../world/collision.js';
import { windowLight } from '../render/rooms.js';
import { daylightLevel } from '../ai/detection.js';
import { buildScarecrow, outOfView } from '../render/scarecrowModel.js';
import { weatherFor } from '../render/propKit.js';
import { HoldAction } from '../player/HoldAction.js';
import { OldSet } from './OldSet.js';
import { FILES as TAPE_FILES } from '../render/bigfootFilm.js';
import { DEBUG } from '../debug/DebugMenu.js';

const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();

// The scarecrow's neck: the turn from its body's yaw toward `want` (both world yaws), the short way, held to
// within maxYaw. Pure.
export function scarecrowTurn(want, bodyYaw, maxYaw) {
  let d = (want - bodyYaw) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return Math.max(-maxYaw, Math.min(maxYaw, d));
}

export const FARM_FLAGS = ['farmCall', 'farmVisited', 'farmMothsDone', 'mothmanGlimpsed', 'marcyJournal', 'farmShotgun', 'plotMoths'];
const GROUP = 'porch';

// ---- the pure parts (tested) ----------------------------------------------------------------

// Can Tom see the dead oak's top from l ({ x, z } in the farm's frame)? Not from inside the house or under
// its porch, and not with the house between them (Aaron, Nov 14: the glimpse waits for a clear view).
export function oakInSight(l, pad = 0.4) {
  const H = FARM.house;
  const x0 = H.x0 - pad;
  const x1 = H.x1 + pad;
  const z0 = FARM.porch.z0 - pad; // (the porch's roof hides it too)
  const z1 = H.z1 + pad;
  if (l.x > x0 && l.x < x1 && l.z > z0 && l.z < z1) return false;
  // The sight line against that box (a slab test).
  const dx = FARM.oak.x - l.x;
  const dz = FARM.oak.z - l.z;
  let t0 = 0;
  let t1 = 1;
  for (const [p, d, lo, hi] of [[l.x, dx, x0, x1], [l.z, dz, z0, z1]]) {
    if (Math.abs(d) < 1e-9) {
      if (p <= lo || p >= hi) return true;
      continue;
    }
    const a = (lo - p) / d;
    const b = (hi - p) / d;
    t0 = Math.max(t0, Math.min(a, b));
    t1 = Math.min(t1, Math.max(a, b));
  }
  return t0 >= t1;
}

// What the porch's moths do when something changes (pure). light: the porch light is on; torch: Tom's is;
// near: he's within wakeAt of the porch; shot: one of them was hit; far: he's beyond scatterBeyond.
// Returns null (they hang on), 'attack' (all come), 'scatter' (most flee, a few come) or 'leave' (all go).
export function porchMoths({ light, torch, near, shot, far }) {
  if (!light) return torch ? 'attack' : 'leave';
  if (shot) return far ? 'scatter' : 'attack';
  if (near) return 'attack';
  return null;
}

// Where the day's clock should stand once the family have talked at the gate (pure): `dayLeft` seconds
// short of dusk, never earlier than it is now.
// Nov 25: is it late in the day (dayLeft seconds or less before dusk), or past it?
export function lateInDay(clock, dayLeft) {
  if (!clock) return true;
  if (clock.phase === 'dawn') return false;
  if (clock.phase !== 'day') return true;
  return clock.phaseElapsed >= clock.currentPhase.seconds - dayLeft;
}

// (Round 2 to Nov 25: the fade that skipped Day 3 to late afternoon.)
export function afternoonAt(elapsed, daySeconds, dayLeft) {
  return Math.max(elapsed, daySeconds - dayLeft);
}

export class PruittFarm {
  constructor(cfg, bus, data = farmData) {
    this.cfg = cfg;
    this.fc = cfg.pruittFarm;
    this.bus = bus;
    this.data = data;
  }

  static frame(map) {
    return clearingFrame(map, 'pruittFarm', 'home');
  }

  // ctx: { world, player, combat, colliders, progress, dialogue, subtitles, cutscenes, clock, moths, flyer,
  // flashlight, lore, paper, card, gates, director, vehicles, demo, notify, skipToPhase, watch }.
  init(scene, ctx) {
    Object.assign(this, ctx);
    this.ground = ctx.world.ground;
    this.frame = PruittFarm.frame(ctx.world.map);
    this.hud = { prompt: '', progress: 0 };
    this.hold = new HoldAction(this.cfg.station.hold.releaseDrain);
    this.hold.init();
    this.spots = {};
    if (!this.frame) return;
    const f = this.frame;
    this.place = { x: f.x, z: f.z, yaw: f.yaw };
    this.y = this.ground.heightAt(f.x, f.z);
    if (scene) {
      this.model = buildPruittFarm(this.fc, { weather: weatherFor(this.cfg.props.weather, this.fc.look.weather) });
      this.model.group.position.set(f.x, this.y, f.z);
      this.model.group.rotation.y = f.yaw;
      if (scene?.add) {
        this.lids = new SearchLids();
        this.lids.init(scene, this.data.searches, lidPlace(f, () => this.y));
      }
      // Nov 24 (Aaron: the creepiest scarecrow possible, in the kitchen garden): render/scarecrowModel.js.
      const sc = this.fc.scarecrow;
      if (sc) {
        this.scarecrow = buildScarecrow(sc, { weather: weatherFor(this.cfg.props.weather, this.fc.look.weather) });
        this.scarecrow.group.position.set(sc.at[0], 0, sc.at[1]);
        this.scarecrow.group.rotation.y = sc.yaw ?? 0;
        this.model.group.add(this.scarecrow.group);
      }
      this.model.group.updateMatrixWorld(true);
      scene.add(this.model.group);
      for (const [name, s] of Object.entries(this.model.spots)) {
        const w = toWorld(this.place, s.x, s.z);
        this.spots[name] = { x: w.x, y: this.y + s.y, z: w.z };
      }
      this.colliderList = this.model.colliders.map((c) => {
        if (c.seg) {
          const a = toWorld(this.place, c.ax, c.az);
          const b = toWorld(this.place, c.bx, c.bz);
          return { seg: true, ax: a.x, az: a.z, bx: b.x, bz: b.z, t: c.t, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, r: Math.hypot(b.x - a.x, b.z - a.z) / 2 + c.t, base: this.y - 1, top: this.y + c.top, blocksShots: c.blocksShots, what: 'pruittFarm' };
        }
        const w = toWorld(this.place, c.x, c.z);
        return { x: w.x, z: w.z, r: c.r, vr: c.r <= 0.12 ? c.r + 0.1 : c.r, top: this.y + c.top, what: 'pruittFarm' }; // vr (Dec 22): the torch's glare check slipped past the thin porch posts
      });
      // Dec 22: the tyre swing's rope, thin, blazed in the torch with his face to it: seen by its glare check only.
      const rope = toWorld(this.place, -(FARM.oak.x + 2.2), FARM.oak.z + 1.5);
      this.colliderList.push({ x: rope.x, z: rope.z, r: 0.05, vr: 0.14, top: this.y + 4.2, noBody: true, glareOnly: true, what: 'pruittFarm' });
      // And the washing on the line: white sheets that filled the view with glare.
      const wash = [toWorld(this.place, 15.5, 2.0), toWorld(this.place, 15.5, 7.9)];
      this.colliderList.push({ ...segmentCollider(wash[0].x, wash[0].z, wash[1].x, wash[1].z, 0.06, this.y + 0.6, this.y + 1.95, false), glare: true, noBody: true, glareOnly: true, what: 'pruittFarm' });
      for (const c of this.colliderList) this.colliders?.insert(c);
      // The glimpse's light on the oak's top: always in the scene, dark until then (switching a light on and
      // off makes three.js rebuild its shaders: a hitch).
      {
        const o = this.spots.oakTop;
        const k = this.fc.glimpse;
        this.oakLight = new THREE.PointLight(k.lightColor, 0, k.lightReach, 1.0);
        const cx = this.frame.x - o.x;
        const cz = this.frame.z - o.z;
        const cl = Math.hypot(cx, cz) || 1;
        this.oakLight.position.set(o.x + (cx / cl) * 3, o.y + 1.2, o.z + (cz / cl) * 3);
        scene.add(this.oakLight);
      }
      // The bulbs' light (the generator's): the porch, the kitchen, the children's room, the yard (config
      // pruittFarm.lamps; lent by world/PlaceLights.js, Dec 22).
      for (const [name, own] of Object.entries(this.fc.lamps)) {
        const s = this.spots[name];
        this.placeLights?.add({ ...this.fc.light, ...own, id: name, x: s.x, y: s.y - 0.05, z: s.z, on: () => Boolean(own.always) || this.generatorOn !== Boolean(own.off) }); // off: the pilot lamp, lit while it's shut down
      }
    }
    if (this.model?.screen) {
      const { x, y, z } = this.spots.tvGlow;
      this.tape = new OldSet({
        id: 'earlTape', words: 'play the tape', files: TAPE_FILES, cfg: this.fc.tape, sound: { name: 'tapeHum', gain: this.fc.tape.hum, hears: this.fc.tape.hears },
        screen: this.model.screen, at: { x, y, z }, placeLights: this.placeLights, watch: this.watch, sfx: this.combat?.sfx, play: () => this.playTape(),
      });
    }
    this.cutscenes?.namedAnchors?.set('pruittFarm', () => frameAnchor(this.frame));
    this.cutscenes?.namedAnchors?.set('mothmanSpot', () => {
      const s = this.spots.oakTop ?? { x: f.x, z: f.z };
      return { x: s.x, z: s.z, yaw: 0, dy: (s.y ?? this.y + 8) - this.ground.heightAt(s.x, s.z) - 0.6 };
    });
    // Dec 24 (Aaron: "put a stereo system in Earl Pruitt's house"): on as they left it, while the generator runs: the first
    // the game has of the radio (world/VehicleRadio.js plays it).
    const at = this.spots.stereoOn;
    if (at) {
      const farm = this;
      this.stereo = {
        x: at.x,
        z: at.z,
        get playing() {
          return farm.stereoOn && farm.generatorOn;
        },
        indoors: (x, z) => {
          const right = (x - f.x) * f.rx + (z - f.z) * f.rz;
          const ahead = (x - f.x) * f.fx + (z - f.z) * f.fz;
          return right > FARM.house.x0 && right < FARM.house.x1 && ahead > FARM.house.z0 && ahead < FARM.house.z1;
        },
      };
      this.radio?.sets.push(this.stereo);
    }
    this.unsubscribers = [
      this.bus.on('player:hurt', () => this.hold.interrupt()),
      this.bus.on('moths:roostHit', ({ group }) => group === GROUP && (this.shot = true)),
      this.bus.on('moths:killed', () => this.mothsOut && this.killed++),
      this.bus.on('farm:mantle', () => this.mantle()),
      this.bus.on('farm:scarecrowLooks', () => this.scarecrowLooks()), // Nov 24: sweep.farm's last shot
      this.bus.on('plot:moths', () => this.plotMothsNow()), // Nov 24: sweep.plot, on the sigil
    ];
    this.reset();
  }

  get ready() {
    return Boolean(this.frame);
  }

  has(flag) {
    return Boolean(this.progress?.has(flag));
  }

  set(flag) {
    this.progress?.setFlag(flag);
  }

  spot(name) {
    return this.spots[name] ?? (this.frame ? { x: this.frame.x, y: this.y, z: this.frame.z } : null);
  }

  reset() {
    this.callT = 0;
    this.heldDay = 0;
    this.roosted = false;
    this.mothsOut = false; // ours are in the air
    this.mothsGoing = false; // Dec 27: they've had enough
    this.torchT = 0;
    this.torchSaid = false;
    this.shot = false;
    this.killed = 0;
    this.generatorOn = true;
    this.stereoOn = true;
    this.looked = new Set();
    this.searched = new Set();
    this.glimpse = null;
    this.sinceMoths = null; // seconds since the last of the porch's moths went (null: not this visit)
    this.plotSaid = false;
    this.device = 'gamepad';
    this.applyGenerator();
    if (this.oakLight) this.oakLight.intensity = 0;
    if (this.model) {
      this.model.parts.journal.visible = !this.has('marcyJournal');
      this.model.parts.shotgun.visible = !this.has('farmShotgun');
    }
  }

  // ---- places ----------------------------------------------------------------------------------

  // The checkpoint's main gate on the road (where the shut gate's beat happens).
  get roadGate() {
    return this.gates?.list?.find((g) => g.id === 'outpostRoad') ?? null;
  }

  // The tear in the army's fence, down past the family plot.
  get rip() {
    return this.gates?.list?.find((g) => g.id === 'outpostSide') ?? null;
  }

  // The family plot's clearing, and what's buried in it.
  get plot() {
    return this.world.map.clearings.find((c) => c.cluster && c.key === 'familyCemetery') ?? null;
  }

  plotSigil() {
    const p = this.plot;
    if (!p) return null;
    return this.director?.sigils?.list.find((s) => Math.hypot(s.x - p.x, s.z - p.z) < p.radius + 6) ?? null;
  }

  // Tom's place in the farm's frame (x right, z ahead).
  local() {
    const p = this.player.position;
    const f = this.frame;
    const dx = p.x - f.x;
    const dz = p.z - f.z;
    return { x: dx * f.rx + dz * f.rz, z: dx * f.fx + dz * f.fz };
  }

  inHouse(l = this.local()) {
    const H = FARM.house;
    return l.x > H.x0 && l.x < H.x1 && l.z > H.z0 && l.z < H.z1;
  }

  // ---- each frame ------------------------------------------------------------------------------

  // Nov 24: the scarecrow's head turns to Tom while he isn't looking at it (within headTurn.within), as far
  // round as maxYaw from its body, so each time he looks back it's facing him.
  turnScarecrow() {
    const s = this.scarecrow;
    const cam = this.player?.camera;
    if (!s || !cam) return;
    const ht = this.fc.scarecrow.headTurn;
    const at = s.neck.getWorldPosition(_v);
    const p = this.player.position;
    if (Math.hypot(at.x - p.x, at.z - p.z) > ht.within) return;
    cam.updateMatrixWorld();
    if (!outOfView(cam, at.x, at.y + 0.25, at.z, ht.margin)) return;
    const bodyYaw = s.group.getWorldQuaternion(_q);
    _e.setFromQuaternion(bodyYaw, 'YXZ');
    s.neck.rotation.y = scarecrowTurn(Math.atan2(p.x - at.x, p.z - at.z), _e.y, ht.maxYaw);
  }

  // Nov 24 (sweep.farm's last shot): its head turns to look straight at the camera, the once it moves watched.
  scarecrowLooks() {
    const s = this.scarecrow;
    const cam = this.player?.camera;
    if (!s || !cam) return;
    const at = s.neck.getWorldPosition(_v);
    s.group.getWorldQuaternion(_q);
    _e.setFromQuaternion(_q, 'YXZ');
    this.scarecrowLook = { from: s.neck.rotation.y, to: scarecrowTurn(Math.atan2(cam.position.x - at.x, cam.position.z - at.z), _e.y, this.fc.scarecrow.headTurn.maxYaw), t: 0 };
  }

  // Nov 24 (sweep.plot): the plot's moths now, as the sweep comes down on the sigil (as updatePlot would).
  plotMothsNow() {
    if (!(this.fc.plot.moths > 0) || !this.has('farmVisited') || this.has('plotMoths') || this.clock?.phase === 'day' || !this.plotSigil()) return;
    this.set('plotMoths');
    if (this.moths && !this.moths.habitat) this.moths.send(this.fc.plot.moths);
  }

  update(dt, input, playing, canInteract) {
    if (!this.ready || this.demo?.active) return;
    this.lids?.update(dt, (id) => this.searched.has(id), nearLids(this.player.position, this.frame));
    if (this.model) {
      const p = this.player.position;
      this.model.group.visible = Math.hypot(p.x - this.frame.x, p.z - this.frame.z) < (this.drawDistance?.() ?? 400) + this.fc.radius;
      if (this.scarecrowLook) {
        // The look into the lens (sweep.farm): over a quarter second.
        const l = this.scarecrowLook;
        l.t += dt;
        const k = Math.min(1, l.t / 0.25);
        this.scarecrow.neck.rotation.y = l.from + (l.to - l.from) * k * k * (3 - 2 * k);
        if (k >= 1 && !this.cutscenes?.active) this.scarecrowLook = null;
      } else if (this.model.group.visible) this.turnScarecrow();
      // Nov 24: the journal and the gun shown only while they're there to take (a flag set elsewhere hides them too).
      this.model.parts.journal.visible = !this.has('marcyJournal');
      this.model.parts.shotgun.visible = !this.has('farmShotgun');
      if (this.model.pane && this.clock) windowLight(this.model.pane, daylightLevel(this.clock.phase, this.clock.phaseProgress));
    }
    this.updateTape(dt, playing, canInteract);
    if (!playing) {
      this.hud.prompt = '';
      return;
    }
    this.updateCall(dt);
    this.updateRace(dt);
    this.updateClock(dt);
    const l = this.local();
    const d = Math.hypot(l.x, l.z);
    if (this.has('farmCall') || d < Math.max(this.fc.radius, this.fc.sweepAt ?? 0)) {
      if (!this.roosted && !this.has('farmMothsDone') && d < this.fc.mothsAt) this.roost();
      if (!this.has('farmVisited') && d < (this.fc.sweepAt ?? this.fc.radius - this.fc.arriveInset)) this.arrive(); // Nov 25: further out
    }
    this.updateMoths(l, dt);
    this.updateKids(d);
    this.updateGlimpse(dt, l, d);
    this.updateLure(dt, d);
    this.updatePlot();
    if (canInteract && input) this.updateInteraction(dt, input);
    else {
      this.hud.prompt = '';
      this.hud.progress = 0;
      this.hold.update(dt, null, false, 1);
    }
  }

  // 1: the call. Aaron (Nov 14: the trip to the chained main gate was "quite a boring little story beat...
  // After [the night] they say go to the Pruitt farmhouse to see if Marcy is okay"). Nov 25 (Aaron: "The Tom I know
  // would go straight there without sleeping"; "At dusk, back at the compound, Tom hears the Pruitt farmhouse
  // generator running and goes to check on Marcy"): no sleep and no fade. Day 3 goes to the tunnel
  // (encounters/Tunnel.js); once it's been seen, late in the afternoon (clock.dayLeft seconds before dusk), the
  // Pruitts' generator is heard across the valley: Wyatt, then Ellen (farmCall). (The outpost isn't mentioned until
  // the Mothman's been seen: Outpost.call, on mothmanGlimpsed.)
  // Dec 1 (Aaron: coming home from the tunnel, the next beat took a while; his pick: the call on the ride home): it
  // comes clock.afterPile seconds after the Pile's down (once nothing's being said), wherever Tom is, and the day then
  // races (updateRace) to where the call used to come, so he reaches the farm near dusk as before.
  updateCall(dt = 0) {
    if (!this.has('night2Done') || this.has('farmCall') || !this.has('tunnelSeen') || !this.has('tunnelCleared')) return;
    this.clearedT = (this.clearedT ?? 0) + dt;
    // Dec 22 (Aaron missed the news): report 2 is on as he comes home from the tunnel; this waits till he's watched it, a
    // while at most (NewsReports.holding), whatever the hour. Riding straight on to the farm took it away unseen.
    if (this.newsOn?.()) return;
    if (!lateInDay(this.clock, this.fc.clock.dayLeft) && this.clearedT < (this.fc.clock.afterPile ?? Infinity)) return;
    if (this.cutscenes?.active || this.subtitles?.busy || this.dialogue?.pending?.length) return;
    this.set('farmCall');
    this.dialogue?.play('farm.call.wyatt');
    this.bus.emit('farm:call');
  }

  // Dec 1: after the call, until he's at the farm, the day runs raceRate times as fast up to where the call used to
  // come (clock.dayLeft before dusk). From the state alone, so a load or a retry mid-ride races on.
  updateRace(dt) {
    if (!this.has('farmCall') || this.has('farmVisited')) return;
    const c = this.clock;
    const k = this.fc.clock;
    if (!c || c.phase !== 'day' || !(k.raceRate > 1)) return;
    const to = c.currentPhase.seconds - k.dayLeft;
    if (c.phaseElapsed < to) c.phaseElapsed = Math.min(to, c.phaseElapsed + dt * (k.raceRate - 1));
  }

  // The day waits short of dusk: on Day 3 for Tom to have been to the tunnel and heard the generator, then for him
  // to reach the farm (a while: holdMax seconds at most, all told).
  updateClock(dt) {
    if (!this.has('night2Done') || this.has('farmVisited')) return;
    const c = this.clock;
    const k = this.fc.clock;
    if (c.phase !== 'day' || this.heldDay >= k.holdMax) return;
    const at = c.currentPhase.seconds - k.holdBeforeDusk;
    if (c.phaseElapsed > at) {
      this.heldDay += Math.min(dt, c.phaseElapsed - at);
      c.phaseElapsed = at;
    }
  }

  // 2: the farm.
  arrive() {
    this.set('farmVisited');
    this.bus.emit('farm:arrived');
    const lines = () => {
      this.dialogue?.play('farm.arrive.wyatt');
      this.dialogue?.play('farm.arrive.ellen');
    };
    if (this.has('farmMothsDone') || !this.cutscenes || this.cutscenes.active || !this.cutscenes.play('sweep.farm', { anchors: { pruittFarm: frameAnchor(this.frame) }, onDone: lines })) lines();
  }

  // The moths on the porch wall, round the light.
  roost() {
    this.roosted = true;
    if (!this.moths) return;
    const pts = this.data.roost.slice(0, this.fc.moths.count).map(([x, h, z, deg]) => {
      const w = frameToWorld(this.frame, x, z);
      return { x: w.x, y: this.y + h, z: w.z, facing: this.frame.yaw + (deg * Math.PI) / 180 };
    });
    const n = this.moths.roost(pts, GROUP);
    this.mothsOut = n > 0;
    this.killed = 0;
    this.roostCount = n;
    if (!n) this.mothsDone();
  }

  updateMoths(l, dt) {
    if (!this.mothsOut || !this.moths) return;
    const m = this.fc.moths;
    const hanging = this.moths.roosting(GROUP);
    if (hanging > 0) {
      const porch = this.spots.porch ?? this.frame;
      const p = this.player.position;
      const d = Math.hypot(p.x - porch.x, p.z - porch.z);
      const what = porchMoths({ light: this.generatorOn, torch: Boolean(this.flashlight?.on), near: d < m.wakeAt, shot: this.shot, far: d > m.scatterBeyond });
      this.shot = false;
      if (what === 'attack') this.moths.wake(GROUP, false);
      else if (what === 'scatter') this.moths.wake(GROUP, true);
      else if (what === 'leave') {
        this.moths.wake(GROUP, true);
        for (const moth of this.moths.moths) if (moth.active && moth.group === GROUP && moth.state === 'fly') moth.state = 'leave';
      }
      if (what && !this.wokeSaid) {
        this.wokeSaid = true;
        this.dialogue?.play(what === 'leave' ? 'farm.moths.leave' : 'farm.moths.wake');
      }
      return;
    }
    // Dec 27 (a new player shut the generator off with them already in the air, and nothing came of it; then had to shoot
    // the last of fourteen): in the dark they want his torch, and with that out too they go; and the last few give up.
    const up = this.moths.moths.filter((x) => x.active && x.group === GROUP && x.state !== 'corpse' && x.state !== 'dying');
    const dark = !this.generatorOn;
    const torch = Boolean(this.flashlight?.on);
    if (up.length && !this.mothsGoing) {
      if (dark && !torch) {
        this.mothsGoing = true;
        this.dialogue?.play('farm.moths.leave');
      } else if (up.length <= m.last) this.mothsGoing = true;
      else if (dark && (this.torchT = (this.torchT ?? 0) + dt) > m.torchSaid && !this.torchSaid) {
        this.torchSaid = true;
        this.dialogue?.play('farm.moths.torch');
        this.hint?.('Y: flashlight', 'F: flashlight', () => !this.flashlight?.on);
      }
    }
    if (this.mothsGoing) for (const x of up) if (x.state !== 'leave') x.state = 'leave';
    // None hanging: over once the last of them is down or gone.
    if (!this.moths.moths.some((x) => x.active && x.group === GROUP && x.state !== 'corpse' && x.state !== 'dying')) this.mothsDone();
  }

  // Dec 27 (Aaron's pick): Marcy's journal read and Ellen's word on her truck said, one quiet line about the children:
  // a breath after he's looked at their beds, or once he's out of the house. Once, and not from far off.
  updateKids(d) {
    const say = this.dialogue;
    if (!say?.heard?.has('farm.journal.ellen') || say.heard.has('farm.kids.ellen') || d > this.fc.radius * 1.5) return;
    if (!this.looked.has('beds') && this.inHouse()) return;
    if (this.cutscenes?.active || (say.quietFor ?? 0) < this.fc.kidsAfter) return;
    say.play('farm.kids.ellen');
  }

  mothsDone() {
    if (this.has('farmMothsDone')) return;
    this.mothsOut = false;
    this.set('farmMothsDone');
    this.sinceMoths = 0;
    this.bus.emit('farm:moths', { killed: this.killed, fled: Math.max(0, (this.roostCount ?? 0) - this.killed) });
  }

  // 3: the Mothman in the oak, for a moment.
  // Aaron (Nov 14: "so long as the tree is in your line of sight... it's a bit hard to see him in the dark, or
  // if there's anything blocking our point of view"): it waits until Tom's out from under the porch with
  // nothing of the house between him and the oak's top (oakInSight), and for its few seconds a cold light
  // comes up on him (glimpse.light: the moon through the cloud), whatever the generator's doing.
  updateGlimpse(dt, l, d) {
    if (this.glimpse) {
      this.glimpse.t += dt;
      const g = this.fc.glimpse;
      if (this.oakLight) this.oakLight.intensity = g.light * Math.min(1, this.glimpse.t / g.lightIn);
      if (this.glimpse.t > g.max) this.glimpseDone();
      return;
    }
    if (!this.has('farmMothsDone') || this.has('mothmanGlimpsed')) return;
    // Aaron (Nov 25 play-through): it came before the last moth had hit the ground: wait glimpse.after seconds.
    if (this.sinceMoths != null && this.sinceMoths < (this.fc.glimpse.after ?? 0)) {
      this.sinceMoths += dt;
      return;
    }
    if (this.cutscenes?.active || this.subtitles?.busy) return;
    if (d > this.fc.glimpse.within || !oakInSight(l) || !this.flyer?.perch) {
      if (!this.flyer?.perch && !this.inHouse(l) && d <= this.fc.glimpse.within) this.glimpseDone();
      return;
    }
    const s = this.spot('oakTop');
    const p = this.player.position;
    this.flyer.perch({ x: s.x, y: s.y, z: s.z, facing: Math.atan2(p.x - s.x, p.z - s.z) }, 'perch');
    this.glimpse = { t: 0 };
    this.bus.emit('farm:mothman');
    if (!this.cutscenes?.play('farm.mothman', { onDone: () => this.glimpseDone() })) this.glimpseDone();
  }

  // Dec 22 (the text audit; Aaron's 4f): the moths done and him still indoors: no words to send him out, something heavy
  // shifts in the dead oak.
  updateLure(dt, d) {
    if (this.glimpse || !this.has('farmMothsDone') || this.has('mothmanGlimpsed') || d > this.fc.glimpse.within * 2) return;
    if (this.sinceMoths != null && this.sinceMoths < (this.fc.glimpse.after ?? 0)) return;
    if (this.cutscenes?.active || this.subtitles?.busy) return;
    this.lureIn = (this.lureIn ?? 2) - dt;
    if (this.lureIn > 0) return;
    this.lureIn = this.fc.glimpse.lureEvery;
    this.combat?.sfx?.play('frameCreak', this.spot('oakTop'));
  }

  // Its wings thrown wide, the scream (the cutscene's emit).
  mantle() {
    if (!this.glimpse) return;
    this.flyer?.perch?.(null, 'mantle');
    this.combat?.sfx?.play('screech', this.spot('oakTop'));
    this.player.shake?.(0.3);
  }

  glimpseDone() {
    if (this.has('mothmanGlimpsed')) return;
    this.glimpse = null;
    if (this.oakLight) this.oakLight.intensity = 0;
    this.flyer?.unperch?.();
    this.set('mothmanGlimpsed');
    this.dialogue?.play(this.killed > 0 ? 'farm.mothman.ellen' : 'farm.mothman.ellenFled');
  }

  // 5: the family plot: more of them to the sigil's glow, once.
  // Nov 25 (Aaron): no moths at the plot any more (plot.moths 0): the Hanged are its fight.
  updatePlot() {
    if (!(this.fc.plot.moths > 0) || !this.has('farmVisited') || this.has('plotMoths')) return;
    const s = this.plotSigil();
    if (!s) return;
    const p = this.player.position;
    if (Math.hypot(p.x - s.x, p.z - s.z) > this.fc.plot.near || this.clock.phase === 'day') return;
    this.set('plotMoths');
    if (this.moths && !this.moths.habitat) this.moths.send(this.fc.plot.moths);
    this.dialogue?.play('farm.plot.wyatt');
  }

  // ---- the generator and its lights ------------------------------------------------------------

  applyGenerator() {
    const on = this.generatorOn;
    if (!this.model) return;
    for (const k of ['porchBulb', 'yardBulb']) this.model.parts[k].visible = on;
    this.model.parts.pilot.visible = !on;
    this.model.setPower(on, this.stereoOn);
  }

  switchGenerator() {
    this.generatorOn = !this.generatorOn;
    this.applyGenerator();
    this.combat?.sfx?.play(this.generatorOn ? 'battery' : 'denied', this.spot('generator'));
  }

  // Earl's tape on his set.
  updateTape(dt, playing, free) {
    if (!this.tape) return;
    const s = this.spots.tv;
    const p = this.player.position;
    const d = Math.hypot(p.x - s.x, p.z - s.z);
    const seen = this.has('earlTapeSeen');
    const screen = this.model.screen;
    // (Watched, there's snow till he's gone off; by the time he's back, or in a save, the battery's flat.)
    if (!seen) screen.set(this.tape.ready ? 'paused' : 'snow');
    else if (screen.mode === 'paused' || (screen.mode === 'snow' && d > this.fc.radius * 2)) screen.set('dead');
    this.tape.update(dt, { d, live: !seen && this.has('farmVisited'), free: Boolean(playing && free) && this.inHouse(), playing });
  }

  playTape() {
    if (this.stereoOn) {
      this.stereoOn = false;
      this.applyGenerator();
    }
    const done = (skipped, missed) => {
      if (missed) return; // (its files never came: it's still in the machine)
      this.set('earlTapeSeen');
      this.model.screen.set('snow');
    };
    if (!this.cutscenes?.play('bigfoot.tape', { onDone: done })) done();
  }

  switchStereo() {
    this.stereoOn = !this.stereoOn;
    this.applyGenerator();
    this.combat?.sfx?.play('radioClick', this.spot('stereoOn'));
  }

  // ---- interactions ----------------------------------------------------------------------------

  updateInteraction(dt, input) {
    this.device = input.activeDevice;
    const X = input.activeDevice === 'gamepad' ? 'X' : 'E';
    const best = this.pick(X);
    const key = best?.act ? best.key : null;
    const done = this.hold.update(dt, key, input.isDown('interact'), best?.seconds ?? 1);
    if (done && best?.act) best.act();
    this.hud.prompt = best ? (this.hold.active && best.busy ? best.busy : best.prompt) : '';
    this.hud.progress = this.hold.key !== null ? this.hold.progress : 0;
  }

  pick(X) {
    if (!this.model || this.player.riding) return null;
    const p = this.player.position;
    const dist = (name) => {
      const s = this.spots[name];
      return s ? Math.hypot(p.x - s.x, p.z - s.z) : Infinity;
    };
    const r = this.fc.interactRange;
    const h = this.fc.hold;
    if (dist('generator') < r + 0.3) return { key: 'generator', prompt: `Hold ${X}: ${this.generatorOn ? "shut Earl's generator down" : 'start the generator'}`, seconds: h.generator, act: () => this.switchGenerator() };
    if (!this.has('marcyJournal') && dist('journal') < r) return { key: 'journal', prompt: `Hold ${X}: take the journal from the table`, seconds: h.take, act: () => this.takeJournal() };
    if (!this.has('farmShotgun') && dist('shotgun') < r) return { key: 'shotgun', prompt: `Hold ${X}: take Earl's shotgun down`, seconds: h.take, act: () => this.takeShotgun() };
    if (this.generatorOn && dist('stereo') < 1.1) return { key: 'stereo', prompt: `Hold ${X}: turn the stereo ${this.stereoOn ? 'off' : 'on'}`, seconds: h.stereo, act: () => this.switchStereo() };
    for (const s of this.data.searches) {
      if (this.searched.has(s.id) || dist(s.spot) >= r) continue;
      return { key: s.id, prompt: `Hold ${X}: ${s.prompt}`, busy: 'Searching…', seconds: s.seconds ?? 1.2, act: () => this.search(s) };
    }
    for (const k of this.data.looks) {
      if (this.looked.has(k.id) || dist(k.spot) >= r) continue;
      return { key: k.id, prompt: `Hold ${X}: ${k.prompt}`, seconds: h.look, act: () => this.look(k) };
    }
    return null;
  }

  look(k) {
    this.looked.add(k.id);
    this.notify?.(k.text);
    this.bus.emit('farm:looked', { id: k.id });
  }

  search(s) {
    this.searched.add(s.id);
    const at = this.spots[s.spot];
    for (const g of s.gives ?? []) {
      if (!this.combat.takePickup(g.item, g.amount ?? 1)) this.combat.pickups.drop(g.item, g.amount ?? 1, at.x, this.ground.heightAt(at.x, at.z), at.z, 0);
    }
  }

  takeJournal() {
    this.set('marcyJournal');
    if (this.model) this.model.parts.journal.visible = false;
    this.lore?.give('marcyJournal');
    const after = () => {
      this.dialogue?.play('farm.journal.ellen');
      this.dialogue?.play('farm.journal.wyatt');
    };
    const read = () => {
      if (!this.paper?.open('marcyJournal', { device: this.device, take: true, onClose: after })) after();
    };
    if (!this.card?.show('marcyJournal', { read, keep: after }, this.device)) read();
    this.bus.emit('farm:journal');
  }

  takeShotgun() {
    this.set('farmShotgun'); // Nov 24: its own flag (shotgunFound is the campsite's, set by skips: it hid this prompt)
    if (this.model) this.model.parts.shotgun.visible = false;
    this.combat.giveWeapon('shotgun', this.fc.shotgunShells);
    // (Nov 15: no pickup line: its card says it.)
    this.combat.sfx?.play('loaded');
    this.dialogue?.play('farm.shotgun.wyatt');
    this.card?.show('earlShotgun', { ok: () => {} }, this.device); // Nov 15 (the farm's plan): the farm's reward gets its card
    this.bus.emit('farm:shotgun');
  }

  // ---- saving ----------------------------------------------------------------------------------

  saveState() {
    return { generator: this.generatorOn, stereo: this.stereoOn, looked: [...this.looked], searched: [...this.searched] };
  }

  loadState(d) {
    this.reset();
    if (!d) return;
    this.generatorOn = d.generator !== false;
    this.stereoOn = d.stereo !== false;
    this.looked = new Set(d.looked ?? []);
    this.searched = new Set(d.searched ?? []);
    this.applyGenerator();
  }

  // ---- debug ----------------------------------------------------------------------------------

  addDebugItems(menu) {
    const cat = menu.category(DEBUG.story);
    cat.addItem("Day 3: the dawn after Night 2 (Ellen's call to the tunnel is due)", () => {
      for (const f of ['shelterCall', 'earlCombination', 'rifleClaimed', 'wyattRifle', 'wyattArmed', 'night2Done']) this.set(f);
      this.callT = 0;
    });
    // Nov 25: the tunnel seen and the day on to late afternoon: the Pruitts' generator is due.
    cat.addItem("Day 3: back from the tunnel, late afternoon (the Pruitts' generator is due)", () => {
      for (const f of ['shelterCall', 'earlCombination', 'rifleClaimed', 'wyattRifle', 'wyattArmed', 'night2Done', 'tunnelCall', 'tunnelSeen', 'tunnelCleared']) this.set(f);
      const c = this.clock;
      if (c?.phase === 'day') c.phaseElapsed = Math.max(c.phaseElapsed, c.currentPhase.seconds - this.fc.clock.dayLeft);
    });
    cat.addItem('The Pruitt farm: at the track in, at dusk (the back way known)', () => {
      for (const f of ['shelterCall', 'earlCombination', 'rifleClaimed', 'wyattRifle', 'wyattArmed', 'night2Done', 'tunnelCall', 'tunnelSeen', 'tunnelCleared', 'farmCall']) this.set(f);
      const e = this.frame.entrance;
      this.player.teleport(e.x - this.frame.fx * 14, e.z - this.frame.fz * 14, Math.atan2(-this.frame.fx, -this.frame.fz));
    });
    cat.addItem(() => `The Pruitt farm: in the house, at Earl's set (his tape ${this.has('earlTapeSeen') ? 'watched' : 'not watched'}; put back)`, () => {
      this.set('farmVisited');
      this.progress?.setFlag('earlTapeSeen', false);
      const w = frameToWorld(this.frame, -5.95, 2.15);
      const s = this.spots.tv;
      this.player.teleport(w.x, w.z, Math.atan2(w.x - s.x, w.z - s.z));
    });
    cat.addItem("The Pruitt farm: the porch's moths done (dead)", () => {
      this.moths?.clear?.();
      this.killed = Math.max(1, this.killed);
      this.roosted = true;
      this.mothsDone();
    });
  }

  overlayLine() {
    return `farm ${this.has('farmCall') ? (this.has('farmVisited') ? (this.has('farmMothsDone') ? 'moths done' : `moths ${this.moths?.roosting?.(GROUP) ?? 0} hanging`) : 'called') : 'idle'}${this.generatorOn ? '' : ' (dark)'}`;
  }

  dispose() {
    for (const off of this.unsubscribers ?? []) off();
    this.tape?.dispose();
    this.model?.group.removeFromParent();
    this.scarecrow?.dispose();
    this.scarecrow = null;
    this.model?.dispose();
    this.oakLight?.removeFromParent();
  }
}
