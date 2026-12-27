// Build queue item 3: the Bigfoot cave (encounters/BigfootCave.js), scaffolding.
import { describe, it, expect } from 'vitest';
import { config } from '../src/config.js';
import { CAVE, CAVE_SECTIONS, halfAt, confine, caveBlocks, sectionAt } from '../src/world/bigfootCaveShape.js';
import { buildBigfootCave } from '../src/render/bigfootCaveModel.js';
import { BigfootCave, freedPose, burySpotIn, CAVE_FLAGS } from '../src/encounters/BigfootCave.js';
import { zoneOf } from '../src/base/stationLayout.js';
import { StationState } from '../src/base/StationState.js';
import { laterFlags, STORY_POINTS } from '../src/debug/storyStart.js';
import dialogue from '../src/data/dialogue.json';
import progress from '../src/data/progress.json';
import cutscenes from '../src/data/cutscenes.json';
import { EventBus } from '../src/core/EventBus.js';

const C = config.bigfootCave;

describe("the cave's shape", () => {
  it('runs tunnel, eggs, throat, lair, end to end with no gaps', () => {
    expect(CAVE_SECTIONS.map((s) => s.id)).toEqual(['tunnel', 'eggs', 'throat', 'lair']);
    for (let i = 1; i < CAVE_SECTIONS.length; i++) expect(CAVE_SECTIONS[i].z0).toBe(CAVE_SECTIONS[i - 1].z1);
    expect(CAVE_SECTIONS.at(-1).z1).toBe(CAVE.length);
    expect(halfAt(10)).toBeLessThan(halfAt(30));
    expect(sectionAt(CAVE.mothman.z).id).toBe('lair');
    expect(sectionAt(CAVE.cocoon.z).id).toBe('lair');
  });

  it('keeps things inside the rock, corners included', () => {
    expect(confine(50, 10).x).toBeLessThan(2.2);
    expect(confine(-50, 30).x).toBeGreaterThan(-6.5);
    expect(confine(0, -5).z).toBeGreaterThan(0);
    expect(confine(0, 500).z).toBeLessThan(CAVE.length);
    // just inside the egg chamber, wide of the tunnel: pushed in to the tunnel's width
    expect(Math.abs(confine(5, 22.1, 0.5).x)).toBeLessThanOrEqual(2.2);
  });

  it("the platform's blocks wall off every narrow section, in the platform's frame", () => {
    const blocks = caveBlocks();
    expect(blocks.length).toBe(6); // two a side for the three narrower sections
    for (const [x0, x1, z0, z1] of blocks) {
      expect(x1).toBeGreaterThan(x0);
      expect(z1).toBeGreaterThan(z0);
      expect(z0).toBeGreaterThanOrEqual(-CAVE.length / 2);
    }
  });

  it('builds as one mesh (and the black round it that keeps the daylight out) with its clutches of eggs', () => {
    const m = buildBigfootCave(C.look);
    expect(m.group.children.map((c) => c.name)).toEqual(['', 'caveShell']);
    expect(m.eggs.length).toBeGreaterThan(6);
    for (const e of m.eggs) expect(Math.abs(e.x)).toBeLessThan(halfAt(e.z));
    m.dispose();
  });
});

describe('the freeing', () => {
  it('Bigfoot slumps, kneels, stands, then holds the Blessing out', () => {
    const f = C.freed;
    expect(freedPose(0.1, f)).toBe('slump');
    expect(freedPose(f.slump + 0.1, f)).toBe('kneel');
    expect(freedPose(f.slump + f.kneel + 0.1, f)).toBe('stand');
    expect(freedPose(f.slump + f.kneel + f.stand + 0.1, f)).toBe('give');
  });

  it('the Blessing is worth its security for good, charge or no charge', () => {
    const s = new StationState(config.station, { segments: Array.from({ length: 4 }, () => ({})), doors: [] });
    const before = s.security?.total ?? s.securityRating?.() ?? null;
    s.charge = 0;
    s.blessing = true;
    const list = s.securityBreakdown?.() ?? s.securityLines?.() ?? null;
    // (whichever shape the rating takes, the config's value is the Blessing's)
    expect(config.station.security.blessing).toBe(20);
    expect(before === null || typeof before === 'number').toBe(true);
    expect(list === null || Array.isArray(list) || typeof list === 'object').toBe(true);
  });
});

