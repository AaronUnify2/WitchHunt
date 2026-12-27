// The Bigfoot cave (build queue item 3; story spine, beat 7, stage 2;
// DESIGN.md "Bigfoot cave and the Mothman fight"). The cave's shape and its
// dressing are still SCAFFOLDING (a fixed, roughly dressed one), as are the
// lines.
//
//  1. The way in: the dozer clears the brush at the road's north end
//     (world/RoadNorth.js, as built); with the Mothman zapped, hold X at the
//     mouth to go in (an interior: world/Interiors.js), and a checkpoint
//     there. The torch comes on.
//  2. The eggs: as Tom passes each clutch (world/bigfootCaveShape.js), beetles
//     hatch round him (the mine's Beetles, inside the cave's space). Each one
//     killed in here puts a little back in the alien shield (beetleCharge).
//  3. The last chamber (Dec 22): the Mothman lies where he fell, and she's
//     standing over him (cutscene cave.lair: the same arms and the same look
//     as on the night of the flares). She's gone, the green goes into him, he
//     gets up. The fight's ai/lairMoth.js: a leap, a rake, a gust, a drop off
//     the roof, every one seen coming; the shield throws him off it, and
//     he's down. The chamber's own clutches hatch when he shrieks for them.
//     Tom can die here. Flag mothmanDead.
//  4. Bigfoot, bound in the cocoon at the back: hold X to cut him free. He
//     slumps out, gets his breath, stands, and holds out the Blessing (hold X
//     to take it): flag bigfootFreed, and his nature armour.
//  5. Home: bury the Blessing inside the fence (a spot in the yard; hold X):
//     flag blessingBuried: +security for good (StationState.blessing), the
//     family's radio reaches the south again and the Caller is gone
//     (story/Comms.js already ends its hold on that flag).
//
// Before all that (Dec 27, Part One; docs/PART_ONE_MACHINES_PLAN.md): once the army's dozer has shoved the rock off the
// mouth he can go in and look. Nothing hatches and nothing's saved. Past the eggs he gets no further: his torch dies, two
// red eyes open in the dark in front of him and look at him ('cave:watched': COMING IN PART TWO), and they shut. Again
// if he goes back to the way in and comes on again.
//
// Saved through story flags (caveEntered, mothmanDead, bigfootFreed,
// blessingBuried). Saved inside, Tom's put back at the mouth; a fight under
// way starts over. Off in Demo mode.
//
// Events: 'cave:watched', 'cave:entered', 'cave:mothmanDead', 'cave:freed', 'cave:blessing'; from her scene: 'lair:glow' { k }
// (the floor round him lights green), 'lair:pour' (it goes into him), 'lair:rise' { to } ('perch', 'mantle').

import { hasRoom, wantRoom } from '../render/rooms.js';
import * as THREE from 'three';
import { HoldAction } from '../player/HoldAction.js';
import { LairMoth, inLair } from '../ai/lairMoth.js';
import { MothmanRenderer } from '../render/MothmanRenderer.js';
import { MothGaze, GreenStream, WitchFire } from '../render/mothmanFx.js';
import { PosedFigure } from '../render/PosedFigure.js';
import { bigfootSpec, bigfootPose, buildCocoon } from '../render/bigfootModel.js';
import { buildBigfootCave } from '../render/bigfootCaveModel.js';
import { CAVE, confine, caveBlocks, sectionAt } from '../world/bigfootCaveShape.js';
import { zoneOf } from '../base/stationLayout.js';
import { DEBUG } from '../debug/DebugMenu.js';

export const ID = 'bigfootCave';
export const CAVE_FLAGS = ['caveEntered', 'mothmanDead', 'bigfootFreed', 'blessingBuried'];

// ---- the pure parts (tested) ----------------------------------------------------------------

// Bigfoot, t seconds after the cocoon's cut (config freed): 'slump' | 'kneel' | 'stand' | 'give'.
export function freedPose(t, f) {
  if (t < f.slump) return 'slump';
  if (t < f.slump + f.kneel) return 'kneel';
  if (t < f.slump + f.kneel + f.stand) return 'stand';
  return 'give';
}

