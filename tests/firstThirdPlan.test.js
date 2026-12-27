// The first third's plan (docs/FIRST_THIRD_PLAN.md), batch 1: the parts outside the outpost
// (the outpost's are in outpost.test.js).
import { describe, it, expect } from 'vitest';
import { config } from '../src/config.js';
import { Objectives } from '../src/story/Objectives.js';
import { NightWatch } from '../src/base/NightWatch.js';
import dialogueData from '../src/data/dialogue.json';
import campsiteData from '../src/data/campsite.json';

const ids = new Set(dialogueData.lines.map((l) => l.id));

// The goal at the gas station, from a game faked just far enough.
function gasGoal({ flags = [], done = [], witchSeen = false, batteries = 0, shelter = null } = {}) {
  const set = new Set(['gasStationVisited', ...flags]);
  const o = new Objectives(config, null);
  const gas = {
    frame: { x: 0, z: 0, fx: 0, fz: 1, rx: 1, rz: 0, radius: 24 },
    data: { building: { door: { x: 0 }, z1: -3 }, forecourt: { z0: -3, z1: 9 } },
    spots: [{ id: 'phone', x: 1, z: 1 }, { id: 'scanner', x: 2, z: 2 }, { id: 'note', x: 3, z: 3 }],
    mutantState: 'down',
    witchSeen,
    done: new Set(done),
    sureCar: { x: 9, z: 9 },
  };
  o.init({
    progress: { has: (f) => set.has(f) },
    clock: { day: 2, phase: 'day' },
    station: { layout: { fenceBox: { x: 1, z: 2 }, cabin: { frontDoor: { x: 3, z: 4 } }, tower: { ladder: { x: 0, z: 0 } } }, state: { segments: [] }, shovelSpot: () => ({ x: 5, z: 5 }) },
    campsite: {}, gasStation: gas, shelter, outpost: null,
    world: { map: { clearings: [], cluster: {} } },
    combat: { weapons: { has: () => false }, inventory: { batteries } },
  });
  return o.work();
}

describe('the gas station: the goal follows the gate (plan #4)', () => {
  it('runs phone, scanner, note, and only then the forecourt if she has not been seen', () => {
    expect(gasGoal().id).toBe('phone');
    expect(gasGoal({ done: ['phone'] }).id).toBe('scanner');
    expect(gasGoal({ done: ['phone', 'scannerTried'] }).id).toBe('scannerBattery');
    expect(gasGoal({ done: ['phone', 'scanner'] }).id).toBe('note');
    const look = gasGoal({ done: ['phone', 'scanner', 'note'] });
    expect(look.id).toBe('gasLook');
    expect(look.text).toBe(''); // Dec 22 (the text audit): the star alone: she's to be found, not announced
    expect(ids.has('hint.gasLook')).toBe(true);
  });

  it('moves straight on to the shelter once the gate is open, whatever is left undone', () => {
    // (Round 2: no trip home for the shovel: the shelter's behind the store and Earl's spade is by its track.)
    expect(gasGoal({ flags: ['shelterCall'], witchSeen: true, done: ['note'], shelter: { frame: { x: 0, z: 0 }, spadeAt: { x: 1, z: 1 } } }).id).toBe('shelter');
    expect(gasGoal({ flags: ['shelterCall', 'shelterVisited'], witchSeen: true, done: ['note'], shelter: { frame: { x: 0, z: 0 }, spadeAt: { x: 1, z: 1 } } }).id).toBe('spade');
  });
});

