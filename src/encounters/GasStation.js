// The roadside gas station (M9.3; DESIGN.md "Roadside gas station";
// Session 15b, agreed with Aaron: pass 1 the set, pass 2 the beats). The
// guaranteed second outing: Ellen sent Tom to check on the Pruitts at
// first light (and to find a phone or a radio).
//  1. The forecourt pack: a handful of citizens hanging about the pumps
//     and cars (they're there before Tom arrives: risen as he nears).
//  2. Arrival: the establishing sweep from the road, across the pumps to
//     the HOME OF BIGFOOT sign; Wyatt: the lights are on, their truck's gone (Dec 22, Aaron: the power's on).
//     Sets gasStationVisited.
//  3. The first mutant: crouched and still at the back of the centre aisle
//     (dormant). A few steps into the dark shop, a first-person moment
//     takes the camera: the torch finds it, it unfolds to its full height
//     (wake), then it charges. Its own reduced health (config). Ellen after
//     it's down: that wasn't like the others.
//  4. Looting: hold-X searches (the counter: Session 17, Aaron, Earl's bulk
//     ammunition, 20 shells and 20 rifle rounds; shelves, coolers, the
//     office's cabinet, the stockroom's boxes and rack); the phone on the
//     counter (dead); Earl's note on the office desk (read in close-up,
//     Session 16; the office has only that now); in the stockroom, Earl's
//     scanner (a clipped military broadcast about a quarantine line, and
//     Ellen) and the gun safe (locked until Tom has Earl's combination:
//     the storm shelter's, Session 16; then the hunting rifle, empty).
//  5. The witch: once the mutant's down, stepping back out onto the
//     forecourt, a first-person moment: she stands at the clearing's edge
//     across the road, looking at the store, then turns and runs into the
//     trees. Ellen: that was her; Junie (once the note's been read): the
//     Pruitts went to the shelter, where the camera was.
//  6. The forecourt's cars: one has a sure battery.
// Each beat happens once; it's saved. The frame (GasStation.frame): from
// the clearing's centre, z toward the road, x to the right as you face it.
//
// Events: 'gasStation:arrived', 'gasStation:mutant' (it wakes),
// 'gasStation:mutantDown', 'gasStation:note', 'gasStation:scanner',
// 'gasStation:witch', 'gasStation:searched' { id }.

import { SearchLids, lidPlace, nearLids } from '../render/SearchLids.js';
import gasData from '../data/gasStation.json';
import { frameToWorld, frameYaw, frameAnchor } from '../world/clearingFrame.js';
import { nearestRoadIndex } from '../world/road.js';
import { segmentCollider } from '../world/collision.js';
import { rollLoot } from '../combat/loot.js';
import { HoldAction } from '../player/HoldAction.js';
import { GasStationProps } from '../render/GasStationProps.js';
import { Rng } from '../core/Rng.js';
import { DEBUG } from '../debug/DebugMenu.js';
import { forecourtBlockers, pickWitchSpot } from './gasWitchSpot.js';

export class GasStation {
  constructor(cfg, bus, data = gasData) {
    this.cfg = cfg;
    this.gc = cfg.gasStation;
    this.bus = bus;
    this.data = data;
  }

  // The gas station's frame: facing the road from the clearing's centre.
  static frame(map) {
    const c = map.clearings.find((x) => x.cluster && x.key === 'gasStation');
    if (!c) return null;
    let fx = 0;
    let fz = 1;
    if (map.road?.points?.length) {
      const p = map.road.points[nearestRoadIndex(map.road, c.x, c.z)];
      const d = Math.hypot(p.x - c.x, p.z - c.z);
      if (d > 0.5) {
        fx = (p.x - c.x) / d;
        fz = (p.z - c.z) / d;
      }
    }
    return { x: c.x, z: c.z, radius: c.radius, yaw: Math.atan2(fx, fz), fx, fz, rx: -fz, rz: fx, entrance: { x: c.x - fx * c.radius, z: c.z - fz * c.radius } };
  }

  // The forecourt's car spots in the world: [{ x, z, yaw }] (Game's vehicles).
  static carSpots(map, data = gasData) {
    const f = GasStation.frame(map);
    if (!f) return [];
    return data.cars.map((s) => {
      const w = frameToWorld(f, s.x, s.z);
      return { x: w.x, z: w.z, yaw: frameYaw(f, s.yaw) };
    });
  }

  // ctx: { world, player, combat, colliders, vehicles, cutscenes, dialogue,
  // progress, notify(text) }.
  init(scene, ctx) {
    Object.assign(this, ctx);
    this.ground = ctx.world.ground;
    this.frame = GasStation.frame(ctx.world.map);
    if (!this.frame) return;
    this.enemies = ctx.combat?.enemies;
    // Nov 24 (Aaron: "make sure that all the zombies spawn in the car park or by the gas pumps ... I don't want any to
    // spawn inside, because it increases the chance that you accidentally trigger the mutant"): the shop is kept
    // out: nothing's placed in it, and nothing lingering strolls in (chasing Tom in is still allowed).
    this.dropKeepOut?.();
    if (this.frame && this.enemies?.addKeepOut) this.dropKeepOut = this.enemies.addKeepOut((x, z) => this.inShop(x, z));
    this.floorY = this.levelFloor();
    this.props = new GasStationProps(this.gc.look, this.data, this.cfg.props?.weather);
    this.props.init(scene, this.frame, this.ground, this.floorY);
    this.buildLamps();
    if (scene?.add) {
      scene.add(this.props.scannerTray.group);
      this.lids = new SearchLids();
      this.lids.init(scene, this.data.searches, lidPlace(this.frame, () => this.floorY));
    }
    if (ctx.colliders) this.buildColliders(ctx.colliders);
    const at = (s) => ({ ...s, ...frameToWorld(this.frame, s.x, s.z) });
    this.points = this.data.searches.map(at);
    this.spots = this.data.interactions.map(at);
    this.lootRng = new Rng(`${this.cfg.map.cluster.seed}:gas-loot`);
    this.hold = new HoldAction(this.cfg.station.hold.releaseDrain);
    this.hold.init();
    this.hud = { prompt: '', progress: 0 }; // read by Combat's HUD
    this.cutscenes?.namedAnchors?.set('gasStation', () => frameAnchor(this.frame));
    this.reset();
    this.sureBattery();
    this.unsubscribers = [
      this.bus.on('player:hurt', () => this.hold.interrupt()),
      this.bus.on('enemy:killed', ({ zombie }) => this.onKilled(zombie)),
      this.bus.on('gasStation:wake', () => this.wakeMutant()),
      // Nov 16: gas.mutant's beats (it stands, knocks Tom back, charges, throws him out of the door).
      this.bus.on('gasStation:rise', () => this.scriptRise()),
      this.bus.on('gasStation:jabUp', () => this.scriptJabUp()),
      this.bus.on('gasStation:jab', () => this.scriptJab()),
      this.bus.on('gasStation:charge', () => this.scriptCharge()),
      this.bus.on('gasStation:throw', () => this.scriptThrow()),
      this.bus.on('gasStation:follow', () => this.scriptFollow()),
      // Plan #13: the mutant's openings, named the first time they'd help (as the beetle's face is).
      this.bus.on('enemy:hit', ({ zombie, part, killed }) => this.mutantHit(zombie, part, killed)),
      this.bus.on('quad:mounted', () => (this.quadTold = true)),
      // Session 18 (Aaron): the pumps go up when they're shot (or caught in a blast).
      this.bus.on('weapon:impact', (at) => this.pumpShot(at)),
      this.bus.on('mutant:impact', (at) => this.pumpStruck(at)), // Nov 16: the mutant into a pump
      this.bus.on('explosion', (e) => this.pumpBlast(e)),
      // Session 15b (Aaron): the shovel picked up on the way out to the shelter: it's a weapon too.
      this.bus.on('station:shovel', () => {
        if (this.progress?.has('shelterCall') && !this.weaponTold) {
          this.weaponTold = true;
          this.dialogue?.play('shovel.weapon');
        }
      }),
    ];
  }

