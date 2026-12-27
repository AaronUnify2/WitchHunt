// The ranger station (M5, DESIGN.md "The ranger station"): the compound
// against the cliff and everything that defends it.
//  - Layout (stationLayout.js): a chain-link fence of 12 segments and a
//    gate, the cabin with its front door and fortified comms room, the
//    lookout tower, the turret pad and the fence box.
//  - State (StationState.js): every defence's health, the fence's charge,
//    barricades, spike traps, floodlights, the turret; security rating.
//  - Siege: zombies near the station follow siegeRouting.js through the
//    fence and doors and claw whatever is in the way (EnemyManager calls
//    our route hook). A charged fence zaps them (damage and a stun) at a
//    cost in charge. If one gets into the comms room, the family are
//    lost: the run ends.
//  - Defences: the gate and doors open themselves for the player; spike
//    traps bite and slow; the turret (Turret.js) really fires.
//  - Hold interact (X / E): repair the fence, gate and doors, build
//    barricades, fit batteries at the fence box, install and load the
//    turret, climb the tower (reveals the map round it), open the ledger.
//  - The ledger (ui/Ledger.js): one place to manage it all.
//  - M6: while the player is away, NightWatch resolves each attack by the
//    margin table and plays it out on the real defences until dawn
//    (attackStart(), attackCosts(), attackDamage()); the turret doesn't
//    really fire then (its rounds turn into kills).
//
// Events: 'station:breached' { barrier }, 'station:repaired' { barrier },
// 'station:overrun', 'station:battery' { charge }, 'station:climbed' (M9.2).

import { stationLayout, zoneOf, angleOf, plainName } from './stationLayout.js';
import { StationState, passable, TURRET_MODES } from './StationState.js';
import { routeTo } from './siegeRouting.js';
import { ammoDamage, secondsOfFire } from './turretMath.js';
import { Turret } from './Turret.js';
import { HoldAction } from '../player/HoldAction.js';
import { segmentCollider } from '../world/collision.js';
import { StationRenderer } from '../render/StationRenderer.js';
import { FencePoster } from './fencePoster.js';
import { Ledger } from '../ui/Ledger.js';
import { DEBUG, ENEMY_TABS } from '../debug/DebugMenu.js';
import { buildFencePlan } from './fencePlan.js';
import { sharpenOffer, edgeWord } from '../combat/chainsawState.js';

const AMMO_NAMES = { pistol: 'pistol rounds', rifle: 'service rifle rounds', shotgun: 'shotgun shells', alienShells: 'alien shells' };

// Session 32: is the first aid box offered? Once Tom's hurt, or once he's been away from it (not while he
// still stands where the game put him, beside it). Pure.
export function aidBoxOffered(hurt, beenAway) {
  return Boolean(hurt || beenAway);
}

// How far from the box counts as having stepped away (metres): well past its own reach.
export function aidBoxClear(sc) {
  return (sc.interactRange ?? 1.6) + 1.2;
}

export class Station {
  constructor(cfg, rng, bus) {
    this.cfg = cfg;
    this.sc = cfg.station;
    this.rng = rng;
    this.bus = bus;
  }

  // ctx: { root, world, combat, player, colliders, mapUi, notify(text) }.
  init(scene, ctx) {
    const sc = this.sc;
    this.world = ctx.world;
    this.ground = ctx.world.ground;
    this.combat = ctx.combat;
    this.enemies = ctx.combat.enemies;
    this.player = ctx.player;
    this.mapUi = ctx.mapUi;
    this.notify = ctx.notify;
    this.layout = stationLayout(ctx.world.home, this.ground, sc.layout);
    this.state = new StationState(sc, this.layout);
    this.state.init();
    this.nightSeconds = this.cfg.clock.phases.find((p) => p.name === 'night')?.seconds ?? 360;
    this.time = 0;
    this.overrunEnabled = sc.siege.overrun;
    this.abstract = false; // M6: set by NightWatch while the player is away
    this.overrunDone = false;
    this.gateLocked = false; // Session 15b: Day 1, until the tower (set by FirstDay each frame)
    this.towerRifleLocked = false; // Session 15b: Day 1's daytime (set by FirstDay): it's Night 1's beat
    this.shovelLocked = false; // Session 15b: until Night 1's clip (set by FirstDay)
    this.clawing = 0; // swipes at the defences in the last second (overlay)
    this.clawCount = 0;
    this.clawTimer = 0;
    this.stripTimer = 0;

    this.buildColliders(ctx.colliders);
    this.turret = new Turret({
      cfg: this.cfg,
      state: this.state,
      layout: this.layout,
      enemies: this.enemies,
      colliders: ctx.colliders,
      ground: this.ground,
      fx: this.combat.fx,
      sfx: this.combat.sfx,
      bus: this.bus,
      rng: this.rng.fork('turret'),
    });
    this.turret.init();
    this.renderer = new StationRenderer(sc, this.rng.fork('station-look'), { cfg: this.cfg.family, ids: this.cfg.story.family, shovel: this.cfg.viewModel.shovel.look });
    this.renderer.propsWeather = this.cfg.props?.weather ?? null; // Round 2: the garage is weathered like the sets
    this.renderer.init(scene, this.layout, this.ground, this.state, this.floorY);
    this.ledger = new Ledger(this.cfg.ledger, this.bus);
    this.ledger.init(ctx.root, () => this.ledgerPages(), () => this.ledgerSummary());
    this.ledger.night = () => this.clock?.phase === 'night'; // (it said the night went on while he read by day)
    // Nov 14 (Aaron): the station plan on the cabin wall, live, held X at to open the fence plan (fencePoster.js).
    if (this.layout.cabin.poster && sc.poster) {
      this.poster = new FencePoster(sc.poster, this.layout.cabin.poster);
      this.poster.init(scene, this.floorY, () => buildFencePlan(this), () => ({ scrap: this.combat.inventory.scrap, charge: Math.round(this.state.charge), capacity: this.state.capacity, batteries: this.combat.inventory.batteries }));
    }
    this.hold = new HoldAction(sc.hold.releaseDrain);
    this.hold.init();
    this.hud = { prompt: '', progress: 0 }; // read by Combat's HUD each frame
    this.blockers = []; // M8: prompt sources that take interact first (talking to the family)
    this.pageSources = []; // functions returning more ledger pages (NightWatch's forecast, M8's monitors)

    const fam = this.layout.cabin.commsCentre;
    this.routeHook = {
      x: fam.x,
      z: fam.z,
      baseRadius: sc.siege.baseRadius,
      routeRadius: sc.siege.baseRadius + 10,
      reach: sc.siege.reach,
      route: (fx, fz, tx, tz, out) => routeTo(this.layout, this.state, sc, fx, fz, tx, tz, out),
    };
    this.enemies.station = this.routeHook;
    this.wireEvents();
  }

  wireEvents() {
    const { bus } = this;
    this.unsubscribers = [
      bus.on('enemy:strikeDefence', (e) => this.onStrike(e)),
      bus.on('player:hurt', () => this.hold.interrupt()),
      bus.on('player:respawned', () => this.reset()),
      // Dec 18 (the opening): a cutscene puts an emergency alert on the comms room's monitors; it ends with it.
      // Dec 21: one marked keep stays on past its own cutscene, till the next one ends (Tom's first look from the tower).
      bus.on('station:crawl', (spec) => {
        this.crawlKept = Boolean(spec?.keep);
        this.renderer.setCrawl?.(spec?.on === false ? null : spec);
      }),
      // Dec 21 (the aliens' Western): a cutscene slides the gate open in the picture (from, seconds); it ends with it.
      bus.on('station:gate', (spec) => this.renderer.setGateShown?.(spec)),
      bus.on('cutscene:ended', () => {
        if (!this.crawlKept) this.renderer.setCrawl?.(null);
        this.crawlKept = false;
        this.renderer.setGateShown?.(null);
      }),
    ];
  }

  // A fresh station for "try again".
  reset() {
    this.crawlKept = false;
    this.renderer.setCrawl?.(null);
    this.state.init();
    this.turret.reset();
    this.overrunDone = false;
    this.hold.init();
    this.ledger.close();
    this.syncColliders();
  }

  // ---- colliders ---------------------------------------------------------------