describe('the forecast tells the truth (plan #6)', () => {
  const nw = (day, sigils) => {
    const n = Object.create(NightWatch.prototype);
    n.cfg = config;
    n.nc = config.nights;
    n.clock = { day, phase: 'dusk', currentPhase: { seconds: 60 }, phaseElapsed: 0 };
    n.director = { sigils: { list: sigils }, describe: () => 'by the shelter' };
    n.enemies = { marches: { remaining: () => 200 } };
    n.witch = null;
    Object.defineProperty(n, 'level', { value: 1 });
    n.nightSeconds = config.clock.phases.find((p) => p.name === 'night')?.seconds ?? 360;
    return n;
  };

  it("shows Night 1's nine instead of 'a quiet night'", () => {
    const d = nw(1, []).dangerNow();
    expect(d.parts).toHaveLength(1);
    expect(d.parts[0].marchers).toBe(9);
    expect(d.total).toBeGreaterThan(0);
  });

  it("doesn't count a sigil whose dead stay round it (the shelter's) as marching", () => {
    const held = nw(2, [{ x: 0, z: 0, hold: 14 }]).dangerNow();
    expect(held.total).toBe(0);
    expect(held.parts[0].held).toBe(true);
    const free = nw(2, [{ x: 0, z: 0 }]).dangerNow();
    expect(free.total).toBeGreaterThan(0);
  });

  it('waits while a zombie is after Tom close by, or he is underground, but not past its cap', () => {
    const n = nw(2, []);
    n.player = { position: { x: 0, z: 0 } };
    n.enemies.living = [{ alive: true, mode: 'chase', x: 5, z: 0 }];
    n.interiors = { inside: false };
    expect(n.forecastHeld('dusk')).toBe(true);
    n.enemies.living = [];
    expect(n.forecastHeld('dusk')).toBe(false);
    n.interiors.inside = true;
    expect(n.forecastHeld('dusk')).toBe(true);
    n.clock.phaseElapsed = config.nights.forecastHold.maxSeconds + 1;
    expect(n.forecastHeld('night')).toBe(false);
  });
});

describe('Day 1: the tape before the gun (plan #7)', () => {
  it("points the star at the camcorder's shelter until it's found", () => {
    const o = new Objectives(config, null);
    const points = campsiteData.searches.map((s) => ({ ...s }));
    o.g = { campsite: { points, searched: new Set(), camcorderFound: false }, player: { position: { x: points.find((p) => p.id === 'tent1').x, z: points.find((p) => p.id === 'tent1').z } } };
    expect((o.nearestTent().gives ?? []).some((g) => g.item === 'camcorder')).toBe(true);
  });

  it('prompts fire, aim and reload, and healing, once each', () => {
    expect(config.firstDay.prompts.healBelow).toBeGreaterThan(0);
  });
});

// ---- batch 2: Night 2 is when the loop arrives ----
import { StormShelter } from '../src/encounters/StormShelter.js';
import { TrailCams } from '../src/story/TrailCams.js';
import { placeTrailCams, camSees } from '../src/story/trailCamPlacement.js';
import { Rng } from '../src/core/Rng.js';
import { EventBus } from '../src/core/EventBus.js';
import clusterData from '../src/data/openingCluster.json';
import progressData from '../src/data/progress.json';
import { makeMap } from './mapFixture.js';

describe("Day 2's dusk waits for the hatch (plan #9)", () => {
  const h = config.stormShelter.duskHold;
  const shelter = (flags = ['shelterCall']) => {
    const s = Object.create(StormShelter.prototype);
    s.sc = config.stormShelter;
    s.clock = { phase: 'day', currentPhase: { seconds: 480 }, phaseElapsed: 470 };
    s.progress = { has: (f) => flags.includes(f) };
    s.player = { position: { x: 0, z: 0 } };
    s.hatchAt = { x: 0, z: 0 };
    s.beenDown = false;
    s.keysTaken = false;
    s.duskHeld = 0;
    return s;
  };

  it('holds the day short of dusk once the shelter is called, until Tom goes down', () => {
    const s = shelter();
    s.holdDusk(1 / 30);
    expect(s.clock.phaseElapsed).toBe(480 - h.holdBeforeDusk);
    s.beenDown = true;
    s.clock.phaseElapsed = 470;
    s.holdDusk(1 / 30);
    expect(s.clock.phaseElapsed).toBe(470);
  });

  it('not before the call, not for ever, and not once he has left with the keys', () => {
    const before = shelter([]);
    before.holdDusk(1 / 30);
    expect(before.clock.phaseElapsed).toBe(470);
    const long = shelter();
    long.duskHeld = h.holdMax;
    long.holdDusk(1 / 30);
    expect(long.clock.phaseElapsed).toBe(470);
    const gone = shelter();
    gone.keysTaken = true;
    gone.player.position.x = h.releaseDistance + 5;
    gone.holdDusk(1 / 30);
    expect(gone.clock.phaseElapsed).toBe(470);
  });

  it('has dusk versions of the home stop lines', () => {
    for (const id of ['home.stop.call.dusk', 'home.stop.night']) expect(ids.has(id)).toBe(true);
  });
});