  reset() {
    this.searched = new Set();
    this.done = new Set(); // interactions done: phone, note, scanner, safe
    this.packSent = false;
    this.pack = [];
    this.packUnaware = false; // Plan #12
    this.hintsTold = new Set(); // Plan #13
    this.mutantBodyHits = 0;
    this.packTold = false;
    this.pumpLitAny = false;
    this.arrived = false;
    this.mutant = null; // the authored mutant while it's up
    this.mutantState = 'waiting'; // waiting -> dormant -> awake -> down
    this.wasInside = false;
    this.witchSeen = false;
    this.witchIn = -1; // seconds until the witch's moment (after the mutant's down, outside)
    this.junieDue = false; // Junie's line about the note, once both the witch and the note have happened
    this.safeOpen = false;
    this.backDoor = 0; // 0 shut .. 1 open
    this.quadTold = false; // the family have said to take Earl's quad
    this.shelterTalk = false; // Session 15b: due: the family's word about the shelter and the shovel, as Tom leaves
    this.weaponTold = false; // ...and Wyatt's, that the shovel's a weapon too
    this.props?.setNoteTaken(false);
    // Session 18 (Aaron): each pump island: its damage, its fuse (-1: none lit), blown.
    this.pumps = (this.data.pumps ?? []).map(() => ({ hurt: 0, fuse: -1, blown: false }));
    this.pumps.forEach((_, i) => this.props?.setPumpBlown(i, false));
  }

  // The store sits level on its highest corner (like the station's cabin).
  levelFloor() {
    const b = this.data.building;
    let top = -Infinity;
    for (const [x, z] of [[b.x0, b.z0], [b.x1, b.z0], [b.x0, b.z1], [b.x1, b.z1], [b.door.x, b.z1 + 1]]) {
      const w = frameToWorld(this.frame, x, z);
      top = Math.max(top, this.ground.heightAt(w.x, w.z));
    }
    return top + this.gc.floorLift;
  }

  // One car on the forecourt (the first spot's) has a sure battery and no alarm.
  sureBattery() {
    if (!this.vehicles?.list || !this.data.cars.length) return;
    const s = frameToWorld(this.frame, this.data.cars[0].x, this.data.cars[0].z);
    let best = null;
    let bestD = 4;
    for (const v of this.vehicles.list) {
      const d = Math.hypot(v.x - s.x, v.z - s.z);
      if (d < bestD) {
        best = v;
        bestD = d;
      }
    }
    // Aaron (Nov 14): with no trip up the road to the chained gate, nothing sent Tom past the sheriff's car and
    // its pistol. The scanner's battery is the errand that does: the sure car is the sheriff's, just up the road
    // (the goal points at it; its door has the pistol). A forecourt car's battery still works.
    const R = this.gc.sheriffCarWithin ?? 0;
    const sheriff = this.vehicles.list.filter((v) => v.gives && Math.hypot(v.x - this.frame.x, v.z - this.frame.z) < R).sort((a, b) => Math.hypot(a.x - this.frame.x, a.z - this.frame.z) - Math.hypot(b.x - this.frame.x, b.z - this.frame.z))[0];
    if (sheriff) best = sheriff;
    if (!best) return;
    best.battery = true;
    best.hasBattery = true;
    best.alarm = false;
    this.sureCar = best;
  }

  // ---- what's solid ------------------------------------------------------------------------------

  // A wall or a long thing in the frame, from (ax, az) to (bx, bz).
  line(grid, ax, az, bx, bz, t, base, top, blocksShots) {
    const a = frameToWorld(this.frame, ax, az);
    const b = frameToWorld(this.frame, bx, bz);
    const col = segmentCollider(a.x, a.z, b.x, b.z, t, base, top, blocksShots);
    col.glare = true; // Session 15b (Aaron): the torch dims up close on everything here (shelves glared)
    grid.insert(col);
    return col;
  }

  // A box (w across x, d along z) at (x, z), turned yaw degrees.
  block(grid, x, z, w, d, base, top, blocksShots, yaw = 0) {
    const a = (yaw * Math.PI) / 180;
    const long = w >= d;
    const half = Math.max(w, d) / 2 - Math.min(w, d) / 2;
    const ux = long ? Math.cos(a) : Math.sin(a);
    const uz = long ? -Math.sin(a) : Math.cos(a);
    this.line(grid, x - ux * half, z - uz * half, x + ux * half, z + uz * half, Math.min(w, d) / 2, base, top, blocksShots);
  }

  buildColliders(grid) {
    const b = this.data.building;
    const t = b.wall / 2 + 0.05;
    const fy = this.floorY;
    const low = fy - 1.5;
    const top = fy + b.height;
    // The shell: back, sides, and the front either side of the door (the windows are glass: solid).
    // The back wall, with the stockroom's back door (Session 15b: it opens for Tom).
    const bd = b.backDoor;
    this.line(grid, b.x0, b.z0, bd.x - bd.width / 2, b.z0, t, low, top, true);
    this.line(grid, bd.x + bd.width / 2, b.z0, b.x1, b.z0, t, low, top, true);
    this.backDoorCol = this.line(grid, bd.x - bd.width / 2, b.z0, bd.x + bd.width / 2, b.z0, t, low, top, true);
    this.line(grid, b.x0, b.z0, b.x0, b.z1, t, low, top, true);
    this.line(grid, b.x1, b.z0, b.x1, b.z1, t, low, top, true);
    const d0 = b.door.x - b.door.width / 2;
    const d1 = b.door.x + b.door.width / 2;
    this.line(grid, b.x0, b.z1, d0, b.z1, t, low, top, true);
    this.line(grid, d1, b.z1, b.x1, b.z1, t, low, top, true);
    // The back rooms' partition, with its two doorways, and the wall between the rooms.
    const gaps = [b.officeDoor, b.stockDoor].map((g) => [g.x - g.width / 2, g.x + g.width / 2]).sort((p, q) => p[0] - q[0]);
    let x = b.x0;
    for (const [g0, g1] of gaps) {
      this.line(grid, x, b.partitionZ, g0, b.partitionZ, t, low, top, true);
      x = g1;
    }
    this.line(grid, x, b.partitionZ, b.x1, b.partitionZ, t, low, top, true);
    this.line(grid, b.splitX, b.z0, b.splitX, b.partitionZ, t, low, top, true);

    const s = this.data.store;
    const c = s.counter;
    this.block(grid, c.x, c.z, c.length, c.depth, low, fy + c.height, false, c.yaw);
    for (const sh of s.shelves) {
      if (sh.fallen) this.block(grid, sh.x, sh.z, sh.length, 1.4, low, fy + 0.6, false, sh.yaw - 90);
      else this.block(grid, sh.x, sh.z, sh.length, 0.6, low, fy + 1.7, false, sh.yaw - 90);
    }
    this.line(grid, s.coolers.x, s.coolers.z0, s.coolers.x, s.coolers.z1, 0.45, low, fy + 2, true);
    this.block(grid, s.statue.x, s.statue.z, 0.8, 0.8, low, fy + 2, false);
    // Round 2 (the polish pass): the gift shop's standing things (render/GasStationProps.js giftShop).
    for (const [id, a] of Object.entries(s.extras ?? {})) {
      if (a.r) this.block(grid, a.x, a.z, a.r * 1.5, a.r * 1.5, low, fy + 1.5, false);
      else if (a.w) this.block(grid, a.x, a.z, a.w, a.d, low, fy + Math.min(a.h, 1.7), false);
      else if (id === 'gumball') this.block(grid, a.x, a.z, 0.3, 0.3, low, fy + 1.2, false);
    }

    const o = this.data.office;
    this.block(grid, o.desk.x, o.desk.z, 1.6, 0.8, low, fy + 0.8, false, o.desk.yaw);
    this.block(grid, o.cabinet.x, o.cabinet.z, 0.6, 0.6, low, fy + 1.3, true);
    if (o.shelf) this.block(grid, o.shelf.x, o.shelf.z, 1.1, 0.36, low, fy + 1.85, true); // Session 19: the office's dressing
    if (o.coatStand) this.block(grid, o.coatStand.x, o.coatStand.z, 0.4, 0.4, low, fy + 1.8, false);
    const sf = this.data.stockroom.safe; // Session 17 (Aaron): the safe's in the stockroom now
    this.block(grid, sf.x, sf.z, 0.95, 0.8, low, fy + 1.5, true);
    for (const bx of this.data.stockroom.boxes) if (!bx.on) this.block(grid, bx.x, bx.z, bx.w, bx.d, low, fy + bx.h, false);
    for (const r of this.data.stockroom.racks) this.block(grid, r.x, r.z, r.length, 0.6, low, fy + 2, false, r.yaw);

    // Outside: the pump islands, the canopy's posts, the sign's pole, the dumpster.
    const look = this.gc.look;
    for (const p of this.data.pumps) {
      const w = frameToWorld(this.frame, p.x, p.z);
      const y = this.ground.heightAt(w.x, w.z);
      this.block(grid, p.x, p.z, look.island.length, look.island.depth, y - 1, y + 1.8, true); // Session 18: shots stop on the pumps (they go up)
      for (const side of [-1, 1]) {
        const px = p.x + side * (look.island.length / 2 + 0.25);
        const pw = frameToWorld(this.frame, px, p.z);
        const py = this.ground.heightAt(pw.x, pw.z);
        this.block(grid, px, p.z, 0.3, 0.3, py - 1, py + this.data.canopy.height, false);
      }
    }
    const sg = this.data.sign;
    const sw = frameToWorld(this.frame, sg.x, sg.z);
    const sy = this.ground.heightAt(sw.x, sw.z);
    this.block(grid, sg.x, sg.z, 0.4, 0.4, sy - 1, sy + sg.height, false);
    const dp = this.data.dumpster;
    const dw = frameToWorld(this.frame, dp.x, dp.z);
    const dy = this.ground.heightAt(dw.x, dw.z);
    this.block(grid, dp.x, dp.z, 1.9, 1.2, dy - 1, dy + 1.3, true, dp.yaw);
    // Session 19 (style pass 2): the dressing round the store.
    const dr = this.data.dressing ?? {};
    const solid = (a, w, d, h, stops) => {
      if (!a) return;
      const aw = frameToWorld(this.frame, a.x, a.z);
      const ay = this.ground.heightAt(aw.x, aw.z);
      this.block(grid, a.x, a.z, w, d, ay - 1, ay + h, stops, a.yaw ?? 0);
    };
    solid(dr.iceChest, 1.2, 0.7, 1.05, true);
    solid(dr.oilRack, 0.7, 0.35, 1.1, false);
    solid(dr.propane, 0.85, 1.35, 1.5, true);
    solid(dr.airPump, 0.35, 0.35, 1.25, false);
    solid(dr.tyres, 0.8, 0.8, 0.12 + (dr.tyres?.count ?? 0) * 0.23, true);
  }