  buildColliders(grid) {
    const sc = this.sc;
    const L = sc.layout;
    const t = L.colliderThickness;
    const g = this.ground;
    const c = this.layout.cabin;
    // The cabin sits level on its highest corner.
    const corners = [
      [c.x - c.halfW, c.z - c.halfD],
      [c.x + c.halfW, c.z - c.halfD],
      [c.x - c.halfW, c.z + c.halfD],
      [c.x + c.halfW, c.z + c.halfD],
    ].map(([x, z]) => g.heightAt(x, z));
    this.floorY = Math.max(...corners) + 0.12;
    const low = Math.min(...corners) - 0.5;
    this.barrierColliders = new Map();
    const add = (barrier, pieces, base, top, blocksShots) => {
      const list = [];
      for (const p of pieces) {
        for (const q of split(p, L.panelLength)) {
          const col = segmentCollider(q.ax, q.az, q.bx, q.bz, t, base, top, blocksShots);
          col.glare = true; // Session 16 (Aaron): the torch dims up close on the fence too (shots still go through it)
          grid.insert(col);
          list.push(col);
        }
      }
      // By id, not by object: "try again" rebuilds the barriers (state.init()),
      // and colliders keyed to the old objects never followed the new ones
      // (Aaron's M5 test: after a death the fence and doors stayed shut).
      if (barrier) this.barrierColliders.set(barrier.id, list);
      return list;
    };
    const s = this.state;
    const heightAround = (pieces) => Math.min(...pieces.map((p) => Math.min(g.heightAt(p.ax, p.az), g.heightAt(p.bx, p.bz))));
    this.layout.segments.forEach((seg, i) => {
      const base = heightAround(seg.pieces) - 0.5;
      // Chain-link glares like the gate: the torch dims on it up close (Aaron, M6).
      for (const col of add(s.segments[i], seg.pieces, base, base + 0.5 + L.fenceHeight, false)) col.glare = true;
      const bb = heightAround(seg.barricade.pieces) - 0.5;
      add(s.segments[i].barricade, seg.barricade.pieces, bb, bb + 1.8, true);
    });
    const gb = heightAround(this.layout.gate.pieces) - 0.5;
    // The gate's solid frame dims the torch up close (shots still pass through).
    for (const col of add(s.gate, this.layout.gate.pieces, gb, gb + 0.5 + L.fenceHeight, false)) col.glare = true;
    const top = this.floorY + c.wallHeight;
    add(null, c.walls, low, top, true);
    add(s.doors.front, [c.frontDoor.line], low, top, true);
    add(s.doors.comms, [c.commsDoor.line], low, top, true);
    // Small solid things: the desk, tower legs, turret pad, fence box, family.
    const d = c.desk;
    add(null, [{ ax: d.x - 0.8, az: d.z, bx: d.x + 0.8, bz: d.z }], low, this.floorY + 0.8, true);
    // Session 13: the furniture, each a bar along its long side.
    for (const f of c.furniture) {
      const along = f.w >= f.d;
      const half = (along ? f.w : f.d) / 2;
      const seg = along ? { ax: f.x - half, az: f.z, bx: f.x + half, bz: f.z } : { ax: f.x, az: f.z - half, bx: f.x, bz: f.z + half };
      add(null, [seg], low, this.floorY + f.h, true);
    }
    const tw = this.layout.tower;
    const legs = tw.legSpread;
    // Each has a top, so shots (the turret's own included) pass over it.
    const solid = (x, z, r, height) => grid.insert({ x, z, r, base: g.heightAt(x, z) - 0.5, top: g.heightAt(x, z) + height });
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) solid(tw.x + dx * legs, tw.z + dz * legs, 0.15, tw.height);
    const pad = this.layout.turretPad;
    solid(pad.x, pad.z, 0.55, 0.3);
    // Round 2: the garage: its back and end walls, its front posts, the workbench.
    const G = this.layout.garage;
    if (G) {
      const gy = g.heightAt(G.x, G.z);
      add(null, G.walls, gy - 0.5, gy + G.backHeight, true);
      for (const p of G.posts) solid(p.x, p.z, 0.16, G.frontHeight);
      const b = G.bench;
      const e0 = G.local(b.lx - b.w / 2, b.lz);
      const e1 = G.local(b.lx + b.w / 2, b.lz);
      add(null, [{ ax: e0.x, az: e0.z, bx: e1.x, bz: e1.z }], gy - 0.5, gy + b.h, true);
    }
    // Glare-only shapes (bodies walk through, shots pass): the torch dims on
    // them up close, as it does on rocks and signs (Aaron's M5 test: the
    // turret and the tower's railing glared).
    const padY = g.heightAt(pad.x, pad.z);
    this.turretGlare = { x: pad.x, z: pad.z, r: 0.5, base: padY + 0.8, top: padY + 2, noBody: true, glareOnly: true, off: true };
    grid.insert(this.turretGlare);
    const towerTop = g.heightAt(tw.x, tw.z) + tw.height;
    const h = tw.half;
    const rail = [
      [-h, -h, h, -h],
      [h, -h, h, h],
      [h, h, -h, h],
      [-h, h, -h, -h],
    ];
    for (const [ax, az, bx, bz] of rail) {
      const col = segmentCollider(tw.x + ax, tw.z + az, tw.x + bx, tw.z + bz, 0.1, towerTop - 0.1, towerTop + 1.1, false);
      col.glare = true;
      col.glareOnly = true;
      col.noBody = true;
      grid.insert(col);
    }
    // Session 10b (Aaron: the tower still glared): its corner posts too.
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      grid.insert({ x: tw.x + dx * h, z: tw.z + dz * h, r: 0.08, base: towerTop, top: towerTop + 2.6, noBody: true, glareOnly: true });
    }
    // And the ladder (Aaron: it still glared): a thin slab over its rails and
    // rungs, which lean from the ladder spot in to the platform's edge.
    const lad = this.layout.tower.ladder;
    const ladZ = (lad.z + tw.z + h) / 2;
    const ladder = segmentCollider(lad.x - 0.3, ladZ, lad.x + 0.3, ladZ, (lad.z - tw.z - h) / 2 + 0.05, g.heightAt(lad.x, lad.z) - 0.1, towerTop, false);
    ladder.glare = true;
    ladder.glareOnly = true;
    ladder.noBody = true;
    grid.insert(ladder);
    const box = this.layout.fenceBox;
    solid(box.x, box.z, 0.35, 1.3);
    // Session 26: kept, so someone who isn't there (Junie, taken) can be walked through (setPresent).
    this.familyColliders = c.family.map((f) => {
      const col = { x: f.x, z: f.z, r: 0.25, base: this.floorY - 0.5, top: this.floorY + 1.7, off: false };
      grid.insert(col);
      return col;
    });
    // Round 2, step 5: and where they stand at their stations (Ellen at her board, Junie at the monitors):
    // off until they're there (placeFamily with spot.solid).
    this.stationColliders = [c.board?.stand, null, c.junieSpot].map((f) => {
      if (!f) return null;
      const col = { x: f.x, z: f.z, r: 0.25, base: this.floorY - 0.5, top: this.floorY + 1.7, off: true };
      grid.insert(col);
      return col;
    });
    this.syncColliders();
  }

  // Broken, unbuilt or open barriers let bodies through. Session 15b:
  // while the gate's locked on Day 1, a fence panel that's down still
  // stops Tom (from inside; the dead walk through as ever).
  syncColliders() {
    const penned = this.penned();
    for (const b of this.state.barriers()) {
      const list = this.barrierColliders.get(b.id);
      if (!list) continue;
      const off = passable(b);
      const pen = off && penned && (b.kind === 'fence' || b.kind === 'gate');
      for (const col of list) {
        col.off = off && !pen;
        col.playerOnly = pen;
      }
    }
  }

  // Session 15b: is Tom shut in (the gate locked, and he's inside the fence)?
  // Caught outside (an old save), he can still come in.
  penned() {
    if (!this.gateLocked || !this.player) return false;
    return zoneOf(this.layout, this.player.position.x, this.player.position.z) >= 1;
  }

  // Session 15b (Aaron): the service rifle on the tower, while Tom hasn't got one.
  get rifleOnTower() {
    const r = this.sc.towerRifle;
    return Boolean(r) && !this.combat.weapons.has(r.weapon);
  }

  // Session 15b (Aaron): the shovel by the cabin's front door, while Tom hasn't got one.
  get shovelAtDoor() {
    const s = this.sc.shovelByDoor;
    return Boolean(s) && !this.combat.weapons.has(s.weapon);
  }

  // Session 16 (Aaron): the first aid box on the comms room's wall, by its
  // door (render/stationInterior.js draws it): 2 first aid kits in it.
  // Session 20 (Aaron): it also holds the kits that didn't fit in Tom's
  // healing pool (StationState.aidBox); taking from it fills the pool.
  aidBoxSpot() {
    const c = this.layout.cabin;
    return { x: c.commsDoor.x - c.commsDoor.width / 2 - 0.45, z: c.commsDoor.z - 0.6 }; // in front of it, in the comms room
  }

  // The kits waiting in the box, e.g. "2 first aid kits, 1 alien med kit".
  aidBoxText() {
    const kinds = this.cfg.inventory.healing.kits;
    return Object.entries(this.state.aidBox)
      .filter(([, n]) => n > 0)
      .map(([kind, n]) => `${n} ${kinds[kind]?.name ?? kind}${n === 1 ? '' : 's'}`)
      .join(', ');
  }

  // quiet: no toast or sound (Skip intro).
  takeAidBox(quiet = false) {
    const inv = this.combat.inventory;
    const box = this.state.aidBox;
    let got = 0;
    // The biggest kits first, so the pool carries the most it can.
    const kinds = this.cfg.inventory.healing.kits;
    const order = Object.keys(box).sort((a, b) => (kinds[b]?.heal ?? 0) - (kinds[a]?.heal ?? 0));
    for (const kind of order) {
      const n = inv.addKits(kind, box[kind]);
      box[kind] -= n;
      got += n;
    }
    if (got === 0) return 'Your healing is full';
    this.progress?.setFlag('aidBoxTaken');
    if (quiet) return null;
    const left = this.state.aidBoxCount;
    this.combat.hud.pickup(`Healing: ${inv.healing} (D-pad right to heal)${left ? `. ${left} left in the box` : ''}`);
    this.combat.sfx.play('pickup');
    return null;
  }

  // Session 25: the plane's cell into the fence box (the fence holds more, and it charges).
  fitPlaneCell() {
    this.state.fitPowerCell('planeCell');
    this.progress?.setFlag('planeCellFitted');
    this.renderer.pulseWire();
    this.combat.sfx.play('pickup');
    return null; // (the wire says it)
  }

  // Build queue item 5: the ship's core into the fence box. Part Two: it's what starts the mega night
  // (encounters/MegaNight.js), so it saves first, with the core still in his hands.
  fitShipCore() {
    const p = this.player?.position;
    if (p) this.bus.emit('checkpoint:here', { label: 'the station', x: p.x, z: p.z, yaw: this.player.yaw });
    this.state.fitPowerCell('shipCore');
    this.progress?.setFlag('shipCoreFitted');
    this.renderer.pulseWire();
    this.combat.sfx.play('pickup');
    this.bus.emit('station:shipCore');
    return null;
  }

  // Session 20 (Aaron): where Save and quit puts Tom back: in the cabin's
  // main room, facing the front door (config.station.safePoint: from the cabin's centre).
  safePoint() {
    const c = this.layout.cabin;
    const s = this.sc.safePoint;
    return { x: c.x + s.at[0], z: c.z + s.at[1], yaw: s.yaw };
  }

  // Session 20 (Aaron): the gun rack on the comms room's east wall
  // (render/stationInterior.js draws it). Session 25 (Aaron: Tom carries every
  // gun; "we'll keep the gun rack in the room because it's cool"): it shows the
  // guns he's found; nothing's stored on it.
  rackSpot() {
    const c = this.layout.cabin;
    const r = this.sc.gunRack;
    return { x: c.x + c.halfW - r.standOff, z: c.z + r.z };
  }

  // Session 28: the workbench in the main room (config.station.workbench): where Tom stands at it.
  // Round 2 (Aaron): it's out in the garage now (layout.garage.bench).
  benchSpot() {
    const G = this.layout.garage;
    if (G) return { x: G.bench.stand.x, z: G.bench.stand.z };
    const f = this.layout.cabin.furniture.find((x) => x.id === 'workbench');
    return f ? { x: f.x, z: f.z + f.d / 2 + this.sc.workbench.standOff } : null;
  }

  // What the bench offers now: { key, prompt, busy, seconds, act } (act null: only to read).
  benchOffer(X) {
    const wb = this.sc.workbench;
    const saw = this.chainsaw ?? this.combat.chainsaw; // combat/Chainsaw.js (Game hands it to Combat)
    if (!saw?.owned) return null; // Dec 22 (the text audit): no prompt till there's something to do at it
    const offer = sharpenOffer(wb, saw.state.sharp, this.combat.inventory.scrap);
    const edge = edgeWord(saw.state.sharp);
    if (!offer.needed) return { key: 'workbench', prompt: `The workbench: the chainsaw's chain is sharp`, act: null };
    if (!offer.can) return { key: 'workbench', prompt: `The workbench: the chain's ${edge}. Sharpening it takes ${wb.scrap} scrap (you have ${this.combat.inventory.scrap})`, act: null };
    return { key: 'workbench', prompt: `Hold ${X}: sharpen the chainsaw's chain (${wb.scrap} scrap; it's ${edge})`, busy: 'Filing each tooth…', seconds: wb.seconds, act: () => this.sharpenChain(), stroke: wb.stroke };
  }

  sharpenChain() {
    const wb = this.sc.workbench;
    if (!this.combat.inventory.spendScrap(wb.scrap)) return null;
    (this.chainsaw ?? this.combat.chainsaw).sharpen();
    this.combat.sfx.play('sharpened', this.benchSpot());
    this.combat.hud.pickup("The chain's sharp again");
    this.bus.emit('station:sharpened');
    return null;
  }

  // Where it leans: { x, z } (outside the front wall, east of the door).
  shovelSpot() {
    const G = this.layout.garage;
    if (G) return { x: G.shovel.x, z: G.shovel.z }; // Round 2 (Aaron): in the garage, by the workbench
    const d = this.layout.cabin.frontDoor;
    const a = this.sc.shovelByDoor.at;
    return { x: d.x + a[0], z: d.z + a[1] };
  }

  takeShovel() {
    const id = this.sc.shovelByDoor.weapon;
    this.combat.giveWeapon(id);
    this.combat.hud.pickup(this.cfg.weapons[id].name); // (Dec 27: "dig up sigils" meant nothing yet; the prompt at the first one says it)
    this.combat.sfx.play('pickup');
    this.bus.emit('station:shovel');
    return null;
  }

  takeTowerRifle() {
    const id = this.sc.towerRifle.weapon;
    this.combat.giveWeapon(id);
    const w = this.combat.weapons;
    const rounds = (w.states[id]?.mag ?? 0) + (w.ammoRounds(w.ammoType(id)) ?? 0);
    this.combat.hud.pickup(`${this.cfg.weapons[id].name} (${rounds} rounds)`);
    this.combat.sfx.play('loaded');
    this.bus.emit('station:rifle');
    return null;
  }

  // ---- siege ------------------------------------------------------------------

  onStrike({ zombie, barrier, damage }) {
    const s = this.state;
    const at = { x: zombie.viaX, z: zombie.viaZ };
    this.clawCount++;
    barrier.lastHit = this.time;
    const metal = barrier.kind === 'fence' || barrier.kind === 'gate';
    this.combat.sfx.play(metal ? 'fenceHit' : 'doorHit', { ...at, range: this.sc.siege.heard.claw }); // Dec 22: across the yard
    // Session 18 (Aaron): the fence zaps through a barricade in front of it (while its panel stands).
    const throughBarricade = barrier.kind === 'barricade' && (s.segments[barrier.index]?.health ?? 0) > 0;
    if ((metal || throughBarricade) && s.powered) this.zap(zombie);
    if (s.damage(barrier, damage * this.sc.siege.strikeScale)) this.onBreak(barrier);
  }

  // The electric fence bites: damage, a stun (the slow), sparks, and charge.
  zap(z) {
    const p = this.sc.power;
    if ((z.zapReady ?? 0) > this.time) return;
    z.zapReady = this.time + p.zapCooldown;
    this.state.drain(p.zapCost * (this.zapScale ?? 1)); // (the mega night's cost more: encounters/MegaNight.js)
    const at = { x: (z.x + z.viaX) / 2, y: z.y + 1.2, z: (z.z + z.viaZ) / 2 };
    // From the far side of the wire, so the jolt throws it back.
    const from = { x: z.viaX * 2 - z.x, z: z.viaZ * 2 - z.z };
    this.combat.fx.sparks(at.x, at.y, at.z);
    this.combat.sfx.play('zap', at);
    this.enemies.damage(z, p.zapDamage, 'body', { stagger: p.zapStagger, knockback: 0.6 }, at, from);
  }

  onBreak(b) {
    this.syncColliders();
    const where = this.barrierPosition(b);
    this.combat.sfx.play('breach', { ...where, range: this.sc.siege.heard.breach });
    // (The fence and the gate: NightWatch's alarm says which, with the way to it.)
    const text = {
      barricade: `The ${plainName(b.name)} is smashed!`,
      door: b.id === 'comms' ? "They've broken the comms room door!" : 'The front door is broken!',
    }[b.kind];
    if (text) this.notify(text);
    this.bus.emit('station:breached', { barrier: b });
  }

  barrierPosition(b) {
    const L = this.layout;
    if (b.kind === 'fence') return L.segments[b.index].mid;
    if (b.kind === 'barricade') return L.segments[b.index].barricade.mid;
    if (b.kind === 'gate') return L.gate.mid;
    return b.id === 'comms' ? L.cabin.commsDoor : L.cabin.frontDoor;
  }

  // Spike traps bite zombies standing on them: damage, a slow, and wear.
  updateSpikes() {
    const sp = this.sc.spikes;
    const segs = this.state.segments;
    for (let i = 0; i < segs.length; i++) {
      const trap = segs[i].spike;
      if (!trap.built || trap.durability <= 0) continue;
      const at = this.layout.segments[i].spike;
      for (const z of this.enemies.living) {
        if (z.state === 'rise' || (z.spikeReady ?? 0) > this.time) continue;
        if (Math.hypot(z.x - at.x, z.z - at.z) > sp.radius) continue;
        z.spikeReady = this.time + sp.interval;
        z.slowTimer = sp.interval;
        z.slow = sp.slow;
        this.state.wearSpike(i);
        this.combat.sfx.play('spike', at);
        this.enemies.damage(z, sp.damage, 'body', { stagger: 0.15, knockback: 0 }, { x: z.x, y: z.y + 0.3, z: z.z }, at);
        if (trap.durability <= 0) {
          this.notify(`The spike trap outside the ${this.layout.segments[i].name} is worn out`);
          break;
        }
      }
    }
  }

  // Zombies in a lit floodlight's pool are lit up (ZombieRenderer reads z.lit).
  updateFloodlit(phase) {
    const f = this.sc.floodlight;
    const lit = phase !== 'day' && this.state.powered && this.state.floodlightCount > 0;
    const reach = this.sc.layout.floodInside + f.poolOutside;
    for (const z of this.enemies.living) {
      let best = 0;
      if (lit) {
        const floods = this.layout.floods;
        for (let i = 0; i < floods.length; i++) {
          const fl = floods[i];
          if (!this.state.floods[i].built) continue;
          const px = fl.x + Math.sin(fl.angle) * reach;
          const pz = fl.z + Math.cos(fl.angle) * reach;
          const d = Math.hypot(z.x - px, z.z - pz) / f.poolRadius;
          best = Math.max(best, Math.min(1, Math.max(0, (f.litEdge - d) / (f.litEdge - 0.6))));
        }
      }
      z.lit = Math.max(best, z.sceneLit ?? 0, this.placeLit?.(z.x, z.z) ?? 0); // Dec 22: Earl's canopy and shop lamps (GasStation.litAt). // Dec 1: a cutscene can light one (Night 2's Screamer, its death scene)
    }
  }

  // Session 26: is this family member (config.story.family's index) at home?
  // Junie, taken: her figure and her body's collider go until she's back.
  setPresent(i, present) {
    const fig = this.renderer.family?.[i];
    if (fig) fig.visible = present;
    const away = Boolean(this.familyAway?.[i]);
    const col = this.familyColliders?.[i];
    if (col) col.off = !present || away || Boolean(this.familySeats?.[i]);
    const at = this.stationColliders?.[i];
    if (at) at.off = !present || !this.familySolid?.[i];
  }

  // Round 2 (Aaron: "Wyatt should jump up onto the tower and snipe zombies"; Ellen at her board, Junie at
  // the monitors): family member i stands at spot { x, y, z, facing } (y: the floor there), or back at their
  // own place in the comms room (spot null). Their collider is off while they're away from it.
  placeFamily(i, spot) {
    const fr = this.renderer.familyRenderer;
    const person = fr?.people?.[i];
    const home = this.layout.cabin.family[i];
    if (!person || !home) return;
    const c = this.layout.cabin.commsCentre;
    const seat = spot ? null : this.familySeats?.[i];
    const at = spot ?? (seat ? { ...seat, y: this.floorY + seat.raise } : { x: home.x, y: this.floorY, z: home.z, facing: Math.atan2(c.x - home.x, c.z - home.z) });
    person.mesh.position.set(at.x, at.y, at.z);
    person.facing = at.facing;
    person.mesh.rotation.y = at.facing;
    const col = this.familyColliders?.[i];
    if (col) col.off = Boolean(spot || seat) || !person.mesh.visible;
    this.familyAway ??= [];
    this.familyAway[i] = Boolean(spot);
    // At a station with a body to it (spot.solid: Ellen at her board, Junie at the monitors).
    this.familySolid ??= [];
    this.familySolid[i] = Boolean(spot?.solid);
    const stood = this.stationColliders?.[i];
    if (stood) stood.off = !spot?.solid || !person.mesh.visible;
    this.bus.emit('family:placed', { index: i, y: at.y, away: Boolean(spot), sat: Boolean(seat) });
    // Dec 27: into their seat, or up out of it.
    this.familySat ??= [];
    if (seat || this.familySat[i]) this.poseFamily(i, seat ? seat.pose : 'stand');
    this.familySat[i] = Boolean(seat);
  }

  // Dec 27 (Aaron: Junie and Wyatt in the lounge on Day 1, till dark): where they're at home, instead of the comms room:
  // [ellen, wyatt, junie], a seat ({ x, z, facing, raise, pose }) or null each; null: all as ever. placeFamily(i, null) goes there.
  seatFamily(seats) {
    this.familySeats = seats;
  }

  // How this one stands (or sits) at home.
  homePose(i) {
    return this.familySeats?.[i]?.pose ?? 'stand';
  }

  // Dec 22 (Aaron's opening: the torch bleached Ellen's face white as he took over): the family as the torch's glare
  // check sees them, so the beam comes down on a face up close as it does on everything else. Pushed onto `out`.
  familyGlare(origin, out) {
    const people = this.renderer.familyRenderer?.people ?? [];
    this.glareFigures ??= people.map(() => ({ x: 0, z: 0, r: 0.3, vr: 0.3, base: 0, top: 0 }));
    people.forEach((p, i) => {
      const at = p.mesh.position;
      if (!p.mesh.visible || Math.hypot(at.x - origin.x, at.z - origin.z) > this.cfg.zombies.glareRange) return;
      const c = this.glareFigures[i];
      c.x = at.x;
      c.z = at.z;
      c.base = at.y;
      c.top = at.y + this.cfg.family.people[p.id].height * (p.pose === 'chair' ? 0.75 : 1);
      out.push(c);
    });
    return out;
  }

  // Dec 21 (the opening): how one of them stands (render/FamilyRenderer.js's poses), at once, not eased into.
  poseFamily(i, pose = 'stand') {
    const fr = this.renderer.familyRenderer;
    if (!fr?.people?.[i]) return;
    fr.setPose(i, pose);
    fr.people[i].cur = null;
  }

  // A zombie in the comms room: the family are lost.
  checkOverrun() {
    if (!this.overrunEnabled || this.overrunDone || !this.combat.alive) return;
    for (const z of this.enemies.living) {
      if (z.state === 'rise') continue;
      if (zoneOf(this.layout, z.x, z.z) === 3) {
        this.overrunDone = true;
        this.bus.emit('station:overrun');
        this.combat.overrun();
        return;
      }
    }
  }

  // ---- doors and the gate ---------------------------------------------------------

  // Each opens itself while the player is close, and closes behind them.
  updateDoors(dt) {
    const p = this.player.position;
    const L = this.layout;
    const s = this.state;
    const f = this.sc.fence;
    const d = this.sc.doors;
    const onTower = this.player.platform !== null && !this.player.platform.room && !this.player.platform.outpost; // Session 17: not the outpost's watchtower
    const penned = this.penned();
    const doors = [
      [s.gate, L.gate.mid, f.gateOpenDistance, f.gateSlideSeconds, 'gate'],
      [s.doors.front, L.cabin.frontDoor, d.openDistance, d.swingSeconds, 'door'],
      [s.doors.comms, L.cabin.commsDoor, d.openDistance, d.swingSeconds, 'door'],
    ];
    for (const [b, at, dist, seconds, sound] of doors) {
      const shut = penned && b === s.gate; // Session 15b: locked on Day 1 until the tower
      const near = !onTower && !shut && this.combat.alive && b.health > 0 && Math.hypot(p.x - at.x, p.z - at.z) < dist;
      const before = b.openAmount;
      b.openAmount = Math.max(0, Math.min(1, b.openAmount + (near ? 1 : -1) * (dt / seconds)));
      if ((before === 0 && b.openAmount > 0) || (before === 1 && b.openAmount < 1)) this.combat.sfx.play(sound, at);
      b.open = b.openAmount > 0.5;
    }
  }

  // ---- each frame ------------------------------------------------------------------

  // playing: false while a menu or the map is open. phase: the clock's.
  update(dt, input, playing, phase, cameraPosition, daylight) {
    if (playing) {
      this.time += dt;
      this.updateDoors(dt);
      if (phase === 'night' && this.state.charge > 0) this.state.drain(this.state.nightDrainPerSecond(this.nightSeconds) * dt);
      if (this.clawing === 0) this.state.refill(dt, phase === 'night' ? this.sc.power.cells.shipCore.refill.night : 1); // the ship's core
      this.updateSpikes();
      this.updateFloodlit(phase);
      // Away (M6), the turret's part is the forecast's ammo maths, not real shots.
      if (!this.abstract) this.turret.update(dt);
      this.turretGlare.off = !this.state.turret.installed;
      this.syncColliders();
      this.checkOverrun();
      this.clawTimer += dt;
      if (this.clawTimer >= 1) {
        this.clawing = this.clawCount;
        this.clawCount = 0;
        this.clawTimer = 0;
      }
    }
    this.stripTimer -= dt;
    if (this.stripTimer <= 0) {
      this.stripTimer = this.sc.hudRefresh;
      this.combat.hud.station(this.stripHtml());
    }
    const canInteract = playing && !this.ledger.isOpen && this.combat.alive && !this.blockers.some((b) => b.prompt);
    if (canInteract) this.updateInteraction(dt, input);
    else {
      this.hud.prompt = '';
      this.hud.progress = 0;
      this.hold.update(dt, null, false, 1);
    }
    this.ledger.update(dt, input, playing);
    this.renderer.towerRifleVisible = this.rifleOnTower;
    this.renderer.shovelVisible = this.shovelAtDoor && !this.shovelOnQuad; // (Nov 15: on the quad's rack instead)
    this.renderer.rackGuns = this.combat.weapons.found; // Session 25: the guns Tom's found (Session 23, #343: its guns)
    this.renderer.gateLocked = this.gateLocked;
    this.renderer.update(dt, cameraPosition, daylight, this.turret);
    this.poster?.update(dt, this.player.position);
  }

  // ---- interactions -----------------------------------------------------------------

  updateInteraction(dt, input) {
    const best = this.pickInteraction(input.activeDevice === 'gamepad' ? 'X' : 'E');
    const key = best?.act ? best.key : null;
    const done = this.hold.update(dt, key, input.isDown('interact'), best?.seconds ?? 1);
    // Session 28: a job with strokes (filing the chain): a sound on each while it's held.
    if (this.hold.active && best?.stroke) {
      this.strokeTimer = (this.strokeTimer ?? 0) - dt;
      if (this.strokeTimer <= 0) {
        this.strokeTimer = best.stroke;
        this.combat.sfx.play('fileStroke', this.player.position);
      }
    } else this.strokeTimer = 0;
    if (done && best?.act) {
      const message = best.act();
      if (message) this.notify(message);
    }
    this.hud.prompt = best ? (this.hold.active && best.busy ? best.busy : best.prompt) : '';
    this.hud.progress = this.hold.key !== null ? this.hold.progress : 0;
  }

  // The nearest thing to do here: { key, prompt, busy, seconds, act } (act
  // null for an information-only prompt), or null.
  pickInteraction(X) {
    const p = this.player.position;
    const L = this.layout;
    const s = this.state;
    const sc = this.sc;
    const h = sc.hold;
    const inv = this.combat.inventory;
    const range = sc.interactRange;
    if (this.player.platform?.room || this.player.platform?.outpost) return null; // Session 16: down in the storm shelter; Session 17: up the outpost's watchtower
    if (this.player.platform) {
      // Round 2 (Aaron: "climb up in the tower, hand over the rifle, and then nighttime begins"): something an
      // encounter offers up here first (Night 2's handover: encounters/NightTwo.js).
      const extra = this.towerOffer?.(X);
      if (extra) return extra;
      if (this.rifleOnTower && !this.towerRifleLocked) {
        const name = this.cfg.weapons[sc.towerRifle.weapon].name.toLowerCase();
        return { key: 'tower-rifle', prompt: `Hold ${X}: take the ${name}`, seconds: h.takeRifle, act: () => this.takeTowerRifle() };
      }
      return { key: 'tower-down', prompt: `Hold ${X}: climb down`, busy: 'Climbing down…', seconds: h.climb, act: () => this.climbDown() };
    }
    // Spots (the desk, ladder, fence box, turret, doors) come first; the
    // long fence line behind them only when no spot is in reach.
    let best = null;
    const offer = (d, entry, tier = 0) => {
      if (d > range) return;
      if (!best || tier < best.tier || (tier === best.tier && d < best.d)) best = { d, tier, ...entry };
    };
    const dist = (q) => Math.hypot(p.x - q.x, p.z - q.z);

    const c = L.cabin;
    // Session 15b (Aaron): it can't be taken until the witch has been seen burying (Night 1's clip).
    if (this.shovelAtDoor && !this.shovelLocked && !this.shovelOnQuad) offer(dist(this.shovelSpot()), { key: 'shovel', prompt: `Hold ${X}: take the shovel`, seconds: h.takeRifle, act: () => this.takeShovel() });
    // Session 25 (Aaron): no prompt for the box while Tom's at full health
    // (the game starts beside it); he can take from it once he's hurt.
    // Session 32 (Aaron: "now I can't interact with the first aid kit at all"): that hid it for good at full
    // health. It's only kept quiet until he's stepped away from where he woke; after that it offers whenever
    // there's something in it (and says so when his healing's full).
    const hp = this.combat.health;
    const hurt = !hp || hp.value < hp.cfg.max;
    if (dist(this.aidBoxSpot()) > aidBoxClear(sc)) this.aidBoxAway = true;
    if (this.state.aidBoxCount > 0 && aidBoxOffered(hurt, this.aidBoxAway)) {
      // Session 20: the box keeps what didn't fit in the healing pool.
      const first = this.progress && !this.progress.has('aidBoxTaken');
      const what = this.aidBoxText();
      if (inv.canTakeKit()) offer(dist(this.aidBoxSpot()), { key: 'aid-box', prompt: first ? `Hold ${X}: search the first aid box` : `Hold ${X}: take from the first aid box (${what})`, busy: 'Searching…', seconds: h.ledger, act: () => this.takeAidBox() });
      else offer(dist(this.aidBoxSpot()), { key: 'aid-box', prompt: `First aid box: ${what}. Your healing is full`, act: null });
    }
    const bench = this.benchSpot(); // Session 28
    const benchOffer = bench && this.benchOffer(X);
    if (benchOffer) offer(dist(bench), benchOffer);
    // Nov 15 (Aaron: Ellen's board and the poster could be used through the comms room's wall): the room you're in.
    const room = zoneOf(L, p.x, p.z); // 2: the main room, 3: the comms room
    if (c.poster && room === 2) offer(dist(c.poster.spot), { key: 'poster', prompt: `Hold ${X}: the station plan`, seconds: h.ledger, act: () => this.ledger.open('fence') });
    if (room === 3) offer(dist(c.desk), { key: 'ledger', prompt: `Hold ${X}: open the ledger`, seconds: h.ledger, act: () => this.ledger.open() });
    // Round 2, step 5: things other systems offer here (Ellen's board: story/FamilyStations.js):
    // { at: { x, z }, range, offer(X) -> an entry or null }.
    for (const s of this.extraSpots ?? []) {
      if (s.zone !== undefined && s.zone !== room) continue; // (Nov 15: not through a wall)
      const dd = dist(s.at);
      if (dd > (s.range ?? range)) continue;
      const entry = s.offer(X);
      if (entry) offer(dd, entry);
    }
    // (Dec 22, the text audit: the gun rack's just to look at: no prompt.)
    offer(dist(L.tower.ladder), { key: 'tower-up', prompt: `Hold ${X}: climb the lookout tower`, busy: 'Climbing…', seconds: h.climb, act: () => this.climbUp() });

    const box = L.fenceBox;
    const chargeText = `charge ${Math.round(s.charge)}/${s.capacity}`;
    // Session 25: the crashed plane's small alien power cell, carried home.
    if (this.progress?.has('planeCellTaken') && !this.progress.has('planeCellFitted')) {
      offer(dist(box), { key: 'cell', prompt: `Hold ${X}: fit the plane's alien power cell to the fence box`, busy: 'Fitting the cell…', seconds: h.battery, act: () => this.fitPlaneCell() }, -1);
    }
    // Build queue item 5: the mothership's core.
    if (this.progress?.has('shipCoreTaken') && !this.progress.has('shipCoreFitted')) {
      offer(dist(box), { key: 'core', prompt: `Hold ${X}: fit the ship's core to the fence box`, busy: 'Fitting the core…', seconds: h.battery, act: () => this.fitShipCore() }, -1);
    }
    if (inv.batteries > 0 && !s.chargeFull) {
      offer(dist(box), { key: 'battery', prompt: `Hold ${X}: fit a battery in the fence box (${chargeText})`, busy: 'Fitting the battery…', seconds: h.battery, act: () => void this.fitBattery() }); // (what it added is on the strip and the wire)
    } else {
      offer(dist(box), { key: 'box', prompt: `Fence box: ${chargeText}${inv.batteries > 0 ? ' (full)' : '. Bring a battery'}`, act: null });
    }

    const pad = L.turretPad;
    const t = s.turret;
    if (t.available && !t.installed) {
      offer(dist(pad), { key: 'install', prompt: `Hold ${X}: install the turret`, busy: 'Installing…', seconds: h.install, act: () => this.installTurret() });
    } else if (t.installed) {
      // Aaron (M5): load it from a menu, choosing what goes in.
      const status = `${Math.floor(t.rounds)} rounds, ${t.mode}${s.powered ? '' : ', no power'}`;
      offer(dist(pad), { key: 'turret-menu', prompt: `Hold ${X}: turret (load ammo, fire mode). ${status}`, seconds: h.load, act: () => this.ledger.open('turret') });
    }

    for (const door of [s.doors.front, s.doors.comms]) {
      const at = door.id === 'front' ? c.frontDoor : c.commsDoor;
      const cost = s.repairCost(door);
      if (cost > 0) offer(dist(at), this.repairOffer(door, cost, X));
    }

    // The fence, gate and barricades: where you stand round the arc.
    const R = L.radius;
    const a = angleOf(L, p.x, p.z);
    const r = dist(L.centre);
    const pad2 = 0.6 / R;
    const pieces = [[s.gate, L.gate, null]];
    L.segments.forEach((g, i) => pieces.push([s.segments[i], g, i]));
    for (const [b, g, i] of pieces) {
      if (a < g.a0 - pad2 || a > g.a1 + pad2) continue;
      const cost = s.repairCost(b);
      const free = i !== null && this.freeBarricade === i; // Dec 27: the first one, with Wyatt's boards (story/WyattBarricade.js)
      if (cost > 0 && !free) {
        offer(Math.abs(r - R), this.repairOffer(b, cost, X), 1);
        continue;
      }
      if (i === null) continue;
      // Session 18 (Aaron): the barricade's outside the fence (built from either side of it).
      const bar = b.barricade;
      const dBar = Math.abs(r - (R + sc.layout.barricadeOutside));
      if (free && !bar.built) {
        offer(Math.min(dBar, Math.abs(r - R)), { key: `barricade${i}`, prompt: `Hold ${X}: nail up the boards`, busy: 'Building…', seconds: h.build, act: () => this.buildBarricade(i, true) }, -1);
      } else if (!bar.built) {
        const price = sc.costs.barricade;
        if (inv.scrap >= price) {
          offer(dBar, { key: `barricade${i}`, prompt: `Hold ${X}: build a barricade outside the ${g.name} (${price} scrap)`, busy: 'Building…', seconds: h.build, act: () => this.buildBarricade(i) }, 1);
        }
      } else {
        const bc = s.repairCost(bar);
        if (bc > 0) offer(dBar, this.repairOffer(bar, bc, X), 1);
      }
    }
    return best;
  }

  repairOffer(b, cost, X) {
    const scrap = this.combat.inventory.scrap;
    const hp = `${Math.ceil(b.health)}/${b.max}`;
    if (scrap <= 0) return { key: `info-${b.id}`, prompt: `${capitalise(b.name)} ${hp}: you need scrap to repair it`, act: null };
    const partial = scrap < cost ? ` (${scrap} of ${cost} scrap: part of it)` : ` (${cost} scrap)`;
    return { key: `repair-${b.id}`, prompt: `Hold ${X}: repair the ${b.name} ${hp}${partial}`, busy: 'Repairing…', seconds: this.sc.hold.repair, act: () => this.repair(b, 'world') };
  }

  // ---- actions (from the world or the ledger); each returns a message ----------------

  // via: 'world' (at the barrier itself) or 'ledger' (Session 15b: Day 1's line 11 tells them apart).
  repair(b, via = 'ledger') {
    const inv = this.combat.inventory;
    const cost = this.state.repairCost(b);
    if (cost <= 0) return `The ${b.name} doesn't need repairing`;
    const spent = this.state.repair(b, inv.scrap);
    if (spent <= 0) return this.denied('Not enough scrap');
    inv.spendScrap(spent);
    this.syncColliders();
    this.combat.sfx.play('hammer');
    this.bus.emit('station:repaired', { barrier: b, via });
    return spent < cost ? `${capitalise(b.name)} partly repaired (-${spent} scrap)` : `${capitalise(b.name)} repaired (-${spent} scrap)`;
  }

  repairAllFence() {
    const s = this.state;
    let spent = 0;
    for (const b of [...s.segments, s.gate]) {
      const inv = this.combat.inventory;
      if (inv.scrap <= 0) break;
      const n = s.repair(b, inv.scrap);
      inv.spendScrap(n);
      spent += n;
    }
    if (spent === 0) return this.denied('Nothing repaired');
    this.syncColliders();
    this.combat.sfx.play('hammer');
    return `Fence repaired (-${spent} scrap)`;
  }

  // free: with boards somebody's brought.
  buildBarricade(i, free = false) {
    const inv = this.combat.inventory;
    if (free) {
      this.state.buildBarricade(i, Infinity);
      this.syncColliders();
      this.combat.sfx.play('hammer');
      return '';
    }
    const spent = this.state.buildBarricade(i, inv.scrap);
    if (spent <= 0) return this.denied(`A barricade costs ${this.sc.costs.barricade} scrap`);
    inv.spendScrap(spent);
    this.syncColliders();
    this.combat.sfx.play('hammer');
    return `Barricade built outside the ${this.layout.segments[i].name} (-${spent} scrap)`;
  }

  reinforceDoor(id) {
    const inv = this.combat.inventory;
    const spent = this.state.reinforceDoor(id, inv.scrap);
    if (spent <= 0) return this.denied(`Reinforcing costs ${this.sc.costs.reinforceDoor} scrap`);
    inv.spendScrap(spent);
    this.combat.sfx.play('hammer');
    return `${capitalise(this.state.doors[id].name)} reinforced (-${spent} scrap)`;
  }

  buildSpike(i) {
    const inv = this.combat.inventory;
    const spent = this.state.buildSpike(i, inv.scrap);
    if (spent <= 0) return this.denied('Not enough scrap');
    inv.spendScrap(spent);
    this.combat.sfx.play('hammer');
    return `Spike trap set outside the ${this.layout.segments[i].name} (-${spent} scrap)`;
  }

  // Session 15b (Aaron): every floodlight up in one go, or none.
  buildAllFloodlights() {
    const inv = this.combat.inventory;
    const todo = this.state.floods.map((f, i) => (f.built ? -1 : i)).filter((i) => i >= 0);
    if (todo.length === 0) return 'The floodlights are all up';
    const cost = todo.length * this.sc.costs.floodlight;
    if (inv.scrap < cost) return this.denied(`The floodlights cost ${cost} scrap`);
    let spent = 0;
    for (const i of todo) spent += this.state.buildFloodlight(i, inv.scrap - spent);
    inv.spendScrap(spent);
    this.combat.sfx.play('hammer');
    return `Floodlights put up around the fence (-${spent} scrap)`;
  }

  // The fence's sides, for spike traps a side at a time (Session 15b):
  // [{ name: 'west', segments: [0, 1, 2] }, ...], west to east.
  spikeGroups() {
    const groups = [];
    this.layout.segments.forEach((seg, i) => {
      const name = seg.name.replace(/ fence( \d+)?$/, '');
      const g = groups.find((x) => x.name === name);
      if (g) g.segments.push(i);
      else groups.push({ name, segments: [i] });
    });
    return groups;
  }

  // A side's spike traps, set (or rebuilt) all at once.
  buildSpikeGroup(g) {
    const inv = this.combat.inventory;
    const s = this.state;
    const cost = g.segments.reduce((sum, i) => sum + s.spikeCost(i), 0);
    if (cost <= 0) return `The ${g.name} spike traps are all set`;
    if (inv.scrap < cost) return this.denied(`The ${g.name} spike traps cost ${cost} scrap`);
    let spent = 0;
    for (const i of g.segments) spent += s.buildSpike(i, inv.scrap - spent);
    inv.spendScrap(spent);
    this.combat.sfx.play('hammer');
    return `Spike traps set outside the ${g.name} fence (-${spent} scrap)`;
  }

  buildFloodlight(i) {
    const inv = this.combat.inventory;
    const spent = this.state.buildFloodlight(i, inv.scrap);
    if (spent <= 0) return this.denied(`A floodlight costs ${this.sc.costs.floodlight} scrap`);
    inv.spendScrap(spent);
    this.combat.sfx.play('hammer');
    return `Floodlight put up on the ${this.layout.segments[this.state.floods[i].segment].name} (-${spent} scrap)`;
  }

  fitBattery() {
    const inv = this.combat.inventory;
    if (this.state.chargeFull) return this.denied('The fence is fully charged');
    if (!inv.useBattery()) return this.denied('You have no battery');
    const added = this.state.fitBattery();
    this.syncColliders();
    this.combat.sfx.play('battery');
    this.renderer.pulseWire();
    this.bus.emit('station:battery', { charge: this.state.charge });
    return `Battery fitted: +${Math.round(added)} charge (${Math.round(this.state.charge)}/${this.state.capacity})`;
  }

  installTurret() {
    const t = this.state.turret;
    if (!t.available || t.installed) return null;
    t.installed = true;
    this.combat.sfx.play('hammer');
    return 'Turret installed. Hold X at it to load ammo and set its fire mode';
  }

  // id: an ammo type. Rounds in the guns' pool, or in the pack (no gun for them yet).
  ammoCount(id) {
    return this.combat.weapons.ammoRounds(id) ?? this.combat.inventory.ammo[id] ?? 0;
  }

  loadTurret(id, rounds) {
    if (!this.state.turret.installed) return this.denied('Install the turret first');
    const have = this.ammoCount(id);
    const n = Math.min(have, rounds);
    if (n <= 0) return this.denied(`No ${AMMO_NAMES[id]} to load`);
    if (!this.combat.weapons.addAmmo(id, -n)) this.combat.inventory.ammo[id] -= n;
    const gained = this.state.loadTurret(n, ammoDamage(id, this.cfg.weapons, this.sc.turret));
    this.combat.sfx.play('loaded');
    return `Loaded ${n} ${AMMO_NAMES[id]}: +${gained.toFixed(1)} turret rounds (${Math.floor(this.state.turret.rounds)})`;
  }

  setTurretMode(mode) {
    this.state.setTurretMode(mode);
    return `Turret fire mode: ${mode}`;
  }

  climbUp() {
    const t = this.layout.tower;
    const y = this.ground.heightAt(t.x, t.z) + t.height;
    this.player.setPlatform({ x: t.x, z: t.z, y, half: t.half }, t.x, t.z);
    this.player.yaw = Math.PI; // Session 15b (Aaron): up top, Tom faces south, away from the cliff
    this.player.pitch = 0;
    this.mapUi.fog.reveal(t.x, t.z, t.revealRadius);
    this.combat.sfx.play('climb');
    this.bus.emit('station:climbed'); // M9.2: Day 1's view from the top
    return null; // (Dec 22, the text audit: he can see that for himself)
  }

  climbDown() {
    const l = this.layout.tower.ladder;
    this.player.setPlatform(null, l.x, l.z + 0.4);
    this.combat.sfx.play('climb');
    return null;
  }

  denied(text) {
    this.combat.sfx.play('denied');
    return text;
  }

  // ---- the ledger --------------------------------------------------------------------

  ledgerSummary() {
    const s = this.state;
    const sec = s.security(this.nightSeconds);
    return `Scrap ${this.combat.inventory.scrap}   ·   Security ${sec.total.toFixed(0)}   ·   Fence charge ${Math.round(s.charge)}/${s.capacity}   ·   Batteries carried ${this.combat.inventory.batteries}`;
  }

  // Tabs (Session 15b, Aaron): Fence (the whole-fence repair, then the
  // plan of the compound: fence, barricades, doors, the fence box), Turret
  // (padlocked until the turret's found), Upgrades (the floodlights in one
  // go, spike traps by side), Security; then the forecast and the monitors.
  // Each is a list of rows: { label, value, action (returns a message) or
  // null } or { heading }.
  ledgerPages() {
    const s = this.state;
    const sc = this.sc;
    const L = this.layout;
    const k = sc.costs;

    const fenceCost = [...s.segments, s.gate].reduce((sum, b) => sum + s.repairCost(b), 0);
    const fence = [
      { heading: 'ALL AT ONCE' },
      { label: 'Repair the whole fence and gate', value: fenceCost > 0 ? `${fenceCost} scrap` : 'all sound', action: fenceCost > 0 ? () => this.repairAllFence() : null },
    ];

    const turret = [];
    const t = s.turret;
    if (!t.available) {
      // Dec 22 (the text audit): no page for it till there is one.
    } else if (!t.installed) {
      turret.push({ label: 'Install the turret on its pad', value: 'by the front door', action: () => this.installTurret() });
    } else {
      const cov = s.turretCoverage(this.nightSeconds);
      const mode = s.turretMode;
      turret.push({ label: 'Status', value: `${this.turret.status}${s.powered ? '' : ' (the fence has no charge)'}`, action: null });
      turret.push({ label: 'Fire mode (A: change)', value: `${t.mode}: a shot every ${mode.seconds} s, security ${mode.security} at full ammo`, action: () => this.setTurretMode(TURRET_MODES[(TURRET_MODES.indexOf(t.mode) + 1) % TURRET_MODES.length]) });
      const minutes = secondsOfFire(t.rounds, mode) / 60;
      turret.push({ label: 'Turret rounds', value: `${Math.floor(t.rounds)} / ${cov.needed} for a night (${Math.round(cov.coverage * 100)}%)  ·  about ${minutes.toFixed(1)} min of fire`, action: null });
      // Choose exactly what goes in (Aaron, M5): 1, a handful, or all of
      // each kind, with what it's worth in turret rounds.
      const tc = sc.turret;
      for (const id of tc.loadOrder) {
        const have = this.ammoCount(id);
        const per = ammoDamage(id, this.cfg.weapons, tc) / tc.roundDamage;
        const name = AMMO_NAMES[id];
        if (have <= 0 && this.cfg.weapons.ammoTypes?.[id]) continue; // Session 20: alien shells only once there are some
        if (have <= 0) {
          turret.push({ label: `Load ${name}`, value: `you have none  ·  ${per} turret rounds each`, action: null });
          continue;
        }
        const amounts = [...new Set(tc.menuAmounts.map((n) => (n > 0 ? Math.min(n, have) : have)))];
        for (const n of amounts) {
          const label = n === have ? `Load all ${n} ${name}` : `Load ${n} ${n === 1 ? name.replace(/s$/, '') : name}`;
          turret.push({ label, value: `+${(n * per).toFixed(1)} turret rounds  ·  you have ${have}`, action: () => this.loadTurret(id, n) });
        }
      }
    }

    // Upgrades (Session 15b, Aaron): the floodlights all in one go; spike
    // traps a side at a time (west, south-west, south, south-east, east).
    const upgrades = [{ heading: 'LIGHTS' }];
    const unlit = s.floods.filter((f) => !f.built).length;
    upgrades.push(
      unlit === 0
        ? { label: `Floodlights (all ${s.floods.length})`, value: `up  ·  security ${sc.security.floodlight} each`, action: null }
        : { label: `Floodlights (all ${s.floods.length})`, value: `${unlit * k.floodlight} scrap${unlit < s.floods.length ? `  ·  ${unlit} still to put up` : ''}`, action: () => this.buildAllFloodlights() },
    );
    upgrades.push({ heading: 'SPIKE TRAPS (outside the fence)' });
    for (const g of this.spikeGroups()) {
      const cost = g.segments.reduce((sum, i) => sum + s.spikeCost(i), 0);
      const traps = g.segments.map((i) => s.segments[i].spike);
      const built = traps.filter((t) => t.built).length;
      const worst = Math.min(...traps.map((t) => (t.built ? t.durability : 0)));
      const label = `Spike traps, ${g.name} (${g.segments.length})`;
      let value;
      if (built === 0) value = `${cost} scrap`;
      else if (cost > 0) value = `${built}/${g.segments.length} set, the most worn ${worst}/${sc.spikes.durability} bites  ·  rebuild ${cost} scrap`;
      else value = `set  ·  the most worn ${worst}/${sc.spikes.durability} bites left`;
      upgrades.push({ label, value, action: cost > 0 ? () => this.buildSpikeGroup(g) : null });
    }

    const sec = s.security(this.nightSeconds);
    const security = sec.parts.map((part) => ({ label: part.label, value: `${part.value.toFixed(1)} / ${part.max}`, action: null }));
    security.push({ label: 'Total', value: sec.total.toFixed(1), action: null });

    return [
      // Nov 15 (Aaron): the fence is managed from the station plan poster only (own: not a tab in the desk's book).
      { id: 'fence', title: 'Fence', own: true, rows: fence, plan: buildFencePlan(this) },
      ...(t.available ? [{ id: 'turret', title: 'Turret', rows: turret }] : []),
      { id: 'upgrades', title: 'Upgrades', rows: upgrades },
      { id: 'security', title: 'Security', rows: security },
      ...this.pageSources.flatMap((pages) => pages()), // M6: NightWatch's forecast; M8: the comms room's monitors
    ];
  }

  // ---- attacks while you're away (M6) ------------------------------------------------

  // The fence line (segments and the gate) nearest first from angle `a`
  // round the fence: where an attack from that side lands.
  fenceLineFrom(a) {
    const s = this.state;
    const line = this.layout.segments.map((seg, i) => ({ b: s.segments[i], a: (seg.a0 + seg.a1) / 2 }));
    line.push({ b: s.gate, a: 0 });
    return line.sort((p, q) => Math.abs(p.a - a) - Math.abs(q.a - a)).map((p) => p.b);
  }

  // An attack while you're away (NightWatch) plays out on the real
  // defences from where it arrived (fenceLineFrom()), until dawn:
  //  - attackStart(): the spike trap there bites;
  //  - attackCosts(): the turret fires at its mode's rate and the fence
  //    zaps, using up rounds and charge (NightWatch turns rounds into kills);
  //  - attackDamage(): claw damage. Spread along the fence (a barricade
  //    before its segment), or, for an attack the margin says breaks
  //    through, the fence where it arrived, then the front door, then the
  //    comms door: the family are lost.
  // Breaks are announced as in a real siege ("The east fence 2 is down!").

  attackStart(line, zombies) {
    const first = line[0];
    if (first.kind !== 'fence') return;
    for (let i = 0; i < zombies && first.spike.built && first.spike.durability > 0; i++) this.state.wearSpike(first.index);
  }

  // Returns the turret rounds fired over dt seconds.
  attackCosts(dt, zombies) {
    const s = this.state;
    const r = this.cfg.nights.resolver;
    let rounds = 0;
    if (s.turretOnline && zombies > 0) {
      rounds = Math.min(s.turret.rounds, dt / s.turretMode.seconds);
      s.turret.rounds -= rounds;
      s.drain(rounds * this.sc.power.turretShotCost);
    }
    if (s.powered) s.drain(zombies * r.zapsPerZombieSecond * dt * this.sc.power.zapCost);
    return rounds;
  }

  // The barriers a breaking-through attack goes for, in order.
  breakThroughLine(line) {
    const s = this.state;
    const first = line[0];
    return [...(first.kind === 'fence' && first.barricade.built ? [first.barricade] : []), first, s.doors.front, s.doors.comms];
  }

  // `amount` of claw damage. through: the attack breaks through. Returns
  // the health taken off.
  attackDamage(line, amount, through) {
    const s = this.state;
    const r = this.cfg.nights.resolver;
    let left = amount;
    let done = 0;
    const order = through ? this.breakThroughLine(line) : line.flatMap((b) => (b.kind === 'fence' && b.barricade.built ? [b.barricade, b] : [b]));
    for (const target of order) {
      if (left <= 1e-9) break;
      if (target.health <= 0) continue;
      const take = through ? Math.min(left, target.health) : Math.min(left, target.health * r.spreadBreak);
      done += take;
      left -= take;
      if (s.damage(target, take)) {
        this.onBreak(target);
        if (target === s.doors.comms) this.fallAway();
      }
      if (through) break; // one barrier at a time: they have to get through it first
    }
    return done;
  }

  // The comms room door is down while you're away: the family are lost.
  fallAway() {
    if (!this.overrunEnabled || this.overrunDone || !this.combat.alive) return;
    this.overrunDone = true;
    this.bus.emit('station:overrun');
    this.combat.overrun('The dead broke into the comms room while you were away.');
  }

  // The HUD strip under the minimap, while you're near the station: its
  // charge (Dec 22, the text audit: its security number's in the ledger), a pip per fence segment (west to east, the gate in
  // the middle) and door, flashing while it's being clawed, and the turret.
  stripHtml() {
    const p = this.player.position;
    const c = this.layout.centre;
    if (Math.hypot(p.x - c.x, p.z - c.z) > this.sc.siege.baseRadius) return null;
    const s = this.state;
    const pip = (b, extra = '') => {
      const f = b.health / b.max;
      const cls = b.health <= 0 ? 'down' : f < 0.3 ? 'low' : f < 0.7 ? 'mid' : '';
      const hit = this.time - (b.lastHit ?? -99) < 1.5 ? ' hit' : '';
      return `<span class="${cls}${hit}${extra}"></span>`;
    };
    const segs = s.segments;
    const half = segs.length / 2;
    const fence = segs.slice(0, half).map((b) => pip(b)).join('') + pip(s.gate, ' gate') + segs.slice(half).map((b) => pip(b)).join('');
    const charge = s.powered ? `<span class="charged">charge ${Math.round(s.charge)}</span>` : 'no charge';
    const t = s.turret;
    const turret = t.installed ? `<br>turret ${this.turret.status}, ${Math.floor(t.rounds)} rounds` : '';
    return `STATION &middot; ${charge}<br><span class="pips">fence ${fence}</span><br><span class="pips">doors ${pip(s.doors.front)}${pip(s.doors.comms)}</span>${turret}`;
  }

  // ---- debug and overlay ----------------------------------------------------------------

  addDebugItems(menu) {
    const s = this.state;
    const d = this.cfg.debug;
    const inv = () => this.combat.inventory;
    const station = menu.category(DEBUG.station);
    station.addItem(`Give ${d.giveScrap} scrap`, () => inv().addScrap(d.giveScrap));
    station.addItem(() => `Give a battery (carrying ${this.combat.inventory.batteries})`, () => inv().addBattery(1));
    station.addItem(() => `Give the turret (${s.turret.available ? 'have it' : 'none'})`, () => {
      s.turret.available = true;
      this.notify('Turret given: install it on its pad by the front door');
    });
    station.addItem('Fill the fence charge', () => {
      s.charge = s.capacity;
      this.renderer.pulseWire();
    });
    station.addItem('Drain the fence charge', () => (s.charge = 0));
    // Session 20: the crashed plane's cell (Session 25 puts it in the story).
    station.addItem(() => `Fit the plane's alien power cell (capacity ${s.capacity})`, () => {
      const added = s.fitPowerCell('planeCell');
      this.renderer.pulseWire();
      this.notify(`Power cell fitted: +${Math.round(added)} (${Math.round(s.charge)}/${s.capacity})`);
    });
    station.addItem('Repair everything', () => {
      for (const b of s.barriers()) if (b.kind !== 'barricade' || b.built) b.health = b.max;
      this.syncColliders();
    });
    station.addItem('Break a random fence segment', () => {
      const intact = s.segments.filter((seg) => seg.health > 0);
      if (intact.length === 0) return;
      const seg = intact[this.rng.int(0, intact.length - 1)];
      s.damage(seg, 1e9);
      this.onBreak(seg);
    });
    menu.tab(DEBUG.enemies, ENEMY_TABS.zombies).addItem(() => `Siege wave (${d.siegeWave} zombies outside the fence)`, () => this.siegeWave(d.siegeWave));
    station.addItem(() => `Overrun ends the run: ${this.overrunEnabled ? 'on' : 'off'}`, () => (this.overrunEnabled = !this.overrunEnabled));
    menu.category(DEBUG.teleport).addItem('Teleport: into the compound', () => {
      const pad = this.layout.turretPad;
      this.player.teleport(pad.x + 2, pad.z + 3, Math.PI);
    });
  }

  // Debug: `count` zombies 15-25 m outside the fence, laying siege.
  siegeWave(count) {
    const L = this.layout;
    const a = this.rng.range(L.west * 0.7, L.east * 0.7);
    let n = 0;
    for (let i = 0; i < count; i++) {
      const p = L.at(a + this.rng.range(-0.25, 0.25), L.radius + this.rng.range(15, 25));
      const mix = this.world.variantMixAt(p.x, p.z);
      if (this.enemies.spawnPlanned({ type: 'single', count: 1 }, p.x, p.z, { ringMin: 0, ringMax: 1, mix, mode: 'siege', rise: true }) > 0) n++;
    }
    this.notify(`${n} zombies rising outside the ${nameAt(L, a)}`);
  }

  overlayLine() {
    const s = this.state;
    const sec = s.security(this.nightSeconds);
    const whole = s.segments.filter((g) => g.health >= g.max).length;
    const down = s.segments.filter((g) => g.health <= 0).length;
    const bars = s.segments.filter((g) => g.barricade.built).length;
    const t = s.turret;
    const turret = t.installed ? `turret ${this.turret.status} ${Math.floor(t.rounds)}r ${t.mode}` : t.available ? 'turret not installed' : 'no turret';
    let siege = 0;
    for (const z of this.enemies.living) if (z.mode === 'siege' || z.mode === 'held' || z.via) siege++;
    return `security ${sec.total.toFixed(1)}  charge ${Math.round(s.charge)}  fence ${whole} whole ${down} down  barricades ${bars}  gate ${Math.ceil(s.gate.health)}  doors ${Math.ceil(s.doors.front.health)}/${Math.ceil(s.doors.comms.health)}  ${turret}  sieging ${siege} clawing ${this.clawing}/s`;
  }

  dispose() {
    for (const off of this.unsubscribers ?? []) off();
    this.enemies.station = null;
    this.ledger.dispose();
    this.poster?.dispose();
    this.renderer.dispose();
  }
}

// Split a straight piece into parts at most `max` long (wall colliders stay
// small for the collision grid).
function split(p, max) {
  const len = Math.hypot(p.bx - p.ax, p.bz - p.az);
  const n = Math.max(1, Math.ceil(len / max));
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push({
      ax: p.ax + ((p.bx - p.ax) * i) / n,
      az: p.az + ((p.bz - p.az) * i) / n,
      bx: p.ax + ((p.bx - p.ax) * (i + 1)) / n,
      bz: p.az + ((p.bz - p.az) * (i + 1)) / n,
    });
  }
  return out;
}

function nameAt(layout, a) {
  for (const g of layout.segments) if (a >= g.a0 && a <= g.a1) return g.name;
  return 'gate';
}

function capitalise(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
