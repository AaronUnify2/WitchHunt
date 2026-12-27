// The first day (M9.2): the campsite's frame and layout, the order
// guarantee, the campers' car, the device's memory, cued lines, the
// cutscenes and the starting kit.
import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
import { clearingFrame, frameToWorld, frameYaw, frameAnchor, frameEdge } from '../src/world/clearingFrame.js';
import { localToWorld, validateCutscenes } from '../src/story/cutsceneTimeline.js';
import { placeVehicles } from '../src/world/vehiclePlacement.js';
import { pickLine, hasNewLine } from '../src/story/dialoguePicker.js';
import { MetaStore } from '../src/meta/MetaStore.js';
import { Rng } from '../src/core/Rng.js';
import campsite from '../src/data/campsite.json';
import vehicleData from '../src/data/vehicles.json';
import dialogueData from '../src/data/dialogue.json';
import cutsceneData from '../src/data/cutscenes.json';
import lootData from '../src/data/loot.json';
import { makeMap, makeGround, config } from './mapFixture.js';

const map = makeMap(1);

describe("the campsite's frame", () => {
  const f = clearingFrame(map, 'campsite', 'home');

  it('is the same on every seed (the cluster is fixed)', () => {
    expect(clearingFrame(makeMap(77), 'campsite', 'home')).toEqual(f);
  });

  it('starts where the path from home walks in, and faces into the clearing', () => {
    expect(Math.hypot(f.entrance.x - f.x, f.entrance.z - f.z)).toBeCloseTo(f.radius, 1);
    const home = map.clearings[0];
    // The entrance is on home's side of the clearing.
    expect(Math.hypot(f.entrance.x - home.x, f.entrance.z - home.z)).toBeLessThan(Math.hypot(f.x - home.x, f.z - home.z));
    const e = frameToWorld(f, 0, -f.radius);
    expect(e.x).toBeCloseTo(f.entrance.x, 5);
    expect(e.z).toBeCloseTo(f.entrance.z, 5);
  });

  it("puts +x on your right as you walk in (seen from above, x east and z south)", () => {
    // Walking north (forward (0, -1)), your right is east (+x).
    const north = { x: 0, z: 0, radius: 10, fx: 0, fz: -1, rx: 1, rz: 0, yaw: Math.atan2(0, -1) };
    const r = clearingFrame({ clearings: [{ cluster: true, key: 'a', x: 0, z: 0, radius: 10 }, { cluster: true, key: 'b', x: 0, z: 100 }], paths: [] }, 'a', 'b');
    expect(r.fz).toBeCloseTo(north.fz);
    expect(r.rx).toBeCloseTo(1);
    expect(r.rz).toBeCloseTo(0);
    // Turning right lowers the yaw (rotation.y), so 90 degrees right faces east.
    const y = frameYaw(r, 90);
    expect(Math.sin(y)).toBeCloseTo(1);
    expect(Math.cos(y)).toBeCloseTo(0);
    // An edge point at 90 degrees is on the right.
    expect(frameEdge(r, 90).x).toBeCloseTo(10);
  });

  it('matches a cutscene anchor (x right, z ahead)', () => {
    const a = { ...frameAnchor(f), y: 0 };
    for (const [x, z] of [[3, 0], [0, 5], [-2, -7]]) {
      const w = frameToWorld(f, x, z);
      const c = localToWorld(a, [x, 0, z]);
      expect(c.x).toBeCloseTo(w.x, 5);
      expect(c.z).toBeCloseTo(w.z, 5);
    }
  });
});