  // ---- where Tom is ----------------------------------------------------------------------------------

  // Tom's position in the frame: { x, z } (or anything's with an x and a z: Nov 16).
  local(of = null) {
    const p = of ?? this.player.position;
    const f = this.frame;
    const dx = p.x - f.x;
    const dz = p.z - f.z;
    return { x: dx * f.rx + dz * f.rz, z: dx * f.fx + dz * f.fz };
  }

  inside(l = this.local()) {
    const b = this.data.building;
    return l.x > b.x0 && l.x < b.x1 && l.z > b.z0 && l.z < b.z1;
  }

  // Dec 22 (Aaron: "let's look after the player with some light here"): the shop's, the back rooms', the pumps' and the
  // two bulkhead lamps' light (config.gasStation.lamps), lent by world/PlaceLights.js.
  buildLamps() {
    for (const l of this.gc.lamps ?? []) {
      const [x, z, y] = l.at;
      const w = frameToWorld(this.frame, x, z);
      this.placeLights?.add({ ...l, x: w.x, z: w.z, y: (l.inside ? this.floorY : this.ground.heightAt(w.x, w.z)) + y });
    }
  }

  // How brightly a zombie at (x, z) is lit by the canopy's lamps or the shop's: 0..1 (ZombieRenderer's lit).
  litAt(x, z) {
    if (!this.frame) return 0;
    const f = this.frame;
    const dx = x - f.x;
    const dz = z - f.z;
    if (Math.abs(dx) > 30 || Math.abs(dz) > 30) return 0;
    const l = { x: dx * f.rx + dz * f.rz, z: dx * f.fx + dz * f.fz };
    const { strength, margin } = this.gc.litDead;
    if (this.inside(l)) return strength;
    const c = this.data.canopy;
    const out = Math.hypot(Math.max(0, c.x0 - l.x, l.x - c.x1), Math.max(0, c.z0 - l.z, l.z - c.z1));
    return strength * Math.max(0, 1 - out / margin);
  }

  // ---- each frame -----------------------------------------------------------------------------------

  // playing: the world runs. canInteract: the controls are Tom's (no ledger, no other prompt first).
  update(dt, input, playing, canInteract) {
    this.props?.update(dt);
    if (!this.frame) return;
    this.lids?.update(dt, (id) => this.searched.has(id), nearLids(this.player.position, this.frame));
    this.props?.scannerTray?.setFitted(this.done.has('scanner'));
    if (!playing) {
      this.hud.prompt = '';
      return;
    }
    this.updatePumps(dt);
    this.updateScript(dt);
    this.updateBroadcast(dt);
    const l = this.local();
    this.updatePack(l);
    const d = Math.hypot(l.x, l.z);
    const near = d < this.frame.radius + this.gc.packDistance;
    if (!this.packSent && near) this.sendPack();
    if (this.mutantState === 'waiting' && near) this.placeMutant();
    if (!this.arrived && d <= this.frame.radius - this.gc.arriveInset) this.arrive();
    if (this.mutantState === 'dormant') this.updateDormant(l);
    if (this.mutantState === 'awake') this.updateAwake();
    this.updateWitch(dt, l);
    this.updateLure(dt);
    this.updateBackDoor(dt, l);
    this.updateShelterTalk(l);
    if (canInteract && input) this.updateInteraction(dt, input);
    else {
      this.hud.prompt = '';
      this.hud.progress = 0;
      this.hold.update(dt, null, false, 1);
    }
  }

  // ---- the pumps (Session 18, Aaron: shoot them and they go up) -------------------------------------

  // Island i's pump units in the world: two, either side of its middle.
  pumpUnits(i) {
    const p = this.data.pumps[i];
    return [-0.95, 0.95].map((side) => frameToWorld(this.frame, p.x + side, p.z));
  }

  pumpShot({ x, z, damage = 0 } = {}) {
    if (!this.frame || !this.pumps || damage <= 0) return;
    const pc = this.gc.pumps;
    this.pumps.forEach((pump, i) => {
      if (pump.blown || pump.fuse >= 0) return;
      if (!this.pumpUnits(i).some((u) => Math.hypot(u.x - x, u.z - z) < pc.hitRadius)) return;
      pump.hurt += damage;
      if (pump.hurt >= pc.health) this.lightPump(i, pc.fuse);
    });
  }

  // Nov 16 (Aaron: the mutant hitting the fuel sets it off): a mutant's landing at a pump.
  // Nov 24 (Aaron): not its punches or its charge (config pumps.mutantSetsOff lists the kinds that still do).
  pumpStruck({ x, z, r = 1, kind } = {}) {
    if (!this.frame || !this.pumps) return;
    const setsOff = this.gc.pumps.mutantSetsOff;
    if (setsOff && !setsOff.includes(kind)) return;
    this.pumps.forEach((pump, i) => {
      if (pump.blown || pump.fuse >= 0) return;
      if (this.pumpUnits(i).some((u) => Math.hypot(u.x - x, u.z - z) < r + 0.7)) this.lightPump(i, this.gc.pumps.mutantFuse ?? 0.35);
    });
  }

  // A blast that reaches an island sets it off a beat later (not one of its own).
  pumpBlast({ x, z, radius = 0, source } = {}) {
    if (!this.frame || !this.pumps) return;
    this.pumps.forEach((pump, i) => {
      if (pump.blown || pump.fuse >= 0 || source === `pumps${i}`) return;
      const c = frameToWorld(this.frame, this.data.pumps[i].x, this.data.pumps[i].z);
      if (Math.hypot(c.x - x, c.z - z) < radius + this.gc.look.island.length / 2) this.lightPump(i, this.gc.pumps.chainFuse);
    });
  }

  lightPump(i, fuse) {
    const pump = this.pumps[i];
    pump.fuse = fuse;
    const c = this.pumpCentre(i);
    this.combat?.sfx?.play('gasHiss', c);
    this.pumpLitAny = true; // Plan #12
    this.bus.emit('gasStation:pumpLit', { index: i });
  }