// Where the Blessing goes in the ground at home: open yard inside the fence (not in the cabin), two thirds of
// the way out to the wire, at the first bearing round from the fence box that's `clear` metres from the box,
// the cabin's door and the tower. A placeholder for "the base of a tree inside the compound".
export function burySpotIn(L, clear) {
  const r = L.radius * 0.66;
  const a0 = Math.atan2(L.fenceBox.x - L.centre.x, L.fenceBox.z - L.centre.z);
  const far = (p, q) => !q || Math.hypot(p.x - q.x, p.z - q.z) >= clear;
  for (let i = 1; i < 24; i++) {
    const a = a0 + (i * Math.PI) / 12;
    const p = { x: L.centre.x + Math.sin(a) * r, z: L.centre.z + Math.cos(a) * r };
    if (zoneOf(L, p.x, p.z) === 1 && far(p, L.fenceBox) && far(p, L.cabin.frontDoor) && far(p, L.tower)) return p;
  }
  return { x: L.centre.x + Math.sin(a0 + Math.PI) * r, z: L.centre.z + Math.cos(a0 + Math.PI) * r };
}

export class BigfootCave {
  constructor(cfg, bus) {
    this.cfg = cfg;
    this.cc = cfg.bigfootCave;
    this.bus = bus;
    this.hud = { prompt: '', progress: 0 };
  }

  // ctx: { scene, world, roadNorth, interiors, player, combat, station, beetles, flashlight, cutscenes,
  // dialogue, subtitles, progress, demo, sfx, rng() }.
  init(ctx) {
    Object.assign(this, ctx);
    this.rng ??= Math.random;
    this.hold = new HoldAction(this.cfg.station.hold.releaseDrain);
    this.hold.init();
    this.mouth = this.roadNorth?.layout?.mouth ?? null;
    const f = this.cfg.spikes.flyer;
    this.target = { x: 0, y: 0, z: 0, targetable: false, alive: true, hitRadius: f.hitRadius * 1.1, height: 2.1, headBottom: 1.6, headRadius: f.headRadius, headshotMultiplier: f.headshotMultiplier, takeHit: (amount, part, weapon, at) => this.hitMothman(amount, part, at) };
    this.combat?.weapons?.extraTargets?.push(this.target);
    this.fight = new LairMoth(this.cc.mothman, {
      hurt: (damage, dir) => this.strike(damage, dir),
      shielded: () => Boolean(this.combat.alienShield?.up),
      dashing: () => Boolean(this.player.dashing),
      gust: (dir, push) => this.player.push?.(dir.x * push, dir.z * push),
      torchOut: (seconds) => this.blowOut(seconds),
      sound: (name) => this.sfx?.play(name, this.moth),
      landed: (x, z) => this.landed(x, z),
      brood: () => this.brood(),
    }, this.rng);
    this.bus.on('beetle:killed', ({ beetle }) => this.fed(beetle));
    this.bus.on('lair:glow', ({ k }) => this.moth && this.glow(k));
    this.bus.on('lair:pour', () => this.moth && this.pour());
    this.bus.on('lair:rise', ({ to }) => this.moth && this.rise(to));
    this.cutscenes?.liveTargets?.set('lairMoth', () => ({ x: this.moth.x, y: this.moth.y + (this.moth.state === 'corpse' ? 0.3 : 1.3), z: this.moth.z }));
    if (this.ready) {
      this.interiors.define({
        id: ID,
        name: 'The cave',
        entrance: () => this.mouth,
        surfaceY: () => this.world.ground.heightAt(this.mouth.x, this.mouth.z),
        load: (scene, floorY) => this.load(scene, floorY),
        platform: (floorY) => this.platformAt(floorY),
        spawn: () => ({ ...this.toWorld(0, 1.5), yaw: Math.PI }), // facing in (+z)
        exit: () => ({ x: this.mouth.x, z: this.mouth.z + this.cc.exitBack, yaw: 0 }),
        light: (this.light = { ...this.cc.light }),
        far: () => CAVE.length + 12, // (its far end's past the draw distance: the sky showed through)
        onEnter: () => this.onEnter(),
        onLeave: () => this.onLeave(),
      });
      this.combat?.weapons?.spaceRays?.set(ID, (origin, dir, max) => max); // (scaffolding: shots aren't stopped by the rock)
    }
    this.bus.on('player:respawned', () => this.reset());
    this.reset();
  }

  get ready() {
    return Boolean(this.mouth && this.interiors);
  }