describe('the campsite layout', () => {
  const f = clearingFrame(map, 'campsite', 'home');
  const ground = makeGround(1);
  const searches = Object.fromEntries(campsite.searches.map((s) => [s.id, s]));

  it('keeps everything inside the clearing', () => {
    for (const s of campsite.searches) expect(Math.hypot(s.x, s.z)).toBeLessThan(f.radius - 2);
    for (const t of campsite.tents) expect(Math.hypot(t.x, t.z)).toBeLessThan(f.radius - 3);
    expect(Math.hypot(campsite.car.x, campsite.car.z)).toBeLessThan(f.radius);
  });

  it('puts the camcorder in the torn tent; no shotgun at the camp (Round 2: it is at the Pruitt farm), rifle rounds instead', () => {
    const cam = campsite.searches.find((s) => s.gives?.some((g) => g.item === 'camcorder'));
    const tent = (id) => campsite.tents.find((t) => t.id === id);
    expect(tent(cam.id).slashed).toBe(true);
    expect(campsite.searches.some((s) => s.gives?.some((g) => g.item === 'shotgun'))).toBe(false);
    const all = campsite.searches.flatMap((s) => [...(s.gives ?? []), ...(s.loot ?? [])]);
    expect(all.some((g) => g.item === 'shotgunAmmo')).toBe(false);
    const sure = campsite.searches.flatMap((s) => s.gives ?? []).filter((g) => g.item === 'rifleAmmo').reduce((n, g) => n + (g.amount ?? 1), 0);
    expect(sure).toBeGreaterThanOrEqual(10);
  });

  it("guarantees a first aid kit and the scrap to patch the torn fence", () => {
    const gives = campsite.searches.flatMap((s) => s.gives ?? []);
    expect(gives.some((g) => g.item === 'firstAid')).toBe(true);
    const scrap = gives.filter((g) => g.item === 'scrap').reduce((n, g) => n + (g.amount ?? 1), 0);
    const sc = config.station;
    const torn = Object.entries(sc.fence.startHealth).reduce((n, [, h]) => n + Math.ceil((1 - h) * sc.costs.fenceRepair), 0);
    expect(config.inventory.startScrap + scrap).toBeGreaterThanOrEqual(torn);
  });

  it('names only real loot items', () => {
    const known = new Set([...Object.keys(lootData.items), 'camcorder', 'shotgun']);
    for (const s of campsite.searches) {
      for (const g of s.gives ?? []) expect(known).toContain(g.item);
      for (const l of s.loot ?? []) expect(known).toContain(l.item);
    }
  });

  it('parks the campers\' car by the path in, with a battery and no alarm', () => {
    const w = frameToWorld(f, campsite.car.x, campsite.car.z);
    const fixed = { campsite: [{ x: w.x, z: w.z, yaw: frameYaw(f, campsite.car.yaw) }] };
    const L = { x: map.clearings[0].x, z: map.clearings[0].z, r: 80 };
    const list = placeVehicles(map, ground, vehicleData, config.vehicles, new Rng(1).fork('vehicles').fork('placement'), [L], [], fixed);
    const car = list.find((v) => v.place === 'campsite');
    expect(car).toBeTruthy();
    expect(car.x).toBeCloseTo(w.x, 5);
    expect(car.z).toBeCloseTo(w.z, 5);
    expect(car.battery).toBe(true);
    expect(car.alarm).toBe(false);
  });

  // Nov 16 (Aaron): the horde out of the trees behind the car (by the path in from home), in two groups.
  it('sends the horde out of the treeline behind the car, in groups', () => {
    const wv = campsite.wave;
    const total = wv.groups.reduce((n, g) => n + g.count, 0) + (wv.lead ? 1 : 0);
    expect(total).toBeGreaterThanOrEqual(12);
    expect(total).toBeLessThanOrEqual(18);
    const carAngle = (Math.atan2(campsite.car.x, campsite.car.z) * 180) / Math.PI;
    const [a, b] = wv.groups[0].arcs[0];
    expect(carAngle).toBeGreaterThan(Math.min(a, b));
    expect(carAngle).toBeLessThan(Math.max(a, b)); // the first group: behind the car
    for (const g of wv.groups) expect(g.beyondEdge[0]).toBeGreaterThan(0); // out of the trees, not out of the ground
    expect(wv.groups[1].after).toBeGreaterThan(8); // a breath to reload between them
  });

  it('has four of the dead at the fire and enough rounds for the lot', () => {
    expect(campsite.fireGroup.spots).toHaveLength(4);
    const sure = campsite.searches.flatMap((s) => s.gives ?? []).filter((g) => g.item === 'rifleAmmo').reduce((n, g) => n + g.amount, 0);
    expect(sure).toBeGreaterThanOrEqual(30); // with the rifle's 15 and the rolls: about two rounds a zombie and more
  });
});

