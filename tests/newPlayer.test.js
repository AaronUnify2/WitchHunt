// Dec 27 (Aaron: "see if the game gives enough context for what needs to be done, at each kind of story beat"): what two
// first-time players got stuck on, kept fixed.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { config } from '../src/config.js';
import { NightWatch } from '../src/base/NightWatch.js';
import { NightTwo } from '../src/encounters/NightTwo.js';
import { StormShelter } from '../src/encounters/StormShelter.js';
import { FirstDay } from '../src/story/FirstDay.js';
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
    expect(src('story/Objectives.js')).toContain("step('junie', 'Sit with Junie till dark.', L.cabin.junieSpot ?? L.cabin.frontDoor)");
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