  get inside() {
    return this.interiors?.id === ID;
  }

  // Only in for a look: the Mothman's up and about, and this isn't where he's fought yet.
  get visiting() {
    return !this.has('mothmanZapped');
  }

  has(flag) {
    return Boolean(this.progress?.has(flag));
  }

  set(flag) {
    this.progress?.setFlag(flag);
  }

  // The cave's frame to the world: its mouth at the road's, running +z.
  toWorld(x, z) {
    return { x: this.mouth.x + x, z: this.mouth.z + z };
  }

  toCave(p) {
    return { x: p.x - this.mouth.x, z: p.z - this.mouth.z };
  }

  reset() {
    this.hatched = new Set();
    this.freedAt = null;
    this.given = false;
    if (this.station?.state) this.station.state.blessing = this.has('blessingBuried');
    if (this.inside) this.resetFight();
  }

  // ---- the interior ---------------------------------------------------------------------------

  platformAt(floorY) {
    const mid = this.toWorld(0, CAVE.length / 2);
    return { room: ID, x: mid.x, z: mid.z, y: floorY, hx: CAVE.maxHalf, hz: CAVE.length / 2 - 0.4, rx: 1, rz: 0, fx: 0, fz: 1, roofY: floorY + 7, blocks: caveBlocks() };
  }

  load(scene, floorY) {
    this.floorY = floorY;
    const build = () => {
      this.model = buildBigfootCave(this.cc.look);
      this.model.group.position.set(this.mouth.x, floorY, this.mouth.z);
      scene.add(this.model.group);
    };
    build();
    // On a slow line its file may not be down yet: it's fetched first, and the rock takes the stand-in's place as it lands.
    if (!hasRoom('cave') && typeof fetch === 'function') {
      const stand = this.model;
      wantRoom('cave')?.then?.(() => {
        if (this.model !== stand || !hasRoom('cave')) return; // (he's gone out again, or it never came)
        stand.dispose();
        build();
      }, () => {});
    }
    // The Mothman, on the ground.
    this.mothRenderer = new MothmanRenderer(this.cfg.mothman);
    this.mothRenderer.init(scene, 1);
    this.moth = { active: true, x: 0, y: floorY, z: 0, facing: Math.PI, state: 'corpse', timer: 0, pitch: 0, roll: 0, look: 0, eyes: 1, beat: 0, flash: 0 };
    this.gaze = new MothGaze(this.cfg.mothman.colours.eyes);
    this.gaze.init(scene);
    this.green = new GreenStream(this.cc.raise.color, this.cc.raise.streamSeconds);
    this.green.init(scene);
    this.feed = new GreenStream(this.cfg.alienShield.color, 0.7); // what a killed beetle gives the shield
    this.feed.init(scene);
    this.fire = new WitchFire(this.cc.raise.color);
    this.fire.init(scene);
    this.deep = 0; // how far Tom's eyes are into the last chamber's light
    this.shine = { x: 0, y: 0, z: 0 }; // where her light is, this strong
    this.shineK = 0;
    // Bigfoot and his cocoon.
    const bc = this.cfg.bigfoot;
    this.figure = new PosedFigure({ spec: bigfootSpec(bc), pose: bigfootPose, albedo: bc.albedo, poseRate: bc.poseRate, thermalGlow: bc.thermalGlow });
    this.figure.init(scene);
    this.cocoons = [buildCocoon(bc.cocoon, 0), buildCocoon(bc.cocoon, 1)];
    const at = this.toWorld(CAVE.cocoon.x, CAVE.cocoon.z);
    for (const c of this.cocoons) {
      c.group.position.set(at.x, floorY, at.z);
      c.group.rotation.y = Math.PI; // facing back down the cave, at whoever comes in
      scene.add(c.group);
    }
    this.big = { active: true, x: at.x, y: floorY, z: at.z, facing: Math.PI, state: 'bound', timer: 0, walked: 0, look: 0 };
    this.resetFight();
    return {
      update: () => {},
      dispose: () => {
        this.model?.dispose();
        this.model = null;
        this.mothRenderer?.dispose?.();
        this.mothRenderer = null;
        for (const fx of [this.gaze, this.green, this.feed, this.fire]) fx?.dispose();
        this.gaze = this.green = this.feed = this.fire = null;
        this.combat.flares?.renderer?.lend?.(null);
        this.flashlight?.gutter?.(0);
        this.figure?.dispose();
        this.figure = null;
        for (const c of this.cocoons ?? []) {
          c.group.removeFromParent();
          c.dispose();
        }
        this.cocoons = null;
        this.target.targetable = false;
      },
    };
  }

