// Dec 1 (Aaron picked from the plan): the storm shelter's arrival sweep opens on camera six's own frame (Night 1's
// clip, by day), one of the dead climbs out of the sigil, Earl is a red cap at his hatch (unnamed), Wyatt's line kept.
import { describe, it, expect } from 'vitest';
import cutscenes from '../src/data/cutscenes.json';
import dialogue from '../src/data/dialogue.json';
import { config } from '../src/config.js';
import { validateCutscenes } from '../src/story/cutsceneTimeline.js';
import { StormShelter } from '../src/encounters/StormShelter.js';

const sweep = cutscenes.cutscenes.find((c) => c.id === 'sweep.shelter');
const night1 = cutscenes.cutscenes.find((c) => c.id === 'clip.night1');

describe('sweep.shelter (Dec 1)', () => {
  it('validates, about 13 s', () => {
    expect(validateCutscenes([sweep], { looks: config.postFX.looks, lineIds: new Set(dialogue.lines.map((l) => l.id)) })).toEqual([]);
    expect(sweep.duration).toBeGreaterThan(11);
    expect(sweep.duration).toBeLessThan(15);
  });
  it("opens on camera six's own frame, as Night 1's clip", () => {
    const a = sweep.camera[0];
    const b = night1.camera[0];
    expect(a.anchor).toBe('trailCam:6');
    expect(a.pos).toEqual(b.pos);
    expect(a.look).toEqual(b.look);
    expect(a.fov).toBe(b.fov);
  });
  it('calls one up out of the sigil, frames Earl, and keeps Wyatt\'s line', () => {
    expect(sweep.tracks.filter((t) => t.do === 'emit' && t.event === 'stormShelter:riseNow')).toHaveLength(1);
    expect(sweep.camera.some((k) => k.anchor === 'earl')).toBe(true);
    expect(sweep.tracks.filter((t) => t.do === 'line').map((t) => t.line)).toEqual(['shelter.arrive']);
  });
  it("Earl's cap reads red", () => {
    const [cap] = config.zombies.looks?.earl?.hair ?? config.zombies.variants?.earl?.hair ?? [0x7a2216];
    const r = (cap >> 16) & 255, g = (cap >> 8) & 255, b = cap & 255;
    expect(r).toBeGreaterThan(g * 2.5);
    expect(r).toBeGreaterThan(b * 2.5);
    expect(r).toBeGreaterThan(100);
  });
});

describe('StormShelter.riseNow', () => {
  it('puts a worm person rising right by the sigil, unless it has been dug', () => {
    const spawned = [];
    const s = Object.create(StormShelter.prototype);
    Object.assign(s, {
      sc: config.stormShelter, data: { lingerRadius: 6 }, hatchAt: { x: 0, z: 0 }, horde: [], sigilDug: false, bus: { emit() {} },
      sigil: () => ({ x: 10, z: 5 }),
      enemies: { spawnPlanned: (plan, x, z, o) => { spawned.push({ x, z, o }); o.out.push({ alive: true, kind: 'zombie' }); }, becomeWorm: (z) => (z.worm = true) },
    });
    s.riseNow();
    expect(spawned).toHaveLength(1);
    expect(spawned[0]).toMatchObject({ x: 10, z: 5 });
    expect(spawned[0].o.rise).toBe(true);
    expect(spawned[0].o.ringMax).toBeLessThan(1);
    expect(s.horde).toHaveLength(1);
    expect(s.horde[0].worm).toBe(true); // Dec 27 (Aaron): worm people, all that's at the shelter
    s.sigilDug = true;
    s.riseNow();
    expect(spawned).toHaveLength(1);
  });
});