describe("the device's memory (MetaStore)", () => {
  const store = () => {
    const m = new Map();
    return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
  };

  it('remembers the opening seen, and survives broken storage', () => {
    const s = new MetaStore(config.meta, store(), store());
    expect(s.introSeen).toBe(false);
    s.set('introSeen', true);
    expect(s.introSeen).toBe(true);
    const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => { throw new Error('blocked'); } };
    const b = new MetaStore(config.meta, broken, broken);
    expect(b.introSeen).toBe(false);
    expect(b.set('introSeen', true)).toBe(false);
    expect(b.takePendingChoice()).toBeNull();
  });

  it("carries the menu's choice across the reload, once", () => {
    const s = new MetaStore(config.meta, store(), store());
    s.setPendingChoice('skip');
    expect(s.takePendingChoice()).toBe('skip');
    expect(s.takePendingChoice()).toBeNull();
    s.setPendingChoice('nonsense');
    expect(s.takePendingChoice()).toBeNull();
  });
});

describe('Day 1 lines', () => {
  const lines = dialogueData.lines;
  const facts = (flags = []) => ({ night: 1, phase: 'day', flags: new Set(flags), milestones: [], scripts: new Set(['day1']) });

  it("never picks a cued line (the nudges, waking, the fence) by talking to the family", () => {
    for (const who of ['ellen', 'wyatt', 'junie']) {
      const line = pickLine(lines, who, facts(), new Set());
      if (line) expect(line.cued).toBeFalsy();
    }
    expect(hasNewLine(lines, 'wyatt', facts(), new Set())).toBe(false);
  });

  it("gives Junie her marker once the battery's in and the barricade's up (lines 13 and 14)", () => {
    expect(hasNewLine(lines, 'junie', facts(), new Set())).toBe(false);
    expect(hasNewLine(lines, 'junie', facts(['day1Battery']), new Set())).toBe(false); // Dec 27: Wyatt's waiting with his boards
    expect(pickLine(lines, 'junie', facts(['day1Battery', 'day1Barricade']), new Set()).id).toBe('day1.13');
  });

  it('has its nudges marked as drafts for Aaron', () => {
    const nudges = lines.filter((l) => l.id.startsWith('day1.nudge.'));
    expect(nudges.length).toBeGreaterThanOrEqual(4);
    for (const l of nudges) expect(l.draft && l.cued).toBe(true);
  });
});

describe("the first day's cutscenes", () => {
  it('are valid, and the new ones exist', () => {
    expect(validateCutscenes(cutsceneData.cutscenes, { looks: config.postFX.looks, lineIds: new Set(dialogueData.lines.map((l) => l.id)) })).toEqual([]);
    const ids = new Set(cutsceneData.cutscenes.map((c) => c.id));
    for (const id of ['menu.feed', 'opening.coldOpen', 'opening.wake', 'day1.tower', 'sweep.campsite', 'clip.camcorder', 'clip.night1']) expect(ids).toContain(id);
  });

  it('loops the menu feed and starts the waking from black', () => {
    const by = Object.fromEntries(cutsceneData.cutscenes.map((c) => [c.id, c]));
    expect(by['menu.feed'].loop).toBe(true);
    expect(by['opening.wake'].startBlack).toBe(true);
    expect(by['opening.wake'].tracks.some((t) => t.do === 'fade' && t.to === 0)).toBe(true);
  });
});

describe('the starting kit', () => {
  it('has no shotgun (Round 2: it is the Pruitt farmhouse\'s)', () => {
    expect(config.weapons.startingLoadout).not.toContain('shotgun');
  });

  it("has no service rifle either: it waits at the top of the tower (Session 15b)", () => {
    const r = config.station.towerRifle;
    expect(config.weapons.startingLoadout).not.toContain(r.weapon);
    expect(config.weapons.startingLoadout).toContain(config.weapons.startingWeapon);
    expect(config.weapons[r.weapon]).toBeTruthy();
    // On the platform, against the north rail (inside it).
    const half = config.station.layout.tower.platformHalf;
    expect(Math.abs(r.at[0])).toBeLessThan(half);
    expect(Math.abs(r.at[1])).toBeLessThan(half);
  });
});

describe('the campsite searches (Session 15b)', () => {
  it('reach further for the tents, whose centres you can only get so near', () => {
    const look = config.campsite.look;
    const tentEdge = Math.max(Math.hypot(look.tent.halfWidth, look.tent.length / 2), look.dome.radius);
    for (const s of campsite.searches.filter((s) => s.id.startsWith('tent'))) {
      expect(s.range).toBeGreaterThan(config.campsite.interactRange);
      expect(s.range).toBeGreaterThan(tentEdge + 1);
    }
  });
});