  // The fight as the flags say: the Mothman lying where he fell, or dead there.
  resetFight() {
    if (!this.moth) return;
    const at = this.toWorld(CAVE.mothman.x, CAVE.mothman.z);
    Object.assign(this.moth, { x: at.x, z: at.z, y: this.floorY, state: 'corpse', timer: 99, facing: Math.PI, pitch: 0, roll: 0, eyes: 1, mothPose: null });
    this.gaze?.off();
    this.fire?.burn(0);
    this.shineK = 0;
    this.watch = null;
    this.watchable = true;
    this.moth.active = !this.visiting;
    this.stage = this.visiting ? 'visit' : this.has('mothmanDead') ? 'dead' : 'lying'; // 'visit' | 'lying' | 'scene' | 'fight' | 'dead'
    this.target.targetable = false;
    this.big.state = this.has('bigfootFreed') ? 'stand' : 'bound';
    this.freedAt = null;
  }

  onEnter() {
    if (!this.visiting) this.set('caveEntered');
    this.hatched = new Set();
    this.flashlight?.setOn?.(true);
    if (this.sfx) this.sfx.muffled = 1; // things happen in here
    this.bus.emit('cave:entered');
  }

  onLeave() {
    this.beetles?.clear?.();
  }

  enter() {
    if (!this.ready || this.inside) return false;
    this.player.riding?.dismount?.();
    // Out here, before he goes in: a death in there tries again from the mouth.
    if (!this.visiting && !this.has('mothmanDead')) this.bus.emit('checkpoint:here', { label: 'the cave', x: this.player.position.x, z: this.player.position.z, yaw: this.player.yaw ?? 0 });
    return this.interiors.enter(ID);
  }

  leave() {
    if (this.inside) this.interiors.leave();
  }

  // ---- each frame ---------------------------------------------------------------------------

  update(dt, input, playing, canInteract) {
    if (!this.ready || this.demo?.active) return;
    if (this.inside && this.model) {
      if (playing) this.updateInside(dt);
      if (!this.inside || !this.model) return; // (left partway through the frame)
      this.draw(dt);
    }
    const best = canInteract && input && playing ? this.pick(input.activeDevice === 'gamepad' ? 'X' : 'E') : null;
    const key = best?.act ? best.key : null;
    const done = this.hold.update(dt, key, Boolean(input?.isDown('interact')) && Boolean(best), best?.seconds ?? 1);
    if (done && best?.act) best.act();
    this.hud.prompt = best ? (this.hold.active && best.busy ? best.busy : best.prompt) : '';
    this.hud.progress = this.hold.key !== null ? this.hold.progress : 0;
  }

  updateInside(dt) {
    const tom = this.toCave(this.player.position);
    if (this.stage === 'visit') return this.updateVisit(dt, tom);
    // 2: the eggs hatch as he comes level with each clutch. (The last chamber's are the Mothman's to wake.)
    if (!this.has('mothmanDead')) {
      this.model.eggs.forEach((e, i) => {
        if (this.hatched.has(i) || inLair(e.z) || Math.hypot(tom.x - e.x, tom.z - e.z) > this.cc.hatchWithin) return;
        this.hatched.add(i);
        this.hatch(e);
      });
    }
    if (this.stage !== 'scene') this.beetles?.update(dt, true); // (the interiors' pool is stepped by whoever's using it)
    // 3: the Mothman.
    const m = this.moth;
    m.timer += dt;
    m.flash = Math.max(0, m.flash - dt);
    if (this.stage === 'lying' && tom.z >= this.cc.raise.from) this.raise();
    if (this.stage === 'fight') {
      this.fight.update(dt, tom);
      this.show();
      if (this.relight > 0 && (this.relight -= dt) <= 0) this.fire?.burn(1);
    }
    this.lightUp(dt, tom);
    // Tom's kept off the cocoon, and back from Bigfoot once he's out of it (he comes out where Tom stood).
    const limit = CAVE.cocoon.z - (this.big.state === 'bound' ? this.cc.cocoonClear : this.cc.freed.ahead + this.cc.bigfootClear);
    if (tom.z > limit && Math.abs(tom.x - CAVE.cocoon.x) < 2.2) this.player.position.z = this.mouth.z + limit;
    // 4: Bigfoot, once he's cut free.
    if (this.freedAt !== null) {
      this.freedAt += dt;
      this.big.state = this.given ? 'thanks' : freedPose(this.freedAt, this.cc.freed);
    }
  }