  pumpCentre(i) {
    const p = this.data.pumps[i];
    const w = frameToWorld(this.frame, p.x, p.z);
    return { x: w.x, y: this.ground.heightAt(w.x, w.z), z: w.z };
  }

  updatePumps(dt) {
    for (let i = 0; i < (this.pumps?.length ?? 0); i++) {
      const pump = this.pumps[i];
      if (pump.blown || pump.fuse < 0) continue;
      pump.fuse -= dt;
      if (pump.fuse < 0) this.blowPump(i);
    }
  }

  blowPump(i) {
    const pump = this.pumps[i];
    pump.blown = true;
    pump.fuse = -1;
    this.props?.setPumpBlown(i, true);
    const c = this.pumpCentre(i);
    if (this.explosives?.blast) this.explosives.blast(c.x, c.y, c.z, { ...this.cfg.explosives, ...this.gc.pumps.blast }, `pumps${i}`);
    else this.combat?.sfx?.play('explosion', c);
    this.bus.emit('gasStation:pumpBlown', { index: i });
  }

  // ---- the forecourt pack and the arrival ----------------------------------------------------------

  // A handful of citizens hanging about the forecourt, there before Tom
  // gets close enough to see (no rising out of the ground).
  sendPack() {
    this.packSent = true;
    if (!this.enemies) return;
    const n = this.gc.pack.count;
    const spots = this.data.pack.slice(0, n);
    const centre = frameToWorld(this.frame, 0, this.gc.pack.centreZ);
    for (const s of spots) {
      const w = frameToWorld(this.frame, s.x, s.z);
      const out = [];
      this.enemies.spawnPlanned({ type: 'single', count: 1 }, w.x, w.z, { ringMin: 0, ringMax: 1, mix: this.world.variantMixAt(w.x, w.z), mode: 'linger', linger: this.packPost(s, w, centre), rise: false, facing: s.yaw === undefined ? undefined : frameYaw(this.frame, s.yaw), out });
      // Plan #12: unaware until Tom chooses how to open (they saw him through the store and trickled to him).
      for (const z of out) if (this.gc.pack.sight < 1) z.sightScale = this.gc.pack.sight;
      this.pack.push(...out);
    }
    this.packUnaware = this.gc.pack.sight < 1;
    this.sendCop();
  }

  // Dec 22 (stealth): one with a yaw (gasStation.json) stands at its place, facing that way; the rest stroll the forecourt.
  packPost(s, w, centre) {
    if (s.yaw === undefined) return { x: centre.x, z: centre.z, r: this.gc.pack.lingerRadius };
    return { x: w.x, z: w.z, r: 0.5, facing: frameYaw(this.frame, s.yaw) };
  }

  // Nov 24 (Aaron: lure Tom to the police car): a police zombie standing by the road's cruiser.
  sendCop() {
    const pc = this.gc.policeZombie;
    const spot = pc && GasStation.copSpot(this.vehicles?.list ?? [], this.frame, pc, this.vehicles?.data?.types ?? null);
    if (!spot || !this.enemies) return;
    const z = this.enemies.spawnZombie(spot.x, spot.z, { variant: 'police', mode: 'linger', linger: { x: spot.x, z: spot.z, r: pc.linger }, rise: false, facing: spot.facing, authored: 'gasStation' });
    if (z && pc.sight < 1) z.sightScale = pc.sight;
    this.cop = z ?? null;
  }

  // Where it stands (pure): beside the nearest police car within pc.within of the clearing's centre, pc.gap
  // out from whichever flank faces the station, facing the station. null if there's no such car.
  static copSpot(vehicles, frame, pc, types) {
    let car = null;
    let best = pc.within;
    for (const v of vehicles) {
      if (v.type !== 'police') continue;
      const d = Math.hypot(v.x - frame.x, v.z - frame.z);
      if (d < best) [best, car] = [d, v];
    }
    if (!car) return null;
    const halfWidth = (types?.police?.size?.[1] ?? 1.82) / 2;
    const out = halfWidth + pc.gap;
    const lx = Math.cos(car.yaw);
    const lz = -Math.sin(car.yaw);
    const sides = [1, -1].map((s) => ({ x: car.x + lx * out * s, z: car.z + lz * out * s }));
    const spot = sides.sort((a, b) => Math.hypot(a.x - frame.x, a.z - frame.z) - Math.hypot(b.x - frame.x, b.z - frame.z))[0];
    return { ...spot, facing: Math.atan2(frame.x - spot.x, frame.z - spot.z), car };
  }

  // Plan #12: one of them hurt or after him, or a pump lit: they all wake up to him. (Dec 22: not one put down quietly.)
  updatePack(l) {
    if (!this.packUnaware) return;
    const loud = this.pack.some((z) => !z.alive && !z.silenced);
    this.pack = this.pack.filter((z) => z.alive);
    const woke = this.pumpLitAny || loud || this.pack.some((z) => z.mode === 'chase' || z.health < z.maxHealth);
    if (woke) {
      this.packUnaware = false;
      for (const z of this.pack) z.sightScale = 1;
      return;
    }
    // Wyatt, once, as Tom first comes out where he can see them.
    if (!this.packTold && this.arrived && !this.inside(l) && !this.cutscenes?.active && Math.hypot(l.x, l.z - this.gc.pack.centreZ) < this.gc.pack.callAt) {
      this.packTold = true;
      this.dialogue?.play('gas.pack');
    }
  }

  arrive() {
    this.arrived = true;
    this.progress?.setFlag('gasStationVisited');
    this.bus.emit('gasStation:arrived');
    if (!this.packSent) this.sendPack();
    if (!this.cutscenes?.active) this.cutscenes?.play('sweep.gasStation', { anchors: { gasStation: frameAnchor(this.frame) } });
    else this.dialogue?.play('gas.arrive');
  }

  // ---- the first mutant ----------------------------------------------------------------------------

  placeMutant() {
    if (this.mutantState !== 'waiting' || !this.enemies) return;
    const m = this.data.mutant;
    const w = frameToWorld(this.frame, m.x, m.z);
    // Held (it pays Tom no mind) until it wakes; then it comes for him.
    const z = this.enemies.spawnZombie(w.x, w.z, { kind: 'mutant', mode: 'held', linger: { x: w.x, z: w.z, r: 0 }, facing: frameYaw(this.frame, m.yaw) });
    if (!z) return;
    // Its own tuned health (DESIGN.md: beatable close up with the shotgun).
    z.maxHealth = this.gc.mutant.health;
    z.health = z.maxHealth;
    z.state = 'dormant';
    z.timer = 0;
    z.authored = 'gasStation';
    this.mutant = z;
    this.mutantState = 'dormant';
  }

  // A few steps into the shop (and it's in front of him): the moment.
  updateDormant(l) {
    const z = this.mutant;
    if (!z || !z.alive) {
      // Gone without being put down (a pool slot reused): placed again next time Tom's near.
      this.mutant = null;
      this.mutantState = 'waiting';
      return;
    }
    // Shot in its sleep: it's already waking (Zombie.hit).
    if (z.state !== 'dormant') {
      this.mutantState = 'awake';
      this.bus.emit('gasStation:mutant');
      return;
    }
    // Session 15b (Aaron): it's down the west aisle; the moment comes as Tom reaches the aisle's
    // mouth in the centre aisle (it's in plain view down it then), or gets close any other way.
    const w = this.data.wake;
    const m = this.data.mutant;
    // Session 25 (Aaron): it wakes closer: about 2 m (wake.near), or, down
    // its aisle, within wake.aisle of it (no longer at the aisle's mouth).
    const inAisle = this.inside(l) && l.z < w.z && l.z > this.data.building.partitionZ && l.x > w.x0 && l.x < w.x1 && Math.hypot(l.x - m.x, l.z - m.z) < (w.aisle ?? Infinity);
    // (Inside only: it woke through the wall from the forecourt; Aaron.)
    const near = this.inside(l) && l.z > this.data.building.partitionZ && Math.hypot(l.x - m.x, l.z - m.z) < w.near;
    if (!(inAisle || near) || this.cutscenes?.active) return;
    const anchor = { x: z.x, z: z.z, yaw: 0, dy: this.gc.mutant.lookHeight };
    // Nov 16 (Aaron: "I want the gas station mutant to stand, hit Tom back a few steps, then charge forward and
    // use a backhanded swipe to push Tom out of the front door into the fuel pump area outside. This positions
    // Tom best to have the Witch watching cutscene trigger on the Mutant's defeat"): the camera on it (a live
    // target: it moves), its beats are the emits (scriptRise...). Skipped, it all lands where it would have:
    // Tom out on the forecourt, it at the door (Plan #8: it never stays asleep).
    this.cutscenes?.liveTargets?.set('gasMutant', () => {
      const m = this.mutant;
      return m ? { x: m.x, y: m.y + (m.air ?? 0) + 1.9, z: m.z } : { x: z.x, y: z.y + 1.9, z: z.z };
    });
    this.scriptFrom = this.local();
    if (!this.cutscenes?.play('gas.mutant', { anchors: { mutant: anchor }, onDone: () => this.scriptDone() })) this.scriptDone();
  }