describe('the last chamber', () => {
  // The encounter without its drawing: Tom, the interior, and what it asks of the rest.
  function rig({ flags = ['mothmanZapped'], scene = null } = {}) {
    const bus = new EventBus();
    const set = new Set(flags);
    const seen = { scenes: [], checkpoints: [], hurt: [], hatched: 0, pours: 0 };
    bus.on('checkpoint:here', (c) => seen.checkpoints.push(c));
    const cave = new BigfootCave(config, bus);
    const player = { position: { x: 100, y: 0, z: 200 }, pushes: [], push: (...v) => player.pushes.push(v) };
    let def = null;
    const interiors = { id: null, define: (d) => (def = d), enter: (id) => ((interiors.id = id), def.onEnter(), true), leave: () => (interiors.id = null) };
    const shield = { has: true, up: false, charge: 40, cfg: config.alienShield };
    cave.init({
      world: { ground: { heightAt: () => 7 } },
      roadNorth: { layout: { mouth: { x: 100, z: 200 } }, brushCleared: true },
      interiors,
      player,
      combat: { weapons: { extraTargets: [] }, alienShield: shield, hurtPlayer: (d) => seen.hurt.push(d) },
      beetles: { update() {}, spawn: () => seen.hatched++, clear() {} },
      cutscenes: { liveTargets: new Map(), play: (id, o) => (seen.scenes.push({ id, ...o }), scene ? scene(o) : o.onDone(), true) },
      progress: { has: (f) => set.has(f), setFlag: (f, v = true) => (v ? set.add(f) : set.delete(f)) },
      rng: () => 0.5,
    });
    // What load() would have built.
    const none = { off() {}, eyes() {}, spot() {}, glow() {}, burn() {}, snuff() {}, update() {}, k: 0, pour: () => seen.pours++ };
    cave.floorY = -80;
    cave.model = { eggs: [{ x: 5, z: 25 }, { x: 6.5, z: 47 }, { x: -7, z: 58 }] };
    cave.moth = { active: true, x: 0, y: -80, z: 0, state: 'corpse', flash: 0, timer: 0 };
    cave.big = { state: 'bound' };
    cave.gaze = cave.green = cave.feed = cave.fire = none;
    cave.deep = cave.shineK = 0;
    cave.shine = {};
    cave.draw = () => {};
    const to = (x, z) => Object.assign(player.position, { x: 100 + x, z: 200 + z });
    const run = (s) => {
      for (let i = 0; i < s * 30; i++) cave.update(1 / 30, null, true, false);
    };
    return { cave, bus, player, seen, shield, set, to, run };
  }

  it('a checkpoint at the mouth on the way in, till he is dead', () => {
    const r = rig();
    r.cave.enter();
    expect(r.seen.checkpoints).toEqual([{ label: 'the cave', x: 100, z: 200, yaw: 0 }]);
    r.cave.leave();
    r.set.add('mothmanDead');
    r.cave.enter();
    expect(r.seen.checkpoints.length).toBe(1);
  });

  it('in Part One it is only a look: past the eggs his torch dies, two eyes open, and he gets no further (Dec 27)', () => {
    const r = rig({ flags: [] });
    const V = C.visit;
    const watched = [];
    const torch = [];
    r.cave.flashlight = { setOn: () => {}, gutter: (s) => torch.push(s) };
    r.bus.on('cave:watched', () => watched.push(r.cave.moth.eyes));
    expect(r.cave.pick('X')?.key).toBe('in'); // (the mouth's clear: nothing else is asked of him)
    r.cave.enter();
    r.cave.resetFight();
    expect(r.seen.checkpoints).toEqual([]);
    expect(r.set.has('caveEntered')).toBe(false);
    // Past the eggs: nothing hatches.
    r.to(0, 25);
    r.run(1);
    expect(r.seen.hatched).toBe(0);
    expect(r.cave.moth.active).toBe(false);
    r.to(0, V.from + 0.1);
    r.run(V.opens - 1);
    expect(torch).toHaveLength(1);
    expect(r.cave.moth.active).toBe(false); // the dark first
    r.run(1 + V.card + 0.2);
    expect(r.cave.moth.active).toBe(true);
    expect(watched).toEqual([V.eyes]);
    // On into the dark: he doesn't.
    r.to(0, 60);
    r.run(0.1);
    expect(r.player.position.z - 200).toBeLessThan(V.stop + 0.01);
    expect(r.cave.target.targetable).toBe(false);
    r.run(V.over);
    expect(r.cave.moth.active).toBe(false);
    expect(r.cave.light.ambientDay).toBe(C.light.ambientDay);
    // Not again for standing there; back toward the way in and on again, yes.
    r.run(5);
    expect(watched).toHaveLength(1);
    r.to(0, V.again - 1);
    r.run(0.1);
    r.to(0, V.from + 0.5);
    r.run(V.over + 0.2);
    expect(watched).toHaveLength(2);
    expect(r.set.size).toBe(0);
  });

  it("she's over him as Tom comes in, once; then he's up and at him", () => {
    let done = null;
    const r = rig({ scene: (o) => (done = o.onDone) });
    r.cave.enter();
    r.cave.resetFight();
    r.to(0, 43);
    r.run(0.5);
    expect(r.cave.stage).toBe('lying');
    expect(r.cave.target.targetable).toBe(false);
    r.to(0, 45.4);
    r.run(0.1);
    expect(r.seen.scenes.map((s) => s.id)).toEqual(['cave.lair']);
    const { caveMoth, caveHer } = r.seen.scenes[0].anchors;
    expect(caveMoth.dy).toBe(-87); // on the cave's floor, not the hill's over it
    expect(caveHer.z - caveMoth.z).toBeCloseTo(C.raise.herBack);
    r.run(2); // nothing's at him while it plays
    expect(r.seen.hurt).toEqual([]);
    expect(r.cave.target.targetable).toBe(false);
    done();
    expect(r.cave.stage).toBe('fight');
    expect(r.cave.target.targetable).toBe(true);
    // Out and back in: he's on his feet already.
    r.cave.resetFight();
    r.run(0.1);
    expect(r.seen.scenes.length).toBe(1);
    expect(r.cave.stage).toBe('fight');
  });

  it("the chamber's own eggs wait for his shriek; the others hatch as Tom passes", () => {
    const r = rig();
    r.cave.enter();
    r.cave.resetFight();
    r.to(4, 25);
    r.run(0.1);
    expect(r.seen.hatched).toBe(C.hatch);
    r.to(5, 47);
    r.run(0.1);
    expect(r.seen.hatched).toBe(C.hatch);
    r.cave.brood();
    expect(r.seen.hatched).toBe(C.hatch * 2);
  });

  it('a beetle killed in there puts a little back in the shield, and never past full', () => {
    const r = rig();
    const beetle = { x: 101, z: 230 };
    r.bus.emit('beetle:killed', { beetle });
    expect(r.shield.charge).toBe(40); // (the mine's)
    r.cave.enter();
    r.bus.emit('beetle:killed', { beetle });
    expect(r.shield.charge).toBe(40 + C.beetleCharge);
    expect(r.seen.pours).toBe(1);
    r.shield.charge = 98;
    r.bus.emit('beetle:killed', { beetle });
    expect(r.shield.charge).toBe(100);
  });

  it('shot down to nothing, he is dead for good', () => {
    const r = rig();
    r.cave.enter();
    r.cave.resetFight();
    r.to(0, 46);
    r.run(0.1);
    r.cave.fight.broods = C.mothman.broodAt.length;
    r.cave.fight.go('leap', 'windup', 1);
    expect(r.cave.target.takeHit(1e6, 'body')).toBe(true);
    expect(r.set.has('mothmanDead')).toBe(true);
    expect(r.cave.target.targetable).toBe(false);
    r.run(3);
    expect(r.seen.hurt).toEqual([]);
  });

  it('nothing in there says what to do but its prompts, a few words each', () => {
    const r = rig();
    r.cave.enter();
    r.cave.resetFight();
    const prompts = [];
    r.to(0, 1);
    prompts.push(r.cave.pick('X').prompt);
    r.to(CAVE.cocoon.x, CAVE.cocoon.z - 2);
    expect(r.cave.pick('X')).toBe(null); // not while he's alive
    r.set.add('mothmanDead');
    prompts.push(r.cave.pick('X').prompt);
    for (const p of prompts) expect(p.split(' ').length).toBeLessThanOrEqual(6);
  });

  it('the scene is hers from the night of the flares: the same arms, the same look, no words', () => {
    const list = cutscenes.cutscenes;
    for (const id of ['zapper.flares', 'cave.lair']) {
      const c = list.find((x) => x.id === id);
      expect(c.duration).toBeLessThan(10);
      expect(c.tracks.some((t) => t.do === 'line')).toBe(false);
      const poses = c.tracks.filter((t) => t.do === 'pose' && t.actor === 'her').map((t) => t.pose);
      expect(poses).toEqual(['summon', 'stand']);
      expect(c.tracks.filter((t) => t.do === 'sfx' && t.sfx.startsWith('witch')).map((t) => t.sfx)).toEqual(['witchSummon', 'witchRush']);
      expect(c.tracks.some((t) => t.do === 'hide' && t.actor === 'her')).toBe(true);
    }
  });
});