describe("Day 1's lines match the game (Session 15b)", () => {
  const by = Object.fromEntries(dialogueData.lines.map((l) => [l.id, l]));
  it("line 5 doesn't send Tom to the cars (they wait for the tape)", () => {
    expect(by['day1.05'].text).not.toMatch(/car and/i);
    expect(by['day1.05'].text).toMatch(/shelters/i); // Session 25: the survival camp's lean-tos
  });
  it('line 10 sends him for the battery, for the fence', () => {
    expect(by['day1.10'].text).toMatch(/battery/i);
    expect(by['day1.10'].text).toMatch(/fence/i);
  });
  it("line 14 doesn't promise they won't come", () => {
    expect(by['day1.14'].text).not.toMatch(/^Not if/);
  });
});

describe('Night 1, the first defence (Session 15b)', () => {
  const by = Object.fromEntries(dialogueData.lines.map((l) => [l.id, l]));
  it('comes in 3 waves of 3', () => {
    const w = config.firstDay.night1.waves;
    expect(w.count * w.size).toBe(9);
    expect(w.count).toBe(3);
  });
  it('overlaps the waves: each 15 s after the last rose (Session 16, Aaron)', () => {
    expect(config.firstDay.night1.waves.gap).toBe(15);
  });
  it("has the family's lines for it, drafts for Aaron, with the side they come from", () => {
    for (const id of ['day1.night.tower', 'day1.night.shotgun', 'day1.night.wave2', 'day1.night.wave3', 'day1.night.clear', 'day1.night.more']) {
      expect(by[id].cued && by[id].draft).toBe(true);
    }
    expect(by['day1.night.tower'].text).toMatch(/tower/i);
    expect(by['day1.night.shotgun'].text).toMatch(/fence/i); // (Round 2: no shotgun yet: the rifle, at the wire)
    for (const id of ['day1.16', 'day1.night.wave2', 'day1.night.wave3', 'day1.night.more']) expect(by[id].text).toContain('{where}');
  });
  it('sends Tom to the gas station once they are all down, not to dig', () => {
    const after = config.firstDay.night1.plan;
    expect(after).toContain('day1.20');
    for (const id of after) expect(by[id]).toBeTruthy();
    expect(after.map((id) => by[id].text).join(' ')).toMatch(/gas station/i);
    // Aaron (Nov 14): fewer words after Night 1: nothing about keeping off the Pruitts' land, just the gas station.
    expect(after).not.toContain('day1.night.after1');
    expect(after.length).toBeLessThanOrEqual(2);
    expect(by['day1.20'].text).toMatch(/gas station/i);
    expect(by['day1.20'].text).not.toMatch(/stay well away|Pruitt land/i);
    expect(by['day1.20'].text).not.toMatch(/dig/i);
    expect(by['day1.21'].text).toBe('We made it through.'); // Nov 15: the night line already said where (and the joins pass: fewer names)
  });

  it('fades the night to dawn after the talk', () => {
    const d = cutsceneData.cutscenes.find((c) => c.id === 'day1.dawn');
    expect(d.tracks.some((t) => t.do === 'emit' && t.event === 'firstDay:dawn')).toBe(true);
  });
  it('fades the day to dusk with a cutscene that moves the clock', () => {
    const nf = cutsceneData.cutscenes.find((c) => c.id === 'day1.nightfall');
    expect(nf.tracks.some((t) => t.do === 'emit' && t.event === 'firstDay:nightfall')).toBe(true);
  });
});

describe('Pruitt land waits for the gas station (Session 15b, Aaron)', () => {
  const progress = require('../src/data/progress.json');
  const cluster = require('../src/data/openingCluster.json');
  it("opens the shelter's spur on shelterCall (after the gas station), not on Night 1's clip", () => {
    const gate = cluster.gates.find((g) => g.id === 'shelterSpur');
    expect(gate.opensOn).toBe('shelterCall');
    const flag = progress.flags.find((f) => f.id === 'shelterCall');
    expect(flag.trigger.after).toContain('gasStationVisited');
  });
  it('has Tom start empty-handed: the shovel leans by the front door', () => {
    expect(config.weapons.startingLoadout).not.toContain('shovel');
    expect(config.weapons[config.weapons.startingWeapon].kind).toBe('none');
    expect(config.station.shovelByDoor.weapon).toBe('shovel');
  });
});