  // ---- gas.mutant's beats (Nov 16) ------------------------------------------------------------------

  // A point in the station's frame, in the world.
  at(x, zz) {
    return frameToWorld(this.frame, x, zz);
  }

  // The mutant gliding from where it is to (x, z) in the frame over seconds (its walk turning over if walk).
  slide(x, zz, seconds, walk = false) {
    const z = this.mutant;
    if (!z) return;
    const to = this.at(x, zz);
    this.script = { fromX: z.x, fromZ: z.z, toX: to.x, toZ: to.z, t: 0, seconds, walk };
  }

  updateScript(dt) {
    const s = this.script;
    const z = this.mutant;
    if (!s || !z?.alive) return;
    s.t = Math.min(s.seconds, s.t + dt);
    const k = s.t / s.seconds;
    const e = k * k * (3 - 2 * k);
    const nx = s.fromX + (s.toX - s.fromX) * e;
    const nz = s.fromZ + (s.toZ - s.fromZ) * e;
    if (s.walk) z.walked += Math.hypot(nx - z.x, nz - z.z);
    z.x = nx;
    z.z = nz;
    const p = this.player.position;
    if (Math.hypot(s.toX - s.fromX, s.toZ - s.fromZ) > 0.3) z.facing = Math.atan2(s.toX - s.fromX, s.toZ - s.fromZ);
    else z.facing = Math.atan2(p.x - z.x, p.z - z.z);
    if (s.t >= s.seconds) this.script = null;
  }

  // A beat of its moves, as a puppet (mutantMoves: scripted).
  pose(kind, phase, windup = 0.3) {
    const z = this.mutant;
    if (!z?.alive) return;
    z.state = 'move';
    z.move = { kind, phase, t: 0, windup, scripted: true };
    z.struck = phase !== 'windup';
  }

  scriptRise() {
    const z = this.mutant;
    if (!z || this.mutantState !== 'dormant') return;
    z.wake(this.gc.mutant.riseSeconds ?? 1.0);
    this.combat?.sfx?.play('mutantRoar', z); // Nov 2026: its unfolding roar (the sting's in the cutscene)
    this.mutantState = 'scripted';
    this.bus.emit('gasStation:mutant');
  }

  scriptJabUp() {
    const z = this.mutant;
    if (!z?.alive || this.mutantState !== 'scripted') return;
    // A step in on him, the club coming up.
    const p = this.local();
    const m = this.local(z);
    const d = Math.hypot(p.x - m.x, p.z - m.z) || 1;
    const stop = Math.max(0, d - 1.8);
    this.slide(m.x + ((p.x - m.x) / d) * stop, m.z + ((p.z - m.z) / d) * stop, 0.28);
    this.pose('slam', 'windup', 0.3);
  }

  scriptJab() {
    if (this.mutantState !== 'scripted') return;
    this.pose('slam', 'strike');
    this.combat?.sfx?.play('swipe', this.mutant);
    this.combat?.sfx?.play('hurt'); // Nov 2026: Tom takes it
    // Knocked back down the aisle toward the front (a few steps).
    const sc = this.gc.mutantScript;
    const p = this.local();
    this.jabTo = { x: Math.max(sc.jab.minX, p.x - sc.jab.back), z: sc.jab.z };
    const w = this.at(this.jabTo.x, this.jabTo.z);
    this.player.glideTo(w.x, w.z, sc.jab.seconds, 0.25);
    this.scriptHurt = (this.scriptHurt ?? 0) + sc.jab.damage;
  }

  scriptCharge() {
    if (this.mutantState !== 'scripted') return;
    const j = this.jabTo ?? this.local();
    this.slide(j.x + 1.5, j.z, this.gc.mutantScript.charge.seconds);
    this.pose('backhand', 'windup', this.gc.mutantScript.charge.seconds);
    this.combat?.sfx?.play('mutantGroan', this.mutant); // Nov 2026: its own voice, not a zombie's lunge
  }

  scriptThrow() {
    if (this.mutantState !== 'scripted') return;
    this.pose('backhand', 'strike');
    this.combat?.sfx?.play('swipe', this.mutant);
    const sc = this.gc.mutantScript.thrown;
    const w = this.at(sc.x, sc.z);
    this.player.glideTo(w.x, w.z, sc.seconds, sc.hop);
    this.scriptHurt = (this.scriptHurt ?? 0) + sc.damage;
  }

  scriptFollow() {
    const z = this.mutant;
    if (!z?.alive || this.mutantState !== 'scripted') return;
    // Out through the door after him.
    z.state = 'walk';
    z.move = null;
    const d = this.gc.mutantScript.follow;
    this.slide(d.x, d.z, d.seconds, true);
  }

  // The cutscene's over (or skipped): Tom on the forecourt, it at the door, and the fight's on.
  scriptDone() {
    const z = this.mutant;
    if (this.mutantState === 'dormant') this.scriptRise();
    this.script = null;
    const sc = this.gc.mutantScript;
    const p = this.player;
    const out = this.at(sc.thrown.x, sc.thrown.z);
    if (this.inside(this.local()) || p.glide) {
      p.glide = null;
      const door = this.at(sc.follow.x, sc.follow.z);
      p.teleport(out.x, out.z, Math.atan2(-(door.x - out.x), -(door.z - out.z)));
    }
    if (z?.alive) {
      const l = this.local(z);
      if (this.inside(l) && l.z < sc.follow.z - 0.5) {
        const door = this.at(sc.follow.x, sc.follow.z);
        z.x = door.x;
        z.z = door.z;
      }
      if (z.state === 'move' || z.state === 'dormant' || z.state === 'wake') z.state = 'walk';
      z.move = null;
    }
    // What the two blows cost him (after: nothing lands while a cutscene plays), never the last of him.
    const hurt = this.scriptHurt ?? sc.jab.damage + sc.thrown.damage;
    this.scriptHurt = 0;
    const left = this.combat?.health?.value ?? 100;
    if (this.combat?.hurtPlayer) this.combat.hurtPlayer(Math.max(0, Math.min(hurt, left - sc.leaveAtLeast)), 2);
    if (this.mutantState === 'scripted') this.mutantState = 'awake';
  }

  wakeMutant() {
    const z = this.mutant;
    if (!z || this.mutantState !== 'dormant') return;
    z.wake(this.cfg.mutant.look.wakeSeconds);
    this.combat?.sfx?.play('mutantGroan', z);
    this.mutantState = 'awake';
    this.bus.emit('gasStation:mutant');
  }

  // Plan #13: three body hits and none to the head or its back: Wyatt shouts for the head.
  mutantHit(zombie, part, killed) {
    if (zombie?.kind !== 'mutant' || killed || this.hintsTold.has('head')) return;
    if (part === 'head' || part === 'weak') {
      this.mutantBodyHits = -Infinity;
      return;
    }
    this.mutantBodyHits = (this.mutantBodyHits ?? 0) + 1;
    if (this.mutantBodyHits >= this.gc.mutantHints.bodyHits) {
      this.hintsTold.add('head');
      this.dialogue?.play('mutant.hint.head');
    }
  }