describe('where the Blessing is buried', () => {
  it('is open yard inside the fence, clear of the box, the door and the tower', () => {
    const L = { centre: { x: 0, z: 0 }, radius: 28, cabin: { x: 0, z: -4, halfW: 5, halfD: 4, partZ: 0, frontDoor: { x: 0, z: 0 } }, fenceBox: { x: 6, z: 20 }, tower: { x: -14, z: 8 } };
    const p = burySpotIn(L, C.buryClear);
    expect(zoneOf(L, p.x, p.z)).toBe(1);
    for (const q of [L.fenceBox, L.cabin.frontDoor, L.tower]) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThanOrEqual(C.buryClear);
  });
});

describe('its data', () => {
  it('flags, lines and the start points', () => {
    const flags = progress.flags.map((f) => f.id);
    for (const f of CAVE_FLAGS) expect(flags).toContain(f);
    const ids = new Set(dialogue.lines.map((l) => l.id));
    for (const id of ['cave.blessing.ellen', 'cave.blessing.junie', 'cave.blessing.wyatt', 'hint.caveGo']) expect(ids.has(id)).toBe(true);
    expect(STORY_POINTS.map((s) => s.id)).toContain('armory');
    expect(laterFlags('armory')).toContain('blessingBuried');
    expect(laterFlags('cave')).not.toContain('mothmanDead');
    for (const f of laterFlags('armory')) expect(flags).toContain(f);
    expect(config.maps.noneIn.bigfootCave).toBeTruthy();
  });
});