  // ---- in for a look (Part One) ----------------------------------------------------------------------

  updateVisit(dt, tom) {
    const V = this.cc.visit;
    const from = this.cc.light;
    if (tom.z > V.stop) this.player.position.z = this.mouth.z + V.stop; // (nothing he can see: he just doesn't)
    if (!this.watch) {
      this.watchable ||= tom.z < V.again;
      this.light.ambientDay = this.light.ambientNight = from.ambientDay;
      if (this.watchable && tom.z >= V.from) this.startWatch();
      return;
    }
    // His torch dies; the dark comes in; then they open.
    const w = this.watch;
    const was = w.t;
    w.t += dt;
    const past = (t) => was < t && w.t >= t;
    const shut = V.opens + V.looks;
    const dark = Math.min(1, w.t / V.darkIn) * Math.min(1, Math.max(0, (V.over - w.t) / V.lightIn));
    this.light.ambientDay = this.light.ambientNight = from.ambientDay * (1 - dark) + V.ambient * dark;
    const k = Math.min(1, Math.max(0, (w.t - V.opens) / V.lids)) * Math.min(1, Math.max(0, (shut - w.t) / V.lids));
    const m = this.moth;
    m.timer += dt;
    m.active = w.t > V.opens - 0.5 && w.t < shut + 0.5;
    m.eyes = V.eyes * k;
    // Up off the ground and at his face, then a step nearer.
    const at = this.toWorld(0, V.standAt - V.comes * Math.min(1, Math.max(0, (w.t - V.opens - V.lids) / (V.looks - V.lids))));
    m.x = at.x;
    m.z = at.z;
    m.facing = Math.atan2(this.player.position.x - m.x, this.player.position.z - m.z);
    if (past(V.opens)) this.sfx?.play('mothWake', m);
    if (past(V.opens + 0.4)) this.sfx?.play('heartbeat');
    if (past(V.opens + V.card)) this.bus.emit('cave:watched');
    if (w.t < V.over) return;
    this.watch = null;
    m.active = false;
  }

  startWatch() {
    const V = this.cc.visit;
    this.watch = { t: 0 };
    this.watchable = false;
    this.flashlight?.gutter?.(V.over - 0.4);
    Object.assign(this.moth, { active: false, y: this.floorY, state: 'perch', timer: 0, pitch: 0, roll: 0, look: 0, eyes: 0, mothPose: null });
    this.sfx?.play('mothFlutter', this.toWorld(0, V.standAt));
  }

  draw(dt) {
    this.model.update?.(dt, this.daylight?.() ?? 1);
    this.mothRenderer.update([this.moth], dt);
    this.green.update(dt);
    this.feed.update(dt);
    this.fire.update(dt);
    const b = this.big;
    b.timer += dt;
    b.look = 0;
    this.cocoons[0].group.visible = b.state === 'bound' && this.stage !== 'visit';
    this.cocoons[1].group.visible = b.state !== 'bound';
    // Out of the cocoon he's a pace and a half in front of it.
    const at = this.toWorld(CAVE.cocoon.x, CAVE.cocoon.z);
    const out = b.state === 'bound' ? 0 : this.cc.freed.ahead;
    b.x = at.x;
    b.z = at.z - out;
    this.figure.update(b, dt, false);
  }