  // Plan #13: Tom behind an awake one, close: Wyatt sees the glow on its back.
  mutantBackHint(z) {
    const h = this.gc.mutantHints;
    if (!h || this.hintsTold.has('back')) return;
    const p = this.player.position;
    const dx = p.x - z.x;
    const dz = p.z - z.z;
    const d = Math.hypot(dx, dz);
    if (d > h.backRange || d < 0.1) return;
    const ahead = (dx * Math.sin(z.facing) + dz * Math.cos(z.facing)) / d;
    if (ahead < -Math.cos((h.backCone * Math.PI) / 180)) {
      this.hintsTold.add('back');
      this.dialogue?.play('mutant.hint.back');
    }
  }

  // Once it's up on its feet it comes for Tom (its charge, as any mutant noticing him).
  updateAwake() {
    const z = this.mutant;
    if (!z || !z.alive) {
      this.mutantDown();
      return;
    }
    this.mutantBackHint(z);
    z.noThrow = this.inside(this.local(z)) || this.inside(); // Dec 23: no prickles thrown down an aisle, where there's no getting out of the way
    if (z.state !== 'wake' && z.mode !== 'chase') {
      const p = this.player.position;
      this.enemies.brain.chase(z, p.x, p.z, this.gc.mutant.memory);
    }
  }

  onKilled(zombie) {
    const i = this.pack.indexOf(zombie);
    if (i >= 0) this.pack.splice(i, 1);
    if (zombie === this.mutant) this.mutantDown();
  }

  mutantDown() {
    if (this.mutantState === 'down') return;
    // Nov 24 (Aaron: "when Tom kills the mutant, he should pause to look at the dead mutant, then the camera
    // should swivel to the Witch"): where it fell; put down outside, she comes a beat after (witch.afterKill),
    // not waiting for him to have been in the store and come back out.
    const body = this.mutant;
    this.bodyAt = body ? { x: body.x, z: body.z } : null;
    if (body && !this.inside(this.local(body)) && !this.witchSeen) this.witchIn = this.gc.witch.afterKill ?? this.gc.witch.delay;
    this.mutantState = 'down';
    this.mutant = null;
    this.progress?.setFlag('gasMutantKilled');
    this.bus.emit('gasStation:mutantDown');
    this.dialogue?.play('gas.mutant.after');
  }

  // ---- the back door -------------------------------------------------------------------------------------

  // Session 15b (Aaron): the stockroom's back door swings open as Tom comes
  // to it (either side), out onto Earl's quad, and shuts behind him.
  updateBackDoor(dt, l) {
    const b = this.data.building;
    const bd = b.backDoor;
    const near = Math.hypot(l.x - bd.x, l.z - b.z0) < this.gc.backDoor.openDistance;
    const before = this.backDoor;
    this.backDoor = Math.max(0, Math.min(1, this.backDoor + ((near ? 1 : -1) * dt) / this.gc.backDoor.swingSeconds));
    if ((before === 0 && this.backDoor > 0) || (before === 1 && this.backDoor < 1)) this.combat?.sfx?.play('door', this.player.position);
    if (this.backDoorCol) this.backDoorCol.off = this.backDoor > 0.4;
    this.props?.setBackDoor(this.backDoor);
  }

  // ---- the witch ------------------------------------------------------------------------------------------

  // Once the mutant's down: the first time Tom's back out on the forecourt
  // after being in the store, a moment later, she's there.
  updateWitch(dt, l) {
    const inside = this.inside(l);
    if (inside) this.wasInside = true;
    if (this.witchSeen || this.mutantState !== 'down') return;
    const b = this.data.building;
    const onForecourt = !inside && l.z > b.z1 && l.z < this.data.forecourt.z1 + 4 && Math.abs(l.x) < this.frame.radius;
    if (this.witchIn < 0) {
      if (this.wasInside && onForecourt) this.witchIn = this.gc.witch.delay;
      return;
    }
    this.witchIn -= dt;
    // Nov 15 (the gas station's dialogue plan, Aaron approved): she waits till nobody's talking (the scanner's
    // chatter, its battery errand being what takes Tom out front), so she lands in quiet.
    if (this.witchIn > 0 || this.cutscenes?.active || this.broadcast?.length || this.dialogue?.subtitles?.busy) return;
    this.showWitch();
  }

  // Dec 22 (the text audit; Aaron's 4f): everything's done in here and he's not been out front: no words for it, her
  // song drifts in from the forecourt.
  updateLure(dt) {
    const due = !this.witchSeen && this.mutantState === 'down' && !this.progress?.has('shelterCall') && ['phone', 'scanner', 'note'].every((id) => this.done.has(id));
    if (!due || this.cutscenes?.active || this.broadcast?.length || this.dialogue?.subtitles?.busy) return;
    this.lureIn = (this.lureIn ?? 1.5) - dt;
    if (this.lureIn > 0) return;
    const l = this.gc.witch.lure;
    this.lureIn = l.every;
    const at = frameToWorld(this.frame, this.data.witch.x, this.data.witch.z);
    this.combat?.sfx?.play('witchSong', { x: at.x, z: at.z, range: l.range });
  }

  showWitch() {
    this.witchSeen = true;
    this.witchIn = -1;
    this.progress?.setFlag('gasWitchSeen');
    this.bus.emit('gasStation:witch');
    const w = this.data.witch;
    const tom = this.player?.position ?? frameToWorld(this.frame, 0, this.data.building.z1 - 4);
    const at = (x, z) => {
      const p = frameToWorld(this.frame, x, z);
      return { ...p, yaw: Math.atan2(tom.x - p.x, tom.z - p.z), dy: this.gc.witch.lookHeight }; // Nov 24: she faces Tom
    };
    const spot = this.witchSpot();
    const run = { x: spot.x + (w.runBy?.x ?? w.runTo.x - w.x), z: spot.z + (w.runBy?.z ?? w.runTo.z - w.z) };
    // Nov 24: the view first rests on the dead mutant (lying where it fell), or, with it out of sight in the
    // store, on the store's door he came out of; then turns to her.
    const body = this.bodyAt && !this.inside(this.local(this.bodyAt)) ? this.bodyAt : frameToWorld(this.frame, this.data.building.door.x, this.data.building.z1);
    const bodyY = this.bodyAt === body ? this.gc.witch.bodyLookHeight : 1.2;
    this.cutscenes?.liveTargets?.set('gasMutantBody', () => ({ x: body.x, y: this.ground.heightAt(body.x, body.z) + bodyY, z: body.z }));
    const done = () => {
      // Plan #5: a few seconds of quiet after she runs before anyone speaks (the gate and the star move at once).
      const q = this.gc.witch.quietAfter ?? 0;
      const gap = this.gc.lineGap;
      if (this.dialogue?.playLater && q > 0) this.dialogue.playLater('gas.witch.ellen', q, () => true);
      else this.dialogue?.play('gas.witch.ellen');
      if (this.done.has('note')) {
        if (this.dialogue?.playLater && q > 0) this.dialogue.playLater('gas.witch.junie', q + gap, () => true);
        else this.dialogue?.play('gas.witch.junie');
      } else this.junieDue = true;
      // Session 17 (Aaron: one idea at a time): the phone a while later, if it's not been tried.
      this.dialogue?.playLater?.('gas.phone.hint', q + 2 * gap, () => !this.done.has('phone'));
      this.checkShelterCall(q + 2 * gap);
    };
    const played = this.cutscenes?.play('gas.witch', {
      anchors: { gasStation: frameAnchor(this.frame), herSpot: at(spot.x, spot.z), herRun: at(run.x, run.z) },
      onDone: done,
    });
    if (!played) done();
  }

  // Nov 24: inside the shop's walls (and keepOutMargin past them), world coordinates.
  inShop(x, z) {
    const l = this.local({ x, z });
    const b = this.data.building;
    const m = this.gc.keepOutMargin ?? 0;
    return l.x > b.x0 - m && l.x < b.x1 + m && l.z > b.z0 - m && l.z < b.z1 + m;
  }

  // Nov 24 (Aaron: "We need to ensure that the witch is visible"): her spot across the road, the first in
  // clear sight from where Tom stands (gasWitchSpot.js), the forecourt's cars where they are now.
  witchSpot() {
    const w = this.data.witch;
    const spots = w.spots ?? [{ x: w.x, z: w.z }];
    const r = this.frame.radius + 15;
    const cars = (this.vehicles?.list ?? []).filter((v) => Math.hypot(v.x - this.frame.x, v.z - this.frame.z) < r).map((v) => this.local(v));
    return pickWitchSpot(this.local(), spots, forecourtBlockers(this.data, this.gc.look, cars), this.gc.witch) ?? spots[0];
  }