describe('camera seven at the family plot (plan #10)', () => {
  const map = makeMap(1234);
  const cams = placeTrailCams(map, new Rng('1234:trailcams'), config.trailCams, clusterData.trailCams);

  it('is fixed at the plot, sees its centre, and the frontier keeps its five', () => {
    const seven = cams.find((c) => c.id === 7);
    expect(seven?.fixed).toBe(true);
    expect(seven?.story).toBe(true);
    const plot = map.clearings.find((c) => c.cluster && c.key === 'familyCemetery');
    expect(camSees(seven, plot.x, plot.z, config.trailCams.range)).toBe(true);
    expect(cams.filter((c) => !c.fixed)).toHaveLength(config.trailCams.count - clusterData.trailCams.length);
    expect(progressData.flags.some((f) => f.id === 'plotCamSeen')).toBe(true);
    for (const id of ['trailcam.plot', 'nights.forecast.2']) expect(ids.has(id)).toBe(true);
  });

  it('the first report from it is quick and spoken, with nothing to watch (Dec 24); later ones are toasts', () => {
    const bus = new EventBus();
    const flags = new Set();
    const t = Object.create(TrailCams.prototype);
    Object.assign(t, { cfg: config, tc: config.trailCams, bus, rng: new Rng('x'), time: 0, reports: [], lastSighting: null });
    const played = [];
    const offers = [];
    const toasts = [];
    Object.assign(t, {
      witch: { x: 0, z: 0, state: 'planting' },
      clock: { day: 2, hourOfDay: 21 },
      progress: { has: (f) => flags.has(f), setFlag: (f) => flags.add(f) },
      dialogue: { play: (id) => played.push(id) },
      watch: { offer: (o) => offers.push(o) },
      notify: (x) => toasts.push(x),
    });
    const cam = { id: 7, name: 'Camera 7', x: 0, z: 0, facing: 0, story: true, sightings: [], cooldown: 0 };
    t.caught(cam);
    expect(t.reports[0].at).toBe(config.trailCams.firstPlotReport.delay);
    t.report(cam, cam.sightings[0]);
    expect(played).toEqual(['trailcam.plot']);
    expect(offers).toHaveLength(0);
    expect(toasts).toHaveLength(0);
    expect(flags.has('plotCamSeen')).toBe(true);
    t.report(cam, cam.sightings[0]);
    expect(toasts).toHaveLength(0); // Dec 27: not on Day 2 (it read as an order)
    t.clock.day = 3;
    t.report(cam, cam.sightings[0]);
    expect(toasts).toHaveLength(1);
  });
});

describe('the dawn report (plan #11)', () => {
  it("says the fence box's charge, damaged panels and what's still in the ground", () => {
    const n = Object.create(NightWatch.prototype);
    n.station = { state: { charge: 0, capacity: 300, segments: [{ health: 500, max: 500 }, { health: 200, max: 500 }] } };
    n.director = { sigils: { list: [{ known: true }] }, describe: () => 'at the family cemetery' };
    const r = n.dawnReport();
    expect(r).toMatch(/Fence charge 0 of 300/);
    expect(r).toMatch(/1 fence panel damaged/);
    expect(r).toMatch(/1 sigil still in the ground \(at the family cemetery\)/);
    expect(ids.has('nights.boxFlat')).toBe(true);
  });
});

// ---- batch 3: encounter upgrades ----
import { notices } from '../src/ai/detection.js';
import { GasStation } from '../src/encounters/GasStation.js';
import { Campsite } from '../src/encounters/Campsite.js';
import cutscenes from '../src/data/cutscenes.json';

describe('the forecourt pack, unaware (plan #12)', () => {
  it('sees much less far while dulled, and wakes when one is hurt or a pump is lit', () => {
    const senses = { x: 0, z: 20, eyeY: 1.7, sight: 38, hearing: 0, touch: 2.5 };
    const e = { x: 0, z: 0, y: 0, facing: 0 };
    expect(notices(e, senses, config.detection)).toBe(true);
    expect(notices({ ...e, sightScale: config.gasStation.pack.sight }, senses, config.detection)).toBe(false);
    const g = Object.create(GasStation.prototype);
    g.gc = config.gasStation;
    const pack = Array.from({ length: 5 }, () => ({ alive: true, mode: 'linger', health: 60, maxHealth: 60, sightScale: 0.25 }));
    Object.assign(g, { pack, packUnaware: true, pumpLitAny: false, packTold: true });
    g.updatePack({ x: 0, z: 0 });
    expect(g.packUnaware).toBe(true);
    pack[2].health = 30;
    g.updatePack({ x: 0, z: 0 });
    expect(g.packUnaware).toBe(false);
    expect(pack.every((z) => z.sightScale === 1)).toBe(true);
    expect(ids.has('gas.pack')).toBe(true);
  });
});

