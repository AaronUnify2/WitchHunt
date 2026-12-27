// Dec 27 (Aaron: "see if the game gives enough context for what needs to be done, at each kind of story beat"): what two
// first-time players got stuck on, kept fixed.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { config } from '../src/config.js';
import { NightWatch } from '../src/base/NightWatch.js';
import { NightTwo } from '../src/encounters/NightTwo.js';
import { StormShelter } from '../src/encounters/StormShelter.js';
import { FirstDay } from '../src/story/FirstDay.js';
import { Gates } from '../src/world/Gates.js';
import { PruittFarm } from '../src/encounters/PruittFarm.js';
import { Weapons } from '../src/player/Weapons.js';
import { Witch } from '../src/ai/Witch.js';
import vehicles from '../src/data/vehicles.json';
import dialogue from '../src/data/dialogue.json';

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');
const line = (id) => dialogue.lines.find((l) => l.id === id);

// Enough of FirstDay for its prompts.
function day1({ weapon = 'shovel', fight = false, torch = true, phase = 'day' } = {}) {
  const shown = [];
  const f = Object.create(FirstDay.prototype);
  Object.assign(f, {
    cfg: config,
    fc: config.firstDay,
    station: { layout: { centre: { x: 0, z: 0 }, cabin: {}, radius: 1 } },
    player: { position: { x: 500, z: 500 }, speed: 0, sprinting: false, riding: null, platform: null },
    combat: { health: { value: 100, healing: false }, inventory: { healing: 0 }, weapons: { id: weapon, has: () => true, swapped: false } },
    clock: { day: 1, phase },
    flashlight: { on: torch },
    cutscenes: { active: false },
    campsite: { waveStarted: fight, waveCleared: false },
    dialogue: { play() {} },
    currentStep: () => 'other',
    hint: (pad, key, done) => shown.push({ pad, done }),
  });
  return { f, shown };
}

describe('Day 1', () => {
  it('shows how to change weapon when something else is in his hands, and again as the dead come if he hasn\'t', () => {
    const { f, shown } = day1();
    f.updatePrompts?.(0.1);
    const swaps = () => shown.filter((s) => s.pad === 'RB: next weapon');
    expect(swaps()).toHaveLength(1);
    expect(swaps()[0].done()).toBe(false);
    f.campsite.waveStarted = true;
    f.updatePrompts(0.1);
    expect(swaps()).toHaveLength(2);
    f.combat.weapons.swapped = true;
    f.updatePrompts(0.1);
    expect(swaps().every((s) => s.done())).toBe(true);
    f.updatePrompts(0.1);
    expect(swaps()).toHaveLength(2);
  });

  it('never shows it to someone who already has', () => {
    const { f, shown } = day1({ fight: true });
    f.combat.weapons.swapped = true;
    f.updatePrompts(0.1);
    expect(shown.filter((s) => s.pad === 'RB: next weapon')).toHaveLength(0);
  });

  it('says the day ends with Junie, with the star on her', () => {
    expect(src('story/Objectives.js')).toContain("step('junie', 'Sit with Junie till dark.', g.stations?.junieSpot ?? L.cabin.junieSpot ?? L.cabin.frontDoor)");
    expect(src('core/Game.js')).toContain("'sit with Junie till dark'");
    expect(config.firstDay.nightfall.timeout).toBeGreaterThanOrEqual(180);
  });

  it("keeps quiet at Dawn 1 about a sigil he's never seen", () => {
    const n = Object.create(NightWatch.prototype);
    n.station = { state: { charge: 10, capacity: 300, segments: [] } };
    n.clock = { day: 1 };
    n.director = { sigils: { list: [{ known: false }] } };
    expect(n.dawnReport()).not.toMatch(/sigil/);
    n.clock.day = 3;
    expect(n.dawnReport()).toMatch(/1 sigil still in the ground/);
  });
});