  // ---- searches and the things to use ---------------------------------------------------------------

  updateInteraction(dt, input) {
    this.device = input.activeDevice;
    const X = input.activeDevice === 'gamepad' ? 'X' : 'E';
    const best = this.pickPoint();
    const key = best ? best.id : null;
    const done = this.hold.update(dt, key, input.isDown('interact'), best?.seconds ?? 1);
    if (done && best) (best.interaction ? this.use(best) : this.search(best));
    const busy = best?.interaction ? '…' : 'Searching…';
    this.hud.prompt = best ? (this.hold.active ? busy : `Hold ${X}: ${best.label}`) : '';
    this.hud.progress = this.hold.key !== null ? this.hold.progress : 0;
  }

  // The nearest thing in reach to search or use, or null.
  pickPoint() {
    const p = this.player.position;
    // Only inside the store (the walls are thin: don't reach through them).
    if (!this.inside()) return null;
    const reach = this.gc.interactRange;
    let best = null;
    let bestD = reach;
    for (const pt of this.points) {
      if (this.searched.has(pt.id)) continue;
      const d = Math.hypot(pt.x - p.x, pt.z - p.z);
      if (d < bestD) {
        best = pt;
        bestD = d;
      }
    }
    for (const s of this.spots) {
      if (this.done.has(s.id) && s.id !== 'safe') continue; // Session 18 (Aaron): the note's taken (read it again from the ledger)
      if (s.id === 'safe' && this.safeOpen) continue;
      // Dec 22 (the text audit): tried once and dead, it's offered again when he's a battery for it (its clamps hang open).
      if (s.id === 'scanner' && this.done.has('scannerTried') && (this.combat?.inventory?.batteries ?? 0) <= 0) continue;
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      if (d < bestD) {
        best = { ...s, interaction: true, label: this.labelFor(s) };
        bestD = d;
      }
    }
    return best;
  }

  labelFor(s) {
    if (s.id === 'safe' && this.progress?.has('earlCombination')) return "open the safe (Earl's combination)";
    if (s.id === 'scanner' && this.done.has('scannerTried')) return "wire a battery into Earl's scanner";
    return s.label;
  }

  search(pt) {
    this.searched.add(pt.id);
    let any = false;
    for (const g of pt.gives ?? []) any = this.give(g.item, g.amount ?? 1, pt) || any;
    for (const { item, amount } of rollLoot(pt.loot ?? [], this.lootRng)) any = this.give(item, amount, pt) || any;
    if (!any) {
      this.combat?.hud.pickup('Nothing useful');
      this.combat?.sfx.play('denied');
    }
    this.bus.emit('gasStation:searched', { id: pt.id });
  }

  give(item, amount, pt) {
    if (this.combat.takePickup(item, amount)) return true;
    this.combat.pickups.drop(item, amount, pt.x, this.floorY, pt.z, 0);
    return true;
  }

  use(s) {
    const first = !this.done.has(s.id);
    this.done.add(s.id);
    switch (s.id) {
      case 'phone':
        this.combat?.sfx.play('denied');
        if (first) {
          this.dialogue?.play('gas.phone');
          // Session 16 (Aaron): then Earl's radio in the office (unless it's already been tried).
          if (!this.done.has('scanner')) this.dialogue?.play('gas.phone.radio');
        }
        break;
      case 'note':
        this.readNote(first);
        break;
      case 'scanner':
        this.useScanner();
        break;
      case 'safe':
        this.trySafe();
        break;
      default:
        break;
    }
  }

  // Session 18 (Aaron: the gas station's beats were crowded): Earl ran his scanner off a car battery,
  // and it's flat. Without one in Tom's pack: dead, and Wyatt says where to get one (the forecourt's
  // cars). With one: wired in, and the reward's a longer stretch of the military's chatter.
  useScanner() {
    if (!this.combat?.inventory?.useBattery?.()) {
      this.done.delete('scanner');
      this.combat?.sfx.play('denied');
      if (!this.done.has('scannerTried')) {
        this.done.add('scannerTried');
        this.dialogue?.play('gas.scanner.dead');
      }
      return;
    }
    this.done.add('scanner');
    this.combat?.sfx.play('battery');
    this.combat?.sfx.play('radioStatic');
    // Nov 15 (the gas station's dialogue plan): the chatter as overheard radio, a few seconds of static between
    // the bits, and Ellen's word only after it ends (updateBroadcast); not four subtitles in a row.
    this.broadcast = [...this.gc.scannerLines];
    this.broadcastWait = 0;
    this.progress?.setFlag('scannerHeard');
    this.bus.emit('gasStation:scanner');
  }

  // Nov 15: the scanner's chatter, one bit at a time: each waits for the last to finish, then
  // gc.scannerGap seconds of static (the last, Ellen's, gc.scannerAfter).
  updateBroadcast(dt) {
    if (!this.broadcast?.length) return;
    // Out of earshot of Earl's scanner (it's in his stockroom): the rest of the chatter's lost; Ellen's word stays.
    const sc = this.spots?.find((x) => x.id === 'scanner');
    const p = this.player?.position;
    const away = sc && p ? Math.hypot(p.x - sc.x, p.z - sc.z) : 0;
    if (away > this.gc.scannerHear) this.broadcast = this.broadcast.filter((id) => !id.startsWith('gas.scanner.1'));
    // Nov 15 (the joins pass): gone on to the shelter: Ellen's word on it is dropped too (it landed in the fight there).
    if (away > this.gc.scannerReactWithin) this.broadcast = [];
    if (!this.broadcast.length) return;
    if (this.dialogue?.subtitles?.busy || this.cutscenes?.active) {
      this.broadcastWait = this.broadcast.length === 1 ? this.gc.scannerAfter : this.gc.scannerGap;
      return;
    }
    this.broadcastWait -= dt;
    if (this.broadcastWait > 0) return;
    const id = this.broadcast.shift();
    if (this.broadcast.length || id.startsWith('gas.scanner.1')) this.combat?.sfx.play('radioStatic');
    this.dialogue?.play(id);
    this.broadcastWait = this.gc.scannerGap;
  }

  // Earl's note: Session 16 (Aaron), read in close-up (ui/PaperNote.js);
  // the family speak once it's put down. (Without a screen for it, its
  // words go in the subtitle strip as before.)
  readNote(first) {
    const after = () => this.noteRead(first);
    // Session 18 (Aaron): A takes it, and it's gone from the desk.
    this.props?.setNoteTaken(true);
    const read = () => {
      if (this.paper?.open('earlNote', { onClose: after, device: this.device, take: true })) return;
      this.dialogue?.play('gas.note', {}, false); // read on the spot: no radio crackle
      after();
    };
    // Session 20 (Aaron): its inspect card first: read it now, or keep it for the ledger.
    if (first && this.card?.show('earlNote', { read, keep: after }, this.device)) return;
    read();
  }

  noteRead(first) {
    if (!first) return;
    this.lore?.give('earlNote'); // Session 17 (Aaron): taken: hand it in at the ledger to read it again any time
    this.progress?.setFlag('earlNoteRead');
    this.bus.emit('gasStation:note');
    if (this.junieDue) {
      this.junieDue = false;
      this.dialogue?.play('gas.witch.junie');
    }
    this.checkShelterCall();
  }

  // Session 15b (Aaron): with the witch seen and Earl's note read, the
  // family send Tom out to the Pruitts' shelter (its spur opens), and say
  // more as he leaves: the shovel by the cabin's door, and that it's a weapon.
  checkShelterCall(after = 0) {
    if (!this.witchSeen || !this.done.has('note') || this.progress?.has('shelterCall')) return;
    this.progress?.setFlag('shelterCall');
    this.shelterTalk = true;
    // Session 15b (Aaron): it's a long way to the Pruitts' gate: take Earl's quad. Session 17: on its own, a little later.
    // (Round 2: the quad is Tom's own, in the station's garage from the start: Wyatt's 'take Earl's quad' is gone.)
    this.quadTold = true;
  }