describe("the mutant's openings named (plan #13)", () => {
  it('Wyatt calls the head after three body hits, once; not after a head hit', () => {
    const g = Object.create(GasStation.prototype);
    const played = [];
    Object.assign(g, { gc: config.gasStation, dialogue: { play: (id) => played.push(id) }, hintsTold: new Set(), mutantBodyHits: 0 });
    const m = { kind: 'mutant' };
    for (let i = 0; i < 5; i++) g.mutantHit(m, 'body', false);
    expect(played).toEqual(['mutant.hint.head']);
    const g2 = Object.create(GasStation.prototype);
    const p2 = [];
    Object.assign(g2, { gc: config.gasStation, dialogue: { play: (id) => p2.push(id) }, hintsTold: new Set(), mutantBodyHits: 0 });
    g2.mutantHit(m, 'head', false);
    for (let i = 0; i < 5; i++) g2.mutantHit(m, 'body', false);
    expect(p2).toEqual([]);
  });

  it('Wyatt sees the glow when Tom is close behind it', () => {
    const g = Object.create(GasStation.prototype);
    const played = [];
    Object.assign(g, { gc: config.gasStation, dialogue: { play: (id) => played.push(id) }, hintsTold: new Set(), player: { position: { x: 0, z: -3 } } });
    g.mutantBackHint({ x: 0, z: 0, facing: 0 }); // facing +z, Tom behind at -z
    expect(played).toEqual(['mutant.hint.back']);
  });
});

describe('Earl at his hatch (plan #14)', () => {
  const shelter = (standing) => {
    const s = Object.create(StormShelter.prototype);
    const played = [];
    const earl = { alive: true, x: 0, z: 0, health: 60, maxHealth: 60, sightScale: 0, deaf: true };
    Object.assign(s, {
      sc: config.stormShelter, earl, earlHeld: true, earlSeen: false, sigilDug: false, digging: false,
      horde: Array.from({ length: 12 }, (_, i) => ({ alive: i < standing })),
      player: { position: { x: 10, z: 0 } }, dialogue: { play: (id) => played.push(id) },
      enemies: { brain: { chase() {} } },
    });
    return { s, played, earl };
  };

  it('stays put and unknowing until Tom is right there; the family know him once the crowd thins', () => {
    const a = shelter(8);
    a.s.updateEarl();
    expect(a.s.earlHeld).toBe(true);
    expect(a.played).toEqual([]);
    const b = shelter(3);
    b.s.updateEarl();
    expect(b.played).toEqual(['shelter.earl.seen']);
    b.s.player.position.x = 2;
    b.s.updateEarl();
    expect(b.s.earlHeld).toBe(false);
    expect(b.earl.deaf).toBe(false);
    for (const id of ['shelter.earl.seen', 'shelter.earl.after', 'shelter.plough']) expect(ids.has(id)).toBe(true);
  });
});

describe('the outpost after the fight (plans #17 and #18)', () => {
  it("has 'It's just us now' split off the all-clear, and the night pass's lines", () => {
    const by = Object.fromEntries(dialogueData.lines.map((l) => [l.id, l.text]));
    expect(by['outpost.cleared.ellen']).not.toMatch(/just us/i);
    expect(by['outpost.justUs']).toMatch(/just us/i);
    for (const id of ['outpost.coming', 'outpost.passed.junie', 'outpost.passed.ellen']) expect(ids.has(id)).toBe(true);
  });
});