describe('Day 2', () => {
  it("has no pickup at the gas station ('their truck's gone')", () => {
    const rules = Object.values(vehicles).find((v) => v?.gasStation)?.gasStation ?? vehicles.gasStation;
    expect(rules.weights.pickup).toBeUndefined();
  });

  it("offers Earl's keys before his hatch", () => {
    const s = Object.create(StormShelter.prototype);
    Object.assign(s, {
      cfg: config, sc: config.stormShelter, keysTaken: false, keysAt: null, spadeAt: { x: 99, z: 99 }, hatchAt: { x: 0, z: 0 }, hatch: 'buried', hatchOpen: 0,
      player: { position: { x: 0.5, y: 0, z: 0 }, platform: null }, combat: { weapons: { has: () => true } }, hatchY: 0,
    });
    Object.defineProperty(s, 'spadeHere', { value: false });
    expect(s.pick('X')).toBe(null);
    s.keysTaken = true;
    expect(s.pick('X')).toMatchObject({ key: 'hatch-dig' });
  });

  it('Ellen says when an hour of light is left, once, if he is out', () => {
    const said = [];
    const n = Object.create(NightTwo.prototype);
    let home = true;
    Object.assign(n, { nc: config.night2, said: new Set(), clock: { day: 2, phase: 'day', phaseRemaining: 40 }, dialogue: { play: (id) => said.push(id) }, has: () => false, home: () => home });
    n.updateLight();
    expect(said).toEqual([]);
    home = false;
    n.updateLight();
    n.updateLight();
    expect(said).toEqual(['day2.light.ellen']);
    expect(line('day2.light.ellen')).toMatchObject({ speaker: 'ellen', channel: 'radio', cued: true });
  });

  it("gives him time to take the rifle up once Junie's show is over", () => {
    let show = true;
    const n = Object.create(NightTwo.prototype);
    const late = [];
    Object.assign(n, { nc: config.night2, said: new Set(['ask']), prepT: 0, showT: 0, clock: { day: 2, phase: 'dusk' }, holdPhase: () => true, showOn: () => show, handOver: (x) => late.push(x) });
    for (let t = 0; t < config.night2.showWaits + config.night2.prepMax - 5; t += 1) n.updatePrep(1);
    expect(late).toHaveLength(0);
    show = false;
    for (let t = 0; t < config.night2.prepMax - 5; t += 1) n.updatePrep(1);
    expect(late).toHaveLength(0);
    for (let t = 0; t < 10; t += 1) n.updatePrep(1);
    expect(late.length).toBeGreaterThan(0);
  });
});