describe("Day 1's locked gate (Session 15b)", () => {
  it("has Ellen's call back to the tower, cued and repeatable", () => {
    const line = dialogueData.lines.find((l) => l.id === 'day1.gate');
    expect(line.speaker).toBe('ellen');
    expect(line.cued && line.repeatable).toBe(true);
    expect(line.text).toMatch(/tower/i);
  });
});

// Nov 15 (the opening's dialogue plan, Aaron approved).
import { lookingAt } from '../src/story/FirstDay.js';
import { readFileSync } from 'node:fs';
import cutsceneData2 from '../src/data/cutscenes.json';

describe("the opening's dialogue, spawn to the campground (Nov 15)", () => {
  it('knows whether a thing is on screen ahead of Tom (the wreck waits for it)', () => {
    const p = (yaw) => ({ position: { x: 0, z: 0 }, yaw });
    expect(lookingAt(p(0), { x: 0, z: -10 }, 35)).toBe(true); // yaw 0 faces -z
    expect(lookingAt(p(0), { x: 0, z: 10 }, 35)).toBe(false);
    expect(lookingAt(p(0), { x: 10, z: -2 }, 35)).toBe(false);
    expect(lookingAt(p(Math.PI / 2), { x: -10, z: 0 }, 35)).toBe(true);
  });

  it('says the quad bike first after the tower (Nov 15, Aaron after playing it); the UFO talk waits for the ride out', () => {
    const tower = cutsceneData2.cutscenes.find((c) => c.id === 'day1.tower');
    expect(tower.linesAfter).toBe(true);
    expect(tower.tracks.filter((t) => t.do === 'line').map((t) => t.line)).toEqual(['day1.03']);
    const by = Object.fromEntries(dialogueData.lines.map((l) => [l.id, l]));
    expect(by['day1.03'].text).toMatch(/quad bike/);
    expect(by['day1.03'].text).toMatch(/campers/);
    expect(by['day1.03'].next).toBe('day1.map');
    expect(by['day1.02'].text.split(' ').length).toBeLessThanOrEqual(9);
    expect(by['day1.rifle.turkey'].cut).toBe(true);
    expect(by['tower.light.wyatt'].next).toBe('tower.light.ellen');
    expect(by['day1.wreck.wyatt'].cut).toBeUndefined();
    expect(by['day1.wreck.ellen'].cut).toBe(true);
    const src = readFileSync(new URL('../src/story/FirstDay.js', import.meta.url), 'utf8');
    expect(src).toMatch(/'ufoTalk'[\s\S]{0,80}tower\.light\.wyatt/);
  });
});

describe("the gas station's dialogue (Nov 15, the plan Aaron approved)", () => {
  it("has Ellen's briefing line, camera six, and Junie's reason for the shelter; the safe's rifle line is the card's", () => {
    const by = Object.fromEntries(dialogueData.lines.map((l) => [l.id, l]));
    expect(by['gas.scanner.2'].text).toMatch(/briefings/);
    expect(by['gas.witch.ellen'].text).toMatch(/campers' tape/); // Dec 22: camera six is out for now
    expect(by['gas.witch.junie'].cut).toBeUndefined();
    expect(by['gas.witch.junie'].text).toMatch(/shelter/);
    expect(by['gas.safe.open'].cut).toBe(true);
    const src = readFileSync(new URL('../src/encounters/GasStation.js', import.meta.url), 'utf8');
    expect(src).toContain('updateBroadcast(dt)');
    expect(src).toMatch(/this\.broadcast\?\.length \|\| this\.dialogue\?\.subtitles\?\.busy\) return;/); // the witch waits for quiet
  });
});

describe("Night 1's dialogue (Nov 15, the plan Aaron approved)", () => {
  it("marks the night's end with Wyatt's kept promise, and waits a few seconds before the plan", () => {
    const by = Object.fromEntries(dialogueData.lines.map((l) => [l.id, l]));
    expect(by['day1.night.clear'].cut).toBeUndefined();
    expect(by['day1.night.clear'].text).toBe('The fence held, Dad.');
    expect(by['day1.14'].text).toMatch(/ready/);
    expect(config.firstDay.night1.quietAfter).toBeGreaterThanOrEqual(2);
    const src = readFileSync(new URL('../src/story/FirstDay.js', import.meta.url), 'utf8');
    expect(src).toMatch(/playLater\(id, quiet\)/);
    expect(src).toContain('n.dawnIn = quiet + fc.dawnAfterTalk');
  });
});
