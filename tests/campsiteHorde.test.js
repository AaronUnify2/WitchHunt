// Nov 16 (Aaron): the campground's footage and its dialogue play out on their own. Nov 25 (Aaron: "the campsite is
// quiet until the player watches the found footage, and that's when zombies come"). Dec 22 (Aaron: "when you take the
// battery from the car, it should trigger the alarm, and that should be what brings the zombies to the campground").
import { describe, it, expect } from 'vitest';
import { Campsite } from '../src/encounters/Campsite.js';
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
    car: { id: 'car' },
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
  it('the footage ends on its own lines: that was no animal, then the battery; and nothing comes of it', () => {
    const { s, said, waves } = site();
    s.playClip();
    expect(said).toEqual(['day1.07']);
    expect(line('day1.07').next).toBe('day1.10');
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

  it("pulling the campers' battery sets the car's alarm off, and that brings the horde", () => {
    const { s, emitted, waves, alarms } = site();
    s.onBattery({ id: 'another car' });
    expect(alarms).toEqual([]);
    s.onBattery(s.car);
    s.onBattery(s.car);
    expect(emitted).toEqual(['campsite:battery']);
    expect(alarms).toEqual([['car', campsiteData.wave.alarm]]);
    expect(waves()).toBe(0); // a moment of it first
    for (let t = 0; t < campsiteData.wave.afterAlarm + 0.2; t += 0.1) s.updateAlarmWave(0.1);
    expect(waves()).toBe(1);
    const scene = cutscene('campsite.horde');
    expect(campsiteData.wave.alarm).toBeGreaterThan(campsiteData.wave.afterAlarm + scene.duration + 5); // still going as he fights
  });

  it('not on a later day', () => {
    const { s, waves } = site(2);
    s.onBattery(s.car);
    expect(s.batteryTaken).toBe(true);
    expect(waves()).toBe(0);
  });

  it('keeping the tape for later sets nothing off', () => {
    const { s, waves } = site();
    s.watch = { offer: () => true };
    s.offerTape();
    expect(waves()).toBe(0);
  });
});