  hatch(egg) {
    const n = this.cc.hatch;
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2;
      const at = confine(egg.x + Math.sin(a) * 1.2, egg.z + Math.cos(a) * 1.2, 0.5);
      const w = this.toWorld(at.x, at.z);
      this.beetles?.spawn(w.x, w.z, a, {
        space: ID,
        y: this.floorY,
        floorAt: () => this.floorY,
        confine: (pos, y, r) => {
          const c = confine(pos.x - this.mouth.x, pos.z - this.mouth.z, r);
          pos.x = this.mouth.x + c.x;
          pos.z = this.mouth.z + c.z;
        },
        speedScale: 1,
      });
    }
    this.sfx?.play('crateBreak', this.toWorld(egg.x, egg.z));
  }

  // ---- the last chamber -----------------------------------------------------------------------------

  // Her, standing over him, and he gets up. Seen once: back in again (he went out for breath), he's up already.
  raise() {
    const at = this.toWorld(CAVE.mothman.x, CAVE.mothman.z);
    if (this.seen) {
      this.begin();
      return;
    }
    this.stage = 'scene';
    this.seen = true;
    this.glow(0);
    const dy = this.floorY - this.world.ground.heightAt(at.x, at.z);
    const dyHer = this.floorY - this.world.ground.heightAt(at.x, at.z + this.cc.raise.herBack);
    const anchors = {
      caveMoth: { x: at.x, z: at.z, yaw: 0, dy },
      caveHer: { x: at.x, z: at.z + this.cc.raise.herBack, yaw: Math.PI, dy: dyHer }, // behind him, facing Tom
    };
    if (!this.cutscenes?.play('cave.lair', { anchors, onDone: () => this.begin() })) this.begin();
  }

  // Her light behind her, stronger as her arms go up, and the floor round him.
  glow(k) {
    const m = this.moth;
    this.green?.glow(k, m.x, this.floorY, m.z);
    const R = this.cc.raise;
    this.lightAt(m.x, 2.7, m.z + R.herBack + 1.8, R.dim + (1 - R.dim) * k);
  }

  lightAt(x, up, z, k) {
    this.shine.x = x;
    this.shine.y = this.floorY + up;
    this.shine.z = z;
    this.shineK = k;
  }

  // His wings: the torch, and the fire with it.
  blowOut(seconds) {
    this.flashlight?.gutter?.(seconds);
    this.fire?.snuff();
    this.fire?.burn(0);
    this.relight = seconds;
  }

  // Off where she stood and up out of the rock, into him.
  pour() {
    const m = this.moth;
    this.lightAt(m.x, 1.3, m.z, 0.5);
    this.green?.glow(0, m.x, this.floorY, m.z);
    this.green?.pour({ x: m.x, y: this.floorY, z: m.z + this.cc.raise.herBack }, { x: m.x, y: this.floorY + 0.45, z: m.z });
  }

  rise(to) {
    const m = this.moth;
    if (this.stage !== 'scene' || m.state === to) return;
    m.state = to;
    m.timer = 0;
    m.eyes = to === 'mantle' ? this.cc.mothman.eyes : 2;
    this.shineK = 0; // it's all in him
  }

  // The chamber's own light, and hers in it.
  lightUp(dt, tom) {
    const from = this.cc.light;
    const to = this.cc.lairLight;
    this.deep += ((tom.z > 42 ? 1 : 0) - this.deep) * Math.min(1, dt * 1.5);
    const k = this.deep;
    this.light.ambientDay = this.light.ambientNight = from.ambientDay + (to.ambient - from.ambientDay) * k;
    this.light.fogFar = from.fogFar + (to.fogFar - from.fogFar) * k;
    this.light.ambientColor = (this.c0 ??= new THREE.Color()).setHex(from.ambientColor).lerp((this.c1 ??= new THREE.Color()).setHex(to.color), k).getHex();
    const R = this.cc.raise;
    let on = this.shineK;
    if (this.fire && this.fire.k > 0.02 && on === 0) {
      const f = this.fire.at;
      this.shine.x = f.x;
      this.shine.y = f.y + 1.5;
      this.shine.z = f.z;
      on = R.fire * this.fire.flicker;
    }
    this.combat.flares?.renderer?.lend?.(on > 0 ? this.shine : null, R.light, on);
  }

  // Up, and at him.
  begin() {
    if (!this.inside || !this.moth || this.has('mothmanDead')) return;
    this.green?.glow(0, this.moth.x, this.floorY, this.moth.z);
    this.stage = 'fight';
    this.shineK = 0;
    this.relight = 0;
    const h = this.toWorld(CAVE.hearth.x, CAVE.hearth.z);
    this.fire?.burn(1, h.x, this.floorY, h.z);
    this.fight.reset(CAVE.mothman.x, CAVE.mothman.z);
    this.target.targetable = true;
    this.show();
  }

  // The fight's Mothman into the world's: where he is, how he looks, what can be hit of him, the red on the floor.
  show() {
    const f = this.fight;
    const m = this.moth;
    const at = this.toWorld(f.x, f.z);
    m.x = at.x;
    m.y = this.floorY + f.y;
    m.z = at.z;
    m.facing = f.facing;
    f.look(m);
    const s = Math.sin(m.facing);
    const c = Math.cos(m.facing);
    // On the roof he's stretched out behind his own feet: he's hit about the middle of that.
    const flat = m.state === 'cling';
    const t = this.target;
    t.targetable = f.alive && !f.hidden;
    t.noRam = !f.open; // a flit goes clear of him while he's coming; into him when he's down
    t.x = m.x - (flat ? s : 0);
    t.y = m.y - (flat ? 1.1 : m.state === 'dive' ? 0.6 : 0);
    t.z = m.z - (flat ? c : 0);
    const h = this.cfg.mothman.height;
    const wind = f.wind;
    if (flat) this.gaze.eyes(wind, m.x - s * h * 0.9, m.y - 0.35, m.z - c * h * 0.9);
    else this.gaze.eyes(wind, m.x + s * 0.45, m.y + h * (m.state === 'perch' ? 0.55 : 0.9), m.z + c * 0.45);
    const k = f.mark;
    this.gaze.spot(k.k, this.mouth.x + k.x, this.floorY, this.mouth.z + k.z, k.r, k.locked);
  }

  // One of his gets Tom (dir: which way it throws him), or his shield (dir null).
  strike(damage, dir) {
    const M = this.cc.mothman;
    this.combat.hurtPlayer(damage, dir ? 1.8 : 1, { x: this.moth.x, z: this.moth.z });
    if (dir) this.player.push?.(dir.x * M.push, dir.z * M.push, 2.5);
  }

  landed(x, z) {
    const at = this.toWorld(x, z);
    for (let i = 0; i < 3; i++) this.combat.fx?.dust?.(at.x, this.floorY, at.z);
    const d = Math.hypot(this.player.position.x - at.x, this.player.position.z - at.z);
    if (d < 9) this.player.shake?.(0.5 * (1 - d / 9));
  }

  // His shriek: the next clutch in the chamber.
  brood() {
    const i = this.model.eggs.findIndex((e, n) => inLair(e.z) && !this.hatched.has(n));
    if (i < 0) return;
    this.hatched.add(i);
    this.hatch(this.model.eggs[i]);
  }

  // A beetle killed in here: what was in it goes into the shield.
  fed(beetle) {
    const s = this.combat?.alienShield;
    if (!this.inside || !s?.has) return;
    s.charge = Math.min(s.cfg.battery.capacity, s.charge + this.cc.beetleCharge);
    const p = this.player.position;
    this.feed?.pour({ x: beetle.x, y: this.floorY + 0.2, z: beetle.z }, { x: p.x, y: this.floorY + 1.1, z: p.z });
  }

  hitMothman(amount, part = null, at = null) {
    if (!this.inside || this.stage !== 'fight') return false;
    const m = this.moth;
    const { dealt, killed } = this.fight.hit(amount);
    // (Off his shut wings it's no more than dust.)
    if (dealt > amount * 0.5) {
      m.flash = this.cfg.mothman.hitFlashSeconds ?? 0.12;
      if (at) this.bus.emit('enemy:hit', { x: at.x, y: at.y, z: at.z, part: part === 'head' ? 'head' : 'body', killed });
    } else if (at) this.combat.fx?.dust?.(at.x, at.y, at.z);
    if (!killed) return false;
    this.stage = 'dead';
    Object.assign(m, { y: this.floorY, state: 'dying', timer: 0, pitch: 0, roll: 0, look: 0, eyes: 1 });
    this.gaze.off();
    this.fire?.burn(0, undefined, 0, 0, 0.22); // it dies down with him
    this.target.targetable = false;
    this.set('mothmanDead');
    this.sfx?.play('screech', m);
    this.bus.emit('cave:mothmanDead');
    return true;
  }

  // ---- hold X ---------------------------------------------------------------------------------

  // Where the Blessing's buried at home: open yard, the other side of the door from the flares' spot.
  get burySpot() {
    return (this.buryAt ??= burySpotIn(this.station.layout, this.cc.buryClear));
  }

  pick(X) {
    const p = this.player.position;
    const dist = (q) => Math.hypot(p.x - q.x, p.z - q.z);
    if (this.inside) {
      const tom = this.toCave(p);
      if (tom.z < 2.6) return { key: 'out', prompt: `Hold ${X}: go out`, seconds: 0.8, act: () => this.leave() };
      const cocoon = this.toWorld(CAVE.cocoon.x, CAVE.cocoon.z - 2.4);
      if (dist(cocoon) < this.cc.interactRange + 1.2) {
        if (!this.has('mothmanDead')) return null; // (the prompt's not there while he's alive)
        if (this.freedAt === null && !this.has('bigfootFreed')) return { key: 'cut', prompt: `Hold ${X}: cut him free`, busy: 'Cutting…', seconds: this.cc.cutSeconds, act: () => this.cutFree() };
        if (this.freedAt !== null && !this.given && this.big.state === 'give') return { key: 'take', prompt: `Hold ${X}: take it`, seconds: 0.8, act: () => this.takeBlessing() };
      }
      return null;
    }
    if (this.player.riding) return null;
    // Out in the world: the mouth, and the spot at home.
    if (this.roadNorth?.brushCleared && dist(this.mouth) < this.cc.mouthRange) return { key: 'in', prompt: `Hold ${X}: go in`, seconds: 1.0, act: () => this.enter() };
    if (this.has('bigfootFreed') && !this.has('blessingBuried') && this.station && dist(this.burySpot) < this.cc.interactRange) return { key: 'bury', prompt: `Hold ${X}: bury the Blessing`, busy: 'Digging…', seconds: this.cc.burySeconds, act: () => this.bury() };
    return null;
  }

  cutFree() {
    this.freedAt = 0;
    this.sfx?.play('pickup');
  }

  takeBlessing() {
    this.given = true;
    this.set('bigfootFreed');
    this.combat?.armour?.add?.('nature', this.cc.natureArmour);
    this.sfx?.play('pickup');
    this.combat?.hud?.pickup?.(`The Blessing. Nature armour +${this.cc.natureArmour}`);
    this.bus.emit('cave:freed');
  }

  bury() {
    this.set('blessingBuried');
    this.station.state.blessing = true;
    this.sfx?.play('pickup');
    this.dialogue?.play('cave.blessing.ellen');
    this.bus.emit('cave:blessing');
  }

  // ---- debug ----------------------------------------------------------------------------------

  addDebugItems(menu) {
    const cat = menu.category(DEBUG.story);
    cat.addItem(() => `The Bigfoot cave: go in (${this.inside ? 'inside' : this.has('mothmanDead') ? 'Mothman dead' : 'not yet'})`, () => {
      this.set('mothmanZapped');
      this.enter();
    });
    cat.addItem('The Bigfoot cave: in for a look (Part One: the eyes)', () => {
      this.leave();
      for (const f of ['mothmanZapped', ...CAVE_FLAGS]) this.progress?.setFlag(f, false);
      this.enter();
    });
    cat.addItem('The Bigfoot cave: her, over the Mothman (the last chamber)', () => {
      this.set('mothmanZapped');
      this.progress?.setFlag('mothmanDead', false);
      this.seen = false;
      if (!this.inside) this.enter();
      else this.resetFight();
      const at = this.toWorld(0, this.cc.raise.from - 1.2);
      this.player.position.x = at.x;
      this.player.position.z = at.z;
      this.player.yaw = Math.PI;
    });
    cat.addItem('The Bigfoot cave: kill the Mothman', () => {
      if (!this.inside) return;
      if (this.stage !== 'fight') this.begin();
      this.fight.broods = this.cc.mothman.broodAt.length;
      this.hitMothman(1e6);
    });
    cat.addItem('The Bigfoot cave: start it again (flags cleared)', () => {
      this.leave();
      for (const f of CAVE_FLAGS) this.progress?.setFlag(f, false);
      this.reset();
    });
  }

  overlayLine() {
    return `cave ${this.inside ? `in ${this.stage} ${this.fight.move} ${this.fight.phase} ${Math.round(this.fight.health)}` : '-'}${this.has('bigfootFreed') ? ' freed' : ''}`;
  }

  dispose() {
    this.leave();
  }
}