describe('the figure at the campers\' fire (plan #19)', () => {
  it('stands there once, on Day 2, as Tom comes near the camp; screams and screams; and runs', () => {
    const c = Object.create(Campsite.prototype);
    const spawned = [];
    const said = [];
    const sounds = [];
    const blown = [];
    const flags = new Set(['day2']);
    const map = { clearings: [{ key: 'campsite', x: 0, z: 0, radius: 20 }, { key: 'gasStation', x: 0, z: 90, radius: 24 }], paths: [{ cluster: true, a: 1, b: 0, points: [{ x: 0, z: 70 }, { x: 0, z: 40 }, { x: 0, z: 22 }] }] };
    Object.assign(c, {
      cc: config.campsite, data: campsiteData, // (Nov 23: the Screamer's beat is Day 2's dawn again)
      frame: { x: 0, z: 0, fx: 0, fz: 1, rx: 1, rz: 0 },
      clearing: map.clearings[0], world: { map },
      enemies: { spawnZombie: (x, z, o) => (spawned.push(o), { alive: true, mode: o.mode, x, z, speed: 0.4, health: 880, maxHealth: 880, burrow() { this.gone = true; } }) },
      progress: { has: (f) => flags.has(f) }, screamers: () => ({ blow: (q, dt, near) => blown.push(near) }),
      clock: { phase: 'day' }, dialogue: { play: (id) => said.push(id) }, figureSent: false, figure: null,
      combat: { sfx: { play: (n) => sounds.push(n) } },
      player: { position: { x: 0, z: -22 } },
    });
    const df = config.campsite.dawnFigure;
    c.updateDawnFigure({ x: 0, z: -40 });
    c.updateDawnFigure({ x: 0, z: -40 });
    expect(spawned).toHaveLength(1);
    expect(spawned[0]).toMatchObject({ mode: 'linger', variant: 'screamer' });
    expect(ids.has('day2.figure.ellen')).toBe(true);
    const figure = c.figure;
    // Dec 22 (Aaron: "blocking the exit of the campground heading towards Earl's shop"): across the trail to the station.
    expect(figure.x).toBeCloseTo(0, 6);
    expect(figure.z).toBeCloseTo(20 - df.inset, 6);
    const tom = { x: 0, z: -22 };
    c.updateDawnFigure(tom, 0.1); // (no cutscene here: straight to its end)
    expect(spawned).toHaveLength(1 + df.rise);
    expect(spawned.slice(1).every((o) => o.rise && o.mode === 'chase')).toBe(true);
    expect(sounds).toEqual(['screamerCall', 'rise', 'rise']); // Nov 23: its scream, the dirt breaking
    figure.mode = 'chase'; // a hit sets it chasing...
    c.updateDawnFigure(tom, 0.1);
    expect(figure.mode).toBe('linger'); // ...it holds its ground
    // Again and again, each one shoving him back, some with more of the dead.
    const before = spawned.length;
    sounds.length = 0;
    for (let t = 0; t < 30; t += 0.1) c.updateDawnFigure(tom, 0.1);
    expect(sounds.filter((n) => n === 'screamerCall').length).toBeGreaterThanOrEqual(6);
    expect(blown.length).toBeGreaterThan(100);
    expect(spawned.length - before).toBe(df.rescream.rise.reduce((a, b) => a + b, 0));
    // Aaron: "halve the health" (500 before), "don't kill it, let's make it run away screaming into the forest".
    expect(df.leaveAfterDamage).toBe(250);
    expect(figure.lastStand()).toBe(true);
    figure.health = figure.maxHealth - 249;
    c.updateDawnFigure(tom, 0.1);
    expect(c.figureFlee ?? null).toBe(null);
    figure.health = figure.maxHealth - 250;
    c.updateDawnFigure(tom, 0.1);
    expect(figure.gone).toBeUndefined();
    sounds.length = 0;
    c.updateDawnFigure(tom, 0.1);
    expect(figure.pace * figure.speed).toBeCloseTo(df.flee.speed, 6);
    expect(Math.hypot(figure.goalX - tom.x, figure.goalZ - tom.z)).toBeGreaterThan(Math.hypot(figure.x - tom.x, figure.z - tom.z)); // away
    expect(Math.abs(figure.goalX - figure.x)).toBeGreaterThan(10); // off the trail, into the trees
    for (let t = 0; t < df.flee.seconds + 0.5; t += 0.1) c.updateDawnFigure(tom, 0.1);
    expect(sounds.filter((n) => n === 'screamerCall')).toHaveLength(df.flee.calls.length);
    expect(figure.gone).toBe(true);
    expect(c.figure).toBe(null);
    expect(said).toEqual(['day2.figure.ellen']);
    const after = spawned.length;
    c.updateDawnFigure(tom, 0.1);
    expect(spawned).toHaveLength(after); // once
  });

  it('goes if Tom rides off and leaves it (Nov 24)', () => {
    const c = Object.create(Campsite.prototype);
    const said = [];
    const z = { alive: true, mode: 'linger', x: 0, z: 0, health: 880, maxHealth: 880, burrow() { this.gone = true; } };
    Object.assign(c, {
      cc: config.campsite, cutscenes: null, dialogue: { play: (id) => said.push(id) },
      figure: z, figureHanging: true, figureRoot: { x: 0, z: 0 }, figureCalls: 9, figureCallIn: 9,
    });
    c.updateFigureHanging(z, { x: 0, z: -50 }, 50, config.campsite.dawnFigure, 0.1);
    expect(z.gone).toBeUndefined();
    c.updateFigureHanging(z, { x: 0, z: -95 }, 95, config.campsite.dawnFigure, 0.1);
    expect(z.gone).toBe(true);
    expect(said).toEqual(['day2.figure.ellen']);
  });

  // Nov 23 (Aaron, play-test: the mutant at Day 2's dawn is "too intense"): the Screamer's sighting again.
  it('is the Screamer at Day 2\'s dawn, not the mutant', () => {
    expect(config.campsite.dawnFigure.variant).toBe('screamer');
  });

  // Nov 16 (Aaron): a mutant at the fire on Day 2, five of the dead round it; a sweep to show it off, then a fight.
  // Kept as config.campsite.mutantFigure (off since Nov 23).
  it('can still be the mutant, crouched at the fire with five of the dead round it, and they all come', () => {
    const c = Object.create(Campsite.prototype);
    const spawned = [];
    const chased = [];
    const flags = new Set(['day2']);
    Object.assign(c, {
      cc: { ...config.campsite, dawnFigure: config.campsite.mutantFigure }, cfg: config, data: campsiteData,
      frame: { x: 0, z: 0, fx: 0, fz: 1, rx: 1, rz: 0 },
      clearing: { x: 0, z: 0, radius: 20 },
      enemies: {
        spawnZombie: (x, z, o) => (spawned.push(o), { alive: true, mode: o.mode, x, z, health: 100, maxHealth: 100, state: 'walk', wake() { this.state = 'wake'; } }),
        brain: { chase: (z) => chased.push(z) },
      },
      progress: { has: (f) => flags.has(f) },
      clock: { phase: 'day' }, dialogue: { play() {} }, figureSent: false, figure: null, escort: [],
      player: { position: { x: 0, z: -25 } },
    });
    c.updateDawnFigure({ x: 0, z: -40 });
    expect(spawned[0].kind).toBe('mutant');
    expect(c.figure.state).toBe('dormant');
    expect(c.figure.maxHealth).toBe(config.campsite.mutantFigure.health);
    expect(spawned.slice(1)).toHaveLength(5);
    c.updateDawnFigure({ x: 0, z: -25 }); // near: (no cutscene here) straight to its end
    expect(chased).toHaveLength(6);
    expect(c.figure).toBe(null);
    expect(cutscenes.cutscenes.find((x) => x.id === 'day2.mutant').tracks.some((t) => t.do === 'caption')).toBe(true);
  });

  it('has a cutscene to show it off, whose scream is the encounter\'s', () => {
    const cs = cutscenes.cutscenes.find((x) => x.id === 'day2.screamer');
    expect(cs.world).toBe('run'); // it screams and they rise while the camera's on it
    expect(cs.camera.every((k) => k.anchor === 'campScreamer')).toBe(true);
    expect(cs.tracks.some((t) => t.do === 'emit' && t.event === 'campsite:scream')).toBe(true);
    expect(cs.duration).toBeLessThanOrEqual(6);
  });
});

// Plan #19, the part left out until now: one of Night 1's closing lines comes on the walk out.
describe("plan #19: Junie's line on the Dawn 1 walk", () => {
  // (Dec 22: cut for now, with the clip she sang on.)
  it('no longer follows the dawn line; it is cued, over the radio, a set way from home', async () => {
    const dialogue = (await import('../src/data/dialogue.json')).default;
    const { config } = await import('../src/config.js');
    const by = new Map(dialogue.lines.map((l) => [l.id, l]));
    expect(by.get('day1.21').next).toBeUndefined();
    expect(by.get('day1.22').next).toBeUndefined();
    expect(by.get('day1.23')).toMatchObject({ cued: true, channel: 'radio', speaker: 'junie' });
    expect(config.firstDay.dawnWalk.distance).toBeGreaterThan(config.station.layout.fenceRadius + 40);
  });
});