  updateShelterTalk(l) {
    if (!this.shelterTalk || this.cutscenes?.active) return;
    if (Math.hypot(l.x, l.z) < this.frame.radius + this.gc.shelterTalkDistance) return;
    this.shelterTalk = false;
    const shovel = this.combat?.weapons.has('shovel');
    this.dialogue?.play(shovel ? 'gas.shovel.have' : 'gas.shovel');
    if (shovel && !this.weaponTold) {
      this.weaponTold = true;
      this.dialogue?.play('shovel.weapon');
    }
  }

  // The gun safe: locked until Tom has Earl's combination (the storm
  // shelter, Session 16). Then the hunting rifle, empty (its rounds are at
  // the outpost; any already found load into it).
  trySafe() {
    if (!this.progress?.has('earlCombination')) {
      this.combat?.sfx.play('denied');
      this.notify?.("Locked. A heavy combination dial. A shovel or a shotgun won't touch it.");
      return;
    }
    this.safeOpen = true;
    this.combat?.sfx.play('loaded');
    const id = this.gc.safe.weapon;
    this.combat.giveWeapon(id, 0);
    // Empty: no rounds came with it.
    const w = this.combat.weapons;
    const st = w.states[id];
    if (st) {
      const stored = w.ammoRounds(w.ammoType(id)) ?? 0;
      st.mag = 0;
      w.pools[w.ammoType(id)].rounds = Math.max(0, stored - (this.cfg.weapons[id].startReserve ?? 0));
    }
    // Round 2 (Aaron): and an old lever-action behind it, the one Earl once let Wyatt shoot: Wyatt's, for the tower.
    // Aaron (Nov 14: "another rifle that doesn't have a model and doesn't go in your inventory... a bit
    // confusing"): it's a thing Tom carries now, with its own card: Earl's lever-action, for Wyatt.
    // (Nov 15: no pickup line: the hunting rifle's card says it's empty.)
    // Nov 15 (Aaron: one card for both was confusing: "this rifle isn't for you", then you've got a rifle): two
    // cards, the hunting rifle (Tom's), then the present for Wyatt.
    this.card?.show('huntingRifle', { ok: () => {} }, this.device);
    if (this.lore?.give('leverRifle')) this.card?.show('leverRifle', { ok: () => {} }, this.device);
    this.progress?.setFlag('wyattRifle');
    this.progress?.setFlag('rifleClaimed');
    this.dialogue?.play('gas.safe.open'); // (Nov 15: cut: the card says it)
    this.dialogue?.play('gas.safe.lever');
  }

  // ---- saving ------------------------------------------------------------------------------------------

  saveState() {
    return {
      searched: [...this.searched],
      done: [...this.done],
      arrived: this.arrived,
      pack: this.packSent,
      mutant: this.mutantState === 'down' ? 'down' : 'waiting',
      witch: this.witchSeen,
      junie: this.junieDue,
      safe: this.safeOpen,
      shelterTalk: this.shelterTalk,
      weaponTold: this.weaponTold,
      quadTold: this.quadTold,
      pumps: this.pumps?.map((p) => (p.blown ? 1 : 0)), // Session 18
    };
  }

  // A save with the mutant still up brings it back crouched where it was
  // (it's placed again as Tom comes near); the forecourt pack isn't saved.
  loadState(d) {
    if (!d) return;
    this.searched = new Set(d.searched ?? []);
    this.done = new Set(d.done ?? []);
    this.props?.setNoteTaken(this.done.has('note'));
    this.arrived = Boolean(d.arrived);
    this.packSent = false;
    this.pack = [];
    this.packUnaware = false; // Plan #12
    this.hintsTold = new Set(); // Plan #13
    this.mutantBodyHits = 0;
    this.packTold = false;
    this.pumpLitAny = false;
    this.mutant = null;
    this.mutantState = d.mutant === 'down' ? 'down' : 'waiting';
    this.witchSeen = Boolean(d.witch);
    this.junieDue = Boolean(d.junie);
    this.safeOpen = Boolean(d.safe);
    this.shelterTalk = Boolean(d.shelterTalk);
    this.weaponTold = Boolean(d.weaponTold);
    this.quadTold = Boolean(d.quadTold);
    // Back to the forecourt with the pack gone (it was dealt with, or it will be again).
    if (d.pack) this.packSent = this.mutantState === 'down';
    // Session 18: blown pumps stay blown (a lit fuse in the save goes up as it loads: counted blown).
    this.pumps = (this.data.pumps ?? []).map((_, i) => ({ hurt: 0, fuse: -1, blown: Boolean(d.pumps?.[i]) }));
    this.pumps.forEach((p, i) => this.props?.setPumpBlown(i, p.blown));
  }

  // ---- debug -----------------------------------------------------------------------------------------

  addDebugItems(menu) {
    if (!this.frame) return;
    const cat = menu.category(DEBUG.firstDay);
    // Nov 16: a start point for the mutant's new cutscene (from any run that hasn't put it down yet).
    cat.addItem('Nov 16 start: the gas station, its mutant asleep down the aisle', () => {
      this.progress?.setFlag('day2');
      if (this.mutantState === 'down') return this.notify?.('Its mutant is down this run: start a New Run first');
      const w = frameToWorld(this.frame, 1.6, 4);
      const door = frameToWorld(this.frame, 1.6, -3);
      this.player.teleport(w.x, w.z, Math.atan2(-(door.x - w.x), -(door.z - w.z)));
      this.notify?.('The gas station: in through the door, down the right-hand aisle');
    });
    const f = this.frame;
    const b = this.data.building;
    const tp = (x, z, facing, text) => () => {
      const w = frameToWorld(f, x, z);
      this.player.teleport(w.x, w.z, facing);
      this.notify(text);
    };
    cat.addItem('Gas station: teleport to the forecourt (facing the store)', tp(b.door.x, 8, Math.atan2(f.fx, f.fz), 'On the gas station forecourt'));
    cat.addItem('Gas station: set the pumps off (the nearest island)', () => {
      const p = this.player.position;
      let best = -1;
      let bestD = Infinity;
      this.pumps.forEach((pump, i) => {
        const c = this.pumpCentre(i);
        const d = Math.hypot(c.x - p.x, c.z - p.z);
        if (!pump.blown && pump.fuse < 0 && d < bestD) {
          best = i;
          bestD = d;
        }
      });
      if (best >= 0) this.lightPump(best, this.gc.pumps.fuse);
      this.notify(best >= 0 ? 'A pump island is lit' : 'No pumps left to blow');
    });
    cat.addItem('Gas station: teleport inside the door', tp(b.door.x, b.z1 - 0.8, Math.atan2(f.fx, f.fz), 'Inside the gas station door'));
    cat.addItem('Gas station: teleport to the office', tp(b.officeDoor.x, b.partitionZ - 1, Math.atan2(f.fx, f.fz), "In Earl's office"));
    cat.addItem('Gas station: teleport to the trail in from the campsite', tp(0, -f.radius - 4, Math.atan2(-f.fx, -f.fz), 'Behind the gas station, on the trail in'));
    cat.addItem('Gas station: wake the mutant now', () => {
      if (this.mutantState === 'waiting') this.placeMutant();
      this.wakeMutant();
    });
    cat.addItem('Gas station: the witch now', () => {
      this.mutantState = 'down';
      this.witchSeen = false;
      this.showWitch();
    });
    cat.addItem(() => `Gas station: give Earl's combination (${this.progress?.has('earlCombination') ? 'have it' : 'not yet'})`, () => this.progress?.setFlag('earlCombination'));
    cat.addItem('Gas station: reset it (as Tom first finds it)', () => {
      for (const z of this.pack) if (z.alive) this.enemies.damage(z, 1e6, 'body', {}, z, z);
      if (this.mutant?.alive) this.enemies.damage(this.mutant, 1e6, 'body', {}, this.mutant, this.mutant);
      this.reset();
      this.notify('The gas station is as Tom first finds it (the cars as they are)');
    });
  }

  overlayLine() {
    if (!this.frame) return '';
    return `gas ${this.arrived ? 'visited' : 'unvisited'} pack ${this.pack.filter((z) => z.alive).length} mutant ${this.mutantState} searched ${this.searched.size}/${this.points.length} ${[...this.done].join(',')}${this.witchSeen ? ' witch-seen' : ''}`;
  }

  dispose() {
    for (const off of this.unsubscribers ?? []) off();
    this.props?.dispose();
  }
}
