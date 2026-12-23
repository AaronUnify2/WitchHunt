// Nov 16 (Aaron): the campground's footage and its dialogue play out on their own. Nov 25 (Aaron: "the campsite is
// quiet until the player watches the found footage, and that's when zombies come"). Dec 23 (Aaron: "You have to check the
// front door or the boot. Upon checking those, the alarm goes off, then the zombies come. At that point, Ellen says,
// bring me their car battery, and that's when bonnets become searchable").
import { describe, it, expect } from 'vitest';
import { Campsite } from '../src/encounters/Campsite.js';
import { Vehicles } from '../src/world/Vehicles.js';
import { FirstDay } from '../src/story/FirstDay.js';
import dialogueData from '../src/data/dialogue.json';
import cutsceneData from '../src/data/cutscenes.json';
import campsiteData from '../src/data/campsite.json';

const all = (o, out = []) => {
  if (Array.isArray(o)) o.forEach((v) => all(v, out));
  else if (o && typeof o === 'object') {
    if (typeof o.id === 'string') out.push(o);
    Object.values(o).forEach((v) => all(v, out));
  }
  return out;
};
const line = (id) => all(dialogueData).find((l) => l.id === id);
const cutscene = (id) => all(cutsceneData).find((c) => c.id === id);

const site = (day = 1) => {
  const s = Object.create(Campsite.prototype);
  const said = [];
  const emitted = [];
  let waves = 0;
  const alarms = [];
  Object.assign(s, {
    car: { id: 'car', hasBattery: true, opened: {} },
    arrived: true,
    batteryTaken: false,
    tapeWatched: false,
    clock: { day },
    bus: { emit: (name) => emitted.push(name) },
    dialogue: { play: (id) => said.push(id) },
    cutscenes: { play: (_id, o) => (o.onDone(), true), current: null, active: false },
    data: campsiteData,
    player: { position: { x: 0, z: 0 } },
    clearing: { x: 0, z: 0, radius: 30 },
    frameAnchor: () => ({}),
    startWave() { this.waveStarted = true; waves++; },
    vehicles: { soundAlarm: (v, seconds) => alarms.push([v.id, seconds]) },
  });
  return { s, alarms, said, emitted, waves: () => waves };
};

describe('the campground footage and the horde (Nov 16)', () => {
  it('the footage ends on its own lines: that was no animal, then their car; and nothing comes of it', () => {
    const { s, said, waves } = site();
    s.playClip();
    expect(said).toEqual(['day1.07']);
    expect(line('day1.07').next).toBe('day1.car');
    expect(line('day1.car').next).toBeUndefined();
    for (let i = 0; i < 100; i++) s.updateAlarmWave(0.1);
    expect(waves()).toBe(0);
  });

  it('has nobody at the fire on Day 1 (Nov 25)', () => {
    expect(campsiteData.fireGroup.off).toBe(true);
    const { s } = site();
    s.enemies = { spawnZombie: () => { throw new Error('spawned'); } };
    s.updateFire({ x: 0, z: 0 }, 0.1);
    expect(s.fire ?? []).toEqual([]);
  });

  it("the horde's cutscene no longer asks for the battery", () => {
    const lines = cutscene('campsite.horde').tracks.filter((t) => t.do === 'line').map((t) => t.line);
    expect(lines).not.toContain('day1.10');
  });

  it("opening the campers' car (a front door or the boot) sets its alarm off, and that brings the horde", () => {
    for (const spot of ['door', 'door2', 'boot']) {
      const one = site();
      Object.assign(one.s, { camcorderFound: true, tapeWatched: true });
      one.s.updateCar();
      expect(one.alarms).toEqual([]);
      one.s.car.opened[spot] = true;
      one.s.updateCar();
      expect(one.alarms.length).toBe(1);
    }
    const { s, waves, alarms } = site();
    s.car.opened.boot = true;
    s.updateCar();
    expect(alarms).toEqual([]); // the tape first
    Object.assign(s, { camcorderFound: true, tapeWatched: true });
    s.updateCar();
    s.updateCar();
    expect(alarms).toEqual([['car', campsiteData.wave.alarm]]);
    expect(waves()).toBe(0); // a moment of it first
    for (let t = 0; t < campsiteData.wave.afterAlarm + 0.2; t += 0.1) s.updateAlarmWave(0.1);
    expect(waves()).toBe(1);
    const scene = cutscene('campsite.horde');
    expect(campsiteData.wave.alarm).toBeGreaterThan(campsiteData.wave.afterAlarm + scene.duration + 5); // still going as he fights
  });

  it('not on a later day; and the battery on its own brings nobody', () => {
    const { s, waves, alarms, emitted } = site(2);
    Object.assign(s, { camcorderFound: true, tapeWatched: true });
    s.car.opened.door = true;
    s.updateCar();
    s.onBattery({ id: 'another car' });
    s.onBattery(s.car);
    s.onBattery(s.car);
    expect(s.batteryTaken).toBe(true);
    expect(emitted).toEqual(['campsite:battery']);
    expect(alarms).toEqual([]);
    expect(waves()).toBe(0);
  });

  it('the horde down, Ellen asks for the battery, if the car still has it', () => {
    const { s, said } = site();
    s.clearWave();
    expect(said).toEqual(['day1.10']);
    const had = site();
    had.s.batteryTaken = true;
    had.s.clearWave();
    expect(had.said).toEqual([]);
  });

  it('no hood lifts, on any car, till she has asked, and the step he is on says so', () => {
    const v = Object.create(Vehicles.prototype);
    Object.assign(v, { bonnetsShut: true, bus: { emit() {} }, renderer: { setLamps() {}, refresh() {} } });
    const lifted = [];
    v.liftBonnet = (c) => lifted.push(c.id);
    v.tripAlarm({ id: 'other', hasBattery: true, alarmArmed: true });
    expect(lifted).toEqual([]);
    v.bonnetsShut = false;
    v.tripAlarm({ id: 'later', hasBattery: true, alarmArmed: true });
    expect(lifted).toEqual(['later']);
    const step = (seen, day = 1) => {
      const has = new Set(seen);
      const f = Object.create(FirstDay.prototype);
      Object.assign(f, { progress: { has: (id) => has.has(id) }, campsite: { tapeSeen: has.has('tape'), waveCleared: has.has('saved mid-horde') }, combat: { inventory: { batteries: 0 } }, clock: { day }, fenceWhole: () => false });
      return f.currentStep();
    };
    expect(step(['towerClimbed', 'campsiteVisited'])).toBe('search');
    expect(step(['towerClimbed', 'campsiteVisited', 'tape'])).toBe('car');
    expect(step(['towerClimbed', 'campsiteVisited', 'tape', 'campsiteCleared'])).toBe('battery');
    expect(step(['towerClimbed', 'campsiteVisited', 'tape', 'saved mid-horde'])).toBe('battery');
  });

  it('keeping the tape for later sets nothing off', () => {
    const { s, waves } = site();
    s.watch = { offer: () => true };
    s.offerTape();
    expect(waves()).toBe(0);
  });
});