describe('Day 3', () => {
  // The porch's moths, in the air already.
  function farm({ light = false, torch = true, up = 9 } = {}) {
    const said = [];
    const hints = [];
    const moths = Array.from({ length: up }, () => ({ active: true, group: 'porch', state: 'fly' }));
    const f = Object.create(PruittFarm.prototype);
    Object.assign(f, {
      fc: config.pruittFarm, mothsOut: true, mothsGoing: false, torchT: 0, torchSaid: false, generatorOn: light, flashlight: { on: torch }, killed: 0,
      moths: { moths, roosting: () => 0 }, dialogue: { play: (id) => said.push(id) }, hint: (pad, key, done) => hints.push({ pad, done }), has: () => false, set() {}, bus: { emit() {} },
    });
    return { f, moths, said, hints };
  }
  // (whatever the farm calls its group)
  const group = src('encounters/PruittFarm.js').match(/const GROUP = '([^']+)'/)[1];
  const run = (x, seconds) => {
    for (const m of x.moths) m.group = group;
    for (let t = 0; t < seconds; t += 0.5) x.f.updateMoths({}, 0.5);
  };

  it('in the dark with his torch out the moths go, though they were already at him', () => {
    const x = farm({ torch: false });
    run(x, 1);
    expect(x.moths.every((m) => m.state === 'leave')).toBe(true);
    expect(x.said).toEqual(['farm.moths.leave']);
  });

  it("with the torch on they stay at it, Junie says it's the torch, and out it goes", () => {
    const x = farm();
    run(x, config.pruittFarm.moths.torchSaid - 1);
    expect(x.said).toEqual([]);
    run(x, 3);
    expect(x.said).toEqual(['farm.moths.torch']);
    expect(x.hints.map((h) => h.pad)).toEqual(['Y: flashlight']);
    expect(x.moths.every((m) => m.state === 'fly')).toBe(true);
    x.f.flashlight.on = false;
    run(x, 1);
    expect(x.moths.every((m) => m.state === 'leave')).toBe(true);
  });

  it('the last couple give up: nobody hunts for the fourteenth', () => {
    const x = farm({ light: true, up: config.pruittFarm.moths.last });
    run(x, 1);
    expect(x.moths.every((m) => m.state === 'leave')).toBe(true);
    const y = farm({ light: true, up: config.pruittFarm.moths.last + 1 });
    run(y, 1);
    expect(y.moths.every((m) => m.state === 'fly')).toBe(true);
  });

  it("up the watchtower RB brings out the hunting rifle, whatever's in hand", () => {
    const w = Object.create(Weapons.prototype);
    Object.assign(w, { cfg: config.weapons, order: ['rifle', 'sniper', 'shotgun', 'shovel'], index: 0, picks: { rifle: 'rifle' }, states: {}, selectId: (id) => ((w.index = w.order.indexOf(id)), true) });
    w.nextUp = 'sniper';
    w.rotate(1);
    expect(w.id).toBe('sniper');
    w.nextUp = null;
    w.rotate(1);
    expect(w.id).not.toBe('sniper');
  });

  it("the witch lets him alone at the outpost till it's cleared", () => {
    const w = Object.create(Witch.prototype);
    const reacted = [];
    Object.assign(w, { state: 'roaming', tier: 'active', calm: 0, distance: 5, x: 0, z: 0, wc: config.witch, player: { position: { x: 5, z: 0 } }, react: () => reacted.push(1) });
    w.leaves = () => true;
    w.heard(100);
    w.heardAt(0, 0, 50);
    expect(reacted).toHaveLength(0);
    w.leaves = () => false;
    w.heardAt(0, 0, 50);
    expect(reacted).toHaveLength(1);
  });

  it("the checkpoint's gate: shut, then his to raise once the outpost's cleared, and it stays up", () => {
    const flags = new Set();
    const told = [];
    let raised = null;
    const g = new Gates(config, { on: () => () => {}, emit() {} });
    const player = { position: { x: 0, z: 1.5 }, riding: null };
    Object.assign(g, {
      progress: { has: (f) => flags.has(f), setFlag: (f) => flags.add(f) }, player, notify: (t) => told.push(t), sfx: { play() {} },
      world: { cordon: { setCheckpointOpen: (o) => (raised = o) } }, props: { setOpen() {} },
      list: [{ id: 'checkpoint', kind: 'checkpoint', opensOn: 'outpostCleared', locked: 'Shut.', x: 0, z: 0, half: 4, told: 0, open: false, collider: { ax: -4, az: 0, bx: 4, bz: 0, x1: -4, z1: 0, x2: 4, z2: 0 } }],
    });
    const input = { activeDevice: 'gamepad', isDown: () => true };
    g.sync();
    expect(raised).toBe(false);
    flags.add('outpostCleared');
    g.sync();
    expect(raised).toBe(false);
    g.updateRaise(0.1, { activeDevice: 'gamepad', isDown: () => false });
    expect(g.hud.prompt).toBe('Hold X: raise the gate');
    for (let i = 0; i < 30; i++) g.update(0.1, true, input);
    expect(raised).toBe(true);
    expect(flags.has('checkpointRaised')).toBe(true);
    expect(told).toEqual([]);
  });

  it('a sign by the way in says quiet, and it stands clear of the soldiers', () => {
    const o = JSON.parse(src('data/outpost.json'));
    const q = o.staging.quiet;
    for (const [x, z] of o.garrison.posts) expect(Math.hypot(x - q.x, z - q.z)).toBeGreaterThan(3);
    expect(src('render/OutpostProps.js')).toContain("'QUIET', 'NO GUNFIRE', 'NOISE WAKES THEM'");
  });
});
